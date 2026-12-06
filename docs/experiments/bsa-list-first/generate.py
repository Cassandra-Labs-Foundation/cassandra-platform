#!/usr/bin/env python3
"""Write a BSA policy the way CI does (meta-prompt as instructions; prompt.md
and references as input), through the local `claude` tool. `generate.py A` adds
nothing. `generate.py B` adds the draft list and asks that every line be stated.
Reads compliance/policies/bsa; writes only to this folder's out/."""
import json, sys, tempfile, pathlib
from common import OUT, ROOT, ask

sys.path.insert(0, str(ROOT / ".skills" / "policy-prep" / "scripts"))
import prepare_policy as pp  # noqa: E402

which = sys.argv[1]
folder = ROOT / "compliance" / "policies" / "bsa"
meta = (ROOT / "meta-prompt.md").read_text()
inputs, missing = pp.parse_prompt_md((folder / "prompt.md").read_text())
assert not missing, missing
with tempfile.TemporaryDirectory() as cache:  # same steps as scripts/regenerate_policy.py, cache kept out of the repo
    cmd = pp.detect_directive(inputs.design_notes)
    if cmd:
        inputs.design_notes, inputs.design_notes_source = pp.resolve_directive(cmd, ROOT, pathlib.Path(cache) / "d", {})
    else:
        inputs.design_notes_source = "literal Section 5"
    reference, stats = pp.extract_all_references(folder / "references", pathlib.Path(cache))
composite = pp.assemble_composite_prompt(meta, inputs, reference)
user = composite[len(meta.rstrip()):].lstrip("\n")
if which == "B":
    duties = json.loads((OUT / "list.json").read_text())
    user += ("\n\n---\n\nADDITIONAL INPUT: OBLIGATIONS FROM THE REGULATION TEXT\n\n"
             "Each line below is taken from one paragraph of a regulation this policy's prompt names. "
             "The policy must commit the institution to every line that applies to a federally insured "
             "credit union, with the same amounts and deadlines, inside the control it belongs to. Do not "
             "list them as an appendix and do not mention this list.\n\n"
             + "\n".join(f"- [{d['id']}] ({d['label']}) {d['requirement']}" for d in duties))
text = ask(meta, user, as_json=False)
(OUT / f"policy.{which}.md").write_text(text.rstrip() + "\n")
print(which, len(text.split()), "words; references", {k: (v if not isinstance(v, list) else len(v)) for k, v in stats.items()})
