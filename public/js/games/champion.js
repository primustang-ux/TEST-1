// Game: Doodle Champion (client). Drawing duels in a knockout bracket.
let chSecs = 60;
const CH_COLORS = ['#1a0b2e', '#e0245e', '#ff8a00', '#ffd400', '#2fbf4a', '#00a2e8', '#7a3cff', '#8a5a2b', '#ff9ee0', '#ffffff'];
const CH_WIDTHS = [4, 9, 18, 36];
const CH_W = 800, CH_H = 600;

// Drawings are only sent by the server when we don't have them yet; remember them per match.
const DCACHE = {};
let chHaveKey = '', chHaveRoom = '';
function chDrawings(s) {
  if (s.drawings) { DCACHE[s.dkey] = s.drawings; chHaveKey = s.dkey; chHaveRoom = sess.code; }
  return DCACHE[s.dkey];
}

// Paint strokes onto a canvas; `frac` (0..1) replays the drawing progressively.
function chRender(canvas, strokes, frac = 1) {
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, CH_W, CH_H);
  g.lineCap = 'round'; g.lineJoin = 'round';
  let total = 0; strokes.forEach((s) => (total += s[2].length / 2));
  let budget = Math.ceil(total * frac);
  for (const [c, w, pts] of strokes) {
    if (budget <= 0) break;
    const n = Math.min(pts.length / 2, budget); budget -= n;
    g.strokeStyle = g.fillStyle = CH_COLORS[c]; g.lineWidth = CH_WIDTHS[w];
    g.beginPath();
    if (n <= 1 || (pts.length === 4 && pts[0] === pts[2] && pts[1] === pts[3])) { g.arc(pts[0], pts[1], CH_WIDTHS[w] / 2, 0, 7); g.fill(); continue; }
    g.moveTo(pts[0], pts[1]);
    for (let i = 1; i < n; i++) g.lineTo(pts[i * 2], pts[i * 2 + 1]);
    g.stroke();
  }
}
function chAnimate(canvas, strokes, ms = 3200) {
  const t0 = performance.now();
  const step = (t) => { const f = Math.min(1, (t - t0) / ms); chRender(canvas, strokes, f); if (f < 1 && canvas.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const chRoundName = (s) => { const left = (s.rounds || 1) - s.round; return left === 0 ? 'The Final' : left === 1 ? 'Semifinals' : left === 2 ? 'Quarterfinals' : `Round ${s.round}`; };
const chBox = (letter, extra = '') => `<div class="dbox ${extra}"><div class="letter dl">${letter}</div><canvas width="${CH_W}" height="${CH_H}"></canvas></div>`;

// ---------------- host ----------------
function chHost(s) {
  const info = topbar(`<span class="pill">${esc(chRoundName(s))}</span>${s.phase === 'voting' || s.phase === 'reveal' ? `<span class="pill">Match ${(s.match || s.reveal).k + 1} / ${(s.match || s.reveal).n}</span>` : ''}`, s);
  if (s.phase === 'drawing') {
    const duels = s.matches.filter((m) => !m.bye), byes = s.matches.filter((m) => m.bye);
    show('h-cd-' + s.round, `${info}
      <div class="center bigmsg" style="margin-top:20px">Grab your phones and DRAW! ✏️</div>
      <div class="mgrid ${duels.length > 8 ? 'dense' : ''}">${duels.map((m) => `
        <div class="card mcard"><div class="mprompt">${esc(m.prompt)}</div>
          <div class="mvs">${av(m.au[0], duels.length > 8 ? 'sm' : 'lg')}<span>VS</span>${av(m.au[1], duels.length > 8 ? 'sm' : 'lg')}</div>
          <div class="small2">${esc(m.au[0].name)} vs ${esc(m.au[1].name)}</div></div>`).join('')}</div>
      ${byes.length ? `<p class="center small">😴 Bye (straight through): ${byes.map((m) => esc(m.au[0].name)).join(', ')}</p>` : ''}
      <div class="center">${ring(true)}<button id="skip" class="btn ghost" style="display:block;margin:14px auto">Skip timer</button></div>${footer}`,
      () => { MUSIC.set('think'); SFX.whoosh(); $('#skip').onclick = () => doAdvance(S); wireLeave(); });
    markDone(s, 'done');
  } else if (s.phase === 'voting') {
    const dr = chDrawings(s); if (!dr) return;
    show('h-cv-' + s.dkey, `${info}
      <div class="card question" style="margin-top:34px"><span class="cat">Vote for the best drawing</span>${esc(s.match.prompt)}</div>
      <div class="duel draws">${chBox('A')}<div class="vs">VS</div>${chBox('B')}</div>
      <div class="center">${ring(false)}<div class="status">Vote on your phone!</div>
        <div class="avrow">${s.players.map((p) => `<span class="${p.author ? 'authorav' : ''}">${av(p, avSize(s.players.length, 'sm'))}</span>`).join('')}</div>
        <button id="skip" class="btn ghost">Skip to results</button></div>${footer}`, () => {
      MUSIC.set('vote'); SFX.whoosh(); $('#skip').onclick = () => doAdvance(S); wireLeave();
      document.querySelectorAll('canvas').forEach((c, i) => chAnimate(c, dr[i] || [], 3000));
    });
    markDone(s, 'voted');
  } else if (s.phase === 'reveal') {
    const r = s.reveal, dr = chDrawings(s); if (!dr) return;
    show('h-cr-' + s.dkey, `${info}
      <div class="card question" style="margin-top:34px"><span class="cat">${r.forfeit ? 'Forfeit!' : r.coin ? 'Dead heat! Coin flip…' : 'And the winner is…'}</span>${esc(r.prompt)}</div>
      <div class="duel draws rev">${r.entries.map((e, i) => `
        <div class="dbox qres ${e.win ? 'win' : 'lose'}"><canvas width="${CH_W}" height="${CH_H}"></canvas>
          <div class="later dwho" style="--d:1s">${av(e, 'lg')}<div><b>${esc(e.name)}</b><div class="pts big">${e.votes} vote${e.votes === 1 ? '' : 's'} · +${e.pts}</div></div></div>
          <div class="votrow">${e.voters.map((v, k) => `<span style="--d:1.2s;--k:${k}">${av(v, 'xs')}</span>`).join('')}</div>
        </div>`).join('<div class="vs">VS</div>')}</div>
      <div class="center"><button id="next" class="btn ghost" style="margin-top:18px">Next</button></div>${footer}`, () => {
      MUSIC.set('off'); $('#next').onclick = () => doAdvance(S); wireLeave();
      document.querySelectorAll('canvas').forEach((c, i) => chRender(c, dr[i] || []));
      later(() => SFX.drum(), 100);
      later(() => { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 700); SFX.ding(); SFX.cheer(); confetti(40); }, 1700);
      later(() => MUSIC.set('party'), 6000);
    });
  } else if (s.phase === 'bracket') {
    const adv = s.bracket.flatMap((m) => m.au.filter((a) => a.win));
    show('h-cb-' + s.round, `${info}
      <div class="center"><h2 style="margin-top:26px">${esc(chRoundName(s))} results</h2></div>
      <div class="bracket ${s.bracket.length > 8 ? 'dense' : ''}">${s.bracket.map((m, i) => m.bye
        ? `<div class="card bmatch"><span class="small2">😴 ${esc(m.au[0].name)} got a bye</span></div>`
        : `<div class="card bmatch" style="animation-delay:${i * .25}s">${m.au.map((a, k) => `<div class="bside ${a.win ? 'w' : 'l'}">${av(a, 'sm')}<b>${esc(a.name)}</b>${a.win ? '<span class="adv">→</span>' : ''}</div>`).join('<span class="vs sm">vs</span>')}<span class="small2">${m.votes[0]} - ${m.votes[1]}</span></div>`).join('')}</div>
      <div class="center small" style="margin-top:14px">${adv.length > 1 ? `Advancing: ${adv.map((a) => esc(a.name)).join(', ')}` : ''}</div>
      <div class="center"><button id="next" class="btn pink">${adv.length > 1 ? 'Next round' : 'Crown the champion!'}</button></div>${footer}`,
      () => { MUSIC.set('party'); SFX.fanfare(); $('#next').onclick = () => doAdvance(S); wireLeave(); });
  } else if (s.phase === 'final') {
    const byId = Object.fromEntries(s.players.map((p) => [p.id, p]));
    const sorted = s.ranking.map((id) => byId[id]);
    show('h-cf', `
      <div class="center">
        <div class="label">Your Doodle Champion is…</div>
        <div class="winner">🏆 ${esc(sorted[0].name)}!</div>
        ${podium(sorted)}
        <button id="again" class="btn cyan" style="margin-top:20px">Play again</button>
      </div>`, () => { $('#again').onclick = () => home(); MUSIC.set('party'); SFX.fanfare(); SFX.cheer(); confetti(); later(confetti, 2500); });
  }
}

// ---------------- phone: drawing pad ----------------
function chPad(s) {
  const cv = $('#pad'), g = cv.getContext('2d');
  const strokes = []; let cur = null, color = 0, wi = 1, dirty = false, finished = false, submitting = false;
  chRender(cv, strokes);
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * CH_W / r.width), Math.round((e.clientY - r.top) * CH_H / r.height)]; };
  cv.onpointerdown = (e) => {
    if (finished) return; e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const [x, y] = pos(e); cur = [color, wi, [x, y, x, y]]; strokes.push(cur);
    g.fillStyle = CH_COLORS[color]; g.beginPath(); g.arc(x, y, CH_WIDTHS[wi] / 2, 0, 7); g.fill();
  };
  cv.onpointermove = (e) => {
    if (!cur) return; e.preventDefault();
    const [x, y] = pos(e), p = cur[2], lx = p[p.length - 2], ly = p[p.length - 1];
    if (Math.abs(x - lx) + Math.abs(y - ly) < 4) return;
    g.strokeStyle = CH_COLORS[cur[0]]; g.lineWidth = CH_WIDTHS[cur[1]]; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); p.push(x, y);
  };
  cv.onpointerup = cv.onpointercancel = () => { if (cur) { cur = null; dirty = true; } };
  const sw = document.querySelectorAll('.swatch'), sz = document.querySelectorAll('.szbtn');
  sw.forEach((b) => (b.onclick = () => { color = +b.dataset.c; sw.forEach((x) => x.classList.toggle('on', x === b)); }));
  sz.forEach((b) => (b.onclick = () => { wi = +b.dataset.w; sz.forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#undo').onclick = () => { if (!finished) { strokes.pop(); chRender(cv, strokes); dirty = true; } };
  $('#clear').onclick = () => { if (!finished && strokes.length && confirm('Clear the whole drawing?')) { strokes.length = 0; chRender(cv, strokes); dirty = true; } };
  const submit = async (done) => {
    if (submitting) return; submitting = true;
    try { await api('act', { type: 'draw', code: sess.code, playerId: sess.playerId, token: sess.token, strokes, done }); dirty = false; } catch (e) {}
    submitting = false;
  };
  const lock = () => {
    finished = true; $('#tools').remove(); $('#done').remove();
    cv.parentElement.insertAdjacentHTML('afterend', `<div class="card wait"><div class="label" style="color:var(--pink)">Masterpiece submitted ✓</div><p class="small2">Waiting for ${esc(s.me.match.opp.name)} ${dots}</p></div>`);
  };
  $('#done').onclick = async () => { if (finished) return; lock(); await submit(true); poll(); };
  const iv = setInterval(() => {
    if (!cv.isConnected) return clearInterval(iv);
    if (finished) return;
    if (timeLeft(S || s) <= 1.2) { lock(); submit(true); return; }
    if (dirty) submit(false);
  }, 3000);
}

const chPlace = (s) => (s.ranking ? s.ranking.indexOf(s.me.id) + 1 : 0);

// ---------------- phone ----------------
function chPlayer(s) {
  const me = s.me, head = meHead(s);
  const pill = `<span class="pill">${esc(chRoundName(s))}</span>`;
  if (s.phase === 'drawing') {
    if (me.status === 'draw') {
      show(`p-cd-${s.round}`, `${head}
        <div class="topbar">${pill}${ring(false)}</div>
        <div class="card question" style="margin-top:28px;font-size:1.3rem;padding:22px 14px 14px"><span class="cat">vs ${esc(me.match.opp.name)}</span>${esc(me.match.prompt)}</div>
        <div class="padwrap"><canvas id="pad" width="${CH_W}" height="${CH_H}"></canvas></div>
        <div id="tools" class="tools">
          <div class="swrow">${CH_COLORS.map((c, i) => `<button class="swatch ${i === 0 ? 'on' : ''}" data-c="${i}" style="--c:${c}">${i === 9 ? '🧽' : ''}</button>`).join('')}</div>
          <div class="swrow">${CH_WIDTHS.map((w, i) => `<button class="szbtn ${i === 1 ? 'on' : ''}" data-w="${i}"><i style="width:${6 + i * 6}px;height:${6 + i * 6}px"></i></button>`).join('')}
            <button class="szbtn tool" id="undo">↩</button><button class="szbtn tool" id="clear">🗑</button></div>
        </div>
        <button id="done" class="btn pink block">I'm done!</button>`, () => chPad(s));
    } else {
      show(`p-cd-w-${s.round}-${me.status}`, `${head}
        <div class="topbar">${pill}${ring(false)}</div>
        <div class="card wait" style="margin-top:30px"><div class="label" style="color:var(--pink)">${me.status === 'bye' ? '😴 You got a bye!' : me.status === 'out' ? "You're out (but you still vote!)" : 'Others are drawing'}</div>
          <p class="small2">${me.status === 'bye' ? 'You advance automatically.' : 'Get ready to vote on the drawings.'} ${dots}</p></div>${footer}`, wireLeave);
    }
  } else if (s.phase === 'voting') {
    const dr = chDrawings(s); if (!dr) return;
    show(`p-cv-${s.dkey}-${me.voted}`, `${head}
      <div class="topbar"><span class="pill">Vote!</span>${ring(false)}</div>
      <div class="card question" style="margin-top:28px;font-size:1.2rem;padding:20px 14px 12px"><span class="cat">Match ${s.match.k + 1}/${s.match.n}</span>${esc(s.match.prompt)}</div>
      ${s.match.mine
        ? `<div class="card wait"><div class="label" style="color:var(--pink)">Your drawing is being judged!</div><p class="small2">Fingers crossed ${dots}</p></div>`
        : `${[0, 1].map((i) => `<div class="vbox">${chBox(qpAB[i])}${me.voted ? '' : `<button class="btn ${i ? 'cyan' : 'pink'} block votebtn" data-i="${i}">${qpAB[i]} is better</button>`}</div>`).join('')}
           ${me.voted ? `<div class="card wait"><div class="label" style="color:var(--pink)">Vote locked in ✓</div><p class="small2">Waiting for the others ${dots}</p></div>` : ''}`}
      ${footer}`, () => {
      wireLeave();
      document.querySelectorAll('canvas').forEach((c, i) => chRender(c, dr[i] || []));
      document.querySelectorAll('.votebtn').forEach((b) => (b.onclick = async () => {
        document.querySelectorAll('.votebtn').forEach((x) => (x.disabled = true));
        if (navigator.vibrate) navigator.vibrate(30);
        const r = await api('act', { type: 'vote', code: sess.code, playerId: sess.playerId, token: sess.token, choice: +b.dataset.i });
        if (r.error) alert(r.error);
        poll();
      }));
    });
  } else if (s.phase === 'reveal') {
    const r = s.reveal, mine = r.entries.find((e) => e.id === me.id), win = r.entries.find((e) => e.win);
    show('p-cr-' + s.dkey, `${head}
      <div class="center" style="margin-top:14px">
        ${mine ? `<div class="outcome ${mine.win ? 'win' : 'lose'}"><span class="e">${mine.win ? '🏆' : '💥'}</span>${mine.win ? 'You win the duel!' : 'You lost this duel'} (${mine.votes} vote${mine.votes === 1 ? '' : 's'})</div>
                  <div class="label" style="margin-top:14px">Points</div><div class="bignum" style="font-size:4.5rem">+${mine.pts}</div>`
               : `<div class="label">Winner</div><div class="winner" style="font-size:1.8rem">${esc(win.name)}</div><p class="small">${r.entries.map((e) => `${esc(e.name)}: ${e.votes}`).join('  ·  ')}</p>`}
        <p class="small">Eyes on the big screen!</p></div>${footer}`, wireLeave);
  } else if (s.phase === 'bracket') {
    const mineM = s.bracket.find((m) => m.au.some((a) => a.id === me.id));
    const adv = mineM && mineM.au.some((a) => a.id === me.id && a.win);
    show('p-cb-' + s.round, `${head}
      <div class="center" style="margin-top:20px">
        ${mineM ? `<div class="outcome ${adv ? 'win' : 'lose'}"><span class="e">${adv ? '🚀' : '👋'}</span>${adv ? 'You advance!' : "You're knocked out. Keep voting!"}</div>`
                : `<div class="outcome meh"><span class="e">👀</span>You're watching and voting</div>`}
        <p class="small">Look at the bracket on the big screen.</p></div>${footer}`, wireLeave);
  } else if (s.phase === 'final') {
    const place = chPlace(s);
    show('p-cf', `${head}
      <div class="center" style="margin-top:20px">
        <div class="label">${place === 1 ? 'Doodle Champion' : 'Final place'}</div>
        <div class="bignum">${place === 1 ? '🏆' : '#' + place}</div>
        <div class="winner" style="font-size:2rem">${place === 1 ? 'YOU ARE THE CHAMPION!' : place === 2 ? 'So close! Runner-up' : 'Great doodling!'}</div>
        <button id="again" class="btn cyan" style="margin-top:20px">Back to start</button>
      </div>`, () => { $('#again').onclick = () => home(); if (place === 1) confetti(); });
  }
}

GAMES.champion = {
  id: 'champion', name: 'Doodle Champion', emoji: '🎨', color: '#7cff4f', min: 3, max: 40,
  tag: 'A drawing tournament. Duel it out, one doodle at a time.',
  how: [
    ['1 · Draw', 'Pairs get the same silly prompt and draw it on their phones.'],
    ['2 · Vote', 'Everyone else votes for the better drawing. Names stay secret!'],
    ['3 · Advance', 'Winners move on through the bracket until one champion remains.'],
  ],
  startLabel: "Let's doodle!",
  host: chHost,
  player: chPlayer,
  have: () => (S && chHaveRoom === (sess && sess.code) ? chHaveKey : ''),
  lobbyKey: () => String(chSecs),
  lobbyHtml: () => `
    <div class="label" style="margin-top:12px">Drawing time</div>
    <div class="rounds">${[45, 60, 90].map((n) => `<button class="rchip wide ${chSecs === n ? 'on' : ''}" data-n="${n}">${n}s</button>`).join('')}</div>`,
  wireLobby() { document.querySelectorAll('.rchip').forEach((b) => (b.onclick = () => { chSecs = +b.dataset.n; SFX.pop(); lastKey = ''; renderHost(S); })); },
  opts: () => ({ secs: chSecs }),
  auto(s, over) {
    if (s.phase === 'drawing') return timeLeft(s) <= -3 || s.matches.filter((m) => !m.bye).every((m) => m.au.every((a) => a.done));
    if (s.phase === 'voting') return over || s.players.filter((p) => !p.author).every((p) => p.voted);
    if (s.phase === 'reveal' || s.phase === 'bracket') return over;
    return false;
  },
};
