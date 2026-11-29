// =====================================================================
//  공용 도구 (Vercel은 밑줄(_)로 시작하는 파일을 주소로 만들지 않습니다)
//  - Supabase REST 호출 (service_role 키는 서버에만 있습니다)
//  - 학생 코드(선생님만 볼 수 있음), 요청 본문 읽기
// =====================================================================
import crypto from "node:crypto";

export const MAX_STUDENTS = Math.min(40, Number(process.env.MAX_STUDENTS) || 28);

export function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return req.body;
}

// ---- 저장소: ① Vercel Storage의 Redis(Upstash, 클릭 몇 번으로 연결) 또는 ② Supabase ----
const RURL = () => String(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
const RTOK = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const useRedis = () => Boolean(RURL() && RTOK());
const useSupa = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
export function dbReady() { return useRedis() || useSupa(); }
export function dbKind() { return useRedis() ? "redis" : useSupa() ? "supabase" : ""; }

async function redis(cmd) {
  const r = await fetch(RURL(), { method: "POST", headers: { Authorization: "Bearer " + RTOK(), "Content-Type": "application/json" }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const e = new Error("redis_" + r.status); e.status = r.status; e.detail = j.error; throw e; }
  return j.result;
}
const SK = "chungam:students", CK = "chungam:config";
const blank = (n) => ({ number: n, code: "0000", progress: {}, chat_count: 0, padlet_posts: 0, fail_count: 0, locked_until: 0, updated_at: 0 });

export const store = {
  async get(n) {
    if (useRedis()) { const v = await redis(["HGET", SK, String(n)]); return v ? Object.assign(blank(n), JSON.parse(v)) : null; }
    const rows = await sb(`/chungam_students?number=eq.${n}&select=*`);
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  },
  async create(row) {
    if (useRedis()) { await redis(["HSETNX", SK, String(row.number), JSON.stringify(Object.assign(blank(row.number), row))]); return; }
    await sb(`/chungam_students?on_conflict=number`, { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: row });
  },
  async patch(n, p) {
    if (useRedis()) { const cur = (await this.get(n)) || blank(n); await redis(["HSET", SK, String(n), JSON.stringify(Object.assign(cur, p))]); return; }
    await sb(`/chungam_students?number=eq.${n}`, { method: "PATCH", body: p });
  },
  async list() {
    if (useRedis()) {
      const arr = (await redis(["HGETALL", SK])) || [], out = [];
      for (let i = 0; i < arr.length; i += 2) { try { out.push(Object.assign(blank(Number(arr[i])), JSON.parse(arr[i + 1]))); } catch (_) {} }
      return out.sort((a, b) => a.number - b.number);
    }
    return (await sb(`/chungam_students?select=number,code,progress,updated_at,chat_count&order=number.asc`)) || [];
  },
  async del(n) {
    if (useRedis()) { await redis(["HDEL", SK, String(n)]); return; }
    await sb(`/chungam_students?number=eq.${n}`, { method: "DELETE" });
  },
  async clearAll() {
    if (useRedis()) { await redis(["DEL", SK]); return; }
    await sb(`/chungam_students?number=gte.0`, { method: "DELETE" });
  },
  async getConfig() {
    const out = {};
    if (useRedis()) { const arr = (await redis(["HGETALL", CK])) || []; for (let i = 0; i < arr.length; i += 2) out[arr[i]] = arr[i + 1]; return out; }
    const rows = await sb(`/chungam_config?select=key,value`);
    (rows || []).forEach((r) => { out[r.key] = r.value; });
    return out;
  },
  async setConfig(key, value) {
    const v = value == null ? "" : String(value);
    if (useRedis()) { await redis(["HSET", CK, key, v]); return; }
    await sb(`/chungam_config?on_conflict=key`, { method: "POST", prefer: "resolution=merge-duplicates,return=minimal", body: { key, value: v } });
  },
  async ping() {
    if (useRedis()) { await redis(["PING"]); return; }
    await sb(`/chungam_students?select=number&limit=1`); await sb(`/chungam_config?select=key&limit=1`);
  },
};

function base() {
  return String(process.env.SUPABASE_URL || "").replace(/\/+$/, "") + "/rest/v1";
}

function headers(extra) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", ...(extra || {}) };
}

export async function sb(path, { method = "GET", body, prefer } = {}) {
  const res = await fetch(base() + path, {
    method,
    headers: headers(prefer ? { Prefer: prefer } : null),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const err = new Error("supabase_" + res.status);
    err.detail = data;
    throw err;
  }
  return data;
}

export function randomCode() {
  return String(crypto.randomInt(1000, 10000));
}

export function validNumber(n) {
  const num = Number(n);
  return Number.isInteger(num) && num >= 1 && num <= 99 ? num : null;
}

export function validCode(c) {
  const s = String(c == null ? "" : c);
  return /^\d{4}$/.test(s) ? s : null;
}

export async function getStudent(number) {
  return store.get(number);
}

const LOCK_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;

// 번호+코드 확인. 5번 틀리면 5분 동안 잠급니다(4자리 코드 무작위 대입 방지).
export async function verifyStudent(number, code) {
  const num = validNumber(number);
  const c = validCode(code);
  if (!num || !c) return { ok: false, error: "bad_input" };
  const row = await getStudent(num);
  if (!row) return { ok: false, error: "no_account" };
  const now = Date.now();
  if (Number(row.locked_until) > now) return { ok: false, error: "locked", wait: Math.ceil((row.locked_until - now) / 1000) };
  if (String(row.code) !== c) {
    const fails = (Number(row.fail_count) || 0) + 1;
    const patch = fails >= LOCK_FAILS ? { fail_count: 0, locked_until: now + LOCK_MS } : { fail_count: fails };
    await store.patch(num, patch);
    return { ok: false, error: fails >= LOCK_FAILS ? "locked" : "wrong_code", left: Math.max(0, LOCK_FAILS - fails) };
  }
  if (row.fail_count) await store.patch(num, { fail_count: 0 });
  return { ok: true, row };
}

export function teacherOk(pin) {
  const expected = String(process.env.TEACHER_PIN || "").trim();
  return Boolean(expected) && String(pin || "").trim() === expected;
}
