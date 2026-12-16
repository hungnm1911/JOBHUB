import { createCompanyManagerNotificationEvent, materializeNotificationEventBestEffort } from "./notification.service.js";
import NOTIFICATION_TYPE from "../constants/notification-type.js";
import mongoose from "mongoose";

import AUTH_TOKEN_TYPE from "../constants/auth-token-type.js";
import COMPANY_MEMBER_ROLE from "../constants/company-member-role.js";
import COMPANY_MEMBER_STATUS from "../constants/company-member-status.js";
import JOB_STATUS from "../constants/job-status.js";
import USER_ROLE from "../constants/user-role.js";
import USER_STATUS from "../constants/user-status.js";
import config from "../config/index.js";
import AuthSession from "../models/auth-session.model.js";
import AuthToken from "../models/auth-token.model.js";
import Company from "../models/company.model.js";
import CompanyMember from "../models/company-member.model.js";
import User from "../models/user.model.js";
import { resolveCompanyManagerRecruiterManagementContext } from "./company.service.js";
import { issuePasswordReset, issueEmailActionToken } from "./auth.service.js";
import {
  acquireActiveRecruiterMembershipForTeamResponsibilityTx,
  assertNoOutstandingRecruiterTeamResponsibility,
  executeForcedPrimaryTransfer,
  executeForcedSupportingRemoval,
  findAllUnfinishedJobsAsPrimary,
  findAllUnfinishedJobsAsSupporting,
} from "./job.service.js";
import {
  assertNoOutstandingRecruiterApplicationResponsibility,
  automaticallyUnassignCurrentResponsibilitiesOfRecruiter,
} from "./application.service.js";
import sendMail from "./mail.service.js";
import { paginationMetadata } from "../utils/list-query.js";
import { escapeRegex } from "../utils/escape-regex.js";
import AppError from "../utils/app-error.js";
import { generateAuthToken, hashAuthToken } from "../utils/hash-auth-token.js";
import { hashPassword } from "../utils/hash-password.js";
import buildRecruiterActivationEmail from "../utils/recruiter-activation-email.js";

const normalizeEmail = (email) => {
  return email.trim().toLowerCase();
};

const normalizeRequiredText = (value, field) => {
  const trimmed = value.trim();

  if (trimmed === "") {
    throw new AppError(400, `${field} is required`, {
      field,
    });
  }

  return trimmed;
};

const toPublicRecruiter = (user, membership) => {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    mustChangePassword: user.mustChangePassword,
    membership: {
      id: membership._id.toString(),
      companyId: membership.companyId.toString(),
      role: membership.role,
      status: membership.status,
      employeeCode: membership.employeeCode,
      jobTitle: membership.jobTitle,
    },
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

const assertDuplicateKey = (error, { emailFieldMessage, employeeCodeMessage }) => {
  if (error?.code !== 11000) {
    return false;
  }

  const keyPattern = error.keyPattern ?? {};

  if (keyPattern.email) {
    throw new AppError(409, emailFieldMessage, {
      field: "email",
    });
  }

  if (keyPattern.employeeCode || keyPattern.companyId) {
    throw new AppError(409, employeeCodeMessage, {
      field: "employeeCode",
    });
  }

  throw new AppError(409, emailFieldMessage, {
    field: "email",
  });
};

const createRecruiter = async ({
  managerUser,
  fullName,
  email,
  employeeCode,
  jobTitle,
  clientCompanyId,
}) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  const normalizedFullName = normalizeRequiredText(fullName, "fullName");
  const normalizedEmail = normalizeEmail(
    normalizeRequiredText(email, "email"),
  );
  const normalizedEmployeeCode = normalizeRequiredText(
    employeeCode,
    "employeeCode",
  );
  const normalizedJobTitle = normalizeRequiredText(jobTitle, "jobTitle");

  const existingUser = await User.findOne({
    email: normalizedEmail,
  }).select("_id");

  if (existingUser) {
    throw new AppError(409, "Email is already registered", {
      field: "email",
    });
  }

  const existingEmployeeCode = await CompanyMember.findOne({
    companyId: context.companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
    employeeCode: normalizedEmployeeCode,
  }).select("_id");

  if (existingEmployeeCode) {
    throw new AppError(
      409,
      "Employee code is already used in this company",
      {
        field: "employeeCode",
      },
    );
  }

  // Bootstrap credential satisfies User.passwordHash persistence only.
  // It is never returned to the Company Manager or emailed as a login password.
  const bootstrapPasswordHash = await hashPassword(generateAuthToken());
  const session = await mongoose.startSession();

  let recruiterUser;
  let membership;

  try {
    await session.withTransaction(async () => {
      try {
        [recruiterUser] = await User.create(
          [
            {
              fullName: normalizedFullName,
              email: normalizedEmail,
              passwordHash: bootstrapPasswordHash,
              role: USER_ROLE.COMPANY_STAFF,
              status: USER_STATUS.ACTIVE,
              emailVerifiedAt: null,
              mustChangePassword: true,
            },
          ],
          { session },
        );
      } catch (error) {
        assertDuplicateKey(error, {
          emailFieldMessage: "Email is already registered",
          employeeCodeMessage: "Employee code is already used in this company",
        });
        throw error;
      }

      try {
        [membership] = await CompanyMember.create(
          [
            {
              userId: recruiterUser._id,
              companyId: context.companyId,
              role: COMPANY_MEMBER_ROLE.RECRUITER,
              status: COMPANY_MEMBER_STATUS.ACTIVE,
              employeeCode: normalizedEmployeeCode,
              jobTitle: normalizedJobTitle,
            },
          ],
          { session },
        );
      } catch (error) {
        assertDuplicateKey(error, {
          emailFieldMessage: "Email is already registered",
          employeeCodeMessage: "Employee code is already used in this company",
        });
        throw error;
      }
    });
  } finally {
    await session.endSession();
  }

  const rawToken = generateAuthToken();
  const tokenHash = hashAuthToken(rawToken);
  const expiresAt = new Date(
    Date.now() + config.authToken.emailVerificationExpiresInMs,
  );

  await AuthToken.create({
    userId: recruiterUser._id,
    type: AUTH_TOKEN_TYPE.RECRUITER_ACTIVATION,
    tokenHash,
    expiresAt,
  });

  const companyName = context.company.name ?? "your company";
  const { subject, text, html } = buildRecruiterActivationEmail({
    fullName: recruiterUser.fullName,
    companyName,
    rawToken,
  });

  try {
    await sendMail({
      to: recruiterUser.email,
      subject,
      text,
      html,
    });
  } catch {
    // TX-01 already committed User + CompanyMember. Token issuance is outside
    // TX-01; SMTP is not a distributed/exactly-once guarantee.
    throw new AppError(
      503,
      "Unable to send recruiter activation email. Please try again later.",
    );
  }

  return toPublicRecruiter(recruiterUser, membership);
};

const listRecruiters = async ({ managerUser, clientCompanyId, options }) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({ user: managerUser, clientCompanyId });
  return listRecruitersByCompany({ companyId: context.companyId, options });
};

const listRecruitersByCompany = async ({ companyId, options, handoverSourceMemberId }) => {
  if (!mongoose.isObjectIdOrHexString(companyId)) throw new AppError(400, "Invalid company id");
  if (!(await Company.exists({ _id: companyId }))) throw new AppError(404, "Company not found");
  const filter = { companyId: new mongoose.Types.ObjectId(companyId.toString()), role: COMPANY_MEMBER_ROLE.RECRUITER };
  if (options.membershipStatus) filter.status = options.membershipStatus;
  const userFilter = { "user.role": USER_ROLE.COMPANY_STAFF };
  if (options.userStatus) userFilter["user.status"] = options.userStatus;
  // Internal handover projection; this is not a client-supplied list filter.
  if (handoverSourceMemberId) {
    filter._id = { $ne: handoverSourceMemberId };
    filter.status = COMPANY_MEMBER_STATUS.ACTIVE;
    userFilter["user.status"] = USER_STATUS.ACTIVE;
    userFilter["user.mustChangePassword"] = false;
  }
  if (options.q) {
    const regex = { $regex: escapeRegex(options.q), $options: "i" };
    userFilter.$or = ["user.fullName", "user.email", "employeeCode", "jobTitle"].map((field) => ({ [field]: regex }));
  }
  const sort = {};
  for (const [field, direction] of Object.entries(options.sort)) {
    sort[["fullName", "email"].includes(field) ? `user.${field}` : field] = direction;
  }
  const [result] = await CompanyMember.aggregate([
    { $match: filter },
    { $lookup: { from: User.collection.name, localField: "userId", foreignField: "_id", as: "user" } },
    { $unwind: "$user" }, { $match: userFilter }, { $project: { "user.passwordHash": 0 } },
    { $facet: { items: [{ $sort: sort }, { $skip: options.skip }, { $limit: options.limit }], count: [{ $count: "total" }] } },
  ]);
  return { recruiters: result.items.map((member) => toPublicRecruiter(member.user, member)),
    pagination: paginationMetadata(options, result.count[0]?.total ?? 0) };
};

const getRecruiterDetail = async ({
  managerUser,
  recruiterId,
  clientCompanyId,
}) => {
  if (!mongoose.Types.ObjectId.isValid(recruiterId)) {
    throw new AppError(400, "Invalid recruiter id", {
      field: "recruiterId",
    });
  }

  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  const membership = await CompanyMember.findOne({
    companyId: context.companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
    userId: recruiterId,
  });

  if (!membership) {
    throw new AppError(404, "Recruiter not found", {
      field: "recruiterId",
    });
  }

  const user = await User.findById(recruiterId);

  if (!user || user.role !== USER_ROLE.COMPANY_STAFF) {
    throw new AppError(404, "Recruiter not found", {
      field: "recruiterId",
    });
  }

  return toPublicRecruiter(user, membership);
};

const initiateRecruiterPasswordReset = async ({
  managerUser,
  recruiterId,
  clientCompanyId,
}) => {
  if (!mongoose.Types.ObjectId.isValid(recruiterId)) {
    throw new AppError(400, "Invalid recruiter id", {
      field: "recruiterId",
    });
  }

  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  const membership = await CompanyMember.findOne({
    companyId: context.companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
    userId: recruiterId,
  });

  if (!membership) {
    throw new AppError(404, "Recruiter not found", {
      field: "recruiterId",
    });
  }

  if (membership.status === COMPANY_MEMBER_STATUS.TERMINATED) {
    throw new AppError(
      409,
      "Terminated Recruiters cannot receive password reset",
      {
        field: "membershipStatus",
      },
    );
  }

  const user = await User.findById(recruiterId);

  if (!user || user.role !== USER_ROLE.COMPANY_STAFF) {
    throw new AppError(404, "Recruiter not found", {
      field: "recruiterId",
    });
  }

  // Settled decision: CM cannot initiate reset before initial activation.
  if (user.mustChangePassword) {
    throw new AppError(
      409,
      "Recruiter must complete activation before password reset",
      {
        field: "mustChangePassword",
      },
    );
  }

  await issuePasswordReset(user);

  return {
    message: "Password reset initiated for recruiter.",
    recruiter: toPublicRecruiter(user, membership),
  };
};

const loadSameTenantRecruiterMembership = async ({
  companyId,
  recruiterId,
}) => {
  if (!mongoose.Types.ObjectId.isValid(recruiterId)) {
    throw new AppError(400, "Invalid recruiter id", {
      field: "recruiterId",
    });
  }

  const membership = await CompanyMember.findOne({
    companyId,
    role: COMPANY_MEMBER_ROLE.RECRUITER,
    userId: recruiterId,
  });

  if (!membership) {
    throw new AppError(404, "Recruiter not found", {
      field: "recruiterId",
    });
  }

  const user = await User.findById(recruiterId);

  if (!user || user.role !== USER_ROLE.COMPANY_STAFF) {
    throw new AppError(404, "Recruiter not found", {
      field: "recruiterId",
    });
  }

  return {
    membership,
    user,
  };
};

const buildLifecycleTransferMap = (transfers = []) => {
  const transferMap = new Map();

  for (const transfer of transfers) {
    if (
      !transfer.jobId ||
      !mongoose.Types.ObjectId.isValid(transfer.jobId)
    ) {
      throw new AppError(400, "Each transfer must specify a valid jobId", {
        field: "transfers",
      });
    }

    if (
      !transfer.replacementCompanyMemberId ||
      !mongoose.Types.ObjectId.isValid(transfer.replacementCompanyMemberId)
    ) {
      throw new AppError(
        400,
        "Each transfer must specify a valid replacementCompanyMemberId",
        { field: "transfers" },
      );
    }

    transferMap.set(
      transfer.jobId.toString(),
      transfer.replacementCompanyMemberId.toString(),
    );
  }

  return transferMap;
};

// Read-only input to V6 forced transfer. Reuse the same unfinished-Job owners
// as lifecycle completion. Non-DRAFT titles are already Manager-visible (V5
// BR-37); never expose DRAFT title or content through this projection.
const getRecruiterHandover = async ({ managerUser, recruiterId, clientCompanyId, options }) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser, clientCompanyId,
  });
  const { membership } = await loadSameTenantRecruiterMembership({
    companyId: context.companyId, recruiterId,
  });
  if (membership.status === COMPANY_MEMBER_STATUS.TERMINATED) {
    throw new AppError(409, "Terminated Recruiter has no lifecycle handover", { field: "membershipStatus" });
  }
  const now = new Date();
  const [primaryJobs, supportingJobs, replacements] = await Promise.all([
    findAllUnfinishedJobsAsPrimary({ companyId: context.companyId,
      primaryRecruiterCompanyMemberId: membership._id, now }),
    findAllUnfinishedJobsAsSupporting({ companyId: context.companyId,
      supportingRecruiterCompanyMemberId: membership._id, now }),
    listRecruitersByCompany({ companyId: context.companyId, options,
      handoverSourceMemberId: membership._id }),
  ]);
  return {
    primaryJobs: primaryJobs.map((job) => ({
      jobId: String(job._id), status: job.status,
      ...(job.status === JOB_STATUS.DRAFT ? {} : { title: job.title }),
    }))
      .sort((left, right) => left.jobId.localeCompare(right.jobId)),
    supportingJobCount: supportingJobs.length,
    recruiters: replacements.recruiters.map((recruiter) => ({
      companyMemberId: recruiter.membership.id, fullName: recruiter.fullName,
      jobTitle: recruiter.membership.jobTitle,
    })),
    pagination: replacements.pagination,
  };
};

const assertZeroActiveRecruiterResponsibility = async ({
  companyId,
  recruiterCompanyMemberId,
  session,
} = {}) => {
  await assertNoOutstandingRecruiterTeamResponsibility({
    companyId,
    recruiterCompanyMemberId,
    session,
  });

  await assertNoOutstandingRecruiterApplicationResponsibility({
    recruiterCompanyMemberId,
    session,
  });
};

// V10 ASSIGN/UNASSIGN Slice 07 / BR-28 / TX-05: Job-team forced transfer per V6
// plus Application automatic Unassign (A → NONE) before LOCK/TERMINATE.
// Application replacement is not required. Per-resource commits may progress
// independently; final lifecycle commit still requires zero active
// responsibility on both dimensions from current persisted state.
const executeUnifiedResponsibilityHandoffBeforeLifecycleCompletion = async ({
  actorUserId = null,
  companyId,
  outgoingCompanyMemberId,
  transferMap,
} = {}) => {
  const primaryJobs = await findAllUnfinishedJobsAsPrimary({
    companyId,
    primaryRecruiterCompanyMemberId: outgoingCompanyMemberId,
  });

  const supportingJobs = await findAllUnfinishedJobsAsSupporting({
    companyId,
    supportingRecruiterCompanyMemberId: outgoingCompanyMemberId,
  });

  // V6: unfinished Primary Jobs still require an explicit Primary replacement.
  // Application responsibility does not create NONE Primary.
  for (const job of primaryJobs) {
    const jobIdStr = job._id.toString();

    if (!transferMap.has(jobIdStr)) {
      throw new AppError(
        409,
        "Recruiter has outstanding Primary Job responsibility and no replacement was specified",
        {
          field: "primaryRecruiterCompanyMemberId",
          jobId: jobIdStr,
          jobStatus: job.status,
        },
      );
    }
  }

  // 1) Resolve active Primary Job-team responsibility first (V6).
  for (const job of primaryJobs) {
    const jobIdStr = job._id.toString();
    const replacementId = transferMap.get(jobIdStr);

    await executeForcedPrimaryTransfer({
      actorUserId,
      jobId: job._id,
      companyId,
      oldPrimaryCompanyMemberId: outgoingCompanyMemberId,
      replacementCompanyMemberId: replacementId,
    });
  }

  // 2) Detach every current non-terminal Application still assigned to the
  // outgoing Recruiter (A → NONE). No Application replacement; TX-05 keeps
  // independently committed detaches. Retry rereads current responsibilities.
  await automaticallyUnassignCurrentResponsibilitiesOfRecruiter({
    outgoingRecruiterCompanyMemberId: outgoingCompanyMemberId,
  });

  // 3) Supporting removals after Application detach (V6 team semantics).
  for (const job of supportingJobs) {
    await executeForcedSupportingRemoval({
      actorUserId,
      jobId: job._id,
      companyId,
      supportingCompanyMemberId: outgoingCompanyMemberId,
    });
  }

  await assertZeroActiveRecruiterResponsibility({
    companyId,
    recruiterCompanyMemberId: outgoingCompanyMemberId,
  });
};

const lockRecruiter = async ({
  managerUser,
  recruiterId,
  clientCompanyId,
  transfers = [],
}) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  const { membership, user } = await loadSameTenantRecruiterMembership({
    companyId: context.companyId,
    recruiterId,
  });

  if (membership.status === COMPANY_MEMBER_STATUS.TERMINATED) {
    throw new AppError(409, "Terminated Recruiters cannot be locked", {
      field: "membershipStatus",
    });
  }

  if (membership.status !== COMPANY_MEMBER_STATUS.ACTIVE) {
    throw new AppError(409, "Only ACTIVE Recruiters can be locked", {
      field: "membershipStatus",
    });
  }

  const transferMap = buildLifecycleTransferMap(transfers);

  await executeUnifiedResponsibilityHandoffBeforeLifecycleCompletion({
    actorUserId: managerUser._id,
    companyId: context.companyId,
    outgoingCompanyMemberId: membership._id,
    transferMap,
  });

  const mutationId = new mongoose.Types.ObjectId();
  let notificationEvent;
  const session = await mongoose.startSession();
  let lockedMembership;

  try {
    await session.withTransaction(async () => {
      const stillActive =
        await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
          recruiterCompanyMemberId: membership._id,
          companyId: context.companyId,
          session,
        });

      if (!stillActive) {
        throw new AppError(409, "Only ACTIVE Recruiters can be locked", {
          field: "membershipStatus",
        });
      }

      // TX-02 / PI-24: re-evaluate zero Job-team + Application responsibility
      // inside the terminal serialization boundary.
      await assertZeroActiveRecruiterResponsibility({
        companyId: context.companyId,
        recruiterCompanyMemberId: membership._id,
        session,
      });

      // TX-04: ACTIVE → LOCKED + revoke all AuthSession atomically.
      // Does not change User.status or Company lifecycle.
      lockedMembership = await CompanyMember.findOneAndUpdate(
        {
          _id: membership._id,
          companyId: context.companyId,
          role: COMPANY_MEMBER_ROLE.RECRUITER,
          status: COMPANY_MEMBER_STATUS.ACTIVE,
        },
        {
          $set: {
            status: COMPANY_MEMBER_STATUS.LOCKED,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!lockedMembership) {
        throw new AppError(409, "Only ACTIVE Recruiters can be locked", {
          field: "membershipStatus",
        });
      }

      await AuthSession.deleteMany({ userId: user._id }).session(session);
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-handover:${mutationId}`,
        type: NOTIFICATION_TYPE.RECRUITER_HANDOVER_COMPLETED,
        companyId: context.companyId,
        recruiterUserId: user._id,
        actorUserId: managerUser._id,
        content: `Đã hoàn tất bàn giao trách nhiệm và khóa Recruiter ${user.fullName}. Các hồ sơ chưa kết thúc đã về Chưa phân công để tiếp tục bố trí người xử lý.`,
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);

  try {
    const { materializePendingJobInvitationsBestEffort } = await import(
      "./job-invitation.service.js"
    );
    await materializePendingJobInvitationsBestEffort({
      filter: { sentByRecruiterCompanyMemberId: lockedMembership._id },
    });
  } catch {
    // Recruiter lock already committed; Invitation catch-up remains eventual.
  }

  return toPublicRecruiter(user, lockedMembership);
};

const unlockRecruiter = async ({
  managerUser,
  recruiterId,
  clientCompanyId,
}) => {
  // Actor CM context requires User ACTIVE + membership ACTIVE + Company
  // APPROVED/ACTIVE (BR-23 for the management action).
  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  const { membership, user } = await loadSameTenantRecruiterMembership({
    companyId: context.companyId,
    recruiterId,
  });

  if (membership.status === COMPANY_MEMBER_STATUS.TERMINATED) {
    throw new AppError(409, "Terminated Recruiters cannot be unlocked", {
      field: "membershipStatus",
    });
  }

  if (membership.status !== COMPANY_MEMBER_STATUS.LOCKED) {
    throw new AppError(409, "Only LOCKED Recruiters can be unlocked", {
      field: "membershipStatus",
    });
  }

  // BR-22: platform User restriction outranks Company-level unlock.
  if (user.status === USER_STATUS.LOCKED) {
    throw new AppError(
      403,
      "Cannot unlock a platform-locked Recruiter account",
      {
        field: "status",
      },
    );
  }

  if (user.status === USER_STATUS.TERMINATED) {
    throw new AppError(
      403,
      "Cannot unlock a platform-terminated Recruiter account",
      {
        field: "status",
      },
    );
  }

  if (user.status !== USER_STATUS.ACTIVE) {
    throw new AppError(
      403,
      "Cannot unlock a Recruiter with restricted platform account status",
      {
        field: "status",
      },
    );
  }

  // F12 / BR-18: LOCKED → ACTIVE membership only; do not restore sessions.
  const unlockedMembership = await CompanyMember.findOneAndUpdate(
    {
      _id: membership._id,
      companyId: context.companyId,
      role: COMPANY_MEMBER_ROLE.RECRUITER,
      status: COMPANY_MEMBER_STATUS.LOCKED,
    },
    {
      $set: {
        status: COMPANY_MEMBER_STATUS.ACTIVE,
      },
    },
    {
      returnDocument: "after",
    },
  );

  if (!unlockedMembership) {
    throw new AppError(409, "Only LOCKED Recruiters can be unlocked", {
      field: "membershipStatus",
    });
  }

  return toPublicRecruiter(user, unlockedMembership);
};

const TERMINATABLE_MEMBERSHIP_STATUSES = new Set([
  COMPANY_MEMBER_STATUS.ACTIVE,
  COMPANY_MEMBER_STATUS.LOCKED,
]);

const terminateRecruiter = async ({
  managerUser,
  recruiterId,
  clientCompanyId,
  transfers = [],
}) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({
    user: managerUser,
    clientCompanyId,
  });

  const { membership, user } = await loadSameTenantRecruiterMembership({
    companyId: context.companyId,
    recruiterId,
  });

  if (membership.status === COMPANY_MEMBER_STATUS.TERMINATED) {
    throw new AppError(409, "Recruiter is already terminated", {
      field: "membershipStatus",
    });
  }

  if (!TERMINATABLE_MEMBERSHIP_STATUSES.has(membership.status)) {
    throw new AppError(
      409,
      "Only ACTIVE or LOCKED Recruiters can be terminated",
      {
        field: "membershipStatus",
      },
    );
  }

  const transferMap = buildLifecycleTransferMap(transfers);

  // Same unified Job-team + Application automatic-Unassign foundation as LOCK.
  await executeUnifiedResponsibilityHandoffBeforeLifecycleCompletion({
    actorUserId: managerUser._id,
    companyId: context.companyId,
    outgoingCompanyMemberId: membership._id,
    transferMap,
  });

  const mutationId = new mongoose.Types.ObjectId();
  let notificationEvent;
  const session = await mongoose.startSession();
  let terminatedMembership;
  const membershipStatusAtStart = membership.status;

  try {
    await session.withTransaction(async () => {
      if (membershipStatusAtStart === COMPANY_MEMBER_STATUS.ACTIVE) {
        const stillActive =
          await acquireActiveRecruiterMembershipForTeamResponsibilityTx({
            recruiterCompanyMemberId: membership._id,
            companyId: context.companyId,
            session,
          });

        if (!stillActive) {
          throw new AppError(
            409,
            "Only ACTIVE or LOCKED Recruiters can be terminated",
            {
              field: "membershipStatus",
            },
          );
        }
      } else {
        const stillLocked = await CompanyMember.findOne({
          _id: membership._id,
          companyId: context.companyId,
          role: COMPANY_MEMBER_ROLE.RECRUITER,
          status: COMPANY_MEMBER_STATUS.LOCKED,
        }).session(session);

        if (!stillLocked) {
          throw new AppError(
            409,
            "Only ACTIVE or LOCKED Recruiters can be terminated",
            {
              field: "membershipStatus",
            },
          );
        }
      }

      // TX-02 / PI-24: dual zero-responsibility guard at completion boundary.
      await assertZeroActiveRecruiterResponsibility({
        companyId: context.companyId,
        recruiterCompanyMemberId: membership._id,
        session,
      });

      // TX-05: ACTIVE|LOCKED → TERMINATED + revoke AuthSession atomically.
      // Retains User/CompanyMember identity, email, employeeCode, jobTitle.
      // Does not change User.status or Company lifecycle.
      terminatedMembership = await CompanyMember.findOneAndUpdate(
        {
          _id: membership._id,
          companyId: context.companyId,
          role: COMPANY_MEMBER_ROLE.RECRUITER,
          status: membershipStatusAtStart,
        },
        {
          $set: {
            status: COMPANY_MEMBER_STATUS.TERMINATED,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!terminatedMembership) {
        throw new AppError(
          409,
          "Only ACTIVE or LOCKED Recruiters can be terminated",
          {
            field: "membershipStatus",
          },
        );
      }

      await AuthSession.deleteMany({ userId: user._id }).session(session);
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-handover:${mutationId}`,
        type: NOTIFICATION_TYPE.RECRUITER_HANDOVER_COMPLETED,
        companyId: context.companyId,
        recruiterUserId: user._id,
        actorUserId: managerUser._id,
        content: `Đã hoàn tất bàn giao trách nhiệm và chấm dứt tư cách Recruiter ${user.fullName}. Các hồ sơ chưa kết thúc đã về Chưa phân công để tiếp tục bố trí người xử lý.`,
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  await materializeNotificationEventBestEffort(notificationEvent);

  try {
    const { materializePendingJobInvitationsBestEffort } = await import(
      "./job-invitation.service.js"
    );
    await materializePendingJobInvitationsBestEffort({
      filter: { sentByRecruiterCompanyMemberId: terminatedMembership._id },
    });
  } catch {
    // Recruiter terminate already committed; Invitation catch-up remains eventual.
  }

  return toPublicRecruiter(user, terminatedMembership);
};

const updateRecruiter = async ({ managerUser, recruiterId, updates }) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({ user: managerUser });
  const { membership, user } = await loadSameTenantRecruiterMembership({ companyId: context.companyId, recruiterId });
  const fields = Object.keys(updates);
  if (!fields.length || fields.some((key) => !["employeeCode", "jobTitle"].includes(key))) {
    throw new AppError(400, "Only employeeCode and jobTitle can be updated");
  }
  const normalized = {};
  for (const field of fields) {
    if (typeof updates[field] !== "string" || updates[field].trim().length > 100) throw new AppError(400, `Invalid ${field}`);
    normalized[field] = normalizeRequiredText(updates[field], field);
  }
  let updated;
  try {
    updated = await CompanyMember.findOneAndUpdate({
      _id: membership._id, companyId: context.companyId, role: COMPANY_MEMBER_ROLE.RECRUITER,
      status: { $ne: COMPANY_MEMBER_STATUS.TERMINATED },
    }, { $set: normalized }, { returnDocument: "after", runValidators: true });
  } catch (error) {
    assertDuplicateKey(error, { emailFieldMessage: "Email is already registered", employeeCodeMessage: "Employee code is already used in this company" });
    throw error;
  }
  if (!updated) throw new AppError(409, "Terminated Recruiter cannot be updated");
  return toPublicRecruiter(user, updated);
};

const resendRecruiterActivation = async ({ managerUser, recruiterId, clientCompanyId }) => {
  const context = await resolveCompanyManagerRecruiterManagementContext({ user: managerUser, clientCompanyId });
  const { membership, user } = await loadSameTenantRecruiterMembership({ companyId: context.companyId, recruiterId });
  if (membership.status === COMPANY_MEMBER_STATUS.TERMINATED || user.status !== USER_STATUS.ACTIVE || !user.mustChangePassword) {
    throw new AppError(409, "Recruiter is not eligible for activation resend");
  }
  await issueEmailActionToken({
    user, type: AUTH_TOKEN_TYPE.RECRUITER_ACTIVATION,
    expiresInMs: config.authToken.emailVerificationExpiresInMs,
    eligible: { status: USER_STATUS.ACTIVE, mustChangePassword: true },
    buildEmail: ({ fullName, rawToken }) => buildRecruiterActivationEmail({ fullName, rawToken, companyName: context.company.name ?? "your company" }),
  });
  return { message: "Recruiter activation instructions sent." };
};

export {
  listRecruitersByCompany, updateRecruiter, resendRecruiterActivation,
  createRecruiter,
  getRecruiterDetail,
  getRecruiterHandover,
  initiateRecruiterPasswordReset,
  listRecruiters,
  lockRecruiter,
  terminateRecruiter,
  toPublicRecruiter,
  unlockRecruiter,
};
