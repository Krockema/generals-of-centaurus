/* Totals over all players: ships destroyed and lost, hours played, players per day.
   POST /api/stats   what one browser has played since its last report
   GET  /stats       the totals, with a text ready to post. ?from=2027-01-01&to=2027-01-07 picks days (UTC)

   Players are counted without storing anything in their browser: address and browser type are hashed with a salt that
   lives for one day. So a player counts once a day, and nobody can be recognised on the next. */

const HOST = 'generals-of-centaurus.app';

/* Reports come from the players' browsers, where anybody can make them up. These limits keep a joker's damage small. */
const MAX = {
  seconds: 900, // in one report, the game sends one every ten minutes
  battleSeconds: 15, // no battle is shorter, even at the highest speed
  kills: 20, // in one battle
  lost: 8,
  daySeconds: 16 * 3600, // for one player
  dayBattles: 600,
  perAddress: 20, // players a day behind one address
  reports: 15000, // a day in total: the free database allows 100,000 written rows, and the leaderboard needs some
};

export async function stats(request, env) {
  const url = new URL(request.url);
  // Previews of branches have no database, so there is nothing to count or see there.
  if (url.hostname !== HOST) return null;
  if (url.pathname === '/api/stats') {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
    if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || '-' })).success) return new Response(null, { status: 429 });
    const r = clean(await request.text());
    if (!r) return new Response(null, { status: 400 });
    await count(env.DB, r, request.headers);
    return new Response(null, { status: 204 });
  }
  if (url.pathname === '/stats') {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET' } });
    return page(env.DB, url.searchParams);
  }
  return null;
}

/* A report as whole numbers within the limits, or null when it is no report. */
export function clean(text) {
  let o;
  if (text.length > 300) return null;
  try { o = JSON.parse(text); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  for (const k of ['seconds', 'battles', 'kills', 'lost']) if (!Number.isInteger(o[k]) || o[k] < 0) return null;
  const seconds = Math.min(o.seconds, MAX.seconds);
  const battles = Math.min(o.battles, Math.floor(seconds / MAX.battleSeconds));
  if (!seconds) return null;
  return { seconds, battles, kills: Math.min(o.kills, battles * MAX.kills), lost: Math.min(o.lost, battles * MAX.lost) };
}

async function count(db, r, headers) {
  const day = new Date().toISOString().slice(0, 10);
  const total = await db.prepare('SELECT reports FROM stat_day WHERE day = ?').bind(day).first();
  if (total && total.reports >= MAX.reports) return;

  const salt = await saltOf(db, day);
  const net = await hash(salt, network(headers.get('cf-connecting-ip') || ''));
  const who = net + await hash(salt, net + (headers.get('user-agent') || ''));
  let old = await db.prepare('SELECT reports, seconds, battles FROM stat_seen WHERE day = ? AND who = ?').bind(day, who).first();
  if (!old) {
    const { n } = await db.prepare("SELECT count(*) AS n FROM stat_seen WHERE day = ? AND who >= ? AND who < ? || 'g'").bind(day, net, net).first();
    if (n >= MAX.perAddress) return;
    old = { seconds: 0, battles: 0 };
  }
  const seconds = Math.min(r.seconds, MAX.daySeconds - old.seconds);
  const battles = Math.min(r.battles, MAX.dayBattles - old.battles);
  if (seconds <= 0) return;
  const { kills, lost } = battles < r.battles ? { kills: 0, lost: 0 } : r;

  const { reports } = await db.prepare(
    `INSERT INTO stat_seen (day, who, reports, seconds, battles) VALUES (?1, ?2, 1, ?3, ?4)
     ON CONFLICT DO UPDATE SET reports = reports + 1, seconds = seconds + ?3, battles = battles + ?4 RETURNING reports`,
  ).bind(day, who, seconds, battles).first();
  await db.prepare(
    `INSERT INTO stat_day (day, reports, players, seconds, battles, kills, lost) VALUES (?1, 1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT DO UPDATE SET reports = reports + 1, players = players + ?2, seconds = seconds + ?3,
       battles = battles + ?4, kills = kills + ?5, lost = lost + ?6`,
  ).bind(day, reports === 1 ? 1 : 0, seconds, battles, kills, lost).run();
}

/* The day's salt. The first report of a day makes it, and wipes the hashes and the salt of the days before. */
async function saltOf(db, day) {
  const get = () => db.prepare('SELECT salt FROM stat_salt WHERE day = ?').bind(day).first('salt');
  const salt = await get();
  if (salt) return salt;
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO stat_salt (day, salt) VALUES (?, ?)').bind(day, hex(crypto.getRandomValues(new Uint8Array(16)))),
    db.prepare('DELETE FROM stat_salt WHERE day < ?').bind(day),
    db.prepare('DELETE FROM stat_seen WHERE day < ?').bind(day),
  ]);
  return get();
}

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async (salt, text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + text))).slice(0, 16);

/* One household has a whole /64 of IPv6 addresses, and its devices change theirs during the day. */
export function network(ip) {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.split('::'), left = a ? a.split(':') : [], right = b ? b.split(':') : [];
  const all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return all.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '').toLowerCase()).join(':');
}

const DAY = /^\d{4}-\d\d-\d\d$/;

async function page(db, q) {
  const from = DAY.test(q.get('from')) ? q.get('from') : '0000-00-00', to = DAY.test(q.get('to')) ? q.get('to') : '9999-99-99';
  const { results: D } = await db.prepare('SELECT * FROM stat_day WHERE day BETWEEN ? AND ? ORDER BY day DESC').bind(from, to).all();
  const sum = k => D.reduce((a, d) => a + d[k], 0), n = v => v.toLocaleString('en-GB'), g = v => v.toLocaleString('de-DE');
  const most = Math.max(0, ...D.map(d => d.players)), all = sum('players'), hours = Math.round(sum('seconds') / 3600);
  const h = hours < 10 ? (sum('seconds') / 3600).toFixed(1) : n(hours);
  const kills = sum('kills'), lost = sum('lost'), battles = sum('battles');
  const en = `Generals of Centaurus so far: ${n(kills)} enemy ships destroyed, ${n(lost)} of our own lost, ${n(battles)} battles and ${n(hours)} hours played by at least ${n(most)} players. https://${HOST}`;
  const de = `Generals of Centaurus bisher: ${g(kills)} feindliche Schiffe zerstört, ${g(lost)} eigene verloren, ${g(battles)} Schlachten und ${g(hours)} Stunden Spielzeit von mindestens ${g(most)} Spielern. https://${HOST}`;
  const tile = (v, t) => `<div><b>${v}</b>${t}</div>`;
  const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex">
<title>Generals of Centaurus in numbers</title><style>
body{margin:0 auto;padding:32px 20px;max-width:860px;background:#070c16;color:#c9d6e6;font:16px/1.5 system-ui,sans-serif}h1,h2{color:#fff;font-weight:600}h2{margin-top:36px;font-size:20px}
.t{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.t div{padding:16px;border:1px solid #24344c;border-radius:10px;background:#0d1626}.t b{display:block;color:#fff;font-size:30px;line-height:1.2}
.s{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:7px 10px;border-bottom:1px solid #1b2940;text-align:right;white-space:nowrap}th:first-child,td:first-child{padding-left:0;text-align:left}
.p{padding:14px 16px;border-radius:10px;background:#0d1626;user-select:all;-webkit-user-select:all}a{color:#8fe6ff}small{color:#8fa3bb;font-size:14px}</style>
<h1>Generals of Centaurus in numbers</h1>${D.length ? `<p>${D[D.length - 1].day} to ${D[0].day}</p>
<div class="t">${tile(n(kills), 'enemy ships destroyed')}${tile(n(lost), 'own ships lost')}${tile(h, 'hours played')}${tile(n(battles), 'battles')}${tile(most === all ? n(all) : `${n(most)}–${n(all)}`, 'players')}</div>
<p><small>Players are counted anew each day, so somebody who comes back counts again. The true number lies between the busiest day and the sum of all days. People who share a connection and use the same browser count as one.</small></p>
<h2>Ready to post</h2><p class="p">${en}</p><p class="p" lang="de">${de}</p>
<h2>Day by day</h2><div class="s"><table><tr><th>Day (UTC)<th>Players<th>Hours<th>Battles<th>Destroyed<th>Lost</tr>${D.map(d => `<tr><td>${d.day}<td>${n(d.players)}<td>${(d.seconds / 3600).toFixed(1)}<td>${n(d.battles)}<td>${n(d.kills)}<td>${n(d.lost)}</tr>`).join('')}</table></div>` : '<p>Nothing counted yet.</p>'}<p><a href="/impressum#en">Impressum</a> · <a href="/privacy#en">Privacy</a></p></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } });
}
