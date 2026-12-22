import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { NestFactory } from "@nestjs/core";
import { SqliteCommunityStore } from "../dist/adapters/storage/sqlite-community.js";

const exec = promisify(execFile);
const postgresUrl = process.env.SIGNAL_ECHO_TEST_DATABASE_URL;

function command(name, args = [], overrides = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("SIGNAL_ECHO_")) delete env[key];
  }
  return exec(process.execPath, ["dist/framework/" + name + ".js", ...args], {
    env: { ...env, ...overrides }, timeout: 60000,
  });
}

function fails(request, pattern) {
  return assert.rejects(request, (error) => {
    assert.equal(error.code, 1);
    assert.match(error.stderr, pattern);
    return true;
  });
}

test("commands report missing configuration and suppress migration connection details", async () => {
  await fails(command("moderate"), /Check the community database configuration/);
  await fails(command("project-alerts"), /Configure PostgreSQL/);
  await fails(command("migrate"), /Set SIGNAL_ECHO_MIGRATION_DATABASE_URL/);
  await fails(command("start", [], { SIGNAL_ECHO_WEB_DIST: "dist" }), /Set SIGNAL_ECHO_COMMUNITY_DATABASE_URL/);
  const invalid = { SIGNAL_ECHO_MIGRATION_DATABASE_URL: "postgresql://127.0.0.1:1/missing" };
  await fails(command("migrate", [], invalid), /migration could not be completed/);
});

test("the reviewed schema migration is repeatable", { skip: !postgresUrl }, async () => {
  const { stdout } = await command("migrate", [], { SIGNAL_ECHO_MIGRATION_DATABASE_URL: postgresUrl });
  assert.match(stdout, /schema is ready/);
});

test("the moderation CLI validates the public summary and rejects repeated decisions", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "echo-cli-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const sqliteFile = join(folder, "alerts.sqlite");
  const file = join(folder, "review.txt");
  const moderate = (...args) => command("moderate", args, { SIGNAL_ECHO_LOCAL_COMMUNITY_DB: sqliteFile });
  const first = randomUUID();
  const second = randomUUID();
  const store = new SqliteCommunityStore(sqliteFile);
  try {
    for (const id of [first, second]) {
      store.submit({ id, kind: "delivery", summary: "A synthetic parcel notification arrived." });
    }
  } finally {
    store.onModuleDestroy();
  }
  assert.equal(JSON.parse((await moderate("list")).stdout).length, 2);
  await writeFile(file, "Too short");
  await fails(moderate("publish", first, file), /public summary rules/);
  await writeFile(file, "A reviewed synthetic alert about delivery fees.");
  assert.match((await moderate("publish", first, file)).stdout, /Alert published/);
  assert.match((await moderate("reject", second)).stdout, /Submission rejected/);
  await fails(moderate("reject", second), /for a pending submission/);
  assert.deepEqual(JSON.parse((await moderate("list")).stdout), []);
});

test("startup serves static assets only in integrated mode and respects host and port", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "echo-web-"));
  await writeFile(join(folder, "index.html"), "<title>Test</title>");
  const before = process.env;
  t.after(async () => {
    process.env = before;
    await rm(folder, { recursive: true, force: true });
  });
  process.env = { ...before };
  for (const key of Object.keys(process.env)) {
    if (key.startsWith("SIGNAL_ECHO_") || key === "HOST" || key === "PORT") delete process.env[key];
  }
  const calls = [];
  t.mock.method(NestFactory, "create", async () => ({
    useGlobalFilters() {},
    useStaticAssets(directory) { calls.push(directory); },
    enableShutdownHooks() { calls.push("hooks"); },
    listen(port, host) { calls.push([port, host]); },
  }));
  await import("../dist/framework/start.js?standalone");
  assert.deepEqual(calls, ["hooks", [3000, "127.0.0.1"]]);
  calls.length = 0;
  Object.assign(process.env, {
    SIGNAL_ECHO_WEB_DIST: folder, SIGNAL_ECHO_COMMUNITY_DATABASE_URL: "unused",
    HOST: "0.0.0.0", PORT: "8080",
  });
  await import("../dist/framework/start.js?integrated");
  assert.deepEqual(calls, [folder, "hooks", [8080, "0.0.0.0"]]);
});
