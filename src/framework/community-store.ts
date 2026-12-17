import { PostgresCommunityStore } from "../adapters/storage/postgres-community.js";
import { SqliteCommunityStore } from "../adapters/storage/sqlite-community.js";
import type { ModeratedCommunityStore } from "../application/community.js";

export interface CommunityDatabase {
  readonly postgresUrl?: string;
  readonly sqliteFile?: string;
}

export function communityDatabaseFromEnvironment(): CommunityDatabase {
  return {
    postgresUrl: process.env.SIGNAL_ECHO_COMMUNITY_DATABASE_URL,
    sqliteFile: process.env.SIGNAL_ECHO_LOCAL_COMMUNITY_DB,
  };
}

export function createCommunityStore(options: CommunityDatabase): ModeratedCommunityStore | null {
  if (options.postgresUrl && options.sqliteFile) {
    throw new Error("Configure only one community database.");
  }
  if (options.postgresUrl) return new PostgresCommunityStore(options.postgresUrl);
  return options.sqliteFile ? new SqliteCommunityStore(options.sqliteFile) : null;
}
