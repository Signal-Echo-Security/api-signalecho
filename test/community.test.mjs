import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createApp } from "../dist/framework/main.js";
import { SqliteCommunityStore } from "../dist/adapters/storage/sqlite-community.js";

test("queues anonymous summaries and exposes only reviewed alerts, without duplicates", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "signal-echo-test-"));
  const filename = join(folder, "local.sqlite");
  const app = await createApp(filename);
  const moderator = new SqliteCommunityStore(filename);
  t.after(async () => {
    moderator.onModuleDestroy();
    await app.close();
    await rm(folder, { recursive: true, force: true });
  });
  await app.listen(0, "127.0.0.1");
  const url = await app.getUrl() + "/v1/community";
  const id = "b44b0087-aa1e-4f98-b5a8-a56cd505c059";
  const original = "A message claimed a parcel needed a second delivery fee.";
  const reviewed = "Fake delivery messages may ask for another fee.";
  const send = (summary) => fetch(url + "/submissions", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, kind: "delivery", summary, privateDraft: "ignored" }),
  });
  const list = async () => (await fetch(url + "/alerts")).json();

  assert.equal((await send(original + " Contact 612 123 456")).status, 400);
  assert.equal((await send(original)).status, 202);
  assert.equal((await send(original)).status, 202);
  assert.deepEqual(await list(), []);
  assert.deepEqual(moderator.pending(), [{ id, kind: "delivery", summary: original }]);
  assert.equal(moderator.publish(id, reviewed), true);
  assert.equal((await send(original)).status, 202);
  assert.deepEqual(moderator.pending(), []);
  const [alert] = await list();
  assert.deepEqual(Object.keys(alert).sort(), ["id", "kind", "publishedAt", "summary"]);
  assert.equal(alert.summary, reviewed);
  assert.equal(moderator.publish(id, original), false);
});
