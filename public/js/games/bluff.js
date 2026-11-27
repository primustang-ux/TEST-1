// Game: Total Bluff (client). Host screen + phone screen renderers and the custom-question editor.
let rounds = 5; // chosen in the lobby
const roundPill = (s) => `<span class="pill">Round ${s.round} / ${s.totalRounds}</span>${s.round === s.totalRounds ? '<span class="pill dbl">⚡ Double points</span>' : ''}`;
const qcard = (s, fill) => `<div class="card question" style="margin-top:34px"><span class="cat">${esc(s.cat || 'Fact')}</span>${qhtml(s.prompt, fill)}</div>`;

// ---------------- HOST (big screen) ----------------
function bluffHost(s) {
  const info = `<div class="topbar"><div style="display:flex;gap:10px;flex-wrap:wrap">${roundPill(s)}</div><span class="pill">${esc(sess.code)}</span></div>`;
  if (s.phase === 'answering') {
    show('h-ans-' + s.round, `${info}
      ${qcard(s)}
      <div class="center" style="margin-top:34px">
        ${ring(true)}
        <div class="status">Write your best <b>LIE</b> on your phone! 🤥</div>
        <div class="avrow">${s.players.map((p) => av(p, avSize(s.players.length))).join('')}</div>
        <button id="skip" class="btn ghost">Skip to voting</button>
      </div>${footer}`, () => { MUSIC.set('think'); SFX.whoosh(); $('#skip').onclick = () => doAdvance(S); wireLeave(); });
    markDone(s, 'answered');
  } else if (s.phase === 'voting') {
    show('h-vote-' + s.round, `${info}
      ${qcard(s)}
      <div class="choices">${s.choices.map((c, i) => `<div class="choice" style="--c:${col(i + 1)};animation-delay:${i * .12}s"><div class="letter">${'ABCDEFGHIJKL'[i]}</div>${esc(c.text)}</div>`).join('')}</div>
      <div class="center" style="margin-top:20px">
        ${ring(false)}
        <div class="status">Which one is the <b>TRUTH</b>? Vote on your phone!</div>
        <div class="avrow">${s.players.map((p) => av(p, avSize(s.players.length, 'sm'))).join('')}</div>
        <button id="skip" class="btn ghost">Skip to results</button>
      </div>${footer}`, () => { MUSIC.set('vote'); SFX.whoosh(); $('#skip').onclick = () => doAdvance(S); wireLeave(); });
    markDone(s, 'voted');
  } else if (s.phase === 'results') {
    const t = s.tally, lies = t.entries.filter((e) => !e.truth), truth = t.entries.find((e) => e.truth);
    const STEP = 1.5, base = 0.5 + lies.length * STEP + 1.5, foundIt = truth.voters.length > 0;
    const voters = (e, d) => e.voters.length
      ? `<div class="vot">${e.voters.map((v, k) => `<span style="--d:${d}s;--k:${k}">${av(v, 'sm')}</span>`).join('')}</div>` : '';
    show('h-res-' + s.round, `${info}
      ${qcard(s, truth.text)}
      ${lies.map((e, i) => { const d = 0.5 + i * STEP, pts = e.voters.length * 500 * t.mult; return `
        <div class="card rv" style="--d:${d}s">
          <span class="stamp lie" style="--d:${d}s">LIE</span>
          <div class="main"><div class="text">${esc(e.text)}</div>
            <div class="by">written by ${e.authors.map((a) => `${av(a, 'xs')} ${esc(a.name)}`).join(' &amp; ') || '—'}</div></div>
          <div class="side">${voters(e, d)}
            ${e.voters.length ? `<span class="pts">FOOLED ${e.voters.length} · +${pts}</span>` : '<span class="nobody">Nobody fell for it 😬</span>'}</div>
        </div>`; }).join('')}
      <div class="card rv truthcard" style="--d:${base}s">
        <span class="stamp truth" style="--d:${base}s">THE TRUTH</span>
        <div class="main"><div class="text">${esc(truth.text)}</div></div>
        <div class="side">${voters(truth, base)}
          ${foundIt ? `<span class="pts">+${1000 * t.mult} each${t.mult > 1 ? ' ⚡' : ''}</span>` : '<span class="nobody">Nobody found it! 🙈</span>'}</div>
      </div>
      <div class="later" style="--d:${base + 1.8}s">
        <h2 style="margin-top:34px">Scoreboard</h2>${board(s.players, base + 1.9, t.gains)}
        <div class="center"><button id="next" class="btn pink">${s.round < s.totalRounds ? 'Next round' : 'Final results'}</button></div>
      </div>${footer}`, () => {
      $('#next').onclick = () => doAdvance(S); wireLeave();
      MUSIC.set('off'); // let the reveal sound effects shine
      lies.forEach((e, i) => { const d = (0.5 + i * STEP) * 1000; later(() => SFX.whoosh(), d); later(() => (e.voters.length ? SFX.honk() : SFX.bonk()), d + 450); });
      later(() => SFX.drum(), (base - 1.2) * 1000);
      later(() => {
        document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 700);
        if (foundIt) { SFX.ding(); SFX.cheer(); confetti(50); } else SFX.sad();
      }, base * 1000 + 150);
      later(() => MUSIC.set('party'), (base + 3.2) * 1000);
    });
  } else if (s.phase === 'final') {
    const sorted = [...s.players].sort((a, b) => b.score - a.score), top = sorted[0];
    const order = [sorted[1], sorted[0], sorted[2]].filter(Boolean);
    const heights = { 0: 190, 1: 130, 2: 90 };
    const liar = [...s.players].sort((a, b) => b.fooled - a.fooled)[0];
    const finder = [...s.players].sort((a, b) => b.found - a.found)[0];
    const awards = [
      liar && liar.fooled > 0 ? `<div class="card award" style="animation-delay:1.6s">${av(liar, 'lg')}<div><div class="t">😈 MASTER LIAR</div><div class="n">${esc(liar.name)}</div><div class="d">fooled ${plural(liar.fooled, 'player')} in total</div></div></div>` : '',
      finder && finder.found > 0 ? `<div class="card award" style="animation-delay:2s">${av(finder, 'lg')}<div><div class="t">🎯 HUMAN LIE DETECTOR</div><div class="n">${esc(finder.name)}</div><div class="d">found the truth ${plural(finder.found, 'time')}</div></div></div>` : '',
    ].join('');
    show('h-final', `
      <div class="center">
        <div class="label">And the best bluffer is…</div>
        <div class="winner">🏆 ${esc(top ? top.name : '')}!</div>
        <div class="podium">${order.map((p) => { const rank = sorted.indexOf(p);
          return `<div class="step" style="animation-delay:${(2 - rank) * .4}s">${av(p, rank === 0 ? 'xl' : 'lg')}<div class="nm">${esc(p.name)}</div>
            <div class="blk" style="--c:${col(p.av)};height:${heights[rank]}px"><b>${['🥇','🥈','🥉'][rank]}</b><small>${p.score}</small></div></div>`; }).join('')}</div>
        <div class="awards">${awards}</div>
        ${sorted.length > 3 ? `<div style="max-width:700px;margin:10px auto">${board(sorted.slice(3))}</div>` : ''}
        <button id="again" class="btn cyan" style="margin-top:20px">Play again</button>
      </div>`, () => { $('#again').onclick = () => home(); MUSIC.set('party'); SFX.fanfare(); SFX.cheer(); confetti(); later(confetti, 2500); });
  }
}

// ---------------- HOST: write your own questions ----------------
let customQ = (() => { try { return JSON.parse(localStorage.getItem('pg_q') || '[]'); } catch (e) { return []; } })();
const saveQ = () => { try { localStorage.setItem('pg_q', JSON.stringify(customQ)); } catch (e) {} };
async function pushQ() {
  if (!sess || sess.role !== 'host') return;
  const r = await api('setq', { code: sess.code, hostKey: sess.hostKey, questions: customQ });
  if (r.error) alert(r.error);
}
function closeQ() { const m = $('#qmodal'); if (m) m.remove(); }
function openQ() {
  if ($('#qmodal')) return;
  const m = document.createElement('div');
  m.id = 'qmodal'; m.className = 'qmodal';
  m.innerHTML = `<div class="qbox card">
      <div class="label" style="color:var(--pink)">✏️ Your own questions</div>
      <p class="qhelp">Write a fact about your group (or anything!) with a blank <b>____</b> where the answer goes. Your questions are asked first, then random built-in ones. They're saved in this browser for next time.</p>
      <textarea id="qq" maxlength="160" placeholder="Our cat Mochi is secretly afraid of ____."></textarea>
      <button class="btn ghost dark" id="qblank" type="button">insert blank ____</button>
      <input id="qa" maxlength="40" placeholder="The real answer (e.g. cucumbers)" autocomplete="off">
      <input id="qalt" maxlength="100" placeholder="Also counts as the truth (optional, comma separated)" autocomplete="off">
      <div id="qerr" class="err" style="color:#c2185b"></div>
      <button class="btn pink sm" id="qadd">Add question</button>
      <div id="qlist"></div>
      <button class="btn sm" id="qdone">Done</button>
    </div>`;
  document.body.appendChild(m);
  const list = () => {
    $('#qlist').innerHTML = customQ.length
      ? customQ.map((x, i) => `<div class="qitem"><div><b>${esc(x.q)}</b><br><span>→ ${esc(x.a)}${x.alts && x.alts.length ? ` (also: ${esc(x.alts.join(', '))})` : ''}</span></div><button data-i="${i}" title="Remove">✕</button></div>`).join('')
      : '<p class="qhelp">No questions yet.</p>';
    document.querySelectorAll('#qlist button').forEach((b) => (b.onclick = () => { customQ.splice(+b.dataset.i, 1); saveQ(); list(); lastKey = ''; if (S) renderHost(S); }));
  };
  list();
  $('#qblank').onclick = () => {
    const t = $('#qq'), p = t.selectionStart == null ? t.value.length : t.selectionStart;
    t.value = t.value.slice(0, p) + '____' + t.value.slice(t.selectionEnd == null ? p : t.selectionEnd); t.focus();
  };
  $('#qadd').onclick = () => {
    const q = $('#qq').value.replace(/\s+/g, ' ').trim(), a = $('#qa').value.replace(/\s+/g, ' ').trim();
    const alts = $('#qalt').value.split(',').map((x) => x.trim()).filter(Boolean);
    const err = (t) => ($('#qerr').textContent = t);
    if (q.length < 8) return err('Write a longer question.');
    if (!a) return err('Add the real answer.');
    if (!/_{3,}/.test(q)) return err('Put a blank ____ in your question (use the insert button).');
    if (customQ.length >= 20) return err('That\'s the maximum (20).');
    customQ.push({ q, a, alts }); saveQ(); err('');
    $('#qq').value = ''; $('#qa').value = ''; $('#qalt').value = '';
    list(); SFX.pop(); lastKey = ''; if (S) renderHost(S);
  };
  $('#qdone').onclick = closeQ;
  $('#qq').focus();
}

// ---------------- PLAYER (phone) ----------------
function outcomes(s, me) {
  const t = s.tally, out = [];
  const picked = t.entries.find((e) => e.voters.some((v) => v.id === me.id));
  if (!picked) out.push(['meh', '😴', "You didn't vote"]);
  else if (picked.truth) out.push(['win', '🎯', 'You found the truth!']);
  else out.push(['lose', '🤡', `You fell for ${picked.authors.map((a) => a.name).join(' & ')}'s lie`]);
  const mine = t.entries.find((e) => !e.truth && e.authors.some((a) => a.id === me.id));
  if (mine) out.push(mine.voters.length ? ['win', '😈', `Your lie fooled ${plural(mine.voters.length, 'player')}!`] : ['meh', '😬', 'Your lie fooled nobody']);
  return out;
}

function bluffPlayer(s) {
  const me = s.me;
  if (!me) return home('You were removed from that game.');
  const mine = s.players.find((p) => p.id === me.id);
  const head = `<div class="me">${av(mine, 'sm')}<b>${esc(mine.name)}</b><span class="sc">${mine.score}</span></div>`;
  const rank = [...s.players].sort((a, b) => b.score - a.score).findIndex((p) => p.id === me.id) + 1;
  const pills = `<div style="display:flex;gap:8px;flex-wrap:wrap"><span class="pill">R${s.round}/${s.totalRounds}</span>${s.round === s.totalRounds ? '<span class="pill dbl">⚡ x2</span>' : ''}</div>`;
  if (s.phase === 'answering') {
    show(`p-ans-${s.round}-${me.answered}`, `${head}
      <div class="topbar">${pills}${ring(false)}</div>
      <div class="card question" style="margin-top:30px;font-size:1.45rem;padding:24px 16px 16px"><span class="cat">${esc(s.cat)}</span>${qhtml(s.prompt)}</div>
      ${me.answered
        ? `<div class="card wait" style="margin-top:26px"><div class="label" style="color:var(--pink)">Your lie is in ✓</div><div class="big" style="margin:8px 0">${esc(me.myAnswer)}</div><div class="small" style="color:#6a4f8c">Waiting for the others ${dots}</div></div>`
        : `<p class="small center" style="margin:22px 0 0">Make it sound <b style="color:var(--yellow)">believable</b>. 🤫</p>
           <textarea id="txt" maxlength="40" placeholder="Your fake answer…" autocomplete="off"></textarea>
           <div class="counter" id="cnt">0 / 40</div>
           <div id="err" class="err"></div>
           <button id="send" class="btn pink block">Submit my lie</button>`}
      ${footer}`, () => {
      wireLeave();
      const b = $('#send'); if (!b) return;
      $('#txt').oninput = (e) => ($('#cnt').textContent = e.target.value.length + ' / 40');
      b.onclick = async () => {
        const t = $('#txt').value.trim(); if (!t) return;
        b.disabled = true;
        const r = await api('answer', { code: sess.code, playerId: sess.playerId, token: sess.token, text: t });
        if (r.error) {
          const e = $('#err'); e.textContent = r.error; e.classList.remove('shakeit'); void e.offsetWidth; e.classList.add('shakeit');
          if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
          b.disabled = false; return;
        }
        if (navigator.vibrate) navigator.vibrate(30);
        poll();
      };
    });
  } else if (s.phase === 'voting') {
    show(`p-vote-${s.round}-${me.voted}`, `${head}
      <div class="topbar">${pills}${ring(false)}</div>
      <div class="card question" style="margin-top:30px;font-size:1.2rem;padding:22px 14px 14px"><span class="cat">${esc(s.cat)}</span>${qhtml(s.prompt)}</div>
      ${me.voted
        ? `<div class="card wait" style="margin-top:26px"><div class="label" style="color:var(--pink)">Vote locked in ✓</div><div class="small" style="color:#6a4f8c;margin-top:8px">Waiting for the others ${dots}</div></div>`
        : `${me.dropped ? `<p class="small center" style="margin:14px 0 0">😅 Your lie wasn't picked this round (too many liars!) but you still get to vote.</p>` : ''}<p class="small center" style="margin:20px 0 0">Which one is the <b style="color:var(--yellow)">TRUTH</b>?</p>
           <div>${s.choices.filter((c) => !c.mine).map((c) => `<button class="choice" style="--c:${col(c.i + 1)}" data-i="${c.i}"><div class="letter">${'ABCDEFGHIJKL'[c.i]}</div>${esc(c.text)}</button>`).join('')}</div>`}
      ${footer}`, () => {
      wireLeave();
      document.querySelectorAll('button.choice').forEach((b) => (b.onclick = async () => {
        document.querySelectorAll('button.choice').forEach((x) => (x.disabled = true));
        if (navigator.vibrate) navigator.vibrate(30);
        const r = await api('vote', { code: sess.code, playerId: sess.playerId, token: sess.token, choice: b.dataset.i });
        if (r.error) alert(r.error);
        poll();
      }));
    });
  } else if (s.phase === 'results') {
    const gain = s.tally.gains[me.id] || 0;
    show(`p-res-${s.round}-${mine.score}`, `${head}
      <div class="center" style="margin-top:10px">
        ${outcomes(s, me).map(([k, e, t]) => `<div class="outcome ${k}"><span class="e">${e}</span>${esc(t)}</div>`).join('')}
        <div class="label" style="margin-top:22px">This round</div><div class="bignum" style="font-size:4.5rem">+${gain}</div>
        <div class="pill" style="display:inline-block;margin:16px 0">#${rank} of ${s.players.length} · ${mine.score} pts</div>
        <p class="small">Eyes on the big screen!</p>
      </div>${footer}`, () => { wireLeave(); if (navigator.vibrate && gain) navigator.vibrate([40, 30, 40]); });
  } else if (s.phase === 'final') {
    show('p-final', `${head}
      <div class="center" style="margin-top:20px">
        <div class="label">${rank === 1 ? 'Champion bluffer' : 'Final place'}</div>
        <div class="bignum">${rank === 1 ? '🏆' : '#' + rank}</div>
        <div class="winner" style="font-size:2rem">${rank === 1 ? 'YOU WON!' : esc(mine.score + ' points')}</div>
        <p class="small">${mine.fooled ? `😈 You fooled ${plural(mine.fooled, 'player')}` : ''}${mine.fooled && mine.found ? ' · ' : ''}${mine.found ? `🎯 Found the truth ${plural(mine.found, 'time')}` : ''}</p>
        <button id="again" class="btn cyan" style="margin-top:20px">Back to start</button>
      </div>`, () => { $('#again').onclick = () => home(); if (rank === 1) confetti(); });
  }
}


GAMES.bluff = {
  id: 'bluff', name: 'Total Bluff', emoji: '🤥', color: '#ff3d81', min: 3, max: 40,
  tag: 'Invent the most believable lie. Find the real answer.',
  how: [
    ['1 · Lie', 'You get a real-fact question with a blank. Invent the most believable fake answer.'],
    ['2 · Guess', "Everyone picks which answer is the truth. Can't pick your own!"],
    ['3 · Score', '+1000 for the truth. +500 for each friend your lie fools.'],
  ],
  startLabel: "Let's bluff!",
  host: bluffHost,
  player: bluffPlayer,
  lobbyKey: () => `${rounds}-${customQ.length}`,
  lobbyHtml: () => `
    <div class="label" style="margin-top:12px">Rounds</div>
    <div class="rounds">${[3, 5, 7, 10].map((n) => `<button class="rchip ${rounds === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
    <button id="myq" class="btn cyan sm">✏️ My own questions (${customQ.length})</button><br>`,
  wireLobby() {
    $('#myq').onclick = openQ;
    document.querySelectorAll('.rchip').forEach((b) => (b.onclick = () => { rounds = +b.dataset.n; SFX.pop(); lastKey = ''; renderHost(S); }));
  },
  beforeStart: () => pushQ(),
  opts: () => ({ rounds }),
  auto(s, over) {
    if (s.phase === 'answering') return over || s.players.every((p) => p.answered);
    if (s.phase === 'voting') return over || s.players.every((p) => p.voted);
    return false;
  },
};
