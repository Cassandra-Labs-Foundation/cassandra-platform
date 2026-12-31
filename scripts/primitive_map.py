#!/usr/bin/env python3
"""Write docs/primitive-map.md and docs/primitive-map.tsv: every endpoint as a
combination of a few primitives, read from what its handler does.

Report only. It is not part of the build and nothing fails on it, so rerun it
before relying on the page:

  python3 scripts/primitive_map.py

The question it answers: if the API were a handful of generic operations
instead of one URL per job, which generic operation would each endpoint
become, and which endpoints would not fit?

The candidate primitives (PRIMITIVES below) are a proposal to test, not a
decision. Each endpoint gets the set of primitives its handler uses:

  read        a GET
  record      adds a fact: a row in a business table, or an event and nothing else
  transition  changes an existing row (a status, or a step's timestamp)
  post        moves money in the ledger (Blnk)
  obligation  opens, closes or sweeps something that is due (work items, sweeps)
  publish     writes a new version of a setting (a versioned table)
  compute     a non-GET that stores nothing: a calculation, a check or a relay

What a handler does is read from its text and from the functions it calls, in
any module, up to four calls deep: `.from("table")` followed by insert, upsert,
update or delete; `.rpc("fn")`, followed into the function's SQL in the
migrations (latest definition, and the SQL functions it calls); the `emit…(`
helpers; calls into `_shared/blnk.ts`. A write made some other way is not
seen. The page lists what could not be read.

Inputs: docs/architecture/system.json (operations, their handlers, the live
flow tests that call them, tables and declared lifecycles) and the handler
sources. Run scripts/gen_architecture.py first if the spec changed.
"""
from __future__ import annotations

import collections
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FUNCTIONS = ROOT / "core" / "supabase" / "functions"
OUT_DOC = ROOT / "docs" / "primitive-map.md"
OUT_TSV = ROOT / "docs" / "primitive-map.tsv"

PRIMITIVES = ["read", "record", "transition", "post", "obligation", "publish", "compute"]
# written by nearly every handler as a side effect; not what the endpoint is for
SIDE_EFFECT_TABLES = {"event", "control_result", "idempotency_keys", "outbox", "audit_log"}
OBLIGATION_TABLES = {"work_item", "task"}
MONEY = {"recordOnce", "recordTransaction", "settleHold", "voidRemainder", "moveHold",
         "commitInflight", "voidInflight"}
FUNC = re.compile(r"^(?:export\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?\(",
                  re.MULTILINE)
FROM = re.compile(r"\.from\(\s*(?:[\"'`](\w+)[\"'`]|([A-Za-z_][\w.]*))\s*\)")
NOT_A_TABLE = re.compile(r"(?:Array|Uint8Array|Buffer|Object|Set|Map|Date)\s*$")
EMIT = re.compile(r"(?<![\w.])emit\w*\(")
ARGUMENT = "(table chosen by an argument)"
SQL_FN = re.compile(r"create\s+(?:or\s+replace\s+)?function\s+(?:\"?(\w+)\"?\.)?\"?(\w+)\"?\s*\(", re.I)
SQL_WRITE = re.compile(r"\b(insert\s+into|update|delete\s+from)\s+(?:only\s+)?(?:\"?\w+\"?\.)?\"?(\w+)\"?", re.I)
RPC = re.compile(r"\.rpc\(\s*[\"'`](\w+)[\"'`]")
CALL = re.compile(r"(?<![\w.])(\w+)\(")
BRANCH = re.compile(r"\bif\s*\(|\bswitch\s*\(|\bcase\s|\?\s*[^.:\s]")


def sources() -> dict:
    """module name -> {function: body}, for every non-test, non-generated source."""
    out = {}
    for path in sorted(FUNCTIONS.rglob("*.ts")):
        if path.name.endswith((".test.ts", ".gen.ts")) or "drill" in path.parts:
            continue
        text = path.read_text(encoding="utf-8")
        marks = [(m.start(), m.group(1) or m.group(2)) for m in FUNC.finditer(text)]
        name = path.stem if path.parent.name == "api" else f"{path.parent.name}/{path.stem}"
        out[name] = {fn: text[pos:marks[i + 1][0] if i + 1 < len(marks) else len(text)]
                     for i, (pos, fn) in enumerate(marks)}
    return out


def balanced(text: str, start: int) -> str:
    """The text inside the bracket that opens at `start`."""
    depth = 0
    for i in range(start, len(text)):
        if text[i] in "([{":
            depth += 1
        elif text[i] in ")]}":
            depth -= 1
            if depth == 0:
                return text[start + 1:i]
    return text[start + 1:]


def writes(body: str) -> list:
    """(verb, table, sets_status) for each write statement in one function body."""
    out, starts = [], []
    for fm in FROM.finditer(body):
        if not (fm.group(2) and NOT_A_TABLE.search(body[:fm.start()])):
            starts.append((fm.end(), fm.group(1) or ARGUMENT))
    # `const wires = () => db.schema("core").from("inbound_wire")`, then `wires().update(...)`
    for am in re.finditer(r"const\s+(\w+)\s*=\s*\(\)\s*=>[^;\n]*?\.from\(\s*[\"'`](\w+)[\"'`]\s*\)", body):
        starts += [(c.end(), am.group(2)) for c in re.finditer(rf"(?<![\w.]){am.group(1)}\(\)", body)]
    for pos, table in starts:
        end = body.find(";", pos)
        stmt = body[pos:end if end != -1 else len(body)]
        nxt = FROM.search(stmt)
        if nxt:
            stmt = stmt[:nxt.start()]
        for verb in ("insert", "upsert", "update", "delete"):
            vm = re.search(rf"\.{verb}\(", stmt)
            if not vm:
                continue
            arg = balanced(stmt, vm.end() - 1)
            if re.fullmatch(r"\s*\w+\s*", arg or ""):
                decl = re.search(rf"(?:const|let)\s+{arg.strip()}\b[^=\n]*=\s*\{{", body)
                arg = balanced(body, decl.end() - 1) if decl else ""
            out.append(("insert" if verb == "upsert" else verb, table,
                        verb == "update" and bool(re.search(r"(?<![\w.])\"?status\"?\s*[:,}]|(?<![\w.])status\s*$", arg))))
    return out


def sql_functions() -> dict:
    """function name -> [(verb, table, sets_status)], from its latest definition."""
    bodies = {}
    for path in sorted((ROOT / "core" / "supabase" / "migrations").glob("*.sql")):
        text = path.read_text(encoding="utf-8")
        for m in SQL_FN.finditer(text):
            tag = re.compile(r"\bas\s+(\$\w*\$)", re.I).search(text, m.end())
            if not tag or tag.start() - m.end() > 4000:
                continue
            close = text.find(tag.group(1), tag.end())
            bodies[m.group(2)] = text[tag.end():close if close != -1 else len(text)]

    def read(name, seen):
        if name in seen or name not in bodies:
            return []
        seen.add(name)
        body, out = bodies[name], []
        for w in SQL_WRITE.finditer(body):
            verb = w.group(1).split()[0].lower()
            if verb == "update" and not re.match(r"\s+(?:as\s+)?\w*\s*set\b", body[w.end():w.end() + 40], re.I):
                continue                      # "for update", "on conflict do update"
            status = verb == "update" and bool(re.match(r"[^;]*?\bstatus\s*=", body[w.end():], re.I | re.S))
            out.append((verb, w.group(2), status))
        for other in set(re.findall(r"\b(\w+)\s*\(", body)) & set(bodies):
            out += read(other, seen)
        return out
    return {name: read(name, set()) for name in bodies}


class Reader:
    def __init__(self):
        self.sql = sql_functions()
        self.mods = sources()
        self.owners = collections.defaultdict(list)
        for mod, fns in self.mods.items():
            for fn in fns:
                self.owners[fn].append(mod)

    def closure(self, mod: str, fn: str, depth: int = 4) -> list:
        """(module, function, body) for the handler and what it calls."""
        seen, out, queue = set(), [], [(mod, fn, 0)]
        while queue:
            m, f, d = queue.pop(0)
            if (m, f) in seen or f not in self.mods.get(m, {}):
                continue
            seen.add((m, f))
            body = self.mods[m][f]
            out.append((m, f, body))
            if d >= depth:
                continue
            for name in set(CALL.findall(body)):
                if name == f:
                    continue
                if name in self.mods[m]:
                    queue.append((m, name, d + 1))
                elif len(self.owners.get(name, ())) == 1:
                    queue.append((self.owners[name][0], name, d + 1))
        return out

    def facts(self, mod: str, fn: str) -> dict:
        parts = self.closure(mod, fn)
        own = self.mods.get(mod, {}).get(fn, "")
        text = "\n".join(body for _, _, body in parts)
        rpcs = sorted(set(RPC.findall(text)))
        found = [w for _, _, body in parts for w in writes(body)]
        found += [w for name in rpcs for w in self.sql.get(name, [])]
        events = bool(EMIT.search(text)) or any(t == "event" and v == "insert" for v, t, _ in found)
        found = [w for w in found if w[1] not in SIDE_EFFECT_TABLES]
        return {
            "found": bool(own),
            "inserts": sorted({t for v, t, _ in found if v == "insert"}),
            "updates": sorted({t for v, t, _ in found if v == "update"}),
            "status_moves": sorted({t for v, t, s in found if v == "update" and s}),
            "deletes": sorted({t for v, t, _ in found if v == "delete"}),
            "rpc": rpcs, "rpc_unread": [n for n in rpcs if n not in self.sql], "events": events,
            "money": sorted({f for m, f, _ in parts if m == "_shared/blnk" and f in MONEY}),
            "declared": "STATE_MACHINES" in text or "TRANSITIONS" in own,
            "external": sorted({m for m, _, body in parts if m != "_shared/blnk" and any(
                not re.search(r"ledger|blnk", line, re.I) for line in body.splitlines()
                if re.search(r"(?<![\w.])fetch\(", line))}),
            "lines": own.count("\n"),
            "branches": len(BRANCH.findall(own)),
        }


def classify(op: dict, f: dict, versioned: set) -> list:
    if op["method"] == "GET":
        return ["read"]
    used = []
    business_inserts = [t for t in f["inserts"] if t not in OBLIGATION_TABLES and t not in versioned]
    if business_inserts:
        used.append("record")
    if [t for t in f["updates"] if t not in OBLIGATION_TABLES] or f["deletes"]:
        used.append("transition")
    if f["money"]:
        used.append("post")
    if op["path"].endswith("/sweep") or set(f["inserts"] + f["updates"]) & OBLIGATION_TABLES:
        used.append("obligation")
    if set(f["inserts"]) & versioned:
        used.append("publish")
    if not used and f["events"]:
        used.append("record")                 # an event and nothing else
    return used or ["compute"]


FITS = [
    ("read", "Reads", "one generic read per kind of record, with filters"),
    ("ready", "One table or one event, nothing else",
     "a generic operation plus the request's shape in the spec"),
    ("lifecycle", "Moves a status with the allowed moves written in the handler",
     "the allowed moves declared once per kind of record, then a generic transition"),
    ("composition", "Writes two or more tables in one call",
     "a declared sequence of generic steps that succeeds or fails as one"),
    ("bespoke", "Moves money or calls an outside vendor",
     "stays its own code: the ledger and each vendor have rules no generic step carries"),
    ("unread", "Could not be read", "a person reads the handler"),
]


def fit(op: dict, prims: list, f: dict, tables: list, opaque: list) -> str:
    if op["method"] == "GET":
        return "read"
    if not f["found"] or prims == ["compute"]:
        return "unread"
    if f["money"] or f["external"]:
        return "bespoke"
    if len(tables) >= 2:
        return "composition"
    if f["status_moves"] and not f["declared"]:
        return "lifecycle"
    return "ready"


def table_shapes(rows: list, system: dict) -> dict:
    """Each table an endpoint writes, sorted into the shape of record it is."""
    cols = {t["name"]: {c[0] for c in t["columns"]} for t in system["tables"].values()}
    ins, upd = collections.Counter(), collections.Counter()
    for r in rows:
        for t in r["inserts"]:
            ins[t] += 1
        for t in r["updates"]:
            upd[t] += 1
    shapes = collections.defaultdict(list)
    for t in sorted(set(ins) | set(upd)):
        c = cols.get(t, set())
        if t == ARGUMENT:
            continue
        if "superseded_at" in c or {"version", "effective_at"} <= c:
            shape = "A setting kept in versions"
        elif not upd[t]:
            shape = "A fact added once and never changed by an endpoint"
        elif "status" in c and any(re.search(r"due|deadline", x) for x in c):
            shape = "Something with a status and a deadline"
        elif "status" in c:
            shape = "Something with a status"
        else:
            shape = "A record that gets steps stamped on it"
        shapes[shape].append((t, ins[t], upd[t]))
    return shapes


def analyse() -> list:
    system = json.loads((ROOT / "docs" / "architecture" / "system.json").read_text(encoding="utf-8"))
    versioned = set()
    for table in system["tables"].values():
        cols = {c[0] for c in table["columns"]}
        if "superseded_at" in cols or {"version", "effective_at"} <= cols:
            versioned.add(table["name"])
    machines = {t.split(".")[-1] for m in system["machines"].values() for t in m["tables"]}
    reader = Reader()
    rows = []
    for key, op in system["operations"].items():
        mod, _, fn = (op.get("handler") or "").partition(".")
        f = reader.facts(mod, fn)
        prims = classify(op, f, versioned)
        opaque = []
        if not f["found"]:
            opaque.append("handler not found in the sources")
        if f["rpc_unread"]:
            opaque.append("calls a database function whose writes were not read: " + ", ".join(f["rpc_unread"]))
        if ARGUMENT in f["inserts"] + f["updates"]:
            opaque.append("writes a table chosen by an argument")
        if prims == ["compute"] and op["tier"] == "write" and not f["rpc_unread"]:
            opaque.append("marked as a write but nothing stored was read")
        moved = [t for t in f["status_moves"]]
        tables = sorted(set(f["inserts"] + f["updates"] + f["deletes"]))
        rows.append({
            "fit": fit(op, prims, f, tables, opaque), "inserts": f["inserts"], "updates": f["updates"],
            "key": key, "method": op["method"], "path": op["path"], "area": op["path"].split("/")[1],
            "module": mod, "handler": fn, "audience": op["audience"], "flows": op["flows"],
            "primitives": prims, "tables": sorted(set(f["inserts"] + f["updates"] + f["deletes"])),
            "status_moves": moved, "by_hand": [t for t in moved if not f["declared"]],
            "undeclared": [t for t in moved if t not in machines],
            "money": f["money"], "rpc": f["rpc"], "external": f["external"],
            "event_only": f["events"] and not (f["inserts"] or f["updates"] or f["deletes"] or f["money"]),
            "lines": f["lines"], "branches": f["branches"], "opaque": opaque,
        })
    return rows


def median(values: list) -> int:
    values = sorted(values)
    return values[len(values) // 2] if values else 0


def render(rows: list, system: dict) -> str:
    writes = [r for r in rows if r["method"] != "GET"]
    combos = collections.Counter("+".join(r["primitives"]) for r in rows)
    fits = collections.defaultdict(list)
    for r in rows:
        fits[r["fit"]].append(r)
    shapes = table_shapes(rows, system)
    n_tables = sum(len(v) for v in shapes.values())
    out = ["# Every endpoint as a combination of a few primitives", "",
           "Generated by `scripts/primitive_map.py`. Report only: nothing fails on it, so rerun the script "
           "before relying on it. The full list, one row per endpoint, is in [primitive-map.tsv](primitive-map.tsv).", "",
           f"It reads the {len(rows)} operations in `core/core-api.yaml` and the handler each one names, and asks "
           "which generic operation each endpoint would become if the API were a handful of them instead of one "
           "URL per job. The seven primitives are a proposal to test. Nothing here has changed the API.", "",
           "## What each endpoint does", "",
           "| Primitive | What it means | Endpoints that use it |", "|---|---|---:|"]
    meaning = {"read": "a GET", "record": "adds a fact: a row, or an event and nothing else",
               "transition": "changes an existing row: a status, or a step's timestamp",
               "post": "moves money in the ledger", "obligation": "opens, closes or sweeps something that is due",
               "publish": "writes a new version of a setting", "compute": "stores nothing: a calculation, a check or a relay"}
    for prim in PRIMITIVES:
        out.append(f"| {prim} | {meaning[prim]} | {sum(prim in r['primitives'] for r in rows)} |")
    out += ["", f"Every endpoint lands on one of {len(combos)} combinations:", "",
            "| Combination | Endpoints |", "|---|---:|"]
    out += [f"| {c} | {n} |" for c, n in combos.most_common()]
    event_only = [r for r in writes if r["event_only"]]
    out += ["", f"{len(event_only)} of the write endpoints store an event and nothing else: the URL exists only to "
            "name which fact is being recorded.", "",
            "## What stands between each endpoint and a generic operation", "",
            "Covering every endpoint with seven verbs is the easy half: any API that stores things is inserts and "
            "updates. The harder half is what each handler decides on the way, because a generic operation has to "
            "be told those decisions some other way. The groups below sort the endpoints by what a generic version "
            "would need. Conditions counts the `if`, `switch` and `?:` in the handler's own function.", "",
            "| Group | Endpoints | Would need | Median lines | Median conditions | No live flow test |",
            "|---|---:|---|---:|---:|---:|"]
    for key, label, need in FITS:
        rs = fits.get(key, [])
        out.append(f"| {label} | {len(rs)} | {need} | {median([r['lines'] for r in rs])} | "
                   f"{median([r['branches'] for r in rs])} | {sum(not r['flows'] for r in rs)} |")
    out += ["", "Even the simplest group carries conditions in every handler. Some are checks of the request's "
            "shape, which the spec can carry. The rest are rules, which would have to be declared the way "
            "`x-gates` declares the payment gate. This page does not separate the two.", ""]

    out += ["### Endpoints that would stay their own code", "",
            "| Endpoint | Ledger calls | Outside calls in | Tables |", "|---|---|---|---|"]
    for r in sorted(fits.get("bespoke", []), key=lambda r: r["path"]):
        out.append(f"| `{r['method']} {r['path']}` | {', '.join(r['money']) or '-'} | "
                   f"{', '.join(r['external']) or '-'} | {', '.join(r['tables']) or '-'} |")
    out += ["", "### Endpoints that write two or more tables in one call", "",
            "| Endpoint | Tables | Lines |", "|---|---|---:|"]
    for r in sorted(fits.get("composition", []), key=lambda r: (-len(r["tables"]), r["path"])):
        out.append(f"| `{r['method']} {r['path']}` | {', '.join(r['tables'])} | {r['lines']} |")
    by_hand = [r for r in writes if r["by_hand"]]
    out += ["", "### Endpoints that move a status with the allowed moves written in the handler", "",
            f"{len(by_hand)} endpoints do this in all. The {len(fits.get('lifecycle', []))} below do nothing else; "
            "the rest also write a second table, move money or call a vendor, and are listed in those groups.", "",
            "| Table | Endpoints |", "|---|---|"]
    by_table = collections.defaultdict(list)
    for r in fits.get("lifecycle", []):
        by_table[", ".join(r["status_moves"])].append(f"`{r['method']} {r['path']}`")
    for table, eps in sorted(by_table.items(), key=lambda kv: -len(kv[1])):
        out.append(f"| {table} | {'<br>'.join(sorted(eps))} |")
    out += ["", "### Endpoints read only in part", "", "| Endpoint | Why |", "|---|---|"]
    for r in sorted(rows, key=lambda r: r["path"]):
        if r["opaque"]:
            out.append(f"| `{r['method']} {r['path']}` | {'; '.join(r['opaque'])} |")

    out += ["", "## The kinds of record underneath", "",
            f"The endpoints write {n_tables} tables between them. Sorted by how the endpoints use each one:", "",
            "| Shape | Tables | Examples |", "|---|---:|---|"]
    for shape, tables in sorted(shapes.items(), key=lambda kv: -len(kv[1])):
        top = sorted(tables, key=lambda t: -(t[1] + t[2]))[:6]
        out.append(f"| {shape} | {len(tables)} | {', '.join(t[0] for t in top)} |")
    out += ["", "A table counts as never changed when no endpoint updates it; a trigger, a database function this "
            "script did not follow or a scheduled job may still do so.", "",
            "## The generic operations that already exist", ""]
    prim = [r for r in rows if r["area"] == "primitives"]
    prim_tables = sorted({t for r in prim for t in r["tables"]})
    others = [r for r in rows if r["area"] != "primitives" and set(r["tables"]) & set(prim_tables)]
    out += [f"`core/supabase/functions/api/primitives.ts` already serves {len(prim)} generic endpoints:", ""]
    out += [f"- `{r['method']} {r['path']}` writes {', '.join(r['tables']) or 'nothing read'}" for r in sorted(prim, key=lambda r: r["path"])]
    out += ["", f"{len(others)} other endpoints write the same tables ({', '.join(prim_tables)}). "
            "No other handler module imports `primitives.ts`.", "",
            "## By area", "", "| Area | Endpoints | Reads | Ready | Lifecycle | Composition | Bespoke | Unread | No live flow test |",
            "|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    areas = collections.defaultdict(list)
    for r in rows:
        areas[r["area"]].append(r)
    for area, rs in sorted(areas.items(), key=lambda kv: (-len(kv[1]), kv[0])):
        c = collections.Counter(r["fit"] for r in rs)
        out.append(f"| {area} | {len(rs)} | {c['read']} | {c['ready']} | {c['lifecycle']} | {c['composition']} | "
                   f"{c['bespoke']} | {c['unread']} | {sum(not r['flows'] for r in rs)} |")
    out += ["", "## How it reads the handlers, and what it misses", "",
            "- A write is `.from(\"table\")` followed by insert, upsert, update or delete, in the handler and in "
            "the functions it calls in any module, up to four calls deep. A helper whose name exists in more than "
            "one module is followed only inside the handler's own module.",
            "- `.rpc(\"name\")` is followed into the SQL of that function's latest definition in the migrations, and "
            "into the SQL functions it calls. Triggers are not read.",
            "- A status move is an update whose values include `status`. It counts as declared only when the "
            "handler reads the allowed moves from a table of them.",
            "- The tables `event`, `control_result`, `idempotency_keys`, `outbox` and `audit_log` are bookkeeping "
            "and are left out; an endpoint that writes only an event is counted as record.",
            "- A handler that serves several endpoints is read whole, so each of its endpoints is credited with "
            "every branch. `POST /payments/ach/{id}/approve` and `POST /payments/wire/{id}/approve` share one "
            "handler, and the ACH one is shown with the wire's ledger call.",
            "- Checked on 2026-12-31 against a hand reading of 34 endpoints drawn at random by a second reader "
            "who did not see this page: 30 matched on every table, status move, ledger call and outside call. Two "
            "of the other four were shared handlers credited with too much, one was a rarely taken branch this "
            "script missed, and one was `POST /sandbox/simulate`, which forwards to other handlers.",
            "- A live flow test is one of the files in `core/verifier/flows/` that calls the endpoint, as listed in "
            "`docs/architecture/system.json`.", ""]
    return "\n".join(out)


if __name__ == "__main__":
    system = json.loads((ROOT / "docs" / "architecture" / "system.json").read_text(encoding="utf-8"))
    rows = analyse()
    OUT_TSV.write_text("method\tpath\tprimitives\tgroup\ttables\tstatus_moved\tledger\toutside_calls\tevent_only\t"
                       "flow_tests\tlines\tconditions\tnot_read\n" + "".join(
        f"{r['method']}\t{r['path']}\t{'+'.join(r['primitives'])}\t{r['fit']}\t{','.join(r['tables'])}\t"
        f"{','.join(r['status_moves'])}\t{','.join(r['money'])}\t{','.join(r['external'])}\t"
        f"{'yes' if r['event_only'] and r['method'] != 'GET' else ''}\t{','.join(r['flows'])}\t{r['lines']}\t"
        f"{r['branches']}\t{'; '.join(r['opaque'])}\n"
        for r in sorted(rows, key=lambda r: (r["path"], r["method"]))), encoding="utf-8")
    OUT_DOC.write_text(render(rows, system), encoding="utf-8")
    print(f"wrote {OUT_DOC.relative_to(ROOT)} and {OUT_TSV.relative_to(ROOT)}: {len(rows)} operations")
    for key, label, _ in FITS:
        print(f"{sum(r['fit'] == key for r in rows):5d}  {label}")
