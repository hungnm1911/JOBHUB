import { beforeAll, afterAll, afterEach, describe, it, expect } from "vitest";
import {
  connectTestDatabase,
  disconnectTestDatabase,
  clearDatabase,
  createTestAgent,
} from "../helpers/database.js";
import {
  createVerifiedUser,
  createApprovedActiveCompanyFields,
  createCompanyStaffWithMembership,
  loginAndGetAccessToken,
} from "../helpers/auth-fixtures.js";
import { getPlatformStatistics } from "../../src/services/platform-admin.service.js";
const setup = async () => {
  const agent = createTestAgent();
  const admin = await createVerifiedUser({
    email: "support-admin@test.com",
    role: "PLATFORM_ADMIN",
  });
  const manager = await createCompanyStaffWithMembership({
    email: "support-manager@test.com",
    status: "ACTIVE",
    emailVerifiedAt: new Date(),
    company: createApprovedActiveCompanyFields({
      name: "Acme",
      businessRegistrationNumber: "9876543210",
      reviewedByUserId: admin.user._id,
    }),
  });
  const token = await loginAndGetAccessToken(agent, {
    email: admin.user.email,
    password: admin.password,
  });
  return { agent, admin, manager, token };
};
describe("V18 platform statistics", () => {
  beforeAll(connectTestDatabase);
  afterEach(clearDatabase);
  afterAll(disconnectTestDatabase);
  it("returns zero-filled canonical breakdowns and resolves Manager actorType independently of raw role", async () => {
    const empty = await getPlatformStatistics();
    expect(empty.users.total).toBe(0);
    expect(empty.jobs.byStatus).toMatchObject({
      DRAFT: 0,
      PUBLISHED: 0,
      CLOSED: 0,
    });
    const { agent, token } = await setup();
    const response = await agent
      .get("/api/platform-admin/statistics")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.statistics.users).toMatchObject({
      total: 2,
      byActorType: {
        PLATFORM_ADMIN: 1,
        COMPANY_MANAGER: 1,
        RECRUITER: 0,
        UNRESOLVED: 0,
      },
    });
    expect(response.body.statistics.companies.total).toBe(1);
    expect(response.body.statistics.applications.total).toBe(0);
  });
  it("keeps aggregate reads Admin-only and rejects unsupported queries", async () => {
    const { agent, token } = await setup();
    const candidate = await createVerifiedUser({
      email: "candidate-statistics@test.com",
    });
    const candidateToken = await loginAndGetAccessToken(agent, {
      email: candidate.user.email,
      password: candidate.password,
    });
    expect(
      (
        await agent
          .get("/api/platform-admin/statistics")
          .set("Authorization", `Bearer ${candidateToken}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await agent
          .get("/api/platform-admin/statistics?from=2020")
          .set("Authorization", `Bearer ${token}`)
      ).status,
    ).toBe(400);
  });
});
