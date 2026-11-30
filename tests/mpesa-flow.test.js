const assert = require('node:assert/strict');
const Module = require('node:module');
const originalLoad = Module._load;
const docs = new Map();
const entitlements = new Map();
const makeRef = (collection, id) => ({
  id,
  async set(value, options) { const key = collection + '/' + id; docs.set(key, Object.assign({}, options && options.merge ? docs.get(key) || {} : {}, value)); },
  async get() { const value = docs.get(collection + '/' + id); return { exists: !!value, data: () => value }; }
});
const db = {
  collection(name) {
    return {
      doc(id) {
        const ref = makeRef(name, id);
        if (name === 'entitlements') ref.set = async (value, options) => { entitlements.set(id, Object.assign({}, options && options.merge ? entitlements.get(id) || {} : {}, value)); };
        return ref;
      },
      where(field, op, value) {
        return { limit() { return { async get() {
          const found = [];
          for (const [key, data] of docs.entries()) if (key.startsWith(name + '/') && data[field] === value) found.push({ ref: makeRef(name, key.slice(name.length + 1)), data: () => data });
          return { empty: !found.length, docs: found };
        } }; } };
      }
    };
  }
};
Module._load = function (name, parent, isMain) {
  if (name === '../security' && parent.filename.endsWith('/lib/handlers/mpesa.js')) return { authenticate: async () => ({ id: 'user-123', email: 'tester@example.com', backend: 'firebase' }), firebaseApp: () => ({ name: 'fake' }) };
  if (name === 'firebase-admin') return { firestore: () => db };
  return originalLoad.apply(this, arguments);
};
const mpesa = require('../lib/handlers/mpesa');
const savedFetch = global.fetch;
const env = { MPESA_ENV: process.env.MPESA_ENV, MPESA_CONSUMER_KEY: process.env.MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET: process.env.MPESA_CONSUMER_SECRET, MPESA_SHORTCODE: process.env.MPESA_SHORTCODE, MPESA_PASSKEY: process.env.MPESA_PASSKEY, MPESA_CALLBACK_URL: process.env.MPESA_CALLBACK_URL };
Object.assign(process.env, {
  MPESA_ENV: 'sandbox', MPESA_CONSUMER_KEY: 'sandbox-key', MPESA_CONSUMER_SECRET: 'sandbox-secret',
  MPESA_SHORTCODE: '174379', MPESA_PASSKEY: 'sandbox-passkey',
  MPESA_CALLBACK_URL: 'https://nancy-flix-08.vercel.app/api/mpesa/callback'
});
let stkPayload;
global.fetch = async (url, options = {}) => {
  if (String(url).includes('/oauth/v1/generate')) return { ok: true, json: async () => ({ access_token: 'test-access-token', expires_in: 3599 }) };
  if (String(url).includes('/mpesa/stkpush/v1/processrequest')) { stkPayload = JSON.parse(options.body); return { ok: true, json: async () => ({ ResponseCode: '0', ResponseDescription: 'Success. Request accepted for processing', MerchantRequestID: 'merchant-123', CheckoutRequestID: 'ws_CO_301120261234567890' }) }; }
  if (String(url).includes('/mpesa/stkpushquery/v1/query')) return { ok: true, json: async () => ({ ResponseCode: '0', ResultCode: '0', ResultDesc: 'The service request is processed successfully' }) };
  throw new Error('Unexpected mocked URL: ' + url);
};
const response = () => ({ headers: {}, statusCode: 200, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.statusCode = c; return this; }, json(v) { this.body = v; return this; }, end() { return this; } });
(async () => {
  const started = response();
  await mpesa({ method: 'POST', query: { action: 'stkpush' }, headers: { authorization: 'Bearer verified-user-token' }, body: { plan: 'premium', cycle: 'annual', phone: '0712345678' } }, started);
  assert.equal(started.statusCode, 200);
  assert.equal(started.body.ok, true);
  assert.equal(stkPayload.Amount, 1990);
  assert.equal(stkPayload.PhoneNumber, '254712345678');
  assert.equal(stkPayload.CallBackURL, 'https://nancy-flix-08.vercel.app/api/mpesa/callback');

  const callbackResponse = response();
  await mpesa({ method: 'POST', query: { action: 'callback' }, headers: {}, body: { Body: { stkCallback: {
    MerchantRequestID: 'merchant-123', CheckoutRequestID: started.body.checkoutRequestId, ResultCode: 0,
    ResultDesc: 'The service request is processed successfully',
    CallbackMetadata: { Item: [ { Name: 'Amount', Value: 1990 }, { Name: 'MpesaReceiptNumber', Value: 'TESTRECEIPT1' }, { Name: 'PhoneNumber', Value: 254712345678 } ] }
  } } } }, callbackResponse);
  assert.equal(callbackResponse.statusCode, 200);

  const checked = response();
  await mpesa({ method: 'GET', query: { action: 'status', checkoutRequestId: started.body.checkoutRequestId }, headers: { authorization: 'Bearer verified-user-token' } }, checked);
  assert.equal(checked.statusCode, 200);
  assert.equal(checked.body.status, 'paid');
  assert.equal(checked.body.plan, 'premium');
  assert.equal(checked.body.cycle, 'annual');
  assert.equal(entitlements.get('user-123').plan, 'premium');
  assert.equal(entitlements.get('user-123').billing, 'y');
  assert.equal(entitlements.get('user-123').source, 'mpesa');
  console.log('Mocked M-Pesa flow passed: authenticated STK request, fixed KES amount, Kenyan phone normalization, callback matching, Daraja STK Query confirmation and Firebase entitlement activation. No live payment was made.');
})().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => {
  global.fetch = savedFetch;
  Module._load = originalLoad;
  for (const [key, value] of Object.entries(env)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
});
