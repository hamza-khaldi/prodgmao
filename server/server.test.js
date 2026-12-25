const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const port = 34000 + (process.pid % 10000);
const token = "prodgmao-test-secret-token-which-is-long";
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "prodgmao-test-"));
const dataFile = path.join(temp, "server-data.json");
let child;
const base = "http://127.0.0.1:" + port;

test.before(async () => {
  child = spawn(process.execPath, [path.join(__dirname, "server.js")], {
    env: { ...process.env, PORT: String(port), PRODGMAO_SYNC_TOKEN: token, PRODGMAO_DATA_FILE: dataFile, OPENAI_API_KEY: "" },
    stdio: "ignore"
  });
  let ready = false;
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch(base + "/health");
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, "central server should start");
});

test.after(async () => {
  if (child && child.exitCode === null) child.kill("SIGTERM");
  fs.rmSync(temp, { recursive: true, force: true });
});

test("health endpoint is public and responds", async () => {
  const response = await fetch(base + "/health");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.service, "prodgmao-central");
});

test("sync rejects missing shared secret", async () => {
  const response = await fetch(base + "/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ changes: [] }) });
  assert.equal(response.status, 401);
});

test("sync accepts, acknowledges and returns a new equipment event", async () => {
  const data = { uuid: "equip-1", code: "CV-001", name: "Convoyeur 1", created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z" };
  const response = await fetch(base + "/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ deviceId: "device-a", cursor: 0, changes: [{ queueId: 12, entity: "equipment", uuid: "equip-1", operation: "upsert", updated_at: data.updated_at, data }] })
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.acknowledged, [12]);
  assert.equal(body.events.length, 1);
  assert.equal(body.events[0].data.code, "CV-001");
  assert.equal(body.cursor, 1);
});

test("stale edits do not overwrite newer server data", async () => {
  const response = await fetch(base + "/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ deviceId: "device-b", cursor: 1, changes: [{ queueId: 13, entity: "equipment", uuid: "equip-1", operation: "upsert", updated_at: "2025-01-01T00:00:00.000Z", data: { uuid: "equip-1", code: "CV-OLD", name: "Ancien" } }] })
  });
  const body = await response.json();
  assert.deepEqual(body.acknowledged, [13]);
  assert.equal(body.events.length, 0);
  assert.equal(body.cursor, 1);
});

test("assistant endpoint remains disabled until an API key is configured", async () => {
  const response = await fetch(base + "/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ messages: [{ role: "user", content: "Bonjour" }] })
  });
  assert.equal(response.status, 503);
});
