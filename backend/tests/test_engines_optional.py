"""Cross-checks against the optional back-ends. Skipped when they are not installed."""
import pytest

from geberberg import linalg, logic


def test_z3_agrees_with_enumeration():
    pytest.importorskip("z3")
    for a, b in [("not (p and q)", "not p or not q"), ("p -> q", "q -> p"), ("p xor q", "(p or q) and not (p and q)")]:
        assert logic.equivalent(a, b, "z3")["equivalent"] == logic.equivalent(a, b, "enumeration")["equivalent"]
    r = logic.equivalent("p -> q", "q -> p", "z3")
    assert r["engine"] == "z3" and r["counterexample"] is not None


def test_z3_scales_beyond_enumeration_limit():
    pytest.importorskip("z3")
    n = 20
    f = " and ".join(f"x{i}" for i in range(n))
    g = " and ".join(f"x{i}" for i in reversed(range(n)))
    assert logic.equivalent(f, g)["engine"] == "z3"


def test_sympy_rref_agrees():
    pytest.importorskip("sympy")
    from geberberg import engines
    m = [[2, 1, 5], [1, -1, 1], [3, 0, 6]]
    ours = linalg.rref_payload(m)
    theirs = engines.sympy_rref([[str(x) for x in r] for r in m])
    assert ours["rref"] == theirs["rref"] and ours["pivots"] == theirs["pivots"]
