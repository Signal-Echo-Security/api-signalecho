import { MongoAlertProjection } from "../adapters/storage/mongo-alert-projection.js";
import { rebuildAlertProjection } from "../application/alert-projection.js";
import type { PublishedAlertSnapshotSource } from "../application/alert-projection.js";

export async function refreshMongoAlertProjection(
  source: PublishedAlertSnapshotSource,
  mongoUri: string,
): Promise<number> {
  const projection = new MongoAlertProjection(mongoUri);
  try {
    return await rebuildAlertProjection(source, projection);
  } finally {
    await projection.close();
  }
}
