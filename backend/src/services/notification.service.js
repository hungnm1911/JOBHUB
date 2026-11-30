import CompanyMember from "../models/company-member.model.js";
import User from "../models/user.model.js";
import COMPANY_MEMBER_ROLE from "../constants/company-member-role.js";
import COMPANY_MEMBER_STATUS from "../constants/company-member-status.js";
import USER_ROLE from "../constants/user-role.js";
import USER_STATUS from "../constants/user-status.js";
import { RETIRED_NOTIFICATION_TYPES } from "../constants/notification-type.js";
import { escapeRegex } from "../utils/escape-regex.js";
import mongoose from "mongoose";

import NotificationEvent from "../models/notification-event.model.js";
import Notification from "../models/notification.model.js";
import { emitNotificationToRecipient } from "../sockets/index.js";
import { paginationMetadata } from "../utils/list-query.js";
import AppError from "../utils/app-error.js";
import logger from "../utils/logger.js";

const DEFAULT_RECOVERY_BATCH_SIZE = 100;

const isDuplicateKeyError = (error) => error?.code === 11000;

const emitMaterializedNotification = (notification) => {
  try {
    emitNotificationToRecipient({
      recipientUserId: notification.recipientUserId,
      notification,
    });
  } catch (error) {
    // Realtime fan-out is best-effort and must not fail materialization.
    logger.warn("Notification realtime emit failed", {
      notificationId: notification._id,
      error,
    });
  }
};

const assertNotificationIdFormat = (notificationId) => {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw new AppError(404, "Notification not found");
  }
};

const findNotificationForRecipient = async ({
  notificationId,
  recipientUserId,
}) => {
  assertNotificationIdFormat(notificationId);

  const notification = await Notification.findOne({
    _id: notificationId,
    recipientUserId,
    type: { $nin: RETIRED_NOTIFICATION_TYPES },
  });

  if (!notification) {
    throw new AppError(404, "Notification not found");
  }

  return notification;
};

const listNotificationsForRecipient = async ({ recipientUserId }) => {
  return Notification.find({
    recipientUserId,
    type: { $nin: RETIRED_NOTIFICATION_TYPES },
  }).sort({ createdAt: -1, _id: -1 });
};

const listNotificationPageForRecipient = async ({
  recipientUserId,
  options,
}) => {
  if (!options)
    return {
      notifications: await listNotificationsForRecipient({ recipientUserId }),
    };
  const filter = {
    recipientUserId,
    type: {
      $nin: RETIRED_NOTIFICATION_TYPES,
      ...(options.type ? { $eq: options.type } : {}),
    },
    ...(options.readState
      ? { readAt: options.readState === "READ" ? { $ne: null } : null }
      : {}),
    ...(options.q
      ? { content: { $regex: escapeRegex(options.q), $options: "i" } }
      : {}),
  };
  const [notifications, total] = await Promise.all([
    Notification.find(filter)
      .sort(options.sort)
      .skip(options.skip)
      .limit(options.limit),
    Notification.countDocuments(filter),
  ]);
  return { notifications, pagination: paginationMetadata(options, total) };
};

const countUnreadNotificationsForRecipient = async ({ recipientUserId }) => {
  return Notification.countDocuments({
    recipientUserId,
    type: { $nin: RETIRED_NOTIFICATION_TYPES },
    readAt: null,
  });
};

const openNotificationForRecipient = async ({
  notificationId,
  recipientUserId,
  now = new Date(),
}) => {
  assertNotificationIdFormat(notificationId);

  const newlyReadNotification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      recipientUserId,
      type: { $nin: RETIRED_NOTIFICATION_TYPES },
      readAt: null,
    },
    {
      $set: { readAt: now },
    },
    {
      returnDocument: "after",
    },
  );

  if (newlyReadNotification) {
    return newlyReadNotification;
  }

  return findNotificationForRecipient({ notificationId, recipientUserId });
};

const createNotificationEvent = async ({
  eventKey,
  type,
  actorUserId = null,
  announcementId = null,
  companyId = null,
  jobId = null,
  recruiterUserId = null,
  applicationId = null,
  jobInvitationId = null,
  messageId = null,
  interviewScheduleId = null,
  recipients,
  session = null,
}) => {
  const eventAttributes = {
    eventKey,
    type,
    actorUserId,
    announcementId,
    companyId,
    jobId,
    recruiterUserId,
    applicationId,
    jobInvitationId,
    messageId,
    interviewScheduleId,
    recipients,
  };

  try {
    const [event] = await NotificationEvent.create([eventAttributes], {
      session,
    });

    return { event, created: true };
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    const event = await NotificationEvent.findOne({ eventKey }).session(
      session,
    );

    if (!event || RETIRED_NOTIFICATION_TYPES.includes(event.type)) {
      throw error;
    }

    return { event, created: false };
  }
};

const materializeNotificationEvent = async ({
  eventId,
  session = null,
  now = new Date(),
}) => {
  const event = await NotificationEvent.findById(eventId).session(session);

  if (!event || RETIRED_NOTIFICATION_TYPES.includes(event.type)) {
    return null;
  }

  for (const recipient of event.recipients) {
    try {
      const writeResult = await Notification.updateOne(
        {
          eventId: event._id,
          recipientUserId: recipient.recipientUserId,
        },
        {
          $setOnInsert: {
            eventId: event._id,
            recipientUserId: recipient.recipientUserId,
            actorUserId: event.actorUserId,
            type: event.type,
            content: recipient.content,
            announcementId: event.announcementId,
            companyId: event.companyId,
            jobId: event.jobId,
            recruiterUserId: event.recruiterUserId,
            applicationId: event.applicationId,
            jobInvitationId: event.jobInvitationId,
            messageId: event.messageId,
            interviewScheduleId: event.interviewScheduleId,
            readAt: null,
          },
        },
        {
          upsert: true,
          session,
          setDefaultsOnInsert: true,
        },
      );

      if (!session && writeResult.upsertedCount === 1) {
        const durableNotification = await Notification.findOne({
          eventId: event._id,
          recipientUserId: recipient.recipientUserId,
        });

        if (durableNotification) {
          emitMaterializedNotification(durableNotification);
        }
      }
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }
    }
  }

  const recipientUserIds = event.recipients.map(
    ({ recipientUserId }) => recipientUserId,
  );
  const durableNotificationCount = await Notification.countDocuments({
    eventId: event._id,
    recipientUserId: { $in: recipientUserIds },
  }).session(session);

  if (durableNotificationCount !== recipientUserIds.length) {
    return event;
  }

  await NotificationEvent.updateOne(
    {
      _id: event._id,
      materializedAt: null,
    },
    {
      $set: { materializedAt: now },
    },
    { session },
  );

  return NotificationEvent.findById(event._id).session(session);
};

const recoverPendingNotificationEvents = async ({
  limit = DEFAULT_RECOVERY_BATCH_SIZE,
  now = new Date(),
} = {}) => {
  const pendingEvents = await NotificationEvent.find({
    materializedAt: null,
    type: { $nin: RETIRED_NOTIFICATION_TYPES },
  })
    .sort({ createdAt: 1, _id: 1 })
    .limit(limit);
  const recoveredEventIds = [];
  const failedEventIds = [];

  for (const event of pendingEvents) {
    try {
      await materializeNotificationEvent({
        eventId: event._id,
        now,
      });
      recoveredEventIds.push(event._id);
    } catch (error) {
      failedEventIds.push(event._id);
      logger.warn("Notification event recovery failed", {
        notificationEventId: event._id,
        error,
      });
    }
  }

  return {
    recoveredEventIds,
    failedEventIds,
  };
};

// Source services pass a trusted Company identity inside their own transaction.
const getCompanyManagerNotificationRecipient = async ({
  companyId,
  actorUserId = null,
  content,
  session = null,
  includeActor = false,
}) => {
  if (!companyId) return null;
  const member = await CompanyMember.findOne({
    companyId,
    role: COMPANY_MEMBER_ROLE.COMPANY_MANAGER,
    status: COMPANY_MEMBER_STATUS.ACTIVE,
  }).session(session);
  if (
    !member ||
    (!includeActor &&
      actorUserId &&
      String(member.userId) === String(actorUserId))
  )
    return null;
  const user = await User.findOne({
    _id: member.userId,
    role: USER_ROLE.COMPANY_STAFF,
    status: USER_STATUS.ACTIVE,
    mustChangePassword: false,
    emailVerifiedAt: { $ne: null },
  }).session(session);
  return user ? { recipientUserId: user._id, content } : null;
};
const createCompanyManagerNotificationEvent = async ({
  eventKey,
  type,
  companyId,
  jobId = null,
  recruiterUserId = null,
  actorUserId = null,
  content,
  session,
}) => {
  const recipient = await getCompanyManagerNotificationRecipient({
    companyId,
    actorUserId,
    content,
    session,
    includeActor: true,
  });
  if (!recipient) return null;
  const { event } = await createNotificationEvent({
    eventKey,
    type,
    companyId,
    jobId,
    recruiterUserId,
    actorUserId,
    recipients: [recipient],
    session,
  });
  return event;
};
const materializeNotificationEventBestEffort = async (event) => {
  if (!event) return;
  try {
    await materializeNotificationEvent({ eventId: event._id });
  } catch (error) {
    logger.warn("Notification remains pending for recovery", {
      eventId: event._id,
      error,
    });
  }
};

export {
  getCompanyManagerNotificationRecipient,
  createCompanyManagerNotificationEvent,
  materializeNotificationEventBestEffort,
  listNotificationPageForRecipient,
  DEFAULT_RECOVERY_BATCH_SIZE,
  countUnreadNotificationsForRecipient,
  createNotificationEvent,
  findNotificationForRecipient,
  listNotificationsForRecipient,
  materializeNotificationEvent,
  openNotificationForRecipient,
  recoverPendingNotificationEvents,
};
