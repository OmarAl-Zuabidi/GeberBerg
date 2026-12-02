# Contributing
1. `make install` then `make test` (Python 3.10+, Node 20+ for the front-end tests).
2. Mathematical routines live in `backend/geberberg/*.py` and need a pytest case with a hand-checkable result (and, for logic, a vector in `shared/logic_vectors.json` so both parsers stay in sync).
3. Front-end code is plain ES modules (no build). Keep pure logic (`js/logic.js`, `js/sets.js`, `js/linear.js`, `js/proofs.js`, `js/challenges.js`) free of DOM access so it stays unit-testable.
4. New proof templates: add an entry to `frontend/js/proofs.js` with at least two distractors and a `why` for each.
Bug reports: open an issue with the input that fails and the expected result.
