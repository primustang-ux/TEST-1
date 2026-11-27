// Game: Last One Standing (client). Trivia where wrong answers cost hearts.
let tvLives = 3;
const TV_SHAPES = ['▲', '◆', '●', '■'];
const TV_COLORS = ['#ff3d57', '#2d7dff', '#ffc700', '#26c281'];

// hearts row: full hearts, then broken/empty ones (the newest lost heart can animate)
const tvHearts = (p, max, breaking) => {
  if (p.out) return '<span class="hearts">💀</span>';
  const full = '❤️'.repeat(p.lives || 0), lost = Math.max(0, (max || 0) - (p.lives || 0));
  return `<span class="hearts">${full}${breaking ? '<span class="breaking">💔</span>' : ''}${'🖤'.repeat(Math.max(0, lost - (breaking ? 1 : 0)))}</span>`;
};
const tvRow = (s, r) => `<div class="tvrow ${s.players.length > 14 ? 'dense' : ''}">${[...s.players].sort((a, b) => (a.out - b.out) || (b.lives - a.lives)).map((p) => {
  const lost = r && r.lost.includes(p.id), gone = r && r.outNow.includes(p.id);
  return `<div class="tvp ${p.out ? 'dead' : ''} ${r && lost && !gone ? 'hit' : ''}">${av(p, s.players.length > 20 ? 'xs' : 'sm')}<b>${esc(p.name)}</b>${tvHearts(p, s.lives0, lost && !gone)}</div>`;
}).join('')}</div>`;

function tvHost(s) {
  const alive = s.players.filter((p) => !p.out).length;
  const info = topbar(`<span class="pill">Question ${s.round}</span><span class="pill">${alive} left</span>`, s);
  if (s.phase === 'question') {
    const q = s.q;
    show('h-tq-' + s.round, `${info}
      <div class="card question" style="margin-top:34px"><span class="cat">${esc(q.cat)}</span>${esc(q.text)}</div>
      <div class="topts">${q.opts.map((o, i) => `<div class="topt" style="--c:${TV_COLORS[i]};animation-delay:${i * .1}s"><span class="shape">${TV_SHAPES[i]}</span>${esc(o)}</div>`).join('')}</div>
      <div class="center" style="margin-top:6px">${ring(false)}<div class="status">Answer on your phone!</div></div>
      ${tvRow(s)}
      <div class="center"><button id="skip" class="btn ghost">Skip timer</button></div>${footer}`, () => { MUSIC.set('vote'); SFX.whoosh(); $('#skip').onclick = () => doAdvance(S); wireLeave(); });
    markDone(s, 'answered');
  } else if (s.phase === 'reveal') {
    const r = s.reveal;
    show('h-tr-' + s.round, `${info}
      <div class="card question" style="margin-top:34px"><span class="cat">${esc(r.cat)}</span>${esc(r.q)}</div>
      <div class="topts">${r.opts.map((o, i) => `
        <div class="topt ${i === r.c ? 'correct' : 'wrong'}" style="--c:${TV_COLORS[i]}"><span class="shape">${TV_SHAPES[i]}</span>${esc(o)}
          <div class="votrow picks">${r.picks[i].map((p, k) => `<span style="--d:.6s;--k:${k}">${av(p, 'xs')}</span>`).join('')}</div></div>`).join('')}</div>
      ${r.none.length ? `<p class="center small">😴 No answer: ${r.none.map((p) => esc(p.name)).join(', ')}</p>` : ''}
      ${tvRow(s, r)}
      ${r.outNow.length ? `<div class="elim">💀 ELIMINATED: ${r.outNow.map((id) => esc(s.players.find((p) => p.id === id).name)).join(', ')}</div>` : ''}
      <div class="center"><button id="next" class="btn ghost" style="margin-top:16px">Next</button></div>${footer}`, () => {
      MUSIC.set('off'); $('#next').onclick = () => doAdvance(S); wireLeave();
      const right = r.picks[r.c].length;
      later(() => (right ? SFX.ding() : SFX.buzz()), 400);
      if (r.lost.length) later(() => (r.outNow.length ? (SFX.bonk(), SFX.sad()) : SFX.oops()), 1200);
      if (r.outNow.length) later(() => { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 700); }, 1300);
      later(() => MUSIC.set('party'), 5000);
    });
  } else if (s.phase === 'final') {
    const byId = Object.fromEntries(s.players.map((p) => [p.id, p]));
    const sorted = s.ranking.map((id) => byId[id]);
    show('h-tf', `
      <div class="center">
        <div class="label">Last one standing…</div>
        <div class="winner">🏆 ${esc(sorted[0].name)}!</div>
        ${podium(sorted, (p) => (p.out ? `${p.correct} ✓` : `${'❤️'.repeat(p.lives)}`))}
        <div style="max-width:720px;margin:14px auto">${sorted.slice(3).map((p, i) => `<div class="card row"><div class="ans">${i + 4}. ${esc(p.name)}</div><div class="pts">${p.correct} ✓</div></div>`).join('')}</div>
        <button id="again" class="btn cyan" style="margin-top:20px">Play again</button>
      </div>`, () => { $('#again').onclick = () => home(); MUSIC.set('party'); SFX.fanfare(); SFX.cheer(); confetti(); later(confetti, 2500); });
  }
}

function tvPlayer(s) {
  const me = s.me, mine = s.players.find((p) => p.id === me.id), head = meHead(s);
  const heartsLine = `<div class="center" style="font-size:1.8rem">${tvHearts(mine, s.lives0)}</div>`;
  if (s.phase === 'question') {
    const q = s.q;
    show(`p-tq-${s.round}-${me.answer}-${me.out}`, `${head}${heartsLine}
      <div class="topbar"><span class="pill">Q${s.round}</span>${ring(false)}</div>
      ${me.out
        ? `<div class="card wait" style="margin-top:20px"><div class="label" style="color:var(--pink)">💀 You're out!</div><p class="small2">Watch the big screen and cheer for the survivors ${dots}</p></div>`
        : me.answer !== null && me.answer !== undefined
          ? `<div class="card wait" style="margin-top:20px"><div class="label" style="color:var(--pink)">Locked in ✓</div><div class="big" style="margin:8px 0"><span class="shape" style="color:${TV_COLORS[me.answer]}">${TV_SHAPES[me.answer]}</span> ${esc(q.opts[me.answer])}</div><p class="small2">Waiting for the others ${dots}</p></div>`
          : `<div class="card question" style="margin-top:26px;font-size:1.25rem;padding:20px 14px 14px"><span class="cat">${esc(q.cat)}</span>${esc(q.text)}</div>
             <div class="tbtns">${q.opts.map((o, i) => `<button class="tbtn" style="--c:${TV_COLORS[i]}" data-i="${i}"><span class="shape">${TV_SHAPES[i]}</span>${esc(o)}</button>`).join('')}</div>`}
      ${footer}`, () => {
      wireLeave();
      document.querySelectorAll('.tbtn').forEach((b) => (b.onclick = async () => {
        document.querySelectorAll('.tbtn').forEach((x) => (x.disabled = true));
        if (navigator.vibrate) navigator.vibrate(30);
        const r = await api('act', { type: 'answer', code: sess.code, playerId: sess.playerId, token: sess.token, choice: +b.dataset.i });
        if (r.error) alert(r.error);
        poll();
      }));
    });
  } else if (s.phase === 'reveal') {
    const r = s.reveal, picked = me.answer, right = picked === r.c, wasAlive = r.picks.flat().concat(r.none).some((p) => p.id === me.id);
    show(`p-tr-${s.round}`, `${head}${heartsLine}
      <div class="center" style="margin-top:14px">
        ${!wasAlive ? `<div class="outcome meh"><span class="e">👻</span>You're watching from the other side</div>`
          : right ? `<div class="outcome win"><span class="e">✅</span>Correct!</div>`
          : `<div class="outcome lose"><span class="e">${mine.out ? '💀' : '💔'}</span>${picked === null || picked === undefined ? 'Too slow!' : 'Wrong!'} ${mine.out ? "You're out!" : '-1 heart'}</div>`}
        <p class="small">Answer: <b style="color:var(--yellow)">${esc(r.opts[r.c])}</b></p>
        <p class="small">${r.left} player${r.left === 1 ? '' : 's'} still standing</p>
      </div>${footer}`, () => { wireLeave(); if (navigator.vibrate && wasAlive && !right) navigator.vibrate([80, 40, 80]); });
  } else if (s.phase === 'final') {
    const place = s.ranking.indexOf(me.id) + 1;
    show('p-tf', `${head}
      <div class="center" style="margin-top:20px">
        <div class="label">${place === 1 ? 'Last one standing' : 'Final place'}</div>
        <div class="bignum">${place === 1 ? '🏆' : '#' + place}</div>
        <div class="winner" style="font-size:2rem">${place === 1 ? 'YOU SURVIVED!' : `${mine.correct} correct answers`}</div>
        <button id="again" class="btn cyan" style="margin-top:20px">Back to start</button>
      </div>`, () => { $('#again').onclick = () => home(); if (place === 1) confetti(); });
  }
}

GAMES.trivia = {
  id: 'trivia', name: 'Last One Standing', emoji: '💀', color: '#ff8a00', min: 2, max: 40,
  tag: 'Trivia where a wrong answer costs a heart.',
  how: [
    ['1 · Answer', 'Pick the right answer before the timer runs out. Questions get harder.'],
    ['2 · Survive', 'Wrong or too slow? You lose a heart. No hearts left and you are out.'],
    ['3 · Win', 'Be the last player standing. Most correct answers breaks ties.'],
  ],
  startLabel: 'Start the showdown!',
  host: tvHost,
  player: tvPlayer,
  lobbyKey: () => String(tvLives),
  lobbyHtml: () => `
    <div class="label" style="margin-top:12px">Hearts each</div>
    <div class="rounds">${[1, 2, 3, 5].map((n) => `<button class="rchip ${tvLives === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>`,
  wireLobby() { document.querySelectorAll('.rchip').forEach((b) => (b.onclick = () => { tvLives = +b.dataset.n; SFX.pop(); lastKey = ''; renderHost(S); })); },
  opts: () => ({ lives: tvLives }),
  auto(s, over) {
    if (s.phase === 'question') return over || s.players.filter((p) => !p.out).every((p) => p.answered);
    if (s.phase === 'reveal') return over;
    return false;
  },
};
