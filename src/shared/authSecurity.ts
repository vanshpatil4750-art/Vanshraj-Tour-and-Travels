import type { AuthStatus } from './types';

export interface AttemptCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}

export interface LoginAttemptLimiter {
  check: (key: string, nowMs?: number) => AttemptCheckResult;
  recordFailure: (key: string, nowMs?: number) => AttemptCheckResult;
  reset: (key: string) => void;
}

interface AttemptEntry {
  failures: number[];
  lockedUntil: number;
}

export const DEFAULT_MAX_LOGIN_ATTEMPTS = 5;
export const DEFAULT_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_LOCKOUT_MS = 15 * 60 * 1000;

export function createLoginAttemptLimiter(options?: {
  maxAttempts?: number;
  windowMs?: number;
  lockoutMs?: number;
}): LoginAttemptLimiter {
  const maxAttempts = options?.maxAttempts ?? DEFAULT_MAX_LOGIN_ATTEMPTS;
  const windowMs = options?.windowMs ?? DEFAULT_ATTEMPT_WINDOW_MS;
  const lockoutMs = options?.lockoutMs ?? DEFAULT_LOCKOUT_MS;
  const entries = new Map<string, AttemptEntry>();

  const prune = (key: string, nowMs: number): AttemptEntry | undefined => {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.lockedUntil > 0 && nowMs >= entry.lockedUntil) {
      entries.delete(key);
      return undefined;
    }
    entry.failures = entry.failures.filter((ts) => nowMs - ts < windowMs);
    if (entry.failures.length === 0 && entry.lockedUntil === 0) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };

  const check = (key: string, nowMs = Date.now()): AttemptCheckResult => {
    const entry = prune(key, nowMs);
    if (!entry) {
      return { allowed: true, retryAfterSeconds: 0, remainingAttempts: maxAttempts };
    }
    if (entry.lockedUntil > nowMs) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - nowMs) / 1000)),
        remainingAttempts: 0,
      };
    }
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: Math.max(0, maxAttempts - entry.failures.length),
    };
  };

  const recordFailure = (key: string, nowMs = Date.now()): AttemptCheckResult => {
    const existing = prune(key, nowMs) ?? { failures: [], lockedUntil: 0 };
    existing.failures.push(nowMs);
    if (existing.failures.length >= maxAttempts) {
      existing.lockedUntil = nowMs + lockoutMs;
      entries.set(key, existing);
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil(lockoutMs / 1000)),
        remainingAttempts: 0,
      };
    }
    entries.set(key, existing);
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: Math.max(0, maxAttempts - existing.failures.length),
    };
  };

  const reset = (key: string) => {
    entries.delete(key);
  };

  return { check, recordFailure, reset };
}

export interface TokenRevocationList {
  revoke: (token: string, expiresAtMs: number, nowMs?: number) => void;
  isRevoked: (token: string, nowMs?: number) => boolean;
}

export function createTokenRevocationList(): TokenRevocationList {
  const revoked = new Map<string, number>();

  const prune = (nowMs: number) => {
    for (const [token, exp] of revoked.entries()) {
      if (nowMs >= exp) {
        revoked.delete(token);
      }
    }
  };

  return {
    revoke: (token: string, expiresAtMs: number, nowMs = Date.now()) => {
      if (!token) return;
      prune(nowMs);
      if (expiresAtMs > nowMs) {
        revoked.set(token, expiresAtMs);
      }
    },
    isRevoked: (token: string, nowMs = Date.now()) => {
      if (!token) return false;
      prune(nowMs);
      const exp = revoked.get(token);
      return typeof exp === 'number' && exp > nowMs;
    },
  };
}

/**
 * Operator Database, Database Lock, and Site Lock controls must remain
 * hidden from passengers and visible strictly after operator authentication.
 */
export function isOperatorControlsVisible(authStatus: AuthStatus | null | undefined): boolean {
  return authStatus?.operatorAuthenticated === true;
}

export function isOperatorShortcutEvent(event: {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  key: string;
}): boolean {
  return (event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'o';
}

export function sanitizeRateLimitKey(rawIp: string | undefined, scope: string): string {
  const cleanIp = (rawIp || 'unknown').split(',')[0].trim().slice(0, 64) || 'unknown';
  return `${scope}:${cleanIp}`;
}

export const DEFAULT_OPERATOR_EMAIL = 'rupalimokase5@gmail.com';
export const DEFAULT_OPERATOR_EMAILS = [
  'rupalimokase5@gmail.com',
  'vanshpatil4750@gmail.com',
];

export function parseAllowedOperatorEmails(envValue: string | undefined): string[] {
  const raw = envValue?.trim();
  const source = raw ? raw.split(',') : DEFAULT_OPERATOR_EMAILS;
  const unique = new Set<string>();
  for (const item of source) {
    const clean = item.trim().toLowerCase();
    if (clean && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      unique.add(clean);
    }
  }
  return Array.from(unique);
}

export function isAuthorizedOperatorEmail(
  email: string | undefined,
  emailVerified: boolean | undefined,
  allowedEmails: string[]
): boolean {
  if (emailVerified !== true || !email) return false;
  const normalized = email.trim().toLowerCase();
  return allowedEmails.some((allowed) => allowed.trim().toLowerCase() === normalized);
}

export function isValidOperatorPin(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4,8}$/.test(pin.trim());
}


