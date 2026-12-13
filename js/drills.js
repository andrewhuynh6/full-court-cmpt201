// CMPT201 LAB — Daily drills: quick side tasks that each earn one random 5-card pack.
// Harder drills earn higher pack tiers. Each drill pays out once per day; you can retry until you pass,
// except the Diamond drill (locked behind every playoff round, hard questions, one try a day, answers shown only at the end).
// Questions come only from lessons you have already studied, so drills reward what you learned.

const DRILLS = [
  { id: 'warmup',  title: 'Warm-up shots',     icon: 'target',         pack: 'Bronze Pack',     n: 5,  need: 3, types: ['mcq'],
    what: 'multiple-choice questions' },
  { id: 'cleanup', title: 'Fix your mistakes', icon: 'triangle-alert', pack: 'Silver Pack',     n: 4,  need: 3, source: 'review',
    what: 'questions you missed before (topped up with practice questions if you have few)' },
  { id: 'handson', title: 'Film study',        icon: 'dribbble',       pack: 'Silver Pack',     n: 4,  need: 3, types: ['bug', 'blank', 'order'],
    what: 'hands-on questions: find the bug, fill the blank, put lines in order' },
  { id: 'written', title: 'Free throws',       icon: 'zap',            pack: 'Gold Pack',       n: 2,  need: 2, types: ['short'],
    what: 'short answers to write, then grade yourself against the key points' },
  { id: 'speed',   title: 'Clutch drill',      icon: 'gem',            pack: 'Diamond Premium', n: 10, need: 9, minutes: 8, types: ['mcq', 'bug', 'blank', 'order'],
    source: 'hard', oneShot: true, what: 'hard questions from every topic. One try a day, no answers until the end' },
];

let drill = null;

function drillDay() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

function drillState() {
  const s = AppState.drills || (AppState.drills = { day: '', done: {} });
  if (s.day !== drillDay()) { s.day = drillDay(); s.done = {}; s.tried = {}; saveState(AppState); }
  if (!s.tried) s.tried = {};
  return s;
}

function drillDoneCount() { const s = drillState(); return DRILLS.filter(d => s.done[d.id]).length; }

// Questions from lessons whose Learn stage is done come first. If there are too few, the drill is topped up from
// the whole question bank so a drill can always be started.
function studiedQuestions() {
  return CHAPTERS.flatMap(ch => ch.lessons.filter(l => isLearnDone(AppState, l.id)).flatMap(l => [...(l.practice || []), ...(l.quiz || [])]));
}
function allQuestions() {
  return CHAPTERS.flatMap(ch => ch.lessons.flatMap(l => [...(l.practice || []), ...(l.quiz || [])]));
}

// Drills other than your own mistakes and written answers ask exam-only questions, from lessons you have
// started when there are enough of them, otherwise from every lesson.
const isExamDrill = d => d.source !== 'review' && !(d.types || []).includes('short');
function drillLessons(d) {
  const studied = allExamLessons().filter(l => isLearnDone(AppState, l.id));
  const have = studied.flatMap(l => l.exam || []).filter(q => (d.types || ['mcq', 'bug', 'blank', 'order']).includes(q.type || 'mcq')).length;
  return d.source !== 'hard' && have >= d.n ? studied : allExamLessons();
}

// The questions a drill will use, how many, and how many you must get right.
function drillPlan(d) {
  if (isExamDrill(d)) return { n: d.n, need: d.need };
  const okType = q => (d.types || ['mcq', 'bug', 'blank', 'order']).includes(q.type || 'mcq');
  let pool = d.source === 'review' ? reviewIds().map(id => QUESTION_INDEX[id].q).filter(q => !isSelfGraded(q))
    : studiedQuestions().filter(okType);
  const topped = pool.length < d.n;
  if (topped) {
    const have = new Set(pool);
    pool = [...pool, ...shuffled(allQuestions().filter(q => okType(q) && !have.has(q)))];
  }
  const n = Math.max(1, Math.min(d.n, pool.length));
  const need = Math.max(1, Math.round(d.need / d.n * n));
  return { pool, n, need, topped };
}

function drillDesc(d) {
  const p = drillPlan(d);
  return `${p.n} ${d.what}. Get ${p.need} right.`;
}

// state: 'done' (pack earned today), 'locked', 'used' (one-try drill already played today) or 'ready'.
function drillStatus(d) {
  const s = drillState();
  if (s.done[d.id]) return { state: 'done' };
  if (d.oneShot) {
    const passed = coreChapters().filter(c => roundRec(c.id).passed).length, all = coreChapters().length;
    if (passed < all) return { state: 'locked', reason: `Win all ${all} playoff rounds to unlock (${passed}/${all})` };
    if (s.tried[d.id]) return { state: 'used' };
  }
  return { state: 'ready' };
}

function renderDrills() {
  stopDrillTimer();
  drill = null;
  const v = document.getElementById('view-drills');
  const done = drillDoneCount();
  v.innerHTML = `
    <div class="topbar"><div class="topbar-title">${icon('target', 22)} DAILY DRILLS</div>
      ${AppState.packQueue.length ? `<div class="topbar-actions"><button class="btn btn-gold btn-sm" onclick="openPack(0)">Open pack (${AppState.packQueue.length})</button></div>` : ''}</div>
    <div class="page-wrap">
      <div class="page-hdr"><h2>Daily drills</h2>
        <p>Short drills, each worth one pack of ${PACK_SIZE} cards. Harder drills earn better packs. They reset every day. You can retry a drill until you pass, except the Diamond one.</p></div>
      <div class="drill-count">${done} of ${DRILLS.length} cleared today</div>
      <div class="drill-grid">
        ${DRILLS.map(d => {
          const st = drillStatus(d);
          const cls = d.pack.split(' ')[0];
          return `<div class="drill-card ${st.state}">
            <div class="drill-ico ${cls}">${icon(d.icon, 26)}</div>
            <div class="drill-info">
              <div class="drill-title">${d.title}</div>
              <div class="drill-desc">${drillDesc(d)}</div>
              ${st.reason ? `<div class="drill-desc">${icon('lock', 14)} ${st.reason}</div>` : ''}
              <div class="drill-reward"><span class="pack-pill ${cls}">${icon('gift', 14)} ${d.pack}</span>${d.minutes ? `<span class="tag">${d.minutes} min</span>` : ''}</div>
            </div>
            ${st.state === 'done' ? '<span class="tag ok">CLEARED</span>' : st.state === 'locked' ? '<span class="tag">LOCKED</span>' : st.state === 'used' ? '<span class="tag">TRY TOMORROW</span>'
              : `<button class="btn btn-primary btn-sm" onclick="${d.oneShot ? 'showDrillIntro' : 'startDrill'}('${d.id}')">Start</button>`}
          </div>`;
        }).join('')}
      </div>
    </div>`;
}

function stopDrillTimer() { if (drill && drill.timer) { clearInterval(drill.timer); drill.timer = null; } }

// One-try drills get a warning first, so a stray click does not burn the attempt.
function showDrillIntro(id) {
  const d = DRILLS.find(x => x.id === id);
  if (!d || drillStatus(d).state !== 'ready') return;
  const p = drillPlan(d);
  document.getElementById('view-drills').innerHTML = `
    <div class="topbar"><div class="topbar-title">${icon(d.icon, 22)} ${d.title.toUpperCase()}</div>
      <div class="topbar-actions"><button class="btn btn-secondary btn-sm" onclick="renderDrills()">← Back</button></div></div>
    <div class="page-wrap"><div class="step-wrap"><div class="panel">
      <ul class="exam-rules">
        <li><strong>${p.n} hard questions</strong> from every topic. Get <strong>${p.need}</strong> right.</li>
        <li><strong>${d.minutes} minutes.</strong> Unanswered questions count as wrong.</li>
        <li><strong>No feedback until the end.</strong></li>
        <li><strong>One try today.</strong> Quitting or reloading uses it up.</li>
        <li>Prize: a ${d.pack}.</li>
      </ul>
      <button class="btn btn-gold btn-lg" style="margin-top:16px" onclick="startDrill('${d.id}')">Tip off</button>
    </div></div></div>`;
  window.scrollTo(0, 0);
}

function startDrill(id) {
  const d = DRILLS.find(x => x.id === id);
  if (!d || drillStatus(d).state !== 'ready') return;
  stopDrillTimer();
  if (d.oneShot) { drillState().tried[d.id] = true; saveState(AppState); }
  const plan = drillPlan(d);
  let picked;
  if (isExamDrill(d)) picked = pickExam(drillLessons(d), plan.n, d.types);
  else {
    picked = (d.source === 'review' ? plan.pool : stalestFirst(plan.pool, q => q.id)).slice(0, plan.n);
    markSeen(picked);
  }
  const qs = picked.map(shuffleQuestion);
  drill = { d, qs, need: plan.need, idx: 0, ok: 0, missed: [], endsAt: d.minutes ? Date.now() + d.minutes * 60000 : 0, timer: null, finished: false };
  if (d.minutes) drill.timer = setInterval(drillTick, 500);
  renderDrillQuestion();
}

function drillTick() {
  const el = document.getElementById('drill-timer');
  if (!drill || drill.finished || !el) { stopDrillTimer(); return; }
  const left = drill.endsAt - Date.now();
  el.textContent = fmtClock(left);
  el.classList.toggle('low', left < 60000);
  if (left <= 0) finishDrill(true);
}

function renderDrillQuestion() {
  const v = document.getElementById('view-drills');
  const { d, qs, idx } = drill;
  const q = qs[idx];
  const kind = KIND_LABEL[q.type || 'mcq'];
  const last = idx === qs.length - 1;
  v.innerHTML = `
    <div class="topbar"><div class="topbar-title">${icon(d.icon, 22)} ${d.title.toUpperCase()}</div>
      <div class="topbar-actions">${d.minutes ? '<div class="exam-timer" id="drill-timer"></div>' : ''}<button class="btn btn-secondary btn-sm" onclick="renderDrills()">Quit</button></div></div>
    <div class="page-wrap"><div class="mcq-wrap">
      <div class="step-top"><span class="step-count">Question ${idx + 1} of ${qs.length}${d.oneShot ? '' : ` · ${drill.ok} right`}</span>
        <div class="progress-bar step-bar"><div class="progress-fill" style="width:${Math.round(idx / qs.length * 100)}%"></div></div></div>
      <div class="mcq-question">
        ${kind ? `<div class="step-check-label">${kind}</div>` : ''}
        <div class="mcq-q-text">${qBody(q)}</div>
        <div id="q-host"></div>
      </div>
      <div class="mcq-nav"><button class="btn btn-primary" id="drill-next" disabled onclick="drillNext()">${last ? 'Finish' : 'Next →'}</button></div>
    </div></div>`;
  if (d.minutes) drillTick();
  renderQuestion(document.getElementById('q-host'), q, ok => {
    if (ok) drill.ok++; else drill.missed.push(q);
    recordReview(q, ok);
    document.getElementById('drill-next').disabled = false;
  }, { quiet: !!d.oneShot });
  window.scrollTo(0, 0);
}

function drillNext() {
  if (!drill || drill.finished) return;
  if (drill.idx < drill.qs.length - 1) { drill.idx++; renderDrillQuestion(); }
  else finishDrill(false);
}

function finishDrill(timeUp) {
  if (!drill || drill.finished) return;
  drill.finished = true;
  stopDrillTimer();
  const { d, ok, need, qs } = drill;
  const passed = ok >= need;
  touchStreak(AppState);
  if (ok / qs.length >= STUDY_COINS.drillScore) earnCoins(`drill:${drillDay()}`, STUDY_COINS.drill, 'daily drill');
  let packIdx = -1;
  const s = drillState();
  if (passed && !s.done[d.id]) {
    s.done[d.id] = true;
    givePack(AppState, d.pack, d.title);
    packIdx = AppState.packQueue.length - 1;
    addXP(AppState, 25);
    updateSidebar();
  }
  saveState(AppState);
  updatePackBadge();
  document.getElementById('view-drills').innerHTML = `
    <div class="topbar"><div class="topbar-title">${icon(d.icon, 22)} ${d.title.toUpperCase()}</div></div>
    <div class="page-wrap"><div class="step-wrap"><div class="final-screen" style="padding-top:8px">
      <div class="final-score">${ok}/${qs.length}</div>
      <div class="final-grade ${passed ? 'A' : 'D'}">${passed ? 'DRILL CLEARED' : timeUp ? "TIME'S UP" : 'NOT QUITE'}</div>
      ${passed ? `<div class="final-xp-earned">+25 XP · ${d.pack} earned</div>` : `<div class="exam-meta">You needed ${need}. ${d.oneShot ? 'Next try is tomorrow.' : 'Try again with fresh questions.'}</div>`}
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px">
        ${packIdx >= 0 ? `<button class="btn btn-gold" data-pack-btn onclick="openPack(${packIdx})">${icon('gift', 18)} Open pack</button>` : d.oneShot ? '' : `<button class="btn btn-primary" onclick="startDrill('${d.id}')">Try again</button>`}
        <button class="btn btn-secondary" onclick="renderDrills()">All drills</button>
      </div>
    </div>
    ${d.oneShot && drill.missed.length ? `<div class="panel" style="margin-top:16px"><div class="panel-title">Questions to learn from (${drill.missed.length})</div>${drill.missed.map(q => `<div class="exam-miss">
      <div class="exam-miss-q">${qBody(q)}</div>
      <div class="exam-miss-a"><span>Correct answer</span>${correctAnswerHtml(q)}</div>
      <div class="exam-miss-e">${q.exp}</div></div>`).join('')}</div>` : ''}
    </div></div>`;
  window.scrollTo(0, 0);
  countUp(document.querySelector('.final-score'));
  if (passed) celebrate();
}
