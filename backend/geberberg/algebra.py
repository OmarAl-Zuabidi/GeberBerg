"""Finite groups, subgroups, cosets and Lagrange's theorem; small ring helpers."""
from __future__ import annotations

import itertools
from math import gcd
from typing import Any

MAX_ORDER = 24


class Group:
    """A finite magma given by labelled elements and a Cayley table of indices."""

    def __init__(self, labels: list[str], table: list[list[int]], name: str = ""):
        n = len(labels)
        if n == 0 or n > MAX_ORDER:
            raise ValueError(f"order must be between 1 and {MAX_ORDER}")
        if len(table) != n or any(len(r) != n for r in table):
            raise ValueError("Cayley table must be square")
        if any(not (0 <= x < n) for r in table for x in r):
            raise ValueError("table entries must refer to elements of the set")
        self.labels, self.table, self.name, self.n = labels, table, name, n

    def op(self, a: int, b: int) -> int:
        return self.table[a][b]

    # ---- axioms -------------------------------------------------------------------
    def identity(self) -> int | None:
        for e in range(self.n):
            if all(self.op(e, x) == x and self.op(x, e) == x for x in range(self.n)):
                return e
        return None

    def associativity_witness(self):
        for a, b, c in itertools.product(range(self.n), repeat=3):
            if self.op(self.op(a, b), c) != self.op(a, self.op(b, c)):
                return (a, b, c)
        return None

    def inverse_of(self, a: int, e: int | None = None) -> int | None:
        e = self.identity() if e is None else e
        if e is None:
            return None
        return next((b for b in range(self.n) if self.op(a, b) == e and self.op(b, a) == e), None)

    def commutativity_witness(self):
        for a, b in itertools.product(range(self.n), repeat=2):
            if self.op(a, b) != self.op(b, a):
                return (a, b)
        return None

    def order_of(self, a: int) -> int | None:
        e = self.identity()
        if e is None:
            return None
        x, k = a, 1
        while x != e:
            x, k = self.op(x, a), k + 1
            if k > self.n:
                return None
        return k

    # ---- subgroups ----------------------------------------------------------------
    def closure(self, gens) -> frozenset[int]:
        e = self.identity()
        elems = {e} | set(gens)
        frontier = list(elems)
        while frontier:
            new = []
            for a in frontier:
                for g in list(elems):
                    for x in (self.op(a, g), self.op(g, a)):
                        if x not in elems:
                            elems.add(x)
                            new.append(x)
            frontier = new
        return frozenset(elems)

    def subgroup_test(self, subset: set[int]) -> dict[str, Any]:
        """One-step/two-step test with an explicit witness when the test fails."""
        e = self.identity()
        if not subset:
            return {"is_subgroup": False, "reason": "empty", "witness": None}
        if e not in subset:
            return {"is_subgroup": False, "reason": "identity", "witness": None}
        for a in subset:
            inv = self.inverse_of(a, e)
            if inv not in subset:
                return {"is_subgroup": False, "reason": "inverse", "witness": [a]}
        for a, b in itertools.product(subset, repeat=2):
            if self.op(a, b) not in subset:
                return {"is_subgroup": False, "reason": "closure", "witness": [a, b]}
        return {"is_subgroup": True, "reason": None, "witness": None}

    def all_subgroups(self) -> list[frozenset[int]]:
        """Every subgroup is a join of cyclic subgroups, so iterate joins to a fixpoint."""
        e = self.identity()
        cyc = {self.closure([a]) for a in range(self.n)} | {frozenset([e])}
        subs = set(cyc)
        changed = True
        while changed:
            changed = False
            for h, k in itertools.combinations(list(subs), 2):
                j = self.closure(h | k)
                if j not in subs:
                    subs.add(j)
                    changed = True
        return sorted(subs, key=lambda s: (len(s), sorted(s)))

    def cosets(self, h: set[int], side: str = "left") -> list[list[int]]:
        seen, out = set(), []
        for a in range(self.n):
            if a in seen:
                continue
            c = sorted(self.op(a, x) if side == "left" else self.op(x, a) for x in h)
            seen.update(c)
            out.append(c)
        return out

    def center(self) -> list[int]:
        return [a for a in range(self.n) if all(self.op(a, x) == self.op(x, a) for x in range(self.n))]


# ---- constructors --------------------------------------------------------------------

def cyclic(n: int) -> Group:
    return Group([str(i) for i in range(n)], [[(i + j) % n for j in range(n)] for i in range(n)], f"Z_{n}")


def units(n: int) -> Group:
    us = [a for a in range(1, n) if gcd(a, n) == 1] or [0]
    if n == 1:
        us = [0]
    idx = {u: i for i, u in enumerate(us)}
    return Group([str(u) for u in us], [[idx[(a * b) % n] for b in us] for a in us], f"U({n})")


def dihedral(n: int) -> Group:
    els = [(k, j) for j in (0, 1) for k in range(n)]
    idx = {e: i for i, e in enumerate(els)}

    def mul(x, y):
        (k1, j1), (k2, j2) = x, y
        return ((k1 + (-1) ** j1 * k2) % n, (j1 + j2) % 2)

    def label(e):
        k, j = e
        r = "" if k == 0 else ("r" if k == 1 else f"r^{k}")
        s = "s" if j else ""
        return (r + s) or "e"

    return Group([label(e) for e in els], [[idx[mul(x, y)] for y in els] for x in els], f"D_{n}")


def symmetric(n: int) -> Group:
    perms = list(itertools.permutations(range(n)))
    idx = {p: i for i, p in enumerate(perms)}

    def label(p):
        seen, cyc = set(), []
        for i in range(n):
            if i not in seen and p[i] != i:
                c, x = [], i
                while x not in seen:
                    seen.add(x)
                    c.append(x + 1)
                    x = p[x]
                cyc.append("(" + " ".join(map(str, c)) + ")")
        return "".join(cyc) or "e"

    # (p*q)(i) = p(q(i)): apply q first
    return Group([label(p) for p in perms],
                 [[idx[tuple(p[q[i]] for i in range(n))] for q in perms] for p in perms], f"S_{n}")


def klein() -> Group:
    g = direct_product(cyclic(2), cyclic(2))
    g.name = "V_4"
    return g


def direct_product(a: Group, b: Group) -> Group:
    els = list(itertools.product(range(a.n), range(b.n)))
    idx = {e: i for i, e in enumerate(els)}
    labels = [f"({a.labels[x]},{b.labels[y]})" for x, y in els]
    table = [[idx[(a.op(x1, x2), b.op(y1, y2))] for (x2, y2) in els] for (x1, y1) in els]
    return Group(labels, table, f"{a.name} x {b.name}")


def build(family: str, n: int = 0, m: int = 0) -> Group:
    family = family.lower()
    if family in ("z", "zn", "cyclic"):
        return cyclic(_chk(n, 1, MAX_ORDER))
    if family in ("u", "un", "units"):
        return units(_chk(n, 2, 60))
    if family in ("d", "dn", "dihedral"):
        return dihedral(_chk(n, 3, MAX_ORDER // 2))
    if family in ("s", "sn", "symmetric"):
        return symmetric(_chk(n, 1, 4))
    if family in ("klein", "v4"):
        return klein()
    if family in ("zxz", "product"):
        a, b = _chk(n, 1, MAX_ORDER), _chk(m, 1, MAX_ORDER)
        if a * b > MAX_ORDER:
            raise ValueError(f"order too large (max {MAX_ORDER})")
        return direct_product(cyclic(a), cyclic(b))
    raise ValueError(f"unknown group family: {family}")


def _chk(v: Any, lo: int, hi: int) -> int:
    if isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
        raise ValueError(f"parameter must be an integer between {lo} and {hi}")
    return v


def from_table(labels: list[str], table: list[list[int]]) -> Group:
    if len(set(labels)) != len(labels):
        raise ValueError("element labels must be distinct")
    return Group(labels, table, "custom")


# ---- payloads ------------------------------------------------------------------------

def axioms(g: Group) -> dict[str, Any]:
    e = g.identity()
    assoc = g.associativity_witness()
    inverses = None if e is None else {a: g.inverse_of(a, e) for a in range(g.n)}
    missing_inv = None if inverses is None else next((a for a, b in inverses.items() if b is None), None)
    comm = g.commutativity_witness()
    latin = all(len(set(r)) == g.n for r in g.table) and all(len({g.table[i][j] for i in range(g.n)}) == g.n for j in range(g.n))
    return {
        "associative": assoc is None, "associativity_witness": list(assoc) if assoc else None,
        "identity": e, "has_identity": e is not None,
        "inverses_exist": e is not None and missing_inv is None,
        "missing_inverse": missing_inv,
        "inverses": None if inverses is None or missing_inv is not None else [inverses[a] for a in range(g.n)],
        "is_group": assoc is None and e is not None and missing_inv is None,
        "abelian": comm is None, "commutativity_witness": list(comm) if comm else None,
        "latin_square": latin,
    }


def describe(g: Group) -> dict[str, Any]:
    ax = axioms(g)
    out: dict[str, Any] = {"name": g.name, "order": g.n, "labels": g.labels, "table": g.table, "axioms": ax}
    if ax["is_group"]:
        orders = [g.order_of(a) for a in range(g.n)]
        out.update({
            "element_orders": orders,
            "cyclic": any(o == g.n for o in orders),
            "generators": [a for a, o in enumerate(orders) if o == g.n],
            "center": g.center(),
        })
    return out


def subgroups_payload(g: Group) -> dict[str, Any]:
    d = describe(g)
    if not d["axioms"]["is_group"]:
        raise ValueError("not a group")
    subs = g.all_subgroups()
    d["subgroups"] = [{"elements": sorted(s), "order": len(s), "index": g.n // len(s),
                       "normal": _is_normal(g, s)} for s in subs]
    d["lagrange_holds"] = all(g.n % len(s) == 0 for s in subs)
    return d


def _is_normal(g: Group, s: frozenset[int]) -> bool:
    return all(g.op(g.op(x, h), g.inverse_of(x)) in s for x in range(g.n) for h in s)


def cosets_payload(g: Group, subset: list[int], side: str = "left") -> dict[str, Any]:
    if side not in ("left", "right"):
        raise ValueError("side must be 'left' or 'right'")
    if any(not (0 <= x < g.n) for x in subset):
        raise ValueError("subset contains unknown elements")
    t = g.subgroup_test(set(subset))
    if not t["is_subgroup"]:
        return {"is_subgroup": False, **t}
    cs = g.cosets(set(subset), side)
    return {"is_subgroup": True, "side": side, "cosets": cs, "index": len(cs),
            "order_H": len(subset), "order_G": g.n,
            "lagrange": f"{g.n} = {len(subset)} × {len(cs)}"}


def ring_info(n: int) -> dict[str, Any]:
    n = _chk(n, 2, 200)
    units_ = [a for a in range(1, n) if gcd(a, n) == 1]
    zd = [a for a in range(1, n) if gcd(a, n) > 1]
    return {"n": n, "units": units_, "zero_divisors": zd, "is_field": not zd,
            "is_integral_domain": not zd, "characteristic": n}
