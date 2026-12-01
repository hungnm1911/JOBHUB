import mongoose from "mongoose";

import CATEGORY_LEVEL from "../constants/category-level.js";
import COMPANY_APPROVAL_STATUS from "../constants/company-approval-status.js";
import COMPANY_OPERATIONAL_STATUS from "../constants/company-operational-status.js";
import EMPLOYMENT_TYPE from "../constants/employment-type.js";
import JOB_DISCOVERY_SORT from "../constants/job-discovery-sort.js";
import JOB_DISCOVERY_VISIBILITY from "../constants/job-discovery-visibility.js";
import JOB_INVITATION_STATUS from "../constants/job-invitation-status.js";
import JOB_STATUS from "../constants/job-status.js";
import SALARY_PERIOD from "../constants/salary-period.js";
import SALARY_TYPE from "../constants/salary-type.js";
import USER_ROLE from "../constants/user-role.js";
import WORK_MODE from "../constants/work-mode.js";
import Application from "../models/application.model.js";
import Category from "../models/category.model.js";
import Company from "../models/company.model.js";
import ExperienceLevel from "../models/experience-level.model.js";
import Job from "../models/job.model.js";
import JobInvitation from "../models/job-invitation.model.js";
import SavedJob from "../models/saved-job.model.js";
import {
  evaluateJobInvitationCurrentStateFromResources,
  loadJobInvitationCurrentStateResources,
} from "./job-invitation-current-state.service.js";
import {
  resolveJobDiscoveryVisibility,
  toPublicJobLocation,
  toPublicJobSalary,
} from "./job.service.js";
import { normalizeLocationFilterSelections } from "./location.service.js";
import AppError from "../utils/app-error.js";
import { escapeRegex } from "../utils/escape-regex.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const FEATURED_LIMIT = 6;
const FEATURED_TOP_JOBS = 18;

const EMPLOYMENT_TYPE_VALUES = new Set(Object.values(EMPLOYMENT_TYPE));
const WORK_MODE_VALUES = new Set(Object.values(WORK_MODE));
const FILTERABLE_SALARY_PERIOD_VALUES = new Set(
  Object.values(SALARY_PERIOD).filter((period) => period !== SALARY_PERIOD.ETC),
);
const SALARY_FILTER_AMOUNT_PATTERN = /^-?\d+$/;

const normalizeArray = (values, field, { allowedValues = null } = {}) => {
  if (values == null) {
    return [];
  }

  const rawValues = Array.isArray(values) ? values : [values];
  const normalized = [];
  const seen = new Set();

  for (const rawValue of rawValues) {
    if (typeof rawValue !== "string") {
      throw new AppError(400, `${field} must contain strings`, { field });
    }

    for (const entry of rawValue.split(",")) {
      const trimmed = entry.trim();

      if (trimmed === "" || seen.has(trimmed)) {
        continue;
      }

      if (allowedValues && !allowedValues.has(trimmed)) {
        throw new AppError(400, `Invalid ${field} entry`, { field });
      }

      seen.add(trimmed);
      normalized.push(trimmed);
    }
  }

  return normalized;
};

const normalizeObjectIds = (values, field) => {
  const normalized = normalizeArray(values, field);

  for (const value of normalized) {
    if (!mongoose.Types.ObjectId.isValid(value)) {
      throw new AppError(400, `Invalid ${field} entry`, { field });
    }
  }

  return normalized.map((value) => new mongoose.Types.ObjectId(value));
};

const normalizeCompanyId = (value) => {
  if (value == null) {
    return null;
  }

  if (typeof value !== "string" || !mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(400, "Invalid companyId", { field: "companyId" });
  }

  return new mongoose.Types.ObjectId(value);
};

const normalizePageValue = (value, field, fallback, maximum = Infinity) => {
  if (value == null || value === "") {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new AppError(400, `${field} must be a positive integer`, { field });
  }

  return parsed;
};

const normalizeKeyword = (value) => {
  if (value == null) {
    return "";
  }

  if (typeof value !== "string") {
    throw new AppError(400, "keyword must be a string", {
      field: "keyword",
    });
  }

  return value.trim();
};

const isAbsentSalaryFilterValue = (value) => {
  return value == null || (typeof value === "string" && value.trim() === "");
};

const normalizeSalaryFilterAmount = (value, field) => {
  const trimmed = typeof value === "string" ? value.trim() : value;
  const amount =
    typeof trimmed === "string" && SALARY_FILTER_AMOUNT_PATTERN.test(trimmed)
      ? Number(trimmed)
      : trimmed;

  if (!Number.isSafeInteger(amount)) {
    throw new AppError(400, `${field} must be an integer VND amount`, {
      field,
    });
  }

  return amount;
};

const normalizeSalaryFilter = ({ salaryPeriod, salaryMin, salaryMax }) => {
  const entries = [
    ["salaryPeriod", salaryPeriod],
    ["salaryMin", salaryMin],
    ["salaryMax", salaryMax],
  ];

  if (entries.every(([, value]) => isAbsentSalaryFilterValue(value))) {
    return null;
  }

  for (const [field, value] of entries) {
    if (isAbsentSalaryFilterValue(value)) {
      throw new AppError(
        400,
        "Salary filter requires salaryPeriod, salaryMin, and salaryMax",
        { field },
      );
    }
  }

  const period =
    typeof salaryPeriod === "string" ? salaryPeriod.trim() : salaryPeriod;

  if (!FILTERABLE_SALARY_PERIOD_VALUES.has(period)) {
    throw new AppError(400, "salaryPeriod must be a filterable Salary Period", {
      field: "salaryPeriod",
    });
  }

  const minAmount = normalizeSalaryFilterAmount(salaryMin, "salaryMin");
  const maxAmount = normalizeSalaryFilterAmount(salaryMax, "salaryMax");

  if (minAmount > maxAmount) {
    throw new AppError(400, "salaryMin must not exceed salaryMax", {
      field: "salaryMin",
    });
  }

  return { period, minAmount, maxAmount };
};

const resolveCategoryBranches = async (categoryBranches) => {
  if (categoryBranches == null) {
    return [];
  }

  if (!Array.isArray(categoryBranches)) {
    throw new AppError(400, "categories must be an array", {
      field: "categories",
    });
  }

  if (categoryBranches.length === 0) {
    return [];
  }

  const normalizedEntries = categoryBranches.map((entry) => {
    if (!entry || typeof entry !== "object") {
      throw new AppError(400, "Each categories entry must be an object", {
        field: "categories",
      });
    }

    const { fieldId } = entry;
    const positionIds = entry.positionIds ?? [];

    if (!mongoose.Types.ObjectId.isValid(fieldId)) {
      throw new AppError(400, "categories entries require a valid fieldId", {
        field: "categories",
      });
    }

    if (!Array.isArray(positionIds)) {
      throw new AppError(400, "categories positionIds must be an array", {
        field: "categories",
      });
    }

    return {
      fieldId: new mongoose.Types.ObjectId(fieldId),
      positionIds: normalizeObjectIds(positionIds, "categories"),
    };
  });

  const allCategoryIds = [
    ...new Set(
      normalizedEntries.flatMap(({ fieldId, positionIds }) => [
        fieldId.toString(),
        ...positionIds.map((id) => id.toString()),
      ]),
    ),
  ];
  const categories = await Category.find({
    _id: { $in: allCategoryIds },
  })
    .select("_id level parentCategoryId")
    .lean();
  const categoryById = new Map(
    categories.map((category) => [category._id.toString(), category]),
  );

  if (categories.length !== allCategoryIds.length) {
    throw new AppError(400, "categories references unknown Category", {
      field: "categories",
    });
  }

  return normalizedEntries.map(({ fieldId, positionIds }) => {
    const field = categoryById.get(fieldId.toString());

    if (field.level !== CATEGORY_LEVEL.FIELD) {
      throw new AppError(400, "categories fieldId must reference FIELD", {
        field: "categories",
      });
    }

    for (const positionId of positionIds) {
      const position = categoryById.get(positionId.toString());

      if (
        position.level !== CATEGORY_LEVEL.POSITION ||
        position.parentCategoryId?.toString() !== fieldId.toString()
      ) {
        throw new AppError(
          400,
          "Each selected Position must belong to its Field",
          { field: "categories" },
        );
      }
    }

    return {
      fieldId,
      positionIds,
    };
  });
};

const assertJobDiscoveryActor = (user) => {
  if (user && user.role !== USER_ROLE.CANDIDATE) {
    throw new AppError(403, "Job Discovery access is not available for this actor", {
      field: "role",
    });
  }
};

const buildPublicCompany = (company) => {
  return {
    id: company._id.toString(),
    name: company.name,
    logoUrl: company.logoUrl,
    bannerUrl: company.bannerUrl,
    website: company.website,
    address: company.address,
    description: company.description,
    descriptionHtml: company.descriptionHtml ?? null,
    contactInfo: company.contactInfo,
  };
};

const buildPublicCompanySummary = (company) => {
  return {
    id: company._id.toString(),
    name: company.name,
    logoUrl: company.logoUrl,
  };
};

const buildPublicCategory = (category) => {
  if (!category) {
    return null;
  }

  return {
    id: category._id.toString(),
    name: category.name,
    level: category.level,
    parentCategoryId:
      category.parentCategoryId == null
        ? null
        : category.parentCategoryId.toString(),
  };
};

const buildPublicExperienceLevel = (experienceLevel) => {
  if (!experienceLevel) {
    return null;
  }

  return {
    id: experienceLevel._id.toString(),
    code: experienceLevel.code,
  };
};

const buildPublicJob = ({
  job,
  company,
  categoryById,
  experienceLevelById,
  visibility,
  detail = false,
  isSaved = undefined,
  viewerApplication = undefined,
  viewerPendingInvitationId = undefined,
}) => {
  const publicJob = {
    id: job._id.toString(),
    title: job.title,
    company: detail
      ? buildPublicCompany(company)
      : buildPublicCompanySummary(company),
    fieldCategories: job.fieldCategoryIds
      .map((id) => buildPublicCategory(categoryById.get(id.toString())))
      .filter(Boolean),
    positionCategories: job.positionCategoryIds
      .map((id) => buildPublicCategory(categoryById.get(id.toString())))
      .filter(Boolean),
    location: toPublicJobLocation(job.location),
    workModes: job.workModes,
    employmentType: job.employmentType,
    experienceLevel: buildPublicExperienceLevel(
      experienceLevelById.get(job.experienceLevelId?.toString()),
    ),
    salary: toPublicJobSalary(job.salary),
    publishedAt: job.publishedAt,
    applicationDeadline: job.applicationDeadline,
    status: job.status,
    effectiveState: visibility,
    isHistoricalReadOnly:
      visibility === JOB_DISCOVERY_VISIBILITY.HISTORICAL_READ_ONLY,
    isAcceptingApplications:
      visibility === JOB_DISCOVERY_VISIBILITY.DISCOVERABLE,
  };

  if (detail) {
    publicJob.jobDescription = job.jobDescription;
    publicJob.jobDescriptionHtml = job.jobDescriptionHtml ?? null;
    publicJob.requiredSkills = job.requiredSkills;
  }

  if (isSaved !== undefined) {
    publicJob.isSaved = isSaved;
  }

  if (viewerApplication !== undefined) {
    publicJob.viewerApplication = viewerApplication;
  }

  if (viewerPendingInvitationId !== undefined) {
    publicJob.viewerPendingInvitationId = viewerPendingInvitationId;
  }

  return publicJob;
};

const resolveCandidateJobDiscoveryStates = async ({
  candidateUserId,
  jobIds,
  now = new Date(),
}) => {
  if (!candidateUserId || jobIds.length === 0) {
    return {
      savedJobIds: new Set(),
      applicationByJobId: new Map(),
      pendingInvitationIdByJobId: new Map(),
    };
  }

  const [savedEntries, applications, pendingInvitations] = await Promise.all([
    SavedJob.find({
      candidateUserId,
      jobId: { $in: jobIds },
    })
      .select("jobId")
      .lean(),
    Application.find({
      candidateUserId,
      jobId: { $in: jobIds },
    })
      .select("_id jobId status")
      .lean(),
    JobInvitation.find({
      candidateUserId,
      jobId: { $in: jobIds },
      status: JOB_INVITATION_STATUS.PENDING,
    }),
  ]);

  const pendingInvitationIdByJobId = new Map();
  if (pendingInvitations.length > 0) {
    const resources =
      await loadJobInvitationCurrentStateResources(pendingInvitations);
    for (const invitation of pendingInvitations) {
      const evaluation = evaluateJobInvitationCurrentStateFromResources({
        invitation,
        resources,
        now,
      });
      if (evaluation.currentStatus === JOB_INVITATION_STATUS.PENDING) {
        pendingInvitationIdByJobId.set(
          invitation.jobId.toString(),
          invitation._id.toString(),
        );
      }
    }
  }

  return {
    savedJobIds: new Set(savedEntries.map((entry) => entry.jobId.toString())),
    applicationByJobId: new Map(
      applications.map((app) => [
        app.jobId.toString(),
        { id: app._id.toString(), status: app.status },
      ]),
    ),
    pendingInvitationIdByJobId,
  };
};

// Relevance priority (BR-31): Job title > required skills > Company name >
// Job Description. Computed by MongoDB so only the requested page is sorted
// into the result; every Job reaching this stage already matched the keyword.
const buildRelevanceRankExpression = (keyword) => {
  const regexMatch = (input) => ({
    $regexMatch: {
      input: { $ifNull: [input, ""] },
      regex: escapeRegex(keyword),
      options: "i",
    },
  });

  return {
    $cond: [
      regexMatch("$title"),
      4,
      {
        $cond: [
          {
            $anyElementTrue: [
              {
                $map: {
                  input: { $ifNull: ["$requiredSkills", []] },
                  as: "skill",
                  in: regexMatch("$$skill"),
                },
              },
            ],
          },
          3,
          {
            $cond: [
              regexMatch("$company.name"),
              2,
              { $cond: [regexMatch("$jobDescription"), 1, 0] },
            ],
          },
        ],
      },
    ],
  };
};

// `_id` descending is the deterministic tie-breaker for every sort, so
// skip/limit pages never duplicate or drop items.
const buildDiscoverySortStages = ({ sort, keyword }) => {
  if (sort === JOB_DISCOVERY_SORT.FEATURED) {
    return [
      {
        $lookup: {
          from: Application.collection.name,
          let: { jobId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$jobId", "$$jobId"] } } },
            { $count: "count" },
          ],
          as: "applicationCountResult",
        },
      },
      {
        $addFields: {
          applicationCount: {
            $ifNull: [{ $arrayElemAt: ["$applicationCountResult.count", 0] }, 0],
          },
        },
      },
      { $sort: { applicationCount: -1, publishedAt: -1, _id: -1 } },
    ];
  }

  if (sort === JOB_DISCOVERY_SORT.RELEVANCE && keyword !== "") {
    return [
      { $addFields: { relevanceRank: buildRelevanceRankExpression(keyword) } },
      { $sort: { relevanceRank: -1, _id: -1 } },
    ];
  }

  if (sort === JOB_DISCOVERY_SORT.EXPIRING_SOON) {
    return [{ $sort: { applicationDeadline: 1, _id: -1 } }];
  }

  return [{ $sort: { publishedAt: -1, _id: -1 } }];
};

const getDiscoveryCatalogData = async (jobs) => {
  const categoryIds = [
    ...new Set(
      jobs.flatMap((job) => [
        ...job.fieldCategoryIds,
        ...job.positionCategoryIds,
      ]).map((id) => id.toString()),
    ),
  ];
  const experienceLevelIds = [
    ...new Set(
      jobs
        .map((job) => job.experienceLevelId)
        .filter(Boolean)
        .map((id) => id.toString()),
    ),
  ];

  const [categories, experienceLevels] = await Promise.all([
    Category.find({ _id: { $in: categoryIds } })
      .select("_id name level parentCategoryId")
      .lean(),
    ExperienceLevel.find({ _id: { $in: experienceLevelIds } })
      .select("_id code")
      .lean(),
  ]);

  return {
    categoryById: new Map(
      categories.map((category) => [category._id.toString(), category]),
    ),
    experienceLevelById: new Map(
      experienceLevels.map((level) => [level._id.toString(), level]),
    ),
  };
};

// Job-level conditions only: they run before the Company lookup so the
// `job_discovery_*` indexes can narrow the candidate set first.
const buildDiscoveryFilter = ({
  companyId,
  fieldFilters,
  locationSelections,
  workModes,
  employmentTypes,
  experienceLevelIds,
  salaryFilter,
  now,
}) => {
  const conditions = [
    {
      status: JOB_STATUS.PUBLISHED,
      publishedAt: { $ne: null },
      applicationDeadline: { $gt: now },
    },
  ];

  if (companyId) {
    conditions.push({ companyId });
  }

  if (fieldFilters.length > 0) {
    conditions.push({
      $or: fieldFilters.map(({ fieldId, positionIds }) => ({
        fieldCategoryIds: fieldId,
        ...(positionIds.length > 0
          ? { positionCategoryIds: { $in: positionIds } }
          : {}),
      })),
    });
  }

  if (locationSelections.length > 0) {
    conditions.push({
      $or: locationSelections.map(({ provinceCode, districtCodes }) => ({
        "location.provinceCode": provinceCode,
        ...(districtCodes.length > 0
          ? { "location.districtCode": { $in: districtCodes } }
          : {}),
      })),
    });
  }

  if (workModes.length > 0) {
    conditions.push({ workModes: { $in: workModes } });
  }

  if (employmentTypes.length > 0) {
    conditions.push({ employmentType: { $in: employmentTypes } });
  }

  if (experienceLevelIds.length > 0) {
    conditions.push({ experienceLevelId: { $in: experienceLevelIds } });
  }

  if (salaryFilter) {
    // FIXED persists minAmount = maxAmount, so this inclusive overlap predicate
    // is also the inclusive containment rule for FIXED.
    conditions.push({
      "salary.period": salaryFilter.period,
      "salary.type": { $in: [SALARY_TYPE.FIXED, SALARY_TYPE.RANGE] },
      "salary.minAmount": { $lte: salaryFilter.maxAmount },
      "salary.maxAmount": { $gte: salaryFilter.minAmount },
    });
  }

  return conditions.length === 1 ? conditions[0] : { $and: conditions };
};

// Keyword scope (BR-16). Company name lives on the joined Company, so this
// condition runs after the Company lookup.
const buildKeywordFilter = (keyword) => {
  const pattern = { $regex: escapeRegex(keyword), $options: "i" };

  return {
    $or: [
      { title: pattern },
      { requiredSkills: pattern },
      { jobDescription: pattern },
      { "company.name": pattern },
    ],
  };
};

// Joins the owning Company and keeps only Jobs whose Company is publicly
// eligible (same predicate as isOwningCompanyActiveForPublicEligibility).
// Only the fields needed by the list projection are carried through.
const COMPANY_PUBLIC_ELIGIBILITY_LOOKUP_STAGES = Object.freeze([
  {
    $lookup: {
      from: Company.collection.name,
      let: { companyId: "$companyId" },
      pipeline: [
        {
          $match: {
            $expr: { $eq: ["$_id", "$$companyId"] },
            approvalStatus: COMPANY_APPROVAL_STATUS.APPROVED,
            operationalStatus: COMPANY_OPERATIONAL_STATUS.ACTIVE,
          },
        },
        { $project: { _id: 1, name: 1, logoUrl: 1 } },
      ],
      as: "company",
    },
  },
  { $unwind: "$company" },
]);

// filter + Company eligibility + keyword + sort + skip/limit all run in
// MongoDB through a single $facet pass; only the requested page (plus its
// total count) is returned to the application.
const queryDiscoveryPage = async ({
  discoveryFilter,
  keyword,
  sort,
  page,
  limit,
}) => {
  const featured = sort === JOB_DISCOVERY_SORT.FEATURED;
  const pipeline = [
    { $match: discoveryFilter },
    ...COMPANY_PUBLIC_ELIGIBILITY_LOOKUP_STAGES,
    ...(keyword === "" ? [] : [{ $match: buildKeywordFilter(keyword) }]),
    ...(featured
      ? [...buildDiscoverySortStages({ sort, keyword }), { $limit: FEATURED_TOP_JOBS }]
      : []),
    {
      $facet: {
        total: [{ $count: "count" }],
        jobs: [
          ...(featured ? [] : buildDiscoverySortStages({ sort, keyword })),
          { $skip: (page - 1) * limit },
          { $limit: limit },
          // The list projection never exposes these; do not carry them.
          {
            $project: {
              jobDescription: 0,
              requiredSkills: 0,
              applicationCount: 0,
              applicationCountResult: 0,
            },
          },
        ],
      },
    },
  ];

  const [result] = await Job.aggregate(pipeline).allowDiskUse(true);

  return {
    total: result?.total[0]?.count ?? 0,
    jobs: result?.jobs ?? [],
  };
};

const listJobDiscoveryJobs = async ({
  actorUser,
  filters = {},
  now = new Date(),
} = {}) => {
  await assertJobDiscoveryActor(actorUser);

  const companyId = normalizeCompanyId(filters.companyId);
  const keyword = normalizeKeyword(filters.keyword);
  const locationSelections = normalizeLocationFilterSelections(
    filters.locations,
    { field: "locations" },
  );
  const workModes = normalizeArray(filters.workModes, "workModes", {
    allowedValues: WORK_MODE_VALUES,
  });
  const employmentTypes = normalizeArray(
    filters.employmentTypes,
    "employmentTypes",
    { allowedValues: EMPLOYMENT_TYPE_VALUES },
  );
  const experienceLevelIds = normalizeObjectIds(
    filters.experienceLevels,
    "experienceLevels",
  );
  const salaryFilter = normalizeSalaryFilter(filters);
  const fieldFilters = await resolveCategoryBranches(filters.categories);
  const requestedSort = filters.sort ?? null;
  const sort =
    requestedSort == null || requestedSort === ""
      ? keyword === ""
        ? JOB_DISCOVERY_SORT.NEWEST
        : JOB_DISCOVERY_SORT.RELEVANCE
      : requestedSort === JOB_DISCOVERY_SORT.RELEVANCE && keyword === ""
        ? JOB_DISCOVERY_SORT.NEWEST
        : requestedSort;

  if (!Object.values(JOB_DISCOVERY_SORT).includes(sort)) {
    throw new AppError(400, "Invalid sort", { field: "sort" });
  }

  if (experienceLevelIds.length > 0) {
    const existingExperienceLevels = await ExperienceLevel.countDocuments({
      _id: { $in: experienceLevelIds },
    });

    if (existingExperienceLevels !== experienceLevelIds.length) {
      throw new AppError(
        400,
        "experienceLevels references unknown ExperienceLevel",
        { field: "experienceLevels" },
      );
    }
  }

  const page = normalizePageValue(filters.page, "page", DEFAULT_PAGE);
  const limit =
    sort === JOB_DISCOVERY_SORT.FEATURED
      ? FEATURED_LIMIT
      : normalizePageValue(filters.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);

  const discoveryFilter = buildDiscoveryFilter({
    companyId,
    fieldFilters,
    locationSelections,
    workModes,
    employmentTypes,
    experienceLevelIds,
    salaryFilter,
    now,
  });
  const { total, jobs: pageJobs } = await queryDiscoveryPage({
    discoveryFilter,
    keyword,
    sort,
    page,
    limit,
  });
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const catalogData = await getDiscoveryCatalogData(pageJobs);
  const isCandidateViewer = actorUser?.role === USER_ROLE.CANDIDATE;
  const candidateStates = isCandidateViewer
    ? await resolveCandidateJobDiscoveryStates({
        candidateUserId: actorUser._id,
        jobIds: pageJobs.map((job) => job._id),
        now,
      })
    : null;

  return {
    jobs: pageJobs.map((job) => {
      const jobIdKey = job._id.toString();
      return buildPublicJob({
        job,
        company: job.company,
        ...catalogData,
        visibility: JOB_DISCOVERY_VISIBILITY.DISCOVERABLE,
        isSaved: isCandidateViewer
          ? candidateStates.savedJobIds.has(jobIdKey)
          : undefined,
        viewerApplication: isCandidateViewer
          ? (candidateStates.applicationByJobId.get(jobIdKey) ?? null)
          : undefined,
        viewerPendingInvitationId: isCandidateViewer
          ? (candidateStates.pendingInvitationIdByJobId.get(jobIdKey) ?? null)
          : undefined,
      });
    }),
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
    sort,
  };
};

// Shared V8 source gate for public detail and authorized AI consumers. Keep the
// persisted Job here; the public detail DTO omits normalization inputs.
const loadPublicJobDiscoverySource = async ({
  actorUser,
  jobId,
  now = new Date(),
} = {}) => {
  await assertJobDiscoveryActor(actorUser);

  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", { field: "jobId" });
  }

  const job = await Job.findById(jobId).lean();

  if (!job) {
    throw new AppError(404, "Job not found");
  }

  const company = await Company.findById(job.companyId)
    .select(
      "_id name logoUrl bannerUrl website address description descriptionHtml contactInfo approvalStatus operationalStatus",
    )
    .lean();
  const visibility = resolveJobDiscoveryVisibility({ job, company, now });

  if (visibility === JOB_DISCOVERY_VISIBILITY.INACCESSIBLE) {
    throw new AppError(404, "Job not found");
  }

  return { job, company, visibility };
};

const getPublicJobDiscoveryDetail = async (input) => {
  const { actorUser, now = new Date() } = input ?? {};
  const { job, company, visibility } = await loadPublicJobDiscoverySource(input);

  const catalogData = await getDiscoveryCatalogData([job]);
  const isCandidateViewer = actorUser?.role === USER_ROLE.CANDIDATE;
  const candidateStates = isCandidateViewer
    ? await resolveCandidateJobDiscoveryStates({
        candidateUserId: actorUser._id,
        jobIds: [job._id],
        now,
      })
    : null;
  const jobIdKey = job._id.toString();

  return buildPublicJob({
    job,
    company,
    ...catalogData,
    visibility,
    detail: true,
    isSaved: isCandidateViewer
      ? candidateStates.savedJobIds.has(jobIdKey)
      : undefined,
    viewerApplication: isCandidateViewer
      ? (candidateStates.applicationByJobId.get(jobIdKey) ?? null)
      : undefined,
    viewerPendingInvitationId: isCandidateViewer
      ? (candidateStates.pendingInvitationIdByJobId.get(jobIdKey) ?? null)
      : undefined,
  });
};

const getPublicCompanyInformation = async ({ actorUser, companyId } = {}) => {
  await assertJobDiscoveryActor(actorUser);

  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    throw new AppError(400, "Invalid Company id", { field: "companyId" });
  }

  const company = await Company.findOne({
    _id: companyId,
    approvalStatus: COMPANY_APPROVAL_STATUS.APPROVED,
    operationalStatus: COMPANY_OPERATIONAL_STATUS.ACTIVE,
  })
    .select(
      "_id name logoUrl bannerUrl website address description descriptionHtml contactInfo",
    )
    .lean();

  if (!company) {
    throw new AppError(404, "Company not found");
  }

  return buildPublicCompany(company);
};

export {
  assertJobDiscoveryActor,
  getPublicCompanyInformation,
  getPublicJobDiscoveryDetail,
  listJobDiscoveryJobs,
  loadPublicJobDiscoverySource,
};
