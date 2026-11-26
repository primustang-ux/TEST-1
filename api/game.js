// Total Bluff backend (Vercel serverless function + Upstash Redis over REST).
const crypto = require('crypto');

const DB_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const DB_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const TTL = 6 * 3600; // rooms vanish after 6h
const ROUND_OPTIONS = [3, 5, 7, 10];
const WRITE_SECS = 75;
const VOTE_SECS = 30;
const MIN_PLAYERS = 3;
const MAX_PLAYERS = 12;
const MAX_CUSTOM = 20;
const TRUTH_POINTS = 1000; // for picking the real answer
const FOOL_POINTS = 500;   // per player fooled by your lie
// Last round pays double.

// q uses ____ for the blank. a = the real answer. alts = other spellings that count as the truth.
const QUESTIONS = [
  // --- animals ---
  { cat: 'Animals',   q: 'The national animal of Scotland is the ____.', a: 'unicorn' },
  { cat: 'Animals',   q: 'A group of flamingos is called a ____.', a: 'flamboyance' },
  { cat: 'Animals',   q: 'Wombat poop is shaped like ____.', a: 'cubes', alts: ['cube'] },
  { cat: 'Animals',   q: 'Sharks were swimming around before ____ even existed.', a: 'trees', alts: ['tree'] },
  { cat: 'Animals',   q: 'Octopuses have ____ hearts.', a: 'three', alts: ['3'] },
  { cat: 'Animals',   q: 'In dry weather, a snail can sleep for up to ____.', a: '3 years', alts: ['three years', '3 yrs'] },
  { cat: 'Animals',   q: 'A group of crows is called a ____.', a: 'murder', alts: ['murder of crows'] },
  { cat: 'Animals',   q: 'Sea otters hold hands while they sleep so they don\'t ____.', a: 'drift apart', alts: ['float apart', 'drift away', 'float away', 'get separated', 'separate'] },
  { cat: 'Animals',   q: 'Honey bees can recognize human ____.', a: 'faces', alts: ['face'] },
  // --- history ---
  { cat: 'History',   q: 'In 1932, Australia lost a "war" against ____.', a: 'emus', alts: ['emu'] },
  { cat: 'History',   q: 'The shortest war in history, Britain vs. Zanzibar in 1896, lasted about ____.', a: '38 minutes', alts: ['38 mins', '40 minutes', '45 minutes'] },
  { cat: 'History',   q: 'Cleopatra lived closer in time to the ____ than to the building of the Great Pyramid.', a: 'moon landing', alts: ['first moon landing', 'apollo 11'] },
  { cat: 'History',   q: 'Oxford University is older than the ____ Empire.', a: 'Aztec' },
  { cat: 'History',   q: 'In 1807, Napoleon was attacked by a swarm of ____.', a: 'rabbits', alts: ['rabbit', 'bunnies'] },
  { cat: 'History',   q: 'The Great Fire of London in 1666 had only ____ officially recorded deaths.', a: 'six', alts: ['6'] },
  { cat: 'History',   q: 'Abraham Lincoln was inducted into the National ____ Hall of Fame.', a: 'Wrestling' },
  { cat: 'History',   q: 'The Eiffel Tower was originally meant to be torn down after ____.', a: '20 years', alts: ['twenty years', '20'] },
  { cat: 'History',   q: 'At the first modern Olympics in 1896, winners received a ____ medal.', a: 'silver', alts: ['silver medal'] },
  // --- tech & business ---
  { cat: 'Tech',      q: 'Before it was called Google, the search engine was named ____.', a: 'BackRub', alts: ['back rub'] },
  { cat: 'Tech',      q: 'The very first item ever sold on eBay was a broken ____.', a: 'laser pointer', alts: ['laser'] },
  { cat: 'Tech',      q: 'In 1999, NASA lost a $125 million Mars orbiter because one team used ____ while another used metric.', a: 'imperial units', alts: ['imperial', 'english units', 'us customary units', 'inches', 'feet and pounds'] },
  { cat: 'Tech',      q: 'The first computer "bug", found in 1947, was an actual ____.', a: 'moth' },
  { cat: 'Tech',      q: 'The first webcam was invented to watch a ____ at Cambridge University.', a: 'coffee pot', alts: ['coffee machine', 'coffeepot', 'pot of coffee', 'coffee maker'] },
  { cat: 'Tech',      q: 'The very first text message, sent in 1992, said "____".', a: 'Merry Christmas', alts: ['merry xmas', 'happy christmas'] },
  { cat: 'Business',  q: 'Nintendo was founded in 1889 as a company that made ____.', a: 'playing cards', alts: ['cards', 'hanafuda', 'hanafuda cards'] },
  { cat: 'Business',  q: 'The first product ever scanned with a barcode in a store was a pack of ____.', a: 'chewing gum', alts: ['gum', 'wrigleys gum', 'wrigleys', 'juicy fruit'] },
  { cat: 'Business',  q: 'LEGO is the world\'s largest manufacturer of ____.', a: 'tires', alts: ['tyres', 'tire', 'tyre'] },
  { cat: 'Business',  q: 'Bubble wrap was originally invented to be ____.', a: 'wallpaper', alts: ['textured wallpaper', 'wall paper', 'wall covering'] },
  // --- food ---
  { cat: 'Food',      q: 'Technically, bananas are classified as ____.', a: 'berries', alts: ['berry'] },
  { cat: 'Food',      q: 'Hawaiian pizza was invented in ____.', a: 'Canada' },
  { cat: 'Food',      q: 'In the 1830s, tomato ketchup was sold as a ____.', a: 'medicine', alts: ['cure', 'tonic', 'medication'] },
  { cat: 'Food',      q: 'The first domesticated carrots were mostly ____ in color.', a: 'purple', alts: ['violet'] },
  { cat: 'Food',      q: 'Peanuts aren\'t actually nuts. They\'re ____.', a: 'legumes', alts: ['legume', 'beans', 'bean'] },
  { cat: 'Food',      q: 'Cashews grow attached to the bottom of a fruit called a cashew ____.', a: 'apple' },
  { cat: 'Food',      q: 'Fortune cookies were actually invented in ____.', a: 'California', alts: ['america', 'the united states', 'usa', 'us', 'san francisco', 'los angeles'] },
  // --- science & space ---
  { cat: 'Space',     q: 'On Venus, a day is longer than its ____.', a: 'year' },
  { cat: 'Space',     q: 'A year on Mercury lasts only ____ Earth days.', a: '88', alts: ['88 days', 'eighty eight'] },
  { cat: 'Space',     q: 'Saturn is so light for its size that it would ____ in water.', a: 'float', alts: ['floats'] },
  { cat: 'Science',   q: 'On hot summer days, the Eiffel Tower grows about 15 cm taller because of ____.', a: 'heat', alts: ['thermal expansion', 'hot weather', 'warm weather', 'the sun'] },
  // --- weird & culture ---
  { cat: 'Weird',     q: 'When Frisbee inventor Walter Morrison died, his family turned his ashes into ____.', a: 'Frisbees' },
  { cat: 'Weird Laws', q: 'In Switzerland, it is illegal to own just one ____, because they get lonely.', a: 'guinea pig', alts: ['guineapig'] },
  { cat: 'Culture',   q: 'A hugely popular Christmas dinner tradition in Japan is eating ____.', a: 'KFC', alts: ['kentucky fried chicken', 'fried chicken'] },
  { cat: 'Culture',   q: 'The Mona Lisa famously has no ____.', a: 'eyebrows', alts: ['eyebrow'] },
  { cat: 'Sports',    q: 'Tug of war was an Olympic event. The last time was in ____.', a: '1920' },
  // --- geography ---
  { cat: 'Geography', q: 'Iceland is famous for having zero ____.', a: 'mosquitoes', alts: ['mosquito'] },
  { cat: 'Geography', q: 'Australia is wider than the ____.', a: 'Moon' },
  { cat: 'Geography', q: 'The only letter that does not appear in any US state name is ____.', a: 'Q', alts: ['the letter q'] },
  { cat: 'Geography', q: 'Russia spans ____ time zones.', a: '11', alts: ['eleven'] },
  // --- words ---
  { cat: 'Words',     q: 'The dot over a lowercase "i" is called a ____.', a: 'tittle' },
  { cat: 'Words',     q: 'The Hawaiian alphabet has only ____ letters.', a: '13', alts: ['thirteen'] },
  { cat: 'Words',     q: 'The word "quarantine" comes from the Italian for "____ days".', a: 'forty', alts: ['40'] },
  { cat: 'Words',     q: 'The word "nerd" first appeared in a book by ____.', a: 'Dr. Seuss', alts: ['seuss', 'theodor geisel', 'dr seuss'] },
  { cat: 'Words',     q: 'The word "robot" comes from a Czech word meaning "____".', a: 'forced labor', alts: ['forced labour', 'slave labor', 'slave labour', 'labor', 'labour', 'drudgery', 'servitude', 'work'] },
];

const K = (c) => `pg:${c}`;
const P = (c) => `pg:${c}:p`;
const A = (c, r) => `pg:${c}:a:${r}`;
const V = (c, r) => `pg:${c}:v:${r}`;

const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });

async function pipe(cmds) {
  if (!DB_URL || !DB_TOKEN) throw bad('Database not configured. Add an Upstash Redis database to this project.', 500);
  const r = await fetch(DB_URL + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + DB_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  const j = await r.json();
  if (!Array.isArray(j)) throw bad('Database error: ' + JSON.stringify(j), 500);
  return j.map((x) => {
    if (x.error) throw bad('Database error: ' + x.error, 500);
    return x.result;
  });
}

const toObj = (a) => {
  const o = {};
  for (let i = 0; a && i < a.length; i += 2) o[a[i]] = a[i + 1];
  return o;
};
const parsePlayers = (raw) =>
  Object.fromEntries(Object.entries(toObj(raw)).map(([k, v]) => [k, JSON.parse(v)]));

const token = () => crypto.randomBytes(12).toString('hex');
const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
// Make lies and the truth look alike (no capitalization tells).
const display = (s) => {
  s = clean(s, 60).replace(/[.!]+$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
// Loose comparison: ignores case, punctuation, articles, plural "s".
const norm = (s) =>
  String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, '')
    .replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim().replace(/s\b/g, '');
const saveMeta = (code, meta) => pipe([['SET', K(code), JSON.stringify(meta), 'EX', TTL]]);

async function getMeta(code) {
  if (!/^[A-Z]{4}$/.test(code)) throw bad('Room not found', 404);
  const [raw] = await pipe([['GET', K(code)]]);
  if (!raw) throw bad('Room not found', 404);
  return JSON.parse(raw);
}

function startRound(meta, round) {
  let Q;
  const ci = meta.ci || 0;
  if ((meta.custom || []).length > ci) {
    // host-written questions are asked first, in order
    Q = { ...meta.custom[ci], cat: 'Your question' };
    meta.ci = ci + 1;
  } else {
    const pool = QUESTIONS.map((_, i) => i).filter((i) => !meta.used.includes(i));
    const idx = pool[Math.floor(Math.random() * pool.length)];
    meta.used.push(idx);
    Q = QUESTIONS[idx];
  }
  Object.assign(meta, {
    phase: 'answering', round, prompt: Q.q, cat: Q.cat, truth: Q.a, alts: Q.alts || [],
    order: [], tally: null, deadline: Date.now() + WRITE_SECS * 1000,
  });
}

async function toResults(code, meta) {
  const [pr, vr] = await pipe([['HGETALL', P(code)], ['HGETALL', V(code, meta.round)]]);
  const players = parsePlayers(pr), votes = toObj(vr);
  const mult = meta.round === meta.totalRounds ? 2 : 1;

  const voters = meta.order.map(() => []);
  for (const [voter, idx] of Object.entries(votes)) {
    const e = meta.order[+idx];
    if (!e || !players[voter] || e.au.includes(voter)) continue;
    voters[+idx].push(voter);
  }

  const gains = {};
  const add = (pid, n) => (gains[pid] = (gains[pid] || 0) + n);
  meta.order.forEach((e, i) => {
    if (e.truth) {
      voters[i].forEach((v) => { add(v, TRUTH_POINTS * mult); players[v].found = (players[v].found || 0) + 1; });
    } else {
      e.au.forEach((a) => {
        if (!players[a] || !voters[i].length) return;
        add(a, FOOL_POINTS * mult * voters[i].length);
        players[a].fooled = (players[a].fooled || 0) + voters[i].length;
      });
    }
  });

  const pub = (pid) => ({ id: pid, name: players[pid].name, av: players[pid].av });
  const entries = meta.order.map((e, i) => ({
    text: e.t, truth: e.truth,
    authors: e.au.filter((a) => players[a]).map(pub),
    voters: voters[i].map(pub),
  }));
  // lies first (fewest fooled first, for drama), the truth last
  entries.sort((a, b) => (a.truth - b.truth) || (a.voters.length - b.voters.length));

  const writes = Object.keys(gains).map((pid) => {
    players[pid].score += gains[pid];
    return ['HSET', P(code), pid, JSON.stringify(players[pid])];
  });
  if (writes.length) await pipe(writes);
  meta.tally = { entries, gains, mult };
  meta.phase = 'results';
  meta.deadline = 0;
}

const handlers = {
  async create() {
    let code, tries = 0;
    do {
      code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
      const [exists] = await pipe([['EXISTS', K(code)]]);
      if (!exists) break;
    } while (++tries < 10);
    const hostKey = token();
    await saveMeta(code, {
      phase: 'lobby', round: 0, totalRounds: 5, prompt: '', cat: '', truth: '', alts: [],
      deadline: 0, hostKey, used: [], custom: [], ci: 0, order: [], tally: null,
    });
    return { code, hostKey };
  },

  // Host-only, lobby-only. Replaces the list of host-written questions.
  async setq(b) {
    const code = clean(b.code, 4).toUpperCase();
    const meta = await getMeta(code);
    if (b.hostKey !== meta.hostKey) throw bad('Not the host', 403);
    if (meta.phase !== 'lobby') throw bad('The game already started');
    const list = (Array.isArray(b.questions) ? b.questions : []).slice(0, MAX_CUSTOM).map((x) => ({
      q: clean(x && x.q, 160),
      a: clean(x && x.a, 40),
      alts: (Array.isArray(x && x.alts) ? x.alts : []).map((s) => clean(s, 40)).filter(Boolean).slice(0, 8),
    })).filter((x) => x.q && x.a);
    meta.custom = list;
    meta.ci = 0;
    await saveMeta(code, meta);
    return { ok: true, count: list.length };
  },

  async join(b) {
    const code = clean(b.code, 4).toUpperCase();
    const meta = await getMeta(code);
    const name = clean(b.name, 14);
    if (!name) throw bad('Enter a name');
    const players = parsePlayers((await pipe([['HGETALL', P(code)]]))[0]);
    if (meta.phase !== 'lobby') throw bad('That game already started');
    if (Object.keys(players).length >= MAX_PLAYERS) throw bad('Room is full');
    if (Object.values(players).some((p) => p.name.toLowerCase() === name.toLowerCase())) throw bad('Name already taken');
    const id = token().slice(0, 8), tok = token();
    await pipe([
      ['HSET', P(code), id, JSON.stringify({ name, score: 0, tok, av: Object.keys(players).length, found: 0, fooled: 0 })],
      ['EXPIRE', P(code), TTL],
    ]);
    return { code, playerId: id, token: tok };
  },

  async state(b) {
    const code = clean(b.code, 4).toUpperCase();
    const meta = await getMeta(code);
    const [pr, ar, vr] = await pipe([
      ['HGETALL', P(code)], ['HGETALL', A(code, meta.round)], ['HGETALL', V(code, meta.round)],
    ]);
    const players = parsePlayers(pr), ans = toObj(ar), votes = toObj(vr);
    const me = players[b.playerId] && players[b.playerId].tok === b.token ? b.playerId : null;
    const out = {
      phase: meta.phase, round: meta.round, totalRounds: meta.totalRounds || 5,
      prompt: meta.prompt, cat: meta.cat, deadline: meta.deadline, now: Date.now(),
      players: Object.entries(players).map(([id, p]) => ({
        id, name: p.name, av: p.av, score: p.score, found: p.found || 0, fooled: p.fooled || 0,
        answered: id in ans, voted: id in votes,
      })),
      me: me && { id: me, answered: me in ans, voted: me in votes, myAnswer: ans[me] || '' },
    };
    if (meta.phase === 'voting') {
      out.choices = meta.order.map((e, i) => ({ i, text: e.t, mine: !!me && e.au.includes(me) }));
    }
    if (meta.phase === 'results') out.tally = meta.tally;
    return out;
  },

  // Submit (or replace) your fake answer.
  async answer(b) {
    const code = clean(b.code, 4).toUpperCase();
    const meta = await getMeta(code);
    if (meta.phase !== 'answering') throw bad('Not accepting lies right now');
    const players = parsePlayers((await pipe([['HGETALL', P(code)]]))[0]);
    const p = players[b.playerId];
    if (!p || p.tok !== b.token) throw bad('You are not in this game', 403);
    const text = clean(b.text, 40);
    const n = norm(text);
    if (!n) throw bad('Write something!');
    if ([meta.truth, ...meta.alts].some((t) => norm(t) === n)) throw bad("Too close to the truth! Make up something else.");
    await pipe([['HSET', A(code, meta.round), b.playerId, text], ['EXPIRE', A(code, meta.round), TTL]]);
    return { ok: true };
  },

  async vote(b) {
    const code = clean(b.code, 4).toUpperCase();
    const meta = await getMeta(code);
    if (meta.phase !== 'voting') throw bad('Not voting right now');
    const players = parsePlayers((await pipe([['HGETALL', P(code)]]))[0]);
    const p = players[b.playerId];
    if (!p || p.tok !== b.token) throw bad('You are not in this game', 403);
    const target = meta.order[+b.choice];
    if (!target) throw bad('Invalid choice');
    if (target.au.includes(b.playerId)) throw bad("That's your own lie!");
    await pipe([['HSET', V(code, meta.round), b.playerId, String(+b.choice)], ['EXPIRE', V(code, meta.round), TTL]]);
    return { ok: true };
  },

  // Host-only. Moves the game to the next phase. `from`+`round` make it idempotent.
  async advance(b) {
    const code = clean(b.code, 4).toUpperCase();
    const meta = await getMeta(code);
    if (b.hostKey !== meta.hostKey) throw bad('Not the host', 403);
    if (meta.phase !== b.from || meta.round !== b.round) return { ok: true, noop: true };

    if (meta.phase === 'lobby') {
      const players = parsePlayers((await pipe([['HGETALL', P(code)]]))[0]);
      if (Object.keys(players).length < MIN_PLAYERS) throw bad(`Need at least ${MIN_PLAYERS} players`);
      meta.totalRounds = ROUND_OPTIONS.includes(+b.rounds) ? +b.rounds : 5;
      startRound(meta, 1);
    } else if (meta.phase === 'answering') {
      const [pr, ar] = await pipe([['HGETALL', P(code)], ['HGETALL', A(code, meta.round)]]);
      const players = parsePlayers(pr), ans = toObj(ar);
      const groups = new Map(); // identical lies are merged and share authors
      for (const [pid, t] of Object.entries(ans)) {
        const k = norm(t);
        if (!players[pid] || !k) continue;
        if (!groups.has(k)) groups.set(k, { t: display(t), truth: false, au: [] });
        groups.get(k).au.push(pid);
      }
      const truth = { t: display(meta.truth), truth: true, au: [] };
      if (!groups.size) {
        meta.order = [truth];
        await toResults(code, meta);
      } else {
        meta.order = shuffle([...groups.values(), truth]);
        meta.phase = 'voting';
        meta.deadline = Date.now() + VOTE_SECS * 1000;
      }
    } else if (meta.phase === 'voting') {
      await toResults(code, meta);
    } else if (meta.phase === 'results') {
      if (meta.round < meta.totalRounds) startRound(meta, meta.round + 1);
      else { meta.phase = 'final'; meta.deadline = 0; }
    }
    await saveMeta(code, meta);
    return { ok: true };
  },
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const fn = handlers[b.action];
    if (!fn) throw bad('Unknown action');
    res.status(200).json(await fn(b));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
};
