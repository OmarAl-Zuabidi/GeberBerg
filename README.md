# GeberBerg 

An interactive, bilingual (Arabic/English) web tool for learning foundational university mathematics:
**logic & proofs · sets, relations & functions · linear algebra · abstract algebra**, with a gamified challenge system.

* **Front end** – plain JavaScript ES modules (no build step), Canvas/SVG visualisations, KaTeX for formulas.
* **Back end** – Python (Flask) with *exact* rational arithmetic; optional **Z3** and **SymPy** engines (`pip install geberberg[advanced]`).
* **Offline-first visuals** – truth tables, Venn diagrams, 2D/3D transformation labs, proof builder and challenges run entirely in the browser; the back end adds exact computation (Gauss–Jordan steps, eigen-decomposition, group/subgroup analysis, relation/function checkers, Z3 equivalence).

## Quick start
```bash
pip install -e "backend[advanced,test]"     # drop ",advanced" if Z3/SymPy are unavailable
python -m geberberg                          # http://127.0.0.1:8000  (serves UI + API)
```
Docker: `docker build -t geberberg . && docker run -p 8000:8000 geberberg`.
KaTeX is loaded from a CDN; for fully offline use run `scripts/vendor_katex.sh` once (the UI prefers `frontend/vendor/katex`).

## Modules
| Module | Interactive tools |
|---|---|
| Logic & proofs | Truth-table builder with intermediate columns, DNF/CNF; practice mode that marks wrong rows; equivalence checker with counter-example (enumeration or Z3); quantifier explorer (∀/∃ over finite domains, with witnesses and the negation rule); 14 guided proofs (direct, contrapositive, contradiction, cases, counter-example, induction, strong induction) with trap cards |
| Sets, relations, functions | 3-set Venn diagram driven by expressions (∪ ∩ \ Δ ′); relation property checker with witnesses and closures; injective/surjective/bijective explorer; cardinality demo (ℕ↔ℤ) |
| Linear algebra | Exact Gauss–Jordan with every row operation, solution classification, determinant, inverse, null space, characteristic polynomial & eigenvectors, independence/basis, span membership, products (AB vs BA); 2D grid-deformation lab; 3D cube lab |
| Abstract algebra | Cayley-table explorer (ℤₙ, U(n), Dₙ, Sₙ≤4, V₄, ℤₘ×ℤₙ), all subgroups, cosets & Lagrange, custom-table axiom checker with witnesses, ℤₙ ring/field analysis |
| Challenges & evaluation | 29 self-checking levels (stars/XP in the browser); in-app SUS questionnaire with local-only storage and CSV/JSON export for classroom studies |

## API (JSON, POST unless noted)
`/api/health` (GET) · `/api/logic/{table,equivalent,entails}` · `/api/linalg/{rref,det,inverse,nullspace,eigen,independence,rref-sympy}` · `/api/algebra/{group,subgroups,cosets,check-table,ring}` · `/api/relations/analyze` · `/api/functions/analyze`.
`/api/linalg/{matmul,in-span}` added in 1.1. Errors return `{"error": "..."}` with HTTP 400 (429 when rate-limited). Inputs are size-limited (64 kB body, matrices ≤ 6×7, groups of order ≤ 24, formulas ≤ 500 chars, ≤ 10 variables per table).

## Documentation
`docs/`: USER_GUIDE, ARCHITECTURE, DEPLOYMENT (security, limits), ACCESSIBILITY (audit), EVALUATION (study protocol, SUS, analysis script), concept_inventory (draft). `benchmarks/results.md`: measured latencies.

## Tests
```bash
make test            # or: cd backend && pytest ; cd ../frontend && npm test
python tests_e2e/e2e.py          # browser end-to-end (needs: pip install playwright; server running with GEBERBERG_RATE=0)
python tests_e2e/a11y_audit.py   # automated accessibility audit
```
* Python (83 tests + 3 optional Z3/SymPy cross-checks): logic, exact linear algebra, groups/subgroups (counts checked against theory, e.g. S₄ has 30 subgroups), relations/functions, HTTP layer; Z3/SymPy cross-checks run when installed.
* JavaScript (29 tests): parser, safe predicate evaluator, set algebra, eigen routines, proof/challenge consistency, SUS scoring, math fallback.
* Browser end-to-end: 45 checks across all views, plus the accessibility audit.
* `shared/logic_vectors.json` is a conformance suite executed by **both** the Python and JavaScript parsers.

## Repository layout
```
backend/geberberg/   logic.py linalg.py algebra.py relations.py engines.py api.py
backend/tests/       pytest suite
frontend/            index.html, styles.css, js/ (pure logic + views/), tests/
shared/              cross-language test vectors
paper/               SoftwareX article draft
```

## Known limitations
* Only 2D/3D visual labs; exact eigen-analysis for ≤ 4×4 matrices with small entries, exact eigenvectors only for rational eigenvalues (others numeric).
* No classroom evaluation results are included yet (instruments and protocol are, see `docs/EVALUATION.md`). The Arabic SUS wording is not psychometrically validated.
* Z3/SymPy adapters and the gunicorn/Docker path are covered by tests/CI definitions but were not executed in the authoring sandbox.
* Subgroup enumeration is limited to groups of order ≤ 24; guided proofs are curated templates, not a general proof assistant.
* Challenge progress is per-browser (localStorage).

License: MIT. See `CITATION.cff` to cite.
