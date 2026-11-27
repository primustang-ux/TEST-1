// Shared helpers for the game backend (underscore-prefixed, so Vercel does not expose it as an endpoint).
const crypto = require('crypto');

const DB_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const DB_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const TTL = 6 * 3600; // rooms vanish after 6h

const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });

async function pipe(cmds) {
  if (!DB_URL || !DB_TOKEN) throw bad('Database not configured. Add an Upstash Redis database to this project.', 500);
  const send = () => fetch(DB_URL + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + DB_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  let r;
  try { r = await send(); }
  catch (e) { await new Promise((ok) => setTimeout(ok, 150)); r = await send(); } // one retry on a dropped connection
  const j = await r.json();
  if (!Array.isArray(j)) throw bad('Database error: ' + JSON.stringify(j), 500);
  return j.map((x) => {
    if (x.error) throw bad('Database error: ' + x.error, 500);
    return x.result;
  });
}

// Redis key helpers: pg:CODE (room meta), pg:CODE:p (players), pg:CODE:<name> (anything a game needs)
const K = {
  meta: (c) => `pg:${c}`,
  players: (c) => `pg:${c}:p`,
  h: (c, name) => `pg:${c}:${name}`,
};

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
// Make lies and truths look alike (no capitalization tells).
const display = (s) => {
  s = clean(s, 60).replace(/[.!]+$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
// Loose comparison: ignores case, punctuation, articles, plural "s".
const norm = (s) =>
  String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, '')
    .replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim().replace(/s\b/g, '');

// Write the given players (by id) back to Redis.
const savePlayers = (code, players, ids) => {
  const cmds = (ids || Object.keys(players)).filter((id) => players[id])
    .map((id) => ['HSET', K.players(code), id, JSON.stringify(players[id])]);
  return cmds.length ? pipe(cmds) : Promise.resolve([]);
};
// Public (shown to everyone) per-player stats live in p.pub
const setPub = (p, patch) => { p.pub = { ...(p.pub || {}), ...patch }; };

module.exports = { pipe, K, TTL, bad, toObj, parsePlayers, token, shuffle, clean, display, norm, savePlayers, setPub };
