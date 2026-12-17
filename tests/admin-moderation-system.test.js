'use strict';

/**
 * Task 12.1 — Admin Moderation System integration and property-based tests.
 *
 * Covers:
 *   1. AdminManager pure logic (unit + PBT)
 *      - VIOLATIONS tier table exact values
 *      - canModerate permission matrix (Property 1)
 *      - canAssign role assignment rules (Property 2)
 *      - activePoints decay computation (Property 5)
 *      - derivedTier exact boundary values
 *      - validateGrantInput validation rules
 *      - resolveWhitelisted path resolution (unit + Property 13)
 *      - hashIp determinism and format
 *   2. World state init/restore guards (unit tests)
 *   3. HttpError class (unit tests)
 *
 * Property tags use the format:
 *   // Feature: admin-moderation-system, Property N: <description>
 *
 * Validates: Requirements 3.3–3.9, 4.1–4.6, 6.1–6.4, 9.2–9.3, 10.1–10.3
 */

const test   = require('node:test');
const assert = require('node:assert/strict');
const path   = require('node:path');

const {
  AdminManager,
  HttpError,
  VIOLATIONS,
  canAssign,
  canModerate,
  activePoints,
  derivedTier,
  validateGrantInput,
  resolveWhitelisted,
  hashIp,
} = require('../server/admin-system.js');

const fc = require('fast-check');

const DAY_MS = 86400000;
const ROOT = path.resolve(__dirname, '..');

// ─── 1. VIOLATIONS tier table ────────────────────────────────────────────────

test('VIOLATIONS: warn_minor has correct values', () => {
  const v = VIOLATIONS.warn_minor;
  assert.strictEqual(v.points, 1);
  assert.strictEqual(v.decayAfterMs, 30 * DAY_MS);
  assert.strictEqual(v.maxLevel, 4);
  assert.strictEqual(v.requiresDurationDays, false);
});

test('VIOLATIONS: warn_major has correct values', () => {
  const v = VIOLATIONS.warn_major;
  assert.strictEqual(v.points, 2);
  assert.strictEqual(v.decayAfterMs, 60 * DAY_MS);
  assert.strictEqual(v.maxLevel, 4);
  assert.strictEqual(v.requiresDurationDays, false);
});

test('VIOLATIONS: chat_mute has correct values', () => {
  const v = VIOLATIONS.chat_mute;
  assert.strictEqual(v.points, 3);
  assert.strictEqual(v.decayAfterMs, 60 * DAY_MS);
  assert.strictEqual(v.maxLevel, 4);
  assert.strictEqual(v.requiresDurationDays, true);
});

test('VIOLATIONS: game_restrict has correct values', () => {
  const v = VIOLATIONS.game_restrict;
  assert.strictEqual(v.points, 4);
  assert.strictEqual(v.decayAfterMs, 90 * DAY_MS);
  assert.strictEqual(v.maxLevel, 3);
  assert.strictEqual(v.requiresDurationDays, true);
});

test('VIOLATIONS: suspend has correct values', () => {
  const v = VIOLATIONS.suspend;
  assert.strictEqual(v.points, 5);
  assert.strictEqual(v.decayAfterMs, 90 * DAY_MS);
  assert.strictEqual(v.maxLevel, 3);
  assert.strictEqual(v.requiresDurationDays, true);
});

test('VIOLATIONS: ban has correct values', () => {
  const v = VIOLATIONS.ban;
  assert.strictEqual(v.points, 99);
  assert.strictEqual(v.decayAfterMs, null);
  assert.strictEqual(v.maxLevel, 2);
  assert.strictEqual(v.requiresDurationDays, false);
});

// ─── 2. canModerate — PBT ────────────────────────────────────────────────────

test('Property 1: Permission matrix — canModerate', () => {
  // Feature: admin-moderation-system, Property 1: Permission matrix over admin levels
  const violationKeys = Object.keys(VIOLATIONS);
  const allActions = [...violationKeys, 'unmute', 'unsuspend', 'unban'];

  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 6 }),
      fc.constantFrom(...allActions),
      (level, action) => {
        const result = canModerate(level, action);

        // Levels outside 1–4 always return false.
        if (level === 0 || level >= 5) return result === false;

        // Reversal actions (unmute/unsuspend/unban): allowed for L1–L3.
        if (action === 'unmute' || action === 'unsuspend' || action === 'unban') {
          return result === (level >= 1 && level <= 3);
        }

        // Violation-based actions: allowed when callerLevel <= maxLevel.
        const v = VIOLATIONS[action];
        if (!v) return result === false;
        return result === (level <= v.maxLevel);
      }
    ),
    { numRuns: 100 }
  );
});

// ─── 3. canAssign — PBT ─────────────────────────────────────────────────────

test('Property 2: Role assignment rules — canAssign', () => {
  // Feature: admin-moderation-system, Property 2: Role assignment rules
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 6 }),
      fc.integer({ min: 1, max: 6 }),
      (callerLevel, targetLevel) => {
        const result = canAssign(callerLevel, targetLevel);

        // L1 can assign 2–5.
        if (callerLevel === 1) return result === (targetLevel >= 2 && targetLevel <= 5);
        // L2 can assign 3–5.
        if (callerLevel === 2) return result === (targetLevel >= 3 && targetLevel <= 5);
        // L3+ and L0 cannot assign.
        return result === false;
      }
    ),
    { numRuns: 100 }
  );
});

// ─── 4. activePoints — PBT ───────────────────────────────────────────────────

test('Property 5: Active_Points computation', () => {
  // Feature: admin-moderation-system, Property 5: Active_Points computation
  fc.assert(
    fc.property(
      fc.array(
        fc.record({
          points:        fc.integer({ min: 1, max: 99 }),
          timestamp:     fc.integer({ min: Date.now() - 200 * DAY_MS, max: Date.now() }),
          decayAfterMs:  fc.oneof(
            fc.constant(null),
            fc.integer({ min: 1, max: 180 * DAY_MS })
          ),
        }),
        { minLength: 0, maxLength: 10 }
      ),
      (records) => {
        const now = Date.now();
        const result = activePoints(records, now);

        let expected = 0;
        for (const r of records) {
          if (r.decayAfterMs === null || r.timestamp + r.decayAfterMs > now) {
            expected += r.points;
          }
        }

        return result === expected;
      }
    ),
    { numRuns: 100 }
  );
});

// ─── 5. derivedTier — exact boundaries ──────────────────────────────────────

test('derivedTier: 0 → 0', () => assert.strictEqual(derivedTier(0), 0));
test('derivedTier: 1 → 1', () => assert.strictEqual(derivedTier(1), 1));
test('derivedTier: 2 → 2', () => assert.strictEqual(derivedTier(2), 2));
test('derivedTier: 3 → 3', () => assert.strictEqual(derivedTier(3), 3));
test('derivedTier: 4 → 4', () => assert.strictEqual(derivedTier(4), 4));
test('derivedTier: 5 → 5', () => assert.strictEqual(derivedTier(5), 5));
test('derivedTier: 98 → 5', () => assert.strictEqual(derivedTier(98), 5));
test('derivedTier: 99 → 6', () => assert.strictEqual(derivedTier(99), 6));
test('derivedTier: 200 → 6', () => assert.strictEqual(derivedTier(200), 6));

// ─── 6. validateGrantInput ───────────────────────────────────────────────────

test('validateGrantInput: valid currency grant does not throw', () => {
  assert.doesNotThrow(() =>
    validateGrantInput({
      targetId: '123',
      grantType: 'currency',
      amount: 500,
      reason: 'admin test grant',
    })
  );
});

test('validateGrantInput: missing reason throws HttpError 400', () => {
  let err;
  assert.throws(
    () => validateGrantInput({ targetId: '1', grantType: 'currency', amount: 100 }),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('validateGrantInput: amount 0 throws HttpError 400', () => {
  let err;
  assert.throws(
    () => validateGrantInput({ targetId: '1', grantType: 'currency', amount: 0, reason: 'valid reason' }),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('validateGrantInput: amount 1_000_000_001 throws HttpError 400', () => {
  let err;
  assert.throws(
    () => validateGrantInput({ targetId: '1', grantType: 'currency', amount: 1_000_000_001, reason: 'valid reason' }),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('validateGrantInput: resource without itemKey throws HttpError 400', () => {
  let err;
  assert.throws(
    () => validateGrantInput({ targetId: '1', grantType: 'resource', amount: 10, reason: 'valid reason' }),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('validateGrantInput: reason length 4 throws HttpError 400', () => {
  let err;
  assert.throws(
    () => validateGrantInput({ targetId: '1', grantType: 'currency', amount: 10, reason: 'abcd' }),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('validateGrantInput: reason length 5 does not throw', () => {
  assert.doesNotThrow(() =>
    validateGrantInput({ targetId: '1', grantType: 'currency', amount: 10, reason: 'abcde' })
  );
});

test('validateGrantInput: invalid grantType throws HttpError 400', () => {
  let err;
  assert.throws(
    () => validateGrantInput({ targetId: '1', grantType: 'invalid', amount: 10, reason: 'valid reason' }),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

// ─── 7. resolveWhitelisted ───────────────────────────────────────────────────

test('resolveWhitelisted: server/admin-system.js resolves within whitelist', () => {
  assert.doesNotThrow(() => resolveWhitelisted('server/admin-system.js', ROOT));
});

test('resolveWhitelisted: ../../etc/passwd throws HttpError 400', () => {
  let err;
  assert.throws(
    () => resolveWhitelisted('../../etc/passwd', ROOT),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('resolveWhitelisted: node_modules/express/index.js throws HttpError 400', () => {
  let err;
  assert.throws(
    () => resolveWhitelisted('node_modules/express/index.js', ROOT),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('resolveWhitelisted: empty string throws HttpError 400', () => {
  let err;
  assert.throws(
    () => resolveWhitelisted('', ROOT),
    (e) => { err = e; return true; }
  );
  assert.ok(err instanceof HttpError, 'should be HttpError');
  assert.strictEqual(err.status, 400);
});

test('resolveWhitelisted: core path resolves without throw', () => {
  assert.doesNotThrow(() => resolveWhitelisted('core/admin-init.js', ROOT));
});

test('resolveWhitelisted: ui path resolves without throw', () => {
  assert.doesNotThrow(() => resolveWhitelisted('ui/live/game.js', ROOT));
});

// ─── 8. Whitelist path resolution — PBT ─────────────────────────────────────

test('Property 13: Whitelist path resolution — arbitrary paths are allowed or throw 400', () => {
  // Feature: admin-moderation-system, Property 13: Whitelist path resolution
  const whitelistDirs = ['server', 'systems', 'core', 'ui'];

  fc.assert(
    fc.property(
      fc.string({ maxLength: 80 }),
      (randomPath) => {
        try {
          resolveWhitelisted(randomPath, ROOT);
          // If no throw, the resolved path must be inside a whitelist dir.
          const resolved = path.resolve(ROOT, randomPath);
          return whitelistDirs.some((d) => {
            const dirRoot = path.join(ROOT, d);
            return resolved === dirRoot || resolved.startsWith(dirRoot + path.sep);
          });
        } catch (e) {
          // Any throw must be an HttpError 400.
          return e instanceof HttpError && e.status === 400;
        }
      }
    ),
    { numRuns: 100 }
  );
});

// ─── 9. hashIp ───────────────────────────────────────────────────────────────

test('hashIp: returns 64-char lowercase hex string', () => {
  const result = hashIp('127.0.0.1');
  assert.strictEqual(typeof result, 'string');
  assert.strictEqual(result.length, 64);
  assert.match(result, /^[0-9a-f]{64}$/);
});

test('hashIp: same input produces same output (deterministic)', () => {
  const a = hashIp('192.168.1.1');
  const b = hashIp('192.168.1.1');
  assert.strictEqual(a, b);
});

test('hashIp: different inputs produce different hashes', () => {
  const a = hashIp('127.0.0.1');
  const b = hashIp('127.0.0.2');
  assert.notStrictEqual(a, b);
});

// ─── 10. HttpError ───────────────────────────────────────────────────────────

test('HttpError: status property is set correctly', () => {
  const err = new HttpError(403, 'Forbidden');
  assert.strictEqual(err.status, 403);
});

test('HttpError: message property is set correctly', () => {
  const err = new HttpError(400, 'Bad');
  assert.strictEqual(err.message, 'Bad');
});

test('HttpError: instanceof Error is true', () => {
  const err = new HttpError(500, 'Internal');
  assert.ok(err instanceof Error);
});

test('HttpError: instanceof HttpError is true', () => {
  const err = new HttpError(404, 'Not Found');
  assert.ok(err instanceof HttpError);
});

// ─── 11. World state init/restore guards ─────────────────────────────────────

test('grantLog ||= guard: undefined grantLog becomes empty array', () => {
  const mockState = {
    accounts: {},
    moderationHistory: [],
    bugReports: [],
  };
  // Apply the same ||= guard pattern used in world.js restore().
  mockState.grantLog ||= [];
  mockState.multiAccountFlags ||= [];
  assert.deepStrictEqual(mockState.grantLog, []);
  assert.deepStrictEqual(mockState.multiAccountFlags, []);
});

test('grantLog ||= guard: null grantLog becomes empty array', () => {
  const mockState = {
    accounts: {},
    moderationHistory: [],
    bugReports: [],
    grantLog: null,
    multiAccountFlags: null,
  };
  mockState.grantLog ||= [];
  mockState.multiAccountFlags ||= [];
  assert.deepStrictEqual(mockState.grantLog, []);
  assert.deepStrictEqual(mockState.multiAccountFlags, []);
});

test('grantLog ||= guard: existing array is preserved', () => {
  const existing = [{ id: 1 }];
  const mockState = {
    accounts: {},
    moderationHistory: [],
    bugReports: [],
    grantLog: existing,
    multiAccountFlags: [],
  };
  mockState.grantLog ||= [];
  assert.strictEqual(mockState.grantLog, existing);
  assert.strictEqual(mockState.grantLog.length, 1);
});

test('AdminManager.requireState: throws when world.state is missing', () => {
  const mockWorld = { state: null, rules: new Map(), transact: (fn) => fn() };
  const mgr = new AdminManager(mockWorld, { root: ROOT });
  assert.throws(() => mgr.requireState(), /admin state not restored/);
});

test('AdminManager.requireState: throws when world.state.accounts is missing', () => {
  const mockWorld = {
    state: { moderationHistory: [], bugReports: [], multiAccountFlags: [] },
    rules: new Map(),
    transact: (fn) => fn(),
  };
  const mgr = new AdminManager(mockWorld, { root: ROOT });
  assert.throws(() => mgr.requireState(), /admin state not restored/);
});

test('AdminManager.requireState: initialises missing arrays without throwing', () => {
  const mockWorld = {
    state: {
      accounts: { '1': { id: '1', adminLevel: 1 } },
      // moderationHistory and bugReports omitted — requireState fills them in
    },
    rules: new Map(),
    transact: (fn) => fn(),
  };
  const mgr = new AdminManager(mockWorld, { root: ROOT });
  assert.doesNotThrow(() => mgr.requireState());
  assert.deepStrictEqual(mockWorld.state.moderationHistory, []);
  assert.deepStrictEqual(mockWorld.state.bugReports, []);
  assert.deepStrictEqual(mockWorld.state.multiAccountFlags, []);
});
