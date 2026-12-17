import { MongoAlertProjection } from "../adapters/storage/mongo-alert-projection.js";
import { rebuildAlertProjection } from "../application/alert-projection.js";
import type { PublishedAlertSnapshotSource } from "../application/alert-projection.js";

export async function refreshMongoAlertProjection(
  source: PublishedAlertSnapshotSource,
  mongoUri: string,
  databaseName?: string,
): Promise<number> {
  const projection = new MongoAlertProjection(mongoUri, databaseName);
  try {
    return await rebuildAlertProjection(source, projection);
  } finally {
    await projection.close();
  }
}
