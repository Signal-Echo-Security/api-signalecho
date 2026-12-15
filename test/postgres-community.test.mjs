import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PostgresCommunityStore } from "../dist/adapters/storage/postgres-community.js";
import { createApp } from "../dist/framework/main.js";

const postgresUrl = process.env.SIGNAL_ECHO_TEST_DATABASE_URL;

test("queues once and publishes once under concurrent attempts on PostgreSQL", { skip: !postgresUrl }, async (t) => {
  const moderator = new PostgresCommunityStore(postgresUrl);
  const app = await createApp({ postgresUrl });
  t.after(() => Promise.all([app.close(), moderator.onModuleDestroy()]));
  await app.listen(0, "127.0.0.1");
  const base = await app.getUrl();
  const id = randomUUID();
  const rejectedId = randomUUID();
  const original = "A fake delivery message requested a second delivery fee.";
  const reviewed = "Fake delivery messages may claim another fee is required.";
  const send = (targetId, summary) => fetch(base + "/v1/community/submissions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: targetId, kind: "delivery", summary, privateDraft: "never shared" }),
  });
  const alerts = async () => (await fetch(base + "/v1/community/alerts")).json();

  assert.equal((await fetch(base + "/readyz")).status, 200);
  assert.equal((await send(id, original + " Call 612 123 456.")).status, 400);
  const responses = await Promise.all([send(id, original), send(id, original)]);
  assert.deepEqual(responses.map(({ status }) => status), [202, 202]);
  assert.equal((await alerts()).some((alert) => alert.id === id), false);
  assert.deepEqual((await moderator.pending()).filter((item) => item.id === id), [{ id, kind: "delivery", summary: original }]);
  assert.deepEqual((await Promise.all([moderator.publish(id, reviewed), moderator.publish(id, reviewed)])).sort(), [false, true]);

  assert.equal((await send(rejectedId, original)).status, 202);
  assert.equal(await moderator.reject(rejectedId), true);
  assert.equal((await send(rejectedId, original)).status, 202);

  const visible = (await alerts()).filter((alert) => alert.id === id || alert.id === rejectedId);
  assert.equal(visible.length, 1);
  assert.equal(visible[0].summary, reviewed);
  assert.deepEqual(Object.keys(visible[0]).sort(), ["id", "kind", "publishedAt", "summary"]);
  assert.equal((await moderator.pending()).some((item) => item.id === id || item.id === rejectedId), false);
});

test("keeps process health available while a configured PostgreSQL database is unreachable", { skip: !postgresUrl }, async (t) => {
  const unavailable = new URL(postgresUrl);
  unavailable.pathname = `/missing_${randomUUID().replaceAll("-", "_")}`;
  const app = await createApp({ postgresUrl: unavailable.toString() });
  t.after(() => app.close());
  await app.listen(0, "127.0.0.1");
  const base = await app.getUrl();

  assert.equal((await fetch(base + "/healthz")).status, 200);
  const readiness = await fetch(base + "/readyz");
  assert.equal(readiness.status, 503);
  assert.equal((await readiness.json()).code, "COMMUNITY_UNAVAILABLE");
  assert.equal((await fetch(base + "/v1/community/alerts")).status, 503);
});
