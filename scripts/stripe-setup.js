'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

// ── Environment check ─────────────────────────────────────────────────────────

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
if (!STRIPE_SECRET_KEY) {
  console.error('Error: STRIPE_SECRET_KEY is not set in your .env file.');
  console.error('Add it to .env before running this script:');
  console.error('  STRIPE_SECRET_KEY=sk_test_...');
  process.exit(1);
}

// ── Stripe REST helper ────────────────────────────────────────────────────────

/**
 * POST to the Stripe API using native fetch (Node ≥18).
 * @param {string} path   e.g. '/v1/products'
 * @param {object} params flat key/value pairs to URL-encode
 * @returns {Promise<object>} parsed JSON response
 */
async function stripePost(path, params) {
  const url = 'https://api.stripe.com' + path;
  const body = new URLSearchParams(params).toString();

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + STRIPE_SECRET_KEY,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  const data = await res.json();

  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || JSON.stringify(data);
    throw new Error('Stripe ' + res.status + ' on ' + path + ': ' + msg);
  }

  return data;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  // ── 1. Create products ──────────────────────────────────────────────────────

  console.log('Creating Stripe products…');

  const subProduct = await stripePost('/v1/products', {
    name: 'Sovereignty Epochs Elite Subscription',
    description: 'Bronze, Silver, and Gold Elite subscription tiers for Sovereignty Epochs.',
  });
  console.log('  ✓ Subscription product created:', subProduct.id);

  const bundleProduct = await stripePost('/v1/products', {
    name: 'Sovereignty Epochs Token Bundle',
    description: 'Token bundles for Sovereignty Epochs.',
  });
  console.log('  ✓ Token bundle product created:', bundleProduct.id);

  // ── 2. Create subscription prices (recurring, monthly) ─────────────────────

  console.log('\nCreating subscription prices…');

  const bronzePrice = await stripePost('/v1/prices', {
    product: subProduct.id,
    currency: 'usd',
    unit_amount: '500',
    nickname: 'Bronze – Elite 30 days',
    'recurring[interval]': 'month',
  });
  console.log('  ✓ Bronze price created:', bronzePrice.id);

  const silverPrice = await stripePost('/v1/prices', {
    product: subProduct.id,
    currency: 'usd',
    unit_amount: '1000',
    nickname: 'Silver – Elite 30d + 2 Tokens',
    'recurring[interval]': 'month',
  });
  console.log('  ✓ Silver price created:', silverPrice.id);

  const goldPrice = await stripePost('/v1/prices', {
    product: subProduct.id,
    currency: 'usd',
    unit_amount: '2000',
    nickname: 'Gold – Elite 30d + 6 Tokens + Keys/Chests',
    'recurring[interval]': 'month',
  });
  console.log('  ✓ Gold price created:', goldPrice.id);

  // ── 3. Create one-time token bundle prices ──────────────────────────────────

  console.log('\nCreating token bundle prices…');

  const tok1Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '500',
    nickname: '1 Token',
  });
  console.log('  ✓ tok1 price created:', tok1Price.id);

  const tok2Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '1000',
    nickname: '2 Tokens',
  });
  console.log('  ✓ tok2 price created:', tok2Price.id);

  const tok3Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '1500',
    nickname: '3 Tokens',
  });
  console.log('  ✓ tok3 price created:', tok3Price.id);

  const tok4Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '2000',
    nickname: '4 Tokens (+1 Free = 5 Total)',
  });
  console.log('  ✓ tok4 price created:', tok4Price.id);

  const tok8Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '4000',
    nickname: '8 Tokens (+3 Free = 11 Total)',
  });
  console.log('  ✓ tok8 price created:', tok8Price.id);

  const tok12Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '6000',
    nickname: '12 Tokens (+5 Free = 17 Total)',
  });
  console.log('  ✓ tok12 price created:', tok12Price.id);

  const tok16Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '8000',
    nickname: '16 Tokens (+7 Free = 23 Total)',
  });
  console.log('  ✓ tok16 price created:', tok16Price.id);

  const tok20Price = await stripePost('/v1/prices', {
    product: bundleProduct.id,
    currency: 'usd',
    unit_amount: '10000',
    nickname: '20 Tokens (+10 Free = 30 Total)',
  });
  console.log('  ✓ tok20 price created:', tok20Price.id);

  // ── 4. Print env block ──────────────────────────────────────────────────────

  console.log('\n========================================');
  console.log('Add these lines to your .env file:');
  console.log('========================================');
  console.log('STRIPE_PRICE_BRONZE=' + bronzePrice.id);
  console.log('STRIPE_PRICE_SILVER=' + silverPrice.id);
  console.log('STRIPE_PRICE_GOLD=' + goldPrice.id);
  console.log('STRIPE_PRICE_TOK1=' + tok1Price.id);
  console.log('STRIPE_PRICE_TOK2=' + tok2Price.id);
  console.log('STRIPE_PRICE_TOK3=' + tok3Price.id);
  console.log('STRIPE_PRICE_TOK4=' + tok4Price.id);
  console.log('STRIPE_PRICE_TOK8=' + tok8Price.id);
  console.log('STRIPE_PRICE_TOK12=' + tok12Price.id);
  console.log('STRIPE_PRICE_TOK16=' + tok16Price.id);
  console.log('STRIPE_PRICE_TOK20=' + tok20Price.id);
  console.log('========================================');
}

main().catch(function (e) {
  console.error(e.message);
  process.exit(1);
});
