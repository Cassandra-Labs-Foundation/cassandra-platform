#!/usr/bin/env python3
"""Policy C: start from the current policy and change only the control sections
that are missing a duty from the list, by adding to them. Everything else is
kept byte for byte, by construction. Reads compliance/policies/bsa/bsa.md and
out/grade.current.json; writes out/policy.C.md and out/section.json."""
import json, re
from concurrent.futures import ThreadPoolExecutor
from common import OUT, ROOT, ask

policy = (ROOT / "compliance/policies/bsa/bsa.md").read_text()
parts = re.split(r"(?m)^(?=## )", policy)           # [front matter, section, section, ...]; "".join(parts) == policy
assert "".join(parts) == policy
heads = {m.group(1): i for i, p in enumerate(parts) if (m := re.match(r"## ([A-Z]+-\d+) — ", p))}
titles = {cid: parts[i].split("\n", 1)[0] for cid, i in heads.items()}
grade = json.loads((OUT / "grade.current.json").read_text())
texts = {d["id"]: d["text"] for d in json.loads((OUT / "list.json").read_text())}
missing = [r for r in grade["rows"] if r["verdict"] == "missing"]

ASSIGN = """\
You assign duties taken from federal regulations to the sections of a credit
union's policy. For each duty id choose the ONE section whose subject it
belongs to, from the list of section headings given. Use the id exactly as
written (for example BSA-08). Reply with one JSON object and nothing else:
{"assign": [{"id": ..., "section": ...}]}
"""
got = ask(ASSIGN, "# SECTIONS\n\n" + "\n".join(titles.values()) + "\n\n# DUTIES\n\n"
          + "\n".join(f"- id `{r['id']}`: {r['requirement']}" for r in missing))
where = {a["id"]: a["section"] for a in got["assign"]}
by_section = {}
for r in missing:
    by_section.setdefault(where.get(r["id"]) if where.get(r["id"]) in heads else None, []).append(r)
unplaced = by_section.pop(None, [])

REVISE = """\
You revise ONE section of a credit union's policy so that it also states some
duties it currently leaves out. You are given the section and the duties, each
with the regulation text it comes from.

Rules:
- Return the whole section, and nothing else: no commentary, no code fence.
- Keep the first line (the heading) exactly as it is.
- Keep every existing line exactly as it is, character for character, in the
  same order. You may only ADD lines: new sentences as new paragraphs or list
  items, or new table rows, placed in the sub-part of the section where they
  belong.
- For each duty, add the least text that commits the institution to it with
  the same amounts and deadlines as the regulation text. Match the section's
  existing voice and format. Do not mention that anything was added and do not
  refer to a list.
- Add nothing else.
"""

def lines(t):
    return [x for x in t.split("\n") if x.strip()]

def revise(cid):
    old = parts[heads[cid]]
    duties = by_section[cid]
    user = ("# DUTIES TO STATE\n\n" + "\n".join(
                f"- {r['requirement']}\n  regulation text ({r['id'].rsplit(' p', 1)[0]}): \"{texts[r['id']][:900]}\"" for r in duties)
            + "\n\n# SECTION\n\n" + old)
    note = ""
    for attempt in (1, 2):
        new = ask(REVISE, user + note, as_json=False).strip("\n")
        new = re.sub(r"^```\w*\n|\n```$", "", new)
        it, lost = iter(lines(new)), []
        for ln in lines(old):                       # every old line must survive, in order
            if not any(ln == x for x in it):
                lost.append(ln); it = iter(lines(new))
        if not lost:
            tail = old[len(old.rstrip("\n")):]         # keep the section's own trailing blank lines
            return cid, new.rstrip("\n") + tail, {"duties": len(duties), "attempts": attempt, "kept": True,
                                                    "lines_added": len(lines(new)) - len(lines(old)),
                                                    "words_added": len(new.split()) - len(old.split())}
        note = ("\n\n# YOUR LAST ATTEMPT WAS REJECTED\n\nThese existing lines were changed or removed. "
                "Keep them exactly:\n" + "\n".join(lost[:10]))
    return cid, old, {"duties": len(duties), "attempts": 2, "kept": False, "lines_lost": len(lost)}

with ThreadPoolExecutor(8) as pool:
    results = list(pool.map(revise, by_section))
report = {}
for cid, text, info in results:
    parts[heads[cid]] = text
    report[cid] = info
new_policy = "".join(parts)
(OUT / "policy.C.md").write_text(new_policy)
(OUT / "section.json").write_text(json.dumps(
    {"missing_duties": len(missing), "unplaced": [r["id"] for r in unplaced], "sections": report,
     "assignment": where}, indent=1) + "\n")
print("missing duties", len(missing), "| unplaced", len(unplaced), "| sections touched", len(report), "of", len(heads))
for cid, info in sorted(report.items()):
    print(" ", cid, info)
