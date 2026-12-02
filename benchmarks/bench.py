"""Micro-benchmarks of the exact engines and the HTTP layer. Run: python benchmarks/bench.py
Writes benchmarks/results.md. Numbers depend on the machine; the script prints the platform."""
import os, platform, statistics, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))
from geberberg import algebra, linalg, logic, relations
from geberberg.api import create_app

def bench(fn, n=15):
    fn()  # warm-up
    ts = []
    for _ in range(n):
        t = time.perf_counter(); fn(); ts.append((time.perf_counter() - t) * 1000)
    return statistics.median(ts), max(ts)

big = [[(i * 7 + j * 3) % 11 - 5 for j in range(7)] for i in range(6)]
sq4 = [[2, 1, 0, 0], [1, 2, 1, 0], [0, 1, 2, 1], [0, 0, 1, 2]]
f10 = " and ".join(f"(x{i} or not x{(i + 1) % 10})" for i in range(10))
f16a = " and ".join(f"x{i}" for i in range(16)); f16b = " and ".join(f"x{i}" for i in reversed(range(16)))
client = create_app(rate_per_minute=0).test_client()
cases = [
    ("truth table, 10 variables (1024 rows)", lambda: logic.truth_table(f10)),
    ("equivalence, 16 variables (enumeration)", lambda: logic.equivalent(f16a, f16b)),
    ("Gauss-Jordan 6x7 exact, with steps", lambda: linalg.rref_payload(big, 1)),
    ("eigen-analysis 4x4 exact (path matrix)", lambda: linalg.eigen_payload(sq4)),
    ("all subgroups of S4 (order 24, 30 subgroups)", lambda: algebra.subgroups_payload(algebra.symmetric(4))),
    ("all subgroups of Z_24", lambda: algebra.subgroups_payload(algebra.cyclic(24))),
    ("all subgroups of D_12 (order 24)", lambda: algebra.subgroups_payload(algebra.dihedral(12))),
    ("all subgroups of U(24) = Z2^3", lambda: algebra.subgroups_payload(algebra.units(24))),
    ("relation analysis on 8 elements", lambda: relations.analyze_relation(8, [(i, j) for i in range(8) for j in range(8) if (i - j) % 2 == 0])),
    ("HTTP round-trip: POST /api/linalg/rref (test client)", lambda: client.post("/api/linalg/rref", json={"matrix": big, "augmented": 1})),
    ("HTTP round-trip: POST /api/algebra/subgroups S4", lambda: client.post("/api/algebra/subgroups", json={"family": "Sn", "n": 4})),
]
lines = [f"# Benchmarks\n", f"Python {platform.python_version()} on {platform.platform()} ({platform.machine()}), {os.cpu_count()} logical CPUs. Median / max of 15 runs after warm-up.\n",
         "| Operation | median (ms) | max (ms) |", "|---|---:|---:|"]
for name, fn in cases:
    med, mx = bench(fn); lines.append(f"| {name} | {med:.2f} | {mx:.2f} |"); print(f"{name:62s} {med:8.2f} {mx:8.2f}")
open(os.path.join(os.path.dirname(__file__), "results.md"), "w").write("\n".join(lines) + "\n")
