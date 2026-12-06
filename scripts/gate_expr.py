#!/usr/bin/env python3
"""The expression grammar of x-gates, and its two compilers.

A gate rule's `when` (and a property's `given` / `then`) is one small boolean
expression over the gate's declared inputs and limits:

    prior_out + amount > daily_outbound_limit
    has_dest and amount <= reporting_line and prior_in + amount > reporting_line

The grammar is deliberately tiny — names, whole numbers, + and -, the six
comparisons, and / or / not, and fired("rule_id") inside properties — because
the same text is compiled twice and both results must mean the same thing:

    to_ts()  -> the TypeScript the running gate evaluates (gen_gate_rules.py)
    to_z3()  -> the formula the solver reasons about       (check_gates.py)

Anything outside the grammar is refused at parse time. That is what keeps a
rule the solver has proven from quietly differing from the rule that runs.
"""
import ast

_CMP = {ast.Gt: ">", ast.GtE: ">=", ast.Lt: "<", ast.LtE: "<=", ast.Eq: "===", ast.NotEq: "!=="}


class GateExprError(ValueError):
    pass


def parse(text):
    try:
        return ast.parse(str(text), mode="eval").body
    except SyntaxError as e:
        raise GateExprError(f"not a gate expression: {text!r} ({e.msg})") from e


def names(text):
    """Every bare name the expression reads, in first-use order."""
    out = []
    for n in ast.walk(parse(text)):
        if isinstance(n, ast.Name) and n.id != "fired" and n.id not in out:
            out.append(n.id)
    return out


def to_ts(text, rename=lambda n: n):
    """Compile to a TypeScript expression. `rename` maps a name to its TS spelling."""
    def go(n):
        if isinstance(n, ast.BoolOp):
            op = " && " if isinstance(n.op, ast.And) else " || "
            return "(" + op.join(go(v) for v in n.values) + ")"
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            return f"!({go(n.operand)})"
        if isinstance(n, ast.Compare) and len(n.ops) == 1 and type(n.ops[0]) in _CMP:
            return f"({go(n.left)} {_CMP[type(n.ops[0])]} {go(n.comparators[0])})"
        if isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Add, ast.Sub)):
            return f"({go(n.left)} {'+' if isinstance(n.op, ast.Add) else '-'} {go(n.right)})"
        if isinstance(n, ast.Name):
            return rename(n.id)
        if isinstance(n, ast.Constant) and type(n.value) is int:
            return str(n.value)
        raise GateExprError(f"outside the gate grammar: {ast.dump(n)} in {text!r}")
    return go(parse(text))


def to_z3(text, env, fired=None):
    """Compile to a Z3 term. `env` maps names to Z3 terms; `fired` maps rule ids to Z3 bools."""
    import z3

    def go(n):
        if isinstance(n, ast.BoolOp):
            vals = [go(v) for v in n.values]
            return z3.And(*vals) if isinstance(n.op, ast.And) else z3.Or(*vals)
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            return z3.Not(go(n.operand))
        if isinstance(n, ast.Compare) and len(n.ops) == 1 and type(n.ops[0]) in _CMP:
            a, b, op = go(n.left), go(n.comparators[0]), type(n.ops[0])
            return {ast.Gt: a > b, ast.GtE: a >= b, ast.Lt: a < b, ast.LtE: a <= b,
                    ast.Eq: a == b, ast.NotEq: a != b}[op]
        if isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Add, ast.Sub)):
            return go(n.left) + go(n.right) if isinstance(n.op, ast.Add) else go(n.left) - go(n.right)
        if isinstance(n, ast.Name):
            if n.id not in env:
                raise GateExprError(f"unknown name {n.id!r} in {text!r}")
            return env[n.id]
        if isinstance(n, ast.Constant) and type(n.value) is int:
            return z3.IntVal(n.value)
        if (isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == "fired"
                and fired is not None and len(n.args) == 1 and isinstance(n.args[0], ast.Constant)):
            if n.args[0].value not in fired:
                raise GateExprError(f"fired() names an unknown rule {n.args[0].value!r} in {text!r}")
            return fired[n.args[0].value]
        raise GateExprError(f"outside the gate grammar: {ast.dump(n)} in {text!r}")
    return go(parse(text))
