import { PostgresCommunityStore } from "../adapters/storage/postgres-community.js";
import { refreshMongoAlertProjection } from "./alert-projection.js";
import { communityDatabaseFromEnvironment } from "./community-store.js";

const { postgresUrl, sqliteFile } = communityDatabaseFromEnvironment();
const mongoUri = process.env.SIGNAL_ECHO_ALERTS_MONGODB_URI;

if (!postgresUrl || sqliteFile || !mongoUri) {
  console.error("Configure PostgreSQL and SIGNAL_ECHO_ALERTS_MONGODB_URI to rebuild the public feed.");
  process.exitCode = 1;
} else {
  try {
    const source = new PostgresCommunityStore(postgresUrl);
    try {
      const count = await refreshMongoAlertProjection(source, mongoUri, process.env.SIGNAL_ECHO_ALERTS_MONGODB_DATABASE);
      console.log(`Public alert projection refreshed (${count} alerts).`);
    } finally {
      await source.onModuleDestroy();
    }
  } catch {
    console.error("The public alert projection could not be refreshed.");
    process.exitCode = 1;
  }
}
