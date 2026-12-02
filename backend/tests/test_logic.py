import json
from pathlib import Path

import pytest

from geberberg import logic

VECTORS = json.loads((Path(__file__).resolve().parents[2] / "shared" / "logic_vectors.json").read_text())["cases"]


@pytest.mark.parametrize("case", VECTORS, ids=[c["formula"] for c in VECTORS])
def test_conformance_vectors(case):
    t = logic.truth_table(case["formula"])
    assert t["variables"] == case["vars"]
    assert [r["result"] for r in t["rows"]] == case["result"]
    assert t["classification"] == case["class"]


def test_precedence_and_associativity():
    assert logic.parse("p or q and r") == ("or", ("var", "p"), ("and", ("var", "q"), ("var", "r")))
    assert logic.parse("p -> q -> r") == ("imp", ("var", "p"), ("imp", ("var", "q"), ("var", "r")))
    assert logic.parse("not p and q") == ("and", ("not", ("var", "p")), ("var", "q"))


@pytest.mark.parametrize("bad", ["", "p and", "(p", "p q", "p $ q", "2", "and p"])
def test_parse_errors(bad):
    with pytest.raises(logic.ParseError):
        logic.parse(bad)


def test_formula_length_limit():
    with pytest.raises(logic.ParseError):
        logic.parse("p " + "and p " * 200)


def test_latex_parenthesisation():
    assert logic.to_latex(logic.parse("(p or q) and r")) == r"(p \lor q) \land r"
    assert logic.to_latex(logic.parse("p -> (q -> r)")) == r"p \to q \to r"
    assert logic.to_latex(logic.parse("(p -> q) -> r")) == r"(p \to q) \to r"
    assert logic.to_latex(logic.parse("not (p and q)")) == r"\neg (p \land q)"


def test_normal_forms():
    t = logic.truth_table("p xor q")
    assert t["dnf"] == "(p ∧ ¬q) ∨ (¬p ∧ q)"
    assert t["cnf"] == "(¬p ∨ ¬q) ∧ (p ∨ q)"  # maxterms follow row order
    assert logic.truth_table("p or not p")["dnf"] == "1"
    assert logic.truth_table("p and not p")["dnf"] == "0"


def test_equivalence_and_counterexample():
    assert logic.equivalent("not (p and q)", "not p or not q")["equivalent"]
    r = logic.equivalent("p -> q", "q -> p")
    assert not r["equivalent"]
    env = r["counterexample"]
    assert logic.evaluate(logic.parse("p -> q"), env) != logic.evaluate(logic.parse("q -> p"), env)


def test_contrapositive_equivalence():
    assert logic.equivalent("p -> q", "not q -> not p")["equivalent"]


def test_entailment_modus_ponens_and_fallacy():
    assert logic.entails(["p -> q", "p"], "q")["valid"]
    bad = logic.entails(["p -> q", "q"], "p")  # affirming the consequent
    assert not bad["valid"] and bad["counterexample"] == {"p": False, "q": True}


def test_variable_limits():
    big = " and ".join(f"x{i}" for i in range(11))
    with pytest.raises(ValueError):
        logic.truth_table(big)


def test_subformula_columns_are_unique_and_ordered():
    t = logic.truth_table("(p and q) or (p and q)")
    assert len(t["columns"]) == 2  # p∧q appears once, then the disjunction
