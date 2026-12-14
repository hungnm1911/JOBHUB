# AI-V04 CV Evaluation & Improvement Project Status

## Current project state

The evaluation prompt now prefers Vietnamese feedback and CV rewrites, with
English only when the Job explicitly requires it.
CV evaluation also recovers otherwise valid improvements when a provider
omits a nullable field. The result includes explicit `null` values and
the available feedback after one inference.

AI-V04 F01 (BR-AI-01–07) is **implemented** in AI Kit and through the
authenticated Candidate Backend HTTP entry. The use case prepares an authorized
Job/CV pair, returns the total score, summary, five scored field reviews and CV
improvements, and does not persist the result. One structured-output inference
provides semantic assessment and feedback; the V03 calculators determine the
scores. The supplied 2026-10-25 Product decision marks **Product/Functional
Acceptance `ACCEPTED`** and closes that phase based on focused regression,
Candidate HTTP acceptance and H1/H2/H3 live evidence. The user accepts the
remaining verification risk and does not request the Backend full gate under
the current machine resource limit.
The [acceptance report](../../evaluation/ai-kit/ai-v04-final-acceptance-evaluation.md)
records the case outcomes and their limits. **Official Engineering Verification:
`INCOMPLETE / NOT RUN`** for the V04 Backend full gate; no official Backend
`PASS` or verified version `COMPLETE` is claimed.
The Uploaded CV Codex evaluation call now has a 120-second deadline, and the
frontend evaluation request allows 240 seconds for PDF normalization followed
by evaluation. Focused offline regression passed; these limits have not been
checked against a live provider.

## Deferred / not started

No approved AI-V04 functional slice remains deferred. The recorded live cases do not
establish repeatable semantic scores across inferences or provider-wide quality.
The revised Uploaded CV timeouts have no live end-to-end verification.
A completed Backend full gate result remains pending for V04.

## Implementation record (slice detail)

- **AI Kit:** `ai-kit/src/evaluation/cv-evaluation.js` owns V04 inference,
  feedback validation, section/item references and result composition. It
  reuses V03 source/rubric validation and deterministic/weighted scoring, plus
  the shared Generated/Uploaded CV career read view. V03 `matchJobCv` remains
  independent.
- **Backend:** The Candidate HTTP entry uses existing authorized Job/CV profile
  preparation and calls AI Kit `evaluateCv`. Results remain runtime-only.

## Verification status

- **2026-12-12 — Nullable improvement fields:** The regression reproduced
  `INVALID_CV_EVALUATION` and HTTP 502 before the fix. After the fix, the
  captured provider output replay returned all four improvements offline,
  the focused AI Kit and Backend suites passed (34 and 11 tests), and
  `cd ai-kit && npm run verify:agent` passed (539 tests). The Backend full
  gate was stopped during its test stage at the user's request. Verification
  used a simulated provider response.

- **2026-11-22 — Language prompt guidance:** The focused AI Kit prompt suites
  passed (5 files, 152 tests). No full gate or live provider call was run per
  the user's test-suite-only instruction.

- **2026-11-22 — Uploaded CV timeout regression:** AI Kit evaluation and
  frontend request tests failed before the fix at the missing 120-second
  per-call deadline and the 60-second transport cutoff. After the fix, three
  focused AI Kit suites passed (60 tests), the frontend AI timeout suite passed
  (2 tests), and the focused Backend V04 suite passed (11 tests). The frontend
  timeout suite is now part of `verify:agent`. Full gates and live provider
  calls were not run per the user's test-suite-only instruction.

- **2026-10-25 — Final Acceptance closure:** Product/Functional `ACCEPTED` by
  the supplied Product decision; remaining Backend full-gate verification risk
  accepted under the machine resource limit. H1 returned HTTP 200, Match Score
  60; H2 regression returned HTTP 200, Match Score 52.3333; H3 final returned
  HTTP 200, Match Score 79.2, with Kubernetes `CONFLICT` at 0 and a valid
  `NO_EVIDENCE` association. These are the supplied live outcomes
  summarized in the [acceptance report](../../evaluation/ai-kit/ai-v04-final-acceptance-evaluation.md).
  Semantic scores varied between inferences; the deterministic calculator
  continued to apply the supplied semantic assessment and field scores
  correctly. Existing AI Kit and Backend focused tests were reported PASS;
  this documentation closure did not rerun them or a provider call. The V04
  Backend full gate was not run for this closure.
- **2026-10-24 — Earlier AI Kit gate:** Focused Vitest passed (4 files, 57
  tests) and targeted ESLint passed. `cd ai-kit && npm run verify:agent` passed
  for Slice 1 (ESLint; 27 files, 451 tests). This earlier gate does not verify
  the later Backend integration or the final live cases. **V04 Backend full
  gate: `INCOMPLETE / NOT RUN`; no official Backend `PASS` is claimed.**
