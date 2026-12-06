#!/usr/bin/env python3
"""Grade one policy against the draft list: grade.py current|A|B.
Each duty and prohibition gets stated / missing / contradicted; a verdict that
quotes the policy is only counted if plain code finds the quote in it."""
import json, re, sys
from concurrent.futures import ThreadPoolExecutor
from common import OUT, ROOT, ask, squash

SYSTEM = """\
You check a credit union's policy document against duties taken from the text
of federal regulations. For each duty id decide whether the policy states it.

- "stated": the policy commits the institution to this duty with the same
  amounts and deadlines. `quote` is ONE sentence, list item or table cell
  copied character for character from the policy that says so.
- "contradicted": the policy says something that cannot hold together with the
  duty. `quote` is the conflicting text, copied character for character.
- "missing": the policy does not say it. A general statement about the topic
  without the specific duty is "missing". `quote` is null.
- "not_applicable": the duty cannot apply to a federally insured credit union
  (it binds casinos, the Postal Service, travellers, or other persons only).
`why` is a few words. Do not be generous: a regulator reads only the policy.

Reply with one JSON object and nothing else:
{"verdicts": [{"id": ..., "verdict": ..., "quote": ..., "why": ...}]}
"""
which = sys.argv[1]
path = ROOT / "compliance/policies/bsa/bsa.md" if which == "current" else OUT / f"policy.{which}.md"
policy = path.read_text()
hay = squash(policy)
duties = [d for d in json.loads((OUT / "list.json").read_text()) if d["label"] in ("duty", "prohibition")]
chunks = [duties[i:i + 30] for i in range(0, len(duties), 30)]

def one(chunk):
    user = ("# DUTIES\n\n" + "\n".join(f"- id `{d['id']}`: {d['requirement']}\n  regulation text: \"{d['text'][:700]}\""
                                       for d in chunk) + f"\n\n# POLICY DOCUMENT\n\n{policy}")
    got = {v["id"]: v for v in ask(SYSTEM, user)["verdicts"]}
    rows = []
    for d in chunk:
        v = got.get(d["id"]) or {"verdict": "missing", "why": "no verdict returned"}
        verdict, quote = v.get("verdict"), squash(v.get("quote") or "")
        if verdict in ("stated", "contradicted") and (len(quote) < 20 or quote not in hay):
            verdict, v = "missing", {**v, "why": "quote not found in the policy; counted as missing"}
        rows.append({"id": d["id"], "requirement": d["requirement"], "verdict": verdict,
                     "quote": quote or None, "why": v.get("why")})
    return rows

with ThreadPoolExecutor(6) as pool:
    rows = [r for part in pool.map(one, chunks) for r in part]
cites = sorted(set(re.sub(r"\s+", " ", c) for c in re.findall(r"\d+ (?:CFR|U\.?S\.?C\.?) (?:Part |§+ ?)?\d+[\w.]*", policy)))
controls = re.findall(r"^## ([A-Z]+-\d+) — (.+?)(?: \{#.*)?$", policy, re.M)
from collections import Counter
out = {"policy": which, "words": len(policy.split()), "verdicts": Counter(r["verdict"] for r in rows),
       "controls": controls, "citations": cites, "rows": rows}
(OUT / f"grade.{which}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
print(which, out["words"], "words", dict(out["verdicts"]), len(controls), "controls", len(cites), "citations")
