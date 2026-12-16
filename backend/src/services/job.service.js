import { createCompanyManagerNotificationEvent, materializeNotificationEventBestEffort } from "./notification.service.js";
import NOTIFICATION_TYPE from "../constants/notification-type.js";
import mongoose from "mongoose";

import CATEGORY_LEVEL from "../constants/category-level.js";
import COMPANY_APPROVAL_STATUS from "../constants/company-approval-status.js";
import COMPANY_MEMBER_ROLE from "../constants/company-member-role.js";
import COMPANY_MEMBER_STATUS from "../constants/company-member-status.js";
import COMPANY_OPERATIONAL_STATUS from "../constants/company-operational-status.js";
import EMPLOYMENT_TYPE from "../constants/employment-type.js";
import JOB_STATUS, {
  COMPANY_MANAGER_INTERNAL_VISIBLE_JOB_STATUSES,
  OUTSTANDING_PRIMARY_JOB_STATUSES,
  PRE_PUBLICATION_DELETABLE_JOB_STATUSES,
} from "../constants/job-status.js";
import JOB_DISCOVERY_VISIBILITY from "../constants/job-discovery-visibility.js";
import JOB_LIST_SCOPE from "../constants/job-list-scope.js";
import USER_ROLE from "../constants/user-role.js";
import USER_STATUS from "../constants/user-status.js";
import WORK_MODE from "../constants/work-mode.js";
import Category from "../models/category.model.js";
import Company from "../models/company.model.js";
import CompanyMember from "../models/company-member.model.js";
import ExperienceLevel from "../models/experience-level.model.js";
import Job, {
  getJobSalaryInvariantErrors,
  SALARY_FIELDS,
} from "../models/job.model.js";
import SavedJob from "../models/saved-job.model.js";
import User from "../models/user.model.js";
import {
  assertSameCompanyTenant,
  resolveCompanyManagerRecruiterManagementContext,
  resolveCompanyStaffBusinessContext,
  resolveRecruiterBusinessContext,
} from "./company.service.js";
import { validateLocation } from "./location.service.js";
import { synchronizeJobEmbeddingText } from "./job-embedding.service.js";
import { normalizeRichText } from "./rich-text.service.js";
import { escapeRegex } from "../utils/escape-regex.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";
import { paginationMetadata } from "../utils/list-query.js";

const EMPLOYMENT_TYPE_VALUES = new Set(Object.values(EMPLOYMENT_TYPE));
const WORK_MODE_VALUES = new Set(Object.values(WORK_MODE));

const DRAFT_CONTENT_FIELDS = Object.freeze([
  "title",
  "jobDescription",
  "requiredSkills",
  "salary",
  "fieldCategoryIds",
  "positionCategoryIds",
  "location",
  "employmentType",
  "workModes",
  "experienceLevelId",
  "applicationDeadline",
]);

const isNonEmptyString = (value) => {
  return typeof value === "string" && value !== "";
};

const isStructuredJobLocation = (location) => {
  return (
    location != null &&
    typeof location === "object" &&
    isNonEmptyString(location.provinceCode) &&
    (location.districtCode == null || isNonEmptyString(location.districtCode))
  );
};

// Embedded-document equality is field-order sensitive, so match JobLocation by
// its component paths.
const buildJobLocationMatch = (location) => {
  if (location == null) {
    return { location: null };
  }

  return {
    "location.provinceCode": location.provinceCode,
    "location.districtCode": location.districtCode ?? null,
  };
};

const buildJobSalaryMatch = (salary) => {
  if (salary == null) {
    return { salary: null };
  }

  return {
    "salary.type": salary.type,
    "salary.minAmount": salary.minAmount ?? null,
    "salary.maxAmount": salary.maxAmount ?? null,
    "salary.period": salary.period ?? null,
    "salary.customPeriodLabel": salary.customPeriodLabel ?? null,
  };
};

// Minimal plain values for conditional Job writes. Array fields are copied so
// Mongoose array subtypes do not affect MongoDB equality matching.
const buildValidatedDraftContentMatch = (job) => {
  return {
    title: job.title,
    jobDescription: job.jobDescription,
    jobDescriptionHtml: job.jobDescriptionHtml ?? null,
    requiredSkills: [...job.requiredSkills],
    ...buildJobSalaryMatch(job.salary),
    fieldCategoryIds: [...job.fieldCategoryIds],
    positionCategoryIds: [...job.positionCategoryIds],
    ...buildJobLocationMatch(job.location),
    employmentType: job.employmentType,
    workModes: [...job.workModes],
    experienceLevelId: job.experienceLevelId,
    applicationDeadline: job.applicationDeadline,
  };
};

// Canonical V4.1 Job Location projection shared by every Job read. A persisted
// value that is not a structured JobLocation is not a V4.1 Location.
const toPublicJobLocation = (location) => {
  if (!isStructuredJobLocation(location)) {
    return null;
  }

  return {
    provinceCode: location.provinceCode,
    districtCode: location.districtCode ?? null,
  };
};

// V4.2 BR-01 / BR-08: the only Salary projection shared by every Job read.
// Display text is derived by presentation layers from this value; legacy
// `salaryText` is not a V4.2 Salary and is never projected.
const toPublicJobSalary = (salary) => {
  if (salary == null || getJobSalaryInvariantErrors(salary).length > 0) {
    return null;
  }

  return {
    type: salary.type,
    minAmount: salary.minAmount ?? null,
    maxAmount: salary.maxAmount ?? null,
    period: salary.period ?? null,
    customPeriodLabel: salary.customPeriodLabel ?? null,
  };
};

const toPublicJob = (job) => {
  return {
    id: job._id.toString(),
    companyId: job.companyId.toString(),
    createdByCompanyMemberId: job.createdByCompanyMemberId.toString(),
    primaryRecruiterCompanyMemberId:
      job.primaryRecruiterCompanyMemberId.toString(),
    title: job.title,
    jobDescription: job.jobDescription,
    jobDescriptionHtml: job.jobDescriptionHtml ?? null,
    requiredSkills: job.requiredSkills,
    salary: toPublicJobSalary(job.salary),
    fieldCategoryIds: job.fieldCategoryIds.map((id) => id.toString()),
    positionCategoryIds: job.positionCategoryIds.map((id) => id.toString()),
    location: toPublicJobLocation(job.location),
    employmentType: job.employmentType,
    workModes: job.workModes,
    experienceLevelId:
      job.experienceLevelId == null ? null : job.experienceLevelId.toString(),
    applicationDeadline: job.applicationDeadline,
    status: job.status,
    publishedAt: job.publishedAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
};

const normalizeOptionalTrimmedString = (value) => {
  if (value == null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new AppError(400, "Value must be a string when provided");
  }

  const trimmed = value.trim();

  if (trimmed === "") {
    return null;
  }

  return trimmed;
};

const normalizeOptionalObjectId = (value, field) => {
  if (value == null || value === "") {
    return null;
  }

  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(400, `Invalid ${field}`, {
      field,
    });
  }

  return value;
};

const normalizeObjectIdArray = (values, field) => {
  if (values == null) {
    return [];
  }

  if (!Array.isArray(values)) {
    throw new AppError(400, `${field} must be an array`, {
      field,
    });
  }

  const normalized = [];
  const seen = new Set();

  for (const value of values) {
    if (!mongoose.Types.ObjectId.isValid(value)) {
      throw new AppError(400, `Invalid ${field} entry`, {
        field,
      });
    }

    const key = value.toString();

    if (seen.has(key)) {
      throw new AppError(400, `${field} must not contain duplicates`, {
        field,
      });
    }

    seen.add(key);
    normalized.push(value);
  }

  return normalized;
};

const normalizeRequiredSkills = (values) => {
  if (values == null) {
    return [];
  }

  if (!Array.isArray(values)) {
    throw new AppError(400, "requiredSkills must be an array", {
      field: "requiredSkills",
    });
  }

  return values.map((value) => {
    const normalized = normalizeOptionalTrimmedString(value);

    if (normalized == null) {
      throw new AppError(400, "Each required skill must be a non-empty string", {
        field: "requiredSkills",
      });
    }

    return normalized;
  });
};

const normalizeWorkModes = (values) => {
  if (values == null) {
    return [];
  }

  if (!Array.isArray(values)) {
    throw new AppError(400, "workModes must be an array", {
      field: "workModes",
    });
  }

  const normalized = [];
  const seen = new Set();

  for (const value of values) {
    if (!WORK_MODE_VALUES.has(value)) {
      throw new AppError(400, "workModes must use canonical WorkMode values", {
        field: "workModes",
      });
    }

    if (seen.has(value)) {
      throw new AppError(400, "workModes must not contain duplicates", {
        field: "workModes",
      });
    }

    seen.add(value);
    normalized.push(value);
  }

  return normalized;
};

// F02 / BR-10: one Location replaced as a whole unit, so a Province change never
// keeps the previous District-level unit. Legacy scalar literals are rejected.
const normalizeOptionalLocation = (value) => {
  if (value == null) {
    return null;
  }

  if (typeof value !== "object" || Array.isArray(value)) {
    throw new AppError(
      400,
      "location must be a structured Location with provinceCode and optional districtCode",
      {
        field: "location",
      },
    );
  }

  return {
    provinceCode: value.provinceCode ?? null,
    districtCode: value.districtCode ?? null,
  };
};

// V4.2 F01 / BR-02–BR-07: one Structured Salary replaced as a whole unit;
// `null` keeps or returns the DRAFT to NOT_DECLARED (Data §8.2).
const normalizeOptionalSalary = (value) => {
  if (value == null) {
    return null;
  }

  if (typeof value !== "object" || Array.isArray(value)) {
    throw new AppError(400, "salary must be a Structured Salary", {
      field: "salary",
    });
  }

  // Unsupported keys (e.g. `currency`) are rejected, never dropped, so a
  // caller cannot have them silently persisted as a canonical VND Salary.
  const unsupportedFields = Object.keys(value).filter(
    (field) => !SALARY_FIELDS.includes(field),
  );

  if (unsupportedFields.length > 0) {
    throw new AppError(
      400,
      unsupportedFields
        .map((field) => `salary.${field} is not a Structured Salary field`)
        .join("; "),
      {
        field: "salary",
      },
    );
  }

  const customPeriodLabel =
    typeof value.customPeriodLabel === "string"
      ? normalizeOptionalTrimmedString(value.customPeriodLabel)
      : value.customPeriodLabel ?? null;
  const salary = {
    type: value.type ?? null,
    minAmount: value.minAmount ?? null,
    maxAmount: value.maxAmount ?? null,
    period: value.period ?? null,
    customPeriodLabel,
  };
  const errors = getJobSalaryInvariantErrors(salary);

  if (errors.length > 0) {
    throw new AppError(400, errors.join("; "), {
      field: "salary",
    });
  }

  return salary;
};

// BR-03–BR-08 / BR-21–BR-23: existence and District → Province membership are
// owned by the canonical V4.1 Location boundary.
const assertDraftLocationCanonical = async (content) => {
  if (content.location == null) {
    return;
  }

  await validateLocation(content.location);
};

const normalizeOptionalEmploymentType = (value) => {
  if (value == null || value === "") {
    return null;
  }

  if (!EMPLOYMENT_TYPE_VALUES.has(value)) {
    throw new AppError(
      400,
      "employmentType must be a canonical EmploymentType value",
      {
        field: "employmentType",
      },
    );
  }

  return value;
};

const normalizeOptionalDeadline = (value) => {
  if (value == null || value === "") {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, "applicationDeadline must be a valid date", {
      field: "applicationDeadline",
    });
  }

  return date;
};

const normalizeDraftContentField = (field, value) => {
  switch (field) {
    case "title":
    case "jobDescription":
      return normalizeOptionalTrimmedString(value);
    case "requiredSkills":
      return normalizeRequiredSkills(value);
    case "salary":
      return normalizeOptionalSalary(value);
    case "fieldCategoryIds":
    case "positionCategoryIds":
      return normalizeObjectIdArray(value, field);
    case "location":
      return normalizeOptionalLocation(value);
    case "employmentType":
      return normalizeOptionalEmploymentType(value);
    case "workModes":
      return normalizeWorkModes(value);
    case "experienceLevelId":
      return normalizeOptionalObjectId(value, field);
    case "applicationDeadline":
      return normalizeOptionalDeadline(value);
    default:
      throw new AppError(400, `Unsupported Job content field: ${field}`, {
        field,
      });
  }
};

// V4.2 BR-01 / Data §8.4, §14: legacy `salaryText` is not a Salary input.
const assertNoLegacySalaryText = (content) => {
  if (Object.hasOwn(content, "salaryText")) {
    throw new AppError(
      400,
      "salaryText is not supported; declare a Structured Salary",
      {
        field: "salaryText",
      },
    );
  }
};

const normalizeDraftJobDescriptionHtml = (value) => {
  if (value != null && typeof value !== "string") {
    throw new AppError(400, "jobDescriptionHtml must be a string when provided", {
      field: "jobDescriptionHtml",
    });
  }

  const { html, text } = normalizeRichText(value, "full");
  return { html: html || null, text: text || null };
};

const buildDraftContent = (content = {}) => {
  assertNoLegacySalaryText(content);

  const draftContent = {};

  for (const field of DRAFT_CONTENT_FIELDS) {
    draftContent[field] = normalizeDraftContentField(
      field,
      Object.hasOwn(content, field) ? content[field] : undefined,
    );
  }

  if (Object.hasOwn(content, "jobDescriptionHtml")) {
    const { html, text } = normalizeDraftJobDescriptionHtml(content.jobDescriptionHtml);
    draftContent.jobDescriptionHtml = html;
    draftContent.jobDescription = text;
  }

  return draftContent;
};

const buildDraftContentPatch = (content = {}) => {
  assertNoLegacySalaryText(content);

  const patch = {};

  for (const field of DRAFT_CONTENT_FIELDS) {
    if (!Object.hasOwn(content, field)) {
      continue;
    }

    patch[field] = normalizeDraftContentField(field, content[field]);
  }

  if (Object.hasOwn(content, "jobDescriptionHtml")) {
    const { html, text } = normalizeDraftJobDescriptionHtml(content.jobDescriptionHtml);
    patch.jobDescriptionHtml = html;
    patch.jobDescription = text;
  } else if (Object.hasOwn(content, "jobDescription")) {
    patch.jobDescriptionHtml = null;
  }

  return patch;
};

const createDraftJob = async ({
  recruiterUser,
  clientCompanyId,
  content = {},
} = {}) => {
  // BR-01 / BR-03 / BR-38: trusted Recruiter membership resolves Company.
  const context = await resolveRecruiterBusinessContext({
    user: recruiterUser,
    clientCompanyId,
  });

  const draftContent = buildDraftContent(content);
  await assertDraftLocationCanonical(draftContent);

  // BR-04 / BR-05 / BR-06 / BR-07 / BR-08 / BR-42: DRAFT with creator =
  // Primary; Supporting empty at creation (V6 BR-03).
  const session = await mongoose.startSession();
  let job;

  try {
    await session.withTransaction(async () => {
      // F11 / BR-49 / TX-02: eligibility-at-commit for new Primary responsibility.
      // Order matches replacePrimaryRecruiter / H3: Company → Membership → User.
      const targetUser = await User.findById(context.membership.userId)
        .session(session)
        .select("status mustChangePassword");

      if (
        !targetUser ||
        targetUser.status !== USER_STATUS.ACTIVE ||
        targetUser.mustChangePassword !== false
      ) {
        throw new AppError(
          409,
          "Recruiter is not eligible for active responsibility during draft Job creation",
          { field: "userId" },
        );
      }

      const owningCompany =
        await acquireOperationalCompanyForAssigneeEligibilityTx({
          companyId: context.companyId,
          session,
        });

      if (!owningCompany) {
        throw new AppError(
          409,
          "Job Company is not available for active responsibility",
          { field: "companyId" },
        );
      }

      const stillActive =
        await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
          recruiterCompanyMemberId: context.membership._id,
          companyId: context.companyId,
          session,
        });

      if (!stillActive) {
        throw new AppError(
          409,
          "Recruiter is no longer active during draft Job creation",
          { field: "membershipStatus" },
        );
      }

      const stillActiveUser = await acquireActiveUserForAssigneeEligibilityTx({
        userId: context.membership.userId,
        session,
      });

      if (!stillActiveUser) {
        throw new AppError(
          409,
          "Recruiter User is no longer active during draft Job creation",
          { field: "userId" },
        );
      }

      [job] = await Job.create(
        [
          {
            companyId: context.companyId,
            createdByCompanyMemberId: context.membership._id,
            primaryRecruiterCompanyMemberId: context.membership._id,
            supportingRecruiterCompanyMemberIds: [],
            status: JOB_STATUS.DRAFT,
            publishedAt: null,
            ...draftContent,
          },
        ],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  return toPublicJob(job);
};

const loadJobForRecruiterMutation = async ({
  jobId,
  companyId,
  primaryRecruiterCompanyMemberId,
}) => {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", {
      field: "jobId",
    });
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", {
      field: "jobId",
    });
  }

  // BR-38: knowing Job id does not authorize cross-tenant access.
  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId: companyId,
  });

  // BR-09 / BR-18: only current Primary Recruiter may mutate/submit.
  if (
    job.primaryRecruiterCompanyMemberId.toString() !==
    primaryRecruiterCompanyMemberId.toString()
  ) {
    throw new AppError(
      403,
      "Only the Primary Recruiter can perform this operation on the Job",
      {
        field: "primaryRecruiterCompanyMemberId",
      },
    );
  }

  return job;
};

const assertJobDraftContentMutable = (job) => {
  if (job.status === JOB_STATUS.DRAFT) {
    return;
  }

  // BR-19 / BR-24 / BR-25: non-DRAFT Jobs reject content mutation.
  throw new AppError(
    409,
    "Job content can only be edited while the Job is DRAFT",
    {
      field: "status",
      status: job.status,
    },
  );
};

const updateDraftJob = async ({
  recruiterUser,
  jobId,
  clientCompanyId,
  content = {},
} = {}) => {
  const context = await resolveRecruiterBusinessContext({
    user: recruiterUser,
    clientCompanyId,
  });

  const job = await loadJobForRecruiterMutation({
    jobId,
    companyId: context.companyId,
    primaryRecruiterCompanyMemberId: context.membership._id,
  });

  assertJobDraftContentMutable(job);

  const contentPatch = buildDraftContentPatch(content);

  if (Object.keys(contentPatch).length === 0) {
    return toPublicJob(job);
  }

  await assertDraftLocationCanonical(contentPatch);

  // Content-mutation boundary: only DRAFT content fields; ownership,
  // creator, Primary, status, and publishedAt stay outside this operation.
  const updatedJob = await Job.findOneAndUpdate(
    {
      _id: job._id,
      companyId: context.companyId,
      primaryRecruiterCompanyMemberId: context.membership._id,
      status: JOB_STATUS.DRAFT,
    },
    {
      $set: contentPatch,
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!updatedJob) {
    throw new AppError(
      409,
      "Job content can only be edited while the Job is DRAFT",
      {
        field: "status",
      },
    );
  }

  return toPublicJob(updatedJob);
};

const assertRequiredSubmitString = (value, field) => {
  if (typeof value !== "string" || value.trim() === "") {
    throw new AppError(400, `Job ${field} is required before submit`, {
      field,
    });
  }
};

const assertJobContentCompleteForLifecycle = (job) => {
  // BR-10: business completeness gate (not schema-required on DRAFT).
  assertRequiredSubmitString(job.title, "title");
  assertRequiredSubmitString(job.jobDescription, "jobDescription");

  // V4.2 State Matrix §7.1: a Job cannot leave DRAFT with NOT_DECLARED Salary.
  if (job.salary == null) {
    throw new AppError(400, "Job salary is required before submit", {
      field: "salary",
    });
  }

  if (!Array.isArray(job.requiredSkills) || job.requiredSkills.length === 0) {
    throw new AppError(400, "Job requiredSkills is required before submit", {
      field: "requiredSkills",
    });
  }

  // BR-11: at least one FIELD and one POSITION.
  if (
    !Array.isArray(job.fieldCategoryIds) ||
    job.fieldCategoryIds.length === 0
  ) {
    throw new AppError(400, "Job fieldCategoryIds is required before submit", {
      field: "fieldCategoryIds",
    });
  }

  if (
    !Array.isArray(job.positionCategoryIds) ||
    job.positionCategoryIds.length === 0
  ) {
    throw new AppError(
      400,
      "Job positionCategoryIds is required before submit",
      {
        field: "positionCategoryIds",
      },
    );
  }

  // BR-12 / BR-13: exactly one Location and one Employment Type.
  // V4.1 BR-07: Province-only is a completed Location.
  if (job.location == null) {
    throw new AppError(400, "Job location is required before submit", {
      field: "location",
    });
  }

  if (job.employmentType == null || job.employmentType === "") {
    throw new AppError(400, "Job employmentType is required before submit", {
      field: "employmentType",
    });
  }

  // BR-14: at least one Work Mode.
  if (!Array.isArray(job.workModes) || job.workModes.length === 0) {
    throw new AppError(400, "Job workModes is required before submit", {
      field: "workModes",
    });
  }

  // BR-15: exactly one ExperienceLevel.
  if (job.experienceLevelId == null) {
    throw new AppError(400, "Job experienceLevelId is required before submit", {
      field: "experienceLevelId",
    });
  }

  if (job.applicationDeadline == null) {
    throw new AppError(
      400,
      "Job applicationDeadline is required before submit",
      {
        field: "applicationDeadline",
      },
    );
  }
};

const assertJobFixedVocabularyIntegrity = (job) => {
  // V4.2 F01: persisted Salary must match the Structured Salary matrix.
  if (toPublicJobSalary(job.salary) == null) {
    throw new AppError(400, "Job salary must be a canonical V4.2 Salary", {
      field: "salary",
    });
  }

  // V4.1 F02: Location must be a structured Province / optional District-level
  // unit; codes were semantically validated when persisted (Data §10.2).
  if (!isStructuredJobLocation(job.location)) {
    throw new AppError(
      400,
      "Job location must be a canonical V4.1 Location",
      {
        field: "location",
      },
    );
  }

  // BR-13 / BR-16.
  if (!EMPLOYMENT_TYPE_VALUES.has(job.employmentType)) {
    throw new AppError(
      400,
      "Job employmentType must be a canonical EmploymentType value",
      {
        field: "employmentType",
      },
    );
  }

  // BR-14 / BR-16.
  for (const workMode of job.workModes) {
    if (!WORK_MODE_VALUES.has(workMode)) {
      throw new AppError(
        400,
        "Job workModes must use canonical WorkMode values",
        {
          field: "workModes",
        },
      );
    }
  }
};

const assertJobCategoryIntegrity = async (job) => {
  const fieldIds = job.fieldCategoryIds.map((id) => id.toString());
  const positionIds = job.positionCategoryIds.map((id) => id.toString());
  const allIds = [...new Set([...fieldIds, ...positionIds])];

  const categories = await Category.find({
    _id: {
      $in: allIds,
    },
  });
  const categoriesById = new Map(
    categories.map((category) => [category._id.toString(), category]),
  );

  const fieldIdSet = new Set();

  for (const fieldId of fieldIds) {
    const category = categoriesById.get(fieldId);

    if (!category) {
      throw new AppError(400, "Job fieldCategoryIds references unknown Category", {
        field: "fieldCategoryIds",
      });
    }

    if (category.level !== CATEGORY_LEVEL.FIELD) {
      throw new AppError(
        400,
        "Job fieldCategoryIds must reference FIELD categories",
        {
          field: "fieldCategoryIds",
        },
      );
    }

    fieldIdSet.add(fieldId);
  }

  for (const positionId of positionIds) {
    const category = categoriesById.get(positionId);

    if (!category) {
      throw new AppError(
        400,
        "Job positionCategoryIds references unknown Category",
        {
          field: "positionCategoryIds",
        },
      );
    }

    if (category.level !== CATEGORY_LEVEL.POSITION) {
      throw new AppError(
        400,
        "Job positionCategoryIds must reference POSITION categories",
        {
          field: "positionCategoryIds",
        },
      );
    }

    // BR-11: each POSITION parent must be in the Job's selected FIELD set.
    const parentId =
      category.parentCategoryId == null
        ? null
        : category.parentCategoryId.toString();

    if (parentId == null || !fieldIdSet.has(parentId)) {
      throw new AppError(
        400,
        "Each Job POSITION Category must belong to a selected FIELD Category",
        {
          field: "positionCategoryIds",
        },
      );
    }
  }
};

const assertJobExperienceLevelIntegrity = async (job) => {
  // BR-15 / BR-16: ExperienceLevel must exist in the canonical V4 dataset.
  const experienceLevel = await ExperienceLevel.findById(job.experienceLevelId);

  if (!experienceLevel) {
    throw new AppError(
      400,
      "Job experienceLevelId must reference a canonical ExperienceLevel",
      {
        field: "experienceLevelId",
      },
    );
  }
};

const assertJobApplicationDeadlineActive = (job, now = new Date()) => {
  // BR-17: now < applicationDeadline.
  const deadline =
    job.applicationDeadline instanceof Date
      ? job.applicationDeadline
      : new Date(job.applicationDeadline);

  if (Number.isNaN(deadline.getTime()) || !(now.getTime() < deadline.getTime())) {
    throw new AppError(
      400,
      "Job applicationDeadline must be in the future",
      {
        field: "applicationDeadline",
      },
    );
  }
};

// BR-30: deadline is the source of truth for expiration semantics.
const getJobApplicationDeadline = (job) => {
  if (job == null || job.applicationDeadline == null) {
    return null;
  }

  const deadline =
    job.applicationDeadline instanceof Date
      ? job.applicationDeadline
      : new Date(job.applicationDeadline);

  if (Number.isNaN(deadline.getTime())) {
    return null;
  }

  return deadline;
};

const hasJobApplicationDeadlinePassed = (job, now = new Date()) => {
  const deadline = getJobApplicationDeadline(job);

  if (deadline == null) {
    return false;
  }

  return now.getTime() >= deadline.getTime();
};

// BR-30 / BR-31: persisted PUBLISHED past deadline is effectively EXPIRED even
// before lifecycle processing persists the transition.
const resolveEffectiveJobStatus = (job, now = new Date()) => {
  if (job == null) {
    return null;
  }

  if (
    job.status === JOB_STATUS.PUBLISHED &&
    hasJobApplicationDeadlinePassed(job, now)
  ) {
    return JOB_STATUS.EXPIRED;
  }

  return job.status;
};

const isJobEffectivelyPublished = (job, now = new Date()) => {
  return resolveEffectiveJobStatus(job, now) === JOB_STATUS.PUBLISHED;
};

const resolveJobDiscoveryVisibility = ({
  job,
  company,
  now = new Date(),
} = {}) => {
  if (!job || !isOwningCompanyActiveForPublicEligibility(company)) {
    return JOB_DISCOVERY_VISIBILITY.INACCESSIBLE;
  }

  if (job.publishedAt == null) {
    return JOB_DISCOVERY_VISIBILITY.INACCESSIBLE;
  }

  if (job.status === JOB_STATUS.PUBLISHED) {
    const applicationDeadline = getJobApplicationDeadline(job);

    if (applicationDeadline == null) {
      return JOB_DISCOVERY_VISIBILITY.INACCESSIBLE;
    }

    if (now.getTime() < applicationDeadline.getTime()) {
      return JOB_DISCOVERY_VISIBILITY.DISCOVERABLE;
    }

    return JOB_DISCOVERY_VISIBILITY.HISTORICAL_READ_ONLY;
  }

  if (
    job.status === JOB_STATUS.CLOSED ||
    job.status === JOB_STATUS.EXPIRED
  ) {
    return JOB_DISCOVERY_VISIBILITY.HISTORICAL_READ_ONLY;
  }

  return JOB_DISCOVERY_VISIBILITY.INACCESSIBLE;
};

// BR-30 / BR-31: same deadline rule as isJobEffectivelyPublished, evaluated by
// MongoDB at the conditional-write decision via $$NOW — not an application
// timestamp captured before async validation.
const APPLICATION_DEADLINE_STILL_FUTURE_AT_MUTATION = Object.freeze({
  $expr: Object.freeze({
    $gt: Object.freeze(["$applicationDeadline", "$$NOW"]),
  }),
});

// Recruiter Primary authority must hold at the conditional-write boundary,
// not only at the authorization pre-read. Company Manager keeps company-scoped
// filters without a Primary predicate (BR-14).
const bindActorPrimaryToJobMutationFilter = ({
  filter,
  isCompanyManager,
  actorMembershipId,
}) => {
  if (!isCompanyManager) {
    filter.primaryRecruiterCompanyMemberId = actorMembershipId;
  }

  return filter;
};

// Classify a Recruiter conditional-write miss: lost Primary → 403; otherwise
// caller throws the existing state/status conflict.
const assertRecruiterStillCurrentPrimaryAfterMutationMiss = async ({
  jobId,
  actorMembershipId,
  unauthorizedMessage,
  session,
} = {}) => {
  let query = Job.findById(jobId).select("primaryRecruiterCompanyMemberId");

  if (session) {
    query = query.session(session);
  }

  const currentJob = await query.lean();

  if (
    !currentJob ||
    currentJob.primaryRecruiterCompanyMemberId.toString() !==
      actorMembershipId.toString()
  ) {
    throw new AppError(403, unauthorizedMessage, { field: "role" });
  }
};

// BR-24 / BR-30: unfinished Jobs eligible for forced transfer at mutation time.
// PUBLISHED uses database $$NOW so deadline crossing after discovery cannot
// mutate historical team references.
const JOB_STILL_UNFINISHED_AT_FORCED_MUTATION = Object.freeze({
  $or: Object.freeze([
    Object.freeze({
      status: Object.freeze({
        $in: Object.freeze([
          JOB_STATUS.DRAFT,
          JOB_STATUS.PENDING_APPROVAL,
        ]),
      }),
    }),
    Object.freeze({
      status: JOB_STATUS.PUBLISHED,
      ...APPLICATION_DEADLINE_STILL_FUTURE_AT_MUTATION,
    }),
  ]),
});

// BR-24 application-layer mirror of JOB_STILL_UNFINISHED_AT_FORCED_MUTATION.
// Used only to classify a missed conditional write (finished vs concurrent).
const isJobUnfinishedForForcedTransfer = (job, now = new Date()) => {
  const effectiveStatus = resolveEffectiveJobStatus(job, now);

  return (
    effectiveStatus === JOB_STATUS.DRAFT ||
    effectiveStatus === JOB_STATUS.PENDING_APPROVAL ||
    effectiveStatus === JOB_STATUS.PUBLISHED
  );
};

// V10 F11 / BR-46–BR-53: generic Platform User lifecycle is independent from
// Recruiter membership lifecycle. This trusted recovery context is derived
// from persisted relationships only; it does not trust a client-declared
// reason and does not broaden normal V6 team management.
const isPlatformIneligibleRecruiterRecovery = async ({
  companyId,
  recruiterCompanyMemberId,
} = {}) => {
  const membership = await CompanyMember.findOne({
    _id: recruiterCompanyMemberId,
    companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
    status: COMPANY_MEMBER_STATUS.ACTIVE,
  }).select("userId");

  if (!membership) {
    return false;
  }

  const user = await User.findOne({
    _id: membership.userId,
    role: USER_ROLE.COMPANY_STAFF,
    status: { $in: [USER_STATUS.LOCKED, USER_STATUS.TERMINATED] },
  }).select("_id");

  return user != null;
};

// BR-35: owning Company must still be operationally active.
const isOwningCompanyActiveForPublicEligibility = (company) => {
  if (company == null) {
    return false;
  }

  return (
    company.approvalStatus === COMPANY_APPROVAL_STATUS.APPROVED &&
    company.operationalStatus === COMPANY_OPERATIONAL_STATUS.ACTIVE
  );
};

// F11 / BR-35 / BR-40: reusable public-eligibility boundary only. Not a
// discovery/search/Application surface.
const isJobPubliclyEligible = ({
  job,
  company,
  now = new Date(),
} = {}) => {
  if (job == null) {
    return false;
  }

  if (company == null) {
    return false;
  }

  // BR-35 / BR-38: only the Job's owning Company may establish eligibility.
  // A foreign APPROVED+ACTIVE Company must never make another tenant's Job
  // publicly eligible.
  const providedCompanyId = company._id ?? company.id;

  if (
    job.companyId == null ||
    providedCompanyId == null ||
    job.companyId.toString() !== providedCompanyId.toString()
  ) {
    return false;
  }

  // Effective PUBLISHED already requires now < applicationDeadline (BR-30/31).
  if (!isJobEffectivelyPublished(job, now)) {
    return false;
  }

  return isOwningCompanyActiveForPublicEligibility(company);
};

// F10 / TX-02: optional atomic persist of lifecycle expiration. Correctness of
// business expiration does not depend on this write having already occurred.
const expirePublishedJobIfDue = async ({
  jobId,
  now = new Date(),
} = {}) => {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", {
      field: "jobId",
    });
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", {
      field: "jobId",
    });
  }

  if (job.status !== JOB_STATUS.PUBLISHED) {
    throw new AppError(
      409,
      "Only PUBLISHED Jobs may transition to EXPIRED",
      {
        field: "status",
        status: job.status,
      },
    );
  }

  if (!hasJobApplicationDeadlinePassed(job, now)) {
    throw new AppError(
      409,
      "Job applicationDeadline has not been reached",
      {
        field: "applicationDeadline",
      },
    );
  }

  // TX-02 / BR-32: status-only atomic transition. Ownership, creator, Primary,
  // publishedAt, and content remain unchanged. EXPIRED is retained (no
  // hard-delete) and terminal in V5 (no reopen).
  const updatedJob = await Job.findOneAndUpdate(
    {
      _id: job._id,
      status: JOB_STATUS.PUBLISHED,
      applicationDeadline: {
        $ne: null,
        $lte: now,
      },
    },
    {
      $set: {
        status: JOB_STATUS.EXPIRED,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!updatedJob) {
    throw new AppError(
      409,
      "Only PUBLISHED Jobs past applicationDeadline may transition to EXPIRED",
      {
        field: "status",
      },
    );
  }

  const publicJob = toPublicJob(updatedJob);
  await materializePendingJobInvitationsAfterSourceBestEffort({
    filter: { jobId: updatedJob._id },
  });
  return publicJob;
};

// Canonical lifecycle readiness gate: submit and approve/publish revalidation.
// Completeness is separate from create/edit DRAFT validation.
const assertJobReadyForApprovalLifecycle = async (
  job,
  {
    now = new Date(),
  } = {},
) => {
  assertJobContentCompleteForLifecycle(job);
  assertJobFixedVocabularyIntegrity(job);
  await assertJobCategoryIntegrity(job);
  await assertJobExperienceLevelIntegrity(job);
  assertJobApplicationDeadlineActive(job, now);
};

// BR-07: Recruiter membership must be operational and same-Company as the Job.
const assertRecruiterMembershipValidForJobPrimary = async ({
  membershipId,
  jobCompanyId,
  field = "primaryRecruiterCompanyMemberId",
  invalidMessage = "Primary Recruiter must be a valid active Recruiter of the Job Company",
} = {}) => {
  const membership = await CompanyMember.findById(membershipId);

  if (!membership) {
    throw new AppError(409, invalidMessage, {
      field,
    });
  }

  if (membership.role !== COMPANY_MEMBER_ROLE.RECRUITER) {
    throw new AppError(409, invalidMessage, {
      field,
    });
  }

  if (membership.companyId.toString() !== jobCompanyId.toString()) {
    throw new AppError(
      409,
      "Job Primary Recruiter must belong to the Job Company",
      {
        field,
      },
    );
  }

  if (membership.status !== COMPANY_MEMBER_STATUS.ACTIVE) {
    throw new AppError(409, invalidMessage, {
      field,
      status: membership.status,
    });
  }

  const user = await User.findById(membership.userId);

  if (!user || user.status !== USER_STATUS.ACTIVE) {
    throw new AppError(409, invalidMessage, {
      field,
    });
  }

  return membership;
};

// BR-07 / BR-22: current Primary must remain an operational Recruiter of Job.companyId.
const assertJobPrimaryRecruiterValidForLifecycle = async (job) => {
  await assertRecruiterMembershipValidForJobPrimary({
    membershipId: job.primaryRecruiterCompanyMemberId,
    jobCompanyId: job.companyId,
    invalidMessage: "Job Primary Recruiter is no longer valid",
  });
};

const assertJobDraftSubmittable = (job) => {
  if (job.status === JOB_STATUS.DRAFT) {
    return;
  }

  throw new AppError(409, "Job can only be submitted while DRAFT", {
    field: "status",
    status: job.status,
  });
};

const submitDraftJob = async ({
  recruiterUser,
  jobId,
  clientCompanyId,
  now = new Date(),
} = {}) => {
  // BR-01 / BR-18 / BR-38: trusted Recruiter membership + Company ACTIVE.
  const context = await resolveRecruiterBusinessContext({
    user: recruiterUser,
    clientCompanyId,
  });

  const job = await loadJobForRecruiterMutation({
    jobId,
    companyId: context.companyId,
    primaryRecruiterCompanyMemberId: context.membership._id,
  });

  assertJobDraftSubmittable(job);
  await assertJobReadyForApprovalLifecycle(job, {
    now,
  });

  // Persist only the lifecycle transition; content/ownership/creator/Primary
  // remain unchanged. Bind the write to the validated submit-relevant content
  // snapshot (plus updatedAt as a cheap revision hint). Content equality is
  // required because timestamp resolution alone cannot prove content identity.
  const session = await mongoose.startSession();
  let updatedJob, notificationEvent;
  try {
    await session.withTransaction(async () => {
      updatedJob = await Job.findOneAndUpdate(
        {
          _id: job._id,
          companyId: context.companyId,
          primaryRecruiterCompanyMemberId: context.membership._id,
          status: JOB_STATUS.DRAFT,
          updatedAt: job.updatedAt,
          ...buildValidatedDraftContentMatch(job),
        },
        {
          $set: {
            status: JOB_STATUS.PENDING_APPROVAL,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
          session,
        },
      );

      if (!updatedJob) {
        const currentJob = await Job.findById(job._id).select("status").lean();

        if (currentJob?.status === JOB_STATUS.DRAFT) {
          throw new AppError(
            409,
            "Job content changed before submit could complete",
            {
              field: "content",
            },
          );
        }

        throw new AppError(409, "Job can only be submitted while DRAFT", {
          field: "status",
        });
      }

      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-job-submitted:${updatedJob._id}`,
        type: NOTIFICATION_TYPE.JOB_SUBMITTED_FOR_APPROVAL,
        companyId: context.companyId,
        jobId: updatedJob._id,
        actorUserId: recruiterUser._id,
        content: `Job “${updatedJob.title}” vừa được gửi chờ duyệt. Vui lòng kiểm tra nội dung trước khi đăng tuyển.`,
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);
  return toPublicJob(updatedJob);
};

const findOutstandingPrimaryResponsibility = async ({
  companyId,
  primaryRecruiterCompanyMemberId,
  now = new Date(),
  session,
} = {}) => {
  // BR-41 with BR-30/BR-31: DRAFT/PENDING always block; PUBLISHED blocks only
  // while still effectively published (deadline not yet reached). Persisted
  // PUBLISHED past deadline is treated as finished even before EXPIRED write.
  let query = Job.findOne({
    companyId,
    primaryRecruiterCompanyMemberId,
    status: {
      $in: OUTSTANDING_PRIMARY_JOB_STATUSES,
    },
    $nor: [
      {
        status: JOB_STATUS.PUBLISHED,
        applicationDeadline: {
          $ne: null,
          $lte: now,
        },
      },
    ],
  });

  if (session) {
    query = query.session(session);
  }

  return query.select("_id status applicationDeadline").lean();
};

const assertNoOutstandingPrimaryResponsibility = async ({
  companyId,
  primaryRecruiterCompanyMemberId,
  now = new Date(),
} = {}) => {
  // BR-41: CLOSED/EXPIRED (persisted or effective) are not outstanding.
  const outstanding = await findOutstandingPrimaryResponsibility({
    companyId,
    primaryRecruiterCompanyMemberId,
    now,
  });

  if (outstanding) {
    throw new AppError(
      409,
      "Recruiter has outstanding Primary Job responsibility",
      {
        field: "primaryRecruiterCompanyMemberId",
        jobId: outstanding._id.toString(),
        jobStatus: outstanding.status,
      },
    );
  }
};

const findOutstandingSupportingResponsibility = async ({
  companyId,
  supportingRecruiterCompanyMemberId,
  now = new Date(),
  session,
} = {}) => {
  // BR-41 with BR-30/BR-31: DRAFT/PENDING always block; PUBLISHED blocks
  // only while still effectively published (deadline not yet reached).
  // Persisted PUBLISHED past deadline is treated as finished even before
  // EXPIRED write.
  let query = Job.findOne({
    companyId,
    supportingRecruiterCompanyMemberIds: supportingRecruiterCompanyMemberId,
    status: {
      $in: OUTSTANDING_PRIMARY_JOB_STATUSES,
    },
    $nor: [
      {
        status: JOB_STATUS.PUBLISHED,
        applicationDeadline: {
          $ne: null,
          $lte: now,
        },
      },
    ],
  });

  if (session) {
    query = query.session(session);
  }

  return query.select("_id status applicationDeadline").lean();
};

const findCandidateSearchEligibilityProofJob = async ({
  companyId,
  recruiterCompanyMemberId,
  session,
} = {}) => {
  let query = Job.findOne({
    companyId,
    $or: [
      { primaryRecruiterCompanyMemberId: recruiterCompanyMemberId },
      { supportingRecruiterCompanyMemberIds: recruiterCompanyMemberId },
    ],
  })
    .select("_id companyId primaryRecruiterCompanyMemberId supportingRecruiterCompanyMemberIds")
    .lean();

  if (session) {
    query = query.session(session);
  }

  return query;
};

// V14 Slice 01 / BR-03: Candidate Search eligibility requires current
// Primary/Supporting membership on at least one Job of the canonical Company.
// The proving Job is not a scope key for Candidate Search and is not filtered
// by PUBLISHED/deadline/Application activity.
const assertRecruiterCandidateSearchJobMembership = async ({
  companyId,
  recruiterCompanyMemberId,
  session,
} = {}) => {
  const proofJob = await findCandidateSearchEligibilityProofJob({
    companyId,
    recruiterCompanyMemberId,
    session,
  });

  if (!proofJob) {
    throw new AppError(
      403,
      "Recruiter must currently be Primary or Supporting on at least one Job to use Candidate Search",
      {
        field: "recruiterCompanyMemberId",
      },
    );
  }

  return proofJob;
};

// TX-02: shared ACTIVE Company Staff membership acquire. Used by Recruitment
// Team responsibility writers (Recruiter) and manual assignment-management
// actor authority (Recruiter Primary or Company Manager) so lock order stays
// Company → CompanyMember → User → Job without role-specific lock frameworks.
const acquireActiveCompanyStaffMembershipForBusinessAccessTx = async ({
  companyMemberId,
  companyId,
  role,
  session,
} = {}) => {
  return CompanyMember.findOneAndUpdate(
    {
      _id: companyMemberId,
      companyId,
      role,
      status: COMPANY_MEMBER_STATUS.ACTIVE,
    },
    {
      $set: {
        status: COMPANY_MEMBER_STATUS.ACTIVE,
      },
    },
    {
      returnDocument: "after",
      session,
    },
  );
};

// TX-02: canonical serialization boundary between active Recruitment Team
// responsibility assignment and Recruiter lifecycle completion (LOCK/TERMINATE).
// Must run inside an active MongoDB transaction before committing either side.
const acquireActiveRecruiterMembershipForTeamResponsibilityTx = async ({
  recruiterCompanyMemberId,
  companyId,
  session,
} = {}) => {
  return acquireActiveCompanyStaffMembershipForBusinessAccessTx({
    companyMemberId: recruiterCompanyMemberId,
    companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
    session,
  });
};

// TX-02: serialize Application Assignee eligibility against Company operational
// loss (e.g. Company lock). Conditional ACTIVE write conflicts with lock writers.
const acquireOperationalCompanyForAssigneeEligibilityTx = async ({
  companyId,
  session,
} = {}) => {
  return Company.findOneAndUpdate(
    {
      _id: companyId,
      approvalStatus: COMPANY_APPROVAL_STATUS.APPROVED,
      operationalStatus: COMPANY_OPERATIONAL_STATUS.ACTIVE,
    },
    {
      $set: {
        operationalStatus: COMPANY_OPERATIONAL_STATUS.ACTIVE,
      },
    },
    {
      returnDocument: "after",
      session,
    },
  );
};

// TX-02: serialize Application Assignee eligibility against User lifecycle loss
// (generic Platform Admin lock/terminate). Does not mutate assignment/status.
const acquireActiveUserForAssigneeEligibilityTx = async ({
  userId,
  session,
} = {}) => {
  return User.findOneAndUpdate(
    {
      _id: userId,
      status: USER_STATUS.ACTIVE,
    },
    {
      $set: {
        status: USER_STATUS.ACTIVE,
      },
    },
    {
      returnDocument: "after",
      session,
    },
  );
};

// TX-02: serialize Application Assignee eligibility against Job Recruitment Team
// mutations (Supporting removal / Primary leave-team). Noop tenant touch only.
const acquireJobTeamMembershipForAssigneeEligibilityTx = async ({
  jobId,
  companyId,
  assigneeCompanyMemberId,
  session,
} = {}) => {
  return Job.findOneAndUpdate(
    {
      _id: jobId,
      companyId,
      $or: [
        { primaryRecruiterCompanyMemberId: assigneeCompanyMemberId },
        { supportingRecruiterCompanyMemberIds: assigneeCompanyMemberId },
      ],
    },
    {
      $set: {
        companyId,
      },
    },
    {
      returnDocument: "after",
      session,
    },
  );
};

// TX-02: serialize manual assignment-management against Primary replacement.
// Conditional noop write conflicts when the actor is no longer current Primary.
const acquireJobCurrentPrimaryForAssignmentManagementTx = async ({
  jobId,
  companyId,
  primaryCompanyMemberId,
  session,
} = {}) => {
  return Job.findOneAndUpdate(
    {
      _id: jobId,
      companyId,
      primaryRecruiterCompanyMemberId: primaryCompanyMemberId,
    },
    {
      $set: {
        companyId,
      },
    },
    {
      returnDocument: "after",
      session,
    },
  );
};

// Used by lock/terminate completion to preserve TX-02: a recruiter cannot be
// LOCKED/TERMINATED while still having any active Primary/Supporting
// responsibility on a job that hasn't ended (effective PUBLISHED or DRAFT or
// PENDING_APPROVAL).
const assertNoOutstandingRecruiterTeamResponsibility = async ({
  companyId,
  recruiterCompanyMemberId,
  now = new Date(),
  session,
} = {}) => {
  const primaryOutstanding = await findOutstandingPrimaryResponsibility({
    companyId,
    primaryRecruiterCompanyMemberId: recruiterCompanyMemberId,
    now,
    session,
  });

  if (primaryOutstanding) {
    throw new AppError(
      409,
      "Recruiter has outstanding Primary Job responsibility",
      {
        field: "primaryRecruiterCompanyMemberId",
        jobId: primaryOutstanding._id.toString(),
        jobStatus: primaryOutstanding.status,
      },
    );
  }

  const supportingOutstanding = await findOutstandingSupportingResponsibility({
    companyId,
    supportingRecruiterCompanyMemberId: recruiterCompanyMemberId,
    now,
    session,
  });

  if (supportingOutstanding) {
    throw new AppError(
      409,
      "Recruiter has outstanding Supporting Job responsibility",
      {
        field: "supportingRecruiterCompanyMemberIds",
        jobId: supportingOutstanding._id.toString(),
        jobStatus: supportingOutstanding.status,
      },
    );
  }
};

// BR-36 / BR-37: canonical Company-scoped internal visibility filter. Creator
// / historical Primary are intentionally absent (BR-43). Not for public
// discovery. Legacy listing keeps V5 visibility; scoped listing and detail
// explicitly include current Supporting under the V6 Job-read amendment.
const buildInternalJobVisibilityFilter = ({
  companyId,
  companyRole,
  membershipId,
  scope,
  includeSupporting = false,
} = {}) => {
  if (scope !== undefined) {
    if (!Object.values(JOB_LIST_SCOPE).includes(scope)) {
      throw new AppError(400, "Invalid scope query", { field: "scope" });
    }
    if (companyRole !== COMPANY_MEMBER_ROLE.RECRUITER) {
      throw new AppError(403, "Recruiter access required", { field: "role" });
    }
    switch (scope) {
      case JOB_LIST_SCOPE.MY_TEAM:
        return {
          companyId,
          $or: [
            { primaryRecruiterCompanyMemberId: membershipId },
            { supportingRecruiterCompanyMemberIds: membershipId },
          ],
        };
      case JOB_LIST_SCOPE.MY_PRIMARY:
        return { companyId, primaryRecruiterCompanyMemberId: membershipId };
      case JOB_LIST_SCOPE.MY_SUPPORTING:
        return { companyId, supportingRecruiterCompanyMemberIds: membershipId };
      case JOB_LIST_SCOPE.COMPANY_PUBLISHED:
        return { companyId, status: JOB_STATUS.PUBLISHED };
    }
  }

  if (companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER) {
    return {
      companyId,
      status: {
        $in: [...COMPANY_MANAGER_INTERNAL_VISIBLE_JOB_STATUSES],
      },
    };
  }

  if (companyRole === COMPANY_MEMBER_ROLE.RECRUITER) {
    return {
      companyId,
      $or: [
        {
          primaryRecruiterCompanyMemberId: membershipId,
        },
        ...(includeSupporting
          ? [{ supportingRecruiterCompanyMemberIds: membershipId }]
          : []),
        {
          status: JOB_STATUS.PUBLISHED,
        },
      ],
    };
  }

  throw new AppError(403, "Job internal visibility is not available", {
    field: "role",
  });
};

const isJobInternallyVisible = ({
  job,
  companyRole,
  membershipId,
} = {}) => {
  if (companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER) {
    return COMPANY_MANAGER_INTERNAL_VISIBLE_JOB_STATUSES.includes(job.status);
  }

  if (companyRole === COMPANY_MEMBER_ROLE.RECRUITER) {
    if (
      job.primaryRecruiterCompanyMemberId.toString() ===
      membershipId.toString() ||
      (job.supportingRecruiterCompanyMemberIds ?? []).some(
        (id) => id.toString() === membershipId.toString(),
      )
    ) {
      return true;
    }

    return job.status === JOB_STATUS.PUBLISHED;
  }

  return false;
};

const assertJobInternallyVisible = ({
  job,
  companyRole,
  membershipId,
} = {}) => {
  if (
    isJobInternallyVisible({
      job,
      companyRole,
      membershipId,
    })
  ) {
    return;
  }

  // Only current team or Company PUBLISHED visibility authorizes Recruiters;
  // creator and removed team associations do not authorize private reads.
  throw new AppError(403, "Job is not visible to the current actor", {
    field: "jobId",
  });
};

// BR-20 / F05: approval-decision authority only. Does not persist approve,
// reject, or any review/marker state — F06/F07 own those transitions.
const assertCompanyManagerJobApprovalAuthority = ({
  job,
  companyRole,
  tenantCompanyId,
} = {}) => {
  if (companyRole !== COMPANY_MEMBER_ROLE.COMPANY_MANAGER) {
    throw new AppError(
      403,
      "Only the Company Manager can approve or reject the Job",
      {
        field: "role",
      },
    );
  }

  // BR-38: Job id / foreign company association alone do not authorize.
  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId,
  });

  if (job.status !== JOB_STATUS.PENDING_APPROVAL) {
    throw new AppError(
      409,
      "Job must be PENDING_APPROVAL for approval decisions",
      {
        field: "status",
        status: job.status,
      },
    );
  }
};

// BR-33 / BR-34 / F12: manual hard-delete authority depends on lifecycle state.
// Distinct from F07 reject (PENDING_APPROVAL outcome) but shares TX-04 delete.
// Historical creator / former Primary do not authorize (BR-43).
const assertPrePublicationDeleteAuthority = ({
  job,
  companyRole,
  membershipId,
  tenantCompanyId,
} = {}) => {
  // BR-38: Job id / foreign company association alone do not authorize.
  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId,
  });

  if (!PRE_PUBLICATION_DELETABLE_JOB_STATUSES.includes(job.status)) {
    // BR-32: publication establishes a historical boundary; CLOSED/EXPIRED
    // remain non-deletable terminal historical states.
    throw new AppError(
      409,
      "Only DRAFT or PENDING_APPROVAL Jobs that have never been published may be deleted",
      {
        field: "status",
        status: job.status,
      },
    );
  }

  if (job.status === JOB_STATUS.DRAFT) {
    if (
      companyRole === COMPANY_MEMBER_ROLE.RECRUITER &&
      job.primaryRecruiterCompanyMemberId.toString() ===
        membershipId.toString()
    ) {
      return;
    }

    throw new AppError(
      403,
      "Only the current Primary Recruiter can delete a DRAFT Job",
      {
        field: "role",
      },
    );
  }

  // PENDING_APPROVAL: manual hard-delete is Company Manager only. Recruiter
  // (including current Primary) is denied. F07 reject remains a separate
  // CM-only path that also uses TX-04.
  if (companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER) {
    return;
  }

  throw new AppError(
    403,
    "Only the Company Manager can delete a PENDING_APPROVAL Job",
    {
      field: "role",
    },
  );
};

// TX-04: single-document physical delete. Shared by F07 reject and F12 manual
// delete — no separate soft-delete / deletion-record persistence layer.
const hardDeleteJobDocument = async ({
  jobId,
  companyId,
  statuses,
  primaryRecruiterCompanyMemberId = undefined,
} = {}) => {
  const filter = {
    _id: jobId,
    companyId,
    status: {
      $in: statuses,
    },
  };

  if (primaryRecruiterCompanyMemberId != null) {
    filter.primaryRecruiterCompanyMemberId = primaryRecruiterCompanyMemberId;
  }

  const session = await mongoose.startSession();
  let deletedJob = null;
  try {
    await session.withTransaction(async () => {
      const candidateJob = await Job.findOne(filter)
        .select("_id")
        .session(session);
      if (!candidateJob) {
        return;
      }
      await SavedJob.deleteMany({ jobId: candidateJob._id }).session(session);
      deletedJob = await Job.findOneAndDelete(filter).session(session);
    });
  } finally {
    await session.endSession();
  }
  return deletedJob;
};

const approveAndPublishJob = async ({
  managerUser,
  jobId,
  clientCompanyId,
  now = new Date(),
} = {}) => {
  // BR-20 / BR-38 / Company validity: trusted CM membership + APPROVED/ACTIVE.
  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", {
      field: "jobId",
    });
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", {
      field: "jobId",
    });
  }

  assertCompanyManagerJobApprovalAuthority({
    job,
    companyRole: context.companyRole,
    tenantCompanyId: context.companyId,
  });

  // BR-22: revalidate conditions that can change after submit.
  await assertJobPrimaryRecruiterValidForLifecycle(job);
  await assertJobReadyForApprovalLifecycle(job, {
    now,
  });

  // TX-01 / BR-21: single-document atomic PUBLISHED + publishedAt. No
  // intermediate APPROVED state. Content/ownership/creator/Primary unchanged.
  // BR-24 / BR-32: publish freezes content and establishes historical boundary.
  const updatedJob = await Job.findOneAndUpdate(
    {
      _id: job._id,
      companyId: context.companyId,
      status: JOB_STATUS.PENDING_APPROVAL,
      publishedAt: null,
    },
    {
      $set: {
        status: JOB_STATUS.PUBLISHED,
        publishedAt: now,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!updatedJob) {
    throw new AppError(
      409,
      "Job must be PENDING_APPROVAL for approval decisions",
      {
        field: "status",
      },
    );
  }

  // AI-V05 derived representation follows the committed publish. A failed
  // normalization/write is reconciled later and cannot roll back publication.
  try {
    const outcome = await synchronizeJobEmbeddingText(updatedJob._id);

    if (outcome === "FAILED") {
      logger.warn("AI-V05 Job embedding text synchronization not READY", {
        jobId: updatedJob._id.toString(),
      });
    }
  } catch (error) {
    logger.warn("AI-V05 Job embedding text synchronization failed", {
      jobId: updatedJob._id.toString(),
      errorType: error.name,
    });
  }

  return toPublicJob(updatedJob);
};

const rejectPendingJob = async ({
  managerUser,
  jobId,
  clientCompanyId,
} = {}) => {
  // BR-20 / BR-38: trusted CM membership; Job id / client companyId do not
  // authorize.
  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", {
      field: "jobId",
    });
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", {
      field: "jobId",
    });
  }

  assertCompanyManagerJobApprovalAuthority({
    job,
    companyRole: context.companyRole,
    tenantCompanyId: context.companyId,
  });

  // TX-04 / BR-23: physical delete only while still PENDING_APPROVAL. No
  // REJECTED state, rejection metadata, soft-delete flags, or cascade writes
  // to Company / CompanyMember / Category / ExperienceLevel.
  const deletedJob = await hardDeleteJobDocument({
    jobId: job._id,
    companyId: context.companyId,
    statuses: [JOB_STATUS.PENDING_APPROVAL],
  });

  if (!deletedJob) {
    throw new AppError(
      409,
      "Job must be PENDING_APPROVAL for approval decisions",
      {
        field: "status",
      },
    );
  }

  return {
    id: deletedJob._id.toString(),
  };
};

const deletePrePublicationJob = async ({
  actorUser,
  jobId,
  clientCompanyId,
} = {}) => {
  // BR-33 / BR-34 / BR-38: membership-derived tenant; client companyId / Job id
  // alone do not authorize. Authority is lifecycle-state dependent.
  const context = await resolveCompanyStaffBusinessContext({
    user: actorUser,
    clientCompanyId,
  });

  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", {
      field: "jobId",
    });
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", {
      field: "jobId",
    });
  }

  assertPrePublicationDeleteAuthority({
    job,
    companyRole: context.companyRole,
    membershipId: context.membership._id,
    tenantCompanyId: context.companyId,
  });

  // TX-04 / BR-32 / BR-33: conditional physical delete for the authorized
  // lifecycle state at mutation time. Stale requests after submit/publish/
  // authority change cannot delete. No DELETED state, isDeleted, deletedAt,
  // or cascade into Company / CompanyMember / Category / ExperienceLevel.
  const deleteFilter =
    job.status === JOB_STATUS.DRAFT
      ? {
          jobId: job._id,
          companyId: context.companyId,
          statuses: [JOB_STATUS.DRAFT],
          primaryRecruiterCompanyMemberId: context.membership._id,
        }
      : {
          jobId: job._id,
          companyId: context.companyId,
          statuses: [JOB_STATUS.PENDING_APPROVAL],
        };

  const deletedJob = await hardDeleteJobDocument(deleteFilter);

  if (!deletedJob) {
    throw new AppError(
      409,
      "Only DRAFT or PENDING_APPROVAL Jobs that have never been published may be deleted",
      {
        field: "status",
      },
    );
  }

  return {
    id: deletedJob._id.toString(),
  };
};

// BR-26 / F08: CM may reassign Primary only while the Job is effectively
// PUBLISHED (BR-30/BR-31: persisted PUBLISHED past deadline is EXPIRED).
const assertCompanyManagerPrimaryReassignmentAuthority = ({
  job,
  companyRole,
  tenantCompanyId,
  allowUnfinishedPlatformRecovery = false,
  now = new Date(),
} = {}) => {
  if (companyRole !== COMPANY_MEMBER_ROLE.COMPANY_MANAGER) {
    throw new AppError(
      403,
      "Only the Company Manager can reassign the Job Primary Recruiter",
      {
        field: "role",
      },
    );
  }

  // BR-38 / BR-43: Job id, creator, or former-Primary association alone do not
  // authorize reassignment.
  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId,
  });

  if (
    allowUnfinishedPlatformRecovery &&
    isJobUnfinishedForForcedTransfer(job, now)
  ) {
    return;
  }

  if (!isJobEffectivelyPublished(job, now)) {
    throw new AppError(
      409,
      "Job Primary Recruiter can only be reassigned while PUBLISHED",
      {
        field: "status",
        status: resolveEffectiveJobStatus(job, now),
      },
    );
  }
};

// V5 legacy reassign path — from V6 onward delegates to the canonical
// replacePrimaryRecruiter so that BR-20 (must be Supporting) and full F04
// invariants are enforced. The old body field `primaryRecruiterCompanyMemberId`
// maps to `newPrimaryCompanyMemberId`; old Primary is kept as Supporting by
// default since the legacy transport cannot express the F04 outcome choice.
// Return shape stays `toPublicJob` for backward compatibility with existing
// V5 consumers (response.body.job).
const reassignPrimaryRecruiter = async ({
  managerUser,
  jobId,
  clientCompanyId,
  primaryRecruiterCompanyMemberId,
  keepOldPrimaryAsSupporting,
} = {}) => {
  if (keepOldPrimaryAsSupporting === undefined || keepOldPrimaryAsSupporting === null) {
    throw new AppError(400, "keepOldPrimaryAsSupporting is required — Company Manager must choose the outcome of the current Primary Recruiter", {
      field: "keepOldPrimaryAsSupporting",
    });
  }

  const team = await replacePrimaryRecruiter({
    managerUser,
    jobId,
    clientCompanyId,
    newPrimaryCompanyMemberId: primaryRecruiterCompanyMemberId,
    keepOldPrimaryAsSupporting,
  });

  const job = await Job.findById(team.jobId);
  return toPublicJob(job);
};

// BR-28 / F09: close authority is current Primary Recruiter or owning Company
// Manager. Peer Recruiters, creators, and former Primaries do not authorize.
// BR-30 / BR-31: effectively expired PUBLISHED Jobs are not closeable.
const assertManualCloseJobAuthority = ({
  job,
  companyRole,
  membershipId,
  tenantCompanyId,
  now = new Date(),
} = {}) => {
  // BR-38: Job id / client companyId alone do not authorize.
  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId,
  });

  if (!isJobEffectivelyPublished(job, now)) {
    throw new AppError(409, "Job can only be closed while PUBLISHED", {
      field: "status",
      status: resolveEffectiveJobStatus(job, now),
    });
  }

  if (companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER) {
    return;
  }

  if (
    companyRole === COMPANY_MEMBER_ROLE.RECRUITER &&
    job.primaryRecruiterCompanyMemberId.toString() === membershipId.toString()
  ) {
    return;
  }

  throw new AppError(
    403,
    "Only the current Primary Recruiter or Company Manager can close the Job",
    {
      field: "role",
    },
  );
};

const materializePendingJobInvitationsAfterSourceBestEffort = async (
  args = {},
) => {
  try {
    const { materializePendingJobInvitationsBestEffort } = await import(
      "./job-invitation.service.js"
    );
    await materializePendingJobInvitationsBestEffort(args);
  } catch {
    // Source lifecycle already committed; Invitation catch-up remains eventual.
  }
};

const closePublishedJob = async ({
  actorUser,
  jobId,
  clientCompanyId,
  now = new Date(),
} = {}) => {
  // BR-38: membership-derived tenant; client companyId cannot expand authority.
  const context = await resolveCompanyStaffBusinessContext({
    user: actorUser,
    clientCompanyId,
  });

  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", {
      field: "jobId",
    });
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", {
      field: "jobId",
    });
  }

  // Early rejection only; mutation-boundary $$NOW is the final deadline guard.
  assertManualCloseJobAuthority({
    job,
    companyRole: context.companyRole,
    membershipId: context.membership._id,
    tenantCompanyId: context.companyId,
    now,
  });

  // TX-02 / BR-29 / BR-30 / BR-31 / BR-32: atomic effectively-PUBLISHED → CLOSED.
  // $$NOW is evaluated when MongoDB decides the write so a deadline-crossing
  // race after this operation started cannot turn an expired Job into CLOSED.
  // Recruiter close also binds current Primary so concurrent F04 replacement
  // cannot let a former Primary (including one kept as Supporting) close.
  // Ownership, creator, current Primary, publishedAt, and content stay
  // unchanged. CLOSED is retained (no hard-delete) and is terminal in V5
  // (no reopen).
  const isCompanyManager =
    context.companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER;
  const closeFilter = bindActorPrimaryToJobMutationFilter({
    filter: {
      _id: job._id,
      companyId: context.companyId,
      status: JOB_STATUS.PUBLISHED,
      ...APPLICATION_DEADLINE_STILL_FUTURE_AT_MUTATION,
    },
    isCompanyManager,
    actorMembershipId: context.membership._id,
  });

  const updatedJob = await Job.findOneAndUpdate(
    closeFilter,
    {
      $set: {
        status: JOB_STATUS.CLOSED,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!updatedJob) {
    if (!isCompanyManager) {
      await assertRecruiterStillCurrentPrimaryAfterMutationMiss({
        jobId: job._id,
        actorMembershipId: context.membership._id,
        unauthorizedMessage:
          "Only the current Primary Recruiter or Company Manager can close the Job",
      });
    }

    throw new AppError(409, "Job can only be closed while PUBLISHED", {
      field: "status",
    });
  }

  const publicJob = toPublicJob(updatedJob);
  await materializePendingJobInvitationsAfterSourceBestEffort({
    filter: { jobId: updatedJob._id },
  });
  return publicJob;
};

// Minimal staff projection shared by team display and Job-scoped choices.
const getJobRecruiterSummaries = async ({ companyId, memberIds, eligible = false, requirePasswordSetup = false }) => {
  const members = await CompanyMember.find({
    companyId, _id: { $in: memberIds }, role: COMPANY_MEMBER_ROLE.RECRUITER,
    ...(eligible ? { status: COMPANY_MEMBER_STATUS.ACTIVE } : {}),
  }).select("userId jobTitle");
  const users = await User.find({
    _id: { $in: members.map((member) => member.userId) },
    ...(eligible ? { role: USER_ROLE.COMPANY_STAFF, status: USER_STATUS.ACTIVE } : {}),
    ...(requirePasswordSetup ? { mustChangePassword: false } : {}),
  }).select("fullName avatarUrl");
  const byId = new Map(users.map((user) => [String(user._id), user]));
  return members.filter((member) => byId.has(String(member.userId))).map((member) => {
    const user = byId.get(String(member.userId));
    return { companyMemberId: String(member._id), fullName: user.fullName,
      jobTitle: member.jobTitle, avatarUrl: user.avatarUrl ?? null };
  });
};

const listJobRecruiterOptions = async ({ actorUser, jobId, clientCompanyId, options, purpose = "supporting" }) => {
  if (!mongoose.isValidObjectId(jobId)) throw new AppError(404, "Job not found", { field: "jobId" });
  const context = await resolveCompanyStaffBusinessContext({ user: actorUser, clientCompanyId });
  const job = await Job.findById(jobId);
  if (!job) throw new AppError(404, "Job not found", { field: "jobId" });
  assertSameCompanyTenant({ resourceCompanyId: job.companyId, tenantCompanyId: context.companyId });
  if (context.companyRole !== COMPANY_MEMBER_ROLE.COMPANY_MANAGER &&
      String(job.primaryRecruiterCompanyMemberId) !== String(context.membership._id)) {
    throw new AppError(403, "Only Company Manager or current Primary Recruiter can view Recruiter options", { field: "role" });
  }
  const status = resolveEffectiveJobStatus(job);
  if (purpose === "primary-recovery") {
    const [unfinished, ineligible] = await Promise.all([
      Job.exists(buildUnfinishedJobFilter({ _id: job._id, companyId: context.companyId })),
      isPlatformIneligibleRecruiterRecovery({
        companyId: context.companyId,
        recruiterCompanyMemberId: job.primaryRecruiterCompanyMemberId,
      }),
    ]);
    if (context.companyRole !== COMPANY_MEMBER_ROLE.COMPANY_MANAGER || !unfinished || !ineligible) {
      throw new AppError(409, "Primary recovery options are unavailable for this Job", { field: "jobId" });
    }
  } else if (purpose === "supporting" ? status !== JOB_STATUS.PUBLISHED :
      ![JOB_STATUS.PUBLISHED, JOB_STATUS.CLOSED, JOB_STATUS.EXPIRED].includes(status)) {
    throw new AppError(409, "Job is not eligible for this operation", { field: "status", status });
  }
  const teamIds = [job.primaryRecruiterCompanyMemberId, ...(job.supportingRecruiterCompanyMemberIds ?? [])];
  const filter = { companyId: context.companyId, role: COMPANY_MEMBER_ROLE.RECRUITER,
    status: COMPANY_MEMBER_STATUS.ACTIVE,
    _id: purpose === "assignment" ? { $in: teamIds }
      : purpose === "primary-recovery" ? { $in: job.supportingRecruiterCompanyMemberIds ?? [] }
        : { $nin: teamIds } };
  const stages = [{ $match: filter }, { $lookup: { from: User.collection.name,
    localField: "userId", foreignField: "_id", pipeline: [{ $match: {
      role: USER_ROLE.COMPANY_STAFF, status: USER_STATUS.ACTIVE,
      ...(purpose === "supporting" || purpose === "primary-recovery" ? { mustChangePassword: false } : {}),
    } }, { $project: { fullName: 1, avatarUrl: 1 } }], as: "user" } }, { $unwind: "$user" },
    ...(options?.q ? [{ $match: { $or: ["user.fullName", "jobTitle"].map((field) =>
      ({ [field]: { $regex: escapeRegex(options.q), $options: "i" } })) } }] : [])];
  const page = options ?? { page: 1, limit: 20, skip: 0, sort: { fullName: 1, _id: 1 } };
  const sort = Object.fromEntries(Object.entries(page.sort).map(([key, value]) =>
    [key === "fullName" ? "user.fullName" : key, value]));
  const [result] = await CompanyMember.aggregate([...stages, { $facet: {
    count: [{ $count: "total" }], rows: [{ $sort: sort }, { $skip: page.skip }, { $limit: page.limit }],
  } }]);
  return { recruiters: result.rows.map((member) => ({ companyMemberId: String(member._id),
    fullName: member.user.fullName, jobTitle: member.jobTitle, avatarUrl: member.user.avatarUrl ?? null })),
    pagination: paginationMetadata(page, result.count[0]?.total ?? 0) };
};

// V6 F01: Recruitment Team read — dedicated authorization separate from
// Job-content visibility. The Job-read amendment does not change this
// endpoint's ended-Job or team-management policy.
const getJobRecruitmentTeam = async ({
  actorUser,
  jobId,
  clientCompanyId,
} = {}) => {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", { field: "jobId" });
  }

  const context = await resolveCompanyStaffBusinessContext({
    user: actorUser,
    clientCompanyId,
  });

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", { field: "jobId" });
  }

  // BR-09 / BR-32: tenant boundary — Job must belong to actor's Company.
  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId: context.companyId,
  });

  // F01 authorization: Company Manager, current Primary, or current Supporting.
  const membershipIdStr = context.membership._id.toString();
  const isCompanyManager =
    context.companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER;
  const isPrimary =
    job.primaryRecruiterCompanyMemberId.toString() === membershipIdStr;
  const isSupporting = (job.supportingRecruiterCompanyMemberIds ?? []).some(
    (id) => id.toString() === membershipIdStr,
  );

  if (!isCompanyManager && !isPrimary && !isSupporting) {
    throw new AppError(
      403,
      "Only the Company Manager, Primary Recruiter, or Supporting Recruiter can view the Recruitment Team",
      { field: "role" },
    );
  }

  // Recruiter team-read requires active responsibility: historical references
  // on ended Jobs (CLOSED, EXPIRED, or effectively expired PUBLISHED) do not
  // self-grant F01 authorization. Company Manager retains read access regardless.
  if (!isCompanyManager) {
    const effectiveStatus = resolveEffectiveJobStatus(job);

    if (
      effectiveStatus === JOB_STATUS.CLOSED ||
      effectiveStatus === JOB_STATUS.EXPIRED
    ) {
      throw new AppError(
        403,
        "Recruitment Team is not accessible on ended Jobs",
        { field: "status", status: effectiveStatus },
      );
    }
  }

  const summaries = await getJobRecruiterSummaries({ companyId: context.companyId,
    memberIds: [job.primaryRecruiterCompanyMemberId, ...(job.supportingRecruiterCompanyMemberIds ?? [])] });
  return {
    primaryRecruiter: summaries.find((item) => item.companyMemberId === String(job.primaryRecruiterCompanyMemberId)) ?? null,
    supportingRecruiters: summaries.filter((item) => item.companyMemberId !== String(job.primaryRecruiterCompanyMemberId)),
    jobId: job._id.toString(),
    primaryRecruiterCompanyMemberId:
      job.primaryRecruiterCompanyMemberId.toString(),
    supportingRecruiterCompanyMemberIds: (
      job.supportingRecruiterCompanyMemberIds ?? []
    ).map((id) => id.toString()),
  };
};

// V6 F02: Add Supporting recruiter.
const addSupportingRecruiter = async ({
  actorUser,
  jobId,
  clientCompanyId,
  supportingRecruiterCompanyMemberId,
} = {}) => {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", { field: "jobId" });
  }

  if (
    !mongoose.Types.ObjectId.isValid(supportingRecruiterCompanyMemberId)
  ) {
    throw new AppError(400, "Invalid Supporting Recruiter CompanyMember id", {
      field: "supportingRecruiterCompanyMemberId",
    });
  }

  const context = await resolveCompanyStaffBusinessContext({
    user: actorUser,
    clientCompanyId,
  });

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", { field: "jobId" });
  }

  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId: context.companyId,
  });

  const actorMembershipIdStr = context.membership._id.toString();
  const targetMemberIdStr = supportingRecruiterCompanyMemberId.toString();

  const isCompanyManager =
    context.companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER;
  const isCurrentPrimary =
    job.primaryRecruiterCompanyMemberId.toString() === actorMembershipIdStr;

  // BR-14/BR-15 authorization.
  if (!isCompanyManager && !isCurrentPrimary) {
    throw new AppError(
      403,
      "Only Company Manager or current Primary Recruiter can add Supporting",
      { field: "role" },
    );
  }

  // Supporting position restrictions (BR-04, BR-17).
  if (job.primaryRecruiterCompanyMemberId.toString() === targetMemberIdStr) {
    throw new AppError(409, "Primary Recruiter cannot be added as Supporting", {
      field: "supportingRecruiterCompanyMemberId",
    });
  }

  if (
    (job.supportingRecruiterCompanyMemberIds ?? []).some(
      (id) => id.toString() === targetMemberIdStr,
    )
  ) {
    throw new AppError(
      409,
      "Recruiter is already a Supporting Recruiter of this Job",
      { field: "supportingRecruiterCompanyMemberId" },
    );
  }

  const mutationId = new mongoose.Types.ObjectId();
  let notificationEvent;
  const session = await mongoose.startSession();
  let updatedJob;

  try {
    await session.withTransaction(async () => {
      // Target operational eligibility (BR-08/BR-10).
      const targetMembership = await CompanyMember.findOne({
        _id: supportingRecruiterCompanyMemberId,
        companyId: context.companyId,
        role: COMPANY_MEMBER_ROLE.RECRUITER,
        status: COMPANY_MEMBER_STATUS.ACTIVE,
      }).session(session);

      if (!targetMembership) {
        throw new AppError(
          409,
          "Target Supporting Recruiter must be an active Recruiter of the Job Company",
          { field: "supportingRecruiterCompanyMemberId" },
        );
      }

      const targetUser = await User.findById(targetMembership.userId)
        .session(session)
        .select("status mustChangePassword");

      if (!targetUser) {
        throw new AppError(409, "Target Recruiter user is missing", {
          field: "supportingRecruiterCompanyMemberId",
        });
      }

      if (
        targetUser.status !== USER_STATUS.ACTIVE ||
        targetUser.mustChangePassword !== false
      ) {
        throw new AppError(
          409,
          "Target Recruiter is not eligible for active responsibility",
          { field: "supportingRecruiterCompanyMemberId" },
        );
      }

      // F11 / BR-49 / TX-02: Company → Membership → User at Supporting commit
      // (same order as replacePrimaryRecruiter / H3).
      const owningCompany =
        await acquireOperationalCompanyForAssigneeEligibilityTx({
          companyId: context.companyId,
          session,
        });

      if (!owningCompany) {
        throw new AppError(
          409,
          "Job Company is not available for active responsibility",
          { field: "companyId" },
        );
      }

      // Concurrency guard for TX-02: if the recruiter is concurrently being
      // LOCKED/TERMINATED, the conditional write below will fail so we must
      // not commit job supporting assignment.
      const stillActiveMembership =
        await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
          recruiterCompanyMemberId: supportingRecruiterCompanyMemberId,
          companyId: context.companyId,
          session,
        });

      if (!stillActiveMembership) {
        throw new AppError(
          409,
          "Target Supporting Recruiter is no longer active during the operation",
          { field: "supportingRecruiterCompanyMemberId" },
        );
      }

      const stillActiveTargetUser =
        await acquireActiveUserForAssigneeEligibilityTx({
          userId: targetMembership.userId,
          session,
        });

      if (!stillActiveTargetUser) {
        throw new AppError(
          409,
          "Target Supporting Recruiter User is no longer active during the operation",
          { field: "supportingRecruiterCompanyMemberId" },
        );
      }

      // Recruiter add binds current Primary at write time (BR-15); CM keeps
      // company-scoped filter and only excludes the target from being Primary.
      const addFilter = {
        _id: job._id,
        companyId: context.companyId,
        status: JOB_STATUS.PUBLISHED,
        ...APPLICATION_DEADLINE_STILL_FUTURE_AT_MUTATION,
        supportingRecruiterCompanyMemberIds: {
          $ne: supportingRecruiterCompanyMemberId,
        },
      };

      if (isCompanyManager) {
        addFilter.primaryRecruiterCompanyMemberId = {
          $ne: supportingRecruiterCompanyMemberId,
        };
      } else {
        bindActorPrimaryToJobMutationFilter({
          filter: addFilter,
          isCompanyManager: false,
          actorMembershipId: context.membership._id,
        });
      }

      updatedJob = await Job.findOneAndUpdate(
        addFilter,
        {
          $addToSet: {
            supportingRecruiterCompanyMemberIds:
              supportingRecruiterCompanyMemberId,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
          session,
        },
      );

      if (!updatedJob) {
        if (!isCompanyManager) {
          await assertRecruiterStillCurrentPrimaryAfterMutationMiss({
            jobId: job._id,
            actorMembershipId: context.membership._id,
            unauthorizedMessage:
              "Only Company Manager or current Primary Recruiter can add Supporting",
            session,
          });
        }

        throw new AppError(
          409,
          "Supporting can only be added while the Job is effectively PUBLISHED and the target is eligible",
          { field: "status" },
        );
      }
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-team:${mutationId}`, type: NOTIFICATION_TYPE.JOB_TEAM_CHANGED,
        companyId: updatedJob.companyId, jobId: updatedJob._id, actorUserId: actorUser._id,
        content: `Đội tuyển dụng đã thêm thành viên hỗ trợ cho Job “${updatedJob.title}”. Kiểm tra đội tuyển dụng và các hồ sơ cần phân công.`, session,
      });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);

  return {
    jobId: updatedJob._id.toString(),
    primaryRecruiterCompanyMemberId:
      updatedJob.primaryRecruiterCompanyMemberId.toString(),
    supportingRecruiterCompanyMemberIds: (
      updatedJob.supportingRecruiterCompanyMemberIds ?? []
    ).map((id) => id.toString()),
  };
};

// V6 F03 + V10 Slice 08: Remove Supporting recruiter. Required Job-scoped
// automatic Unassign (A → NONE) completes before team-removal commit
// (BR-28 / TX-02 / TX-05). No Application replacement.
const removeSupportingRecruiter = async ({
  actorUser,
  jobId,
  clientCompanyId,
  supportingRecruiterCompanyMemberId,
} = {}) => {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", { field: "jobId" });
  }

  if (!mongoose.Types.ObjectId.isValid(supportingRecruiterCompanyMemberId)) {
    throw new AppError(400, "Invalid Supporting Recruiter CompanyMember id", {
      field: "supportingRecruiterCompanyMemberId",
    });
  }

  const context = await resolveCompanyStaffBusinessContext({
    user: actorUser,
    clientCompanyId,
  });

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", { field: "jobId" });
  }

  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId: context.companyId,
  });

  const actorMembershipIdStr = context.membership._id.toString();
  const targetMemberIdStr = supportingRecruiterCompanyMemberId.toString();

  const isCompanyManager =
    context.companyRole === COMPANY_MEMBER_ROLE.COMPANY_MANAGER;
  const isCurrentPrimary =
    job.primaryRecruiterCompanyMemberId.toString() === actorMembershipIdStr;

  // BR-14/BR-15 authorization.
  if (!isCompanyManager && !isCurrentPrimary) {
    throw new AppError(
      403,
      "Only Company Manager or current Primary Recruiter can remove Supporting",
      { field: "role" },
    );
  }

  const isPlatformRecovery =
    isCompanyManager &&
    (await isPlatformIneligibleRecruiterRecovery({
      companyId: context.companyId,
      recruiterCompanyMemberId: supportingRecruiterCompanyMemberId,
    }));

  // Target must be current Supporting (not Primary, not absent).
  if (
    !(job.supportingRecruiterCompanyMemberIds ?? []).some(
      (id) => id.toString() === targetMemberIdStr,
    )
  ) {
    throw new AppError(
      409,
      "Recruiter is not a Supporting Recruiter of this Job",
      { field: "supportingRecruiterCompanyMemberId" },
    );
  }

  // BR-12/BR-13/BR-30 + V10 F11: normal removal remains effectively
  // PUBLISHED. Only CM recovery for a persisted Platform-ineligible outgoing
  // Recruiter may use the V6 unfinished DRAFT/PENDING/PUBLISHED set. Reject
  // ended Jobs before Application detach so team history is not mutated.
  if (
    !isJobEffectivelyPublished(job) &&
    !(isPlatformRecovery && isJobUnfinishedForForcedTransfer(job))
  ) {
    throw new AppError(
      409,
      "Supporting can only be removed in normal PUBLISHED management or verified Platform User recovery on an unfinished Job",
      { field: "status" },
    );
  }

  const {
    assertNoOutstandingRecruiterApplicationResponsibilityOnJob,
    automaticallyUnassignRecruiterApplicationsOnJobForTeamRemoval,
  } = await import("./application.service.js");

  // V10 Slice 08: Supporting leave → Job-scoped A → NONE for Applications
  // still assigned to the outgoing Recruiter. No Take-over / replacement.
  await automaticallyUnassignRecruiterApplicationsOnJobForTeamRemoval({
    jobId: job._id,
    outgoingCompanyMemberId: supportingRecruiterCompanyMemberId,
  });

  const mutationId = new mongoose.Types.ObjectId();
  let notificationEvent;
  const session = await mongoose.startSession();
  let updatedJob;

  try {
    await session.withTransaction(async () => {
      // TX-02: serialize against concurrent First Assign/Reassign onto the
      // outgoing Supporting before team-removal completion.
      const stillActiveOutgoing =
        await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
          recruiterCompanyMemberId: supportingRecruiterCompanyMemberId,
          companyId: context.companyId,
          session,
        });

      if (!stillActiveOutgoing) {
        throw new AppError(
          409,
          "Supporting Recruiter is no longer active during the operation",
          { field: "supportingRecruiterCompanyMemberId" },
        );
      }

      await assertNoOutstandingRecruiterApplicationResponsibilityOnJob({
        recruiterCompanyMemberId: supportingRecruiterCompanyMemberId,
        jobId: job._id,
        session,
      });

      // Recruiter remove also binds current Primary so concurrent F04 cannot let
      // a former Primary mutate Supporting after losing Primary authority.
      const teamMutationEligibility = isPlatformRecovery
        ? JOB_STILL_UNFINISHED_AT_FORCED_MUTATION
        : {
            status: JOB_STATUS.PUBLISHED,
            ...APPLICATION_DEADLINE_STILL_FUTURE_AT_MUTATION,
          };

      const removeFilter = bindActorPrimaryToJobMutationFilter({
        filter: {
          _id: job._id,
          companyId: context.companyId,
          ...teamMutationEligibility,
          supportingRecruiterCompanyMemberIds: supportingRecruiterCompanyMemberId,
        },
        isCompanyManager,
        actorMembershipId: context.membership._id,
      });

      updatedJob = await Job.findOneAndUpdate(
        removeFilter,
        {
          $pull: {
            supportingRecruiterCompanyMemberIds: supportingRecruiterCompanyMemberId,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
          session,
        },
      );

      if (!updatedJob) {
        if (!isCompanyManager) {
          await assertRecruiterStillCurrentPrimaryAfterMutationMiss({
            jobId: job._id,
            actorMembershipId: context.membership._id,
            unauthorizedMessage:
              "Only Company Manager or current Primary Recruiter can remove Supporting",
            session,
          });
        }

        throw new AppError(
          409,
          "Supporting can only be removed in normal PUBLISHED management or verified Platform User recovery on an unfinished Job",
          { field: "status" },
        );
      }
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-team:${mutationId}`, type: NOTIFICATION_TYPE.JOB_TEAM_CHANGED,
        companyId: updatedJob.companyId, jobId: updatedJob._id, actorUserId: actorUser._id,
        content: `Đội tuyển dụng đã gỡ thành viên hỗ trợ cho Job “${updatedJob.title}”. Kiểm tra đội tuyển dụng và các hồ sơ cần phân công.`, session,
      });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);

  await materializePendingJobInvitationsAfterSourceBestEffort({
    filter: {
      jobId: updatedJob._id,
      sentByRecruiterCompanyMemberId: supportingRecruiterCompanyMemberId,
    },
  });

  return {
    jobId: updatedJob._id.toString(),
    primaryRecruiterCompanyMemberId:
      updatedJob.primaryRecruiterCompanyMemberId.toString(),
    supportingRecruiterCompanyMemberIds: (
      updatedJob.supportingRecruiterCompanyMemberIds ?? []
    ).map((id) => id.toString()),
  };
};

// V6 F04 + V10 Slice 08/F11: Replace Primary Recruiter. Only Company Manager
// may promote a current Supporting. Normal flow remains effectively PUBLISHED;
// persisted Platform User ineligibility opens recovery on the V6 unfinished
// Job set and requires the outgoing Primary to leave. TX-01 atomic mutation;
// TX-02 coordinates target CompanyMember/User/Company eligibility.
const replacePrimaryRecruiter = async ({
  managerUser,
  jobId,
  clientCompanyId,
  newPrimaryCompanyMemberId,
  keepOldPrimaryAsSupporting,
} = {}) => {
  if (
    keepOldPrimaryAsSupporting === undefined ||
    keepOldPrimaryAsSupporting === null
  ) {
    throw new AppError(
      400,
      "keepOldPrimaryAsSupporting is required — Company Manager must choose the outcome of the current Primary Recruiter",
      {
        field: "keepOldPrimaryAsSupporting",
      },
    );
  }

  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", { field: "jobId" });
  }

  if (!mongoose.Types.ObjectId.isValid(newPrimaryCompanyMemberId)) {
    throw new AppError(400, "Invalid new Primary Recruiter CompanyMember id", {
      field: "newPrimaryCompanyMemberId",
    });
  }

  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", { field: "jobId" });
  }

  const isPlatformRecovery = await isPlatformIneligibleRecruiterRecovery({
    companyId: context.companyId,
    recruiterCompanyMemberId: job.primaryRecruiterCompanyMemberId,
  });

  // BR-19 / BR-12 / BR-13: early checks before transaction.
  assertCompanyManagerPrimaryReassignmentAuthority({
    job,
    companyRole: context.companyRole,
    tenantCompanyId: context.companyId,
    allowUnfinishedPlatformRecovery: isPlatformRecovery,
  });

  if (isPlatformRecovery && keepOldPrimaryAsSupporting) {
    throw new AppError(
      409,
      "Platform-ineligible Primary must leave the active Recruitment Team during recovery",
      { field: "keepOldPrimaryAsSupporting" },
    );
  }

  // BR-20: new Primary must currently be Supporting of this Job.
  const newPrimaryIdStr = newPrimaryCompanyMemberId.toString();
  const isCurrentSupporting = (
    job.supportingRecruiterCompanyMemberIds ?? []
  ).some((id) => id.toString() === newPrimaryIdStr);

  if (!isCurrentSupporting) {
    throw new AppError(
      409,
      "New Primary must be a current Supporting Recruiter of this Job",
      { field: "newPrimaryCompanyMemberId" },
    );
  }

  // BR-04: cannot promote current Primary to Primary again.
  if (job.primaryRecruiterCompanyMemberId.toString() === newPrimaryIdStr) {
    throw new AppError(409, "Recruiter is already the Primary of this Job", {
      field: "newPrimaryCompanyMemberId",
    });
  }

  const oldPrimaryId = job.primaryRecruiterCompanyMemberId;

  // V10 Slice 08 / BR-28: leaving the team requires Job-scoped automatic
  // Unassign (A → NONE) for Applications still assigned to the outgoing
  // Primary. PRIMARY→SUPPORTING keeps eligibility and does not Unassign.
  // Application lookup itself does not filter Job.status.
  if (!keepOldPrimaryAsSupporting) {
    const { automaticallyUnassignRecruiterApplicationsOnJobForTeamRemoval } =
      await import("./application.service.js");

    await automaticallyUnassignRecruiterApplicationsOnJobForTeamRemoval({
      jobId: job._id,
      outgoingCompanyMemberId: oldPrimaryId,
    });
  }

  const mutationId = new mongoose.Types.ObjectId();
  let notificationEvent;
  const session = await mongoose.startSession();
  let updatedJob;

  try {
    await session.withTransaction(async () => {
      // BR-08/BR-10: operational eligibility of new Primary within transaction.
      const targetMembership = await CompanyMember.findOne({
        _id: newPrimaryCompanyMemberId,
        companyId: context.companyId,
        role: COMPANY_MEMBER_ROLE.RECRUITER,
        status: COMPANY_MEMBER_STATUS.ACTIVE,
      }).session(session);

      if (!targetMembership) {
        throw new AppError(
          409,
          "New Primary Recruiter must be an active Recruiter of the Job Company",
          { field: "newPrimaryCompanyMemberId" },
        );
      }

      const targetUser = await User.findById(targetMembership.userId)
        .session(session)
        .select("status mustChangePassword");

      if (!targetUser) {
        throw new AppError(409, "New Primary Recruiter user is missing", {
          field: "newPrimaryCompanyMemberId",
        });
      }

      if (
        targetUser.status !== USER_STATUS.ACTIVE ||
        targetUser.mustChangePassword !== false
      ) {
        throw new AppError(
          409,
          "New Primary Recruiter is not eligible for active responsibility",
          { field: "newPrimaryCompanyMemberId" },
        );
      }

      const owningCompany =
        await acquireOperationalCompanyForAssigneeEligibilityTx({
          companyId: context.companyId,
          session,
        });

      if (!owningCompany) {
        throw new AppError(
          409,
          "Job Company is not available for active responsibility",
          { field: "companyId" },
        );
      }

      // TX-02: concurrency guard — lock membership row to prevent concurrent
      // LOCKED/TERMINATED from committing while we promote.
      const stillActiveMembership =
        await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
          recruiterCompanyMemberId: newPrimaryCompanyMemberId,
          companyId: context.companyId,
          session,
        });

      if (!stillActiveMembership) {
        throw new AppError(
          409,
          "New Primary Recruiter is no longer active during the operation",
          { field: "newPrimaryCompanyMemberId" },
        );
      }

      const stillActiveTargetUser =
        await acquireActiveUserForAssigneeEligibilityTx({
          userId: targetMembership.userId,
          session,
        });

      if (!stillActiveTargetUser) {
        throw new AppError(
          409,
          "New Primary Recruiter User is no longer active during the operation",
          { field: "newPrimaryCompanyMemberId" },
        );
      }

      if (!keepOldPrimaryAsSupporting) {
        // Serialize against concurrent assignment onto the outgoing Primary and
        // re-check Job-scoped Application responsibility before leave-team.
        const stillActiveOutgoing =
          await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
            recruiterCompanyMemberId: oldPrimaryId,
            companyId: context.companyId,
            session,
          });

        if (!stillActiveOutgoing) {
          throw new AppError(
            409,
            "Outgoing Primary Recruiter is no longer active during the operation",
            { field: "primaryRecruiterCompanyMemberId" },
          );
        }

        const { assertNoOutstandingRecruiterApplicationResponsibilityOnJob } =
          await import("./application.service.js");

        await assertNoOutstandingRecruiterApplicationResponsibilityOnJob({
          recruiterCompanyMemberId: oldPrimaryId,
          jobId: job._id,
          session,
        });
      }

      // TX-01 / BR-22: atomic replacement — set new Primary, remove new from
      // Supporting, and conditionally add old Primary to Supporting.
      // MongoDB does not allow $pull and $addToSet on the same field in one
      // update. When keeping old Primary as Supporting we use a two-step
      // approach within the same transaction: first swap Primary + pull new
      // from Supporting, then addToSet old Primary.
      const teamMutationEligibility = isPlatformRecovery
        ? JOB_STILL_UNFINISHED_AT_FORCED_MUTATION
        : {
            status: JOB_STATUS.PUBLISHED,
            ...APPLICATION_DEADLINE_STILL_FUTURE_AT_MUTATION,
          };

      updatedJob = await Job.findOneAndUpdate(
        {
          _id: job._id,
          companyId: context.companyId,
          ...teamMutationEligibility,
          primaryRecruiterCompanyMemberId: oldPrimaryId,
          supportingRecruiterCompanyMemberIds: newPrimaryCompanyMemberId,
        },
        {
          $set: {
            primaryRecruiterCompanyMemberId: newPrimaryCompanyMemberId,
          },
          $pull: {
            supportingRecruiterCompanyMemberIds: newPrimaryCompanyMemberId,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
          session,
        },
      );

      if (!updatedJob) {
        throw new AppError(
          409,
          "Primary can only be replaced while the Job is effectively PUBLISHED and the new Primary is still Supporting",
          { field: "status" },
        );
      }

      if (keepOldPrimaryAsSupporting) {
        updatedJob = await Job.findOneAndUpdate(
          {
            _id: job._id,
            primaryRecruiterCompanyMemberId: newPrimaryCompanyMemberId,
            supportingRecruiterCompanyMemberIds: { $ne: oldPrimaryId },
          },
          {
            $addToSet: {
              supportingRecruiterCompanyMemberIds: oldPrimaryId,
            },
          },
          {
            returnDocument: "after",
            runValidators: true,
            session,
          },
        );
      }
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-team:${mutationId}`,
        type: NOTIFICATION_TYPE.JOB_TEAM_CHANGED,
        companyId: updatedJob.companyId,
        jobId: updatedJob._id,
        actorUserId: managerUser._id,
        content: `Người phụ trách chính đã được thay đổi cho Job “${updatedJob.title}”. Kiểm tra đội tuyển dụng và các hồ sơ cần phân công.`,
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);

  if (!keepOldPrimaryAsSupporting) {
    await materializePendingJobInvitationsAfterSourceBestEffort({
      filter: {
        jobId: updatedJob._id,
        sentByRecruiterCompanyMemberId: oldPrimaryId,
      },
    });
  }

  return {
    jobId: updatedJob._id.toString(),
    primaryRecruiterCompanyMemberId:
      updatedJob.primaryRecruiterCompanyMemberId.toString(),
    supportingRecruiterCompanyMemberIds: (
      updatedJob.supportingRecruiterCompanyMemberIds ?? []
    ).map((id) => id.toString()),
  };
};

const listInternalJobs = async ({ actorUser, clientCompanyId, options = {} } = {}) => {
  const context = await resolveCompanyStaffBusinessContext({
    user: actorUser,
    clientCompanyId,
  });

  const filter = buildInternalJobVisibilityFilter({
    companyId: context.companyId,
    companyRole: context.companyRole,
    membershipId: context.membership._id,
    scope: options.scope,
  });

  if (options.status) filter.$and = [{ status: options.status }];
  if (options.q) filter.title = { $regex: escapeRegex(options.q), $options: "i" };
  const query = Job.find(filter).sort(options.sort ?? { createdAt: 1, _id: 1 });

  if (options.scope === undefined && !options.paginated) {
    return { jobs: (await query).map(toPublicJob) };
  }

  const { page = 1, limit = 20 } = options;
  const [jobs, total] = await Promise.all([
    query.skip((page - 1) * limit).limit(limit),
    Job.countDocuments(filter),
  ]);

  return {
    jobs: jobs.map(toPublicJob),
    pagination: paginationMetadata({ page, limit }, total),
  };
};

// Returns the authorized Job document used by `getInternalJob`. Lossless
// consumers can also request the persisted source, scoped at its own read
// boundary to this same business context and internal visibility policy.
const loadInternalJob = async (
  { actorUser, jobId, clientCompanyId } = {},
  { includePersistedSource = false } = {},
) => {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new AppError(400, "Invalid Job id", {
      field: "jobId",
    });
  }

  const context = await resolveCompanyStaffBusinessContext({
    user: actorUser,
    clientCompanyId,
  });

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", {
      field: "jobId",
    });
  }

  // BR-38: Job id alone does not authorize cross-tenant access.
  assertSameCompanyTenant({
    resourceCompanyId: job.companyId,
    tenantCompanyId: context.companyId,
  });

  assertJobInternallyVisible({
    job,
    companyRole: context.companyRole,
    membershipId: context.membership._id,
  });

  if (includePersistedSource) {
    const persistedJob = await Job.findOne({
      _id: job._id,
      ...buildInternalJobVisibilityFilter({
        companyId: context.companyId,
        companyRole: context.companyRole,
        membershipId: context.membership._id,
        includeSupporting: true,
      }),
    }).lean();

    if (!persistedJob) {
      // Reuse domain errors (404 deleted, 403 tenant/visibility loss). This
      // diagnostic read must never become a replacement normalization source.
      await loadInternalJob({ actorUser, jobId, clientCompanyId });
      // Fail closed even if visibility was restored after the raw query missed.
      throw new AppError(403, "Job is not visible to the current actor", {
        field: "jobId",
      });
    }

    return { job, persistedJob };
  }

  return job;
};

const getInternalJob = async (input) => {
  return toPublicJob(await loadInternalJob(input));
};

const buildUnfinishedJobFilter = (extraFilter, now = new Date()) => {
  return {
    ...extraFilter,
    status: { $in: OUTSTANDING_PRIMARY_JOB_STATUSES },
    $nor: [
      {
        status: JOB_STATUS.PUBLISHED,
        applicationDeadline: { $ne: null, $lte: now },
      },
    ],
  };
};

const findAllUnfinishedJobsAsPrimary = async ({
  companyId,
  primaryRecruiterCompanyMemberId,
  now = new Date(),
}) => {
  return Job.find(
    buildUnfinishedJobFilter(
      { companyId, primaryRecruiterCompanyMemberId },
      now,
    ),
  )
    .select("_id status title applicationDeadline primaryRecruiterCompanyMemberId supportingRecruiterCompanyMemberIds companyId")
    .lean();
};

const listJobsNeedingPrimaryRecovery = async ({ managerUser }) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({ user: managerUser });
  const members = await CompanyMember.find({
    companyId: context.companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
  }).select("_id userId").lean();
  if (members.length === 0) return { jobs: [] };
  const users = await User.find({
    _id: { $in: members.map((member) => member.userId) },
    status: { $in: [USER_STATUS.LOCKED, USER_STATUS.TERMINATED] },
  }).select("_id fullName status").lean();
  const userById = new Map(users.map((user) => [String(user._id), user]));
  const ineligibleMembers = members.filter((member) => userById.has(String(member.userId)));
  if (ineligibleMembers.length === 0) return { jobs: [] };
  const jobs = await Job.find(buildUnfinishedJobFilter({
    companyId: context.companyId,
    primaryRecruiterCompanyMemberId: { $in: ineligibleMembers.map((member) => member._id) },
  })).select("_id title status applicationDeadline primaryRecruiterCompanyMemberId")
    .sort({ createdAt: -1, _id: -1 }).lean();
  const memberById = new Map(ineligibleMembers.map((member) => [String(member._id), member]));
  return { jobs: jobs.map((job) => {
    const member = memberById.get(String(job.primaryRecruiterCompanyMemberId));
    const user = userById.get(String(member.userId));
    return {
      id: String(job._id),
      title: job.status === JOB_STATUS.DRAFT ? null : job.title,
      status: job.status,
      applicationDeadline: job.applicationDeadline ?? null,
      primaryRecruiter: {
        userId: String(user._id),
        companyMemberId: String(member._id),
        fullName: user.fullName,
        userStatus: user.status,
      },
    };
  }) };
};

const findAllUnfinishedJobsAsSupporting = async ({
  companyId,
  supportingRecruiterCompanyMemberId,
  now = new Date(),
}) => {
  return Job.find(
    buildUnfinishedJobFilter(
      { companyId, supportingRecruiterCompanyMemberIds: supportingRecruiterCompanyMemberId },
      now,
    ),
  )
    .select("_id status applicationDeadline primaryRecruiterCompanyMemberId supportingRecruiterCompanyMemberIds companyId")
    .lean();
};

const assertReplacementOperationalEligibility = async ({
  replacementCompanyMemberId,
  companyId,
  session,
}) => {
  const membership = await CompanyMember.findOne({
    _id: replacementCompanyMemberId,
    companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
    status: COMPANY_MEMBER_STATUS.ACTIVE,
  }).session(session);

  if (!membership) {
    throw new AppError(
      409,
      "Replacement Recruiter must be an active Recruiter of the Job Company",
      { field: "replacementCompanyMemberId" },
    );
  }

  const user = await User.findById(membership.userId)
    .session(session)
    .select("status mustChangePassword");

  if (!user) {
    throw new AppError(409, "Replacement Recruiter user is missing", {
      field: "replacementCompanyMemberId",
    });
  }

  if (user.status !== USER_STATUS.ACTIVE || user.mustChangePassword !== false) {
    throw new AppError(
      409,
      "Replacement Recruiter is not eligible for active responsibility",
      { field: "replacementCompanyMemberId" },
    );
  }

  const owningCompany = await Company.findById(companyId)
    .session(session)
    .select("approvalStatus operationalStatus");

  if (
    !owningCompany ||
    owningCompany.approvalStatus !== COMPANY_APPROVAL_STATUS.APPROVED ||
    owningCompany.operationalStatus !== COMPANY_OPERATIONAL_STATUS.ACTIVE
  ) {
    throw new AppError(
      409,
      "Job Company is not available for active responsibility",
      { field: "companyId" },
    );
  }

  return { membership, user };
};

const executeForcedPrimaryTransfer = async ({
  jobId,
  actorUserId = null,
  companyId,
  oldPrimaryCompanyMemberId,
  replacementCompanyMemberId,
}) => {
  if (!mongoose.Types.ObjectId.isValid(replacementCompanyMemberId)) {
    throw new AppError(400, "Invalid replacement CompanyMember id", {
      field: "replacementCompanyMemberId",
    });
  }

  const oldPrimaryIdStr = oldPrimaryCompanyMemberId.toString();
  const replacementIdStr = replacementCompanyMemberId.toString();

  if (oldPrimaryIdStr === replacementIdStr) {
    throw new AppError(
      409,
      "Replacement cannot be the Recruiter being locked",
      { field: "replacementCompanyMemberId" },
    );
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", { field: "jobId" });
  }

  if (job.companyId.toString() !== companyId.toString()) {
    throw new AppError(403, "Job does not belong to the expected Company", {
      field: "companyId",
    });
  }

  if (job.primaryRecruiterCompanyMemberId.toString() !== oldPrimaryIdStr) {
    throw new AppError(409, "Recruiter is no longer Primary of this Job", {
      field: "primaryRecruiterCompanyMemberId",
    });
  }

  const mutationId = new mongoose.Types.ObjectId();
  let notificationEvent;
  const session = await mongoose.startSession();
  let updatedJob;

  try {
    await session.withTransaction(async () => {
      const { membership: replacementMembership } =
        await assertReplacementOperationalEligibility({
          replacementCompanyMemberId,
          companyId,
          session,
        });

      // F11 / BR-49 / TX-02: Company → Membership → User at forced Primary
      // transfer commit (same order as replacePrimaryRecruiter / H3).
      const owningCompany =
        await acquireOperationalCompanyForAssigneeEligibilityTx({
          companyId,
          session,
        });

      if (!owningCompany) {
        throw new AppError(
          409,
          "Job Company is not available for active responsibility",
          { field: "companyId" },
        );
      }

      // TX-02: concurrency guard — lock replacement membership to prevent
      // concurrent LOCKED/TERMINATED from committing.
      const stillActive =
        await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
          recruiterCompanyMemberId: replacementCompanyMemberId,
          companyId,
          session,
        });

      if (!stillActive) {
        throw new AppError(
          409,
          "Replacement Recruiter is no longer active during the operation",
          { field: "replacementCompanyMemberId" },
        );
      }

      const stillActiveReplacementUser =
        await acquireActiveUserForAssigneeEligibilityTx({
          userId: replacementMembership.userId,
          session,
        });

      if (!stillActiveReplacementUser) {
        throw new AppError(
          409,
          "Replacement Recruiter User is no longer active during the operation",
          { field: "replacementCompanyMemberId" },
        );
      }

      // TX-01 / Data Contract 8.7: single atomic mutation regardless of whether
      // replacement was NONE or Supporting at pre-read time. Pull at mutation
      // time ensures concurrent add-Supporting cannot leave Primary ∈ Supporting.
      // BR-24/BR-30: unfinished predicate is decided at this write boundary.
      updatedJob = await Job.findOneAndUpdate(
        {
          _id: job._id,
          companyId,
          primaryRecruiterCompanyMemberId: oldPrimaryCompanyMemberId,
          ...JOB_STILL_UNFINISHED_AT_FORCED_MUTATION,
        },
        {
          $set: {
            primaryRecruiterCompanyMemberId: replacementCompanyMemberId,
          },
          $pullAll: {
            supportingRecruiterCompanyMemberIds: [
              replacementCompanyMemberId,
              oldPrimaryCompanyMemberId,
            ],
          },
        },
        { returnDocument: "after", runValidators: true, session },
      );

      if (!updatedJob) {
        const currentJob = await Job.findById(job._id).session(session);

        // Job finished between discovery and mutation — preserve historical
        // team. Lock/terminate final guard re-evaluates current unfinished set.
        if (currentJob && !isJobUnfinishedForForcedTransfer(currentJob)) {
          updatedJob = currentJob;
          return;
        }

        throw new AppError(
          409,
          "Forced Primary transfer failed — Job state changed concurrently",
          { field: "jobId" },
        );
      }
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-team:${mutationId}`,
        type: NOTIFICATION_TYPE.JOB_TEAM_CHANGED,
        companyId: updatedJob.companyId,
        jobId: updatedJob._id,
        actorUserId: actorUserId,
        recruiterUserId:
          updatedJob.status === JOB_STATUS.DRAFT
            ? (
                await CompanyMember.findOne({
                  _id: oldPrimaryCompanyMemberId,
                  companyId,
                })
                  .select("userId")
                  .session(session)
              )?.userId
            : null,
        content: `Đã bàn giao trách nhiệm phụ trách chính của Job ${updatedJob._id}. Kiểm tra trách nhiệm của đội tuyển dụng.`,
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);

  await materializePendingJobInvitationsAfterSourceBestEffort({
    filter: {
      jobId: updatedJob._id,
      sentByRecruiterCompanyMemberId: oldPrimaryCompanyMemberId,
    },
  });

  return {
    jobId: updatedJob._id.toString(),
    primaryRecruiterCompanyMemberId:
      updatedJob.primaryRecruiterCompanyMemberId.toString(),
    supportingRecruiterCompanyMemberIds: (
      updatedJob.supportingRecruiterCompanyMemberIds ?? []
    ).map((id) => id.toString()),
  };
};

const executeForcedSupportingRemoval = async ({
  jobId,
  actorUserId = null,
  companyId,
  supportingCompanyMemberId,
}) => {
  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(404, "Job not found", { field: "jobId" });
  }

  if (job.companyId.toString() !== companyId.toString()) {
    throw new AppError(403, "Job does not belong to the expected Company", {
      field: "companyId",
    });
  }

  const idStr = supportingCompanyMemberId.toString();

  if (
    !(job.supportingRecruiterCompanyMemberIds ?? []).some(
      (id) => id.toString() === idStr,
    )
  ) {
    return {
      jobId: job._id.toString(),
      alreadyRemoved: true,
    };
  }

  // BR-24/BR-30: unfinished predicate at mutation boundary. Finished Jobs keep
  // historical Supporting references; lock/terminate re-evaluates afterwards.
  const mutationId = new mongoose.Types.ObjectId();
  const session = await mongoose.startSession();
  let updatedJob, notificationEvent;
  try {
    await session.withTransaction(async () => {
      updatedJob = await Job.findOneAndUpdate(
        {
          _id: job._id,
          companyId,
          supportingRecruiterCompanyMemberIds: supportingCompanyMemberId,
          ...JOB_STILL_UNFINISHED_AT_FORCED_MUTATION,
        },
        {
          $pull: {
            supportingRecruiterCompanyMemberIds: supportingCompanyMemberId,
          },
        },
        { returnDocument: "after", runValidators: true, session },
      );

      if (updatedJob)
        notificationEvent = await createCompanyManagerNotificationEvent({
          eventKey: `cm-team:${mutationId}`,
          type: NOTIFICATION_TYPE.JOB_TEAM_CHANGED,
          companyId,
          jobId: updatedJob._id,
          actorUserId,
          recruiterUserId:
            updatedJob.status === JOB_STATUS.DRAFT
              ? (
                  await CompanyMember.findOne({
                    _id: supportingCompanyMemberId,
                    companyId,
                  })
                    .select("userId")
                    .session(session)
                )?.userId
              : null,
          content: `Đã bàn giao trách nhiệm hỗ trợ của Job ${updatedJob._id}.`,
          session,
        });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);

  if (!updatedJob) {
    return {
      jobId: job._id.toString(),
      alreadyRemoved: true,
    };
  }

  await materializePendingJobInvitationsAfterSourceBestEffort({
    filter: {
      jobId: updatedJob._id,
      sentByRecruiterCompanyMemberId: supportingCompanyMemberId,
    },
  });

  return {
    jobId: updatedJob._id.toString(),
    primaryRecruiterCompanyMemberId:
      updatedJob.primaryRecruiterCompanyMemberId.toString(),
    supportingRecruiterCompanyMemberIds: (
      updatedJob.supportingRecruiterCompanyMemberIds ?? []
    ).map((id) => id.toString()),
  };
};

export {
  listJobRecruiterOptions,
  acquireActiveCompanyStaffMembershipForBusinessAccessTx,
  acquireActiveRecruiterMembershipForTeamResponsibilityTx,
  acquireActiveUserForAssigneeEligibilityTx,
  acquireJobCurrentPrimaryForAssignmentManagementTx,
  acquireJobTeamMembershipForAssigneeEligibilityTx,
  acquireOperationalCompanyForAssigneeEligibilityTx,
  approveAndPublishJob,
  addSupportingRecruiter,
  executeForcedPrimaryTransfer,
  executeForcedSupportingRemoval,
  findAllUnfinishedJobsAsPrimary,
  listJobsNeedingPrimaryRecovery,
  findAllUnfinishedJobsAsSupporting,
  getJobRecruitmentTeam,
  assertCompanyManagerJobApprovalAuthority,
  assertCompanyManagerPrimaryReassignmentAuthority,
  assertJobInternallyVisible,
  assertJobPrimaryRecruiterValidForLifecycle,
  assertJobReadyForApprovalLifecycle,
  assertManualCloseJobAuthority,
  assertNoOutstandingPrimaryResponsibility,
  assertNoOutstandingRecruiterTeamResponsibility,
  assertPrePublicationDeleteAuthority,
  assertRecruiterMembershipValidForJobPrimary,
  buildInternalJobVisibilityFilter,
  closePublishedJob,
  createDraftJob,
  deletePrePublicationJob,
  expirePublishedJobIfDue,
  findOutstandingPrimaryResponsibility,
  findOutstandingSupportingResponsibility,
  findCandidateSearchEligibilityProofJob,
  getInternalJob,
  getJobApplicationDeadline,
  hasJobApplicationDeadlinePassed,
  isJobEffectivelyPublished,
  isJobInternallyVisible,
  isJobPubliclyEligible,
  isOwningCompanyActiveForPublicEligibility,
  listInternalJobs,
  loadInternalJob,
  reassignPrimaryRecruiter,
  rejectPendingJob,
  removeSupportingRecruiter,
  replacePrimaryRecruiter,
  resolveEffectiveJobStatus,
  resolveJobDiscoveryVisibility,
  submitDraftJob,
  toPublicJob,
  toPublicJobLocation,
  toPublicJobSalary,
  updateDraftJob,
  assertRecruiterCandidateSearchJobMembership,
};
