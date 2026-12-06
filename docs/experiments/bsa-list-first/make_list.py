#!/usr/bin/env python3
"""Compare the two labelling runs and write the draft list (run 1's duties,
prohibitions and exceptions)."""
import json
from collections import Counter
from common import OUT
a, b = (json.loads((OUT / f"labels.run{n}.json").read_text()) for n in (1, 2))
assert [r["id"] for r in a] == [r["id"] for r in b]
keep = ("duty", "prohibition", "exception")
diff = [(x, y) for x, y in zip(a, b) if x["label"] != y["label"]]
in_out = [(x, y) for x, y in diff if (x["label"] in keep) != (y["label"] in keep)]
lst = [r for r in a if r["label"] in keep]
(OUT / "list.json").write_text(json.dumps(lst, indent=1, ensure_ascii=False) + "\n")
stab = {"paragraphs": len(a), "run1": Counter(r["label"] for r in a), "run2": Counter(r["label"] for r in b),
        "labels_differ": len(diff), "in_list_in_one_run_only": len(in_out),
        "kinds_of_difference": Counter(f"{x['label']} / {y['label']}" for x, y in diff).most_common(),
        "examples": [{"id": x["id"], "run1": x["label"], "run2": y["label"], "text": x["text"][:200]} for x, y in in_out[:8]]}
(OUT / "stability.json").write_text(json.dumps(stab, indent=1, ensure_ascii=False) + "\n")
print(json.dumps({k: v for k, v in stab.items() if k != "examples"}, indent=1))
print("list:", Counter(r["label"] for r in lst))
