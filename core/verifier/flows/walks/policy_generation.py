"""Regenerate the banking catalogue and follow a member check through review."""
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[4]
POLICIES = Path("compliance/policies")
MEMBER = POLICIES / "member/member.md"
# Ordered catalogue. Includes status predicates, precise clock text, timers,
# original caller fields, outputs and file ownership. First pinned in this checkout
# before migration (1fe6b05073f9...). Re-pinned on 2026-12-31 after the redraft of
# 19 policies: the same 1,232 rows in a new order, compared as an unordered
# collection against the committed catalogue. No trigger, status, input, outcome,
# timer, control or file changed. Six deadline texts lost one space before a
# semicolon ("30 days ; suspended..." became "30 days; suspended..."): IS-07,
# IC-05, IP-04, IP-06, IP-09 and IP-12.
# Re-pinned on 2027-01-01 (was 8eb65a13e5f3...) by an agent other than the builder,
# after five policies were redrafted: the same 1,232 rows compared as an unordered
# collection, 174 of them in a new position. One deadline text lost one space before
# a semicolon in LQ-11 ("24 hours ; after-hours..." became "24 hours; after-hours...").
# Re-pinned on 2027-01-02 (was 4054955a061e...) by an agent other than the builder,
# after the BSA policy was redrafted: the same 1,232 rows compared as an unordered
# collection, 57 of them in a new position, all inside BSA-02 to BSA-21. No trigger,
# status, input, outcome, deadline text, timer, control or file changed.
BASELINE = "95fccd508a7e1f08b48c83555b1ecb9788622f6b9255ec29017398c0f22f51a2"
# Sorted unique api_references. First pinned from the pre-migration catalogue at
# 9e428bb (2,933 codes, 9d995f51...). Re-pinned on 2026-12-31 to 2,863 codes after
# 70 codes cited only outside event rows were accepted as gone pending review.
# No code was added. See core/policy-regeneration-dropped-codes.md.
# Re-pinned on 2027-01-01 (was 2c88ae7b09c9...) to 2,864 codes by an agent other
# than the builder, after five policies were redrafted. No code was lost. One was
# gained, the registered event task.overdue, cited by CA-05, RS-01 and RS-10.
# Re-pinned on 2027-01-02 (was 20a6d04f7a59...) to 2,865 codes by an agent other
# than the builder, after the BSA policy was redrafted. No code was lost. One was
# gained, the registered event inbound_wire.credited, cited by BSA-05 in its
# system behaviour text and in no event row.
DEMAND = "46bb9d07e44f32d14783bfab4aacde4c58584e88816c898bdb42638ec46f2ef3"
# Sorted unregistered codes from the same catalogue. Not re-pinned on 2026-12-31.
GAPS = "f0773255000352fbbe0ea4e3355f453a1180048f95a6836ea4ecffd71fd783b6"
# Independent of the checked-in generated files. These pin the 2026-12-28
# contract and the per-event bindings checked against the local review host.
WRITE_CONTRACT = "8f96338c5a7169cefae1564bc98778a35970d8e17da8d7be549148dfac43ae2b"
# Re-pinned on 2026-12-31 (was dc5e8d9847bc...): the same 1,232 bindings as the
# 2026-12-28 catalogue, each still on the same row, in the redraft's new row order.
# The six spacing-only deadline changes above are not part of a binding.
# Re-pinned on 2027-01-01 (was 42a1db4b4c82...) by an agent other than the builder,
# after five policies were redrafted: the same 1,232 bindings, each still on the
# same row, in the new row order. No binding was added, removed or changed.
# Re-pinned on 2027-01-02 (was 3e8d921ebb78...) by an agent other than the builder,
# after the BSA policy was redrafted: the same 1,232 bindings, each still on the
# same row, in the new row order. No binding was added, removed or changed.
REVIEW_BINDINGS = "0180a37919435aa2fc28fc55a58d06c52e5474e7793cda0fdb1341078136c620"
WRITES = set("""
    amortize assess assess_charge cash_count checkpoint close_period cohort_close consent
    coverage index_population issue_entry limits liquidity_close lock_estate maturity
    measure plan_audits portfolio post_ledger price_options reconcile reconcile_variance
    record_sweep restrictions revise_text score_attempt seal temporary_limit
    publish commit_resolved route_exception
""".split())


def require(condition, detail):
    if not condition:
        raise SystemExit(f"Policy generation walk failed: {detail}")


def run(*args, cwd=ROOT):
    return subprocess.check_output([sys.executable, "-B", *args], cwd=cwd, text=True, timeout=180,
                                   env={"PATH": os.environ["PATH"], "HOME": str(cwd)})


def reject(*args, cwd):
    result = subprocess.run([sys.executable, "-B", *args], cwd=cwd, text=True, timeout=180,
                            capture_output=True, env={"PATH": os.environ["PATH"], "HOME": str(cwd)})
    if result.returncode:
        require("FATAL:" in result.stderr or "ValueError:" in result.stderr,
                f"unexpected command error {result.stderr[-500:]}")
    return result.returncode != 0


def read(path):
    return json.loads(path.read_text())


def fingerprint(value):
    return sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def vocabulary_check(work):
    vocabulary = work / "core-vocabulary.json"
    run("scripts/parse_core_api.py", "-o", vocabulary)
    notes = run(".skills/vocabulary/scripts/extract_vocabulary.py", "-i", vocabulary)
    api = read(vocabulary).get("policy_api", {})
    require(set(api.get("writes", {})) == WRITES, "standard policy vocabulary lacks the 31-write API")
    require(fingerprint(api["writes"]) == WRITE_CONTRACT,
            "changed write fields, keys, roles, edition requirements or lifecycle operations")
    require(api == read(ROOT / vocabulary.name).get("policy_api"), "stale published policy vocabulary")
    require("policy_decision.check_result" in notes, "verification result absent from design notes")
    for name in ("Party", "Resource", "Event", "Obligation", "Decision", "Evidence", "Finding"):
        require("Policy" + name in api["objects"], f"missing shared object {name}")
    require(len(api["stages"]) == 49, "missing start or action requirements")


def compile_policy(work, *options):
    run("scripts/regenerate_policy.py", *options, "--project-root", work, cwd=work)


def events_row(text, trigger, produced=None):
    """One EVENTS row, found by its codes. A redraft may reword the row or indent the table."""
    rows = [s for s in text.splitlines()
            if s.lstrip().startswith("|") and s.count("|") == 5 and f"`{trigger}`" in s.split("|")[1]
            and (produced is None or f"`{produced}`" in s.split("|")[3])]
    require(len(rows) == 1, f"expected one {trigger} row, found {len(rows)}")
    return rows[0]


def without_input(row, mention):
    """The row with one input taken out of its What's-needed cell, wherever it sits in the cell."""
    cells = row.split("|")
    require(mention in cells[2], f"missing input example {mention}")
    cells[2] = cells[2].replace(mention, "")
    return "|".join(cells)


def rejected_drafts(work):
    member = work / MEMBER
    original = member.read_text()
    row = events_row(original, "verification.completed", "member.activated")
    provider = "`policy_decision.check_result` `from verification`"
    require(provider in row and "`approved`" in row, "missing activation example")
    drafts = {
        "no controls": "Unable to prepare the member policy.\n",
        "lost controls": original[:original.index("## MP-02 ")],
        "lost denial row": original.replace(events_row(original, "verification.denied") + "\n", ""),
        "short row": original.replace(row, "|".join(row.split("|")[:3]) + "|"),
        "pending activation": original.replace(row, row.replace("`approved`", "`pending`")),
        "missing provider": original.replace(row, without_input(row, provider)),
        "missing approval source": original.replace(
            row, without_input(row, "`policy_decision.status_code` `from verification`")),
        "missing eligibility": original.replace(
            row, without_input(row, "`policy_decision.determination` `from member`")),
    }
    for label, mention in {
        "unknown field": "`policy_decision.unknown`",
        "missing selector": "`policy_decision.check_result`",
        "wrong selector": "`policy_decision.check_result` `from member`",
        "combined selector": "`policy_decision.check_result from verification`",
        "unquoted selector": "policy_decision.check_result from verification",
    }.items():
        drafts[label] = original.replace(row, row.replace(provider, mention))
    accepted = []
    for label, draft in drafts.items():
        member.write_text(draft)
        if reject("scripts/regenerate_policy.py", "member", "--compile-only", cwd=work):
            require(member.read_text() == draft, f"wrote failed draft for {label}")
        else:
            accepted.append(label)
    member.write_text(original)
    require(not accepted, f"accepted invalid member drafts {accepted}")


def coverage_after_install(work, loop):
    """Follow the installed policy through the author's demand and gap reports."""
    measured = json.loads(run(loop, "measure", "--slug", "member", cwd=work))
    run(loop, "snapshot", "--tag", "after", cwd=work)
    report = json.loads(run("core/core-api-loop/prepare/control_oracle.py", "--json", cwd=work))
    controls = extract(work)
    require(controls == read(ROOT / "controls.json")["controls"], "install changed the published catalogue")
    demand, gaps = {}, set()
    for control in controls:
        refs = control["api_references"]
        gaps.update(refs["unregistered"])
        for code in refs["all"]:
            entry = demand.setdefault(code, {"policies": set(), "controls": set()})
            entry["policies"].add(control["policy"])
            entry["controls"].add(control["control_id"])
    expected = {code: {k: sorted(v) for k, v in entry.items()} for code, entry in demand.items()}
    require(fingerprint(sorted(expected)) == DEMAND and fingerprint(sorted(gaps)) == GAPS,
            "changed original transport demand or unregistered codes")
    require(report["unregistered"] == sorted(gaps) and report["demand_codes"] == len(expected)
            and report["unregistered_count"] == len(gaps),
            f"oracle reports {report['demand_codes']} codes and {report['unregistered_count']} gaps, "
            f"expected {len(expected)} codes and {len(gaps)} gaps")
    for tag in ("before", "after"):
        snapshot = read(work / f"core/core-api-loop/.regen/demand.{tag}.json")
        require(snapshot["codes"] == expected, f"{tag} snapshot changed source codes or citing controls")
        require(measured[tag] == {"codes": len(expected), "controls": len(controls)}
                and measured[f"unregistered_{tag}"] == len(gaps), f"incorrect {tag} coverage in measure")
    require(measured["codes_added"] == measured["codes_removed"] == measured["unregistered_delta"] == 0,
            "install changed reported demand")


def replacement(work):
    member = work / MEMBER
    before = member.read_text()
    draft = work / "member.generated.md"
    loop = "core/core-api-loop/regenerate.py"
    command = (loop, "apply", "member", "--from", draft)
    original = before.replace("`policy_decision.check_result` `from verification`",
                              "`verification.provider_result`")
    draft.write_text(original)
    run(loop, "snapshot", "--tag", "before", cwd=work)
    run(*command, cwd=work)
    require(member.read_text() == before and draft.read_text() == original,
            "install did not compile a valid draft or changed its source")
    coverage_after_install(work, loop)
    delayed = original.replace("Same business day as CIP pass", "Seven days after CIP pass")
    require(delayed != original, "activation deadline example missing")
    draft.write_text(delayed)
    require(reject(*command, cwd=work), "replacement delayed the activation deadline")
    require(member.read_text() == before and draft.read_text() == delayed,
            "failed install changed the published policy or draft")


def extract(work):
    run("scripts/extract_controls.py", "--root", work, cwd=work)
    return read(work / "controls.json")["controls"]


def catalogue(controls):
    keys = ("trigger_event", "required_inputs", "produced_events", "deadline_text", "deadline_timer")
    rows, stages, files = [], [], set()
    bindings = []
    for control in controls:
        files.add(control["source_file"])
        for rule, event in zip(control["control_rules"], control["events"], strict=True):
            rows.append([control["source_file"], control["uid"], [rule[k] for k in keys],
                         event["trigger"].get("status")])
            inputs = event.get("policy_inputs", [])
            require(sorted({i["source"] for i in inputs}) == rule["required_inputs"],
                    f"lost source context for {control['uid']} {rule['trigger_event']}")
            gate = event.get("action_gate")
            bindings.append([inputs, event["producers"], gate])
            if gate:
                stages.append(gate)
            if control["uid"] == "member:MP-01" and "member.activated" in rule["produced_events"]:
                require(any(i["source"] == "verification.provider_result"
                            and i["path"] == "policy_decision.check_result"
                            and i["selector"] == "verification" for i in inputs), "wrong provider context")
                require(gate and gate["act"] == "member.activated" and not gate["begin"]
                        and gate["required_inputs"] == ["verification.provider_result"]
                        and gate["prerequisites"]["trigger_status"] == "approved"
                        and set(gate["prerequisites"]["inputs"]) ==
                        {"verification.status", "member.eligibility.determined"}
                        and event["trigger"]["status"] == "approved",
                        "provider match could bypass approval for activation")
    require((len(files), len(controls), len(rows)) == (29, 333, 1232), "incomplete catalogue")
    require(fingerprint(rows) == BASELINE,
            "changed triggers, status predicates, caller inputs, outcomes, deadlines or ownership")
    producers = [groups for _, groups, _ in bindings if groups]
    layouts = {(p["write"], p["layout"]) for groups in producers for group in groups.values() for p in group}
    require(len(producers) == 441 and len(layouts) == 116 and len({w for w, _ in layouts}) == 28,
            "changed the number of producer-backed rules, layouts or active writers")
    require(len(stages) == 49 and sum(bool(s["begin"]) for s in stages) == 23,
            "start or action requirements changed")
    protected = [(s["policy"], s["control_id"], s["protective_outcome"]["event"])
                 for s in stages if s.get("protective_outcome")]
    require(protected == [("privacy", "PR-08", "disposal.held")],
            "only continuation of a verified legal hold may have a protective outcome")
    require(fingerprint(bindings) == REVIEW_BINDINGS,
            "changed input paths, selectors, ordered writes or decision conditions")
    return files


def regenerate(work):
    # Reintroduce a legacy table cell in a copy. A no-op on today's already
    # published outputs must fail just as a regeneration that drifts would.
    member = work / MEMBER
    line = events_row(member.read_text(), "verification.completed", "member.activated")
    cells = line.split("|")
    # The row's own wording stays, so the recompiled file can be compared byte for byte.
    for shared, legacy in (("`policy_decision.status_code` `from verification`", "`verification.status`"),
                           ("`policy_decision.check_result` `from verification`", "`verification.provider_result`"),
                           ("`policy_decision.determination` `from member`", "`member.eligibility.determined`")):
        require(shared in cells[2], f"missing input example {shared}")
        cells[2] = cells[2].replace(shared, legacy)
    member.write_text(member.read_text().replace(line, "|".join(cells)))
    compile_policy(work, "--all")
    require("`policy_decision.check_result` `from verification`" in member.read_text(),
            "member table was not regenerated")
    controls = extract(work)
    files = catalogue(controls)
    require(controls == read(ROOT / "controls.json")["controls"], "stale published controls")
    first = {path: (work / path).read_bytes() for path in files}
    compile_policy(work, "--all")
    for path in files:
        require(first[path] == (work / path).read_bytes() == (ROOT / path).read_bytes(),
                f"drift on regeneration of {path}")
    require(extract(work) == controls, "repeat extraction changed obligations")
    run("scripts/check_control_collisions.py", cwd=work)
    run("scripts/build_dashboard.py", cwd=work)
    run("scripts/build_dashboard.py", "--check", cwd=work)
    manifest = read(work / "ui/public/compliance-manifest.json")
    visible = {c["uid"] for p in manifest["policies"] for c in p["controls"]}
    require(all(c["uid"] in visible for c in controls), "dashboard dropped controls")


def fresh(work):
    slug = "verification-review"
    folder = work / POLICIES / slug
    folder.mkdir()
    target = folder / f"{slug}.md"
    # This control did not exist in any retained trial. The second version
    # changes the requested fact while keeping the identifier and event.
    for field, expected in (("provider_result", "check_result"), ("status", "status_code")):
        source = f"verification.{field}"
        target.write_text(
            "## VR-01 - Verify declined application\n\n**EVENTS:**\n\n"
            "| When | What's needed | Produced (and logged) | Within |\n"
            "|---|---|---|---|\n"
            f"| CIP denied (`verification.denied`) | `{source}` | Review rejection | Same business day |\n"
        )
        compile_policy(work, slug, "--compile-only")
        require(f"`policy_decision.{expected}` `from verification`" in target.read_text(),
                f"new policy did not follow {source}")
        control = next(c for c in extract(work) if c["uid"] == f"{slug}:VR-01")
        rule, = control["control_rules"]
        require(rule["required_inputs"] == [source] and rule["deadline_text"] == "Same business day",
                f"new policy lost source or clock for {source}")


def changed_api(work):
    """Run last. Keep the published vocabulary and the previous prompt cache in place."""
    def prepare():
        result = json.loads(run(".skills/policy-prep/scripts/prepare_policy.py", "member", cwd=work))
        return (work / result["composite_prompt_path"]).read_text()

    before = prepare()
    require("31 existing writes" in before and "policy_decision.check_result" in before,
            "ordinary prompt is missing the banking API")
    spec = work / "core/core-api.yaml"
    prefix, declaration = spec.read_text().split("x-policy-api:", 1)
    spec.write_text(prefix + "x-policy-api:" + declaration.replace(
        "        check_result:\n", "        outcome_of_check:\n", 1))
    after = prepare()
    require("policy_decision.outcome_of_check" in after and "policy_decision.check_result" not in after,
            "prompt still recommends the previous API after the source changed")
    target = work / POLICIES / "verification-review/verification-review.md"
    target.write_text(target.read_text().replace("`policy_decision.status_code` `from verification`",
                                                 "`verification.provider_result`"))
    compile_policy(work, "verification-review", "--compile-only")
    require("`policy_decision.outcome_of_check` `from verification`" in target.read_text(),
            "draft used the published vocabulary instead of the current spec")
    stale_report(work)


def stale_report(work):
    """The spec now leads the published vocabulary. Ask for coverage anyway."""
    oracle = "core/core-api-loop/prepare/control_oracle.py"
    result = subprocess.run([sys.executable, "-B", oracle, "--json"], cwd=work, text=True, timeout=180,
                            capture_output=True, env={"PATH": os.environ["PATH"], "HOME": str(work)})
    require(result.returncode and "is behind core/core-api.yaml" in result.stderr
            and "`python3 scripts/parse_core_api.py`" in result.stderr,
            f"coverage report did not name the rebuild after the API changed: {result.stderr[-300:]}")
    # Finish the rename in the published policies, rebuild and ask again.
    for path in (work / POLICIES).rglob("*.md"):
        text = path.read_text()
        if "`policy_decision.check_result`" in text:
            path.write_text(text.replace("`policy_decision.check_result`", "`policy_decision.outcome_of_check`"))
    run("scripts/parse_core_api.py", cwd=work)
    extract(work)
    # Exact: every code, the controls and policies citing it, and every gap.
    agreed = run("scripts/check_demand_parity.py", cwd=work)
    require("coverage report and catalogue agree" in agreed, f"after the rebuild: {agreed[-300:]}")


def main():
    with tempfile.TemporaryDirectory(prefix="cassandra-policy-walk-") as directory:
        work = Path(directory)
        vocabulary_check(work)
        for path in (POLICIES, Path("scripts"), Path(".skills/policy-prep/scripts"),
                     Path(".skills/vocabulary/scripts")):
            shutil.copytree(ROOT / path, work / path, ignore=shutil.ignore_patterns("references", "__pycache__"))
        for path in ("core/core-api.yaml", "meta-prompt.md", "vocab-migration.json",
                     "core/core-api-loop/regenerate.py", "core/core-api-loop/prepare/control_oracle.py"):
            (work / path).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / path, work / path)
        replacement(work)
        rejected_drafts(work)
        regenerate(work)
        fresh(work)
        changed_api(work)
    print("Policy generation walk passed. Original obligations and fresh verification inputs retained.")


if __name__ == "__main__":
    main()
