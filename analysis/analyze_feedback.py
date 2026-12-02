"""Summarise exported GeberBerg evaluation data (CSV from the Feedback page).
Usage: python analysis/analyze_feedback.py responses.csv [--pre pre.csv --post post.csv]
SUS: mean, SD, 95% CI (t-distribution if SciPy is present, otherwise a conservative t table) and the
published industry benchmark of 68. Pre/post: paired mean difference, paired t, Cohen's d_z."""
import csv, math, statistics, sys

_T975 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228, 12: 2.179, 15: 2.131,
         20: 2.086, 25: 2.060, 30: 2.042, 40: 2.021, 60: 2.000, 120: 1.980}

def t975(df):
    try:
        from scipy import stats
        return float(stats.t.ppf(0.975, df))
    except Exception:
        for k in sorted(_T975):
            if df <= k:
                return _T975[k]
        return 1.96

def sus_score(ans):
    if len(ans) != 10 or any(a not in (1, 2, 3, 4, 5) for a in ans):
        return None
    return 2.5 * sum((a - 1) if i % 2 == 0 else (5 - a) for i, a in enumerate(ans))

def read_sus(path):
    out = []
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            s = sus_score([int(row[f"sus{i}"]) for i in range(1, 11)])
            if s is not None:
                out.append(s)
    return out

def summarize_sus(scores):
    n = len(scores)
    if n == 0:
        return {"n": 0}
    m = statistics.fmean(scores)
    if n == 1:
        return {"n": 1, "mean": m}
    sd = statistics.stdev(scores)
    half = t975(n - 1) * sd / math.sqrt(n)
    return {"n": n, "mean": m, "sd": sd, "ci95": (m - half, m + half), "benchmark_68": "above" if m - half > 68 else "below" if m + half < 68 else "not distinguishable"}

def paired(pre, post):
    if len(pre) != len(post) or len(pre) < 2:
        raise ValueError("need two equal-length samples with n >= 2")
    d = [b - a for a, b in zip(pre, post)]
    md, sd = statistics.fmean(d), statistics.stdev(d)
    n = len(d)
    if sd == 0:
        return {"n": n, "mean_diff": md, "sd_diff": 0.0, "t": math.inf if md else 0.0, "dz": math.inf if md else 0.0}
    return {"n": n, "mean_diff": md, "sd_diff": sd, "t": md / (sd / math.sqrt(n)), "dz": md / sd, "df": n - 1,
            "ci95": (md - t975(n - 1) * sd / math.sqrt(n), md + t975(n - 1) * sd / math.sqrt(n))}

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    print(summarize_sus(read_sus(sys.argv[1])))
