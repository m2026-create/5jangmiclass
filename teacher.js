/* =====================================================================
   AI 추론 탐정 코치 충암이 — 선생님 화면 (teacher.html)
   - 실시간 현황 · 미션별 답안 모아보기 · 학생 계정 만들기 · 패들릿 연결
   ===================================================================== */
(function () {
  "use strict";
  const { TABS, ORDER, $, esc, now, hhmm, CIRCLED, ls, ss, toast, confirmBox, mascot, chan, readLocal, writeLocal, randCode, Store, normalize, badge, bubble, badWord, bindCommon, modeBadge, deployedButLocal, serverProblem, CFG, NUMBERS, numbersLabel } = window.CG;

  const S = { t: { pin: null, students: [], unit: ORDER.includes(ls.get("chungam_t_unit", "")) ? ls.get("chungam_t_unit", "") : ORDER[0], view: "monitor", filter: "all", sel: null, font: "large", board: 1, timer: null, lastCount: -1, padlet: "", boardId: "", keySet: false, showCodes: false } };
  function show(view) { ["v-landing", "v-teacher"].forEach((v) => $(v).classList.toggle("hidden", v !== view)); if (view !== "v-teacher") stopPolling(); }

  async function onTeacherSubmit(e) {
    e.preventDefault();
    const pin = $("in-pin").value.trim();
    const err = $("pin-err");
    if (!pin) { err.textContent = "⚠️ 비밀번호를 입력해 주세요."; err.classList.remove("hidden"); return; }
    const r = await Store.tVerify(pin).catch(() => ({ ok: false, error: "server" }));
    if (!r.ok) {
      err.textContent = r.error === "teacher_pin_not_set" ? "⚠️ Vercel 환경 변수 TEACHER_PIN이 아직 없어요. README를 확인해 주세요." : "⚠️ 비밀번호가 맞지 않아요.";
      err.classList.remove("hidden");
      $("f-teacher").classList.remove("shake"); void $("f-teacher").offsetWidth; $("f-teacher").classList.add("shake");
      return;
    }
    err.classList.add("hidden");
    $("in-pin").value = "";
    S.t.pin = pin;
    ss.set("chungam_v2_tpin", pin);
    enterTeacher();
  }

  /* ---------------- 8. 선생님 대시보드 ---------------- */
  function enterTeacher() {
    show("v-teacher");
    $("t-btn-mock").classList.toggle("hidden", Store.mode !== "local");
    $("set-local-pin").classList.toggle("hidden", Store.mode !== "local");
    $("padlet-auto-box").classList.toggle("opacity-50", Store.mode !== "server");
    $("stu-url").textContent = studentUrl();
    const local = Store.mode === "local";
    $("t-warn").classList.toggle("hidden", !deployedButLocal());
    $("acc-create-row").classList.add("hidden");
    $("acc-local-note").classList.remove("hidden");
    $("acc-server-note").classList.add("hidden");
    $("acc-title").textContent = "📱 학생 접속";
    renderJoin();
    renderTeacherChrome();
    startPolling();
  }

  function startPolling() {
    stopPolling();
    pollOnce();
    S.t.timer = setInterval(pollOnce, Store.mode === "server" ? 3000 : 1500);
  }
  function stopPolling() { if (S.t.timer) { clearInterval(S.t.timer); S.t.timer = null; } }

  async function pollOnce() {
    try {
      const r = await Store.tList(S.t.pin);
      S.t.students = r.students || []; S.t.accounts = r.accounts || r.students || []; S.t.padlet = r.padletUrl || ""; S.t.boardId = r.padletBoardId || ""; S.t.keySet = Boolean(r.padletKeySet);
      $("t-sync").textContent = Store.mode === "server" ? `☁️ 실시간 (3초) · ${hhmm()}` : `🟢 교실 모드 · ${hhmm()}`;
      renderTeacher();
    } catch (e) {
      $("t-sync").textContent = "⚠️ 연결이 잠시 끊겼어요";
    }
  }

  function summary(rec, unit) {
    const p = normalize(JSON.parse(JSON.stringify(rec.progress || {})));
    const t = p.tabs[unit];
    const help = [1, 2, 3].some((n) => t.m[n].st !== "passed" && ((t.hint[n] || 0) >= 3 || (t.m[n].tries >= 3 && t.m[n].st === "retry")));
    const lastSeen = p.lastSeen || rec.updated_at || 0;
    return { t, help, online: now() - lastSeen < 90000, lastSeen, cur: p.tab };
  }

  function renderTeacherChrome() {
    $("t-mascot").innerHTML = mascot("w-9 h-9");
    $("t-unit-tabs").classList.toggle("hidden", ORDER.length < 2);
    $("t-unit-tabs").innerHTML = ORDER.map((id) => `<button type="button" data-tunit="${id}" class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition ${S.t.unit === id ? "bg-white text-forest shadow" : "text-emerald-200 hover:bg-emerald-800"}">${TABS[id].emoji} ${TABS[id].pages}</button>`).join("");
    document.querySelectorAll(".tview-btn").forEach((b) => { b.className = "tview-btn px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition " + (b.dataset.tview === S.t.view ? "bg-white text-forest shadow" : "text-emerald-200 hover:bg-emerald-800"); });
    $("t-monitor").classList.toggle("hidden", S.t.view !== "monitor");
    $("t-board").classList.toggle("hidden", S.t.view !== "board");
    $("t-accounts").classList.toggle("hidden", S.t.view !== "accounts");
    $("t-font").innerHTML = [["normal", "보통"], ["large", "크게"], ["xlarge", "초대형"]].map(([k, l]) => `<button type="button" data-tfont="${k}" class="px-2 py-1 rounded-lg ${S.t.font === k ? "bg-emerald-500 text-white" : "text-emerald-200 hover:bg-emerald-800"}">${l}</button>`).join("");
  }

  const dot = (st, n, kind) => {
    const c = kind === "clue"
      ? (st === "passed" ? "bg-sky-600 text-white" : st === "retry" ? "bg-rose-200 text-rose-800" : st === "more" ? "bg-sky-100 text-sky-800" : "bg-gray-100 text-gray-400")
      : (st === "passed" ? "bg-emerald-600 text-white" : st === "partial" ? "bg-sky-400 text-white" : st === "retry" ? "bg-amber-300 text-amber-950" : "bg-gray-100 text-gray-400");
    return `<span class="w-5 h-5 rounded-full ${c} text-[10px] font-extrabold inline-flex items-center justify-center">${n}</span>`;
  };

  function renderTeacher() {
    const unit = S.t.unit, list = S.t.students;
    const sums = list.map((r) => ({ r, s: summary(r, unit) }));
    const online = sums.filter((x) => x.s.online).length;
    const certs = sums.filter((x) => x.s.t.cert).length;
    const helpN = sums.filter((x) => x.s.help).length;
    const mPass = [1, 2, 3].map((n) => sums.filter((x) => x.s.t.m[n].st === "passed").length);
    $("t-kpi").innerHTML = `<span class="px-2.5 py-1 rounded-lg bg-white/10">👥 계정 <strong class="text-emerald-300">${list.length}</strong> · 접속 중 <strong class="text-emerald-300">${online}</strong></span>
      <span class="px-2.5 py-1 rounded-lg bg-white/10">✅ 미션 <strong class="text-lime-300">${mPass.join(" / ")}</strong></span>
      <span class="px-2.5 py-1 rounded-lg bg-white/10">🏆 수료 <strong class="text-amber-300">${certs}</strong></span>
      <span class="px-2.5 py-1 rounded-lg bg-white/10">🙋 도움 <strong class="text-rose-300">${helpN}</strong></span>`;

    const filters = [["all", "전체", list.length], ["help", "🙋 도움필요", helpN], ["prog", "진행중", list.length - certs], ["cert", "🏆 수료", certs]];
    $("t-filters").innerHTML = filters.map(([k, l, c]) => `<button type="button" data-tfilter="${k}" class="px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition ${S.t.filter === k ? "bg-emerald-600 text-white" : "bg-white border border-gray-200 text-gray-700 hover:bg-emerald-50"}">${l} ${c}</button>`).join("");

    const shown = sums.filter(({ s }) => S.t.filter === "help" ? s.help : S.t.filter === "cert" ? s.t.cert : S.t.filter === "prog" ? !s.t.cert : true);
    $("t-list").innerHTML = shown.length ? shown.map(({ r, s }) => {
      const sel = r.number === S.t.sel;
      const hmax = Math.max(s.t.hint[1], s.t.hint[2], s.t.hint[3]);
      return `<button type="button" data-tsel="${r.number}" class="w-full text-left px-3 py-2.5 rounded-2xl border-2 transition flex items-center justify-between gap-2 ${sel ? "bg-emerald-50 border-emerald-600" : s.help ? "bg-rose-50/60 border-rose-300" : "bg-white border-gray-100 hover:border-emerald-300"}">
        <div class="flex items-center gap-2 min-w-0">
          <span class="relative w-9 h-9 rounded-xl ${sel ? "bg-emerald-600 text-white" : "bg-emerald-100 text-emerald-900"} font-display text-base flex items-center justify-center shrink-0">${r.number}<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ${s.online ? "bg-lime-400" : "bg-gray-300"} border-2 border-white"></span></span>
          <div class="min-w-0"><div class="text-sm font-extrabold text-gray-900 flex items-center gap-1">${r.number}번 탐정 ${s.help ? '<span class="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px]">🙋 도움</span>' : ""}${(() => { const n = s.t.msgs.filter((m) => m.s === "user" && (m.flag || badWord(m.t))).length; return n ? `<span class="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">⚠️ 말 ${n}</span>` : ""; })()}</div>
          <div class="text-[11px] text-gray-500">미션 ${s.t.active} 진행 · 💡 최대 힌트 ${hmax} · 대화 ${s.t.msgs.filter((m) => m.s === "user").length}</div></div>
        </div>
        <div class="flex flex-col items-end gap-1 shrink-0">
          <div class="flex gap-0.5">${dot(s.t.m[1].st, 1)}${dot(s.t.m[2].st, 2)}${dot(s.t.m[3].st, 3)}${s.t.cert ? '<span class="ml-0.5">🏆</span>' : ""}</div>
          <div class="flex gap-0.5">${dot(s.t.clue[1].st, 1, "clue")}${dot(s.t.clue[2].st, 2, "clue")}${dot(s.t.clue[3].st, 3, "clue")}</div>
        </div></button>`;
    }).join("") : `<div class="p-6 text-center text-sm text-gray-500 font-semibold">${list.length ? "조건에 맞는 학생이 없어요." : "아직 계정을 만든 학생이 없어요."}</div>`;

    if (list.length && !list.some((r) => r.number === S.t.sel)) S.t.sel = list[0].number;
    renderSpot();
    renderBoard(sums);
    renderJoin();
    if (S.t.view === "accounts") renderAccounts();
  }

  function renderSpot() {
    const rec = S.t.students.find((r) => r.number === S.t.sel);
    $("t-spot-empty").classList.toggle("hidden", Boolean(rec));
    $("t-spot").classList.toggle("hidden", !rec);
    if (!rec) return;
    const unit = S.t.unit, d = TABS[unit], s = summary(rec, unit), t = s.t;
    $("t-spot-name").textContent = `${rec.number}번 탐정 · ${d.emoji} ${d.pages}`;
    $("t-spot-pills").innerHTML = [
      s.online ? '<span class="px-2.5 py-1 rounded-full bg-lime-300 text-emerald-950 text-xs font-extrabold">● 접속 중</span>' : '<span class="px-2.5 py-1 rounded-full bg-white/15 text-xs font-bold">○ 쉬는 중</span>',
      `<span class="px-2.5 py-1 rounded-full bg-amber-300 text-emerald-950 text-xs font-extrabold">미션 ${t.active} 진행</span>`,
      t.cert ? '<span class="px-2.5 py-1 rounded-full bg-amber-200 text-amber-950 text-xs font-extrabold">🏆 수료</span>' : "",
      s.help ? '<span class="px-2.5 py-1 rounded-full bg-rose-400 text-white text-xs font-extrabold">🙋 도움 필요</span>' : "",
    ].join("");
    const fs = S.t.font === "xlarge" ? "text-xl sm:text-2xl" : S.t.font === "large" ? "text-base sm:text-xl" : "text-sm sm:text-base";
    const chat = $("t-spot-chat");
    const atBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 90;
    chat.innerHTML = t.msgs.length ? t.msgs.map((m) => bubble(m, null, fs, true)).join("") : '<p class="text-center text-gray-400 font-semibold py-10">아직 대화가 없어요.</p>';
    if (atBottom || t.msgs.length !== S.t.lastCount) { S.t.lastCount = t.msgs.length; requestAnimationFrame(() => { chat.scrollTop = chat.scrollHeight; }); }

    $("t-spot-note").innerHTML = `<div class="text-xs font-extrabold text-forest">📝 미션 답안 · 단서 · 힌트</div>` + d.missions.map((md) => {
      const n = md.no, mv = t.m[n], cv = t.clue[n];
      const ans = md.fields.map((f) => { const v = mv[f.key]; return v ? `<p class="text-sm text-gray-800 font-semibold break-keep">${f.label ? "🧠 " : ""}${esc(f.before || "")} <strong class="text-emerald-900">${esc(v)}</strong> ${esc(f.after || "")}</p>` : ""; }).join("") || '<p class="text-sm text-gray-400">(아직 작성 전)</p>';
      const sel = (cv.sel || []).slice().sort((a, b) => a - b).map((x) => CIRCLED[x]).join(" ") || "-";
      return `<div class="p-3 rounded-2xl bg-white border border-emerald-200 space-y-1">
        <div class="flex items-center justify-between text-xs"><span class="font-extrabold text-emerald-800">미션 ${n} · ${esc(md.page)}</span><span class="flex gap-1">${badge(mv.st)}${badge(cv.st, "clue")}</span></div>
        ${ans}<p class="text-[11px] text-gray-500">🖍️ 고른 단서: ${sel} · 💡 힌트 ${t.hint[n] || 0}단계 · 확인 ${mv.tries || 0}번${mv.soft ? ' · <b class="text-amber-700">⚠️ 세 번째 확인에서 자동 통과(선생님 확인)</b>' : ""}</p></div>`;
    }).join("") + (t.secret.tip ? `<div class="p-3 rounded-2xl bg-sky-50 border-2 border-sky-300"><div class="text-xs font-extrabold text-sky-800">🚀 나만의 추론 비법</div><p class="text-sm text-sky-950 font-bold break-keep">“${esc(t.secret.tip)}”</p></div>` : "");
  }

  function renderBoard(sums) {
    const unit = S.t.unit, d = TABS[unit], m = S.t.board, md = d.missions[m - 1];
    $("t-board-tabs").innerHTML = [1, 2, 3].map((n) => `<button type="button" data-tboard="${n}" class="px-4 py-2 rounded-2xl border-2 text-sm font-extrabold transition ${m === n ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-emerald-900 border-emerald-200"}">미션 ${n} · ${esc(d.missions[n - 1].page)}</button>`).join("")
      + `<button type="button" data-tboard="4" class="px-4 py-2 rounded-2xl border-2 text-sm font-extrabold transition ${m === 4 ? "bg-sky-600 text-white border-sky-600" : "bg-white text-sky-900 border-sky-200"}">🚀 추론 비법</button>`;
    if (m === 4) {
      $("t-board-q").textContent = "🚀 나만의 추론 비법 한 줄 정리";
      const items = sums.filter(({ s }) => s.t.secret.tip);
      $("t-board-grid").innerHTML = items.length ? items.map(({ r, s }) => `<article class="bg-sky-50 rounded-3xl border-2 border-sky-300 p-4"><span class="px-3 py-1 rounded-full bg-white text-sky-900 text-xs font-extrabold">${r.number}번</span><p class="mt-2 text-base sm:text-lg font-bold text-sky-950 break-keep">“${esc(s.t.secret.tip)}”</p></article>`).join("") : '<p class="text-gray-500 font-semibold">아직 제출한 학생이 없어요.</p>';
      return;
    }
    $("t-board-q").textContent = `미션 ${m}. ${md.question}`;
    const items = sums.filter(({ s }) => md.fields.some((f) => s.t.m[m][f.key]));
    $("t-board-grid").innerHTML = items.length ? items.map(({ r, s }) => {
      const mv = s.t.m[m];
      const body = md.fields.map((f) => mv[f.key] ? `<p class="text-sm sm:text-base text-gray-800 break-keep">${f.label ? '<span class="text-[11px] font-extrabold text-teal-700 block">🧠 경험·지식</span>' : ""}${esc(f.before || "")} <strong class="text-emerald-900">${esc(mv[f.key])}</strong> ${esc(f.after || "")}</p>` : "").join("");
      return `<article data-tjump="${r.number}" class="cursor-pointer bg-paper rounded-3xl border-2 ${mv.st === "passed" ? "border-emerald-400" : "border-gray-200"} p-4 space-y-2 hover:-translate-y-0.5 transition">
        <div class="flex items-center justify-between"><span class="px-3 py-1 rounded-full bg-emerald-100 text-forest text-xs font-extrabold">${r.number}번</span>${badge(mv.st)}</div>${body}</article>`;
    }).join("") : '<p class="text-gray-500 font-semibold">아직 답을 쓴 학생이 없어요.</p>';
  }

  /* ---------------- 학생 계정 ---------------- */
  function studentUrl() {
    try { const u = new URL(location.href); u.search = ""; u.hash = ""; u.pathname = u.pathname.replace(/teacher(\.html)?$/, ""); return u.toString(); } catch (_) { return ""; }
  }

  function renderAccounts() {
    const map = new Map((S.t.accounts || S.t.students).map((r) => [r.number, r]));
    const local = Store.mode === "local";
    $("acc-count").textContent = `들어온 학생 ${(S.t.accounts || S.t.students).filter((r) => r.updated_at > 0).length} / ${Store.max}명`;
    $("acc-grid").innerHTML = NUMBERS.map((n) => {
      const r = map.get(n);
      if (!r) return `<div class="rounded-2xl border-2 border-gray-200 bg-white p-3 text-center">
          <div class="font-display text-2xl text-gray-400">${n}번</div><div class="text-[11px] font-extrabold text-gray-400">○ 아직</div></div>`;
      if (false) return `<div class="rounded-2xl border-2 border-dashed border-gray-200 bg-white/60 p-3 text-center space-y-2">
          <div class="font-display text-2xl text-gray-300">${n}번</div>
          <button type="button" data-acc-new="${n}" class="w-full py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold">＋ 만들기</button></div>`;
      const used = r.updated_at > 0;
      return `<div class="rounded-2xl border-2 ${used ? "border-emerald-400 bg-emerald-50" : "border-gray-200 bg-white"} p-3 text-center">
          <div class="font-display text-2xl ${used ? "text-forest" : "text-gray-400"}">${n}번</div>
          <div class="text-[11px] font-extrabold ${used ? "text-emerald-700" : "text-gray-400"}">${used ? "● 들어옴" : "○ 아직"}</div></div>`;
    }).join("");
  }

  async function createAccounts() {
    const from = Math.max(1, parseInt($("acc-from").value, 10) || 1);
    const to = parseInt($("acc-to").value, 10) || NUMBERS[NUMBERS.length - 1];
    if (from > to) { toast("번호 범위를 확인해 주세요.", "err"); return; }
    const r = await Store.tCreate(S.t.pin, from, to).catch(() => ({ ok: false }));
    if (!r || r.ok === false) { toast("계정을 만들지 못했어요.", "err"); return; }
    S.t.showCodes = true;
    await pollOnce();
    toast(r.created && r.created.length ? `👥 ${r.created.length}명의 계정을 만들었어요! 코드를 확인해 나눠 주세요.` : "이미 모든 번호에 계정이 있어요.", "ok");
  }

  function printCards() {
    const list = (S.t.accounts || S.t.students).filter((r) => r.code);
    if (!list.length) { toast("먼저 계정을 만들어 주세요.", "err"); return; }
    const url = studentUrl();
    $("print-area").innerHTML = `<div class="print-grid">${list.map((r) => `<div class="slip"><div class="slip-t">🔍 충암이 로그인 카드</div><div class="slip-n">${r.number}번</div><div class="slip-c">코드 <b>${esc(r.code)}</b></div><div class="slip-u">${esc(url)}</div><div class="slip-s">코드는 나만 알고 있어요!</div></div>`).join("")}</div>`;
    try { window.print(); } catch (_) { toast("인쇄 창을 열지 못했어요.", "err"); }
  }

  function joinUrl() {
    const base = studentUrl();
    if (Store.mode === "local" && S.t.padlet && S.t.padlet !== CFG.PADLET_URL) return base + "?padlet=" + encodeURIComponent(S.t.padlet);
    return base;
  }

  function qrInto(el, text, size) {
    el.innerHTML = "";
    if (typeof QRCode !== "undefined") {
      try { new QRCode(el, { text, width: size, height: size, colorDark: "#14532D", colorLight: "#FFFFFF", correctLevel: QRCode.CorrectLevel.M }); return; } catch (_) {}
    }
    el.textContent = "QR을 만들지 못했어요. 주소를 복사해 알려 주세요.";
  }

  let lastJoin = "";
  function renderJoin() {
    const u = joinUrl();
    if (u === lastJoin) return;
    lastJoin = u;
    $("join-url").value = u;
    qrInto($("join-qr"), u, 176);
  }

  /* ---------------- 패들릿 연결 ---------------- */
  function guessBoardId(url) {
    try {
      const seg = new URL(url).pathname.split("/").filter(Boolean).pop() || "";
      const last = seg.includes("-") ? seg.split("-").pop() : seg;
      return /^[a-z0-9]{12,24}$/i.test(last) ? last : "";
    } catch (_) { return ""; }
  }

  function padletMsg(text, ok) {
    const m = $("padlet-msg");
    m.textContent = text;
    m.className = "text-xs font-bold rounded-xl px-3 py-2 " + (ok ? "bg-emerald-100 text-emerald-900" : "bg-rose-50 text-rose-700");
  }

  function openSettings() {
    $("set-padlet").value = S.t.padlet || "";
    $("set-board").value = S.t.boardId || "";
    $("set-key").value = "";
    $("set-key").placeholder = S.t.keySet ? "저장된 키가 있어요 (바꿀 때만 입력)" : "패들릿 API 키 (선택)";
    $("padlet-auto-state").textContent = S.t.keySet && S.t.boardId ? "⚡ 자동 올리기 켜짐" : "자동 올리기 꺼짐";
    $("padlet-msg").className = "hidden";
    $("m-settings").classList.remove("hidden");
  }

  async function savePadlet(extra) {
    const url = $("set-padlet").value.trim();
    if (url && !/^https:\/\/\S+$/i.test(url)) { padletMsg("⚠️ https:// 로 시작하는 주소를 넣어 주세요.", false); return false; }
    const cfg = Object.assign({ padletUrl: url, boardId: $("set-board").value.trim() }, extra || {});
    const key = $("set-key").value.trim();
    if (key) cfg.apiKey = key;
    const r = await Store.tSetPadlet(S.t.pin, cfg).catch(() => ({ ok: false }));
    if (!r.ok) { padletMsg(r.error === "bad_board" ? "⚠️ 보드 ID 모양이 맞지 않아요." : "⚠️ 저장하지 못했어요.", false); return false; }
    await pollOnce();
    openSettings();
    padletMsg(Store.mode === "local" ? "✅ 저장했어요! [📱 학생 접속]의 QR로 접속하면 디벗에도 이 패들릿이 연결돼요. (모든 디벗에 확실히 연결하려면 config.js의 PADLET_URL에도 적어 주세요)" : "✅ 저장했어요! 학생 화면의 패들릿 버튼이 이 주소로 연결돼요.", true);
    return true;
  }

  async function testPadlet() {
    if (Store.mode !== "server") { padletMsg("⚠️ 자동 올리기는 Vercel에 배포한 뒤에 쓸 수 있어요.", false); return; }
    if (!(await savePadlet())) return;
    padletMsg("⏳ 패들릿과 연결을 확인하는 중…", true);
    const r = await Store.tTestPadlet(S.t.pin).catch(() => ({ ok: false }));
    if (r.ok) padletMsg(`✅ 연결 성공! 보드 ‘${r.title || "패들릿"}’에 학생 글이 올라가요.`, true);
    else padletMsg({ padlet_not_set: "⚠️ API 키와 보드 ID를 모두 넣어 주세요.", padlet_auth: "⚠️ API 키가 맞지 않아요. 유료 패들릿 계정에서 만든 키인지 확인해 주세요.", padlet_not_found: "⚠️ 보드를 찾지 못했어요. 보드 ID를 확인해 주세요." }[r.error] || "⚠️ 연결하지 못했어요. 키와 보드 ID를 확인해 주세요.", false);
  }

  async function injectMock() {
    const d = readLocal();
    const mk = (cfg) => {
      const p = normalize({});
      p.tab = "green";
      Object.assign(p.tabs.green, cfg);
      p.lastSeen = now();
      return p;
    };
    const g = (a, b, st) => ({ a, b: b || "", st, tries: 1 });
    const c = (sel, st) => ({ sel, st, res: {} });
    const samples = {
      3: mk({ active: 3, m: { 1: g("필요한 물건이나 서비스를 서로 교환할", "", "passed"), 2: g("해결", "비상구 초록 표시를 보면 안심이 됐어", "passed"), 3: g("마을의 문제를 해결한 좋은 방법", "떠났던 주민들이 다시 돌아왔기 때문", "passed") }, clue: { 1: c([3, 7], "passed"), 2: c([11], "passed"), 3: c([11, 13], "passed") }, hint: { 1: 0, 2: 1, 3: 0 }, secret: { q1: "clue", q2: "exp", tip: "글의 단서에 내 경험을 더하면 숨은 뜻이 보인다!", done: true }, cert: true, certAt: now(),
        msgs: [{ s: "bot", t: TABS.green.welcome }, { s: "user", t: "녹색은 생명을 상징하니까 서로를 살리는 방법 같아요" }, { s: "bot", t: "👏 단서와 이어지는 멋진 추론이에요!" }] }),
      8: mk({ active: 2, m: { 1: g("서로 바꿀", "", "passed"), 2: g("보호", "", "partial"), 3: g("", "", "empty") }, clue: { 1: c([3, 8], "passed"), 2: c([], "empty"), 3: c([], "empty") }, hint: { 1: 1, 2: 1, 3: 0 },
        msgs: [{ s: "bot", t: TABS.green.welcome }, { s: "user", t: "힌트 주세요" }, { s: "bot", t: TABS.green.missions[1].hints[0] }] }),
      33: mk({ active: 2, m: { 1: g("교환할", "", "passed"), 2: g("돈", "", "retry"), 3: g("", "", "empty") }, clue: { 1: c([3, 7, 1], "retry"), 2: c([], "empty"), 3: c([], "empty") }, hint: { 1: 2, 2: 3, 3: 0 },
        msgs: [{ s: "bot", t: TABS.green.welcome }, { s: "user", t: "모르겠어요" }, { s: "bot", t: TABS.green.missions[1].hints[2] }] }),
      40: mk({ active: 1, m: { 1: g("", "", "empty"), 2: g("", "", "empty"), 3: g("", "", "empty") }, msgs: [{ s: "bot", t: TABS.green.welcome }] }),
    };
    Object.keys(samples).forEach((n) => { d.accounts[n] = { code: randCode(), progress: samples[n], updated_at: now() }; });
    writeLocal(d);
    S.t.unit = "green"; ls.set("chungam_t_unit", "green");
    renderTeacherChrome();
    await pollOnce();
    toast("✨ 가상 학생 4명을 넣었어요", "ok");
  }


  // 연결 점검: AI 코치(Claude)와 실시간 서버(Supabase)를 한 번에 확인해요(키는 보여 주지 않아요).
  async function checkAI() {
    const b = $("t-btn-ai"); b.disabled = true; b.textContent = "🩺 점검 중…";
    const get = async (fn) => { try { return await fn(); } catch (_) { return null; } };
    const ai = await get(async () => {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch("/api/coach?check=1", { cache: "no-store", signal: ctl.signal }); clearTimeout(tm);
      return r.status === 404 ? { check: "missing", msg: "api/coach.js 파일이 배포되지 않았어요. 깃허브 api 폴더 안에 coach.js가 있는지 확인해 주세요." } : r.json();
    }) || { check: "net", msg: "서버에 닿지 않아요. 배포된 주소(https://…vercel.app)에서 열었는지 확인해 주세요." };
    const db = await get(async () => {
      const r = await fetch("/api/db", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "health" }) });
      return r.status === 404 ? { ok: false, msg: "api/db.js 파일이 배포되지 않았어요." } : r.json();
    }) || { ok: false, msg: "실시간 서버 점검에 실패했어요." };
    b.disabled = false; b.textContent = "🩺 연결 점검";
    const aiOk = ai && ai.check === "ok", dbOk = db && db.ok;
    const mode = Store.mode === "server" ? "지금 이 화면: ☁️ 실시간 모드" : "지금 이 화면: 🟢 교실 모드" + (dbOk ? " → 새로고침하면 실시간 모드로 바뀌어요" : "");
    confirmBox({ icon: aiOk && dbOk ? "🟢" : "🩺", title: "연결 점검 결과",
      msg: `🤖 AI 코치: ${aiOk ? "정상" : "확인 필요"} — ${(ai && ai.msg) || ""}\n\n☁️ 실시간 서버(학생 채팅 보기): ${dbOk ? "정상" : "확인 필요"} — ${(db && db.msg) || ""}\n\n${mode}`, ok: "확인", onOk: () => {} });
  }

  function bind() {
    // 선생님
    $("t-btn-lock").addEventListener("click", () => { ss.del("chungam_v2_tpin"); S.t.pin = null; show("v-landing"); toast("🔒 대시보드를 잠갔어요."); });
    $("f-teacher").addEventListener("submit", onTeacherSubmit);
    $("t-btn-mock").addEventListener("click", injectMock);
    $("t-btn-settings").addEventListener("click", openSettings);
    $("t-btn-ai").addEventListener("click", checkAI);
    $("t-btn-demo").addEventListener("click", () => {
      try { localStorage.setItem("chungam_demo_until", String(now() + 3 * 60 * 60 * 1000)); } catch (_) {}
      const w = window.open("index.html#demo", "_blank");
      if (w) { try { w.opener = null; } catch (_) {} } else location.href = "index.html#demo";
    });
    $("t-btn-reset-one").addEventListener("click", () => {
      const n = S.t.sel; if (!n) return;
      confirmBox({ icon: "🗑️", title: `${n}번 기록을 처음으로 되돌릴까요?`, msg: "이 학생의 미션·채팅·수료증 기록이 모두 지워져요. 열려 있던 학생 화면도 새로 시작해요.", ok: "초기화",
        onOk: async () => { const ok = await Store.tResetOne(S.t.pin, n).catch(() => false); toast(ok ? `${n}번 기록을 초기화했어요.` : "초기화하지 못했어요."); S.t.lastCount = -1; await pollOnce(); } });
    });
    $("t-unit-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tunit]"); if (!b) return; S.t.unit = b.dataset.tunit; ls.set("chungam_t_unit", S.t.unit); S.t.lastCount = -1; renderTeacherChrome(); renderTeacher(); });
    document.querySelectorAll(".tview-btn").forEach((b) => b.addEventListener("click", () => { S.t.view = b.dataset.tview; renderTeacherChrome(); }));
    $("t-filters").addEventListener("click", (e) => { const b = e.target.closest("[data-tfilter]"); if (b) { S.t.filter = b.dataset.tfilter; renderTeacher(); } });
    $("t-list").addEventListener("click", (e) => { const b = e.target.closest("[data-tsel]"); if (b) { S.t.sel = Number(b.dataset.tsel); S.t.lastCount = -1; renderTeacher(); } });
    $("t-font").addEventListener("click", (e) => { const b = e.target.closest("[data-tfont]"); if (b) { S.t.font = b.dataset.tfont; renderTeacherChrome(); renderSpot(); } });
    const step = (d) => { const l = S.t.students; if (!l.length) return; const i = l.findIndex((r) => r.number === S.t.sel); S.t.sel = l[(i + d + l.length) % l.length].number; S.t.lastCount = -1; renderTeacher(); };
    $("t-prev").addEventListener("click", () => step(-1));
    $("t-next").addEventListener("click", () => step(1));
    $("t-board-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tboard]"); if (b) { S.t.board = Number(b.dataset.tboard); renderTeacher(); } });
    $("t-board-grid").addEventListener("click", (e) => { const b = e.target.closest("[data-tjump]"); if (b) { S.t.sel = Number(b.dataset.tjump); S.t.view = "monitor"; S.t.lastCount = -1; renderTeacherChrome(); renderTeacher(); } });

    // 패들릿 설정
    $("set-padlet").addEventListener("change", () => { if (!$("set-board").value.trim()) $("set-board").value = guessBoardId($("set-padlet").value.trim()); });
    $("btn-save-padlet").addEventListener("click", () => savePadlet());
    $("btn-test-padlet").addEventListener("click", testPadlet);
    $("btn-off-padlet").addEventListener("click", () => { $("set-key").value = ""; savePadlet({ apiKey: "", boardId: "" }).then(() => { $("set-board").value = ""; }); });

    // 접속 QR
    $("btn-join-copy").addEventListener("click", () => {
      const el = $("join-url"); el.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (_) {}
      if (!ok && navigator.clipboard) navigator.clipboard.writeText(el.value).catch(() => {});
      toast("📋 학생 접속 주소를 복사했어요!", "ok");
    });
    $("btn-join-big").addEventListener("click", () => { const u = joinUrl(); $("big-qr-url").textContent = u; qrInto($("big-qr"), u, Math.min(520, innerWidth - 80, innerHeight - 260)); $("m-qr").classList.remove("hidden"); });

    // 계정
    $("btn-acc-create").addEventListener("click", createAccounts);
    $("btn-acc-print").addEventListener("click", printCards);
    $("btn-acc-show").addEventListener("click", () => { S.t.showCodes = !S.t.showCodes; renderAccounts(); });
    $("acc-grid").addEventListener("click", (e) => {
      let b;
      if ((b = e.target.closest("[data-acc-new]"))) {
        const n = Number(b.dataset.accNew);
        Store.tSetCode(S.t.pin, n, randCode()).then(async (ok) => { S.t.showCodes = true; await pollOnce(); toast(ok ? `${n}번 계정을 만들었어요.` : "만들지 못했어요.", ok ? "ok" : "err"); });
        return;
      }
      if ((b = e.target.closest("[data-acc-reset]"))) {
        const n = Number(b.dataset.accReset);
        confirmBox({ icon: "🔑", title: `${n}번 코드를 새로 만들까요?`, msg: "활동 기록은 그대로 두고 코드만 바뀌어요. 학생에게 새 코드를 알려 주세요.", ok: "새 코드",
          onOk: async () => { const ok = await Store.tSetCode(S.t.pin, n, randCode()).catch(() => false); S.t.showCodes = true; await pollOnce(); toast(ok ? `${n}번 코드를 바꿨어요.` : "바꾸지 못했어요.", ok ? "ok" : "err"); } });
        return;
      }
      if ((b = e.target.closest("[data-acc-del]"))) {
        const n = Number(b.dataset.accDel);
        confirmBox({ icon: "🗑️", title: `${n}번 계정을 지울까요?`, msg: "그 학생의 활동 기록도 함께 지워져요.", ok: "지우기",
          onOk: async () => { const ok = await Store.tDelete(S.t.pin, n).catch(() => false); await pollOnce(); toast(ok ? `${n}번 계정을 지웠어요.` : "지우지 못했어요.", ok ? "ok" : "err"); } });
      }
    });

    $("btn-clear-all").addEventListener("click", () => confirmBox({ icon: "🗑️", title: "모든 활동 기록을 비울까요?", msg: "계정은 그대로 두고 미션·채팅·수료증 기록만 지워요. 학생이 지금 접속해 있다면 새로고침 후 처음부터 시작해요.", ok: "비우기",
      onOk: async () => { const ok = await Store.tClear(S.t.pin).catch(() => false); toast(ok ? "활동 기록을 비웠어요." : "비우지 못했어요.", ok ? "ok" : "err"); await pollOnce(); } }));
    $("btn-newpin").addEventListener("click", () => {
      const p = $("set-newpin").value.trim();
      if (p.length < 4) { toast("4자 이상으로 정해 주세요.", "err"); return; }
      Store.setLocalPin(p); S.t.pin = p; ss.set("chungam_v2_tpin", p); $("set-newpin").value = ""; toast("🔐 비밀번호를 바꿨어요.", "ok");
    });
    $("m-settings").addEventListener("click", (e) => { if (e.target.id === "m-settings") $("m-settings").classList.add("hidden"); });
    if (chan) chan.onmessage = () => { if (S.t.pin && !$("v-teacher").classList.contains("hidden")) pollOnce(); };
  }

  async function init() {
    $("land-mascot").innerHTML = mascot("w-20 h-20");
    bindCommon();
    bind();
    await Store.detect();
    $("badge-mode").textContent = modeBadge();
    $("acc-to").value = NUMBERS[NUMBERS.length - 1];
    try {
      const pin = ss.get("chungam_v2_tpin");
      if (pin) { const r = await Store.tVerify(pin); if (r.ok) { S.t.pin = pin; return enterTeacher(); } }
    } catch (_) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
