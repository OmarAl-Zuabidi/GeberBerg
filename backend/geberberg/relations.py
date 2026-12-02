"""Relations and functions on finite sets, with explicit witnesses for failures."""
from __future__ import annotations

from typing import Any

MAX_SET = 8


def _pairs(n: int, pairs: Any) -> set[tuple[int, int]]:
    if isinstance(n, bool) or not isinstance(n, int) or not 1 <= n <= MAX_SET:
        raise ValueError(f"set size must be an integer between 1 and {MAX_SET}")
    out = set()
    for p in pairs:
        if not (isinstance(p, (list, tuple)) and len(p) == 2):
            raise ValueError("each pair must have two elements")
        a, b = p
        if not all(isinstance(x, int) and not isinstance(x, bool) and 0 <= x < n for x in (a, b)):
            raise ValueError("pair elements must be integers in range")
        out.add((a, b))
    return out


def analyze_relation(n: int, pairs: Any) -> dict[str, Any]:
    r = _pairs(n, pairs)
    elems = range(n)
    refl = next(((a, a) for a in elems if (a, a) not in r), None)
    sym = next(((a, b) for (a, b) in sorted(r) if (b, a) not in r), None)
    anti = next(((a, b) for (a, b) in sorted(r) if a != b and (b, a) in r), None)
    trans = None
    for (a, b) in sorted(r):
        for (c, d) in sorted(r):
            if b == c and (a, d) not in r:
                trans = (a, b, d)
                break
        if trans:
            break
    props = {
        "reflexive": refl is None, "symmetric": sym is None,
        "antisymmetric": anti is None, "transitive": trans is None,
    }
    witnesses = {
        "reflexive": refl, "symmetric": sym, "antisymmetric": anti, "transitive": trans,
    }
    is_eq = props["reflexive"] and props["symmetric"] and props["transitive"]
    is_po = props["reflexive"] and props["antisymmetric"] and props["transitive"]
    out: dict[str, Any] = {
        "size": len(r), "properties": props, "witnesses": witnesses,
        "equivalence": is_eq, "partial_order": is_po,
        "closures": {
            "reflexive": sorted(r | {(a, a) for a in elems}),
            "symmetric": sorted(r | {(b, a) for (a, b) in r}),
            "transitive": sorted(_transitive_closure(n, r)),
        },
    }
    if is_eq:
        seen, classes = set(), []
        for a in elems:
            if a not in seen:
                cls = sorted(b for b in elems if (a, b) in r)
                seen.update(cls)
                classes.append(cls)
        out["classes"] = classes
    return out


def _transitive_closure(n: int, r: set[tuple[int, int]]) -> set[tuple[int, int]]:
    reach = [[(i, j) in r for j in range(n)] for i in range(n)]
    for k in range(n):
        for i in range(n):
            if reach[i][k]:
                for j in range(n):
                    if reach[k][j]:
                        reach[i][j] = True
    return {(i, j) for i in range(n) for j in range(n) if reach[i][j]}


def analyze_function(domain: int, codomain: int, mapping: Any) -> dict[str, Any]:
    for v, name in ((domain, "domain"), (codomain, "codomain")):
        if isinstance(v, bool) or not isinstance(v, int) or not 1 <= v <= MAX_SET + 4:
            raise ValueError(f"{name} size must be an integer between 1 and {MAX_SET + 4}")
    if not isinstance(mapping, list) or len(mapping) != domain:
        raise ValueError("mapping must list one image per domain element")
    if any(isinstance(y, bool) or not isinstance(y, int) or not 0 <= y < codomain for y in mapping):
        raise ValueError("images must be elements of the codomain")
    seen: dict[int, int] = {}
    collision = None
    for x, y in enumerate(mapping):
        if y in seen and collision is None:
            collision = (seen[y], x, y)
        seen.setdefault(y, x)
    image = sorted(set(mapping))
    missing = next((y for y in range(codomain) if y not in image), None)
    inj, surj = collision is None, missing is None
    out: dict[str, Any] = {
        "injective": inj, "surjective": surj, "bijective": inj and surj,
        "collision": list(collision) if collision else None,
        "unmapped": missing, "image": image,
        "preimages": [[x for x, y in enumerate(mapping) if y == c] for c in range(codomain)],
    }
    if inj and surj:
        out["inverse"] = [mapping.index(y) for y in range(codomain)]
    return out
