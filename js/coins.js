// Coins for studying. Season wins also pay, see season.js.
// AppState.coinsPaid records what has been paid, so each reward comes only once.

const STUDY_COINS = { quiz: 50, perfect: 25, code: 40, clicker: 10, drill: 30, drillScore: 0.8, streakStep: 10, streakMax: 50 };

// What the Upgrades page lists.
const COIN_WAYS = [
  ['Pass a lesson quiz', `+${STUDY_COINS.quiz}`, `once per lesson · +${STUDY_COINS.perfect} more, once, for a perfect score`],
  ['Solve a coding activity', `+${STUDY_COINS.code}`, 'once each'],
  ['Get a From lecture question right first time', `+${STUDY_COINS.clicker}`, 'once each'],
  ['Score 80% or more in a daily drill', `+${STUDY_COINS.drill}`, 'once a day'],
  ['Keep your study streak', `+${STUDY_COINS.streakStep} × days`, `up to ${STUDY_COINS.streakMax} a day · quiz, drill, playoffs or season game`],
];

// One small notice. Rewards that land together add up in it.
function coinToast(amount, why) {
  let el = document.getElementById('coinPopup');
  const total = (el ? Number(el.dataset.total) : 0) + amount;
  const reasons = el ? `${el.dataset.why} · ${why}` : why;
  el?.remove();
  el = document.createElement('div');
  el.id = 'coinPopup';
  el.className = 'xp-popup coin-popup';
  el.dataset.total = total;
  el.dataset.why = reasons;
  el.setAttribute('role', 'status');
  el.innerHTML = `${icon('coins', 22)}<span class="xp-num">+${total}</span><span class="coin-why">${reasons}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

// Pays a reward the first time its key is seen. An amount of 0 uses the key up.
function earnCoins(key, amount, why) {
  if (key in AppState.coinsPaid) return 0;
  AppState.coinsPaid[key] = amount;
  AppState.season.coins += amount;
  saveState(AppState);
  if (amount) coinToast(amount, why);
  return amount;
}

// Quizzes passed before coins were paid for studying. Their scores were not kept, so no perfect bonus.
function backfillCoins(state) {
  if (state.coinsPaid.backfill !== undefined) return state;
  let total = 0;
  Object.entries(state.lessons).forEach(([id, l]) => {
    if (!l?.quiz || `quiz:${id}` in state.coinsPaid) return;
    state.coinsPaid[`quiz:${id}`] = STUDY_COINS.quiz;
    total += STUDY_COINS.quiz;
  });
  state.coinsPaid.backfill = total;
  state.season.coins += total;
  return state;
}
