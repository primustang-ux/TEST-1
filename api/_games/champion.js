// Game: Doodle Champion. A drawing tournament: pairs draw the same prompt, everyone else votes, winners advance.
const { pipe, K, bad, toObj, shuffle, savePlayers, setPub } = require('../_lib');

const DRAW_OPTIONS = [45, 60, 90];
const VOTE_SECS = 20, REVEAL_SECS = 9, BRACKET_SECS = 9;
const WIN_BONUS = 500, VOTE_POINTS = 100;
const MAX_STROKES = 400, MAX_POINTS = 4000, MAX_W = 800, MAX_H = 600;

const PROMPTS = [
  'A cat riding a unicycle', 'A dinosaur doing yoga', 'A pirate who is afraid of water', 'A snowman at the beach',
  'A robot eating spaghetti', 'A giraffe in a tiny car', 'Your teacher as a superhero', 'A dragon with a toothache',
  'An octopus playing the drums', 'A fish riding a bicycle', 'A very fancy sandwich', 'A pig with a jetpack',
  'A ghost trying to use a smartphone', 'A banana in a business suit', 'A shark taking a bubble bath', 'A wizard stuck in traffic',
  'A penguin on a surfboard', 'A vampire at the dentist', 'A cow on the moon', 'A dog wearing sunglasses and driving a bus',
  'A cactus giving a hug', 'A mermaid with a fishing rod', 'A bear in a tutu', 'An alien trying a hamburger',
  'A bird wearing a crown', 'A haunted toaster', 'A knight afraid of a tiny mouse', 'A monkey painting a masterpiece',
  'A turtle winning a race', 'A pizza with a mustache', 'A unicorn with a monocle', 'A spaceship made of cheese',
  'A frog playing the guitar', 'A giant snail attacking a city', 'A werewolf at the barber shop', 'A pineapple on vacation',
  'An elephant on roller skates', 'A squirrel ninja', 'A clown stuck in a tiny elevator', 'A mummy with a bad cold',
  'A duck detective', 'A lighthouse made of ice cream', 'A hamster flying an airplane', 'A zombie gardener',
  'A T-rex trying to make a bed', 'A llama at a rock concert', 'A sleepy volcano', 'A pigeon delivering a pizza',
  'A sloth in a hurry', 'A walrus doing karate',
];

const D = (c, r) => K.h(c, `d:${r}`);   // drawings:  `${mi}:${pid}` -> JSON strokes
const DD = (c, r) => K.h(c, `dd:${r}`); // drawers who pressed "done"
const CV = (c, r) => K.h(c, `cv:${r}`); // votes:     `${mi}:${pid}` -> 0/1

const pubOf = (players, id) => ({ id, name: players[id].name, av: players[id].av });

// strokes: [[colorIdx 0-9, widthIdx 0-3, [x,y,x,y,...]], ...]
function sanitize(strokes) {
  if (!Array.isArray(strokes)) throw bad('Bad drawing');
  const out = [];
  for (const s of strokes.slice(0, MAX_STROKES)) {
    if (!Array.isArray(s) || !Array.isArray(s[2])) continue;
    const pts = s[2].slice(0, MAX_POINTS).map((n, i) => Math.max(0, Math.min(i % 2 ? MAX_H : MAX_W, Math.round(+n || 0))));
    if (pts.length < 2) continue;
    out.push([Math.max(0, Math.min(9, +s[0] | 0)), Math.max(0, Math.min(3, +s[1] | 0)), pts.length % 2 ? pts.slice(0, -1) : pts]);
  }
  return out;
}

function startRound(ctx, round) {
  const { meta, players } = ctx;
  const ch = meta.ch;
  // pair up the surviving players; the bye (if any) goes to whoever has had the fewest
  const pool = shuffle(ch.alive).sort((a, b) => ((players[b].pub || {}).byes || 0) - ((players[a].pub || {}).byes || 0));
  const matches = [];
  for (let i = 0; i < pool.length; i += 2) {
    if (i + 1 < pool.length) {
      const free = PROMPTS.map((_, k) => k).filter((k) => !ch.used.includes(k));
      const idx = (free.length ? free : PROMPTS.map((_, k) => k))[Math.floor(Math.random() * (free.length || PROMPTS.length))];
      ch.used.push(idx);
      matches.push({ au: [pool[i], pool[i + 1]], prompt: PROMPTS[idx], bye: false, winner: null, order: [], votes: [0, 0] });
    } else {
      setPub(players[pool[i]], { byes: ((players[pool[i]].pub || {}).byes || 0) + 1 });
      matches.push({ au: [pool[i]], prompt: '', bye: true, winner: pool[i], order: [], votes: [0, 0] });
    }
  }
  ch.matches = matches;
  ch.queue = matches.map((m, mi) => (m.bye ? -1 : mi)).filter((x) => x >= 0);
  ch.qi = 0;
  ch.fast = ch.queue.length > 8; // lots of duels this round: shorter vote + reveal so it doesn't drag
  ch.reveal = null;
  Object.assign(meta, { phase: 'drawing', round, deadline: Date.now() + ch.drawSecs * 1000 });
}

const curMatch = (meta) => meta.ch.matches[meta.ch.queue[meta.ch.qi]];

function startVote(meta) {
  const m = curMatch(meta);
  m.order = shuffle(m.au);
  meta.phase = 'voting';
  meta.deadline = Date.now() + (meta.ch.fast ? 15 : VOTE_SECS) * 1000;
}

async function reveal(ctx) {
  const { code, meta, players } = ctx;
  const ch = meta.ch, mi = ch.queue[ch.qi], m = ch.matches[mi];
  const [vr, dr] = await pipe([['HGETALL', CV(code, meta.round)], ['HMGET', D(code, meta.round), ...m.order.map((p) => `${mi}:${p}`)]]);
  const votes = toObj(vr);
  const counts = [0, 0], voters = [[], []];
  for (const [k, idx] of Object.entries(votes)) {
    const [kmi, voter] = k.split(':');
    if (+kmi !== mi || !players[voter] || m.au.includes(voter) || !(+idx in counts)) continue;
    counts[+idx]++; voters[+idx].push(pubOf(players, voter));
  }
  const has = (dr || []).map((s) => { try { return JSON.parse(s || '[]').length > 0; } catch (e) { return false; } });
  let win, coin = false, forfeit = false;
  if (has[0] !== has[1]) { win = has[0] ? 0 : 1; forfeit = true; }
  else if (counts[0] !== counts[1]) win = counts[0] > counts[1] ? 0 : 1;
  else { win = Math.random() < 0.5 ? 0 : 1; coin = true; }
  m.winner = m.order[win];
  m.votes = counts;
  const loser = m.order[1 - win];
  const entries = m.order.map((pid, i) => {
    const pts = counts[i] * VOTE_POINTS + (i === win ? WIN_BONUS : 0);
    players[pid].score += pts;
    return { ...pubOf(players, pid), votes: counts[i], voters: voters[i], pts, win: i === win };
  });
  setPub(players[loser], { elimRound: meta.round });
  await savePlayers(code, players, m.order);
  ch.reveal = { mi, k: ch.qi, n: ch.queue.length, round: meta.round, prompt: m.prompt, entries, coin, forfeit };
  meta.phase = 'reveal';
  meta.deadline = Date.now() + (ch.fast ? 6 : REVEAL_SECS) * 1000;
}

module.exports = {
  id: 'champion',
  min: 3,

  initMeta: () => ({ ch: { alive: [], matches: [], queue: [], qi: 0, reveal: null, used: [], drawSecs: 60 } }),

  async start(ctx, opts) {
    const { meta, players, code } = ctx;
    const n = Object.keys(players).length;
    meta.ch = { alive: Object.keys(players), matches: [], queue: [], qi: 0, reveal: null, used: [], drawSecs: DRAW_OPTIONS.includes(+opts.secs) ? +opts.secs : 60 };
    meta.totalRounds = Math.ceil(Math.log2(n));
    Object.values(players).forEach((p) => { p.score = 0; setPub(p, { byes: 0, elimRound: 0 }); });
    await savePlayers(code, players);
    startRound(ctx, 1);
  },

  stateCmds({ code, meta, b }) {
    const ch = meta.ch;
    if (!ch || !ch.matches.length) return [];
    const cmds = [['HGETALL', DD(code, meta.round)]];
    if (meta.phase === 'voting' || meta.phase === 'reveal') {
      const mi = ch.queue[ch.qi], m = ch.matches[mi];
      if (m && b && b.have !== `${meta.round}:${mi}`) cmds.push(['HMGET', D(code, meta.round), ...m.order.map((p) => `${mi}:${p}`)]);
      cmds.push(['HGETALL', CV(code, meta.round)]);
    }
    return cmds;
  },

  view(ctx, res, out) {
    const { meta, me, players, b } = ctx;
    const ch = meta.ch;
    out.rounds = meta.totalRounds;
    if (!ch.matches.length) return;
    const dd = toObj(res[0]);
    out.players.forEach((p) => { p.done = p.id in dd; p.elimRound = p.elimRound || 0; p.alive = ch.alive.includes(p.id); });
    const mine = me ? ch.matches.findIndex((m) => m.au.includes(me) && !m.bye) : -1;
    if (me) out.me.status = mine >= 0 ? 'draw' : (ch.matches.some((m) => m.bye && m.au[0] === me) ? 'bye' : (ch.alive.includes(me) ? 'watch' : 'out'));
    if (meta.phase === 'drawing') {
      out.matches = ch.matches.map((m, mi) => ({ mi, bye: m.bye, prompt: m.prompt, au: m.au.map((p) => ({ ...pubOf(players, p), done: p in dd })) }));
      if (mine >= 0) out.me.match = { mi: mine, prompt: ch.matches[mine].prompt, opp: pubOf(players, ch.matches[mine].au.find((p) => p !== me)) };
    }
    if (meta.phase === 'voting' || meta.phase === 'reveal') {
      const mi = ch.queue[ch.qi], m = ch.matches[mi];
      const key = `${meta.round}:${mi}`;
      const votes = toObj(res[res.length - 1]);
      out.dkey = key;
      const hasD = b && b.have !== key;
      if (hasD) out.drawings = (res[1] || []).map((s) => { try { return JSON.parse(s || '[]'); } catch (e) { return []; } });
      if (meta.phase === 'voting') {
        out.players.forEach((p) => { p.author = m.au.includes(p.id); p.voted = `${mi}:${p.id}` in votes; });
        out.match = { mi, k: ch.qi, n: ch.queue.length, prompt: m.prompt, mine: !!me && m.au.includes(me) };
        if (me) out.me.voted = `${mi}:${me}` in votes;
      } else out.reveal = ch.reveal;
    }
    if (meta.phase === 'bracket') {
      out.bracket = ch.matches.map((m) => ({
        bye: m.bye, prompt: m.prompt, votes: m.votes,
        au: m.order.length ? m.order.map((p) => ({ ...pubOf(players, p), win: p === m.winner })) : m.au.map((p) => ({ ...pubOf(players, p), win: p === m.winner })),
      }));
    }
    if (meta.phase === 'final') {
      const champ = ch.alive[0];
      out.champion = champ;
      out.ranking = Object.keys(players).sort((a, c) => {
        if (a === champ) return -1; if (c === champ) return 1;
        const ea = (players[a].pub || {}).elimRound || 0, ec = (players[c].pub || {}).elimRound || 0;
        return (ec - ea) || (players[c].score - players[a].score);
      });
    }
  },

  async act(ctx, b) {
    const { code, meta, pid } = ctx;
    const ch = meta.ch;
    if (b.type === 'draw') {
      if (meta.phase !== 'drawing') throw bad('Drawing time is over');
      const mi = ch.matches.findIndex((m) => m.au.includes(pid) && !m.bye);
      if (mi < 0) throw bad("You're not drawing this round");
      const strokes = sanitize(b.strokes);
      const cmds = [['HSET', D(code, meta.round), `${mi}:${pid}`, JSON.stringify(strokes)], ['EXPIRE', D(code, meta.round), 6 * 3600]];
      if (b.done) cmds.push(['HSET', DD(code, meta.round), pid, '1'], ['EXPIRE', DD(code, meta.round), 6 * 3600]);
      await pipe(cmds);
      return { ok: true };
    }
    if (b.type === 'vote') {
      if (meta.phase !== 'voting') throw bad('Not voting right now');
      const mi = ch.queue[ch.qi], m = ch.matches[mi];
      if (m.au.includes(pid)) throw bad("You can't vote on your own drawing!");
      if (![0, 1].includes(+b.choice)) throw bad('Invalid choice');
      await pipe([['HSET', CV(code, meta.round), `${mi}:${pid}`, String(+b.choice)], ['EXPIRE', CV(code, meta.round), 6 * 3600]]);
      return { ok: true };
    }
    throw bad('Unknown action');
  },

  async advance(ctx) {
    const { meta, players, code } = ctx;
    const ch = meta.ch;
    if (meta.phase === 'drawing') {
      if (!ch.queue.length) { await finishRound(ctx); return; }
      ch.qi = 0;
      startVote(meta);
    } else if (meta.phase === 'voting') {
      await reveal(ctx);
    } else if (meta.phase === 'reveal') {
      if (ch.qi + 1 < ch.queue.length) { ch.qi++; startVote(meta); }
      else await finishRound(ctx);
    } else if (meta.phase === 'bracket') {
      if (ch.alive.length <= 1) { meta.phase = 'final'; meta.deadline = 0; }
      else startRound(ctx, meta.round + 1);
    }
  },
};

async function finishRound(ctx) {
  const { meta } = ctx;
  const ch = meta.ch;
  ch.alive = ch.matches.map((m) => m.winner).filter(Boolean);
  meta.phase = 'bracket';
  meta.deadline = Date.now() + BRACKET_SECS * 1000;
}
