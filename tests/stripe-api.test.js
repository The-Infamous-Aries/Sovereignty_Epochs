/**
 * Unit tests for server/payments/stripe-api.js (task 6.1).
 * Full webhook idempotency / round-trip integration tests live in
 * tests/market-stripe.test.js (task 6.5).
 * Feature: market-elite-tokens
 */
'use strict';

var test = require('node:test');
var assert = require('node:assert');
var crypto = require('node:crypto');
var path = require('path');
var S = require(path.join(__dirname, '..', 'server', 'payments', 'stripe-api.js'));

test('encodeForm produces Stripe bracket-style nesting', function () {
  var form = S.encodeForm({
    line_items: [{ price: 'price_1', quantity: 2 }],
    mode: 'subscription',
    allow_promotion_codes: false,
  });
  assert.strictEqual(
    form,
    'line_items[0][price]=price_1&line_items[0][quantity]=2&mode=subscription&allow_promotion_codes=false'
  );
});

test('requireConfig names missing keys, never values', function () {
  var prevKey = process.env.STRIPE_SECRET_KEY;
  var prevWh = process.env.STRIPE_WEBHOOK_SECRET;
  process.env.STRIPE_SECRET_KEY = 'sk_test_value_aaa';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_value_bbb';
  delete process.env.STRIPE_PRICE_TOK4;
  var api = new S.StripeApi();
  assert.throws(
    function () { api.requireConfig(['STRIPE_PRICE_TOK4', 'STRIPE_PRICE_BRONZE']); },
    function (e) {
      return e.code === 'STRIPE_CONFIG_MISSING' &&
        e.message.indexOf('STRIPE_PRICE_TOK4') !== -1 &&
        e.message.indexOf('sk_test') === -1 &&
        e.message.indexOf('whsec') === -1;
    }
  );
  if (prevKey) process.env.STRIPE_SECRET_KEY = prevKey; else delete process.env.STRIPE_SECRET_KEY;
  if (prevWh) process.env.STRIPE_WEBHOOK_SECRET = prevWh; else delete process.env.STRIPE_WEBHOOK_SECRET;
});

test('webhook signature vector: valid HMAC verifies', function () {
  var secret = 'whsec_test_vector';
  var body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
  var t = Math.floor(Date.now() / 1000);
  var sig = crypto.createHmac('sha256', secret).update(t + '.' + body).digest('hex');
  assert.strictEqual(S.verifyWebhookSignature(body, 't=' + t + ',v1=' + sig, secret), true);
  // Buffer form of the same body
  assert.strictEqual(S.verifyWebhookSignature(Buffer.from(body), 't=' + t + ',v1=' + sig, secret), true);
  // multiple v1 components: any match wins
  var bad = 'f'.repeat(64);
  assert.strictEqual(S.verifyWebhookSignature(body, 't=' + t + ',v1=' + bad + ',v1=' + sig, secret), true);
});

test('webhook signature: tampering rejected', function () {
  var secret = 'whsec_test_vector';
  var body = '{"a":1}';
  var t = Math.floor(Date.now() / 1000);
  var sig = crypto.createHmac('sha256', secret).update(t + '.' + body).digest('hex');
  var header = 't=' + t + ',v1=' + sig;
  assert.strictEqual(S.verifyWebhookSignature(body + ' ', header, secret), false); // tampered body
  assert.strictEqual(S.verifyWebhookSignature(body, 't=' + t + ',v1=' + '0'.repeat(64), secret), false);
  assert.strictEqual(S.verifyWebhookSignature(body, header, 'whsec_other'), false);
  assert.strictEqual(S.verifyWebhookSignature(body, '', secret), false); // missing header
  assert.strictEqual(S.verifyWebhookSignature(body, 't=abc,v1=zz', secret), false); // malformed
});

test('webhook signature: stale timestamp rejected (clock skew > 5 min)', function () {
  var secret = 'whsec_test_vector';
  var body = '{"a":1}';
  var stale = Math.floor(Date.now() / 1000) - 700;
  var sig = crypto.createHmac('sha256', secret).update(stale + '.' + body).digest('hex');
  assert.strictEqual(S.verifyWebhookSignature(body, 't=' + stale + ',v1=' + sig, secret), false);
});

test('buildBundleLineItem / buildSubLineItem map env prices', function () {
  var prev = process.env.STRIPE_PRICE_TOK4;
  var prevG = process.env.STRIPE_PRICE_GOLD;
  process.env.STRIPE_PRICE_TOK4 = 'price_tok4';
  process.env.STRIPE_PRICE_GOLD = 'price_gold';
  assert.deepStrictEqual(S.buildBundleLineItem('tok4'), { price: 'price_tok4', quantity: 1 });
  assert.deepStrictEqual(S.buildSubLineItem('gold'), { price: 'price_gold', quantity: 1 });
  assert.throws(function () { S.buildBundleLineItem('tok99'); });
  assert.throws(function () { S.buildSubLineItem('platinum'); });
  if (prev) process.env.STRIPE_PRICE_TOK4 = prev; else delete process.env.STRIPE_PRICE_TOK4;
  if (prevG) process.env.STRIPE_PRICE_GOLD = prevG; else delete process.env.STRIPE_PRICE_GOLD;
});

test('request retries on 5xx/429, never on 4xx, typed errors', async function () {
  var calls;
  function mockFetch(sequence) {
    calls = 0;
    return function () {
      calls++;
      var r = sequence[Math.min(calls - 1, sequence.length - 1)];
      if (r === 'net') return Promise.reject(new Error('boom'));
      return Promise.resolve({ status: r.status, json: function () { return Promise.resolve(r.json || {}); } });
    };
  }
  var ok = { id: 'cs_1' };

  var a = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 500, json: {} }, { status: 200, json: ok }]) });
  assert.strictEqual((await a.request('GET', '/x')).id, 'cs_1');
  assert.strictEqual(calls, 2); // retried 5xx

  var b = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 429, json: {} }, { status: 200, json: ok }]) });
  await b.request('GET', '/x');
  assert.strictEqual(calls, 2); // retried 429

  var c = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 400, json: { error: { message: 'bad', code: 'card_declined' } } }]) });
  await assert.rejects(
    function () { return c.request('POST', '/x', { a: 1 }); },
    function (e) { return e.status === 400 && e.code === 'card_declined' && e.message === 'bad'; }
  );
  assert.strictEqual(calls, 1); // 4xx not retried

  var d = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 500, json: {} }]) });
  await assert.rejects(function () { return d.request('GET', '/x'); },
    function (e) { return e.status === 500; });
  assert.strictEqual(calls, 3); // exhausted 3 attempts

  var e = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch(['net']) });
  await assert.rejects(function () { return e.request('GET', '/x'); },
    function (err) { return err.code === 'STRIPE_NETWORK'; });
  assert.strictEqual(calls, 3);
});

test('createCheckoutSession assembles the Stripe form', async function () {
  var seen;
  var f = new S.StripeApi({
    secretKey: 'sk',
    fetchImpl: function (url, opts) {
      seen = { url: url, method: opts.method, body: opts.body, auth: opts.headers.Authorization };
      return Promise.resolve({ status: 200, json: function () { return Promise.resolve({ url: 'u' }); } });
    },
  });
  await f.createCheckoutSession({
    mode: 'subscription',
    lineItems: [{ price: 'p1', quantity: 1 }],
    successUrl: 'https://s',
    cancelUrl: 'https://c',
    clientReferenceId: 'acc1',
    metadata: { accountId: 'acc1', kind: 'sub', tier: 'gold' },
  });
  assert.strictEqual(seen.url, 'https://api.stripe.com/v1/checkout/sessions');
  assert.strictEqual(seen.method, 'POST');
  assert.ok(/^Bearer /.test(seen.auth));
  assert.ok(seen.body.indexOf('line_items[0][price]=p1') !== -1);
  assert.ok(seen.body.indexOf('line_items[0][quantity]=1') !== -1);
  assert.ok(seen.body.indexOf('metadata[accountId]=acc1') !== -1);
  assert.ok(seen.body.indexOf('allow_promotion_codes=false') !== -1);
});
