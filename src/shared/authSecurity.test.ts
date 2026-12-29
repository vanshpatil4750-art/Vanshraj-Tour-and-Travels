import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLoginAttemptLimiter,
  createTokenRevocationList,
  DEFAULT_OPERATOR_EMAILS,
  isAuthorizedOperatorEmail,
  isOperatorControlsVisible,
  isOperatorShortcutEvent,
  isValidOperatorPin,
  parseAllowedOperatorEmails,
  sanitizeRateLimitKey,
} from './authSecurity';

test('login attempt limiter locks out after max failures and resets on success', () => {
  const limiter = createLoginAttemptLimiter({ maxAttempts: 3, windowMs: 60_000, lockoutMs: 120_000 });
  const t0 = 1_000_000;

  assert.equal(limiter.check('op:1.2.3.4', t0).allowed, true);
  assert.equal(limiter.recordFailure('op:1.2.3.4', t0).remainingAttempts, 2);
  assert.equal(limiter.recordFailure('op:1.2.3.4', t0 + 1000).remainingAttempts, 1);

  const locked = limiter.recordFailure('op:1.2.3.4', t0 + 2000);
  assert.equal(locked.allowed, false);
  assert.equal(locked.remainingAttempts, 0);
  assert.equal(locked.retryAfterSeconds, 120);

  assert.equal(limiter.check('op:1.2.3.4', t0 + 30_000).allowed, false);
  assert.equal(limiter.check('op:9.9.9.9', t0 + 30_000).allowed, true);

  // Unlocks after lockout duration expires
  assert.equal(limiter.check('op:1.2.3.4', t0 + 123_000).allowed, true);

  // Reset clears prior failures immediately
  limiter.recordFailure('op:5.5.5.5', t0);
  limiter.recordFailure('op:5.5.5.5', t0);
  limiter.reset('op:5.5.5.5');
  assert.equal(limiter.check('op:5.5.5.5', t0).remainingAttempts, 3);
});

test('login attempt limiter expires old failures outside the window', () => {
  const limiter = createLoginAttemptLimiter({ maxAttempts: 3, windowMs: 10_000, lockoutMs: 60_000 });
  limiter.recordFailure('site:1.1.1.1', 0);
  limiter.recordFailure('site:1.1.1.1', 1000);
  // After window passes, those two failures no longer count
  const res = limiter.recordFailure('site:1.1.1.1', 20_000);
  assert.equal(res.allowed, true);
  assert.equal(res.remainingAttempts, 2);
});

test('token revocation list marks revoked tokens until expiry and prunes old entries', () => {
  const list = createTokenRevocationList();
  list.revoke('tok-1', 5000, 1000);
  assert.equal(list.isRevoked('tok-1', 2000), true);
  assert.equal(list.isRevoked('tok-2', 2000), false);
  assert.equal(list.isRevoked('tok-1', 5000), false);
});

test('isOperatorControlsVisible returns true strictly when operator is authenticated', () => {
  assert.equal(isOperatorControlsVisible(null), false);
  assert.equal(isOperatorControlsVisible(undefined), false);
  assert.equal(
    isOperatorControlsVisible({
      siteLocked: false,
      siteConfigured: false,
      operatorConfigured: true,
      operatorAuthenticated: false,
      siteAuthenticated: true,
    }),
    false
  );
  assert.equal(
    isOperatorControlsVisible({
      siteLocked: false,
      siteConfigured: false,
      operatorConfigured: true,
      operatorAuthenticated: true,
      siteAuthenticated: true,
    }),
    true
  );
});

test('isOperatorShortcutEvent matches Ctrl/Cmd+Shift+O only', () => {
  assert.equal(isOperatorShortcutEvent({ ctrlKey: true, metaKey: false, shiftKey: true, key: 'O' }), true);
  assert.equal(isOperatorShortcutEvent({ ctrlKey: false, metaKey: true, shiftKey: true, key: 'o' }), true);
  assert.equal(isOperatorShortcutEvent({ ctrlKey: true, metaKey: false, shiftKey: false, key: 'O' }), false);
  assert.equal(isOperatorShortcutEvent({ ctrlKey: true, metaKey: false, shiftKey: true, key: 'P' }), false);
});

test('sanitizeRateLimitKey uses first IP cleanly per scope', () => {
  assert.equal(sanitizeRateLimitKey('203.0.113.5, 10.0.0.1', 'operator'), 'operator:203.0.113.5');
  assert.equal(sanitizeRateLimitKey(undefined, 'site'), 'site:unknown');
});

test('parseAllowedOperatorEmails falls back to default allowlist and parses comma-separated overrides', () => {
  assert.deepEqual(parseAllowedOperatorEmails(undefined), DEFAULT_OPERATOR_EMAILS);
  assert.deepEqual(parseAllowedOperatorEmails('  '), DEFAULT_OPERATOR_EMAILS);
  assert.deepEqual(
    parseAllowedOperatorEmails('Owner@Example.com, staff@example.com, invalid-email, owner@example.com'),
    ['owner@example.com', 'staff@example.com']
  );
});

test('isAuthorizedOperatorEmail enforces email_verified and allowlist match', () => {
  const allow = DEFAULT_OPERATOR_EMAILS;
  assert.equal(isAuthorizedOperatorEmail('rupalimokase5@gmail.com', true, allow), true);
  assert.equal(isAuthorizedOperatorEmail('vanshpatil4750@gmail.com', true, allow), true);
  assert.equal(isAuthorizedOperatorEmail('VanshPatil4750@GMAIL.com', true, allow), true);
  // Email spoofing attempt with unverified email must be rejected
  assert.equal(isAuthorizedOperatorEmail('vanshpatil4750@gmail.com', false, allow), false);
  assert.equal(isAuthorizedOperatorEmail('rupalimokase5@gmail.com', undefined, allow), false);
  // Non-operator verified Google account must be rejected
  assert.equal(isAuthorizedOperatorEmail('passenger@gmail.com', true, allow), false);
  assert.equal(isAuthorizedOperatorEmail(undefined, true, allow), false);
});

test('isValidOperatorPin accepts 4 to 8 digits only', () => {
  assert.equal(isValidOperatorPin('1234'), true);
  assert.equal(isValidOperatorPin('12345678'), true);
  assert.equal(isValidOperatorPin('123'), false);
  assert.equal(isValidOperatorPin('123456789'), false);
  assert.equal(isValidOperatorPin('12ab'), false);
  assert.equal(isValidOperatorPin(''), false);
});
