#!/usr/bin/env python3
"""GATE: prove what x-gates claims, for every movement there could ever be.

A test checks the cases someone thought of. This checks all of them: each
gate's ordered rules are compiled to a formula and handed to a solver (Z3),
which either proves a statement for every possible input or returns the one
input that breaks it. For each gate in core/core-api.yaml x-gates it fails
when:

  * a rule can never fire given the rules before it (a dead rule);
  * a compiled policy requirement (compliance/policies/*/*.requirements.json,
    written by scripts/compile_requirements.py) does not hold for every
    movement: the policy asks for something the rules do not do;
  * a property marked `expect: holds` has a counterexample;
  * a property marked `expect: fails` (a known gap with an `open_question`)
    now holds — the registry must be updated when a gap closes.

Which control a rule serves is worked out, never written down. A rule serves
a control when it records evidence under that control's own id, or when a
requirement of that control stops holding once the rule is taken away. A rule
that serves nothing is reported as such.

It also writes core/verifier/gates/proof.json: the verdicts, and one boundary
case for the lowest and highest edge of every distinct way the gate can
behave. core/verifier/gates/gate_diff.ts runs those cases through the real
handler and fails when the code does anything else. The cases are the unique
optimum of a fixed lexicographic objective, so the file is byte-stable.

Needs z3-solver (pip install z3-solver).

  python3 scripts/check_gates.py            # prove, write proof.json
  python3 scripts/check_gates.py --check    # prove, exit 1 if proof.json is stale
"""
import argparse
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import compile_requirements  # noqa: E402
import gate_expr  # noqa: E402
import gen_gate_rules  # noqa: E402
import generated  # noqa: E402
import spec_io  # noqa: E402

try:
    import z3
except ImportError:
    sys.exit("check_gates.py needs z3-solver: python3 -m pip install z3-solver")

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "core" / "verifier" / "gates" / "proof.json"
# amounts are bounded only when ENUMERATING cases, never when proving
CASE_CEILING = 100_000_000


class Gate:
    """One gate's rules as formulas. Ordered semantics: a rule is reached only
    if no earlier rule refused or held. A hold ends the gate like a refusal, but
    the movement waits for review instead of being turned away; `accepted`
    means neither."""

    def __init__(self, name, g, without=None):
        """`without` names one rule to take away: the gate as it would be if
        that rule never fired. Used to find which rules a requirement rests on."""
        self.name, self.g = name, g
        self.vars = {n: (z3.Int(n) if d["type"] == "int" else z3.Bool(n)) for n, d in g["inputs"].items()}
        self.env = dict(self.vars, **{k: z3.IntVal(v["value"]) for k, v in g["limits"].items()})
        self.assume = z3.And(*[gate_expr.to_z3(d["assume"], self.env)
                               for d in g["inputs"].values() if d.get("assume")] or [z3.BoolVal(True)])
        reached, self.fires = z3.BoolVal(True), {}
        for r in g["rules"]:
            cond = z3.BoolVal(False) if r["id"] == without else gate_expr.to_z3(r["when"], self.env)
            self.fires[r["id"]] = z3.And(reached, cond)
            if r["effect"] in ("refuse", "hold"):
                reached = z3.And(reached, z3.Not(cond))
        self.refused = self._any(g, "refuse")
        self.held = self._any(g, "hold")
        self.alerted = self._any(g, "alert")
        self.prop_env = dict(self.env, refused=self.refused, held=self.held,
                             accepted=z3.And(z3.Not(self.refused), z3.Not(self.held)), alerted=self.alerted)

    def _any(self, g, effect):
        return z3.Or(*[self.fires[r["id"]] for r in g["rules"] if r["effect"] == effect] or [z3.BoolVal(False)])

    def model(self, *constraints):
        s = z3.Solver()
        s.add(self.assume, *constraints)
        return s.model() if s.check() == z3.sat else None

    def read(self, m):
        out = {}
        for n, d in self.g["inputs"].items():
            v = m.eval(self.vars[n], model_completion=True)
            out[n] = v.as_long() if d["type"] == "int" else z3.is_true(v)
        return out

    def fired_in(self, m):
        return [rid for rid, f in self.fires.items() if z3.is_true(m.eval(f, model_completion=True))]

    def describe(self, m):
        i = self.read(m)
        parts = [f"{n}=${v / 100:,.2f}" if self.g["inputs"][n]["type"] == "int" else n
                 for n, v in i.items() if self.g["inputs"][n]["type"] == "int" or v]
        return ", ".join(parts) + "  ->  fires: " + (", ".join(self.fired_in(m)) or "nothing")

    def cases(self):
        """The lowest and highest edge of every distinct behaviour."""
        ids = list(self.fires)
        ints = [n for n, d in self.g["inputs"].items() if d["type"] == "int"]
        bools = [n for n, d in self.g["inputs"].items() if d["type"] == "bool"]
        bound = z3.And(*[z3.And(self.vars[n] >= 0, self.vars[n] <= CASE_CEILING) for n in ints])
        sigs, s = [], z3.Solver()
        s.add(self.assume, bound)
        while s.check() == z3.sat:
            m = s.model()
            sig = tuple(z3.is_true(m.eval(self.fires[i], model_completion=True)) for i in ids)
            sigs.append(sig)
            s.add(z3.Or(*[self.fires[i] != z3.BoolVal(b) for i, b in zip(ids, sig)]))
        out = []
        for sig in sorted(sigs, reverse=True):
            for edge in ("lowest", "highest"):
                o = z3.Optimize()
                o.set(priority="lex")
                o.add(self.assume, bound, *[self.fires[i] == z3.BoolVal(b) for i, b in zip(ids, sig)])
                for b in bools:  # fewest flags first, then push every amount to the edge
                    o.minimize(z3.If(self.vars[b], 1, 0))
                for n in ints:
                    (o.minimize if edge == "lowest" else o.maximize)(self.vars[n])
                assert o.check() == z3.sat
                m = o.model()
                fired = [i for i, b in zip(ids, sig) if b]
                effect = {r["id"]: r["effect"] for r in self.g["rules"]}
                case = {
                    "inputs": self.read(m),
                    "fires": fired,
                    "refused": any(effect[i] == "refuse" for i in fired),
                    "held": any(effect[i] == "hold" for i in fired),
                    "alerts": sum(1 for i in fired if effect[i] == "alert"),
                }
                if case not in out:
                    out.append(case)
        return len(sigs), out


def claim(gate, given, then):
    return z3.Implies(gate_expr.to_z3(given, gate.prop_env, gate.fires),
                      gate_expr.to_z3(then, gate.prop_env, gate.fires))


def prove_requirements(name, g, gate, compiled, catalogue):
    """Prove every compiled requirement on this gate, and derive which rules
    serve which controls. Returns (requirements, serves-by-rule, errors)."""
    errs, out = [], []
    serves = {r["id"]: [] for r in g["rules"]}
    # a rule that records evidence under a control's own id IS that control's check
    own = {}
    for policy, cid in catalogue:
        own.setdefault(cid, []).append(policy)
    for r in g["rules"]:
        for rec in r["records"]:
            if len(own.get(rec, [])) == 1:
                serves[r["id"]].append({"control": f"{own[rec][0]}:{rec}", "how": "records its evidence"})
    for slug, doc in compiled.items():
        for q in doc["requirements"]:
            if q["gate"] != name:
                continue
            uid = f"{slug}:{q['control']}"
            counter = gate.model(z3.Not(claim(gate, q["given"], q["then"])))
            row = {"id": q["id"], "control": uid, "statement": q["statement"], "source": q["source"],
                   "given": q["given"], "then": q["then"]}
            if counter is not None:
                row.update(verdict="not_satisfied", counterexample=gate.describe(counter), rests_on=[])
                print(f"  NOT MET  {uid} {q['statement']}\n             e.g. {gate.describe(counter)}")
                errs.append(f"{name}: policy requirement {uid}/{q['id']} is not met: {gate.describe(counter)}")
            else:
                rests = []
                for r in g["rules"]:
                    less = Gate(name, g, without=r["id"])
                    if less.model(z3.Not(claim(less, q["given"], q["then"]))) is not None:
                        rests.append(r["id"])
                        serves[r["id"]].append({"control": uid, "how": "requirement", "requirement": q["id"]})
                row.update(verdict="satisfied", rests_on=rests)
                print(f"  MET      {uid} {q['statement']}  (rests on: {', '.join(rests) or 'no single rule'})")
            out.append(row)
    for r in g["rules"]:
        if not serves[r["id"]]:
            print(f"  NO POLICY  {r['id']}: no stated requirement rests on this rule")
    return out, serves, errs


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    gates = spec_io.load_spec(gen_gate_rules.SPEC).get("x-gates") or {}
    errs = gen_gate_rules.validate(gates)
    catalogue = {(c["policy"], c["control_id"]) for c in json.loads((ROOT / "controls.json").read_text())["controls"]}
    compiled = compile_requirements.load_all()
    for slug, doc in compiled.items():
        errs += compile_requirements.validate(doc, slug)

    proof = {"rule_set": gen_gate_rules.fingerprint(gates), "gates": {}}
    for name, g in gates.items():
        if errs:
            break
        gate = Gate(name, g)
        print(f"{name}: {len(g['rules'])} rules")
        if gate.model() is None:
            errs.append(f"{name}: the input assumptions contradict each other")
            continue
        for r in g["rules"]:
            if gate.model(gate.fires[r["id"]]) is None:
                errs.append(f"{name}/{r['id']}: can never fire given the rules before it (dead rule)")
        verdicts = []
        for p in g.get("properties") or []:
            counter = gate.model(z3.Not(claim(gate, p["given"], p["then"])))
            holds = counter is None
            if p["expect"] == "holds":
                print(f"  {'PROVEN  ' if holds else 'BROKEN  '} {p['statement']}")
                if not holds:
                    errs.append(f"{name}/{p['id']}: expected to hold, but: {gate.describe(counter)}")
            elif p["expect"] == "fails":
                if not p.get("open_question"):
                    errs.append(f"{name}/{p['id']}: a known gap must carry an open_question")
                print(f"  {'GAP CLOSED' if holds else 'KNOWN GAP'} {p['statement']}")
                if holds:
                    errs.append(f"{name}/{p['id']}: marked `expect: fails` but now holds — mark it `holds`")
                else:
                    print(f"             e.g. {gate.describe(counter)}")
            else:
                errs.append(f"{name}/{p['id']}: expect must be holds or fails")
            verdicts.append({"id": p["id"], "statement": p["statement"],
                             "verdict": "proven" if holds else "known_gap"})
        behaviours, cases = gate.cases()
        print(f"  {behaviours} distinct behaviours, {len(cases)} boundary cases")
        requirements, serves, req_errs = prove_requirements(name, g, gate, compiled, catalogue)
        errs += req_errs
        not_modelled = [dict(n, control=f"{slug}:{n['control']}") for slug, doc in compiled.items()
                        for n in doc["not_modelled"]]
        proof["gates"][name] = {"behaviours": behaviours, "properties": verdicts,
                                "requirements": requirements, "not_modelled": not_modelled,
                                "serves": serves, "cases": cases}

    if errs:
        print("\nGATE RULES FAILED:", file=sys.stderr)
        for e in errs:
            print(f"  {e}", file=sys.stderr)
        return 1
    return generated.check_or_write({OUT: json.dumps(proof, indent=1) + "\n"}, check=args.check,
                                    rerun_hint="python3 scripts/check_gates.py")


if __name__ == "__main__":
    sys.exit(main())
