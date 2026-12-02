# Changelog
## 1.1.0 — 2026-11-05
* Content: quantifier explorer (safe predicate parser), 14 guided proofs (adds cases, counterexample, strong induction, Euclid), 29 challenges, vector-span test, matrix products with AB vs BA.
* Back end: bounded exact eigen-analysis (fixes missed rational roots for large divisors), security headers incl. CSP, rate limiting, new endpoints `/linalg/matmul`, `/linalg/in-span`.
* Accessibility: automated audit (0 issues, light+dark), keyboard region buttons for Venn, reduced-motion support, theme-aware Cayley colours.
* Robustness: readable plain-text fallback when KaTeX is unavailable.
* Evaluation tooling: in-app SUS questionnaire with local-only storage and CSV/JSON export, optional anonymous usage counters, analysis script, protocol and draft concept inventory.
* Benchmarks and E2E tests added to the repository; CI runs all suites.
## 1.0.0 — 2026-11-04
Initial release: four modules (logic & proofs, sets/relations/functions, linear algebra, abstract algebra), challenge system, Arabic/English UI, optional Z3/SymPy engines.
