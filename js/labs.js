// CMPT201 LAB — the Labs tab: the topics of the course's labs, with tasks you type and the app checks.
// The explanations, starters, tests and solutions are the app's own; the tasks are in labs-*.js.
// The editor, Run button and coins are the ones the coding activities use (run.js).

const Labs = (() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const LIST = [];

  // A test program prints one line per check: ✓ passed, ✗ failed. All of them must run and pass.
  const tests = (n, yes) => out => {
    const good = (out.match(/^✓ /gm) || []).length, bad = (out.match(/^✗ /gm) || []).length;
    if (bad) return [false, `${bad} of ${n} checks failed. The ✗ lines below say which.`];
    if (good !== n) return [false, `Only ${good} of ${n} checks ran: the program stopped early, often a crash from a bad pointer.`];
    return [true, `All ${n} checks passed. ${yes}`];
  };

  function add(lab) {
    lab.tasks.forEach(t => {
      t.title = `Lab ${lab.n}: ${t.name}`;
      CodeRun.EXERCISES[t.title] = {
        files: t.files, driver: t.driver, headers: t.headers, button: '▶ Run & check',
        check: tests(t.checks, t.yes), done: () => marks(),
      };
    });
    LIST.push(lab);
    LIST.sort((a, b) => a.n - b.n);
  }

  let open = null;                    // the lab on screen, or null for the list
  const at = {}, view = {}, picked = {};   // per lab: which tab; per task: what is showing; quiz answers

  const solved = t => AppState.coinsPaid[`code:${t.title}`] > 0;
  const count = lab => lab.tasks.filter(solved).length;
  const quizDone = lab => lab.quiz?.every((q, i) => picked[`${lab.n}:${i}`]?.includes(q.ans));
  const tabNames = lab => ['Key ideas', ...lab.tasks.map(t => t.name), ...(lab.quiz ? ['Quiz'] : [])];
  const current = lab => Math.min(at[lab.n] || 0, tabNames(lab).length - 1);

  const host = () => document.getElementById('view-labs');

  function listHtml() {
    return `<div class="topbar"><div class="topbar-title">LABS</div></div>
    <div class="page-wrap">
      <div class="page-hdr"><h2>Labs</h2><p>The topics from labs 5 to 11. Type the C, run it, and see which checks pass.</p></div>
      <div class="crs-grid">${LIST.map(lab => `
        <button class="crs-card" onclick="Labs.open(${lab.n})">
          <span class="crs-num">LAB ${lab.n}</span>
          <span class="crs-name">${esc(lab.title)}</span>
          <span class="crs-sub">${count(lab)} of ${lab.tasks.length} tasks solved</span>
          <span class="progress-bar"><span class="progress-fill" style="width:${Math.round(count(lab) / lab.tasks.length * 100)}%"></span></span>
        </button>`).join('')}
      </div>
    </div>`;
  }

  function tabsHtml(lab) {
    const i = current(lab);
    return tabNames(lab).map((name, n) => {
      const task = lab.tasks[n - 1];
      const tick = task ? solved(task) : n > lab.tasks.length && quizDone(lab);
      return `<button class="seg-btn${n === i ? ' active' : ''}" role="tab" aria-selected="${n === i}" onclick="Labs.tab(${n})">${tick ? '<span class="crs-tick" aria-label="solved">✓</span>' : ''}${esc(name)}</button>`;
    }).join('');
  }

  // After a run: tick the tab without redrawing the editor.
  function marks() {
    const lab = LIST.find(l => l.n === open), tabs = host()?.querySelector('.crs-tabs');
    if (!lab || !tabs) return;
    const left = tabs.scrollLeft;
    tabs.innerHTML = tabsHtml(lab);
    tabs.scrollLeft = left;
  }

  function taskHtml(lab, task, n) {
    const s = view[task.title] = view[task.title] || {};
    const files = task.solution.map(code => ({ code }));
    const names = Lecture.used(files);
    const work = `${CodeRun.html(task)}
      <div class="lec-reveal">
        <button class="btn btn-secondary btn-sm" onclick="Labs.reveal('hint')">${s.hint ? 'Hide the hint' : 'Show a hint'}</button>
        <button class="btn btn-secondary btn-sm" onclick="Labs.reveal('sol')">${s.sol ? 'Hide the solution' : 'Show a solution'}</button>
      </div>
      ${s.hint ? `<div class="tip-box">${task.hint}</div>` : ''}
      ${s.sol ? task.solution.map(code => `<div class="code-block">${esc(code)}</div>`).join('') : ''}`;
    return `<div class="step-kicker">Task ${n} of ${lab.tasks.length}</div>
      <h3>${esc(task.name)}</h3>
      ${task.ask}
      ${!names.length ? work : `
      <div class="lec-reveal"><button class="btn btn-secondary btn-sm" aria-expanded="${!!s.funcs}" onclick="Labs.reveal('funcs')">${s.funcs ? 'Hide the functions' : `Functions you’ll need (${names.length})`}</button></div>
      ${!s.funcs ? work : `<div class="fn-split">
        <aside class="fn-panel" aria-label="Functions you’ll need">
          <div class="fn-head">Tap a function for its parameters<button class="fn-close" onclick="Labs.reveal('funcs')" aria-label="Hide the functions">✕</button></div>
          <div class="fn-list">${names.map(name => Lecture.reference(name, s.open?.includes(name))).join('')}</div>
        </aside>
        <div class="fn-work">${work}</div>
      </div>`}`}`;
  }

  function quizHtml(lab) {
    return `<h3>Quick quiz</h3>${lab.quiz.map((q, i) => {
      const got = picked[`${lab.n}:${i}`] || [], done = got.includes(q.ans);
      return `<div class="crs-q"><p><strong>${i + 1}. ${q.q}</strong></p>
        <div class="mcq-opts">${q.opts.map((o, n) => `<button class="mcq-opt${done && n === q.ans ? ' cor' : ''}${got.includes(n) && n !== q.ans ? ' wrg' : ''}" ${done || got.includes(n) ? 'disabled' : ''} onclick="Labs.answer(${i},${n})"><span class="mcq-ol">${'ABCD'[n]}</span><span>${esc(o)}</span></button>`).join('')}</div>
        ${done ? `<div class="mcq-fb c">✓ ${esc(q.exp)}</div>` : got.length ? '<div class="mcq-fb w">Not that one. Try another.</div>' : ''}</div>`;
    }).join('')}`;
  }

  function labHtml(lab) {
    const i = current(lab), task = lab.tasks[i - 1], last = tabNames(lab).length - 1;
    const fn = task && view[task.title]?.funcs;
    return `<div class="topbar"><div class="topbar-title">LABS</div></div>
    <div class="page-wrap lesson-page">
      <div class="step-wrap lec crs-wrap${fn ? ' has-fn' : ''}">
        <button class="btn btn-secondary btn-sm" onclick="Labs.open(null)">← All labs</button>
        <h2 class="crs-title">Lab ${lab.n} · ${esc(lab.title)}</h2>
        <div class="seg crs-tabs" role="tablist">${tabsHtml(lab)}</div>
        <div class="learn-content step-card">
          ${i === 0 ? `<h3>Key ideas</h3>${lab.ideas}<p class="crs-note">The course’s own lab is <a href="${lab.url}" target="_blank" rel="noopener">here</a>. The tasks on this page are the app’s own practice versions.</p>`
            : task ? taskHtml(lab, task, i) : quizHtml(lab)}
        </div>
        <div class="step-nav">
          <button class="btn btn-secondary" onclick="Labs.tab(${i - 1})" ${i === 0 ? 'disabled' : ''}>← Back</button>
          <button class="btn btn-primary" onclick="Labs.tab(${i + 1})" ${i === last ? 'disabled' : ''}>Next →</button>
        </div>
      </div>
    </div>`;
  }

  function show() {
    const el = host(), lab = LIST.find(l => l.n === open);
    el.innerHTML = lab ? labHtml(lab) : listHtml();
    if (!lab) return;
    // on a phone the tabs scroll sideways: keep the current one in sight
    const tabs = el.querySelector('.crs-tabs'), on = tabs.querySelector('.active');
    tabs.scrollLeft = on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
    const task = lab.tasks[current(lab) - 1];
    if (!task) return;
    CodeRun.mount(el, task);
    // redrawing for a hint or solution keeps the open functions open
    el.querySelectorAll('[data-fn]').forEach(d => d.ontoggle = () => {
      view[task.title].open = [...el.querySelectorAll('[data-fn][open]')].map(o => o.dataset.fn);
    });
  }

  function openLab(n) { open = n; show(); window.scrollTo(0, 0); }
  function tab(n) { at[open] = n; show(); window.scrollTo(0, 0); }
  function reveal(what) {
    const lab = LIST.find(l => l.n === open), s = view[lab.tasks[current(lab) - 1].title];
    s[what] = !s[what];
    show();
  }
  function answer(i, n) {
    (picked[`${open}:${i}`] = picked[`${open}:${i}`] || []).push(n);
    show();
  }

  return { add, show, open: openLab, tab, reveal, answer, list: LIST };
})();

// The calls these labs add to the function list (see functions.js for the format).
Object.assign(FUNCS, {
  abort: ['stdlib.h', 'void abort(void);', [], 'Never returns. Ends the program at once with SIGABRT, so a debugger can catch it.'],
  strcmp: ['string.h', 'int strcmp(const char *a, const char *b);', [['a, b', 'The two strings.']], 'Negative if a sorts first, 0 if equal, positive if b sorts first.'],
  snprintf: ['stdio.h', 'int snprintf(char *str, size_t size, const char *format, ...);', [
    ['str', 'Where to write.'], ['size', 'Room in str, counting the final \\0.'], ['format', 'Same as printf().']], 'The length it wanted to write.'],
  fread: ['stdio.h', 'size_t fread(void *ptr, size_t size, size_t n, FILE *stream);', [
    ['ptr', 'Where to put the data.'], ['size', 'Size of one item (1 for bytes).'], ['n', 'Most items to read.'], ['stream', 'The open file.']], 'How many items it read.'],
  fcntl: ['fcntl.h', 'int fcntl(int fd, int cmd, ...);', [
    ['fd', 'The descriptor.'], ['cmd', 'F_GETFL reads its flags, F_SETFL sets them.'], ['...', 'For F_SETFL: the old flags | O_NONBLOCK.']], 'F_GETFL gives the flags; -1 on error.'],
  pthread_detach: ['pthread.h', 'int pthread_detach(pthread_t thread);', [['thread', 'A thread nobody will join. Its memory is freed when it ends.']], '0 on success.'],
  HASH_FIND_STR: ['uthash.h', 'HASH_FIND_STR(head, find_str, out)', [
    ['head', 'The table: your struct pointer.'], ['find_str', 'The string to look for.'], ['out', 'Set to the matching struct, or NULL.']], 'Nothing: the answer is in out.'],
  HASH_ADD_STR: ['uthash.h', 'HASH_ADD_STR(head, keyfield, add)', [
    ['head', 'The table.'], ['keyfield', 'The NAME of the string field in your struct.'], ['add', 'Pointer to the struct to add.']], 'Nothing.'],
  HASH_SORT: ['uthash.h', 'HASH_SORT(head, cmp)', [['head', 'The table.'], ['cmp', 'int cmp(struct x *a, struct x *b), like strcmp.']], 'Nothing: the table is now in order.'],
  EVP_sha256: ['openssl/evp.h', 'const EVP_MD *EVP_sha256(void);', [], 'The SHA-256 hash, to hand to EVP_DigestVerifyInit().'],
  EVP_MD_CTX_new: ['openssl/evp.h', 'EVP_MD_CTX *EVP_MD_CTX_new(void);', [], 'A new digest context, or NULL.'],
  EVP_MD_CTX_free: ['openssl/evp.h', 'void EVP_MD_CTX_free(EVP_MD_CTX *ctx);', [['ctx', 'The context to free.']], 'Nothing.'],
  EVP_DigestVerifyInit: ['openssl/evp.h', 'int EVP_DigestVerifyInit(EVP_MD_CTX *ctx, EVP_PKEY_CTX **pctx, const EVP_MD *type, ENGINE *e, EVP_PKEY *pkey);', [
    ['ctx', 'From EVP_MD_CTX_new().'], ['pctx', 'NULL.'], ['type', 'EVP_sha256().'], ['e', 'NULL.'], ['pkey', 'The signer’s public key.']], '1 on success.'],
  EVP_DigestVerifyUpdate: ['openssl/evp.h', 'int EVP_DigestVerifyUpdate(EVP_MD_CTX *ctx, const void *d, size_t cnt);', [
    ['ctx', 'The context.'], ['d', 'The message bytes.'], ['cnt', 'How many.']], '1 on success.'],
  EVP_DigestVerifyFinal: ['openssl/evp.h', 'int EVP_DigestVerifyFinal(EVP_MD_CTX *ctx, const unsigned char *sig, size_t siglen);', [
    ['ctx', 'The context.'], ['sig', 'The signature bytes.'], ['siglen', 'How many.']], '1 = valid, 0 = not valid, anything else = error.'],
  PEM_read_PUBKEY: ['openssl/pem.h', 'EVP_PKEY *PEM_read_PUBKEY(FILE *fp, EVP_PKEY **x, pem_password_cb *cb, void *u);', [
    ['fp', 'The open PEM file.'], ['x', 'NULL.'], ['cb, u', 'For a passphrase. NULL here.']], 'The key, or NULL.'],
});
