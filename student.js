/* =====================================================================
   AI 추론 탐정 코치 충암이 — 학생 화면 (index.html)
   - 계정은 선생님이 대시보드(teacher.html)에서 만들어 줍니다. 학생은 번호와 4자리 코드로 로그인만 해요.
   ===================================================================== */
(function () {
  "use strict";
  const { fmt, TABS, ORDER, $, esc, now, hhmm, CIRCLED, PII, ss, toast, confirmBox, mascot, confetti, api, Store, normalize, stColor, badge, bubble, badWord, bindCommon, modeBadge, deployedButLocal, serverProblem, ls, PADLET_KEY, numbersLabel, NUMBERS, ENTRY_CODE } = window.CG;

  const S = { coach: false, number: null, code: null, prog: null, padletUrl: "", padletAuto: false, note: "missions", mob: "chat", clueM: { micro: 1, green: 1 }, busy: false, lastSend: 0, hb: null };
  const tab = () => S.prog.tabs[S.prog.tab];
  const DEMO_N = 0, DEMO_KEY = "chungam_demo_prog", DEMO_TOKEN = "chungam_demo_until";
  const who = () => (S.demo ? "선생님(시연)" : `${S.number}번 탐정`);
  const def = () => TABS[S.prog.tab];
  const mdef = (n) => def().missions[n - 1];
  function show(view) { ["v-landing", "v-student"].forEach((v) => $(v).classList.toggle("hidden", v !== view)); }

  /* ---------------- 4. 저장 ---------------- */
  let saveTimer = null;
  function save(immediate) {
    if (!S.prog || S.number == null) return;
    if (S.demo) {
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(S.prog)); } catch (_) {}
      $("save-pill").textContent = "시연 · 기록에 안 남아요"; $("save-pill").className = "px-2 py-0.5 rounded-full text-[11px] font-bold text-fuchsia-600";
      return;
    }
    S.prog.lastSeen = now();
    ORDER.forEach((id) => { const t = S.prog.tabs[id]; if (t.msgs.length > 80) t.msgs = t.msgs.slice(-80); });
    $("save-pill").textContent = "저장 중…"; $("save-pill").className = "px-2 py-0.5 rounded-full text-[11px] font-bold text-sky-600";
    const n = S.number, c = S.code, p = S.prog;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      let ok = false;
      try { ok = await Store.save(n, c, p); } catch (_) { ok = false; }
      if (ok === "reset") {
        toast("🔄 선생님이 기록을 처음으로 되돌렸어요. 새로 시작해요!");
        S.number = null; setTimeout(() => location.reload(), 1400);
        return;
      }
      $("save-pill").textContent = ok ? "저장됨" : "저장 실패 · 다시 시도해요";
      $("save-pill").className = "px-2 py-0.5 rounded-full text-[11px] font-bold " + (ok ? "text-gray-400" : "text-rose-600 bg-rose-50");
      if (!ok && S.number === n) setTimeout(() => save(), 4000);
    }, immediate ? 0 : 700);
  }


  /* ---------------- 로그인 ---------------- */
  function authError(msg) { const e = $("auth-err"); e.textContent = "⚠️ " + msg; e.classList.remove("hidden"); }

  async function onLogin(e) {
    e.preventDefault();
    $("auth-err").classList.add("hidden");
    const n = parseInt($("in-num").value, 10);
    const code = ENTRY_CODE;
    if (!Store.isValid(n)) return authError(`우리 반 번호는 ${numbersLabel()}이에요. 번호를 확인해 주세요.`);
    $("btn-auth").disabled = true;
    try {
      const r = await Store.login(n, code);
      if (!r.ok) {
        const m = { bad_number: `우리 반 번호는 ${numbersLabel()}이에요. 번호를 확인해 주세요.`,
          wrong_code: `코드가 맞지 않아요.${r.left != null ? ` (${r.left}번 더 틀리면 5분 동안 잠겨요)` : ""}`,
          locked: `여러 번 틀려서 잠시 잠겼어요. ${r.wait ? Math.ceil(r.wait / 60) + "분 뒤에" : "조금 뒤에"} 다시 해 보거나 선생님께 말씀드려요.` };
        return authError(m[r.error] || "로그인하지 못했어요. 잠시 뒤 다시 해 볼까요?");
      }
      ss.set("chungam_v2_cred", JSON.stringify({ n, code }));
      enterStudent(n, code, r.progress);
    } finally { $("btn-auth").disabled = false; }
  }

  async function enterStudent(n, code, progress) {
    S.number = n; S.code = code; S.prog = normalize(progress);
    S.note = "missions"; S.mob = "chat";
    $("stu-pill").textContent = S.demo ? "👩‍🏫 선생님 시연" : `${n}번 탐정`;
    setAiPill();
    ORDER.forEach((id) => {
      const t = S.prog.tabs[id];
      if (!t.msgs.length) t.msgs.push({ s: "bot", t: TABS[id].welcome, time: hhmm() });
    });
    show("v-student");
    renderStudent();
    save(true);
    clearInterval(S.hb);
    S.hb = setInterval(() => { if (S.prog && S.number != null && !document.hidden) save(); }, 45000);
    refreshConfig();
  }


  /* ---------------- 6. 학생 화면 그리기 ---------------- */
  function renderStudent() {
    renderUnitTabs();
    renderMob();
    renderChatHeader();
    renderChat();
    renderNote();
  }

  function renderUnitTabs() {
    $("unit-tabs").innerHTML = ORDER.map((id) => {
      const d = TABS[id], t = S.prog.tabs[id], on = S.prog.tab === id;
      const done = [1, 2, 3].filter((n) => t.m[n].st === "passed").length;
      $("unit-tabs").className = "mt-2 grid gap-2 " + (ORDER.length > 1 ? "grid-cols-2" : "grid-cols-1");
      return `<button type="button" data-unit="${id}" class="px-3 py-2 rounded-2xl border-2 text-left transition ${on ? "bg-emerald-600 border-emerald-600 text-white shadow" : "bg-white border-emerald-200 text-emerald-900 hover:border-emerald-400"}">
        <div class="flex items-center justify-between gap-2"><span class="font-display text-sm sm:text-base truncate">${d.emoji} ${esc(d.pages)} ${esc(d.title)}</span>
        <span class="shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-full ${on ? "bg-white/20" : "bg-emerald-50"}">${t.cert ? "🏆" : done + "/3"}</span></div></button>`;
    }).join("");
  }

  function renderMob() {
    document.querySelectorAll(".mob-btn").forEach((b) => {
      const on = b.dataset.mob === S.mob;
      b.className = "mob-btn py-2.5 rounded-2xl text-sm font-extrabold transition " + (on ? "bg-emerald-600 text-white shadow" : "bg-white text-emerald-900 border-2 border-emerald-200");
    });
    if (innerWidth >= 1024) { $("p-chat").classList.remove("hidden"); $("p-note").classList.remove("hidden"); $("p-note").classList.add("flex"); return; }
    $("p-chat").classList.toggle("hidden", S.mob !== "chat");
    $("p-note").classList.toggle("hidden", S.mob !== "note");
    $("p-note").classList.toggle("flex", S.mob === "note");
  }

  const eul = (k) => (k === 2 ? "를" : "을");
  function nextHintLevel(m) { return Math.min(3, (tab().hint[m] || 0) + 1); }

  function renderChatHeader() {
    const t = tab();
    $("chat-mission-chips").innerHTML = [1, 2, 3].map((n) => {
      const on = t.active === n;
      return `<button type="button" data-active="${n}" class="px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold transition ${stColor(t.m[n].st)} ${on ? "ring-2 ring-offset-1 ring-emerald-500" : ""}">미션 ${n}${t.m[n].st === "passed" ? " ✓" : ""}</button>`;
    }).join("");
    const md = mdef(t.active);
    $("chat-question").innerHTML = `<span class="text-emerald-700">미션 ${md.no} · ${esc(md.page)} · ${esc(md.methodLabel)}</span><br>❓ ${esc(md.question)}`;
    const used = t.hint[t.active] || 0;
    $("btn-hint").textContent = used >= 3 ? "💡 힌트 3 다시" : `💡 힌트 ${used + 1}`;
  }

  function choiceHtml(msg, idx) {
    if (!msg.ch) return "";
    const items = msg.ch.items.map((c, i) => {
      const tried = (msg.ch.tried || []).includes(i);
      const pickedOk = msg.ch.done === i;
      const cls = pickedOk ? "bg-emerald-600 text-white border-emerald-600" : tried ? "bg-gray-100 text-gray-400 border-gray-200 line-through" : "bg-emerald-50/80 hover:bg-emerald-100 text-emerald-950 border-emerald-300";
      const dis = msg.ch.done != null || tried ? "disabled" : "";
      return `<button type="button" data-choice="${idx}:${i}" ${dis} class="w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition ${cls}">${String.fromCharCode(9312 + i)} ${esc(c.t)}</button>`;
    }).join("");
    return `<div class="mt-3 pt-2.5 border-t border-emerald-100 space-y-1.5"><div class="text-[11px] font-extrabold text-amber-800">🎯 알맞은 보기를 눌러 보세요</div>${items}</div>`;
  }

  function actHtml(msg) {
    if (!msg.act) return "";
    if (msg.act === "hint") {
      return `<div class="mt-2.5"><button type="button" data-act="hint" class="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs font-extrabold">💡 힌트 보기</button></div>`;
    }
    if (msg.act === "clue") {
      return `<div class="mt-2.5"><button type="button" data-act="clue" class="px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-950 text-xs font-extrabold">📖 단서 찾기로 가기</button></div>`;
    }
    if (msg.act === "secret") {
      return `<div class="mt-2.5"><button type="button" data-act="secret" class="px-3 py-1.5 rounded-xl bg-fuchsia-100 hover:bg-fuchsia-200 border border-fuchsia-300 text-fuchsia-950 text-xs font-extrabold">🔓 비밀 임무 열기</button></div>`;
    }
    return "";
  }

  function renderChat() {
    const list = $("chat-list");
    list.innerHTML = tab().msgs.map((m, i) => bubble(m, (msg) => choiceHtml(msg, i) + actHtml(msg))).join("");
    requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
  }

  function pushMsg(msg, opts) {
    msg.time = msg.time || hhmm();
    tab().msgs.push(msg);
    renderChat();
    if (msg.ai) typeLast(msg.t);
    if (!opts || !opts.nosave) save();
  }
  // AI 코치의 대답은 실제로 쓰는 것처럼 한 글자씩 나타나요
  function typeLast(text) {
    const list = $("chat-list"), els = list.querySelectorAll("[data-msgtext]"), el = els[els.length - 1];
    if (!el || !text) return;
    clearInterval(S.typeTimer);
    let i = 0; const step = Math.max(1, Math.ceil(text.length / 120));
    el.innerHTML = "";
    S.typeTimer = setInterval(() => {
      i = Math.min(text.length, i + step);
      el.innerHTML = fmt(text.slice(0, i)) + (i < text.length ? '<span style="opacity:.5">▍</span>' : "");
      list.scrollTop = list.scrollHeight;
      if (i >= text.length) clearInterval(S.typeTimer);
    }, 16);
  }

  /* ---- 수첩 ---- */
  function counts(t) {
    return {
      m: [1, 2, 3].filter((n) => t.m[n].st === "passed").length,
      c: [1, 2, 3].filter((n) => t.clue[n].st === "passed").length,
    };
  }
  // 비밀 임무는 미션 1·2·3(224~225쪽)의 추론과 단서를 모두 마쳐야 열려요.
  const UNLOCK = [1, 2, 3];
  const unlocked = (t) => UNLOCK.every((n) => t.m[n].st === "passed" && t.clue[n].st === "passed");

  function renderNote() {
    const t = tab();
    const cnt = counts(t);
    $("note-score").textContent = `미션 ${cnt.m}/3 · 단서 ${cnt.c}/3`;
    const tabs = [
      ["missions", "📝 미션 노트"],
      ["clues", "📖 교과서 단서 찾기"],
      ["secret", (t.cert ? "🏆" : unlocked(t) ? "🔓" : "🔒") + " 비밀 임무 & 수료증"],
    ];
    $("note-tabs").innerHTML = tabs.map(([k, label]) => `<button type="button" data-note="${k}" class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition ${S.note === k ? "bg-emerald-600 text-white shadow" : "text-amber-950 hover:bg-amber-50"}">${label}</button>`).join("");
    const body = $("note-body");
    if (S.note === "missions") body.innerHTML = notesHtml();
    else if (S.note === "clues") body.innerHTML = cluesHtml();
    else body.innerHTML = secretHtml();
    if (S.note === "secret" && t.cert) requestAnimationFrame(() => drawCertPreview());
    renderFoot();
  }

  // 수료증 저장·패들릿·임무 완료 버튼은 내용과 상관없이 항상 수첩 아래에 떠 있어요
  function renderFoot() {
    const t = tab(), foot = $("note-foot");
    let html = "";
    if (t.cert) {
      const posted = t.padletPosted > 0;
      const padlet = S.padletAuto
        ? `<button type="button" id="btn-padlet-post" class="py-3 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white font-display text-base sm:text-lg shadow">${posted ? "📌 패들릿에 다시 올리기" : "📌 패들릿에 바로 올리기"}</button>
           <button type="button" id="btn-padlet-open" class="py-3 rounded-2xl bg-white border-2 border-fuchsia-300 text-fuchsia-900 font-extrabold text-sm">🔗 패들릿 열기</button>`
        : `<button type="button" id="btn-padlet-copy" class="py-3 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white font-display text-base sm:text-lg shadow">📋 내용 복사하고 패들릿 열기</button>`;
      const view = S.note !== "secret" ? `<button type="button" id="btn-cert-view" class="py-3 rounded-2xl bg-amber-300 text-amber-950 font-display text-base sm:text-lg shadow">🏆 수료증 보기</button>` : "";
      const cols = 1 + (S.padletAuto ? 2 : 1) + (view ? 1 : 0);
      html = `<div class="grid gap-2" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${view}
        <button type="button" id="btn-cert-dl" class="py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display text-base sm:text-lg shadow">📸 수료증 사진 저장</button>${padlet}</div>`;
    } else if (S.note === "secret" && unlocked(t)) {
      html = '<button type="button" id="btn-secret-done" class="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-display text-lg shadow">🏆 비밀 임무 완료하고 수료증 받기</button>';
    }
    foot.innerHTML = html;
    foot.classList.toggle("hidden", !html);
  }

  function notesHtml() {
    const t = tab(), d = def();
    const methodColor = { clue: "border-emerald-300", exp: "border-teal-300", both: "border-amber-300" };
    return d.missions.map((md) => {
      const n = md.no, mv = t.m[n], on = t.active === n;
      const fields = md.fields.map((f) => {
        const val = esc(mv[f.key] || "");
        if (f.label) {
          return `<div class="mt-2"><label class="block text-[11px] font-extrabold text-teal-800 mb-1">🧠 ${esc(f.label)}</label>
            <textarea data-field="${n}:${f.key}" rows="2" placeholder="${esc(f.ph || "")}" class="w-full px-3 py-2 rounded-xl border-2 border-teal-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-200 text-sm font-semibold resize-none">${val}</textarea></div>`;
        }
        return `<div class="mt-2 text-sm text-gray-800 leading-relaxed">
          ${f.before ? `<span class="font-semibold">${esc(f.before)}</span>` : ""}
          <textarea data-field="${n}:${f.key}" rows="2" placeholder="${esc(f.ph || "")}" class="w-full my-1 px-3 py-2 rounded-xl border-2 border-emerald-400 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200 font-bold text-emerald-950 text-sm sm:text-base resize-none">${val}</textarea>
          ${f.after ? `<span class="font-semibold">${esc(f.after)}</span>` : ""}</div>`;
      }).join("");
      const done = mv.st === "passed" && t.clue[n].st === "passed";
      const head = `<div class="flex items-center justify-between gap-2 flex-wrap">
          <button type="button" data-active="${n}" class="flex items-center gap-2 min-w-0 text-left">
            <span class="w-7 h-7 rounded-full ${done ? "bg-lime-400 text-emerald-950" : "bg-emerald-600 text-white"} font-display text-sm flex items-center justify-center shrink-0">${done ? "✓" : n}</span>
            <span class="text-sm font-extrabold text-forest">미션 ${n} · ${esc(md.page)}</span>
            <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800">${esc(md.methodLabel)}</span>
          </button>
          <div class="flex items-center gap-1">${on && !done ? '<span class="px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[11px] font-extrabold">👉 지금 할 미션</span>' : ""}${badge(mv.st)}${badge(t.clue[n].st, "clue")}</div>
        </div>`;
      if (done) {
        const ans = md.fields.map((f) => mv[f.key] ? `<div class="text-xs sm:text-sm text-emerald-950"><span class="font-semibold text-gray-500">${esc(f.label || f.before || "")}</span> <strong>${esc(mv[f.key])}</strong> ${f.after ? `<span class="text-gray-500">${esc(f.after)}</span>` : ""}</div>` : "").join("");
        return `<div class="rounded-2xl border-2 border-emerald-200 p-3 space-y-1" style="background:#f0fdf4;opacity:.85">${head}
          <p class="text-[11px] font-extrabold text-emerald-700">✅ 완료한 미션이에요 · 추론과 단서를 모두 확인받았어요</p>${ans}</div>`;
      }
      if (!on) {
        return `<div class="bg-white rounded-2xl border-2 border-gray-200 p-3 space-y-2" style="opacity:.7">${head}
          <p class="text-xs text-gray-600">❓ ${esc(md.question)}</p>
          <button type="button" data-active="${n}" class="w-full py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-extrabold">이 미션 펼치기</button></div>`;
      }
      return `<div class="bg-white rounded-2xl border-2 border-emerald-500 shadow-md p-4 space-y-1" style="box-shadow:0 0 0 4px rgba(16,185,129,.18)">
        ${head}
        <p class="text-xs sm:text-sm font-bold text-emerald-950 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-100 mt-1">❓ ${esc(md.question)}</p>
        ${fields}
        <div class="grid grid-cols-2 gap-2 pt-2">
          <button type="button" data-goclue="${n}" class="py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-300 text-sky-950 text-xs sm:text-sm font-extrabold">📖 이 미션의 단서 찾기 ${t.clue[n].st === "passed" ? "✓" : ""}</button>
          <button type="button" data-check="${n}" class="py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs sm:text-sm font-extrabold shadow">${mv.st === "passed" ? "✅ 추론 통과 · 다시 확인" : "✅ 충암이에게 확인받기"}</button>
        </div>
      </div>`;
    }).join("") + `<div class="rounded-2xl bg-fuchsia-50 border-2 border-fuchsia-200 px-4 py-3 text-xs sm:text-sm text-fuchsia-950 font-semibold leading-relaxed">🔓 미션 1·2·3의 <strong>추론 ✓</strong>과 <strong>단서 ✓</strong>를 모두 받으면 <strong>비밀 임무</strong>가 열려요. 비밀 임무까지 마치면 수료증을 받아요!</div>`;
  }

  function cluesHtml() {
    const t = tab(), d = def(), m = S.clueM[d.id], md = mdef(m), cv = t.clue[m];
    const mBtns = [1, 2, 3].map((n) => `<button type="button" data-cluem="${n}" class="px-3 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition ${m === n ? "bg-sky-600 text-white border-sky-600" : "bg-white text-sky-900 border-sky-200 hover:border-sky-400"}">미션 ${n} ${t.clue[n].st === "passed" ? "✓" : ""}</button>`).join("");
    let lastPage = 0;
    const sents = d.sentences.map((s) => {
      const head = s.page !== lastPage ? `<div class="text-xs font-extrabold text-emerald-800 px-1 pt-2">📖 교과서 ${s.page}쪽</div>` : "";
      lastPage = s.page;
      const sel = cv.sel.includes(s.n);
      const r = cv.res && cv.res[s.n];
      const cls = r ? r.k : sel ? "sel" : "";
      const icon = r ? (r.k === "right" ? "✅" : r.k === "neutral" ? "💠" : "❌") : sel ? "🖍️" : "";
      return `${head}<button type="button" data-sent="${s.n}" class="sent-btn ${cls} w-full text-left p-3 rounded-2xl bg-white border-2 border-gray-200 hover:border-emerald-300 transition flex items-start gap-2.5">
        <span class="num-badge shrink-0 rounded-full ${sel ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-700"} font-extrabold text-sm flex items-center justify-center">${CIRCLED[s.n]}</span>
        <span class="flex-1 text-sm text-gray-800 leading-relaxed">${esc(s.text)}${r && r.why ? `<span class="block mt-1 text-xs font-bold ${r.k === "wrong" ? "text-rose-700" : r.k === "neutral" ? "text-sky-800" : "text-emerald-800"}">${esc(r.why)}</span>` : ""}</span>
        <span class="shrink-0 text-lg">${icon}</span></button>`;
    }).join("");
    const know = d.knowledge.map((k) => `<div class="text-xs sm:text-sm text-amber-950 leading-relaxed">• (${k.page}쪽) ${esc(k.text)}</div>`).join("");
    const stMsg = { passed: "🎉 단서를 정확하게 찾았어요!", retry: "❌ 이 질문의 단서가 아닌 문장이 섞여 있어요. 빨간 문장을 다시 살펴봐요.", more: "👍 맞는 단서예요! 하나 더 찾아볼까요?", empty: "" }[cv.st] || "";
    return `<div class="rounded-2xl bg-sky-50 border-2 border-sky-300 p-4 space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap"><h4 class="font-display text-lg text-sky-950">📖 교과서 단서 찾기</h4><div class="flex gap-1">${mBtns}</div></div>
        <p class="text-sm font-bold text-sky-950">❓ 미션 ${m}. ${esc(md.question)}</p>
        <p class="text-xs text-sky-900 leading-relaxed">이 질문을 추론하는 데 필요한 <strong>글의 단서</strong> 문장을 모두 눌러 고르세요(1개도, 여러 개도 좋아요). 고른 뒤 <strong>[단서 확인하기]</strong>를 누르면 충암이가 맞는지 알려 줘요. ${md.clue.min > 1 ? `<strong>핵심 단서 ${md.clue.min}개 이상</strong>을 찾아야 해요.` : ""}</p>
      </div>
      <div class="space-y-2">${sents}</div>
      <div class="rounded-2xl bg-amber-50 border-2 border-amber-300 p-3.5 space-y-1">
        <div class="text-xs font-extrabold text-amber-900">📚 교과서 지식 상자 — 글의 단서가 아니라 <u>경험·지식</u>으로 쓰는 내용이에요</div>${know}
      </div>
      <div class="sticky bottom-0 bg-paper/95 pt-2 pb-1 space-y-2">
        ${stMsg ? `<p class="text-xs sm:text-sm font-extrabold px-3 py-2 rounded-xl ${cv.st === "passed" ? "bg-emerald-100 text-emerald-900" : cv.st === "retry" ? "bg-rose-50 text-rose-800" : "bg-sky-100 text-sky-900"}">${stMsg}</p>` : ""}
        <div class="grid grid-cols-3 gap-2">
          <button type="button" id="btn-clue-reset" class="py-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-bold">다시 고르기</button>
          <button type="button" id="btn-clue-check" class="col-span-2 py-3 rounded-2xl bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-display text-lg shadow">✅ 단서 확인하기 (${cv.sel.length}개 고름)</button>
        </div>
      </div>`;
  }

  function secretHtml() {
    const t = tab(), d = def();
    if (!unlocked(t)) {
      const rows = UNLOCK.map((n) => `<div class="p-3 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between text-xs sm:text-sm font-bold">
        <span>미션 ${n}</span><span class="flex gap-1">${badge(t.m[n].st)}${badge(t.clue[n].st, "clue")}</span></div>`).join("");
      return `<div class="bg-white rounded-3xl border-2 border-dashed border-amber-300 p-6 text-center space-y-4">
        <div class="text-5xl">🔒</div><h3 class="font-display text-2xl text-forest">비밀 임무가 아직 잠겨 있어요</h3>
        <p class="text-xs sm:text-sm text-gray-600">미션 1·2·3(224~225쪽)에서 <strong>추론 ✓</strong>과 <strong>단서 ✓</strong>를 모두 받으면 열려요!</p>
        <div class="max-w-sm mx-auto space-y-2 text-left">${rows}</div></div>`;
    }
    const sq = t.secret;
    const quiz = d.secret.quiz.map((q, i) => {
      const key = "q" + (i + 1), ans = sq[key];
      const fb = ans ? (ans === q.ans ? `<p class="text-xs font-extrabold px-3 py-2 rounded-xl bg-emerald-100 text-emerald-900">✅ ${esc(q.ok)}</p>` : `<p class="text-xs font-extrabold px-3 py-2 rounded-xl bg-rose-100 text-rose-800">🔄 ${esc(q.no)}</p>`) : "";
      const btn = (v, label, c) => `<button type="button" data-quiz="${i}:${v}" ${t.cert ? "disabled" : ""} class="py-2.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition ${ans === v ? (v === q.ans ? "bg-emerald-600 text-white border-emerald-600" : "bg-rose-100 border-rose-300 text-rose-900") : c}">${label}</button>`;
      return `<div class="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
        <div class="text-xs font-extrabold text-emerald-800">🔎 [퀴즈 ${i + 1}] 어떤 방법으로 추론했을까요?</div>
        <p class="text-xs sm:text-sm text-gray-800 bg-white p-3 rounded-xl border border-emerald-100 leading-relaxed">${esc(q.text)}</p>
        <div class="grid grid-cols-2 gap-2">${btn("clue", "🔍 글의 단서", "bg-white border-emerald-300 text-emerald-950 hover:bg-emerald-50")}${btn("exp", "🧠 경험·지식", "bg-white border-amber-300 text-amber-950 hover:bg-amber-50")}</div>${fb}</div>`;
    }).join("");
    const certBlock = t.cert ? certHtml() : "";
    return `<div class="bg-white rounded-3xl border-2 border-sky-400 p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div><span class="inline-block px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[11px] font-extrabold mb-1">🔓 비밀 임무 · ${esc(d.pages)}</span>
          <h3 class="font-display text-xl text-sky-950">🚀 추론 방법 구별하기 & 나만의 추론 비법</h3></div>
          ${t.cert ? '<span class="px-3 py-1 rounded-full bg-lime-200 text-emerald-950 text-xs font-extrabold">✅ 임무 완료</span>' : ""}
        </div>
        ${quiz}
        <div class="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2">
          <label for="tip-in" class="block text-xs sm:text-sm font-extrabold text-amber-950">💬 나만의 추론 비법 한 줄 정리 <span class="font-semibold text-amber-800">(수료증에 들어가요!)</span></label>
          <textarea id="tip-in" rows="2" maxlength="80" ${t.cert ? "disabled" : ""} placeholder="오늘 배운 추론 방법을 친구에게 알려 주듯 한 문장으로 써 보세요" class="w-full px-3.5 py-2.5 rounded-xl border-2 border-amber-400 bg-white focus:outline-none text-sm font-bold text-amber-950 resize-none">${esc(sq.tip)}</textarea>
          ${t.cert ? "" : '<p class="text-[11px] sm:text-xs text-amber-800 font-semibold">다 썼으면 아래 <strong>[🏆 비밀 임무 완료하고 수료증 받기]</strong>를 눌러요.</p>'}
        </div>
      </div>${certBlock}`;
  }


  /* ---------------- 7. 학생 동작 ---------------- */
  function setActive(n, quiet) {
    const t = tab();
    if (t.active === n) return;
    t.active = n;
    S.clueM[def().id] = n;
    if (!quiet) pushMsg({ s: "note", t: `🧭 미션 ${n}${n === 3 ? "으로" : "로"} 이동 — ${mdef(n).question}` });
    renderChatHeader(); renderNote(); save();
  }

  function firstIncomplete(t) {
    for (const n of [1, 2, 3]) if (t.m[n].st !== "passed" || t.clue[n].st !== "passed") return n;
    return 3;
  }

  async function giveHint() {
    const t = tab(), n = t.active, md = mdef(n);
    if (S.busy) return;
    const lvl = Math.min(3, (t.hint[n] || 0) + 1);
    t.hint[n] = lvl;
    readFields(n);
    if (lvl <= 2 && coachReady()) {
      S.busy = true; $("typing").classList.remove("hidden");
      const d = await coachCall({ op: "hint", mission: n, level: lvl, draftA: t.m[n].a || "", draftB: t.m[n].b || "" });
      $("typing").classList.add("hidden"); S.busy = false;
      if (d && d.reply) { pushMsg({ s: "bot", ai: true, t: d.reply }); renderChatHeader(); if (innerWidth < 1024 && S.mob !== "chat") { S.mob = "chat"; renderMob(); } return; }
    }
    const msg = { s: "bot", t: md.hints[lvl - 1] };
    if (lvl === 3) msg.ch = { m: n, items: md.choices, tried: [], done: null };
    pushMsg(msg);
    renderChatHeader();
    if (innerWidth < 1024 && S.mob !== "chat") { S.mob = "chat"; renderMob(); }
  }

  function onChoice(idx, i) {
    const msg = tab().msgs[idx];
    if (!msg || !msg.ch || msg.ch.done != null) return;
    const c = msg.ch.items[i];
    pushMsg({ s: "user", t: `보기 선택: ${c.t}` }, { nosave: true });
    if (c.ok) {
      msg.ch.done = i;
      pushMsg({ s: "bot", hl: true, t: `🎉 딩동댕! 잘 골랐어요.\n이제 고른 생각을 **내 말로 다듬어** 오른쪽 **미션 ${msg.ch.m}** 칸에 쓰고 **[✅ 충암이에게 확인받기]**를 눌러 볼까요? ✍️` });
      S.note = "missions"; renderNote();
    } else {
      msg.ch.tried = (msg.ch.tried || []).concat(i);
      pushMsg({ s: "bot", t: `아쉬워요! ${c.why || ""}\n다른 보기를 골라 볼까요? 🔍` });
    }
  }

  function offlineReply(text) {
    const t = tab(), n = t.active, md = mdef(n);
    if (/(정답|답\s*알려|답\s*뭐|대신\s*써|답\s*가르쳐|답\s*좀)/.test(text)) {
      return { s: "bot", t: `충암이가 정답을 바로 알려 주면 탐정님이 추론할 기회가 사라져요! 😉\n대신 **힌트 ${nextHintLevel(n)}**${eul(nextHintLevel(n))} 열어 볼까요?`, act: "hint" };
    }
    const talk = smallTalk(text, n);
    if (talk) return { s: "bot", t: talk };
    const r = md.evaluate({ a: text, b: text });
    if (r.st === "passed") {
      return { s: "bot", hl: true, t: `👏 단서와 이어지는 멋진 추론이에요!\n이 생각을 **미션 ${n}** 칸에 정리해 쓰고 **[✅ 충암이에게 확인받기]**를 눌러요. 그리고 **[📖 단서 찾기]**에서 어떤 문장이 근거인지도 골라 봐요!`, act: "clue" };
    }
    if (r.st === "partial") {
      return { s: "bot", t: md.analogy.replace(/\{w\}/g, r.w || text.slice(0, 8)) };
    }
    return { s: "bot", t: `조금 더 생각해 볼까요? 🤔 질문을 다시 읽어 보면: **${md.question}**\n막히면 **힌트 ${nextHintLevel(n)}**${eul(nextHintLevel(n))} 눌러 봐요.`, act: "hint" };
  }

  // AI가 잠시 연결되지 않을 때도 진짜 대화처럼 받아 주는 기본 대답(같은 말을 되풀이하지 않게 골라 써요)
  const pickOne = (arr) => { S.talkI = ((S.talkI || 0) + 1) % 997; return arr[S.talkI % arr.length]; };
  function smallTalk(text, n) {
    const t = text.replace(/\s/g, "");
    const q0 = `**미션 ${n}**`;
    if (badWord(text)) return pickOne([`탐정님, 그 말은 듣는 사람 마음이 아플 수 있어요. 🙂 고운 말로 바꿔서 다시 말해 줄래요? ${q0}에서 막힌 곳을 알려 주면 같이 볼게요.`, `우리 탐정단은 고운 말을 써요! 🕵️ 속상한 일이 있었다면 선생님께 이야기해도 좋아요. 지금은 ${q0}의 단서를 함께 찾아봐요.`]);
    const q = `**미션 ${n}**`, qEul = q + (n === 2 ? "를" : "을"), qWa = q + (n === 2 ? "와" : "과"), qRo = q + (n === 3 ? "으로" : "로");
    if (/^(안녕|하이|hi|hello|ㅎㅇ|반가)/i.test(t)) return pickOne([`안녕하세요, 탐정님! 👋 만나서 반가워요. 오늘은 ${qEul} 함께 풀어 볼까요?`, `반가워요! 저는 추론 탐정 코치 충암이예요. 🔍 ${q}에서 막힌 곳이 있으면 말해 줘요.`]);
    if (/(너누구|넌누구|이름이뭐|너는뭐|ai야|사람이야|로봇)/i.test(t)) return pickOne([`저는 오늘 추론 수업을 돕는 AI 코치 충암이예요. 🤖 AI라서 틀릴 때도 있으니 교과서로 꼭 확인해요! 그럼 ${qRo} 가 볼까요?`]);
    if (/(심심|지루|재미없)/.test(t)) return pickOne([`심심했군요! 😆 그럼 탐정 놀이로 바꿔 볼까요? ${q}의 단서를 찾으면 비밀 임무가 열려요.`, `지루할 땐 수수께끼가 최고죠! 🕵️ ${q}은 사실 이름 속에 숨은 비밀을 푸는 수수께끼예요.`]);
    if (/(배고|배고파|밥|간식|급식)/.test(t)) return pickOne([`저도 배고픈 기분이 뭔지 알 것 같아요. 🍞 커트니 마을 사람들은 돈이 없을 때 먹을거리를 어떻게 구했을까요? ⑤번 문장이 힌트예요!`, `맛있는 이야기네요! 😋 세탁소 아저씨는 세탁해 주고 빵과 과일을 받았대요. 이게 ${qWa} 이어져요.`]);
    if (/(졸려|피곤|자고싶)/.test(t)) return pickOne([`졸리군요! 🥱 기지개 한 번 켜고, ${q} 한 문장만 같이 생각해 봐요.`, `눈이 무거울 땐 짧게 가요! 단서 찾기 탭에서 문장 하나만 골라 볼까요? 📖`]);
    if (/(게임|롤|마크|마인크래프트|로블록스|브롤|유튜브|틱톡|아이돌|노래)/.test(t)) return pickOne([`오, 그거 재밌죠! 🎮 게임에서 아이템을 주고받는 것처럼, 녹색 화폐도 무언가를 주고받는 방법이에요. ${q}에 써 볼까요?`, `좋아하는 게 있군요! 😄 그 이야기는 쉬는 시간에 하고, 지금은 ${q}의 단서부터 찾아봐요.`]);
    if (/(바보|멍청|싫어|짜증|꺼져|닥쳐|시끄러)/.test(t)) return pickOne([`앗, 마음이 불편했나 봐요. 괜찮아요! 😊 우리 고운 말로 이야기해요. ${q}에서 어디가 어려운지 말해 주면 같이 볼게요.`, `속상했다면 미안해요. 🙏 천천히 해도 괜찮아요. 막히면 **[💡 힌트]**를 눌러 봐요.`]);
    if (/^(ㅋ+|ㅎ+|ㅠ+|ㅜ+|\?+|!+|\.+|[ㄱ-ㅎㅏ-ㅣ]+|[a-z]{1,6})$/i.test(t)) return pickOne([`ㅎㅎ 기분이 좋아 보여요! 😄 그 기분으로 ${q}도 풀어 볼까요?`, `무슨 뜻인지 충암이가 잘 모르겠어요. 🤔 ${q}에 대해 떠오른 생각을 한 문장으로 말해 줄래요?`, `탐정님, 암호인가요? 🕵️ 진짜 암호는 교과서 속에 있어요! ${qEul} 다시 읽어 봐요.`]);
    if (/(고마|감사|최고|좋아)/.test(t)) return pickOne([`저도 고마워요! 😊 탐정님이 열심히 생각해 줘서 신나요. 다음 단서도 찾아볼까요?`]);
    return "";
  }

  async function sendChat(raw) {
    const text = String(raw || "").trim();
    if (!text || S.busy) return;
    if (now() - S.lastSend < 900) { toast("⏳ 충암이가 생각을 정리하고 있어요!"); return; }
    S.lastSend = now();
    const bad = badWord(text);
    pushMsg(bad ? { s: "user", t: text, flag: "bad" } : { s: "user", t: text });
    if (PII.some((re) => re.test(text))) { pushMsg({ s: "bot", t: "앗, 탐정님! 전화번호나 이메일 같은 개인정보는 적지 않기로 해요. 🔒" }); return; }
    if (/(모르겠|몰라|모르|힌트|어려워|어렵|도와줘|막혔|막혀)/.test(text)) { giveHint(); return; }

    S.busy = true; $("btn-send").disabled = true; $("typing").classList.remove("hidden");
    let reply = null;
    if (coachReady()) {
      const t0 = tab(); readFields(t0.active);
      const history = t0.msgs.filter((m) => m.s === "user" || m.s === "bot").slice(-10).map((m) => ({ role: m.s === "user" ? "user" : "assistant", content: m.t }));
      const d = await coachCall({ op: "chat", mission: t0.active, history, draftA: t0.m[t0.active].a || "", draftB: t0.m[t0.active].b || "" });
      if (d && d.reply) reply = { s: "bot", ai: true, t: d.reply };
    } else if (Store.mode === "server" && Store.ai && !S.demo) {
      try {
        const history = tab().msgs.filter((m) => m.s === "user" || m.s === "bot").slice(-12).map((m) => ({ role: m.s === "user" ? "user" : "assistant", content: m.t }));
        const r = await api("/api/chat", { number: S.number, code: S.code, tab: S.prog.tab, mission: tab().active, history });
        if (r.ok && r.data && r.data.reply) reply = { s: "bot", ai: true, t: r.data.reply };
      } catch (_) { reply = null; }
    } else {
      await new Promise((res) => setTimeout(res, 350));
    }
    if (!reply) reply = offlineReply(text);
    $("typing").classList.add("hidden");
    S.busy = false; $("btn-send").disabled = false;
    pushMsg(reply);
  }

  // ---- AI 코치 호출 (동시 접속 대비) ----
  //  · 8초 안에 답이 없으면 기다리지 않고 화면 규칙으로 진행
  //  · "바빠요(429)"면 잠깐 쉬었다가 한 번만 다시 시도
  //  · 두 번 연속 실패하면 이 기기만 20초 쉬었다가 저절로 다시 연결해요
  //  · 연결이 안 되어 있으면 15초마다 저절로 다시 연결을 시도하고, 배지를 누르면 바로 다시 연결해요
  //  · 대화 횟수 제한은 없어요
  const coachReady = () => S.coach && now() >= (S.coachPauseUntil || 0);
  async function coachCall(body, retry) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
      const data = await r.json().catch(() => ({}));
      if (r.status === 429 && retry !== false) {
        const wait = Math.min(3, Number(data.retryAfter) || 2) * 1000 + Math.random() * 1500;
        await new Promise((res) => setTimeout(res, wait));
        return coachCall(body, false);
      }
      if (!r.ok) throw new Error("coach_" + r.status);
      S.coachFails = 0; setAiPill();
      return data;
    } catch (_) {
      S.coachFails = (S.coachFails || 0) + 1;
      if (S.coachFails >= 2) { S.coachPauseUntil = now() + 20000; S.coachFails = 0; setAiPill(); setTimeout(setAiPill, 20500); }
      return null;
    } finally { clearTimeout(tm); }
  }
  function setAiPill() {
    const pill = $("ai-pill"); if (!pill || S.number == null) return;
    const server = Store.mode === "server" && Store.ai;
    const paused = S.coach && !coachReady();
    const aiOn = server || (S.coach && !paused);
    pill.textContent = S.probing ? "🔄 AI 연결 중…" : aiOn ? "🟢 AI 코치 연결" : paused ? "🟡 잠시 기본 엔진 · 눌러서 다시 연결" : "🟡 기본 엔진 · 눌러서 다시 연결";
    pill.title = aiOn ? "AI 코치가 연결되어 있어요" : "누르면 AI 코치에 다시 연결해요";
    pill.style.cursor = aiOn ? "default" : "pointer";
    pill.className = "px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border " + (aiOn ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-amber-50 border-amber-300 text-amber-900");
  }

  // 화면 규칙이 놓친 답을 AI 코치가 한 번 더 봐 줘요. AI가 없거나 응답이 없으면 null.
  async function aiJudge(n, mv) {
    if (!coachReady()) return null;
    const d = await coachCall({ op: "judge", mission: n, a: mv.a || "", b: mv.b || "" });
    return d && d.verdict ? d : null;
  }

  async function checkMission(n) {
    const t = tab(), md = mdef(n), mv = t.m[n];
    readFields(n);
    if (md.fields.every((f) => !String(mv[f.key] || "").trim())) { toast("✏️ 먼저 미션 칸에 생각을 써 주세요!"); return; }
    if (md.fields.some((f) => badWord(mv[f.key]))) {
      t.msgs.push({ s: "user", t: md.fields.map((f) => String(mv[f.key] || "").trim()).filter(Boolean).join(" / "), flag: "bad", time: hhmm() });
      pushMsg({ s: "bot", t: `✋ 미션 ${n} 칸에 고운 말이 아닌 낱말이 있어요. 미션 답은 우리 반 패들릿에도 올라가니까, 글의 내용으로 다시 써 볼까요? 🙂` });
      save(); return;
    }
    if (S.busy) return;
    setActive(n, true);
    // AI 코치가 연결되어 있으면 AI가 먼저 뜻으로 판단하고, 안 되면 화면 규칙으로 판단해요
    let r = null, aiNote = "", viaAI = false;
    if (coachReady()) {
      S.busy = true; $("typing").classList.remove("hidden");
      const j = await aiJudge(n, mv);
      $("typing").classList.add("hidden"); S.busy = false;
      if (j) {
        viaAI = true; aiNote = j.feedback || "";
        r = j.verdict === "pass" ? { st: "passed" } : j.verdict === "partial" ? { st: "partial", need: j.need } : { st: "retry" };
      }
    }
    if (!r) r = md.evaluate({ a: mv.a || "", b: mv.b || "" });
    mv.tries = (mv.tries || 0) + 1;
    // AI가 없을 때만: 세 번째 확인부터, 칸을 모두 채웠고 엉뚱한 답이 아니면 통과(표현을 못 알아들은 경우 대비)
    const filled = md.fields.every((f) => String(mv[f.key] || "").replace(/\s/g, "").length >= 2);
    let soft = false;
    if (!viaAI && r.st !== "passed" && !r.bad && mv.tries >= 3 && filled) { r = { st: "passed" }; soft = true; }
    mv.st = r.st;
    mv.soft = soft || undefined;
    const clueOk = t.clue[n].st === "passed";
    let msg;
    if (r.st === "passed") {
      const head = soft
        ? `🙆 **미션 ${n} 통과!** 충암이가 탐정님의 표현을 다 알아듣지 못했을 수도 있어요. 선생님께 한 번 보여 드리고, 이런 표현과도 견주어 봐요 → “${(md.models || [""])[0]}”`
        : `✅ **미션 ${n} 추론 통과!**` + (aiNote ? `\n${aiNote}` : " 단서와 이어지는 논리적인 추론이에요. 👏");
      msg = { s: "bot", hl: true, ai: viaAI, t: head + (clueOk ? "" : `\n\n📖 이제 **[교과서 단서 찾기]**에서 이 추론의 근거가 된 문장을 골라 확인받아요!`) };
      if (!clueOk) { msg.act = "clue"; S.note = "clues"; S.clueM[def().id] = n; }
    } else if (viaAI) {
      msg = { s: "bot", ai: true, t: (r.st === "partial" ? "✨ " : "🤔 ") + aiNote + (r.st === "retry" ? `\n막히면 **힌트 ${nextHintLevel(n)}**${eul(nextHintLevel(n))} 눌러요.` : ""), act: r.st === "retry" ? "hint" : undefined };
    } else if (r.st === "partial") {
      if (r.need === "b" && md.fields[1] && md.fields[1].label) msg = { s: "bot", t: `✨ 추론은 좋아요! 그런데 **${md.fields[1].label}**도 적어야 해요.\n✏️ 예: “비상구 초록 표시를 보면 안심이 됐어요”처럼 녹색을 보았던 장면을 한 문장으로 써 봐요.` };
      else if (r.need === "b") msg = { s: "bot", t: "✨ 좋아요! 이제 **왜냐하면** 칸에 그렇게 생각한 **까닭(단서나 지식)**도 써 볼까요?\n✏️ 예: “왜냐하면 떠났던 주민들이 ○○했기 때문이다.”" };
      else if (r.need === "a") msg = { s: "bot", t: "✨ 까닭은 잘 찾았어요! 첫 번째 칸의 **생각(어떤 방법)**을 먼저 분명하게 써 볼까요?\n✏️ 예: “글쓴이는 녹색 화폐가 ○○한 방법이라고 생각한다.”" };
      else msg = { s: "bot", t: md.analogy.replace(/\{w\}/g, r.w || "") };
    } else {
      msg = { s: "bot", t: `🤔 조금 더 생각해 볼까요? 질문을 다시 읽고 단서를 살펴봐요.\n막히면 **힌트 ${nextHintLevel(n)}**${eul(nextHintLevel(n))} 눌러요.`, act: "hint" };
    }
    pushMsg(msg);
    afterProgress();
    if (innerWidth < 1024) toast(r.st === "passed" ? "✅ 추론 통과! 채팅을 확인해요" : "💬 충암이가 채팅에 답했어요");
  }

  function afterProgress() {
    const t = tab(), cur = t.active;
    const curDone = t.m[cur].st === "passed" && t.clue[cur].st === "passed";
    if (unlocked(t) && !t._unlockNoted && !t.cert) {
      t._unlockNoted = true;
      pushMsg({ s: "bot", hl: true, t: "🎉 미션 1·2·3의 추론과 단서를 모두 확인했어요!\n이제 **비밀 임무**가 열렸어요. 비밀 임무까지 마치면 **수료증**을 받아요! 🔓", act: "secret" });
      S.note = "secret";
      confetti(2000);
    } else if (curDone) {
      const nx = firstIncomplete(t);
      if (nx !== cur) { setActive(nx); S.note = "missions"; pushMsg({ s: "bot", t: `👏 미션 ${cur} 완료! 이제 **미션 ${nx}**에 도전해요.\n❓ ${mdef(nx).question}` }); }
    }
    renderUnitTabs(); renderChatHeader(); renderNote(); save();
  }

  function readFields(n) {
    document.querySelectorAll(`[data-field^="${n}:"]`).forEach((el) => { tab().m[n][el.dataset.field.split(":")[1]] = el.value.trim(); });
  }

  async function checkClues() {
    const t = tab(), d = def(), m = S.clueM[d.id], md = mdef(m), cv = t.clue[m];
    if (!cv.sel.length) { toast("🖍️ 단서라고 생각하는 문장을 먼저 눌러 골라요!"); return; }
    if (S.busy) return;
    const res = {};
    let right = 0, wrong = 0;
    cv.sel.forEach((n) => {
      const s = d.sentences.find((x) => x.n === n);
      const by = md.clue.whyBy || {};
      if (md.clue.valid.includes(n)) { res[n] = { k: "right", why: (md.clue.rightBy && md.clue.rightBy[n]) || "핵심 단서예요!" }; right++; }
      else if ((md.clue.ok || []).includes(n)) { res[n] = { k: "neutral", why: by[n] || md.clue.okWhy }; }
      else { res[n] = { k: "wrong", why: by[n] || (md.clue.why && md.clue.why[s.about]) || "이 질문을 추론하는 단서로는 거리가 있어요." }; wrong++; }
    });
    // 단서의 '종류'가 모두 갖추어졌는지도 엄격하게 봐요(예: 미션 1은 '돈이 부족함'과 '교환 방법' 둘 다)
    const missing = (md.clue.groups || []).filter((g) => !cv.sel.some((n) => g.ids.includes(n)));
    cv.res = res;
    cv.st = wrong ? "retry" : right >= md.clue.min && !missing.length ? "passed" : "more";
    setActive(m, true);
    const sel = cv.sel.slice().sort((a, b) => a - b);
    pushMsg({ s: "user", t: `미션 ${m} 단서 확인: ${sel.map((n) => CIRCLED[n]).join(" ")}` }, { nosave: true });
    let base;
    if (cv.st === "passed") base = `🖍️ **미션 ${m} 단서 확인 완료!** 핵심 단서를 정확하게 찾았어요.` + (t.m[m].st === "passed" ? "" : "\n이 단서를 이어서 **미션 노트**에 추론한 내용을 써 볼까요?");
    else if (cv.st === "more" && missing.length) base = `👍 고른 단서는 맞아요! 그런데 **${missing.map((g) => g.label).join("**, **")}**을 알려 주는 문장도 찾아야 해요.`;
    else if (cv.st === "more") base = `👍 고른 문장은 단서가 맞아요! 핵심 단서를 **${md.clue.min}개 이상** 찾아야 해요. 하나 더 찾아볼까요?`;
    else if (right >= md.clue.min) base = `👍 핵심 단서는 잘 찾았어요! 빨간 ❌ 문장만 빼고 다시 **[단서 확인하기]**를 눌러 봐요.`;
    else base = `🔍 빨간 ❌ 문장은 이 질문의 단서가 아니에요. 문장 아래의 설명을 읽고 다시 골라 볼까요?`;
    if (cv.st === "passed" && t.m[m].st !== "passed") S.note = "missions";
    pushMsg({ s: "bot", hl: cv.st === "passed", t: base });
    renderNote();
    // AI 코치가 고른 문장마다 왜 맞고 왜 아닌지 자세히 풀어 줘요(채점 결과는 바꾸지 않아요). 그다음 다음 미션으로 넘어가요.
    if (coachReady()) {
      const kind = (n) => (res[n].k === "right" ? "핵심 단서" : res[n].k === "neutral" ? "참고 문장(핵심 아님)" : "관계없음");
      const result = (cv.st === "passed" ? "통과. " : "아직 통과 못 함. ") + sel.map((n) => `${n}번=${kind(n)}`).join(", ") + (missing.length ? `. 빠진 단서 종류: ${missing.map((g) => g.label).join(", ")}` : "") + (cv.st === "more" && !missing.length ? `. 핵심 단서가 ${md.clue.min}개 이상 필요함` : "");
      S.busy = true; $("typing").classList.remove("hidden");
      const dd = await coachCall({ op: "clue", mission: m, sel, result });
      $("typing").classList.add("hidden"); S.busy = false;
      if (dd && dd.reply) pushMsg({ s: "bot", ai: true, t: `🔎 **미션 ${m} 단서 풀이**\n` + dd.reply });
    }
    afterProgress();
  }

  function finishSecret() {
    const t = tab(), d = def();
    const tip = ($("tip-in") && $("tip-in").value.trim()) || "";
    t.secret.tip = tip;
    const okAll = d.secret.quiz.every((q, i) => t.secret["q" + (i + 1)] === q.ans);
    if (!okAll) { toast("🔎 먼저 위 퀴즈 두 개를 모두 맞혀요!"); return; }
    if (tip.replace(/\s/g, "").length < 6) { toast("✏️ 나만의 추론 비법을 한 문장으로 써 주세요!"); $("tip-in") && $("tip-in").focus(); return; }
    t.secret.done = true; t.cert = true; t.certAt = now();
    pushMsg({ s: "bot", hl: true, t: "🏆 **비밀 임무 완료!** 충암이 추론 탐정 수료증이 발급되었어요!\n수료증 아래에 떠 있는 **[📸 사진 저장]**과 **[📌 패들릿]** 버튼을 눌러 우리 반 패들릿에 올려요!" });
    confetti(3000);
    renderUnitTabs(); renderNote(); save(true); refreshConfig();
    setTimeout(() => { const c = $("cert-box"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120);
  }

  /* ---- 수료증 그리기 ---- */
  function wrapLines(ctx, text, maxW, maxLines) {
    const words = String(text).split(/\s+/);
    const lines = []; let cur = "";
    words.forEach((w) => {
      const test = cur ? cur + " " + w : w;
      if (ctx.measureText(test).width <= maxW) cur = test;
      else {
        if (cur) lines.push(cur);
        cur = w;
        while (ctx.measureText(cur).width > maxW) {
          let k = cur.length; while (k > 1 && ctx.measureText(cur.slice(0, k)).width > maxW) k--;
          lines.push(cur.slice(0, k)); cur = cur.slice(k);
        }
      }
    });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { const l = lines.slice(0, maxLines); l[maxLines - 1] = l[maxLines - 1].replace(/.{1}$/, "…"); return l; }
    return lines;
  }

  async function drawCert(cv) {
    const t = tab(), d = def();
    try { await Promise.all([document.fonts.load('48px "Jua"'), document.fonts.load('800 28px "Noto Sans KR"')]); } catch (_) {}
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    ctx.fillStyle = "#FFFDF7"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#D1FAE5"; ctx.beginPath(); ctx.arc(W - 40, 40, 170, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FEF3C7"; ctx.beginPath(); ctx.arc(40, H - 40, 170, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#047857"; ctx.lineWidth = 10; ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.lineWidth = 3; ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "64px sans-serif"; ctx.fillText("🏆", W / 2, 130);
    ctx.fillStyle = "#047857"; ctx.font = '800 24px "Noto Sans KR", sans-serif';
    ctx.fillText(`국어 5-2 나 · 5. 추론하며 읽어요 · ${d.pages}`, W / 2, 200);
    ctx.fillStyle = "#14532D"; ctx.font = '64px "Jua", sans-serif';
    ctx.fillText("충암이 추론 탐정 수료증", W / 2, 262);
    ctx.fillStyle = "#065F46"; ctx.font = '800 26px "Noto Sans KR", sans-serif';
    ctx.fillText(`「${d.title}」`, W / 2, 318);
    ctx.fillStyle = "#ECFDF5"; ctx.strokeStyle = "#6EE7B7"; ctx.lineWidth = 3;
    const bx = 150, by = 360, bw = W - 300, bh = 240;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 28); else ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#047857"; ctx.font = '800 26px "Noto Sans KR", sans-serif';
    ctx.fillText("💬 나만의 추론 비법", W / 2, by + 42);
    ctx.fillStyle = "#064E3B"; ctx.font = '44px "Jua", sans-serif';
    const lines = wrapLines(ctx, `“${t.secret.tip}”`, bw - 80, 3);
    const lh = 58, startY = by + 42 + 40 + (3 - lines.length) * lh / 2 + lh / 2;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, startY + i * lh));
    ctx.fillStyle = "#1F2937"; ctx.font = '800 30px "Noto Sans KR", sans-serif';
    ctx.fillText(S.demo ? "선생님 시연용 수료증" : `5학년 ${S.number}번 탐정`, W / 2, 652);
    ctx.fillStyle = "#374151"; ctx.font = '500 22px "Noto Sans KR", sans-serif';
    ctx.fillText("위 탐정은 교과서 단서를 확인하고 비밀 임무까지 완수했기에 이 수료증을 드립니다.", W / 2, 700);
    const dt = new Date(t.certAt || now());
    ctx.fillText(`${dt.getFullYear()}년 ${dt.getMonth() + 1}월 ${dt.getDate()}일`, W / 2, 740);
    ctx.save(); ctx.translate(W - 150, H - 150); ctx.rotate(-0.18);
    ctx.strokeStyle = "#DC2626"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#DC2626"; ctx.font = '24px "Jua", sans-serif'; ctx.fillText("충암이", 0, -13); ctx.fillText("탐정단", 0, 18);
    ctx.restore();
  }

  function drawCertPreview() { const cv = $("cert-canvas"); if (cv) drawCert(cv); }

  async function downloadCert() {
    const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 850;
    await drawCert(cv);
    const name = `충암이_수료증_${S.demo ? "시연" : S.number + "번"}_${def().id === "micro" ? "현미경" : "녹색화폐"}.png`;
    let opened = false;
    try {
      const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        opened = true;
      }
    } catch (_) { opened = false; }
    $("certimg").src = cv.toDataURL("image/png");
    $("m-certimg").classList.remove("hidden");
    tab().certSaved = true; save(); renderNote();
    toast("📸 수료증 사진을 저장했어요! 패들릿 글을 쓸 때 이 사진을 첨부(📎) 해요.", "ok");
  }

  /* ---- 패들릿 ---- */
  async function refreshConfig() {
    try { const c = await Store.config(); S.padletUrl = (c && c.padletUrl) || ""; S.padletAuto = Boolean(c && c.padletAuto); } catch (_) {}
    if (S.prog && S.note === "secret" && tab().cert) renderNote();
  }

  function joinFrame(f, v) {
    const val = String(v || "").trim();
    const before = f.before ? f.before + " " : "";
    const after = f.after ? (/^(하는|의|\(이\))/.test(f.after) ? f.after : " " + f.after) : "";
    return (before + val + after).replace(/\s+/g, " ").trim();
  }

  // 학생이 직접 쓴 부분은 me:true 로 표시해서, 복사할 때 눈에 띄게 꾸며요
  function frameSegs(f, v) {
    const val = String(v || "").trim();
    const after = f.after ? (/^(하는|의|\(이\))/.test(f.after) ? f.after : " " + f.after) : "";
    const out = [];
    if (f.before) out.push({ t: f.before + " " });
    out.push({ t: val || "(비어 있음)", me: true });
    if (after) out.push({ t: after });
    return out;
  }

  function postParts() {
    const t = tab(), d = def();
    const lines = d.missions.map((md) => {
      const mv = t.m[md.no];
      const segs = [{ t: `[미션 ${md.no}] ` }];
      md.fields.filter((f) => !f.label).forEach((f, k) => {
        if (k) segs.push({ t: " " });
        if (f.before === "왜냐하면") {
          segs.push({ t: "왜냐하면 " }, { t: String(mv[f.key] || "").trim().replace(/[.!。]+$/, "") || "(비어 있음)", me: true }, { t: "." });
        } else segs.push(...frameSegs(f, mv[f.key]));
      });
      md.fields.filter((f) => f.label && mv[f.key]).forEach((f) => {
        segs.push({ t: " (떠올린 경험·지식: " }, { t: String(mv[f.key]).trim(), me: true }, { t: ")" });
      });
      return segs;
    });
    lines.push([{ t: "💬 나만의 추론 비법: " }, { t: String(t.secret.tip || "").trim() || "(비어 있음)", me: true }]);
    return { subject: S.demo ? `🏆 [시연] 선생님 · ${d.title} 수료` : `🏆 5학년 ${S.number}번 탐정 · ${d.title} 수료`, lines };
  }

  function postText() {
    const { subject, lines } = postParts();
    const tidy = (x) => x.replace(/[ \t]+/g, " ").replace(/ ([.)])/g, "$1").trim();
    const plain = lines.map((segs) => tidy(segs.map((g) => (g.me ? `【${g.t}】` : g.t)).join(""))).join("\n");
    const html = `<p><strong>${esc(subject)}</strong></p>` + lines.map((segs) =>
      "<p>" + tidy(segs.map((g) => (g.me
        ? `<strong style="color:#c026d3;font-size:120%"><u>【${esc(g.t)}】</u></strong>`
        : esc(g.t))).join("")) + "</p>").join("")
      + `<p>📸 수료증 사진은 이 글에 따로 첨부했어요.</p>`;
    const view = lines.map((segs) => tidy(segs.map((g) => (g.me
      ? `<mark class="bg-fuchsia-100 text-fuchsia-800 font-extrabold rounded px-0.5">${esc(g.t)}</mark>`
      : esc(g.t))).join(""))).join("<br>");
    return { subject, body: plain, html, view };
  }

  function certHtml() {
    const t = tab(), p = postText();
    const posted = t.padletPosted > 0;
    const saved = Boolean(t.certSaved);
    const help = S.padletAuto
      ? "아래 <strong>[📌 바로 올리기]</strong>를 누르면 글이 우리 반 패들릿에 올라가요."
      : "① <strong>[📸 수료증 사진 저장]</strong> → ② <strong>[📋 내용 복사하고 패들릿 열기]</strong> → ③ 새 창의 패들릿에서 <strong>＋</strong>를 누르고 글 칸에 <strong>붙여넣기</strong> → ④ 저장한 사진을 <strong>첨부</strong>해요.";
    const imgGuide = `<div class="rounded-xl ${saved ? "bg-emerald-50 border-emerald-300 text-emerald-900" : "bg-amber-50 border-amber-300 text-amber-900"} border-2 p-2.5 text-xs sm:text-sm font-extrabold leading-relaxed">
          ${saved ? "✅ 수료증 사진을 저장했어요." : "⚠️ 아직 수료증 사진을 저장하지 않았어요."}<br>
          <span class="font-semibold">📸 수료증 <u>사진은 복사되지 않아요.</u> [📸 수료증 사진 저장]으로 따로 내려받은 뒤, 패들릿 글을 쓸 때 <strong>첨부(📎·사진) 버튼</strong>으로 올려요.</span></div>`;
    return `
      <div id="cert-box" class="bg-white rounded-3xl border-2 border-emerald-400 p-4 space-y-3">
        <div class="text-sm font-extrabold text-forest">🏆 나의 수료증</div>
        <canvas id="cert-canvas" width="1200" height="850" class="w-full rounded-2xl border border-emerald-200"></canvas>
        <div class="rounded-2xl bg-fuchsia-50 border-2 border-fuchsia-200 p-3 space-y-2">
          <div class="flex items-center justify-between gap-2"><span class="text-xs sm:text-sm font-extrabold text-fuchsia-900">📌 패들릿에 올릴 내용</span>${posted ? '<span class="px-2 py-0.5 rounded-full bg-fuchsia-600 text-white text-[11px] font-extrabold">올림 완료 ✓</span>' : ""}</div>
          <div class="text-xs sm:text-sm text-gray-800 bg-white rounded-xl p-3 border border-fuchsia-100 leading-relaxed"><strong>${esc(p.subject)}</strong><br>${p.view}</div>
          <p class="text-[11px] text-fuchsia-800 font-bold">✏️ 분홍색 부분이 내가 쓴 내용이에요. 복사하면 굵은 글씨와 【 】로 눈에 띄게 들어가요.</p>
          <p class="text-[11px] sm:text-xs text-gray-600 font-semibold leading-relaxed">${help}</p>
          ${imgGuide}
        </div>
      </div>`;
  }

  function copyText(text) {
    let ok = false;
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.left = "-9999px";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      ok = document.execCommand("copy"); ta.remove();
    } catch (_) { ok = false; }
    if (!ok && navigator.clipboard) { navigator.clipboard.writeText(text).catch(() => {}); ok = true; }
    return ok;
  }

  // 꾸민 글(굵게·색)과 보통 글을 함께 복사해요. 꾸밈을 못 받는 곳에는 【 】 표시가 들어간 글이 붙어요.
  function copyRich(html, text) {
    let ok = false;
    const onCopy = (e) => {
      try { e.clipboardData.setData("text/html", html); e.clipboardData.setData("text/plain", text); e.preventDefault(); ok = true; } catch (_) {}
    };
    document.addEventListener("copy", onCopy);
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.left = "-9999px";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      document.execCommand("copy"); ta.remove();
    } catch (_) {}
    document.removeEventListener("copy", onCopy);
    if (ok) return true;
    if (navigator.clipboard && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      })]).catch(() => navigator.clipboard.writeText(text).catch(() => {}));
      return true;
    }
    return copyText(text);
  }

  // 패들릿은 언제나 '새 창(새 탭)'으로 열고, 충암이 화면은 그대로 둬요.
  function openPadlet() {
    if (!S.padletUrl) { toast("📌 선생님이 아직 패들릿을 연결하지 않았어요. 선생님께 알려 주세요!", "err"); return false; }
    let w = null;
    try { w = window.open(S.padletUrl, "_blank"); } catch (_) { w = null; }
    if (w) { try { w.opener = null; } catch (_) {} return true; }
    // 팝업이 막힌 기기: 새 탭 링크를 눌러서 열어요(이 화면은 바뀌지 않아요)
    const a = document.createElement("a");
    a.href = S.padletUrl; a.target = "_blank"; a.rel = "noopener noreferrer";
    document.body.appendChild(a); a.click(); a.remove();
    return true;
  }

  function copyAndOpen() {
    const p = postText();
    const ok = copyRich(p.html, p.subject + "\n" + p.body);
    if (openPadlet()) {
      toast(ok
        ? "📋 내용을 복사했어요! 새 창의 패들릿에서 ＋ → 붙여넣기 하고, 📸 수료증 사진도 따로 첨부해요."
        : "패들릿을 새 창으로 열었어요. 위 내용을 보고 적고, 📸 수료증 사진도 첨부해요.", "ok");
    }
    tab().padletPosted = (tab().padletPosted || 0) + 1; save();
    renderNote();
  }

  async function postToPadlet() {
    const t = tab();
    if (S.demo) { toast("👩‍🏫 시연 모드에서는 패들릿에 실제로 올리지 않아요. 학생은 이 버튼으로 바로 올려요.", "ok"); return; }
    if ((t.padletPosted || 0) >= 3) { toast("패들릿에는 3번까지 올릴 수 있어요.", "err"); return; }
    const btn = $("btn-padlet-post"); if (btn) { btn.disabled = true; btn.textContent = "📌 올리는 중…"; }
    await new Promise((r) => { save(true); setTimeout(r, 300); });
    const p = postText();
    const r = await Store.postPadlet(S.number, S.code, S.prog.tab, p.subject, p.body).catch(() => ({ ok: false }));
    if (r.ok) {
      t.padletPosted = (t.padletPosted || 0) + 1; save();
      pushMsg({ s: "bot", hl: true, t: "📌 우리 반 패들릿에 수료 내용을 올렸어요! **[패들릿 열어 보기]**로 확인하고, 원하면 수료증 사진도 첨부해요. 🎉" });
      toast("📌 패들릿에 올렸어요!", "ok");
    } else {
      const m = { too_many: "패들릿에는 3번까지 올릴 수 있어요.", not_certified: "수료증을 받은 뒤에 올릴 수 있어요.", padlet_not_set: "선생님이 아직 패들릿 자동 올리기를 연결하지 않았어요." };
      toast("⚠️ " + (m[r.error] || "패들릿에 올리지 못했어요. [패들릿 열어 보기]로 직접 올려 주세요."), "err");
    }
    renderNote();
  }


  /* ---------------- 👩‍🏫 선생님 시연 모드 ----------------
     - 선생님 비밀번호로만 들어가요. 모든 미션·단서·비밀 임무·수료증을 열어 둔 상태로 설명할 수 있어요.
     - 기록은 이 기기에만 잠깐 남고, 서버(선생님 대시보드 학생 목록)에는 올라가지 않아요. */
  const DEMO_B = { 2: "비상구의 초록 표시를 보면 나가는 길이 있어서 안심이 됐어요", 3: "마을을 떠났던 주민들이 돌아오고 마을이 예전 모습을 되찾았기 때문이다" };

  function demoProgress(full) {
    const p = normalize({});
    if (!full) return p;
    ORDER.forEach((id) => {
      const d = TABS[id], t = p.tabs[id];
      d.missions.forEach((md) => {
        const n = md.no, mv = t.m[n];
        md.fields.forEach((f) => {
          if (f.key === "a") mv.a = (md.models && md.models[0]) || "";
          else mv[f.key] = DEMO_B[n] || "";
        });
        mv.st = "passed"; mv.tries = 1;
        const sel = (md.clue.valid || []).slice(), res = {};
        sel.forEach((k) => { res[k] = { k: "right", why: (md.clue.rightBy && md.clue.rightBy[k]) || "핵심 단서예요!" }; });
        t.clue[n] = { sel, st: "passed", res };
      });
      (d.secret.quiz || []).forEach((q, i) => { t.secret["q" + (i + 1)] = q.ans; });
      t.secret.tip = "글의 단서와 내 경험을 이어서 생각하면 드러나지 않은 내용도 짐작할 수 있어요";
      t.secret.done = true; t.cert = true; t.certAt = now(); t._unlockNoted = true; t.active = 3;
      t.msgs = [{ s: "bot", t: d.welcome, time: hhmm() },
        { s: "note", t: "👩‍🏫 선생님 시연 모드 · 모든 미션과 수료증이 열려 있어요", time: hhmm() }];
    });
    return p;
  }

  function demoBar() {
    endDemoBar();
    const bar = document.createElement("div");
    bar.id = "demo-bar";
    bar.className = "shrink-0 bg-fuchsia-600 text-white px-3 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold";
    bar.innerHTML = `<span>👩‍🏫 선생님 시연 모드 · 학생 기록에는 남지 않아요</span>
      <span class="flex flex-wrap gap-1.5">
        <button type="button" data-demo="full" class="px-2.5 py-1 rounded-lg bg-white text-fuchsia-700">✅ 모두 열린 상태</button>
        <button type="button" data-demo="empty" class="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30">🔄 처음 상태로</button>
        <button type="button" data-demo="exit" class="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30">🚪 시연 끝내기</button>
      </span>`;
    const host = $("v-student");
    host.insertBefore(bar, host.firstChild);
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-demo]"); if (!b) return;
      const k = b.dataset.demo;
      if (k === "exit") { endDemo(); return; }
      confirmBox({ icon: k === "full" ? "✅" : "🔄", title: k === "full" ? "모두 열린 상태로 바꿀까요?" : "처음 상태로 돌릴까요?",
        msg: k === "full" ? "미션 1·2·3, 단서 찾기, 비밀 임무, 수료증이 모두 완료된 상태가 돼요." : "학생이 처음 들어왔을 때와 똑같은 빈 화면이 돼요. 미션을 처음부터 시연할 때 써요.",
        ok: "바꾸기", onOk: () => startDemo(k === "full", true) });
    });
  }
  function endDemoBar() { const b = $("demo-bar"); if (b) b.remove(); }

  function startDemo(full, keepTab) {
    S.demo = true;
    const tabId = keepTab && S.prog ? S.prog.tab : null;
    let prog = demoProgress(full);
    if (tabId) prog.tab = tabId;
    if (!full) ORDER.forEach((id) => { prog.tabs[id].msgs = [{ s: "bot", t: TABS[id].welcome, time: hhmm() }, { s: "note", t: "👩‍🏫 선생님 시연 모드 · 처음 상태", time: hhmm() }]; });
    try { localStorage.removeItem(DEMO_KEY); } catch (_) {}
    demoBar();
    enterStudent(DEMO_N, ENTRY_CODE, prog);
    if (full) { S.note = "secret"; renderNote(); }
  }

  function endDemo() {
    clearInterval(S.hb); endDemoBar();
    try { localStorage.removeItem(DEMO_KEY); localStorage.removeItem(DEMO_TOKEN); } catch (_) {}
    S.demo = false; S.number = null; S.prog = null;
    if (location.hash === "#demo") history.replaceState(null, "", location.pathname + location.search);
    show("v-landing");
    toast("시연을 끝냈어요. 학생 화면으로 돌아왔어요.", "ok");
  }

  async function onDemoLogin(e) {
    e.preventDefault();
    const pin = String($("in-demo-pin").value || "").trim();
    const err = $("demo-err"); err.classList.add("hidden");
    if (!pin) { err.textContent = "⚠️ 선생님 비밀번호를 써 주세요."; err.classList.remove("hidden"); return; }
    $("btn-demo").disabled = true;
    try {
      const r = await Store.tVerify(pin);
      if (!r.ok) { err.textContent = "⚠️ 비밀번호가 맞지 않아요."; err.classList.remove("hidden"); return; }
      $("in-demo-pin").value = ""; $("f-demo").classList.add("hidden");
      startDemo(true);
    } catch (_) { err.textContent = "⚠️ 확인하지 못했어요. 잠시 뒤 다시 해 봐요."; err.classList.remove("hidden"); }
    finally { $("btn-demo").disabled = false; }
  }

  /* ---------------- 이벤트 ---------------- */
  function bind() {
    bindCommon();
    $("f-student").addEventListener("submit", onLogin);
    $("btn-demo-open").addEventListener("click", () => { $("f-demo").classList.toggle("hidden"); setTimeout(() => $("in-demo-pin").focus(), 50); });
    $("f-demo").addEventListener("submit", onDemoLogin);

    $("btn-logout").addEventListener("click", () => confirmBox({
      icon: "🚪", title: "나갈까요?", msg: "지금까지 한 활동은 저장되어 있어요. 다음에 번호와 코드로 이어서 할 수 있어요.", ok: "나가기",
      onOk: () => { save(true); clearInterval(S.hb); ss.del("chungam_v2_cred"); endDemoBar(); S.demo = false; S.number = null; S.prog = null; $("in-num").value = ""; show("v-landing"); },
    }));

    $("unit-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-unit]"); if (!b) return;
      S.prog.tab = b.dataset.unit; S.note = "missions"; renderStudent(); save();
    });
    document.querySelectorAll(".mob-btn").forEach((b) => b.addEventListener("click", () => { S.mob = b.dataset.mob; renderMob(); }));
    addEventListener("resize", () => { if (S.prog) renderMob(); });

    $("chat-mission-chips").addEventListener("click", (e) => { const b = e.target.closest("[data-active]"); if (b) setActive(Number(b.dataset.active)); });
    $("btn-hint").addEventListener("click", () => { pushMsg({ s: "user", t: `💡 힌트 ${nextHintLevel(tab().active)} 보여 주세요!` }, { nosave: true }); giveHint(); });
    $("btn-dunno").addEventListener("click", () => { pushMsg({ s: "user", t: "잘 모르겠어요! 🤷" }, { nosave: true }); giveHint(); });

    $("f-chat").addEventListener("submit", (e) => { e.preventDefault(); const v = $("chat-in").value; $("chat-in").value = ""; $("chat-in").style.height = "auto"; sendChat(v); });
    $("chat-in").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("f-chat").requestSubmit ? $("f-chat").requestSubmit() : $("f-chat").dispatchEvent(new Event("submit")); } });
    $("chat-in").addEventListener("input", () => { const el = $("chat-in"); el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 112) + "px"; });

    $("chat-list").addEventListener("click", (e) => {
      const c = e.target.closest("[data-choice]");
      if (c) { const [idx, i] = c.dataset.choice.split(":").map(Number); onChoice(idx, i); return; }
      const a = e.target.closest("[data-act]");
      if (!a) return;
      if (a.dataset.act === "hint") giveHint();
      if (a.dataset.act === "clue") { S.note = "clues"; S.clueM[S.prog.tab] = tab().active; renderNote(); if (innerWidth < 1024) { S.mob = "note"; renderMob(); } }
      if (a.dataset.act === "secret") { S.note = "secret"; renderNote(); if (innerWidth < 1024) { S.mob = "note"; renderMob(); } }
    });

    $("note-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-note]"); if (!b) return; if (S.note === "missions") [1, 2, 3].forEach(readFields); S.note = b.dataset.note; renderNote(); });

    const nb = $("note-body");
    $("note-foot").addEventListener("click", (e) => {
      if (e.target.closest("#btn-secret-done")) { finishSecret(); return; }
      if (e.target.closest("#btn-cert-dl")) { downloadCert(); return; }
      if (e.target.closest("#btn-padlet-copy")) { copyAndOpen(); return; }
      if (e.target.closest("#btn-padlet-post")) { postToPadlet(); return; }
      if (e.target.closest("#btn-padlet-open")) { openPadlet(); return; }
      if (e.target.closest("#btn-cert-view")) { S.note = "secret"; renderNote(); setTimeout(() => { const c = $("cert-box"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 80); }
    });
    nb.addEventListener("input", (e) => {
      const f = e.target.closest("[data-field]");
      if (f) { const [n, k] = f.dataset.field.split(":"); tab().m[n][k] = f.value; save(); }
      if (e.target.id === "tip-in") { tab().secret.tip = e.target.value; save(); }
    });
    nb.addEventListener("click", (e) => {
      const g = (sel) => e.target.closest(sel);
      let b;
      if ((b = g("[data-active]"))) { [1, 2, 3].forEach(readFields); setActive(Number(b.dataset.active)); return; }
      if ((b = g("[data-check]"))) { checkMission(Number(b.dataset.check)); return; }
      if ((b = g("[data-goclue]"))) { [1, 2, 3].forEach(readFields); S.clueM[S.prog.tab] = Number(b.dataset.goclue); S.note = "clues"; renderNote(); nb.scrollTop = 0; return; }
      if ((b = g("[data-cluem]"))) { S.clueM[S.prog.tab] = Number(b.dataset.cluem); renderNote(); return; }
      if ((b = g("[data-sent]"))) {
        const m = S.clueM[S.prog.tab], cv = tab().clue[m], n = Number(b.dataset.sent);
        cv.sel = cv.sel.includes(n) ? cv.sel.filter((x) => x !== n) : cv.sel.concat(n);
        cv.res = {};
        if (cv.st !== "passed") cv.st = "empty";
        const top = nb.scrollTop; renderNote(); nb.scrollTop = top; save(); return;
      }
      if (e.target.id === "btn-clue-reset") { const m = S.clueM[S.prog.tab], cv = tab().clue[m]; cv.sel = []; cv.res = {}; if (cv.st !== "passed") cv.st = "empty"; renderNote(); save(); return; }
      if (e.target.id === "btn-clue-check") { const top = nb.scrollTop; checkClues(); nb.scrollTop = top; return; }
      if ((b = g("[data-quiz]"))) { const [i, v] = b.dataset.quiz.split(":"); tab().secret["q" + (Number(i) + 1)] = v; const tip = $("tip-in"); if (tip) tab().secret.tip = tip.value; renderNote(); save(); return; }
      if (e.target.id === "btn-secret-done") { finishSecret(); return; }
      if (e.target.closest("#btn-cert-dl")) { downloadCert(); return; }
      if (e.target.closest("#btn-padlet-copy")) { copyAndOpen(); return; }
      if (e.target.closest("#btn-padlet-post")) { postToPadlet(); return; }
      if (e.target.closest("#btn-padlet-open")) { openPadlet(); return; }
    });
    addEventListener("beforeunload", () => { if (S.prog && S.number && !S.demo) { try { Store.save(S.number, S.code, S.prog); } catch (_) {} } });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && S.prog) refreshConfig(); });
  }

  async function probeCoach() {
    if (!/^https?:/.test(location.protocol)) return false;
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 10000); // 서버가 처음 깨어날 때를 위해 넉넉히
      const r = await fetch("/api/coach", { signal: ctl.signal, cache: "no-store" }); clearTimeout(tm);
      if (!r.ok) return false;
      const j = await r.json().catch(() => ({}));
      return Boolean(j.ai);
    } catch (_) { return false; }
  }
  // AI 코치에 (다시) 연결해요. 연결되면 배지가 초록색으로 바뀌어요.
  async function connectCoach(manual) {
    if (S.probing) return S.coach;
    S.probing = true; setAiPill();
    const ok = await probeCoach();
    S.probing = false;
    S.coach = ok; if (ok) { S.coachPauseUntil = 0; S.coachFails = 0; }
    setAiPill();
    if (manual) toast(ok ? "🟢 AI 코치에 다시 연결됐어요!" : "🟡 아직 연결이 안 돼요. 와이파이를 확인하고 잠시 뒤 다시 눌러 주세요.");
    clearTimeout(S.reprobe);
    if (!ok) S.reprobe = setTimeout(() => connectCoach(false), 15000); // 안 되면 15초마다 저절로 다시 시도
    return ok;
  }

  async function init() {
    // 선생님 QR로 들어오면 패들릿 주소를 이 디벗에 저장하고 주소창을 깔끔하게 정리
    try {
      const q = new URLSearchParams(location.search);
      const pad = q.get("padlet");
      if (pad && /^https:\/\/\S+$/i.test(pad)) { ls.set(PADLET_KEY, pad); }
      if (q.has("padlet")) history.replaceState(null, "", location.pathname);
    } catch (_) {}
    $("land-mascot").innerHTML = mascot("w-20 h-20");
    $("stu-mascot").innerHTML = mascot("w-9 h-9");
    bind();
    await Store.detect();
    await connectCoach(false);
    addEventListener("online", () => connectCoach(false));
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !coachReady()) connectCoach(false); });
    $("ai-pill").addEventListener("click", () => { if (!coachReady()) connectCoach(true); });
    $("in-num").max = NUMBERS[NUMBERS.length - 1];
    $("badge-mode").textContent = modeBadge();
    try {
      const until = Number(localStorage.getItem(DEMO_TOKEN) || 0);
      if (location.hash === "#demo" && until > now()) return startDemo(true);
    } catch (_) {}
    try {
      const cred = JSON.parse(ss.get("chungam_v2_cred") || "null");
      if (cred && cred.n) { const r = await Store.login(cred.n); if (r.ok) return enterStudent(cred.n, ENTRY_CODE, r.progress); }
    } catch (_) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
