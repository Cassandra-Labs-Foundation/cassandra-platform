#!/usr/bin/env python3
"""Read what each endpoint returns from its handler and write it into the spec as the
operation's success response. No model: the same handlers always give the same shapes.

Source:  core/supabase/functions/api/*.ts (the handler named by each operation's x-handler)
Output:  responses.<200|201|202> on each operation in core/core-api.yaml, marked
         `x-generated-from: handler`

How a response is read. A handler ends with `jsonResponse(<body>, <status>, requestId)`. The
reader takes every such call whose status is 200, 201 or 202 and works out the field names of
<body>, following it wherever the code builds it:

  an object literal            { data: { id, approved } }
  a variable                   const successBody = { ... }
  a helper function            wireReadResponse(row)   -> the object it returns
  a spread                     { ...row, extra }       -> the fields of row
  a database row               const { data: row } = await db.from(t).select("a, b")
  a typed value                (row: WireReadRow)      -> the fields of the type
  a list                       rows.map(toResponse)    -> an array of that shape
  a handler that hands off     return transition(...)  -> that function's responses

Names only. Types are not inferred, and a part that cannot be followed (`select("*")`, a value
from another service) is left open rather than guessed: a shape with nothing readable is not
written, so the operation stays a gap in architecture-baseline.json instead of being papered
over.

A success response written by hand (no marker) is kept while its field names are exactly what
the reader finds. One that disagrees is replaced and listed, but only when the reader followed
the whole response; where part of it could not be followed the hand-written shape stays and is
listed as unconfirmed. Error responses are never touched. scripts/check_response_shapes.py holds every shape to what the live flow tests read.

  python3 scripts/gen_response_shapes.py            # stamp the spec
  python3 scripts/gen_response_shapes.py --check    # exit 1 if a generated shape is stale
  python3 scripts/gen_response_shapes.py --report   # print what would be written, change nothing
"""
import argparse
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import spec_io  # noqa: E402
import build_crosswalk as bc  # noqa: E402
import gen_endpoint_events as events  # noqa: E402
from check_request_shapes import balanced, split_top, resolve as schema_props  # noqa: E402

SPEC = events.SPEC
API = events.API
MARK = "x-generated-from"
SUCCESS = ("200", "201", "202")
PLACEHOLDER = "2XX"
MAX_DEPTH = 7
CHAIN = ("filter", "slice", "sort", "reverse", "concat", "toSorted")
IDENT = re.compile(r"^[A-Za-z_$][\w$]*$")

# A shape is None (cannot be read), or
#   {"fields": {name: shape|None}}            an object
#   {"item": shape|None}                      a list


def merge(a, b):
    if a is None:
        return b
    if b is None:
        return a
    if "item" in a or "item" in b:
        if "item" in a and "item" in b:
            return {"item": merge(a["item"], b["item"])}
        return a if "item" in a else b
    fields = dict(a["fields"])
    for k, v in b["fields"].items():
        fields[k] = merge(fields.get(k), v)
    out = {"fields": fields}
    if a.get("open") or b.get("open"):
        out["open"] = True
    return out


class Ctx:
    """Where an expression is being read: a module, the text of one function, and what the
    function's parameters were called with."""
    def __init__(self, reader, module, text, bind=None):
        self.reader, self.module, self.text, self.bind = reader, module, text, bind or {}


class Reader:
    def __init__(self):
        self.cache, self._text, self._types = {}, {}, None

    # ---- source lookups
    def module_text(self, module):
        if module not in self._text:
            path = API / f"{module}.ts"
            self._text[module] = bc.COMMENT.sub("", path.read_text()) if path.exists() else ""
        return self._text[module]

    def function(self, module, name):
        """(module, text) of a function visible from `module`, or None."""
        info = events.module_info(module, self.cache)
        if not info:
            return None
        if name in info[0]:
            return module, info[0][name]
        if name in info[1]:
            target, real = info[1][name]
            target = target.replace("./", "").replace(".ts", "")
            other = events.module_info(target, self.cache)
            if other and real in other[0]:
                return target, other[0][real]
        return None

    def type_fields(self, name, seen=()):
        """Field names of an interface or object type declared anywhere in the api folder."""
        if self._types is None:
            self._types = {}
            for path in sorted(API.glob("*.ts")):
                text = self.module_text(path.stem)
                for m in re.finditer(r"\b(?:interface|type)\s+([A-Z]\w*)\b([^{=;]*)(=?)\s*\{", text):
                    body = balanced(text, m.end() - 1)
                    if body:
                        self._types.setdefault(m.group(1), (m.group(2), body))
        if name not in self._types or name in seen:
            return None
        heritage, body = self._types[name]
        fields = {}
        for parent in re.findall(r"\b([A-Z]\w*)\b", heritage.replace("extends", "")):
            got = self.type_fields(parent, seen + (name,))
            if got:
                fields.update(got["fields"])
        for entry in re.split(r"[;\n]", _flatten(body[1:-1])):
            m = re.match(r'^\s*(?:readonly\s+)?["\']?([A-Za-z_]\w*)["\']?\??\s*:', entry)
            if m:
                fields[m.group(1)] = None
        return {"fields": fields} if fields else None

    def const_string(self, module, name):
        m = re.search(r"\bconst\s+%s\s*(?::[^=]+)?=\s*" % re.escape(name), self.module_text(module))
        if not m:
            return None
        stmt = self.module_text(module)[m.end():m.end() + 4000].split(";", 1)[0]
        parts = re.findall(r'["`\']([^"`\']*)["`\']', stmt)
        return " ".join(parts) if parts else None

    # ---- reading an expression
    def read(self, expr, ctx, depth=0):
        if depth > MAX_DEPTH or expr is None:
            return None
        expr = _strip(expr)
        if not expr:
            return None
        alts = _split_op(expr, "??") or _split_op(expr, "||")
        if alts:
            out = None
            for part in alts:
                out = merge(out, self.read(part, ctx, depth + 1))
            return out
        tern = _ternary(expr)
        if tern:
            return merge(self.read(tern[0], ctx, depth + 1), self.read(tern[1], ctx, depth + 1))
        cast = _split_op(expr, " as ")
        if cast and len(cast) == 2:
            got = self.read(cast[0], ctx, depth + 1)
            if got:
                return got
            t = re.match(r"^([A-Z]\w*)(\[\])?$", cast[1].strip())
            if t:
                fields = self.type_fields(t.group(1))
                return {"item": fields} if t.group(2) and fields else fields
            return None
        if expr.startswith("{"):
            lit = balanced(expr, 0)
            return self.literal(lit, ctx, depth) if lit == expr else None
        if expr.startswith("["):
            lit = balanced(expr, 0, "[", "]")
            if lit != expr:
                return None
            item = None
            for part in split_top(lit[1:-1]):
                item = merge(item, self.read(part[3:] if part.startswith("...") else part, ctx, depth + 1))
                if part.startswith("...") and item and "item" in item:
                    item = item["item"]
            return {"item": item}
        if IDENT.match(expr):
            return self.name(expr, ctx, depth)
        # receiver.method(args) at the end of the expression
        tail = _last_call(expr)
        if tail:
            receiver, method, args = tail
            if receiver is None:
                return self.call(method, args, ctx, depth)
            if method == "map" and args:
                return {"item": self.mapped(receiver, args[0], ctx, depth)}
            if method in CHAIN:
                return self.read(receiver, ctx, depth + 1)
        return None

    def literal(self, lit, ctx, depth):
        fields, is_open = {}, False
        for entry in split_top(lit[1:-1]):
            if entry.startswith("..."):
                got = self.read(entry[3:], ctx, depth + 1)
                if got and "fields" in got:
                    is_open = is_open or bool(got.get("open"))
                    for k, v in got["fields"].items():
                        fields[k] = merge(fields.get(k), v)
                else:
                    is_open = True      # a spread that could not be followed
                continue
            m = re.match(r'^["\']?([A-Za-z_]\w*)["\']?\s*(?::\s*(.*))?$', entry, re.S)
            if not m:
                continue
            key, value = m.group(1), m.group(2)
            sub = None
            # look inside a value only where it is itself a structure; a plain name is a leaf
            # unless it is the payload (`data`), which is always followed
            if value is None:
                sub = self.name(key, ctx, depth + 1) if key == "data" else None
            elif key == "data" or _strip(value)[:1] in "{[" or _last_call(_strip(value)):
                sub = self.read(value, ctx, depth + 1)
            fields[key] = merge(fields.get(key), sub)
        return {"fields": fields, "open": True} if is_open else {"fields": fields}

    def name(self, name, ctx, depth):
        if depth > MAX_DEPTH:
            return None
        if name in ctx.bind:
            expr, outer, element = ctx.bind[name]
            got = self.read(expr, outer, depth + 1) if outer else None
            if element:
                got = got.get("item") if got and "item" in got else None
            if got:
                return got
        text = ctx.text
        # const name: T = expr;
        for m in re.finditer(r"\b(?:const|let|var)\s+%s\s*(?::\s*([^=;]+?))?\s*=(?!=)" % re.escape(name), text):
            got = self.read(_statement(text, m.end()), ctx, depth + 1)
            if not got and m.group(1):
                got = self.typed(m.group(1))
            if got:
                return got
        # const { data: name } = await db.from(t).select("a, b")
        for m in re.finditer(r"\b(?:const|let)\s*\{([^}]*)\}\s*=\s*await\b", text):
            binds = [b.strip() for b in m.group(1).split(",")]
            if f"data: {name}" in binds or (name == "data" and "data" in binds):
                got = self.query(_statement(text, m.end()), ctx)
                if got:
                    return got
        # a parameter or a declared variable with a type
        m = re.search(r"[(,]\s*%s\??\s*:\s*([A-Z]\w*(?:\[\])?)" % re.escape(name), text)
        if m:
            return self.typed(m.group(1))
        return None

    def typed(self, annotation):
        t = re.match(r"^\s*(?:Array<)?([A-Z]\w*)>?(\[\])?\s*(?:\|\s*null)?\s*$", annotation)
        if not t:
            return None
        fields = self.type_fields(t.group(1))
        is_list = bool(t.group(2)) or annotation.strip().startswith("Array<")
        return {"item": fields} if is_list and fields else fields

    def query(self, stmt, ctx):
        """Columns of a `db.from(..).select(..)` statement: one row, or a list of rows."""
        selects = re.findall(r"\.select\(\s*([^)]*?)\s*\)", stmt)
        if not selects:
            return None
        arg = selects[-1].strip().rstrip(",").strip()
        text = None
        if re.match(r"^[A-Z_][A-Z0-9_]*$", arg):
            text = self.const_string(ctx.module, arg)
        else:
            m = re.match(r'^["`\']([^"`\']*)["`\']', arg)
            text = m.group(1) if m else None
        if not text or "*" in text:
            return None
        fields = {}
        for col in split_top(text):
            m = re.match(r"^\s*([a-z_]\w*)\s*(?::|\(|$)", col.strip())
            if m:
                fields[m.group(1)] = None
        if not fields:
            return None
        row = {"fields": fields}
        return row if re.search(r"\.(?:single|maybeSingle)\(", stmt) else {"item": row}

    def mapped(self, receiver, fn, ctx, depth):
        fn = fn.strip()
        if IDENT.match(fn):
            return self.call(fn, [("__element__", receiver)], ctx, depth)
        m = re.match(r"^(?:async\s*)?\(?\s*([A-Za-z_$][\w$]*)[^)=]*\)?\s*=>\s*(.*)$", fn, re.S)
        if not m:
            return None
        inner = Ctx(self, ctx.module, ctx.text, dict(ctx.bind))
        inner.bind[m.group(1)] = (receiver, ctx, True)
        body = _strip(m.group(2))
        if body.startswith("{") and not _looks_like_object(body):
            got = None
            for ret in _returns(body):
                got = merge(got, self.read(ret, inner, depth + 1))
            return got
        return self.read(body, inner, depth + 1)

    def call(self, fn, args, ctx, depth):
        if fn in ("structuredClone", "Object.freeze"):
            return self.read(args[0], ctx, depth + 1) if args else None
        found = self.function(ctx.module, fn)
        if not found:
            return None
        module, text = found
        inner = Ctx(self, module, text, {})
        params = _params(text)
        for i, param in enumerate(params):
            if i < len(args):
                arg = args[i]
                inner.bind[param] = (arg[1], ctx, True) if isinstance(arg, tuple) else (arg, ctx, False)
        got = None
        for ret in _returns(_body(text)):
            got = merge(got, self.read(ret, inner, depth + 1))
        return got

    # ---- reading a handler
    def responses(self, module, fn):
        """{status: shape} for the success responses a handler can return."""
        found = self.function(module, fn)
        if not found:
            return None
        out = {}
        self._scan(Ctx(self, found[0], found[1], {}), out, set(), 0)
        return out

    def _scan(self, ctx, out, seen, depth):
        text = ctx.text
        for m in re.finditer(r"\bjsonResponse\(", text):
            call = balanced(text, m.end() - 1, "(", ")")
            args = split_top(call[1:-1]) if call else []
            if not args:
                continue
            for status in self._statuses(args[1] if len(args) > 1 else "200", ctx):
                shape = self.read(args[0], ctx)
                if shape and "fields" in shape and shape["fields"]:
                    out[status] = merge(out.get(status), shape)
        if depth >= 2:
            return
        # the handler hands off: `return other(...)` / `return await other(...)`
        for m in re.finditer(r"\breturn\s+(?:await\s+)?([A-Za-z_]\w*)\(", text):
            name = m.group(1)
            if name == "jsonResponse" or name in seen:
                continue
            found = self.function(ctx.module, name)
            if not found or "jsonResponse(" not in found[1]:
                continue
            call = balanced(text, m.end() - 1, "(", ")")
            args = split_top(call[1:-1]) if call else []
            inner = Ctx(self, found[0], found[1], {})
            for i, param in enumerate(_params(found[1])):
                if i < len(args):
                    inner.bind[param] = (args[i], ctx, False)
            self._scan(inner, out, seen | {name}, depth + 1)

    def _statuses(self, expr, ctx):
        expr = expr.strip()
        if IDENT.match(expr) and expr in ctx.bind:
            expr = ctx.bind[expr][0].strip()
        found = re.findall(r"\b(20[012])\b", expr)
        if re.fullmatch(r"20[012]", expr):
            return [expr]
        if found and re.search(r"\?", expr) and not re.search(r"\b[1345]\d\d\b", expr):
            return sorted(set(found))
        return []


# ---- small text helpers

def _flatten(text):
    """Blank out nested braces so a type body can be split on its own separators."""
    out, depth = [], 0
    for ch in text:
        if ch in "{[(<":
            depth += 1
        elif ch in "}])>":
            depth = max(0, depth - 1)
        out.append(ch if depth == 0 or ch == "\n" and depth == 0 else (" " if depth else ch))
    return "".join(out)


def _strip(expr):
    expr = expr.strip().rstrip(";").strip()
    while True:
        if expr.startswith("await "):
            expr = expr[6:].strip()
        elif expr.startswith("(") and balanced(expr, 0, "(", ")") == expr:
            expr = expr[1:-1].strip()
        else:
            return expr


def _top_level(expr):
    """Yield (index, char) for characters outside brackets and quotes."""
    depth, quote, i = 0, None, 0
    while i < len(expr):
        ch = expr[i]
        if quote:
            if ch == "\\":
                i += 1
            elif ch == quote:
                quote = None
        elif ch in "\"'`":
            quote = ch
        elif ch in "{[(":
            depth += 1
        elif ch in "}])":
            depth -= 1
        elif depth == 0:
            yield i, ch
        i += 1


def _split_op(expr, op):
    cuts = [i for i, _ in _top_level(expr) if expr.startswith(op, i)]
    if not cuts:
        return None
    parts, start = [], 0
    for i in cuts:
        parts.append(expr[start:i])
        start = i + len(op)
    parts.append(expr[start:])
    return [p for p in (x.strip() for x in parts)] if all(p.strip() for p in parts) else None


def _ternary(expr):
    q = next((i for i, ch in _top_level(expr) if ch == "?" and expr[i:i + 2] not in ("?.", "??")
              and expr[i - 1:i] != "?"), None)
    if q is None:
        return None
    rest = expr[q + 1:]
    depth = 0
    for i, ch in _top_level(rest):
        if ch == "?" and rest[i:i + 2] not in ("?.", "??"):
            depth += 1
        elif ch == ":":
            if depth == 0:
                return rest[:i], rest[i + 1:]
            depth -= 1
    return None


def _last_call(expr):
    """(receiver or None, method, [args]) when the expression ends in a call."""
    if not expr.endswith(")"):
        return None
    depth, quote, start = 0, None, None
    i = 0
    while i < len(expr):
        ch = expr[i]
        if quote:
            if ch == "\\":
                i += 1
            elif ch == quote:
                quote = None
        elif ch in "\"'`":
            quote = ch
        elif ch in "{[(":
            if ch == "(" and depth == 0:
                start = i
            depth += 1
        elif ch in "}])":
            depth -= 1
        i += 1
    if start is None or balanced(expr, start, "(", ")") != expr[start:]:
        return None
    head = expr[:start]
    m = re.search(r"(?:^|(.*)\??\.)([A-Za-z_$][\w$]*)$", head, re.S)
    if not m:
        return None
    receiver = m.group(1)
    if receiver is not None:
        receiver = receiver.rstrip("?").strip()
        if not receiver:
            return None
    return receiver, m.group(2), split_top(expr[start + 1:-1])


def _statement(text, start):
    """The expression from `start` to the `;` that ends its statement."""
    for i, ch in _top_level(text[start:start + 6000]):
        if ch == ";":
            return text[start:start + i]
    return text[start:start + 2000]


def _params(text):
    start = text.find("(")
    sig = balanced(text, start, "(", ")") if start >= 0 else None
    if not sig:
        return []
    out = []
    for part in split_top(sig[1:-1]):
        m = re.match(r"^\s*(?:\.\.\.)?([A-Za-z_$][\w$]*)", part)
        out.append(m.group(1) if m else "")
    return out


def _body(text):
    """The function's own body: from the brace after its signature to its matching brace, or
    the expression after `=>`."""
    start = text.find("(")
    sig = balanced(text, start, "(", ")") if start >= 0 else None
    if not sig:
        return text
    rest = text[start + len(sig):]
    arrow = re.match(r"^\s*(?::[^=]+?)?=>\s*", rest, re.S)
    if arrow and not rest[arrow.end():].lstrip().startswith("{"):
        return "return " + _statement(rest, arrow.end()) + ";"
    brace = rest.find("{", arrow.end() if arrow else 0)
    # a return type like `: { a: string } {` puts a brace before the body; take the last brace
    # that opens before the first statement keyword
    block = balanced(rest, brace) if brace >= 0 else None
    while block and not re.search(r"\b(return|const|let|if|for|throw|await)\b", block):
        brace = rest.find("{", brace + len(block))
        block = balanced(rest, brace) if brace >= 0 else None
    return block or rest


def _looks_like_object(block):
    return not re.search(r"\b(return|const|let|if)\b", block.split("\n", 1)[0] + block[:80])


def _returns(body):
    out = []
    for m in re.finditer(r"\breturn\b", body):
        expr = _statement(body, m.end()).strip()
        if expr:
            out.append(expr)
    return out


# ---- the spec side

def to_schema(shape, top=True):
    if shape is None:
        return {}
    if "item" in shape:
        return {"type": "array", "items": to_schema(shape["item"], False)}
    out = {"type": "object",
           "properties": {k: to_schema(v, False) for k, v in sorted(shape["fields"].items())}}
    if shape.get("open"):
        # part of the object comes from somewhere the reader could not follow
        out["x-incomplete"] = True
    return out


def names(shape):
    """Top-level names plus the payload's names (`data.x`), for comparing two shapes."""
    if not shape or "fields" not in shape:
        return set()
    out = set(shape["fields"])
    data = shape["fields"].get("data")
    if data and "item" in data:
        data = data["item"]
    if data and "fields" in data:
        out |= {f"data.{k}" for k in data["fields"]}
    return out


def schema_names(schema, doc):
    out = set(schema_props(schema, doc))
    node = schema
    for _ in range(4):
        if isinstance(node, dict) and "$ref" in node:
            node = doc["components"]["schemas"].get(node["$ref"].split("/")[-1], {})
    data = ((node or {}).get("properties") or {}).get("data") if isinstance(node, dict) else None
    if isinstance(data, dict):
        if data.get("type") == "array" or "items" in data:
            data = data.get("items") or {}
        out |= {f"data.{k}" for k in schema_props(data, doc)}
    return out


def complete(shape):
    """True when the reader followed every part: no unfollowed spread, and a payload it read."""
    if shape is None:
        return False
    if "item" in shape:
        return complete(shape["item"])
    if shape.get("open"):
        return False
    data = shape["fields"].get("data", "absent")
    return data == "absent" or complete(data)


def entry_for(shape, description=None):
    return {"description": description or "Success.", MARK: "handler",
            "content": {"application/json": {"schema": to_schema(shape)}}}


def is_hand(entry):
    return isinstance(entry, dict) and entry.get(MARK) != "handler" and "content" in entry


def plan(doc):
    """{(path, method): {status: entry}} for every operation whose handler could be read."""
    reader, out, replaced, unconfirmed = Reader(), {}, [], []
    skipped = {"hand-written and agrees": 0, "hand-written, could not be confirmed": 0,
               "unresolved handler": 0, "nothing readable": 0}
    for path, methods in doc["paths"].items():
        for m, op in (methods or {}).items():
            if m not in events.METHODS or not isinstance(op, dict):
                continue
            module, _, fn = (op.get("x-handler") or "").partition(".")
            got = reader.responses(module, fn)
            if got is None:
                skipped["unresolved handler"] += 1
                continue
            if not got:
                skipped["nothing readable"] += 1
                out[(path, m)] = {}
                continue
            current = op.get("responses") or {}
            entries = {}
            for status, shape in sorted(got.items()):
                hand = current.get(status) if is_hand(current.get(status)) else None
                if hand:
                    schema = next((v.get("schema") for v in hand["content"].values()
                                   if isinstance(v, dict) and "schema" in v), {})
                    declared = schema_names(schema, doc)
                    if declared == names(shape):
                        skipped["hand-written and agrees"] += 1
                        continue
                    if not complete(shape):
                        skipped["hand-written, could not be confirmed"] += 1
                        unconfirmed.append((m.upper(), path, status))
                        continue
                    replaced.append((m.upper(), path, status, sorted(declared - names(shape)),
                                     sorted(names(shape) - declared)))
                entries[status] = entry_for(shape, (current.get(status) or {}).get("description")
                                            if not hand else hand.get("description"))
            out[(path, m)] = entries
    return out, skipped, replaced, unconfirmed


def apply(op, entries):
    """Put the generated entries into the operation's responses; True when anything changed."""
    current = op.get("responses") or {}
    kept = {code: r for code, r in current.items()
            if not (isinstance(r, dict) and r.get(MARK) == "handler") and str(code) not in entries}
    has_success = entries or any(str(c).startswith("2") and str(c) != PLACEHOLDER for c in kept)
    if has_success:
        kept.pop(PLACEHOLDER, None)
    elif PLACEHOLDER not in kept and not any(str(c).startswith("2") for c in kept):
        kept = {PLACEHOLDER: {"description": "Success. The handler's response could not be read "
                              "from its code; see x-handler."}, **kept}
    rebuilt = {**{s: entries[s] for s in sorted(entries)}, **kept}
    rebuilt = dict(sorted(rebuilt.items(), key=lambda kv: (not str(kv[0]).startswith("2"), str(kv[0]))))
    if rebuilt == current and list(rebuilt) == list(current):
        return False
    op["responses"] = rebuilt
    return True


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--report", action="store_true")
    args = ap.parse_args()
    doc = spec_io.load_spec(SPEC)
    wanted, skipped, replaced, unconfirmed = plan(doc)
    stale = sum(apply(doc["paths"][path][m], entries) for (path, m), entries in wanted.items())
    written = sum(1 for e in wanted.values() if e)
    nfields = 0
    for entries in wanted.values():
        for entry in entries.values():
            nfields += len(schema_names(entry["content"]["application/json"]["schema"], doc))
    print(f"response shapes: {written} operations, {nfields} field names read from handlers; "
          f"left alone: {skipped}")
    for method, path, status, only_spec, only_code in replaced:
        print(f"  hand-written shape disagrees with the handler, replaced: {method} {path} {status} "
              f"(spec had {only_spec[:5]}{'...' if len(only_spec) > 5 else ''}; "
              f"handler returns {only_code[:5]}{'...' if len(only_code) > 5 else ''})")
    for method, path, status in unconfirmed:
        print(f"  hand-written shape kept, the reader could not follow the whole response: {method} {path} {status}")
    if args.report:
        return 0
    if args.check:
        if stale:
            print(f"{stale} operations have a stale generated response: run scripts/gen_response_shapes.py")
            return 1
        return 0
    if stale:
        spec_io.dump_spec(doc, SPEC)
        print(f"stamped {stale} operations")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

