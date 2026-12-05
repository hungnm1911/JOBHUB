import mongoose from "mongoose";
import {
  beforeAll,
  afterAll,
  afterEach,
  describe,
  it,
  expect,
  vi,
} from "vitest";
import Job from "../../src/models/job.model.js";
import User from "../../src/models/user.model.js";
import CompanyMember from "../../src/models/company-member.model.js";
import Notification from "../../src/models/notification.model.js";
import NotificationEvent from "../../src/models/notification-event.model.js";
import AuthToken from "../../src/models/auth-token.model.js";
import {
  addSupportingRecruiter,
  listJobsNeedingPrimaryRecovery,
  replacePrimaryRecruiter,
  removeSupportingRecruiter,
} from "../../src/services/job.service.js";
import { lockAccount, terminateAccount } from "../../src/services/platform-admin.service.js";
import { lockRecruiter } from "../../src/services/recruiter.service.js";
import { completeRecruiterActivation } from "../../src/services/auth.service.js";
import {
  createCompanyManagerNotificationEvent,
  getCompanyManagerNotificationRecipient,
  recoverPendingNotificationEvents,
} from "../../src/services/notification.service.js";
import {
  createActiveCompanyManagerContext,
  createActiveRecruiterContext,
  createPendingRecruiterWithActivationToken,
  DEFAULT_PASSWORD,
  loginAndGetAccessToken,
} from "../helpers/auth-fixtures.js";
import {
  connectTestDatabase,
  disconnectTestDatabase,
  clearDatabase,
  createTestAgent,
} from "../helpers/database.js";

const setup = async () => {
  const manager = await createActiveCompanyManagerContext();
  const primary = await createActiveRecruiterContext({
    company: manager.company,
    email: "primary.cm-notice@example.com",
    employeeCode: "AP001",
  });
  const support = await createActiveRecruiterContext({
    company: manager.company,
    email: "support.cm-notice@example.com",
    employeeCode: "AP002",
  });
  const job = await Job.create({
    companyId: manager.company._id,
    createdByCompanyMemberId: primary.membership._id,
    primaryRecruiterCompanyMemberId: primary.membership._id,
    supportingRecruiterCompanyMemberIds: [],
    status: "PUBLISHED",
    publishedAt: new Date(),
    applicationDeadline: new Date(Date.now() + 86400000),
    salary: { type: "NEGOTIABLE" },
    title: "Kỹ sư nền tảng thanh toán",
  });
  return { manager, primary, support, job };
};
describe("Company Manager operational Notification source obligations", () => {
  beforeAll(connectTestDatabase);
  afterEach(async () => {
    vi.restoreAllMocks();
    await clearDatabase();
  });
  afterAll(disconnectTestDatabase);
  it("team changes create own-Manager receipts, reject duplicate operations, and remain tenant-scoped", async () => {
    const { manager, primary, support, job } = await setup();
    const other = await createActiveCompanyManagerContext({
      email: "other.cm-notice@example.com",
      businessRegistrationNumber: "OTHER-CM-NOTICE",
    });
    await addSupportingRecruiter({
      actorUser: manager.user,
      jobId: job.id,
      supportingRecruiterCompanyMemberId: support.membership.id,
    });
    await expect(
      addSupportingRecruiter({
        actorUser: primary.user,
        jobId: job.id,
        supportingRecruiterCompanyMemberId: support.membership.id,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      addSupportingRecruiter({
        actorUser: other.user,
        jobId: job.id,
        supportingRecruiterCompanyMemberId: support.membership.id,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await removeSupportingRecruiter({
      actorUser: primary.user,
      jobId: job.id,
      supportingRecruiterCompanyMemberId: support.membership.id,
    });
    const items = await Notification.find({
      recipientUserId: manager.user._id,
    });
    expect(items).toHaveLength(2);
    expect(
      items.every(
        (n) => n.type === "JOB_TEAM_CHANGED" && String(n.jobId) === job.id,
      ),
    ).toBe(true);
    expect(
      await Notification.countDocuments({ recipientUserId: other.user._id }),
    ).toBe(0);
  });
  it("outbox failure rolls back team changes; post-commit materialization failure is recoverable and deduplicated", async () => {
    const { manager, support, job } = await setup();
    const create = vi
      .spyOn(NotificationEvent, "create")
      .mockRejectedValueOnce(new Error("outbox unavailable"));
    await expect(
      addSupportingRecruiter({
        actorUser: manager.user,
        jobId: job.id,
        supportingRecruiterCompanyMemberId: support.membership.id,
      }),
    ).rejects.toThrow("outbox unavailable");
    expect(
      (await Job.findById(job.id)).supportingRecruiterCompanyMemberIds,
    ).toHaveLength(0);
    create.mockRestore();
    const write = vi
      .spyOn(Notification, "updateOne")
      .mockRejectedValueOnce(new Error("inbox unavailable"));
    await addSupportingRecruiter({
      actorUser: manager.user,
      jobId: job.id,
      supportingRecruiterCompanyMemberId: support.membership.id,
    });
    write.mockRestore();
    expect(
      (await Job.findById(job.id)).supportingRecruiterCompanyMemberIds,
    ).toHaveLength(1);
    expect(
      await NotificationEvent.countDocuments({ materializedAt: null }),
    ).toBe(1);
    await recoverPendingNotificationEvents();
    await recoverPendingNotificationEvents();
    expect(
      await Notification.countDocuments({ recipientUserId: manager.user._id }),
    ).toBe(1);
  });
  it("activation is atomic with the CM obligation and consumed-token replay does not notify twice", async () => {
    const pending = await createPendingRecruiterWithActivationToken();
    const create = vi
      .spyOn(NotificationEvent, "create")
      .mockRejectedValueOnce(new Error("outbox unavailable"));
    await expect(
      completeRecruiterActivation({
        token: pending.rawToken,
        password: "new-secure-password-123",
      }),
    ).rejects.toThrow("outbox unavailable");
    expect((await User.findById(pending.user._id)).mustChangePassword).toBe(
      true,
    );
    expect(await AuthToken.countDocuments({ userId: pending.user._id })).toBe(
      1,
    );
    create.mockRestore();
    await completeRecruiterActivation({
      token: pending.rawToken,
      password: "new-secure-password-123",
    });
    await expect(
      completeRecruiterActivation({
        token: pending.rawToken,
        password: "new-secure-password-123",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
    const items = await Notification.find({
      recipientUserId: pending.manager._id,
    });
    expect(items).toHaveLength(1);
    expect(items[0].type).toBe("RECRUITER_ACTIVATED");
    expect(String(items[0].recruiterUserId)).toBe(pending.user.id);
  });
  it("handover completion notifies the initiating Manager only after committed membership lock", async () => {
    const { manager, support } = await setup();
    await lockRecruiter({
      managerUser: manager.user,
      recruiterId: support.user.id,
    });
    const item = await Notification.findOne({
      type: "RECRUITER_HANDOVER_COMPLETED",
    });
    expect(String(item.recipientUserId)).toBe(manager.user.id);
    expect(String(item.recruiterUserId)).toBe(support.user.id);
    await expect(
      lockRecruiter({
        managerUser: manager.user,
        recruiterId: support.user.id,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(
      await Notification.countDocuments({
        type: "RECRUITER_HANDOVER_COMPLETED",
      }),
    ).toBe(1);
  });
  it("recipient snapshots exclude restricted Managers, filter legacy actors, and are absent after rollback", async () => {
    const { manager, job } = await setup();
    expect(
      await getCompanyManagerNotificationRecipient({
        companyId: manager.company._id,
        actorUserId: manager.user._id,
        content: "Hồ sơ cần phân công",
      }),
    ).toBeNull();
    await CompanyMember.updateOne(
      { _id: manager.membership._id },
      { $set: { status: "LOCKED" } },
    );
    expect(
      await getCompanyManagerNotificationRecipient({
        companyId: manager.company._id,
        content: "Hồ sơ cần phân công",
      }),
    ).toBeNull();
    await CompanyMember.updateOne(
      { _id: manager.membership._id },
      { $set: { status: "ACTIVE" } },
    );
    const session = await mongoose.startSession();
    try {
      await expect(
        session.withTransaction(async () => {
          await createCompanyManagerNotificationEvent({
            eventKey: "rollback-cm-notice",
            type: "JOB_TEAM_CHANGED",
            companyId: manager.company._id,
            jobId: job._id,
            actorUserId: manager.user._id,
            content: "Đội tuyển dụng đã cập nhật",
            session,
          });
          throw Error("rollback");
        }),
      ).rejects.toThrow("rollback");
    } finally {
      await session.endSession();
    }
    expect(await NotificationEvent.countDocuments()).toBe(0);
  });
  it("alerts the Manager once for a Platform-restricted Primary and lists only unresolved own Jobs", async () => {
    const { manager, primary, support, job } = await setup();
    const adminId = new mongoose.Types.ObjectId();
    await addSupportingRecruiter({
      actorUser: manager.user,
      jobId: job.id,
      supportingRecruiterCompanyMemberId: support.membership.id,
    });
    await lockAccount({ targetUserId: primary.user.id, actorUserId: adminId });
    const notice = await Notification.findOne({ type: "RECRUITER_PRIMARY_RECOVERY_REQUIRED" });
    expect(String(notice.recipientUserId)).toBe(manager.user.id);
    expect(String(notice.recruiterUserId)).toBe(primary.user.id);
    const recovery = await listJobsNeedingPrimaryRecovery({ managerUser: manager.user });
    expect(recovery.jobs).toHaveLength(1);
    expect(recovery.jobs[0].id).toBe(job.id);
    expect(recovery.jobs[0].primaryRecruiter.userStatus).toBe("LOCKED");
    const agent = createTestAgent();
    const accessToken = await loginAndGetAccessToken(agent, {
      email: manager.user.email,
      password: DEFAULT_PASSWORD,
    });
    const response = await agent.get("/api/jobs/primary-recovery")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.jobs.map(({ id }) => id)).toEqual([job.id]);
    const other = await createActiveCompanyManagerContext({
      email: "other.primary-recovery@example.com",
      businessRegistrationNumber: "OTHER-PRIMARY-RECOVERY",
    });
    expect((await listJobsNeedingPrimaryRecovery({ managerUser: other.user })).jobs).toHaveLength(0);
    await terminateAccount({ targetUserId: primary.user.id, actorUserId: adminId });
    expect(await Notification.countDocuments({ type: "RECRUITER_PRIMARY_RECOVERY_REQUIRED" })).toBe(1);
    await replacePrimaryRecruiter({
      managerUser: manager.user,
      jobId: job.id,
      newPrimaryCompanyMemberId: support.membership.id,
      keepOldPrimaryAsSupporting: false,
    });
    expect((await listJobsNeedingPrimaryRecovery({ managerUser: manager.user })).jobs).toHaveLength(0);
  });
  it("does not create a Primary recovery notice for a Recruiter without unfinished Primary Jobs", async () => {
    const { support } = await setup();
    await terminateAccount({ targetUserId: support.user.id, actorUserId: new mongoose.Types.ObjectId() });
    expect(await Notification.countDocuments({ type: "RECRUITER_PRIMARY_RECOVERY_REQUIRED" })).toBe(0);
  });
  it("rolls back Platform lock when its required recovery notice cannot be recorded", async () => {
    const { primary } = await setup();
    vi.spyOn(NotificationEvent, "create").mockRejectedValueOnce(new Error("outbox unavailable"));
    await expect(lockAccount({
      targetUserId: primary.user.id,
      actorUserId: new mongoose.Types.ObjectId(),
    })).rejects.toThrow("outbox unavailable");
    expect((await User.findById(primary.user.id)).status).toBe("ACTIVE");
  });
  it("offers only eligible Supporting Recruiters for DRAFT Primary recovery", async () => {
    const { manager, primary, support } = await setup();
    const draft = await Job.create({
      companyId: manager.company._id,
      createdByCompanyMemberId: primary.membership._id,
      primaryRecruiterCompanyMemberId: primary.membership._id,
      supportingRecruiterCompanyMemberIds: [support.membership._id],
      status: "DRAFT",
      title: "Confidential draft",
      salary: { type: "NEGOTIABLE" },
    });
    const agent = createTestAgent();
    const accessToken = await loginAndGetAccessToken(agent, {
      email: manager.user.email,
      password: DEFAULT_PASSWORD,
    });
    const path = `/api/jobs/${draft.id}/team/primary-recovery-options`;
    expect((await agent.get(path).set("Authorization", `Bearer ${accessToken}`)).status).toBe(409);
    await lockAccount({ targetUserId: primary.user.id, actorUserId: new mongoose.Types.ObjectId() });
    const response = await agent.get(path).set("Authorization", `Bearer ${accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.recruiters.map((item) => item.companyMemberId)).toEqual([support.membership.id]);
  });
});
