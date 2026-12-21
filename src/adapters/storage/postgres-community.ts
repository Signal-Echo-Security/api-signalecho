import { Pool } from "pg";
import type { PoolClient } from "pg";
import { parseCommunitySubmission, parsePublishedAlerts } from "@signalecho/contracts";
import type { CommunitySubmission, PublishedAlert } from "@signalecho/contracts";
import type { PublishedAlertSnapshotSource } from "../../application/alert-projection.js";
import type { ModeratedCommunityStore } from "../../application/community.js";

export class PostgresCommunityStore implements ModeratedCommunityStore, PublishedAlertSnapshotSource {
  private readonly pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 4, connectionTimeoutMillis: 2500, statement_timeout: 3500 });
    this.pool.on("error", () => console.error("An idle community database connection was closed."));
  }

  async submit({ id, kind, summary }: CommunitySubmission): Promise<void> {
    await this.pool.query(`
      INSERT INTO signalecho_community.alerts (id, kind, summary)
      VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING
    `, [id, kind, summary]);
  }

  async published(): Promise<PublishedAlert[]> {
    return this.readPublished(this.pool);
  }

  async withPublishedSnapshot<T>(copy: (alerts: readonly PublishedAlert[]) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    // Only a completed transaction can safely return its connection to the pool.
    let committed = false;
    try {
      await client.query("BEGIN");
      // Serialize snapshots before reading so a slow rebuild cannot overwrite a newer feed.
      await client.query("SELECT pg_advisory_xact_lock(hashtext('signalecho_community.public_feed'))");
      const result = await copy(await this.readPublished(client));
      await client.query("COMMIT");
      committed = true;
      return result;
    } finally {
      client.release(!committed);
    }
  }

  async ready(): Promise<void> {
    await this.pool.query("SELECT 1 FROM signalecho_community.alerts LIMIT 0");
  }

  async pending(): Promise<CommunitySubmission[]> {
    const { rows } = await this.pool.query(`
      SELECT id, kind, summary FROM signalecho_community.alerts
      WHERE state = 'pending' ORDER BY submitted_at, id LIMIT 100
    `);
    return rows.map(parseCommunitySubmission);
  }

  async publish(id: string, reviewedSummary: string): Promise<boolean> {
    const { rows: [row] } = await this.pool.query(`
      SELECT id, kind FROM signalecho_community.alerts WHERE id = $1 AND state = 'pending'
    `, [id]);
    if (!row) return false;
    const { summary } = parseCommunitySubmission({ ...row, summary: reviewedSummary });
    const result = await this.pool.query(`
      UPDATE signalecho_community.alerts SET summary = $2, state = 'published', published_at = now()
      WHERE id = $1 AND state = 'pending'
    `, [id, summary]);
    return result.rowCount === 1;
  }

  async reject(id: string): Promise<boolean> {
    const result = await this.pool.query(`
      UPDATE signalecho_community.alerts SET summary = NULL, state = 'rejected'
      WHERE id = $1 AND state = 'pending'
    `, [id]);
    return result.rowCount === 1;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  private async readPublished(connection: Pick<PoolClient, "query">): Promise<PublishedAlert[]> {
    const { rows } = await connection.query<CommunitySubmission & { publishedAt: Date }>(`
      SELECT id, kind, summary, published_at AS "publishedAt" FROM signalecho_community.alerts
      WHERE state = 'published' ORDER BY published_at DESC, id DESC LIMIT 50
    `);
    return parsePublishedAlerts(rows.map((row) => ({ ...row, publishedAt: row.publishedAt.toISOString() })));
  }
}
