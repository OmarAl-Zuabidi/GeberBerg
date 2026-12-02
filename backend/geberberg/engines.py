"""Optional symbolic back-ends (Z3 and SymPy).

GeberBerg's built-in engines are exact and dependency-free (``fractions`` and
enumeration). When the optional extras are installed (``pip install
geberberg[advanced]``) the functions below are used for problems that exceed the
built-in limits, or when the client explicitly requests ``engine=z3|sympy``.
"""
from __future__ import annotations

from typing import Any


def available() -> dict[str, bool]:
    out = {}
    for name in ("z3", "sympy"):
        try:
            __import__(name)
            out[name] = True
        except ImportError:
            out[name] = False
    return out


def _require(name: str):
    try:
        return __import__(name)
    except ImportError as exc:  # pragma: no cover - depends on environment
        raise ValueError(
            f"engine '{name}' is not installed; run: pip install geberberg[advanced]"
        ) from exc


def _to_z3(node, z3, cache):
    op = node[0]
    if op == "var":
        return cache.setdefault(node[1], z3.Bool(node[1]))
    if op == "const":
        return z3.BoolVal(node[1])
    if op == "not":
        return z3.Not(_to_z3(node[1], z3, cache))
    a, b = _to_z3(node[1], z3, cache), _to_z3(node[2], z3, cache)
    return {
        "and": lambda: z3.And(a, b), "or": lambda: z3.Or(a, b),
        "xor": lambda: z3.Xor(a, b), "imp": lambda: z3.Implies(a, b),
        "iff": lambda: a == b,
    }[op]()


def z3_equivalent(na, nb, vs: list[str]) -> dict[str, Any]:
    z3 = _require("z3")
    cache: dict = {}
    s = z3.Solver()
    s.set("timeout", 5000)
    s.add(z3.Not(_to_z3(na, z3, cache) == _to_z3(nb, z3, cache)))
    res = s.check()
    if res == z3.unsat:
        return {"equivalent": True, "engine": "z3", "variables": vs, "counterexample": None}
    if res == z3.sat:
        m = s.model()
        env = {v: bool(m.eval(cache[v], model_completion=True)) if v in cache else False for v in vs}
        return {"equivalent": False, "engine": "z3", "variables": vs, "counterexample": env}
    raise ValueError("Z3 returned 'unknown' (timeout)")


def sympy_rref(rows: list[list[str]]) -> dict[str, Any]:
    """Cross-check of the built-in RREF using SymPy's exact rational arithmetic."""
    sp = _require("sympy")
    m = sp.Matrix([[sp.Rational(x) for x in r] for r in rows])
    r, piv = m.rref()
    return {
        "engine": "sympy",
        "rref": [[str(x) for x in r.row(i)] for i in range(r.rows)],
        "pivots": list(piv),
        "latex": sp.latex(r),
    }
