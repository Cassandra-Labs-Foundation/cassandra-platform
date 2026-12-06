#!/usr/bin/env python3
"""
endpoint_backing_oracle.py — an endpoint a control depends on cannot be deleted for free
(IMMUTABLE eval harness; added 2026-12-05 with Lorenzo's yes).

The gap it closes: the control oracle asks only whether a cited code is REGISTERED (an event or
field exists in the spec). Nothing asked whether any endpoint still PRODUCES the event. So
deleting an endpoint lowered complexity and closed its contract gap at no cost, even when it was
the only thing emitting an event a control cites.

The rule: every event code that (a) the controls cite and (b) the core's endpoint code emits
must appear in the `x-emits` of at least one operation under `paths:`.

  (a) comes from the frozen demand (demand.json), which the spec cannot change.
  (b) comes from crosswalk-emitted-events.json, which is read from the handler source, not from
      the spec. So removing an operation cannot shrink the required set; it can only leave a
      required code with no producer, which is one violation per code.

`x-emits` is stamped by scripts/gen_endpoint_events.py and is never written by hand or by a loop
move. Codes emitted outside the endpoint code (the Blnk reconciler) are not required here. A
cited code the endpoint code emits but the stamper placed on no endpoint counts as a violation:
fix the attribution, do not exempt the code.
"""
from __future__ import annotations

import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
INVENTORY = os.path.join(REPO_ROOT, "crosswalk-emitted-events.json")
API_PREFIX = "core/supabase/functions/api/"
METHODS = ("get", "post", "put", "patch", "delete")


def emitted_by_endpoint_code(path: str = INVENTORY) -> set:
    """Codes the endpoint code emits, per the inventory read from the handler source."""
    inv = json.load(open(path, encoding="utf-8"))
    codes = {r["code"] for r in inv.get("literal", []) if r.get("source", "").startswith(API_PREFIX)}
    for t in inv.get("templated", []):
        if t.get("source", "").startswith(API_PREFIX):
            codes |= set(t.get("expands_to", []))
    return codes


def backed_codes(doc: dict | None) -> set:
    out: set = set()
    for methods in ((doc or {}).get("paths") or {}).values():
        for m, op in (methods or {}).items():
            if m in METHODS and isinstance(op, dict):
                out |= set(op.get("x-emits") or [])
    return out


def evaluate(doc: dict | None, demand: dict, inventory_path: str = INVENTORY) -> dict:
    required = set(demand["codes"]) & emitted_by_endpoint_code(inventory_path)
    unbacked = sorted(required - backed_codes(doc))
    return {"required_count": len(required), "unbacked_count": len(unbacked), "unbacked": unbacked}
