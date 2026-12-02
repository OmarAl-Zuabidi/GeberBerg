"""Exact linear algebra over the rationals with step-by-step explanations."""
from __future__ import annotations

from fractions import Fraction
from typing import Any

MAX_DIM = 6

Matrix = list[list[Fraction]]


def to_frac(x: Any) -> Fraction:
    if isinstance(x, Fraction):
        return x
    if isinstance(x, bool):
        raise ValueError("invalid matrix entry")
    if isinstance(x, int):
        return Fraction(x)
    if isinstance(x, float):
        return Fraction(str(x)).limit_denominator(10**6)
    if isinstance(x, str):
        try:
            return Fraction(x.strip().replace(" ", ""))
        except (ValueError, ZeroDivisionError) as exc:
            raise ValueError(f"invalid number: {x!r}") from exc
    raise ValueError("invalid matrix entry")


def parse_matrix(rows: Any, square: bool = False) -> Matrix:
    if not isinstance(rows, list) or not rows or not all(isinstance(r, list) and r for r in rows):
        raise ValueError("matrix must be a non-empty list of non-empty rows")
    n = len(rows[0])
    if any(len(r) != n for r in rows):
        raise ValueError("all rows must have the same length")
    if len(rows) > MAX_DIM or n > MAX_DIM + 1:
        raise ValueError(f"matrix too large (max {MAX_DIM}x{MAX_DIM + 1})")
    m = [[to_frac(x) for x in r] for r in rows]
    if square and len(m) != n:
        raise ValueError("matrix must be square")
    return m


def fstr(x: Fraction) -> str:
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def flatex(x: Fraction) -> str:
    if x.denominator == 1:
        return str(x.numerator)
    sign = "-" if x < 0 else ""
    return rf"{sign}\frac{{{abs(x.numerator)}}}{{{x.denominator}}}"


def mat_latex(m: Matrix, aug: int = 0) -> str:
    n = len(m[0])
    if aug:
        spec = "c" * (n - aug) + "|" + "c" * aug
        body = r" \\ ".join(" & ".join(flatex(x) for x in r) for r in m)
        return rf"\left[\begin{{array}}{{{spec}}} {body} \end{{array}}\right]"
    body = r" \\ ".join(" & ".join(flatex(x) for x in r) for r in m)
    return rf"\begin{{bmatrix}} {body} \end{{bmatrix}}"


def mat_json(m: Matrix) -> list[list[str]]:
    return [[fstr(x) for x in r] for r in m]


def _copy(m: Matrix) -> Matrix:
    return [r[:] for r in m]


def rref(m: Matrix, aug: int = 0) -> dict[str, Any]:
    """Gauss-Jordan elimination. Pivots are only searched in the non-augmented part."""
    a = _copy(m)
    rows, cols = len(a), len(a[0])
    lim = cols - aug
    steps: list[dict[str, Any]] = [{"op": "start", "latex": "", "matrix": mat_latex(a, aug)}]
    pivots: list[int] = []
    r = 0
    for c in range(lim):
        if r >= rows:
            break
        p = next((i for i in range(r, rows) if a[i][c] != 0), None)
        if p is None:
            continue
        if p != r:
            a[r], a[p] = a[p], a[r]
            steps.append({"op": "swap", "latex": rf"R_{{{r + 1}}} \leftrightarrow R_{{{p + 1}}}",
                          "matrix": mat_latex(a, aug)})
        if a[r][c] != 1:
            k = a[r][c]
            a[r] = [x / k for x in a[r]]
            steps.append({"op": "scale", "latex": rf"R_{{{r + 1}}} \to \left({flatex(1 / k)}\right) R_{{{r + 1}}}",
                          "matrix": mat_latex(a, aug)})
        for i in range(rows):
            if i != r and a[i][c] != 0:
                k = a[i][c]
                a[i] = [x - k * y for x, y in zip(a[i], a[r])]
                sign = "-" if k > 0 else "+"
                steps.append({"op": "add",
                              "latex": rf"R_{{{i + 1}}} \to R_{{{i + 1}}} {sign} {flatex(abs(k))} R_{{{r + 1}}}",
                              "matrix": mat_latex(a, aug)})
        pivots.append(c)
        r += 1
    return {"rref": a, "pivots": pivots, "rank": len(pivots), "steps": steps}


def rref_payload(rows: Any, aug: int = 0) -> dict[str, Any]:
    m = parse_matrix(rows)
    if not 0 <= aug < len(m[0]):
        raise ValueError("invalid augmented column count")
    res = rref(m, aug)
    out = {
        "rank": res["rank"], "pivots": res["pivots"],
        "rref": mat_json(res["rref"]), "rref_latex": mat_latex(res["rref"], aug),
        "steps": res["steps"], "input_latex": mat_latex(m, aug),
    }
    if aug:
        out["system"] = classify_system(m, aug, res)
    return out


def classify_system(m: Matrix, aug: int, res: dict[str, Any]) -> dict[str, Any]:
    n_vars = len(m[0]) - aug
    r = res["rref"]
    inconsistent = any(all(x == 0 for x in row[:n_vars]) and any(x != 0 for x in row[n_vars:]) for row in r)
    if inconsistent:
        return {"type": "none", "free": [], "solution": None}
    free = [c for c in range(n_vars) if c not in res["pivots"]]
    sol = []
    for c in range(n_vars):
        if c in free:
            sol.append(rf"x_{{{c + 1}}} = t_{{{free.index(c) + 1}}}")
        else:
            i = res["pivots"].index(c)
            expr = flatex(r[i][n_vars])
            for f in free:
                coef = -r[i][f]
                if coef != 0:
                    expr += (" + " if coef > 0 else " - ") + (
                        "" if abs(coef) == 1 else flatex(abs(coef))) + rf"t_{{{free.index(f) + 1}}}"
            sol.append(rf"x_{{{c + 1}}} = {expr}")
    return {"type": "unique" if not free else "infinite", "free": free, "solution": sol}


def det(m: Matrix) -> dict[str, Any]:
    n = len(m)
    if any(len(r) != n for r in m):
        raise ValueError("determinant needs a square matrix")
    a = _copy(m)
    sign, d = 1, Fraction(1)
    for c in range(n):
        p = next((i for i in range(c, n) if a[i][c] != 0), None)
        if p is None:
            return {"det": Fraction(0)}
        if p != c:
            a[c], a[p] = a[p], a[c]
            sign = -sign
        d *= a[c][c]
        for i in range(c + 1, n):
            k = a[i][c] / a[c][c]
            a[i] = [x - k * y for x, y in zip(a[i], a[c])]
    return {"det": sign * d}


def det_payload(rows: Any) -> dict[str, Any]:
    m = parse_matrix(rows, square=True)
    d = det(m)["det"]
    out = {"det": fstr(d), "det_latex": flatex(d), "invertible": d != 0}
    if len(m) == 2:
        out["formula"] = rf"ad - bc = {flatex(m[0][0])}\cdot{flatex(m[1][1])} - {flatex(m[0][1])}\cdot{flatex(m[1][0])}"
    return out


def inverse_payload(rows: Any) -> dict[str, Any]:
    m = parse_matrix(rows, square=True)
    n = len(m)
    aug = [r + [Fraction(int(i == j)) for j in range(n)] for i, r in enumerate(m)]
    res = rref(aug, 0)
    if res["pivots"][:n] != list(range(n)):
        return {"invertible": False, "message": "det = 0"}
    inv = [r[n:] for r in res["rref"]]
    return {"invertible": True, "inverse": mat_json(inv), "latex": mat_latex(inv), "steps": res["steps"]}


def nullspace(m: Matrix) -> list[list[Fraction]]:
    res = rref(m)
    cols = len(m[0])
    basis = []
    for f in (c for c in range(cols) if c not in res["pivots"]):
        v = [Fraction(0)] * cols
        v[f] = Fraction(1)
        for i, pc in enumerate(res["pivots"]):
            v[pc] = -res["rref"][i][f]
        basis.append(v)
    return basis


def nullspace_payload(rows: Any) -> dict[str, Any]:
    m = parse_matrix(rows)
    ns = nullspace(m)
    return {"dimension": len(ns), "rank": len(m[0]) - len(ns),
            "basis": [[fstr(x) for x in v] for v in ns],
            "basis_latex": [mat_latex([[x] for x in v]) for v in ns]}


def independence_payload(vectors: Any) -> dict[str, Any]:
    """Vectors are given as a list of equal-length lists; they become matrix columns."""
    vs = parse_matrix(vectors)
    # vectors as columns: matrix A has shape (dim x k)
    k, dim = len(vs), len(vs[0])
    a = [[vs[j][i] for j in range(k)] for i in range(dim)]
    res = rref(a)
    ns = nullspace(a)
    return {
        "count": k, "dimension_of_ambient": dim, "rank": res["rank"],
        "independent": res["rank"] == k,
        "basis_indices": res["pivots"],
        "dependency": [[fstr(x) for x in v] for v in ns[:1]],
        "dependency_latex": [mat_latex([[x] for x in v]) for v in ns[:1]],
        "spans_space": res["rank"] == dim,
        "is_basis_of_space": res["rank"] == k == dim,
    }


def charpoly(m: Matrix) -> list[Fraction]:
    """Faddeev-LeVerrier: coefficients [1, c_{n-1}, ..., c_0] of det(xI - A)."""
    n = len(m)
    coeffs = [Fraction(1)]
    mk = [[Fraction(0)] * n for _ in range(n)]
    ident = [[Fraction(int(i == j)) for j in range(n)] for i in range(n)]
    for k in range(1, n + 1):
        # M_k = A M_{k-1} + c_{n-k+1} I
        prod = [[sum(m[i][t] * mk[t][j] for t in range(n)) for j in range(n)] for i in range(n)]
        mk = [[prod[i][j] + coeffs[-1] * ident[i][j] for j in range(n)] for i in range(n)]
        am = [[sum(m[i][t] * mk[t][j] for t in range(n)) for j in range(n)] for i in range(n)]
        coeffs.append(-sum(am[i][i] for i in range(n)) / k)
    return coeffs


def _poly_latex(c: list[Fraction]) -> str:
    n = len(c) - 1
    out = ""
    for i, x in enumerate(c):
        p = n - i
        if x == 0:
            continue
        mag = "" if (abs(x) == 1 and p > 0) else flatex(abs(x))
        var = "" if p == 0 else (r"\lambda" if p == 1 else rf"\lambda^{{{p}}}")
        out += ("-" if x < 0 else ("+" if out else "")) if not out else (" - " if x < 0 else " + ")
        out += f"{mag}{var}"
    return out or "0"


def _divisors(v: int) -> list[int]:
    out, d = [], 1
    while d * d <= v:
        if v % d == 0:
            out.append(d)
            if d * d != v:
                out.append(v // d)
        d += 1
    return sorted(out)


def _rational_roots(c: list[Fraction]) -> tuple[list[Fraction], list[Fraction]]:
    """Rational roots (with multiplicity) and the leftover factor (coefficient list)."""
    from math import gcd
    coeffs = c[:]
    roots: list[Fraction] = []
    while len(coeffs) > 1 and coeffs[-1] == 0:
        roots.append(Fraction(0))
        coeffs = coeffs[:-1]
    changed = True
    while len(coeffs) > 1 and changed:
        changed = False
        den = 1
        for x in coeffs:
            den = den * x.denominator // gcd(den, x.denominator)
        ints = [int(x * den) for x in coeffs]
        a0, an = abs(ints[-1]), abs(ints[0])
        if a0 == 0:
            break
        divs = _divisors
        for p in divs(a0):
            for q in divs(an):
                for s in (Fraction(p, q), Fraction(-p, q)):
                    val = Fraction(0)
                    for x in coeffs:
                        val = val * s + x
                    if val == 0:
                        roots.append(s)
                        new, carry = [], Fraction(0)
                        for x in coeffs[:-1]:
                            carry = carry * s + x
                            new.append(carry)
                        coeffs, changed = new, True
                        break
                if changed:
                    break
            if changed:
                break
    return roots, coeffs


EIGEN_MAX_DIM = 4
EIGEN_MAX_ENTRY = 100


def eigen_payload(rows: Any) -> dict[str, Any]:
    m = parse_matrix(rows, square=True)
    n = len(m)
    if n > EIGEN_MAX_DIM:
        raise ValueError(f"exact eigen-analysis is limited to {EIGEN_MAX_DIM}x{EIGEN_MAX_DIM} matrices")
    if any(abs(x.numerator) > EIGEN_MAX_ENTRY or x.denominator > EIGEN_MAX_ENTRY for r in m for x in r):
        raise ValueError(f"entries must satisfy |numerator| and denominator <= {EIGEN_MAX_ENTRY} for exact eigen-analysis")
    c = charpoly(m)
    roots, rest = _rational_roots(c)
    out: dict[str, Any] = {"charpoly_latex": _poly_latex(c), "eigenvalues": [], "diagonalizable_over_Q": False}
    distinct = sorted(set(roots))
    total_geo = 0
    for lam in distinct:
        a = [[m[i][j] - (lam if i == j else 0) for j in range(n)] for i in range(n)]
        ns = nullspace(a)
        total_geo += len(ns)
        out["eigenvalues"].append({
            "value": fstr(lam), "latex": flatex(lam), "exact": True,
            "algebraic_multiplicity": roots.count(lam), "geometric_multiplicity": len(ns),
            "eigenvectors": [[fstr(x) for x in v] for v in ns],
            "eigenvectors_latex": [mat_latex([[x] for x in v]) for v in ns],
        })
    if len(rest) > 1:  # remaining non-rational roots, numeric
        poly = [complex(x) for x in rest]
        for z in _numeric_roots(poly):
            out["eigenvalues"].append({
                "value": _cfmt(z), "latex": _cfmt(z), "exact": False,
                "algebraic_multiplicity": 1, "geometric_multiplicity": None,
                "eigenvectors": [], "eigenvectors_latex": [],
            })
    out["diagonalizable_over_Q"] = len(rest) == 1 and total_geo == n
    out["trace"] = fstr(sum(m[i][i] for i in range(n)))
    out["det"] = fstr(det(m)["det"])
    return out


def _numeric_roots(poly: list[complex]) -> list[complex]:
    import numpy as np  # numpy is a declared dependency
    return [complex(z) for z in np.roots(poly)]


def _cfmt(z: complex) -> str:
    re_, im = round(z.real, 6) + 0.0, round(z.imag, 6) + 0.0
    if im == 0:
        return f"{re_:g}"
    mag = "" if abs(im) == 1 else f"{abs(im):g}"
    if re_ == 0:
        return ("-" if im < 0 else "") + mag + "i"
    return f"{re_:g} {'-' if im < 0 else '+'} {mag}i"


def matmul_payload(a: Any, b: Any) -> dict[str, Any]:
    A, B = parse_matrix(a), parse_matrix(b)
    if len(A[0]) != len(B):
        raise ValueError("inner dimensions must agree (columns of A = rows of B)")
    C = [[sum(A[i][k] * B[k][j] for k in range(len(B))) for j in range(len(B[0]))] for i in range(len(A))]
    out: dict[str, Any] = {"product": mat_json(C), "latex": mat_latex(C)}
    if len(A) == len(A[0]) == len(B) == len(B[0]):
        BA = [[sum(B[i][k] * A[k][j] for k in range(len(A))) for j in range(len(A))] for i in range(len(B))]
        out.update({"commutes": C == BA, "reverse_latex": mat_latex(BA)})
    return out


def span_payload(vectors: Any, target: Any) -> dict[str, Any]:
    """Is `target` a linear combination of `vectors`? Returns coefficients (free variables set to 0)."""
    vs = parse_matrix(vectors)
    t = parse_matrix([target])[0]
    k, d = len(vs), len(vs[0])
    if len(t) != d:
        raise ValueError("target must have the same dimension as the vectors")
    aug = [[vs[j][i] for j in range(k)] + [t[i]] for i in range(d)]
    res = rref(aug, 1)
    sys_ = classify_system(aug, 1, res)
    if sys_["type"] == "none":
        return {"in_span": False}
    coeffs = [Fraction(0)] * k
    for row, pc in enumerate(res["pivots"]):
        coeffs[pc] = res["rref"][row][k]
    return {"in_span": True, "unique": sys_["type"] == "unique",
            "coefficients": [fstr(c) for c in coeffs],
            "combination_latex": " + ".join(rf"\left({flatex(c)}\right) v_{{{i + 1}}}" for i, c in enumerate(coeffs) if c != 0) or "0"}
