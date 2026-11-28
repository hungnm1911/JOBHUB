import mongoose from "mongoose";
import { beforeAll, afterAll, afterEach, describe, it, expect } from "vitest";
import {
  connectTestDatabase,
  disconnectTestDatabase,
  clearDatabase,
  createTestAgent,
} from "../helpers/database.js";
import {
  createVerifiedUser,
  loginAndGetAccessToken,
} from "../helpers/auth-fixtures.js";
import { RETIRED_NOTIFICATION_TYPES } from "../../src/constants/notification-type.js";
import {
  preflight,
  migrate,
  verify,
} from "../../src/database/migrations/v18-retire-company-support.js";
import Notification from "../../src/models/notification.model.js";
import NotificationEvent from "../../src/models/notification-event.model.js";
import {
  materializeNotificationEvent,
  recoverPendingNotificationEvents,
  createNotificationEvent,
} from "../../src/services/notification.service.js";

const objectId = () => new mongoose.Types.ObjectId();
const retiredType = RETIRED_NOTIFICATION_TYPES[0];
const seedRetired = async (recipientUserId) => {
  const eventId = objectId();
  const notificationId = objectId();
  const messageId = objectId();
  await mongoose.connection
    .collection("supportmessages")
    .insertOne({ _id: messageId, content: "Retired message" });
  await mongoose.connection
    .collection("supportconversations")
    .insertOne({ _id: objectId() });
  await NotificationEvent.collection.insertOne({
    _id: eventId,
    type: retiredType,
    eventKey: `retired:${eventId}`,
    companyId: objectId(),
    supportMessageId: messageId,
    recipients: [{ recipientUserId, content: "Retired" }],
    materializedAt: null,
    createdAt: new Date(),
  });
  await Notification.collection.insertOne({
    _id: notificationId,
    eventId,
    type: retiredType,
    recipientUserId,
    supportMessageId: messageId,
    content: "Retired",
    readAt: null,
    createdAt: new Date(),
  });
  return { eventId, notificationId };
};

describe("V18 support retirement", () => {
  beforeAll(connectTestDatabase);
  afterEach(clearDatabase);
  afterAll(disconnectTestDatabase);

  it("removes all support HTTP entry points for both Admin and Manager paths", async () => {
    const agent = createTestAgent();
    const companyId = objectId();
    for (const path of [
      "/api/platform-admin/support-conversations",
      `/api/platform-admin/companies/${companyId}/support/messages`,
      "/api/company/support/messages",
    ]) {
      expect((await agent.get(path)).status).toBe(404);
      expect(
        (
          await agent
            .post(path)
            .send({ content: "No", clientRequestId: "retired" })
        ).status,
      ).toBe(404);
    }
  });

  it("hides legacy inbox/count/fetch/open and never rematerializes retired pending events", async () => {
    const agent = createTestAgent();
    const { user, password } = await createVerifiedUser({
      email: "retired-admin@example.com",
      role: "PLATFORM_ADMIN",
    });
    const token = await loginAndGetAccessToken(agent, {
      email: user.email,
      password,
    });
    const { notificationId, eventId } = await seedRetired(user._id);
    const auth = { Authorization: `Bearer ${token}` };
    const list = await agent
      .get("/api/notifications?page=1&limit=20")
      .set(auth);
    expect(list.body.notifications).toEqual([]);
    expect(list.body.pagination.total).toBe(0);
    expect(list.body.unreadCount).toBe(0);
    expect(
      (await agent.get("/api/notifications").set(auth)).body.notifications,
    ).toEqual([]);
    expect(
      (await agent.get("/api/notifications/unread-count").set(auth)).body
        .unreadCount,
    ).toBe(0);
    expect(
      (await agent.get(`/api/notifications/${notificationId}`).set(auth))
        .status,
    ).toBe(404);
    expect(
      (await agent.post(`/api/notifications/${notificationId}/open`).set(auth))
        .status,
    ).toBe(404);
    expect(
      (await agent.get(`/api/notifications?type=${retiredType}`).set(auth))
        .status,
    ).toBe(400);
    await Notification.collection.deleteMany({ eventId });
    expect(await materializeNotificationEvent({ eventId })).toBeNull();
    const recovery = await recoverPendingNotificationEvents();
    expect(recovery.recoveredEventIds).not.toContainEqual(eventId);
    expect(await Notification.countDocuments()).toBe(0);
  });

  it("preflights without writes, cleans only retired data, preserves Application chat and is idempotent", async () => {
    const { user } = await createVerifiedUser();
    await seedRetired(user._id);
    const { event } = await createNotificationEvent({
      eventKey: "keep-application-chat",
      type: "CHAT_MESSAGE_CREATED",
      applicationId: objectId(),
      messageId: objectId(),
      recipients: [
        { recipientUserId: user._id, content: "Keep original chat" },
      ],
    });
    await materializeNotificationEvent({ eventId: event._id });
    const retained = await Notification.findOne({ eventId: event._id }).lean();
    await Notification.collection.updateOne(
      { _id: retained._id },
      { $set: { supportMessageId: null } },
    );
    await NotificationEvent.collection.updateOne(
      { _id: event._id },
      { $set: { supportMessageId: null } },
    );
    const chat = { _id: objectId(), applicationId: objectId() };
    const message = {
      _id: objectId(),
      conversationId: chat._id,
      content: "Untouched Application chat",
    };
    await mongoose.connection.collection("conversations").insertOne(chat);
    await mongoose.connection.collection("messages").insertOne(message);
    const report = await preflight(mongoose.connection);
    expect(report.supportmessages).toBe(1);
    expect(report.notifications.retired).toBe(1);
    expect(await Notification.countDocuments()).toBe(2);
    await migrate(mongoose.connection);
    await verify(mongoose.connection);
    expect(await Notification.findById(retained._id).lean()).toEqual(retained);
    expect(await NotificationEvent.findById(event._id)).not.toBeNull();
    expect(
      await mongoose.connection
        .collection("conversations")
        .findOne({ _id: chat._id }),
    ).toEqual(chat);
    expect(
      await mongoose.connection
        .collection("messages")
        .findOne({ _id: message._id }),
    ).toEqual(message);
    await migrate(mongoose.connection);
    await verify(mongoose.connection);
  });
});
