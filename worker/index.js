/* The leaderboard. The totals over all players are in stats.js, everything else is served from the static files.
   POST /api/runs {side,day}          a campaign begins (or is opened here for the first time): gives it its secret id
   POST /api/runs/day {id,day,b}      the campaign has got this far and owns this much (books.js)
   GET  /api/scores[?n=row]           the fastest of each side, and the place of one row
   POST /api/scores {id,day,name,b}   enter a finished campaign, or change its name
   POST /api/scores/remove {id}       take it off again
   POST /api/seal {hash}              the seal for a campaign that is being exported
   POST /api/seal/check {hash,seal}   does the seal of an imported campaign fit?
   The game runs in the player's browser, so a result can't be proven. What is checked: the campaign was known here for a
   while, it was never seen on a later day than the one it claims to have won on, the day is not absurdly early, and it never
   owned more than anybody can earn. The seal shows that a file was not changed after the export. Neither stops somebody who
   makes the browser report believable lies, or who asks for a seal on a file of their own. */
import { stats } from './stats.js';
import { audit, isBooks, GRACE } from './books.js';

export const RULES = {
  sides: [0, 2, 3],
  minDay: { 0: 30, 2: 30, 3: 30 }, // the bot in tests/campaign.js needs 72 days at best, a very good player maybe half
  minTime: 15 * 60e3,              // real time between the first sight of a campaign and its result
  top: 20,
  keep: 365 * 864e5,               // campaigns without an entry are forgotten this long after their first report
};
/* Previews of branches share the database with the game, so the leaderboard only answers at the real address and on your own computer. */
const HOSTS = ['generals-of-centaurus.app', 'localhost', '127.0.0.1'];

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const no = (error, status = 400, more) => json({ error, ...more }, status);
const isDay = d => Number.isInteger(d) && d >= 1 && d <= 99999;
const isId = id => typeof id == 'string' && /^[0-9a-f]{32}$/.test(id);

/* 2 to 20 letters, digits, spaces and - _ ' . No markup and no web addresses. */
export function cleanName(s) {
  if (typeof s != 'string' || s.length > 100) return null;
  const n = s.normalize('NFC').replace(/\s+/g, ' ').trim();
  return /^[\p{L}\p{N}][\p{L}\p{N} _'-]{1,19}$/u.test(n) ? n : null;
}

async function board(db, n) {
  const list = db.prepare('SELECT n, name, win AS day FROM runs WHERE side = ? AND name IS NOT NULL ORDER BY win, at LIMIT ?');
  const got = await db.batch(RULES.sides.map(s => list.bind(s, RULES.top)));
  const out = { sides: Object.fromEntries(RULES.sides.map((s, i) => [s, got[i].results])) };
  if (n) {
    const me = await db.prepare('SELECT n, name, side, win AS day, at FROM runs WHERE n = ? AND name IS NOT NULL').bind(n).first();
    if (me) {
      const r = await db.prepare('SELECT COUNT(*) AS c FROM runs WHERE side = ?1 AND name IS NOT NULL AND (win < ?2 OR (win = ?2 AND at < ?3))').bind(me.side, me.day, me.at).first();
      out.me = { n: me.n, name: me.name, side: me.side, day: me.day, rank: r.c + 1 };
    }
  }
  return out;
}

/* The seal: a signature only this server can make. */
let KEY;
async function sealKey(db) {
  if (KEY) return KEY;
  const k = await db.prepare('SELECT k FROM seal_key').first('k');
  return KEY = await crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const sealText = hash => new TextEncoder().encode('campaign ' + hash);
const isHash = s => typeof s == 'string' && /^[0-9a-f]{64}$/.test(s);

async function api(req, env, path) {
  const db = env.DB;
  if (req.method == 'GET' && path == '/api/scores') {
    const n = +new URL(req.url).searchParams.get('n');
    return json(await board(db, Number.isSafeInteger(n) && n > 0 ? n : 0));
  }
  if (req.method != 'POST') return no('method', 405);
  /* Only a page at this address can send JSON here: browsers ask first from anywhere else, and nobody answers. */
  if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) return no('type', 415);
  if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || '-' })).success) return no('busy', 429);
  const text = await req.text();
  if (text.length > 1000) return no('size', 413);
  let q;
  try { q = JSON.parse(text) } catch { return no('json') }
  if (!q || typeof q != 'object') return no('json');

  if (path == '/api/runs') {
    if (!RULES.sides.includes(q.side) || !isDay(q.day)) return no('input');
    const id = crypto.randomUUID().replaceAll('-', '');
    await db.prepare('INSERT INTO runs (id, side, start, day) VALUES (?, ?, ?, ?)').bind(id, q.side, Date.now(), q.day).run();
    return json({ id }, 201);
  }
  if (path == '/api/seal') {
    if (!isHash(q.hash)) return no('input');
    const s = new Uint8Array(await crypto.subtle.sign('HMAC', await sealKey(db), sealText(q.hash)));
    return json({ seal: [...s].map(x => x.toString(16).padStart(2, '0')).join('') });
  }
  if (path == '/api/seal/check') {
    if (!q.seal) return Date.now() < GRACE ? json({ ok: true }) : no('seal', 409);
    if (!isHash(q.hash) || !isHash(q.seal)) return no('seal', 409);
    const s = Uint8Array.from(q.seal.match(/../g), x => parseInt(x, 16));
    return await crypto.subtle.verify('HMAC', await sealKey(db), s, sealText(q.hash)) ? json({ ok: true }) : no('seal', 409);
  }
  if (!isId(q.id)) return no('input');
  if (q.b !== undefined && !isBooks(q.b)) return no('input');
  if (path == '/api/runs/day') {
    if (!isDay(q.day)) return no('input');
    const run = await db.prepare('SELECT day, books, bad FROM runs WHERE id = ?').bind(q.id).first();
    if (!run) return no('unknown', 404);
    /* An earlier day: an exported file is being played again. Nothing to learn until it gets further than before. */
    if (q.day < run.day) return json({ day: run.day, bad: !!run.bad });
    const a = q.b ? audit(run, q.day, q.b) : { books: run.books, bad: null };
    await db.prepare('UPDATE runs SET day = MAX(day, ?), books = ?, bad = COALESCE(bad, ?) WHERE id = ?').bind(q.day, a.books, a.bad, q.id).run();
    return json({ day: q.day, bad: !!(run.bad || a.bad) });
  }
  if (path == '/api/scores/remove') {
    await db.prepare('UPDATE runs SET name = NULL, win = NULL, at = NULL WHERE id = ?').bind(q.id).run();
    return json(await board(db));
  }
  if (path == '/api/scores') {
    const name = cleanName(q.name);
    if (!name) return no('name');
    if (!isDay(q.day)) return no('input');
    const run = await db.prepare('SELECT * FROM runs WHERE id = ?').bind(q.id).first();
    if (!run) return no('unknown', 404);
    if (run.name == null) {
      const wait = run.start + RULES.minTime - Date.now();
      if (wait > 0) return no('soon', 409, { minutes: Math.ceil(wait / 60e3) });
      if (q.day < run.day) return no('later', 409, { day: run.day });
      if (q.day < RULES.minDay[run.side]) return no('day', 409);
      if (run.bad) return no('books', 409);
      if (!q.b && Date.now() >= GRACE) return no('old', 409);
      const a = q.b ? audit(run, q.day, q.b) : {};
      if (a.bad) {
        await db.prepare('UPDATE runs SET bad = ? WHERE id = ?').bind(a.bad, q.id).run();
        return no('books', 409);
      }
    }
    /* An entry keeps its day and its place, only the name can change. */
    await db.prepare('UPDATE runs SET win = COALESCE(win, ?), day = MAX(day, ?), at = COALESCE(at, ?), name = ? WHERE id = ?').bind(q.day, q.day, Date.now(), name, q.id).run();
    return json(await board(db, run.n));
  }
  return no('path', 404);
}

/* Once a day (see triggers in wrangler.jsonc). A campaign that is still being played simply gets a new id with its next report. */
export const forget = db => db.prepare('DELETE FROM runs WHERE name IS NULL AND start < ?').bind(Date.now() - RULES.keep).run();

export default {
  async scheduled(event, env) { await forget(env.DB) },
  async fetch(req, env) {
    const url = new URL(req.url);
    try { const s = await stats(req, env); if (s) return s } catch (e) { console.error(e); return no('down', 503) }
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (!HOSTS.includes(url.hostname)) return no('preview', 404);
    try { return await api(req, env, url.pathname) } catch (e) { console.error(e); return no('down', 503) }
  },
};
