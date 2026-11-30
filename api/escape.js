// 추론 방탈출 진행 현황 (모둠별) — 공유 저장소(Redis)에 모둠마다 한 줄씩 저장해요.
// - POST {op:"update", g, d}  : 게임 화면이 진행 상황을 보내요 (학생 이름·개인정보 없음)
// - GET                         : 대시보드가 모든 모둠의 현황을 읽어요
// - POST {op:"reset", pin}      : 선생님 비밀번호(TEACHER_PIN)로 현황을 모두 지워요
import { readBody } from "./_lib.js";

const RURL = () => String(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
const RTOK = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const KEY = "chungam:escape";
const CFG_KEY = "chungam:escape:cfg";
const MAX_GROUP = 14;
const DEFAULT_CFG = { groups: 14, hints: 3 };
// 모둠별 4자리 입장 코드 (A4 코드 카드와 같아요). 서버에만 있고 학생 화면 코드에는 들어 있지 않아요.
const CODES = { 1: "5082", 2: "3439", 3: "4827", 4: "4164", 5: "3704", 6: "2107", 7: "2396", 8: "4761", 9: "3298", 10: "6280", 11: "1626", 12: "8440", 13: "3866", 14: "9153" };
const codeOk = (g, c) => Boolean(CODES[g]) && String(c || "").trim() === CODES[g];
const pinOk = (b) => { const pin = String(process.env.TEACHER_PIN || "").trim(); return Boolean(pin) && String(b.pin || "").trim() === pin; };

async function redis(cmd) {
  const r = await fetch(RURL(), { method: "POST", headers: { Authorization: "Bearer " + RTOK(), "Content-Type": "application/json" }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error("redis_" + r.status);
  return j.result;
}

function sameSite(req) {
  const h = req.headers || {};
  if (h["sec-fetch-site"] === "same-origin") return true;
  const host = String(h["x-forwarded-host"] || h.host || "").toLowerCase();
  const src = String(h.origin || h.referer || "");
  if (!src) return true;
  try { return new URL(src).host.toLowerCase() === host; } catch { return false; }
}

const num = (v, lo, hi) => { const n = Math.round(Number(v) || 0); return Math.max(lo, Math.min(hi, n)); };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const noDb = !RURL() || !RTOK();
  if (noDb && req.method === "POST") {
    const b0 = readBody(req);
    if (b0.op === "join") { const g = num(b0.g, 0, MAX_GROUP); return res.status(200).json(g && codeOk(g, b0.code) ? { ok: true, g } : { ok: false, error: "bad_code" }); }
    if (b0.op === "codes") return pinOk(b0) ? res.status(200).json({ ok: true, codes: CODES }) : res.status(401).json({ ok: false, error: "bad_pin" });
  }
  if (noDb) return res.status(200).json({ ok: false, error: "no_db" });
  try {
    if (req.method === "GET") {
      const flat = (await redis(["HGETALL", KEY])) || [];
      const groups = {};
      for (let i = 0; i + 1 < flat.length; i += 2) { try { groups[flat[i]] = JSON.parse(flat[i + 1]); } catch {} }
      let cfg = DEFAULT_CFG;
      try { const c = await redis(["GET", CFG_KEY]); if (c) cfg = Object.assign({}, DEFAULT_CFG, JSON.parse(c)); } catch {}
      return res.status(200).json({ ok: true, groups, cfg, now: Date.now() });
    }
    if (req.method !== "POST") return res.status(405).json({ ok: false, error: "method" });
    if (!sameSite(req)) return res.status(403).json({ ok: false, error: "forbidden" });
    const b = readBody(req);
    if (b.op === "join") {
      const g = num(b.g, 0, MAX_GROUP);
      if (!g || !codeOk(g, b.code)) return res.status(200).json({ ok: false, error: "bad_code" });
      return res.status(200).json({ ok: true, g });
    }
    if (b.op === "codes") {
      if (!pinOk(b)) return res.status(401).json({ ok: false, error: "bad_pin" });
      return res.status(200).json({ ok: true, codes: CODES });
    }
    if (b.op === "update") {
      const g = num(b.g, 0, MAX_GROUP);
      if (!g) return res.status(400).json({ ok: false, error: "bad_group" });
      if (!codeOk(g, b.code)) return res.status(403).json({ ok: false, error: "bad_code" });
      const d = b.d || {};
      const now = Date.now();
      const row = {
        g,
        stage: num(d.stage, 0, 4),          // 푼 자물쇠 수 (0~4)
        clues: num(d.clues, 0, 20),         // 모은 단서 수
        hints: num(d.hints, 0, 20),         // 쓴 찬스 수
        wrong: num(d.wrong, 0, 99),         // 틀린 시도 수
        startedAt: num(d.startedAt, 0, now + 60000),
        escapedAt: d.escapedAt ? num(d.escapedAt, 0, now + 60000) : 0,
        lastAt: now,
      };
      await redis(["HSET", KEY, String(g), JSON.stringify(row)]);
      return res.status(200).json({ ok: true });
    }
    if (b.op === "config") {
      if (!pinOk(b)) return res.status(401).json({ ok: false, error: "bad_pin" });
      const cfg = { groups: num(b.groups, 2, MAX_GROUP), hints: num(b.hints, 0, 10) };
      await redis(["SET", CFG_KEY, JSON.stringify(cfg)]);
      return res.status(200).json({ ok: true, cfg });
    }
    if (b.op === "reset") {
      if (!pinOk(b)) return res.status(401).json({ ok: false, error: "bad_pin" });
      await redis(["DEL", KEY]);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ ok: false, error: "bad_op" });
  } catch (e) {
    return res.status(200).json({ ok: false, error: "store" });
  }
}
