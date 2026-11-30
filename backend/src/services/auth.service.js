import { createCompanyManagerNotificationEvent, materializeNotificationEventBestEffort } from "./notification.service.js";
import NOTIFICATION_TYPE from "../constants/notification-type.js";
import mongoose from "mongoose";

import AUTH_TOKEN_TYPE from "../constants/auth-token-type.js";
import COMPANY_APPROVAL_STATUS from "../constants/company-approval-status.js";
import COMPANY_MEMBER_ROLE from "../constants/company-member-role.js";
import COMPANY_MEMBER_STATUS from "../constants/company-member-status.js";
import COMPANY_OPERATIONAL_STATUS from "../constants/company-operational-status.js";
import USER_ROLE from "../constants/user-role.js";
import USER_STATUS from "../constants/user-status.js";
import config from "../config/index.js";
import AuthSession from "../models/auth-session.model.js";
import AuthToken from "../models/auth-token.model.js";
import Company from "../models/company.model.js";
import CompanyMember from "../models/company-member.model.js";
import User from "../models/user.model.js";
import {
  findCompanyManagerMembership,
  toPublicCompany,
} from "./company.service.js";
import sendMail from "./mail.service.js";
import AppError from "../utils/app-error.js";
import buildAuthActionUrl, {
  buildFrontendActionUrl,
} from "../utils/auth-action-url.js";
import { generateAuthToken, hashAuthToken } from "../utils/hash-auth-token.js";
import { hashPassword, verifyPassword } from "../utils/hash-password.js";
import { generateAccessToken } from "../utils/jwt.js";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 64;

const FORGOT_PASSWORD_SUCCESS_MESSAGE =
  "If an account exists for that email, password reset instructions have been sent.";

const normalizeEmail = (email) => {
  return email.trim().toLowerCase();
};

const assertPasswordPolicy = (password) => {
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new AppError(
      400,
      "Password must be at least 8 characters",
      { field: "password" },
    );
  }

  if (password.length > PASSWORD_MAX_LENGTH) {
    throw new AppError(
      400,
      "Password must not exceed 64 characters",
      { field: "password" },
    );
  }
};

const buildVerificationEmail = ({ fullName, rawToken }) => {
  const verificationUrl = buildFrontendActionUrl("verify-email", rawToken);

  const subject = "Verify your JOBHUB email address";
  const text =
    `Hello ${fullName},\n\n` +
    "Please verify your email address by opening the link below:\n\n" +
    `${verificationUrl}\n\n` +
    "This link expires and can only be used once.\n";

  const html =
    `<p>Hello ${fullName},</p>` +
    "<p>Please verify your email address by opening the link below:</p>" +
    `<p><a href="${verificationUrl}">Verify email</a></p>` +
    "<p>This link expires and can only be used once.</p>";

  return { subject, text, html };
};

const buildPasswordResetEmail = ({ fullName, rawToken }) => {
  const resetUrl = buildAuthActionUrl("reset-password", rawToken);

  const subject = "Reset your JOBHUB password";
  const text =
    `Hello ${fullName},\n\n` +
    "You requested to reset your password. Open the link below to continue:\n\n" +
    `${resetUrl}\n\n` +
    "This link expires and can only be used once.\n";

  const html =
    `<p>Hello ${fullName},</p>` +
    "<p>You requested to reset your password. Open the link below to continue:</p>" +
    `<p><a href="${resetUrl}">Reset password</a></p>` +
    "<p>This link expires and can only be used once.</p>";

  return { subject, text, html };
};

const toPublicUser = (user) => {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

const isCompanyManagerOnboarding = (user) => {
  return (
    user.role === USER_ROLE.COMPANY_STAFF &&
    user.status === USER_STATUS.PENDING_ACTIVATION
  );
};

const issueSessionCredentials = async ({ user, transactionSession }) => {
  const rawRefreshToken = generateAuthToken();
  const refreshTokenHash = hashAuthToken(rawRefreshToken);
  const expiresAt = new Date(
    Date.now() + config.authSession.expiresInMs,
  );

  let authSession;

  if (transactionSession) {
    [authSession] = await AuthSession.create(
      [
        {
          userId: user._id,
          refreshTokenHash,
          expiresAt,
        },
      ],
      { session: transactionSession },
    );
  } else {
    authSession = await AuthSession.create({
      userId: user._id,
      refreshTokenHash,
      expiresAt,
    });
  }

  const accessToken = generateAccessToken({
    userId: user._id.toString(),
    role: user.role,
    sessionId: authSession._id.toString(),
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    session: {
      id: authSession._id.toString(),
      expiresAt: authSession.expiresAt,
    },
  };
};

const registerCandidate = async ({ fullName, email, password }) => {
  assertPasswordPolicy(password);

  const normalizedEmail = normalizeEmail(email);

  const existingUser = await User.findOne({
    email: normalizedEmail,
  }).select("_id");

  if (existingUser) {
    throw new AppError(409, "Email is already registered", {
      field: "email",
    });
  }

  const passwordHash = await hashPassword(password);

  let user;

  try {
    user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: USER_ROLE.CANDIDATE,
      status: USER_STATUS.ACTIVE,
      emailVerifiedAt: null,
      mustChangePassword: false,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, "Email is already registered", {
        field: "email",
      });
    }

    throw error;
  }

  const rawToken = generateAuthToken();
  const tokenHash = hashAuthToken(rawToken);
  const expiresAt = new Date(
    Date.now() + config.authToken.emailVerificationExpiresInMs,
  );

  try {
    await AuthToken.create({
      userId: user._id,
      type: AUTH_TOKEN_TYPE.EMAIL_VERIFICATION,
      tokenHash,
      expiresAt,
    });
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  const { subject, text, html } = buildVerificationEmail({
    fullName: user.fullName,
    rawToken,
  });

  try {
    await sendMail({
      to: user.email,
      subject,
      text,
      html,
    });
  } catch {
    await AuthToken.deleteMany({ userId: user._id });
    await User.deleteOne({ _id: user._id });
    throw new AppError(
      503,
      "Unable to send verification email. Please try again later.",
    );
  }

  return toPublicUser(user);
};

const registerCompanyManager = async ({ fullName, email, password }) => {
  assertPasswordPolicy(password);

  const normalizedEmail = normalizeEmail(email);

  const existingUser = await User.findOne({
    email: normalizedEmail,
  }).select("_id");

  if (existingUser) {
    throw new AppError(409, "Email is already registered", {
      field: "email",
    });
  }

  const passwordHash = await hashPassword(password);
  const session = await mongoose.startSession();

  let user;
  let company;
  let credentials;

  try {
    await session.withTransaction(async () => {
      try {
        [user] = await User.create(
          [
            {
              fullName: fullName.trim(),
              email: normalizedEmail,
              passwordHash,
              role: USER_ROLE.COMPANY_STAFF,
              status: USER_STATUS.PENDING_ACTIVATION,
              emailVerifiedAt: null,
              mustChangePassword: false,
            },
          ],
          { session },
        );
      } catch (error) {
        if (error.code === 11000) {
          throw new AppError(409, "Email is already registered", {
            field: "email",
          });
        }

        throw error;
      }

      [company] = await Company.create(
        [
          {
            approvalStatus: COMPANY_APPROVAL_STATUS.NOT_SUBMITTED,
            operationalStatus: COMPANY_OPERATIONAL_STATUS.INACTIVE,
            reviewSnapshot: null,
            submittedAt: null,
            reviewedByUserId: null,
            reviewedAt: null,
            activatedAt: null,
          },
        ],
        { session },
      );

      await CompanyMember.create(
        [
          {
            userId: user._id,
            companyId: company._id,
            role: COMPANY_MEMBER_ROLE.COMPANY_MANAGER,
            status: COMPANY_MEMBER_STATUS.ACTIVE,
          },
        ],
        { session },
      );

      credentials = await issueSessionCredentials({
        user,
        transactionSession: session,
      });
    });
  } finally {
    await session.endSession();
  }

  return {
    ...credentials,
    user: toPublicUser(user),
    company: toPublicCompany(company, user._id),
  };
};

const verifyEmail = async ({ token }) => {
  const session = await mongoose.startSession();
  let user;
  try {
    await session.withTransaction(async () => {
      const authToken = await AuthToken.findOneAndDelete({
        type: AUTH_TOKEN_TYPE.EMAIL_VERIFICATION,
        tokenHash: hashAuthToken(token), expiresAt: { $gt: new Date() },
      }).session(session);
      if (!authToken) throw new AppError(400, "Invalid or expired email verification token", { field: "token" });
      user = await User.findById(authToken.userId).session(session);
      if (!user) throw new AppError(400, "Invalid or expired email verification token", { field: "token" });
      if (user.emailVerifiedAt) throw new AppError(409, "Email is already verified", { field: "email" });
      user.emailVerifiedAt = new Date();
      await user.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return toPublicUser(user);
};

const confirmCompanyApproval = async ({ token }) => {
  const tokenHash = hashAuthToken(token);
  const session = await mongoose.startSession();
  let user;
  let company;

  try {
    await session.withTransaction(async () => {
      const authToken = await AuthToken.findOne({
        type: AUTH_TOKEN_TYPE.COMPANY_APPROVAL_CONFIRMATION,
        tokenHash,
        expiresAt: { $gt: new Date() },
      })
        .select("+tokenHash")
        .session(session);

      if (!authToken) {
        throw new AppError(
          400,
          "Invalid or expired company approval confirmation token",
          {
            field: "token",
          },
        );
      }

      user = await User.findById(authToken.userId).session(session);

      if (!user || user.role !== USER_ROLE.COMPANY_STAFF) {
        throw new AppError(
          400,
          "Invalid or expired company approval confirmation token",
          {
            field: "token",
          },
        );
      }

      if (user.status !== USER_STATUS.PENDING_ACTIVATION) {
        throw new AppError(
          409,
          "Only PENDING_ACTIVATION Company Managers can confirm approval",
          {
            field: "status",
          },
        );
      }

      const membership = await findCompanyManagerMembership({
        userId: user._id,
        session,
      });

      if (!membership) {
        throw new AppError(500, "Company for Company Manager is missing");
      }

      company = await Company.findById(membership.companyId).session(session);

      if (!company) {
        throw new AppError(500, "Company for Company Manager is missing");
      }

      if (
        company.approvalStatus !== COMPANY_APPROVAL_STATUS.APPROVED ||
        company.operationalStatus !== COMPANY_OPERATIONAL_STATUS.INACTIVE
      ) {
        throw new AppError(
          409,
          "Only APPROVED and INACTIVE Companies can be activated",
          {
            field: "approvalStatus",
          },
        );
      }

      const now = new Date();

      user.status = USER_STATUS.ACTIVE;
      user.emailVerifiedAt = now;
      await user.save({ session });

      company.operationalStatus = COMPANY_OPERATIONAL_STATUS.ACTIVE;
      company.activatedAt = now;
      await company.save({ session });

      const consumedToken = await AuthToken.findOneAndDelete({
        _id: authToken._id,
        type: AUTH_TOKEN_TYPE.COMPANY_APPROVAL_CONFIRMATION,
        tokenHash,
        expiresAt: { $gt: new Date() },
      })
        .session(session)
        .select("+tokenHash");

      if (!consumedToken) {
        throw new AppError(
          400,
          "Invalid or expired company approval confirmation token",
          {
            field: "token",
          },
        );
      }
    });
  } finally {
    await session.endSession();
  }

  return {
    user: toPublicUser(user),
    company: toPublicCompany(company, user._id),
  };
};

const login = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({
    email: normalizedEmail,
  }).select("+passwordHash");

  if (!user) {
    throw new AppError(401, "Invalid email or password", {
      field: "credentials",
    });
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password", {
      field: "credentials",
    });
  }

  const onboardingCompanyManager = isCompanyManagerOnboarding(user);

  if (!onboardingCompanyManager && !user.emailVerifiedAt) {
    throw new AppError(403, "Email verification is required before login", {
      field: "email",
    });
  }

  if (user.status === USER_STATUS.LOCKED) {
    throw new AppError(403, "Account is locked", {
      field: "status",
    });
  }

  if (user.status === USER_STATUS.TERMINATED) {
    throw new AppError(403, "Account is terminated", {
      field: "status",
    });
  }

  if (!onboardingCompanyManager && user.status !== USER_STATUS.ACTIVE) {
    throw new AppError(403, "Account is not active", {
      field: "status",
    });
  }

  const credentials = await issueSessionCredentials({ user });

  return {
    ...credentials,
    user: toPublicUser(user),
  };
};

const refreshAccess = async ({ refreshToken }) => {
  const refreshTokenHash = hashAuthToken(refreshToken);

  const session = await AuthSession.findOne({
    refreshTokenHash,
    expiresAt: { $gt: new Date() },
  }).select("+refreshTokenHash");

  if (!session) {
    throw new AppError(401, "Invalid or expired refresh token", {
      field: "refreshToken",
    });
  }

  const user = await User.findById(session.userId);

  if (!user) {
    throw new AppError(401, "Invalid or expired refresh token", {
      field: "refreshToken",
    });
  }

  if (user.status === USER_STATUS.LOCKED) {
    throw new AppError(403, "Account is locked", {
      field: "status",
    });
  }

  if (user.status === USER_STATUS.TERMINATED) {
    throw new AppError(403, "Account is terminated", {
      field: "status",
    });
  }

  if (
    !isCompanyManagerOnboarding(user) &&
    user.status !== USER_STATUS.ACTIVE
  ) {
    throw new AppError(403, "Account is not active", {
      field: "status",
    });
  }

  const accessToken = generateAccessToken({
    userId: user._id.toString(),
    role: user.role,
    sessionId: session._id.toString(),
  });

  return {
    accessToken,
    session: {
      id: session._id.toString(),
      expiresAt: session.expiresAt,
    },
  };
};

const logoutCurrentSession = async ({ sessionId }) => {
  const deletedSession = await AuthSession.findByIdAndDelete(sessionId);

  if (!deletedSession) {
    throw new AppError(401, "Invalid or expired access token", {
      field: "accessToken",
    });
  }

  return {
    sessionId: deletedSession._id.toString(),
  };
};

// Serialize token replacement against password/activation/verification completion.
// SMTP remains outside the transaction; cleanup is scoped to this issuance only.
const issueEmailActionToken = async ({ user, type, expiresInMs, buildEmail, eligible = {} }) => {
  const rawToken = generateAuthToken();
  const session = await mongoose.startSession();
  let createdToken;
  try {
    await session.withTransaction(async () => {
      const current = await User.findOneAndUpdate(
        { _id: user._id, ...eligible },
        { $currentDate: { updatedAt: true } },
        { session, returnDocument: "after" },
      );
      if (!current) throw new AppError(409, "Account is no longer eligible for this email action");
      await AuthToken.deleteMany({ userId: user._id, type }).session(session);
      [createdToken] = await AuthToken.create([{
        userId: user._id, type, tokenHash: hashAuthToken(rawToken),
        expiresAt: new Date(Date.now() + expiresInMs),
      }], { session });
    });
  } finally {
    await session.endSession();
  }
  try {
    await sendMail({ to: user.email, ...buildEmail({ fullName: user.fullName, rawToken }) });
  } catch {
    await AuthToken.deleteOne({ _id: createdToken._id });
    throw new AppError(503, "Unable to send email. Please try again later.");
  }
};

const issuePasswordReset = async (user) => issueEmailActionToken({
  user, type: AUTH_TOKEN_TYPE.PASSWORD_RESET,
  expiresInMs: config.authToken.passwordResetExpiresInMs,
  buildEmail: buildPasswordResetEmail,
});

const isEligibleSelfPasswordResetUser = async (user) => {
  if (user.role === USER_ROLE.CANDIDATE) {
    return true;
  }

  if (user.role !== USER_ROLE.COMPANY_STAFF) {
    return false;
  }

  // F06: PASSWORD_RESET is for post-activation Recruiter recovery only.
  if (user.mustChangePassword) {
    return false;
  }

  const membership = await CompanyMember.findOne({
    userId: user._id,
    role: { $in: [COMPANY_MEMBER_ROLE.RECRUITER, COMPANY_MEMBER_ROLE.COMPANY_MANAGER] },
  }).select("_id");

  return membership != null;
};

const requestPasswordReset = async ({ email }) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({
    email: normalizedEmail,
  });

  if (!user || !(await isEligibleSelfPasswordResetUser(user))) {
    return {
      message: FORGOT_PASSWORD_SUCCESS_MESSAGE,
    };
  }

  await issuePasswordReset(user);

  return {
    message: FORGOT_PASSWORD_SUCCESS_MESSAGE,
  };
};

const resetPassword = async ({ token, password }) => {
  assertPasswordPolicy(password);

  const tokenHash = hashAuthToken(token);
  const nextPasswordHash = await hashPassword(password);
  const session = await mongoose.startSession();
  let user;

  try {
    await session.withTransaction(async () => {
      const authToken = await AuthToken.findOne({
        type: AUTH_TOKEN_TYPE.PASSWORD_RESET,
        tokenHash,
        expiresAt: { $gt: new Date() },
      })
        .select("+tokenHash")
        .session(session);

      if (!authToken) {
        throw new AppError(400, "Invalid or expired password reset token", {
          field: "token",
        });
      }

      user = await User.findById(authToken.userId)
        .select("+passwordHash")
        .session(session);

      if (!user) {
        throw new AppError(400, "Invalid or expired password reset token", {
          field: "token",
        });
      }

      // TX-03: password + mustChangePassword + consume token + revoke sessions.
      // Does not change User.status, CompanyMember, or Company lifecycle.
      user.passwordHash = nextPasswordHash;
      user.mustChangePassword = false;
      await user.save({ session });

      const consumedToken = await AuthToken.findOneAndDelete({
        _id: authToken._id,
        type: AUTH_TOKEN_TYPE.PASSWORD_RESET,
        tokenHash,
        expiresAt: { $gt: new Date() },
      })
        .session(session)
        .select("+tokenHash");

      if (!consumedToken) {
        throw new AppError(400, "Invalid or expired password reset token", {
          field: "token",
        });
      }

      await AuthSession.deleteMany({ userId: user._id }).session(session);
    });
  } finally {
    await session.endSession();
  }

  return {
    message: "Password reset successful.",
  };
};

const completeRecruiterActivation = async ({ token, password }) => {
  assertPasswordPolicy(password);

  const tokenHash = hashAuthToken(token);
  const nextPasswordHash = await hashPassword(password);
  const session = await mongoose.startSession();
  let user, notificationEvent;

  try {
    await session.withTransaction(async () => {
      const authToken = await AuthToken.findOne({
        type: AUTH_TOKEN_TYPE.RECRUITER_ACTIVATION,
        tokenHash,
        expiresAt: { $gt: new Date() },
      })
        .select("+tokenHash")
        .session(session);

      if (!authToken) {
        throw new AppError(
          400,
          "Invalid or expired recruiter activation token",
          {
            field: "token",
          },
        );
      }

      user = await User.findById(authToken.userId)
        .select("+passwordHash")
        .session(session);

      if (!user || user.role !== USER_ROLE.COMPANY_STAFF) {
        throw new AppError(
          400,
          "Invalid or expired recruiter activation token",
          {
            field: "token",
          },
        );
      }

      if (user.status !== USER_STATUS.ACTIVE) {
        throw new AppError(409, "Account cannot complete activation", {
          field: "status",
        });
      }

      if (!user.mustChangePassword) {
        throw new AppError(409, "Recruiter activation is already complete", {
          field: "mustChangePassword",
        });
      }

      const membership = await CompanyMember.findOne({
        userId: user._id,
        role: COMPANY_MEMBER_ROLE.RECRUITER,
      }).session(session);

      if (!membership) {
        throw new AppError(
          400,
          "Invalid or expired recruiter activation token",
          {
            field: "token",
          },
        );
      }

      if (membership.status !== COMPANY_MEMBER_STATUS.ACTIVE) {
        throw new AppError(
          409,
          "Company membership does not allow activation",
          {
            field: "membershipStatus",
          },
        );
      }

      const company = await Company.findById(membership.companyId).session(
        session,
      );

      if (!company) {
        throw new AppError(500, "Company for Recruiter is missing");
      }

      if (
        company.approvalStatus !== COMPANY_APPROVAL_STATUS.APPROVED ||
        company.operationalStatus !== COMPANY_OPERATIONAL_STATUS.ACTIVE
      ) {
        throw new AppError(409, "Company is not available for activation", {
          field: "operationalStatus",
        });
      }

      const now = new Date();

      // TX-02: password + activation gate + email verification + consume token.
      // Does not change User.status, CompanyMember, or Company lifecycle.
      user.passwordHash = nextPasswordHash;
      user.mustChangePassword = false;
      user.emailVerifiedAt = now;
      await user.save({ session });

      const consumedToken = await AuthToken.findOneAndDelete({
        _id: authToken._id,
        type: AUTH_TOKEN_TYPE.RECRUITER_ACTIVATION,
        tokenHash,
        expiresAt: { $gt: new Date() },
      })
        .session(session)
        .select("+tokenHash");

      if (!consumedToken) {
        throw new AppError(
          400,
          "Invalid or expired recruiter activation token",
          {
            field: "token",
          },
        );
      }
      notificationEvent = await createCompanyManagerNotificationEvent({
        eventKey: `cm-recruiter-activated:${user._id}`,
        type: NOTIFICATION_TYPE.RECRUITER_ACTIVATED,
        companyId: membership.companyId,
        recruiterUserId: user._id,
        actorUserId: user._id,
        content: `${user.fullName} đã hoàn tất kích hoạt tài khoản tuyển dụng và sẵn sàng nhận trách nhiệm.`,
        session,
      });
    });
  } finally {
    await session.endSession();
  }

  await materializeNotificationEventBestEffort(notificationEvent);
  return {
    message: "Recruiter activation completed.",
    user: toPublicUser(user),
  };
};

const getCurrentAccount = async ({ user }) => {
  const membership = await CompanyMember.findOne({ userId: user._id });
  return { user: toPublicUser(user), membership: membership ? {
    id: membership._id.toString(), companyId: membership.companyId.toString(),
    role: membership.role, status: membership.status,
    employeeCode: membership.employeeCode, jobTitle: membership.jobTitle,
  } : null };
};

const changePassword = async ({ userId, sessionId, currentPassword, password }) => {
  assertPasswordPolicy(password);
  const nextHash = await hashPassword(password);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findOne({ _id: userId, status: USER_STATUS.ACTIVE,
        emailVerifiedAt: { $ne: null }, mustChangePassword: false,
      }).select("+passwordHash").session(session);
      const currentSession = await AuthSession.findOne({ _id: sessionId, userId,
        expiresAt: { $gt: new Date() },
      }).session(session);
      if (!user || !currentSession) throw new AppError(401, "Authentication required");
      if (!(await verifyPassword(currentPassword, user.passwordHash))) {
        throw new AppError(400, "Current password is incorrect", { field: "currentPassword" });
      }
      user.passwordHash = nextHash;
      await user.save({ session });
      await AuthSession.deleteMany({ userId }).session(session);
      await AuthToken.deleteMany({ userId, type: AUTH_TOKEN_TYPE.PASSWORD_RESET }).session(session);
    });
  } finally {
    await session.endSession();
  }
  return { message: "Password changed successfully. Please sign in again." };
};

const resendVerification = async ({ email }) => {
  const message = "If the account is eligible, verification instructions have been sent.";
  const user = await User.findOne({ email: normalizeEmail(email), role: USER_ROLE.CANDIDATE,
    status: USER_STATUS.ACTIVE, emailVerifiedAt: null,
  });
  if (user) await issueEmailActionToken({
    user, type: AUTH_TOKEN_TYPE.EMAIL_VERIFICATION,
    expiresInMs: config.authToken.emailVerificationExpiresInMs,
    buildEmail: buildVerificationEmail,
    eligible: { role: USER_ROLE.CANDIDATE, status: USER_STATUS.ACTIVE, emailVerifiedAt: null },
  });
  return { message };
};

export {
  getCurrentAccount,
  changePassword,
  resendVerification,
  issueEmailActionToken,
  completeRecruiterActivation,
  confirmCompanyApproval,
  issuePasswordReset,
  login,
  logoutCurrentSession,
  refreshAccess,
  registerCandidate,
  registerCompanyManager,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
};
