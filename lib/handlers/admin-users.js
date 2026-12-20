/* Secure admin-only Firebase Authentication directory + missing-profile repair. */
const admin = require('firebase-admin');
const DEFAULT_ADMINS = ['merabnoels@gmail.com','bridah888@gmail.com','achiengnancy65@gmail.com','devbriannova@gmail.com'];
function admins() {
  const extra = String(process.env.NANCYFLIX_ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  return [...new Set(DEFAULT_ADMINS.concat(extra))];
}
function appInstance() {
  if (!admin.apps.length) {
    const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || '';
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || '';
    const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
    if (!projectId || !clientEmail || !privateKey) throw new Error('Firebase Admin credentials are not configured on this deployment.');
    admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || undefined });
  }
  return admin.app();
}
function send(res, status, data) { res.statusCode = status; res.setHeader('Content-Type','application/json; charset=utf-8'); res.setHeader('Cache-Control','no-store'); return res.end(JSON.stringify(data)); }
module.exports = async function handler(req, res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method !== 'GET') return send(res,405,{ok:false,error:'Use GET'});
  const header = String(req.headers.authorization || '');
  const token = header.match(/^Bearer\s+(.+)$/i);
  if (!token) return send(res,401,{ok:false,error:'Sign in as an administrator first.'});
  let app;
  try { app = appInstance(); } catch (e) { return send(res,503,{ok:false,error:e.message}); }
  let decoded;
  try { decoded = await admin.auth(app).verifyIdToken(token[1], true); }
  catch (e) { return send(res,401,{ok:false,error:'Your admin session has expired. Sign in again.'}); }
  const email = String(decoded.email || '').toLowerCase();
  if (decoded.email_verified !== true || !admins().includes(email)) return send(res,403,{ok:false,error:'Verified administrator access is required.'});
  try {
    const auth = admin.auth(app); const db = admin.firestore(app); let pageToken; const all=[]; let reconciled=0;
    do {
      const page = await auth.listUsers(1000, pageToken); pageToken = page.pageToken;
      let batch = db.batch(); let writes=0;
      const snapshots = await Promise.all(page.users.map(async u => ({ user:u, snap:await db.collection('users').doc(u.uid).get() })));
      for (const entry of snapshots) {
        const u=entry.user; const ref = db.collection('users').doc(u.uid); const snap = entry.snap;
        const created = u.metadata && u.metadata.creationTime ? Date.parse(u.metadata.creationTime) : Date.now();
        const last = u.metadata && u.metadata.lastSignInTime ? Date.parse(u.metadata.lastSignInTime) : 0;
        if (!snap.exists) {
          batch.set(ref, { id:u.uid, email:String(u.email||'').toLowerCase(), name:u.displayName || String(u.email||'').split('@')[0],
            gender:'unspecified', avatar:u.photoURL || null, settings:{}, notifications:[], history:[], is_admin:false,
            created_at:created, last_login:last || created }, { merge:true });
          writes++; reconciled++;
        } else {
          const d=snap.data()||{}; const patch={};
          if (!d.id) patch.id=u.uid;
          if (!d.email && u.email) patch.email=String(u.email).toLowerCase();
          if (!d.name) patch.name=u.displayName || String(u.email||'').split('@')[0];
          if (!d.created_at) patch.created_at=created;
          if (Object.keys(patch).length) { batch.set(ref,patch,{merge:true}); writes++; reconciled++; }
        }
        if (writes >= 450) { await batch.commit(); batch=db.batch(); writes=0; }
        const d=snap.exists ? (snap.data()||{}) : { name:u.displayName || String(u.email||'').split('@')[0], email:u.email, gender:'unspecified', created_at:created };
        all.push({ id:u.uid, name:d.name || u.displayName || String(u.email||'').split('@')[0], email:String(u.email||d.email||'').toLowerCase(),
          gender:d.gender || 'unspecified', avatar:d.avatar || u.photoURL || null, settings:d.settings || {},
          created_at:d.created_at || created, last_sign_in:last || d.last_login || 0,
          emailVerified:!!u.emailVerified, disabled:!!u.disabled, isAdmin:admins().includes(String(u.email||'').toLowerCase()) });
      }
      if (writes) await batch.commit();
    } while (pageToken);
    const millis = v => v && typeof v.toMillis === 'function' ? v.toMillis() : (typeof v === 'number' ? v : (v ? Date.parse(v) || 0 : 0));
    all.forEach(u => { u.created_at=millis(u.created_at); u.last_sign_in=millis(u.last_sign_in); });
    all.sort((a,b)=>Number(b.created_at||0)-Number(a.created_at||0));
    return send(res,200,{ok:true,total:all.length,reconciled,users:all});
  } catch (e) {
    return send(res,503,{ok:false,error:'Could not reconcile registered members: '+String(e.message||e).slice(0,220)});
  }
};
