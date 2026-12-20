/* Durable NANCYFLIX match-card storage. Supabase Storage is preferred; Firebase
 * Admin Storage is the fallback. Never report success for process-local memory. */
const crypto = require('crypto');
const admin = require('firebase-admin');
const MAX_BYTES = 1_600_000;
const hits = new Map();
const cards = new Map(); // warm-instance cache only; durable storage remains authoritative.

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
function firebaseBucket() {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || '';
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || '';
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!admin.apps.length) {
    if (!projectId || !clientEmail || !privateKey) return null;
    admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || undefined });
  }
  const app = admin.app();
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET || (app.options && app.options.storageBucket);
  if (!bucketName) return null;
  return admin.storage(app).bucket(bucketName);
}
function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  return null;
}
function cleanMatch(m) {
  m = m && typeof m === 'object' ? m : {};
  const clean = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  return { home: clean(m.home, 80) || 'Home', away: clean(m.away, 80) || 'Away',
    comp: clean(m.comp, 100) || 'Football', venue: clean(m.venue, 100),
    when: clean(m.when, 50), matchId: clean(m.matchId, 80), leagueId: clean(m.leagueId, 80) };
}
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return null; } }
  return await new Promise((resolve) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 2_500_000) { resolve(null); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}
async function supabasePut(path, buf, type) {
  const url = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return false;
  const bucket = 'share-cards';
  const headers = { Authorization: 'Bearer ' + key, apikey: key };
  try {
    await fetch(url + '/storage/v1/bucket', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: MAX_BYTES }) }).catch(() => {});
    const up = await fetch(url + '/storage/v1/object/' + bucket + '/' + path, { method: 'POST',
      headers: { ...headers, 'Content-Type': type, 'x-upsert': 'true', 'Cache-Control': 'public, max-age=604800' }, body: buf });
    return up.ok;
  } catch (e) { return false; }
}
async function firebasePut(path, buf, type) {
  try {
    const bucket = firebaseBucket(); if (!bucket) return false;
    await bucket.file('share-cards/' + path).save(buf, { resumable: false,
      metadata: { contentType: type, cacheControl: 'public, max-age=604800' } });
    return true;
  } catch (e) { return false; }
}
async function persist(path, buf, type) {
  if (await supabasePut(path, buf, type)) return 'supabase';
  if (await firebasePut(path, buf, type)) return 'firebase';
  return '';
}
async function fetchStored(path) {
  const url = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (url && key) {
    try { const r = await fetch(url + '/storage/v1/object/share-cards/' + path, { headers: { Authorization: 'Bearer ' + key, apikey: key } });
      if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch (e) {}
  }
  try {
    const bucket = firebaseBucket(); if (!bucket) return null;
    const file = bucket.file('share-cards/' + path); const [exists] = await file.exists();
    if (!exists) return null;
    const [buf] = await file.download(); return Buffer.from(buf);
  } catch (e) { return null; }
}
async function readImage(id) {
  const warm = cards.get(id); if (warm && warm.buf) return { buf: warm.buf, type: warm.type };
  for (const ext of ['jpg', 'png']) {
    const buf = await fetchStored(id + '.' + ext);
    if (buf && buf.length > 2000) return { buf, type: ext === 'png' ? 'image/png' : 'image/jpeg' };
  }
  return null;
}
async function readMetadata(id) {
  const warm = cards.get(id); if (warm && warm.match) return warm.match;
  const buf = await fetchStored(id + '.json');
  if (!buf) return null;
  try { return cleanMatch(JSON.parse(buf.toString('utf8'))); } catch (e) { return null; }
}
async function upload(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Use POST' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
  const now = Date.now(); const rate = hits.get(ip) || { n: 0, reset: now + 3600e3 };
  if (now > rate.reset) { rate.n = 0; rate.reset = now + 3600e3; }
  if (rate.n >= 40) return json(res, 429, { ok: false, error: 'Too many preview cards from this device. Try again later.' });
  const body = await readBody(req);
  if (!body || typeof body.data !== 'string') return json(res, 400, { ok: false, error: 'Send an image as data' });
  const comma = body.data.indexOf(','); const b64 = comma >= 0 ? body.data.slice(comma + 1) : body.data;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(b64.slice(0, 200))) return json(res, 400, { ok: false, error: 'Image data is not base64' });
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 2000) return json(res, 400, { ok: false, error: 'Image is too small' });
  if (buf.length > MAX_BYTES) return json(res, 413, { ok: false, error: 'Image is larger than 1.6 MB' });
  const type = sniff(buf); if (!type) return json(res, 415, { ok: false, error: 'Only JPEG or PNG images are accepted' });
  const id = crypto.randomBytes(9).toString('base64url'); const match = cleanMatch(body.match);
  const ext = type === 'image/png' ? 'png' : 'jpg';
  const imageStore = await persist(id + '.' + ext, buf, type);
  if (!imageStore) return json(res, 503, { ok: false, error: 'Match poster storage is not configured. Set Supabase Storage credentials or Firebase Admin credentials before sharing.' });
  const metaStore = await persist(id + '.json', Buffer.from(JSON.stringify(match)), 'application/json');
  if (!metaStore) return json(res, 503, { ok: false, error: 'Match details could not be stored. Please retry sharing.' });
  rate.n += 1; hits.set(ip, rate); cards.set(id, { buf, type, match, at: now });
  if (cards.size > 240) { const oldest = [...cards.entries()].sort((a, b) => a[1].at - b[1].at)[0]; if (oldest) cards.delete(oldest[0]); }
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(process.env.APP_URL || req.headers['x-forwarded-host'] || req.headers.host || '').replace(/\/+$/, '');
  const base = /^https?:\/\//i.test(host) ? host : (host ? proto + '://' + host : '');
  return json(res, 200, { ok: true, id, stored: imageStore + '+' + metaStore,
    image: '/api/share?img=1&id=' + id, url: base + '/s/' + id });
}
module.exports = { upload, readImage, readMetadata, _cards: cards };
