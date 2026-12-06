#!/usr/bin/env python3
"""GATE: prove who can reach each route, from the spec's own declarations.

Every operation in core/core-api.yaml declares x-audience (partner, internal
or public) and optionally x-actors (the actor classes the router admits).
route_gating.test.ts already checks, by reading source text, that each route
is accounted for. This asks the stronger question — for EVERY caller there
could be (any actor class, any token scope, or no token), which routes can it
reach? — and fails when the answer contradicts the declared audience:

  no_token_reaches_only_public   a request with no token reaches a route only
                                 if the spec calls it public
  partner_reaches_only_partner   a partner token, however widely scoped,
                                 reaches a route only if the spec calls it
                                 partner or public
  partner_surface_is_reachable   every route the spec calls partner can be
                                 reached by some partner token
  scope_never_widens_class       no token scope lets an actor past a class
                                 restriction (x-actors)
  public_set_is_pinned           the public routes are exactly PUBLIC below;
                                 widening it is a reviewed change to this file

The token scope is left completely free in the proof, so the result holds for
every token that could ever be minted, not for the ones a test happened to use.

One assumption is NOT provable from the spec: an internal route with no
x-actors relies on its handler refusing partners. The proof marks each such
route `partner_kept_out_by: handler` in core/verifier/access/access.json, and
core/verifier/access/access_diff.ts discharges it by calling every one of
those handlers as a partner.

Needs z3-solver (pip install z3-solver).

  python3 scripts/check_access.py            # prove, write access.json
  python3 scripts/check_access.py --check    # prove, exit 1 if access.json is stale
"""
import argparse
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import generated  # noqa: E402
import spec_io  # noqa: E402

try:
    import z3
except ImportError:
    sys.exit("check_access.py needs z3-solver: python3 -m pip install z3-solver")

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC = ROOT / "core" / "core-api.yaml"
OUT = ROOT / "core" / "verifier" / "access" / "access.json"
ACTORS = ("partner", "cu_admin", "pynthia_ops")
AUDIENCES = ("partner", "internal", "public")
METHODS = ("get", "post", "put", "patch", "delete")

# The only routes served without authentication. Adding one is a conscious
# decision to expose a surface to the open internet.
PUBLIC = {
    "GET /compliance/dashboard",
    "GET /compliance/dashboard/data",
    "GET /compliance/dashboard/heartbeat",
    "GET /compliance/dashboard/events",
    "GET /compliance/dashboard/trace/{resourceId}",
    "POST /compliance/dashboard/flag",
}


def routes_from_spec():
    doc = spec_io.load_spec(SPEC)
    out = []
    for path in sorted(doc.get("paths") or {}):
        for method, op in sorted((doc["paths"][path] or {}).items()):
            if method not in METHODS:
                continue
            actors = op.get("x-actors") or None
            audience = op.get("x-audience")
            out.append({
                "endpoint": f"{method.upper()} {path}",
                "audience": audience,
                "actors": actors,
                "tier": op.get("x-tier"),
                "wiring": "hand" if op.get("x-route") == "hand" or "." not in op.get("x-handler", "")
                          or op.get("x-handler", "").startswith("index.ts") else "generated",
                "partner_kept_out_by": (None if audience != "internal"
                                        else "class_check" if actors else "handler"),
            })
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    routes = routes_from_spec()
    errs = []
    for r in routes:
        if r["audience"] not in AUDIENCES:
            errs.append(f"{r['endpoint']}: x-audience must be one of {AUDIENCES}, got {r['audience']!r}")
        for a in r["actors"] or []:
            if a not in ACTORS:
                errs.append(f"{r['endpoint']}: x-actors names an unknown actor class {a!r}")
    if errs:
        print("\n".join(errs), file=sys.stderr)
        return 1

    # the caller: any actor class, with or without a token, any token scope
    has_token = z3.Bool("has_token")
    actor = z3.Int("actor")
    scope_ok = z3.Bool("scope_ok")  # the token's endpoint and tier lists admit this route
    caller = z3.And(actor >= 0, actor < len(ACTORS))
    is_ = {a: actor == i for i, a in enumerate(ACTORS)}

    def reaches(r):
        """The router's rule, as declared: public skips authentication; otherwise a
        token, the class check, the scope check, and the handler's own refusal."""
        if r["audience"] == "public":
            return z3.BoolVal(True)
        class_ok = z3.Or(*[is_[a] for a in r["actors"]]) if r["actors"] else z3.BoolVal(True)
        handler_ok = z3.Not(is_["partner"]) if r["partner_kept_out_by"] == "handler" else z3.BoolVal(True)
        return z3.And(has_token, class_ok, scope_ok, handler_ok)

    def counterexample(claim):
        s = z3.Solver()
        s.add(caller, z3.Not(claim))
        if s.check() != z3.sat:
            return None
        m = s.model()
        who = ACTORS[m.eval(actor, model_completion=True).as_long()]
        tok = "with a token" if z3.is_true(m.eval(has_token, model_completion=True)) else "with no token"
        return f"a {who} caller {tok}"

    props = {k: [] for k in ("no_token_reaches_only_public", "partner_reaches_only_partner",
                              "partner_surface_is_reachable", "scope_never_widens_class")}
    for r in routes:
        reach, ep = reaches(r), r["endpoint"]
        if r["audience"] != "public":
            c = counterexample(z3.Implies(z3.Not(has_token), z3.Not(reach)))
            if c:
                props["no_token_reaches_only_public"].append(f"{ep}: reachable by {c}")
        if r["audience"] == "internal":
            c = counterexample(z3.Implies(is_["partner"], z3.Not(reach)))
            if c:
                props["partner_reaches_only_partner"].append(f"{ep}: an internal route reachable by {c}")
        if r["audience"] == "partner":
            s = z3.Solver()
            s.add(caller, is_["partner"], reach)
            if s.check() != z3.sat:
                props["partner_surface_is_reachable"].append(f"{ep}: no partner token can reach this partner route")
        for a in ACTORS:
            if r["actors"] and a not in r["actors"]:
                c = counterexample(z3.Implies(is_[a], z3.Not(reach)))
                if c:
                    props["scope_never_widens_class"].append(f"{ep}: restricted to {r['actors']}, reachable by {c}")

    declared_public = {r["endpoint"] for r in routes if r["audience"] == "public"}
    props["public_set_is_pinned"] = (
        [f"{e}: public in the spec, not pinned in check_access.py" for e in sorted(declared_public - PUBLIC)]
        + [f"{e}: pinned as public, not public in the spec" for e in sorted(PUBLIC - declared_public)])

    failed = False
    for name, bad in props.items():
        print(f"  {'PROVEN' if not bad else 'BROKEN'}  {name}")
        for b in bad:
            failed = True
            print(f"          {b}", file=sys.stderr)
    by = {k: sum(1 for r in routes if r["partner_kept_out_by"] == k) for k in ("class_check", "handler")}
    print(f"access: {len(routes)} routes; partners kept out of {by['class_check']} by the class check "
          f"and {by['handler']} by the handler (run by access_diff.ts)")
    if failed:
        return 1
    doc = {"source": "core/core-api.yaml x-audience / x-actors", "actors": list(ACTORS),
           "properties": sorted(props), "routes": routes}
    return generated.check_or_write({OUT: json.dumps(doc, indent=1) + "\n"}, check=args.check,
                                    rerun_hint="python3 scripts/check_access.py")


if __name__ == "__main__":
    sys.exit(main())
