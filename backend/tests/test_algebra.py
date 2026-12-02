import pytest

from geberberg import algebra as A


def idx(g, label):
    return g.labels.index(label)


@pytest.mark.parametrize("family,n,order", [("Zn", 6, 6), ("Un", 12, 4), ("Dn", 4, 8), ("Sn", 3, 6),
                                             ("Sn", 4, 24), ("klein", 0, 4)])
def test_families_are_groups(family, n, order):
    g = A.build(family, n)
    d = A.describe(g)
    assert g.n == order and d["axioms"]["is_group"]


def test_abelian_vs_nonabelian():
    assert A.describe(A.cyclic(5))["axioms"]["abelian"]
    assert not A.describe(A.symmetric(3))["axioms"]["abelian"]
    assert not A.describe(A.dihedral(5))["axioms"]["abelian"]
    assert A.describe(A.units(8))["axioms"]["abelian"]


def test_cyclic_detection_and_orders():
    z6 = A.describe(A.cyclic(6))
    assert z6["cyclic"] and sorted(z6["generators"]) == [1, 5]
    assert z6["element_orders"] == [1, 6, 3, 2, 3, 6]
    assert not A.describe(A.klein())["cyclic"]
    assert A.describe(A.units(8))["cyclic"] is False and A.describe(A.units(7))["cyclic"] is True


def test_subgroup_counts_match_theory():
    counts = {("Zn", 12): 6, ("Zn", 7): 2, ("Sn", 3): 6, ("Dn", 4): 10, ("klein", 0): 5, ("Sn", 4): 30,
              ("Un", 24): 16}
    for (fam, n), expected in counts.items():
        assert len(A.build(fam, n).all_subgroups()) == expected, (fam, n)


def test_lagrange_holds_everywhere():
    for g in (A.symmetric(4), A.dihedral(6), A.cyclic(18), A.units(24)):
        for s in g.all_subgroups():
            assert g.n % len(s) == 0


def test_cosets_partition():
    g = A.cyclic(12)
    h = sorted(g.closure([4]))
    res = A.cosets_payload(g, h)
    assert res["is_subgroup"] and res["index"] == 4 and res["lagrange"].startswith("12 = 3")
    flat = sorted(x for c in res["cosets"] for x in c)
    assert flat == list(range(12))


def test_left_right_cosets_differ_in_s3():
    g = A.symmetric(3)
    h = sorted(g.closure([idx(g, "(1 2)")]))
    left = {tuple(c) for c in g.cosets(set(h), "left")}
    right = {tuple(c) for c in g.cosets(set(h), "right")}
    assert left != right  # the subgroup <(1 2)> is not normal
    assert not next(s for s in A.subgroups_payload(g)["subgroups"] if s["elements"] == h)["normal"]


def test_subgroup_test_witnesses():
    g = A.cyclic(6)
    assert g.subgroup_test({0, 2, 4})["is_subgroup"]
    assert g.subgroup_test({0, 1})["reason"] in ("inverse", "closure")
    assert g.subgroup_test({1, 2})["reason"] == "identity"
    assert g.subgroup_test(set())["reason"] == "empty"
    assert g.subgroup_test({0, 3, 4})["reason"] in ("inverse", "closure")


def test_custom_table_failures():
    # subtraction mod 3 is not associative and has no identity
    n = 3
    sub = A.from_table(["0", "1", "2"], [[(i - j) % n for j in range(n)] for i in range(n)])
    d = A.describe(sub)
    assert not d["axioms"]["is_group"] and d["axioms"]["associativity_witness"] is not None
    # a monoid: multiplication mod 4 has an identity but 0 has no inverse
    mono = A.from_table(["0", "1", "2", "3"], [[(i * j) % 4 for j in range(4)] for i in range(4)])
    ax = A.describe(mono)["axioms"]
    assert ax["has_identity"] and ax["associative"] and not ax["is_group"] and ax["missing_inverse"] == 0


def test_invalid_inputs():
    with pytest.raises(ValueError):
        A.build("Zn", 0)
    with pytest.raises(ValueError):
        A.build("Sn", 5)
    with pytest.raises(ValueError):
        A.build("nope", 3)
    with pytest.raises(ValueError):
        A.from_table(["a", "a"], [[0, 0], [0, 0]])
    with pytest.raises(ValueError):
        A.from_table(["a", "b"], [[0, 2], [0, 0]])


def test_ring_info():
    assert A.ring_info(7)["is_field"] is True
    r = A.ring_info(12)
    assert not r["is_field"] and 4 in r["zero_divisors"] and r["units"] == [1, 5, 7, 11]
