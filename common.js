/* =====================================================================
   AI 추론 탐정 코치 충암이 — 공통 도구 (학생 화면 · 선생님 화면이 함께 씀)
   - 서버 모드: /api/db(Supabase)와 /api/chat(Claude)을 씁니다. 28대 기기가 실시간으로 이어져요.
   - 체험 모드: 서버가 없으면 이 기기(브라우저) 안에만 저장합니다. 리허설용.
   - 힌트 1·2·3, 교과서 단서 확인, 채점은 정해진 규칙으로 처리해 언제나 같은 결과를 줍니다.
   ===================================================================== */
window.CG = (function () {
  "use strict";
  const C = window.CHUNGAM_CONTENT;
  const TABS = C.tabs;
  const ORDER = C.order;

  /* ---------------- 1. 공통 도구 ---------------- */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong class="font-extrabold text-emerald-950">$1</strong>').replace(/\n/g, "<br>");
  const now = () => Date.now();
  const hhmm = () => { try { return new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }); } catch (_) { return ""; } };
  const CIRCLED = ["", "①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫", "⑬", "⑭", "⑮", "⑯"];
  const PII = [/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/, /\d{6}[-\s]?[1-8]\d{6}/, /[\w.+-]+@[\w-]+\.[\w.-]+/];

  const mem = new Map();
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch (_) {} return mem.has(k) ? mem.get(k) : d; },
    set(k, v) { mem.set(k, String(v)); try { localStorage.setItem(k, String(v)); } catch (_) {} },
    del(k) { mem.delete(k); try { localStorage.removeItem(k); } catch (_) {} },
  };
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (_) { return mem.get("s:" + k) || null; } },
    set(k, v) { mem.set("s:" + k, v); try { sessionStorage.setItem(k, v); } catch (_) {} },
    del(k) { mem.delete("s:" + k); try { sessionStorage.removeItem(k); } catch (_) {} },
  };

  let toastTimer = null;
  function toast(msg, tone) {
    const t = $("toast");
    t.textContent = msg;
    t.className = "pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] transition-all duration-300 text-xs sm:text-sm font-bold px-5 py-3 rounded-full shadow-2xl max-w-[92vw] text-center opacity-100 "
      + (tone === "ok" ? "bg-emerald-700 text-white" : tone === "err" ? "bg-rose-700 text-white" : "bg-gray-900/95 text-white");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove("opacity-100"); t.classList.add("opacity-0"); }, 2800);
  }

  let pendingConfirm = null;
  function confirmBox({ icon, title, msg, ok, onOk }) {
    $("cf-icon").textContent = icon || "⚠️";
    $("cf-title").textContent = title;
    $("cf-msg").textContent = msg || "";
    $("cf-ok").textContent = ok || "확인";
    pendingConfirm = onOk;
    $("m-confirm").classList.remove("hidden");
  }

  function mascot(cls) {
    return '<svg viewBox="0 0 100 100" class="' + (cls || "w-full h-full") + '" aria-label="충암이">'
      + '<ellipse cx="50" cy="28" rx="31" ry="12" fill="#047857"/><path d="M24 27 Q50 5 76 27 Z" fill="#10B981" stroke="#065F46" stroke-width="3"/>'
      + '<path d="M16 30 Q50 22 84 30 Q50 35 16 30 Z" fill="#065F46"/><path d="M50 16 C49 9,41 7,40 13 C39 17,46 18,50 16 Z" fill="#FDE047"/>'
      + '<path d="M50 16 C51 9,59 7,60 13 C61 17,54 18,50 16 Z" fill="#FEF08A"/><circle cx="50" cy="54" r="26" fill="#FEF3C7" stroke="#047857" stroke-width="3.5"/>'
      + '<circle cx="40" cy="51" r="3.6" fill="#1F2937"/><circle cx="60" cy="51" r="3.6" fill="#1F2937"/><circle cx="41.2" cy="49.7" r="1.2" fill="#fff"/><circle cx="61.2" cy="49.7" r="1.2" fill="#fff"/>'
      + '<ellipse cx="32" cy="57" rx="4.2" ry="2.6" fill="#FCA5A5" opacity=".75"/><ellipse cx="68" cy="57" rx="4.2" ry="2.6" fill="#FCA5A5" opacity=".75"/>'
      + '<path d="M43 60 Q50 67 57 60" fill="none" stroke="#1F2937" stroke-width="3" stroke-linecap="round"/>'
      + '<circle cx="77" cy="70" r="11" fill="#E0F2FE" stroke="#D97706" stroke-width="4"/><line x1="85" y1="78" x2="93" y2="86" stroke="#92400E" stroke-width="5" stroke-linecap="round"/></svg>';
  }

  function confetti(ms) {
    const cv = $("confetti"), ctx = cv.getContext("2d");
    if (!ctx) return;
    cv.width = innerWidth; cv.height = innerHeight; cv.classList.remove("hidden");
    const colors = ["#10B981", "#34D399", "#F59E0B", "#FDE047", "#38BDF8", "#FB7185", "#A78BFA"];
    const ps = Array.from({ length: 110 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .4, w: 7 + Math.random() * 7, h: 5 + Math.random() * 8, vx: (Math.random() - .5) * 4.5, vy: 2.8 + Math.random() * 4.5, r: Math.random() * 6, vr: (Math.random() - .5) * .2, c: colors[(Math.random() * colors.length) | 0] }));
    const t0 = performance.now(), dur = ms || 2600;
    (function f(t) {
      const e = t - t0; ctx.clearRect(0, 0, cv.width, cv.height); ctx.globalAlpha = e > dur - 600 ? Math.max(0, (dur - e) / 600) : 1;
      ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += .04; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
      if (e < dur) requestAnimationFrame(f); else { ctx.clearRect(0, 0, cv.width, cv.height); cv.classList.add("hidden"); }
    })(t0);
  }

  /* ---------------- 2. 저장소 (서버 / 체험) ---------------- */
  const LOCAL_DB = "chungam_v2_localdb";
  const chan = (() => { try { return typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("chungam_v2") : null; } catch (_) { return null; } })();

  async function api(path, body) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
      const data = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, data };
    } finally { clearTimeout(timer); }
  }

  // 교실 모드 설정(config.js). 학생 코드는 CLASS_KEY와 번호로 계산되어 어느 기기에서나 똑같아요.
  const CFG = Object.assign({ CLASS_NAME: "5학년", CLASS_KEY: "chungam-class", TEACHER_PIN: "3030", PADLET_URL: "", STUDENT_NUMBERS: "1-14, 31-44" }, window.CHUNGAM_CONFIG || {});
  const ENTRY_CODE = "0000"; // 계정 없이 번호만으로 들어가요. 서버 모드에서 쓰는 고정 값
  // "1-14, 31-44" → [1..14, 31..44]
  function parseNumbers(spec) {
    const set = new Set();
    String(spec || "").split(/[,\s]+/).filter(Boolean).forEach((part) => {
      const m = part.match(/^(\d+)(?:[-~](\d+))?$/);
      if (!m) return;
      const a = Number(m[1]), b = Number(m[2] || m[1]);
      for (let n = Math.min(a, b); n <= Math.max(a, b) && n <= 99; n++) if (n >= 1) set.add(n);
    });
    const list = Array.from(set).sort((x, y) => x - y);
    return list.length ? list : Array.from({ length: 28 }, (_, i) => i + 1);
  }
  const NUMBERS = parseNumbers(CFG.STUDENT_NUMBERS);
  // 화면에 보여 줄 번호 설명: "1~14번, 31~44번"
  function numbersLabel() {
    const out = []; let s = NUMBERS[0], p = NUMBERS[0];
    for (let i = 1; i <= NUMBERS.length; i++) {
      const n = NUMBERS[i];
      if (n === p + 1) { p = n; continue; }
      out.push(s === p ? `${s}번` : `${s}~${p}번`); s = p = n;
    }
    return out.join(", ");
  }
  function codeFor(n) {
    let h = 0x811c9dc5;
    const str = String(CFG.CLASS_KEY) + ":" + n;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return String(1000 + (h % 9000));
  }
  const PADLET_KEY = "chungam_v2_padlet";
  function localPadlet() { return ls.get(PADLET_KEY, "") || CFG.PADLET_URL || ""; }

  function readLocal() {
    try { const d = JSON.parse(ls.get(LOCAL_DB, "{}")); if (d && typeof d === "object") return Object.assign({ accounts: {}, config: {}, pin: "" }, d); } catch (_) {}
    return { accounts: {}, config: {}, pin: "" };
  }
  function writeLocal(d) { ls.set(LOCAL_DB, JSON.stringify(d)); try { chan && chan.postMessage({ type: "changed" }); } catch (_) {} }

  const randCode = () => String(Math.floor(Math.random() * 9000) + 1000);

  const Store = {
    mode: "local", ai: false, numbers: NUMBERS,
    get max() { return NUMBERS.length; },
    isValid(n) { return NUMBERS.includes(Number(n)); },
    async detect() {
      this.reason = "no_api";
      try {
        const r = await api("/api/db", { op: "ping" });
        if (r.ok && r.data && r.data.db) { this.mode = "server"; this.ai = Boolean(r.data.ai); this.reason = ""; return; }
        if (r.ok && r.data && r.data.ok) this.reason = "no_db";
      } catch (_) {}
      this.mode = "local"; this.ai = false;
    },
    // ---------- 학생 ----------
    async login(n, code) {
      code = ENTRY_CODE;
      if (this.mode === "server") {
        const r = await api("/api/db", { op: "login", number: n, code });
        if (r.ok) { this.session = r.data.session || Date.now(); return { ok: true, progress: r.data.progress || {} }; }
        return { ok: false, error: (r.data && r.data.error) || "server", left: r.data && r.data.left, wait: r.data && r.data.wait };
      }
      if (!this.isValid(n)) return { ok: false, error: "bad_number" };
      const a = readLocal().accounts[n];
      return { ok: true, progress: (a && a.progress) || {} };
    },
    async save(n, code, progress) {
      if (this.mode === "server") {
        const r = await api("/api/db", { op: "save", number: n, code, progress, session: this.session || 0 });
        if (r.status === 409) return "reset";
        return r.ok;
      }
      const d = readLocal();
      d.accounts[n] = { code: codeFor(n), progress, updated_at: now() };
      writeLocal(d);
      return true;
    },
    async config() {
      if (this.mode === "server") { const r = await api("/api/db", { op: "config" }); return r.ok ? r.data : {}; }
      return { padletUrl: localPadlet(), padletAuto: false };
    },
    async postPadlet(n, code, tab, subject, body) {
      if (this.mode !== "server") return { ok: false, error: "local" };
      const r = await api("/api/db", { op: "post_padlet", number: n, code, tab, subject, body });
      return r.ok ? { ok: true } : { ok: false, error: (r.data && r.data.error) || "server" };
    },
    // ---------- 선생님 ----------
    async tVerify(pin) {
      if (this.mode === "server") {
        const r = await api("/api/db", { op: "t_verify", pin });
        return r.ok ? { ok: true } : { ok: false, error: (r.data && r.data.error) || "server" };
      }
      return { ok: pin === (readLocal().pin || String(CFG.TEACHER_PIN)), error: "bad_pin" };
    },
    async tList(pin) {
      if (this.mode === "server") {
        const r = await api("/api/db", { op: "t_list", pin });
        if (!r.ok) throw new Error("list_" + r.status);
        return r.data;
      }
      const d = readLocal();
      const students = Object.keys(d.accounts).filter((k) => d.accounts[k].updated_at).map((k) => ({ number: Number(k), code: codeFor(Number(k)), progress: d.accounts[k].progress || {}, updated_at: d.accounts[k].updated_at || 0 })).sort((a, b) => a.number - b.number);
      const accounts = NUMBERS.map((n) => ({ number: n, code: codeFor(n), updated_at: (d.accounts[n] && d.accounts[n].updated_at) || 0 }));
      return { students, accounts, padletUrl: localPadlet(), padletBoardId: "", padletKeySet: false };
    },
    async tCreate(pin, from, to) {
      if (this.mode === "server") { const r = await api("/api/db", { op: "t_create_accounts", pin, numbers: NUMBERS.filter((n) => n >= from && n <= to) }); return r.ok ? r.data : { ok: false }; }
      const d = readLocal(); const created = [];
      for (const n of NUMBERS) if (n >= from && n <= to && !d.accounts[n]) { d.accounts[n] = { code: randCode(), progress: {}, updated_at: 0 }; created.push(n); }
      writeLocal(d); return { ok: true, created };
    },
    async tSetCode(pin, n, code) {
      if (this.mode === "server") return (await api("/api/db", { op: "t_set_code", pin, number: n, code })).ok;
      const d = readLocal(); d.accounts[n] = Object.assign(d.accounts[n] || { progress: {}, updated_at: 0 }, { code }); writeLocal(d); return true;
    },
    async tDelete(pin, n) {
      if (this.mode === "server") return (await api("/api/db", { op: "t_delete_account", pin, number: n })).ok;
      const d = readLocal(); delete d.accounts[n]; writeLocal(d); return true;
    },
    async tResetOne(pin, n) {
      if (this.mode === "server") return (await api("/api/db", { op: "t_reset_student", pin, number: n })).ok;
      const d = readLocal(); if (d.accounts[n]) { d.accounts[n].progress = {}; d.accounts[n].updated_at = 0; } writeLocal(d); return true;
    },
    async tClear(pin) {
      if (this.mode === "server") return (await api("/api/db", { op: "t_clear_progress", pin })).ok;
      const d = readLocal(); Object.values(d.accounts).forEach((a) => { a.progress = {}; a.updated_at = 0; }); writeLocal(d); return true;
    },
    async tSetPadlet(pin, cfg) {
      if (this.mode === "server") { const r = await api("/api/db", Object.assign({ op: "t_set_padlet", pin }, cfg)); return { ok: r.ok, error: r.data && r.data.error }; }
      ls.set(PADLET_KEY, cfg.padletUrl || ""); return { ok: true };
    },
    async tTestPadlet(pin) {
      if (this.mode !== "server") return { ok: false, error: "local" };
      const r = await api("/api/db", { op: "t_test_padlet", pin });
      return r.ok ? r.data : { ok: false, error: (r.data && r.data.error) || "server" };
    },
    setLocalPin(p) { const d = readLocal(); d.pin = p; writeLocal(d); },
  };

  /* ---------------- 3. 상태 ---------------- */
  function newTab() {
    return {
      active: 1,
      m: { 1: { a: "", b: "", st: "empty", tries: 0 }, 2: { a: "", b: "", st: "empty", tries: 0 }, 3: { a: "", b: "", st: "empty", tries: 0 } },
      clue: { 1: { sel: [], st: "empty", res: {} }, 2: { sel: [], st: "empty", res: {} }, 3: { sel: [], st: "empty", res: {} } },
      hint: { 1: 0, 2: 0, 3: 0 },
      secret: { q1: "", q2: "", tip: "", done: false },
      cert: false, certAt: 0,
      msgs: [],
    };
  }
  function normalize(p) {
    const out = p && typeof p === "object" ? p : {};
    out.tabs = out.tabs || {};
    ORDER.forEach((id) => {
      const base = newTab();
      const t = out.tabs[id] || {};
      out.tabs[id] = {
        active: [1, 2, 3].includes(t.active) ? t.active : 1,
        m: Object.assign(base.m, t.m || {}),
        clue: Object.assign(base.clue, t.clue || {}),
        hint: Object.assign(base.hint, t.hint || {}),
        secret: Object.assign(base.secret, t.secret || {}),
        cert: Boolean(t.cert), certAt: t.certAt || 0, _unlockNoted: Boolean(t._unlockNoted), padletPosted: Number(t.padletPosted) || 0,
        msgs: Array.isArray(t.msgs) ? t.msgs : [],
      };
    });
    out.tab = ORDER.includes(out.tab) ? out.tab : ORDER[0];
    return out;
  }


  function stColor(st) {
    return st === "passed" ? "bg-emerald-600 text-white border-emerald-600" : st === "partial" ? "bg-sky-100 text-sky-900 border-sky-300" : st === "retry" ? "bg-amber-100 text-amber-950 border-amber-300" : "bg-white text-emerald-900 border-emerald-200";
  }

  function badge(st, kind) {
    const map = kind === "clue"
      ? { passed: ["bg-sky-600 text-white", "단서 ✓"], retry: ["bg-rose-100 text-rose-800", "단서 다시"], more: ["bg-sky-100 text-sky-900", "단서 더 찾기"], empty: ["bg-gray-100 text-gray-500", "단서 전"] }
      : { passed: ["bg-emerald-600 text-white", "추론 ✓"], partial: ["bg-sky-100 text-sky-900", "문장 늘리기"], retry: ["bg-amber-200 text-amber-950", "다시 생각"], empty: ["bg-gray-100 text-gray-500", "추론 전"] };
    const [c, l] = map[st] || map.empty;
    return `<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold ${c}">${l}</span>`;
  }

  // 욕설·비속어 알아채기 (띄어쓰기·숫자·기호를 끼워 넣은 변형, 초성, 영타까지)
  const BAD_RE = /(씨발|시발|ㅅㅂ|ㅆㅂ|씨바|쉬발|씌발|십알|씹새|씹할|씹년|병신|븅신|빙신|ㅂㅅ|ㅄ|개새|개색|개세끼|ㄱㅅㄲ|새끼|섀끼|ㅅㄲ|존나|존내|ㅈㄴ|좆|ㅈ같|지랄|ㅈㄹ|미친놈|미친년|미친새|ㅁㅊ|닥쳐|꺼져|엿먹|느금|니미|엠창|fuck|shit|bitch|sibal|tlqkf|qudtls|wlfkf|whssk)/i;
  function badWord(text) {
    const t = String(text || "").toLowerCase().replace(/시발(점|역)|시바(견|이누)/g, "");
    return BAD_RE.test(t.replace(/[\s\d.,!?~*_\-^'"`·:;/\\|()\[\]{}<>@#$%&+=]+/g, ""));
  }

  function bubble(msg, extras, big, teacher) {
    const fs = big || "text-sm sm:text-[15px]";
    if (msg.s === "note") {
      return `<div class="flex justify-center"><span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[11px] sm:text-xs font-extrabold">${fmt(msg.t)}</span></div>`;
    }
    if (msg.s === "user") {
      const flag = teacher && msg.flag ? '<span class="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-extrabold mr-1">⚠️ 고운 말 지도</span>' : "";
      return `<div class="flex justify-end pop"><div class="max-w-[85%] flex flex-col items-end"><span class="text-[10px] text-gray-400 mb-1 mr-1">${flag}${esc(msg.time || "")}</span>
        <div class="bg-gradient-to-br from-emerald-600 to-teal-600 text-white px-4 py-3 rounded-2xl rounded-tr-sm ${fs} leading-relaxed shadow-md">${fmt(msg.t)}</div></div></div>`;
    }
    const box = msg.hl ? "bg-gradient-to-br from-amber-50 to-emerald-50 border-2 border-amber-400" : "bg-white border-2 border-emerald-200";
    return `<div class="flex items-start gap-2.5 pop"><div class="w-10 h-10 shrink-0 rounded-full bg-emerald-50 border-2 border-emerald-400 flex items-center justify-center mt-0.5">${mascot("w-9 h-9")}</div>
      <div class="max-w-[88%]"><div class="flex items-center gap-1.5 mb-1 ml-1"><span class="text-xs font-extrabold text-forest">충암이</span>${msg.ai ? '<span class="px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-900 text-[10px] font-extrabold">🤖 AI 코치</span>' : ""}<span class="text-[10px] text-gray-400">${esc(msg.time || "")}</span></div>
      <div class="${box} text-gray-800 px-4 py-3 rounded-2xl rounded-tl-sm ${fs} leading-relaxed shadow-sm"><div data-msgtext>${fmt(msg.t)}</div>${extras ? extras(msg) : ""}</div></div></div>`;
  }

  // 확인 창 · 닫기 버튼 연결 (두 화면 공통)
  function bindCommon() {
    document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => $(b.dataset.close).classList.add("hidden")));
    const cc = $("cf-cancel"), ok = $("cf-ok");
    if (cc) cc.addEventListener("click", () => { $("m-confirm").classList.add("hidden"); pendingConfirm = null; });
    if (ok) ok.addEventListener("click", () => { const f = pendingConfirm; $("m-confirm").classList.add("hidden"); pendingConfirm = null; if (typeof f === "function") f(); });
  }

  // 배포된 주소인데 서버(Supabase)에 연결되지 않은 경우: 기록이 기기마다 따로 저장되는 위험한 상태
  function deployedButLocal() { // 배포된 주소에서 서버 없이 도는 '교실 모드'인가
    const h = location.hostname;
    return Store.mode === "local" && location.protocol.startsWith("http") && !/^(localhost|127\.|192\.168\.|10\.)/.test(h) && !/claude|claudeusercontent/.test(h);
  }
  function serverProblem() {
    return Store.reason === "no_db"
      ? "Vercel 환경 변수 SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY가 없어요. 넣은 뒤 Deployments → Redeploy를 눌러 주세요."
      : "서버(api 폴더)가 배포되지 않았어요. GitHub에 api 폴더가 폴더째 올라갔는지 확인하고 다시 배포해 주세요.";
  }

  function modeBadge() {
    return Store.mode === "server" ? (Store.ai ? "☁️ 실시간 서버 + 🟢 AI 코치 연결됨" : "☁️ 실시간 서버 연결됨 (기본 엔진)") : "🟢 교실 모드: 바로 사용 · 기록은 각 기기에 저장";
  }

  return { C, TABS, ORDER, $, esc, fmt, now, hhmm, CIRCLED, PII, ls, ss, toast, confirmBox, mascot, confetti, api, chan, readLocal, writeLocal, randCode, Store, newTab, normalize, stColor, badge, bubble, badWord, bindCommon, modeBadge, deployedButLocal, serverProblem, CFG, codeFor, PADLET_KEY, NUMBERS, numbersLabel, ENTRY_CODE };
})();
