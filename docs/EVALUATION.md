# Evaluation protocol

GeberBerg ships the *instruments* for a classroom evaluation; it does not ship results. Do not report learning-outcome claims until you have collected your own data.

## Design (suggested)
1. **Pre-test** (week 0): the 12-item concept inventory in `docs/concept_inventory.md` (paper or LMS), anonymous participant code.
2. **Intervention** (2–4 weeks): students use GeberBerg for the weekly exercises of a first-year discrete-mathematics / linear-algebra course. Optionally keep a comparison group using the usual materials.
3. **Post-test**: the same inventory (or a parallel form), then the in-app **Feedback** page (System Usability Scale + tasks + comments).
4. **Collect**: each student exports CSV/JSON from the Feedback page (data never leaves the browser) and hands it in with the participant code. Optional anonymous usage counters can be switched on there (counts of tab opens and challenge attempts only).
5. **Analyse**: `python analysis/analyze_feedback.py responses.csv` gives mean SUS, SD, 95 % CI and the comparison with the industry benchmark of 68; `analysis.analyze_feedback.paired()` gives the paired difference, t, d_z for pre/post scores.

## Ethics
Obtain institutional review (or documented exemption) and informed consent before collecting data. The tool stores answers only in the participant's browser; exported files contain no names. Participant codes should not be linkable to identities outside the study.

## Reporting checklist
Sample size and recruitment; course context; duration; instrument versions; missing data; effect sizes with CIs (not only p-values); limitations (self-selection, no randomisation, novelty effect, instructor effects).

## Known limitations of the instruments
* The Arabic SUS wording in the app is a working translation and has **not** been psychometrically validated. For publication, use a validated Arabic SUS or report a back-translation check.
* "System" is adapted to "tool" in the SUS items.
* The concept inventory is a draft written by the developers and has not been piloted; item difficulty and reliability (e.g. Cronbach's α, item discrimination) must be estimated on your sample.
