// =====================================================================
//  충암이 데이터 서버 — 주소: /api/db  (POST, JSON)
//  학생: 로그인(번호+4자리 코드) · 활동 저장 · 패들릿에 수료 내용 올리기
//  선생님(TEACHER_PIN): 학생 계정 만들기 · 실시간 현황 · 패들릿 연결 · 기록 비우기
//
//  Vercel 환경 변수
//    SUPABASE_URL               (필수) https://xxxx.supabase.co
//    SUPABASE_SERVICE_ROLE_KEY  (필수) Supabase > Project Settings > API > service_role (절대 HTML에 넣지 않기)
//    TEACHER_PIN                (필수) 선생님 대시보드 비밀번호
//    MAX_STUDENTS               (선택) 기본 28
// =====================================================================
import {
  readBody, dbReady, sb, randomCode, validNumber, validCode, getStudent,
  verifyStudent, teacherOk, MAX_STUDENTS,
} from "./_lib.js";

const MAX_PROGRESS_BYTES = 60000;
const MAX_PADLET_POSTS = 3;
const PADLET_API = "https://api.padlet.dev/v1";

function cleanProgress(p) {
  if (!p || typeof p !== "object") return {};
  return JSON.stringify(p).length > MAX_PROGRESS_BYTES ? null : p;
}

async function getConfig() {
  const rows = await sb(`/chungam_config?select=key,value`);
  const out = {};
  (rows || []).forEach((r) => { out[r.key] = r.value; });
  return out;
}

async function setConfig(key, value) {
  await sb(`/chungam_config?on_conflict=key`, {
    method: "POST",
    prefer: "resolution=merge-duplicates,return=minimal",
    body: { key, value: value == null ? "" : String(value) },
  });
}

// 패들릿 공개 API (유료 패들릿 계정의 API 키 필요). JSON:API 형식.
async function padletFetch(path, key, { method = "GET", body } = {}) {
  const tryOnce = (type) => fetch(PADLET_API + path, {
    method,
    headers: { "X-API-KEY": key, Accept: type, ...(body ? { "Content-Type": type } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let r = await tryOnce("application/vnd.api+json");
  if (r.status === 415 || r.status === 406) r = await tryOnce("application/json");
  const data = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, data };
}

const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, n);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const body = readBody(req);
  const op = String(body.op || "");

  if (op === "ping") {
    return res.status(200).json({ ok: true, db: dbReady(), ai: Boolean(process.env.ANTHROPIC_API_KEY), maxStudents: MAX_STUDENTS });
  }
  if (!dbReady()) return res.status(503).json({ error: "db_not_configured" });

  try {
    // ---------- 공개 설정 ----------
    if (op === "config") {
      const cfg = await getConfig();
      return res.status(200).json({ ok: true, padletUrl: cfg.padlet_url || "", padletAuto: Boolean(cfg.padlet_api_key && cfg.padlet_board_id), maxStudents: MAX_STUDENTS });
    }

    // ---------- 학생 ----------
    if (op === "login") {
      // 계정 없이 번호만으로 입장: 처음 들어온 번호는 자동으로 만들어요
      const num = validNumber(body.number);
      if (!num) return res.status(400).json({ error: "bad_number" });
      const ex = await getStudent(num);
      if (!ex) {
        await sb(`/chungam_students?on_conflict=number`, { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: { number: num, code: "0000", progress: {}, updated_at: 0 } });
      } else if (ex.code !== "0000" || Number(ex.locked_until) > 0) {
        await sb(`/chungam_students?number=eq.${num}`, { method: "PATCH", body: { code: "0000", fail_count: 0, locked_until: 0 } });
      }
      const v = await verifyStudent(num, "0000");
      if (!v.ok) return res.status(401).json(v);
      return res.status(200).json({ ok: true, progress: v.row.progress || {} });
    }

    if (op === "save") {
      const v = await verifyStudent(body.number, body.code);
      if (!v.ok) return res.status(401).json(v);
      const progress = cleanProgress(body.progress);
      if (!progress) return res.status(413).json({ error: "too_large" });
      await sb(`/chungam_students?number=eq.${v.row.number}`, { method: "PATCH", body: { progress, updated_at: Date.now() } });
      return res.status(200).json({ ok: true });
    }

    if (op === "post_padlet") {
      const v = await verifyStudent(body.number, body.code);
      if (!v.ok) return res.status(401).json(v);
      const tab = body.tab === "micro" ? "micro" : "green";
      const t = v.row.progress && v.row.progress.tabs && v.row.progress.tabs[tab];
      if (!t || !t.cert) return res.status(403).json({ error: "not_certified" });
      if ((Number(v.row.padlet_posts) || 0) >= MAX_PADLET_POSTS * 2) return res.status(429).json({ error: "too_many" });
      const cfg = await getConfig();
      if (!cfg.padlet_api_key || !cfg.padlet_board_id) return res.status(400).json({ error: "padlet_not_set" });
      const post = {
        data: {
          type: "post",
          attributes: { content: { subject: clip(body.subject, 120), body: clip(body.body, 1500) }, color: "green" },
        },
      };
      if (cfg.padlet_section_id) post.data.relationships = { section: { data: { id: cfg.padlet_section_id } } };
      const r = await padletFetch(`/boards/${encodeURIComponent(cfg.padlet_board_id)}/posts`, cfg.padlet_api_key, { method: "POST", body: post });
      if (!r.ok) {
        console.error("padlet post", r.status, JSON.stringify(r.data).slice(0, 300));
        return res.status(502).json({ error: r.status === 401 || r.status === 403 ? "padlet_auth" : "padlet_failed" });
      }
      await sb(`/chungam_students?number=eq.${v.row.number}`, { method: "PATCH", body: { padlet_posts: (Number(v.row.padlet_posts) || 0) + 1 } });
      return res.status(200).json({ ok: true });
    }

    // ---------- 선생님 ----------
    if (op.startsWith("t_")) {
      if (!process.env.TEACHER_PIN) return res.status(503).json({ error: "teacher_pin_not_set" });
      if (!teacherOk(body.pin)) return res.status(401).json({ error: "bad_pin" });

      if (op === "t_verify") return res.status(200).json({ ok: true });

      if (op === "t_list") {
        const rows = await sb(`/chungam_students?select=number,code,progress,updated_at,chat_count&order=number.asc`);
        const cfg = await getConfig();
        const students = (rows || []).map((r) => ({ number: r.number, code: r.code, progress: r.progress || {}, updated_at: r.updated_at || 0, chat_count: r.chat_count || 0 }));
        return res.status(200).json({
          ok: true, students, maxStudents: MAX_STUDENTS,
          padletUrl: cfg.padlet_url || "", padletBoardId: cfg.padlet_board_id || "", padletKeySet: Boolean(cfg.padlet_api_key),
        });
      }

      if (op === "t_create_accounts") {
        const wanted = Array.isArray(body.numbers) ? body.numbers.map(validNumber).filter(Boolean).slice(0, 60) : [];
        const rows = await sb(`/chungam_students?select=number`);
        const have = new Set((rows || []).map((r) => r.number));
        const created = [];
        for (const n of new Set(wanted)) if (!have.has(n)) created.push({ number: n, code: randomCode(), progress: {}, updated_at: 0 });
        if (created.length) await sb(`/chungam_students`, { method: "POST", prefer: "return=minimal", body: created });
        return res.status(200).json({ ok: true, created: created.map((c) => c.number) });
      }

      if (op === "t_set_code") {
        const num = validNumber(body.number);
        const code = validCode(body.code);
        if (!num || !code) return res.status(400).json({ error: "bad_input" });
        const exists = await getStudent(num);
        if (exists) await sb(`/chungam_students?number=eq.${num}`, { method: "PATCH", body: { code, fail_count: 0, locked_until: 0 } });
        else await sb(`/chungam_students`, { method: "POST", prefer: "return=minimal", body: { number: num, code, progress: {}, updated_at: 0 } });
        return res.status(200).json({ ok: true });
      }

      if (op === "t_delete_account") {
        const num = validNumber(body.number);
        if (!num) return res.status(400).json({ error: "bad_input" });
        await sb(`/chungam_students?number=eq.${num}`, { method: "DELETE" });
        return res.status(200).json({ ok: true });
      }

      if (op === "t_clear_progress") {
        await sb(`/chungam_students?number=gte.0`, { method: "PATCH", body: { progress: {}, chat_count: 0, padlet_posts: 0, updated_at: 0 } });
        return res.status(200).json({ ok: true });
      }

      if (op === "t_set_padlet") {
        const url = String(body.padletUrl || "").trim();
        if (url && !/^https:\/\/[^\s]+$/i.test(url)) return res.status(400).json({ error: "bad_url" });
        await setConfig("padlet_url", url);
        if (body.boardId !== undefined) {
          const id = String(body.boardId || "").trim();
          if (id && !/^[A-Za-z0-9_-]{8,40}$/.test(id)) return res.status(400).json({ error: "bad_board" });
          await setConfig("padlet_board_id", id);
        }
        if (body.apiKey !== undefined) await setConfig("padlet_api_key", String(body.apiKey || "").trim());
        return res.status(200).json({ ok: true });
      }

      if (op === "t_test_padlet") {
        const cfg = await getConfig();
        if (!cfg.padlet_api_key || !cfg.padlet_board_id) return res.status(400).json({ error: "padlet_not_set" });
        const r = await padletFetch(`/boards/${encodeURIComponent(cfg.padlet_board_id)}?include=sections`, cfg.padlet_api_key);
        if (!r.ok) return res.status(400).json({ error: r.status === 401 || r.status === 403 ? "padlet_auth" : r.status === 404 ? "padlet_not_found" : "padlet_failed" });
        const a = (r.data && r.data.data && r.data.data.attributes) || {};
        return res.status(200).json({ ok: true, title: a.title || "" });
      }
    }

    return res.status(400).json({ error: "unknown_op" });
  } catch (e) {
    console.error("db error", e.message, JSON.stringify(e.detail || "").slice(0, 300));
    return res.status(500).json({ error: "server_error" });
  }
}
