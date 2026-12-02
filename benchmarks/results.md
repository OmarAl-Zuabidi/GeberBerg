# Benchmarks

Python 3.13.18 on Linux-6.18.44-fc-v236-x86_64-with-glibc2.39 (x86_64), 2 logical CPUs. Median / max of 15 runs after warm-up.

| Operation | median (ms) | max (ms) |
|---|---:|---:|
| truth table, 10 variables (1024 rows) | 54.90 | 83.81 |
| equivalence, 16 variables (enumeration) | 696.96 | 778.34 |
| Gauss-Jordan 6x7 exact, with steps | 1.07 | 1.12 |
| eigen-analysis 4x4 exact (path matrix) | 0.93 | 1.20 |
| all subgroups of S4 (order 24, 30 subgroups) | 36.30 | 68.41 |
| all subgroups of Z_24 | 10.51 | 11.81 |
| all subgroups of D_12 (order 24) | 41.88 | 43.28 |
| all subgroups of U(24) = Z2^3 | 3.20 | 3.31 |
| relation analysis on 8 elements | 0.15 | 0.18 |
| HTTP round-trip: POST /api/linalg/rref (test client) | 1.62 | 3.21 |
| HTTP round-trip: POST /api/algebra/subgroups S4 | 37.92 | 61.97 |
