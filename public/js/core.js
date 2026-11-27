/* ---------- core: shared by every game (rooms, polling, lobby, helpers) ---------- */
const $ = (s) => document.querySelector(s);
const app = $('#app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
// After our own action (answer, vote, advance...) ask the server for an un-cached read for a few seconds,
// so the screen reacts instantly even though polls are normally served from a ~1s server cache.
let freshUntil = 0, curPoll = 2000;
const api = (action, data = {}) => {
  if (action === 'act' || action === 'advance' || action === 'host' || action === 'setgame') freshUntil = Date.now() + 4000;
  return fetch('/api/game', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify({ action, ...data }) })
    .then((r) => r.json());
};
const store = {
  get() { try { return JSON.parse(localStorage.getItem('pg') || 'null'); } catch (e) { return null; } },
  set(v) { try { v ? localStorage.setItem('pg', JSON.stringify(v)) : localStorage.removeItem('pg'); } catch (e) {} },
};

// Each game file registers itself here: GAMES.<id> = { name, emoji, color, min, max, tag, how, host(s), player(s), auto(s, over), ... }
const GAMES = {};

const AVATARS = ['🦊','🐙','🦄','🐸','🐼','🦖','🐯','🐵','🦉','🐳','🦋','🐲','🐻','🐨','🐰','🦁','🐮','🐷','🐭','🐹','🦔','🦇','🐺','🦝','🦓','🦒','🐘','🦏','🦛','🐪','🦘','🐧','🐔','🦩','🦚','🦜','🐢','🐊','🐍','🦎']; // 40 players
const COLORS = ['#ff3d81','#00c2ff','#ffd400','#7cff4f','#ff8a00','#b85cff','#00e0b0','#ff6b6b','#6f8bff','#ff9ee0','#d4ff3a','#ff7ad9','#ffb347','#5ce1e6','#c77dff','#9be564','#ff6f91','#4d96ff','#f9c80e','#a0e7e5'];
const col = (i) => COLORS[(i || 0) % COLORS.length];
const av = (p, cls = '') => `<div class="av ${cls}" id="av-${p.id || ''}" style="--c:${col(p.av)}">${AVATARS[(p.av || 0) % AVATARS.length]}</div>`;
const logo = (t) => [...t].map((c, i) => c === ' ' ? '<span class="sp"></span>'
  : `<span style="color:${col([0,1,2,3,4][i % 5])};--r:${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg;--i:${i}">${c}</span>`).join('');
const ring = (big) => `<div class="ring ${big ? 'big' : ''}" id="ring"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="43"/><circle class="fg" id="rfg" cx="50" cy="50" r="43" pathLength="100"/></svg><span id="timer"></span></div>`;
const dots = '<span class="dots"><i></i><i></i><i></i></span>';
const qhtml = (q, fill) => esc(q).replace(/_{3,}/g, fill ? `<span class="filled">${esc(fill)}</span>` : '<span class="blank">?????</span>');
// avatar size that fits: big rooms get smaller avatars so everything still fits on one screen
const avSize = (n, big = 'lg') => (n > 20 ? 'xs' : n > 10 ? 'sm' : big);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let sess = store.get(), S = null, skew = 0, lastKey = '', advancing = false, pollId = null, tickId = null;
let timers = [], lastSec = -1, lastLobbyN = 0, ringDeadline = 0, ringTotal = 1;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const timeLeft = (s) => (s.deadline - (Date.now() + skew)) / 1000; // seconds until the phase deadline

// Only rebuild the DOM when the "view key" changes, so typing isn't wiped by polling.
function show(key, html, after) {
  if (key === lastKey) return;
  lastKey = key;
  timers.forEach(clearTimeout); timers = [];
  app.innerHTML = html;
  window.scrollTo(0, 0);
  if (after) after();
}

function confetti(n = 90) {
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'confetti';
    d.style.cssText = `left:${Math.random() * 100}vw;background:${col(i)};animation-duration:${2.5 + Math.random() * 3}s;animation-delay:${Math.random() * 1.2}s;transform:rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 8000);
  }
}

function home(msg = '') {
  clearInterval(pollId); clearInterval(tickId); sess = null; S = null; store.set(null);
  const m = $('#audiobtns'); if (m) m.remove();
  const q = $('#qmodal'); if (q) q.remove();
  MUSIC.set('off'); lastLobbyN = 0;
  const preCode = (new URLSearchParams(location.search).get('code') || '').toUpperCase().slice(0, 4);
  lastKey = '';
  show('home', `
    <div class="center">
      <div class="logo">${logo('PARTY')}<br>${logo('ARCADE')}</div>
      <p class="tag">Bluff. Quip. Doodle. Survive. 🎉</p>
    </div>
    <div class="card" style="max-width:480px;margin:24px auto">
      <div class="label" style="color:var(--pink)">Got a room code?</div>
      <input id="code" class="codein" placeholder="CODE" maxlength="4" value="${esc(preCode)}" autocapitalize="characters" autocomplete="off">
      <input id="name" placeholder="Your name" maxlength="14" autocomplete="off">
      <button id="join" class="btn pink block">Join the party</button>
      <div id="err" class="err" style="color:#c2185b">${esc(msg)}</div>
    </div>
    <div class="center" style="margin-top:34px">
      <p class="small">On the big screen? Start a room and let everyone join on their phones.</p>
      <button id="host" class="btn cyan">Host a game</button>
      <div class="gstrip">${Object.values(GAMES).map((g) => `<span style="--c:${g.color}">${g.emoji} ${esc(g.name)}</span>`).join('')}</div>
    </div>`, () => {
    $('#code').oninput = (e) => (e.target.value = e.target.value.toUpperCase());
    $('#join').onclick = async () => {
      const r = await api('join', { code: $('#code').value, name: $('#name').value });
      if (r.error) return ($('#err').textContent = r.error);
      sess = { role:'player', code:r.code, playerId:r.playerId, token:r.token };
      store.set(sess); begin();
    };
    $('#host').onclick = async () => {
      const r = await api('create', { game: lastGame() });
      if (r.error) return ($('#err').textContent = r.error);
      sess = { role:'host', code:r.code, hostKey:r.hostKey };
      store.set(sess); begin();
    };
  });
}
// remember which game the host picked last time
const lastGame = () => { try { const g = localStorage.getItem('pg_game'); return GAMES[g] ? g : 'bluff'; } catch (e) { return 'bluff'; } };

function begin() {
  lastKey = '';
  if (sess.role === 'host' && !$('#audiobtns')) {
    const w = document.createElement('div');
    w.id = 'audiobtns'; w.className = 'audiobtns';
    w.innerHTML = '<button class="btn mute" id="mus" title="Music on/off">🎵</button><button class="btn mute" id="sfx" title="Sound effects on/off">🔊</button>';
    document.body.appendChild(w);
    const flip = (id, key, on, off) => ($(id).onclick = () => { AUDIO.st[key] = !AUDIO.st[key]; $(id).textContent = AUDIO.st[key] ? on : off; $(id).style.opacity = AUDIO.st[key] ? 1 : .55; });
    flip('#mus', 'music', '🎵', '🎵'); flip('#sfx', 'sfx', '🔊', '🔇');
    document.addEventListener('pointerdown', () => { try { AUDIO.get(); } catch (e) {} });
  }
  curPoll = 2000;
  poll();
  pollId = setInterval(poll, 2000);
  tickId = setInterval(tick, 500);
}

async function poll() {
  if (!sess) return;
  let s;
  const have = S && GAMES[S.game] && GAMES[S.game].have ? GAMES[S.game].have() : undefined;
  try { s = await api('state', { code: sess.code, playerId: sess.playerId, token: sess.token, have, fresh: Date.now() < freshUntil }); } catch (e) { return; }
  if (s.error) { if (/not found/i.test(s.error)) home('That game has ended.'); return; }
  if (!GAMES[s.game]) s.game = 'bluff';
  S = s; skew = s.now - Date.now();
  if (sess.role !== 'host' && s.pollMs && s.pollMs !== curPoll) { curPoll = s.pollMs; clearInterval(pollId); pollId = setInterval(poll, curPoll); } // bigger rooms poll a bit slower
  if (sess.role === 'host') { renderHost(s); autoAdvance(s); } else renderPlayer(s);
  tick();
}

function tick() {
  const t = $('#timer');
  if (!t || !S || !S.deadline) return;
  if (S.deadline !== ringDeadline) { ringDeadline = S.deadline; ringTotal = Math.max(1, timeLeft(S)); }
  const left = Math.max(0, timeLeft(S)), sec = Math.ceil(left);
  t.textContent = sec;
  const fg = $('#rfg');
  if (fg) fg.style.strokeDashoffset = 100 - 100 * Math.min(1, left / ringTotal);
  $('#ring').classList.toggle('hurry', left <= 10);
  if (sess.role === 'host' && sec <= 5 && sec > 0 && sec !== lastSec) SFX.tick();
  lastSec = sec;
}

async function doAdvance(s, opts) {
  if (advancing) return;
  advancing = true;
  try {
    const r = await api('advance', { code: sess.code, hostKey: sess.hostKey, step: s.step, opts: opts || {} });
    if (r.error) alert(r.error);
  } finally { advancing = false; poll(); }
}

function autoAdvance(s) {
  if (advancing || s.phase === 'lobby') return;
  const G = GAMES[s.game];
  const over = !!s.deadline && timeLeft(s) <= 0;
  if (G.auto && G.auto(s, over)) doAdvance(s);
}

function markDone(s, key) {
  s.players.forEach((p) => {
    const e = $('#av-' + p.id);
    if (e) { if (p[key] && !e.classList.contains('done')) SFX.pop(); e.classList.toggle('done', !!p[key]); }
  });
}

const footer = `<div class="foot"><button class="btn ghost" id="leave">Leave game</button></div>`;
const wireLeave = () => { const b = $('#leave'); if (b) b.onclick = () => home(); };
const board = (ps, baseDelay = 0, gains = {}, limit = 12) => {
  const all = [...ps].sort((a, b) => b.score - a.score), max = Math.max(1, all[0] ? all[0].score : 1), sorted = all.slice(0, limit);
  return `<div class="bars">${sorted.map((p, i) => `
    <div class="bar">${av(p, 'sm')}<div class="name">${esc(p.name)}</div>
      <div class="track"><div class="fill" style="--c:${col(p.av)};--w:${Math.max(4, (p.score / max) * 100)}%;--bd:${baseDelay + i * .12}s"></div></div>
      <div class="sc">${p.score}${gains[p.id] ? `<span class="plus">+${gains[p.id]}</span>` : ''}</div></div>`).join('')}</div>${all.length > limit ? `<p class="center small">…and ${all.length - limit} more players</p>` : ''}`;
};
// A generic top-3 podium for any list of players (already sorted best-first).
const podium = (sorted, label = (p) => p.score) => {
  const order = [sorted[1], sorted[0], sorted[2]].filter(Boolean), heights = { 0: 190, 1: 130, 2: 90 };
  return `<div class="podium">${order.map((p) => { const rank = sorted.indexOf(p);
    return `<div class="step" style="animation-delay:${(2 - rank) * .4}s">${av(p, rank === 0 ? 'xl' : 'lg')}<div class="nm">${esc(p.name)}</div>
      <div class="blk" style="--c:${col(p.av)};height:${heights[rank]}px"><b>${['🥇','🥈','🥉'][rank]}</b><small>${label(p)}</small></div></div>`; }).join('')}</div>`;
};
const meHead = (s) => { const mine = s.players.find((p) => p.id === s.me.id); return `<div class="me">${av(mine, 'sm')}<b>${esc(mine.name)}</b><span class="sc">${mine.score}</span></div>`; };
const rankOf = (s) => [...s.players].sort((a, b) => b.score - a.score).findIndex((p) => p.id === s.me.id) + 1;
const topbar = (left, s) => `<div class="topbar"><div style="display:flex;gap:10px;flex-wrap:wrap">${left}</div><span class="pill">${esc(sess.code)}</span></div>`;

// ---------------- lobby (shared by every game) ----------------
function renderHost(s) {
  if (s.phase === 'lobby') return renderHostLobby(s);
  return GAMES[s.game].host(s);
}
function renderPlayer(s) {
  if (!s.me) return home('You were removed from that game.');
  if (s.phase === 'lobby') return renderPlayerLobby(s);
  return GAMES[s.game].player(s);
}

function renderHostLobby(s) {
  const G = GAMES[s.game];
  const names = s.players.map((p) => p.name).join('|');
  const need = G.min - s.players.length;
  show(`h-lobby-${names}-${s.game}-${G.lobbyKey ? G.lobbyKey() : ''}`, `
    <div class="center">
      <div class="label">Join at <b style="color:#fff">${esc(location.host)}</b> with code</div>
      <div class="codewrap">${[...sess.code].map((c) => `<b>${esc(c)}</b>`).join('')}</div>
      <div class="url">${esc(location.origin)}/?code=${esc(sess.code)}</div>
      <div class="label" style="margin-top:22px">Pick a game</div>
      <div class="gpick">${Object.values(GAMES).map((g) => `
        <button class="gcard ${g.id === s.game ? 'on' : ''}" data-g="${g.id}" style="--c:${g.color}">
          <span class="ge">${g.emoji}</span><b>${esc(g.name)}</b><small>${g.min}-${g.max} players</small></button>`).join('')}</div>
      <p class="gtag">${esc(G.tag)}</p>
      <div class="howto">${G.how.map(([t, d]) => `<div><b>${esc(t)}</b>${esc(d)}</div>`).join('')}</div>
      ${s.players.length
        ? `<div class="pgrid ${s.players.length > 14 ? 'dense' : ''}">${s.players.map((p) => `<div class="pcard">${av(p, s.players.length > 14 ? 'xs' : 'sm')}${esc(p.name)}</div>`).join('')}</div>`
        : `<p class="small" style="margin:30px 0">Waiting for players ${dots}</p>`}
      ${s.players.length ? `<p class="small">${plural(s.players.length, 'player')} in the room</p>` : ''}
      ${G.lobbyHtml ? G.lobbyHtml() : ''}
      <button id="start" class="btn pink" ${need > 0 ? 'disabled' : ''}>${need > 0 ? `Need ${plural(need, 'more player')}` : esc(G.startLabel || "Let's go!")}</button>
    </div>${footer}`, () => {
    MUSIC.set('party');
    if (s.players.length > lastLobbyN && lastLobbyN > 0) SFX.boing();
    lastLobbyN = s.players.length;
    document.querySelectorAll('.gcard').forEach((b) => (b.onclick = async () => {
      if (b.dataset.g === S.game) return;
      SFX.pop();
      try { localStorage.setItem('pg_game', b.dataset.g); } catch (e) {}
      const r = await api('setgame', { code: sess.code, hostKey: sess.hostKey, game: b.dataset.g });
      if (r.error) alert(r.error);
      poll();
    }));
    if (G.wireLobby) G.wireLobby();
    $('#start').onclick = async () => { SFX.fanfare(); if (G.beforeStart) await G.beforeStart(); doAdvance(S, G.opts ? G.opts() : {}); };
    wireLeave();
  });
}

function renderPlayerLobby(s) {
  const G = GAMES[s.game], me = s.players.find((p) => p.id === s.me.id);
  show('p-lobby-' + s.players.map((p) => p.name).join('|') + s.game, `
    <div class="me">${av(me, 'sm')}<b>${esc(me.name)}</b></div>
    <div class="center">
      <div class="logo" style="font-size:3rem">${logo("YOU'RE IN!")}</div>
      <div class="gchip" style="--c:${G.color}">${G.emoji} ${esc(G.name)}</div>
      <p class="small">${esc(G.tag)}</p>
      <p class="small">Look at the big screen. The host will start soon ${dots}</p>
      <div class="pgrid">${s.players.map((p) => `<div class="pcard">${av(p, 'sm')}${esc(p.name)}</div>`).join('')}</div>
    </div>${footer}`, wireLeave);
}
