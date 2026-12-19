// ==UserScript==
// @name         Torn Ranked War Ledger
// @version      5.0.0
// @description  Universal ranked war calculator, payout checklist & dynamic report generator for Torn PDA and desktop
// @match        https://www.torn.com/factions.php*
// @match        https://www.torn.com/war.php*
// @match        https://torn.com/factions.php*
// @match        https://torn.com/war.php*
// @run-at       document-end
// @grant        none
// ==/UserScript==
(() => {
'use strict';
if (window.top !== window.self || document.getElementById('rw-ledger')) return;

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
const DEFAULT_SETTINGS = {
  memberPct: 90,
  mode: 'hits',
  hitWeight: 50,
  minHits: 0,
  signoff: '',
  motto: '',
  goal: '',
  showMvp: true,
  format: 'plain'
};
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
const ROMAN = {i: 1, ii: 2, iii: 3, iv: 4};

const host = document.createElement('div');
host.id = 'rw-ledger';
(document.body || document.documentElement).append(host);
const root = host.attachShadow({mode: 'closed'});
root.innerHTML = `<style>
:host{all:initial;font:15px/1.45 system-ui,-apple-system,sans-serif;color:#eef6ff}
*{box-sizing:border-box}
aside,main{position:fixed;top:10px;left:0;z-index:2147483646;transform-origin:top left;border:1px solid #365269;border-radius:17px;box-shadow:0 10px 35px #0009;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
aside{background:#101d2b}
main{background:#0b1623;padding:0 13px 18px}
header,section,nav,.slip-head,.group,.row-between{display:flex;align-items:center;gap:6px;justify-content:space-between}
header{position:sticky;top:0;z-index:3;margin:0 -13px;padding:9px 13px;background:#102234;border-bottom:1px solid #223b52;color:#70efcc;font-weight:800}
header .brand{display:flex;flex-direction:column;min-width:0;flex:1;line-height:1.15}
header .brand span{font-size:14px;letter-spacing:1.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header .brand small{letter-spacing:.4px;font-weight:600;color:#9cc2db;font-size:11px;margin:0}
button,input,select,textarea,a{font:inherit;color:inherit;background:#203449;border:1px solid #38546c;padding:9px 10px;border-radius:9px;min-width:0;min-height:44px}
button,a,summary{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button,a{font-size:14px;font-weight:650;text-decoration:none;flex-shrink:0;text-align:center}
button:active,a:active{opacity:.65}
button:disabled{opacity:.45}
.hot{background:#77edca;color:#082827;border-color:#5bd4b0}
.warn-btn{background:#47351b;color:#ffd58c;border-color:#78592b}
.danger-btn{background:#412028;color:#ffb4c2;border-color:#6d3542}
.ghost{background:transparent;border-color:#35516a;color:#b6c9dc;padding:5px 10px;min-height:34px;font-size:12px}
input,select,textarea{width:100%;font-size:16px}
input[type="checkbox"]{width:20px;height:20px;min-height:20px;padding:0;accent-color:#77edca;flex-shrink:0}
textarea{height:120px}
small,label{display:block;color:#b6c9dc;font-size:13px;overflow-wrap:anywhere}
label,nav,select{margin:7px 0}
label{flex:1}
label.check{display:flex;align-items:center;gap:8px;cursor:pointer;color:#eef6ff;margin:8px 0}
section{border-top:1px solid #253a4e;padding:11px 0;gap:8px}
section>div{flex:1;min-width:0}
strong{font-size:21px;color:#77edca}
p{margin:7px 0}
b{overflow-wrap:anywhere}
summary{padding:10px 0;color:#95c9ff;font-weight:600}
[hidden]{display:none!important}
#open{width:100%;font-size:14px;font-weight:800;padding:11px 14px;white-space:nowrap}
#slip{padding:12px}
#slip:empty{display:none}
.slip-head{margin-bottom:4px;gap:8px}
.slip-head small{margin:0}
#msg{color:#ffd185;white-space:pre-wrap;margin:6px 0;font-size:13px}
#msg.ok,#inlineMsg.ok{color:#77edca}
#msg:empty,#inlineMsg:empty{display:none}
#inlineMsg{color:#ffd185;font-size:13px;margin:4px 0;white-space:pre-wrap}
.card{padding:12px 13px;border-radius:14px;background:linear-gradient(130deg,#153c42,#12293b);margin:10px 0;border:1px solid #255059}
.card.est{background:linear-gradient(130deg,#3e3319,#1e2a38);border-color:#785c27}
.badge{display:inline-block;padding:2px 7px;border-radius:99px;font-size:11px;font-weight:750;letter-spacing:.4px;background:#204c4e;color:#77edca;vertical-align:middle}
.badge.est{background:#523e18;color:#ffd58c}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:9px 0}
.grid div{background:#152639;padding:9px 10px;border-radius:12px;overflow-wrap:anywhere}
.grid small{font-size:12px}
.grid b{font-size:15px}
.tabs{gap:4px;margin:8px 0}
.tabs button{flex:1;padding:8px 3px;font-size:12.5px;min-height:40px;white-space:nowrap}
nav button,.wide{flex:1;width:100%}
progress{width:100%;accent-color:#77edca;height:10px;margin:6px 0}
#queue section{padding:11px 0}
#queue section:first-of-type{border-top:none}
.group{padding:6px 10px;margin:10px 0 2px;border-radius:8px;font-size:11.5px;font-weight:750;letter-spacing:.6px;text-transform:uppercase;background:#132638;color:#9fc0d8}
.group-due{background:#113639;color:#77edca;border:1px solid #255a58}
.group-paid{background:#122434;color:#8eb7ab}
.group-zero{background:#101c28;color:#8298ac}
.amt{display:block;font-weight:700;color:#eef6ff;margin-top:2px}
.due-row .amt{color:#77edca}
.paid-row{opacity:.72}
.zero-row{opacity:.52}
.paid-tag{color:#77edca;font-weight:600}
.est-box{background:#162435;border:1px solid #355069;border-radius:12px;padding:10px;margin:8px 0}
.est-box small{font-size:12px}
.rule-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.hist-row{padding:9px 0;border-top:1px solid #253a4e}
.hist-row small{font-size:12px}
#preview{height:250px;font:13.5px/1.45 system-ui,-apple-system,sans-serif;background:#0c1926;padding:11px}
#parts button{margin-bottom:5px}
#backup{font-size:13px;margin-top:8px}
.privacy{background:#111f2e;border:1px solid #274056;border-radius:12px;padding:10px 12px;margin:8px 0}
.privacy small{font-size:12px;line-height:1.45}
.pill-row{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
.pill-row button{flex:1;min-height:36px;padding:6px;font-size:12.5px}
</style>
<aside><div id="slip"></div><button class="hot" id="open">War Ledger</button></aside>
<main hidden>
  <header>
    <div class="brand"><span id="brandTitle">RANKED WAR LEDGER</span><small id="brandSub">Local • No external servers</small></div>
    <button id="close">Hide</button>
  </header>
  <div id="keyBox" class="card" hidden>
    <b>Enter your Torn API key</b>
    <small>Stored only on this device. Requires <b>Limited Access</b> with Faction API permission. (In Torn PDA, enable API key substitution to skip this.)</small>
    <nav><input id="keyInput" type="password" autocomplete="off" placeholder="16-character API key" maxlength="32"><button id="saveKey" class="hot">Save</button></nav>
  </div>
  <button class="wide hot" hidden id="fresh"></button>
  <div id="choose" hidden>
    <select id="wars" aria-label="Choose war"></select>
    <details id="history"><summary>More wars &amp; report lookup</summary>
      <nav><button id="prev">Newer</button><button id="reload">Refresh</button><button id="next">Older</button></nav>
      <small>Paste a Torn ranked war report link, rankID=12345, or the war ID number.</small>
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
    <label>War sales ($) · enter 30m, 1.2b, or 30,000,000<input id="gross" placeholder="Total received" autocomplete="off" spellcheck="false" maxlength="32"></label>
    <label>Expenses ($) · leave at 0 for net profit<input id="cost" autocomplete="off" spellcheck="false" maxlength="32"></label>
    <details id="warRules">
      <summary id="warRulesSum">Payout rules · 90/10 · Hits only</summary>
      <div class="rule-row">
        <label>Members share (%)<input id="wPct" inputmode="numeric" maxlength="3"></label>
        <label>Min hits (0 = all)<input id="wMin" inputmode="numeric" maxlength="5"></label>
      </div>
      <label>Payout method<select id="wMode">
        <option value="hits">Hits only</option>
        <option value="score">War score only</option>
        <option value="hybrid">Hybrid (hits + score)</option>
      </select></label>
      <label id="wHybridWrap" hidden>Hits weight (%) · rest is score<input id="wHitW" inputmode="numeric" maxlength="3"></label>
      <small id="wRuleHint">Changes here apply to this war only until someone is marked paid.</small>
    </details>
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
</main>`;

const $ = s => root.querySelector(s);
const el = id => $('#' + id);
const msg = (t, ok = false) => { const m = el('msg'); m.textContent = t; m.className = ok ? 'ok' : ''; };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const money = n => '$' + n.toLocaleString('en-US');
const date = t => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' TCT';
const shortDate = t => new Date(t * 1000).toISOString().slice(5, 16).replace('T', ' ') + ' TCT';
const hitsLabel = n => n + (n === 1 ? ' hit' : ' hits');
const valid = n => Number.isSafeInteger(n) && n > 0;
function check(ok, error) { if (!ok) throw Error(error); }

function readStorage(k) { try { return localStorage.getItem(k); } catch { return null; } }
function writeStorage(k, v) {
  try { localStorage.setItem(k, v); }
  catch { throw Error('Could not save on this device. Check browser storage space.'); }
}
function removeStorage(k) { try { localStorage.removeItem(k); } catch {} }

const flashTimers = new WeakMap();
function flash(btn, text) {
  if (!btn || !btn.isConnected) return;
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;
  btn.textContent = text;
  clearTimeout(flashTimers.get(btn));
  flashTimers.set(btn, setTimeout(() => { if (btn.isConnected) btn.textContent = btn.dataset.label; }, 1600));
}

function getApiKey() {
  if (KEY_RE.test(PDA_TOKEN)) return PDA_TOKEN;
  const saved = (readStorage(STORE.key) || '').trim();
  return KEY_RE.test(saved) ? saved : '';
}
const hasPdaKey = () => KEY_RE.test(PDA_TOKEN);

function clampInt(val, min, max, fallback) {
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

function dollars(s) {
  s = String(s).trim().replace(/^\$/, '');
  const short = s.match(/^(\d+)(?:\.(\d+))?\s*([kmb])$/i);
  if (short) {
    const n = {k: 3, m: 6, b: 9}[short[3].toLowerCase()];
    const fraction = short[2] || '';
    check(fraction.length <= n, 'Use whole dollars.');
    return BigInt(short[1] + fraction.padEnd(n, '0'));
  }
  check(/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s), 'Enter whole dollars, e.g. 125,000,000.');
  return BigInt(s.replace(/,/g, ''));
}

function compact(x) {
  const neg = x < 0n ? '-' : '';
  const abs = x < 0n ? -x : x;
  if (abs < 1000000n) return neg + money(abs);
  const mHundredths = (abs + 5000n) / 10000n;
  if (mHundredths < 100000n) {
    return neg + money(mHundredths / 100n) + '.' + String(mHundredths % 100n).padStart(2, '0') + 'M';
  }
  const bHundredths = (abs + 5000000n) / 10000000n;
  return neg + money(bHundredths / 100n) + '.' + String(bHundredths % 100n).padStart(2, '0') + 'B';
}

function toHundredths(val) {
  if (val === null || val === undefined || val === '') return 0n;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > 1e15) return 0n;
  const [whole, frac] = n.toFixed(2).split('.');
  return BigInt(whole) * 100n + BigInt(frac || '00');
}

function fmtScore(h) {
  const whole = (h / 100n).toLocaleString('en-US');
  const frac = String(h % 100n).padStart(2, '0');
  return frac === '00' ? whole : whole + '.' + frac.replace(/0$/, '');
}

function durationText(sec) {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const parts = [];
  if (d) parts.push(d + 'd');
  if (h || d) parts.push(h + 'h');
  parts.push(m + 'm');
  return parts.join(' ');
}

function parseRank(s) {
  if (!s || typeof s !== 'string') return null;
  const m = s.trim().match(/^(bronze|silver|gold|platinum|diamond)(?:\s+(i|ii|iii|iv|[1-4]))?$/i);
  if (!m) return null;
  const tier = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  const tIdx = TIERS.indexOf(m[1].toLowerCase());
  const rawDiv = (m[2] || '').toLowerCase();
  const div = ROMAN[rawDiv] || (rawDiv ? Number(rawDiv) : 0);
  return {raw: s.trim(), tier, div, tIdx, order: tIdx * 4 + (div || 0)};
}

function describeRankChange(rank, winner, teamId, oppName) {
  if (!rank?.after) return '';
  const a = parseRank(rank.after);
  const b = parseRank(rank.before);
  if (a && b) {
    if (a.order === b.order) {
      return 'We remained in ' + a.raw + ' (' + b.raw + ' → ' + a.raw + '), holding our place in the ' + a.tier + ' tier.';
    }
    if (a.order > b.order) {
      if (a.tIdx > b.tIdx) {
        return 'We promoted out of ' + b.tier + ' and climbed into ' + a.raw + '! Huge milestone for the faction.';
      }
      return 'We climbed within the ' + a.tier + ' tier, advancing from ' + b.raw + ' to ' + a.raw + '!';
    }
    if (a.tIdx < b.tIdx) {
      return 'We moved down from ' + b.raw + ' into ' + a.raw + ' — tough matchup against ' + oppName + ', and we will regroup for the next war.';
    }
    return 'We slipped within the ' + a.tier + ' tier from ' + b.raw + ' to ' + a.raw + (winner === teamId ? '.' : ' — we will push right back up next war.');
  }
  if (rank.before === rank.after) return 'We remained at ' + rank.after + '.';
  if (rank.before) return 'Our rank changed from ' + rank.before + ' to ' + rank.after + '.';
  return 'We finished at ' + rank.after + '.';
}

function rulesSummary(r) {
  const mPct = r.memberPct, vPct = 100 - mPct;
  const modeStr = r.mode === 'score' ? 'Score only' : r.mode === 'hybrid' ? (r.hitWeight + '% hits / ' + (100 - r.hitWeight) + '% score') : 'Hits only';
  return mPct + '/' + vPct + ' · ' + modeStr + (r.minHits > 0 ? ' · Min ' + r.minHits + ' hits' : '');
}

function settle(rows, net, rules) {
  check(net > 0n, 'Positive net profit required.');
  const mPct = BigInt(clampInt(rules.memberPct, 0, 100, 90));
  const pool = net * mPct / 100n;
  const vault = net - pool;
  const minHits = clampInt(rules.minHits, 0, 100000, 0);
  const mode = rules.mode || 'hits';
  const hitWeight = clampInt(rules.hitWeight, 0, 100, 50);
  const enriched = rows.map(m => {
    const scoreH = toHundredths(m.score);
    const hasMin = m.attacks >= minHits;
    const active = mode === 'score' ? (scoreH > 0n && hasMin) : (m.attacks > 0 && hasMin);
    const excluded = !hasMin && (mode === 'score' ? scoreH > 0n : m.attacks > 0);
    return {...m, scoreH, active, excluded, weight: 0n, amount: 0n, rem: 0n};
  });
  const eligible = enriched.filter(m => m.active);
  const totalHits = eligible.reduce((s, m) => s + m.attacks, 0);
  const totalScoreH = eligible.reduce((s, m) => s + m.scoreH, 0n);
  let effectiveMode = mode;
  let note = '';
  if (mode === 'score' && totalScoreH === 0n) {
    effectiveMode = 'hits';
    note = 'No score data reported — fell back to Hits only.';
  } else if (mode === 'hybrid' && totalScoreH === 0n) {
    effectiveMode = 'hits';
    note = 'No score data reported — fell back to Hits only.';
  }
  const activeList = enriched.filter(m =>
    effectiveMode === 'score' ? (m.scoreH > 0n && m.attacks >= minHits) : (m.attacks > 0 && m.attacks >= minHits)
  );
  const eligHits = activeList.reduce((s, m) => s + m.attacks, 0);
  const eligScoreH = activeList.reduce((s, m) => s + m.scoreH, 0n);
  check(activeList.length > 0 && (effectiveMode === 'score' ? eligScoreH > 0n : eligHits > 0), 'No members qualify with the current payout rules.');

  let totalW = 0n;
  if (effectiveMode === 'hits') {
    totalW = BigInt(eligHits);
    for (const m of activeList) m.weight = BigInt(m.attacks);
  } else if (effectiveMode === 'score') {
    totalW = eligScoreH;
    for (const m of activeList) m.weight = m.scoreH;
  } else {
    const H = BigInt(eligHits), S = eligScoreH;
    const hw = BigInt(hitWeight), sw = BigInt(100 - hitWeight);
    totalW = 100n * H * S;
    for (const m of activeList) m.weight = hw * BigInt(m.attacks) * S + sw * m.scoreH * H;
  }

  let left = pool;
  for (const m of activeList) {
    const share = pool * m.weight;
    m.amount = share / totalW;
    m.rem = share % totalW;
    left -= m.amount;
  }
  const ranked = [...activeList].sort((a, b) => (b.rem > a.rem ? 1 : b.rem < a.rem ? -1 : a.id - b.id));
  for (let i = 0; i < Number(left); i++) ranked[i].amount++;
  enriched.sort((a, b) => b.attacks - a.attacks || (b.scoreH > a.scoreH ? 1 : b.scoreH < a.scoreH ? -1 : a.id - b.id));
  check(enriched.reduce((s, m) => s + m.amount, 0n) === pool, 'Allocation error');
  return {
    list: enriched,
    pool,
    vault,
    effectiveMode,
    eligHits,
    eligScoreH,
    eligibleCount: activeList.length,
    note
  };
}

async function rawApi(fullUrl) {
  const k = getApiKey();
  check(KEY_RE.test(k), 'Enter your 16-character Torn API key to continue.');
  const headers = {Authorization: 'ApiKey ' + k};
  let text;
  try {
    if (typeof PDA_httpGet === 'function') {
      const res = await PDA_httpGet(fullUrl, headers);
      text = typeof res === 'string' ? res : res?.responseText;
    } else {
      text = await (await fetch(fullUrl, {headers, credentials: 'omit'})).text();
    }
  } catch { throw Error('Torn API unavailable. Check connection and refresh.'); }
  check(typeof text === 'string' && text.trim(), 'Empty response from Torn API. Check connection and refresh.');
  let data;
  try { data = JSON.parse(text); }
  catch { throw Error('Torn API returned an invalid response. Refresh and try again.'); }
  check(data && typeof data === 'object', 'Unexpected response from Torn API.');
  if (data.error) throw Error('Torn API ' + (data.error.code ?? '?') + ' • ' + (data.error.error || 'Unknown error'));
  return data;
}
const api = path => rawApi('https://api.torn.com/v2/' + path);

let page = 0, serial = 0, wars = [], war, team, ledger, stored, slot, plan, selected, baseline, checking = false, started = false;
let faction = null;
let leaderName = '';
let settings = {...DEFAULT_SETTINGS};
let activeTab = 'split';
let lastEstimate = null;

function loadSettings(fid) {
  let s = {...DEFAULT_SETTINGS};
  const raw = readStorage(STORE.settings(fid));
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') s = {...s, ...parsed};
    } catch {}
  } else {
    const legacyGoal = readStorage('valerosa.goal');
    if (legacyGoal && faction?.name?.toLowerCase() === 'valerosa') s.goal = legacyGoal;
  }
  if (!s.signoff && leaderName) s.signoff = '— ' + leaderName;
  s.memberPct = clampInt(s.memberPct, 0, 100, 90);
  s.hitWeight = clampInt(s.hitWeight, 0, 100, 50);
  s.minHits = clampInt(s.minHits, 0, 100000, 0);
  if (!['hits', 'score', 'hybrid'].includes(s.mode)) s.mode = 'hits';
  if (!['plain', 'discord', 'bbcode'].includes(s.format)) s.format = 'plain';
  s.showMvp = s.showMvp !== false;
  settings = s;
  return s;
}

function saveSettings() {
  if (!faction?.id) return;
  writeStorage(STORE.settings(faction.id), JSON.stringify(settings));
}

function updateBrand() {
  if (faction?.name) {
    el('brandTitle').textContent = faction.name.toUpperCase();
    el('brandSub').textContent = 'War Ledger' + (Number.isFinite(faction.respect) ? ' · ' + faction.respect.toLocaleString('en-US') + ' respect' : '');
    if (!selected) el('open').textContent = faction.name + ' · Wars';
  } else {
    el('brandTitle').textContent = 'RANKED WAR LEDGER';
    el('brandSub').textContent = 'Local • No external servers';
    if (!selected) el('open').textContent = 'War Ledger';
  }
}

async function detectIdentity(force = false) {
  if (faction && !force) return faction;
  const fData = await api('faction/basic');
  const b = fData.basic || fData;
  check(valid(b?.id) && typeof b?.name === 'string' && b.name.trim(), 'Could not detect your faction. Check your API key has Faction access.');
  faction = {
    id: b.id,
    name: b.name.trim(),
    respect: Number.isFinite(b.respect) ? b.respect : null
  };
  if (!leaderName) {
    try {
      const uData = await api('user/basic');
      const p = uData.profile || uData;
      if (typeof p?.name === 'string' && p.name.trim()) leaderName = p.name.trim();
    } catch {}
  }
  loadSettings(faction.id);
  updateBrand();
  return faction;
}

function savePin(m) {
  if (!plan || !war || !team || !m) return;
  const payload = {
    slot,
    warId: war.id,
    factionId: team.id,
    memberId: m.id,
    name: m.name,
    attacks: m.attacks,
    amount: String(m.amount),
    pool: String(plan.pool),
    totalHits: team.attacks,
    isEstimate: !!ledger.isEstimate,
    ts: Date.now()
  };
  try { writeStorage(STORE.pin, JSON.stringify(payload)); } catch {}
}

function readPin() {
  const raw = readStorage(STORE.pin);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || !valid(p.warId) || !valid(p.memberId) || typeof p.slot !== 'string') return null;
    if (Date.now() - (p.ts || 0) > 12 * 3600 * 1000) { removeStorage(STORE.pin); return null; }
    return p;
  } catch { removeStorage(STORE.pin); return null; }
}

function clearPin() {
  selected = null;
  removeStorage(STORE.pin);
  el('slip').replaceChildren();
  updateBrand();
}

function showTab(name) {
  activeTab = name;
  el('splitPane').hidden = name !== 'split';
  el('membersPane').hidden = name !== 'members';
  el('exportsPane').hidden = name !== 'exports';
  el('setupPane').hidden = name !== 'setup';
  el('tabSplit').className = name === 'split' ? 'hot' : '';
  el('tabMembers').className = name === 'members' ? 'hot' : '';
  el('tabShare').className = name === 'exports' ? 'hot' : '';
  el('tabSetup').className = name === 'setup' ? 'hot' : '';
  el('backup').hidden = true;
  if (name === 'setup') renderSetup();
  $('main').scrollTop = 0;
}

el('tabSplit').onclick = () => showTab('split');
el('tabMembers').onclick = () => showTab('members');
el('tabShare').onclick = () => showTab('exports');
el('tabSetup').onclick = () => showTab('setup');

function setFilterLabels(counts) {
  const f = el('filter');
  const labels = counts
    ? ['Everyone (' + counts.all + ')', 'Unpaid (' + counts.due + ')', 'Paid (' + counts.paid + ')', 'Zero / excl. (' + counts.zero + ')']
    : ['Everyone', 'Unpaid', 'Paid', 'Zero / excl.'];
  labels.forEach((t, i) => { if (f.options[i]) f.options[i].textContent = t; });
}

function updateTabCounts(p) {
  if (!p) {
    el('tabMembers').textContent = 'Members';
    setFilterLabels(null);
    return;
  }
  const due = p.list.filter(m => m.amount > 0n && !ledger.paid[m.id]).length;
  const paidCount = p.list.filter(m => m.amount > 0n && ledger.paid[m.id]).length;
  const zero = p.list.filter(m => !m.amount).length;
  el('tabMembers').textContent = due ? 'Members (' + due + ')' : 'Members ✓';
  setFilterLabels({all: p.list.length, due, paid: paidCount, zero});
}

function ensureWarOption(id, label) {
  const sel = el('wars');
  let opt = [...sel.options].find(o => o.value === String(id));
  if (!opt) {
    sel.querySelectorAll('option[data-temp="1"]').forEach(o => o.remove());
    opt = document.createElement('option');
    opt.value = String(id);
    opt.dataset.temp = '1';
    opt.textContent = label || ('Lookup · #' + id);
    sel.prepend(opt);
  } else if (label && opt.dataset.temp) {
    opt.textContent = label;
  }
  sel.value = String(id);
}

function clear() {
  el('exportsPane').replaceChildren();
  el('estWrap').replaceChildren();
  el('history').open = false;
  el('search').value = '';
  el('filter').value = 'all';
  el('wars').querySelectorAll('option[data-temp="1"]').forEach(o => o.remove());
  updateTabCounts(null);
  war = team = plan = lastEstimate = null;
  el('report').replaceChildren();
  el('mainTabs').hidden = true;
  el('splitPane').hidden = true;
  el('membersPane').hidden = true;
  el('exportsPane').hidden = true;
  el('setupPane').hidden = true;
  el('backup').hidden = true;
  msg('');
  fit();
}

function status(w) { return w.end ? 'Final' : w.start > Date.now() / 1000 ? 'Scheduled' : 'Live'; }

function needKeyUi() {
  const ok = !!getApiKey();
  el('keyBox').hidden = ok;
  el('choose').hidden = !ok;
  return ok;
}

el('saveKey').onclick = () => {
  const k = el('keyInput').value.trim();
  if (!KEY_RE.test(k)) { msg('API key must be 16 letters or numbers.'); return; }
  try {
    writeStorage(STORE.key, k);
    el('keyInput').value = '';
    msg('');
    needKeyUi();
    boot(true);
  } catch (e) { msg(e.message); }
};

async function boot(force = false) {
  if (!needKeyUi()) return;
  const token = ++serial;
  clear();
  msg('Detecting faction…');
  try {
    await detectIdentity(force);
    if (token !== serial) return;
    await load(0, valid(current) ? current : null);
  } catch (e) {
    if (token !== serial) return;
    msg(e.message);
    if (!hasPdaKey() && /API key|Incorrect key|permission/i.test(e.message)) {
      el('keyBox').hidden = false;
    }
    el('choose').hidden = false;
    el('mainTabs').hidden = false;
    showTab('setup');
  }
}

async function load(offset, desired) {
  const token = ++serial;
  clear();
  msg('Reading ranked wars…');
  try {
    if (!faction) await detectIdentity();
    if (token !== serial) return;
    el('choose').hidden = false;
    const data = await api('faction/rankedwars?limit=20&offset=' + offset);
    if (token !== serial) return;
    if (!Array.isArray(data.rankedwars) || !data.rankedwars.length) {
      el('mainTabs').hidden = false;
      showTab('setup');
      msg('No ranked wars found on this page. Try Refresh, Setup, or enter a war ID.');
      return;
    }
    wars = data.rankedwars;
    page = offset;
    if (offset === 0) {
      baseline = Math.max(1, ...wars.map(w => w.end || 0));
      el('fresh').hidden = true;
    }
    el('prev').disabled = !page;
    el('next').disabled = wars.length < 20;
    const fk = faction.id;
    el('wars').innerHTML = wars.map(w => {
      const opp = w.factions.filter(f => f.id !== fk).map(f => f.name).join(' / ') || 'Unknown';
      return '<option value="' + w.id + '">' + status(w) + ' · ' + date(w.start).slice(0, 10) + ' · ' + esc(opp) + '</option>';
    }).join('');
    const id = desired || wars.filter(w => w.end).sort((a, b) => b.end - a.end)[0]?.id || wars[0].id;
    show(id);
  } catch (e) { if (token === serial) msg(e.message); }
}

function readWarLedger(fid, wid) {
  const primarySlot = STORE.war(fid, wid);
  let raw = readStorage(primarySlot);
  let migrated = false;
  if (raw === null) {
    const legacy = readStorage(STORE.legacyWar(fid, wid));
    if (legacy !== null) { raw = legacy; migrated = true; }
  }
  return {primarySlot, raw, migrated};
}

function getWarRulesFromLedger(l) {
  return {
    memberPct: clampInt(l.memberPct ?? settings.memberPct, 0, 100, 90),
    mode: ['hits', 'score', 'hybrid'].includes(l.mode) ? l.mode : settings.mode,
    hitWeight: clampInt(l.hitWeight ?? settings.hitWeight, 0, 100, 50),
    minHits: clampInt(l.minHits ?? settings.minHits, 0, 100000, 0)
  };
}

function syncRuleInputs() {
  const rules = getWarRulesFromLedger(ledger);
  const locked = Object.keys(ledger.paid).length > 0;
  el('wPct').value = String(rules.memberPct);
  el('wMin').value = String(rules.minHits);
  el('wMode').value = rules.mode;
  el('wHitW').value = String(rules.hitWeight);
  el('wHybridWrap').hidden = rules.mode !== 'hybrid';
  el('wPct').disabled = el('wMin').disabled = el('wMode').disabled = el('wHitW').disabled = locked;
  el('warRulesSum').textContent = 'Payout rules · ' + rulesSummary(rules) + (locked ? ' (locked)' : '');
  el('wRuleHint').textContent = locked
    ? 'Locked while paid checkmarks exist. Undo paid marks to change rules.'
    : 'Applies to this war only. Set faction defaults in Setup.';
}

async function show(id) {
  const token = ++serial;
  clear();
  try {
    check(valid(id), 'Enter a numeric ranked war ID.');
    if (!faction) await detectIdentity();
    if (token !== serial) return;
    el('choose').hidden = false;
    ensureWarOption(id);
    el('wid').value = '';
    const w = wars.find(x => x.id === id);
    if (w && !w.end) {
      el('mainTabs').hidden = false;
      showTab('setup');
      el('setupPane').hidden = true;
      el('tabSetup').className = '';
      el('report').innerHTML = '<div class="card"><strong>' + status(w) + ' · #' + id + '</strong><small>' + date(w.start) + '</small>' +
        w.factions.map(f => '<section><span>' + esc(f.name) + '</span><b>' + f.score + ' score · ' + f.chain + ' chain</b></section>').join('') +
        '<small>Checks for completion every 3 minutes while open. You can also refresh manually.</small></div>';
      el('mainTabs').hidden = false;
      el('tabSplit').hidden = el('tabMembers').hidden = el('tabShare').hidden = true;
      el('tabSetup').hidden = false;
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
    const total = f.members.reduce((s, m) => s + m.attacks, 0);
    const opp = r.factions.find(x => x.id !== f.id);
    ensureWarOption(id, 'Final · ' + date(r.start).slice(0, 10) + ' · ' + opp.name);
    const dur = durationText(r.end - r.start);
    const rankLine = f.rank?.after ? (' · ' + esc(f.rank.before ? f.rank.before + ' → ' + f.rank.after : f.rank.after)) : '';
    const hasItems = (f.rewards?.items || []).length > 0;
    el('report').innerHTML = `<div class="card"><small>${date(r.start).slice(0, 10)} · #${id} · ${r.winner === f.id ? 'VICTORY' : r.winner ? 'DEFEAT' : 'FINAL'}${r.forfeit ? ' · FORFEIT' : ''}${rankLine}</small>
 <b>vs ${esc(opp.name)} · ${f.score.toLocaleString('en-US')} – ${opp.score.toLocaleString('en-US')}</b>
 <div><strong>${total} / ${f.attacks} hits</strong> · ${f.members.filter(m => m.attacks).length}/${f.members.length} active · ${dur}</div></div>
 <details><summary>Rewards &amp; official report</summary><small>${date(r.start)} – ${date(r.end)}</small>
 <p>${hasItems ? esc(f.rewards.items.map(i => i.quantity + ' × ' + i.name).join(', ')) : 'No item rewards'} · ${(f.rewards?.points || 0).toLocaleString('en-US')} points${Number.isFinite(f.rewards?.respect) ? ' · +' + f.rewards.respect.toLocaleString('en-US') + ' respect' : ''}</p>
 <nav><a href="https://www.torn.com/war.php?step=rankreport&rankID=${id}">View report ↗</a></nav></details>`;
    check(total === f.attacks, 'Member sum differs from the Torn faction total. Payout blocked. Check the report.');
    check(total > 0, 'Zero reported attacks. No payouts.');

    const found = readWarLedger(f.id, id);
    slot = found.primarySlot;
    if (found.raw === null) {
      stored = null;
      ledger = {
        gross: '',
        cost: '0',
        paid: {},
        isEstimate: false,
        memberPct: settings.memberPct,
        mode: settings.mode,
        hitWeight: settings.hitWeight,
        minHits: settings.minHits,
        meta: {warId: id, start: r.start, opp: opp.name, hits: total}
      };
    } else {
      try { ledger = JSON.parse(found.raw); }
      catch { throw Error('Saved ledger data is unreadable. Check backup before paying.'); }
      check(ledger && typeof ledger === 'object' && ledger.paid && typeof ledger.paid === 'object', 'Saved ledger data is corrupted. Reconcile before paying.');
      stored = found.migrated ? readStorage(slot) : found.raw;
    }
    const signature = f.members.map(m => m.id + '/' + m.attacks).sort().join(',');
    check(!found.raw || ledger.signature === signature, 'Report changed since saving. Reconcile the previous ledger before paying.');
    ledger.signature = signature;
    ledger.meta = {warId: id, start: r.start, opp: opp.name, hits: total};
    if (found.migrated) {
      const next = JSON.stringify(ledger);
      writeStorage(slot, next);
      stored = next;
    }
    war = r;
    team = f;
    el('gross').value = ledger.gross ?? '';
    el('cost').value = ledger.cost ?? '0';
    groupInput(el('gross'), true);
    groupInput(el('cost'), true);
    syncRuleInputs();
    el('mainTabs').hidden = false;
    showTab('split');
    renderEstimateBar();
    render();
  } catch (e) { if (token === serial) msg(e.message); }
}

function save() {
  check(readStorage(slot) === stored, 'Ledger changed in another tab. Reload this war.');
  const next = JSON.stringify(ledger);
  writeStorage(slot, next);
  stored = next;
}

function renderEstimateBar() {
  const wrap = el('estWrap');
  if (!team || !war) { wrap.replaceChildren(); return; }
  const rewards = team.rewards || {};
  const hasRewards = (rewards.items || []).length > 0 || (rewards.points || 0) > 0;
  const locked = Object.keys(ledger.paid).length > 0;
  const parts = [];
  if (ledger.isEstimate) {
    parts.push(`<div class="card est"><div class="row-between"><b><span class="badge est">ESTIMATE</span> Pre-sale value</b>${!locked ? '<button id="flipFinal" class="ghost">Mark final</button>' : ''}</div><small>Update war sales with actual proceeds before finalizing payouts.</small></div>`);
  }
  if (hasRewards) {
    parts.push(`<button id="estBtn" class="wide">${lastEstimate ? 'Refresh loot estimate' : 'Estimate reward loot value'}</button><div id="estDetail"></div>`);
  }
  wrap.innerHTML = parts.join('');
  if (el('flipFinal')) {
    el('flipFinal').onclick = () => {
      ledger.isEstimate = false;
      try { save(); renderEstimateBar(); render(); msg('Marked as final sale amount.', true); } catch (e) { msg(e.message); }
    };
  }
  if (el('estBtn')) el('estBtn').onclick = runEstimate;
  if (lastEstimate && el('estDetail')) drawEstimate(lastEstimate);
}

function drawEstimate(est) {
  const locked = Object.keys(ledger.paid).length > 0;
  const lines = est.lines.map(l => '<small>' + esc(l.label) + ': ' + (l.total !== null ? money(l.total) : 'price unavailable') + '</small>').join('');
  const age = Math.max(0, Math.round((Date.now() - est.ts) / 60000));
  el('estDetail').innerHTML = `<div class="est-box"><div class="row-between"><b>≈ ${money(est.total)}</b><small>Cached ${age < 1 ? 'just now' : age + 'm ago'}</small></div>${lines}${!locked && est.total > 0n ? '<button id="useEst" class="wide warn-btn" style="margin-top:8px">Use estimate as sales</button>' : ''}</div>`;
  if (el('useEst')) {
    el('useEst').onclick = () => {
      el('gross').value = est.total.toLocaleString('en-US');
      ledger.isEstimate = true;
      renderEstimateBar();
      render();
      msg('Loaded pre-sale estimate. Replace with actual sale proceeds before paying.', true);
    };
  }
}

async function runEstimate() {
  if (!team || !war) return;
  const btn = el('estBtn');
  if (btn) btn.disabled = true;
  msg('Checking market estimates…');
  try {
    let cache = null;
    const raw = readStorage(STORE.prices);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() - (parsed.ts || 0) < 12 * 3600 * 1000 && parsed.byId && parsed.byName) cache = parsed;
      } catch {}
    }
    if (!cache) {
      const itemsData = await api('torn/items?cat=All&sort=ASC');
      check(Array.isArray(itemsData.items), 'Item market data unavailable.');
      const byId = {}, byName = {};
      for (const it of itemsData.items) {
        const mp = Number(it.value?.market_price);
        if (Number.isFinite(mp) && mp > 0) {
          byId[it.id] = Math.round(mp);
          if (typeof it.name === 'string') byName[it.name.toLowerCase()] = Math.round(mp);
        }
      }
      let ptPrice = 0;
      try {
        const v1 = await rawApi('https://api.torn.com/torn/?selections=stats');
        const pa = Number(v1.points_averagecost);
        if (Number.isFinite(pa) && pa > 0) ptPrice = Math.round(pa);
      } catch {}
      cache = {ts: Date.now(), byId, byName, ptPrice};
      try { writeStorage(STORE.prices, JSON.stringify(cache)); } catch {}
    }
    const rewards = team.rewards || {};
    const lines = [];
    let total = 0n;
    for (const item of rewards.items || []) {
      const unit = cache.byId[item.id] ?? cache.byName[String(item.name || '').toLowerCase()] ?? 0;
      const qty = BigInt(item.quantity || 0);
      if (unit > 0 && qty > 0n) {
        const val = BigInt(unit) * qty;
        total += val;
        lines.push({label: item.quantity + ' × ' + item.name, total: val});
      } else {
        lines.push({label: item.quantity + ' × ' + item.name, total: null});
      }
    }
    if ((rewards.points || 0) > 0) {
      if (cache.ptPrice > 0) {
        const val = BigInt(cache.ptPrice) * BigInt(rewards.points);
        total += val;
        lines.push({label: rewards.points.toLocaleString('en-US') + ' points (avg ' + money(cache.ptPrice) + ')', total: val});
      } else {
        lines.push({label: rewards.points.toLocaleString('en-US') + ' points', total: null});
      }
    }
    lastEstimate = {ts: cache.ts, lines, total};
    if (el('estDetail')) drawEstimate(lastEstimate);
    msg('Estimate loaded (Torn daily average prices).', true);
  } catch (e) {
    msg(e.message);
  } finally {
    if (btn && btn.isConnected) btn.disabled = false;
  }
}

function bindRuleInputs() {
  const applyRule = () => {
    if (!team || Object.keys(ledger.paid).length > 0) return;
    ledger.memberPct = clampInt(el('wPct').value, 0, 100, 90);
    ledger.minHits = clampInt(el('wMin').value, 0, 100000, 0);
    ledger.mode = el('wMode').value;
    ledger.hitWeight = clampInt(el('wHitW').value, 0, 100, 50);
    el('wHybridWrap').hidden = ledger.mode !== 'hybrid';
    el('warRulesSum').textContent = 'Payout rules · ' + rulesSummary(getWarRulesFromLedger(ledger));
    render();
  };
  el('wPct').onchange = el('wMin').onchange = el('wMode').onchange = el('wHitW').onchange = applyRule;
}

function render() {
  plan = null;
  if (!selected) el('slip').replaceChildren();
  el('exportsPane').replaceChildren();
  for (const id of ['balance', 'queue', 'result']) el(id).replaceChildren();
  el('backup').hidden = true;
  updateTabCounts(null);
  if (!team) return;
  try {
    const locked = Object.keys(ledger.paid).length > 0;
    el('gross').disabled = el('cost').disabled = locked;
    syncRuleInputs();
    const rules = getWarRulesFromLedger(ledger);
    const rawGross = el('gross').value;
    const rawCost = el('cost').value;
    if (!rawGross.trim()) {
      let costOk = true;
      if (rawCost.trim()) { try { dollars(rawCost); } catch { costOk = false; } }
      if (costOk) { ledger.gross = ''; ledger.cost = rawCost; ledger.isEstimate = false; save(); }
      msg('Results ready in Share. Enter sales or estimate loot for payouts.');
      early(rules);
      rows();
      return;
    }
    const grossVal = dollars(rawGross);
    const costVal = rawCost.trim() ? dollars(rawCost) : 0n;
    ledger.gross = rawGross;
    ledger.cost = rawCost;
    const net = grossVal - costVal;
    if (net < 0n) { save(); throw Error('Expenses exceed war sales by ' + money(-net) + '.'); }
    if (net === 0n) { save(); throw Error('Net profit is $0. Adjust sales or expenses to calculate payouts.'); }
    const p = settle(team.members, net, rules);
    ledger.meta = {...ledger.meta, pool: String(p.pool), vault: String(p.vault), net: String(net)};
    save();
    const paidAmt = p.list.reduce((s, m) => s + (ledger.paid[m.id] ? m.amount : 0n), 0n);
    const rateH = p.effectiveMode === 'hits'
      ? (p.pool * 100n + BigInt(p.eligHits) / 2n) / BigInt(p.eligHits)
      : null;
    const per = rateH !== null ? money(rateH / 100n) + '.' + String(rateH % 100n).padStart(2, '0') : null;
    const due = p.list.filter(m => m.amount > 0n && !ledger.paid[m.id]);
    const count = p.list.filter(m => m.amount > 0n).length;
    msg(p.note || '');
    plan = p;
    updateTabCounts(p);
    const secondTile = per !== null
      ? `<div><small>Per hit ≈</small><b>${per}</b></div>`
      : p.effectiveMode === 'score'
        ? `<div><small>Per score ≈</small><b>${money((p.pool * 100n + p.eligScoreH / 2n) / p.eligScoreH)}</b></div>`
        : `<div><small>Hybrid split</small><b>${rules.hitWeight}% H / ${100 - rules.hitWeight}% S</b></div>`;
    el('result').innerHTML = `<div class="grid">
 <div><small>Net profit ${ledger.isEstimate ? '<span class="badge est">EST</span>' : ''}</small><b>${money(net)}</b></div>
 ${secondTile}
 <div><small>Members · ${rules.memberPct}%</small><b>${money(p.pool)}</b></div>
 <div><small>Vault · ${100 - rules.memberPct}%</small><b>${money(p.vault)}</b></div></div>
 <button class="wide hot" id="review">${due.length ? 'Review ' + due.length + ' unpaid members →' : 'View paid members (' + count + ') →'}</button>
 <small>${locked ? 'Amounts & rules locked while paid marks exist. ' : ''}Saved on this device. ${esc(rulesSummary(rules))}.</small>
 <nav><button id="toShare">Share report &amp; message →</button></nav>
 <details><summary>How payouts are rounded</summary>${rules.memberPct}% of net is rounded down for the member pool. Each share is computed with exact BigInt math; remaining member dollars go to the largest fractional shares, then lowest IDs. The vault keeps the rest.</details>`;
    el('review').onclick = () => {
      el('filter').value = 'all';
      el('search').value = '';
      rows();
      showTab('members');
    };
    reports(p, net, per, paidAmt, rules);
    el('toShare').onclick = () => showTab('exports');
    el('balance').innerHTML = `<strong>${money(p.pool - paidAmt)} due</strong> ${ledger.isEstimate ? '<span class="badge est">EST</span>' : ''} · ${count - due.length}/${count} paid
 <small>${money(paidAmt)} marked paid · ${money(p.pool)} total</small><progress max="${count || 1}" value="${count - due.length}"></progress>
 ${due.length ? '<button class="wide hot" id="nextDue">Prepare next unpaid · ' + esc(due[0].name) + '</button>' : '<small class="paid-tag">All payable members are marked paid.</small>'}
 <small>Unpaid stay on top; paid drop to the bottom. Verify Torn transfers before marking paid.</small>`;
    if (due.length) el('nextDue').onclick = () => pin(due[0]);
    rows();
  } catch (e) {
    msg(e.message);
    if (team) rows();
  }
}

function memberRowHtml(m) {
  const isPaid = !!(plan && ledger.paid[m.id]);
  const isDue = !!(plan && m.amount > 0n && !isPaid);
  const cls = plan ? (isPaid ? 'paid-row' : isDue ? 'due-row' : 'zero-row') : (!m.attacks ? 'zero-row' : '');
  const scoreH = m.scoreH ?? toHundredths(m.score);
  const scoreBit = scoreH > 0n ? ' · ' + fmtScore(scoreH) + ' score' : '';
  const exclBit = m.excluded ? ' · below min' : '';
  const tag = isPaid && typeof ledger.paid[m.id] === 'number'
    ? '<small class="paid-tag">Paid · ' + shortDate(ledger.paid[m.id] / 1000) + '</small>'
    : '';
  const btn = plan && m.amount > 0n
    ? (isPaid
      ? '<button data-undo="' + m.id + '">Undo</button>'
      : '<button class="hot" data-pin="' + m.id + '">Prepare</button>')
    : '';
  return `<section class="${cls}"><div><b>${esc(m.name)}</b><small>[${m.id}] · ${hitsLabel(m.attacks)}${scoreBit}${exclBit}</small>${plan ? '<span class="amt">' + money(m.amount) + '</span>' : ''}${tag}</div>${btn}</section>`;
}

function rows() {
  if (!team) return;
  const q = el('search').value.toLowerCase().trim();
  const f = el('filter').value;
  const sortMode = el('sort').value;
  const cmp = {
    hits: (a, b) => b.attacks - a.attacks || a.id - b.id,
    score: (a, b) => {
      const sa = a.scoreH ?? toHundredths(a.score), sb = b.scoreH ?? toHundredths(b.score);
      return sb > sa ? 1 : sb < sa ? -1 : a.id - b.id;
    },
    amount: (a, b) => ((b.amount || 0n) > (a.amount || 0n) ? 1 : (b.amount || 0n) < (a.amount || 0n) ? -1 : b.attacks - a.attacks || a.id - b.id),
    name: (a, b) => a.name.localeCompare(b.name) || a.id - b.id,
    fewest: (a, b) => a.attacks - b.attacks || a.id - b.id
  }[sortMode] || ((a, b) => b.attacks - a.attacks || a.id - b.id);

  const list = (plan?.list || team.members).filter(m =>
    (m.name + ' ' + m.id).toLowerCase().includes(q) &&
    (f === 'all' ||
      (f === 'zero' && (plan ? !m.amount : !m.attacks)) ||
      (f === 'due' && m.amount > 0n && !ledger.paid[m.id]) ||
      (f === 'paid' && m.amount > 0n && ledger.paid[m.id]))
  );
  const summary = '<small>' + list.length + ' shown · ' + hitsLabel(list.reduce((s, m) => s + m.attacks, 0)) +
    (plan ? ' · ' + money(list.reduce((v, m) => v + m.amount, 0n)) + ' earned' : '') + '</small>';

  if (plan && f === 'all') {
    const due = list.filter(m => m.amount > 0n && !ledger.paid[m.id]).sort(cmp);
    const paid = list.filter(m => m.amount > 0n && ledger.paid[m.id]).sort(cmp);
    const excl = list.filter(m => !m.amount && m.excluded).sort(cmp);
    const zero = list.filter(m => !m.amount && !m.excluded).sort(cmp);
    const blocks = [];
    if (due.length) blocks.push('<div class="group group-due"><span>Unpaid · ' + due.length + '</span><span>' + money(due.reduce((s, m) => s + m.amount, 0n)) + '</span></div>' + due.map(memberRowHtml).join(''));
    if (paid.length) blocks.push('<div class="group group-paid"><span>Paid · ' + paid.length + '</span><span>' + money(paid.reduce((s, m) => s + m.amount, 0n)) + '</span></div>' + paid.map(memberRowHtml).join(''));
    if (excl.length) blocks.push('<div class="group group-zero"><span>Excluded (&lt;' + getWarRulesFromLedger(ledger).minHits + ' hits) · ' + excl.length + '</span><span></span></div>' + excl.map(memberRowHtml).join(''));
    if (zero.length) blocks.push('<div class="group group-zero"><span>Zero hits / $0 · ' + zero.length + '</span><span></span></div>' + zero.map(memberRowHtml).join(''));
    el('queue').innerHTML = summary + (blocks.join('') || '<small>No matching members.</small>');
    return;
  }
  list.sort(cmp);
  el('queue').innerHTML = summary + (list.map(memberRowHtml).join('') || '<small>No matching members.</small>');
}

el('search').oninput = el('filter').onchange = el('sort').onchange = rows;

async function copy(value, showTopMsg = true) {
  try {
    await navigator.clipboard.writeText(value);
    if (showTopMsg && !$('main').hidden) { msg('Copied to clipboard.', true); $('main').scrollTop = 0; }
    return true;
  } catch {
    panel(true);
    const box = el('backup');
    box.hidden = false;
    box.value = value;
    box.focus();
    box.setSelectionRange(0, value.length);
    box.scrollIntoView({block: 'center'});
    msg('Select and copy manually.');
    return false;
  }
}

function panel(open) {
  $('main').hidden = !open;
  $('aside').hidden = open;
}

function mark(m, undo) {
  if (!confirm((undo ? 'Undo paid mark for ' : 'Confirm you already sent ') + money(m.amount) + ' · ' + m.name + ' [' + m.id + '] · #' + war.id + '? This only updates your local checklist.')) return;
  if (readStorage(slot) !== stored) {
    clearPin();
    clear();
    msg('Ledger changed in another tab. Refresh wars.');
    return;
  }
  const prev = ledger.paid[m.id];
  if (undo) delete ledger.paid[m.id];
  else ledger.paid[m.id] = Date.now();
  try { save(); }
  catch (e) {
    if (prev === undefined) delete ledger.paid[m.id];
    else ledger.paid[m.id] = prev;
    panel(true);
    msg(e.message);
    return;
  }
  if (!undo && selected?.id === m.id) clearPin();
  panel(true);
  render();
  showTab('members');
  fit();
  const left = plan ? plan.list.filter(x => x.amount > 0n && !ledger.paid[x.id]).length : 0;
  msg(undo
    ? 'Returned ' + m.name + ' to unpaid.'
    : 'Marked ' + m.name + ' paid · ' + (left ? left + ' unpaid remaining.' : 'All payable members paid!'), true);
}

function markFromRestoredPin(p) {
  const amtBig = BigInt(p.amount || '0');
  if (!confirm('Confirm you already sent ' + money(amtBig) + ' · ' + p.name + ' [' + p.memberId + '] · #' + p.warId + '? This only updates your local checklist.')) return;
  const raw = readStorage(p.slot);
  if (!raw) {
    clearPin();
    panel(true);
    msg('Could not find saved ledger for war #' + p.warId + '. Open it to continue.');
    return;
  }
  let data;
  try { data = JSON.parse(raw); } catch { msg('Saved ledger is unreadable.'); return; }
  if (data.paid?.[p.memberId]) {
    clearPin();
    panel(true);
    msg(p.name + ' was already marked paid.', true);
    return;
  }
  data.paid = data.paid || {};
  data.paid[p.memberId] = Date.now();
  try { writeStorage(p.slot, JSON.stringify(data)); } catch (e) { msg(e.message); return; }
  clearPin();
  panel(true);
  if (!started) {
    started = true;
    current = p.warId;
    boot();
  } else {
    load(0, p.warId);
  }
  setTimeout(() => msg('Marked ' + p.name + ' paid!', true), 500);
}

el('queue').onclick = e => {
  const btn = e.target.closest('button');
  if (!btn || !plan) return;
  const d = btn.dataset;
  if (!d.pin && !d.undo) return;
  const m = plan.list.find(x => x.id === Number(d.pin || d.undo));
  if (!m) return;
  if (d.undo) mark(m, true);
  else pin(m);
};

function renderSlipContent(info, onDone, onBack) {
  const amtBig = BigInt(info.amount);
  const poolBig = BigInt(info.pool);
  el('slip').innerHTML = `<div class="slip-head"><small>#${info.warId} · ${hitsLabel(info.attacks)} · ${info.isEstimate ? 'ESTIMATE' : 'Unpaid'}</small><button id="slipBack" class="ghost">List</button></div>
 <b>${esc(info.name)} [${info.memberId}]</b><div><strong>${money(amtBig)}</strong></div>
 <nav><button id="name">Copy name</button><button id="amt">Copy amount</button></nav>
 <button class="wide" id="receipt">Copy member breakdown</button><small>Send manually in Torn, then mark paid. Slip stays pinned across Armoury reload.</small>
 <nav><a href="https://www.torn.com/factions.php?step=your#/tab=armoury">Armoury ↗</a><button id="done" class="hot">Mark paid</button></nav>`;
  el('slipBack').onclick = onBack;
  el('name').onclick = async () => { if (await copy(info.name, false)) flash(el('name'), 'Copied ✓'); };
  el('amt').onclick = async () => { if (await copy(String(amtBig), false)) flash(el('amt'), 'Copied ✓'); };
  el('receipt').onclick = async () => {
    const fn = faction?.name || 'Ranked War';
    const line = fn + ' #' + info.warId + ' · ' + info.name + ' [' + info.memberId + '] · ' + info.attacks + ' of ' + info.totalHits + ' hits · ' + money(poolBig) + ' pool = ' + money(amtBig) + (info.isEstimate ? ' (estimate)' : ' earned') + '.';
    if (await copy(line, false)) flash(el('receipt'), 'Copied ✓');
  };
  el('done').onclick = onDone;
  panel(false);
  fit();
}

function pin(m) {
  if (!plan || ledger.paid[m.id] || !m.amount) return;
  if (readStorage(slot) !== stored) {
    clearPin();
    clear();
    msg('Ledger changed. Refresh wars.');
    return;
  }
  selected = m;
  savePin(m);
  renderSlipContent(
    {
      warId: war.id,
      memberId: m.id,
      name: m.name,
      attacks: m.attacks,
      amount: String(m.amount),
      pool: String(plan.pool),
      totalHits: team.attacks,
      isEstimate: !!ledger.isEstimate
    },
    () => mark(m, false),
    () => { clearPin(); panel(true); fit(); }
  );
}

function restorePinnedSlip() {
  const p = readPin();
  if (!p) return;
  const raw = readStorage(p.slot);
  if (!raw) { removeStorage(STORE.pin); return; }
  try {
    const d = JSON.parse(raw);
    if (d.paid?.[p.memberId]) { removeStorage(STORE.pin); return; }
  } catch { return; }
  selected = {id: p.memberId};
  renderSlipContent(
    p,
    () => markFromRestoredPin(p),
    () => {
      clearPin();
      panel(true);
      if (!started) {
        started = true;
        boot();
      }
      fit();
    }
  );
}

function fit() {
  const v = window.visualViewport, w = v?.width || innerWidth, h = v?.height || innerHeight;
  const scale = Math.max(.8, Math.min(w / 380, h / 520, 3));
  for (const node of [$('main'), $('aside')]) {
    const width = Math.max(120, Math.min((w - 16) / scale, node === $('main') ? 470 : selected ? 290 : 175));
    Object.assign(node.style, {
      width: width + 'px',
      maxHeight: Math.max(120, (h - 24) / scale) + 'px',
      left: ((v?.offsetLeft || 0) + w - width * scale - 8) + 'px',
      top: ((v?.offsetTop || 0) + 10) + 'px',
      transform: 'scale(' + scale + ')'
    });
  }
}
fit();
window.addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
window.visualViewport?.addEventListener('scroll', fit);

el('open').onclick = () => {
  panel(true);
  if (!started) {
    started = true;
    boot();
  } else monitor();
};
el('close').onclick = () => panel(false);

function groupInput(input, finish = false) {
  const raw = input.value, pos = input.selectionStart ?? raw.length;
  if (!raw.trim()) return;
  let next;
  if (finish) {
    try { next = dollars(raw).toLocaleString('en-US'); } catch { return; }
  } else {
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
    const i = input.selectionStart;
    if (i !== input.selectionEnd) return;
    if (e.inputType === 'deleteContentBackward' && input.value[i - 1] === ',') input.setSelectionRange(i - 1, i - 1);
    if (e.inputType === 'deleteContentForward' && input.value[i] === ',') input.setSelectionRange(i + 1, i + 1);
  });
  input.oninput = e => {
    if (!e.isComposing) {
      if (input === el('gross') && ledger?.isEstimate) { ledger.isEstimate = false; renderEstimateBar(); }
      groupInput(input);
      render();
    }
  };
  input.onblur = () => {
    if (!team || input.disabled) return;
    const old = input.value;
    groupInput(input, true);
    if (old !== input.value) {
      ledger[input.id] = input.value;
      try { save(); } catch (e) { clear(); msg(e.message); }
    }
  };
  input.onpaste = e => {
    const text = e.clipboardData?.getData('text/plain')?.trim();
    if (text && text.includes(',') && !/^\$?\d{1,3}(,\d{3})+$/.test(text)) {
      e.preventDefault();
      msg('Paste whole dollars with groups of three digits, e.g. 300,000,000.');
    }
  };
}

function csvCell(value) {
  let s = String(value);
  if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function exportFile(data, name, targetOut) {
  const out = targetOut || el('feedback');
  if (out) out.textContent = 'Opening file options...';
  try {
    const text = '\uFEFF' + data;
    if (window.flutter_inappwebview?.callHandler) {
      const bytes = new TextEncoder().encode(text);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const res = await window.flutter_inappwebview.callHandler('shareFile', {base64Data: btoa(binary), fileName: name});
      if (res?.status !== 'success') throw Error();
      if (out) out.textContent = 'Share menu requested. Check your chosen app for the file.';
    } else {
      const a = document.createElement('a');
      const mime = name.endsWith('.json') ? 'application/json;charset=utf-8' : name.endsWith('.txt') ? 'text/plain;charset=utf-8' : 'text/csv;charset=utf-8';
      a.href = URL.createObjectURL(new Blob([text], {type: mime}));
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      if (out) out.textContent = 'Download requested. If no file appears, use the copy button.';
    }
  } catch {
    if (out) out.textContent = 'File sharing unavailable. Copy the selected text below.';
    const box = el('backup');
    box.hidden = false;
    box.value = data;
    box.focus();
    box.setSelectionRange(0, data.length);
    box.scrollIntoView({block: 'center'});
  }
}

function alignTable(rowsMatrix) {
  const widths = rowsMatrix[0].map((_, ci) => Math.max(...rowsMatrix.map(r => String(r[ci]).length)));
  return rowsMatrix.map(r => r.map((cell, ci) => {
    const s = String(cell);
    return ci === 0 ? s.padEnd(widths[ci]) : s.padStart(widths[ci]);
  }).join(' | ')).join('\n');
}

function buildBulletin(p, net, rules, fmt) {
  const fName = faction?.name || team.name;
  const opp = war.factions.find(x => x.id !== team.id);
  const rewards = team.rewards || {}, rank = team.rank || {};
  const num = x => x.toLocaleString('en-US');
  const isWin = war.winner === team.id;
  const isLoss = war.winner && war.winner !== team.id;
  const scoreDiff = Math.abs((team.score || 0) - (opp.score || 0));
  const maxScore = Math.max(team.score || 0, opp.score || 0, 1);
  const closeMatch = scoreDiff / maxScore < 0.15;
  const bigWin = isWin && scoreDiff / maxScore >= 0.45 && !war.forfeit;
  const durSec = Math.max(1, war.end - war.start);
  const durStr = durationText(durSec);
  const hph = (team.attacks / (durSec / 3600)).toFixed(1);
  const hitters = (p?.list || team.members).filter(m => m.attacks > 0);
  const useScore = (p ? p.effectiveMode : rules.mode) !== 'hits' && team.members.some(m => toHundredths(m.score) > 0n);

  const head = t => fmt === 'discord' ? '**' + t + '**' : fmt === 'bbcode' ? '[b]' + t + '[/b]' : t;
  const link = u => fmt === 'discord' ? 'Official report: <' + u + '>' : fmt === 'bbcode' ? 'Official report: [url=' + u + ']View ranked war report[/url]' : 'Official report: ' + u;

  let intro;
  if (war.forfeit) {
    intro = isWin
      ? 'We secured a forfeit victory over ' + opp.name + ' after ' + durStr + '. Thanks to everyone who stayed ready and active!'
      : 'Our Ranked War against ' + opp.name + ' concluded by forfeit after ' + durStr + '. Appreciate everyone who showed up ready to fight.';
  } else if (isWin) {
    intro = bigWin
      ? 'Dominant Ranked War victory against ' + opp.name + '! Huge performance from ' + fName + ' over ' + durStr + '.'
      : closeMatch
        ? 'What a battle! Congratulations to ' + fName + ' on pulling out a hard-fought victory over ' + opp.name + '!'
        : 'Congratulations to everyone on our Ranked War victory against ' + opp.name + '!';
  } else if (isLoss) {
    intro = closeMatch
      ? 'Hard-fought war against ' + opp.name + ' — we came up just short after ' + durStr + '. Proud of the effort everyone put in.'
      : 'Thank you to everyone who stepped up in our Ranked War against ' + opp.name + '. Tough matchup, valuable experience for the next one.';
  } else {
    intro = 'Thank you to everyone who took part in our Ranked War against ' + opp.name + '.';
  }

  const rankText = describeRankChange(rank, war.winner, team.id, opp.name);
  const respect = Number.isFinite(rewards.respect) ? (rewards.respect >= 0 ? '+' : '') + num(rewards.respect) : '';
  const resultLabel = isWin ? 'Victory' : isLoss ? 'Defeat' : 'Completed';

  const lines = [
    'Good day ' + fName + '!', '',
    [intro, rankText].filter(Boolean).join(' '), '',
    head('RANKED WAR RESULTS'), '',
    '- Ranked War #' + war.id + ' | ' + date(war.start) + ' to ' + date(war.end) + ' (' + durStr + ')',
    '- ' + resultLabel + (war.forfeit ? ' (forfeit)' : '') + ' | ' + fName + ' ' + num(team.score) + ' vs ' + opp.name + ' ' + num(opp.score)
  ];
  if (rank.after) lines.push('- Rank: ' + (rank.before && rank.before !== rank.after ? rank.before + ' → ' + rank.after : rank.after));
  if (p) {
    const costs = ledger.cost.trim() ? dollars(ledger.cost) : 0n;
    const estTag = ledger.isEstimate ? ' (PRE-SALE ESTIMATE)' : '';
    lines.push('- Total earnings: ' + money(dollars(ledger.gross)) + estTag);
    if (costs) lines.push('- Expenses: ' + money(costs), '- Net earnings: ' + money(net));
  }
  if (respect) lines.push('- Bonus respect: ' + respect);
  if (rewards.points) lines.push('- Points: ' + num(rewards.points));
  for (const item of rewards.items || []) lines.push('- ' + num(item.quantity) + 'x ' + item.name);
  lines.push('- Activity: ' + num(team.attacks) + ' hits (' + hph + '/hr) · ' + hitters.length + '/' + team.members.length + ' members active', '');

  if (settings.showMvp && hitters.length) {
    const sortedMvp = [...hitters].sort((a, b) => {
      if (useScore) {
        const sa = toHundredths(a.score), sb = toHundredths(b.score);
        if (sb !== sa) return sb > sa ? 1 : -1;
      }
      return b.attacks - a.attacks || a.id - b.id;
    }).slice(0, 3);
    lines.push(head('TOP PERFORMERS'), '');
    sortedMvp.forEach((m, i) => {
      const sh = toHundredths(m.score);
      lines.push((i + 1) + '. ' + m.name + ' — ' + hitsLabel(m.attacks) + (sh > 0n ? ' · ' + fmtScore(sh) + ' score' : ''));
    });
    lines.push('');
  }

  let table = '';
  if (!p) {
    lines.push('Payouts will be announced once sales and expenses are confirmed (' + rulesSummary(rules) + ').', '');
  } else {
    const payable = p.list.filter(m => m.amount > 0n).sort((a, b) => (b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : b.attacks - a.attacks || a.id - b.id));
    const rate = p.effectiveMode === 'hits' ? money((p.pool + BigInt(p.eligHits) / 2n) / BigInt(p.eligHits)) : null;
    const modeDesc = p.effectiveMode === 'score'
      ? 'war score only'
      : p.effectiveMode === 'hybrid'
        ? (rules.hitWeight + '% hits / ' + (100 - rules.hitWeight) + '% war score')
        : 'hits only';
    const vPct = 100 - rules.memberPct;
    const matrix = [
      useScore ? ['Member', 'Hits', 'Score', 'Payout'] : ['Member', 'Hits', 'Payout'],
      ...payable.map(m => useScore
        ? [m.name, m.attacks, fmtScore(m.scoreH), money(m.amount)]
        : [m.name, m.attacks, money(m.amount)]),
      useScore
        ? ['TOTAL', p.eligHits, fmtScore(p.eligScoreH), money(p.pool)]
        : ['TOTAL', p.eligHits, money(p.pool)]
    ];
    const plainTable = matrix.map(r => r.join(' | ')).join('\n');
    const codeTable = alignTable(matrix);
    table = plainTable;

    lines.push(
      head('PAYOUT DISTRIBUTION' + (ledger.isEstimate ? ' (ESTIMATE)' : '')), '',
      ledger.isEstimate
        ? 'Note: These figures are a pre-sale estimate and will be updated once rewards are sold.'
        : 'Payouts follow our ' + rules.memberPct + '/' + vPct + ' split using ' + modeDesc + (rules.minHits > 0 ? ' (minimum ' + rules.minHits + ' hits to qualify)' : '') + '.', '',
      '- ' + rules.memberPct + '% to qualifying members: ' + money(p.pool),
      '- ' + vPct + '% to faction vault: ' + money(p.vault)
    );
    if (rate) lines.push('- Payment per hit: approximately ' + rate);
    lines.push(
      '',
      'Each share is calculated from the full member pool using exact rounding so total payouts match down to the single dollar.', '',
      head('INDIVIDUAL WAR PAYOUTS'), '',
      fmt === 'discord' ? '```\n' + codeTable + '\n```' : fmt === 'bbcode' ? '[code]\n' + codeTable + '\n[/code]' : plainTable, '',
      head('FACTION VAULT'), '',
      'We allocated ' + money(p.vault) + ' to the faction vault for supplies, equipment, and upcoming Ranked Wars.', ''
    );
    if (settings.goal) {
      let goalLine = 'Let us keep training and pushing toward our goal of ' + settings.goal + '+ faction respect.';
      try {
        const gNum = Number(dollars(settings.goal));
        if (Number.isFinite(faction?.respect) && gNum > 0) {
          goalLine = faction.respect >= gNum
            ? 'We have reached our ' + settings.goal + ' respect goal — currently at ' + num(faction.respect) + ' respect!'
            : 'We are now at ' + num(faction.respect) + ' / ' + settings.goal + ' respect — only ' + num(gNum - faction.respect) + ' to go!';
        }
      } catch {}
      lines.push(goalLine, '');
    }
    const exclCount = p.list.filter(m => m.excluded).length;
    if (exclCount) lines.push('Note: ' + exclCount + ' member' + (exclCount === 1 ? ' was' : 's were') + ' below the ' + rules.minHits + '-hit minimum.', '');
    lines.push(
      head('TL;DR') + ': ' + compact(net) + ' net' + (ledger.isEstimate ? ' (est.)' : '') + (respect ? ' · ' + respect + ' respect' : '') +
      ' · ' + payable.length + ' paid ' + compact(p.pool) + (rate ? ' (~' + rate + '/hit)' : '') +
      ' · ' + compact(p.vault) + ' vaulted.', ''
    );
  }

  lines.push(link('https://www.torn.com/war.php?step=rankreport&rankID=' + war.id), '', 'Thank you for your effort and dedication.');
  if (settings.motto.trim()) lines.push('', settings.motto.trim());
  if (settings.signoff.trim()) lines.push('', settings.signoff.trim());
  return {message: lines.join('\n'), table};
}

function formatPickerHtml(currentFmt) {
  return `<div class="pill-row">
    <button data-fmt="plain" class="${currentFmt === 'plain' ? 'hot' : ''}">Plain text</button>
    <button data-fmt="discord" class="${currentFmt === 'discord' ? 'hot' : ''}">Discord</button>
    <button data-fmt="bbcode" class="${currentFmt === 'bbcode' ? 'hot' : ''}">BBCode</button>
  </div>`;
}

function early(rules) {
  if (!team) return;
  const fName = faction?.name || team.name;
  const {message} = buildBulletin(null, 0n, rules, settings.format);
  el('exportsPane').innerHTML = `<div class="card"><b>Results only · #${war.id}</b><small>Enter sales or run loot estimate in Split for payout figures.</small></div>
 ${formatPickerHtml(settings.format)}
 <textarea readonly id="preview" aria-label="Results message"></textarea>
 <button class="wide hot" id="earlyCopy">Copy results update</button>`;
  el('preview').value = message;
  el('earlyCopy').onclick = async () => { if (await copy(message, false)) flash(el('earlyCopy'), 'Copied ✓'); };
  el('exportsPane').querySelectorAll('[data-fmt]').forEach(btn => {
    btn.onclick = () => { settings.format = btn.dataset.fmt; try { saveSettings(); } catch {} early(rules); };
  });
}

function reports(p, net, per, paidAmt, rules) {
  const openState = {
    parts: !!el('partsDetails')?.open,
    audit: !!el('auditDetails')?.open
  };
  const fName = faction?.name || team.name;
  const other = war.factions.find(x => x.id !== team.id);
  const gross = dollars(ledger.gross);
  const cost = ledger.cost.trim() ? dollars(ledger.cost) : 0n;
  const hitters = p.list.filter(m => m.attacks > 0);
  const title = fName + ' vs ' + other.name + ' · War #' + war.id + (ledger.isEstimate ? ' (ESTIMATE)' : '');
  const url = 'https://www.torn.com/war.php?step=rankreport&rankID=' + war.id;
  const summary = [
    title,
    date(war.start) + ' · ' + team.score + ' to ' + other.score,
    'Sales ' + money(gross) + ' | Costs ' + money(cost) + ' | Net ' + money(net),
    'Members (' + rules.memberPct + '%) ' + money(p.pool) + ' | Vault (' + (100 - rules.memberPct) + '%) ' + money(p.vault),
    hitters.length + ' hitters · ' + team.attacks + ' hits' + (per ? ' · ~' + per + '/hit' : ' · ' + rulesSummary(rules))
  ].join('\n');
  const {message, table} = buildBulletin(p, net, rules, settings.format);
  const safeBaseName = fName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_|_$/g, '') || 'Faction';
  const base = safeBaseName + '-' + date(war.start).slice(0, 10) + '-war-' + war.id;

  function sheet(privateMode, separator = ',') {
    const head = ['War ID', 'Start TCT', 'Opponent', 'Member', 'Player ID', 'Hits', 'Score', 'Earned ($)', 'Payout mode', 'Data status', 'War sales', 'War expenses', 'War net', 'Member pool', 'Vault', 'Total qualifying hits', 'Approx per hit', 'Official report'];
    if (privateMode) head.push('Local status', 'Marked paid UTC');
    const records = p.list.map(m => {
      const statusTag = ledger.isEstimate ? 'Estimate' : 'Final';
      const row = [war.id, date(war.start), other.name, m.name, m.id, m.attacks, fmtScore(m.scoreH), m.amount, rulesSummary(rules), statusTag, gross, cost, net, p.pool, p.vault, p.eligHits, per ? per.replace(/[$,]/g, '') : '', url];
      const stamp = ledger.paid[m.id];
      if (privateMode) row.push(stamp ? 'Marked paid' : m.amount > 0n ? 'Due' : m.excluded ? 'Excluded' : 'No payout', stamp ? new Date(stamp).toISOString() : '');
      return row;
    });
    return [head, ...records].map(row => row.map(csvCell).join(separator)).join('\r\n') + '\r\n';
  }

  el('exportsPane').innerHTML = `<div class="card${ledger.isEstimate ? ' est' : ''}"><small>FACTION REPORT · #${war.id} ${ledger.isEstimate ? '<span class="badge est">ESTIMATE</span>' : ''}</small><strong>${money(p.pool)} pool</strong><br>${p.list.length} members · ${p.eligibleCount} paid · ${team.attacks} hits</div>
 <button id="send" class="wide hot">Share / save CSV</button>
 <small id="feedback" role="status">All members included. Sum only Earned ($) for payouts.</small>
 <nav><button id="csv">Copy CSV</button><button id="cells">Copy for Sheets</button></nav>
 <section><div><b>Dynamic war message</b><small>${message.length.toLocaleString('en-US')} chars · Edit motto, goal &amp; sign-off in Setup</small></div></section>
 ${formatPickerHtml(settings.format)}
 <textarea id="preview" readonly aria-label="Faction message"></textarea>
 <nav><button id="letter">Copy message</button><button id="summary">Copy summary</button></nav>
 <nav><button id="saveNews">Share TXT</button><button id="totals">Copy payout table</button></nav>
 <details id="partsDetails"><summary>Copy shorter message parts</summary><div id="parts"></div></details>
 <details id="auditDetails"><summary>Leader checklist · private</summary>
 <p>${money(paidAmt)} marked paid · ${money(p.pool - paidAmt)} due</p>
 <small>Includes local payment status and UTC timestamps. Keep private.</small>
 <button class="wide" id="audit">Export leader CSV</button></details>`;

  el('partsDetails').open = openState.parts;
  el('auditDetails').open = openState.audit;
  el('exportsPane').querySelectorAll('[data-fmt]').forEach(btn => {
    btn.onclick = () => {
      settings.format = btn.dataset.fmt;
      try { saveSettings(); } catch {}
      reports(p, net, per, paidAmt, rules);
    };
  });
  const chunks = [''];
  for (const line of message.split('\n')) {
    if (chunks[chunks.length - 1].length + line.length > 840) chunks.push('');
    chunks[chunks.length - 1] += line + '\n';
  }
  chunks.forEach((chunk, i) => {
    const btn = document.createElement('button');
    btn.className = 'wide';
    btn.textContent = 'Copy part ' + (i + 1) + ' of ' + chunks.length;
    btn.onclick = async () => {
      if (await copy(fName + ' #' + war.id + ' (' + (i + 1) + '/' + chunks.length + ')\n' + chunk.trim(), false)) {
        flash(btn, 'Copied part ' + (i + 1) + ' ✓');
      }
    };
    el('parts').append(btn);
  });
  el('preview').value = message;
  el('saveNews').onclick = () => exportFile(message, base + '-report.txt');
  el('totals').onclick = async () => { if (await copy(table, false)) flash(el('totals'), 'Copied ✓'); };
  el('letter').onclick = async () => { if (await copy(message, false)) flash(el('letter'), 'Copied ✓'); };
  el('summary').onclick = async () => { if (await copy(summary, false)) flash(el('summary'), 'Copied ✓'); };
  el('csv').onclick = async () => { if (await copy(sheet(false), false)) flash(el('csv'), 'Copied ✓'); };
  el('cells').onclick = async () => { if (await copy(sheet(false, '\t'), false)) flash(el('cells'), 'Copied ✓'); };
  el('send').onclick = () => exportFile(sheet(false), base + '-earnings.csv');
  el('audit').onclick = () => exportFile(sheet(true), base + '-private.csv');
}

function listSavedWars(fid) {
  const byWid = new Map();
  let len = 0;
  try { len = localStorage.length; } catch { return []; }
  const reNew = new RegExp('^rwledger\\.v1\\.' + fid + '\\.(\\d+)$');
  const reOld = new RegExp('^valerosa\\.v1\\.' + fid + '\\.(\\d+)$');
  for (let i = 0; i < len; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    const mn = k.match(reNew), mo = k.match(reOld);
    const m = mn || mo;
    if (!m) continue;
    const wid = Number(m[1]);
    if (!mn && byWid.has(wid)) continue;
    try {
      const d = JSON.parse(localStorage.getItem(k));
      if (d && typeof d === 'object') byWid.set(wid, {wid, key: k, data: d, legacy: !mn});
    } catch {}
  }
  return [...byWid.values()].sort((a, b) => (b.data.meta?.start || b.wid) - (a.data.meta?.start || a.wid));
}

function renderSetup() {
  const fid = faction?.id;
  const savedList = fid ? listSavedWars(fid) : [];
  let sumPool = 0n, sumVault = 0n, paidWars = 0;
  for (const w of savedList) {
    if (w.data.meta?.pool) { try { sumPool += BigInt(w.data.meta.pool); } catch {} }
    if (w.data.meta?.vault) { try { sumVault += BigInt(w.data.meta.vault); } catch {} }
    if (Object.keys(w.data.paid || {}).length > 0) paidWars++;
  }
  const histHtml = savedList.length
    ? savedList.map(w => {
        const dt = w.data.meta?.start ? date(w.data.meta.start).slice(0, 10) : '';
        const opp = w.data.meta?.opp ? ' vs ' + esc(w.data.meta.opp) : '';
        const pCount = Object.keys(w.data.paid || {}).length;
        const poolTxt = w.data.meta?.pool ? money(BigInt(w.data.meta.pool)) : (w.data.gross ? 'Sales: $' + esc(w.data.gross) : 'Draft');
        return `<div class="hist-row row-between"><div><b>#${w.wid}${opp}</b><small>${dt ? dt + ' · ' : ''}${poolTxt} · ${pCount} marked paid${w.legacy ? ' · v4' : ''}</small></div><button class="ghost" data-open-war="${w.wid}">Open</button></div>`;
      }).join('')
    : '<small>No saved wars yet for this faction.</small>';

  const canApplyCurrent = !!(team && Object.keys(ledger?.paid || {}).length === 0);

  el('setupPane').innerHTML = `<div class="card">
    <small>FACTION DEFAULTS${faction ? ' · ' + esc(faction.name) + ' [' + faction.id + ']' : ''}</small>
    <div class="rule-row">
      <label>Default members (%)<input id="sPct" inputmode="numeric" maxlength="3" value="${settings.memberPct}"></label>
      <label>Min hits (0 = all)<input id="sMin" inputmode="numeric" maxlength="5" value="${settings.minHits}"></label>
    </div>
    <label>Default payout method<select id="sMode">
      <option value="hits" ${settings.mode === 'hits' ? 'selected' : ''}>Hits only</option>
      <option value="score" ${settings.mode === 'score' ? 'selected' : ''}>War score only</option>
      <option value="hybrid" ${settings.mode === 'hybrid' ? 'selected' : ''}>Hybrid (hits + score)</option>
    </select></label>
    <label id="sHybridWrap" ${settings.mode !== 'hybrid' ? 'hidden' : ''}>Hits weight (%) · rest is score<input id="sHitW" inputmode="numeric" maxlength="3" value="${settings.hitWeight}"></label>
    <label>Respect goal (optional)<input id="sGoal" inputmode="numeric" placeholder="e.g. 200,000" value="${esc(settings.goal)}"></label>
    <label>Faction motto / tagline (optional)<input id="sMotto" maxlength="120" placeholder="e.g. Stay active. Play smart." value="${esc(settings.motto)}"></label>
    <label>Message sign-off (optional)<input id="sSign" maxlength="60" placeholder="e.g. — YourName" value="${esc(settings.signoff)}"></label>
    <label class="check"><input id="sMvp" type="checkbox" ${settings.showMvp ? 'checked' : ''}> Include Top 3 Performers shoutout</label>
    <small id="inlineMsg" role="status"></small>
    <button id="saveSet" class="wide hot">Save defaults</button>
    ${canApplyCurrent ? '<button id="applySetNow" class="wide" style="margin-top:6px">Apply defaults to war #' + war.id + '</button>' : ''}
  </div>

  <details><summary>Saved war history (${savedList.length})</summary>
    ${savedList.length ? `<div class="grid"><div><small>Member pools</small><b>${compact(sumPool)}</b></div><div><small>Vaulted</small><b>${compact(sumVault)}</b></div></div><small>${paidWars} war${paidWars === 1 ? '' : 's'} with recorded payouts (totals include wars opened in v5+).</small>` : ''}
    ${histHtml}
  </details>

  <details><summary>Backup &amp; restore (JSON)</summary>
    <small>Moves all saved ledgers and settings between devices. API keys are never included in backups.</small>
    <nav><button id="expJson" class="hot">Export backup</button><button id="copyJson">Copy JSON</button></nav>
    <small id="bakMsg" role="status"></small>
    <label>Paste backup JSON to restore<textarea id="impJson" placeholder='{"format":"rwledger-backup",...}' style="height:90px"></textarea></label>
    <button id="doImport" class="wide">Restore backup</button>
  </details>

  <div class="privacy">
    <b>API Access &amp; Privacy</b>
    <small>100% local — no external servers, no tracking, no key sharing. Calls only <b>api.torn.com</b>:
    v2/faction/basic, v2/user/basic, v2/faction/rankedwars, v2/faction/{id}/rankedwarreport, plus optional v2/torn/items &amp; v1/torn/?selections=stats when estimating loot value.</small>
    <small style="margin-top:4px">Requires a <b>Limited Access</b> API key with Faction API permission. Payments are never sent automatically.</small>
    ${!hasPdaKey() ? '<button id="forgetKey" class="wide danger-btn" style="margin-top:8px">Remove saved API key</button>' : ''}
  </div>`;

  el('sMode').onchange = () => { el('sHybridWrap').hidden = el('sMode').value !== 'hybrid'; };
  el('saveSet').onclick = () => {
    const im = el('inlineMsg');
    try {
      const gRaw = el('sGoal').value.trim();
      const gClean = gRaw ? (dollars(gRaw) > 0n ? dollars(gRaw).toLocaleString('en-US') : '') : '';
      settings.memberPct = clampInt(el('sPct').value, 0, 100, 90);
      settings.minHits = clampInt(el('sMin').value, 0, 100000, 0);
      settings.mode = el('sMode').value;
      settings.hitWeight = clampInt(el('sHitW').value, 0, 100, 50);
      settings.goal = gClean;
      settings.motto = el('sMotto').value.trim();
      settings.signoff = el('sSign').value.trim();
      settings.showMvp = el('sMvp').checked;
      saveSettings();
      im.className = 'ok';
      im.textContent = 'Defaults saved! Applies to new wars and message text.';
      if (plan) render();
      else if (team) early(getWarRulesFromLedger(ledger));
    } catch (e) {
      im.className = '';
      im.textContent = e.message;
    }
  };
  if (el('applySetNow')) {
    el('applySetNow').onclick = () => {
      if (!team || Object.keys(ledger.paid).length > 0) return;
      el('saveSet').click();
      ledger.memberPct = settings.memberPct;
      ledger.minHits = settings.minHits;
      ledger.mode = settings.mode;
      ledger.hitWeight = settings.hitWeight;
      syncRuleInputs();
      render();
      showTab('split');
      msg('Applied faction defaults to war #' + war.id + '.', true);
    };
  }
  el('setupPane').querySelectorAll('[data-open-war]').forEach(btn => {
    btn.onclick = () => show(Number(btn.dataset.openWar));
  });

  const buildBackup = () => {
    const entries = {};
    const len = (() => { try { return localStorage.length; } catch { return 0; } })();
    for (let i = 0; i < len; i++) {
      const k = localStorage.key(i);
      if (k && (/^rwledger\.v1\.\d+\.\d+$/.test(k) || /^rwledger\.settings\.\d+$/.test(k))) {
        entries[k] = readStorage(k);
      }
    }
    if (faction?.id) {
      for (const w of listSavedWars(faction.id)) {
        if (w.legacy) {
          const nk = STORE.war(faction.id, w.wid);
          if (!(nk in entries)) entries[nk] = JSON.stringify(w.data);
        }
      }
    }
    return JSON.stringify({format: 'rwledger-backup', version: 1, exportedAt: new Date().toISOString(), entries}, null, 2);
  };
  el('expJson').onclick = () => exportFile(buildBackup(), 'torn-rw-ledger-backup-' + new Date().toISOString().slice(0, 10) + '.json', el('bakMsg'));
  el('copyJson').onclick = async () => { if (await copy(buildBackup(), false)) flash(el('copyJson'), 'Copied ✓'); };
  el('doImport').onclick = () => {
    const bm = el('bakMsg');
    try {
      const parsed = JSON.parse(el('impJson').value.trim());
      check(parsed && parsed.format === 'rwledger-backup' && parsed.entries && typeof parsed.entries === 'object', 'Invalid backup format.');
      const keys = Object.keys(parsed.entries).filter(k =>
        /^rwledger\.v1\.\d+\.\d+$/.test(k) || /^rwledger\.settings\.\d+$/.test(k)
      );
      check(keys.length > 0, 'No valid ledger entries found in backup.');
      if (!confirm('Restore ' + keys.length + ' saved records into this device? Existing wars with the same ID will be overwritten.')) return;
      let count = 0;
      for (const k of keys) {
        const val = parsed.entries[k];
        if (typeof val !== 'string') continue;
        const obj = JSON.parse(val);
        if (!obj || typeof obj !== 'object') continue;
        writeStorage(k, val);
        count++;
      }
      if (faction?.id) loadSettings(faction.id);
      el('impJson').value = '';
      bm.textContent = 'Restored ' + count + ' records! Reloading view...';
      if (war) show(war.id);
      else renderSetup();
    } catch (e) { bm.textContent = 'Restore failed: ' + e.message; }
  };
  if (el('forgetKey')) {
    el('forgetKey').onclick = () => {
      if (!confirm('Remove your saved API key from this device?')) return;
      removeStorage(STORE.key);
      faction = null;
      leaderName = '';
      updateBrand();
      clear();
      needKeyUi();
    };
  }
}

async function monitor() {
  if (checking || !started || document.hidden || !baseline || $('main').hidden || !faction) return;
  checking = true;
  const token = serial;
  try {
    const data = await api('faction/rankedwars?limit=20&offset=0');
    if (!Array.isArray(data.rankedwars)) return;
    const w = data.rankedwars.filter(x => x.end).sort((a, b) => b.end - a.end)[0];
    if (token !== serial || !w || w.end <= baseline || w.id === war?.id) return;
    if (!war && !selected && Number(el('wars').value) === w.id) { load(0, w.id); return; }
    const btn = el('fresh');
    btn.textContent = 'New result · #' + w.id + ' · Open war →';
    btn.hidden = false;
    btn.onclick = () => load(0, w.id);
  } catch {} finally { checking = false; }
}
setInterval(monitor, 180000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) monitor(); });

bindAmount(el('gross'));
bindAmount(el('cost'));
bindRuleInputs();
el('wars').onchange = e => show(Number(e.target.value));
el('reload').onclick = () => boot(true);
el('next').onclick = () => load(page + 20);
el('prev').onclick = () => load(Math.max(0, page - 20));
el('go').onclick = () => {
  const v = el('wid').value.trim();
  const idStr = v.match(/(?:^|[?&])rankID=(\d+)/i)?.[1] || v.replace(/^#/, '');
  show(Number(idStr));
};
window.addEventListener('storage', e => {
  if (slot && (e.key === slot || e.key === null)) {
    ++serial;
    clearPin();
    clear();
    msg('Local records changed. Refresh wars.');
  }
});

let current = Number(new URL(location.href).searchParams.get('rankID'));
restorePinnedSlip();
})();
