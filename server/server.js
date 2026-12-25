const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT || 3000);
const TOKEN = process.env.PRODGMAO_SYNC_TOKEN || "";
const DATA_FILE = process.env.PRODGMAO_DATA_FILE || path.join(__dirname, "data.json");
const ALLOWED = new Set(["users", "equipment", "work_orders", "maintenance_plans", "stock_items"]);
let state = { seq: 0, entities: {}, events: [] };
let writeChain = Promise.resolve();

async function load() {
  try {
    const parsed = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
    if (parsed && Number.isInteger(parsed.seq) && parsed.entities && Array.isArray(parsed.events)) state = parsed;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
function persist() {
  writeChain = writeChain.then(async () => {
    const temp = DATA_FILE + ".tmp";
    await fs.writeFile(temp, JSON.stringify(state), { mode: 0o600 });
    await fs.rename(temp, DATA_FILE);
  });
  return writeChain;
}
function send(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(data), "Cache-Control": "no-store" });
  res.end(data);
}
function authorised(req) {
  const supplied = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!TOKEN || supplied.length !== TOKEN.length) return false;
  return crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(TOKEN));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error("Payload trop volumineux"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); } catch { reject(new Error("JSON invalide")); }
    });
    req.on("error", reject);
  });
}
function ensureEntity(name) {
  if (!state.entities[name]) state.entities[name] = {};
  return state.entities[name];
}
async function handleSync(req, res) {
  if (!authorised(req)) return send(res, 401, { error: "Authentification refusée" });
  let body;
  try { body = await readBody(req); } catch (e) { return send(res, 400, { error: e.message }); }
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, 500) : [];
  const acknowledged = [];
  for (const change of changes) {
    if (!ALLOWED.has(change.entity) || !change.uuid || !["upsert", "delete"].includes(change.operation)) continue;
    const collection = ensureEntity(change.entity);
    const previous = collection[change.uuid];
    const incomingTime = String(change.updated_at || change.data?.updated_at || new Date().toISOString());
    const previousTime = previous ? String(previous.updated_at || "") : "";
    if (!previous || incomingTime >= previousTime) {
      const event = {
        seq: ++state.seq,
        entity: change.entity,
        uuid: change.uuid,
        operation: change.operation,
        updated_at: incomingTime,
        data: change.operation === "delete" ? null : change.data
      };
      collection[change.uuid] = event;
      state.events.push(event);
    }
    if (Number.isInteger(change.queueId)) acknowledged.push(change.queueId);
  }
  await persist();
  const cursor = Number(body.cursor || 0);
  const events = state.events.filter(event => event.seq > cursor);
  return send(res, 200, { ok: true, acknowledged, events, cursor: state.seq, serverTime: new Date().toISOString() });
}
async function handleAssistant(req, res) {
  if (!authorised(req)) return send(res, 401, { error: "Authentification refusée" });
  if (!process.env.OPENAI_API_KEY) return send(res, 503, { error: "Assistant IA non configuré sur le serveur (OPENAI_API_KEY manquante)." });
  let body;
  try { body = await readBody(req); } catch (e) { return send(res, 400, { error: e.message }); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const input = messages.filter(m => ["user", "assistant"].includes(m.role) && typeof m.content === "string" && m.content.trim()).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!input.length || input[input.length - 1].role !== "user") return send(res, 400, { error: "Un message utilisateur est requis." });
  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + process.env.OPENAI_API_KEY },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6-luna",
        instructions: "Tu es l'assistant technique de prodgmao, une GMAO industrielle en usine de phosphate. Réponds en français, de façon structurée et prudente. Pour les travaux mécaniques, électriques et de procédé, demande les données manquantes, signale les risques HSE et ne remplace jamais les procédures de consignation ni les validations d'un responsable compétent. N'invente pas de mesures ou de consignes propres à l'installation.",
        input,
        max_output_tokens: 1200
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) return send(res, 502, { error: result.error?.message || "Erreur du service IA." });
    const answer = (result.output || []).filter(item => item.type === "message").flatMap(item => item.content || []).filter(item => item.type === "output_text").map(item => item.text).join("\n").trim();
    if (!answer) return send(res, 502, { error: "Réponse IA vide." });
    return send(res, 200, { answer, model: process.env.OPENAI_MODEL || "gpt-6-luna" });
  } catch (e) {
    return send(res, 502, { error: "Connexion au service IA impossible : " + e.message });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, service: "prodgmao-central", version: 1, time: new Date().toISOString() });
  if (req.method === "POST" && url.pathname === "/api/sync") return handleSync(req, res);
  if (req.method === "POST" && url.pathname === "/api/assistant") return handleAssistant(req, res);
  return send(res, 404, { error: "Route introuvable" });
});
load().then(() => {
  server.listen(PORT, "0.0.0.0", () => {
    console.log("prodgmao central server listening on 0.0.0.0:" + PORT);
    if (!TOKEN) console.error("WARNING: PRODGMAO_SYNC_TOKEN is empty; sync endpoints will reject all clients.");
  });
}).catch(error => {
  console.error("Unable to load database:", error);
  process.exit(1);
});
