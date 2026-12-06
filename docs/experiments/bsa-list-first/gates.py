#!/usr/bin/env python3
"""For one policy text (current|A|B): compile what it requires of the money
gate with the repo's own instructions, keep only requirements whose quote is in
the policy and whose expressions the gate grammar accepts, and prove each
against the declared rules. Writes nothing outside out/."""
import json, sys
from common import OUT, ROOT, ask, squash
sys.path.insert(0, str(ROOT / "scripts"))
import compile_requirements as cr  # noqa: E402
import extract_obligations as eo   # noqa: E402  (its prove() wraps the solver)
import gate_expr                   # noqa: E402

which = sys.argv[1]
path = ROOT / "compliance/policies/bsa/bsa.md" if which == "current" else OUT / f"policy.{which}.md"
policy = path.read_text(); hay = squash(policy)
gs = cr.gates()
import re
controls = re.findall(r"^## ([A-Z]+-\d+) — (.+?)(?: \{#.*)?$", policy, re.M)
user = ("# GATES\n\n" + "\n\n".join(
            f"## Gate `{gid}`: {g['title']}\n{g['description']}\n\nNames you may use:\n"
            + "\n".join(f"- `{k}`: {m}" for k, m in cr.vocabulary(g).items()) for gid, g in gs.items())
        + "\n\n# CONTROLS\n\n" + "\n".join(f"- {c}: {t}" for c, t in controls)
        + f"\n\n# POLICY\n\n{policy}")
body = ask(cr.INSTRUCTIONS, user)
rows, rested = [], set()
for r in body.get("requirements") or []:
    row = {k: r.get(k) for k in ("id", "control", "statement", "given", "then", "source")}
    try:
        src = squash(r.get("source") or "")
        if len(src) < 20 or src not in hay:
            raise ValueError("source is not a verbatim sentence of the policy")
        allowed = set(cr.vocabulary(gs[r["gate"]]))
        for f in ("given", "then"):
            gate_expr.to_ts(r[f])
            bad = sorted(set(gate_expr.names(r[f])) - allowed)
            if bad:
                raise ValueError(f"{f} uses undeclared names: {', '.join(bad)}")
        row["proof"] = eo.prove(r["gate"], r["given"], r["then"])
        rested |= set(row["proof"].get("rests_on") or [])
    except Exception as e:
        row["rejected"] = str(e)
    rows.append(row)
rules = [r["id"] for r in gs["money_movement"]["rules"]]
out = {"policy": which, "requirements": rows, "not_modelled": len(body.get("not_modelled") or []),
       "rules_with_a_source": sorted(rested), "rules_without": [r for r in rules if r not in rested]}
(OUT / f"gates.{which}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
print(which, "requirements:", len(rows), "proven:", sum(1 for r in rows if r.get("proof", {}).get("verdict") == "done"),
      "not met:", sum(1 for r in rows if r.get("proof", {}).get("verdict") == "not_done"),
      "rejected:", sum(1 for r in rows if "rejected" in r), "| cannot express:", out["not_modelled"],
      "| rules with a source:", out["rules_with_a_source"])
