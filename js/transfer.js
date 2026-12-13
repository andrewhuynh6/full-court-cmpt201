// FULL COURT — Move progress between devices with a "save code": copy it on one, paste it on the other.
// Nothing is sent anywhere; the code is the saved game, squeezed with gzip.

const BACKUP_KEY = 'fullcourt_v1_before_import';

async function pipeBytes(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

async function makeSaveCode() {
  const zipped = await pipeBytes(new TextEncoder().encode(JSON.stringify(AppState)), new CompressionStream('gzip'));
  let bin = '';
  zipped.forEach(b => { bin += String.fromCharCode(b); });
  return 'FC1.' + btoa(bin);
}

// Returns the saved game in the code, or throws if it is not one.
async function readSaveCode(code) {
  const text = code.replace(/\s+/g, '');
  if (!text.startsWith('FC1.')) throw new Error('not a save code');
  const bytes = Uint8Array.from(atob(text.slice(4)), ch => ch.charCodeAt(0));
  const json = new TextDecoder().decode(await pipeBytes(bytes, new DecompressionStream('gzip')));
  // a code can come from anywhere, and names are drawn as HTML: strip what could turn into markup
  const save = JSON.parse(json, (key, v) => typeof v !== 'string' ? v : v.replace(key === 'id' ? /[<>"'`]/g : /[<>"`]/g, ''));
  if (!save?.player || typeof save.player.xp !== 'number' || !Array.isArray(save.collection)) throw new Error('not a save code');
  return save;
}

const saveSummary = s => `Level ${Number(s.player.level) || 1}, ${Number(s.stats?.lessonsCompleted) || 0} lessons done, ${s.collection.length} cards`;

const transferPanelHtml = () => `<div class="panel"><div class="panel-title">${icon('layers', 20)} Move to another device</div>
  <div class="home-note">Copy your save here, then paste it on the other device.</div>
  <div class="transfer-row"><button class="btn btn-secondary btn-sm" onclick="showCopySave()">Copy save code</button>
    <button class="btn btn-secondary btn-sm" onclick="showPasteSave()">Paste save code</button></div></div>`;

function transferDialog(title, body) {
  document.getElementById('transferDialog')?.remove();
  const d = document.createElement('dialog');
  d.id = 'transferDialog';
  d.innerHTML = `<h3>${title}</h3>${body}<button class="btn btn-secondary btn-sm transfer-close">Close</button>`;
  d.querySelector('.transfer-close').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  d.showModal();
  return d;
}

async function showCopySave() {
  const d = transferDialog('Your save code', `<p>${saveSummary(AppState)}. Send this code to your other device (AirDrop, Notes or email), then choose <b>Paste save code</b> there.</p>
    <textarea readonly rows="5" aria-label="Save code" placeholder="Making your code…"></textarea>
    <div class="transfer-row"><button class="btn btn-primary btn-sm" data-a="copy" disabled>Copy</button>
    <button class="btn btn-secondary btn-sm" data-a="share" hidden>Share…</button></div><p class="transfer-msg" role="status"></p>`);
  const box = d.querySelector('textarea'), copy = d.querySelector('[data-a=copy]'), share = d.querySelector('[data-a=share]'), msg = d.querySelector('.transfer-msg');
  try { box.value = await makeSaveCode(); }
  catch { msg.textContent = 'This browser is too old to make a code. Update it and try again.'; return; }
  copy.disabled = false;
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(box.value); msg.textContent = 'Copied. Paste it on your other device.'; }
    catch { box.select(); msg.textContent = 'Press and hold the selected code, then choose Copy.'; }
  };
  if (navigator.share) {
    share.hidden = false;
    share.onclick = () => navigator.share({ text: box.value }).catch(() => {});   // closing the share sheet is fine
  }
}

function showPasteSave() {
  const d = transferDialog('Paste your save code', `<p>Paste the code from your other device.</p>
    <textarea rows="5" aria-label="Save code" placeholder="FC1.…" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
    <p class="transfer-msg" role="status"></p>
    <div class="transfer-row"><button class="btn btn-primary btn-sm" data-a="load">Load this save</button></div>`);
  const box = d.querySelector('textarea'), load = d.querySelector('[data-a=load]'), msg = d.querySelector('.transfer-msg');
  let ready = null;   // the save waiting for a second tap
  box.oninput = () => { ready = null; load.textContent = 'Load this save'; msg.textContent = ''; };
  load.onclick = async () => {
    if (!ready) {
      try { ready = await readSaveCode(box.value); }
      catch { msg.textContent = 'That is not a complete save code. Copy it again and paste the whole thing.'; return; }
      msg.textContent = `This will replace the save on this device (${saveSummary(AppState)}) with: ${saveSummary(ready)}.`;
      load.textContent = 'Yes, replace it';
      return;
    }
    localStorage.setItem(BACKUP_KEY, localStorage.getItem(STATE_KEY) || '');   // kept in case it was the wrong way round
    localStorage.setItem(STATE_KEY, JSON.stringify(ready));
    location.reload();
  };
}
