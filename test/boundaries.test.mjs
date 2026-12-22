import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Collection } from "mongodb";
import { HttpExceptionBoundary } from "../dist/adapters/http/exception.filter.js";
import { MongoAlertProjection } from "../dist/adapters/storage/mongo-alert-projection.js";
import { PostgresCommunityStore } from "../dist/adapters/storage/postgres-community.js";
import { SqliteCommunityStore } from "../dist/adapters/storage/sqlite-community.js";
import { CommunityAlerts } from "../dist/application/community.js";
import { createCommunityStore } from "../dist/framework/community-store.js";

const submission = { id: randomUUID(), kind: "bank", summary: "A false notice requested a bank transfer." };

test("the process health interface introduces no runtime dependencies or exports", async () => {
  const healthContract = await import("../dist/domain/service-health.js");
  assert.deepEqual(Object.keys(healthContract), []);
});

test("unknown errors without a locale return a generic problem with no internal details", () => {
  let problem;
  const response = {
    status(code) { assert.equal(code, 500); return this; },
    type(name) { assert.equal(name, "application/problem+json"); return this; },
    json(value) { problem = value; },
  };
  new HttpExceptionBoundary().catch(new Error("confidential diagnostic"), {
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }), getResponse: () => response }),
  });
  assert.equal(problem.code, "INTERNAL_ERROR");
  assert.equal(problem.title, "The request could not be completed");
  assert.doesNotMatch(JSON.stringify(problem), /confidential/);
});

test("community operations fail closed when no store is configured", async () => {
  assert.throws(() => createCommunityStore({ sqliteFile: ":memory:", postgresUrl: "unused" }), /only one/);
  const community = new CommunityAlerts(null);
  for (const request of [() => community.list(), () => community.submit(submission)]) {
    await assert.rejects(request, { name: "CustomException", message: "http.internal" });
  }
});

test("rejection removes the pending summary and prevents publication", (t) => {
  const store = new SqliteCommunityStore(":memory:");
  t.after(() => store.onModuleDestroy());
  store.ready();
  store.submit(submission);
  assert.equal(store.reject(submission.id), true);
  assert.equal(store.reject(submission.id), false);
  assert.equal(store.publish(submission.id, submission.summary), false);
  assert.deepEqual(store.pending(), []);
  assert.deepEqual(store.published(), []);
});

test("a missing or superseded reservation cannot overwrite the public feed", async (t) => {
  const projection = new MongoAlertProjection("mongodb://127.0.0.1:27017");
  t.after(() => projection.close());
  const reserve = t.mock.method(Collection.prototype, "findOneAndUpdate", async () => null);
  const update = t.mock.method(Collection.prototype, "updateOne", async () => ({ matchedCount: 0 }));
  await assert.rejects(projection.replace([]), /reserve a version/);
  assert.equal(update.mock.callCount(), 0);
  reserve.mock.mockImplementation(async () => ({ rebuildVersion: 7 }));
  await assert.rejects(projection.replace([]), /superseded/);
  assert.deepEqual(update.mock.calls[0].arguments[0], { _id: "published", rebuildVersion: 7 });
});

const postgresUrl = process.env.SIGNAL_ECHO_TEST_DATABASE_URL;
test("a failed snapshot releases the transaction and idle errors are sanitized", { skip: !postgresUrl }, async (t) => {
  const store = new PostgresCommunityStore(postgresUrl);
  t.after(() => store.onModuleDestroy());
  const error = t.mock.method(console, "error", () => {});
  store.pool.emit("error", new Error("sensitive connection information"));
  assert.deepEqual(error.mock.calls[0].arguments, ["An idle community database connection was closed."]);
  await assert.rejects(store.withPublishedSnapshot(async () => { throw new Error("copy failed"); }), /copy failed/);
  assert.equal(store.pool.totalCount, 0);
  assert.equal(await store.withPublishedSnapshot(async () => "retried"), "retried");
  assert.equal(store.pool.idleCount, 1);
  assert.equal(await store.publish(randomUUID(), submission.summary), false);
});
