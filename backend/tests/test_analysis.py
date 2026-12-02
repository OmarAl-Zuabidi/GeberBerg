import csv, math, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "analysis"))
import analyze_feedback as A  # noqa: E402


def test_sus_scoring_matches_front_end():
    assert A.sus_score([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]) == 100
    assert A.sus_score([3] * 10) == 50
    assert A.sus_score([4, 2, 4, 2, 4, 2, 4, 2, 4, 2]) == 75
    assert A.sus_score([1, 2]) is None and A.sus_score([6] + [3] * 9) is None


def test_summary_and_ci(tmp_path):
    p = tmp_path / "r.csv"
    rows = [[5, 1, 5, 1, 5, 1, 5, 1, 5, 1], [4, 2, 4, 2, 4, 2, 4, 2, 4, 2], [4, 1, 4, 2, 5, 1, 4, 2, 4, 1]]
    with open(p, "w", newline="") as f:
        w = csv.writer(f); w.writerow(["id"] + [f"sus{i}" for i in range(1, 11)])
        for i, r in enumerate(rows): w.writerow([i] + r)
    s = A.summarize_sus(A.read_sus(p))
    assert s["n"] == 3 and 80 < s["mean"] < 95 and s["ci95"][0] < s["mean"] < s["ci95"][1]
    assert A.summarize_sus([])["n"] == 0


def test_paired_effect_size():
    r = A.paired([4, 5, 6, 7, 8], [6, 6, 8, 8, 10])
    assert math.isclose(r["mean_diff"], 1.6) and r["df"] == 4 and r["dz"] > 1 and r["ci95"][0] > 0
    assert A.paired([1, 2], [2, 3])["t"] == math.inf
    try:
        A.paired([1], [2]); assert False
    except ValueError:
        pass
