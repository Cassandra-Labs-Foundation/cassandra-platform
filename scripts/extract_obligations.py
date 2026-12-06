#!/usr/bin/env python3
"""Turn the raw text of a regulation into a list of obligations, then say where
each one stands in a policy and at the gate.

This is the top of the chain. Everything below it already exists:

    regulation text -> obligations -> (a person decides) -> prompt.md
        -> <slug>.md and <slug>.requirements.json -> gate rules -> handler

Nothing here writes a prompt, a policy or a rule. It produces two generated
files a person reads, and stops. Putting an obligation into a prompt is a
decision for the Chief Compliance Officer; an agent never edits a prompt.

EXTRACT. Give it a text file and a citation. The text is copied, unchanged,
to compliance/regulations/<id>/text.md, and a model lists every obligation
the text places on the institution: who must do what, when, each with the
sentence that says so quoted word for word. Plain code then refuses the list
if a quote is not in the text, so the model cannot invent an obligation. It
can still misread one or miss one: the list is a draft for a person to check,
and whether the section applies to Pynthia at all is a legal judgment.

COVER. For one policy, a model says for each obligation:

  * whether the policy document states it, and whether the prompt does
    (a "stated" verdict must quote the document, which plain code checks);
  * which of the policy's controls it belongs to;
  * whether a gate could decide it. If so it is written as `given` / `then`
    in the gate grammar and the solver says whether the gate's rules already
    do it for every movement, or shows a movement where they do not. If not,
    the missing fact is named, or it is marked as something a person does.

The result is compliance/regulations/<id>/coverage.<slug>.json and a readable
coverage.<slug>.md: the list of what the regulation requires that the policy
does not yet say.

  python3 scripts/extract_obligations.py extract FILE --citation "31 CFR 1010.311" \\
        --url https://www.ecfr.gov/... --as-of 2026-11-01 --via cli
  python3 scripts/extract_obligations.py cover 31-cfr-1010.311 bsa --via cli
  python3 scripts/extract_obligations.py validate          # GATE-style check, no model
"""
import argparse
import datetime as dt
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import compile_requirements as cr  # noqa: E402
import gate_expr  # noqa: E402

ROOT = cr.ROOT
REGS = ROOT / "compliance" / "regulations"
KINDS = {"duty": "something the institution must do",
         "prohibition": "something the institution must not do",
         "exception": "a case the text takes out of a duty or prohibition"}

EXTRACT_INSTRUCTIONS = """\
You read the text of one regulation and list every obligation it places on a
financial institution (a federally insured credit union). You are given the
citation and the text. Use only the text: do not add anything you know about
this regulation from elsewhere, and do not fill gaps.

For each obligation return:

  id           short snake_case name, unique in the list
  kind         "duty" (must do), "prohibition" (must not do) or "exception"
               (a case the text takes out of a duty or prohibition)
  who          who is bound, in the text's own term
  when         the condition under which it applies, in plain words, with
               every amount and deadline the text gives
  requirement  one plain sentence saying what must happen
  quote        ONE passage copied character for character from the text that
               states this obligation. Do not paraphrase, shorten with dots,
               or join separate passages.

Rules:
- One entry per separable obligation: a filing duty, its deadline and its
  record-keeping period are three entries if the text states three things.
- Include exceptions and exemptions, as kind "exception".
- Leave out definitions, statements of purpose, and duties placed only on the
  government or on persons who are not financial institutions.

Reply with one JSON object and nothing else: {"obligations": [...]}
"""

COVER_INSTRUCTIONS = """\
You compare obligations extracted from a regulation against one policy of a
credit union. You are given the obligations, the policy's controls, the
vocabulary of each gate the running system declares, the policy's prompt (the
human-written instructions the policy is generated from) and the policy
document itself.

For EACH obligation id return one entry:

  id        the obligation id
  control   the id of the policy control this obligation belongs to, exactly
            as the control list writes it, or null if none fits
  policy    {"verdict": "stated" | "missing" | "contradicted", "quote": ...}
            "stated": the policy document commits the institution to this
            obligation with the same amounts, deadlines and outcome; `quote`
            is ONE sentence or list item copied character for character from
            the policy document. "contradicted": `quote` is the conflicting
            sentence, copied character for character. "missing": quote null.
            A general statement about the topic without the specific
            obligation is "missing".
  prompt    the same object, judged against the prompt and quoting the prompt
  gate      one of:
            {"kind": "expressible", "gate": ..., "given": ..., "then": ...}
               the obligation constrains what a gate does with a single money
               movement and can be written exactly with the gate's names.
               Expressions use only the gate's input names, limit names and
               outcome words, integers, + and -, comparisons, and, or, not,
               parentheses. Money is in cents. Do not stretch a name to mean
               something its description does not say.
            {"kind": "needs_fact", "needs": ...}
               it constrains a money movement but the gate lacks a fact;
               `needs` names the missing fact in one plain sentence.
            {"kind": "not_gate", "needs": ...}
               a person or another system does it (a filing, a record, a
               deadline); `needs` says who or what in one plain sentence.
  why       one plain sentence explaining the policy verdict

Do not be generous: a regulator will read only the policy document.
Reply with one JSON object and nothing else: {"coverage": [...]}
"""


def reg_id(citation: str) -> str:
    return re.sub(r"[^a-z0-9.]+", "-", citation.lower().replace("§", "")).strip("-")


def validate_obligations(doc: dict, folder: pathlib.Path) -> list:
    """Everything an extracted list must satisfy. No model involved."""
    errs, name = [], folder.name
    text = folder / "text.md"
    if (doc.get("extracted_from") or {}).get("text.md") != cr.sha(text):
        errs.append(f"{name}: text.md changed since the obligations were extracted; extract again")
    haystack, seen = cr.squash(text.read_text()), set()
    for o in doc.get("obligations") or []:
        where = f"{name}/{o.get('id')}"
        if o.get("id") in seen or not re.fullmatch(r"[a-z][a-z0-9_]*", o.get("id") or ""):
            errs.append(f"{where}: id must be snake_case and unique in the list")
        seen.add(o.get("id"))
        quote = cr.squash(o.get("quote") or "")
        if len(quote) < 20 or quote not in haystack:
            errs.append(f"{where}: `quote` is not a verbatim passage of the regulation text")
        if o.get("kind") not in KINDS:
            errs.append(f"{where}: kind must be one of {', '.join(KINDS)}")
        for field in ("who", "when", "requirement"):
            if not cr.squash(o.get(field) or ""):
                errs.append(f"{where}: missing `{field}`")
    return errs


def extract(args) -> int:
    rid = reg_id(args.citation)
    folder = REGS / rid
    folder.mkdir(parents=True, exist_ok=True)
    raw = args.file.read_text()
    (folder / "text.md").write_text(raw)
    body, served = cr.ask(EXTRACT_INSTRUCTIONS, f"# CITATION\n\n{args.citation}\n\n# TEXT\n\n{raw}",
                          args.via, args.model, args.effort, args.max_tokens)
    doc = {
        "regulation": rid, "citation": args.citation, "url": args.url, "text_as_of": args.as_of,
        "note": "GENERATED by scripts/extract_obligations.py from text.md alone. A draft for a person "
                "to check: a quote proves the text says it, not that the list is complete or that the "
                "section applies to this institution.",
        "extracted_by": f"{served}, {dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}",
        "extracted_from": {"text.md": cr.sha(folder / "text.md")},
        "obligations": body.get("obligations") or [],
    }
    errs = validate_obligations(doc, folder)
    if errs:
        print("The extracted obligations were rejected; nothing written:", file=sys.stderr)
        for e in errs:
            print(f"  {e}", file=sys.stderr)
        return 1
    (folder / "obligations.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    print(f"{rid}: {len(doc['obligations'])} obligations, every quote found in the text ({served})")
    for o in doc["obligations"]:
        print(f"  {o['kind']:11} {o['id']}: {o['requirement']}")
    return 0


def prove(gate_name: str, given: str, then: str) -> dict:
    """Does the declared gate already do this, for every movement?"""
    import check_gates  # needs z3; only this step does
    import z3

    g = cr.gates()[gate_name]
    gate = check_gates.Gate(gate_name, g)
    counter = gate.model(z3.Not(check_gates.claim(gate, given, then)))
    if counter is not None:
        return {"verdict": "not_done", "counterexample": gate.describe(counter)}
    rests = [r["id"] for r in g["rules"]
             if (less := check_gates.Gate(gate_name, g, without=r["id"])).model(
                 z3.Not(check_gates.claim(less, given, then))) is not None]
    return {"verdict": "done", "rests_on": rests}


def cover(args) -> int:
    folder, slug = REGS / args.regulation, args.slug
    doc = json.loads((folder / "obligations.json").read_text())
    errs = validate_obligations(doc, folder)
    if errs:
        print("\n".join(errs), file=sys.stderr)
        return 1
    obligations = doc["obligations"]
    pol = cr.POLICIES / slug
    prompt, policy = (pol / "prompt.md").read_text(), (pol / f"{slug}.md").read_text()
    gs, controls = cr.gates(), cr.catalogue(slug)
    user = ("# OBLIGATIONS (" + doc["citation"] + ")\n\n" + "\n".join(
                f"- id `{o['id']}` ({o['kind']}; {o['who']}): {o['requirement']} When: {o['when']}\n"
                f"  text: \"{cr.squash(o['quote'])}\"" for o in obligations)
            + "\n\n# CONTROLS\n\n" + "\n".join(f"- {c}: {t}" for c, t in controls.items())
            + "\n\n# GATES\n\n" + "\n\n".join(
                f"## Gate `{gid}`: {g['title']}\n{g['description']}\n\nNames you may use:\n"
                + "\n".join(f"- `{k}`: {m}" for k, m in cr.vocabulary(g).items()) for gid, g in gs.items())
            + f"\n\n# PROMPT ({slug}/prompt.md)\n\n{prompt}\n\n# POLICY DOCUMENT ({slug}/{slug}.md)\n\n{policy}")
    reply, served = cr.ask(COVER_INSTRUCTIONS, user, args.via, args.model, args.effort, args.max_tokens)
    got = {c.get("id"): c for c in reply.get("coverage") or []}
    stacks = {"policy": cr.squash(policy), "prompt": cr.squash(prompt)}

    rows = []
    for o in obligations:
        c = got.get(o["id"]) or {}
        row = {"id": o["id"], "kind": o["kind"], "requirement": o["requirement"], "when": o["when"],
               "regulation_quote": o["quote"], "why": c.get("why") or "the checker returned no entry",
               "control": c.get("control") if c.get("control") in controls else None}
        for doc_name in ("policy", "prompt"):
            v = c.get(doc_name) or {}
            verdict, quote = v.get("verdict") or "missing", cr.squash(v.get("quote") or "")
            if verdict in ("stated", "contradicted") and (len(quote) < 20 or quote not in stacks[doc_name]):
                verdict, quote = "missing", ""  # a verdict that cannot show its sentence does not count
                row["why"] += f" (the checker's {doc_name} quote was not in the {doc_name}; counted as missing)"
            row[doc_name] = {"verdict": verdict, "quote": quote or None}
        g = c.get("gate") or {"kind": "not_gate", "needs": "the checker returned no entry"}
        if g.get("kind") == "expressible":
            try:
                allowed = set(cr.vocabulary(gs[g["gate"]]))
                for field in ("given", "then"):
                    gate_expr.to_ts(g[field])
                    unknown = sorted(set(gate_expr.names(g[field])) - allowed)
                    if unknown:
                        raise ValueError(f"`{field}` uses names the gate does not declare: {', '.join(unknown)}")
                g = {**g, "proof": prove(g["gate"], g["given"], g["then"])}
            except Exception as e:
                g = {"kind": "needs_fact", "needs": f"the checker's expression was rejected: {e}"}
        row["gate"] = g
        rows.append(row)

    out = {
        "regulation": doc["regulation"], "citation": doc["citation"], "policy": slug,
        "note": "GENERATED by scripts/extract_obligations.py. Says where each obligation stands today; "
                "changes nothing. A person decides what goes into prompt.md.",
        "checked_by": f"{served}, {dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}",
        "checked_from": {"obligations.json": cr.sha(folder / "obligations.json"),
                         "prompt.md": cr.sha(pol / "prompt.md"), f"{slug}.md": cr.sha(pol / f"{slug}.md")},
        "coverage": rows,
    }
    (folder / f"coverage.{slug}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    (folder / f"coverage.{slug}.md").write_text(render(out, doc))
    missing = [r for r in rows if r["policy"]["verdict"] != "stated"]
    print(f"{doc['regulation']} against {slug}: {len(rows)} obligations, "
          f"{len(rows) - len(missing)} stated in the policy, {len(missing)} not ({served})")
    for r in rows:
        print(f"  policy {r['policy']['verdict']:12} prompt {r['prompt']['verdict']:12} "
              f"gate {gate_word(r['gate']):22} {r['id']}")
    return 0


def gate_word(g: dict) -> str:
    if g["kind"] == "expressible":
        return "already does it" if g["proof"]["verdict"] == "done" else "DOES NOT do it"
    return "lacks a fact" if g["kind"] == "needs_fact" else "not a gate matter"


def render(out: dict, doc: dict) -> str:
    slug = out["policy"]
    lines = [f"# {doc['citation']} against the `{slug}` policy", "",
             f"Generated by `scripts/extract_obligations.py` ({out['checked_by']}). Do not edit.",
             f"Regulation text as of {doc.get('text_as_of') or 'an unrecorded date'}"
             + (f", from {doc['url']}." if doc.get("url") else "."), "",
             "A draft for a person to check. A quote proves the text says something; it does not prove "
             "the list is complete or that the section applies to this institution. Nothing here "
             "changes a prompt, a policy or a rule.", "",
             "| Obligation | Policy document | Prompt | Gate | Control |", "|---|---|---|---|---|"]
    for r in out["coverage"]:
        lines.append(f"| `{r['id']}` | {r['policy']['verdict']} | {r['prompt']['verdict']} | "
                     f"{gate_word(r['gate'])} | {r['control'] or 'none'} |")
    for r in out["coverage"]:
        g = r["gate"]
        lines += ["", f"## `{r['id']}` ({r['kind']})", "", r["requirement"], "", f"When: {r['when']}", "",
                  f"Regulation: \"{cr.squash(r['regulation_quote'])}\"", ""]
        for name, label in (("policy", "Policy document"), ("prompt", "Prompt")):
            v = r[name]
            lines.append(f"- {label}: **{v['verdict']}**" + (f". \"{v['quote']}\"" if v["quote"] else "."))
        lines.append(f"- Why: {r['why']}")
        if g["kind"] == "expressible":
            p = g["proof"]
            lines.append(f"- Gate `{g['gate']}`: whenever `{g['given']}`, then `{g['then']}`. "
                         + (f"**The rules already do this** (rests on: {', '.join(p['rests_on']) or 'no single rule'})."
                            if p["verdict"] == "done" else f"**The rules do not do this**, e.g. {p['counterexample']}."))
        else:
            lines.append(f"- Gate: {gate_word(g)}. {g.get('needs') or ''}")
    return "\n".join(lines) + "\n"


def validate_all() -> int:
    errs, n, folders = [], 0, sorted(p.parent for p in REGS.glob("*/obligations.json"))
    for folder in folders:
        doc = json.loads((folder / "obligations.json").read_text())
        errs += validate_obligations(doc, folder)
        n += len(doc.get("obligations") or [])
        for cov in sorted(folder.glob("coverage.*.json")):
            c = json.loads(cov.read_text())
            pol = cr.POLICIES / c["policy"]
            now = {"obligations.json": cr.sha(folder / "obligations.json"), "prompt.md": cr.sha(pol / "prompt.md"),
                   f"{c['policy']}.md": cr.sha(pol / f"{c['policy']}.md")}
            stale = sorted(k for k, v in now.items() if (c.get("checked_from") or {}).get(k) != v)
            if stale:
                errs.append(f"{folder.name}/{cov.name}: {', '.join(stale)} changed since the check; run cover again")
    if errs:
        print("OBLIGATIONS FAILED:", file=sys.stderr)
        for e in errs:
            print(f"  {e}", file=sys.stderr)
        return 1
    print(f"obligations OK: {len(folders)} regulation section(s), {n} obligations, every one quoted from its text")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--model", default="claude-opus-5-5")
    common.add_argument("--effort", default="high", choices=["low", "medium", "high", "xhigh", "max"])
    common.add_argument("--max-tokens", type=int, default=64000)
    common.add_argument("--via", default="api", choices=["api", "cli"])
    e = sub.add_parser("extract", parents=[common], help="raw regulation text -> obligations.json")
    e.add_argument("file", type=pathlib.Path)
    e.add_argument("--citation", required=True, help='e.g. "31 CFR 1010.311"')
    e.add_argument("--url", default=None)
    e.add_argument("--as-of", default=None, help="the date the text was current, YYYY-MM-DD")
    c = sub.add_parser("cover", parents=[common], help="obligations -> where each stands in one policy")
    c.add_argument("regulation", help="folder name under compliance/regulations")
    c.add_argument("slug", help="policy slug")
    sub.add_parser("validate", help="check every extracted file; no model call")
    args = ap.parse_args()
    return {"extract": extract, "cover": cover, "validate": lambda _: validate_all()}[args.cmd](args)


if __name__ == "__main__":
    sys.exit(main())
