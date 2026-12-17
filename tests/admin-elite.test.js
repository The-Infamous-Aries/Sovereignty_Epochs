'use strict';

const test   = require('node:test');
const assert = require('node:assert/strict');

const { EliteSystemInstance } = require('../systems/Market/elite-system.js');
const { syncAdminElite } = require('../server/admin-system.js');

const DAY_MS = 86400000;

// Test 1: grantAdminElite creates admin tier with far future expiry
test('grantAdminElite creates admin tier with far future expiry', () => {
  const now = Date.now();
  const elite = EliteSystemInstance.grantAdminElite(null, now);
  assert.strictEqual(elite.tier, 'admin');
  assert.strictEqual(elite._adminGranted, true);
  assert.ok(elite.expiresAt > now + 365 * DAY_MS);
});

// Test 2: revokeAdminElite revokes immediately with no grace
test('revokeAdminElite revokes immediately with no grace', () => {
  const now = Date.now();
  const elite1 = EliteSystemInstance.grantAdminElite(null, now);
  const elite2 = EliteSystemInstance.revokeAdminElite(elite1, now);
  assert.strictEqual(elite2.expiresAt, now);
  assert.strictEqual(elite2._adminGranted, false);
});

// Test 3: isAdminGranted returns true for admin elite
test('isAdminGranted returns true for admin elite', () => {
  const now = Date.now();
  const elite1 = EliteSystemInstance.grantAdminElite(null, now);
  const elite2 = EliteSystemInstance.revokeAdminElite(elite1, now);
  assert.strictEqual(EliteSystemInstance.isAdminGranted(elite1), true);
  assert.strictEqual(EliteSystemInstance.isAdminGranted(elite2), false);
});

// Test 4: grantDays preserves _adminGranted flag and admin tier
test('grantDays preserves _adminGranted flag and admin tier', () => {
  const now = Date.now();
  const elite1 = EliteSystemInstance.grantAdminElite(null, now);
  const elite2 = EliteSystemInstance.grantDays(elite1, 30, now);
  assert.strictEqual(elite2._adminGranted, true);
  assert.strictEqual(elite2.tier, 'admin');
});

// Test 5: syncAdminElite grants admin elite for level 1 (Owner)
test('syncAdminElite grants admin elite for level 1 (Owner)', () => {
  const now = Date.now();
  const account = { elite: null };
  syncAdminElite(account, 1, EliteSystemInstance, now);
  assert.strictEqual(account.elite.tier, 'admin');
  assert.strictEqual(account.elite._adminGranted, true);
});

// Test 6: syncAdminElite grants admin elite for level 2 (Watcher)
test('syncAdminElite grants admin elite for level 2 (Watcher)', () => {
  const now = Date.now();
  const account = { elite: null };
  syncAdminElite(account, 2, EliteSystemInstance, now);
  assert.strictEqual(account.elite.tier, 'admin');
  assert.strictEqual(account.elite._adminGranted, true);
});

// Test 7: syncAdminElite grants admin elite for level 3 (Exterminator)
test('syncAdminElite grants admin elite for level 3 (Exterminator)', () => {
  const now = Date.now();
  const account = { elite: null };
  syncAdminElite(account, 3, EliteSystemInstance, now);
  assert.strictEqual(account.elite.tier, 'admin');
  assert.strictEqual(account.elite._adminGranted, true);
});

// Test 8: syncAdminElite revokes admin elite for level 0
test('syncAdminElite revokes admin elite for level 0', () => {
  const now = Date.now();
  const account = { elite: EliteSystemInstance.grantAdminElite(null, now) };
  syncAdminElite(account, 0, EliteSystemInstance, now);
  assert.strictEqual(account.elite.expiresAt, now);
  assert.strictEqual(account.elite._adminGranted, false);
});

// Test 9: syncAdminElite revokes admin elite for level 4 (Proof Reader)
test('syncAdminElite revokes admin elite for level 4 (Proof Reader)', () => {
  const now = Date.now();
  const account = { elite: EliteSystemInstance.grantAdminElite(null, now) };
  syncAdminElite(account, 4, EliteSystemInstance, now);
  assert.strictEqual(account.elite.expiresAt, now);
  assert.strictEqual(account.elite._adminGranted, false);
});

// Test 10: syncAdminElite revokes admin elite for level 5 (Karen)
test('syncAdminElite revokes admin elite for level 5 (Karen)', () => {
  const now = Date.now();
  const account = { elite: EliteSystemInstance.grantAdminElite(null, now) };
  syncAdminElite(account, 5, EliteSystemInstance, now);
  assert.strictEqual(account.elite.expiresAt, now);
  assert.strictEqual(account.elite._adminGranted, false);
});

// Test 11: syncAdminElite preserves tenureDays
test('syncAdminElite preserves tenureDays', () => {
  const now = Date.now();
  const account = { elite: { ...EliteSystemInstance.grantAdminElite(null, now), tenureDays: 100 } };
  syncAdminElite(account, 2, EliteSystemInstance, now);
  assert.strictEqual(account.elite.tenureDays, 100);
});

// Test 12: syncAdminElite preserves cosmeticPrefs
test('syncAdminElite preserves cosmeticPrefs', () => {
  const now = Date.now();
  const prefs = { theme: 'dark', nameColor: '#ff0000' };
  const account = { elite: { ...EliteSystemInstance.grantAdminElite(null, now), cosmeticPrefs: prefs } };
  syncAdminElite(account, 2, EliteSystemInstance, now);
  assert.strictEqual(account.elite.cosmeticPrefs, prefs);
});

// Test 13: syncAdminElite preserves purchased tier when revoking
test('syncAdminElite preserves purchased tier when revoking', () => {
  const now = Date.now();
  const account = { 
    elite: { 
      ...EliteSystemInstance.grantAdminElite(null, now),
      _purchasedTier: 'gold'
    } 
  };
  syncAdminElite(account, 4, EliteSystemInstance, now);
  assert.strictEqual(account.elite.tier, 'gold');
  assert.strictEqual(account.elite._adminGranted, false);
});

// Test 14: Admin elite accrues tenure while active
test('Admin elite accrues tenure while active', () => {
  const now = Date.now();
  const elite = EliteSystemInstance.grantAdminElite(null, now);
  const updated = EliteSystemInstance.accrueTenure(elite, now);
  assert.strictEqual(updated.tenureDays, 1);
});

// Test 15: Admin elite does not accrue tenure when not active
test('Admin elite does not accrue tenure when expired', () => {
  const now = Date.now();
  const elite = EliteSystemInstance.grantAdminElite(null, now);
  const expired = { ...elite, expiresAt: now - DAY_MS };
  const updated = EliteSystemInstance.accrueTenure(expired, now);
  assert.strictEqual(updated.tenureDays, 0);
});

console.log('All admin elite tests completed!');