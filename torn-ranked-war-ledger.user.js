// ==UserScript==
// @name         Torn Ranked War Ledger
// @author       Nogs234
// @version      6.0.1
// @description  Universal ranked war payout calculator, pay-run checklist & dynamic report generator for Torn PDA and desktop
// @match        https://www.torn.com/factions.php*
// @match        https://www.torn.com/war.php*
// @match        https://torn.com/factions.php*
// @match        https://torn.com/war.php*
// @updateURL    https://raw.githubusercontent.com/psj-hue/torn-ranked-war-ledger/main/torn-ranked-war-ledger.user.js
// @downloadURL  https://raw.githubusercontent.com/psj-hue/torn-ranked-war-ledger/main/torn-ranked-war-ledger.user.js
// @run-at       document-end
// @grant        none
// ==/UserScript==
(() => {
'use strict';
// Nogs234 was here :)
if (window.top !== window.self || document.getElementById('rw-ledger')) return;

function showFatal(err) {
  try {
    console.error('[RW Ledger]', err);
    const b = document.createElement('div');
    b.id = 'rw-ledger-err';
    b.textContent = 'War Ledger error: ' + (err?.message || err);
    b.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#401a22;color:#ffb4c2;border:1px solid #ff8b98;padding:10px 12px;border-radius:10px;font:13px/1.35 system-ui;max-width:85vw;box-shadow:0 8px 24px rgba(0,0,0,.6)';
    b.onclick = () => b.remove();
    (document.body || document.documentElement).append(b);
  } catch {}
}

try {
const PDA_TOKEN = '###PDA-APIKEY###';
const KEY_RE = /^[a-zA-Z0-9]{16}$/;
const STORE = {
  key: 'rwledger.apikey',
  pin: 'rwledger.pin',
  prices: 'rwledger.prices',
  settings: fid => 'rwledger.settings.' + fid,
  war: (fid, wid) => 'rwledger.v1.' + fid + '.' + wid,
  legacyWar: (fid, wid) => 'valerosa.v1.' + fid + '.' + wid
};
const THEMES = {
  mint: {accent: '#4fe3be', soft: '#143832', ink: '#06231e', glow: '#2a6b60'},
  blue: {accent: '#6bb8ff', soft: '#142e4d', ink: '#071c33', glow: '#2d5c8f'},
  amber: {accent: '#ffbf5e', soft: '#402e14', ink: '#291a04', glow: '#755422'},
  crimson: {accent: '#ff7b8a', soft: '#421922', ink: '#2b060d', glow: '#7a2f3d'}
};
const PRESETS = [100, 90, 85, 80, 75];
const DEFAULT_SETTINGS = {
  memberPct: 90, reserve: '0', mode: 'hits', hitWeight: 50, minHits: 0,
  signoff: '', motto: '', goal: '', showMvp: true, format: 'plain',
  theme: 'mint', corner: 'tr', onboarded: false
};
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
const ROMAN = {i: 1, ii: 2, iii: 3, iv: 4};
const IS_MOBILE = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '');

const host = document.createElement('div');
host.id = 'rw-ledger';
host.style.cssText = 'position:static;display:block;';
(document.body || document.documentElement).append(host);
const root = host.attachShadow({mode: 'closed'});
root.innerHTML = `<style>
:host{all:initial;--bg:#0d131a;--surface:#131c26;--surface2:#1b2735;--line:#2b3d52;--text:#f0f6fc;--muted:#9fb4c8;--accent:#4fe3be;--accent-soft:#143832;--accent-ink:#06231e;--accent-glow:#2a6b60;--warn:#ffd07b;--warn-soft:#3d2f14;--bad:#ff8b98;--bad-soft:#401a22;font:14.5px/1.42 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--text)}
*{box-sizing:border-box}.num{font-variant-numeric:tabular-nums}
aside,main{position:fixed;top:10px;right:10px;z-index:2147483646;transform-origin:top left;background:#0d131a;background:var(--bg);border:1px solid var(--line);border-radius:18px;box-shadow:0 16px 48px rgba(0,0,0,.62);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
aside{background:#131c26;background:var(--surface)}main{padding:0 14px 18px}
header,.row,nav,.slip-head,.group{display:flex;align-items:center;gap:7px;justify-content:space-between}
header{position:sticky;top:0;z-index:4;margin:0 -14px;padding:10px 14px;background:rgba(19,28,38,.96);border-bottom:1px solid var(--line)}
.brand{display:flex;flex-direction:column;min-width:0;flex:1;line-height:1.15}
.brand span{font-size:13.5px;font-weight:800;letter-spacing:.9px;color:var(--accent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand small{font-size:11px;font-weight:600;color:var(--muted);margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
button,input,select,textarea,a{font:inherit;color:inherit;background:var(--surface2);border:1px solid var(--line);padding:9px 11px;border-radius:10px;min-width:0;min-height:42px}
button,a,summary{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button,a{font-size:13.5px;font-weight:650;text-decoration:none;flex-shrink:0;text-align:center}
button:active,a:active{opacity:.68}button:disabled{opacity:.42;cursor:default}
.hot{background:#4fe3be;background:var(--accent);color:#06231e;color:var(--accent-ink);border-color:transparent;font-weight:750}
.warn-btn{background:var(--warn-soft);color:var(--warn);border-color:#6f5525}
.danger-btn{background:var(--bad-soft);color:var(--bad);border-color:#70313d}
.ghost{background:transparent;border-color:var(--line);color:var(--muted);padding:5px 9px;min-height:32px;font-size:12px}
.icon-btn{padding:4px 8px;min-height:34px;min-width:34px;font-size:13px;background:var(--surface2);color:var(--muted)}
input,select,textarea{width:100%;font-size:15.5px;background:#0f1720}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--accent)}
input[type="checkbox"]{width:19px;height:19px;min-height:19px;padding:0;accent-color:var(--accent);flex-shrink:0}
textarea{height:120px}small,label{display:block;color:var(--muted);font-size:12.5px;overflow-wrap:anywhere}
label{margin:7px 0;flex:1}label.check{display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--text);margin:8px 0}
nav,select{margin:6px 0}section{border-top:1px solid #1f2e3f;padding:11px 0;display:flex;align-items:center;gap:9px;justify-content:space-between}
section>div.info{flex:1;min-width:0}strong{font-size:21px;color:var(--accent);font-variant-numeric:tabular-nums}
p{margin:6px 0}b{overflow-wrap:anywhere}summary{padding:9px 0;color:var(--accent);font-weight:650;font-size:13.5px}
[hidden]{display:none!important}
#open{width:100%;font-size:14px;font-weight:800;padding:12px 15px;white-space:nowrap;border-radius:16px}
#slip{padding:12px;width:100%}#slip:empty{display:none}
.slip-head{margin-bottom:5px;gap:6px}.slip-head small{margin:0;color:var(--accent);font-weight:700;font-size:11.5px}
.slip-amt{font-size:24px;font-weight:800;color:var(--accent);margin:2px 0 6px;font-variant-numeric:tabular-nums}
.slip-confirm{background:var(--accent-soft);border:1px solid var(--accent-glow);border-radius:11px;padding:8px;margin-top:6px}
.slip-confirm small{color:var(--text);margin-bottom:6px;text-align:center}
#msg{color:var(--warn);white-space:pre-wrap;margin:6px 0;font-size:12.5px}#msg.ok,#inlineMsg.ok{color:var(--accent)}
#msg:empty,#inlineMsg:empty{display:none}#inlineMsg{color:var(--warn);font-size:12.5px;margin:4px 0;white-space:pre-wrap}
.card{padding:12px 13px;border-radius:14px;background:linear-gradient(145deg,var(--surface2),var(--surface));margin:9px 0;border:1px solid var(--line)}
.card.hero{background:linear-gradient(135deg,var(--accent-soft),var(--surface));border-color:var(--accent-glow)}
.card.est{background:linear-gradient(135deg,var(--warn-soft),var(--surface));border-color:#6d5324}
.badge{display:inline-block;padding:1px 7px;border-radius:99px;font-size:10.5px;font-weight:750;background:var(--accent-soft);color:var(--accent);vertical-align:middle;white-space:nowrap}
.badge.est{background:var(--warn-soft);color:var(--warn)}.badge.top{background:#3a2f15;color:#ffd07b}
.badge.adj{background:#213452;color:#8cc7ff}.badge.excl{background:#2b2736;color:#c3b2e3}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}
.grid div{background:var(--surface);padding:9px 10px;border-radius:11px;border:1px solid #223142;overflow-wrap:anywhere}
.grid small{font-size:11.5px;margin-bottom:1px}.grid b{font-size:15px;font-variant-numeric:tabular-nums}
.tabs{gap:4px;margin:8px 0;background:var(--surface);padding:4px;border-radius:12px;border:1px solid var(--line)}
.tabs button{flex:1;padding:7px 2px;font-size:12px;min-height:36px;white-space:nowrap;background:transparent;border-color:transparent;color:var(--muted);border-radius:8px}
.tabs button.active{background:var(--accent);color:var(--accent-ink);font-weight:800}
nav button,.wide{flex:1;width:100%}
.split-bar{display:flex;height:10px;border-radius:99px;overflow:hidden;background:#0b1117;margin:8px 0 4px;border:1px solid #25364a}
.split-bar>i{display:block;height:100%}.sb-res{background:var(--warn)}.sb-mem{background:var(--accent)}.sb-vault{background:#486581}
.split-legend{display:flex;justify-content:space-between;gap:6px;font-size:11.5px;color:var(--muted);margin-bottom:4px;flex-wrap:wrap}
.split-legend span b{color:var(--text);font-variant-numeric:tabular-nums}
.pills{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0}
.pills button{flex:1;min-height:34px;padding:4px 6px;font-size:12px;border-radius:8px;white-space:nowrap}
.pills button.active{background:var(--accent-soft);color:var(--accent);border-color:var(--accent)}
progress{width:100%;accent-color:var(--accent);height:8px;margin:6px 0}
.m-row.paid-row{opacity:.68}.m-row.zero-row{opacity:.48}
.avatar{width:34px;height:34px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:800;color:#fff}
.share-track{height:3px;border-radius:99px;background:#1c2938;overflow:hidden;margin:4px 0 3px}
.share-track i{display:block;height:100%;background:var(--accent)}.paid-row .share-track i{background:#5d8c82}
.amt{font-weight:750;font-size:14.5px;color:var(--text);font-variant-numeric:tabular-nums}.due-row .amt{color:var(--accent)}
.paid-tag{color:var(--accent);font-weight:600;font-size:11.5px}
.group{padding:5px 10px;margin:10px 0 2px;border-radius:8px;font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;background:var(--surface);color:var(--muted)}
.group-due{background:var(--accent-soft);color:var(--accent);border:1px solid var(--accent-glow)}
.group-paid{background:#12222c;color:#8cb8ad}.group-zero{background:#111923;color:#7e93a8}
.est-box{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px;margin:7px 0}
.rule-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.theme-dots{display:flex;gap:8px;margin:6px 0}.dot{width:30px;height:30px;min-height:30px;padding:0;border-radius:99px;border:2px solid transparent}
.dot.active{border-color:#fff;transform:scale(1.08)}
.hist-row{padding:9px 0;border-top:1px solid #1f2e3f}
.privacy{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0}
.privacy small{font-size:12px;line-height:1.45}
#preview{height:240px;font:13px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;background:#0a1016;padding:11px}
#parts button{margin-bottom:5px}#backup{font-size:12.5px;margin-top:8px}
#toastWrap{position:sticky;bottom:0;z-index:8;margin:8px -4px -8px;padding:9px 12px;border-radius:12px;background:#1d2f42;border:1px solid var(--accent-glow);box-shadow:0 8px 24px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;font-weight:600}
#toastWrap button{min-height:30px;padding:4px 10px;font-size:12px}
#asideToast{margin:8px 8px 0;padding:7px 10px;border-radius:10px;font-size:12px;font-weight:650;background:var(--accent-soft);border:1px solid var(--accent-glow);color:var(--text);display:flex;align-items:center;justify-content:space-between;gap:6px}
#asideToast button{min-height:26px;padding:2px 8px;font-size:11.5px}
#modalBack{position:sticky;bottom:0;left:0;z-index:12;margin:8px -14px -18px;padding:14px;background:rgba(5,9,14,.92);border-top:1px solid var(--accent-glow);border-radius:16px 16px 0 0;box-shadow:0 -12px 32px rgba(0,0,0,.6)}
.modal-card h3{margin:0 0 6px;font-size:16px;color:var(--text)}.modal-card p{margin:0 0 10px;font-size:13.5px;color:var(--muted);white-space:pre-wrap}
.onboard{background:linear-gradient(145deg,var(--accent-soft),var(--surface));border:1px solid var(--accent-glow);border-radius:14px;padding:13px;margin:8px 0}
.onboard h3{margin:0 0 4px;font-size:15px;color:var(--accent)}.lock-note{font-size:11.5px;color:var(--warn);font-weight:600}
</style>
<aside>
  <div id="asideToast" hidden><span id="asideToastText"></span><button id="asideToastAct" class="hot" hidden>Undo</button></div>
  <div id="slip"></div>
  <button class="hot" id="open">War Ledger</button>
</aside>
<main hidden>
  <header>
    <div class="brand"><span id="brandTitle">RANKED WAR LEDGER</span><small id="brandSub">Local • Zero servers</small></div>
    <button id="cornerBtn" class="icon-btn" title="Move corner">↗</button>
    <button id="close" class="ghost">Hide</button>
  </header>
  <div id="keyBox" class="card" hidden>
    <b>Enter your Torn API key</b>
    <small>Stored strictly on this device. Needs <b>Limited Access</b> with Faction API permission. (In Torn PDA, enable API key substitution to skip this.)</small>
    <nav><input id="keyInput" type="password" autocomplete="off" placeholder="16-character API key" maxlength="32"><button id="saveKey" class="hot">Save</button></nav>
  </div>
  <div id="onboardBox" class="onboard" hidden></div>
  <button class="wide hot" hidden id="fresh"></button>
  <div id="choose" hidden>
    <select id="wars" aria-label="Choose war"></select>
    <details id="history"><summary>More wars &amp; report lookup</summary>
      <nav><button id="prev">Newer</button><button id="reload">Refresh</button><button id="next">Older</button></nav>
      <small>Paste a ranked war report link, rankID=12345, or war ID number.</small>
      <nav><input id="wid" placeholder="Report link or number"><button id="go">Find</button></nav>
    </details>
  </div>
  <div id="msg" role="status"></div>
  <div id="report"></div>
  <nav id="mainTabs" class="tabs" hidden>
    <button id="tabSplit">Split</button>
    <button id="tabMembers">Members</button>
    <button id="tabShare">Share</button>
    <button id="tabSetup">Setup</button>
  </nav>
  <div id="splitPane" hidden>
    <div id="estWrap"></div>
    <label>War sales ($) · e.g. 300m, 1.2b, or 300,000,000<input id="gross" placeholder="Total received" autocomplete="off" spellcheck="false" maxlength="32"></label>
    <div class="pills" id="whatIfPills" aria-label="Quick sales preview"></div>
    <label>Expenses ($) · leave at 0 for net profit<input id="cost" autocomplete="off" spellcheck="false" maxlength="32"></label>
    <div class="card" id="splitCard">
      <div class="row"><small style="margin:0;font-weight:700;color:var(--text)">Split &amp; Reserve</small><span id="lockBadge" class="lock-note" hidden>Locked</span></div>
      <div class="split-bar"><i class="sb-res" id="barRes" style="width:0%"></i><i class="sb-mem" id="barMem" style="width:90%"></i><i class="sb-vault" id="barVault" style="width:10%"></i></div>
      <div class="split-legend" id="splitLegend"></div>
      <div class="pills" id="presetPills"></div>
      <div id="customRules" hidden>
        <div class="rule-grid">
          <label>Members share (%)<input id="wPct" inputmode="decimal" maxlength="6" placeholder="e.g. 82.5"></label>
          <label>Flat reserve ($)<input id="wRes" autocomplete="off" spellcheck="false" maxlength="24" placeholder="0"></label>
        </div>
        <div class="rule-grid">
          <label>Min hits (0 = all)<input id="wMin" inputmode="numeric" maxlength="5"></label>
          <label>Method<select id="wMode">
            <option value="hits">Hits only</option>
            <option value="score">Score only</option>
            <option value="hybrid">Hybrid</option>
          </select></label>
        </div>
        <label id="wHybridWrap" hidden>Hits weight (%) · rest is score<input id="wHitW" inputmode="numeric" maxlength="3"></label>
      </div>
    </div>
    <div id="result"></div>
  </div>
  <div id="membersPane" hidden>
    <div id="balance"></div>
    <input id="search" type="search" placeholder="Find a name or player ID">
    <nav>
      <select id="filter" aria-label="Filter members">
        <option value="all">Everyone</option>
        <option value="due">Unpaid</option>
        <option value="paid">Paid</option>
        <option value="zero">Zero / excl.</option>
      </select>
      <select id="sort" aria-label="Sort members">
        <option value="hits">Most hits</option>
        <option value="score">Most score</option>
        <option value="amount">Highest payout</option>
        <option value="name">Name</option>
        <option value="fewest">Fewest hits</option>
      </select>
    </nav>
    <div id="queue"></div>
  </div>
  <div id="exportsPane" hidden></div>
  <div id="setupPane" hidden></div>
  <textarea id="backup" hidden readonly aria-label="Manual copy text"></textarea>
  <div id="toastWrap" hidden><span id="toastText"></span><button id="toastAct" class="hot" hidden>Undo</button></div>
  <div id="modalBack" hidden></div>
</main>`;

const $ = s => root.querySelector(s);
const el = id => $('#' + id);
const msg = (t, ok = false) => { const m = el('msg'); m.textContent = t; m.className = ok ? 'ok' : ''; };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const money = n => (n < 0n ? '-$' + (-n).toLocaleString('en-US') : '$' + n.toLocaleString('en-US'));
const date = t => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' TCT';
const shortDate = t => new Date(t * 1000).toISOString().slice(5, 16).replace('T', ' ') + ' TCT';
const hitsLabel = n => n + (n === 1 ? ' hit' : ' hits');
const valid = n => Number.isSafeInteger(n) && n > 0;
function check(ok, error) { if (!ok) throw Error(error); }
function readStorage(k) { try { return localStorage.getItem(k); } catch { return null; } }
function writeStorage(k, v) { try { localStorage.setItem(k, v); } catch { throw Error('Could not save on this device. Check browser storage.'); } }
function removeStorage(k) { try { localStorage.removeItem(k); } catch {} }

let toastTimer = null, toastAction = null;
function toast(text, actionLabel, onAction, inAside = false) {
  clearTimeout(toastTimer);
  toastAction = onAction || null;
  const wrap = inAside ? el('asideToast') : el('toastWrap');
  (inAside ? el('toastWrap') : el('asideToast')).hidden = true;
  (inAside ? el('asideToastText') : el('toastText')).textContent = text;
  const act = inAside ? el('asideToastAct') : el('toastAct');
  if (actionLabel && onAction) {
    act.textContent = actionLabel;
    act.hidden = false;
    act.onclick = () => { wrap.hidden = true; const fn = toastAction; toastAction = null; if (fn) fn(); };
  } else act.hidden = true;
  wrap.hidden = false;
  toastTimer = setTimeout(() => { wrap.hidden = true; toastAction = null; }, actionLabel ? 5500 : 2600);
}

const flashTimers = new WeakMap();
function flash(btn, text) {
  if (!btn || !btn.isConnected) return;
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;
  btn.textContent = text;
  clearTimeout(flashTimers.get(btn));
  flashTimers.set(btn, setTimeout(() => { if (btn.isConnected) btn.textContent = btn.dataset.label; }, 1500));
}

function askConfirm({title, body, okText = 'Confirm', cancelText = 'Cancel', danger = false}) {
  return new Promise(resolve => {
    const back = el('modalBack');
    back.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(body)}</p><nav><button id="mCancel">${esc(cancelText)}</button><button id="mOk" class="${danger ? 'danger-btn' : 'hot'}">${esc(okText)}</button></nav></div>`;
    back.hidden = false;
    const done = val => { back.hidden = true; back.replaceChildren(); resolve(val); };
    el('mCancel').onclick = () => done(false);
    el('mOk').onclick = () => done(true);
  });
}

function openAdjModal(m) {
  const ex = ledger.adjustments?.[m.id] || {amount: '0', note: ''};
  const back = el('modalBack');
  back.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true">
    <h3>Adjust payout · ${esc(m.name)}</h3>
    <small>Bonus: <b>+10m</b> · Deduction: <b>-5m</b> · Clear: <b>0</b>. Comes from or returns to the vault.</small>
    <label>Adjustment ($)<input id="adjAmt" value="${esc(ex.amount === '0' ? '' : ex.amount)}" placeholder="+10m or -5m"></label>
    <label>Reason<input id="adjNote" maxlength="60" value="${esc(ex.note || '')}" placeholder="e.g. War caller bonus"></label>
    <small id="adjErr" style="color:var(--bad)"></small>
    <nav><button id="adjCancel">Cancel</button>${ex.amount && ex.amount !== '0' ? '<button id="adjClear" class="danger-btn">Clear</button>' : ''}<button id="adjSave" class="hot">Apply</button></nav>
  </div>`;
  back.hidden = false;
  const close = () => { back.hidden = true; back.replaceChildren(); };
  el('adjCancel').onclick = close;
  if (el('adjClear')) el('adjClear').onclick = () => { if (ledger.adjustments) delete ledger.adjustments[m.id]; close(); render(); toast('Cleared adjustment'); };
  el('adjSave').onclick = () => {
    try {
      const raw = el('adjAmt').value.trim();
      const val = raw ? signedDollars(raw) : 0n;
      ledger.adjustments = ledger.adjustments || {};
      if (val === 0n) delete ledger.adjustments[m.id];
      else ledger.adjustments[m.id] = {amount: String(val), note: el('adjNote').value.trim()};
      close(); render(); toast(val === 0n ? 'Cleared adjustment' : 'Updated adjustment');
    } catch (e) { el('adjErr').textContent = e.message; }
  };
}

function getApiKey() {
  if (KEY_RE.test(PDA_TOKEN)) return PDA_TOKEN;
  const s = (readStorage(STORE.key) || '').trim();
  return KEY_RE.test(s) ? s : '';
}
const hasPdaKey = () => KEY_RE.test(PDA_TOKEN);
function clampInt(v, min, max, fb) { const n = parseInt(String(v), 10); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fb; }
function parsePctBp(v, fb = 9000n) {
  const s = String(v ?? '').trim().replace(/%$/, '');
  if (!s) return fb;
  const m = s.match(/^(\d{1,3})(?:\.(\d{1,2}))?$/);
  check(!!m, 'Enter a percentage from 0 to 100 (up to 2 decimals).');
  const bp = BigInt(m[1]) * 100n + BigInt((m[2] || '').padEnd(2, '0'));
  check(bp >= 0n && bp <= 10000n, 'Percentage must be between 0 and 100.');
  return bp;
}
const bpToPct = bp => { const f = String(bp % 100n).padStart(2, '0').replace(/0+$/, ''); return f ? (bp / 100n) + '.' + f : String(bp / 100n); };
function dollars(s) {
  s = String(s).trim().replace(/^\$/, '');
  const sh = s.match(/^(\d+)(?:\.(\d+))?\s*([kmb])$/i);
  if (sh) {
    const n = {k: 3, m: 6, b: 9}[sh[3].toLowerCase()], fr = sh[2] || '';
    check(fr.length <= n, 'Use whole dollars.');
    return BigInt(sh[1] + fr.padEnd(n, '0'));
  }
  check(/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s), 'Enter whole dollars, e.g. 125,000,000.');
  return BigInt(s.replace(/,/g, ''));
}
function signedDollars(s) { s = String(s).trim(); const neg = s.startsWith('-'); const v = dollars(s.replace(/^[+-]/, '').trim()); return neg ? -v : v; }
function compact(x) {
  const neg = x < 0n ? '-' : '', a = x < 0n ? -x : x;
  if (a < 1000000n) return neg + money(a);
  const mH = (a + 5000n) / 10000n;
  if (mH < 100000n) return neg + money(mH / 100n) + '.' + String(mH % 100n).padStart(2, '0') + 'M';
  const bH = (a + 5000000n) / 10000000n;
  return neg + money(bH / 100n) + '.' + String(bH % 100n).padStart(2, '0') + 'B';
}
function toHundredths(v) {
  if (v === null || v === undefined || v === '') return 0n;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1e15) return 0n;
  const [w, f] = n.toFixed(2).split('.');
  return BigInt(w) * 100n + BigInt(f || '00');
}
const fmtScore = h => { const f = String(h % 100n).padStart(2, '0'); return (h / 100n).toLocaleString('en-US') + (f === '00' ? '' : '.' + f.replace(/0$/, '')); };
function durationText(sec) {
  const s = Math.max(0, Math.floor(sec)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return [d ? d + 'd' : '', (h || d) ? h + 'h' : '', m + 'm'].filter(Boolean).join(' ');
}
function parseRank(s) {
  if (!s || typeof s !== 'string') return null;
  const m = s.trim().match(/^(bronze|silver|gold|platinum|diamond)(?:\s+(i|ii|iii|iv|[1-4]))?$/i);
  if (!m) return null;
  const tier = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), tIdx = TIERS.indexOf(m[1].toLowerCase()), rd = (m[2] || '').toLowerCase();
  return {raw: s.trim(), tier, tIdx, order: tIdx * 4 + (ROMAN[rd] || (rd ? Number(rd) : 0))};
}
function describeRankChange(rank, winner, teamId, oppName) {
  if (!rank?.after) return '';
  const a = parseRank(rank.after), b = parseRank(rank.before);
  if (a && b) {
    if (a.order === b.order) return 'We remained in ' + a.raw + ' (' + b.raw + ' → ' + a.raw + '), holding our place in the ' + a.tier + ' tier.';
    if (a.order > b.order) return a.tIdx > b.tIdx ? 'We promoted out of ' + b.tier + ' and climbed into ' + a.raw + '! Huge milestone.' : 'We climbed within the ' + a.tier + ' tier, advancing from ' + b.raw + ' to ' + a.raw + '!';
    return a.tIdx < b.tIdx ? 'We moved down from ' + b.raw + ' into ' + a.raw + ' — tough matchup against ' + oppName + ', regrouping for next war.' : 'We slipped within the ' + a.tier + ' tier from ' + b.raw + ' to ' + a.raw + (winner === teamId ? '.' : ' — we will push back up next war.');
  }
  return rank.before === rank.after ? 'We remained at ' + rank.after + '.' : rank.before ? 'Our rank changed from ' + rank.before + ' to ' + rank.after + '.' : 'We finished at ' + rank.after + '.';
}
const avatarColor = id => 'hsl(' + [165, 200, 220, 260, 290, 335, 22, 42][Math.abs(id) % 8] + ',48%,36%)';
const initials = n => { const p = String(n).replace(/[^a-zA-Z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean); return p.length ? (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toUpperCase() : '?'; };
function applyTheme(name) {
  const t = THEMES[name] || THEMES.mint;
  host.style.setProperty('--accent', t.accent);
  host.style.setProperty('--accent-soft', t.soft);
  host.style.setProperty('--accent-ink', t.ink);
  host.style.setProperty('--accent-glow', t.glow);
}
const CORNER_ICONS = {tr: '↗', br: '↘', tl: '↖', bl: '↙'}, CORNER_ORDER = ['tr', 'br', 'bl', 'tl'];
function rulesSummary(r) {
  const bp = parsePctBp(r.memberPct, 9000n);
  const modeStr = r.mode === 'score' ? 'Score only' : r.mode === 'hybrid' ? (r.hitWeight + '% H / ' + (100 - r.hitWeight) + '% S') : 'Hits only';
  return bpToPct(bp) + '/' + bpToPct(10000n - bp) + ' · ' + modeStr + (r.minHits > 0 ? ' · Min ' + r.minHits + ' hits' : '');
}

function settle(listIn, net, rules, adjustments) {
  check(net > 0n, 'Positive net profit required.');
  const reserve = String(rules.reserve || '0').trim() ? dollars(rules.reserve) : 0n;
  check(reserve <= net, 'Flat reserve exceeds net profit by ' + money(reserve - net) + '.');
  const dist = net - reserve, mBp = parsePctBp(rules.memberPct, 9000n), basePool = dist * mBp / 10000n;
  const minHits = clampInt(rules.minHits, 0, 100000, 0), mode = rules.mode || 'hits', hitWeight = clampInt(rules.hitWeight, 0, 100, 50);
  const enriched = listIn.map(m => {
    const scoreH = toHundredths(m.score), hasMin = m.attacks >= minHits, adjObj = adjustments?.[m.id];
    let adj = 0n, adjNote = '';
    if (adjObj?.amount) { try { adj = BigInt(adjObj.amount); adjNote = String(adjObj.note || ''); } catch {} }
    return {...m, scoreH, hasMin, excluded: false, weight: 0n, baseAmount: 0n, adj, adjNote, amount: 0n, rem: 0n};
  });
  const anyScore = enriched.some(m => m.scoreH > 0n && m.hasMin);
  let effectiveMode = mode, note = '';
  if ((mode === 'score' || mode === 'hybrid') && !anyScore) { effectiveMode = 'hits'; note = 'No score data reported — fell back to Hits only.'; }
  const active = enriched.filter(m => effectiveMode === 'score' ? (m.scoreH > 0n && m.hasMin) : (m.attacks > 0 && m.hasMin));
  for (const m of enriched) if (!m.hasMin && (effectiveMode === 'score' ? m.scoreH > 0n : m.attacks > 0)) m.excluded = true;
  const eligHits = active.reduce((s, m) => s + m.attacks, 0), eligScoreH = active.reduce((s, m) => s + m.scoreH, 0n);
  if (basePool > 0n) {
    check(active.length > 0 && (effectiveMode === 'score' ? eligScoreH > 0n : eligHits > 0), 'No members qualify with the current payout rules.');
    let totalW = 0n;
    if (effectiveMode === 'hits') { totalW = BigInt(eligHits); for (const m of active) m.weight = BigInt(m.attacks); }
    else if (effectiveMode === 'score') { totalW = eligScoreH; for (const m of active) m.weight = m.scoreH; }
    else {
      const H = BigInt(eligHits), S = eligScoreH, hw = BigInt(hitWeight), sw = BigInt(100 - hitWeight);
      totalW = 100n * H * S;
      for (const m of active) m.weight = hw * BigInt(m.attacks) * S + sw * m.scoreH * H;
    }
    let left = basePool;
    for (const m of active) { const sh = basePool * m.weight; m.baseAmount = sh / totalW; m.rem = sh % totalW; left -= m.baseAmount; }
    const ranked = [...active].sort((a, b) => (b.rem > a.rem ? 1 : b.rem < a.rem ? -1 : a.id - b.id));
    for (let i = 0; i < Number(left); i++) ranked[i].baseAmount++;
    check(enriched.reduce((s, m) => s + m.baseAmount, 0n) === basePool, 'Allocation error');
  }
  let adjTotal = 0n;
  for (const m of enriched) {
    m.amount = m.baseAmount + m.adj;
    check(m.amount >= 0n, 'Deduction for ' + m.name + ' exceeds their share (' + money(m.baseAmount) + ').');
    adjTotal += m.adj;
  }
  const pool = basePool + adjTotal, vault = net - pool;
  check(vault >= 0n, 'Member bonuses exceed the vault by ' + money(-vault) + '.');
  const topIds = new Set([...active].sort((a, b) => effectiveMode === 'score' ? (b.scoreH > a.scoreH ? 1 : b.scoreH < a.scoreH ? -1 : a.id - b.id) : (b.attacks - a.attacks || a.id - b.id)).slice(0, 3).map(m => m.id));
  for (const m of enriched) m.isTop = topIds.has(m.id);
  enriched.sort((a, b) => b.attacks - a.attacks || (b.scoreH > a.scoreH ? 1 : b.scoreH < a.scoreH ? -1 : a.id - b.id));
  return {list: enriched, basePool, pool, reserve, vault, adjTotal, mBp, effectiveMode, eligHits, eligScoreH, eligibleCount: active.length, maxAmt: enriched.reduce((mx, m) => m.amount > mx ? m.amount : mx, 0n), note};
}

async function rawApi(fullUrl) {
  const k = getApiKey();
  check(KEY_RE.test(k), 'Enter your 16-character Torn API key to continue.');
  const headers = {Authorization: 'ApiKey ' + k};
  let text;
  try {
    if (typeof PDA_httpGet === 'function') { const res = await PDA_httpGet(fullUrl, headers); text = typeof res === 'string' ? res : res?.responseText; }
    else text = await (await fetch(fullUrl, {headers, credentials: 'omit'})).text();
  } catch { throw Error('Torn API unavailable. Check connection and refresh.'); }
  check(typeof text === 'string' && text.trim(), 'Empty response from Torn API.');
  let data;
  try { data = JSON.parse(text); } catch { throw Error('Torn API returned an invalid response.'); }
  check(data && typeof data === 'object', 'Unexpected response from Torn API.');
  if (data.error) throw Error('Torn API ' + (data.error.code ?? '?') + ' • ' + (data.error.error || 'Unknown error'));
  return data;
}
const api = path => rawApi('https://api.torn.com/v2/' + path);

let page = 0, serial = 0, wars = [], war, team, ledger, stored, slot, plan, selected, baseline, checking = false, started = false;
let faction = null, leaderName = '', settings = {...DEFAULT_SETTINGS}, lastEstimate = null, showCustom = false;
let current = Number(new URL(location.href).searchParams.get('rankID'));

function loadSettings(fid) {
  let s = {...DEFAULT_SETTINGS};
  const raw = readStorage(STORE.settings(fid));
  if (raw) { try { const p = JSON.parse(raw); if (p && typeof p === 'object') s = {...s, ...p}; } catch {} }
  else {
    const legacyGoal = readStorage('valerosa.goal');
    if (legacyGoal && faction?.name?.toLowerCase() === 'valerosa') s.goal = legacyGoal;
    s.onboarded = false;
  }
  if (!s.signoff && leaderName) s.signoff = '— ' + leaderName;
  try { s.memberPct = Number(bpToPct(parsePctBp(s.memberPct, 9000n))); } catch { s.memberPct = 90; }
  s.hitWeight = clampInt(s.hitWeight, 0, 100, 50);
  s.minHits = clampInt(s.minHits, 0, 100000, 0);
  if (!['hits', 'score', 'hybrid'].includes(s.mode)) s.mode = 'hits';
  if (!['plain', 'discord', 'bbcode'].includes(s.format)) s.format = 'plain';
  if (!THEMES[s.theme]) s.theme = 'mint';
  if (!CORNER_ORDER.includes(s.corner)) s.corner = 'tr';
  s.showMvp = s.showMvp !== false;
  settings = s;
  applyTheme(s.theme);
  el('cornerBtn').textContent = CORNER_ICONS[s.corner];
  return s;
}
function saveSettings() { if (faction?.id) writeStorage(STORE.settings(faction.id), JSON.stringify(settings)); }
function updateBrand() {
  if (faction?.name) {
    el('brandTitle').textContent = faction.name.toUpperCase();
    el('brandSub').textContent = 'War Ledger' + (Number.isFinite(faction.respect) ? ' · ' + faction.respect.toLocaleString('en-US') + ' respect' : '');
    if (!selected) el('open').textContent = faction.name + ' · Wars';
  } else {
    el('brandTitle').textContent = 'RANKED WAR LEDGER';
    el('brandSub').textContent = 'Local • Zero servers';
    if (!selected) el('open').textContent = 'War Ledger';
  }
}

async function detectIdentity(force = false) {
  if (faction && !force) return faction;
  const fData = await api('faction/basic'), b = fData.basic || fData;
  check(valid(b?.id) && typeof b?.name === 'string' && b.name.trim(), 'Could not detect your faction. Check Faction API access.');
  faction = {id: b.id, name: b.name.trim(), respect: Number.isFinite(b.respect) ? b.respect : null};
  if (!leaderName) {
    try { const u = await api('user/basic'), p = u.profile || u; if (typeof p?.name === 'string' && p.name.trim()) leaderName = p.name.trim(); } catch {}
  }
  loadSettings(faction.id);
  updateBrand();
  if (!settings.onboarded) renderOnboarding();
  return faction;
}

function renderOnboarding() {
  const box = el('onboardBox');
  let pickPct = settings.memberPct, pickMode = settings.mode, pickTheme = settings.theme;
  const draw = () => {
    box.innerHTML = `<h3>Welcome, ${esc(faction.name)}!</h3><small>Quick 3-second setup (change anytime in Setup).</small>
      <small style="margin-top:8px;font-weight:700;color:var(--text)">Usual split (Members / Vault)</small>
      <div class="pills">${PRESETS.map(p => `<button data-ob-pct="${p}" class="${pickPct === p ? 'active' : ''}">${p}/${100 - p}</button>`).join('')}</div>
      <small style="margin-top:6px;font-weight:700;color:var(--text)">Payout method</small>
      <div class="pills">${[['hits', 'Hits'], ['score', 'Score'], ['hybrid', 'Hybrid']].map(([v, l]) => `<button data-ob-mode="${v}" class="${pickMode === v ? 'active' : ''}">${l}</button>`).join('')}</div>
      <small style="margin-top:6px;font-weight:700;color:var(--text)">Accent theme</small>
      <div class="theme-dots">${Object.entries(THEMES).map(([k, t]) => `<button class="dot ${pickTheme === k ? 'active' : ''}" data-ob-th="${k}" style="background:${t.accent}" aria-label="${k}"></button>`).join('')}</div>
      <nav style="margin-top:8px"><button id="obSkip" class="ghost">Skip</button><button id="obSave" class="hot">Save &amp; Start →</button></nav>`;
    box.querySelectorAll('[data-ob-pct]').forEach(b => b.onclick = () => { pickPct = Number(b.dataset.obPct); draw(); });
    box.querySelectorAll('[data-ob-mode]').forEach(b => b.onclick = () => { pickMode = b.dataset.obMode; draw(); });
    box.querySelectorAll('[data-ob-th]').forEach(b => b.onclick = () => { pickTheme = b.dataset.obTh; applyTheme(pickTheme); draw(); });
    el('obSkip').onclick = () => { settings.onboarded = true; try { saveSettings(); } catch {} box.hidden = true; };
    el('obSave').onclick = () => {
      settings.memberPct = pickPct; settings.mode = pickMode; settings.theme = pickTheme; settings.onboarded = true;
      try { saveSettings(); } catch {}
      applyTheme(pickTheme); box.hidden = true;
      if (team && Object.keys(ledger.paid).length === 0) { ledger.memberPct = String(pickPct); ledger.mode = pickMode; renderSplitControls(); render(); }
      toast('Saved ' + pickPct + '/' + (100 - pickPct) + ' · ' + pickMode + '!');
    };
  };
  box.hidden = false; draw();
}

function showTab(name) {
  el('splitPane').hidden = name !== 'split'; el('membersPane').hidden = name !== 'members';
  el('exportsPane').hidden = name !== 'exports'; el('setupPane').hidden = name !== 'setup';
  el('tabSplit').className = name === 'split' ? 'active' : ''; el('tabMembers').className = name === 'members' ? 'active' : '';
  el('tabShare').className = name === 'exports' ? 'active' : ''; el('tabSetup').className = name === 'setup' ? 'active' : '';
  el('backup').hidden = true;
  if (name === 'setup') renderSetup();
  $('main').scrollTop = 0;
}
el('tabSplit').onclick = () => showTab('split');
el('tabMembers').onclick = () => showTab('members');
el('tabShare').onclick = () => showTab('exports');
el('tabSetup').onclick = () => showTab('setup');
el('cornerBtn').onclick = () => {
  settings.corner = CORNER_ORDER[(CORNER_ORDER.indexOf(settings.corner) + 1) % CORNER_ORDER.length];
  el('cornerBtn').textContent = CORNER_ICONS[settings.corner];
  try { saveSettings(); } catch {}
  fit();
};

function updateTabCounts(p) {
  const f = el('filter');
  if (!p) {
    el('tabMembers').textContent = 'Members';
    ['Everyone', 'Unpaid', 'Paid', 'Zero / excl.'].forEach((t, i) => { if (f.options[i]) f.options[i].textContent = t; });
    return;
  }
  const due = p.list.filter(m => m.amount > 0n && !ledger.paid[m.id]).length;
  const paidC = p.list.filter(m => m.amount > 0n && ledger.paid[m.id]).length;
  const zero = p.list.filter(m => !m.amount).length;
  el('tabMembers').textContent = due ? 'Members (' + due + ')' : 'Members ✓';
  ['Everyone (' + p.list.length + ')', 'Unpaid (' + due + ')', 'Paid (' + paidC + ')', 'Zero / excl. (' + zero + ')'].forEach((t, i) => { if (f.options[i]) f.options[i].textContent = t; });
}

function ensureWarOption(id, label) {
  const sel = el('wars');
  let opt = [...sel.options].find(o => o.value === String(id));
  if (!opt) {
    sel.querySelectorAll('option[data-temp="1"]').forEach(o => o.remove());
    opt = document.createElement('option'); opt.value = String(id); opt.dataset.temp = '1'; opt.textContent = label || ('Lookup · #' + id);
    sel.prepend(opt);
  } else if (label && opt.dataset.temp) opt.textContent = label;
  sel.value = String(id);
}

function clear() {
  el('exportsPane').replaceChildren(); el('estWrap').replaceChildren();
  el('history').open = false; el('search').value = ''; el('filter').value = 'all';
  el('wars').querySelectorAll('option[data-temp="1"]').forEach(o => o.remove());
  updateTabCounts(null); war = team = plan = lastEstimate = null;
  el('report').replaceChildren(); el('mainTabs').hidden = true;
  el('splitPane').hidden = el('membersPane').hidden = el('exportsPane').hidden = el('setupPane').hidden = el('backup').hidden = true;
  msg(''); fit();
}

const status = w => w.end ? 'Final' : w.start > Date.now() / 1000 ? 'Scheduled' : 'Live';
function needKeyUi() { const ok = !!getApiKey(); el('keyBox').hidden = ok; el('choose').hidden = !ok; return ok; }
el('saveKey').onclick = () => {
  const k = el('keyInput').value.trim();
  if (!KEY_RE.test(k)) { msg('API key must be 16 letters or numbers.'); return; }
  try { writeStorage(STORE.key, k); el('keyInput').value = ''; msg(''); needKeyUi(); boot(true); } catch (e) { msg(e.message); }
};

async function boot(force = false) {
  if (!needKeyUi()) return;
  const token = ++serial; clear(); msg('Detecting faction…');
  try {
    await detectIdentity(force);
    if (token !== serial) return;
    await load(0, valid(current) ? current : null);
  } catch (e) {
    if (token !== serial) return;
    msg(e.message);
    if (!hasPdaKey() && /API key|Incorrect key|permission/i.test(e.message)) el('keyBox').hidden = false;
    el('choose').hidden = false; el('mainTabs').hidden = false; showTab('setup');
  }
}

async function load(offset, desired) {
  const token = ++serial; clear(); msg('Reading ranked wars…');
  try {
    if (!faction) await detectIdentity();
    if (token !== serial) return;
    el('choose').hidden = false;
    const data = await api('faction/rankedwars?limit=20&offset=' + offset);
    if (token !== serial) return;
    if (!Array.isArray(data.rankedwars) || !data.rankedwars.length) {
      el('mainTabs').hidden = false; showTab('setup');
      msg('No ranked wars found on this page. Try Refresh, Setup, or enter a war ID.'); return;
    }
    wars = data.rankedwars; page = offset;
    if (offset === 0) { baseline = Math.max(1, ...wars.map(w => w.end || 0)); el('fresh').hidden = true; }
    el('prev').disabled = !page; el('next').disabled = wars.length < 20;
    el('wars').innerHTML = wars.map(w => '<option value="' + w.id + '">' + status(w) + ' · ' + date(w.start).slice(0, 10) + ' · ' + esc(w.factions.filter(f => f.id !== faction.id).map(f => f.name).join(' / ') || 'Unknown') + '</option>').join('');
    show(desired || wars.filter(w => w.end).sort((a, b) => b.end - a.end)[0]?.id || wars[0].id);
  } catch (e) { if (token === serial) msg(e.message); }
}

function readWarLedger(fid, wid) {
  const primarySlot = STORE.war(fid, wid);
  let raw = readStorage(primarySlot), migrated = false;
  if (raw === null) { const legacy = readStorage(STORE.legacyWar(fid, wid)); if (legacy !== null) { raw = legacy; migrated = true; } }
  return {primarySlot, raw, migrated};
}
function getWarRules(l) {
  let pctStr = String(l.memberPct ?? settings.memberPct);
  try { pctStr = bpToPct(parsePctBp(pctStr, 9000n)); } catch { pctStr = '90'; }
  return {
    memberPct: pctStr, reserve: String(l.reserve ?? settings.reserve ?? '0'),
    mode: ['hits', 'score', 'hybrid'].includes(l.mode) ? l.mode : settings.mode,
    hitWeight: clampInt(l.hitWeight ?? settings.hitWeight, 0, 100, 50),
    minHits: clampInt(l.minHits ?? settings.minHits, 0, 100000, 0)
  };
}

function renderSplitControls() {
  if (!ledger) return;
  const rules = getWarRules(ledger), locked = Object.keys(ledger.paid).length > 0;
  el('lockBadge').hidden = !locked;
  let mBp = 9000n; try { mBp = parsePctBp(rules.memberPct, 9000n); } catch {}
  const mPctNum = Number(mBp) / 100, vPctNum = 100 - mPctNum;
  let resPct = 0;
  try {
    const netBig = el('gross').value.trim() ? (dollars(el('gross').value) - (el('cost').value.trim() ? dollars(el('cost').value) : 0n)) : 0n;
    const resBig = rules.reserve.trim() ? dollars(rules.reserve) : 0n;
    if (netBig > 0n && resBig > 0n) resPct = Math.min(100, Number(resBig * 10000n / netBig) / 100);
  } catch {}
  const remW = Math.max(0, 100 - resPct);
  el('barRes').style.width = resPct + '%'; el('barMem').style.width = (remW * mPctNum / 100) + '%'; el('barVault').style.width = (remW * vPctNum / 100) + '%';
  const modeLbl = rules.mode === 'score' ? 'Score' : rules.mode === 'hybrid' ? rules.hitWeight + '% H/' + (100 - rules.hitWeight) + '% S' : 'Hits';
  el('splitLegend').innerHTML = `<span><b>${bpToPct(mBp)}%</b> members</span>${resPct > 0 || (rules.reserve && rules.reserve !== '0') ? '<span><b>$' + esc(rules.reserve) + '</b> reserve</span>' : ''}<span><b>${bpToPct(10000n - mBp)}%</b> vault · ${modeLbl}${rules.minHits > 0 ? ' · ≥' + rules.minHits + 'h' : ''}</span>`;
  const isPreset = PRESETS.some(p => mBp === BigInt(p) * 100n);
  el('presetPills').innerHTML = PRESETS.map(p => `<button data-preset="${p}" class="${mBp === BigInt(p) * 100n ? 'active' : ''}" ${locked ? 'disabled' : ''}>${p}/${100 - p}</button>`).join('') + `<button id="customToggle" class="${showCustom || !isPreset ? 'active' : ''}">Custom</button>`;
  el('presetPills').querySelectorAll('[data-preset]').forEach(btn => {
    btn.onclick = () => { if (!locked) { ledger.memberPct = btn.dataset.preset; el('wPct').value = btn.dataset.preset; renderSplitControls(); render(); } };
  });
  el('customToggle').onclick = () => { showCustom = !showCustom; el('customRules').hidden = !showCustom; };
  el('customRules').hidden = !showCustom;
  el('wPct').value = rules.memberPct; el('wRes').value = rules.reserve; el('wMin').value = String(rules.minHits);
  el('wMode').value = rules.mode; el('wHitW').value = String(rules.hitWeight); el('wHybridWrap').hidden = rules.mode !== 'hybrid';
  el('wPct').disabled = el('wRes').disabled = el('wMin').disabled = el('wMode').disabled = el('wHitW').disabled = locked;
}

function renderWhatIfPills() {
  const locked = !!(ledger && Object.keys(ledger.paid).length > 0), w = el('whatIfPills');
  if (locked) { w.replaceChildren(); return; }
  w.innerHTML = ['250m', '500m', '1b', '2b'].map(v => `<button data-wif="${v}">Try $${v.toUpperCase()}</button>`).join('');
  w.querySelectorAll('[data-wif]').forEach(btn => {
    btn.onclick = () => { el('gross').value = dollars(btn.dataset.wif).toLocaleString('en-US'); ledger.isEstimate = true; renderEstimateBar(); render(); toast('What-if: $' + btn.dataset.wif.toUpperCase()); };
  });
}

async function show(id) {
  const token = ++serial; clear();
  try {
    check(valid(id), 'Enter a numeric ranked war ID.');
    if (!faction) await detectIdentity();
    if (token !== serial) return;
    el('choose').hidden = false; ensureWarOption(id); el('wid').value = '';
    const w = wars.find(x => x.id === id);
    if (w && !w.end) {
      el('report').innerHTML = '<div class="card hero"><strong>' + status(w) + ' · #' + id + '</strong><small>' + date(w.start) + '</small>' +
        w.factions.map(f => '<section><div class="info"><b>' + esc(f.name) + '</b></div><b>' + f.score + ' score · ' + f.chain + ' chain</b></section>').join('') +
        '<small>Checks for completion every 3 minutes while open.</small></div>';
      el('mainTabs').hidden = false; el('tabSplit').hidden = el('tabMembers').hidden = el('tabShare').hidden = true; el('tabSetup').hidden = false;
      return;
    }
    el('tabSplit').hidden = el('tabMembers').hidden = el('tabShare').hidden = false;
    msg('Checking report #' + id + '…');
    const r = (await api('faction/' + id + '/rankedwarreport')).rankedwarreport;
    if (token !== serial) return;
    check(r && r.id === id && valid(r.end) && r.end <= Date.now() / 1000, 'No completed report for this ID.');
    let sides = r.factions.filter(f => f.id === faction.id);
    if (!sides.length) sides = r.factions.filter(f => f.name.trim().toLowerCase() === faction.name.toLowerCase());
    check(sides.length === 1, faction.name + ' was not found in report #' + id + '.');
    const f = sides[0];
    check(valid(f.id) && Array.isArray(f.members) && f.members.every(m => valid(m.id) && typeof m.name === 'string' && Number.isSafeInteger(m.attacks) && m.attacks >= 0), 'Incomplete member data. Payout blocked.');
    check(new Set(f.members.map(m => m.id)).size === f.members.length, 'Duplicate member ID. Payout blocked.');
    const total = f.members.reduce((s, m) => s + m.attacks, 0), opp = r.factions.find(x => x.id !== f.id);
    ensureWarOption(id, 'Final · ' + date(r.start).slice(0, 10) + ' · ' + opp.name);
    const dur = durationText(r.end - r.start), rankLine = f.rank?.after ? (' · ' + esc(f.rank.before ? f.rank.before + ' → ' + f.rank.after : f.rank.after)) : '';
    const hasItems = (f.rewards?.items || []).length > 0;
    el('report').innerHTML = `<div class="card hero"><small>${date(r.start).slice(0, 10)} · #${id} · ${r.winner === f.id ? 'VICTORY' : r.winner ? 'DEFEAT' : 'FINAL'}${r.forfeit ? ' · FORFEIT' : ''}${rankLine}</small>
 <b>vs ${esc(opp.name)} · <span class="num">${f.score.toLocaleString('en-US')} – ${opp.score.toLocaleString('en-US')}</span></b>
 <div><strong>${total} / ${f.attacks} hits</strong> · ${f.members.filter(m => m.attacks).length}/${f.members.length} active · ${dur}</div></div>
 <details><summary>Rewards &amp; official report</summary><small>${date(r.start)} – ${date(r.end)}</small>
 <p>${hasItems ? esc(f.rewards.items.map(i => i.quantity + ' × ' + i.name).join(', ')) : 'No item rewards'} · ${(f.rewards?.points || 0).toLocaleString('en-US')} points${Number.isFinite(f.rewards?.respect) ? ' · +' + f.rewards.respect.toLocaleString('en-US') + ' respect' : ''}</p>
 <nav><a href="https://www.torn.com/war.php?step=rankreport&rankID=${id}">View report ↗</a></nav></details>`;
    check(total === f.attacks, 'Member sum differs from the Torn faction total. Payout blocked.');
    check(total > 0, 'Zero reported attacks. No payouts.');
    const found = readWarLedger(f.id, id);
    slot = found.primarySlot;
    if (found.raw === null) {
      stored = null;
      ledger = {gross: '', cost: '0', paid: {}, adjustments: {}, isEstimate: false, memberPct: String(settings.memberPct), reserve: settings.reserve || '0', mode: settings.mode, hitWeight: settings.hitWeight, minHits: settings.minHits, meta: {warId: id, start: r.start, opp: opp.name, hits: total}};
    } else {
      try { ledger = JSON.parse(found.raw); } catch { throw Error('Saved ledger unreadable. Check backup.'); }
      check(ledger && typeof ledger === 'object' && ledger.paid && typeof ledger.paid === 'object', 'Saved ledger corrupted.');
      ledger.adjustments = ledger.adjustments && typeof ledger.adjustments === 'object' ? ledger.adjustments : {};
      stored = found.migrated ? readStorage(slot) : found.raw;
    }
    const sig = f.members.map(m => m.id + '/' + m.attacks).sort().join(',');
    check(!found.raw || ledger.signature === sig, 'Report changed since saving. Reconcile before paying.');
    ledger.signature = sig; ledger.meta = {...ledger.meta, warId: id, start: r.start, opp: opp.name, hits: total};
    if (found.migrated) { const next = JSON.stringify(ledger); writeStorage(slot, next); stored = next; }
    war = r; team = f; showCustom = false;
    el('gross').value = ledger.gross ?? ''; el('cost').value = ledger.cost ?? '0';
    groupInput(el('gross'), true); groupInput(el('cost'), true);
    el('mainTabs').hidden = false; showTab('split'); renderEstimateBar(); renderWhatIfPills(); renderSplitControls(); render();
  } catch (e) { if (token === serial) msg(e.message); }
}

function save() { check(readStorage(slot) === stored, 'Ledger changed in another tab. Reload this war.'); const next = JSON.stringify(ledger); writeStorage(slot, next); stored = next; }

function renderEstimateBar() {
  const wrap = el('estWrap');
  if (!team || !war) { wrap.replaceChildren(); return; }
  const rw = team.rewards || {}, has = (rw.items || []).length > 0 || (rw.points || 0) > 0, locked = Object.keys(ledger.paid).length > 0, parts = [];
  if (ledger.isEstimate) parts.push(`<div class="card est"><div class="row"><b><span class="badge est">ESTIMATE</span> Preview sales</b>${!locked ? '<button id="flipFinal" class="ghost">Mark final</button>' : ''}</div><small>Replace with actual sale proceeds before paying out.</small></div>`);
  if (has) parts.push(`<button id="estBtn" class="wide">${lastEstimate ? 'Refresh loot estimate' : 'Estimate reward loot value'}</button><div id="estDetail"></div>`);
  wrap.innerHTML = parts.join('');
  if (el('flipFinal')) el('flipFinal').onclick = () => { ledger.isEstimate = false; try { save(); renderEstimateBar(); render(); toast('Marked as final sales!'); } catch (e) { msg(e.message); } };
  if (el('estBtn')) el('estBtn').onclick = runEstimate;
  if (lastEstimate && el('estDetail')) drawEstimate(lastEstimate);
}
function drawEstimate(est) {
  const locked = Object.keys(ledger.paid).length > 0, age = Math.max(0, Math.round((Date.now() - est.ts) / 60000));
  el('estDetail').innerHTML = `<div class="est-box"><div class="row"><b class="num">≈ ${money(est.total)}</b><small>Cached ${age < 1 ? 'now' : age + 'm ago'}</small></div>${est.lines.map(l => '<small>' + esc(l.label) + ': <b class="num">' + (l.total !== null ? money(l.total) : 'n/a') + '</b></small>').join('')}${!locked && est.total > 0n ? '<button id="useEst" class="wide warn-btn" style="margin-top:8px">Use estimate as sales</button>' : ''}</div>`;
  if (el('useEst')) el('useEst').onclick = () => { el('gross').value = est.total.toLocaleString('en-US'); ledger.isEstimate = true; renderEstimateBar(); render(); toast('Loaded pre-sale estimate'); };
}
async function runEstimate() {
  if (!team || !war) return;
  const btn = el('estBtn'); if (btn) btn.disabled = true; msg('Checking market estimates…');
  try {
    let cache = null; const raw = readStorage(STORE.prices);
    if (raw) { try { const p = JSON.parse(raw); if (p && Date.now() - (p.ts || 0) < 12 * 3600 * 1000 && p.byId && p.byName) cache = p; } catch {} }
    if (!cache) {
      const itemsData = await api('torn/items?cat=All&sort=ASC'); check(Array.isArray(itemsData.items), 'Item market data unavailable.');
      const byId = {}, byName = {};
      for (const it of itemsData.items) { const mp = Number(it.value?.market_price); if (Number.isFinite(mp) && mp > 0) { byId[it.id] = Math.round(mp); if (typeof it.name === 'string') byName[it.name.toLowerCase()] = Math.round(mp); } }
      let ptPrice = 0; try { const v1 = await rawApi('https://api.torn.com/torn/?selections=stats'); const pa = Number(v1.points_averagecost); if (Number.isFinite(pa) && pa > 0) ptPrice = Math.round(pa); } catch {}
      cache = {ts: Date.now(), byId, byName, ptPrice};
      try { writeStorage(STORE.prices, JSON.stringify(cache)); } catch {}
    }
    const rw = team.rewards || {}, lines = []; let total = 0n;
    for (const item of rw.items || []) {
      const u = cache.byId[item.id] ?? cache.byName[String(item.name || '').toLowerCase()] ?? 0, q = BigInt(item.quantity || 0);
      if (u > 0 && q > 0n) { const v = BigInt(u) * q; total += v; lines.push({label: item.quantity + ' × ' + item.name, total: v}); }
      else lines.push({label: item.quantity + ' × ' + item.name, total: null});
    }
    if ((rw.points || 0) > 0) {
      if (cache.ptPrice > 0) { const v = BigInt(cache.ptPrice) * BigInt(rw.points); total += v; lines.push({label: rw.points.toLocaleString('en-US') + ' pts (avg ' + money(BigInt(cache.ptPrice)) + ')', total: v}); }
      else lines.push({label: rw.points.toLocaleString('en-US') + ' pts', total: null});
    }
    lastEstimate = {ts: cache.ts, lines, total};
    if (el('estDetail')) drawEstimate(lastEstimate);
    msg('Estimate loaded (daily average prices).', true);
  } catch (e) { msg(e.message); } finally { if (btn && btn.isConnected) btn.disabled = false; }
}

function bindRuleInputs() {
  const apply = () => {
    if (!team || Object.keys(ledger.paid).length > 0) return;
    ledger.memberPct = el('wPct').value.trim(); ledger.reserve = el('wRes').value.trim() || '0';
    ledger.minHits = clampInt(el('wMin').value, 0, 100000, 0); ledger.mode = el('wMode').value;
    ledger.hitWeight = clampInt(el('wHitW').value, 0, 100, 50); el('wHybridWrap').hidden = ledger.mode !== 'hybrid';
    render();
  };
  el('wPct').oninput = el('wRes').oninput = el('wMin').oninput = el('wHitW').oninput = apply;
  el('wMode').onchange = apply;
}

function render() {
  plan = null;
  if (!selected) el('slip').replaceChildren();
  el('exportsPane').replaceChildren();
  for (const id of ['balance', 'queue', 'result']) el(id).replaceChildren();
  el('backup').hidden = true; updateTabCounts(null);
  if (!team) return;
  try {
    const locked = Object.keys(ledger.paid).length > 0;
    el('gross').disabled = el('cost').disabled = locked;
    renderWhatIfPills(); renderSplitControls();
    const rules = getWarRules(ledger), rawGross = el('gross').value, rawCost = el('cost').value;
    if (!rawGross.trim()) {
      let ok = true; if (rawCost.trim()) { try { dollars(rawCost); } catch { ok = false; } }
      if (ok) { ledger.gross = ''; ledger.cost = rawCost; ledger.isEstimate = false; save(); }
      msg('Results ready in Share. Enter sales or tap a What-If pill for payouts.');
      early(rules); rows(); return;
    }
    const grossVal = dollars(rawGross), costVal = rawCost.trim() ? dollars(rawCost) : 0n;
    ledger.gross = rawGross; ledger.cost = rawCost;
    const net = grossVal - costVal;
    if (net < 0n) { save(); throw Error('Expenses exceed war sales by ' + money(-net) + '.'); }
    if (net === 0n) { save(); throw Error('Net profit is $0. Adjust sales or expenses.'); }
    parsePctBp(ledger.memberPct ?? rules.memberPct, 9000n);
    if (String(ledger.reserve || '0').trim()) dollars(ledger.reserve);
    const p = settle(team.members, net, rules, ledger.adjustments);
    ledger.meta = {...ledger.meta, pool: String(p.pool), vault: String(p.vault), net: String(net)};
    save();
    const paidAmt = p.list.reduce((s, m) => s + (ledger.paid[m.id] ? m.amount : 0n), 0n);
    const rateH = p.effectiveMode === 'hits' && p.eligHits > 0 ? (p.basePool * 100n + BigInt(p.eligHits) / 2n) / BigInt(p.eligHits) : null;
    const per = rateH !== null ? money(rateH / 100n) + '.' + String(rateH % 100n).padStart(2, '0') : null;
    const due = p.list.filter(m => m.amount > 0n && !ledger.paid[m.id]), count = p.list.filter(m => m.amount > 0n).length;
    msg(p.note || ''); plan = p; updateTabCounts(p); renderSplitControls();
    const t2 = per !== null ? `<div><small>Per hit ≈</small><b class="num">${per}</b></div>` : p.effectiveMode === 'score' && p.eligScoreH > 0n ? `<div><small>Per score ≈</small><b class="num">${money((p.basePool * 100n + p.eligScoreH / 2n) / p.eligScoreH)}</b></div>` : `<div><small>Hybrid</small><b>${rules.hitWeight}% H / ${100 - rules.hitWeight}% S</b></div>`;
    const ex = (p.reserve > 0n ? 'Reserve ' + money(p.reserve) + ' · ' : '') + (p.adjTotal !== 0n ? 'Adj ' + (p.adjTotal > 0n ? '+' : '') + money(p.adjTotal) + ' · ' : '');
    el('result').innerHTML = `<div class="grid"><div><small>Net profit ${ledger.isEstimate ? '<span class="badge est">EST</span>' : ''}</small><b class="num">${money(net)}</b></div>${t2}<div><small>Members · ${bpToPct(p.mBp)}%</small><b class="num">${money(p.pool)}</b></div><div><small>Vault · ${bpToPct(10000n - p.mBp)}%</small><b class="num">${money(p.vault)}</b></div></div>
 ${ex ? '<small>' + esc(ex.replace(/ · $/, '')) + '</small>' : ''}
 <button class="wide hot" id="review">${due.length ? 'Review ' + due.length + ' unpaid members →' : 'View paid members (' + count + ') →'}</button>
 <nav><button id="startRunRes" ${due.length ? '' : 'disabled'}>Start Pay Run ⚡</button><button id="toShare">Share report →</button></nav>
 <details><summary>How payouts are rounded</summary>Net minus any reserve is split ${bpToPct(p.mBp)}/${bpToPct(10000n - p.mBp)} with exact BigInt math. Remaining dollars go to largest fractional shares, then lowest IDs.</details>`;
    el('review').onclick = () => { el('filter').value = 'all'; el('search').value = ''; rows(); showTab('members'); };
    el('startRunRes').onclick = () => { if (due.length) startPayRun(due[0].id); };
    el('toShare').onclick = () => showTab('exports');
    reports(p, net, per, paidAmt, rules);
    el('balance').innerHTML = `<strong>${money(p.pool - paidAmt)} due</strong> ${ledger.isEstimate ? '<span class="badge est">EST</span>' : ''} · <span class="num">${count - due.length}/${count}</span> paid
 <small>${money(paidAmt)} marked paid · ${money(p.pool)} total</small><progress max="${count || 1}" value="${count - due.length}"></progress>
 ${due.length ? '<button class="wide hot" id="nextDue">Start Pay Run (' + due.length + ' unpaid) ⚡</button>' : '<small class="paid-tag">All payable members are marked paid.</small>'}
 <small>Unpaid stay on top; paid drop below.${locked ? ' Undo paid marks to change amounts.' : ' Tap ± for bonuses/deductions.'}</small>`;
    if (due.length) el('nextDue').onclick = () => startPayRun(due[0].id);
    rows();
  } catch (e) { msg(e.message); if (team) rows(); }
}

function memberRowHtml(m) {
  const locked = Object.keys(ledger.paid).length > 0, isPaid = !!(plan && ledger.paid[m.id]), isDue = !!(plan && m.amount > 0n && !isPaid);
  const cls = 'm-row ' + (plan ? (isPaid ? 'paid-row' : isDue ? 'due-row' : 'zero-row') : (!m.attacks ? 'zero-row' : ''));
  const sh = m.scoreH ?? toHundredths(m.score), badges = [];
  if (plan && m.isTop && m.attacks > 0) badges.push('<span class="badge top">TOP 3</span>');
  if (m.excluded) badges.push('<span class="badge excl">EXCL</span>');
  if (m.adj && m.adj !== 0n) badges.push('<span class="badge adj">' + (m.adj > 0n ? '+' : '') + compact(m.adj) + '</span>');
  const sp = plan && plan.maxAmt > 0n ? Number(m.amount * 1000n / plan.maxAmt) / 10 : 0;
  const tag = isPaid && typeof ledger.paid[m.id] === 'number' ? '<small class="paid-tag">Paid · ' + shortDate(ledger.paid[m.id] / 1000) + '</small>' : '';
  const adjL = m.adj && m.adj !== 0n ? '<small style="color:#8cc7ff">' + (m.adj > 0n ? 'Bonus ' : 'Ded. ') + money(m.adj) + (m.adjNote ? ' · ' + esc(m.adjNote) : '') + '</small>' : '';
  const act = plan ? `<div style="display:flex;gap:4px;flex-shrink:0">${!locked ? '<button class="icon-btn" data-adj="' + m.id + '" title="Adjust payout">±</button>' : ''}${m.amount > 0n ? (isPaid ? '<button class="ghost" data-undo="' + m.id + '">Undo</button>' : '<button class="hot" style="padding:7px 10px;min-height:36px;font-size:12.5px" data-pin="' + m.id + '">Prepare</button>') : ''}</div>` : '';
  return `<section class="${cls}"><div class="avatar" style="background:${avatarColor(m.id)}">${esc(initials(m.name))}</div><div class="info"><b>${esc(m.name)}</b> ${badges.join(' ')}<small>[${m.id}] · ${hitsLabel(m.attacks)}${sh > 0n ? ' · ' + fmtScore(sh) + ' score' : ''}</small>${plan ? '<div class="share-track"><i style="width:' + sp + '%"></i></div><span class="amt">' + money(m.amount) + '</span>' : ''}${adjL}${tag}</div>${act}</section>`;
}

function rows() {
  if (!team) return;
  const q = el('search').value.toLowerCase().trim(), f = el('filter').value;
  const cmp = {
    hits: (a, b) => b.attacks - a.attacks || a.id - b.id,
    score: (a, b) => { const sa = a.scoreH ?? toHundredths(a.score), sb = b.scoreH ?? toHundredths(b.score); return sb > sa ? 1 : sb < sa ? -1 : a.id - b.id; },
    amount: (a, b) => ((b.amount || 0n) > (a.amount || 0n) ? 1 : (b.amount || 0n) < (a.amount || 0n) ? -1 : b.attacks - a.attacks || a.id - b.id),
    name: (a, b) => a.name.localeCompare(b.name) || a.id - b.id,
    fewest: (a, b) => a.attacks - b.attacks || a.id - b.id
  }[el('sort').value] || ((a, b) => b.attacks - a.attacks || a.id - b.id);
  const list = (plan?.list || team.members).filter(m => (m.name + ' ' + m.id).toLowerCase().includes(q) && (f === 'all' || (f === 'zero' && (plan ? !m.amount : !m.attacks)) || (f === 'due' && m.amount > 0n && !ledger.paid[m.id]) || (f === 'paid' && m.amount > 0n && ledger.paid[m.id])));
  const sum = '<small class="num">' + list.length + ' shown · ' + hitsLabel(list.reduce((s, m) => s + m.attacks, 0)) + (plan ? ' · ' + money(list.reduce((v, m) => v + m.amount, 0n)) : '') + '</small>';
  if (plan && f === 'all') {
    const due = list.filter(m => m.amount > 0n && !ledger.paid[m.id]).sort(cmp);
    const paid = list.filter(m => m.amount > 0n && ledger.paid[m.id]).sort(cmp);
    const excl = list.filter(m => !m.amount && m.excluded).sort(cmp);
    const zero = list.filter(m => !m.amount && !m.excluded).sort(cmp);
    const blocks = [];
    if (due.length) blocks.push('<div class="group group-due"><span>Unpaid · ' + due.length + '</span><span class="num">' + money(due.reduce((s, m) => s + m.amount, 0n)) + '</span></div>' + due.map(memberRowHtml).join(''));
    if (paid.length) blocks.push('<div class="group group-paid"><span>Paid · ' + paid.length + '</span><span class="num">' + money(paid.reduce((s, m) => s + m.amount, 0n)) + '</span></div>' + paid.map(memberRowHtml).join(''));
    if (excl.length) blocks.push('<div class="group group-zero"><span>Excluded (&lt;' + getWarRules(ledger).minHits + ' hits) · ' + excl.length + '</span><span></span></div>' + excl.map(memberRowHtml).join(''));
    if (zero.length) blocks.push('<div class="group group-zero"><span>Zero hits / $0 · ' + zero.length + '</span><span></span></div>' + zero.map(memberRowHtml).join(''));
    el('queue').innerHTML = sum + (blocks.join('') || '<small>No matching members.</small>');
    return;
  }
  list.sort(cmp);
  el('queue').innerHTML = sum + (list.map(memberRowHtml).join('') || '<small>No matching members.</small>');
}
el('search').oninput = el('filter').onchange = el('sort').onchange = rows;

async function copy(value, showToast = true) {
  try { await navigator.clipboard.writeText(value); if (showToast) toast('Copied to clipboard ✓'); return true; }
  catch {
    panel(true); const box = el('backup'); box.hidden = false; box.value = value;
    box.focus(); box.setSelectionRange(0, value.length); box.scrollIntoView({block: 'center'});
    msg('Select and copy manually.'); return false;
  }
}
function panel(open) { $('main').hidden = !open; $('aside').hidden = open; fit(); }
function clearPin() { selected = null; removeStorage(STORE.pin); el('slip').replaceChildren(); updateBrand(); fit(); }

function buildPayQueue(startId) {
  const due = plan.list.filter(m => m.amount > 0n && !ledger.paid[m.id]).sort((a, b) => b.attacks - a.attacks || a.id - b.id);
  const idx = due.findIndex(m => m.id === startId);
  if (idx > 0) due.unshift(...due.splice(idx, 1));
  return due.map(m => ({memberId: m.id, name: m.name, attacks: m.attacks, amount: String(m.amount), adj: String(m.adj || 0n), adjNote: m.adjNote || ''}));
}
function readPinState() {
  const raw = readStorage(STORE.pin); if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || !valid(p.warId) || typeof p.slot !== 'string' || !Array.isArray(p.queue)) return null;
    if (Date.now() - (p.ts || 0) > 12 * 3600 * 1000) { removeStorage(STORE.pin); return null; }
    return p;
  } catch { removeStorage(STORE.pin); return null; }
}
function startPayRun(startMemberId) {
  if (!plan || !war || !team) return;
  if (readStorage(slot) !== stored) { clearPin(); clear(); msg('Ledger changed in another tab. Refresh wars.'); return; }
  const q = buildPayQueue(startMemberId); if (!q.length) { toast('Everyone is already paid!'); return; }
  const ps = {slot, warId: war.id, factionId: team.id, factionName: faction?.name || team.name, pool: String(plan.pool), totalHits: team.attacks, isEstimate: !!ledger.isEstimate, queue: q, ts: Date.now()};
  try { writeStorage(STORE.pin, JSON.stringify(ps)); } catch {}
  showSlipForState(ps);
}
function showSlipForState(ps) {
  const raw = readStorage(ps.slot); if (!raw) { clearPin(); panel(true); msg('Saved ledger not found.'); return; }
  let d; try { d = JSON.parse(raw); } catch { clearPin(); panel(true); msg('Ledger unreadable.'); return; }
  const rem = ps.queue.filter(x => !d.paid?.[x.memberId]);
  if (!rem.length) {
    clearPin(); panel(true);
    if (team && war?.id === ps.warId) { stored = raw; ledger = d; render(); showTab('members'); }
    toast('Pay Run complete! All members paid 🎉'); return;
  }
  ps.queue = rem; ps.ts = Date.now();
  try { writeStorage(STORE.pin, JSON.stringify(ps)); } catch {}
  const cur = rem[0], amtBig = BigInt(cur.amount || '0'), poolBig = BigInt(ps.pool || '0'), adjBig = BigInt(cur.adj || '0');
  selected = {id: cur.memberId};
  el('slip').innerHTML = `<div class="slip-head"><small>PAY RUN · #${ps.warId} · ${rem.length} left</small><button id="slipBack" class="ghost">List</button></div>
    <b>${esc(cur.name)}</b> <small style="display:inline">[${cur.memberId}] · ${hitsLabel(cur.attacks)}</small>${ps.isEstimate ? ' <span class="badge est">EST</span>' : ''}
    <div class="slip-amt">${money(amtBig)}</div>
    ${adjBig !== 0n ? '<small style="color:#8cc7ff;margin:-4px 0 4px">' + (adjBig > 0n ? 'Bonus ' : 'Deduction ') + money(adjBig) + (cur.adjNote ? ' · ' + esc(cur.adjNote) : '') + '</small>' : ''}
    <nav><button id="sName">Copy name</button><button id="sAmt">Copy amount</button></nav>
    <button class="wide" id="sReceipt">Copy breakdown</button>
    <div id="slipActions"><nav style="margin-bottom:0"><a href="https://www.torn.com/factions.php?step=your#/tab=armoury">Armoury ↗</a><button id="sDone" class="hot">${rem.length > 1 ? 'Paid &amp; Next →' : 'Mark paid ✓'}</button></nav></div>
    <div id="slipConfirm" class="slip-confirm" hidden><small>Confirm you sent <b class="num">${money(amtBig)}</b> to <b>${esc(cur.name)}</b>?</small><nav style="margin:0"><button id="scNo">Cancel</button><button id="scYes" class="hot">Confirm</button></nav></div>`;
  el('slipBack').onclick = () => {
    const wid = ps.warId; clearPin(); panel(true);
    if (!started) { started = true; current = wid; boot(); }
    else if (war?.id === wid) { stored = readStorage(slot); if (stored) ledger = JSON.parse(stored); render(); showTab('members'); }
    else load(0, wid);
  };
  el('sName').onclick = async () => { if (await copy(cur.name, false)) flash(el('sName'), 'Copied ✓'); };
  el('sAmt').onclick = async () => { if (await copy(String(amtBig), false)) flash(el('sAmt'), 'Copied ✓'); };
  el('sReceipt').onclick = async () => {
    if (await copy((ps.factionName || 'Ranked War') + ' #' + ps.warId + ' · ' + cur.name + ' [' + cur.memberId + '] · ' + cur.attacks + '/' + ps.totalHits + ' hits · ' + money(poolBig) + ' pool = ' + money(amtBig) + (ps.isEstimate ? ' (estimate)' : ' earned') + '.', false)) flash(el('sReceipt'), 'Copied ✓');
  };
  el('sDone').onclick = () => { el('slipActions').hidden = true; el('slipConfirm').hidden = false; };
  el('scNo').onclick = () => { el('slipConfirm').hidden = true; el('slipActions').hidden = false; };
  el('scYes').onclick = () => {
    const fr = readStorage(ps.slot); if (!fr) { clearPin(); panel(true); msg('Ledger not found.'); return; }
    let lat; try { lat = JSON.parse(fr); } catch { msg('Ledger unreadable.'); return; }
    lat.paid = lat.paid || {}; lat.paid[cur.memberId] = Date.now();
    const ser = JSON.stringify(lat);
    try { writeStorage(ps.slot, ser); } catch (e) { toast(e.message, null, null, true); return; }
    if (slot === ps.slot) { stored = ser; ledger = lat; render(); }
    const undoFn = () => {
      const r2 = readStorage(ps.slot); if (!r2) return;
      try {
        const l2 = JSON.parse(r2); delete l2.paid[cur.memberId];
        const s2 = JSON.stringify(l2); writeStorage(ps.slot, s2);
        if (slot === ps.slot) { stored = s2; ledger = l2; render(); }
        ps.queue = [cur, ...ps.queue.filter(x => x.memberId !== cur.memberId)];
        showSlipForState(ps); toast('Restored ' + cur.name, null, null, true);
      } catch {}
    };
    const leftAfter = ps.queue.filter(x => !lat.paid[x.memberId]).length;
    showSlipForState(ps);
    if (leftAfter > 0) toast('Paid ' + cur.name + ' · ' + leftAfter + ' left', 'Undo', undoFn, true);
    else toast('All members paid 🎉', 'Undo', undoFn, false);
  };
  panel(false);
}

async function undoPaid(m) {
  if (!(await askConfirm({title: 'Undo paid mark?', body: 'Return ' + m.name + ' [' + m.id + '] (' + money(m.amount) + ') to Unpaid? Only updates your local checklist.', okText: 'Return to unpaid'}))) return;
  if (readStorage(slot) !== stored) { clearPin(); clear(); msg('Ledger changed in another tab. Refresh wars.'); return; }
  const prev = ledger.paid[m.id]; delete ledger.paid[m.id];
  try { save(); } catch (e) { ledger.paid[m.id] = prev; msg(e.message); return; }
  render(); showTab('members'); toast('Returned ' + m.name + ' to unpaid');
}

el('queue').onclick = e => {
  const btn = e.target.closest('button'); if (!btn || !plan) return;
  const d = btn.dataset, m = plan.list.find(x => x.id === Number(d.pin || d.undo || d.adj)); if (!m) return;
  if (d.adj) openAdjModal(m); else if (d.undo) undoPaid(m); else if (d.pin) startPayRun(m.id);
};

function fit() {
  const v = window.visualViewport, w = v?.width || innerWidth, h = v?.height || innerHeight;
  const ol = v?.offsetLeft || 0, ot = v?.offsetTop || 0;
  const desktop = !IS_MOBILE && w >= 768 && (!v || v.scale >= 0.95);
  const scale = desktop ? 1 : Math.max(.82, Math.min(w / 380, h / 520, 2.8));
  const corner = settings?.corner || 'tr', margin = desktop ? 14 : 8;
  for (const node of [$('main'), $('aside')]) {
    const isMain = node === $('main');
    const maxW = desktop ? (isMain ? 500 : selected ? 305 : 190) : (isMain ? 460 : selected ? 290 : 165);
    const width = Math.max(120, Math.min((w - margin * 2) / scale, maxW));
    const maxH = Math.max(120, (h - margin * 2) / scale);
    const left = corner.endsWith('l') ? (ol + margin) : (ol + w - width * scale - margin);
    const isBottom = corner.startsWith('b');
    Object.assign(node.style, {
      width: width + 'px',
      maxHeight: maxH + 'px',
      left: left + 'px',
      right: 'auto',
      top: isBottom ? 'auto' : (ot + margin) + 'px',
      bottom: isBottom ? Math.max(margin, innerHeight - (ot + h) + margin) + 'px' : 'auto',
      transform: 'scale(' + scale + ')',
      transformOrigin: isBottom ? 'bottom left' : 'top left'
    });
  }
}
fit();
window.addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
window.visualViewport?.addEventListener('scroll', fit);

el('open').onclick = () => { panel(true); if (!started) { started = true; boot(); } else monitor(); };
el('close').onclick = () => panel(false);

function groupInput(input, finish = false) {
  const raw = input.value, pos = input.selectionStart ?? raw.length;
  if (!raw.trim()) return;
  let next;
  if (finish) { try { next = dollars(raw).toLocaleString('en-US'); } catch { return; } }
  else {
    if (!/^\$?[\d,]+$/.test(raw) || !/[0-9]/.test(raw)) return;
    next = raw.replace(/[$,]/g, '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  if (raw === next) return;
  const right = raw.slice(pos).replace(/\D/g, '').length;
  input.value = next;
  let index = next.length, n = right;
  while (n && index > 0) if (/\d/.test(next[--index])) n--;
  input.setSelectionRange(index, index);
}
function bindAmount(input) {
  input.addEventListener('beforeinput', e => {
    const i = input.selectionStart; if (i !== input.selectionEnd) return;
    if (e.inputType === 'deleteContentBackward' && input.value[i - 1] === ',') input.setSelectionRange(i - 1, i - 1);
    if (e.inputType === 'deleteContentForward' && input.value[i] === ',') input.setSelectionRange(i + 1, i + 1);
  });
  input.oninput = e => { if (!e.isComposing) { if (input === el('gross') && ledger?.isEstimate) { ledger.isEstimate = false; renderEstimateBar(); } groupInput(input); render(); } };
  input.onblur = () => {
    if (!team || input.disabled) return;
    const old = input.value; groupInput(input, true);
    if (old !== input.value) { ledger[input.id] = input.value; try { save(); } catch (e) { clear(); msg(e.message); } }
  };
  input.onpaste = e => {
    const t = e.clipboardData?.getData('text/plain')?.trim();
    if (t && t.includes(',') && !/^\$?\d{1,3}(,\d{3})+$/.test(t)) { e.preventDefault(); msg('Paste whole dollars, e.g. 300,000,000.'); }
  };
}

function csvCell(value) { let s = String(value); if (/^[\s]*[=+@-]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
async function exportFile(data, name, targetOut) {
  const out = targetOut || el('feedback'); if (out) out.textContent = 'Opening file options...';
  try {
    const text = '\uFEFF' + data;
    if (window.flutter_inappwebview?.callHandler) {
      const bytes = new TextEncoder().encode(text); let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const res = await window.flutter_inappwebview.callHandler('shareFile', {base64Data: btoa(bin), fileName: name});
      if (res?.status !== 'success') throw Error();
      if (out) out.textContent = 'Share menu requested.';
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], {type: name.endsWith('.json') ? 'application/json;charset=utf-8' : name.endsWith('.txt') ? 'text/plain;charset=utf-8' : 'text/csv;charset=utf-8'}));
      a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      if (out) out.textContent = 'Download requested.';
    }
  } catch {
    if (out) out.textContent = 'File sharing unavailable. Copy below.';
    const box = el('backup'); box.hidden = false; box.value = data; box.focus(); box.setSelectionRange(0, data.length); box.scrollIntoView({block: 'center'});
  }
}

function alignTable(matrix) {
  const w = matrix[0].map((_, ci) => Math.max(...matrix.map(r => String(r[ci]).length)));
  return matrix.map(r => r.map((c, ci) => ci === 0 ? String(c).padEnd(w[ci]) : String(c).padStart(w[ci])).join(' | ')).join('\n');
}

function buildBulletin(p, net, rules, fmt) {
  const fName = faction?.name || team.name, opp = war.factions.find(x => x.id !== team.id);
  const rw = team.rewards || {}, rank = team.rank || {}, num = x => x.toLocaleString('en-US');
  const isWin = war.winner === team.id, isLoss = war.winner && war.winner !== team.id;
  const diff = Math.abs((team.score || 0) - (opp.score || 0)), maxS = Math.max(team.score || 0, opp.score || 0, 1);
  const close = diff / maxS < 0.15, big = isWin && diff / maxS >= 0.45 && !war.forfeit;
  const durSec = Math.max(1, war.end - war.start), durStr = durationText(durSec), hph = (team.attacks / (durSec / 3600)).toFixed(1);
  const hitters = (p?.list || team.members).filter(m => m.attacks > 0);
  const useScore = (p ? p.effectiveMode : rules.mode) !== 'hits' && team.members.some(m => toHundredths(m.score) > 0n);
  const head = t => fmt === 'discord' ? '**' + t + '**' : fmt === 'bbcode' ? '[b]' + t + '[/b]' : t;
  const link = u => fmt === 'discord' ? 'Official report: <' + u + '>' : fmt === 'bbcode' ? 'Official report: [url=' + u + ']View ranked war report[/url]' : 'Official report: ' + u;
  const intro = war.forfeit
    ? (isWin ? 'Forfeit victory over ' + opp.name + ' after ' + durStr + '. Thanks to everyone who stayed ready!' : 'Our Ranked War against ' + opp.name + ' ended by forfeit after ' + durStr + '.')
    : isWin ? (big ? 'Dominant Ranked War victory against ' + opp.name + '! Huge effort over ' + durStr + '.' : close ? 'What a battle! Hard-fought victory over ' + opp.name + '!' : 'Congratulations to everyone on our Ranked War victory against ' + opp.name + '!')
    : isLoss ? (close ? 'Hard-fought war against ' + opp.name + ' — came up just short after ' + durStr + '.' : 'Thank you to everyone who stepped up against ' + opp.name + '. Great experience for next time.')
    : 'Thank you to everyone who took part in our Ranked War against ' + opp.name + '.';
  const rankText = describeRankChange(rank, war.winner, team.id, opp.name);
  const respect = Number.isFinite(rw.respect) ? (rw.respect >= 0 ? '+' : '') + num(rw.respect) : '';
  const lines = ['Good day ' + fName + '!', '', [intro, rankText].filter(Boolean).join(' '), '', head('RANKED WAR RESULTS'), '',
    '- Ranked War #' + war.id + ' | ' + date(war.start) + ' to ' + date(war.end) + ' (' + durStr + ')',
    '- ' + (isWin ? 'Victory' : isLoss ? 'Defeat' : 'Completed') + (war.forfeit ? ' (forfeit)' : '') + ' | ' + fName + ' ' + num(team.score) + ' vs ' + opp.name + ' ' + num(opp.score)];
  if (rank.after) lines.push('- Rank: ' + (rank.before && rank.before !== rank.after ? rank.before + ' → ' + rank.after : rank.after));
  if (p) {
    const c = ledger.cost.trim() ? dollars(ledger.cost) : 0n;
    lines.push('- Total earnings: ' + money(dollars(ledger.gross)) + (ledger.isEstimate ? ' (ESTIMATE)' : ''));
    if (c) lines.push('- Expenses: ' + money(c), '- Net earnings: ' + money(net));
    if (p.reserve > 0n) lines.push('- Flat vault reserve: ' + money(p.reserve));
  }
  if (respect) lines.push('- Bonus respect: ' + respect);
  if (rw.points) lines.push('- Points: ' + num(rw.points));
  for (const item of rw.items || []) lines.push('- ' + num(item.quantity) + 'x ' + item.name);
  lines.push('- Activity: ' + num(team.attacks) + ' hits (' + hph + '/hr) · ' + hitters.length + '/' + team.members.length + ' active', '');
  if (settings.showMvp && hitters.length) {
    const mvps = [...hitters].sort((a, b) => useScore ? (toHundredths(b.score) > toHundredths(a.score) ? 1 : toHundredths(b.score) < toHundredths(a.score) ? -1 : b.attacks - a.attacks || a.id - b.id) : (b.attacks - a.attacks || a.id - b.id)).slice(0, 3);
    lines.push(head('TOP PERFORMERS'), '', ...mvps.map((m, i) => (i + 1) + '. ' + m.name + ' — ' + hitsLabel(m.attacks) + (toHundredths(m.score) > 0n ? ' · ' + fmtScore(toHundredths(m.score)) + ' score' : '')), '');
  }
  let table = '';
  if (!p) lines.push('Payouts will be announced once sales and expenses are confirmed (' + rulesSummary(rules) + ').', '');
  else {
    const payable = p.list.filter(m => m.amount > 0n).sort((a, b) => (b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : b.attacks - a.attacks || a.id - b.id));
    const rate = p.effectiveMode === 'hits' && p.eligHits > 0 ? money((p.basePool + BigInt(p.eligHits) / 2n) / BigInt(p.eligHits)) : null;
    const modeDesc = p.effectiveMode === 'score' ? 'war score only' : p.effectiveMode === 'hybrid' ? (rules.hitWeight + '% hits / ' + (100 - rules.hitWeight) + '% score') : 'hits only';
    const matrix = [useScore ? ['Member', 'Hits', 'Score', 'Payout'] : ['Member', 'Hits', 'Payout'], ...payable.map(m => useScore ? [m.name, m.attacks, fmtScore(m.scoreH), money(m.amount)] : [m.name, m.attacks, money(m.amount)]), useScore ? ['TOTAL', p.eligHits, fmtScore(p.eligScoreH), money(p.pool)] : ['TOTAL', p.eligHits, money(p.pool)]];
    const plainT = matrix.map(r => r.join(' | ')).join('\n'), codeT = alignTable(matrix); table = plainT;
    lines.push(head('PAYOUT DISTRIBUTION' + (ledger.isEstimate ? ' (ESTIMATE)' : '')), '',
      ledger.isEstimate ? 'Note: Pre-sale estimate only — final numbers will follow once rewards sell.' : 'Payouts follow our ' + bpToPct(p.mBp) + '/' + bpToPct(10000n - p.mBp) + ' split' + (p.reserve > 0n ? ' (after ' + money(p.reserve) + ' flat vault reserve)' : '') + ' using ' + modeDesc + (rules.minHits > 0 ? ' (min ' + rules.minHits + ' hits)' : '') + '.', '',
      '- Total member payout: ' + money(p.pool), '- Total faction vault: ' + money(p.vault));
    if (rate) lines.push('- Base payment per hit: approximately ' + rate);
    lines.push('', head('INDIVIDUAL WAR PAYOUTS'), '', fmt === 'discord' ? '```\n' + codeT + '\n```' : fmt === 'bbcode' ? '[code]\n' + codeT + '\n[/code]' : plainT, '');
    const adjs = p.list.filter(m => m.adj !== 0n);
    if (adjs.length) lines.push(head('ADJUSTMENTS'), '', ...adjs.map(m => '- ' + m.name + ': ' + (m.adj > 0n ? '+' : '') + money(m.adj) + (m.adjNote ? ' (' + m.adjNote + ')' : '')), '');
    lines.push(head('FACTION VAULT'), '', 'We allocated ' + money(p.vault) + ' to the faction vault for supplies, equipment, and upcoming Ranked Wars.', '');
    if (settings.goal) {
      let gl = 'Let us keep pushing toward our goal of ' + settings.goal + '+ faction respect.';
      try { const gn = Number(dollars(settings.goal)); if (Number.isFinite(faction?.respect) && gn > 0) gl = faction.respect >= gn ? 'We passed our ' + settings.goal + ' respect goal — currently at ' + num(faction.respect) + ' respect!' : 'Now at ' + num(faction.respect) + ' / ' + settings.goal + ' respect — only ' + num(gn - faction.respect) + ' to go!'; } catch {}
      lines.push(gl, '');
    }
    const ec = p.list.filter(m => m.excluded).length;
    if (ec) lines.push('Note: ' + ec + ' member' + (ec === 1 ? ' was' : 's were') + ' below the ' + rules.minHits + '-hit minimum.', '');
    lines.push(head('TL;DR') + ': ' + compact(net) + ' net' + (ledger.isEstimate ? ' (est.)' : '') + (respect ? ' · ' + respect + ' respect' : '') + ' · ' + payable.length + ' paid ' + compact(p.pool) + (rate ? ' (~' + rate + '/hit)' : '') + ' · ' + compact(p.vault) + ' vaulted.', '');
  }
  lines.push(link('https://www.torn.com/war.php?step=rankreport&rankID=' + war.id), '', 'Thank you for your effort and dedication.');
  if (settings.motto.trim()) lines.push('', settings.motto.trim());
  if (settings.signoff.trim()) lines.push('', settings.signoff.trim());
  return {message: lines.join('\n'), table};
}

const fmtPicker = fmt => `<div class="pills">${[['plain', 'Plain text'], ['discord', 'Discord'], ['bbcode', 'BBCode']].map(([v, l]) => `<button data-fmt="${v}" class="${fmt === v ? 'active' : ''}">${l}</button>`).join('')}</div>`;
function early(rules) {
  if (!team) return;
  const {message} = buildBulletin(null, 0n, rules, settings.format);
  el('exportsPane').innerHTML = `<div class="card"><b>Results only · #${war.id}</b><small>Enter sales or tap a What-If pill in Split for payouts.</small></div>${fmtPicker(settings.format)}<textarea readonly id="preview"></textarea><button class="wide hot" id="earlyCopy">Copy results update</button>`;
  el('preview').value = message;
  el('earlyCopy').onclick = async () => { if (await copy(message, false)) flash(el('earlyCopy'), 'Copied ✓'); };
  el('exportsPane').querySelectorAll('[data-fmt]').forEach(btn => btn.onclick = () => { settings.format = btn.dataset.fmt; try { saveSettings(); } catch {} early(rules); });
}

function reports(p, net, per, paidAmt, rules) {
  const os = {parts: !!el('partsDetails')?.open, audit: !!el('auditDetails')?.open};
  const fName = faction?.name || team.name, other = war.factions.find(x => x.id !== team.id);
  const gross = dollars(ledger.gross), cost = ledger.cost.trim() ? dollars(ledger.cost) : 0n;
  const mStr = bpToPct(p.mBp), vStr = bpToPct(10000n - p.mBp), url = 'https://www.torn.com/war.php?step=rankreport&rankID=' + war.id;
  const summary = [fName + ' vs ' + other.name + ' · War #' + war.id + (ledger.isEstimate ? ' (ESTIMATE)' : ''), date(war.start) + ' · ' + team.score + ' to ' + other.score, 'Sales ' + money(gross) + ' | Costs ' + money(cost) + ' | Net ' + money(net), (p.reserve > 0n ? 'Reserve ' + money(p.reserve) + ' | ' : '') + 'Members (' + mStr + '%) ' + money(p.pool) + ' | Vault (' + vStr + '%) ' + money(p.vault), p.eligibleCount + ' paid · ' + team.attacks + ' hits' + (per ? ' · ~' + per + '/hit' : ' · ' + rulesSummary(rules))].join('\n');
  const {message, table} = buildBulletin(p, net, rules, settings.format);
  const base = (fName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_|_$/g, '') || 'Faction') + '-' + date(war.start).slice(0, 10) + '-war-' + war.id;
  const sheet = (priv, sep = ',') => {
    const h = ['War ID', 'Start TCT', 'Opponent', 'Member', 'Player ID', 'Hits', 'Score', 'Base ($)', 'Adjustment ($)', 'Adj Note', 'Earned ($)', 'Payout mode', 'Data status', 'War sales', 'War expenses', 'Flat reserve', 'War net', 'Total member payout', 'Vault', 'Qualifying hits', 'Approx per hit', 'Official report'];
    if (priv) h.push('Local status', 'Marked paid UTC');
    return [h, ...p.list.map(m => {
      const r = [war.id, date(war.start), other.name, m.name, m.id, m.attacks, fmtScore(m.scoreH), m.baseAmount, m.adj, m.adjNote, m.amount, rulesSummary(rules), ledger.isEstimate ? 'Estimate' : 'Final', gross, cost, p.reserve, net, p.pool, p.vault, p.eligHits, per ? per.replace(/[$,]/g, '') : '', url];
      const st = ledger.paid[m.id]; if (priv) r.push(st ? 'Marked paid' : m.amount > 0n ? 'Due' : m.excluded ? 'Excluded' : 'No payout', st ? new Date(st).toISOString() : '');
      return r;
    })].map(r => r.map(csvCell).join(sep)).join('\r\n') + '\r\n';
  };
  el('exportsPane').innerHTML = `<div class="card ${ledger.isEstimate ? 'est' : 'hero'}"><small>SHARE HUB · #${war.id} ${ledger.isEstimate ? '<span class="badge est">EST</span>' : ''}</small><strong>${money(p.pool)} pool</strong><small>${p.list.length} members · ${p.eligibleCount} paid · ${team.attacks} hits</small><nav style="margin-top:8px"><button id="letterTop" class="hot">Copy message</button><button id="send">Save CSV</button></nav></div><small id="feedback" role="status"></small>${fmtPicker(settings.format)}<textarea id="preview" readonly aria-label="Faction message"></textarea><nav><button id="summary">Copy summary</button><button id="totals">Copy table</button></nav><nav><button id="csv">Copy CSV</button><button id="cells">Copy Sheets</button><button id="saveNews">Save TXT</button></nav><details id="partsDetails"><summary>Copy shorter message parts</summary><div id="parts"></div></details><details id="auditDetails"><summary>Leader checklist · private</summary><p class="num">${money(paidAmt)} paid · ${money(p.pool - paidAmt)} due</p><small>Includes payment status &amp; UTC timestamps. Keep private.</small><button class="wide" id="audit">Export leader CSV</button></details>`;
  el('partsDetails').open = os.parts; el('auditDetails').open = os.audit;
  el('exportsPane').querySelectorAll('[data-fmt]').forEach(btn => btn.onclick = () => { settings.format = btn.dataset.fmt; try { saveSettings(); } catch {} reports(p, net, per, paidAmt, rules); });
  const chunks = [''];
  for (const l of message.split('\n')) { if (chunks[chunks.length - 1].length + l.length > 840) chunks.push(''); chunks[chunks.length - 1] += l + '\n'; }
  chunks.forEach((c, i) => {
    const b = document.createElement('button'); b.className = 'wide'; b.textContent = 'Copy part ' + (i + 1) + ' of ' + chunks.length;
    b.onclick = async () => { if (await copy(fName + ' #' + war.id + ' (' + (i + 1) + '/' + chunks.length + ')\n' + c.trim(), false)) flash(b, 'Copied ✓'); };
    el('parts').append(b);
  });
  el('preview').value = message;
  el('letterTop').onclick = async () => { if (await copy(message, false)) flash(el('letterTop'), 'Copied ✓'); };
  el('summary').onclick = async () => { if (await copy(summary, false)) flash(el('summary'), 'Copied ✓'); };
  el('totals').onclick = async () => { if (await copy(table, false)) flash(el('totals'), 'Copied ✓'); };
  el('csv').onclick = async () => { if (await copy(sheet(false), false)) flash(el('csv'), 'Copied ✓'); };
  el('cells').onclick = async () => { if (await copy(sheet(false, '\t'), false)) flash(el('cells'), 'Copied ✓'); };
  el('saveNews').onclick = () => exportFile(message, base + '-report.txt');
  el('send').onclick = () => exportFile(sheet(false), base + '-earnings.csv');
  el('audit').onclick = () => exportFile(sheet(true), base + '-private.csv');
}

function listSavedWars(fid) {
  const byWid = new Map(); let len = 0; try { len = localStorage.length; } catch { return []; }
  const rn = new RegExp('^rwledger\\.v1\\.' + fid + '\\.(\\d+)$'), ro = new RegExp('^valerosa\\.v1\\.' + fid + '\\.(\\d+)$');
  for (let i = 0; i < len; i++) {
    const k = localStorage.key(i); if (!k) continue;
    const mn = k.match(rn), mo = k.match(ro), m = mn || mo; if (!m) continue;
    const wid = Number(m[1]); if (!mn && byWid.has(wid)) continue;
    try { const d = JSON.parse(localStorage.getItem(k)); if (d && typeof d === 'object') byWid.set(wid, {wid, key: k, data: d, legacy: !mn}); } catch {}
  }
  return [...byWid.values()].sort((a, b) => (b.data.meta?.start || b.wid) - (a.data.meta?.start || a.wid));
}

function renderSetup() {
  const fid = faction?.id, savedList = fid ? listSavedWars(fid) : [];
  let sumP = 0n, sumV = 0n, sumN = 0n, nW = 0;
  for (const w of savedList) {
    try { if (w.data.meta?.pool) sumP += BigInt(w.data.meta.pool); if (w.data.meta?.vault) sumV += BigInt(w.data.meta.vault); if (w.data.meta?.net) { sumN += BigInt(w.data.meta.net); nW++; } } catch {}
  }
  const canApply = !!(team && Object.keys(ledger?.paid || {}).length === 0);
  el('setupPane').innerHTML = `<div class="card"><small>APPEARANCE &amp; POSITION</small><div class="row" style="margin-top:4px"><div class="theme-dots">${Object.entries(THEMES).map(([k, t]) => `<button class="dot ${settings.theme === k ? 'active' : ''}" data-th="${k}" style="background:${t.accent}" aria-label="${k}"></button>`).join('')}</div><div class="pills" style="margin:0;max-width:170px">${CORNER_ORDER.map(c => `<button data-cn="${c}" class="${settings.corner === c ? 'active' : ''}" style="min-height:30px;padding:3px 6px">${c.toUpperCase()}</button>`).join('')}</div></div></div>
  <div class="card"><small>FACTION DEFAULTS${faction ? ' · ' + esc(faction.name) + ' [' + faction.id + ']' : ''}</small>
    <div class="rule-grid"><label>Default members (%)<input id="sPct" inputmode="decimal" maxlength="6" value="${esc(settings.memberPct)}"></label><label>Default reserve ($)<input id="sRes" autocomplete="off" maxlength="24" value="${esc(settings.reserve || '0')}"></label></div>
    <div class="rule-grid"><label>Min hits (0 = all)<input id="sMin" inputmode="numeric" maxlength="5" value="${settings.minHits}"></label><label>Default method<select id="sMode"><option value="hits" ${settings.mode === 'hits' ? 'selected' : ''}>Hits only</option><option value="score" ${settings.mode === 'score' ? 'selected' : ''}>Score only</option><option value="hybrid" ${settings.mode === 'hybrid' ? 'selected' : ''}>Hybrid</option></select></label></div>
    <label id="sHybridWrap" ${settings.mode !== 'hybrid' ? 'hidden' : ''}>Hits weight (%) · rest is score<input id="sHitW" inputmode="numeric" maxlength="3" value="${settings.hitWeight}"></label>
    <label>Respect goal (optional)<input id="sGoal" inputmode="numeric" placeholder="e.g. 200,000" value="${esc(settings.goal)}"></label>
    <label>Faction motto (optional)<input id="sMotto" maxlength="120" value="${esc(settings.motto)}"></label>
    <label>Sign-off (optional)<input id="sSign" maxlength="60" value="${esc(settings.signoff)}"></label>
    <label class="check"><input id="sMvp" type="checkbox" ${settings.showMvp ? 'checked' : ''}> Include Top 3 Performers shoutout</label>
    <small id="inlineMsg" role="status"></small>
    <button id="saveSet" class="wide hot">Save defaults</button>
    ${canApply ? '<button id="applySetNow" class="wide" style="margin-top:6px">Apply defaults to war #' + war.id + '</button>' : ''}
  </div>
  <details open><summary>Saved war history (${savedList.length})</summary>
    ${savedList.length ? `<div class="grid"><div><small>Total paid pools</small><b class="num">${compact(sumP)}</b></div><div><small>Total vaulted</small><b class="num">${compact(sumV)}</b></div><div><small>Settled wars</small><b class="num">${nW}</b></div><div><small>Avg war net</small><b class="num">${compact(nW ? sumN / BigInt(nW) : 0n)}</b></div></div><input id="histSearch" type="search" placeholder="Filter by opponent or #ID" style="margin:6px 0">` : ''}<div id="histList"></div></details>
  <details><summary>Backup &amp; restore (JSON)</summary><small>API keys are never included in backups.</small><nav><button id="expJson" class="hot">Export backup</button><button id="copyJson">Copy JSON</button></nav><small id="bakMsg" role="status"></small><label>Paste backup JSON<textarea id="impJson" placeholder='{"format":"rwledger-backup",...}' style="height:86px"></textarea></label><button id="doImport" class="wide">Restore backup</button></details>
  <div class="privacy"><b>API Access &amp; Privacy</b><small>100% local — calls ONLY <b>api.torn.com</b>: v2/faction/basic, v2/user/basic, v2/faction/rankedwars, v2/faction/{id}/rankedwarreport (+ optional v2/torn/items &amp; v1/torn/?selections=stats for estimates). Needs Limited Access + Faction API permission.</small>${!hasPdaKey() ? '<button id="forgetKey" class="wide danger-btn" style="margin-top:8px">Remove saved API key</button>' : ''}</div>`;
  el('setupPane').querySelectorAll('[data-th]').forEach(b => b.onclick = () => { settings.theme = b.dataset.th; applyTheme(settings.theme); try { saveSettings(); } catch {} renderSetup(); });
  el('setupPane').querySelectorAll('[data-cn]').forEach(b => b.onclick = () => { settings.corner = b.dataset.cn; el('cornerBtn').textContent = CORNER_ICONS[settings.corner]; try { saveSettings(); } catch {} fit(); renderSetup(); });
  el('sMode').onchange = () => { el('sHybridWrap').hidden = el('sMode').value !== 'hybrid'; };
  const drawHist = () => {
    const q = (el('histSearch')?.value || '').toLowerCase().trim();
    const fl = savedList.filter(w => !q || (String(w.wid) + ' ' + (w.data.meta?.opp || '')).toLowerCase().includes(q));
    el('histList').innerHTML = fl.length ? fl.map(w => `<div class="hist-row row"><div style="min-width:0"><b>#${w.wid}${w.data.meta?.opp ? ' vs ' + esc(w.data.meta.opp) : ''}</b><small class="num">${w.data.meta?.start ? date(w.data.meta.start).slice(0, 10) + ' · ' : ''}${w.data.meta?.pool ? money(BigInt(w.data.meta.pool)) : (w.data.gross ? 'Sales $' + esc(w.data.gross) : 'Draft')} · ${Object.keys(w.data.paid || {}).length} paid${w.legacy ? ' · v4' : ''}</small></div><button class="ghost" data-open-war="${w.wid}">Open</button></div>`).join('') : '<small>No matching saved wars.</small>';
    el('histList').querySelectorAll('[data-open-war]').forEach(b => b.onclick = () => show(Number(b.dataset.openWar)));
  };
  drawHist(); if (el('histSearch')) el('histSearch').oninput = drawHist;
  el('saveSet').onclick = () => {
    const im = el('inlineMsg');
    try {
      const bp = parsePctBp(el('sPct').value, 9000n), rr = el('sRes').value.trim(), gr = el('sGoal').value.trim();
      settings.memberPct = Number(bpToPct(bp)); settings.reserve = rr ? dollars(rr).toLocaleString('en-US') : '0';
      settings.minHits = clampInt(el('sMin').value, 0, 100000, 0); settings.mode = el('sMode').value;
      settings.hitWeight = clampInt(el('sHitW').value, 0, 100, 50); settings.goal = gr ? (dollars(gr) > 0n ? dollars(gr).toLocaleString('en-US') : '') : '';
      settings.motto = el('sMotto').value.trim(); settings.signoff = el('sSign').value.trim(); settings.showMvp = el('sMvp').checked; settings.onboarded = true;
      saveSettings(); im.className = 'ok'; im.textContent = 'Defaults saved!'; toast('Saved faction defaults ✓');
      if (plan) render(); else if (team) early(getWarRules(ledger));
    } catch (e) { im.className = ''; im.textContent = e.message; }
  };
  if (el('applySetNow')) el('applySetNow').onclick = () => {
    if (!team || Object.keys(ledger.paid).length > 0) return;
    el('saveSet').click();
    ledger.memberPct = String(settings.memberPct); ledger.reserve = settings.reserve; ledger.minHits = settings.minHits; ledger.mode = settings.mode; ledger.hitWeight = settings.hitWeight;
    renderSplitControls(); render(); showTab('split'); toast('Applied defaults to war #' + war.id);
  };
  const buildBak = () => {
    const entries = {}; let len = 0; try { len = localStorage.length; } catch {}
    for (let i = 0; i < len; i++) { const k = localStorage.key(i); if (k && (/^rwledger\.v1\.\d+\.\d+$/.test(k) || /^rwledger\.settings\.\d+$/.test(k))) entries[k] = readStorage(k); }
    if (faction?.id) for (const w of listSavedWars(faction.id)) if (w.legacy && !(STORE.war(faction.id, w.wid) in entries)) entries[STORE.war(faction.id, w.wid)] = JSON.stringify(w.data);
    return JSON.stringify({format: 'rwledger-backup', version: 2, exportedAt: new Date().toISOString(), entries}, null, 2);
  };
  el('expJson').onclick = () => exportFile(buildBak(), 'torn-rw-ledger-backup-' + new Date().toISOString().slice(0, 10) + '.json', el('bakMsg'));
  el('copyJson').onclick = async () => { if (await copy(buildBak(), false)) flash(el('copyJson'), 'Copied ✓'); };
  el('doImport').onclick = async () => {
    const bm = el('bakMsg');
    try {
      const p = JSON.parse(el('impJson').value.trim());
      check(p?.format === 'rwledger-backup' && p.entries && typeof p.entries === 'object', 'Invalid backup format.');
      const ks = Object.keys(p.entries).filter(k => /^rwledger\.v1\.\d+\.\d+$/.test(k) || /^rwledger\.settings\.\d+$/.test(k));
      check(ks.length > 0, 'No valid ledger entries found.');
      if (!(await askConfirm({title: 'Restore backup?', body: 'Restore ' + ks.length + ' records? Existing wars with the same ID will be overwritten.', okText: 'Restore'}))) return;
      let c = 0; for (const k of ks) { if (typeof p.entries[k] !== 'string') continue; const o = JSON.parse(p.entries[k]); if (o && typeof o === 'object') { writeStorage(k, p.entries[k]); c++; } }
      if (faction?.id) loadSettings(faction.id); el('impJson').value = ''; toast('Restored ' + c + ' records ✓');
      if (war) show(war.id); else renderSetup();
    } catch (e) { bm.textContent = 'Restore failed: ' + e.message; }
  };
  if (el('forgetKey')) el('forgetKey').onclick = async () => {
    if (!(await askConfirm({title: 'Remove API key?', body: 'Deletes your saved API key. Your war ledgers stay safe.', okText: 'Remove', danger: true}))) return;
    removeStorage(STORE.key); faction = null; leaderName = ''; updateBrand(); clear(); needKeyUi();
  };
}

async function monitor() {
  if (checking || !started || document.hidden || !baseline || $('main').hidden || !faction) return;
  checking = true; const token = serial;
  try {
    const data = await api('faction/rankedwars?limit=20&offset=0');
    if (!Array.isArray(data.rankedwars)) return;
    const w = data.rankedwars.filter(x => x.end).sort((a, b) => b.end - a.end)[0];
    if (token !== serial || !w || w.end <= baseline || w.id === war?.id) return;
    if (!war && !selected && Number(el('wars').value) === w.id) { load(0, w.id); return; }
    const btn = el('fresh'); btn.textContent = 'New result · #' + w.id + ' · Open war →'; btn.hidden = false; btn.onclick = () => load(0, w.id);
  } catch {} finally { checking = false; }
}
setInterval(monitor, 180000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) monitor(); });

bindAmount(el('gross')); bindAmount(el('cost')); bindRuleInputs();
el('wars').onchange = e => show(Number(e.target.value));
el('reload').onclick = () => boot(true);
el('next').onclick = () => load(page + 20);
el('prev').onclick = () => load(Math.max(0, page - 20));
el('go').onclick = () => { const v = el('wid').value.trim(); show(Number(v.match(/(?:^|[?&])rankID=(\d+)/i)?.[1] || v.replace(/^#/, ''))); };
window.addEventListener('storage', e => { if (slot && (e.key === slot || e.key === null)) { ++serial; clearPin(); clear(); msg('Local records changed. Refresh wars.'); } });

try { restorePinnedSlip(); } catch { removeStorage(STORE.pin); }
} catch (err) {
  showFatal(err);
}
})();
