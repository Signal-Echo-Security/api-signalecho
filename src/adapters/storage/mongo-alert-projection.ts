import { MongoClient } from "mongodb";
import { parsePublishedAlerts } from "@signalecho/contracts";
import type { PublishedAlert } from "@signalecho/contracts";
import type { PublishedAlertProjection } from "../../application/alert-projection.js";

interface PublicAlertFeedDocument {
  readonly _id: "published";
  readonly schemaVersion: 1;
  readonly rebuildVersion: number;
  readonly alerts: readonly PublishedAlert[];
}

export class MongoAlertProjection implements PublishedAlertProjection {
  private readonly client: MongoClient;

  constructor(uri: string, private readonly databaseName = "signalecho") {
    if (databaseName.trim() === "") throw new Error("The MongoDB projection database name must not be blank.");
    this.client = new MongoClient(uri, {
      appName: "signal-echo-public-alert-projection",
      maxPoolSize: 2,
      serverSelectionTimeoutMS: 3000,
      socketTimeoutMS: 5000,
      writeConcern: { w: "majority" },
    });
  }

  async replace(alerts: readonly PublishedAlert[]): Promise<void> {
    const publicAlerts = parsePublishedAlerts(alerts);
    const feed = this.client.db(this.databaseName).collection<PublicAlertFeedDocument>("public_alert_feed");
    const reservation = await feed.findOneAndUpdate(
      { _id: "published" },
      { $inc: { rebuildVersion: 1 }, $setOnInsert: { schemaVersion: 1, alerts: [] } },
      { upsert: true, returnDocument: "after", projection: { rebuildVersion: 1 } },
    );
    if (!reservation) throw new Error("The public feed rebuild could not reserve a version.");

    // A request that arrives late after a timeout cannot replace a newer snapshot.
    const result = await feed.updateOne(
      { _id: "published", rebuildVersion: reservation.rebuildVersion },
      { $set: { alerts: publicAlerts } },
    );
    if (result.matchedCount !== 1) throw new Error("A newer build superseded the public feed refresh.");
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}
