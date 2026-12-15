import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseCommunitySubmission, parsePublishedAlerts } from "@signalecho/contracts";
import type { CommunitySubmission, PublishedAlert } from "@signalecho/contracts";
import type { ModeratedCommunityStore } from "../../application/community.js";

export class SqliteCommunityStore implements ModeratedCommunityStore {
  private readonly database: DatabaseSync;

  constructor(filename: string) {
    if (filename !== ":memory:") {
      mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
      closeSync(openSync(filename, "a", 0o600));
    }
    this.database = new DatabaseSync(filename);
    this.database.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS community_alerts (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        summary TEXT,
        state TEXT NOT NULL CHECK (state IN ('pending', 'published', 'rejected')),
        submitted_at TEXT NOT NULL,
        published_at TEXT
      );
    `);
  }

  submit({ id, kind, summary }: CommunitySubmission): void {
    this.database.prepare(`
      INSERT INTO community_alerts (id, kind, summary, state, submitted_at)
      VALUES (?, ?, ?, 'pending', ?) ON CONFLICT(id) DO NOTHING
    `).run(id, kind, summary, new Date().toISOString());
  }

  published(): PublishedAlert[] {
    return parsePublishedAlerts(this.database.prepare(`
      SELECT id, kind, summary, published_at AS publishedAt FROM community_alerts
      WHERE state = 'published' ORDER BY published_at DESC, id DESC LIMIT 50
    `).all());
  }

  ready(): void {
    this.database.prepare("SELECT 1 FROM community_alerts LIMIT 0").get();
  }

  pending(): CommunitySubmission[] {
    return this.database.prepare(`
      SELECT id, kind, summary FROM community_alerts WHERE state = 'pending'
      ORDER BY submitted_at, id LIMIT 100
    `).all().map(parseCommunitySubmission);
  }

  publish(id: string, reviewedSummary: string): boolean {
    const row = this.database.prepare(`
      SELECT id, kind FROM community_alerts WHERE id = ? AND state = 'pending'
    `).get(id);
    if (!row) return false;
    const { summary } = parseCommunitySubmission({ ...row, summary: reviewedSummary });
    return Number(this.database.prepare(`
      UPDATE community_alerts SET summary = ?, state = 'published', published_at = ?
      WHERE id = ? AND state = 'pending'
    `).run(summary, new Date().toISOString(), id).changes) === 1;
  }

  reject(id: string): boolean {
    return Number(this.database.prepare(`
      UPDATE community_alerts SET summary = NULL, state = 'rejected'
      WHERE id = ? AND state = 'pending'
    `).run(id).changes) === 1;
  }

  onModuleDestroy(): void {
    this.database.close();
  }
}
