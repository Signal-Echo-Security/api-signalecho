import { readFile } from "node:fs/promises";
import { Client } from "pg";

const connectionString = process.env.SIGNAL_ECHO_MIGRATION_DATABASE_URL;
if (!connectionString) {
  console.error("Set SIGNAL_ECHO_MIGRATION_DATABASE_URL for the migration role.");
  process.exitCode = 1;
} else {
  const client = new Client({ connectionString, connectionTimeoutMillis: 5000, statement_timeout: 30000 });
  try {
    const sql = await readFile(new URL("../../migrations/001-community.sql", import.meta.url), "utf8");
    await client.connect();
    await client.query(sql);
    console.log("Community schema is ready.");
  } catch {
    console.error("The community database migration could not be completed.");
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
