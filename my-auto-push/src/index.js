/* Напоминания My Auto. Сервер хранит только адрес уведомлений телефона и время, когда его разбудить.
   Ни машин, ни сроков, ни имён здесь нет: текст напоминания телефон берёт из своей памяти. */
const ORIGINS = ["https://superintelligencehub.github.io"];
const HOSTS = [/(^|\.)googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
const SITE = "https://superintelligencehub.github.io/my-auto/";
const DAY = 864e5, MAX_TIMES = 80, BATCH = 40;/* бесплатный тариф: до 50 внешних запросов за запуск */

let ready = null;
const init = db => ready || (ready = db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS subs (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, times TEXT NOT NULL, next INTEGER, fails INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL)"),
  db.prepare("CREATE INDEX IF NOT EXISTS subs_next ON subs(next)"),
  db.prepare("CREATE TABLE IF NOT EXISTS conf (k TEXT PRIMARY KEY, v TEXT NOT NULL)")
]).catch(e => { ready = null; throw e; }));

const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = o => b64(new TextEncoder().encode(JSON.stringify(o)));

/* ключи сервер создаёт себе сам при первом запуске, вручную ничего вводить не нужно */
let keys = null;
async function vapid(db) {
  if (keys) return keys;
  await init(db);
  let row = await db.prepare("SELECT v FROM conf WHERE k='vapid'").first();
  if (!row) {
    const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const v = JSON.stringify({ priv: await crypto.subtle.exportKey("jwk", p.privateKey), pub: b64(await crypto.subtle.exportKey("raw", p.publicKey)) });
    await db.prepare("INSERT OR IGNORE INTO conf (k, v) VALUES ('vapid', ?)").bind(v).run();
    row = await db.prepare("SELECT v FROM conf WHERE k='vapid'").first();
  }
  const j = JSON.parse(row.v);
  return keys = { pub: j.pub, priv: await crypto.subtle.importKey("jwk", j.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
}
async function auth(k, aud, now) {
  const body = enc({ typ: "JWT", alg: "ES256" }) + "." + enc({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: SITE });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.priv, new TextEncoder().encode(body));
  return `vapid t=${body}.${b64(sig)}, k=${k.pub}`;
}

export function cleanEndpoint(s) {
  if (typeof s !== "string" || s.length > 700) return null;
  let u; try { u = new URL(s); } catch { return null; }
  return u.protocol === "https:" && !u.username && !u.password && !u.port && HOSTS.some(h => h.test(u.hostname)) ? u.href : null;
}
export function cleanTimes(a, now) {
  if (!Array.isArray(a)) return null;
  return [...new Set(a.filter(x => Number.isInteger(x) && x > now && x < now + 800 * DAY))].sort((x, y) => x - y).slice(0, MAX_TIMES);
}
const idOf = async s => b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

const cors = o => ({ "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" });
async function handle(req, env) {
  const url = new URL(req.url), o = req.headers.get("Origin") || "", ok = ORIGINS.includes(o), h = { "Content-Type": "application/json", "Cache-Control": "no-store", ...(ok ? cors(o) : {}) };
  const out = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method === "GET" && url.pathname === "/health") { await vapid(env.DB); return out({ ok: true }); }
  if (req.method === "GET" && url.pathname === "/key") return out({ key: (await vapid(env.DB)).pub });
  if (req.method !== "POST" || !ok) return out({ error: "not_found" }, 404);
  const text = await req.text(); if (text.length > 6000) return out({ error: "too_large" }, 413);
  let d; try { d = JSON.parse(text); } catch { return out({ error: "bad_json" }, 400); }
  const ep = cleanEndpoint(d && d.endpoint); if (!ep) return out({ error: "bad_request" }, 400);
  await init(env.DB); const id = await idOf(ep), now = Date.now();
  if (url.pathname === "/off") { await env.DB.prepare("DELETE FROM subs WHERE id=?").bind(id).run(); return out({ ok: true }); }
  if (url.pathname === "/sync") {
    const t = cleanTimes(d.times, now); if (!t) return out({ error: "bad_request" }, 400);
    await env.DB.prepare("INSERT INTO subs (id, endpoint, times, next, fails, seen) VALUES (?1,?2,?3,?4,0,?5) ON CONFLICT(id) DO UPDATE SET times=?3, next=?4, fails=0, seen=?5").bind(id, ep, JSON.stringify(t), t[0] ?? null, now).run();
    return out({ ok: true, count: t.length });
  }
  return out({ error: "not_found" }, 404);
}

export async function tick(env, now = Date.now(), send = fetch) {
  await init(env.DB);
  const { results } = await env.DB.prepare("SELECT id, endpoint, times, fails FROM subs WHERE next IS NOT NULL AND next<=? ORDER BY next LIMIT ?").bind(now, BATCH).all();
  if (results.length) {
    const k = await vapid(env.DB), tok = new Map(), ops = [];
    for (const r of results) { const a = new URL(r.endpoint).origin; if (!tok.has(a)) tok.set(a, await auth(k, a, now)); }
    await Promise.all(results.map(async r => {
      let s = 0;
      try { const x = await send(r.endpoint, { method: "POST", headers: { Authorization: tok.get(new URL(r.endpoint).origin), TTL: String(2 * 86400), Urgency: "normal", "Content-Length": "0" } }); s = x.status; await x.body?.cancel(); } catch { s = 0; }
      if (s === 404 || s === 410) return ops.push(env.DB.prepare("DELETE FROM subs WHERE id=?").bind(r.id));/* уведомления на телефоне выключены */
      if (s >= 200 && s < 300 || r.fails >= 5) { const next = JSON.parse(r.times).find(t => t > now) ?? null; return ops.push(env.DB.prepare("UPDATE subs SET next=?, fails=0 WHERE id=?").bind(next, r.id)); }
      ops.push(env.DB.prepare("UPDATE subs SET next=?, fails=fails+1 WHERE id=?").bind(now + 30 * 60e3, r.id));/* сбой: ещё раз через полчаса */
    }));
    await env.DB.batch(ops);
  }
  /* телефоны, где приложение не открывали больше 13 месяцев, забываем */
  if (new Date(now).getUTCHours() === 3 && new Date(now).getUTCMinutes() < 10) await env.DB.prepare("DELETE FROM subs WHERE seen<?").bind(now - 400 * DAY).run();
  return results.length;
}

export default {
  async fetch(req, env) { try { return await handle(req, env); } catch (e) { console.error(e); return new Response('{"error":"internal"}', { status: 500, headers: { "Content-Type": "application/json" } }); } },
  async scheduled(ev, env, ctx) { ctx.waitUntil(tick(env)); }
};
