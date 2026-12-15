import { access } from "node:fs/promises";
import { join } from "node:path";
import { createApp } from "./main.js";
import { communityDatabaseFromEnvironment } from "./community-store.js";

const database = communityDatabaseFromEnvironment();
const webDirectory = process.env.SIGNAL_ECHO_WEB_DIST;
if (webDirectory) {
  if (!database.postgresUrl) throw new Error("Set SIGNAL_ECHO_COMMUNITY_DATABASE_URL for the integrated web app.");
  await access(join(webDirectory, "index.html"));
}

const app = await createApp(database);
if (webDirectory) app.useStaticAssets(webDirectory);
app.enableShutdownHooks();
await app.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? "127.0.0.1");
