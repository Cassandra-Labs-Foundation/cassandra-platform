#!/usr/bin/env python3
"""Render the TFE scenario coverage report.

Reads the per-scenario results that core/verifier/scenarios/support.ts writes
to .cache/scenario-coverage/<slug>.json during a run, and writes
core/verifier/scenarios/COVERAGE.md: checks passed per scenario, per step, per
framework control and per gap, plus every route the failing checks called,
classified against core/core-api.yaml:

  live      the operation is under `paths:` (it exists; the behaviour is missing)
  proposed  the operation is under `x-proposed-paths:` (designed, not built)
  not in spec  a placeholder name chosen by the test (declare it first)

Usage: python3 scripts/scenario_coverage.py [--out PATH]
"""
from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "scenario-coverage"
SPEC = ROOT / "core" / "core-api.yaml"
OUT = ROOT / "core" / "verifier" / "scenarios" / "COVERAGE.md"
CHECKLIST = ROOT / "core" / "verifier" / "scenarios" / "CHECKLIST.md"
GAPS = ROOT / "core" / "verifier" / "scenarios" / "GAPS.md"

# The one list of gaps, core and console together. Each item names the build
# that closes it and a rough size (S: a day or less, M: a few days, L: a week
# or more). Its tag is not written here: it comes from the run. An item is a
# core gap when a core check it covers failed (or a console check failed
# because the core has nothing to read), a console gap when a console check
# failed although the core has it, and both when both happened.
# `core` lists the core gap ids (G1...) the item closes.
ITEMS = {
    "T1": dict(core=["G1"], title="Per-client wire limits",
               core_build="Read each client's per-wire and daily limits from its onboarding profile in the x-gates rule instead of the fixed $25,000 daily limit; set them when the account opens.",
               console_build="Show the client's limits on the record and on each held wire.", size="M"),
    "T2": dict(core=["G3"], title="The bank approves account openings",
               core_build="Built and deployed (v161, 2026-12-25): applications stay pending, the bank releases the identity hold on current provider results, then opens the account. Still needed: a real provider result for the business and each owner and role holder, and a way to record signed savings terms.",
               console_build="An account-opening queue on Approvals and an approve control for the bank seat (needs K5).", size="M"),
    "T3": dict(core=["G4"], title="Client users and roles (administrator, approver, viewer, control person, trustee)",
               core_build="Built and deployed (v161, 2026-12-25): roles are stored, the bank's opening activates them, and wires are checked against the signed-in person. Still needed: a real provider result, without which Bright Labs' account cannot open.",
               console_build="Wire the record's \"Who can act\" panel (today \"Service not connected\") to the roles.", size="L"),
    "T4": dict(core=["G5"], title="Layered ownership: indirect shares, trace-stop reasons, beneficial owners",
               core_build="Compute effective ownership through every layer, record why a trace stops, list owners at 25% or more, and refuse an account while the chain is incomplete.",
               console_build="An ownership chart on the record with indirect shares and stop reasons.", size="M"),
    "T5": dict(core=["G6"], title="EDD category for complex ownership",
               core_build="Add complex_ownership to the EDD categories with BSA-officer sign-off.",
               console_build="", size="S"),
    "T6": dict(core=["G7"], title="Documents stored against the file",
               core_build="POST/GET /documents: store a file (formation, resolution, certification) linked to its subject.",
               console_build="A documents section on the record.", size="M"),
    "T7": dict(core=["G8"], title="Inbound wires",
               core_build="Receive inbound wires through the core: OFAC screening and an expected-activity comparison before credit.",
               console_build="Inbound wires on the account's activity (with K1).", size="L"),
    "T8": dict(core=["G9"], title="Payee callback before a first wire",
               core_build="Built and deployed (v161, 2026-12-25): operations file a verified contact and a call, and the wire waits until the call is attached. Still needed: a real call, made and filed by a person.",
               console_build="Show the callback on the wire.", size="M"),
    "T9": dict(core=["G10"], title="Risk rating, expected activity and reasons, readable by staff",
               core_build="Store expected activity and rating reasons on the CDD profile, and add a read route (GET /records/cdd-profiles?entity_id=).",
               console_build="A risk panel on the record.", size="S"),
    "T10": dict(core=["G11"], title="Data-sharing permissions: who granted, view log, revoke, readable by staff",
                core_build="Record who granted a permission, log each view, let the client revoke it, and add a read route for staff.",
                console_build="A data-sharing panel on the record with the view log.", size="M"),
    "T11": dict(core=["G12"], title="Restricted business types refused at entry",
                core_build="Refuse the framework's restricted business types when the business is created.",
                console_build="", size="S"),
    "T12": dict(core=["G13"], title="The sweep (post-pilot)",
                core_build="Model enrollments, program-bank allocations, availability, returns and reconciliation.",
                console_build="A sweep section on the account.", size="L"),
    "T13": dict(core=["G14"], title="The bank's exam record request",
                core_build="Built (demo only): request, inspection, source copy, completeness review, release, download and access log. Still needed: Win history and a check of older activity. Every full request reports both as missing, so none can be released. Win stays off on Lorenzo's instruction.",
                console_build="An exam-request queue and a release control for TFE (needs K5).", size="L"),
    "T14": dict(core=["G16"], title="Client-level lists for the bank seat: payments, alerts, referrals, support",
                core_build="Built (demo only): the bank's BSA officer lists a client's wires, alerts, referrals and support contacts while a full exam request is pending.",
                console_build="Alerts, referrals and support contacts on the record.", size="M"),
    "K1": dict(core=[], title="Wires are invisible in the console",
               core_build="",
               console_build="Show wires on the account and the record (GET /wire-transfers?account_id=, marked x-ui-surface), and add a wire page from GET /wire-transfers/{id}: status, second approver, limit exception (recommender, bank approver, limit, reason).", size="M"),
    "K2": dict(core=[], title="The review queue does not say who, how much or why",
               core_build="",
               console_build="On Approvals, name the client, the amount and the reason (over the client's limit) on each held wire, linked to the wire page.", size="S"),
    "K3": dict(core=[], title="Staff cannot act on a held wire",
               core_build="",
               console_build="A recommend control for the TFE analyst and a decide control for the bank seat, each a single-purpose server route like the compliance flag (needs K5).", size="M"),
    "K4": dict(core=[], title="EDD files are not in the console",
               core_build="A read route for EDD files (GET /bsa/edd?entity_ref=).",
               console_build="An EDD section on the record and an approve control for the bank's BSA officer (needs K5).", size="M"),
    "K5": dict(core=[], title="The console has no staff sign-in",
               core_build="",
               console_build="Staff sign-in with a seat (TFE analyst, TFE compliance, bank reviewer, bank BSA officer) mapped to the core's actor types, and the core proxy closed to anonymous browsers. Every staff action above needs it.", size="L"),
    "K6": dict(core=[], title="The OFAC result and the time of the check are not shown",
               core_build="",
               console_build="Show each verification's provider, OFAC result and time on the record (the console already reads them).", size="S"),
    "K7": dict(core=[], title="Staff cannot run the record export",
               core_build="",
               console_build="An export control on the record calling POST /members/{id}/records/export (needs K5).", size="S"),
    "K10": dict(core=[], title="Search misses clients created in the last minutes",
                core_build="",
                console_build="Search the core directly (GET /entities by name) instead of the cached book, or read the book fresh when a search finds nothing.", size="S"),
    "K8": dict(core=[], title="E-sign consent and disclosure delivery are not visible",
               core_build="Read routes for e-sign consents and delivered disclosures by client.",
               console_build="A consents and disclosures section on the record.", size="S"),
    "K9": dict(core=[], title="Statements are not visible",
               core_build="A read route for generated statements by account.",
               console_build="Statements on the account page.", size="S"),
}

# Which decision in DECISIONS.md each gap waits on, and the plain question for
# the TFE team. Keep in step with DECISIONS.md.
DECISIONS = {
    "Q1": "Payment limits per client: who sets them, per wire or per day, from the risk rating?",
    "Q2": "Does every pilot account wait for the bank's approval before it opens?",
    "Q3": "Does the core keep each client's users and roles (administrator, approver, viewer, control person)?",
    "Q4": "How is layered ownership counted (indirect shares, trusts, where the trace stops)?",
    "Q5": "A due-diligence category for layered ownership, signed off by the bank's BSA officer?",
    "Q6": "Which documents are kept in the pilot, and what are they linked to?",
    "Q7": "Inbound wires in the pilot: simulated receipt with real screening, or the real rail?",
    "Q8": "The payee callback: who calls, for which wires, and does it hold the wire?",
    "Q9": "Which expected-activity fields are kept, and how are rating reasons recorded?",
    "Q10": "Is investor sharing in the pilot? (Framework v0.6 says no.)",
    "Q11": "Who supplies the restricted business types, and is a match refused or reviewed?",
    "Q12": "The sweep stays post-pilot?",
    "Q13": "The bank's record request: export through TFE only or direct reads, which sections, which window?",
}
SCENARIO_NOTES = {
    "s3": " Framework v0.6 keeps the sweep out of the pilot, so its open boxes are expected.",
    "s4": " Each part of the record is checked with the bank's own login.",
}
GAP_DECISION = {
    "G1": "Q1", "G3": "Q2", "G4": "Q3", "G5": "Q4", "G6": "Q5", "G7": "Q6", "G8": "Q7",
    "G9": "Q8", "G10": "Q9", "G11": "Q10", "G12": "Q11", "G13": "Q12", "G14": "Q13", "G16": "Q13",
}
RESULTS = ["pass", "gap", "blocked", "error"]


def templates(section: dict) -> list[tuple[re.Pattern, str, set[str]]]:
    out = []
    for path, ops in (section or {}).items():
        rx = re.compile("^" + re.sub(r"\\\{[^}]+\\\}", "[^/]+", re.escape(path)) + "$")
        out.append((rx, path, {m.upper() for m in (ops or {}) if m in
                               {"get", "post", "put", "patch", "delete"}}))
    return out


def classify(method: str, path: str, live, proposed) -> tuple[str, str]:
    bare = path.split("?")[0]
    for kind, table in (("live", live), ("proposed", proposed)):
        for rx, tpl, methods in table:
            if rx.match(bare) and method in methods:
                return kind, tpl
    for rx, tpl, _ in live:
        if rx.match(bare):
            return "live (other method)", tpl
    # a placeholder route: show its shape, not this run's ids
    shape = "/".join("{id}" if (seg == "" and i) or re.search(r"\d.*[_-]|[_-].*\d", seg) else seg
                     for i, seg in enumerate(bare.split("/")))
    return "not in spec", shape


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--checklist", type=Path, default=CHECKLIST)
    args = ap.parse_args()

    spec = yaml.safe_load(SPEC.read_text())
    live, proposed = templates(spec.get("paths")), templates(spec.get("x-proposed-paths"))
    runs = [json.loads(p.read_text()) for p in sorted(CACHE.glob("s*.json"))]
    if not runs:
        raise SystemExit(f"no results in {CACHE}; run scripts/scenarios.sh first")

    L: list[str] = []
    w = L.append
    w("# Scenario coverage")
    w("")
    w("Generated by `scripts/scenario_coverage.py` from the last live run of "
      "`scripts/scenarios.sh`. Do not edit by hand.")
    w("")
    w("Each scenario step is split into checks, one per thing the story asks for. "
      "**pass**: the core does it today. **gap**: a named gap (see README.md's ledger) "
      "stops it. **blocked**: an earlier step it needs did not pass, so it was not "
      "measured. **error**: something that should already work broke, or the test is wrong.")
    w("")
    w("A check marked *stand-in* passed only because the test substituted something "
      "the story does not say (named in the table).")
    w("")
    w("## Summary")
    w("")
    w("| Scenario | Run at (UTC) | Checks | pass | of which stand-in | gap | blocked | error | Steps fully passing |")
    w("|---|---|---|---|---|---|---|---|---|")
    tot = defaultdict(int)
    for r in runs:
        n = defaultdict(int)
        for c in r["checks"]:
            n[c["result"]] += 1
            tot[c["result"]] += 1
            if c["result"] == "pass" and c["stand_in"]:
                n["stand_in"] += 1
                tot["stand_in"] += 1
        sp = sum(1 for s in r["steps"] if s["result"] == "pass")
        w(f"| {r['slug']}: {r['name'].split(': ', 1)[-1]} | {r['ran_at'][:16].replace('T', ' ')} | "
          f"{len(r['checks'])} | {n['pass']} | {n['stand_in']} | {n['gap']} | {n['blocked']} | {n['error']} | "
          f"{sp}/{len(r['steps'])} |")
    w(f"| **all** | | **{sum(tot[k] for k in RESULTS)}** | **{tot['pass']}** | **{tot['stand_in']}** | **{tot['gap']}** | "
      f"**{tot['blocked']}** | **{tot['error']}** | |")
    w("")

    by_gap: dict[str, dict] = defaultdict(lambda: {"checks": [], "routes": {}})
    by_ctl: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for r in runs:
        for c in r["checks"]:
            for ctl in c["controls"] or ["(fixture)"]:
                by_ctl[ctl][c["result"]] += 1
            if c["result"] == "gap":
                g = by_gap[c["gap"]]
                g["checks"].append((r["slug"], c))
                for call in c["calls"]:
                    if call["status"] >= 300 or call["status"] == 0:
                        kind, tpl = classify(call["method"], call["path"], live, proposed)
                        g["routes"][f"{call['method']} {tpl}"] = (kind, call["status"])

    for r in runs:
        w(f"## {r['slug']}: {r['name'].split(': ', 1)[-1]}")
        w("")
        w("| Step | Check | Result | Gap | Note |")
        w("|---|---|---|---|---|")
        for c in r["checks"]:
            note = c["stand_in"] and f"*stand-in:* {c['stand_in']}" or ""
            if c["result"] in ("error", "blocked"):
                note = (note + " " if note else "") + c["message"].replace("|", "\\|").replace("\n", " ")[:160]
            w(f"| {c['step']} | {c['label']} | {c['result']} | {c['gap'] or ''} | {note} |")
        w("")

    w("## By gap")
    w("")
    w("Route kinds: *live* = in `paths:` (built; the behaviour is missing), *proposed* = in "
      "`x-proposed-paths:` (designed, not built), *not in spec* = a placeholder name the test chose.")
    w("")
    w("| Gap | Checks it stops | Scenarios | Routes called (kind, status) |")
    w("|---|---|---|---|")
    for gap in sorted(by_gap, key=lambda g: (len(g), g)):
        g = by_gap[gap]
        scen = ", ".join(sorted({s for s, _ in g["checks"]}))
        routes = "; ".join(f"`{k}` ({v[0]}, {v[1]})" for k, v in sorted(g["routes"].items())) or "(no call failed: behaviour)"
        w(f"| {gap} | {len(g['checks'])} | {scen} | {routes} |")
    w("")

    w("## By framework control")
    w("")
    w("| Control | pass | gap | blocked | error |")
    w("|---|---|---|---|---|")
    for ctl in sorted(by_ctl):
        n = by_ctl[ctl]
        w(f"| {ctl} | {n['pass']} | {n['gap']} | {n['blocked']} | {n['error']} |")
    w("")
    args.out.write_text("\n".join(L))
    console = json.loads((CACHE / "console.json").read_text()) if (CACHE / "console.json").exists() else None
    items = gap_items(runs, console)
    args.checklist.write_text(checklist(runs, console, items))
    GAPS.write_text(gaps_md(runs, console, items))
    print(f"wrote {args.out.relative_to(ROOT)}: {sum(tot[k] for k in RESULTS)} checks, "
          + ", ".join(f"{k} {tot[k]}" for k in RESULTS))


def gap_items(runs: list[dict], console: dict | None) -> dict[str, dict]:
    """Each ITEMS entry with this run's failures and its tag: core, console or both."""
    out = {}
    core_of = {g: k for k, v in ITEMS.items() for g in v["core"]}
    fails = defaultdict(lambda: {"core": [], "console": [], "console_core": []})
    for r in runs:
        for c in r["checks"]:
            if c["result"] == "gap" and c["gap"] in core_of:
                fails[core_of[c["gap"]]]["core"].append((r["slug"], c))
    for c in (console or {}).get("checks", []):
        if c["result"] != "pass" and c.get("item"):
            fails[c["item"]]["console"].append(c)
            if c["core"] != "has":
                fails[c["item"]]["console_core"].append(c)
    for k, v in ITEMS.items():
        f = fails.get(k)
        if not f or not (f["core"] or f["console"]):
            continue
        core_part = bool(f["core"] or f["console_core"])
        console_part = bool(f["console"])
        tag = "both" if core_part and console_part else ("core" if core_part else "console")
        out[k] = {**v, "id": k, "tag": tag, "core_fails": f["core"], "console_fails": f["console"]}
    return out


def _where(slug: str, step: str) -> str:
    return f"{slug.upper()} " + ("end state" if step == "end" else f"step {step}")


def gaps_md(runs: list[dict], console: dict | None, items: dict[str, dict]) -> str:
    L: list[str] = []
    w = L.append
    ran = max(r["ran_at"] for r in runs)[:10]
    w("# TFE scenarios: gaps in the core and the console")
    w("")
    w(f"Generated by `scripts/scenario_coverage.py` from the live run of {ran}: the scenarios "
      "against the core API, then the same steps walked as staff in the banking console "
      f"({(console or {}).get('base', 'not run')}, bank charter). Do not edit by hand.")
    w("")
    w("- **core gap**: the core lacks an endpoint, a rule or the data.")
    w("- **console gap**: the core has it, the console doesn't show it or let staff act on it.")
    w("- **both**: the core part and the console part are both missing.")
    w("- Size: **S** a day or less, **M** a few days, **L** a week or more.")
    w("")
    w("Where a decision is still open, the checks test what the scenario and framework v0.6 "
      "expect; the assumption is written at each step in CHECKLIST.md.")
    w("")
    for tag, head in (("core", "Core gaps"), ("console", "Console gaps"), ("both", "Both")):
        sel = [v for v in items.values() if v["tag"] == tag]
        w(f"## {head} ({len(sel)})")
        w("")
        if not sel:
            w("None in this run.")
            w("")
            continue
        w("| Id | Gap | Where it shows | Build to close it | Size |")
        w("|---|---|---|---|---|")
        for v in sel:
            where = list(dict.fromkeys([_where(sl, c["step"]) for sl, c in v["core_fails"]] +
                                       [_where(c["scenario"], c["step"]) for c in v["console_fails"]]))
            build = []
            if tag in ("core", "both") and v["core_build"]:
                build.append(f"**Core:** {v['core_build']}")
            if tag in ("console", "both") and v["console_build"]:
                build.append(f"**Console:** {v['console_build']}")
            dec = ", ".join(dict.fromkeys(GAP_DECISION[g] for g in v["core"] if g in GAP_DECISION))
            title = v["title"] + (f" *(assumed: {dec})*" if dec else "")
            w(f"| {v['id']} | {title} | {', '.join(where)} | {' '.join(build)} | {v['size']} |")
        w("")
    return "\n".join(L)


def checklist(runs: list[dict], console: dict | None, items: dict[str, dict]) -> str:
    """The checks as a checklist: ticked = works today, API and console side by side."""
    L: list[str] = []
    w = L.append
    api_all = [c for r in runs for c in r["checks"]]
    con_all = (console or {}).get("checks", [])
    ran = max(r["ran_at"] for r in runs)[:10]
    w("# TFE scenarios: what works today, in the core and in the console")
    w("")
    w(f"Run live on {ran}: each scenario against the demo core's API, then walked as staff in the "
      f"banking console against the same records. **Core: {sum(c['result'] == 'pass' for c in api_all)} "
      f"of {len(api_all)} checks pass. Console: {sum(c['result'] == 'pass' for c in con_all)} of "
      f"{len(con_all)} pass.** Generated by `scripts/scenario_coverage.py`; do not edit by hand.")
    w("")
    w("- **[x]** works today. *(stand-in)* means it passed only because the test substituted "
      "something the story does not say.")
    w("- **[ ]** a gap. Its id (T1, K1, ...) points to the gap list at the end, which says "
      "whether it is a core gap, a console gap or both, and what would close it.")
    w("- *Assumed:* a decision is still open, so the check tests what the scenario and "
      "framework v0.6 expect.")
    w("")
    core_item = {g: k for k, v in ITEMS.items() for g in v["core"]}
    for r in runs:
        name = r["name"].split(": ", 1)[-1]
        mine = [c for c in con_all if c["scenario"] == r["slug"]]
        rp = sum(c["result"] == "pass" for c in r["checks"])
        cp = sum(c["result"] == "pass" for c in mine)
        w(f"## {name[0].upper() + name[1:]}")
        w("")
        w(f"Core: {rp} of {len(r['checks'])} pass. Console: {cp} of {len(mine)} pass."
          + SCENARIO_NOTES.get(r["slug"], ""))
        titles = {s["id"]: s["title"] for s in r["steps"]}
        order = list(dict.fromkeys([c["step"] for c in r["checks"]] + [c["step"] for c in mine]))
        for step in order:
            label = "Fixture" if step == "0" else ("End state" if step == "end" else f"Step {step}")
            title = re.sub(r"^(fixture|end state): ", "", titles.get(step, ""))
            w("")
            w(f"**{label}:** {title}" if title else f"**{label}**")
            w("")
            assumed = []
            for c in [c for c in r["checks"] if c["step"] == step]:
                if c["result"] == "pass":
                    extra = f" *(stand-in: {c['stand_in']})*" if c["stand_in"] else ""
                    w(f"- [x] Core: {c['label']}{extra}")
                else:
                    item = core_item.get(c["gap"] or "")
                    tag = item or {"blocked": "not measured", "error": "test or core error"}.get(c["result"], c["gap"])
                    w(f"- [ ] Core: {c['label']} — *{tag}*")
                    if c.get("assumption"):
                        assumed.append(c["assumption"])
            for c in [c for c in mine if c["step"] == step]:
                verb = "Console (act)" if c["kind"] == "act" else "Console"
                if c["result"] == "pass":
                    w(f"- [x] {verb}: {c['label']}")
                else:
                    w(f"- [ ] {verb}: {c['label']} — *{c.get('item') or 'gap'}: {c['finding']}*")
            for a in dict.fromkeys(assumed):
                label, sep, text = a.partition(":")
                w(f"- *Assumed ({label}):* {text.strip()}" if sep else f"- *Assumed:* {a}")
        w("")
    w("## The gaps")
    w("")
    for tag, head in (("core", "Core gaps"), ("console", "Console gaps"), ("both", "Both (core and console)")):
        sel = [v for v in items.values() if v["tag"] == tag]
        w(f"### {head} ({len(sel)})")
        w("")
        for v in sel:
            build = []
            if tag in ("core", "both") and v["core_build"]:
                build.append(f"Core: {v['core_build']}")
            if tag in ("console", "both") and v["console_build"]:
                build.append(f"Console: {v['console_build']}")
            w(f"- **{v['id']}. {v['title']}** ({v['size']}). {' '.join(build)}")
        w("")
    w("## Open decisions the checks assume an answer to")
    w("")
    w("Details and recommendations: `core/verifier/scenarios/DECISIONS.md`.")
    w("")
    for d, q in DECISIONS.items():
        w(f"- **{d}.** {q}")
    w("")
    return "\n".join(L)


if __name__ == "__main__":
    main()
