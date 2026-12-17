'use strict';
// Temporary self-check for task 6.1 — delete after use.
var crypto = require('node:crypto');
var S = require('../server/payments/stripe-api.js');
var api = new S.StripeApi();

var failures = 0;
function check(name, cond) {
  console.log((cond ? 'PASS' : 'FAIL') + '  ' + name);
  if (!cond) failures++;
}

// 1. encodeForm bracket-style nesting
var form = S.encodeForm({ line_items: [{ price: 'price_1', quantity: 2 }], mode: 'subscription', allow_promotion_codes: false });
check('encodeForm nesting', form === 'line_items[0][price]=price_1&line_items[0][quantity]=2&mode=subscription&allow_promotion_codes=false');

// 2. requireConfig names missing keys, never values
process.env.STRIPE_SECRET_KEY = 'sk_test_value_aaa';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_value_bbb';
delete process.env.STRIPE_PRICE_TOK4;
try {
  api.requireConfig(['STRIPE_PRICE_TOK4', 'STRIPE_PRICE_BRONZE']);
  check('requireConfig throws', false);
} catch (e) {
  check('requireConfig throws', e.code === 'STRIPE_CONFIG_MISSING');
  check('requireConfig lists key name', e.message.indexOf('STRIPE_PRICE_TOK4') !== -1);
  check('requireConfig never leaks values', e.message.indexOf('sk_test') === -1 && e.message.indexOf('whsec') === -1);
}

// 3. webhook signature vector
var secret = 'whsec_selfcheck123';
var body = JSON.stringify({ id: 'evt_test', type: 'checkout.session.completed' });
var t = Math.floor(Date.now() / 1000);
var sig = crypto.createHmac('sha256', secret).update(t + '.' + body).digest('hex');
var header = 't=' + t + ',v1=' + sig;
check('valid signature verifies', S.verifyWebhookSignature(body, header, secret) === true);
check('tampered body fails', S.verifyWebhookSignature(body + ' ', header, secret) === false);
check('tampered sig fails', S.verifyWebhookSignature(body, 't=' + t + ',v1=' + '0'.repeat(64), secret) === false);
check('wrong secret fails', S.verifyWebhookSignature(body, header, 'whsec_other') === false);
check('missing header fails', S.verifyWebhookSignature(body, '', secret) === false);
check('malformed header fails', S.verifyWebhookSignature(body, 't=abc,v1=zz', secret) === false);
var stale = Math.floor(Date.now() / 1000) - 700; // > 5 min old
var staleSig = crypto.createHmac('sha256', secret).update(stale + '.' + body).digest('hex');
check('stale timestamp rejected', S.verifyWebhookSignature(body, 't=' + stale + ',v1=' + staleSig, secret) === false);
// multiple v1: any match wins
var bad = 'f'.repeat(64);
check('multi-v1 any match', S.verifyWebhookSignature(body, 't=' + t + ',v1=' + bad + ',v1=' + sig, secret) === true);
// Buffer body
check('Buffer body verifies', S.verifyWebhookSignature(Buffer.from(body), header, secret) === true);

// 4. buildBundleLineItem / buildSubLineItem
process.env.STRIPE_PRICE_TOK4 = 'price_tok4';
check('buildBundleLineItem', JSON.stringify(S.buildBundleLineItem('tok4')) === '{"price":"price_tok4","quantity":1}');
try { S.buildBundleLineItem('tok99'); check('bad bundle throws', false); } catch (e) { check('bad bundle throws', true); }
process.env.STRIPE_PRICE_GOLD = 'price_gold';
check('buildSubLineItem', JSON.stringify(S.buildSubLineItem('gold')) === '{"price":"price_gold","quantity":1}');
try { S.buildSubLineItem('platinum'); check('bad tier throws', false); } catch (e) { check('bad tier throws', true); }

// 5. request: retries on 500/429/network, no retry on 4xx, typed errors
var calls;
function mockFetch(sequence) {
  calls = 0;
  return function (url, opts) {
    calls++;
    var r = sequence[Math.min(calls - 1, sequence.length - 1)];
    if (r === 'net') return Promise.reject(new Error('boom'));
    return Promise.resolve({
      status: r.status,
      json: function () { return Promise.resolve(r.json || {}); },
    });
  };
}
var okBody = { id: 'cs_test_1', url: 'https://x' };
(async function () {
  // 500 then 200 → retried, succeeds
  var a = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 500, json: { error: { message: 'm', code: 'e' } } }, { status: 200, json: okBody }]) });
  var r1 = await a.request('GET', '/x');
  check('retries 5xx then succeeds', r1.id === 'cs_test_1' && calls === 2);

  // 429 then 200 → retried
  var b = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 429, json: {} }, { status: 200, json: okBody }]) });
  await b.request('GET', '/x');
  check('retries 429', calls === 2);

  // 400 → no retry, typed error
  var c = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 400, json: { error: { message: 'bad', code: 'card_declined' } } }]) });
  try {
    await c.request('POST', '/x', { a: 1 });
    check('4xx throws', false);
  } catch (e) {
    check('4xx throws', e.status === 400 && e.code === 'card_declined' && e.message === 'bad');
    check('4xx not retried', calls === 1);
  }

  // persistent 500 → exhausts attempts, network-style typed error
  var d = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch([{ status: 500, json: {} }]) });
  try {
    await d.request('GET', '/x');
    check('persistent 5xx throws', false);
  } catch (e) {
    check('persistent 5xx throws', e.status === 500 && calls === 3);
  }

  // network error all 3 attempts
  var e2 = new S.StripeApi({ secretKey: 'sk', fetchImpl: mockFetch(['net']) });
  try {
    await e2.request('GET', '/x');
    check('network error throws', false);
  } catch (e) {
    check('network error throws', e.code === 'STRIPE_NETWORK' && calls === 3);
  }

  // createCheckoutSession form assembly (inspect the call)
  var seen;
  var f = new S.StripeApi({ secretKey: 'sk', fetchImpl: function (url, opts) {
    seen = { url: url, method: opts.method, body: opts.body, auth: (opts.headers.Authorization || '').slice(0, 7) };
    return Promise.resolve({ status: 200, json: function () { return Promise.resolve(okBody); } });
  } });
  await f.createCheckoutSession({
    mode: 'subscription',
    lineItems: [{ price: 'p1', quantity: 1 }],
    successUrl: 'https://s', cancelUrl: 'https://c',
    clientReferenceId: 'acc1',
    metadata: { accountId: 'acc1', kind: 'sub', tier: 'gold' },
  });
  check('checkout posts to /checkout/sessions', seen.url === 'https://api.stripe.com/v1/checkout/sessions' && seen.method === 'POST');
  check('checkout bearer auth', /^Bearer /.test(seen.auth));
  check('checkout line item encoded', seen.body.indexOf('line_items[0][price]=p1') !== -1 && seen.body.indexOf('line_items[0][quantity]=1') !== -1);
  check('metadata bracket encoded', seen.body.indexOf('metadata[accountId]=acc1') !== -1);
  check('promotion codes off', seen.body.indexOf('allow_promotion_codes=false') !== -1);

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : '\n' + failures + ' CHECKS FAILED');
  process.exit(failures === 0 ? 0 : 1);
})();
