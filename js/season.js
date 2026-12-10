// CMPT201 LAB — Season mode: 8 teams, 7 games, then the top 4 play for the Cup.
// Ratings and luck decide the first three quarters. Three timed "clutch" questions decide the fourth,
// so good cards help but you cannot win without knowing the material.
// AppState.season = { division, cups: { [division]: true once its pack is paid }, cur: season in progress or null,
//                     coins, upgrades: { coach, training, stadium } (levels 0 to 3, kept across seasons) }

const SEASON = { clutch: 3, points: 4, seconds: 45, swing: 14, perRating: 0.8, maxEdge: 10, winXP: 25 };
const DIVISIONS = {
  3: { name: 'Division 3', ratings: [62, 63, 65, 66, 68, 70, 72], pack: 'Silver Pack' },
  2: { name: 'Division 2', ratings: [74, 75, 76, 78, 79, 80, 82], pack: 'Gold Pack' },
  1: { name: 'Division 1', ratings: [83, 84, 86, 87, 88, 90, 92], pack: 'Gold Pack' },
};
const RIVALS = ['Kernel Kings', 'Fork Hawks', 'Mutex Magic', 'Socket Rockets', 'Pipe Pistons', 'Paging Bulls', 'Zombie Nets'];
const ME = 0;   // your index in the league

// Coins come only from wins with at least COINS.need clutch answers right.
const COINS = { win: 100, need: 2, perStadium: 10 };
const PRICES = [150, 300, 600];   // cost of levels 1, 2 and 3
const UPGRADES = {
  coach:    { name: 'Coach', icon: 'users', levels: ['+10 seconds per clutch question', '+20 seconds per clutch question', 'Also removes two wrong options, once a game'] },
  training: { name: 'Training facility', icon: 'dribbble', levels: ['+1 team rating', '+2 team rating', '+3 team rating'] },
  stadium:  { name: 'Stadium', icon: 'house', levels: ['+1 rating at home, +10 coins per win', '+2 rating at home, +20 coins per win', '+3 rating at home, +30 coins per win'] },
};

// ── Upgrades ───────────────────────────────────────────────────────

const upgradeLevel = key => AppState.season.upgrades[key];
const clutchSeconds = () => SEASON.seconds + 10 * Math.min(upgradeLevel('coach'), 2);
const gameRating = home => teamOVR(AppState.team) + upgradeLevel('training') + (home ? upgradeLevel('stadium') : 0);
const coinsFor = (won, right) => won && right >= COINS.need ? COINS.win + COINS.perStadium * upgradeLevel('stadium') : 0;

// Regular season: you host 4 of the 7 games. In the Cup the higher seed hosts.
function isHome(cur, opp) {
  return cur.stage === 'regular' ? cur.round % 2 === 0 : cur.seeds.indexOf(ME) < cur.seeds.indexOf(opp);
}

function buyUpgrade(key, e) {
  if (e && e.detail > 1) return;   // a double click buys one level, not two
  const S = AppState.season, level = S.upgrades[key], price = PRICES[level];
  if (price === undefined || S.coins < price) return;
  S.coins -= price;
  S.upgrades[key]++;
  saveState(AppState);
  renderTeamPage();
  showXPPopup(0, `✓ ${UPGRADES[key].name} is now level ${level + 1}.`);
}

function renderUpgrades(host) {
  const S = AppState.season;
  host.innerHTML = `
    <div class="season-head"><strong>${S.coins} coins</strong></div>
    <div class="season-note">Win a season game with at least ${COINS.need} of ${SEASON.clutch} clutch questions right to earn ${COINS.win} coins. Upgrades are permanent, and your edge still stops at ${SEASON.maxEdge} rating points.</div>
    <div class="arena" id="arena">Loading your arena…</div>
    <div class="season-note">Drag to turn it. Tap an area to jump to its upgrade. Faded shapes are your next level.</div>
    <div class="upgrade-grid">${Object.entries(UPGRADES).map(([key, u]) => {
      const level = S.upgrades[key], price = PRICES[level];
      return `<div class="panel" data-upgrade="${key}">
        <div class="panel-title">${icon(u.icon, 20)} ${u.name} <span class="tag">${level ? 'Level ' + level : 'Not built'}</span></div>
        <ul class="upgrade-levels">${u.levels.map((t, i) => `<li class="${i < level ? 'owned' : ''}">${i < level ? '✓ ' : ''}Level ${i + 1}: ${t}</li>`).join('')}</ul>
        ${price === undefined ? '<span class="tag ok">MAX LEVEL</span>'
          : `<button class="btn btn-gold btn-sm" ${S.coins < price ? 'disabled' : ''} onclick="buyUpgrade('${key}', event)">Level ${level + 1} · ${price} coins</button>`}
      </div>`;
    }).join('')}</div>`;
  Arena.mount(host.querySelector('#arena'), { ...S.upgrades }, focusUpgrade);
}

function focusUpgrade(key) {
  const card = document.querySelector(`[data-upgrade="${key}"]`);
  if (!card) return;
  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  card.classList.add('picked');
  setTimeout(() => card.classList.remove('picked'), 1600);
}

// ── Coach card ─────────────────────────────────────────────────────

const COACH_NAME = 'Coach Kernel';
const COACH_ART = `<svg viewBox="0 0 90 110" style="color:#fff">
  <ellipse cx="45" cy="26" rx="14" ry="15" fill="currentColor"/>
  <path d="M29 20 Q45 2 62 18 L70 20 L68 24 L30 24 Z" fill="currentColor" opacity=".75"/>
  <path d="M16 108 Q18 56 34 48 L45 66 L56 48 Q72 56 74 108 Z" fill="currentColor"/>
  <path d="M36 49 L45 76 L54 49" fill="none" stroke="#111827" stroke-width="2.5"/>
  <circle cx="45" cy="79" r="5" fill="#111827"/>
</svg>`;

// Your coach's card sits beside the starting five. It follows the coach upgrade; packs never drop it.
function coachSlot() {
  const level = upgradeLevel('coach');
  const tier = ['tier-rookie', 'tier-bench-player', 'tier-all-star', 'tier-hall-of-fame'][level];
  return `<div class="team-slot-panel">
    <div class="team-slot-pos">COACH</div>
    <div onclick="setTeamTab('upgrades')" style="cursor:pointer"><div class="card ${tier}">
      <div class="card-inner">
        <div class="card-ovr">L${level}</div>
        <div class="card-pos">HC</div>
        <div class="card-art"><div class="card-art-fallback" style="display:flex">${COACH_ART}</div></div>
        <div class="card-footer">
          <div class="card-name">${COACH_NAME}</div>
          <div class="card-rarity">${level ? 'Level ' + level : 'Not hired'}</div>
          <div class="card-stats">
            <span class="card-stat">TIME <span>+${10 * Math.min(level, 2)}s</span></span>
            <span class="card-stat">HINT <span>${level >= 3 ? 1 : 0}</span></span>
          </div>
        </div>
      </div>
    </div></div>
    <div class="team-slot-name">${level ? COACH_NAME : 'No coach yet'}</div>
    ${level >= PRICES.length ? '<span class="tag ok">MAX LEVEL</span>'
      : `<button class="btn btn-secondary btn-sm" onclick="setTeamTab('upgrades')">${level ? 'Upgrade' : 'Hire'} · ${PRICES[level]} coins</button>`}
  </div>`;
}

// ── Engine ─────────────────────────────────────────────────────────

const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// Lead (or deficit) after three quarters, from the first team's side.
function startMargin(mine, theirs) {
  return Math.round((mine - theirs) * SEASON.perRating + (Math.random() * 2 - 1) * SEASON.swing);
}

// Your games: being much stronger than the opponent counts for at most maxEdge rating points,
// so cards alone cannot carry you. Being weaker counts in full.
function myStartMargin(mine, theirs) {
  return startMargin(Math.min(mine, theirs + SEASON.maxEdge), theirs);
}

// A tied score goes to overtime: either side wins by a few points.
function settle(a, b) {
  if (a !== b) return [a, b];
  return Math.random() < 0.5 ? [a + randInt(2, 5), b] : [a, b + randInt(2, 5)];
}

function scoreFrom(margin) {
  const base = 76 + randInt(0, 10);
  return [base + Math.max(margin, 0), base + Math.max(-margin, 0)];
}

// A game between two computer teams.
function playOut(teams, i, j) {
  const margin = startMargin(teams[i].rating, teams[j].rating) + randInt(-6, 6);
  const [a, b] = scoreFrom(margin);
  const [sa, sb] = settle(a, b);
  return { a: i, b: j, sa, sb };
}

// Everyone plays everyone once (circle method).
function roundRobin(n) {
  const ids = Array.from({ length: n }, (_, i) => i), rounds = [];
  for (let r = 0; r < n - 1; r++) {
    rounds.push(Array.from({ length: n / 2 }, (_, k) => [ids[k], ids[n - 1 - k]]));
    ids.splice(1, 0, ids.pop());
  }
  return rounds;
}

function rivalTeam(name, target) {
  const players = POSITIONS.map(pos => {
    const at = NBA_PLAYERS.filter(p => p.pos === pos);
    const close = at.filter(p => Math.abs(p.ovr - target) <= 2);
    return close.length ? close[randInt(0, close.length - 1)] : at.reduce((a, b) => Math.abs(b.ovr - target) < Math.abs(a.ovr - target) ? b : a);
  });
  return { name, rating: Math.round(players.reduce((s, p) => s + p.ovr, 0) / players.length), players: players.map(p => p.name) };
}

function newSeason(division) {
  const names = shuffled(RIVALS), ratings = shuffled(DIVISIONS[division].ratings);
  const teams = [{ name: 'Your team' }, ...names.map((n, i) => rivalTeam(n, ratings[i]))];
  return { division, teams, rounds: shuffled(roundRobin(teams.length)), round: 0, stage: 'regular',
    rec: teams.map(() => ({ w: 0, l: 0, diff: 0 })), game: null, last: null, asked: [], outcome: null };
}

function standings(cur) {
  return cur.rec.map((r, i) => ({ i, ...r })).sort((a, b) => b.w - a.w || b.diff - a.diff || a.i - b.i);
}

function addResult(cur, g) {
  const win = g.sa > g.sb ? g.a : g.b, lose = win === g.a ? g.b : g.a, by = Math.abs(g.sa - g.sb);
  cur.rec[win].w++; cur.rec[win].diff += by;
  cur.rec[lose].l++; cur.rec[lose].diff -= by;
}

// Who you play next, or null when your season is over.
function nextOpponent(cur) {
  if (cur.stage === 'regular') {
    const [a, b] = cur.rounds[cur.round].find(p => p.includes(ME));
    return a === ME ? b : a;
  }
  if (cur.stage === 'semi') {
    const s = cur.seeds, pair = [[s[0], s[3]], [s[1], s[2]]].find(p => p.includes(ME));
    return pair[0] === ME ? pair[1] : pair[0];
  }
  return cur.stage === 'final' ? cur.finalOpp : null;
}

const autoGraded = q => ['mcq', 'bug', 'blank', 'order'].includes(q.type || 'mcq');
const finishedLessons = () => CHAPTERS.flatMap(ch => ch.lessons.filter(l => isLessonDone(AppState, l.id)));

// Clutch questions: ones you missed first, then others from finished lessons, avoiding repeats within a season.
function pickClutch(cur, n) {
  const missed = reviewIds().sort((a, b) => AppState.review[b].miss - AppState.review[a].miss)
    .filter(id => autoGraded(QUESTION_INDEX[id].q));
  const studied = shuffled(finishedLessons().flatMap(l => [...(l.practice || []), ...(l.quiz || [])]).filter(autoGraded).map(q => q.id));
  const all = [...new Set([...missed, ...studied])];
  const asked = new Set(cur.asked);
  const picked = [...all.filter(id => !asked.has(id)), ...shuffled(all.filter(id => asked.has(id)))].slice(0, n);
  cur.asked.push(...picked);
  return shuffled(picked);
}

// ── Playing ────────────────────────────────────────────────────────

let clutchTimer = null;
function stopClutchTimer() { clearInterval(clutchTimer); clutchTimer = null; }

function startSeason() {
  if (!finishedLessons().length) return;
  AppState.season.cur = newSeason(AppState.season.division);
  saveState(AppState);
  renderTeamPage();
}

function startGame() {
  const cur = AppState.season.cur;
  if (!cur || cur.game) { resumeGame(); return; }
  const opp = nextOpponent(cur);
  if (opp === null) return;
  const home = isHome(cur, opp);
  const [us, them] = scoreFrom(myStartMargin(gameRating(home), cur.teams[opp].rating));
  cur.game = { opp, home, us, them, qids: pickClutch(cur, SEASON.clutch), answers: [], open: false, hintUsed: false };
  saveState(AppState);
  renderGame();
}

// A question left open (reload, or leaving the screen) counts as wrong, so it cannot be re-rolled.
function resumeGame() {
  const cur = AppState.season.cur;
  if (!cur || !cur.game) return;
  stopClutchTimer();
  if (cur.game.open) scoreAnswer(false);
  renderGame();
}

function scoreAnswer(ok) {
  const g = AppState.season.cur.game;
  const q = QUESTION_INDEX[g.qids[g.answers.length]];
  g.open = false;
  g.answers.push(ok);
  if (ok) g.us += SEASON.points; else g.them += SEASON.points;
  if (q) recordReview(q.q, ok);
  saveState(AppState);
}

function scoreboardHtml(cur, g, label) {
  return `<div class="score-board">
    <div class="score-side"><div class="score-name">Your team</div><div class="score-pts" id="pts-us">${g.us}</div></div>
    <div class="score-mid">${label}</div>
    <div class="score-side"><div class="score-name">${cur.teams[g.opp].name}</div><div class="score-pts" id="pts-them">${g.them}</div></div>
  </div>`;
}

function gameShell(body, timed) {
  const v = document.getElementById('view-team');
  v.innerHTML = `
    <div class="topbar"><div class="topbar-title">${icon('dribbble', 22)} GAME DAY</div>
      <div class="topbar-actions">${timed ? '<div class="exam-timer" id="clutch-timer"></div>' : ''}<button class="btn btn-secondary btn-sm" onclick="leaveGame()">← Season</button></div></div>
    <div class="page-wrap"><div class="mcq-wrap">${body}</div></div>`;
  window.scrollTo(0, 0);
}

function leaveGame() {
  stopClutchTimer();
  const g = AppState.season.cur && AppState.season.cur.game;
  if (g && g.open) scoreAnswer(false);
  renderTeamPage();
}

// Between questions: the score and a button, so the clock only starts when you are ready.
function renderGame() {
  const cur = AppState.season.cur, g = cur.game;
  if (g.answers.length >= g.qids.length) { finishGame(); return; }
  const gap = g.us - g.them, left = g.qids.length - g.answers.length;
  gameShell(`${scoreboardHtml(cur, g, '4TH')}
    <div class="panel" style="text-align:center">
      <div class="clutch-line">${gap > 0 ? `You lead by ${gap}.` : gap < 0 ? `You trail by ${-gap}.` : 'All tied up.'}</div>
      <div class="season-note">${left} clutch question${left === 1 ? '' : 's'} left. Right: +${SEASON.points} for you. Wrong or too slow: +${SEASON.points} for them. ${clutchSeconds()} seconds each; leaving counts as wrong. Win with ${COINS.need} or more right to earn coins.</div>
      <button class="btn btn-gold btn-lg" style="margin-top:12px" onclick="showClutch()">Clutch question ${g.answers.length + 1}</button>
    </div>`);
}

function showClutch() {
  const cur = AppState.season.cur, g = cur && cur.game;
  if (!g || g.open || g.answers.length >= g.qids.length) return;
  const entry = QUESTION_INDEX[g.qids[g.answers.length]];
  if (!entry) { g.qids.splice(g.answers.length, 1); renderGame(); return; }   // question no longer exists
  const q = shuffleQuestion(entry.q), n = g.answers.length + 1, last = n === g.qids.length;
  const kind = KIND_LABEL[q.type || 'mcq'];
  const canHint = upgradeLevel('coach') >= 3 && !g.hintUsed && ['mcq', 'blank'].includes(q.type || 'mcq');
  gameShell(`${scoreboardHtml(cur, g, `${n}/${g.qids.length}`)}
    <div class="mcq-question">
      ${kind ? `<div class="step-check-label">${kind}</div>` : ''}
      <div class="mcq-q-text">${qBody(q)}</div>
      <div id="clutch-host"></div>
    </div>
    <div class="mcq-nav">${canHint ? '<button class="btn btn-secondary" id="clutch-hint">Coach: remove two wrong</button>' : ''}<button class="btn btn-primary" id="clutch-next" disabled onclick="renderGame()">${last ? 'Final score' : 'Next →'}</button></div>`, true);
  g.open = true;
  saveState(AppState);

  const done = ok => {
    if (!g.open) return;
    stopClutchTimer();
    scoreAnswer(ok);
    document.getElementById('clutch-hint')?.remove();
    const us = document.getElementById('pts-us'), them = document.getElementById('pts-them');
    if (us) us.textContent = g.us;
    if (them) them.textContent = g.them;
    const next = document.getElementById('clutch-next');
    if (next) next.disabled = false;
  };
  const host = document.getElementById('clutch-host');
  renderQuestion(host, q, done);

  const hint = document.getElementById('clutch-hint');
  if (hint) hint.addEventListener('click', () => {
    if (!g.open || g.hintUsed) return;
    g.hintUsed = true;
    saveState(AppState);
    hint.remove();
    // Hidden, not removed: the renderer finds the right answer by position. At least one wrong option stays.
    const wrong = shuffled([...host.querySelectorAll('.mcq-opt, .chip')].filter(b => +b.dataset.i !== q.ans));
    wrong.slice(0, Math.min(2, wrong.length - 1)).forEach(b => { b.disabled = true; b.classList.add('cut'); });
  });

  const endsAt = Date.now() + clutchSeconds() * 1000;
  const tick = () => {
    const el = document.getElementById('clutch-timer'), left = endsAt - Date.now();
    if (!el || !g.open) { stopClutchTimer(); return; }
    el.textContent = fmtClock(Math.ceil(left / 1000) * 1000);
    el.classList.toggle('low', left < 10000);
    if (left <= 0) {
      host.innerHTML = `<div class="mcq-fb w">Time's up. Correct answer: ${correctAnswerHtml(q)}<br>${q.exp || ''}</div>`;
      done(false);
    }
  };
  stopClutchTimer();
  clutchTimer = setInterval(tick, 250);
  tick();
}

// Applies the result, plays the rest of the round and moves the season on.
function finishGame() {
  stopClutchTimer();
  const S = AppState.season, cur = S.cur, g = cur.game;
  const [us, them] = settle(g.us, g.them);
  const won = us > them, overtime = g.us === g.them, right = g.answers.filter(Boolean).length;
  const mine = { a: ME, b: g.opp, sa: us, sb: them };
  const coins = coinsFor(won, right);
  let pack = null, promoted = false;
  S.coins += coins;

  cur.game = null;
  AppState.stats.gamesPlayed++;
  if (won) { AppState.stats.gamesWon++; addXP(AppState, SEASON.winXP); }

  if (cur.stage === 'regular') {
    addResult(cur, mine);
    cur.rounds[cur.round].filter(p => !p.includes(ME)).forEach(([a, b]) => addResult(cur, playOut(cur.teams, a, b)));
    cur.round++;
    if (cur.round === cur.rounds.length) {
      const table = standings(cur), place = table.findIndex(r => r.i === ME) + 1;
      if (place <= 4) { cur.stage = 'semi'; cur.seeds = table.slice(0, 4).map(r => r.i); }
      else { cur.stage = 'done'; cur.outcome = { place }; }
    }
  } else if (cur.stage === 'semi') {
    if (won) {
      const other = cur.seeds.filter(i => i !== ME && i !== g.opp);
      const semi = playOut(cur.teams, other[0], other[1]);
      cur.finalOpp = semi.sa > semi.sb ? semi.a : semi.b;
      cur.stage = 'final';
    } else { cur.stage = 'done'; cur.outcome = { semi: true }; }
  } else {
    cur.stage = 'done';
    cur.outcome = { champion: won, runnerUp: !won };
    if (won) {
      if (!S.cups[cur.division]) {
        S.cups[cur.division] = true;
        pack = DIVISIONS[cur.division].pack;
        givePack(AppState, pack, DIVISIONS[cur.division].name + ' Cup');
      }
      promoted = S.division > 1 && cur.division === S.division;
      if (promoted) S.division--;
    }
  }
  cur.last = { opp: g.opp, us, them };
  saveState(AppState);
  updateSidebar();
  updatePackBadge();

  gameShell(`<div class="final-screen" style="padding-top:8px">
      <div class="final-score">${us}–${them}</div>
      <div class="final-grade ${won ? 'A' : 'D'}">${cur.outcome && cur.outcome.champion ? 'CUP CHAMPIONS' : won ? 'WIN' : 'LOSS'}${overtime ? ' · OVERTIME' : ''}</div>
      <div class="exam-meta">vs ${cur.teams[mine.b].name} · ${right} of ${g.answers.length} clutch questions right${won ? ` · +${SEASON.winXP} XP` : ''}${coins ? ` · +${coins} coins` : ''}</div>
      ${won && !coins ? `<div class="exam-meta">Coins need ${COINS.need} or more right.</div>` : ''}
      ${promoted ? `<div class="exam-meta">You move up to ${DIVISIONS[S.division].name}.</div>` : ''}
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px">
        ${pack ? `<button class="btn btn-gold" data-pack-btn onclick="openPack(${AppState.packQueue.length - 1})">${icon('gift', 18)} Open your ${pack}</button>` : ''}
        <button class="btn btn-primary" onclick="renderTeamPage()">Back to season</button>
      </div>
    </div>`);
  if (won) celebrate();
}

// ── Season screen ──────────────────────────────────────────────────

function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || Math.floor(n % 100 / 10) === 1 ? 0 : n % 10]); }

function renderSeason(host) {
  stopClutchTimer();
  const S = AppState.season;
  let cur = S.cur;
  if (cur && cur.game && cur.game.open) scoreAnswer(false);
  const rules = `<ul class="exam-rules">
      <li><strong>7 games</strong>, then the top 4 play for the Cup.</li>
      <li>Ratings and luck decide three quarters. <strong>${SEASON.clutch} clutch questions</strong> decide the fourth.</li>
      <li>A stronger lineup helps, but only up to ${SEASON.maxEdge} rating points over your opponent.</li>
      <li>Questions you missed come up first, then others from your finished lessons.</li>
      <li>Win the Cup to move up a division. The first Cup in each division earns a pack.</li>
      <li>Wins with ${COINS.need} or more right earn coins for your coach, training facility and stadium.</li>
    </ul>`;

  if (!finishedLessons().length) {
    host.innerHTML = `<div class="panel">${rules}<div class="season-note" style="margin-top:14px">Finish one lesson to unlock the season.</div>
      <button class="btn btn-primary" onclick="navigate('learn')">Go to lessons</button></div>`;
    return;
  }
  if (!cur) {
    host.innerHTML = `<div class="panel"><div class="panel-title">${DIVISIONS[S.division].name}</div>${rules}
      <button class="btn btn-gold btn-lg" style="margin-top:16px" onclick="startSeason()">Start season</button></div>`;
    return;
  }

  const mine = gameRating(false);   // lineup plus training
  const place = standings(cur).findIndex(r => r.i === ME) + 1;
  let card;
  if (cur.stage === 'done') {
    const o = cur.outcome;
    card = `<div class="panel" style="text-align:center">
      <div class="clutch-line">${o.champion ? 'You won the Cup!' : o.runnerUp ? 'You lost the Cup final.' : o.semi ? 'Out in the Cup semifinal.' : `You finished ${ordinal(o.place)}. The top 4 make the Cup.`}</div>
      <button class="btn btn-gold btn-lg" style="margin-top:12px" onclick="startSeason()">New season in ${DIVISIONS[S.division].name}</button></div>`;
  } else {
    const oppIndex = cur.game ? cur.game.opp : nextOpponent(cur), opp = cur.teams[oppIndex];
    const home = cur.game ? !!cur.game.home : isHome(cur, oppIndex), rating = gameRating(home);
    const parts = [`${teamOVR(AppState.team)} lineup`];
    if (upgradeLevel('training')) parts.push(`+${upgradeLevel('training')} training`);
    if (home && upgradeLevel('stadium')) parts.push(`+${upgradeLevel('stadium')} stadium`);
    const note = (parts.length > 1 ? parts.join(' ') : '') + (rating - opp.rating > SEASON.maxEdge ? `${parts.length > 1 ? ' · ' : ''}Your edge counts as +${SEASON.maxEdge}` : '');
    const title = cur.stage === 'regular' ? `Game ${cur.round + 1} of ${cur.rounds.length}` : cur.stage === 'semi' ? 'Cup semifinal' : 'Cup final';
    card = `<div class="panel">
      <div class="panel-title">${title} <span class="tag">${home ? 'Home' : 'Away'}</span></div>
      <div class="matchup">
        <div class="matchup-side"><div class="ovr-badge">${rating}</div><div class="score-name">Your team</div></div>
        <div class="score-mid">VS</div>
        <div class="matchup-side"><div class="ovr-badge">${opp.rating}</div><div class="score-name">${opp.name}</div></div>
      </div>
      ${note ? `<div class="season-note matchup-players">${note}</div>` : ''}
      <div class="season-note matchup-players">${opp.players.join(' · ')}</div>
      <button class="btn btn-gold btn-lg" onclick="${cur.game ? 'resumeGame()' : 'startGame()'}">${cur.game ? 'Resume game' : 'Play game'}</button>
    </div>`;
  }

  host.innerHTML = `
    <div class="season-head"><strong>${DIVISIONS[cur.division].name}</strong> · ${cur.rec[ME].w}–${cur.rec[ME].l} · ${ordinal(place)} of ${cur.teams.length} · ${S.coins} coins</div>
    ${card}
    ${cur.last ? `<div class="season-head">Last game: ${cur.last.us > cur.last.them ? 'won' : 'lost'} ${cur.last.us}–${cur.last.them} vs ${cur.teams[cur.last.opp].name}</div>` : ''}
    <div class="panel" style="margin-top:16px"><div class="panel-title">Standings</div>
      <table class="standings">
        <thead><tr><th>#</th><th>Team</th><th>Rating</th><th>W</th><th>L</th><th>+/-</th></tr></thead>
        <tbody>${standings(cur).map((r, n) => `<tr class="${r.i === ME ? 'me' : ''}${n === 3 ? ' cut' : ''}">
          <td>${n + 1}</td><td>${cur.teams[r.i].name}</td><td>${r.i === ME ? mine : cur.teams[r.i].rating}</td><td>${r.w}</td><td>${r.l}</td><td>${r.diff > 0 ? '+' : ''}${r.diff}</td></tr>`).join('')}</tbody>
      </table>
      <div class="season-note" style="margin:10px 0 0">The top 4 (above the line) make the Cup.</div>
    </div>`;
}
