import { MODEL_AUTO_INIT_DISABLED_OPTIONS } from "../../config/mongodb.js";
import { RETIRED_NOTIFICATION_TYPES } from "../../constants/notification-type.js";

const name = "v18-retire-company-support";
const connectionOptions = MODEL_AUTO_INIT_DISABLED_OPTIONS;
const RETIRED_COLLECTIONS = ["supportconversations", "supportmessages"];
const INBOX_COLLECTIONS = ["notifications", "notification_events"];
const retiredFilter = { type: { $in: RETIRED_NOTIFICATION_TYPES } };

const preflight = async (connection) => {
  const counts = {};
  for (const collection of RETIRED_COLLECTIONS) {
    counts[collection] = await connection.db
      .collection(collection)
      .countDocuments();
  }
  for (const collection of INBOX_COLLECTIONS) {
    counts[collection] = {
      retired: await connection.db
        .collection(collection)
        .countDocuments(retiredFilter),
      obsoleteReferences: await connection.db
        .collection(collection)
        .countDocuments({ supportMessageId: { $exists: true } }),
    };
  }
  return counts;
};

// Explicit, narrowly scoped, restart-safe cleanup. Stop old writers first.
// Application conversations/messages and every non-retired notification survive.
const migrate = async (connection) => {
  const before = await preflight(connection);
  for (const collection of INBOX_COLLECTIONS) {
    await connection.db.collection(collection).deleteMany(retiredFilter);
    await connection.db
      .collection(collection)
      .updateMany(
        { supportMessageId: { $exists: true } },
        { $unset: { supportMessageId: "" } },
      );
  }
  for (const collection of RETIRED_COLLECTIONS) {
    try {
      await connection.db.dropCollection(collection);
    } catch (error) {
      if (error.code !== 26 && error.codeName !== "NamespaceNotFound")
        throw error;
    }
  }
  return { before, after: await preflight(connection) };
};

const verify = async (connection) => {
  const counts = await preflight(connection);
  const collections = await connection.db
    .listCollections({}, { nameOnly: true })
    .toArray();
  if (
    RETIRED_COLLECTIONS.some((key) =>
      collections.some((entry) => entry.name === key),
    ) ||
    INBOX_COLLECTIONS.some(
      (key) => counts[key].retired || counts[key].obsoleteReferences,
    )
  ) {
    throw new Error(
      "Retired Company support data remains; rerun cleanup after stopping old writers",
    );
  }
  return counts;
};

export { name, connectionOptions, preflight, migrate, verify };
