// CMPT201 LAB — Season mode: 8 teams, 7 games, then the top 4 play for the Cup.
// Ratings and luck decide the first three quarters. Three timed "clutch" questions decide the fourth,
// so good cards help but you cannot win without knowing the material.
// AppState.season = { division, cups: { [division]: true once its pack is paid }, cur: season in progress or null,
//                     coins, parts: { [partId]: true } (bought stadium and training parts, kept across seasons),
//                     upgrades: the old level numbers, refunded once on load }

const SEASON = { clutch: 3, points: 4, seconds: 60, swing: 14, perRating: 0.8, maxEdge: 10, winXP: 25 };
const DIVISIONS = {
  3: { name: 'Division 3', ratings: [62, 63, 65, 66, 68, 70, 72], pack: 'Silver Pack' },
  2: { name: 'Division 2', ratings: [74, 75, 76, 78, 79, 80, 82], pack: 'Gold Pack' },
  1: { name: 'Division 1', ratings: [83, 84, 86, 87, 88, 90, 92], pack: 'Gold Pack' },
};
const RIVALS = ['Kernel Kings', 'Fork Hawks', 'Mutex Magic', 'Socket Rockets', 'Pipe Pistons', 'Paging Bulls', 'Zombie Nets'];
const ME = 0;   // your index in the league

// Coins come only from wins with at least COINS.need clutch answers right.
const COINS = { win: 100, need: 2 };
// The stadium and the training centre are built one part at a time. A part with `needs` unlocks after that one.
const PARTS = {
  stadium: [
    { id: 'ribbon', name: 'LED ribbon boards', price: 150, coins: 10, desc: 'Screens wrap every stand and flash on each basket.' },
    { id: 'tunnel', name: 'Player tunnel with smoke', price: 300, coins: 10, desc: 'Smoke, fire jets and your players running out.' },
    { id: 'jumbotron', name: 'Jumbotron', price: 300, home: 1, desc: 'A four-sided screen hanging over centre court.' },
    { id: 'deck', name: 'New upper deck', price: 600, home: 1, desc: 'A second tier of fans, banners and a full arena roof.' },
    { id: 'suites', name: 'Luxury suites', price: 900, coins: 20, desc: 'Glass boxes with sofas, TVs and VIP guests.' },
    { id: 'lights', name: 'Light show', price: 900, home: 1, desc: 'Moving beams, lasers, phone lights and confetti.' },
    { id: 'floor', name: 'Signature hardwood floor', price: 800, coins: 5, desc: 'Parquet squares, deep red lanes and a gold centre logo.' },
    { id: 'courtside', name: 'Courtside seats', price: 1200, coins: 10, needs: 'floor', desc: 'Two rows of leather chairs right on the sideline.' },
    { id: 'concourse', name: 'Food concourse', price: 1400, coins: 10, needs: 'deck', desc: 'Burger, popcorn and drink stands with queues of fans.' },
    { id: 'store', name: 'Team store', price: 1200, coins: 10, needs: 'concourse', desc: 'Jerseys, caps and balls, with your two stars on display.' },
    { id: 'broadcast', name: 'Broadcast booth and cameras', price: 1800, coins: 15, needs: 'jumbotron', desc: 'Commentators, a camera crane and a camera flying on cables.' },
    { id: 'plaza', name: 'Entrance plaza', price: 3000, coins: 20, needs: 'suites', desc: 'The arena from outside: queues, search lights and a bronze player.' },
  ],
  training: [
    { id: 'weights', name: 'Weight room', price: 150, rating: 1, desc: 'Squat rack, bench, deadlifts and dumbbells, with spotters.' },
    { id: 'machine', name: 'Shooting machine', price: 300, rating: 1, desc: 'Feeds your shooters and counts every make.' },
    { id: 'ice', name: 'Ice baths', price: 300, xp: 10, desc: 'Cold plunge, compression boots and a therapist timing it.' },
    { id: 'film', name: 'Film room', price: 600, seconds: 3, desc: 'The squad studies plays on a big screen.' },
    { id: 'court2', name: 'Second court', price: 900, rating: 1, desc: 'A whole new court for full scrimmages.' },
    { id: 'lab', name: 'Sports science lab', price: 1200, xp: 10, desc: 'Motion capture, jump tests and live body data.' },
    { id: 'locker', name: 'Locker room', price: 800, xp: 5, desc: 'Your own lockers, benches and a plan for the day.' },
    { id: 'physio', name: 'Physio clinic', price: 1200, xp: 10, needs: 'locker', desc: 'Treatment tables, ankle taping and stretching.' },
    { id: 'nutrition', name: 'Nutrition kitchen', price: 1400, xp: 10, needs: 'locker', desc: 'A chef, a game day menu and tables to eat at.' },
    { id: 'track', name: 'Sprint track', price: 1600, rating: 1, needs: 'weights', desc: 'Timed sprints and sled pushes.' },
    { id: 'hydro', name: 'Hydrotherapy pool', price: 2000, xp: 15, needs: 'ice', desc: 'A warm pool with an underwater treadmill.' },
    { id: 'analytics', name: 'Analytics room', price: 2400, seconds: 4, needs: 'film', desc: 'Shot charts and player load on the big screens.' },
  ],
};
const BUILDINGS = { stadium: { name: 'Stadium', icon: 'house' }, training: { name: 'Training centre', icon: 'dribbble' } };
const ALL_PARTS = Object.values(PARTS).flat();
const partById = id => ALL_PARTS.find(p => p.id === id);
const ownsPart = id => !!AppState.season.parts[id];
// The part that has to be built first, if it is still missing.
const partLock = p => p.needs && !ownsPart(p.needs) ? partById(p.needs) : null;
const partSum = key => ALL_PARTS.reduce((n, p) => n + (ownsPart(p.id) ? p[key] || 0 : 0), 0);
const winXP = () => SEASON.winXP + partSum('xp');
const winCoins = () => COINS.win + partSum('coins');
const perkText = p => p.coins ? `+${p.coins} coins per win` : p.home ? `+${p.home} rating at home` : p.rating ? `+${p.rating} team rating`
  : p.xp ? `+${p.xp} XP per win` : `+${p.seconds} seconds on clutch questions`;

// Upgrades used to be bought as levels. Give those coins back once.
function refundLevelUpgrades(state) {
  const old = state.season?.upgrades;
  if (!old) return state;
  for (const key of ['training', 'stadium']) {
    const level = Math.min(old[key] || 0, 5);
    if (!level) continue;
    const back = [150, 450, 1050, 1950, 3150][level - 1];
    state.season.coins += back;
    state.season.refunded = (state.season.refunded || 0) + back;
    old[key] = 0;
  }
  return state;
}

// ── Upgrades ───────────────────────────────────────────────────────

const clutchSeconds = () => SEASON.seconds + currentCoach().seconds + partSum('seconds');
const gameRating = home => teamOVR(AppState.team) + currentCoach().rating + partSum('rating') + (home ? partSum('home') : 0);
const coinsFor = (won, right) => won && right >= COINS.need ? winCoins() : 0;

// Regular season: you host 4 of the 7 games. In the Cup the higher seed hosts.
function isHome(cur, opp) {
  return cur.stage === 'regular' ? cur.round % 2 === 0 : cur.seeds.indexOf(ME) < cur.seeds.indexOf(opp);
}

let partPicked = null;   // the part shown up close on the Upgrades tab
let partBought = null;   // the part to build in front of you on the next render

function buyPart(id, e) {
  if (e && e.detail > 1) return;   // a double click buys one part, not two
  const S = AppState.season, part = partById(id);
  if (!part || ownsPart(id) || partLock(part) || S.coins < part.price) return;
  S.coins -= part.price;
  S.parts[id] = true;
  delete S.refunded;
  saveState(AppState);
  partPicked = partBought = id;
  renderTeamPage();
  showXPPopup(0, `✓ ${part.name} built. ${perkText(part)}.`);
}

function renderUpgrades(host) {
  const S = AppState.season, built = ALL_PARTS.filter(p => ownsPart(p.id)).length;
  const next = ALL_PARTS.filter(p => !ownsPart(p.id) && !partLock(p)).sort((a, b) => a.price - b.price)[0];
  const stats = [['Home edge', '+' + (partSum('rating') + partSum('home'))], ['Away edge', '+' + partSum('rating')],
    ['Win pays', winCoins() + ' coins'], ['Win XP', winXP()], ['Clutch clock', (SEASON.seconds + currentCoach().seconds + partSum('seconds')) + 's']];
  host.innerHTML = `
    <div class="season-head"><strong>${S.coins} coins</strong> · ${built} of ${ALL_PARTS.length} parts built${
      next ? ` · ${S.coins >= next.price ? `you can buy the ${next.name} now` : `${next.price - S.coins} more for the ${next.name}`}` : ' · everything is built'}</div>
    ${S.refunded ? `<div class="season-note"><strong>Upgrades are now single parts.</strong> The ${S.refunded} coins you spent on levels are back in your balance.</div>` : ''}
    <ul class="part-stats">${stats.map(([what, value]) => `<li><b>${value}</b><small>${what}</small></li>`).join('')}</ul>
    <div class="season-note">Win a season game with at least ${COINS.need} of ${SEASON.clutch} clutch questions right to earn coins. Parts are permanent. Some unlock after another part is built, and your edge still stops at ${SEASON.maxEdge} rating points.</div>
    <div class="panel"><div class="panel-title">${icon('coins', 20)} More ways to earn coins</div>
      <ul class="coin-ways">${COIN_WAYS.map(([what, pays, limit]) => `<li><span>${what}</span><b>${pays}</b><small>${limit}</small></li>`).join('')}</ul></div>
    <div class="arena" id="arena">Loading your arena…</div>
    <div class="season-note">Tap a ＋ tag, or anything you already own, to see it up close. Drag to turn.</div>
    ${Object.entries(PARTS).map(([key, list]) => `
      <div class="panel part-shop" data-building="${key}">
        <div class="panel-title">${icon(BUILDINGS[key].icon, 20)} ${BUILDINGS[key].name} <span class="tag">${list.filter(p => ownsPart(p.id)).length} / ${list.length}</span></div>
        <div class="part-grid">${list.map(p => `
          <div class="part-tile${ownsPart(p.id) ? ' owned' : ''}${partPicked === p.id ? ' picked' : ''}" data-part="${p.id}">
            <button type="button" class="part-look" onclick="viewPart('${p.id}', true)"><b>${p.name}</b><span>${perkText(p)}</span><small>${p.desc}</small></button>
            ${ownsPart(p.id) ? '<span class="tag ok">✓ BUILT</span>'
              : partLock(p) ? `<span class="part-lock">🔒 Build ${partLock(p).name} first · ${p.price} coins</span>`
              : `<button type="button" class="btn btn-gold btn-sm" ${S.coins < p.price ? 'disabled' : ''} onclick="buyPart('${p.id}', event)">${p.price} coins</button>`}
          </div>`).join('')}</div>
      </div>`).join('')}`;
  const card = document.createElement('div');
  card.className = 'part-card';
  card.hidden = true;
  const fresh = partBought;
  partBought = null;
  fillPartCard(card, partPicked);
  Arena.mount(host.querySelector('#arena'), { coach: coachArenaLevel(), owned: { ...S.parts }, selected: partPicked, fresh },
    { pick: pickInArena, card },
    { five: AppState.team, coach: currentCoach().name, rival: S.cur && nextOpponent(S.cur) != null ? S.cur.teams[nextOpponent(S.cur)].name : '' });
}

function fillPartCard(card, id) {
  const p = id && partById(id);
  card.hidden = !p;
  if (!p) return;
  const coins = AppState.season.coins, owned = ownsPart(id);
  card.innerHTML = `
    <button type="button" class="part-card-close" aria-label="Back to the whole view" onclick="viewPart(null)">✕</button>
    <span class="tag${owned ? ' ok' : ''}">${owned ? '✓ BUILT' : 'PREVIEW'}</span>
    <b>${p.name}</b><span>${perkText(p)}</span>
    ${owned ? '' : partLock(p) ? `<small>🔒 Build ${partLock(p).name} first · ${p.price} coins</small>`
      : coins >= p.price ? `<button type="button" class="btn btn-gold btn-sm" onclick="buyPart('${id}', event)">Buy · ${p.price} coins</button>`
      : `<small>${p.price} coins · you need ${p.price - coins} more</small>`}`;
}

// Flies the camera to a part (a part you do not own yet is shown as a preview). null goes back.
function viewPart(id, scroll) {
  partPicked = id;
  document.querySelectorAll('.part-tile').forEach(t => t.classList.toggle('picked', t.dataset.part === id));
  const card = document.querySelector('.part-card'), arena = document.getElementById('arena');
  if (card) fillPartCard(card, id);
  Arena.select(id);
  if (scroll && arena) arena.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// The coach's corner of the arena grows with the rarity of the coach you use.
const coachArenaLevel = () => ({ 'Rookie': 0, 'Starter': 1, 'All-Star': 2, 'Superstar': 3, 'Hall of Fame': 3 })[currentCoach().rarity];

function pickInArena(zone) {
  if (zone === 'coach') { setTeamTab('lineup'); showCoaches(); return; }
  viewPart(zone.startsWith('part:') ? zone.slice(5) : null);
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

// Clutch questions: at most one you missed before (once a season), the rest new exam questions from finished lessons.
function pickClutch(cur, n) {
  const asked = new Set(cur.asked);
  const missed = reviewIds().sort((a, b) => AppState.review[b].miss - AppState.review[a].miss)
    .filter(id => autoGraded(QUESTION_INDEX[id].q) && !asked.has(id)).slice(0, 1);
  const picked = [...missed, ...pickExam(finishedLessons(), n - missed.length).map(q => q.id)];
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
  cur.game = { opp, home, us, them, qids: pickClutch(cur, SEASON.clutch), answers: [], open: false, hints: 0 };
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
  const q = questionEntry(g.qids[g.answers.length]);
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
  const entry = questionEntry(g.qids[g.answers.length]);
  if (!entry) { g.qids.splice(g.answers.length, 1); renderGame(); return; }   // question no longer exists
  const q = shuffleQuestion(entry.q), n = g.answers.length + 1, last = n === g.qids.length;
  const kind = KIND_LABEL[q.type || 'mcq'];
  const canHint = (g.hints || 0) < currentCoach().hints && ['mcq', 'blank'].includes(q.type || 'mcq');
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
    if (!g.open || (g.hints || 0) >= currentCoach().hints) return;
    g.hints = (g.hints || 0) + 1;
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
  touchStreak(AppState);
  AppState.stats.gamesPlayed++;
  if (won) { AppState.stats.gamesWon++; addXP(AppState, winXP()); }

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
      <div class="exam-meta">vs ${cur.teams[mine.b].name} · ${right} of ${g.answers.length} clutch questions right${won ? ` · +${winXP()} XP` : ''}${coins ? ` · +${coins} coins` : ''}</div>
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
      <li>Wins with ${COINS.need} or more right earn coins to build up your stadium and training centre.</li>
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
    if (partSum('rating')) parts.push(`+${partSum('rating')} training`);
    if (home && partSum('home')) parts.push(`+${partSum('home')} stadium`);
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
