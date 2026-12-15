// FULL COURT — Main App, Dashboard, Navigation, Team

// Global app state
let AppState;

// ── INIT ──────────────────────────────────────────────────────────

function initApp() {
  AppState = loadState();
  if (!AppState.team) {
    AppState.team = genStarterTeam();
    saveState(AppState);
  }
  if (awardTopicPacks().length) saveState(AppState);   // topics finished before packs were awarded
  document.documentElement.classList.toggle('menu-off', localStorage.getItem('fc_menu') === 'off');
  buildLayout();
  applyTheme();
  navigate('dashboard');
  updateSidebar();
  updatePackBadge();
}

// ── LAYOUT ───────────────────────────────────────────────────────

const menuSvg = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const MENU_ICON = { hide: menuSvg('M11 7l-5 5 5 5M18 7l-5 5 5 5'), show: menuSvg('M4 6h16M4 12h16M4 18h16'), down: menuSvg('M6 9l6 6 6-6') };

// Hides or brings back the menu (side bar, or the tab bar on a phone), and remembers the choice.
function setMenu(open) {
  document.documentElement.classList.toggle('menu-off', !open);
  localStorage.setItem('fc_menu', open ? 'on' : 'off');
  setTimeout(() => {   // once the menu has finished sliding
    document.getElementById(open ? 'menuHide' : 'menuShow')?.focus({ preventScroll: true, focusVisible: false });
    window.dispatchEvent(new Event('resize'));   // 3D scenes re-measure
  }, 300);
}

function buildLayout() {
  document.getElementById('app').innerHTML = `
    <aside class="sidebar">
      <div class="sidebar-logo">
        <div class="logo-words">
          <div class="logo-text">CMPT201 LAB</div>
          <div class="logo-sub">STUDY GAME</div>
        </div>
        <button class="theme-toggle menu-hide" id="menuHide" onclick="setMenu(false)" title="Hide menu" aria-label="Hide menu">${MENU_ICON.hide}</button>
        <button class="theme-toggle" id="themeToggle" onclick="toggleTheme()" title="Toggle light/dark" aria-label="Toggle light/dark theme">${icon('moon',18)}</button>
      </div>
      <nav class="sidebar-nav">
        <div class="nav-section-label">Arena</div>
        ${navItem('dashboard','Home','dashboard','house')}
        <div class="nav-section-label">Training</div>
        ${navItem('learn','Learn','learn','book-open')}
        ${navItem('labs','Labs','labs','cpu')}
        ${navItem('playoffs','Playoffs','playoffs','trophy')}
        ${navItem('drills','Daily Drills','drills','target','Drills')}
                <div class="nav-item nav-phone" id="nav-games" onclick="navigate('drills')"><span class="nav-ico">${icon('target',22)}</span><span class="nav-short">Games</span></div>
        <div class="nav-section-label">Roster</div>
        ${navItem('team','My Team','team','users','Team')}
        ${navItem('collection','Collection','collection','layers','Cards')}
        <div class="nav-item" id="nav-packs" onclick="openPacksIfAny()" style="cursor:pointer">
          <span class="nav-ico">${icon('gift',22)}</span><span class="nav-lbl">Open Packs</span>
          <span class="nav-badge" id="packBadge" style="display:none">0</span>
        </div>
        <div class="nav-item nav-phone" onclick="setMenu(false)"><span class="nav-ico">${MENU_ICON.down}</span><span class="nav-short">Hide</span></div>
      </nav>
      <div class="sidebar-footer">
        <div class="sidebar-player-name" id="sb-name">Rookie</div>
        <div class="sidebar-rank" id="sb-rank">Rookie</div>
        <div class="sidebar-xp-label" id="sb-xp">0 XP</div>
        <div class="sidebar-xp-bar"><div class="sidebar-xp-fill" id="sb-xpfill" style="width:0%"></div></div>
      </div>
    </aside>
    <button type="button" class="menu-show" id="menuShow" onclick="setMenu(true)" title="Show menu" aria-label="Show menu">${MENU_ICON.show}</button>
    <main class="main">
      <div class="hub-switch" data-hub="games">
        <button class="btn btn-secondary btn-sm" data-view="drills" onclick="navigate('drills')">Daily drills</button>
        <button class="btn btn-secondary btn-sm" data-view="playoffs" onclick="navigate('playoffs')">Playoffs</button>
      </div>
      <div class="hub-switch" data-hub="team">
        <button class="btn btn-secondary btn-sm" data-view="team" onclick="navigate('team')">My team</button>
        <button class="btn btn-secondary btn-sm" data-view="collection" onclick="navigate('collection')">Cards</button>
      </div>
      <div id="view-dashboard" class="view active"></div>
      <div id="view-learn"     class="view"></div>
      <div id="view-labs"      class="view"></div>
      <div id="view-playoffs"  class="view"></div>
      <div id="view-drills"    class="view"></div>
      <div id="view-lab3d"     class="view"></div>
      <div id="view-team"      class="view"></div>
      <div id="view-collection" class="view"></div>
    </main>`;
  renderDashboard();
}

function navItem(viewId, label, action, ico, short) {
  return `<div class="nav-item" id="nav-${viewId}" onclick="navigate('${action}')">
    <span class="nav-ico">${icon(ico,22)}</span><span class="nav-lbl">${label}</span><span class="nav-short">${short || label}</span>
  </div>`;
}

// Light is the default theme; dark is applied only when chosen.
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggle');
  if (btn) btn.innerHTML = theme === 'dark' ? icon('sun',18) : icon('moon',18);
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  setTheme(next);
  try { localStorage.setItem('fc_theme', next); } catch(e) {}
}

// The dark-mode lamp works like the iPhone flashlight: drag up or down for brightness,
// sideways for how wide the beam is. The light follows your finger on a spring.
const LAMP_MAX = 2.5, BEAM_MIN = .45, BEAM_MAX = 1.6, HALF = 52;   // HALF: beam half angle at width 1
let lamp = 1, beam = 1;                              // what you asked for
const shown = { lamp: 1, beam: 1, vl: 0, vb: 0 };    // what is on screen right now, and how fast it is moving
let springFrame = 0, springTime = 0;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

function setLamp(level, width = beam) {
  lamp = clamp(level, 0, LAMP_MAX);
  beam = clamp(width, BEAM_MIN, BEAM_MAX);
  try { localStorage.setItem('fc_lamp', lamp); localStorage.setItem('fc_beam', beam); } catch(e) {}
  if (calm()) { Object.assign(shown, { lamp, beam, vl: 0, vb: 0 }); paintLamp(); }
  else if (!springFrame) { springTime = performance.now(); springFrame = requestAnimationFrame(springLamp); }
}

function springLamp(now) {
  // fixed small steps, so it feels the same on a 60Hz and a 120Hz screen
  let steps = clamp(Math.round((now - springTime) / 8.33), 1, 8), moving = false;
  springTime = now;
  while (steps--) for (const [key, speed, goal] of [['lamp', 'vl', lamp], ['beam', 'vb', beam]]) {
    shown[speed] = (shown[speed] + (goal - shown[key]) * .045) * .72;
    shown[key] += shown[speed];
  }
  for (const [key, speed, goal] of [['lamp', 'vl', lamp], ['beam', 'vb', beam]]) {
    if (Math.abs(goal - shown[key]) > .002 || Math.abs(shown[speed]) > .001) moving = true;
    else { shown[key] = goal; shown[speed] = 0; }
  }
  paintLamp();
  springFrame = moving ? requestAnimationFrame(springLamp) : 0;
}

function paintLamp() {
  const css = document.documentElement.style;
  css.setProperty('--lamp', Math.max(0, shown.lamp));
  css.setProperty('--beam', shown.beam);
  drawTorch();
}

// The picture in the panel: the page's lamp and its beam, controlled like the iPhone flashlight.
// A longer beam is brighter, a fatter one is wider.
function drawTorch() {
  const pad = document.getElementById('lampPad');
  if (!pad) return;
  const power = clamp(shown.lamp / LAMP_MAX, 0, 1), spread = clamp((shown.beam - BEAM_MIN) / (BEAM_MAX - BEAM_MIN), 0, 1);
  const reach = 58 + 96 * power, angle = (9 + 48 * spread) * Math.PI / 180;
  const at = (r, a) => `${(110 + r * Math.sin(a)).toFixed(1)} ${(210 - r * Math.cos(a)).toFixed(1)}`;
  const arc = r => `M${at(r, -angle)} A${r} ${r} 0 0 1 ${at(r, angle)}`;
  const set = (sel, attrs) => pad.querySelectorAll(sel).forEach(el => Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)));
  set('.cone', { d: `M97 210 L${at(reach, -angle)} A${reach} ${reach} 0 0 1 ${at(reach, angle)} L123 210 Z` });
  set('.arc', { d: arc(reach) });
  set('.dots', { d: arc(reach + 9) });
  set('.sun', { transform: `translate(${at(reach, angle + 11 / reach)})` });
  set('#beamFade', { r: reach });
  set('.light', { opacity: power ? .25 + .75 * power : 0 });
  pad.querySelector('.bulb').style.fill = power ? '#FFE3A6' : '#4A4239';
  pad.querySelector('.read').textContent = power ? `Brightness ${Math.round(power * 100)}% · Width ${Math.round(spread * 100)}%` : 'Lamp off · tap it to switch on';
  pad.setAttribute('aria-label', `Lamp: brightness ${Math.round(power * 100)}%, width ${Math.round(spread * 100)}%. Arrow keys adjust.`);
}

function toggleLampPanel(open) {
  const pad = document.getElementById('lampPad'), btn = document.getElementById('lampBtn');
  const show = open === undefined ? !pad.classList.contains('open') : open;
  pad.classList.toggle('open', show);
  btn.setAttribute('aria-expanded', show);
}

function initLamp() {
  const pad = document.getElementById('lampPad'), btn = document.getElementById('lampBtn');
  let from = null;   // where the finger went down, and the settings then
  let onTorch = false, lastLevel = 1;   // a tap on the torch switches the light off and on
  const fromMiddle = x => { const r = pad.getBoundingClientRect(); return Math.abs(x - r.left - r.width / 2); };
  // past either end the panel stretches a little and springs back, like iOS
  const stretch = over => { const s = calm() ? 0 : .07 * over / (1 + Math.abs(over)); pad.style.setProperty('--sy', 1 + Math.abs(s)); pad.style.setProperty('--sx', 1 - Math.abs(s) / 2); };
  const letGo = () => { from = null; pad.classList.remove('dragging'); pad.style.removeProperty('--sx'); pad.style.removeProperty('--sy'); };
  pad.addEventListener('pointerdown', e => {
    pad.setPointerCapture(e.pointerId);
    pad.classList.add('dragging');
    from = { x: e.clientX, y: e.clientY, out: fromMiddle(e.clientX), lamp, beam, moved: false };
    onTorch = !!e.target.closest('.torch-hit');
  });
  pad.addEventListener('pointermove', e => {
    if (!from || !pad.hasPointerCapture(e.pointerId)) return;
    if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5) from.moved = true;
    if (!from.moved) return;
    const level = from.lamp + (e.clientY - from.y) / 130 * LAMP_MAX;   // pull the beam down = brighter
    setLamp(level, from.beam + (fromMiddle(e.clientX) - from.out) / 90);
    stretch(level - lamp);
  });
  pad.addEventListener('pointerup', () => {
    if (from && !from.moved && onTorch) {
      if (lamp > 0) lastLevel = lamp;
      setLamp(lamp > 0 ? 0 : lastLevel);
    }
    letGo();
  });
  pad.addEventListener('pointercancel', letGo);
  pad.addEventListener('keydown', e => {
    const to = { ArrowUp: [lamp + .25, beam], ArrowDown: [lamp - .25, beam], ArrowRight: [lamp, beam + .15], ArrowLeft: [lamp, beam - .15] }[e.key];
    if (to) { e.preventDefault(); setLamp(...to); }
  });
  // on a computer, the mouse wheel or trackpad works too
  pad.addEventListener('wheel', e => { e.preventDefault(); setLamp(lamp - e.deltaY * .005, beam + e.deltaX * .003); }, { passive: false });
  btn.addEventListener('click', () => toggleLampPanel());
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.lamp-ctl')) toggleLampPanel(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleLampPanel(false); });
  const saved = (key, otherwise) => { try { const v = parseFloat(localStorage.getItem(key)); return isNaN(v) ? otherwise : v; } catch(e) { return otherwise; } };
  lamp = shown.lamp = clamp(saved('fc_lamp', 1), 0, LAMP_MAX);
  beam = shown.beam = clamp(saved('fc_beam', 1), BEAM_MIN, BEAM_MAX);
  paintLamp();
}

function applyTheme() {
  initLamp();
  let saved = 'light';
  try { saved = localStorage.getItem('fc_theme') || 'light'; } catch(e) {}
  setTheme(saved === 'dark' ? 'dark' : 'light');
}

function navigate(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const vEl = document.getElementById('view-' + view);
  const nEl = document.getElementById('nav-' + view);
  if (vEl) vEl.classList.add('active');
  if (nEl) nEl.classList.add('active');
  if (view === 'dashboard')   renderDashboard();
  if (view === 'team')        renderTeamPage();
  if (view === 'collection')  renderCollection();
  if (view === 'playoffs')    renderPlayoffs();
  if (view === 'drills')      renderDrills();
  if (view === 'learn')       showLearnView();
  if (view === 'labs')        Labs.show();
  if (view === 'lab3d')       Lab.show();
  window.scrollTo(0,0);
}

function updateSidebar() {
  const p = AppState.player;
  const fill = Math.round(p.xp / p.xpToNext * 100);
  document.getElementById('sb-name').textContent  = p.name;
  document.getElementById('sb-rank').textContent  = p.rank;
  document.getElementById('sb-xp').textContent    = p.xp + ' / ' + p.xpToNext + ' XP';
  document.getElementById('sb-xpfill').style.width = Math.min(fill,100) + '%';
}

function openPacksIfAny() {
  if (!AppState.packQueue.length) {
    showXPPopup(0, 'No packs yet. Clear a daily drill or win a playoff round to earn one.');
    return;
  }
  openPack(0);
}

// ── XP POPUP ──────────────────────────────────────────────────────

function showXPPopup(amount, msg) {
  const existing = document.getElementById('xpPopup');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.id = 'xpPopup';
  el.className = 'xp-popup';
  el.innerHTML = amount
    ? `<span class="xp-num">+${amount}</span><span style="font-size:12px;color:var(--dim)">XP EARNED</span>`
    : `<span style="font-size:13px;color:var(--gold)">${msg || ''}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function rarityColor(r) {
  return 'var(--' + tierSlug(r) + ')';
}

// ── TEAM PAGE ──────────────────────────────────────────────────────

let selectedSlotIdx = null;
let teamTab = 'lineup';      // 'lineup' | 'season' | 'upgrades'

function setTeamTab(tab) {
  teamTab = tab;
  selectedSlotIdx = null;
  partPicked = null;   // Upgrades opens on the whole arena, not the last close-up
  renderTeamPage();
}

function renderTeamPage() {
  selectedSlotIdx = null;
  const tabs = {
    lineup:   { label: 'Lineup',   title: 'My team', sub: 'Upgrade your starting five with collected cards',  render: renderLineup },
    season:   { label: 'Season',   title: 'Season',            sub: 'Win games with your starting five and what you know', render: renderSeason },
    upgrades: { label: 'Upgrades', title: 'Upgrades',          sub: 'Spend the coins you earn from studying and winning',        render: renderUpgrades },
  };
  const tab = tabs[teamTab];
  document.getElementById('view-team').innerHTML = `
    <div class="topbar">
      <div class="topbar-title">MY TEAM</div>
    </div>
    <div class="page-wrap">
      <div class="page-hdr">
        <h2>${tab.title}</h2>
        <p>${tab.sub}</p>
      </div>
      <div class="seg" role="tablist">
        ${Object.entries(tabs).map(([id, t]) => `<button class="seg-btn${id === teamTab ? ' active' : ''}" onclick="setTeamTab('${id}')">${t.label}</button>`).join('')}
      </div>
      <div id="team-body"></div>
    </div>`;
  tab.render(document.getElementById('team-body'));
}

function renderLineup(host) {
  const team  = AppState.team;
  const bench = AppState.collection;

  host.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px;flex-wrap:wrap">
        <div class="ovr-badge">${teamOVR(team)}</div>
        <div style="flex:1;min-width:180px">
          <div style="font-family:'Bebas Neue',sans-serif;font-size:14px;letter-spacing:1px;color:var(--dim)">TEAM OVERALL</div>
          <div style="font-size:12px;color:var(--dim);margin-top:2px">Click a player to swap them. Out of position costs ${OFF_POSITION}, and a player can only start once.</div>
        </div>
        <button class="btn btn-primary" onclick="bestLineup()">Best lineup</button>
      </div>

      <div class="team-grid" id="team-grid">
        ${team.map((pl,i) => `
          <div class="team-slot-panel" id="slot-${i}">
            <div class="team-slot-pos">${POSITIONS[i]}</div>
            <div onclick="selectSlot(${i})" style="cursor:pointer">${buildCard(pl)}</div>
            <div class="team-slot-name">${pl.name}</div>
            ${pl.pos !== POSITIONS[i] ? `<div class="slot-warn">Out of position −${OFF_POSITION}</div>` : ''}
            <button class="btn btn-secondary btn-sm" onclick="selectSlot(${i})">Swap Player</button>
          </div>`).join('')}
        ${coachSlot()}
      </div>

      ${coachSectionHtml()}

      <div id="bench-section" style="margin-top:28px">
        <div class="panel-title">Available Cards (${bench.length})</div>
        ${bench.length === 0
          ? `<div class="empty-state"><h3>No cards yet</h3><p>Complete lessons to earn player packs!</p></div>`
          : `<div class="coll-filter" id="bench-filter">
              <button class="filter-btn active" onclick="filterBench(null,this)">All</button>
              ${['PG','SG','SF','PF','C'].map(pos => `<button class="filter-btn" onclick="filterBench('${pos}',this)">${pos}</button>`).join('')}
            </div>
            <div class="collection-grid" id="bench-grid">
              ${bench.map((pl,i) => `<div onclick="swapPlayer(${i})" style="cursor:pointer;position:relative">
                ${buildCard(pl)}
                <div style="text-align:center;margin-top:4px;font-size:12px;color:var(--dim)">${pl.pos}</div>
              </div>`).join('')}
            </div>`}
      </div>`;
}

// Five different players with the highest total once out-of-position penalties apply. null if there are not five.
function bestFive(cards) {
  const players = new Map();                  // one card per player
  cards.forEach(c => { const had = players.get(c.nbaId); if (!had || c.ovr > had.ovr) players.set(c.nbaId, c); });
  const best = Array(32).fill(null);          // indexed by which of the 5 slots are filled
  best[0] = { total: 0, five: [] };
  players.forEach(card => {
    for (let mask = 31; mask >= 0; mask--) {  // downwards, so a player is used once
      if (!best[mask]) continue;
      for (let s = 0; s < 5; s++) {
        if (mask & (1 << s)) continue;
        const next = mask | (1 << s), total = best[mask].total + slotOVR(card, s);
        if (best[next] && best[next].total >= total) continue;
        const five = best[mask].five.slice();
        five[s] = card;
        best[next] = { total, five };
      }
    }
  });
  return best[31] && best[31].five;
}

function bestLineup() {
  const all = [...AppState.team, ...AppState.collection];
  const five = bestFive(all);
  if (!five) { showXPPopup(0, 'You need five different players first.'); return; }
  AppState.team = five;
  AppState.collection = all.filter(c => !five.includes(c));
  saveState(AppState);
  renderTeamPage();
  showXPPopup(0, '✓ Best lineup set. Team OVR: ' + teamOVR(five));
}

function selectSlot(idx) {
  selectedSlotIdx = idx;
  document.querySelectorAll('.team-slot-panel').forEach((el,i) => {
    el.style.outline = i === idx ? '2px solid var(--ball)' : '';
  });
  // Scroll to bench
  document.getElementById('bench-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function filterBench(pos, btn) {
  document.querySelectorAll('#bench-filter .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const grid = document.getElementById('bench-grid');
  if (!grid) return;
  const bench = AppState.collection;
  const filtered = pos ? bench.filter(p => p.pos === pos) : bench;
  grid.innerHTML = filtered.map((pl,i) => {
    const realIdx = bench.indexOf(pl);
    return `<div onclick="swapPlayer(${realIdx})" style="cursor:pointer;position:relative">
      ${buildCard(pl)}
      <div style="text-align:center;margin-top:4px;font-size:12px;color:var(--dim)">${pl.pos}</div>
    </div>`;
  }).join('');
}

function swapPlayer(benchIdx) {
  if (selectedSlotIdx === null) {
    alert('First click "Swap Player" on a team slot!');
    return;
  }
  const teamPlayer   = AppState.team[selectedSlotIdx];
  const benchPlayer  = AppState.collection[benchIdx];
  if (!benchPlayer) return;
  if (AppState.team.some((c, i) => i !== selectedSlotIdx && c.nbaId === benchPlayer.nbaId)) {
    showXPPopup(0, benchPlayer.name + ' is already in your lineup.');
    return;
  }
  // Swap
  AppState.team[selectedSlotIdx] = benchPlayer;
  AppState.collection.splice(benchIdx, 1);
  AppState.collection.push(teamPlayer);
  selectedSlotIdx = null;
  saveState(AppState);
  renderTeamPage();
  renderDashboard();
  showXPPopup(0, '✓ Lineup updated! Team OVR: ' + teamOVR(AppState.team));
}

// ── COLLECTION PAGE ───────────────────────────────────────────────

let collFilter = null;
let collView = 'owned';      // 'owned' | 'locked'
let collLimit = 60;          // how many locked cards to show before "Show more"

function ownedPlayerIds() {
  return new Set([...AppState.collection, ...AppState.team].map(c => c.nbaId));
}

function renderCollection() {
  const v = document.getElementById('view-collection');
  const all = [...AppState.collection, ...AppState.team];
  const owned = ownedPlayerIds();
  const locked = NBA_PLAYERS.filter(p => !owned.has(p.nbaId)).sort((a, b) => b.ovr - a.ovr);
  const base = collView === 'locked' ? locked : all;
  const filtered = collFilter ? base.filter(p => p.rarity === collFilter) : base;
  const shown = collView === 'locked' ? filtered.slice(0, collLimit) : filtered;
  const pctUnlocked = Math.round(owned.size / NBA_PLAYERS.length * 100);
  v.innerHTML = `
    <div class="topbar">
      <div class="topbar-title">${icon('layers',22)} COLLECTION</div>
    </div>
    <div class="page-wrap">
      <div class="page-hdr">
        <h2>Collection</h2>
        <p>${owned.size} of ${NBA_PLAYERS.length} players unlocked · ${all.length} cards · ${AppState.stats.packsOpened} packs opened</p>
      </div>
      <div class="progress-bar" style="margin-bottom:18px"><div class="progress-fill" style="width:${pctUnlocked}%"></div></div>
      <div class="seg" role="tablist">
        <button class="seg-btn${collView === 'owned' ? ' active' : ''}" onclick="setCollView('owned')">Owned (${all.length})</button>
        <button class="seg-btn${collView === 'locked' ? ' active' : ''}" onclick="setCollView('locked')">${icon('lock', 15)} Locked (${locked.length})</button>
      </div>
      <div class="coll-filter">
        <button class="filter-btn${!collFilter?' active':''}" onclick="setCollFilter(null,this)">All</button>
        ${TIER_NAMES.map(r => `<button class="filter-btn${collFilter===r?' active':''}" onclick="setCollFilter('${r}',this)"><i style="background:${rarityColor(r)}"></i>${r}<b>${base.filter(c => c.rarity === r).length}</b></button>`).join('')}
      </div>
      ${collView === 'locked' ? `<div class="coll-note">These are the players you have not pulled yet, best first. Open packs to unlock them.</div>` : ''}
      <div class="collection-grid">
        ${filtered.length === 0
          ? (collView === 'locked'
              ? `<div class="empty-state"><div class="empty-icon">${icon('trophy',48)}</div><h3>All unlocked</h3><p>You own every player${collFilter ? ' in this tier' : ''}.</p></div>`
              : `<div class="empty-state"><div class="empty-icon">${icon('layers',48)}</div><h3>No cards yet</h3><p>Clear a daily drill or win a playoff round to earn a pack.</p></div>`)
          : shown.map(pl => collView === 'locked' ? `<div class="locked-card">${buildCard(pl)}<div class="lock-badge">${icon('lock', 22)}</div></div>` : buildCard(pl)).join('')}
      </div>
      ${collView === 'locked' && filtered.length > shown.length ? `<div style="text-align:center;margin-top:18px"><button class="btn btn-secondary" onclick="collLimit += 60; renderCollection()">Show more (${filtered.length - shown.length} left)</button></div>` : ''}
    </div>`;
}

function setCollView(view) {
  collView = view;
  collLimit = 60;
  renderCollection();
}

function setCollFilter(r, btn) {
  collFilter = r;
  collLimit = 60;
  renderCollection();
}

// ── BOOT ──────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', initApp);
