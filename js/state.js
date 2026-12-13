// FULL COURT — State Management (localStorage)

const STATE_KEY = 'fullcourt_v1';

const DEFAULT_STATE = {
  version: 1,
  curriculum: 2,       // 2 = lessons rebuilt from the course slides (old lesson progress does not carry over)
  player: {
    name: 'Rookie',
    level: 1,
    xp: 0,
    xpToNext: 200,
    rank: 'Rookie',
    season: 'SEASON 01',
  },
  team: null,          // set on first load
  collection: [],      // all player cards earned
  packQueue: [],       // packs waiting to be opened
  exam: { best: 0, attempts: 0, passed: false },   // the championship (final exam)
  playoffs: {},        // { chapterId: { best, attempts, passed } } one exam round per topic
  drills: { day: '', done: {}, streak: 0 },        // side tasks, reset each day
  review: {},          // { questionId: { miss, streak, last } } missed questions to re-ask
  coaches: [],         // ids of coach cards found in packs, see coaches.js
  coach: 'kernel',     // the one coaching
  seen: {},            // { questionId: time last asked } so games ask new ones first, see quiz-gen.js
  showAll: false,      // false hides the topics and lessons you have not reached yet
  lessons: {},         // { lessonId: { learn, practice, quiz } }
  coinsPaid: {},       // study rewards already paid, see coins.js
  chapters: {},        // { chapterId: { completed, gameday } }
  streak: { count: 0, last: '', freeOn: 0 },   // study days in a row, see touchStreak
  season: { division: 3, cups: {}, cur: null, coins: 0, parts: {}, upgrades: { coach: 0, training: 0, stadium: 0 } },   // see season.js
  stats: {
    totalXP: 0,
    lessonsCompleted: 0,
    quizzesPassed: 0,
    packsOpened: 0,
    gamesPlayed: 0,
    gamesWon: 0,
  }
};

function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s.curriculum !== 2) {         // lessons were rebuilt: reset lesson progress, keep XP, cards and the team
        ['lessons', 'chapters', 'playoffs', 'review', 'exam', 'drills'].forEach(k => { delete s[k]; });
        s.curriculum = 2;
      }
      // Merge defaults for any missing keys
      return backfillCoins(refundLevelUpgrades(refundCoachUpgrade(refreshSavedCards(deepMerge(DEFAULT_STATE, s)))));
    }
  } catch(e) {}
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

// Saved cards are copies; re-sync identity fields and tier so data fixes (headshot id, name, team) reach existing saves.
function refreshSavedCards(state) {
  const byId = Object.fromEntries(NBA_PLAYERS.map(p => [p.id, p]));
  const sync = card => {
    const t = byId[String(card.id).replace(/^st_[A-Z]+_/, '')];
    if (t) Object.assign(card, { nbaId: t.nbaId, name: t.name, team: t.team, num: t.num });
    card.rarity = tierFor(card.ovr);
  };
  (state.team || []).forEach(c => c && sync(c));
  (state.collection || []).forEach(c => c && sync(c));
  return state;
}

function saveState(state) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch(e) {
    console.warn('Could not save state:', e);
  }
}

function deepMerge(defaults, stored) {
  const result = JSON.parse(JSON.stringify(defaults));
  for (const key in stored) {
    if (stored[key] !== null && typeof stored[key] === 'object' && !Array.isArray(stored[key])) {
      result[key] = deepMerge(defaults[key] || {}, stored[key]);
    } else {
      result[key] = stored[key];
    }
  }
  return result;
}

function resetState() {
  localStorage.removeItem(STATE_KEY);
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

// XP & Leveling
const LEVELS = [
  { level:1,  min:0,     max:150,     rank:'Rookie' },
  { level:2,  min:150,   max:400,     rank:'Bench Player' },
  { level:3,  min:400,   max:800,     rank:'Rotation Player' },
  { level:4,  min:800,   max:1500,    rank:'Starter' },
  { level:5,  min:1500,  max:2500,    rank:'Sixth Man' },
  { level:6,  min:2500,  max:4000,    rank:'All-Star' },
  { level:7,  min:4000,  max:6000,    rank:'Superstar' },
  { level:8,  min:6000,  max:9000,    rank:'MVP' },
  { level:9,  min:9000,  max:14000,   rank:'Hall of Fame' },
  { level:10, min:14000, max:Infinity, rank:'GOAT' },
];

function addXP(state, amount) {
  state.player.xp += amount;
  state.player.totalXP = (state.player.totalXP || 0) + amount;
  state.stats.totalXP += amount;
  // Level up
  for (const lvl of LEVELS) {
    if (state.player.xp < lvl.max) {
      state.player.level = lvl.level;
      state.player.rank = lvl.rank;
      state.player.xpToNext = lvl.max;
      break;
    }
  }
  return state;
}

// Streak: days in a row with a finished quiz, drill or season game. One missed day a week is forgiven.
const dayNumber = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

function streakNow(state, date = new Date()) {
  const s = state.streak, today = dayNumber(date), gap = s.last === '' ? Infinity : today - Number(s.last);
  const forgiven = gap === 2 && today - s.freeOn >= 7;
  return { count: gap <= 1 || forgiven ? s.count : 0, today: gap === 0, forgiven };
}

function touchStreak(state, date = new Date()) {
  const s = state.streak, now = streakNow(state, date), today = dayNumber(date);
  if (now.today) return state;
  if (now.forgiven) s.freeOn = today;
  s.count = now.count + 1;
  s.last = String(today);
  const coins = Math.min(STUDY_COINS.streakStep * s.count, STUDY_COINS.streakMax);
  state.season.coins += coins;
  saveState(state);
  coinToast(coins, `day ${s.count} streak`);
  return state;
}

// XP rewards
const XP_REWARDS = {
  learn:    50,
  practice: 75,
  quiz:    100,
};

// Packs are no longer tied to XP or levels. They come from daily drills and playoff exams (see drills.js, exam.js).
const PACK_MILESTONES = [];
function checkPackMilestone(state) { return state; }

function givePack(state, type, from) {
  state.packQueue.push({ type, from: from || '', earned: Date.now() });
  return state;
}

// Lesson progress helpers
function isLearnDone(state, lessonId)    { return state.lessons[lessonId]?.learn; }
function isPracticeDone(state, lessonId) { return state.lessons[lessonId]?.practice; }
function isQuizDone(state, lessonId)     { return state.lessons[lessonId]?.quiz; }
function isLessonDone(state, lessonId)   {
  const l = state.lessons[lessonId];
  return l && l.learn && l.practice && l.quiz;
}

function markLearn(state, lessonId) {
  if (!state.lessons[lessonId]) state.lessons[lessonId] = {};
  if (!state.lessons[lessonId].learn) {
    state.lessons[lessonId].learn = true;
    const prev = state.player.xp;
    addXP(state, XP_REWARDS.learn);
    checkPackMilestone(state, prev, state.player.xp);
    state.stats.lessonsCompleted++;
  }
  return state;
}

function markPractice(state, lessonId, score, total) {
  if (!state.lessons[lessonId]) state.lessons[lessonId] = {};
  if (!state.lessons[lessonId].practice) {
    state.lessons[lessonId].practice = true;
    const prev = state.player.xp;
    addXP(state, XP_REWARDS.practice);
    checkPackMilestone(state, prev, state.player.xp);
  }
  return state;
}

function markQuiz(state, lessonId, score, total) {
  if (!state.lessons[lessonId]) state.lessons[lessonId] = {};
  if (!state.lessons[lessonId].quiz) {
    state.lessons[lessonId].quiz = true;
    state.stats.quizzesPassed++;
    const prev = state.player.xp;
    const bonus = Math.round(XP_REWARDS.quiz * (score/total));
    addXP(state, bonus);
    checkPackMilestone(state, prev, state.player.xp);
  }
  return state;
}

function markChapter(state, chapterId) {
  if (!state.chapters[chapterId]) state.chapters[chapterId] = {};
  state.chapters[chapterId].completed = true;
  return state;
}

function isChapterComplete(state, chapter) {
  return chapter.lessons.every(l => isLessonDone(state, l.id));
}

const OFF_POSITION = 5;   // rating lost by a player starting outside their position
const slotOVR = (card, i) => card.ovr - (card.pos === POSITIONS[i] ? 0 : OFF_POSITION);

// Lineup rating: team[i] fills POSITIONS[i].
function teamOVR(team) {
  if (!team || !team.length) return 0;
  return Math.round(team.reduce((s,p,i) => s + slotOVR(p, i), 0) / team.length);
}

// Get season progress info
function getSeasonProgress(state) {
  let totalLessons = 0, doneLessons = 0, doneChapters = 0;
  CHAPTERS.filter(c => !c.bonus && c.lessons.length).forEach(ch => {
    totalLessons += ch.lessons.length;
    ch.lessons.forEach(l => { if (isLessonDone(state, l.id)) doneLessons++; });
    if (isChapterComplete(state, ch)) doneChapters++;
  });
  return { totalLessons, doneLessons, doneChapters, totalChapters: CHAPTERS.length };
}
