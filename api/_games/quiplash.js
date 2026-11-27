// Game: Quip Clash (Quiplash-style). Everyone writes funny answers, the crowd votes in head-to-head duels.
// Rounds 1..N-1: every player gets 2 prompts, each prompt is a duel between two players' answers.
// Final round ("Last Lash"): everyone answers the same prompt and everyone votes.
const { pipe, K, bad, toObj, shuffle, clean, savePlayers, setPub } = require('../_lib');

const WRITE_SECS = 90, LASH_WRITE_SECS = 60, VOTE_SECS = 20, LASH_VOTE_SECS = 30, REVEAL_SECS = 8, LASH_REVEAL_SECS = 12;
const ROUND_OPTIONS = [3, 5];
const RING_MAX = 10;   // up to 10 players: everyone answers 2 prompts (every player is in 2 duels)
const DUELS_MAX = 10;  // more players: at most 10 duels per round, one prompt per duelist, rotating who gets picked
const LASH_MAX = 10;   // the Last Lash shows at most 10 answers on screen
const BONUS = 100; // "QUIPLASH!" bonus (x multiplier) for a unanimous duel win

const PROMPTS = [
  'A terrible name for a pet iguana',
  'What a ghost would complain about at work',
  'The worst thing to find in a hotel bed',
  'A rejected Pixar movie title',
  'Something you should never say to your boss',
  'The real reason the dinosaurs went extinct',
  'A bad name for a bakery',
  'What your dog says when you leave the house',
  'The worst superhero power',
  'A weird thing to bring on a first date',
  'The title of a very boring autobiography',
  'A terrible slogan for a dentist',
  "What's actually inside a Pop-Tart",
  'A bad time to start laughing',
  'The worst thing to yell on an airplane',
  'A rejected ice cream flavor',
  'What the Mona Lisa is really smiling about',
  'A new rule for the Olympics',
  'The least helpful sentence in an instruction manual',
  'What a seagull is thinking when it steals your fries',
  'A terrible place to take a nap',
  'The worst possible name for a new baby',
  'A really bad pizza topping',
  'Something a robot would say on its first day at work',
  'What your neighbor is definitely hiding in their garage',
  'A bad name for a heavy metal band',
  'The worst thing about living on Mars',
  'A very specific fear',
  "What Grandma's secret hobby is",
  'A terrible motivational poster',
  'What your cat does when you are not home',
  'An unhelpful thing to say during an emergency',
  'A weird food combination that is actually delicious',
  "The worst theme for a kid's birthday party",
  "What's really inside the Bermuda Triangle",
  'A terrible name for a perfume',
  'Something you would hear in a haunted house gift shop',
  'The worst lie to put on your resume',
  'What the squirrels are plotting',
  'A bad name for a retirement home',
  'An awkward thing to say to your barber',
  "A terrible tour guide's catchphrase",
  'A bad way to start a wedding toast',
  'What your search history says about you',
  'A rejected Olympic mascot',
  'The last thing a dragon wants to hear',
  'An excuse for not doing your homework (as an adult)',
  'A bad idea for a theme park ride',
  'What aliens would write in their review of Earth',
  'The worst thing to hear from your GPS',
  'A terrible name for a superhero sidekick',
];
const FALLBACKS = ['(forgot to answer 😴)', '(fell asleep)', '(no answer)', '(was distracted by a bird)'];

const QA = (c, r) => K.h(c, `qa:${r}`);
const QV = (c, r) => K.h(c, `qv:${r}`);
const mult = (qp, round, total) => (round === total ? 3 : Math.min(round, 2));

async function setupRound(ctx, round) {
  const { code, meta, players } = ctx;
  const qp = meta.qp;
  const lash = round === meta.totalRounds;
  const ids = Object.keys(players);
  const n = ids.length;
  const pool = () => {
    const free = PROMPTS.map((_, i) => i).filter((i) => !qp.used.includes(i));
    const idx = (free.length ? free : PROMPTS.map((_, i) => i))[Math.floor(Math.random() * (free.length || PROMPTS.length))];
    qp.used.push(idx);
    return PROMPTS[idx];
  };
  const duel = (a, b) => ({ prompt: pool(), au: [a, b], order: [], t: {} });
  if (lash) {
    qp.matches = [{ prompt: pool(), au: ids, order: [], t: {} }];
  } else if (n <= RING_MAX) {
    const pids = shuffle(ids);
    qp.matches = pids.map((p, i) => duel(p, pids[(i + 1) % n]));
  } else {
    // big group: a limited number of duels, picking players who have dueled the fewest times so far
    const d = Math.min(DUELS_MAX, Math.floor(n / 2));
    const sel = shuffle(shuffle(ids).sort((a, b) => ((players[a].pub || {}).duels || 0) - ((players[b].pub || {}).duels || 0)).slice(0, d * 2));
    qp.matches = Array.from({ length: d }, (_, i) => duel(sel[2 * i], sel[2 * i + 1]));
    sel.forEach((id) => setPub(players[id], { duels: ((players[id].pub || {}).duels || 0) + 1 }));
    await savePlayers(code, players, sel);
  }
  qp.mi = 0;
  qp.reveal = null;
  Object.assign(meta, {
    phase: 'writing', round, prompt: '', deadline: Date.now() + (lash ? LASH_WRITE_SECS : WRITE_SECS) * 1000,
  });
}

function startVote(meta, mi) {
  meta.qp.mi = mi;
  meta.phase = 'voting';
  meta.deadline = Date.now() + (meta.round === meta.totalRounds ? LASH_VOTE_SECS : VOTE_SECS) * 1000;
}

async function reveal(ctx) {
  const { code, meta, players } = ctx;
  const qp = meta.qp, m = qp.matches[qp.mi], lash = meta.round === meta.totalRounds;
  const votes = toObj((await pipe([['HGETALL', QV(code, meta.round)]]))[0]);
  const mu = mult(qp, meta.round, meta.totalRounds), per = 100 * mu;
  const counts = m.order.map(() => []);
  let eligible = 0;
  for (const pid of Object.keys(players)) if (!m.au.includes(pid)) eligible++;
  for (const [k, idx] of Object.entries(votes)) {
    const [mi, voter] = k.split(':');
    if (+mi !== qp.mi || !players[voter]) continue;
    if (lash ? m.order[+idx] === voter : m.au.includes(voter)) continue; // duelists can't vote in their duel; nobody votes for their own lash answer
    if (counts[+idx]) counts[+idx].push(voter);
  }
  const pub = (pid) => ({ id: pid, name: players[pid].name, av: players[pid].av });
  const top = Math.max(...counts.map((c) => c.length));
  let quiplash = null;
  const entries = m.order.map((pid, i) => {
    let pts = counts[i].length * per;
    if (!lash && counts[i].length >= 2 && counts[i].length === eligible && eligible > 0) { pts += BONUS * mu; quiplash = pid; }
    return { ...pub(pid), text: m.t[pid], votes: counts[i].length, voters: counts[i].map(pub), pts, win: top > 0 && counts[i].length === top };
  });
  entries.forEach((e) => { if (e.pts) players[e.id].score += e.pts; });
  await savePlayers(code, players, entries.filter((e) => e.pts).map((e) => e.id));
  qp.reveal = { mi: qp.mi, n: qp.matches.length, lash, prompt: m.prompt, mult: mu, entries: lash ? entries.sort((a, b) => b.votes - a.votes) : entries, quiplash };
  meta.phase = 'reveal';
  meta.deadline = Date.now() + (lash ? LASH_REVEAL_SECS : REVEAL_SECS) * 1000;
}

module.exports = {
  id: 'quiplash',
  min: 3,

  initMeta: () => ({ qp: { used: [], matches: [], mi: 0, reveal: null } }),

  async start(ctx, opts) {
    ctx.meta.qp = { used: [], matches: [], mi: 0, reveal: null };
    ctx.meta.totalRounds = ROUND_OPTIONS.includes(+opts.rounds) ? +opts.rounds : 3;
    await setupRound(ctx, 1);
  },

  stateCmds: ({ code, meta }) => [['HGETALL', QA(code, meta.round)], ['HGETALL', QV(code, meta.round)]],

  view(ctx, res, out) {
    const { meta, me } = ctx;
    const qp = meta.qp, ans = toObj(res[0]), votes = toObj(res[1]);
    out.lash = meta.round === meta.totalRounds;
    out.mult = mult(qp, meta.round, meta.totalRounds);
    const tasksOf = (pid) => qp.matches.map((m, mi) => ({ m, mi })).filter(({ m }) => m.au.includes(pid));
    if (meta.phase === 'writing') {
      out.players.forEach((p) => { p.audience = tasksOf(p.id).length === 0; p.answered = tasksOf(p.id).every(({ mi }) => `${mi}:${p.id}` in ans); });
      if (me) out.me.tasks = tasksOf(me).map(({ m, mi }) => ({ mi, prompt: m.prompt, text: ans[`${mi}:${me}`] || '' }));
    }
    if (meta.phase === 'voting') {
      const m = qp.matches[qp.mi];
      out.players.forEach((p) => { p.author = !out.lash && m.au.includes(p.id); p.voted = `${qp.mi}:${p.id}` in votes; });
      out.match = {
        mi: qp.mi, n: qp.matches.length, prompt: m.prompt, lash: out.lash,
        choices: m.order.map((pid, i) => ({ i, text: m.t[pid], mine: pid === me })),
      };
      if (me) out.me.voted = `${qp.mi}:${me}` in votes;
    }
    if (meta.phase === 'reveal') out.reveal = qp.reveal;
  },

  async act(ctx, b) {
    const { code, meta, pid } = ctx;
    const qp = meta.qp;
    if (b.type === 'answer') {
      if (meta.phase !== 'writing') throw bad('Not accepting answers right now');
      const m = qp.matches[+b.mi];
      if (!m || !m.au.includes(pid)) throw bad('That prompt is not yours');
      const text = clean(b.text, 60);
      if (!text) throw bad('Write something!');
      await pipe([['HSET', QA(code, meta.round), `${+b.mi}:${pid}`, text], ['EXPIRE', QA(code, meta.round), 6 * 3600]]);
      return { ok: true };
    }
    if (b.type === 'vote') {
      if (meta.phase !== 'voting') throw bad('Not voting right now');
      const m = qp.matches[qp.mi], lash = meta.round === meta.totalRounds;
      if (!lash && m.au.includes(pid)) throw bad("You can't vote on your own duel!");
      const target = m.order[+b.choice];
      if (!target) throw bad('Invalid choice');
      if (target === pid) throw bad("That's your own answer!");
      await pipe([['HSET', QV(code, meta.round), `${qp.mi}:${pid}`, String(+b.choice)], ['EXPIRE', QV(code, meta.round), 6 * 3600]]);
      return { ok: true };
    }
    throw bad('Unknown action');
  },

  async advance(ctx) {
    const { code, meta } = ctx;
    const qp = meta.qp;
    if (meta.phase === 'writing') {
      const ans = toObj((await pipe([['HGETALL', QA(code, meta.round)]]))[0]);
      const lash = meta.round === meta.totalRounds, shownNow = [];
      qp.matches.forEach((m, mi) => {
        m.t = {};
        m.au.forEach((pid, k) => { m.t[pid] = ans[`${mi}:${pid}`] || FALLBACKS[(mi + k) % FALLBACKS.length]; });
        if (!lash) { m.order = shuffle(m.au); return; }
        // Last Lash: show only real answers; with a big group show LASH_MAX of them, favouring players shown least so far
        const answered = m.au.filter((pid) => ans[`${mi}:${pid}`]);
        const pool = answered.length >= 2 ? answered : m.au;
        if (pool.length > LASH_MAX) {
          m.order = shuffle(shuffle(pool).sort((a, b) => ((ctx.players[a].pub || {}).shown || 0) - ((ctx.players[b].pub || {}).shown || 0)).slice(0, LASH_MAX));
          shownNow.push(...m.order);
        } else m.order = shuffle(pool);
      });
      if (shownNow.length) {
        shownNow.forEach((id) => setPub(ctx.players[id], { shown: ((ctx.players[id].pub || {}).shown || 0) + 1 }));
        await savePlayers(code, ctx.players, shownNow);
      }
      startVote(meta, 0);
    } else if (meta.phase === 'voting') {
      await reveal(ctx);
    } else if (meta.phase === 'reveal') {
      if (qp.mi + 1 < qp.matches.length) startVote(meta, qp.mi + 1);
      else { meta.phase = 'scores'; meta.deadline = 0; }
    } else if (meta.phase === 'scores') {
      if (meta.round < meta.totalRounds) await setupRound(ctx, meta.round + 1);
      else { meta.phase = 'final'; meta.deadline = 0; }
    }
  },
};
