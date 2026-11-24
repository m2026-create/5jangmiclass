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

export function dbReady() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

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
  return Number.isInteger(num) && num >= 1 && num <= MAX_STUDENTS ? num : null;
}

export function validCode(c) {
  const s = String(c == null ? "" : c);
  return /^\d{4}$/.test(s) ? s : null;
}

export async function getStudent(number) {
  const rows = await sb(`/chungam_students?number=eq.${number}&select=*`);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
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
    await sb(`/chungam_students?number=eq.${num}`, { method: "PATCH", body: patch });
    return { ok: false, error: fails >= LOCK_FAILS ? "locked" : "wrong_code", left: Math.max(0, LOCK_FAILS - fails) };
  }
  if (row.fail_count) await sb(`/chungam_students?number=eq.${num}`, { method: "PATCH", body: { fail_count: 0 } });
  return { ok: true, row };
}

export function teacherOk(pin) {
  const expected = String(process.env.TEACHER_PIN || "").trim();
  return Boolean(expected) && String(pin || "").trim() === expected;
}
