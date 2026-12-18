<<<<<<< HEAD
/**
 * server/payments/stripe-api.js
 * Minimal Stripe REST client for Sovereignty Epochs.
 *
 * Uses Node >= 24 native fetch only — NO stripe-sdk dependency.
 * Responsibilities (spec market-elite-tokens, design §Components/4, task 6.1):
 *   - _requireConfig(...keys): throws listing missing env key NAMES (never values)
 *   - _request(method, path, params): form-encoded POST/GET/DELETE with
 *     AbortController 10s timeout, up to 3 attempts on network/5xx (not 4xx),
 *     parsed-JSON result, throws {status, message, stripe_code}
 *   - createCheckoutSession / retrieveSession / createCustomer /
 *     retrieveSubscription / cancelSubscription
 *   - static verifyWebhookSignature: HMAC-SHA256 over `${t}.${rawBody}`,
 *     timing-safe compare against each v1; throws on failure;
 *     returns { event, timestamp } on success
 *   - buildBundleLineItem / buildSubLineItem mapping bundle/tier → STRIPE_PRICE_* env
 *
 * Task 6.1 only: no server.js wiring (6.4), no webhook routing (6.2).
 */

'use strict';

var crypto = require('node:crypto');

var API_BASE = 'https://api.stripe.com/v1';
var DEFAULT_TIMEOUT_MS = 10_000;
var DEFAULT_MAX_ATTEMPTS = 3;
var CLOCK_SKEW_TOLERANCE_S = 300; // ±5 minutes

var SUB_TIER_PRICE_ENV = {
  bronze: 'STRIPE_PRICE_BRONZE',
  silver: 'STRIPE_PRICE_SILVER',
  gold:   'STRIPE_PRICE_GOLD',
};

function envKeyForBundle(bundleId) {
  // tok1 → STRIPE_PRICE_TOK1, tok20 → STRIPE_PRICE_TOK20
  var m = /^tok(\d+)$/.exec(bundleId);
  if (!m) throw new Error('Unknown bundle id: ' + bundleId);
  return 'STRIPE_PRICE_TOK' + m[1];
}

// ── Form encoding ─────────────────────────────────────────────────────────────

/**
 * Encode params into application/x-www-form-urlencoded.
 * Nested objects/arrays use Stripe bracket-style keys:
 *   { a: { b: 1 } }  →  a[b]=1
 *   array element    →  a[0][key]=val
 */
function encodeForm(params, prefix, parts) {
  if (params === null || params === undefined) return;
  if (Array.isArray(params)) {
    for (var i = 0; i < params.length; i++) {
      encodeForm(params[i], prefix + '[' + i + ']', parts);
    }
    return;
  }
  if (typeof params === 'object') {
    var keys = Object.keys(params);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var key = prefix ? prefix + '[' + k + ']' : k;
      encodeForm(params[k], key, parts);
    }
    return;
  }
  if (typeof params === 'boolean') {
    params = params ? 'true' : 'false';
  }
  parts.push(encodeKey(prefix) + '=' + encodeURIComponent(String(params)));
}

// Keep Stripe's bracket-style path chars literal in key portion only.
function encodeKey(key) {
  return encodeURIComponent(key).replace(/%5B/gi, '[').replace(/%5D/gi, ']');
}

function buildForm(params) {
  var parts = [];
  encodeForm(params, '', parts);
  return parts.join('&');
}

// ── StripeApi class ───────────────────────────────────────────────────────────

var StripeApi = (function () {
  /**
   * @param {object} [opts]
   * @param {string} [opts.secretKey]      defaults to process.env.STRIPE_SECRET_KEY
   * @param {string} [opts.webhookSecret]  defaults to process.env.STRIPE_WEBHOOK_SECRET
   * @param {number} [opts.timeoutMs]
   * @param {number} [opts.maxAttempts]
   * @param {function} [opts.fetchImpl]    injectable fetch for tests
   */
  function StripeApi(opts) {
    opts = opts || {};
    this.secretKey     = opts.secretKey     || process.env.STRIPE_SECRET_KEY     || null;
    this.webhookSecret = opts.webhookSecret || process.env.STRIPE_WEBHOOK_SECRET || null;
    this.timeoutMs     = opts.timeoutMs  != null ? opts.timeoutMs  : DEFAULT_TIMEOUT_MS;
    this.maxAttempts   = opts.maxAttempts != null ? opts.maxAttempts : DEFAULT_MAX_ATTEMPTS;
    this._fetchImpl    = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    if (typeof this._fetchImpl !== 'function') {
      throw new Error('Native fetch unavailable (Node >= 24 required)');
    }
  }

  /**
   * Throw an error listing the NAMES of required-but-missing config keys.
   * Never includes the values. (Req 1.10 / 1.11.)
   * @param {...string} keys  env var names that must be non-empty
   */
  StripeApi.prototype._requireConfig = function () {
    var keys = Array.prototype.slice.call(arguments);
    var missing = [];
    if (!this.secretKey) missing.push('STRIPE_SECRET_KEY');
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!process.env[k]) missing.push(k);
    }
    if (missing.length > 0) {
      throw new Error('Missing Stripe configuration: ' + missing.join(', '));
    }
    return true;
  };

  /**
   * Core request. Returns parsed JSON on 2xx; throws on failure.
   * Retries up to maxAttempts on network failure or 5xx; never on 4xx.
   * Throws { status, message, stripe_code } on final error.
   */
  StripeApi.prototype._request = async function (method, path, params) {
    if (!this.secretKey) {
      var e0 = new Error('Missing Stripe configuration: STRIPE_SECRET_KEY');
      e0.status = 500; e0.stripe_code = 'config_missing';
      throw e0;
    }
    var url = path.startsWith('http') ? path : API_BASE + path;
    var body = null;
    if (params && Object.keys(params).length > 0) {
      if (method === 'GET') {
        url += (url.indexOf('?') === -1 ? '?' : '&') + buildForm(params);
      } else {
        body = buildForm(params);
      }
    }

    var attempt = 0;
    var self = this;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      attempt++;
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, self.timeoutMs);
      var res = null;
      var networkError = null;
      try {
        res = await self._fetchImpl(url, {
          method: method,
          headers: {
            'Authorization': 'Bearer ' + self.secretKey,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body,
          signal: controller.signal,
        });
      } catch (err) {
        networkError = err;
      } finally {
        clearTimeout(timer);
      }

      if (networkError) {
        if (attempt < self.maxAttempts) continue;
        var ne = new Error(
          'Stripe network error after ' + attempt + ' attempt(s): ' + (networkError.message || 'fetch failed')
        );
        ne.status = 0;
        ne.stripe_code = 'network_error';
        throw ne;
      }

      var json = null;
      try { json = await res.json(); } catch (_) { json = null; }

      if (res.status >= 200 && res.status < 300) return json;

      // Retry on 5xx or 429 (rate limited), never on other 4xx
      var retryable = res.status >= 500 || res.status === 429;
      if (retryable && attempt < self.maxAttempts) continue;

      var msg = (json && json.error && json.error.message) ||
        ('Stripe API error ' + res.status + ' on ' + method + ' ' + path);
      var code = (json && json.error && json.error.code) || null;
      var apiErr = new Error(msg);
      apiErr.status = res.status;
      apiErr.message = msg;
      apiErr.stripe_code = code;
      throw apiErr;
    }
  };

  /** POST /v1/checkout/sessions — mode 'payment' | 'subscription'. */
  StripeApi.prototype.createCheckoutSession = async function (o) {
    if (!o || (o.mode !== 'payment' && o.mode !== 'subscription')) {
      var e = new Error('mode must be "payment" or "subscription"');
      e.status = 400; e.stripe_code = 'invalid_mode';
      throw e;
    }
    if (!Array.isArray(o.lineItems) || o.lineItems.length === 0) {
      var e2 = new Error('lineItems must be a non-empty array');
      e2.status = 400; e2.stripe_code = 'invalid_line_items';
      throw e2;
    }
    if (!o.successUrl || !o.cancelUrl) {
      var e3 = new Error('successUrl and cancelUrl are required');
      e3.status = 400; e3.stripe_code = 'invalid_urls';
      throw e3;
    }
    var form = {
      mode:        o.mode,
      success_url: o.successUrl,
      cancel_url:  o.cancelUrl,
    };
    // Encode line items bracket-style
    for (var i = 0; i < o.lineItems.length; i++) {
      form['line_items[' + i + '][price]']    = o.lineItems[i].price;
      form['line_items[' + i + '][quantity]'] = o.lineItems[i].quantity != null
        ? o.lineItems[i].quantity : 1;
    }
    if (o.customerId)        form.customer              = o.customerId;
    if (o.clientReferenceId) form.client_reference_id   = o.clientReferenceId;
    if (o.metadata) {
      var mk = Object.keys(o.metadata);
      for (var j = 0; j < mk.length; j++) {
        form['metadata[' + mk[j] + ']'] = String(o.metadata[mk[j]]);
      }
    }
    return this._request('POST', '/checkout/sessions', form);
  };

  /** GET /v1/checkout/sessions/{id} with payment_intent expanded. */
  StripeApi.prototype.retrieveSession = function (id) {
    return this._request('GET', '/checkout/sessions/' + encodeURIComponent(id), {
      'expand[]': 'payment_intent',
    });
  };

  /** POST /v1/customers. */
  StripeApi.prototype.createCustomer = function (email, name) {
    return this._request('POST', '/customers', { email: email, name: name });
  };

  /** GET /v1/subscriptions/{id}. */
  StripeApi.prototype.retrieveSubscription = function (id) {
    return this._request('GET', '/subscriptions/' + encodeURIComponent(id), {});
  };

  /** DELETE /v1/subscriptions/{id}. */
  StripeApi.prototype.cancelSubscription = function (id) {
    return this._request('DELETE', '/subscriptions/' + encodeURIComponent(id), {});
  };

  return StripeApi;
})();

// ── Webhook signature verification ───────────────────────────────────────────

/**
 * Parse a Stripe-Signature header: "t=...,v1=...,v1=...".
 * Returns { t: number, v1s: string[] } or null when malformed/missing.
 */
function parseSignatureHeader(header) {
  if (typeof header !== 'string' || header.length === 0) return null;
  var t = null;
  var v1s = [];
  var parts = header.split(',');
  for (var i = 0; i < parts.length; i++) {
    var eq = parts[i].indexOf('=');
    if (eq === -1) continue;
    var k = parts[i].slice(0, eq).trim();
    var v = parts[i].slice(eq + 1).trim();
    if (k === 't') {
      if (!/^\d+$/.test(v)) return null;
      t = parseInt(v, 10);
    } else if (k === 'v1') {
      if (!/^[0-9a-f]{64}$/i.test(v)) return null;
      v1s.push(v.toLowerCase());
    }
  }
  if (t === null || v1s.length === 0) return null;
  return { t: t, v1s: v1s };
}

/**
 * Verify a Stripe webhook signature (Req 1.2 / 1.3).
 *
 * Parse `Stripe-Signature` header: `t=TIMESTAMP,v1=SIG,...`
 * Build signed payload: `${t}.${rawBody}` (rawBody coerced to string)
 * HMAC-SHA256 over that payload with webhookSecret
 * timing-safe compare against each v1 value
 * Clock skew: reject if |Date.now()/1000 - t| > 300
 *
 * @param {string|Buffer} rawBody         exact bytes Stripe delivered
 * @param {string}        signatureHeader value of the Stripe-Signature header
 * @param {string}        webhookSecret   whsec_...
 * @returns {{ event: object, timestamp: number }}
 * @throws {Error} with message 'Invalid webhook signature' on any failure
 */
StripeApi.verifyWebhookSignature = function (rawBody, signatureHeader, webhookSecret) {
  var parsed = parseSignatureHeader(signatureHeader);
  if (!parsed) throw new Error('Invalid webhook signature');

  // Clock skew check
  var nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - parsed.t) > CLOCK_SKEW_TOLERANCE_S) {
    throw new Error('Invalid webhook signature');
  }

  // Build signed payload: `${t}.${rawBody}` where rawBody coerced to string
  var bodyStr = typeof rawBody === 'string' ? rawBody : String(rawBody);
  var signedPayload = parsed.t + '.' + bodyStr;

  var computed = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload)
    .digest('hex');

  var computedBuf = Buffer.from(computed, 'hex');
  var matched = false;
  for (var i = 0; i < parsed.v1s.length; i++) {
    var sigBuf = Buffer.from(parsed.v1s[i], 'hex');
    if (computedBuf.length === sigBuf.length &&
        crypto.timingSafeEqual(computedBuf, sigBuf)) {
      matched = true;
      break;
    }
  }
  if (!matched) throw new Error('Invalid webhook signature');

  return { event: JSON.parse(bodyStr), timestamp: Number(parsed.t) };
};

// ── Line item helpers ─────────────────────────────────────────────────────────

/**
 * Build a checkout line item for a token bundle.
 * bundleId → STRIPE_PRICE_TOK{n} env var.
 */
function buildBundleLineItem(bundleId) {
  var envKey = envKeyForBundle(bundleId);
  var price = process.env[envKey];
  if (!price) {
    var e = new Error('Missing Stripe configuration: ' + envKey);
    e.status = 500; e.stripe_code = 'config_missing';
    throw e;
  }
  return { price: price, quantity: 1 };
}

/**
 * Build a checkout line item for an Elite subscription tier.
 * tier ∈ bronze|silver|gold → STRIPE_PRICE_BRONZE/SILVER/GOLD.
 */
function buildSubLineItem(tier) {
  var envKey = SUB_TIER_PRICE_ENV[tier];
  if (!envKey) {
    var e = new Error('Unknown subscription tier: ' + tier);
    e.status = 400; e.stripe_code = 'invalid_tier';
    throw e;
  }
  var price = process.env[envKey];
  if (!price) {
    var e2 = new Error('Missing Stripe configuration: ' + envKey);
    e2.status = 500; e2.stripe_code = 'config_missing';
    throw e2;
  }
  return { price: price, quantity: 1 };
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  StripeApi:  StripeApi,
  stripeApi:  new StripeApi(),
  buildBundleLineItem: buildBundleLineItem,
  buildSubLineItem:    buildSubLineItem,
  // expose form encoder for tests / webhooks
  encodeForm: buildForm,
};

// ── Self-test (node server/payments/stripe-api.js) ───────────────────────────

if (require.main === module) {
  (function runSelfTest() {
    var secret  = 'whsec_test123';
    var payload = '{"test":true}';
    var ts      = 1234567890;

    // Compute HMAC manually
    var signedPayload = ts + '.' + payload;
    var expectedSig = crypto
      .createHmac('sha256', secret)
      .update(signedPayload)
      .digest('hex');

    // Build a valid Stripe-Signature header
    var header = 't=' + ts + ',v1=' + expectedSig;

    // Test 1: valid signature should succeed (we stub the clock skew check
    // by temporarily overriding Date.now for the duration of the call,
    // since the timestamp is fixed at 1234567890)
    var origDateNow = Date.now;
    Date.now = function () { return ts * 1000; }; // freeze clock to ts
    try {
      var result = StripeApi.verifyWebhookSignature(payload, header, secret);
      if (!result || typeof result.event !== 'object' || result.timestamp !== ts) {
        process.stderr.write('FAIL: expected { event, timestamp } return value\n');
        process.exit(1);
      }
      if (result.event.test !== true) {
        process.stderr.write('FAIL: event body not parsed correctly\n');
        process.exit(1);
      }
    } finally {
      Date.now = origDateNow;
    }

    // Test 2: tampered body should throw
    var threw = false;
    Date.now = function () { return ts * 1000; };
    try {
      StripeApi.verifyWebhookSignature('{"test":false}', header, secret);
    } catch (e) {
      threw = true;
      if (e.message !== 'Invalid webhook signature') {
        process.stderr.write('FAIL: wrong error message: ' + e.message + '\n');
        process.exit(1);
      }
    } finally {
      Date.now = origDateNow;
    }
    if (!threw) {
      process.stderr.write('FAIL: tampered body should have thrown\n');
      process.exit(1);
    }

    // Test 3: tampered signature should throw
    var tamperedHeader = 't=' + ts + ',v1=' + expectedSig.replace(/^./, function (c) {
      return c === 'a' ? 'b' : 'a';
    });
    var threw2 = false;
    Date.now = function () { return ts * 1000; };
    try {
      StripeApi.verifyWebhookSignature(payload, tamperedHeader, secret);
    } catch (e) {
      threw2 = true;
    } finally {
      Date.now = origDateNow;
    }
    if (!threw2) {
      process.stderr.write('FAIL: tampered signature should have thrown\n');
      process.exit(1);
    }

    process.stdout.write('Signature tests passed\n');
    process.exit(0);
  })();
}
=======
/**
 * server/payments/stripe-api.js
 * Minimal Stripe REST client for Sovereignty Epochs.
 *
 * Uses Node >= 24 native fetch only — NO stripe-sdk dependency.
 * Responsibilities (spec market-elite-tokens, design §Components/4, task 6.1):
 *   - _requireConfig(...keys): throws listing missing env key NAMES (never values)
 *   - _request(method, path, params): form-encoded POST/GET/DELETE with
 *     AbortController 10s timeout, up to 3 attempts on network/5xx (not 4xx),
 *     parsed-JSON result, throws {status, message, stripe_code}
 *   - createCheckoutSession / retrieveSession / createCustomer /
 *     retrieveSubscription / cancelSubscription
 *   - static verifyWebhookSignature: HMAC-SHA256 over `${t}.${rawBody}`,
 *     timing-safe compare against each v1; throws on failure;
 *     returns { event, timestamp } on success
 *   - buildBundleLineItem / buildSubLineItem mapping bundle/tier → STRIPE_PRICE_* env
 *
 * Task 6.1 only: no server.js wiring (6.4), no webhook routing (6.2).
 */

'use strict';

var crypto = require('node:crypto');

var API_BASE = 'https://api.stripe.com/v1';
var DEFAULT_TIMEOUT_MS = 10_000;
var DEFAULT_MAX_ATTEMPTS = 3;
var CLOCK_SKEW_TOLERANCE_S = 300; // ±5 minutes

var SUB_TIER_PRICE_ENV = {
  bronze: 'STRIPE_PRICE_BRONZE',
  silver: 'STRIPE_PRICE_SILVER',
  gold:   'STRIPE_PRICE_GOLD',
};

function envKeyForBundle(bundleId) {
  // tok1 → STRIPE_PRICE_TOK1, tok20 → STRIPE_PRICE_TOK20
  var m = /^tok(\d+)$/.exec(bundleId);
  if (!m) throw new Error('Unknown bundle id: ' + bundleId);
  return 'STRIPE_PRICE_TOK' + m[1];
}

// ── Form encoding ─────────────────────────────────────────────────────────────

/**
 * Encode params into application/x-www-form-urlencoded.
 * Nested objects/arrays use Stripe bracket-style keys:
 *   { a: { b: 1 } }  →  a[b]=1
 *   array element    →  a[0][key]=val
 */
function encodeForm(params, prefix, parts) {
  if (params === null || params === undefined) return;
  if (Array.isArray(params)) {
    for (var i = 0; i < params.length; i++) {
      encodeForm(params[i], prefix + '[' + i + ']', parts);
    }
    return;
  }
  if (typeof params === 'object') {
    var keys = Object.keys(params);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var key = prefix ? prefix + '[' + k + ']' : k;
      encodeForm(params[k], key, parts);
    }
    return;
  }
  if (typeof params === 'boolean') {
    params = params ? 'true' : 'false';
  }
  parts.push(encodeKey(prefix) + '=' + encodeURIComponent(String(params)));
}

// Keep Stripe's bracket-style path chars literal in key portion only.
function encodeKey(key) {
  return encodeURIComponent(key).replace(/%5B/gi, '[').replace(/%5D/gi, ']');
}

function buildForm(params) {
  var parts = [];
  encodeForm(params, '', parts);
  return parts.join('&');
}

// ── StripeApi class ───────────────────────────────────────────────────────────

var StripeApi = (function () {
  /**
   * @param {object} [opts]
   * @param {string} [opts.secretKey]      defaults to process.env.STRIPE_SECRET_KEY
   * @param {string} [opts.webhookSecret]  defaults to process.env.STRIPE_WEBHOOK_SECRET
   * @param {number} [opts.timeoutMs]
   * @param {number} [opts.maxAttempts]
   * @param {function} [opts.fetchImpl]    injectable fetch for tests
   */
  function StripeApi(opts) {
    opts = opts || {};
    this.secretKey     = opts.secretKey     || process.env.STRIPE_SECRET_KEY     || null;
    this.webhookSecret = opts.webhookSecret || process.env.STRIPE_WEBHOOK_SECRET || null;
    this.timeoutMs     = opts.timeoutMs  != null ? opts.timeoutMs  : DEFAULT_TIMEOUT_MS;
    this.maxAttempts   = opts.maxAttempts != null ? opts.maxAttempts : DEFAULT_MAX_ATTEMPTS;
    this._fetchImpl    = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    if (typeof this._fetchImpl !== 'function') {
      throw new Error('Native fetch unavailable (Node >= 24 required)');
    }
  }

  /**
   * Throw an error listing the NAMES of required-but-missing config keys.
   * Never includes the values. (Req 1.10 / 1.11.)
   * @param {...string} keys  env var names that must be non-empty
   */
  StripeApi.prototype._requireConfig = function () {
    var keys = Array.prototype.slice.call(arguments);
    var missing = [];
    if (!this.secretKey) missing.push('STRIPE_SECRET_KEY');
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!process.env[k]) missing.push(k);
    }
    if (missing.length > 0) {
      throw new Error('Missing Stripe configuration: ' + missing.join(', '));
    }
    return true;
  };

  /**
   * Core request. Returns parsed JSON on 2xx; throws on failure.
   * Retries up to maxAttempts on network failure or 5xx; never on 4xx.
   * Throws { status, message, stripe_code } on final error.
   */
  StripeApi.prototype._request = async function (method, path, params) {
    if (!this.secretKey) {
      var e0 = new Error('Missing Stripe configuration: STRIPE_SECRET_KEY');
      e0.status = 500; e0.stripe_code = 'config_missing';
      throw e0;
    }
    var url = path.startsWith('http') ? path : API_BASE + path;
    var body = null;
    if (params && Object.keys(params).length > 0) {
      if (method === 'GET') {
        url += (url.indexOf('?') === -1 ? '?' : '&') + buildForm(params);
      } else {
        body = buildForm(params);
      }
    }

    var attempt = 0;
    var self = this;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      attempt++;
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, self.timeoutMs);
      var res = null;
      var networkError = null;
      try {
        res = await self._fetchImpl(url, {
          method: method,
          headers: {
            'Authorization': 'Bearer ' + self.secretKey,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body,
          signal: controller.signal,
        });
      } catch (err) {
        networkError = err;
      } finally {
        clearTimeout(timer);
      }

      if (networkError) {
        if (attempt < self.maxAttempts) continue;
        var ne = new Error(
          'Stripe network error after ' + attempt + ' attempt(s): ' + (networkError.message || 'fetch failed')
        );
        ne.status = 0;
        ne.stripe_code = 'network_error';
        throw ne;
      }

      var json = null;
      try { json = await res.json(); } catch (_) { json = null; }

      if (res.status >= 200 && res.status < 300) return json;

      // Retry on 5xx or 429 (rate limited), never on other 4xx
      var retryable = res.status >= 500 || res.status === 429;
      if (retryable && attempt < self.maxAttempts) continue;

      var msg = (json && json.error && json.error.message) ||
        ('Stripe API error ' + res.status + ' on ' + method + ' ' + path);
      var code = (json && json.error && json.error.code) || null;
      var apiErr = new Error(msg);
      apiErr.status = res.status;
      apiErr.message = msg;
      apiErr.stripe_code = code;
      throw apiErr;
    }
  };

  /** POST /v1/checkout/sessions — mode 'payment' | 'subscription'. */
  StripeApi.prototype.createCheckoutSession = async function (o) {
    if (!o || (o.mode !== 'payment' && o.mode !== 'subscription')) {
      var e = new Error('mode must be "payment" or "subscription"');
      e.status = 400; e.stripe_code = 'invalid_mode';
      throw e;
    }
    if (!Array.isArray(o.lineItems) || o.lineItems.length === 0) {
      var e2 = new Error('lineItems must be a non-empty array');
      e2.status = 400; e2.stripe_code = 'invalid_line_items';
      throw e2;
    }
    if (!o.successUrl || !o.cancelUrl) {
      var e3 = new Error('successUrl and cancelUrl are required');
      e3.status = 400; e3.stripe_code = 'invalid_urls';
      throw e3;
    }
    var form = {
      mode:        o.mode,
      success_url: o.successUrl,
      cancel_url:  o.cancelUrl,
    };
    // Encode line items bracket-style
    for (var i = 0; i < o.lineItems.length; i++) {
      form['line_items[' + i + '][price]']    = o.lineItems[i].price;
      form['line_items[' + i + '][quantity]'] = o.lineItems[i].quantity != null
        ? o.lineItems[i].quantity : 1;
    }
    if (o.customerId)        form.customer              = o.customerId;
    if (o.clientReferenceId) form.client_reference_id   = o.clientReferenceId;
    if (o.metadata) {
      var mk = Object.keys(o.metadata);
      for (var j = 0; j < mk.length; j++) {
        form['metadata[' + mk[j] + ']'] = String(o.metadata[mk[j]]);
      }
    }
    return this._request('POST', '/checkout/sessions', form);
  };

  /** GET /v1/checkout/sessions/{id} with payment_intent expanded. */
  StripeApi.prototype.retrieveSession = function (id) {
    return this._request('GET', '/checkout/sessions/' + encodeURIComponent(id), {
      'expand[]': 'payment_intent',
    });
  };

  /** POST /v1/customers. */
  StripeApi.prototype.createCustomer = function (email, name) {
    return this._request('POST', '/customers', { email: email, name: name });
  };

  /** GET /v1/subscriptions/{id}. */
  StripeApi.prototype.retrieveSubscription = function (id) {
    return this._request('GET', '/subscriptions/' + encodeURIComponent(id), {});
  };

  /** DELETE /v1/subscriptions/{id}. */
  StripeApi.prototype.cancelSubscription = function (id) {
    return this._request('DELETE', '/subscriptions/' + encodeURIComponent(id), {});
  };

  return StripeApi;
})();

// ── Webhook signature verification ───────────────────────────────────────────

/**
 * Parse a Stripe-Signature header: "t=...,v1=...,v1=...".
 * Returns { t: number, v1s: string[] } or null when malformed/missing.
 */
function parseSignatureHeader(header) {
  if (typeof header !== 'string' || header.length === 0) return null;
  var t = null;
  var v1s = [];
  var parts = header.split(',');
  for (var i = 0; i < parts.length; i++) {
    var eq = parts[i].indexOf('=');
    if (eq === -1) continue;
    var k = parts[i].slice(0, eq).trim();
    var v = parts[i].slice(eq + 1).trim();
    if (k === 't') {
      if (!/^\d+$/.test(v)) return null;
      t = parseInt(v, 10);
    } else if (k === 'v1') {
      if (!/^[0-9a-f]{64}$/i.test(v)) return null;
      v1s.push(v.toLowerCase());
    }
  }
  if (t === null || v1s.length === 0) return null;
  return { t: t, v1s: v1s };
}

/**
 * Verify a Stripe webhook signature (Req 1.2 / 1.3).
 *
 * Parse `Stripe-Signature` header: `t=TIMESTAMP,v1=SIG,...`
 * Build signed payload: `${t}.${rawBody}` (rawBody coerced to string)
 * HMAC-SHA256 over that payload with webhookSecret
 * timing-safe compare against each v1 value
 * Clock skew: reject if |Date.now()/1000 - t| > 300
 *
 * @param {string|Buffer} rawBody         exact bytes Stripe delivered
 * @param {string}        signatureHeader value of the Stripe-Signature header
 * @param {string}        webhookSecret   whsec_...
 * @returns {{ event: object, timestamp: number }}
 * @throws {Error} with message 'Invalid webhook signature' on any failure
 */
StripeApi.verifyWebhookSignature = function (rawBody, signatureHeader, webhookSecret) {
  var parsed = parseSignatureHeader(signatureHeader);
  if (!parsed) throw new Error('Invalid webhook signature');

  // Clock skew check
  var nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - parsed.t) > CLOCK_SKEW_TOLERANCE_S) {
    throw new Error('Invalid webhook signature');
  }

  // Build signed payload: `${t}.${rawBody}` where rawBody coerced to string
  var bodyStr = typeof rawBody === 'string' ? rawBody : String(rawBody);
  var signedPayload = parsed.t + '.' + bodyStr;

  var computed = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload)
    .digest('hex');

  var computedBuf = Buffer.from(computed, 'hex');
  var matched = false;
  for (var i = 0; i < parsed.v1s.length; i++) {
    var sigBuf = Buffer.from(parsed.v1s[i], 'hex');
    if (computedBuf.length === sigBuf.length &&
        crypto.timingSafeEqual(computedBuf, sigBuf)) {
      matched = true;
      break;
    }
  }
  if (!matched) throw new Error('Invalid webhook signature');

  return { event: JSON.parse(bodyStr), timestamp: Number(parsed.t) };
};

// ── Line item helpers ─────────────────────────────────────────────────────────

/**
 * Build a checkout line item for a token bundle.
 * bundleId → STRIPE_PRICE_TOK{n} env var.
 */
function buildBundleLineItem(bundleId) {
  var envKey = envKeyForBundle(bundleId);
  var price = process.env[envKey];
  if (!price) {
    var e = new Error('Missing Stripe configuration: ' + envKey);
    e.status = 500; e.stripe_code = 'config_missing';
    throw e;
  }
  return { price: price, quantity: 1 };
}

/**
 * Build a checkout line item for an Elite subscription tier.
 * tier ∈ bronze|silver|gold → STRIPE_PRICE_BRONZE/SILVER/GOLD.
 */
function buildSubLineItem(tier) {
  var envKey = SUB_TIER_PRICE_ENV[tier];
  if (!envKey) {
    var e = new Error('Unknown subscription tier: ' + tier);
    e.status = 400; e.stripe_code = 'invalid_tier';
    throw e;
  }
  var price = process.env[envKey];
  if (!price) {
    var e2 = new Error('Missing Stripe configuration: ' + envKey);
    e2.status = 500; e2.stripe_code = 'config_missing';
    throw e2;
  }
  return { price: price, quantity: 1 };
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  StripeApi:  StripeApi,
  stripeApi:  new StripeApi(),
  buildBundleLineItem: buildBundleLineItem,
  buildSubLineItem:    buildSubLineItem,
  // expose form encoder for tests / webhooks
  encodeForm: buildForm,
};

// ── Self-test (node server/payments/stripe-api.js) ───────────────────────────

if (require.main === module) {
  (function runSelfTest() {
    var secret  = 'whsec_test123';
    var payload = '{"test":true}';
    var ts      = 1234567890;

    // Compute HMAC manually
    var signedPayload = ts + '.' + payload;
    var expectedSig = crypto
      .createHmac('sha256', secret)
      .update(signedPayload)
      .digest('hex');

    // Build a valid Stripe-Signature header
    var header = 't=' + ts + ',v1=' + expectedSig;

    // Test 1: valid signature should succeed (we stub the clock skew check
    // by temporarily overriding Date.now for the duration of the call,
    // since the timestamp is fixed at 1234567890)
    var origDateNow = Date.now;
    Date.now = function () { return ts * 1000; }; // freeze clock to ts
    try {
      var result = StripeApi.verifyWebhookSignature(payload, header, secret);
      if (!result || typeof result.event !== 'object' || result.timestamp !== ts) {
        process.stderr.write('FAIL: expected { event, timestamp } return value\n');
        process.exit(1);
      }
      if (result.event.test !== true) {
        process.stderr.write('FAIL: event body not parsed correctly\n');
        process.exit(1);
      }
    } finally {
      Date.now = origDateNow;
    }

    // Test 2: tampered body should throw
    var threw = false;
    Date.now = function () { return ts * 1000; };
    try {
      StripeApi.verifyWebhookSignature('{"test":false}', header, secret);
    } catch (e) {
      threw = true;
      if (e.message !== 'Invalid webhook signature') {
        process.stderr.write('FAIL: wrong error message: ' + e.message + '\n');
        process.exit(1);
      }
    } finally {
      Date.now = origDateNow;
    }
    if (!threw) {
      process.stderr.write('FAIL: tampered body should have thrown\n');
      process.exit(1);
    }

    // Test 3: tampered signature should throw
    var tamperedHeader = 't=' + ts + ',v1=' + expectedSig.replace(/^./, function (c) {
      return c === 'a' ? 'b' : 'a';
    });
    var threw2 = false;
    Date.now = function () { return ts * 1000; };
    try {
      StripeApi.verifyWebhookSignature(payload, tamperedHeader, secret);
    } catch (e) {
      threw2 = true;
    } finally {
      Date.now = origDateNow;
    }
    if (!threw2) {
      process.stderr.write('FAIL: tampered signature should have thrown\n');
      process.exit(1);
    }

    process.stdout.write('Signature tests passed\n');
    process.exit(0);
  })();
}
>>>>>>> origin/main
