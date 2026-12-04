import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ retrieve: vi.fn(), normalizeJob: vi.fn(), assess: vi.fn() }));
vi.mock("../../src/services/candidate-job-recommendation-retrieval.service.js", () => ({
  retrieveOwnDefaultCvJobCandidates: mocks.retrieve,
}));
vi.mock("../../src/services/job-ai-normalization.service.js", () => ({
  normalizeCandidateVisibleJob: mocks.normalizeJob,
}));
vi.mock("../../src/services/ai-kit.service.js", () => ({
  aiKit: { assessRecommendationBatch: mocks.assess },
}));

import { assessOwnDefaultCvJobCandidates } from "../../src/services/candidate-job-recommendation-assessment.service.js";
import { InvalidJobNormalizationSourceError } from "../../src/services/job-ai-normalization-core.service.js";

const actorUser = { _id: "candidate" };
const cvNormalizationResult = { status: "READY", profile: { source: { candidateCvId: "cv" } } };
const candidates = Array.from({ length: 15 }, (_, index) => ({
  job: { _id: `job-${index + 1}` }, vectorScore: 1 - index / 100,
  retrievalRank: index + 1,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.retrieve.mockResolvedValue({ cvNormalizationResult, candidates });
  mocks.normalizeJob.mockImplementation(async ({ jobId }) => ({ status: "READY", profile: {
    source: { jobId },
  } }));
  mocks.assess.mockImplementation(async ({ jobs }) => jobs.map(({ jobKey }) => ({ jobKey,
    requirementGroups: [], reason: `Reason ${jobKey}` })));
});

describe("AI-V05 Slice 04 Backend handoff", () => {
  it("assesses the first 10 Vector-ranked Jobs in at most 3 concurrent groups", async () => {
    const result = await assessOwnDefaultCvJobCandidates({ actorUser });
    expect(mocks.retrieve).toHaveBeenCalledOnce();
    expect(mocks.normalizeJob).toHaveBeenCalledTimes(10);
    expect(mocks.normalizeJob.mock.calls.map(([input]) => input)).toEqual(
      candidates.slice(0, 10).map(({ job }) => ({
        actorUser, jobId: job._id, strictFailures: true,
      })),
    );
    expect(mocks.assess).toHaveBeenCalledTimes(3);
    for (const [input] of mocks.assess.mock.calls) {
      expect(input.cvNormalizationResult).toBe(cvNormalizationResult);
    }
    expect(mocks.assess.mock.calls.map(([input]) => input.jobs.map(({ jobKey }) => jobKey)))
      .toEqual([["J1", "J2", "J3", "J4"], ["J5", "J6", "J7", "J8"], ["J9", "J10"]]);
    expect(result).toHaveLength(10);
    expect(result[0].cvNormalizationResult).toBe(cvNormalizationResult);
    expect(result[9]).toMatchObject({ jobId: "job-10", vectorScore: 0.91,
      assessment: { reason: "Reason J10" } });
  });

  it("runs the groups concurrently and keeps retrieval order when they finish out of order", async () => {
    let release
    const gate = new Promise((resolve) => { release = resolve })
    let started = 0
    mocks.assess.mockImplementation(async ({ jobs }) => {
      started += 1
      if (jobs[0].jobKey === "J1") await gate
      return jobs.map(({ jobKey }) => ({ jobKey, requirementGroups: [], reason: `Reason ${jobKey}` }))
    })
    const pending = assessOwnDefaultCvJobCandidates({ actorUser })
    await vi.waitFor(() => expect(started).toBe(3))
    release()
    const result = await pending
    expect(result.map(({ jobKey }) => jobKey)).toEqual(Array.from({ length: 10 }, (_, index) => `J${index + 1}`))
    expect(result.map(({ assessment }) => assessment.reason)[0]).toBe("Reason J1")
  });

  it("accepts an adjustable batch size", async () => {
    const result = await assessOwnDefaultCvJobCandidates({ actorUser, batchSize: 2 });
    expect(result).toHaveLength(2);
    expect(mocks.normalizeJob).toHaveBeenCalledTimes(2);
    expect(mocks.assess).toHaveBeenCalledTimes(2);
  });

  it("does not infer for an empty retrieval", async () => {
    mocks.retrieve.mockResolvedValue({ cvNormalizationResult, candidates: [] });
    expect(await assessOwnDefaultCvJobCandidates({ actorUser })).toEqual([]);
    expect(mocks.assess).not.toHaveBeenCalled();
  });

  it("skips only identified invalid Jobs and keeps retrieval order and actual batch keys", async () => {
    mocks.normalizeJob.mockImplementation(async ({ jobId }) => {
      if (jobId === "job-2" || jobId === "job-4") {
        throw new InvalidJobNormalizationSourceError(500, "Invalid Job source");
      }
      return { status: "READY", profile: { source: { jobId } } };
    });
    const result = await assessOwnDefaultCvJobCandidates({ actorUser, batchSize: 4 });
    expect(result.map(({ jobId, retrievalRank, jobKey }) => ({ jobId, retrievalRank, jobKey })))
      .toEqual([{ jobId: "job-1", retrievalRank: 1, jobKey: "J1" },
        { jobId: "job-3", retrievalRank: 3, jobKey: "J2" }]);
    expect(mocks.assess.mock.calls.flatMap(([input]) => input.jobs.map(({ jobKey }) => jobKey)))
      .toEqual(["J1", "J2"]);
  });

  it("returns an empty result without inference when all shortlisted Jobs are invalid", async () => {
    mocks.normalizeJob.mockRejectedValue(new InvalidJobNormalizationSourceError(500, "Invalid Job source"));
    expect(await assessOwnDefaultCvJobCandidates({ actorUser, batchSize: 2 })).toEqual([]);
    expect(mocks.assess).not.toHaveBeenCalled();
  });

  it("propagates dependency failures and unclassified FAILED results", async () => {
    const failure = new Error("MongoDB unavailable");
    mocks.normalizeJob.mockRejectedValueOnce(failure);
    await expect(assessOwnDefaultCvJobCandidates({ actorUser })).rejects.toBe(failure);
    expect(mocks.assess).not.toHaveBeenCalled();
    mocks.normalizeJob.mockResolvedValueOnce({ status: "FAILED", profile: null });
    await expect(assessOwnDefaultCvJobCandidates({ actorUser })).rejects.toMatchObject({ statusCode: 503 });
    expect(mocks.assess).not.toHaveBeenCalled();
  });

  it("fails the whole request when Job normalization or batch assessment fails", async () => {
    mocks.normalizeJob.mockResolvedValueOnce({ status: "FAILED" });
    await expect(assessOwnDefaultCvJobCandidates({ actorUser })).rejects.toMatchObject({ statusCode: 503 });
    expect(mocks.assess).not.toHaveBeenCalled();
    mocks.normalizeJob.mockImplementation(async ({ jobId }) => ({ status: "READY", profile: {
      source: { jobId },
    } }));
    const failure = new Error("Invalid batch");
    mocks.assess.mockRejectedValue(failure);
    await expect(assessOwnDefaultCvJobCandidates({ actorUser })).rejects.toBe(failure);
    // One failed group among successful ones still fails the request (BR-AI-17).
    mocks.assess.mockImplementation(async ({ jobs }) => {
      if (jobs[0].jobKey === "J5") throw failure;
      return jobs.map(({ jobKey }) => ({ jobKey, requirementGroups: [], reason: `Reason ${jobKey}` }));
    });
    await expect(assessOwnDefaultCvJobCandidates({ actorUser })).rejects.toBe(failure);
  });

  it("resends a group rejected by the provider's in-flight limit and fails after the retries run out", async () => {
    const rateLimited = Object.assign(new Error("Too many requests at once"), { status: 429 });
    let j5Attempts = 0;
    mocks.assess.mockImplementation(async ({ jobs }) => {
      if (jobs[0].jobKey === "J5" && (j5Attempts += 1) <= 2) throw rateLimited;
      return jobs.map(({ jobKey }) => ({ jobKey, requirementGroups: [], reason: `Reason ${jobKey}` }));
    });
    const result = await assessOwnDefaultCvJobCandidates({ actorUser, rateLimitRetryDelaysMs: [0, 0] });
    expect(result).toHaveLength(10);
    expect(j5Attempts).toBe(3);
    expect(mocks.assess).toHaveBeenCalledTimes(5);

    mocks.assess.mockClear();
    mocks.assess.mockRejectedValue(rateLimited);
    await expect(assessOwnDefaultCvJobCandidates({ actorUser, batchSize: 1, rateLimitRetryDelaysMs: [0, 0] }))
      .rejects.toBe(rateLimited);
    expect(mocks.assess).toHaveBeenCalledTimes(3);

    // Other failures are not retried.
    mocks.assess.mockClear();
    const invalid = new Error("Invalid batch");
    mocks.assess.mockRejectedValue(invalid);
    await expect(assessOwnDefaultCvJobCandidates({ actorUser, batchSize: 1, rateLimitRetryDelaysMs: [0, 0] }))
      .rejects.toBe(invalid);
    expect(mocks.assess).toHaveBeenCalledOnce();
  });
});
