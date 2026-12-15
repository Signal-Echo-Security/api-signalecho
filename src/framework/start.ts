import { createApp } from "./main.js";
import { communityDatabaseFromEnvironment } from "./community-store.js";

const app = await createApp(communityDatabaseFromEnvironment());
app.enableShutdownHooks();
await app.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? "127.0.0.1");
