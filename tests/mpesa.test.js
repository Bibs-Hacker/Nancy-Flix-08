const assert = require('node:assert/strict');
const mpesa = require('../lib/handlers/mpesa');
assert.deepEqual(mpesa.PRICES, {
  plus: { monthly: 99, annual: 990 },
  premium: { monthly: 199, annual: 1990 },
  super: { monthly: 399, annual: 3990 }
});
assert.equal(mpesa.normalizePhone('0712345678'), '254712345678');
assert.equal(mpesa.normalizePhone('0112345678'), '254112345678');
assert.equal(mpesa.normalizePhone('+254 712 345 678'), '254712345678');
assert.equal(mpesa.normalizePhone('254712345678'), '254712345678');
assert.equal(mpesa.normalizePhone('071234567'), null);
assert.equal(mpesa.normalizePhone('1234567890'), null);
const start = Date.UTC(2026, 0, 1);
assert.equal(mpesa.expiryFor('monthly', start), new Date(start + 31 * 864e5).toISOString());
assert.equal(mpesa.expiryFor('annual', start), new Date(start + 366 * 864e5).toISOString());
console.log('M-Pesa pricing, Kenyan phone normalization and membership expiry checks passed.');
