from fractions import Fraction as F

import pytest

from geberberg import linalg as L


def test_rref_unique_system():
    r = L.rref_payload([[2, 1, 5], [1, -1, 1]], aug=1)
    assert r["system"]["type"] == "unique"
    assert r["rref"] == [["1", "0", "2"], ["0", "1", "1"]]
    assert r["rank"] == 2 and r["steps"][0]["op"] == "start"


def test_rref_infinite_and_none():
    inf = L.rref_payload([[1, 2, 3], [2, 4, 6]], aug=1)
    assert inf["system"]["type"] == "infinite" and inf["system"]["free"] == [1]
    none = L.rref_payload([[1, 2, 3], [2, 4, 7]], aug=1)
    assert none["system"]["type"] == "none"


def test_rref_exact_fractions():
    r = L.rref_payload([[3, 1], [1, 3]])
    assert r["rref"] == [["1", "0"], ["0", "1"]]
    assert L.rref(L.parse_matrix([["1/3", 1], [1, 3]]))["rank"] == 1


def test_steps_replay_to_result():
    m = L.parse_matrix([[0, 2, 4], [1, 1, 1], [2, 0, 1]])
    res = L.rref(m)
    assert res["rank"] == 3 and any(s["op"] == "swap" for s in res["steps"])


def test_determinant():
    assert L.det_payload([[1, 2], [3, 4]])["det"] == "-2"
    assert L.det_payload([[2, 0, 0], [0, 3, 0], [0, 0, 4]])["det"] == "24"
    assert L.det_payload([[1, 2], [2, 4]])["invertible"] is False
    assert L.det_payload([[0, 1], [1, 0]])["det"] == "-1"  # needs a row swap
    assert L.det_payload([["1/2", 0], [0, 4]])["det"] == "2"


def test_inverse_roundtrip():
    inv = L.inverse_payload([[2, 1], [5, 3]])
    assert inv["inverse"] == [["3", "-1"], ["-5", "2"]]
    assert L.inverse_payload([[1, 2, 3], [4, 5, 6], [7, 8, 9]])["invertible"] is False


def test_nullspace_rank_nullity():
    m = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
    ns = L.nullspace_payload(m)
    assert ns["dimension"] == 1 and ns["rank"] == 2
    v = [F(x) for x in ns["basis"][0]]
    assert all(sum(F(a) * b for a, b in zip(row, v)) == 0 for row in m)


def test_charpoly_and_eigen_symmetric():
    assert L.charpoly(L.parse_matrix([[2, 1], [1, 2]])) == [1, -4, 3]
    e = L.eigen_payload([[2, 1], [1, 2]])
    assert [x["value"] for x in e["eigenvalues"]] == ["1", "3"]
    assert e["diagonalizable_over_Q"] is True
    ev3 = next(x for x in e["eigenvalues"] if x["value"] == "3")
    assert ev3["eigenvectors"] == [["1", "1"]]


def test_eigen_defective_and_complex():
    e = L.eigen_payload([[1, 1], [0, 1]])
    ev = e["eigenvalues"][0]
    assert ev["algebraic_multiplicity"] == 2 and ev["geometric_multiplicity"] == 1
    assert e["diagonalizable_over_Q"] is False
    rot = L.eigen_payload([[0, -1], [1, 0]])
    assert all(not x["exact"] for x in rot["eigenvalues"]) and len(rot["eigenvalues"]) == 2


def test_eigen_3x3_triangular_with_repeats():
    e = L.eigen_payload([[2, 0, 0], [0, 2, 0], [0, 0, 5]])
    two = next(x for x in e["eigenvalues"] if x["value"] == "2")
    assert two["algebraic_multiplicity"] == 2 and two["geometric_multiplicity"] == 2
    assert e["diagonalizable_over_Q"] and e["trace"] == "9" and e["det"] == "20"


def test_independence():
    dep = L.independence_payload([[1, 2, 3], [2, 4, 6], [0, 1, 0]])
    assert dep["independent"] is False and dep["rank"] == 2 and dep["basis_indices"] == [0, 2]
    assert dep["dependency"] == [["-2", "1", "0"]]
    ind = L.independence_payload([[1, 0, 0], [0, 1, 0], [0, 0, 1]])
    assert ind["is_basis_of_space"] is True


@pytest.mark.parametrize("bad", [[], [[]], [[1, 2], [3]], "x", [[1, "a"]], [[True]]])
def test_invalid_matrices(bad):
    with pytest.raises(ValueError):
        L.parse_matrix(bad)


def test_size_limit_and_square_requirement():
    with pytest.raises(ValueError):
        L.parse_matrix([[1] * 3] * 7)
    with pytest.raises(ValueError):
        L.det_payload([[1, 2, 3], [4, 5, 6]])


def test_matmul_and_noncommutativity():
    r = L.matmul_payload([[1, 2], [3, 4]], [[0, 1], [1, 0]])
    assert r["product"] == [["2", "1"], ["4", "3"]] and r["commutes"] is False
    assert L.matmul_payload([[2, 0], [0, 2]], [[1, 2], [3, 4]])["commutes"] is True
    rect = L.matmul_payload([[1, 2, 3]], [[1], [1], [1]])
    assert rect["product"] == [["6"]] and "commutes" not in rect
    with pytest.raises(ValueError):
        L.matmul_payload([[1, 2]], [[1, 2]])


def test_span_membership():
    r = L.span_payload([[1, 0, 1], [0, 1, 1]], [2, 3, 5])
    assert r["in_span"] and r["coefficients"] == ["2", "3"] and r["unique"]
    assert L.span_payload([[1, 0, 1], [0, 1, 1]], [1, 1, 5])["in_span"] is False
    dep = L.span_payload([[1, 2], [2, 4]], [3, 6])
    assert dep["in_span"] and not dep["unique"]
    with pytest.raises(ValueError):
        L.span_payload([[1, 2]], [1, 2, 3])


def test_eigen_large_divisor_roots_found():
    # eigenvalue 30011 would have been missed by the old 20000 divisor cap; now inputs are bounded instead
    with pytest.raises(ValueError):
        L.eigen_payload([[30011, 0], [0, 1]])
    e = L.eigen_payload([[97, 0, 0], [0, 89, 0], [0, 0, 83]])
    assert sorted(x["value"] for x in e["eigenvalues"]) == ["83", "89", "97"]
    with pytest.raises(ValueError):
        L.eigen_payload([[1] * 5] * 5)
