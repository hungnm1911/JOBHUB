import mongoose from "mongoose";

import NOTIFICATION_TYPE from "../constants/notification-type.js";
import { assertNotificationReferenceInvariant } from "./notification-event.model.js";

const { Schema, model } = mongoose;

const NOTIFICATION_TYPE_VALUES = Object.values(NOTIFICATION_TYPE);

const isNonEmptyTrimmedString = (value) => {
  return typeof value === "string" && value.trim() !== "";
};

const notificationSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "NotificationEvent",
      required: true,
      immutable: true,
    },
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      immutable: true,
    },
    type: {
      type: String,
      required: true,
      immutable: true,
      enum: {
        values: NOTIFICATION_TYPE_VALUES,
        message: "type must use canonical Notification values",
      },
    },
    content: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
      validate: {
        validator: isNonEmptyTrimmedString,
        message: "content must be a non-empty string",
      },
    },
    announcementId: {
      type: Schema.Types.ObjectId,
      ref: "Announcement",
      default: null,
      immutable: true,
    },
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      default: null,
      immutable: true,
    },
    recruiterUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      immutable: true,
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      default: null,
      immutable: true,
    },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      default: null,
      immutable: true,
    },
    jobInvitationId: {
      type: Schema.Types.ObjectId,
      ref: "JobInvitation",
      default: null,
      immutable: true,
    },
    messageId: {
      type: Schema.Types.ObjectId,
      ref: "Message",
      default: null,
      immutable: true,
    },
    interviewScheduleId: {
      type: Schema.Types.ObjectId,
      ref: "InterviewSchedule",
      default: null,
      immutable: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "notifications",
  },
);

notificationSchema.pre("validate", function enforceNotificationInvariants() {
  const referenceError = assertNotificationReferenceInvariant(this);

  if (referenceError) {
    this.invalidate("type", referenceError);
  }
});

notificationSchema.index({ recipientUserId: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ recipientUserId: 1, readAt: 1 });
notificationSchema.index({ eventId: 1, recipientUserId: 1 }, { unique: true });

const Notification = model("Notification", notificationSchema);

const ensureNotificationCollection = async (
  connection = mongoose.connection,
) => {
  if (connection.readyState !== 1) {
    throw new Error(
      "MongoDB connection must be ready before ensuring Notification collection",
    );
  }

  await Notification.init();
};

export {
  assertNotificationReferenceInvariant,
  ensureNotificationCollection,
  notificationSchema,
};
export default Notification;
