#!/usr/bin/env python3
"""Draft list of what the law requires. Code has already split each section
into paragraphs (fetch.py); the model only labels each paragraph. Run twice
(build_list.py 1, build_list.py 2) to see how stable the labels are."""
import json, sys
from concurrent.futures import ThreadPoolExecutor
from common import OUT, ask, sections

SYSTEM = """\
You label the paragraphs of one section of a US federal regulation for a
federally insured credit union. You are given the whole section, one paragraph
per line, each with an id. Use only the text.

Give every paragraph id exactly one label:

  duty         the paragraph itself states something a bank or credit union
               must do
  prohibition  it states something a bank or credit union must not do
  exception    it takes a case out of a duty or prohibition, or grants a
               permission or safe harbour
  detail       it only lists the contents of a report, record or program that
               another paragraph requires, or says where or in what form to file
  neither      a definition, a heading, a statement of purpose, a duty on the
               government or on persons that are not banks or credit unions,
               or an amendment note

For duty, prohibition and exception also write `requirement`: one plain
sentence saying what must happen, with every amount and deadline the paragraph
gives. For detail and neither, requirement is null.

Reply with one JSON object and nothing else:
{"labels": [{"id": ..., "label": ..., "requirement": ...}]}
"""
run = sys.argv[1]

def one(sec):
    user = (f"# {sec['citation']} — {sec['heading']}\n\n"
            + "\n".join(f"[{p['id']}] {p['text']}" for p in sec["paragraphs"]))
    got = {x["id"]: x for x in ask(SYSTEM, user)["labels"]}
    rows = []
    for p in sec["paragraphs"]:
        x = got.get(p["id"]) or {"label": "unlabelled", "requirement": None}
        rows.append({"id": p["id"], "marker": p["marker"], "label": x["label"],
                     "requirement": x.get("requirement"), "text": p["text"]})
    print(sec["citation"], len(rows), flush=True)
    return rows

with ThreadPoolExecutor(8) as pool:
    rows = [r for part in pool.map(one, sections()) for r in part]
(OUT / f"labels.run{run}.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False) + "\n")
from collections import Counter
print(Counter(r["label"] for r in rows))
