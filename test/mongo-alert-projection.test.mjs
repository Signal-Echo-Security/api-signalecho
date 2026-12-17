import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { MongoClient } from "mongodb";
import { Client } from "pg";
import { PostgresCommunityStore } from "../dist/adapters/storage/postgres-community.js";

const postgresUrl = process.env.SIGNAL_ECHO_PROJECTION_TEST_POSTGRES_URL;
const mongoUri = process.env.SIGNAL_ECHO_PROJECTION_TEST_MONGODB_URI;
const recoveryUri = process.env.SIGNAL_ECHO_PROJECTION_TEST_RECOVERY_MONGODB_URI;
const run = promisify(execFile);

function command(script, args, uri) {
  const env = {
    ...process.env,
    SIGNAL_ECHO_COMMUNITY_DATABASE_URL: postgresUrl,
    SIGNAL_ECHO_ALERTS_MONGODB_URI: uri,
  };
  delete env.SIGNAL_ECHO_LOCAL_COMMUNITY_DB;
  return run(process.execPath, [`dist/framework/${script}.js`, ...args], { env });
}

test("projects only reviewed alerts and rebuilds them on a second MongoDB instance", {
  skip: !(postgresUrl && mongoUri && recoveryUri),
}, async (t) => {
  assert.notEqual(mongoUri, recoveryUri);
  const source = new PostgresCommunityStore(postgresUrl);
  const fixtureWriter = new Client({ connectionString: postgresUrl });
  const primary = new MongoClient(mongoUri);
  const recovery = new MongoClient(recoveryUri);
  const work = await mkdtemp(join(tmpdir(), "signalecho-projection-"));
  t.after(() => Promise.all([
    source.onModuleDestroy(),
    fixtureWriter.end(),
    primary.close(),
    recovery.close(),
    rm(work, { recursive: true, force: true }),
  ]));

  const fixture = (summary) => ({ id: randomUUID(), kind: "delivery", summary });
  const pending = fixture("Pending synthetic content with provisional wording.");
  const rejected = fixture("Rejected synthetic example with provisional wording.");
  const first = fixture("The synthetic submission text was rewritten during review.");
  const second = fixture("Another synthetic report queued for independent review.");
  for (const item of [pending, rejected, first, second]) {
    await source.submit(item);
  }
  assert.equal(await source.reject(rejected.id), true);

  const reviewedSummary = "Fake delivery messages may claim an additional fee is required.";
  const summaryPath = join(work, "approved-summary.txt");
  await writeFile(summaryPath, reviewedSummary);
  const publish = (id, uri) => command("moderate", ["publish", id, summaryPath], uri);
  const rebuild = (uri) => command("project-alerts", [], uri);
  const feed = (client) => client.db("signalecho").collection("public_alert_feed");
  const document = (client) => feed(client).findOne({ _id: "published" });

  assert.match((await publish(first.id, mongoUri)).stdout, /Alert published[.]/);
  const original = await document(primary);
  assert.equal(original.schemaVersion, 1);
  assert.deepEqual(original.alerts, await source.published());
  assert.deepEqual(original.alerts.map(({ id }) => id), [first.id]);
  assert.deepEqual(Object.keys(original.alerts[0]).sort(), ["id", "kind", "publishedAt", "summary"]);
  assert.equal(original.alerts[0].summary, reviewedSummary);

  await Promise.all([rebuild(mongoUri), rebuild(mongoUri)]);
  assert.deepEqual((await document(primary)).alerts, original.alerts);
  assert.equal(await feed(primary).countDocuments(), 1);
  await rebuild(recoveryUri);
  assert.deepEqual((await document(recovery)).alerts, original.alerts);

  await assert.rejects(publish(second.id, "invalid-local-mongodb-connection"), (error) => {
    assert.match(error.stdout, /Alert published[.]/);
    assert.match(error.stderr, /MongoDB refresh failed/);
    assert.doesNotMatch(error.stderr, /invalid-local-mongodb-connection/);
    return true;
  });
  assert.equal((await source.published()).some(({ id }) => id === second.id), true);
  assert.deepEqual((await document(primary)).alerts, original.alerts);

  await fixtureWriter.connect();
  await fixtureWriter.query("DELETE FROM signalecho_community.alerts WHERE id = $1", [first.id]);
  await rebuild(recoveryUri);
  const replaced = await document(recovery);
  assert.deepEqual(replaced.alerts.map(({ id }) => id), [second.id]);
  assert.deepEqual(replaced.alerts, await source.published());
  assert.equal(await feed(recovery).countDocuments(), 1);

  await fixtureWriter.query("DELETE FROM signalecho_community.alerts WHERE id = $1", [second.id]);
  await rebuild(recoveryUri);
  assert.deepEqual((await document(recovery)).alerts, []);
});
