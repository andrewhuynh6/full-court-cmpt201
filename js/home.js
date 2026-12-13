// FULL COURT — Home: what to do next, as a path through the topics.

const PATH_SWING = [0, 62, 92, 62, 0, -62, -92];   // how far each stop sits from the middle, in px
const STEP_NAMES = ['Lesson', 'Practice', 'Quiz'];

const homeTopics = () => CHAPTERS.filter(ch => ch.lessons.length);

// The first unfinished topic (core topics before bonus ones) and its first unfinished lesson. null when all done.
function nextUp() {
  const open = homeTopics().filter(ch => !isChapterComplete(AppState, ch));
  const chapter = open.find(ch => !ch.bonus) || open[0];
  return chapter ? { chapter, lesson: chapter.lessons.find(l => !isLessonDone(AppState, l.id)) } : null;
}

// Focus mode, the default: later topics and lessons stay out of sight until you reach them.
const focused = () => !AppState.showAll && !!nextUp();

function toggleShowAll(where) {
  AppState.showAll = !AppState.showAll;
  saveState(AppState);
  if (where === 'home') renderDashboard();
  else if (where === 'list') renderChapterList();
  else if (where === 'step') renderStage();
  else showChapter(where);
}

const showAllHtml = where => nextUp()
  ? `<div class="show-all"><button class="btn btn-secondary btn-sm" onclick="toggleShowAll('${where}')">${AppState.showAll ? 'Show less' : 'Show all'}</button></div>` : '';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Finished topics fold into one line that opens on a tap.
function finishedHtml(topics) {
  if (!topics.length) return '';
  return `<details class="fold"><summary>✓ ${plural(topics.length, 'topic')} finished</summary>${topics.map(ch =>
    `<button class="fold-row" onclick="openTopic('${ch.id}')">${icon(ch.icon, 18)} ${ch.title}</button>`).join('')}</details>`;
}

function openTopic(id) {
  navigate('learn');
  showChapter(id);
}

function openTeam(tab) {
  teamTab = tab;
  navigate('team');
}

function nextCardHtml(next) {
  if (!next) {
    return `<div class="next-card">
      <div class="next-text"><div class="next-kicker">All lessons done</div><div class="next-title">Time for the playoffs</div></div>
      <button class="btn next-play" onclick="navigate('playoffs')">${icon('trophy', 22)} Play</button></div>`;
  }
  const { chapter, lesson } = next;
  const done = [isLearnDone(AppState, lesson.id), isPracticeDone(AppState, lesson.id), isQuizDone(AppState, lesson.id)];
  return `<div class="next-card">
    <div class="next-text">
      <div class="next-kicker">Up next · ${chapter.title}</div>
      <div class="next-title">${lesson.title}</div>
      <div class="next-steps">${STEP_NAMES.map((n, i) => `<span class="${done[i] ? 'done' : ''}">${done[i] ? '✓ ' : ''}${n}</span>`).join('')}</div>
    </div>
    <button class="btn next-play" onclick="showLesson('${lesson.id}')">${icon('play', 20)} Play</button>
  </div>`;
}

// Every topic stays open. In focus mode the path shows just the one you are on.
function pathHtml(next) {
  const focus = focused(), all = homeTopics();
  const done = focus ? all.filter(ch => isChapterComplete(AppState, ch)) : [];
  const shown = focus ? [next.chapter] : all, ahead = all.length - done.length - shown.length;
  const stops = shown.map((ch, i) => {
    const done = isChapterComplete(AppState, ch), current = !!next && next.chapter === ch;
    const finished = ch.lessons.filter(l => isLessonDone(AppState, l.id)).length;
    return `<li style="--dx:${PATH_SWING[i % PATH_SWING.length]}px">
      <button class="stop${done ? ' done' : current ? ' current' : ''}" onclick="openTopic('${ch.id}')" aria-label="${ch.title}, ${finished} of ${ch.lessons.length} lessons done">${icon(done ? 'check' : ch.icon, current ? 40 : 32)}</button>
      <div class="stop-name">${ch.title}</div>
      <div class="stop-sub">${finished} of ${ch.lessons.length} lessons${ch.bonus ? ' · bonus' : ''}</div>
    </li>`;
  }).join('');
  const more = focus && ahead > 0 ? `<li style="--dx:0px"><button class="stop more" onclick="toggleShowAll('home')" aria-label="Show all topics">+${ahead}</button><div class="stop-sub">more ${ahead === 1 ? 'topic' : 'topics'} ahead</div></li>` : '';
  return `${finishedHtml(done)}<ul class="path">${stops}${more}
    <li style="--dx:0px"><button class="stop" onclick="navigate('playoffs')" aria-label="Playoffs">${icon('trophy', 32)}</button><div class="stop-name">Playoffs</div></li></ul>`;
}

function seasonCardHtml() {
  const cur = AppState.season.cur, unlocked = finishedLessons().length > 0;
  let note = 'Finish one lesson to unlock it.', button = '';
  if (unlocked && cur && cur.stage !== 'done') {
    const opp = cur.game ? cur.game.opp : nextOpponent(cur);
    note = `${cur.stage === 'regular' ? `Game ${cur.round + 1} of ${cur.rounds.length}` : cur.stage === 'semi' ? 'Cup semifinal' : 'Cup final'} vs ${cur.teams[opp].name}`;
    button = `<button class="btn btn-primary btn-sm" onclick="openTeam('season')">Play game</button>`;
  } else if (unlocked) {
    note = 'Win games with your team and what you know.';
    button = `<button class="btn btn-primary btn-sm" onclick="openTeam('season')">Start a season</button>`;
  }
  return `<div class="panel"><div class="panel-title">${icon('dribbble', 20)} Season</div><div class="home-note">${note}</div>${button}</div>`;
}

function fiveHtml() {
  return `<div class="panel"><div class="panel-title">${icon('users', 20)} Your five</div>
    <div class="five">${AppState.team.map((p, i) => `<div>${p.nbaId
      ? `<img src="https://cdn.nba.com/headshots/nba/latest/260x190/${p.nbaId}.png" alt="${p.name}" onerror="this.outerHTML='<i></i>'">` : '<i></i>'}${POSITIONS[i]}</div>`).join('')}</div>
    <button class="btn btn-secondary btn-sm" onclick="openTeam('lineup')">Manage team</button></div>`;
}

function renderDashboard() {
  const v = document.getElementById('view-dashboard');
  if (!v.classList.contains('active')) return;
  const p = AppState.player, next = nextUp(), streak = streakNow(AppState), drills = drillDoneCount();
  const packs = AppState.packQueue.length;

  v.innerHTML = `
    <div class="home">
      <div class="home-top">
        <div class="home-who">
          <div class="home-name">${p.name}</div>
          <div class="home-rank">Level ${p.level} · ${p.xp} / ${p.xpToNext} XP</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, Math.round(p.xp / p.xpToNext * 100))}%"></div></div>
        </div>
        <div class="home-chips">
          <div class="home-chip${streak.today ? '' : ' cold'}" title="A day counts when you finish a quiz, drill or season game. One missed day a week is free.">
            <b>${icon('flame', 24)} ${streak.count}</b><small>day streak<span class="wide-only"><br>${streak.today ? 'done today' : 'play today'}</span></small></div>
          <button class="home-chip" onclick="openTeam('upgrades')"><b>${icon('coins', 24)} ${AppState.season.coins}</b><small>coins</small></button>
          <button class="home-chip" onclick="openTeam('lineup')"><b>${icon('users', 24)} ${teamOVR(AppState.team)}</b><small>team</small></button>
        </div>
      </div>
      ${packs ? `<button class="btn btn-gold btn-lg home-pack" onclick="openPack(0)">${icon('gift', 22)} Open your pack${packs > 1 ? 's (' + packs + ')' : ''}</button>` : ''}
      <div class="home-grid">
        <section>
          ${nextCardHtml(next)}
          ${pathHtml(next)}
          ${showAllHtml('home')}
        </section>
        <aside class="home-side">
          ${reviewCount() ? reviewPanelHtml() : ''}
          <div class="panel"><div class="panel-title">${icon('target', 20)} Daily drills</div>
            <div class="home-note">${drills} of ${DRILLS.length} cleared today. Each earns a pack.</div>
            <button class="btn btn-primary btn-sm" onclick="navigate('drills')">Start a drill</button></div>
          ${seasonCardHtml()}
          ${fiveHtml()}
          ${transferPanelHtml()}
        </aside>
      </div>
    </div>`;
}
