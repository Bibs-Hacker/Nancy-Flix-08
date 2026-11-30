'use strict';

const { authenticate, firebaseApp } = require('../security');
const crypto = require('crypto');

const PRICES = Object.freeze({
  plus: Object.freeze({ monthly: 99, annual: 990 }),
  premium: Object.freeze({ monthly: 199, annual: 1990 }),
  super: Object.freeze({ monthly: 399, annual: 3990 })
});
const DAYS = Object.freeze({ monthly: 31, annual: 366 });
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization,Content-Type',
  'Cache-Control': 'no-store'
};

function bodyOf(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  return {};
}
function normalizePhone(value) {
  let phone = String(value || '').replace(/[\s()+-]/g, '');
  if (/^0[17]\d{8}$/.test(phone)) phone = '254' + phone.slice(1);
  if (/^\+[17]/.test(phone)) phone = '254' + phone.slice(1);
  return /^254[17]\d{8}$/.test(phone) ? phone : null;
}
function timestamp() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return p.year + p.month + p.day + p.hour + p.minute + p.second;
}
let cachedAccessToken = '';
let cachedAccessTokenUntil = 0;

function config() {
  const env = String(process.env.MPESA_ENV || 'sandbox').toLowerCase();
  if (!['sandbox', 'production'].includes(env)) throw new Error('mpesa_environment_invalid');
  const key = process.env.MPESA_CONSUMER_KEY;
  const secret = process.env.MPESA_CONSUMER_SECRET;
  const shortcode = process.env.MPESA_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY;
  const callback = process.env.MPESA_CALLBACK_URL;
  if (!key || !secret || !shortcode || !passkey || !callback) throw new Error('mpesa_not_configured');
  let callbackUrl;
  try { callbackUrl = new URL(callback); } catch (e) { throw new Error('mpesa_callback_url_invalid'); }
  if (callbackUrl.protocol !== 'https:' || callbackUrl.hostname !== 'nancy-flix-08.vercel.app' || callbackUrl.pathname !== '/api/mpesa/callback') {
    throw new Error('mpesa_callback_url_invalid');
  }
  const base = env === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
  return { env, key, secret, shortcode, passkey, callback: callbackUrl.toString(), base };
}
async function accessToken(cfg) {
  if (cachedAccessToken && cachedAccessTokenUntil > Date.now() + 60000) return cachedAccessToken;
  const auth = Buffer.from(cfg.key + ':' + cfg.secret).toString('base64');
  const response = await fetch(cfg.base + '/oauth/v1/generate?grant_type=client_credentials', {
    headers: { Authorization: 'Basic ' + auth, Accept: 'application/json' },
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) { const err = new Error('mpesa_oauth_failed'); err.publicCode = 'oauth_http_' + response.status; err.publicMessage = String(data.error_description || data.error || 'Daraja rejected the sandbox credentials'); throw err; }
  cachedAccessToken = data.access_token;
  cachedAccessTokenUntil = Date.now() + Math.max(60, Number(data.expires_in || 3599) - 60) * 1000;
  return cachedAccessToken;
}
async function darajaPost(cfg, path, token, payload) {
  const response = await fetch(cfg.base + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const err = new Error('mpesa_api_' + response.status); err.publicCode = String(data.errorCode || ('http_' + response.status)).slice(0,80); err.publicMessage = String(data.errorMessage || data.ResponseDescription || 'Daraja rejected the STK request').slice(0,240); throw err; }
  return data;
}
function firestore() {
  const admin = require('firebase-admin');
  return { admin, db: admin.firestore(firebaseApp(true)) };
}
function expiryFor(cycle, from = Date.now()) {
  return new Date(from + DAYS[cycle] * 864e5).toISOString();
}
async function saveEntitlement(db, payment) {
  const expires = expiryFor(payment.cycle, payment.paidAt || Date.now());
  await db.collection('entitlements').doc(payment.uid).set({
    email: payment.email,
    plan: payment.plan,
    tier: payment.plan,
    billing: payment.cycle === 'annual' ? 'y' : 'm',
    status: 'active',
    expires,
    customer: null,
    session: payment.checkoutRequestId,
    source: 'mpesa',
    updated_at: new Date().toISOString()
  }, { merge: true });
  return expires;
}
async function findPayment(db, checkoutRequestId) {
  const snap = await db.collection('mpesaTransactions').where('checkoutRequestId', '==', checkoutRequestId).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const data = doc.data() || {};
  return { ...data, ref: doc.ref, data };
}
async function verifyAndActivate(db, payment, checkoutRequestId) {
  if (payment.status === 'paid') return payment.expires || null;
  const cfg = config();
  const token = await accessToken(cfg);
  const time = timestamp();
  const password = Buffer.from(String(cfg.shortcode) + cfg.passkey + time).toString('base64');
  const query = await darajaPost(cfg, '/mpesa/stkpushquery/v1/query', token, {
    BusinessShortCode: cfg.shortcode,
    Password: password,
    Timestamp: time,
    CheckoutRequestID: checkoutRequestId
  });
  const code = String(query.ResultCode ?? '');
  if (code === '0') {
    const paidAt = Date.now();
    const expires = await saveEntitlement(db, { ...payment, checkoutRequestId, paidAt });
    await payment.ref.set({ status: 'paid', resultCode: 0, resultDesc: String(query.ResultDesc || 'Payment confirmed'), paidAt: new Date(paidAt).toISOString(), expires, updatedAt: new Date().toISOString() }, { merge: true });
    return expires;
  }
  if (code && code !== 'undefined' && code !== '1' && code !== '499') {
    await payment.ref.set({ status: 'failed', resultCode: code, resultDesc: String(query.ResultDesc || 'Payment was not completed'), updatedAt: new Date().toISOString() }, { merge: true });
    return null;
  }
  return null;
}

async function startStkPush(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  const actor = await authenticate(req);
  if (!actor) return res.status(401).json({ ok: false, error: 'sign_in_required' });
  if (actor.backend !== 'firebase') return res.status(400).json({ ok: false, error: 'firebase_account_required' });

  let input;
  try { input = bodyOf(req); } catch (e) { return res.status(400).json({ ok: false, error: 'invalid_json' }); }
  const plan = String(input.plan || '').toLowerCase();
  const cycle = String(input.cycle || '').toLowerCase();
  const phone = normalizePhone(input.phone);
  if (!Object.prototype.hasOwnProperty.call(PRICES, plan) || !Object.prototype.hasOwnProperty.call(DAYS, cycle) || !phone) {
    return res.status(400).json({ ok: false, error: 'invalid_checkout_details' });
  }

  let cfg;
  try { cfg = config(); } catch (e) {
    const reason = e.message === 'mpesa_callback_url_invalid' ? 'callback_url_invalid' : 'not_configured';
    const message = reason === 'callback_url_invalid' ? 'Set MPESA_CALLBACK_URL to https://nancy-flix-08.vercel.app/api/mpesa/callback.' : 'M-Pesa settings are incomplete in Vercel. Check MPESA_ENV, Consumer Key, Consumer Secret, Shortcode, Passkey and Callback URL.';
    return res.status(503).json({ ok: false, error: reason, diagnostic: reason, message });
  }
  try {
    const { db } = firestore();
    const ref = db.collection('mpesaTransactions').doc(crypto.randomUUID());
    const amount = PRICES[plan][cycle];
    await ref.set({ uid: actor.id, email: actor.email, plan, cycle, amount, currency: 'KES', phone, status: 'initiating', createdAt: new Date().toISOString(), environment: cfg.env });

    const token = await accessToken(cfg);
    const time = timestamp();
    const password = Buffer.from(String(cfg.shortcode) + cfg.passkey + time).toString('base64');
    const response = await darajaPost(cfg, '/mpesa/stkpush/v1/processrequest', token, {
      BusinessShortCode: cfg.shortcode,
      Password: password,
      Timestamp: time,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amount,
      PartyA: phone,
      PartyB: cfg.shortcode,
      PhoneNumber: phone,
      CallBackURL: cfg.callback,
      AccountReference: 'NANCYFLIX',
      TransactionDesc: 'NF ' + plan.toUpperCase() + ' ' + (cycle === 'annual' ? 'YR' : 'MO')
    });
    if (!response.CheckoutRequestID || !response.MerchantRequestID || String(response.ResponseCode) !== '0') {
      const reason = String(response.ResponseDescription || response.errorMessage || 'Daraja did not accept the STK request').slice(0,240);
      await ref.set({ status: 'failed', resultDesc: reason, darajaResponseCode: String(response.ResponseCode || ''), updatedAt: new Date().toISOString() }, { merge: true });
      return res.status(502).json({ ok: false, error: 'stk_request_rejected', diagnostic: String(response.ResponseCode || 'rejected'), message: reason });
    }
    await ref.set({ status: 'pending', checkoutRequestId: response.CheckoutRequestID, merchantRequestId: response.MerchantRequestID, responseDescription: String(response.ResponseDescription || 'STK push sent'), updatedAt: new Date().toISOString() }, { merge: true });
    return res.status(200).json({ ok: true, status: 'pending', checkoutRequestId: response.CheckoutRequestID, message: 'Payment prompt sent. Enter your M-Pesa PIN on your phone to approve.' });
  } catch (e) {
    const code = String(e && (e.publicCode || e.message) || 'unknown_error').slice(0,100);
    const safe = String(e && (e.publicMessage || e.message) || 'Unknown M-Pesa service error').slice(0,240);
    console.error('[NancyFlix M-Pesa] STK initiation failed:', code, safe);
    let message = 'M-Pesa service could not start the prompt. Check the payment configuration and try again.';
    if (code === 'mpesa_not_configured') message = 'M-Pesa settings are incomplete in Vercel. Check all six MPESA environment variables.';
    else if (code === 'mpesa_callback_url_invalid') message = 'The callback URL in Vercel is incorrect. It must end in /api/mpesa/callback.';
    else if (code.indexOf('oauth_http_') === 0) message = 'Daraja authentication failed (' + code + '). Confirm that the Consumer Key and Secret belong to the selected Sandbox/Production environment and that the app has M-Pesa Express enabled.';
    else if (code.indexOf('mpesa_api_') === 0) message = 'Daraja rejected the STK request (' + code + '): ' + safe;
    else if (code === 'mpesa_oauth_failed') message = 'Daraja did not return an access token. Check the Consumer Key and Secret and Daraja app product access.';
    else if (code === 'Firebase: Error (auth/invalid-credential).' || code.toLowerCase().includes('private key')) message = 'NancyFlix could not access its Firebase payment records. Check the existing Firebase Admin environment variables in Vercel.';
    return res.status(503).json({ ok: false, error: 'mpesa_service_error', diagnostic: code, message });
  }
}

async function callback(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ResultCode: 1, ResultDesc: 'Method not allowed' });
  let payload;
  try { payload = bodyOf(req); } catch (e) { return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' }); }
  const stk = payload && payload.Body && payload.Body.stkCallback;
  const checkoutRequestId = String(stk && stk.CheckoutRequestID || '');
  if (!checkoutRequestId) return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  try {
    const { db } = firestore();
    const payment = await findPayment(db, checkoutRequestId);
    if (!payment) return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
    if (Number(stk.ResultCode) !== 0) {
      await payment.ref.set({ status: 'failed', resultCode: Number(stk.ResultCode), resultDesc: String(stk.ResultDesc || 'Payment cancelled or failed'), updatedAt: new Date().toISOString() }, { merge: true });
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }
    const metadata = Array.isArray(stk.CallbackMetadata && stk.CallbackMetadata.Item) ? stk.CallbackMetadata.Item.reduce((out, item) => { if (item && ['Amount','MpesaReceiptNumber','TransactionDate','PhoneNumber'].includes(item.Name)) out[item.Name] = item.Value; return out; }, {}) : {};
    const callbackMatches = String(stk.MerchantRequestID || '') === String(payment.merchantRequestId || '') &&
      metadata.Amount != null && Number(metadata.Amount) === Number(payment.amount) &&
      metadata.PhoneNumber != null && String(metadata.PhoneNumber) === String(payment.phone) &&
      !!String(metadata.MpesaReceiptNumber || '').trim();
    if (!callbackMatches) {
      await payment.ref.set({ status: 'review', resultDesc: 'Callback details did not match the original request; membership was not activated', updatedAt: new Date().toISOString() }, { merge: true });
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }
    await payment.ref.set({ callbackReceived: true, callbackReceivedAt: new Date().toISOString(), callbackMetadata: metadata }, { merge: true });
    // Confirm the callback against Safaricom's STK Query API before granting access.
    await verifyAndActivate(db, payment, checkoutRequestId).catch(() => null);
  } catch (e) {
    // Always acknowledge callbacks; the signed-in app can retry server-side status verification.
  }
  return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
}

async function paymentStatus(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  const actor = await authenticate(req);
  if (!actor || actor.backend !== 'firebase') return res.status(401).json({ ok: false, error: 'sign_in_required' });
  const checkoutRequestId = String((req.query || {}).checkoutRequestId || '');
  if (!/^ws_[A-Za-z0-9_-]{8,180}$/.test(checkoutRequestId)) return res.status(400).json({ ok: false, error: 'invalid_checkout_id' });
  try {
    const { db } = firestore();
    const payment = await findPayment(db, checkoutRequestId);
    if (!payment || payment.data.uid !== actor.id) return res.status(404).json({ ok: false, error: 'payment_not_found' });
    if (payment.data.status === 'pending') {
      await verifyAndActivate(db, payment, checkoutRequestId).catch(() => null);
      const refreshed = await findPayment(db, checkoutRequestId);
      if (refreshed) payment.data = refreshed.data;
    }
    const d = payment.data;
    return res.status(200).json({ ok: true, status: d.status || 'pending', plan: d.plan, cycle: d.cycle, expires: d.expires || null, amount: d.amount, currency: 'KES', resultDesc: d.resultDesc || d.responseDescription || null });
  } catch (e) {
    return res.status(503).json({ ok: false, error: 'status_unavailable' });
  }
}

module.exports = async function mpesaHandler(req, res) {
  Object.entries(CORS).forEach(([key, value]) => res.setHeader(key, value));
  if (req.method === 'OPTIONS') return res.status(204).end();
  const action = String((req.query || {}).action || '');
  if (action === 'callback') return callback(req, res);
  if (action === 'status') return paymentStatus(req, res);
  if (action === 'stkpush') return startStkPush(req, res);
  return res.status(404).json({ ok: false, error: 'unknown_mpesa_action' });
};
module.exports.PRICES = PRICES;
module.exports.normalizePhone = normalizePhone;
module.exports.expiryFor = expiryFor;
