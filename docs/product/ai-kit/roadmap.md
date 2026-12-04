# JOBHUB AI Kit Product Roadmap

## Purpose

This document is the roadmap authority for JOBHUB AI Kit business versions and
their scope. Approved AI Kit Product Specifications belong under
`docs/product/ai-kit/versions/`, and approved AI Kit Data Contracts belong under
`docs/data/ai-kit/versions/`.

This roadmap and `docs/product/backend/roadmap.md` have no parent-child approval
relationship. The Backend roadmap is not a portfolio approval gate for AI Kit
versions. AI Kit capabilities must still preserve JOBHUB Backend domain
boundaries and canonical data semantics.

## Current state

### AI-V01 — Job/CV Normalization

- **Product/Data approval status:** `APPROVED`
- **Implementation status:** `IMPLEMENTED — VERIFIED OFFLINE` (F01/F02 and
  Backend B1 internal Job / B2 own Generated CV runtime consumers)
- **Final Acceptance status:** `ACCEPTED` by owner on 2026-12-04 for the
  implemented F01/F02 and Backend B1/B2 scope, with the recorded BSON type-6
  end-to-end verification limit. This decision does not add a full-gate claim.
- **Functional requirements:** `F01`, `F02`
- **Business rules:** `BR-AI-01` through `BR-AI-14`
- **Canonical Product Specification:**
  [`versions/v01-job-cv-normalization.md`](versions/v01-job-cv-normalization.md)
- **Canonical Data Contract:**
  [`../../data/ai-kit/versions/ai-v01-job-cv-normalization-data-model.md`](../../data/ai-kit/versions/ai-v01-job-cv-normalization-data-model.md)

AI-V01 is an approved AI Kit business version. Implementation and verification
evidence, including resolved
Final Acceptance H1/H2/H3 findings, is recorded in the
[AI-V01 status leaf](../../project-status/ai-kit/v01-job-cv-normalization.md).
Public Job access, Uploaded CV processing, HTTP integration, Job/CV CRUD hooks,
and AI-specific persistence remain deferred/outside this runtime scope.

### AI-V02 — Uploaded CV Normalization

- **Product/Data approval status:** `APPROVED` (F01, BR-AI-15–BR-AI-22,
  baseline decisions D1–D4)
- **Implementation status:** See the [AI-V02 project-status leaf](../../project-status/ai-kit/v02-uploaded-cv-normalization.md)
- **Final Acceptance status:** `ACCEPTED` (2026-10-23; documented semantic
  limitations retained in the [AI-V02 project-status leaf](../../project-status/ai-kit/v02-uploaded-cv-normalization.md))
- **Functional requirements:** `F01`
- **Business rules:** `BR-AI-15` through `BR-AI-22`
- **Canonical Product Specification:**
  [`versions/v02-uploaded-cv-normalization.md`](versions/v02-uploaded-cv-normalization.md)
- **Canonical Data Contract:**
  [`../../data/ai-kit/versions/ai-v02-uploaded-cv-normalization-data-model.md`](../../data/ai-kit/versions/ai-v02-uploaded-cv-normalization-data-model.md)

The approved Product/Data Contract governs AI-V02; implementation verification
and Final Acceptance evidence are recorded in the linked status leaf and
[BR-AI-22 evaluation report](../../evaluation/ai-kit/ai-v02-br-ai-22-evaluation-report.md).

### AI-V03 — Job–CV Matching & Weighted Scoring

- **Product/Data approval status:** `APPROVED`
- **Implementation status:** `IMPLEMENTED — VERIFIED OFFLINE` (F01–F04 and
  Candidate Backend HTTP entry)
- **Final Acceptance status:** `ACCEPTED` (2026-10-24; representative live
  semantic evaluation and accepted deviations recorded in the linked status leaf)
- **Functional requirements:** `F01` through `F04`
- **Business rules:** `BR-AI-23` through `BR-AI-34`
- **Canonical Product Specification:**
  [`versions/v03-job-cv-matching-scoring.md`](versions/v03-job-cv-matching-scoring.md)
- **Canonical Data Contract:**
  [`../../data/ai-kit/versions/v03-job-cv-matching-scoring.md`](../../data/ai-kit/versions/v03-job-cv-matching-scoring.md)

AI-V03 implementation, offline verification, representative live evaluation,
and the Product Owner's Final Acceptance decision are recorded in the
[AI-V03 status leaf](../../project-status/ai-kit/v03-job-cv-matching-scoring.md).
AI #1, AI #2, and AI #3 in Engineering architecture remain direction only and
do not independently approve another version, scope, Product Specification, or
Data Contract.

### AI-V04 — CV Evaluation & Improvement

- **Product/Data approval status:** `APPROVED`
- **Implementation status:** `IMPLEMENTED` (AI Kit evaluation and Candidate
  Backend HTTP entry; focused tests passed per recorded evidence)
- **Final Acceptance status:** `ACCEPTED` for Product/Functional behavior
  (2026-10-25; focused regression, HTTP acceptance, H1/H2/H3). Product/Functional
  phase closed by the Product decision with the remaining verification risk accepted.
- **Official Engineering Verification:** `INCOMPLETE / NOT RUN` (V04 Backend full
  gate); no official Backend `PASS` or verified version `COMPLETE` claim.
- **Functional requirements:** `F01`
- **Business rules:** `BR-AI-01` through `BR-AI-07`
- **Canonical Product Specification:**
  [`versions/v04-cv-evaluation-improvement.md`](versions/v04-cv-evaluation-improvement.md)
- **Canonical Data Contract:**
  [`../../data/ai-kit/versions/v04-cv-evaluation-improvement.md`](../../data/ai-kit/versions/v04-cv-evaluation-improvement.md)

AI-V04 uses V01/V02 Match Profiles and V03 scoring for a CV evaluation with
feedback through the Candidate HTTP entry. The Product/Functional phase is
closed; official engineering closure remains unverified. Acceptance evidence
and the verification limit are recorded in the
[AI-V04 project-status leaf](../../project-status/ai-kit/v04-cv-evaluation-improvement.md).

### AI-V05 — Candidate Job Recommendation

- **Product/Data approval status:** `APPROVED` (Product/Data Decisions supplied for AI-V05)
- **Implementation status:** `IMPLEMENTED — FOCUSED OFFLINE VERIFIED`; two
  Generated/Uploaded Default CV live HTTP checkpoints passed. The later F03
  evidence and timeout fixes have not been rerun live.
- **Final Acceptance status:** `ACCEPTED` by owner on 2026-12-04 for the
  current implemented scope, with the live quality, timeout, token-usage,
  and full-gate limits recorded in the status leaf.
- **Functional requirements:** `F01` through `F04`
- **Business rules:** `BR-AI-01` through `BR-AI-19`
- **Canonical Product Specification:**
  [`versions/v05-candidate-job-recommendation.md`](versions/v05-candidate-job-recommendation.md)
- **Canonical Data Contract:**
  [`../../data/ai-kit/versions/v05-candidate-job-recommendation.md`](../../data/ai-kit/versions/v05-candidate-job-recommendation.md)

Current implementation, acceptance decision, and verification limits are recorded in the
[AI-V05 project-status leaf](../../project-status/ai-kit/v05-candidate-job-recommendation.md).

### AI-V06 — Job-Targeted CV Optimization and Generated Draft

- **Product/Data approval status:** `APPROVED` (direct Product Owner approval of
  the current AI-V06 Product Specification and Data Contract, including the M1
  fallback decision)
- **Implementation status:** `IMPLEMENTED — FOCUSED OFFLINE AND REPRESENTATIVE LIVE VERIFIED`
  for the Backend/AI Kit scope; official full gates were not run for V06.
- **Final Acceptance status:** `ACCEPTED` (2026-10-26, Product Owner decision;
  known LLM quality and verification limits recorded in the
  [acceptance evaluation](../../evaluation/ai-kit/ai-v06-final-acceptance-evaluation.md))
- **Functional requirements:** `F01` through `F04`
- **Business rules:** `BR-AI-01` through `BR-AI-10`
- **Canonical Product Specification:**
  [`versions/v06-job-targeted-cv-optimization.md`](versions/v06-job-targeted-cv-optimization.md)
- **Canonical Data Contract:**
  [`../../data/ai-kit/versions/v06-job-targeted-cv-optimization.md`](../../data/ai-kit/versions/v06-job-targeted-cv-optimization.md)

The [AI-V06 project-status leaf](../../project-status/ai-kit/v06-job-targeted-cv-optimization.md)
records the implemented slices and verification limits. The Backend/AI Kit
phase was accepted on 2026-10-26; the Preview → Signed Proposal → Diff Review →
Commit flow (Backend R0–R4, Frontend F1–F4) was accepted as MVP and the phase
closed on 2026-11-24 by Product Owner decision. Acceptance does not claim live
fallback, live-provider, official full-gate, or full end-to-end browser verification.
