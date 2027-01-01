#!/usr/bin/env python3
"""Compile a policy document into formal requirements a solver can check.

One direction, top down. A person writes the prompt. Everything else follows:

    prompt.md -> <slug>.md, the policy a regulator reads     (slow, CI)
    <slug>.md -> <slug>.requirements.json                    (here)
    requirements -> scripts/check_gates.py proves the rules meet them

The requirements are read from the policy document, not from the prompt,
because the policy is what the institution commits to and what a regulator
reads. It also says more than the prompt does: it is written with the
reference documents beside it. So the system is held to the document people
approve.

COMPILE. A model reads the policy and writes, for every control that says
something about a declared gate (core/core-api.yaml x-gates), one requirement
per obligation:

    given  <when the obligation applies>   then  <what must happen>

in the same small grammar the gate rules use (scripts/gate_expr.py), over the
gate's declared inputs and limits plus four outcome words: `refused`, `held`,
`accepted`, `alerted`. An obligation the gate cannot express, because it lacks
a fact (is this movement cash?) or because a person does it, is listed under
`not_modelled` with the missing fact named. Nobody writes these by hand.

A model can write something well-formed and wrong, so nothing it writes is
trusted on its word. validate() is plain code and fails the build when:

  * a requirement names a control the catalogue does not have;
  * `given` / `then` does not parse, or uses a name the gate does not declare;
  * `source` is not a verbatim sentence of the policy: a requirement must be
    traceable to text the institution adopted, so the model cannot invent one;
  * a limit the policy states disagrees with the limit the gate uses;
  * the policy changed since the file was compiled (stale).

scripts/check_gates.py then proves each requirement against the gate's rules,
for every movement there could be, and works out which rules it rests on.

What this does not check: that the policy says only what the prompt asked
for. The policy's writer can add a sentence from its own knowledge, and that
sentence becomes a requirement like any other.

  python3 scripts/compile_requirements.py bsa --via cli         # compile, signed-in `claude` tool
  ANTHROPIC_API_KEY=... python3 scripts/compile_requirements.py bsa   # compile, API
  python3 scripts/compile_requirements.py --validate            # GATE, no model
  python3 scripts/compile_requirements.py bsa --print-prompt    # what the model is sent
"""
import argparse
import datetime as dt
import hashlib
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import gate_expr  # noqa: E402
import spec_io  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
POLICIES = ROOT / "compliance" / "policies"
SPEC = ROOT / "core" / "core-api.yaml"
# The same four words scripts/check_gates.py proves with. `held` was added there
# on 2026-12-08 and was missing here until 2027-01-02, so a policy sentence that
# says "held" could only be compiled as "refused".
OUTCOMES = {"refused": "the movement was turned away; nothing moved and nothing waits",
            "held": "the movement was stopped and waits for a person's review; nothing moved",
            "accepted": "the movement was neither refused nor held",
            "alerted": "at least one alert was opened for the BSA Officer"}

INSTRUCTIONS = """\
You compile a credit union's written policy into formal requirements that a
solver will check against the rules of a running system. You are given the
policy document, the list of the policy's controls, and the vocabulary of each
gate the system declares.

For every control, find each obligation that constrains what a
gate must do with a single money movement, and write it as one requirement:

  id         short snake_case name, unique within the policy
  control    the id of the control this obligation belongs to, exactly as
             the control list writes it, e.g. BSA-06
  gate       the gate it constrains
  statement  one plain sentence a compliance officer would recognise
  source     ONE sentence or list item copied character for character from
             the policy that states this obligation. Do not paraphrase or
             join text, and leave out any leading list marker.
  given      when the obligation applies, as an expression
  then       what must then be true, as an expression

Expressions use only: the gate's input names, its limit names, the outcome
words listed for the gate, integers, + and -, comparisons (< <= > >= == !=),
and, or, not, and parentheses. Money is in cents. Use a limit's name, never
its number. Do not name individual rules.

Also return:

  limits         every amount the policy states that corresponds to a
                 gate limit: {name, value (in the limit's unit), source}
  not_modelled   every obligation of a control that concerns money movements
                 but that you cannot write with the vocabulary, because the
                 gate lacks a fact or because a person or another system does
                 it: {control, statement, source, needs} where `needs` names
                 what is missing in one plain sentence.

Rules:
- Write only what the text states. If the text marks something as undecided or
  open, it is not a requirement: leave it out.
- If the text says an obligation applies to movements the institution accepts,
  put `accepted` in `given`.
- `refused` and `held` are different outcomes. Write the one the text states.
  If the text says only that the movement must not go through, without saying
  whether it is turned away or waits for review, write `not accepted`.
- Prefer several narrow requirements to one broad one.
- Controls with nothing to say about a gate get no entries.

Reply with one JSON object and nothing else:
{"requirements": [...], "limits": [...], "not_modelled": [...]}
"""


def sha(path: pathlib.Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def gates() -> dict:
    return spec_io.load_spec(SPEC).get("x-gates") or {}


def vocabulary(g: dict) -> dict:
    """Every name a requirement on this gate may use, with its meaning."""
    names = {k: v["meaning"] for k, v in g["inputs"].items()}
    names.update({k: f"{v['meaning']} ({v['value']} {v['unit']})" for k, v in g["limits"].items()})
    names.update(OUTCOMES)
    return names


def catalogue(slug: str) -> dict:
    """{control id: title} for one policy, from the extracted catalogue."""
    return {c["control_id"]: c.get("title") or c.get("name") or ""
            for c in json.loads((ROOT / "controls.json").read_text())["controls"] if c["policy"] == slug}


def user_text(slug: str) -> str:
    folder = POLICIES / slug
    parts = []
    for gid, g in gates().items():
        parts.append(f"## Gate `{gid}`: {g['title']}\n{g['description']}\n\nNames you may use:\n"
                     + "\n".join(f"- `{k}`: {m}" for k, m in vocabulary(g).items()))
    return ("# GATES\n\n" + "\n\n".join(parts)
            + "\n\n# CONTROLS\n\n" + "\n".join(f"- {cid}: {title}" for cid, title in catalogue(slug).items())
            + f"\n\n# POLICY ({slug}/{slug}.md)\n\n" + (folder / f"{slug}.md").read_text())


def squash(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def validate(doc: dict, slug: str) -> list:
    """Everything a compiled file must satisfy. No model involved."""
    errs, gs, folder = [], gates(), POLICIES / slug
    known = set(catalogue(slug))
    policy = folder / f"{slug}.md"
    haystack = squash(policy.read_text())
    inputs = doc.get("compiled_from") or {}
    if set(inputs) != {policy.name} or inputs.get(policy.name) != sha(policy):
        errs.append(f"{slug}: {policy.name} changed since the requirements were compiled; recompile")

    def sourced(where, item):
        src = squash(item.get("source") or "")
        if len(src) < 20 or src not in haystack:
            errs.append(f"{where}: `source` is not a verbatim sentence of the policy")
        if item.get("control") not in known:
            errs.append(f"{where}: {item.get('control')} is not a control of the {slug} policy")

    seen = set()
    for r in doc.get("requirements") or []:
        where = f"{slug}/{r.get('control')}/{r.get('id')}"
        if r.get("id") in seen or not re.fullmatch(r"[a-z][a-z0-9_]*", r.get("id") or ""):
            errs.append(f"{where}: id must be snake_case and unique in the policy")
        seen.add(r.get("id"))
        sourced(where, r)
        g = gs.get(r.get("gate"))
        if not g:
            errs.append(f"{where}: unknown gate {r.get('gate')!r}")
            continue
        allowed = set(vocabulary(g))
        for field in ("given", "then"):
            try:
                gate_expr.to_ts(r[field])  # walks the whole grammar; refuses anything outside it
                unknown = sorted(set(gate_expr.names(r[field])) - allowed)
            except Exception as e:  # the grammar's own error says what is wrong
                errs.append(f"{where}: `{field}` does not parse: {e}")
                continue
            if unknown:
                errs.append(f"{where}: `{field}` uses names the gate does not declare: {', '.join(unknown)}")
        if not squash(r.get("statement") or ""):
            errs.append(f"{where}: missing statement")
    for n in doc.get("not_modelled") or []:
        where = f"{slug}/{n.get('control')}/not_modelled"
        sourced(where, n)
        if not squash(n.get("needs") or ""):
            errs.append(f"{where}: must say what the gate would need")
    declared = {k: v for g in gs.values() for k, v in g["limits"].items()}
    for lim in doc.get("limits") or []:
        where = f"{slug}/limit/{lim.get('name')}"
        if squash(lim.get("source") or "") not in haystack or not lim.get("source"):
            errs.append(f"{where}: `source` is not a verbatim sentence of the policy")
        if lim.get("name") not in declared:
            errs.append(f"{where}: no gate declares this limit")
        elif declared[lim["name"]]["value"] != lim.get("value"):
            errs.append(f"{where}: the policy states {lim.get('value')}, the gate uses {declared[lim['name']]['value']}")
    return errs


def load_all() -> dict:
    """{slug: document} for every compiled policy."""
    return {p.parent.name: json.loads(p.read_text()) for p in sorted(POLICIES.glob("*/*.requirements.json"))}


def assemble(slug: str, body: dict, compiled_by: str) -> str:
    folder = POLICIES / slug
    doc = {
        "policy": slug,
        "note": f"GENERATED by scripts/compile_requirements.py from {slug}.md. Do not edit: the policy is "
                "regenerated from prompt.md, and this file is recompiled from the policy. scripts/check_gates.py proves each requirement.",
        "compiled_by": compiled_by,
        "compiled_from": {f"{slug}.md": sha(folder / f"{slug}.md")},
        "requirements": body.get("requirements") or [],
        "limits": body.get("limits") or [],
        "not_modelled": body.get("not_modelled") or [],
    }
    return json.dumps(doc, indent=1, ensure_ascii=False) + "\n"


def ask(system: str, user: str, via: str, model: str, effort: str, max_tokens: int) -> tuple:
    """One question to the model, answered with one JSON object.

    via="api" is the Anthropic SDK (CI, needs ANTHROPIC_API_KEY). via="cli" is
    the signed-in `claude` command-line tool, for a machine with no key: it
    runs with no tools, from an empty directory and without user settings, so
    nothing but the instructions and the input reaches the model."""
    if via == "cli":
        import subprocess
        import tempfile

        with tempfile.TemporaryDirectory() as empty:
            run = subprocess.run(
                ["claude", "-p", "--model", model, "--effort", effort, "--system-prompt", system,
                 "--tools", "", "--setting-sources", "project", "--output-format", "json"],
                input=user, capture_output=True, text=True, cwd=empty, timeout=900)
        if run.returncode != 0:
            raise RuntimeError(f"claude exited {run.returncode}: {(run.stderr.strip() or run.stdout.strip())[:400]}")
        reply = json.loads(run.stdout)
        if reply.get("is_error"):
            raise RuntimeError(f"claude reported an error: {str(reply.get('result'))[:400]}")
        text = reply["result"]
        served = (", ".join(sorted(reply.get("modelUsage", {}))) or model) + " via the claude command-line tool"
    else:
        import anthropic  # only this path needs the SDK

        client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
        # Same call shape as regenerate_policy.py: streamed, effort as the depth
        # control, server-side fallback if a classifier declines.
        with client.beta.messages.stream(
            model=model, max_tokens=max_tokens,
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            output_config={"effort": effort},
            system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
            messages=[{"role": "user", "content": user}],
        ) as stream:
            final = stream.get_final_message()
        if final.stop_reason in ("refusal", "max_tokens"):
            raise RuntimeError(f"model stopped with {final.stop_reason}")
        text, served = "".join(b.text for b in final.content if b.type == "text"), final.model
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
    return json.loads(text), served


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("slug", nargs="?")
    ap.add_argument("--validate", action="store_true", help="check every compiled file; no model call")
    ap.add_argument("--print-prompt", action="store_true")
    ap.add_argument("--from-json", type=pathlib.Path,
                    help="assemble from a model reply saved to a file instead of calling the API")
    ap.add_argument("--compiled-by", default=None)
    ap.add_argument("--model", default="claude-opus-5-5")
    ap.add_argument("--effort", default="high", choices=["low", "medium", "high", "xhigh", "max"])
    ap.add_argument("--max-tokens", type=int, default=64000)
    ap.add_argument("--via", default="api", choices=["api", "cli"],
                    help="api: the Anthropic SDK (CI). cli: the signed-in `claude` tool (no key needed)")
    args = ap.parse_args()

    if args.validate:
        docs = load_all()
        errs = [e for slug, doc in docs.items() for e in validate(doc, slug)]
        if errs:
            print("REQUIREMENTS FAILED:", file=sys.stderr)
            for e in errs:
                print(f"  {e}", file=sys.stderr)
            return 1
        n = sum(len(d["requirements"]) for d in docs.values())
        print(f"requirements OK: {len(docs)} compiled polic{'y' if len(docs) == 1 else 'ies'}, {n} requirements, "
              "every one sourced to policy text")
        return 0
    if not args.slug:
        ap.error("give a policy slug, or --validate")
    if args.print_prompt:
        print(INSTRUCTIONS + "\n=====\n" + user_text(args.slug))
        return 0
    if args.from_json:
        body, by = json.loads(args.from_json.read_text()), args.compiled_by or "unknown"
    else:
        body, served = ask(INSTRUCTIONS, user_text(args.slug), args.via, args.model, args.effort, args.max_tokens)
        by = f"{served}, {dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}"
    out = POLICIES / args.slug / f"{args.slug}.requirements.json"
    text = assemble(args.slug, body, by)
    errs = validate(json.loads(text), args.slug)
    if errs:
        print("The compiled requirements were rejected; nothing written:", file=sys.stderr)
        for e in errs:
            print(f"  {e}", file=sys.stderr)
        return 1
    out.write_text(text)
    print(f"wrote {out.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
