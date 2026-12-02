# Architecture
```
Browser (ES modules, no build)                     Server (Flask, stateless JSON)
 views/*.js  ── DOM/Canvas/SVG ─┐                    api.py  ── validation, limits, headers
 logic.js sets.js linear.js      │  local, instant   logic.py  parser, truth tables, equivalence (+ Z3)
 proofs.js challenges.js         │                   linalg.py exact Fractions: RREF, det, inverse, null space,
 predicate.js plaintex.js sus.js ┘                              charpoly, eigen, span, products (+ SymPy check)
 api.js ───────── fetch ──────────────────────────► algebra.py groups, subgroups (join closure), cosets, rings
                                                    relations.py relation/function checkers with witnesses
shared/logic_vectors.json  ← executed by both parsers' test suites
```
**Principles:** (1) exact arithmetic in the default path; Z3/SymPy are optional cross-checks. (2) Pure logic modules have no DOM access and are unit-tested under Node. (3) Every negative verdict carries a witness. (4) Bounded inputs everywhere. (5) The front end degrades gracefully: without the back end, visual tools work and the others explain what is missing; without KaTeX, formulas render as readable Unicode text.
**Why no React/TypeScript:** the tool is a set of independent small widgets; a build-less ES-module front end keeps classroom deployment to one command and lets the pure modules be tested with Node's built-in runner. Typing is by JSDoc-free convention plus tests; adopting TypeScript later is mechanical because modules are already DOM-free.
