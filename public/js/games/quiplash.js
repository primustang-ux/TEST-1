// Game: Quip Clash (client). Write funny answers, win head-to-head duels, survive the Last Lash.
let qpRounds = 3;
const qpAB = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

function qpHost(s) {
  const info = topbar(`<span class="pill">Round ${s.round} / ${s.totalRounds}</span>${s.lash ? '<span class="pill dbl">⚡ LAST LASH · x3</span>' : ''}`, s);
  if (s.phase === 'writing') {
    show('h-qw-' + s.round, `${info}
      <div class="center" style="margin-top:30px">
        <div class="bigmsg">${s.lash ? 'LAST LASH! One prompt, everyone answers, everyone votes.' : 'Everyone has 2 prompts. Write your funniest answers on your phone!'}</div>
        ${ring(true)}
        <div class="status">Get quipping! ✍️</div>
        <div class="avrow">${s.players.map((p) => `<span class="${p.audience ? 'authorav' : ''}">${av(p, avSize(s.players.length))}</span>`).join('')}</div>
        <button id="skip" class="btn ghost">Skip to voting</button>
      </div>${footer}`, () => { MUSIC.set('think'); SFX.whoosh(); $('#skip').onclick = () => doAdvance(S); wireLeave(); });
    markDone(s, 'answered');
  } else if (s.phase === 'voting') {
    const m = s.match;
    show(`h-qv-${s.round}-${m.mi}`, `${info}
      <div class="card question" style="margin-top:34px"><span class="cat">${s.lash ? 'Everyone answered' : `Duel ${m.mi + 1} of ${m.n}`}</span>${esc(m.prompt)}</div>
      ${s.lash
        ? `<div class="choices">${m.choices.map((c, i) => `<div class="choice" style="--c:${col(i + 1)};animation-delay:${i * .1}s"><div class="letter">${qpAB[i]}</div>${esc(c.text)}</div>`).join('')}</div>`
        : `<div class="duel">${m.choices.map((c, i) => `<div class="card qans" style="--c:${col(i === 0 ? 1 : 0)};animation-delay:${i * .15}s"><div class="letter">${qpAB[i]}</div><div>${esc(c.text)}</div></div>`).join('<div class="vs">VS</div>')}</div>`}
      <div class="center" style="margin-top:14px">
        ${ring(false)}
        <div class="status">Vote for the <b>funniest</b> on your phone!</div>
        <div class="avrow">${s.players.map((p) => `<span class="${p.author ? 'authorav' : ''}">${av(p, avSize(s.players.length, 'sm'))}</span>`).join('')}</div>
        <button id="skip" class="btn ghost">Skip to results</button>
      </div>${footer}`, () => { MUSIC.set('vote'); SFX.whoosh(); $('#skip').onclick = () => doAdvance(S); wireLeave(); });
    markDone(s, 'voted');
  } else if (s.phase === 'reveal') {
    const r = s.reveal;
    const bubbles = (e, d) => e.voters.length ? `<div class="votrow">${e.voters.map((v, k) => `<span style="--d:${d}s;--k:${k}">${av(v, 'sm')}</span>`).join('')}</div>` : '';
    show(`h-qr-${s.round}-${r.mi}`, `${info}
      <div class="center label" style="margin:22px 0 4px">${esc(r.prompt)}</div>
      ${r.lash
        ? r.entries.map((e, i) => `
          <div class="card rv ${e.win ? 'win' : ''}" style="--d:${.3 + i * .9}s">
            ${av(e, 'lg')}
            <div class="main"><div class="text">${esc(e.text)}</div><div class="by">${esc(e.name)}</div></div>
            <div class="side">${bubbles(e, .3 + i * .9)}<span class="pts">${e.votes} vote${e.votes === 1 ? '' : 's'} · +${e.pts}</span></div>
          </div>`).join('')
        : `<div class="duel rev">${r.entries.map((e, i) => `
          <div class="card qres ${e.win ? 'win' : ''}">
            <div class="qtxt">${esc(e.text)}</div>
            <div class="later qwho" style="--d:1.3s">${av(e, 'lg')}<b>${esc(e.name)}</b></div>
            <div class="later" style="--d:1.6s">${bubbles(e, 1.6)}<div class="pts big">${e.votes} vote${e.votes === 1 ? '' : 's'} · +${e.pts}</div></div>
          </div>`).join('<div class="vs">VS</div>')}</div>
          ${r.quiplash ? `<div class="qbanner">QUIPLASH!</div>` : ''}`}
      <div class="center"><button id="next" class="btn ghost" style="margin-top:20px">Next</button></div>${footer}`, () => {
      $('#next').onclick = () => doAdvance(S); wireLeave();
      MUSIC.set('off');
      if (r.lash) { r.entries.forEach((e, i) => later(() => (e.votes ? SFX.pop() : SFX.bonk()), (.3 + i * .9) * 1000)); later(() => { SFX.ding(); SFX.cheer(); confetti(40); }, (.3 + r.entries.length * .9) * 1000); }
      else {
        later(() => SFX.drum(), 100); later(() => SFX.boing(), 1300);
        later(() => { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 700); r.entries.some((e) => e.win) ? (SFX.ding(), SFX.cheer()) : SFX.honk(); }, 2300);
        if (r.quiplash) later(() => { SFX.fanfare(); confetti(80); }, 2800);
      }
      later(() => MUSIC.set('party'), 6500);
    });
  } else if (s.phase === 'scores') {
    show('h-qs-' + s.round, `${info}
      <div class="center"><h2 style="margin-top:30px">Scoreboard</h2></div>${board(s.players)}
      <div class="center"><button id="next" class="btn pink">${s.round < s.totalRounds ? (s.round + 1 === s.totalRounds ? 'Last Lash!' : 'Next round') : 'Final results'}</button></div>${footer}`,
      () => { MUSIC.set('party'); $('#next').onclick = () => doAdvance(S); wireLeave(); });
  } else if (s.phase === 'final') {
    const sorted = [...s.players].sort((a, b) => b.score - a.score);
    show('h-qf', `
      <div class="center">
        <div class="label">The funniest person alive is…</div>
        <div class="winner">🏆 ${esc(sorted[0].name)}!</div>
        ${podium(sorted)}
        ${sorted.length > 3 ? `<div style="max-width:700px;margin:10px auto">${board(sorted.slice(3))}</div>` : ''}
        <button id="again" class="btn cyan" style="margin-top:20px">Play again</button>
      </div>`, () => { $('#again').onclick = () => home(); MUSIC.set('party'); SFX.fanfare(); SFX.cheer(); confetti(); later(confetti, 2500); });
  }
}

function qpPlayer(s) {
  const me = s.me, head = meHead(s), rank = rankOf(s);
  const pills = `<div style="display:flex;gap:8px;flex-wrap:wrap"><span class="pill">R${s.round}/${s.totalRounds}</span>${s.lash ? '<span class="pill dbl">⚡ LAST LASH</span>' : ''}</div>`;
  if (s.phase === 'writing') {
    const tasks = me.tasks || [];
    show('p-qw-' + s.round, `${head}
      <div class="topbar">${pills}${ring(false)}</div>
      ${tasks.map((t, i) => `
        <div class="card taskcard" data-mi="${t.mi}">
          <div class="label" style="color:var(--pink)">${s.lash ? 'Everyone answers this' : `Prompt ${i + 1} of ${tasks.length}`}</div>
          <div class="qprompt">${esc(t.prompt)}</div>
          <textarea maxlength="60" placeholder="Your funniest answer…" autocomplete="off">${esc(t.text)}</textarea>
          <div class="counter small2">0 / 60</div>
          <div class="err" style="color:#c2185b"></div>
          <button class="btn pink block send">${t.text ? 'Sent ✓' : 'Send it!'}</button>
        </div>`).join('') || `<div class="card wait"><div class="label" style="color:var(--pink)">🎟️ You&rsquo;re in the audience!</div><p class="small2">You are not dueling this round. Watch the big screen and vote on the duels ${dots}</p></div>`}
      ${footer}`, () => {
      wireLeave();
      document.querySelectorAll('.taskcard').forEach((c) => {
        const ta = c.querySelector('textarea'), cnt = c.querySelector('.counter'), btn = c.querySelector('.send'), err = c.querySelector('.err');
        cnt.textContent = ta.value.length + ' / 60';
        ta.oninput = () => { cnt.textContent = ta.value.length + ' / 60'; btn.textContent = 'Send it!'; };
        btn.onclick = async () => {
          const t = ta.value.trim(); if (!t) return;
          btn.disabled = true;
          const r = await api('act', { type: 'answer', code: sess.code, playerId: sess.playerId, token: sess.token, mi: +c.dataset.mi, text: t });
          btn.disabled = false;
          if (r.error) { err.textContent = r.error; return; }
          err.textContent = ''; btn.textContent = 'Sent ✓'; if (navigator.vibrate) navigator.vibrate(30);
          poll();
        };
      });
    });
  } else if (s.phase === 'voting') {
    const m = s.match, mine = m.choices.some((c) => c.mine);
    show(`p-qv-${s.round}-${m.mi}-${me.voted}`, `${head}
      <div class="topbar">${pills}${ring(false)}</div>
      <div class="card question" style="margin-top:30px;font-size:1.2rem;padding:22px 14px 14px"><span class="cat">${s.lash ? 'Vote!' : `Duel ${m.mi + 1}/${m.n}`}</span>${esc(m.prompt)}</div>
      ${mine && !s.lash ? `<div class="card wait"><div class="label" style="color:var(--pink)">This duel is yours!</div><p class="small2">Keep a straight face while the others vote ${dots}</p></div>`
        : me.voted ? `<div class="card wait"><div class="label" style="color:var(--pink)">Vote locked in ✓</div><p class="small2">Waiting for the others ${dots}</p></div>`
        : `<p class="small center" style="margin:20px 0 0">Which is <b style="color:var(--yellow)">funnier</b>?</p>
           <div>${m.choices.filter((c) => !c.mine).map((c) => `<button class="choice" style="--c:${col(c.i + 1)}" data-i="${c.i}"><div class="letter">${qpAB[c.i]}</div>${esc(c.text)}</button>`).join('')}</div>`}
      ${footer}`, () => {
      wireLeave();
      document.querySelectorAll('button.choice').forEach((b) => (b.onclick = async () => {
        document.querySelectorAll('button.choice').forEach((x) => (x.disabled = true));
        if (navigator.vibrate) navigator.vibrate(30);
        const r = await api('act', { type: 'vote', code: sess.code, playerId: sess.playerId, token: sess.token, choice: b.dataset.i });
        if (r.error) alert(r.error);
        poll();
      }));
    });
  } else if (s.phase === 'reveal') {
    const r = s.reveal, mineE = r.entries.find((e) => e.id === me.id), win = r.entries.find((e) => e.win);
    show(`p-qr-${s.round}-${r.mi}`, `${head}
      <div class="center" style="margin-top:14px">
        ${mineE
          ? `<div class="outcome ${mineE.win ? 'win' : mineE.votes ? 'meh' : 'lose'}"><span class="e">${mineE.win ? '😎' : '😬'}</span>${mineE.votes} vote${mineE.votes === 1 ? '' : 's'} for "${esc(mineE.text)}"</div>
             <div class="label" style="margin-top:14px">Points</div><div class="bignum" style="font-size:4.5rem">+${mineE.pts}</div>
             ${r.quiplash === me.id ? '<div class="qbanner sm">QUIPLASH!</div>' : ''}`
          : `<div class="label">Winner</div><div class="winner" style="font-size:1.8rem">${win ? esc(win.name) : 'Nobody!'}</div><p class="small">"${win ? esc(win.text) : ''}"</p>`}
        <p class="small">Eyes on the big screen!</p>
      </div>${footer}`, wireLeave);
  } else if (s.phase === 'scores') {
    show(`p-qs-${s.round}-${rank}`, `${head}
      <div class="center" style="margin-top:20px"><div class="label">You are</div><div class="bignum">#${rank}</div><p class="small">of ${s.players.length} players</p></div>${footer}`, wireLeave);
  } else if (s.phase === 'final') {
    show('p-qf', `${head}
      <div class="center" style="margin-top:20px">
        <div class="label">${rank === 1 ? 'Funniest alive' : 'Final place'}</div>
        <div class="bignum">${rank === 1 ? '🏆' : '#' + rank}</div>
        <div class="winner" style="font-size:2rem">${rank === 1 ? 'YOU WON!' : esc(s.players.find((p) => p.id === me.id).score + ' points')}</div>
        <button id="again" class="btn cyan" style="margin-top:20px">Back to start</button>
      </div>`, () => { $('#again').onclick = () => home(); if (rank === 1) confetti(); });
  }
}

GAMES.quiplash = {
  id: 'quiplash', name: 'Quip Clash', emoji: '😂', color: '#00c2ff', min: 3, max: 40,
  tag: 'Write the funniest answer. Win the duel.',
  how: [
    ['1 · Quip', 'Everyone gets 2 prompts. Write your funniest answer to each.'],
    ['2 · Duel', 'Two answers face off. Everyone else votes on the funniest.'],
    ['3 · Last Lash', 'The final round: everyone answers one prompt for triple points.'],
  ],
  startLabel: "Let's quip!",
  host: qpHost,
  player: qpPlayer,
  lobbyKey: () => String(qpRounds),
  lobbyHtml: () => `
    <div class="label" style="margin-top:12px">Rounds</div>
    <div class="rounds">${[3, 5].map((n) => `<button class="rchip wide ${qpRounds === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>`,
  wireLobby() { document.querySelectorAll('.rchip').forEach((b) => (b.onclick = () => { qpRounds = +b.dataset.n; SFX.pop(); lastKey = ''; renderHost(S); })); },
  opts: () => ({ rounds: qpRounds }),
  auto(s, over) {
    if (s.phase === 'writing') return over || s.players.every((p) => p.answered);
    if (s.phase === 'voting') return over || s.players.filter((p) => !p.author).every((p) => p.voted);
    if (s.phase === 'reveal') return over;
    return false;
  },
};
