import JOB_STATUS from "../constants/job-status.js";
import APPLICATION_STATUS from "../constants/application-status.js";
import Job from "../models/job.model.js";
import Application from "../models/application.model.js";
import mongoose from "mongoose";

import AUTH_TOKEN_TYPE from "../constants/auth-token-type.js";
import COMPANY_APPROVAL_STATUS from "../constants/company-approval-status.js";
import COMPANY_MEMBER_ROLE from "../constants/company-member-role.js";
import COMPANY_OPERATIONAL_STATUS from "../constants/company-operational-status.js";
import USER_ROLE from "../constants/user-role.js";
import USER_STATUS from "../constants/user-status.js";
import config from "../config/index.js";
import AuthSession from "../models/auth-session.model.js";
import AuthToken from "../models/auth-token.model.js";
import Company from "../models/company.model.js";
import CompanyMember from "../models/company-member.model.js";
import User from "../models/user.model.js";
import NOTIFICATION_TYPE from "../constants/notification-type.js";
import { findAllUnfinishedJobsAsPrimary } from "./job.service.js";
import { createCompanyManagerNotificationEvent, materializeNotificationEventBestEffort } from "./notification.service.js";
import sendMail from "./mail.service.js";
import {
  findCompanyManagerMembership,
  toPublicCompany,
} from "./company.service.js";
import { paginationMetadata } from "../utils/list-query.js";
import { escapeRegex } from "../utils/escape-regex.js";
import AppError from "../utils/app-error.js";
import buildCompanyApprovalConfirmationEmail from "../utils/company-approval-confirmation-email.js";
import { generateAuthToken, hashAuthToken } from "../utils/hash-auth-token.js";


const toPublicUser = (user) => {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

const toPublicManagerSummary = (user) => {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
  };
};

const toPublicReviewSnapshot = (reviewSnapshot) => {
  if (!reviewSnapshot) {
    return null;
  }

  return {
    name: reviewSnapshot.name,
    logoUrl: reviewSnapshot.logoUrl,
    bannerUrl: reviewSnapshot.bannerUrl,
    website: reviewSnapshot.website,
    address: reviewSnapshot.address,
    description: reviewSnapshot.description,
    descriptionHtml: reviewSnapshot.descriptionHtml ?? null,
    contactInfo: reviewSnapshot.contactInfo,
    businessRegistrationNumber: reviewSnapshot.businessRegistrationNumber,
  };
};

const isSubmittedCompanyRegistration = (company) => {
  return (
    company.approvalStatus !== COMPANY_APPROVAL_STATUS.NOT_SUBMITTED &&
    company.reviewSnapshot != null &&
    company.submittedAt != null
  );
};

const PENDING_INACTIVE_SUBMITTED_FILTER = {
  approvalStatus: COMPANY_APPROVAL_STATUS.PENDING,
  operationalStatus: COMPANY_OPERATIONAL_STATUS.INACTIVE,
  reviewSnapshot: { $ne: null },
  submittedAt: { $ne: null },
};

const assertApproveRejectManagerSourceState = (manager) => {
  if (manager.role !== USER_ROLE.COMPANY_STAFF) {
    throw new AppError(
      409,
      "Company Manager for submitted registration must have role COMPANY_STAFF",
      {
        field: "role",
      },
    );
  }

  if (manager.status !== USER_STATUS.PENDING_ACTIVATION) {
    throw new AppError(
      409,
      "Company Manager must be PENDING_ACTIVATION to approve or reject Company",
      {
        field: "status",
      },
    );
  }
};

const assertTerminateManagerSourceState = (manager) => {
  if (manager.role !== USER_ROLE.COMPANY_STAFF) {
    throw new AppError(
      409,
      "Company Manager for Company must have role COMPANY_STAFF",
      {
        field: "role",
      },
    );
  }

  if (manager.status !== USER_STATUS.ACTIVE) {
    throw new AppError(
      409,
      "Company Manager must be ACTIVE to terminate Company",
      {
        field: "status",
      },
    );
  }
};

const loadManagerForCompany = async ({ companyId, session } = {}) => {
  const membership = await findCompanyManagerMembership({
    companyId,
    session,
  });

  if (!membership) {
    return null;
  }

  let query = User.findById(membership.userId);

  if (session) {
    query = query.session(session);
  }

  return query;
};

const loadManagersByCompanyIds = async (companyIds) => {
  const memberships = await CompanyMember.find({
    companyId: { $in: companyIds },
    role: COMPANY_MEMBER_ROLE.COMPANY_MANAGER,
  });

  const managers = await User.find({
    _id: { $in: memberships.map((membership) => membership.userId) },
  });

  const managersById = new Map(
    managers.map((manager) => [manager._id.toString(), manager]),
  );

  return new Map(
    memberships.map((membership) => [
      membership.companyId.toString(),
      managersById.get(membership.userId.toString()),
    ]),
  );
};

const toCompanyRegistrationSummary = (company, manager) => {
  return {
    id: company._id.toString(),
    approvalStatus: company.approvalStatus,
    operationalStatus: company.operationalStatus,
    submittedAt: company.submittedAt,
    companyName: company.reviewSnapshot.name,
    businessRegistrationNumber:
      company.reviewSnapshot.businessRegistrationNumber,
    manager: toPublicManagerSummary(manager),
  };
};

const toCompanyRegistrationDetail = (company, manager) => {
  return {
    id: company._id.toString(),
    approvalStatus: company.approvalStatus,
    operationalStatus: company.operationalStatus,
    submittedAt: company.submittedAt,
    reviewedByUserId: company.reviewedByUserId
      ? company.reviewedByUserId.toString()
      : null,
    reviewedAt: company.reviewedAt,
    activatedAt: company.activatedAt,
    manager: toPublicManagerSummary(manager),
    reviewSnapshot: toPublicReviewSnapshot(company.reviewSnapshot),
  };
};

const SUBMITTED_REGISTRATION_FILTER = {
  approvalStatus: { $ne: COMPANY_APPROVAL_STATUS.NOT_SUBMITTED },
  reviewSnapshot: { $ne: null },
  submittedAt: { $ne: null },
};

const buildCompanyRegistrationFilter = async (options) => {
  const filter = {
    ...SUBMITTED_REGISTRATION_FILTER,
  };
  applyCompanyFilters(filter, options, "reviewSnapshot.");
  if (options.q) {
    const regex = { $regex: escapeRegex(options.q), $options: "i" };
    const users = await User.find({
      role: USER_ROLE.COMPANY_STAFF,
      $or: [{ fullName: regex }, { email: regex }],
    }).select("_id").lean();
    const memberships = await CompanyMember.find({
      role: COMPANY_MEMBER_ROLE.COMPANY_MANAGER,
      userId: { $in: users.map((user) => user._id) },
    }).select("companyId").lean();
    filter.$or.push({ _id: { $in: memberships.map((member) => member.companyId) } });
  }
  return filter;
};

const listCompanyRegistrations = async (options) => {
  const filter = await buildCompanyRegistrationFilter(options);
  const [companies, total] = await Promise.all([
    Company.find(filter).sort(options.sort).skip(options.skip).limit(options.limit),
    Company.countDocuments(filter),
  ]);
  const managers = await loadManagersByCompanyIds(companies.map((company) => company._id));
  return { companyRegistrations: companies.map((company) => {
    const manager = managers.get(company._id.toString());
    if (!manager) throw new AppError(500, "Company Manager for submitted registration is missing");
    return toCompanyRegistrationSummary(company, manager);
  }), pagination: paginationMetadata(options, total) };
};

const getCompanyRegistrationSummary = async () => {
  const rows = await Company.aggregate([
    { $match: SUBMITTED_REGISTRATION_FILTER },
    { $group: {
      _id: { approvalStatus: "$approvalStatus", operationalStatus: "$operationalStatus" },
      count: { $sum: 1 },
    } },
  ]);
  const counts = new Map(rows.map((row) => [
    `${row._id.approvalStatus}:${row._id.operationalStatus}`, row.count,
  ]));
  const count = (approval, operational) => counts.get(`${approval}:${operational}`) ?? 0;
  return {
    total: rows.reduce((total, row) => total + row.count, 0),
    pending: count(COMPANY_APPROVAL_STATUS.PENDING, COMPANY_OPERATIONAL_STATUS.INACTIVE),
    awaitingConfirmation: count(COMPANY_APPROVAL_STATUS.APPROVED, COMPANY_OPERATIONAL_STATUS.INACTIVE),
    active: count(COMPANY_APPROVAL_STATUS.APPROVED, COMPANY_OPERATIONAL_STATUS.ACTIVE),
    rejected: count(COMPANY_APPROVAL_STATUS.REJECTED, COMPANY_OPERATIONAL_STATUS.INACTIVE),
    locked: count(COMPANY_APPROVAL_STATUS.APPROVED, COMPANY_OPERATIONAL_STATUS.LOCKED),
  };
};

const getCompanyRegistration = async ({ companyId }) => {
  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    throw new AppError(400, "Invalid company id", {
      field: "companyId",
    });
  }

  const company = await Company.findById(companyId);

  if (!company || !isSubmittedCompanyRegistration(company)) {
    throw new AppError(404, "Company registration not found", {
      field: "companyId",
    });
  }

  const manager = await loadManagerForCompany({ companyId: company._id });

  if (!manager) {
    throw new AppError(
      500,
      "Company Manager for submitted registration is missing",
    );
  }

  return toCompanyRegistrationDetail(company, manager);
};

const rejectCompanyRegistration = async ({ companyId, actorUserId }) => {
  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    throw new AppError(400, "Invalid company id", {
      field: "companyId",
    });
  }

  const pendingCompany = await Company.findOne({
    _id: companyId,
    ...PENDING_INACTIVE_SUBMITTED_FILTER,
  });

  if (!pendingCompany) {
    const existingCompany = await Company.findById(companyId);

    if (!existingCompany) {
      throw new AppError(404, "Company registration not found", {
        field: "companyId",
      });
    }

    throw new AppError(
      409,
      "Only PENDING and INACTIVE submitted Companies can be rejected",
      {
        field: "approvalStatus",
      },
    );
  }

  const manager = await loadManagerForCompany({
    companyId: pendingCompany._id,
  });

  if (!manager) {
    throw new AppError(
      500,
      "Company Manager for submitted registration is missing",
    );
  }

  assertApproveRejectManagerSourceState(manager);

  const company = await Company.findOneAndUpdate(
    {
      _id: companyId,
      ...PENDING_INACTIVE_SUBMITTED_FILTER,
    },
    {
      $set: {
        approvalStatus: COMPANY_APPROVAL_STATUS.REJECTED,
        operationalStatus: COMPANY_OPERATIONAL_STATUS.INACTIVE,
        reviewedByUserId: actorUserId,
        reviewedAt: new Date(),
        activatedAt: null,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!company) {
    throw new AppError(
      409,
      "Only PENDING and INACTIVE submitted Companies can be rejected",
      {
        field: "approvalStatus",
      },
    );
  }

  return toCompanyRegistrationDetail(company, manager);
};

const approveCompanyRegistration = async ({ companyId, actorUserId }) => {
  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    throw new AppError(400, "Invalid company id", {
      field: "companyId",
    });
  }

  const session = await mongoose.startSession();
  let company;
  let manager;
  let rawToken;

  try {
    await session.withTransaction(async () => {
      company = await Company.findOneAndUpdate(
        {
          _id: companyId,
          ...PENDING_INACTIVE_SUBMITTED_FILTER,
        },
        {
          $set: {
            approvalStatus: COMPANY_APPROVAL_STATUS.APPROVED,
            operationalStatus: COMPANY_OPERATIONAL_STATUS.INACTIVE,
            reviewedByUserId: actorUserId,
            reviewedAt: new Date(),
            activatedAt: null,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
          session,
        },
      );

      if (!company) {
        const existingCompany = await Company.findById(companyId).session(
          session,
        );

        if (!existingCompany) {
          throw new AppError(404, "Company registration not found", {
            field: "companyId",
          });
        }

        throw new AppError(
          409,
          "Only PENDING and INACTIVE submitted Companies can be approved",
          {
            field: "approvalStatus",
          },
        );
      }

      manager = await loadManagerForCompany({
        companyId: company._id,
        session,
      });

      if (!manager) {
        throw new AppError(
          500,
          "Company Manager for submitted registration is missing",
        );
      }

      assertApproveRejectManagerSourceState(manager);

      rawToken = generateAuthToken();
      const tokenHash = hashAuthToken(rawToken);
      const expiresAt = new Date(
        Date.now() + config.authToken.companyApprovalConfirmationExpiresInMs,
      );

      await AuthToken.create(
        [
          {
            userId: manager._id,
            type: AUTH_TOKEN_TYPE.COMPANY_APPROVAL_CONFIRMATION,
            tokenHash,
            expiresAt,
          },
        ],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  const { subject, text, html } = buildCompanyApprovalConfirmationEmail({
    fullName: manager.fullName,
    companyName: company.reviewSnapshot.name,
    rawToken,
  });

  try {
    await sendMail({
      to: manager.email,
      subject,
      text,
      html,
    });
  } catch {
    // TX-02 already committed APPROVED+INACTIVE with confirmation capability.
    // Do not compensate with separate writes that can break that invariant or
    // invent a non-canonical APPROVED → PENDING reverse transition.
    throw new AppError(
      503,
      "Unable to send approval confirmation email. Please try again later.",
    );
  }

  return toCompanyRegistrationDetail(company, manager);
};

const VALID_COMPANY_MANAGER_LIFECYCLES = new Set([
  `${USER_STATUS.PENDING_ACTIVATION}:${COMPANY_APPROVAL_STATUS.NOT_SUBMITTED}:${COMPANY_OPERATIONAL_STATUS.INACTIVE}`,
  `${USER_STATUS.PENDING_ACTIVATION}:${COMPANY_APPROVAL_STATUS.PENDING}:${COMPANY_OPERATIONAL_STATUS.INACTIVE}`,
  `${USER_STATUS.PENDING_ACTIVATION}:${COMPANY_APPROVAL_STATUS.REJECTED}:${COMPANY_OPERATIONAL_STATUS.INACTIVE}`,
  `${USER_STATUS.PENDING_ACTIVATION}:${COMPANY_APPROVAL_STATUS.APPROVED}:${COMPANY_OPERATIONAL_STATUS.INACTIVE}`,
  `${USER_STATUS.ACTIVE}:${COMPANY_APPROVAL_STATUS.APPROVED}:${COMPANY_OPERATIONAL_STATUS.ACTIVE}`,
  `${USER_STATUS.TERMINATED}:${COMPANY_APPROVAL_STATUS.APPROVED}:${COMPANY_OPERATIONAL_STATUS.LOCKED}`,
]);

const assertAccountStatusPreservesCompanyLifecycle = async ({
  targetUser,
  nextStatus,
}) => {
  if (targetUser.role !== USER_ROLE.COMPANY_STAFF) {
    return;
  }

  const membership = await findCompanyManagerMembership({
    userId: targetUser._id,
  });

  if (!membership) {
    return;
  }

  const company = await Company.findById(membership.companyId);

  if (!company) {
    return;
  }

  const lifecycleKey = `${nextStatus}:${company.approvalStatus}:${company.operationalStatus}`;

  if (VALID_COMPANY_MANAGER_LIFECYCLES.has(lifecycleKey)) {
    return;
  }

  throw new AppError(
    409,
    "Company Manager account status cannot be changed through this operation while it would break Company lifecycle; use Company lock instead",
    {
      field: "userId",
    },
  );
};

// V10 Slice 09 / F11 / BR-08 / BR-48 / BR-52 / TX-05:
// After V1 User LOCK/TERMINATE commits, system consequence is automatic
// Unassign of current non-terminal Applications still assigned to the
// Recruiter named by persisted CompanyMember. Not Platform Admin assignment
// authority: no replacement, no Job-team mutation, no CompanyMember sync,
// no final-zero guard, no global Application transaction. Partial detach
// progress is kept; retry rereads current persisted responsibilities.
const automaticallyUnassignRecruiterApplicationsAfterPlatformUserEligibilityLoss =
  async ({ targetUser }) => {
    if (targetUser.role !== USER_ROLE.COMPANY_STAFF) {
      return;
    }

    const recruiterMembership = await CompanyMember.findOne({
      userId: targetUser._id,
      role: COMPANY_MEMBER_ROLE.RECRUITER,
    }).select("_id");

    if (!recruiterMembership) {
      return;
    }

    const { automaticallyUnassignCurrentResponsibilitiesOfRecruiter } =
      await import("./application.service.js");

    await automaticallyUnassignCurrentResponsibilitiesOfRecruiter({
      outgoingRecruiterCompanyMemberId: recruiterMembership._id,
    });
  };

const materializePendingJobInvitationsAfterUserSourceBestEffort = async ({
  userId,
} = {}) => {
  try {
    const { materializePendingJobInvitationsForUser } = await import(
      "./job-invitation.service.js"
    );
    await materializePendingJobInvitationsForUser({ userId });
  } catch {
    // Source lifecycle already committed; Invitation catch-up remains eventual.
  }
};

const materializePendingJobInvitationsAfterCompanySourceBestEffort = async ({
  companyId,
} = {}) => {
  try {
    const { materializePendingJobInvitationsForCompany } = await import(
      "./job-invitation.service.js"
    );
    await materializePendingJobInvitationsForCompany({ companyId });
  } catch {
    // Source lifecycle already committed; Invitation catch-up remains eventual.
  }
};

const commitAccountStatusAndPrimaryRecoveryNotice = async ({ targetUser, nextStatus, actorUserId }) => {
  const membership = targetUser.role === USER_ROLE.COMPANY_STAFF
    ? await CompanyMember.findOne({ userId: targetUser._id, role: COMPANY_MEMBER_ROLE.RECRUITER })
    : null;
  const primaryJobs = membership && targetUser.status === USER_STATUS.ACTIVE
    ? await findAllUnfinishedJobsAsPrimary({
      companyId: membership.companyId,
      primaryRecruiterCompanyMemberId: membership._id,
    })
    : [];
  if (primaryJobs.length === 0) {
    targetUser.status = nextStatus;
    await targetUser.save();
    return;
  }
  const session = await mongoose.startSession();
  let notificationEvent = null;
  try {
    await session.withTransaction(async () => {
      const result = await User.updateOne(
        { _id: targetUser._id, status: targetUser.status },
        { $set: { status: nextStatus } },
        { session },
      );
      if (result.modifiedCount !== 1) {
        throw new AppError(409, "Account status changed; refresh and retry", { field: "status" });
      }
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-primary-recovery:${targetUser._id}`,
        type: NOTIFICATION_TYPE.RECRUITER_PRIMARY_RECOVERY_REQUIRED,
        companyId: membership.companyId,
        recruiterUserId: targetUser._id,
        actorUserId,
        content: `Recruiter ${targetUser.fullName} không thể tiếp tục phụ trách ${primaryJobs.length} Job chưa kết thúc. Vui lòng thay Primary Recruiter.`,
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  targetUser.status = nextStatus;
  await materializeNotificationEventBestEffort(notificationEvent);
};

const lockAccount = async ({ targetUserId, actorUserId }) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new AppError(400, "Invalid account id", {
      field: "userId",
    });
  }

  if (targetUserId === actorUserId.toString()) {
    throw new AppError(403, "Platform Admin cannot lock their own account", {
      field: "userId",
    });
  }

  const targetUser = await User.findById(targetUserId);

  if (!targetUser) {
    throw new AppError(404, "Account not found", {
      field: "userId",
    });
  }

  if (targetUser.role === USER_ROLE.PLATFORM_ADMIN) {
    throw new AppError(
      403,
      "Platform Admin accounts cannot be locked through this operation",
      {
        field: "userId",
      },
    );
  }

  // V10 TX-05 / BR-48 / BR-52: repeated LOCK of an already-LOCKED account is
  // the canonical reconciliation path for remaining non-terminal Application
  // responsibilities after a prior partial automatic Unassign. Keep LOCKED
  // (no business-intent change to TERMINATED), revoke sessions again, and
  // re-run detach from current persisted responsibilities.
  if (targetUser.status === USER_STATUS.LOCKED) {
    await AuthSession.deleteMany({ userId: targetUser._id });
    await automaticallyUnassignRecruiterApplicationsAfterPlatformUserEligibilityLoss(
      { targetUser },
    );
    await materializePendingJobInvitationsAfterUserSourceBestEffort({
      userId: targetUser._id,
    });
    return toPublicUser(targetUser);
  }

  if (targetUser.status !== USER_STATUS.ACTIVE) {
    throw new AppError(409, "Only ACTIVE accounts can be locked", {
      field: "status",
    });
  }

  await assertAccountStatusPreservesCompanyLifecycle({
    targetUser,
    nextStatus: USER_STATUS.LOCKED,
  });

  await commitAccountStatusAndPrimaryRecoveryNotice({
    targetUser, nextStatus: USER_STATUS.LOCKED, actorUserId,
  });

  await AuthSession.deleteMany({ userId: targetUser._id });

  // BR-47 / BR-48 / TX-05: User lifecycle already committed; Application
  // detach follows from current responsibilities without blocking or
  // rolling back account lifecycle / Job-team state.
  await automaticallyUnassignRecruiterApplicationsAfterPlatformUserEligibilityLoss(
    { targetUser },
  );
  await materializePendingJobInvitationsAfterUserSourceBestEffort({
    userId: targetUser._id,
  });

  return toPublicUser(targetUser);
};

const terminateCompany = async ({ companyId }) => {
  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    throw new AppError(400, "Invalid company id", {
      field: "companyId",
    });
  }

  const session = await mongoose.startSession();
  let company;
  let manager;

  try {
    await session.withTransaction(async () => {
      company = await Company.findById(companyId).session(session);

      if (!company) {
        throw new AppError(404, "Company not found", {
          field: "companyId",
        });
      }

      if (
        company.approvalStatus !== COMPANY_APPROVAL_STATUS.APPROVED ||
        company.operationalStatus !== COMPANY_OPERATIONAL_STATUS.ACTIVE
      ) {
        throw new AppError(
          409,
          "Only APPROVED and ACTIVE Companies can be terminated",
          {
            field: "approvalStatus",
          },
        );
      }

      manager = await loadManagerForCompany({
        companyId: company._id,
        session,
      });

      if (!manager) {
        throw new AppError(500, "Company Manager for Company is missing");
      }

      assertTerminateManagerSourceState(manager);

      company.operationalStatus = COMPANY_OPERATIONAL_STATUS.LOCKED;
      await company.save({ session });

      manager.status = USER_STATUS.TERMINATED;
      await manager.save({ session });

      await AuthSession.deleteMany({ userId: manager._id }).session(session);
    });
  } finally {
    await session.endSession();
  }

  await materializePendingJobInvitationsAfterCompanySourceBestEffort({
    companyId: company._id,
  });

  return {
    company: toPublicCompany(company, manager._id),
    manager: toPublicUser(manager),
  };
};

const TERMINATABLE_STATUSES = new Set([
  USER_STATUS.ACTIVE,
  USER_STATUS.LOCKED,
]);

const terminateAccount = async ({ targetUserId, actorUserId }) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new AppError(400, "Invalid account id", {
      field: "userId",
    });
  }

  if (targetUserId === actorUserId.toString()) {
    throw new AppError(
      403,
      "Platform Admin cannot terminate their own account",
      {
        field: "userId",
      },
    );
  }

  const targetUser = await User.findById(targetUserId);

  if (!targetUser) {
    throw new AppError(404, "Account not found", {
      field: "userId",
    });
  }

  if (targetUser.role === USER_ROLE.PLATFORM_ADMIN) {
    throw new AppError(
      403,
      "Platform Admin accounts cannot be terminated through this operation",
      {
        field: "userId",
      },
    );
  }

  if (targetUser.role === USER_ROLE.COMPANY_STAFF) {
    const membership = await CompanyMember.findOne({ userId: targetUser._id }).select("role");
    if (membership?.role !== COMPANY_MEMBER_ROLE.RECRUITER) {
      throw new AppError(409, "Only Candidate or resolved Recruiter accounts can be terminated directly; manage Company Manager through Company termination", { field: "userId" });
    }
  }

  // V10 TX-05 / BR-48 / BR-52: repeated TERMINATE of an already-TERMINATED
  // account is the canonical reconciliation path for remaining non-terminal
  // Application responsibilities after a prior partial automatic Unassign.
  // Keep TERMINATED (no new lifecycle transition), revoke sessions again, and
  // re-run detach from current persisted responsibilities. Do not treat other
  // invalid User transitions as idempotent.
  if (targetUser.status === USER_STATUS.TERMINATED) {
    await AuthSession.deleteMany({ userId: targetUser._id });
    await automaticallyUnassignRecruiterApplicationsAfterPlatformUserEligibilityLoss(
      { targetUser },
    );
    await materializePendingJobInvitationsAfterUserSourceBestEffort({
      userId: targetUser._id,
    });
    return toPublicUser(targetUser);
  }

  if (!TERMINATABLE_STATUSES.has(targetUser.status)) {
    throw new AppError(409, "Only ACTIVE or LOCKED accounts can be terminated", {
      field: "status",
    });
  }

  await assertAccountStatusPreservesCompanyLifecycle({
    targetUser,
    nextStatus: USER_STATUS.TERMINATED,
  });

  await commitAccountStatusAndPrimaryRecoveryNotice({
    targetUser, nextStatus: USER_STATUS.TERMINATED, actorUserId,
  });

  await AuthSession.deleteMany({ userId: targetUser._id });

  // BR-47 / BR-48 / TX-05: same post-commit automatic Unassign as lock.
  // Also covers remaining Application refs when terminating an already LOCKED
  // Recruiter User (retry/reconciliation from current persisted state).
  await automaticallyUnassignRecruiterApplicationsAfterPlatformUserEligibilityLoss(
    { targetUser },
  );
  await materializePendingJobInvitationsAfterUserSourceBestEffort({
    userId: targetUser._id,
  });

  return toPublicUser(targetUser);
};

const assertReadId = (value, field) => {
  if (typeof value !== "string" || !/^[a-fA-F0-9]{24}$/.test(value)) {
    throw new AppError(400, `Invalid ${field}`, { field });
  }
};

const accountReadPipeline = () => [
  { $lookup: { from: CompanyMember.collection.name, localField: "_id", foreignField: "userId", as: "membership" } },
  { $unwind: { path: "$membership", preserveNullAndEmptyArrays: true } },
];
const toPublicAccount = (user) => ({
  ...toPublicUser(user),
  actorType: user.role === USER_ROLE.COMPANY_STAFF ? user.membership?.role ?? null : user.role,
  membership: user.membership ? {
    id: user.membership._id.toString(), companyId: user.membership.companyId.toString(),
    role: user.membership.role, status: user.membership.status,
    employeeCode: user.membership.employeeCode, jobTitle: user.membership.jobTitle,
  } : null,
});
const listAccounts = async (options) => {
  const filter = {};
  if (options.userStatus) filter.status = options.userStatus;
  if (options.companyId) filter["membership.companyId"] = new mongoose.Types.ObjectId(options.companyId);
  if (options.actorType) {
    if (Object.values(COMPANY_MEMBER_ROLE).includes(options.actorType)) {
      filter.role = USER_ROLE.COMPANY_STAFF;
      filter["membership.role"] = options.actorType;
    } else filter.role = options.actorType;
  }
  if (options.q) {
    const regex = { $regex: escapeRegex(options.q), $options: "i" };
    filter.$or = [{ fullName: regex }, { email: regex }];
  }
  const [result] = await User.aggregate([
    ...accountReadPipeline(), { $match: filter },
    { $project: { passwordHash: 0 } },
    { $facet: {
      items: [{ $sort: options.sort }, { $skip: options.skip }, { $limit: options.limit }],
      count: [{ $count: "total" }],
    } },
  ]);
  return { accounts: result.items.map(toPublicAccount),
    pagination: paginationMetadata(options, result.count[0]?.total ?? 0) };
};
const getAccount = async ({ userId }) => {
  assertReadId(userId, "userId");
  const [user] = await User.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(userId) } },
    ...accountReadPipeline(), { $project: { passwordHash: 0 } },
  ]);
  if (!user) throw new AppError(404, "Account not found");
  return toPublicAccount(user);
};
const applyCompanyFilters = (filter, options, prefix = "") => {
  for (const field of ["approvalStatus", "operationalStatus"]) {
    if (options[field]) filter[field] = options[field];
  }
  // Submitted registrations can never expand to NOT_SUBMITTED through a filter.
  if (prefix && options.approvalStatus === COMPANY_APPROVAL_STATUS.NOT_SUBMITTED) {
    filter._id = { $in: [] };
  }
  if (options.q) {
    const regex = { $regex: escapeRegex(options.q), $options: "i" };
    filter.$or = [{ [`${prefix}name`]: regex }, { [`${prefix}businessRegistrationNumber`]: regex }];
  }
};
const listCompanies = async (options) => {
  const filter = {};
  applyCompanyFilters(filter, options);
  const [companies, total] = await Promise.all([
    Company.find(filter).sort(options.sort).skip(options.skip).limit(options.limit),
    Company.countDocuments(filter),
  ]);
  const managers = await loadManagersByCompanyIds(companies.map((company) => company._id));
  return { companies: companies.map((company) => {
    const manager = managers.get(company._id.toString());
    if (!manager) throw new AppError(500, "Company Manager for Company is missing");
    return { ...toPublicCompany(company, manager._id), manager: toPublicManagerSummary(manager) };
  }), pagination: paginationMetadata(options, total) };
};
const getCompany = async ({ companyId }) => {
  assertReadId(companyId, "companyId");
  const company = await Company.findById(companyId);
  if (!company) throw new AppError(404, "Company not found");
  const manager = await loadManagerForCompany({ companyId: company._id });
  if (!manager) throw new AppError(500, "Company Manager for Company is missing");
  return { company: toPublicCompany(company, manager._id), manager: toPublicManagerSummary(manager) };
};

export {
  listAccounts, getAccount, listCompanies, getCompany,
  getCompanyRegistrationSummary,
  approveCompanyRegistration,
  getCompanyRegistration,
  listCompanyRegistrations,
  lockAccount,
  terminateCompany,
  rejectCompanyRegistration,
  terminateAccount,
};

const getPlatformStatistics = async () => {
  const breakdown = async (model, field, vocabulary) => {
    const rows = await model.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
    return Object.assign(Object.fromEntries(Object.values(vocabulary).map((key) => [key, 0])), Object.fromEntries(rows.map((row) => [row._id, row.count])));
  };
  const [usersStatus, approval, operational, jobsStatus, applicationsStatus, actors] = await Promise.all([
    breakdown(User, "status", USER_STATUS), breakdown(Company, "approvalStatus", COMPANY_APPROVAL_STATUS),
    breakdown(Company, "operationalStatus", COMPANY_OPERATIONAL_STATUS), breakdown(Job, "status", JOB_STATUS),
    breakdown(Application, "status", APPLICATION_STATUS),
    User.aggregate([
      { $lookup: { from: CompanyMember.collection.name, localField: "_id", foreignField: "userId", as: "membership" } },
      { $group: { _id: { $cond: [{ $eq: ["$role", USER_ROLE.COMPANY_STAFF] },
        { $ifNull: [{ $arrayElemAt: ["$membership.role", 0] }, "UNRESOLVED"] }, "$role"] }, count: { $sum: 1 } } },
    ]),
  ]);
  const total = (values) => Object.values(values).reduce((sum, count) => sum + count, 0);
  return { generatedAt: new Date(), users: { total: total(usersStatus), byStatus: usersStatus,
    byActorType: Object.assign({ [USER_ROLE.CANDIDATE]: 0, [USER_ROLE.PLATFORM_ADMIN]: 0,
      [COMPANY_MEMBER_ROLE.COMPANY_MANAGER]: 0, [COMPANY_MEMBER_ROLE.RECRUITER]: 0, UNRESOLVED: 0 },
    Object.fromEntries(actors.map((row) => [row._id, row.count]))) },
    companies: { total: total(approval), byApprovalStatus: approval, byOperationalStatus: operational },
    jobs: { total: total(jobsStatus), byStatus: jobsStatus }, applications: { total: total(applicationsStatus), byStatus: applicationsStatus } };
};
export { getPlatformStatistics };
