"""Propositional logic engine: parser, evaluator, truth tables, equivalence.

The parser accepts ASCII, word and Unicode spellings of the connectives so that
students can type formulas from a keyboard or paste them from a textbook.

Precedence (tightest first):  NOT  >  AND  >  XOR  >  OR  >  IMPLIES  >  IFF
IMPLIES is right-associative; the other binary operators are left-associative.
"""
from __future__ import annotations

import itertools
import re
from typing import Any

MAX_FORMULA_LEN = 500
MAX_TABLE_VARS = 10
MAX_EQUIV_VARS = 16

Node = tuple  # ('var', name) | ('const', bool) | ('not', x) | (op, a, b)

_TOKEN_RE = re.compile(
    r"\s*(?:(<->|<=>|↔|⇔)|(->|=>|→|⇒)|(&&|&|∧)|(\|\||\||∨)|(⊕)|(¬|~|!)|(\()|(\))|(')|"
    r"([A-Za-z_][A-Za-z0-9_]*)|(\d))"
)
_KINDS = ["iff", "imp", "and", "or", "xor", "not", "lp", "rp", "prime", "ident", "digit"]
_WORDS = {
    "and": "and", "or": "or", "not": "not", "xor": "xor",
    "implies": "imp", "iff": "iff", "true": "true", "false": "false",
}


class ParseError(ValueError):
    pass


def tokenize(text: str) -> list[tuple[str, str]]:
    if len(text) > MAX_FORMULA_LEN:
        raise ParseError(f"formula too long (max {MAX_FORMULA_LEN} characters)")
    pos, out = 0, []
    text = text.rstrip()
    while pos < len(text):
        m = _TOKEN_RE.match(text, pos)
        if not m:
            raise ParseError(f"unexpected character {text[pos:].strip()[:1]!r} at position {pos}")
        kind = _KINDS[m.lastindex - 1]
        val = m.group(m.lastindex)
        if kind == "ident" and val.lower() in _WORDS:
            kind = _WORDS[val.lower()]
        elif kind == "digit":
            kind = "true" if val == "1" else "false" if val == "0" else "bad"
            if kind == "bad":
                raise ParseError("only 0 and 1 are allowed as constants")
        out.append((kind, val))
        pos = m.end()
    return out


class _Parser:
    def __init__(self, tokens):
        self.t, self.i = tokens, 0

    def peek(self):
        return self.t[self.i][0] if self.i < len(self.t) else None

    def eat(self, kind=None):
        if self.i >= len(self.t):
            raise ParseError("unexpected end of formula")
        tok = self.t[self.i]
        if kind and tok[0] != kind:
            raise ParseError(f"expected {kind}, found {tok[1]!r}")
        self.i += 1
        return tok

    def parse(self):
        if not self.t:
            raise ParseError("empty formula")
        node = self.iff()
        if self.i != len(self.t):
            raise ParseError(f"unexpected token {self.t[self.i][1]!r}")
        return node

    def iff(self):
        n = self.imp()
        while self.peek() == "iff":
            self.eat()
            n = ("iff", n, self.imp())
        return n

    def imp(self):
        n = self.or_()
        if self.peek() == "imp":
            self.eat()
            return ("imp", n, self.imp())
        return n

    def or_(self):
        n = self.xor()
        while self.peek() == "or":
            self.eat()
            n = ("or", n, self.xor())
        return n

    def xor(self):
        n = self.and_()
        while self.peek() == "xor":
            self.eat()
            n = ("xor", n, self.and_())
        return n

    def and_(self):
        n = self.not_()
        while self.peek() == "and":
            self.eat()
            n = ("and", n, self.not_())
        return n

    def not_(self):
        if self.peek() == "not":
            self.eat()
            return ("not", self.not_())
        return self.postfix()

    def postfix(self):
        n = self.atom()
        while self.peek() == "prime":
            self.eat()
            n = ("not", n)
        return n

    def atom(self):
        k = self.peek()
        if k == "lp":
            self.eat()
            n = self.iff()
            self.eat("rp")
            return n
        if k == "ident":
            return ("var", self.eat()[1])
        if k in ("true", "false"):
            self.eat()
            return ("const", k == "true")
        raise ParseError("expected a variable, constant or '('")


def parse(text: str) -> Node:
    return _Parser(tokenize(text)).parse()


def variables(node: Node) -> list[str]:
    seen: list[str] = []

    def walk(n):
        if n[0] == "var":
            if n[1] not in seen:
                seen.append(n[1])
        elif n[0] != "const":
            for c in n[1:]:
                walk(c)

    walk(node)
    return sorted(seen)


def evaluate(node: Node, env: dict[str, bool]) -> bool:
    op = node[0]
    if op == "var":
        return env[node[1]]
    if op == "const":
        return node[1]
    if op == "not":
        return not evaluate(node[1], env)
    a, b = evaluate(node[1], env), evaluate(node[2], env)
    return {
        "and": a and b, "or": a or b, "xor": a != b,
        "imp": (not a) or b, "iff": a == b,
    }[op]


_PREC = {"iff": 1, "imp": 2, "or": 3, "xor": 4, "and": 5, "not": 6, "var": 7, "const": 7}
_LATEX = {"and": r"\land", "or": r"\lor", "xor": r"\oplus", "imp": r"\to", "iff": r"\leftrightarrow"}


def to_latex(node: Node, parent_prec: int = 0) -> str:
    op = node[0]
    if op == "var":
        return node[1].replace("_", r"\_")
    if op == "const":
        return r"\top" if node[1] else r"\bot"
    if op == "not":
        return r"\neg " + to_latex(node[1], _PREC["not"])
    p = _PREC[op]
    s = f"{to_latex(node[1], p + (1 if op == 'imp' else 0))} {_LATEX[op]} {to_latex(node[2], p + (0 if op == 'imp' else 1))}"
    return f"({s})" if p < parent_prec else s


def to_text(node: Node) -> str:
    return to_latex(node).replace(r"\neg ", "¬").replace(r"\land", "∧").replace(r"\lor", "∨") \
        .replace(r"\oplus", "⊕").replace(r"\to", "→").replace(r"\leftrightarrow", "↔") \
        .replace(r"\top", "1").replace(r"\bot", "0").replace(r"\_", "_")


def _subformulas(node: Node) -> list[Node]:
    out: list[Node] = []

    def walk(n):
        if n[0] in ("var", "const"):
            return
        for c in n[1:]:
            walk(c)
        if n not in out:
            out.append(n)

    walk(node)
    return out


def _assignments(vs: list[str]):
    for bits in itertools.product([True, False], repeat=len(vs)):
        yield dict(zip(vs, bits))


def truth_table(text: str) -> dict[str, Any]:
    node = parse(text)
    vs = variables(node)
    if len(vs) > MAX_TABLE_VARS:
        raise ValueError(f"too many variables for a table (max {MAX_TABLE_VARS})")
    subs = _subformulas(node)
    rows = []
    for env in _assignments(vs):
        rows.append({
            "values": [env[v] for v in vs],
            "steps": [evaluate(s, env) for s in subs],
            "result": evaluate(node, env),
        })
    results = [r["result"] for r in rows]
    kind = "tautology" if all(results) else "contradiction" if not any(results) else "contingency"
    return {
        "formula": to_text(node),
        "latex": to_latex(node),
        "variables": vs,
        "columns": [{"latex": to_latex(s), "text": to_text(s)} for s in subs],
        "rows": rows,
        "classification": kind,
        "dnf": _normal_form(rows, vs, True),
        "cnf": _normal_form(rows, vs, False),
    }


def _normal_form(rows, vs, dnf: bool) -> str:
    keep = [r for r in rows if r["result"] == dnf]
    if not keep:
        return "0" if dnf else "1"
    if len(keep) == len(rows):
        return "1" if dnf else "0"
    terms = []
    for r in keep:
        lits = [(v if (val == dnf) else "¬" + v) for v, val in zip(vs, r["values"])]
        terms.append("(" + (" ∧ " if dnf else " ∨ ").join(lits) + ")")
    return (" ∨ " if dnf else " ∧ ").join(terms)


def equivalent(a: str, b: str, engine: str = "auto") -> dict[str, Any]:
    na, nb = parse(a), parse(b)
    vs = sorted(set(variables(na)) | set(variables(nb)))
    if engine == "z3" or (engine == "auto" and len(vs) > MAX_EQUIV_VARS):
        from . import engines
        return engines.z3_equivalent(na, nb, vs)
    if len(vs) > MAX_EQUIV_VARS:
        raise ValueError(f"too many variables (max {MAX_EQUIV_VARS} without Z3)")
    for env in _assignments(vs):
        if evaluate(na, env) != evaluate(nb, env):
            return {"equivalent": False, "engine": "enumeration", "variables": vs,
                    "counterexample": env, "left": evaluate(na, env), "right": evaluate(nb, env)}
    return {"equivalent": True, "engine": "enumeration", "variables": vs, "counterexample": None}


def entails(premises: list[str], conclusion: str) -> dict[str, Any]:
    """Semantic entailment: every model of all premises satisfies the conclusion."""
    ps = [parse(p) for p in premises]
    c = parse(conclusion)
    vs = sorted(set(sum((variables(p) for p in ps), [])) | set(variables(c)))
    if len(vs) > MAX_EQUIV_VARS:
        raise ValueError(f"too many variables (max {MAX_EQUIV_VARS})")
    for env in _assignments(vs):
        if all(evaluate(p, env) for p in ps) and not evaluate(c, env):
            return {"valid": False, "counterexample": env, "variables": vs}
    return {"valid": True, "counterexample": None, "variables": vs}
