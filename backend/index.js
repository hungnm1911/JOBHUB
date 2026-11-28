import SupportConversation from "./src/models/support-conversation.model.js";
import SupportMessage from "./src/models/support-message.model.js";
import Announcement from "./src/models/announcement.model.js";
import AnnouncementRecipient from "./src/models/announcement-recipient.model.js";
import app from "./src/app.js";
import config from "./src/config/index.js";
import logger from "./src/utils/logger.js";

import {
  verifyCloudinaryConnection,
} from "./src/config/cloudinary.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./src/config/mongodb.js";
import { ensureApplicationCollectionInvariants } from "./src/models/application.model.js";
import { ensureCandidateAvailabilityCollection } from "./src/models/candidate-availability.model.js";
import { ensureCandidateCvCollectionInvariants } from "./src/models/candidate-cv.model.js";
import { ensureCompanyCollectionInvariants } from "./src/models/company.model.js";
import { ensureInterviewScheduleCollection } from "./src/models/interview-schedule.model.js";
import { assertJobCollectionInvariantsActive } from "./src/models/job.model.js";
import { ensureJobInvitationCollectionInvariants } from "./src/models/job-invitation.model.js";
import { ensureNotificationEventCollection } from "./src/models/notification-event.model.js";
import { ensureNotificationCollection } from "./src/models/notification.model.js";
import { ensureSavedJobCollection } from "./src/models/saved-job.model.js";
import {
  attachRealtimeDistribution,
  closeRealtimeDistribution,
} from "./src/sockets/index.js";
import {
  startJobInvitationExpirationWorker,
  stopJobInvitationExpirationWorker,
} from "./src/workers/job-invitation-expiration.worker.js";
import {
  startNotificationRecoveryWorker,
  stopNotificationRecoveryWorker,
} from "./src/workers/notification-recovery.worker.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let httpServer = null;
let isShuttingDown = false;

const startHttpServer = () => {
  return new Promise((resolve, reject) => {
    const server = app.listen(config.port, "0.0.0.0");

    const handleListening = () => {
      server.off("error", handleStartupError);

      resolve(server);
    };

    const handleStartupError = (error) => {
      server.off("listening", handleListening);

      reject(error);
    };

    server.once("listening", handleListening);
    server.once("error", handleStartupError);
  });
};

const closeHttpServer = async () => {
  if (!httpServer) {
    return;
  }

  if (!httpServer.listening) {
    httpServer = null;

    return;
  }

  await new Promise((resolve, reject) => {
    httpServer.close((error) => {
      if (error) {
        reject(error);

        return;
      }

      resolve();
    });
  });

  httpServer = null;

  logger.info("HTTP server closed.");
};

const shutdown = async ({
  reason,
  exitCode = 0,
}) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info(`Shutting down application: ${reason}`);

  const forceShutdownTimer = setTimeout(() => {
    logger.error(
      `Graceful shutdown exceeded ${SHUTDOWN_TIMEOUT_MS}ms. Forcing exit.`,
    );

    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  forceShutdownTimer.unref();

  let finalExitCode = exitCode;

  try {
    await closeRealtimeDistribution();
  } catch (error) {
    finalExitCode = 1;

    logger.error("Failed to close realtime distribution", { error });
  }

  try {
    await closeHttpServer();
  } catch (error) {
    finalExitCode = 1;

    logger.error("Failed to close HTTP server", { error });
  }

  try {
    await stopNotificationRecoveryWorker();
  } catch (error) {
    finalExitCode = 1;

    logger.error("Failed to stop Notification recovery worker", { error });
  }

  try {
    await stopJobInvitationExpirationWorker();
  } catch (error) {
    finalExitCode = 1;

    logger.error("Failed to stop Job Invitation expiration worker", { error });
  }

  try {
    await disconnectDatabase();
  } catch (error) {
    finalExitCode = 1;

    logger.error("Failed to disconnect from MongoDB", { error });
  }

  clearTimeout(forceShutdownTimer);

  process.exitCode = finalExitCode;

  if (finalExitCode === 0) {
    logger.info("Application shut down successfully.");
  } else {
    logger.error("Application shut down with errors.");
  }
};

const startServer = async () => {
  await connectDatabase();
  await ensureCompanyCollectionInvariants();
  await assertJobCollectionInvariantsActive();
  await ensureCandidateCvCollectionInvariants();
  await ensureApplicationCollectionInvariants();
  await ensureJobInvitationCollectionInvariants();
  await ensureCandidateAvailabilityCollection();
  await ensureInterviewScheduleCollection();
  await ensureNotificationEventCollection();
  await Promise.all([Announcement.init(), AnnouncementRecipient.init(), SupportConversation.init(), SupportMessage.init()]);
  await ensureNotificationCollection();
  await ensureSavedJobCollection();

  await verifyCloudinaryConnection();

  httpServer = await startHttpServer();
  attachRealtimeDistribution(httpServer);
  startNotificationRecoveryWorker();
  startJobInvitationExpirationWorker();

  httpServer.on("error", (error) => {
    logger.error("HTTP server error", { error });

    void shutdown({
      reason: "HTTP server error",
      exitCode: 1,
    });
  });

  logger.info(`Server is running at http://localhost:${config.port}/api`);
};

process.once("SIGINT", () => {
  void shutdown({
    reason: "SIGINT received",
  });
});

process.once("SIGTERM", () => {
  void shutdown({
    reason: "SIGTERM received",
  });
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception", { error });

  if (isShuttingDown) {
    process.exit(1);
  }

  void shutdown({
    reason: "Uncaught exception",
    exitCode: 1,
  });
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", { error: reason });
  
  if (isShuttingDown) {
    process.exit(1);
  }

  void shutdown({
    reason: "Unhandled promise rejection",
    exitCode: 1,
  });
});

try {
  await startServer();
} catch (error) {
  logger.error("Error starting the server", { error });

  await shutdown({
    reason: "Server startup failed",
    exitCode: 1,
  });
}
