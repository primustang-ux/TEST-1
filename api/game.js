// Party games backend: one serverless endpoint, many games.
// Shared room logic lives here; each game's rules live in api/_games/<game>.js
const { pipe, K, TTL, bad, toObj, parsePlayers, token, clean, savePlayers } = require('./_lib');

const GAMES = {
  bluff: require('./_games/bluff'),
  quiplash: require('./_games/quiplash'),
  trivia: require('./_games/trivia'),
  champion: require('./_games/champion'),
};
const MAX_PLAYERS = 40;

// Polling clients (every 2-3s) all read the same room state, so the raw database reads are cached
// for ~1s per server instance. That cuts database commands a lot with many players.
// Clients ask for a fresh read (`fresh`) right after their own actions so the UI never feels laggy.
const CACHE_MS = process.env.STATE_CACHE_MS !== undefined ? +process.env.STATE_CACHE_MS : 1000;
const stateCache = new Map();
async function stateData(code, b, fresh) {
  const key = code + '|' + (b.have || '');
  const hit = CACHE_MS > 0 && !fresh ? stateCache.get(key) : null;
  if (hit && Date.now() - hit.t < CACHE_MS) return hit.v;
  const meta = await getMeta(code);
  const G = gameOf(meta);
  const cmds = [['HGETALL', K.players(code)], ...(G.stateCmds ? G.stateCmds({ code, meta, b }) : [])];
  const [pr, ...res] = await pipe(cmds);
  const v = { meta, G, players: parsePlayers(pr), res };
  if (CACHE_MS > 0) {
    stateCache.set(key, { t: Date.now(), v });
    if (stateCache.size > 300) [...stateCache.entries()].sort((x, y) => x[1].t - y[1].t).slice(0, 100).forEach(([k]) => stateCache.delete(k));
  }
  return v;
}

const gameOf = (meta) => GAMES[meta.game] || GAMES.bluff;
const saveMeta = (code, meta) => pipe([['SET', K.meta(code), JSON.stringify(meta), 'EX', TTL]]);

async function getMeta(code) {
  if (!/^[A-Z]{4}$/.test(code)) throw bad('Room not found', 404);
  const [raw] = await pipe([['GET', K.meta(code)]]);
  if (!raw) throw bad('Room not found', 404);
  const meta = JSON.parse(raw);
  if (!meta.game) meta.game = 'bluff'; // rooms created before multi-game support
  return meta;
}
const roomCode = (b) => clean(b.code, 4).toUpperCase();

// Fill in any per-game meta fields that are missing (e.g. after the host switches game in the lobby).
function applyDefaults(meta) {
  const d = gameOf(meta).initMeta ? gameOf(meta).initMeta() : {};
  for (const k of Object.keys(d)) if (!(k in meta)) meta[k] = d[k];
}

// Load room + players and (optionally) authenticate the caller.
async function load(b, who) {
  const code = roomCode(b);
  const meta = await getMeta(code);
  const players = parsePlayers((await pipe([['HGETALL', K.players(code)]]))[0]);
  const ctx = { code, meta, players, dirty: false, pid: null };
  if (who === 'host' && b.hostKey !== meta.hostKey) throw bad('Not the host', 403);
  if (who === 'player') {
    const p = players[b.playerId];
    if (!p || p.tok !== b.token) throw bad('You are not in this game', 403);
    ctx.pid = b.playerId;
  }
  return ctx;
}

const handlers = {
  async create(b) {
    let code, tries = 0;
    do {
      code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
      const [exists] = await pipe([['EXISTS', K.meta(code)]]);
      if (!exists) break;
    } while (++tries < 10);
    const hostKey = token();
    const meta = { game: GAMES[b.game] ? b.game : 'bluff', phase: 'lobby', round: 0, totalRounds: 0, step: 0, deadline: 0, hostKey };
    applyDefaults(meta);
    await saveMeta(code, meta);
    return { code, hostKey, game: meta.game };
  },

  // Host picks which game to play (lobby only).
  async setgame(b) {
    const ctx = await load(b, 'host');
    if (ctx.meta.phase !== 'lobby') throw bad('The game already started');
    if (!GAMES[b.game]) throw bad('Unknown game');
    ctx.meta.game = b.game;
    applyDefaults(ctx.meta);
    await saveMeta(ctx.code, ctx.meta);
    return { ok: true, game: b.game };
  },

  async join(b) {
    const code = roomCode(b);
    const meta = await getMeta(code);
    const name = clean(b.name, 14);
    if (!name) throw bad('Enter a name');
    const players = parsePlayers((await pipe([['HGETALL', K.players(code)]]))[0]);
    if (meta.phase !== 'lobby') throw bad('That game already started');
    if (Object.keys(players).length >= MAX_PLAYERS) throw bad('Room is full');
    if (Object.values(players).some((p) => p.name.toLowerCase() === name.toLowerCase())) throw bad('Name already taken');
    const id = token().slice(0, 8), tok = token();
    await pipe([
      ['HSET', K.players(code), id, JSON.stringify({ name, score: 0, tok, av: Object.keys(players).length, pub: {} })],
      ['EXPIRE', K.players(code), TTL],
    ]);
    return { code, playerId: id, token: tok };
  },

  async state(b) {
    const code = roomCode(b);
    let v = await stateData(code, b, !!b.fresh);
    // a brand-new player may not be in a cached copy yet
    if (b.playerId && !v.players[b.playerId]) v = await stateData(code, b, true);
    const { meta, G, players, res } = v;
    const me = players[b.playerId] && players[b.playerId].tok === b.token ? b.playerId : null;
    const n = Object.keys(players).length;
    const out = {
      game: meta.game, phase: meta.phase, round: meta.round, totalRounds: meta.totalRounds || 0,
      step: meta.step || 0, deadline: meta.deadline, now: Date.now(),
      pollMs: n <= 12 ? 2000 : n <= 20 ? 2500 : 3000, // bigger rooms poll a little slower
      players: Object.entries(players).map(([id, p]) => ({ id, name: p.name, av: p.av, score: p.score, ...(p.pub || {}) })),
      me: me && { id: me },
    };
    if (G.view) G.view({ code, meta, players, me, b }, res, out);
    return out;
  },

  // Player actions (answer, vote, draw, ...) are handled by the active game.
  async act(b) {
    const ctx = await load(b, 'player');
    const r = await gameOf(ctx.meta).act(ctx, b);
    if (ctx.dirty) await saveMeta(ctx.code, ctx.meta);
    return r;
  },
  answer(b) { return handlers.act({ ...b, type: 'answer' }); }, // legacy aliases
  vote(b) { return handlers.act({ ...b, type: 'vote' }); },

  // Host-only extra actions (e.g. custom questions in the lobby).
  async host(b) {
    const ctx = await load(b, 'host');
    const G = gameOf(ctx.meta);
    if (!G.host) throw bad('Nothing to do');
    const r = await G.host(ctx, b);
    if (ctx.dirty) await saveMeta(ctx.code, ctx.meta);
    return r;
  },
  setq(b) { return handlers.host({ ...b, type: 'setq' }); }, // legacy alias

  // Host-only. Moves the game on. `step` (or legacy from+round) makes duplicate calls harmless.
  async advance(b) {
    const ctx = await load(b, 'host');
    const { meta } = ctx;
    const stale = b.step !== undefined ? +b.step !== (meta.step || 0) : meta.phase !== b.from || meta.round !== b.round;
    if (stale) return { ok: true, noop: true };
    const G = gameOf(meta);
    if (meta.phase === 'lobby') {
      if (Object.keys(ctx.players).length < G.min) throw bad(`Need at least ${G.min} players`);
      await G.start(ctx, b.opts || { rounds: b.rounds });
    } else {
      await G.advance(ctx, b);
    }
    meta.step = (meta.step || 0) + 1;
    await saveMeta(ctx.code, meta);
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
