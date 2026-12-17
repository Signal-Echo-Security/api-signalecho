import { readFileSync } from "node:fs";
import { CustomException } from "@signalecho/contracts";
import { PostgresCommunityStore } from "../adapters/storage/postgres-community.js";
import { refreshMongoAlertProjection } from "./alert-projection.js";
import { communityDatabaseFromEnvironment, createCommunityStore } from "./community-store.js";

const [command, id, summaryFile] = process.argv.slice(2);
const database = communityDatabaseFromEnvironment();
try {
  const store = createCommunityStore(database);
  if (!store) throw new Error("Missing database configuration.");
  try {
    if (command === "list") {
      console.log(JSON.stringify(await store.pending(), null, 2));
    } else if (command === "publish" && id && summaryFile && await store.publish(id, readFileSync(summaryFile, "utf8"))) {
      console.log("Alert published.");
      const mongoUri = process.env.SIGNAL_ECHO_ALERTS_MONGODB_URI;
      if (mongoUri && store instanceof PostgresCommunityStore) {
        try {
          await refreshMongoAlertProjection(store, mongoUri, process.env.SIGNAL_ECHO_ALERTS_MONGODB_DATABASE);
        } catch {
          console.error("The alert is published in PostgreSQL. MongoDB refresh failed. Run yarn project:alerts.");
          process.exitCode = 1;
        }
      }
    } else if (command === "reject" && id && await store.reject(id)) {
      console.log("Submission rejected.");
    } else {
      console.error("Use list, publish <id> <reviewed-summary-file>, or reject <id> for a pending submission.");
      process.exitCode = 1;
    }
  } finally {
    await store.onModuleDestroy();
  }
} catch (error: unknown) {
  console.error(error instanceof CustomException
    ? "The reviewed alert must meet the public summary rules."
    : "The moderation operation could not be completed. Check the community database configuration.");
  process.exitCode = 1;
}
