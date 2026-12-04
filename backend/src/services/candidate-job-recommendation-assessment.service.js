import { aiKit } from "./ai-kit.service.js";
import { normalizeCandidateVisibleJob } from "./job-ai-normalization.service.js";
import { InvalidJobNormalizationSourceError } from "./job-ai-normalization-core.service.js";
import { retrieveOwnDefaultCvJobCandidates } from "./candidate-job-recommendation-retrieval.service.js";
import AppError from "../utils/app-error.js";

// BR-AI-15 returns at most 10 Jobs, so the shortlist assesses no more than that.
const DEFAULT_BATCH_SIZE = 10;
// BR-AI-11 (amended 2026-12-04): up to 3 concurrent inferences over disjoint Job groups.
const MAX_PARALLEL_INFERENCES = 3;
// The provider rejects requests over its account-wide in-flight cap with HTTP 429 at once,
// so a rate-limited group waits for a free slot and resends.
const RATE_LIMIT_RETRY_DELAYS_MS = Object.freeze([2_000, 5_000, 10_000, 20_000]);

const isRateLimited = (error) => error?.status === 429 || error?.cause?.status === 429;

const withRateLimitRetry = async (run, delaysMs) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (!isRateLimited(error) || attempt >= delaysMs.length) throw error;
      await new Promise((resolve) => { setTimeout(resolve, delaysMs[attempt]); });
    }
  }
};

// Splits into at most `groupCount` contiguous groups of near-equal size, keeping order.
const splitIntoGroups = (items, groupCount) => {
  const size = Math.ceil(items.length / Math.min(groupCount, items.length));
  const groups = [];
  for (let start = 0; start < items.length; start += size) groups.push(items.slice(start, start + size));
  return groups;
};

const assessOwnDefaultCvJobCandidates = async ({ actorUser, batchSize = DEFAULT_BATCH_SIZE,
  diagnostic, rateLimitRetryDelaysMs = RATE_LIMIT_RETRY_DELAYS_MS } = {}) => {
  if (!Number.isSafeInteger(batchSize) || batchSize < 1) {
    throw new TypeError("batchSize must be a positive integer");
  }
  if (diagnostic) diagnostic.currentStage = "retrieval";
  const { cvNormalizationResult, candidates } = await retrieveOwnDefaultCvJobCandidates({ actorUser });
  const shortlist = candidates.slice(0, batchSize);
  if (diagnostic) {
    diagnostic.retrievalCandidates = candidates.length;
    diagnostic.shortlistSize = shortlist.length;
  }
  if (!shortlist.length) return [];

  if (diagnostic) diagnostic.currentStage = "job_normalization";
  const jobs = [];
  for (const { job, vectorScore, retrievalRank } of shortlist) {
    let jobNormalizationResult;
    try {
      jobNormalizationResult = await normalizeCandidateVisibleJob({
        actorUser, jobId: job._id, strictFailures: true,
      });
    } catch (error) {
      if (error instanceof InvalidJobNormalizationSourceError) continue;
      throw error;
    }
    if (jobNormalizationResult?.status !== "READY" || !jobNormalizationResult.profile) {
      throw new AppError(503, "Recommendation Job normalization is unavailable");
    }
    jobs.push({ jobKey: `J${jobs.length + 1}`, jobNormalizationResult,
      jobId: job._id, vectorScore, retrievalRank });
  }

  if (diagnostic) diagnostic.batchSize = jobs.length;
  if (!jobs.length) return [];

  if (diagnostic) diagnostic.currentStage = "batch_inference";
  const groups = splitIntoGroups(jobs, MAX_PARALLEL_INFERENCES);
  if (diagnostic) diagnostic.inferenceGroups = groups.map((group) => group.length);
  // BR-AI-17: any failed group fails the whole request; there is no partial result.
  const groupAssessments = await Promise.all(groups.map((group) => withRateLimitRetry(
    () => aiKit.assessRecommendationBatch({
      cvNormalizationResult,
      jobs: group.map(({ jobKey, jobNormalizationResult }) => ({ jobKey, jobNormalizationResult })),
      ...(diagnostic ? { diagnostic: (event) => diagnostic.providerEvents.push(event) } : {}),
    }),
    rateLimitRetryDelaysMs,
  )));
  const assessments = groupAssessments.flat();
  if (diagnostic) diagnostic.providerEvents.push({ gate: "batch_assessment", status: "PASS",
    jobCount: assessments.length });
  return jobs.map((candidate, index) => ({ ...candidate, cvNormalizationResult,
    assessment: assessments[index] }));
};

export { assessOwnDefaultCvJobCandidates };
