// FULL COURT — Coach cards. Found in packs, one equipped at a time. Their perks apply to season games.
//   seconds: extra time per clutch question · hints: times a game you can remove two wrong options · rating: team rating

// The 30 NBA head coaches as of December 2026 (Woodson and Caporn are interim). Rarity and perks are game values.
const COACHES = [
  { id: 'kernel', name: 'Coach Kernel', team: '', rarity: 'Rookie', seconds: 0, hints: 0, rating: 0 },   // everyone starts here
  { id: 'jordi-fernandez', name: 'Jordi Fernández', team: 'BKN', rarity: 'Starter', seconds: 10, hints: 0, rating: 0 },
  { id: 'charles-lee', name: 'Charles Lee', team: 'CHA', rarity: 'Starter', seconds: 0, hints: 0, rating: 1 },
  { id: 'tiago-splitter', name: 'Tiago Splitter', team: 'CHI', rarity: 'Starter', seconds: 15, hints: 0, rating: 0 },
  { id: 'dusty-may', name: 'Dusty May', team: 'DAL', rarity: 'Starter', seconds: 10, hints: 0, rating: 0 },
  { id: 'david-adelman', name: 'David Adelman', team: 'DEN', rarity: 'Starter', seconds: 0, hints: 0, rating: 1 },
  { id: 'tuomas-iisalo', name: 'Tuomas Iisalo', team: 'MEM', rarity: 'Starter', seconds: 15, hints: 0, rating: 0 },
  { id: 'jamahl-mosley', name: 'Jamahl Mosley', team: 'NOP', rarity: 'Starter', seconds: 10, hints: 0, rating: 0 },
  { id: 'sean-sweeney', name: 'Sean Sweeney', team: 'ORL', rarity: 'Starter', seconds: 0, hints: 0, rating: 1 },
  { id: 'jordan-ott', name: 'Jordan Ott', team: 'PHX', rarity: 'Starter', seconds: 15, hints: 0, rating: 0 },
  { id: 'micah-nori', name: 'Micah Nori', team: 'POR', rarity: 'Starter', seconds: 10, hints: 0, rating: 0 },
  { id: 'mike-woodson', name: 'Mike Woodson', team: 'SAC', rarity: 'Starter', seconds: 0, hints: 0, rating: 1 },
  { id: 'darko-rajakovic', name: 'Darko Rajaković', team: 'TOR', rarity: 'Starter', seconds: 15, hints: 0, rating: 0 },
  { id: 'will-hardy', name: 'Will Hardy', team: 'UTA', rarity: 'Starter', seconds: 10, hints: 0, rating: 0 },
  { id: 'adam-caporn', name: 'Adam Caporn', team: 'WAS', rarity: 'Starter', seconds: 0, hints: 0, rating: 1 },
  { id: 'quin-snyder', name: 'Quin Snyder', team: 'ATL', rarity: 'All-Star', seconds: 0, hints: 1, rating: 0 },
  { id: 'kenny-atkinson', name: 'Kenny Atkinson', team: 'CLE', rarity: 'All-Star', seconds: 0, hints: 0, rating: 2 },
  { id: 'jb-bickerstaff', name: 'J.B. Bickerstaff', team: 'DET', rarity: 'All-Star', seconds: 10, hints: 0, rating: 1 },
  { id: 'ime-udoka', name: 'Ime Udoka', team: 'HOU', rarity: 'All-Star', seconds: 25, hints: 0, rating: 0 },
  { id: 'chris-finch', name: 'Chris Finch', team: 'MIN', rarity: 'All-Star', seconds: 0, hints: 1, rating: 0 },
  { id: 'mitch-johnson', name: 'Mitch Johnson', team: 'SAS', rarity: 'All-Star', seconds: 0, hints: 0, rating: 2 },
  { id: 'jj-redick', name: 'JJ Redick', team: 'LAL', rarity: 'All-Star', seconds: 10, hints: 0, rating: 1 },
  { id: 'taylor-jenkins', name: 'Taylor Jenkins', team: 'MIL', rarity: 'All-Star', seconds: 25, hints: 0, rating: 0 },
  { id: 'mike-brown', name: 'Mike Brown', team: 'NYK', rarity: 'Superstar', seconds: 15, hints: 1, rating: 0 },
  { id: 'mark-daigneault', name: 'Mark Daigneault', team: 'OKC', rarity: 'Superstar', seconds: 10, hints: 0, rating: 3 },
  { id: 'joe-mazzulla', name: 'Joe Mazzulla', team: 'BOS', rarity: 'Superstar', seconds: 0, hints: 2, rating: 1 },
  { id: 'rick-carlisle', name: 'Rick Carlisle', team: 'IND', rarity: 'Superstar', seconds: 15, hints: 1, rating: 0 },
  { id: 'tyronn-lue', name: 'Tyronn Lue', team: 'LAC', rarity: 'Superstar', seconds: 10, hints: 0, rating: 3 },
  { id: 'nick-nurse', name: 'Nick Nurse', team: 'PHI', rarity: 'Superstar', seconds: 0, hints: 2, rating: 1 },
  { id: 'steve-kerr', name: 'Steve Kerr', team: 'GSW', rarity: 'Hall of Fame', seconds: 30, hints: 3, rating: 3 },
  { id: 'erik-spoelstra', name: 'Erik Spoelstra', team: 'MIA', rarity: 'Hall of Fame', seconds: 20, hints: 2, rating: 2 },
];

const COACH_IN_PACK = 0.25;   // share of packs holding a coach card
const COACH_ODDS = {
  'Bronze Pack':     { 'Starter': 90, 'All-Star': 10 },
  'Silver Pack':     { 'Starter': 60, 'All-Star': 35, 'Superstar': 5 },
  'Gold Pack':       { 'Starter': 25, 'All-Star': 50, 'Superstar': 22, 'Hall of Fame': 3 },
  'Diamond Premium': { 'All-Star': 20, 'Superstar': 55, 'Hall of Fame': 25 },
};

const coachById = id => COACHES.find(c => c.id === id) || COACHES[0];
const ownedCoaches = () => ['kernel', ...(AppState.coaches || []).filter(id => COACHES.some(c => c.id === id))];
const currentCoach = () => coachById(ownedCoaches().includes(AppState.coach) ? AppState.coach : 'kernel');

// Swaps the weakest player card of a pack for a coach you do not have yet, some of the time.
function withCoach(cards, packType) {
  const unowned = COACHES.filter(c => !ownedCoaches().includes(c.id));
  if (!unowned.length || Math.random() >= COACH_IN_PACK) return cards;
  const rarity = rollTier(COACH_ODDS[packType] || COACH_ODDS['Bronze Pack']);
  const pool = unowned.filter(c => c.rarity === rarity);
  const from = pool.length ? pool : unowned.filter(c => c.rarity !== 'Hall of Fame');
  if (!from.length) return cards;
  const coach = from[Math.floor(Math.random() * from.length)];
  const out = [...cards.slice(1), { ...coach, coach: true }];
  return out.sort((a, b) => TIER_NAMES.indexOf(a.rarity) - TIER_NAMES.indexOf(b.rarity) || (a.ovr || 0) - (b.ovr || 0));
}

function addCoach(id) {
  if (!AppState.coaches) AppState.coaches = [];
  if (!AppState.coaches.includes(id)) AppState.coaches.push(id);
  if (!AppState.coach || AppState.coach === 'kernel') AppState.coach = id;   // your first find starts coaching
}

function equipCoach(id) {
  if (!ownedCoaches().includes(id)) return;
  AppState.coach = id;
  saveState(AppState);
  renderTeamPage();
  showXPPopup(0, `✓ ${coachById(id).name} is now your head coach.`);
}

const coachPerks = c => [c.seconds && `+${c.seconds}s per question`, c.hints && `removes two wrong options ${c.hints}× a game`, c.rating && `+${c.rating} team rating`].filter(Boolean).join(' · ') || 'No perks';

// ── Drawing ────────────────────────────────────────────────────────

// Sizes and places a photo so every head is the same height in the same spot. A close-up ends up narrower
// than the card's picture, so its sides fade into the card.
function frameFace(img, [x, y, size]) {
  const box = img.parentElement, W = box.clientWidth, H = box.clientHeight;
  if (!W || !H) return;
  const ratio = img.naturalHeight / img.naturalWidth;
  const h = Math.max(H, .68 * H / size), w = h / ratio;
  const x0 = w >= W ? clamp(W / 2 - x * w, W - w, 0) : W / 2 - x * w, y0 = clamp(.47 * H - y * h, H - h, 0);
  const pc = (v, of) => `${(100 * v / of).toFixed(2)}%`;   // percentages survive the card changing size
  Object.assign(img.style, { inset: 'auto', maxWidth: 'none', width: pc(w, W), height: pc(h, H), left: pc(x0, W), top: pc(y0, H) });
  img.classList.toggle('narrow', w < W - 1);
}

// The photo where there is one, the drawing where there is none or it fails to load.
function coachArt(c) {
  const p = COACH_PHOTOS[c.id];
  if (!p) return `<div class="card-art-fallback" style="display:flex">${COACH_ART}</div>`;
  return `<img class="player-headshot coach-photo" loading="lazy" src="${p.src}" alt="${c.name}" onload="frameFace(this, [${p.face}])"
      onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
    <div class="card-art-fallback">${COACH_ART}</div>`;
}

const photoCredits = () => `<details class="photo-credits"><summary>Photo credits</summary>
  <p>Cropped to fit the cards. From Wikimedia Commons:</p>
  <ul>${COACHES.filter(c => COACH_PHOTOS[c.id]).map(c => { const p = COACH_PHOTOS[c.id];
    return `<li><a href="${p.page}" target="_blank" rel="noopener">${c.name}</a>: ${p.by}, ${p.lic}</li>`; }).join('')}</ul>
</details>`;

const COACH_ART = `<svg viewBox="0 0 90 110" style="color:#fff">
  <ellipse cx="45" cy="26" rx="14" ry="15" fill="currentColor"/>
  <path d="M29 20 Q45 2 62 18 L70 20 L68 24 L30 24 Z" fill="currentColor" opacity=".75"/>
  <path d="M16 108 Q18 56 34 48 L45 66 L56 48 Q72 56 74 108 Z" fill="currentColor"/>
  <path d="M36 49 L45 76 L54 49" fill="none" stroke="#111827" stroke-width="2.5"/>
  <circle cx="45" cy="79" r="5" fill="#111827"/>
</svg>`;

function coachCardHtml(c, size = '') {
  return `<div class="card coach-card${COACH_PHOTOS[c.id] ? ' has-photo' : ''} ${tierSlug(c.rarity)}${size === 'lg' ? ' card-lg' : ''}">
    <div class="card-inner">
      <div class="card-ovr">${c.team || 'HC'}</div>
      <div class="card-pos">${c.team ? 'HEAD COACH' : 'COACH'}</div>
      <div class="card-art">${coachArt(c)}</div>
      <div class="card-footer">
        <div class="card-name">${c.name}</div>
        <div class="card-rarity">${c.rarity}${c.team ? ' · ' + c.team : ''}</div>
        <div class="card-stats">
          <span class="card-stat">TIME <span>+${c.seconds}</span></span>
          <span class="card-stat">HINT <span>${c.hints}</span></span>
          <span class="card-stat">RTG <span>+${c.rating}</span></span>
        </div>
      </div>
    </div>
  </div>`;
}

// Your head coach's card, beside the starting five.
function coachSlot() {
  const c = currentCoach();
  return `<div class="team-slot-panel">
    <div class="team-slot-pos">COACH</div>
    ${coachCardHtml(c)}
    <div class="team-slot-name">${c.name}</div>
    <button class="btn btn-secondary btn-sm" onclick="showCoaches()">Change coach</button>
  </div>`;
}

function showCoaches() {
  document.getElementById('coach-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function coachSectionHtml() {
  const owned = ownedCoaches(), now = currentCoach().id;
  return `<div id="coach-section" style="margin-top:28px">
    <div class="panel-title">Coaches (${owned.length} of ${COACHES.length})</div>
    <div class="season-note">About 1 pack in ${Math.round(1 / COACH_IN_PACK)} holds a coach. Better packs hold better coaches. Perks apply to season games.</div>
    <div class="coach-grid">${[...COACHES].sort((a, b) => owned.includes(b.id) - owned.includes(a.id)).map(c => {
      const have = owned.includes(c.id);
      return `<div class="coach-slot${have ? '' : ' unfound'}">
        ${coachCardHtml(c)}
        <div class="coach-perks">${coachPerks(c)}</div>
        ${c.id === now ? '<span class="tag ok">COACHING</span>'
          : have ? `<button class="btn btn-primary btn-sm" onclick="equipCoach('${c.id}')">Use coach</button>`
            : '<span class="tag">FIND IN PACKS</span>'}
      </div>`;
    }).join('')}</div>
    ${photoCredits()}
  </div>`;
}

// Coach upgrades used to be bought with coins. Give those coins back once.
function refundCoachUpgrade(state) {
  const level = state.season?.upgrades?.coach || 0;
  if (level > 0) {
    state.season.coins += [150, 450, 1050][Math.min(level, 3) - 1];
    state.season.upgrades.coach = 0;
  }
  return state;
}
