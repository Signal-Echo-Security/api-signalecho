import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../dist/framework/main.js";

test("serves process health and a sanitized problem response", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  await app.listen(0, "127.0.0.1");
  const url = await app.getUrl();

  for (const path of ["/healthz", "/readyz"]) {
    const response = await fetch(url + path);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  }

  const missing = await fetch(url + "/missing", { headers: { "accept-language": "es-ES" } });
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get("content-type"), /^application\/problem\+json/);
  assert.deepEqual(await missing.json(), {
    type: "about:blank", title: "Recurso no encontrado", status: 404,
    code: "RESOURCE_NOT_FOUND", module: "http", messageKey: "http.notFound",
  });
});
