import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { sendBookingConfirmationEmail } from './src/server/emailConfirmation.ts';
import { buildInitialFleet, DEFAULT_HERO_BANNER } from './src/shared/fleetSeed.ts';
import {
  buildInitialManifestMap,
  buildManifestBookingEntries,
  parseManifestPnr,
} from './src/shared/preloadedManifests.ts';
import { buildSeedPartnerApplications } from './src/shared/partnerSeed.ts';
import {
  buildJogeshwariLoyaltyEntries,
  formatJogeshwariOfferStatus,
  getManifestLoyaltyKey,
  isJogeshwariCoach,
  normalizeLoyaltyMobile,
} from './src/shared/loyaltyHelpers.ts';
import {
  computeFareBreakdown,
  sanitizePaymentMethod,
} from './src/shared/bookingOffers.ts';
import {
  doesBookingBelongToPassenger,
  isValidPassengerEmail,
  isValidPassengerMobile,
  isValidPassengerPin,
  normalizePassengerMobile,
} from './src/shared/passengerAuth.ts';
import type {
  AttendanceStatus,
  BookingRecord,
  CoachRecord,
  DeckType,
  GenderType,
  LoyaltyRecord,
  ManifestPassenger,
  PartnerApplicationPublicSummary,
  PartnerApplicationRecord,
  PassengerProfile,
  WhatsAppNotificationResult,
} from './src/shared/types.ts';
import {
  buildCancellationSlabsFromPolicy,
  isValidAttachmentDataUrl,
  isValidLogoDataUrl,
  maskAccountNumber,
  parseStopList,
  sanitizePlainText,
  sanitizePortals,
  validatePartnerApplication,
} from './src/shared/partnerValidation.ts';
import {
  createLoginAttemptLimiter,
  createTokenRevocationList,
  isValidOperatorPin,
  sanitizeRateLimitKey,
} from './src/shared/authSecurity.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
function getCurrentDir(): string {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.url) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // Fallback for CJS-bundled serverless environments
  }
  return process.cwd();
}
const ROOT_DIR = getCurrentDir();
function resolveDataDir(): string {
  const isServerless = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isServerless) {
    const tmpDir = path.join(os.tmpdir(), 'vanshraj-data');
    fs.mkdirSync(tmpDir, { recursive: true });
    return tmpDir;
  }
  const preferred = path.resolve(ROOT_DIR, '.data');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'vanshraj-data');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}
const DATA_DIR = resolveDataDir();
const DB_FILE = path.join(DATA_DIR, 'vanshraj-db.json');

// Ephemeral fallback signing key when SESSION_SECRET env var isn't set
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredHash {
  salt: string;
  hash: string;
}

interface StoredPassengerAccount {
  uid: string;
  fullName: string;
  mobile: string;
  email: string;
  authProvider: 'google' | 'mobile';
  pinHash?: StoredHash | null;
  createdAt: string;
  updatedAt: string;
}

interface DatabaseState {
  coaches: CoachRecord[];
  bookings: BookingRecord[];
  manifests: Record<number, ManifestPassenger[]>;
  loyalty: LoyaltyRecord[];
  partnerApplications?: PartnerApplicationRecord[];
  passengerAccounts?: StoredPassengerAccount[];
  heroBanner: string;
  appLogo?: string;
  siteLockEnabled: boolean;
  sitePasswordHash: StoredHash | null;
  operatorPasswordHash: StoredHash | null;
  operatorPinHash?: StoredHash | null;
  partnerReviewEmail?: string | null;
  partnerReviewPinHash?: StoredHash | null;
  updatedAt: string;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function hashPassword(password: string): StoredHash {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordHash(password: string, stored: StoredHash): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyPlainEnvSecret(password: string, envValue: string): boolean {
  const a = Buffer.from(crypto.createHash('sha256').update(password).digest());
  const b = Buffer.from(crypto.createHash('sha256').update(envValue).digest());
  return crypto.timingSafeEqual(a, b);
}

const loginLimiter = createLoginAttemptLimiter();
const revokedTokens = createTokenRevocationList();

type TokenRole = 'operator' | 'site' | 'passenger' | 'partner_reviewer';

function signToken(role: TokenRole, email?: string, uid?: string): string {
  const ttlMs =
    role === 'operator' || role === 'partner_reviewer'
      ? 4 * 60 * 60 * 1000
      : role === 'passenger'
        ? 24 * 60 * 60 * 1000
        : 12 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({
      role,
      ...(email ? { email } : {}),
      ...(uid ? { uid } : {}),
      iat: Date.now(),
      exp: Date.now() + ttlMs,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function getTokenPayload(
  token: string | undefined
): { role?: string; email?: string; uid?: string; exp?: number } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    return JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      role?: string;
      email?: string;
      uid?: string;
      exp?: number;
    };
  } catch {
    return null;
  }
}

function getTokenExpiry(token: string | undefined): number | null {
  const parsed = getTokenPayload(token);
  return typeof parsed?.exp === 'number' ? parsed.exp : null;
}

function verifyToken(token: string | undefined, expectedRole: TokenRole): boolean {
  if (!token) return false;
  if (revokedTokens.isRevoked(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role: string;
      exp: number;
    };
    return parsed.role === expectedRole && Date.now() < parsed.exp;
  } catch {
    return false;
  }
}

function toPublicPassengerProfile(account: StoredPassengerAccount): PassengerProfile {
  return {
    uid: account.uid,
    fullName: account.fullName,
    mobile: account.mobile,
    email: account.email,
    authProvider: account.authProvider,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

async function resolveAuthenticatedPassenger(req: Request): Promise<StoredPassengerAccount | null> {
  const token = extractBearer(req);
  if (!token) return null;

  if (!Array.isArray(db.passengerAccounts)) {
    db.passengerAccounts = [];
  }

  // Server-signed passenger Bearer token (Mobile + PIN accounts)
  if (verifyToken(token, 'passenger')) {
    const payload = getTokenPayload(token);
    if (!payload?.uid) return null;
    const account = db.passengerAccounts.find((a) => a.uid === payload.uid);
    return account || null;
  }

  return null;
}

function extractBearer(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice(7).trim();
}

function extractPartnerToken(req: Request): string | undefined {
  const header = req.headers['x-partner-token'];
  if (typeof header !== 'string') return undefined;
  const trimmed = header.trim();
  return trimmed || undefined;
}

function isPartnerReviewEnvConfigured(): boolean {
  return Boolean(process.env.PARTNER_REVIEW_EMAIL?.trim() && process.env.PARTNER_REVIEW_PIN?.trim());
}

function isPartnerReviewConfigured(): boolean {
  return isPartnerReviewEnvConfigured() || Boolean(db.partnerReviewEmail && db.partnerReviewPinHash);
}

const DEFAULT_APP_LOGO = '/images/app-logo.webp';

function buildFreshDatabase(
  preserveAuth?: Pick<
    DatabaseState,
    | 'sitePasswordHash'
    | 'operatorPasswordHash'
    | 'operatorPinHash'
    | 'partnerReviewEmail'
    | 'partnerReviewPinHash'
    | 'siteLockEnabled'
    | 'passengerAccounts'
  >
): DatabaseState {
  const today = getTodayIso();
  const coaches = buildInitialFleet();
  const manifests = buildInitialManifestMap(today);
  return {
    coaches,
    bookings: [],
    manifests,
    loyalty: [],
    partnerApplications: buildSeedPartnerApplications(),
    passengerAccounts: preserveAuth?.passengerAccounts ?? [],
    heroBanner: DEFAULT_HERO_BANNER,
    appLogo: DEFAULT_APP_LOGO,
    siteLockEnabled: preserveAuth?.siteLockEnabled ?? false,
    sitePasswordHash: preserveAuth?.sitePasswordHash ?? null,
    operatorPasswordHash: preserveAuth?.operatorPasswordHash ?? null,
    operatorPinHash: preserveAuth?.operatorPinHash ?? null,
    partnerReviewEmail: preserveAuth?.partnerReviewEmail ?? null,
    partnerReviewPinHash: preserveAuth?.partnerReviewPinHash ?? null,
    updatedAt: new Date().toISOString(),
  };
}

function loadDatabase(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as DatabaseState;
      if (Array.isArray(raw.coaches) && raw.coaches.length > 0 && raw.manifests) {
        let changed = false;
        if (!Array.isArray(raw.partnerApplications) || raw.partnerApplications.length === 0) {
          raw.partnerApplications = buildSeedPartnerApplications();
          changed = true;
        }
        if (!Array.isArray(raw.passengerAccounts)) {
          raw.passengerAccounts = [];
          changed = true;
        }
        if (changed) saveDatabase(raw);
        return raw;
      }
    } catch {
      // Fallback to clean seed if corrupted
    }
  }
  const fresh = buildFreshDatabase();
  saveDatabase(fresh);
  return fresh;
}

function saveDatabase(state: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state.updatedAt = new Date().toISOString();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db = loadDatabase();

// Recompute coach seat counts strictly from berth statuses (zero private PII exposed)
function sanitizeCoachForPublic(coach: CoachRecord): CoachRecord {
  const availableCount = coach.berths.filter((b) => b.status === 'available').length;
  return {
    ...coach,
    availableCount,
    soldCount: coach.berths.length - availableCount,
  };
}

function isValidImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (
    value.startsWith('/images/') ||
    value.startsWith('/src/assets/images/') ||
    value.startsWith('/assets/aistudio/')
  ) {
    return true;
  }
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return false;
  // ~4MB base64 limit
  return value.length <= 5_500_000;
}

function sanitizeText(value: unknown, maxLen = 120): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

const VANSHRAJ_WHATSAPP_DISPLAY = process.env.WHATSAPP_BUSINESS_NUMBER?.trim() || '+91 8668443522';
const VANSHRAJ_SITE_URL = 'https://vanshraj-tours-travels-4750.ai.studio';

function formatBookingDateLong(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function buildBookingWhatsAppMessage(booking: BookingRecord): string {
  const primaryName = booking.passengers[0]?.fullName || 'Passenger';
  const passengerNames = booking.passengers
    .map((p) => `${p.fullName} (${p.age}/${p.gender[0]})`)
    .join(', ');
  const seatNumbers = booking.passengers.map((p) => p.berthCode).join(', ');
  const baseUrl = (process.env.APP_URL?.trim() || VANSHRAJ_SITE_URL).replace(/\/$/, '');
  const trackingUrl = `${baseUrl}/?pnr=${encodeURIComponent(booking.pnr)}&track=live`;

  return [
    `Dear *${primaryName}*,`,
    '',
    `Your bus booking from *${booking.fromCity}* to *${booking.toCity}* is confirmed with *${booking.operatorName}* for *${formatBookingDateLong(booking.journeyDate)}* at *${booking.boardingTime || booking.departureTime}*`,
    '',
    '*Here are the details*📝:',
    '',
    `*Ticket No.*: ${booking.pnr}`,
    `*Passenger(s)*: ${passengerNames}`,
    `*PNR*: ${booking.pnr}`,
    `*Seat Number(s)*: ${seatNumbers}`,
    `*Boarding point*: ${booking.boardingPoint}`,
    `*Address*: ${booking.boardingPoint}, ${booking.fromCity}`,
    `*Boarding point contact*: ${VANSHRAJ_WHATSAPP_DISPLAY}`,
    '',
    `*For any queries, contact Vanshraj Tour and Travels Support*😇: ${VANSHRAJ_WHATSAPP_DISPLAY}`,
    `Live Tracking: ${trackingUrl}`,
    VANSHRAJ_SITE_URL,
    '-',
    'This M-ticket can be used as proof of your booking. By not printing the ticket, you make the world a greener place!',
    '',
    '*Team Vanshraj Tours and Travels*',
  ].join('\n');
}

async function sendWhatsAppConfirmation(booking: BookingRecord): Promise<WhatsAppNotificationResult> {
  const recipient = `${booking.countryCode}${booking.mobile}`.replace(/[^\d]/g, '');
  if (!booking.whatsappUpdates) {
    return {
      requested: false,
      sent: false,
      senderNumber: VANSHRAJ_WHATSAPP_DISPLAY,
      recipient,
      mode: 'disabled',
    };
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!phoneNumberId || !accessToken) {
    return {
      requested: true,
      sent: false,
      senderNumber: VANSHRAJ_WHATSAPP_DISPLAY,
      recipient,
      mode: 'manual_link',
    };
  }

  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG?.trim() || 'en';
  const cleanParam = (val: string) => val.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim() || '-';

  const baseUrl = (process.env.APP_URL?.trim() || VANSHRAJ_SITE_URL).replace(/\/$/, '');
  const trackingUrl = `${baseUrl}/?pnr=${encodeURIComponent(booking.pnr)}&track=live`;
  const primaryName = booking.passengers[0]?.fullName || 'Passenger';
  const seatNumbers = booking.passengers.map((p) => p.berthCode).join(', ');
  const boardingTime = booking.boardingTime || booking.departureTime;
  const boardingAddress = `${booking.boardingPoint}, ${booking.fromCity}`;

  const messagePayload = templateName
    ? {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: cleanParam(primaryName) },
                { type: 'text', text: cleanParam(`${booking.fromCity} to ${booking.toCity}`) },
                { type: 'text', text: cleanParam(booking.operatorName) },
                { type: 'text', text: cleanParam(formatBookingDateLong(booking.journeyDate)) },
                { type: 'text', text: cleanParam(boardingTime) },
                { type: 'text', text: cleanParam(booking.pnr) },
                { type: 'text', text: cleanParam(seatNumbers) },
                { type: 'text', text: cleanParam(boardingAddress) },
                { type: 'text', text: cleanParam(trackingUrl) },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: {
          preview_url: true,
          body: buildBookingWhatsAppMessage(booking),
        },
      };

  try {
    const response = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messagePayload),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return {
        requested: true,
        sent: false,
        senderNumber: VANSHRAJ_WHATSAPP_DISPLAY,
        recipient,
        mode: 'cloud_api',
        error: errBody.slice(0, 200) || `WhatsApp API error (${response.status})`,
      };
    }

    return {
      requested: true,
      sent: true,
      senderNumber: VANSHRAJ_WHATSAPP_DISPLAY,
      recipient,
      mode: 'cloud_api',
    };
  } catch (err) {
    return {
      requested: true,
      sent: false,
      senderNumber: VANSHRAJ_WHATSAPP_DISPLAY,
      recipient,
      mode: 'cloud_api',
      error: err instanceof Error ? err.message : 'Unable to reach WhatsApp API',
    };
  }
}

function generateUniquePnr(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let attempt = '';
  do {
    const bytes = crypto.randomBytes(6);
    attempt = `VTT-${Array.from(bytes, (b) => chars[b % chars.length]).join('')}`;
  } while (db.bookings.some((b) => b.pnr === attempt));
  return attempt;
}

function requireOperator(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!verifyToken(token, 'operator')) {
    res.status(401).json({ error: 'Operator authorization required. Please unlock Database Lock.' });
    return;
  }
  next();
}

function requirePartnerReviewer(req: Request, res: Response, next: NextFunction): void {
  const token = extractPartnerToken(req);
  if (!verifyToken(token, 'partner_reviewer')) {
    res.status(403).json({
      error: 'Partner Requests are locked. Enter authorized email and PIN to continue.',
    });
    return;
  }
  next();
}

function getAuthStatus(req: Request) {
  const operatorEnv = Boolean(process.env.OPERATOR_PASSCODE?.trim());
  const operatorPinEnv = Boolean(process.env.OPERATOR_PIN?.trim());
  const siteEnv = Boolean(process.env.SITE_PASSCODE?.trim());
  const operatorConfigured = operatorEnv || Boolean(db.operatorPasswordHash);
  const operatorPinConfigured = operatorPinEnv || Boolean(db.operatorPinHash);
  const siteConfigured = siteEnv || Boolean(db.sitePasswordHash);
  const operatorToken = extractBearer(req);
  const siteTokenHeader = typeof req.headers['x-site-token'] === 'string' ? req.headers['x-site-token'] : undefined;
  const operatorAuthenticated = verifyToken(operatorToken, 'operator');
  const operatorEmail = operatorAuthenticated ? getTokenPayload(operatorToken)?.email : undefined;

  return {
    siteLocked: db.siteLockEnabled,
    siteConfigured: operatorAuthenticated || db.siteLockEnabled ? siteConfigured : false,
    ...(operatorAuthenticated ? { siteEnvOverride: siteEnv, operatorEnvOverride: operatorEnv } : {}),
    operatorConfigured,
    operatorPinConfigured,
    operatorAuthenticated,
    ...(operatorEmail ? { operatorEmail } : {}),
    siteAuthenticated: !db.siteLockEnabled || verifyToken(siteTokenHeader, 'site'),
  };
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Simple request-safe headers + allowlisted CORS for Capacitor iOS/Android apps
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const origin = req.headers.origin;
    const allowedOrigins = new Set(['https://localhost', 'capacitor://localhost', 'ionic://localhost']);
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Site-Token');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // --- AUTH & LOCK ENDPOINTS ---
  app.get('/api/auth/status', (req, res) => {
    res.json(getAuthStatus(req));
  });

  app.post('/api/auth/operator/setup', (req, res) => {
    if (process.env.OPERATOR_PASSCODE?.trim()) {
      res.status(409).json({ error: 'Operator passcode is already managed via server environment.' });
      return;
    }
    if (db.operatorPasswordHash) {
      res.status(409).json({ error: 'Operator passcode is already configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6) {
      res.status(400).json({ error: 'Please choose a passcode of at least 6 characters.' });
      return;
    }
    db.operatorPasswordHash = hashPassword(password);
    saveDatabase(db);
    res.json({ token: signToken('operator'), status: getAuthStatus(req) });
  });

  app.post('/api/auth/operator/login', (req, res) => {
    const rateKey = sanitizeRateLimitKey(req.ip, 'operator');
    const check = loginLimiter.check(rateKey);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${Math.ceil(check.retryAfterSeconds / 60)} minute(s) before trying again.`,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPass = process.env.OPERATOR_PASSCODE?.trim();
    let valid = false;

    if (envPass) {
      valid = verifyPlainEnvSecret(password, envPass);
    } else if (db.operatorPasswordHash) {
      valid = verifyPasswordHash(password, db.operatorPasswordHash);
    } else {
      res.status(400).json({ error: 'No operator passcode configured yet. Complete first-run setup.' });
      return;
    }

    if (!valid) {
      const failure = loginLimiter.recordFailure(rateKey);
      if (!failure.allowed) {
        res.setHeader('Retry-After', String(failure.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed attempts. Operator login locked for ${Math.ceil(failure.retryAfterSeconds / 60)} minute(s).`,
        });
        return;
      }
      res.status(401).json({
        error: `Invalid operator passcode. ${failure.remainingAttempts} attempt(s) remaining.`,
      });
      return;
    }

    loginLimiter.reset(rateKey);
    res.json({ token: signToken('operator') });
  });

  app.post('/api/auth/operator/pin/setup', (req, res) => {
    if (process.env.OPERATOR_PIN?.trim()) {
      res.status(409).json({ error: 'Operator PIN is already managed via server environment.' });
      return;
    }
    if (db.operatorPinHash) {
      res.status(409).json({ error: 'Operator PIN is already configured.' });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!isValidOperatorPin(pin)) {
      res.status(400).json({ error: 'Please choose a numeric PIN of 4 to 8 digits.' });
      return;
    }
    db.operatorPinHash = hashPassword(pin);
    saveDatabase(db);
    res.json({ token: signToken('operator') });
  });

  app.post('/api/auth/operator/pin', (req, res) => {
    const rateKey = sanitizeRateLimitKey(req.ip, 'operator-pin');
    const check = loginLimiter.check(rateKey);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      res.status(429).json({
        error: `Too many failed PIN attempts. Please wait ${Math.ceil(check.retryAfterSeconds / 60)} minute(s) before trying again.`,
      });
      return;
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!isValidOperatorPin(pin)) {
      res.status(400).json({ error: 'Enter a valid numeric PIN (4 to 8 digits).' });
      return;
    }

    const envPin = process.env.OPERATOR_PIN?.trim();
    let valid = false;
    if (envPin) {
      valid = verifyPlainEnvSecret(pin, envPin);
    } else if (db.operatorPinHash) {
      valid = verifyPasswordHash(pin, db.operatorPinHash);
    } else {
      res.status(400).json({ error: 'No Operator PIN configured yet. Complete first-time PIN setup.' });
      return;
    }

    if (!valid) {
      const failure = loginLimiter.recordFailure(rateKey);
      if (!failure.allowed) {
        res.setHeader('Retry-After', String(failure.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed PIN attempts. Operator PIN locked for ${Math.ceil(failure.retryAfterSeconds / 60)} minute(s).`,
        });
        return;
      }
      res.status(401).json({
        error: `Invalid Operator PIN. ${failure.remainingAttempts} attempt(s) remaining.`,
      });
      return;
    }

    loginLimiter.reset(rateKey);
    res.json({ token: signToken('operator') });
  });

  app.post('/api/auth/operator/logout', requireOperator, (req, res) => {
    const token = extractBearer(req);
    const exp = getTokenExpiry(token);
    if (token && exp) {
      revokedTokens.revoke(token, exp);
    }
    const partnerToken = extractPartnerToken(req);
    const partnerExp = getTokenExpiry(partnerToken);
    if (partnerToken && partnerExp) {
      revokedTokens.revoke(partnerToken, partnerExp);
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/site/setup', requireOperator, (req, res) => {
    if (process.env.SITE_PASSCODE?.trim()) {
      res.status(409).json({ error: 'Site passcode is already managed via server environment.' });
      return;
    }
    if (db.sitePasswordHash) {
      res.status(409).json({ error: 'Site passcode is already configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4) {
      res.status(400).json({ error: 'Please choose a site passcode of at least 4 characters.' });
      return;
    }
    db.sitePasswordHash = hashPassword(password);
    db.siteLockEnabled = true;
    saveDatabase(db);
    res.json({ token: signToken('site'), siteLocked: true });
  });

  app.post('/api/auth/site/unlock', (req, res) => {
    const rateKey = sanitizeRateLimitKey(req.ip, 'site');
    const check = loginLimiter.check(rateKey);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${Math.ceil(check.retryAfterSeconds / 60)} minute(s) before trying again.`,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPass = process.env.SITE_PASSCODE?.trim();
    let valid = false;
    if (envPass) {
      valid = verifyPlainEnvSecret(password, envPass);
    } else if (db.sitePasswordHash) {
      valid = verifyPasswordHash(password, db.sitePasswordHash);
    } else {
      res.status(400).json({ error: 'No site passcode configured yet.' });
      return;
    }
    if (!valid) {
      const failure = loginLimiter.recordFailure(rateKey);
      if (!failure.allowed) {
        res.setHeader('Retry-After', String(failure.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed attempts. Site unlock locked for ${Math.ceil(failure.retryAfterSeconds / 60)} minute(s).`,
        });
        return;
      }
      res.status(401).json({
        error: `Invalid site passcode. ${failure.remainingAttempts} attempt(s) remaining.`,
      });
      return;
    }
    loginLimiter.reset(rateKey);
    res.json({ token: signToken('site') });
  });

  app.post('/api/auth/site/toggle', requireOperator, (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    if (enabled && !process.env.SITE_PASSCODE?.trim() && !db.sitePasswordHash) {
      res.status(400).json({ error: 'Set a Site Lock passcode first before enabling Site Lock.' });
      return;
    }
    db.siteLockEnabled = enabled;
    saveDatabase(db);
    res.json({ siteLocked: db.siteLockEnabled });
  });

  // --- PUBLIC MEDIA ENDPOINTS ---
  app.get('/api/media', (_req, res) => {
    res.json({
      heroBanner: db.heroBanner || DEFAULT_HERO_BANNER,
      defaultHeroBanner: DEFAULT_HERO_BANNER,
      appLogo: db.appLogo !== undefined ? db.appLogo : DEFAULT_APP_LOGO,
    });
  });

  app.post('/api/media/banner', (req, res) => {
    const imageUrl = req.body?.imageUrl;
    if (imageUrl === null || imageUrl === '') {
      db.heroBanner = DEFAULT_HERO_BANNER;
      saveDatabase(db);
      res.json({ heroBanner: db.heroBanner });
      return;
    }
    if (!isValidImageDataUrl(imageUrl)) {
      res.status(400).json({ error: 'Upload a valid PNG, JPG, or WEBP image under 4MB.' });
      return;
    }
    db.heroBanner = imageUrl;
    saveDatabase(db);
    res.json({ heroBanner: db.heroBanner });
  });

  app.post('/api/media/logo', (req, res) => {
    const imageUrl = req.body?.imageUrl;
    if (imageUrl === null || imageUrl === '') {
      db.appLogo = '';
      saveDatabase(db);
      res.json({ appLogo: '' });
      return;
    }
    if (!isValidImageDataUrl(imageUrl)) {
      res.status(400).json({ error: 'Upload a valid PNG, JPG, or WEBP logo under 4MB.' });
      return;
    }
    db.appLogo = imageUrl;
    saveDatabase(db);
    res.json({ appLogo: db.appLogo });
  });

  // --- PUBLIC COACH CATALOG (NO PRIVATE MANIFEST DATA EXPOSED) ---
  app.get('/api/coaches', (req, res) => {
    const from = sanitizeText(req.query.from).toLowerCase();
    const to = sanitizeText(req.query.to).toLowerCase();
    const q = sanitizeText(req.query.q).toLowerCase();
    const sort = sanitizeText(req.query.sort);
    const scope = sanitizeText(req.query.scope); // 'top10' | 'all'

    let list = db.coaches.map(sanitizeCoachForPublic);

    if (from && to) {
      const exact = list.filter(
        (c) => c.fromCity.toLowerCase().includes(from) && c.toCity.toLowerCase().includes(to)
      );
      if (exact.length > 0) {
        list = exact;
      }
    } else if (from) {
      list = list.filter((c) => c.fromCity.toLowerCase().includes(from));
    } else if (to) {
      list = list.filter((c) => c.toCity.toLowerCase().includes(to));
    }

    if (q) {
      list = list.filter(
        (c) =>
          c.coachCode.toLowerCase().includes(q) ||
          c.operatorName.toLowerCase().includes(q) ||
          c.coachNumber.toLowerCase().includes(q) ||
          `${c.fromCity} ${c.toCity}`.toLowerCase().includes(q) ||
          String(c.id) === q
      );
    }

    if (scope === 'top10') {
      list = list.filter((c) => c.id <= 10);
    }

    if (sort === 'cheapest') {
      list.sort((a, b) => a.baseFare - b.baseFare);
    } else {
      list.sort((a, b) => a.id - b.id);
    }

    res.json({ coaches: list, totalFleet: db.coaches.length });
  });

  app.get('/api/coaches/:id', (req, res) => {
    const id = Number(req.params.id);
    const coach = db.coaches.find((c) => c.id === id);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    res.json({ coach: sanitizeCoachForPublic(coach) });
  });

  // Upload/remove coach or cabin gallery images (validated image MIME only)
  app.post('/api/coaches/:id/images', (req, res) => {
    const id = Number(req.params.id);
    const coach = db.coaches.find((c) => c.id === id);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    const type = req.body?.type === 'cabin' ? 'cabin' : 'coach';
    const imageUrl = req.body?.imageUrl;
    if (!isValidImageDataUrl(imageUrl)) {
      res.status(400).json({ error: 'Upload a valid PNG, JPG, or WEBP image under 4MB.' });
      return;
    }
    if (type === 'cabin') {
      coach.cabinImages = [...coach.cabinImages.slice(0, 7), imageUrl];
    } else {
      coach.coachImages = [...coach.coachImages.slice(0, 7), imageUrl];
    }
    saveDatabase(db);
    res.json({ coach: sanitizeCoachForPublic(coach) });
  });

  app.delete('/api/coaches/:id/images', (req, res) => {
    const id = Number(req.params.id);
    const coach = db.coaches.find((c) => c.id === id);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    const type = req.body?.type === 'cabin' ? 'cabin' : 'coach';
    const index = Number(req.body?.index);
    if (!Number.isInteger(index) || index < 0) {
      res.status(400).json({ error: 'Invalid image index.' });
      return;
    }
    if (type === 'cabin') {
      coach.cabinImages = coach.cabinImages.filter((_, i) => i !== index);
    } else {
      coach.coachImages = coach.coachImages.filter((_, i) => i !== index);
    }
    saveDatabase(db);
    res.json({ coach: sanitizeCoachForPublic(coach) });
  });

  // --- PUBLIC BOOKINGS (ATOMIC ANTI-DOUBLE-BOOKING) ---
  app.post('/api/bookings', async (req, res) => {
    const coachId = Number(req.body?.coachId);
    const coach = db.coaches.find((c) => c.id === coachId);
    if (!coach) {
      res.status(404).json({ error: 'Selected coach not found.' });
      return;
    }

    const journeyDate = sanitizeText(req.body?.journeyDate, 20) || getTodayIso();
    const boardingPoint = sanitizeText(req.body?.boardingPoint, 120);
    const boardingTime = sanitizeText(req.body?.boardingTime, 40);
    const droppingPoint = sanitizeText(req.body?.droppingPoint, 120);
    const droppingTime = sanitizeText(req.body?.droppingTime, 40);
    const countryCode = sanitizeText(req.body?.countryCode, 8) || '+91';
    const mobile = sanitizeText(req.body?.mobile, 20).replace(/[^\d]/g, '');
    const email = sanitizeText(req.body?.email, 120);
    const stateOfResidence = sanitizeText(req.body?.stateOfResidence, 60);
    const whatsappUpdates = Boolean(req.body?.whatsappUpdates);
    const rawPassengers = Array.isArray(req.body?.passengers) ? req.body.passengers : [];

    if (!boardingPoint || !droppingPoint) {
      res.status(400).json({ error: 'Select both boarding and dropping points.' });
      return;
    }
    if (mobile.length < 7 || mobile.length > 15) {
      res.status(400).json({ error: 'Enter a valid mobile number.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (rawPassengers.length === 0 || rawPassengers.length > 12) {
      res.status(400).json({ error: 'Select between 1 and 12 sleeper berths.' });
      return;
    }

    // Check berth availability atomically before mutating anything
    const seen = new Set<string>();
    const validatedPassengers: {
      berthCode: string;
      deck: DeckType;
      fullName: string;
      age: number;
      gender: GenderType;
      fare: number;
    }[] = [];

    for (const rp of rawPassengers) {
      const berthCode = sanitizeText(rp?.berthCode, 5).toUpperCase();
      const fullName = sanitizeText(rp?.fullName, 80);
      const age = Number(rp?.age);
      const gender: GenderType =
        rp?.gender === 'Female' ? 'Female' : rp?.gender === 'Other' ? 'Other' : 'Male';

      if (!fullName) {
        res.status(400).json({ error: `Enter full name for berth ${berthCode}.` });
        return;
      }
      if (!Number.isFinite(age) || age < 1 || age > 110) {
        res.status(400).json({ error: `Enter a valid age (1–110) for berth ${berthCode}.` });
        return;
      }
      if (seen.has(berthCode)) {
        res.status(400).json({ error: `Duplicate berth ${berthCode} in request.` });
        return;
      }
      seen.add(berthCode);

      const berth = coach.berths.find((b) => b.code === berthCode);
      if (!berth) {
        res.status(404).json({ error: `Berth ${berthCode} does not exist on ${coach.coachCode}.` });
        return;
      }
      if (berth.status !== 'available') {
        res.status(409).json({ error: `Berth ${berthCode} was just sold. Please pick another berth.` });
        return;
      }
      validatedPassengers.push({
        berthCode,
        deck: berth.deck,
        fullName,
        age,
        gender,
        fare: berth.fare,
      });
    }

    const authPassenger = await resolveAuthenticatedPassenger(req);
    const baseFare = validatedPassengers.reduce((sum, p) => sum + p.fare, 0);
    const couponCodeInput = sanitizeText(req.body?.couponCode, 24);
    const freeCancellation = Boolean(req.body?.freeCancellation);
    const tripAssurance = Boolean(req.body?.tripAssurance);
    const paymentMethod = sanitizePaymentMethod(req.body?.paymentMethod);
    const isFirstBooking = !db.bookings.some(
      (b) =>
        b.status === 'confirmed' &&
        ((authPassenger && b.passengerUid === authPassenger.uid) ||
          normalizePassengerMobile(b.mobile) === normalizePassengerMobile(mobile) ||
          b.email.toLowerCase() === email.toLowerCase())
    );
    const fareBreakdown = computeFareBreakdown({
      baseFare,
      berthCount: validatedPassengers.length,
      operatorName: coach.operatorName,
      couponCode: couponCodeInput,
      freeCancellation,
      tripAssurance,
      isFirstBooking,
    });
    if (couponCodeInput && fareBreakdown.couponError) {
      res.status(400).json({ error: fareBreakdown.couponError });
      return;
    }

    const totalFare = fareBreakdown.totalFare;
    const pnr = generateUniquePnr();

    // Commit berth locks + manifest + booking + loyalty atomically
    for (const p of validatedPassengers) {
      const berth = coach.berths.find((b) => b.code === p.berthCode)!;
      berth.status = 'sold';

      if (!db.manifests[coach.id]) db.manifests[coach.id] = [];
      db.manifests[coach.id] = db.manifests[coach.id].filter((m) => m.berthCode !== p.berthCode);
      db.manifests[coach.id].push({
        id: `BKG-${pnr}-${p.berthCode}`,
        coachId: coach.id,
        berthCode: p.berthCode,
        deck: p.deck,
        passengerName: p.fullName,
        age: p.age,
        gender: p.gender,
        mobile: `${countryCode} ${mobile}`,
        pnr,
        journeyDate,
        source: 'booking',
        attendance: 'pending',
      });
    }

    const booking: BookingRecord = {
      id: crypto.randomUUID(),
      pnr,
      coachId: coach.id,
      coachCode: coach.coachCode,
      operatorName: coach.operatorName,
      coachNumber: coach.coachNumber,
      busType: coach.busType,
      journeyDate,
      fromCity: coach.fromCity,
      toCity: coach.toCity,
      departureTime: coach.departureTime,
      arrivalTime: coach.arrivalTime,
      duration: coach.duration,
      boardingPoint,
      boardingTime,
      droppingPoint,
      droppingTime,
      countryCode,
      mobile,
      email,
      stateOfResidence,
      whatsappUpdates,
      passengers: validatedPassengers.map(({ berthCode, fullName, age, gender, fare }) => ({
        berthCode,
        fullName,
        age,
        gender,
        fare,
      })),
      baseFare: fareBreakdown.baseFare,
      discountAmount: fareBreakdown.discountAmount,
      couponCode: fareBreakdown.appliedCoupon,
      addonTotal: fareBreakdown.addonTotal,
      freeCancellation,
      tripAssurance,
      paymentMethod,
      passengerUid: authPassenger?.uid,
      totalFare,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    db.bookings.unshift(booking);

    // Update 3+1 loyalty tracker ONLY for Jogeshwari Travels (Coach #9)
    if (coach.operatorName.toLowerCase().includes('jogeshwari')) {
      const existingLoyalty = db.loyalty.find((l) => l.mobile === mobile);
      if (existingLoyalty) {
        existingLoyalty.paidTrips += 1;
        existingLoyalty.freeTripsEarned = Math.floor(existingLoyalty.paidTrips / 3);
        existingLoyalty.lastTripDate = journeyDate;
        existingLoyalty.coachId = coach.id;
        existingLoyalty.operatorName = coach.operatorName;
        if (!existingLoyalty.passengerName) existingLoyalty.passengerName = validatedPassengers[0].fullName;
      } else {
        db.loyalty.unshift({
          mobile,
          passengerName: validatedPassengers[0].fullName,
          coachId: coach.id,
          operatorName: coach.operatorName,
          paidTrips: 1,
          freeTripsEarned: 0,
          lastTripDate: journeyDate,
          notes: `Enrolled via ${coach.coachCode} (${coach.operatorName})`,
        });
      }
    }

    saveDatabase(db);

    const [whatsappNotification, emailNotification] = await Promise.all([
      sendWhatsAppConfirmation(booking),
      sendBookingConfirmationEmail(booking),
    ]);

    res.status(201).json({
      booking,
      coach: sanitizeCoachForPublic(coach),
      whatsappNotification,
      emailNotification,
    });
  });

  // Public exact PNR receipt lookup
  app.get('/api/bookings/pnr/:pnr', (req, res) => {
    const pnr = sanitizeText(req.params.pnr, 20).toUpperCase();
    const booking = db.bookings.find((b) => b.pnr.toUpperCase() === pnr);
    if (!booking) {
      res.status(404).json({ error: `No E-Ticket found for PNR ${pnr}.` });
      return;
    }
    res.json({ booking });
  });

  // --- PASSENGER ACCOUNTS & TICKET HISTORY ---
  app.post('/api/passenger/signup', (req, res) => {
    const clientKey = sanitizeRateLimitKey('passenger-signup', req.ip || 'unknown');
    const gate = loginLimiter.check(clientKey);
    if (!gate.allowed) {
      res.status(429).json({
        error: `Too many attempts. Try again in ${Math.max(1, gate.retryAfterSeconds)} seconds.`,
      });
      return;
    }

    const fullName = sanitizeText(req.body?.fullName, 80);
    const mobile = normalizePassengerMobile(req.body?.mobile);
    const emailRaw = sanitizeText(req.body?.email, 254).toLowerCase();
    const pin = String(req.body?.pin ?? '').trim();

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Enter your full name.' });
      return;
    }
    if (!isValidPassengerMobile(mobile)) {
      res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (emailRaw && !isValidPassengerEmail(emailRaw)) {
      res.status(400).json({ error: 'Enter a valid email address or leave email blank.' });
      return;
    }
    if (!isValidPassengerPin(pin)) {
      res.status(400).json({ error: 'Create a 4 to 6 digit numeric PIN.' });
      return;
    }

    if (!Array.isArray(db.passengerAccounts)) db.passengerAccounts = [];
    const existingByMobile = db.passengerAccounts.find(
      (a) => normalizePassengerMobile(a.mobile) === mobile
    );
    if (existingByMobile) {
      res.status(409).json({ error: 'An account with this mobile number already exists. Please log in.' });
      return;
    }
    if (emailRaw) {
      const existingByEmail = db.passengerAccounts.find(
        (a) => a.email && a.email.toLowerCase() === emailRaw
      );
      if (existingByEmail) {
        res.status(409).json({
          error: 'This email is already linked to an account. Try logging in with Google or mobile.',
        });
        return;
      }
    }

    const now = new Date().toISOString();
    const account: StoredPassengerAccount = {
      uid: `pax-${crypto.randomUUID()}`,
      fullName,
      mobile,
      email: emailRaw,
      authProvider: 'mobile',
      pinHash: hashPassword(pin),
      createdAt: now,
      updatedAt: now,
    };
    db.passengerAccounts.push(account);
    saveDatabase(db);
    loginLimiter.reset(clientKey);
    const token = signToken('passenger', account.email || undefined, account.uid);
    res.status(201).json({ token, passenger: toPublicPassengerProfile(account) });
  });

  app.post('/api/passenger/login', (req, res) => {
    const mobile = normalizePassengerMobile(req.body?.mobile);
    const pin = String(req.body?.pin ?? '').trim();
    const clientKey = sanitizeRateLimitKey('passenger-login', `${req.ip || 'unknown'}:${mobile}`);
    const gate = loginLimiter.check(clientKey);
    if (!gate.allowed) {
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${Math.max(1, gate.retryAfterSeconds)} seconds.`,
      });
      return;
    }

    if (!isValidPassengerMobile(mobile) || !isValidPassengerPin(pin)) {
      loginLimiter.recordFailure(clientKey);
      res.status(400).json({ error: 'Enter your 10-digit mobile number and 4–6 digit PIN.' });
      return;
    }

    if (!Array.isArray(db.passengerAccounts)) db.passengerAccounts = [];
    const account = db.passengerAccounts.find((a) => normalizePassengerMobile(a.mobile) === mobile);
    if (!account || !account.pinHash || !verifyPasswordHash(pin, account.pinHash)) {
      loginLimiter.recordFailure(clientKey);
      res.status(401).json({ error: 'Invalid mobile number or PIN.' });
      return;
    }

    loginLimiter.reset(clientKey);
    const token = signToken('passenger', account.email || undefined, account.uid);
    res.json({ token, passenger: toPublicPassengerProfile(account) });
  });

  app.get('/api/passenger/me', async (req, res) => {
    const account = await resolveAuthenticatedPassenger(req);
    if (!account) {
      res.status(401).json({ error: 'Passenger sign-in required.' });
      return;
    }
    res.json({ passenger: toPublicPassengerProfile(account) });
  });

  app.patch('/api/passenger/profile', async (req, res) => {
    const account = await resolveAuthenticatedPassenger(req);
    if (!account) {
      res.status(401).json({ error: 'Passenger sign-in required.' });
      return;
    }
    const nextName = sanitizeText(req.body?.fullName, 80);
    const nextMobileRaw = req.body?.mobile !== undefined ? normalizePassengerMobile(req.body.mobile) : undefined;

    if (nextName && nextName.length >= 2) {
      account.fullName = nextName;
    }
    if (nextMobileRaw !== undefined) {
      if (nextMobileRaw && !isValidPassengerMobile(nextMobileRaw)) {
        res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
        return;
      }
      if (nextMobileRaw) {
        const conflict = (db.passengerAccounts || []).find(
          (a) => a.uid !== account.uid && normalizePassengerMobile(a.mobile) === nextMobileRaw
        );
        if (conflict) {
          res.status(409).json({ error: 'This mobile number is already linked to another account.' });
          return;
        }
      }
      account.mobile = nextMobileRaw;
    }
    account.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ passenger: toPublicPassengerProfile(account) });
  });

  app.post('/api/passenger/logout', (req, res) => {
    const token = extractBearer(req);
    if (token && verifyToken(token, 'passenger')) {
      const exp = getTokenExpiry(token);
      if (exp !== null) {
        revokedTokens.revoke(token, exp);
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/passenger/tickets', async (req, res) => {
    const account = await resolveAuthenticatedPassenger(req);
    if (!account) {
      res.status(401).json({ error: 'Sign in to view your ticket history.' });
      return;
    }
    const profile = toPublicPassengerProfile(account);
    const tickets = db.bookings
      .filter((b) => doesBookingBelongToPassenger(b, profile))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ tickets });
  });

  app.post('/api/passenger/tickets/:pnr/cancel', async (req, res) => {
    const account = await resolveAuthenticatedPassenger(req);
    if (!account) {
      res.status(401).json({ error: 'Sign in to cancel your ticket.' });
      return;
    }
    const pnr = sanitizeText(req.params.pnr, 20).toUpperCase();
    const booking = db.bookings.find((b) => b.pnr.toUpperCase() === pnr);
    if (!booking) {
      res.status(404).json({ error: `No booking found for PNR ${pnr}.` });
      return;
    }
    if (!doesBookingBelongToPassenger(booking, toPublicPassengerProfile(account))) {
      res.status(403).json({ error: 'You can only cancel tickets from your own account.' });
      return;
    }
    if (booking.status === 'cancelled') {
      res.json({ booking });
      return;
    }
    booking.status = 'cancelled';
    const coach = db.coaches.find((c) => c.id === booking.coachId);
    if (coach) {
      for (const p of booking.passengers) {
        const berth = coach.berths.find((b) => b.code === p.berthCode);
        if (berth) berth.status = 'available';
      }
      if (db.manifests[coach.id]) {
        db.manifests[coach.id] = db.manifests[coach.id].filter((m) => m.pnr !== booking.pnr);
      }
    }
    saveDatabase(db);
    res.json({ booking });
  });

  // --- PARTNER OPERATOR ONBOARDING (PUBLIC SUBMISSION & SAFE STATUS LOOKUP) ---
  function generatePartnerRef(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const existing = new Set((db.partnerApplications || []).map((a) => a.referenceId));
    let attempt = '';
    do {
      const bytes = crypto.randomBytes(6);
      attempt = `VTP-${Array.from(bytes, (b) => chars[b % chars.length]).join('')}`;
    } while (existing.has(attempt));
    return attempt;
  }

  function toPublicPartnerSummary(appRec: PartnerApplicationRecord): PartnerApplicationPublicSummary {
    const attachmentNames = [
      appRec.logoDataUrl ? appRec.logoFileName || 'Logo' : '',
      appRec.layoutDocDataUrl ? appRec.layoutDocName || 'Sleeper Berth Layout' : '',
      appRec.fareChartDataUrl ? appRec.fareChartDocName || 'Fare Chart' : '',
      appRec.kycDocDataUrl ? appRec.kycDocName || 'KYC / Bank Proof' : '',
    ].filter(Boolean);

    return {
      referenceId: appRec.referenceId,
      status: appRec.status,
      operatorName: appRec.operatorName,
      contactCity: appRec.contactCity || appRec.fromCity,
      fleetCount: appRec.fleetCount || 1,
      acType: appRec.acType || 'AC Sleeper',
      coachNumber: appRec.coachNumber,
      busType: appRec.busType,
      fromCity: appRec.fromCity,
      toCity: appRec.toCity,
      baseFare: appRec.baseFare,
      integrationMode: appRec.integrationMode,
      portalListings: appRec.portalListings,
      attachmentNames,
      reviewNote: appRec.reviewNote,
      listedCoachCode: appRec.listedCoachCode,
      createdAt: appRec.createdAt,
      reviewedAt: appRec.reviewedAt,
    };
  }

  app.post('/api/partner-applications', (req, res) => {
    const body = req.body ?? {};
    const integrationMode: 'dashboard' | 'gds_api' | 'hybrid' =
      body.integrationMode === 'gds_api'
        ? 'gds_api'
        : body.integrationMode === 'hybrid'
          ? 'hybrid'
          : 'dashboard';
    const acType: 'AC Sleeper' | 'Non-AC Sleeper' =
      body.acType === 'Non-AC Sleeper' ? 'Non-AC Sleeper' : 'AC Sleeper';

    const validation = validatePartnerApplication({
      ...body,
      integrationMode,
      acType,
    });
    if (!validation.valid) {
      res.status(400).json({
        error: Object.values(validation.errors)[0] || 'Please fix the highlighted fields.',
        errors: validation.errors,
      });
      return;
    }

    if (!Array.isArray(db.partnerApplications)) {
      db.partnerApplications = [];
    }
    if (db.partnerApplications.length >= 500) {
      res.status(429).json({ error: 'Application queue is full. Please contact support.' });
      return;
    }

    const record: PartnerApplicationRecord = {
      id: crypto.randomUUID(),
      referenceId: generatePartnerRef(),
      status: 'pending',
      operatorName: sanitizePlainText(body.operatorName, 80),
      contactPerson: sanitizePlainText(body.contactPerson, 80),
      contactCity: sanitizePlainText(body.contactCity, 60),
      mobile: String(body.mobile ?? '').replace(/\D/g, '').slice(-10),
      email: sanitizePlainText(body.email, 120).toLowerCase(),
      fleetCount: Math.max(1, Math.min(50, Math.round(Number(body.fleetCount) || 1))),
      coachNumber: sanitizePlainText(body.coachNumber, 30).toUpperCase(),
      additionalCoachNumbers: sanitizePlainText(body.additionalCoachNumbers, 240).toUpperCase() || undefined,
      acType,
      busType: sanitizePlainText(body.busType, 80) || 'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)',
      fromCity: sanitizePlainText(body.fromCity, 50),
      toCity: sanitizePlainText(body.toCity, 50),
      departureTime: sanitizePlainText(body.departureTime, 20) || '09:00 PM',
      arrivalTime: sanitizePlainText(body.arrivalTime, 20) || '05:30 AM',
      duration: sanitizePlainText(body.duration, 20) || '8h 30m',
      baseFare: Math.max(300, Math.min(25000, Math.round(Number(body.baseFare) || 950))),
      fareChartNotes: sanitizePlainText(body.fareChartNotes, 240) || undefined,
      boardingPointsText: sanitizePlainText(body.boardingPointsText, 400),
      droppingPointsText: sanitizePlainText(body.droppingPointsText, 400),
      rtoPermitNumber: sanitizePlainText(body.rtoPermitNumber, 40).toUpperCase(),
      gstNumber: sanitizePlainText(body.gstNumber, 20).toUpperCase() || undefined,
      panNumber: sanitizePlainText(body.panNumber, 15).toUpperCase() || undefined,
      cancellationPolicy: sanitizePlainText(body.cancellationPolicy, 40) || 'Standard',
      bankAccountHolder: sanitizePlainText(body.bankAccountHolder, 80),
      bankAccountMasked: maskAccountNumber(String(body.bankAccountNumber ?? '')),
      bankIfsc: sanitizePlainText(body.bankIfsc, 15).toUpperCase(),
      integrationMode,
      apiBaseUrl: sanitizePlainText(body.apiBaseUrl, 200) || undefined,
      portalListings: sanitizePortals(body.portalListings),
      logoDataUrl: body.logoDataUrl && isValidLogoDataUrl(body.logoDataUrl) ? body.logoDataUrl : undefined,
      logoFileName: body.logoDataUrl ? sanitizePlainText(body.logoFileName, 80) || 'logo' : undefined,
      layoutDocDataUrl:
        body.layoutDocDataUrl && isValidAttachmentDataUrl(body.layoutDocDataUrl)
          ? body.layoutDocDataUrl
          : undefined,
      layoutDocName: body.layoutDocDataUrl ? sanitizePlainText(body.layoutDocName, 80) || 'berth-layout' : undefined,
      fareChartDataUrl:
        body.fareChartDataUrl && isValidAttachmentDataUrl(body.fareChartDataUrl)
          ? body.fareChartDataUrl
          : undefined,
      fareChartDocName: body.fareChartDataUrl ? sanitizePlainText(body.fareChartDocName, 80) || 'fare-chart' : undefined,
      kycDocDataUrl:
        body.kycDocDataUrl && isValidAttachmentDataUrl(body.kycDocDataUrl)
          ? body.kycDocDataUrl
          : undefined,
      kycDocName: body.kycDocDataUrl ? sanitizePlainText(body.kycDocName, 80) || 'kyc-bank' : undefined,
      notes: sanitizePlainText(body.notes, 400) || undefined,
      createdAt: new Date().toISOString(),
    };

    db.partnerApplications.unshift(record);
    saveDatabase(db);
    res.status(201).json({ application: toPublicPartnerSummary(record) });
  });

  app.get('/api/partner-applications/status/:ref', (req, res) => {
    const ref = sanitizePlainText(req.params.ref, 20).toUpperCase();
    const record = (db.partnerApplications || []).find((a) => a.referenceId.toUpperCase() === ref);
    if (!record) {
      res.status(404).json({ error: `No partner application found for reference ${ref}.` });
      return;
    }
    res.json({ application: toPublicPartnerSummary(record) });
  });

  // --- OPERATOR-ONLY PROTECTED ENDPOINTS ---
  app.get('/api/operator/overview', requireOperator, (_req, res) => {
    const manifestCounts: Record<number, number> = {};
    for (const coach of db.coaches) {
      manifestCounts[coach.id] = (db.manifests[coach.id] || []).length;
    }
    const partnerApplications = db.partnerApplications || [];
    const mergedLoyalty = buildJogeshwariLoyaltyEntries({
      coaches: db.coaches,
      manifests: db.manifests,
      bookings: db.bookings,
      manualLoyalty: db.loyalty,
    });
    const manifestBookings = buildManifestBookingEntries({
      coaches: db.coaches,
      manifests: db.manifests,
      bookings: db.bookings,
    });
    res.json({
      coaches: db.coaches.map(sanitizeCoachForPublic),
      bookings: [...db.bookings, ...manifestBookings],
      loyalty: mergedLoyalty,
      manifestCounts,
      pendingPartnerCount: partnerApplications.filter((a) => a.status === 'pending').length,
      siteLockEnabled: db.siteLockEnabled,
    });
  });

  // --- PARTNER REQUESTS SECOND-FACTOR EMAIL + PIN AUTH ---
  app.get('/api/operator/partner-auth/status', requireOperator, (req, res) => {
    const partnerToken = extractPartnerToken(req);
    const authenticated = verifyToken(partnerToken, 'partner_reviewer');
    const tokenEmail = authenticated ? getTokenPayload(partnerToken)?.email : undefined;
    res.json({
      configured: isPartnerReviewConfigured(),
      authenticated,
      envManaged: isPartnerReviewEnvConfigured(),
      ...(tokenEmail ? { email: tokenEmail } : {}),
    });
  });

  app.post('/api/operator/partner-auth/setup', requireOperator, (req, res) => {
    if (isPartnerReviewEnvConfigured()) {
      res.status(409).json({
        error: 'Partner Requests email and PIN are already managed via server environment.',
      });
      return;
    }
    if (db.partnerReviewEmail && db.partnerReviewPinHash) {
      res.status(409).json({
        error: 'Partner Requests email and PIN are already configured.',
      });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!isValidPassengerEmail(email)) {
      res.status(400).json({ error: 'Enter a valid authorized email address.' });
      return;
    }
    if (!isValidOperatorPin(pin)) {
      res.status(400).json({ error: 'Choose a numeric PIN of 4 to 8 digits.' });
      return;
    }
    db.partnerReviewEmail = email;
    db.partnerReviewPinHash = hashPassword(pin);
    saveDatabase(db);
    res.json({
      token: signToken('partner_reviewer', email),
      email,
    });
  });

  app.post('/api/operator/partner-auth/unlock', requireOperator, (req, res) => {
    const rateKey = sanitizeRateLimitKey(req.ip, 'partner-review');
    const check = loginLimiter.check(rateKey);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${Math.ceil(check.retryAfterSeconds / 60)} minute(s) before trying again.`,
      });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!isValidPassengerEmail(email) || !isValidOperatorPin(pin)) {
      res.status(400).json({ error: 'Enter a valid email address and 4 to 8 digit PIN.' });
      return;
    }

    let valid = false;
    if (isPartnerReviewEnvConfigured()) {
      const envEmail = process.env.PARTNER_REVIEW_EMAIL!.trim().toLowerCase();
      const envPin = process.env.PARTNER_REVIEW_PIN!.trim();
      const emailOk = verifyPlainEnvSecret(email, envEmail);
      const pinOk = verifyPlainEnvSecret(pin, envPin);
      valid = emailOk && pinOk;
    } else if (db.partnerReviewEmail && db.partnerReviewPinHash) {
      const emailOk = verifyPlainEnvSecret(email, db.partnerReviewEmail.trim().toLowerCase());
      const pinOk = verifyPasswordHash(pin, db.partnerReviewPinHash);
      valid = emailOk && pinOk;
    } else {
      res.status(400).json({
        error: 'Partner Requests email and PIN are not configured yet. Complete setup first.',
      });
      return;
    }

    if (!valid) {
      const failure = loginLimiter.recordFailure(rateKey);
      if (!failure.allowed) {
        res.setHeader('Retry-After', String(failure.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed attempts. Partner Requests locked for ${Math.ceil(failure.retryAfterSeconds / 60)} minute(s).`,
        });
        return;
      }
      res.status(401).json({
        error: `Invalid email or PIN. ${failure.remainingAttempts} attempt(s) remaining.`,
      });
      return;
    }

    loginLimiter.reset(rateKey);
    res.json({
      token: signToken('partner_reviewer', email),
      email,
    });
  });

  app.post('/api/operator/partner-auth/lock', requireOperator, (req, res) => {
    const token = extractPartnerToken(req);
    const exp = getTokenExpiry(token);
    if (token && exp) {
      revokedTokens.revoke(token, exp);
    }
    res.json({ ok: true });
  });

  app.get('/api/operator/partner-applications', requireOperator, requirePartnerReviewer, (_req, res) => {
    const applications = (db.partnerApplications || []).slice().sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    res.json({ applications });
  });

  app.post('/api/operator/partner-applications/:id/approve', requireOperator, requirePartnerReviewer, (req, res) => {
    const id = sanitizePlainText(req.params.id, 80);
    const list = db.partnerApplications || [];
    const application = list.find((a) => a.id === id);
    if (!application) {
      res.status(404).json({ error: 'Partner application not found.' });
      return;
    }
    if (application.status === 'approved') {
      res.status(409).json({ error: 'This application is already approved and listed.' });
      return;
    }

    const maxId = db.coaches.reduce((max, c) => Math.max(max, c.id), 0);
    const nextId = maxId + 1;
    const template = db.coaches[0];
    const boardingParsed = parseStopList(
      application.boardingPointsText,
      application.fromCity,
      application.departureTime
    );
    const droppingParsed = parseStopList(
      application.droppingPointsText,
      application.toCity,
      application.arrivalTime
    );

    const newCoach: CoachRecord = {
      ...JSON.parse(JSON.stringify(template)),
      id: nextId,
      coachCode: `Coach #${nextId}`,
      operatorName: application.operatorName,
      coachNumber: application.coachNumber,
      busType: application.busType,
      fromCity: application.fromCity,
      toCity: application.toCity,
      departureTime: application.departureTime,
      arrivalTime: application.arrivalTime,
      duration: application.duration,
      baseFare: application.baseFare,
      rating: 4.8,
      reviewCount: 1,
      boardingPoints: boardingParsed.map((s, idx) => ({
        id: `bp-${nextId}-${idx + 1}`,
        ...s,
      })),
      droppingPoints: droppingParsed.map((s, idx) => ({
        id: `dp-${nextId}-${idx + 1}`,
        ...s,
      })),
      cancellationSlabs: buildCancellationSlabsFromPolicy(application.cancellationPolicy),
      berths: template.berths.map((b) => ({
        ...b,
        fare: application.baseFare + (b.deck === 'lower' ? 120 : 0) + (b.berthType === 'single' ? 150 : 0),
        status: 'available',
      })),
    };

    db.coaches.push(newCoach);
    db.manifests[nextId] = [];
    application.status = 'approved';
    application.listedCoachId = nextId;
    application.listedCoachCode = newCoach.coachCode;
    application.reviewNote = sanitizePlainText(req.body?.reviewNote, 240) || `Approved & listed as ${newCoach.coachCode}`;
    application.reviewedAt = new Date().toISOString();
    saveDatabase(db);

    res.json({ application, coach: sanitizeCoachForPublic(newCoach) });
  });

  app.post('/api/operator/partner-applications/:id/reject', requireOperator, requirePartnerReviewer, (req, res) => {
    const id = sanitizePlainText(req.params.id, 80);
    const list = db.partnerApplications || [];
    const application = list.find((a) => a.id === id);
    if (!application) {
      res.status(404).json({ error: 'Partner application not found.' });
      return;
    }
    if (application.status === 'approved') {
      res.status(409).json({ error: 'Cannot reject an already approved application.' });
      return;
    }
    application.status = 'rejected';
    application.reviewNote = sanitizePlainText(req.body?.reviewNote, 240) || 'Please verify permit and bank details and re-apply.';
    application.reviewedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ application });
  });

  // Private passenger manifest per coach (strictly separate per bus ID)
  app.get('/api/operator/manifests/:coachId', requireOperator, (req, res) => {
    const coachId = Number(req.params.coachId);
    const coach = db.coaches.find((c) => c.id === coachId);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    const list = (db.manifests[coachId] || []).slice().sort((a, b) => {
      const aNum = parseInt(a.berthCode.slice(1), 10);
      const bNum = parseInt(b.berthCode.slice(1), 10);
      return a.deck === b.deck ? aNum - bNum : a.deck === 'lower' ? -1 : 1;
    });
    res.json({
      coach: sanitizeCoachForPublic(coach),
      passengers: list,
    });
  });

  // Add or update manifest passenger (authorized operator only)
  app.post('/api/operator/manifests/:coachId', requireOperator, (req, res) => {
    const coachId = Number(req.params.coachId);
    const coach = db.coaches.find((c) => c.id === coachId);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    const berthCode = sanitizeText(req.body?.berthCode, 5).toUpperCase();
    const passengerName = sanitizeText(req.body?.passengerName, 80);
    const age = Number(req.body?.age);
    const gender = sanitizeText(req.body?.gender, 20) || 'Not specified';
    const mobile = sanitizeText(req.body?.mobile, 20);
    const journeyDate = sanitizeText(req.body?.journeyDate, 20) || getTodayIso();
    const berth = coach.berths.find((b) => b.code === berthCode);
    if (!berth) {
      res.status(400).json({ error: 'Valid berth code (L1–L18 or U1–U18) required.' });
      return;
    }
    if (!passengerName || !Number.isFinite(age) || age < 1 || age > 110) {
      res.status(400).json({ error: 'Valid passenger name and age (1–110) required.' });
      return;
    }
    if (!db.manifests[coachId]) db.manifests[coachId] = [];
    const existingIdx = db.manifests[coachId].findIndex((m) => m.berthCode === berthCode);
    const entry: ManifestPassenger = {
      id: existingIdx >= 0 ? db.manifests[coachId][existingIdx].id : `MAN-${coachId}-${berthCode}-${Date.now()}`,
      coachId,
      berthCode,
      deck: berth.deck,
      passengerName,
      age,
      gender,
      mobile,
      pnr: existingIdx >= 0 ? db.manifests[coachId][existingIdx].pnr : undefined,
      journeyDate,
      source: existingIdx >= 0 ? db.manifests[coachId][existingIdx].source : 'manual',
      attendance: existingIdx >= 0 ? db.manifests[coachId][existingIdx].attendance : 'pending',
    };
    if (existingIdx >= 0) {
      db.manifests[coachId][existingIdx] = entry;
    } else {
      db.manifests[coachId].push(entry);
      if (isJogeshwariCoach(coach.operatorName)) {
        const normMobile = normalizeLoyaltyMobile(mobile);
        if (normMobile.length >= 7) {
          const existingLoyalty = db.loyalty.find(
            (l) => normalizeLoyaltyMobile(l.mobile) === normMobile
          );
          if (existingLoyalty) {
            existingLoyalty.paidTrips += 1;
            const offer = formatJogeshwariOfferStatus(existingLoyalty.paidTrips);
            existingLoyalty.freeTripsEarned = offer.freeTripsEarned;
            existingLoyalty.offerStatus = offer.offerStatus;
            existingLoyalty.lastTripDate = journeyDate;
            existingLoyalty.berthCode = berthCode;
            existingLoyalty.age = age;
            existingLoyalty.gender = gender;
            existingLoyalty.coachId = coach.id;
            existingLoyalty.operatorName = coach.operatorName;
            if (!existingLoyalty.passengerName) existingLoyalty.passengerName = passengerName;
          } else {
            const offer = formatJogeshwariOfferStatus(1);
            db.loyalty.unshift({
              entryKey: `MOB-${normMobile}`,
              mobile: normMobile,
              passengerName,
              coachId: coach.id,
              operatorName: coach.operatorName,
              berthCode,
              age,
              gender,
              source: 'manual',
              paidTrips: 1,
              freeTripsEarned: offer.freeTripsEarned,
              offerStatus: offer.offerStatus,
              lastTripDate: journeyDate,
              notes: `Enrolled via ${coach.coachCode} manifest berth ${berthCode}`,
            });
          }
        }
      }
    }
    berth.status = 'sold';
    saveDatabase(db);
    res.json({ passenger: entry, coach: sanitizeCoachForPublic(coach) });
  });

  app.patch('/api/operator/manifests/:coachId/:entryId/attendance', requireOperator, (req, res) => {
    const coachId = Number(req.params.coachId);
    const entryId = sanitizeText(req.params.entryId, 80);
    const attendance: AttendanceStatus =
      req.body?.attendance === 'present'
        ? 'present'
        : req.body?.attendance === 'absent'
          ? 'absent'
          : 'pending';
    const list = db.manifests[coachId] || [];
    const entry = list.find((m) => m.id === entryId);
    if (!entry) {
      res.status(404).json({ error: 'Passenger entry not found.' });
      return;
    }
    entry.attendance = attendance;
    saveDatabase(db);
    res.json({ passenger: entry });
  });

  app.delete('/api/operator/manifests/:coachId/:entryId', requireOperator, (req, res) => {
    const coachId = Number(req.params.coachId);
    const entryId = sanitizeText(req.params.entryId, 80);
    const coach = db.coaches.find((c) => c.id === coachId);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    const list = db.manifests[coachId] || [];
    const entry = list.find((m) => m.id === entryId);
    if (!entry) {
      res.status(404).json({ error: 'Passenger entry not found.' });
      return;
    }
    db.manifests[coachId] = list.filter((m) => m.id !== entryId);
    const berth = coach.berths.find((b) => b.code === entry.berthCode);
    if (berth) berth.status = 'available';
    saveDatabase(db);
    res.json({ coach: sanitizeCoachForPublic(coach) });
  });

  // Berth & Fare Editor (update multiple berths atomically)
  app.patch('/api/operator/coaches/:id/berths', requireOperator, (req, res) => {
    const id = Number(req.params.id);
    const coach = db.coaches.find((c) => c.id === id);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    for (const u of updates) {
      const code = sanitizeText(u?.code, 5).toUpperCase();
      const berth = coach.berths.find((b) => b.code === code);
      if (!berth) continue;
      if (u.fare !== undefined) {
        const nextFare = Number(u.fare);
        if (Number.isFinite(nextFare) && nextFare >= 100 && nextFare <= 25000) {
          berth.fare = Math.round(nextFare);
        }
      }
      if (u.status === 'available' || u.status === 'sold') {
        berth.status = u.status;
      }
    }
    saveDatabase(db);
    res.json({ coach: sanitizeCoachForPublic(coach) });
  });

  // Add new coach
  app.post('/api/operator/coaches', requireOperator, (req, res) => {
    const maxId = db.coaches.reduce((max, c) => Math.max(max, c.id), 0);
    const nextId = maxId + 1;
    const operatorName = sanitizeText(req.body?.operatorName, 80);
    const coachNumber = sanitizeText(req.body?.coachNumber, 30);
    const fromCity = sanitizeText(req.body?.fromCity, 50);
    const toCity = sanitizeText(req.body?.toCity, 50);
    const departureTime = sanitizeText(req.body?.departureTime, 20) || '09:00 PM';
    const arrivalTime = sanitizeText(req.body?.arrivalTime, 20) || '05:30 AM';
    const duration = sanitizeText(req.body?.duration, 20) || '8h 30m';
    const busType = sanitizeText(req.body?.busType, 80) || 'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)';
    const baseFare = Math.max(300, Math.round(Number(req.body?.baseFare) || 950));

    if (!operatorName || !coachNumber || !fromCity || !toCity) {
      res.status(400).json({ error: 'Operator name, coach number, From city, and To city are required.' });
      return;
    }

    const template = db.coaches[0];
    const newCoach: CoachRecord = {
      ...JSON.parse(JSON.stringify(template)),
      id: nextId,
      coachCode: `Coach #${nextId}`,
      operatorName,
      coachNumber,
      busType,
      fromCity,
      toCity,
      departureTime,
      arrivalTime,
      duration,
      baseFare,
      rating: 4.8,
      reviewCount: 1,
      berths: template.berths.map((b) => ({
        ...b,
        fare: baseFare + (b.deck === 'lower' ? 120 : 0) + (b.berthType === 'single' ? 150 : 0),
        status: 'available',
      })),
    };
    db.coaches.push(newCoach);
    db.manifests[nextId] = [];
    saveDatabase(db);
    res.status(201).json({ coach: sanitizeCoachForPublic(newCoach) });
  });

  // Update existing coach metadata
  app.patch('/api/operator/coaches/:id', requireOperator, (req, res) => {
    const id = Number(req.params.id);
    const coach = db.coaches.find((c) => c.id === id);
    if (!coach) {
      res.status(404).json({ error: 'Coach not found.' });
      return;
    }
    if (req.body?.operatorName) coach.operatorName = sanitizeText(req.body.operatorName, 80);
    if (req.body?.coachNumber) coach.coachNumber = sanitizeText(req.body.coachNumber, 30);
    if (req.body?.busType) coach.busType = sanitizeText(req.body.busType, 80);
    if (req.body?.fromCity) coach.fromCity = sanitizeText(req.body.fromCity, 50);
    if (req.body?.toCity) coach.toCity = sanitizeText(req.body.toCity, 50);
    if (req.body?.departureTime) coach.departureTime = sanitizeText(req.body.departureTime, 20);
    if (req.body?.arrivalTime) coach.arrivalTime = sanitizeText(req.body.arrivalTime, 20);
    if (req.body?.duration) coach.duration = sanitizeText(req.body.duration, 20);
    if (req.body?.baseFare !== undefined) {
      const f = Math.round(Number(req.body.baseFare));
      if (Number.isFinite(f) && f >= 200) coach.baseFare = f;
    }
    saveDatabase(db);
    res.json({ coach: sanitizeCoachForPublic(coach) });
  });

  // Cancel booking & release berths
  app.post('/api/operator/bookings/:pnr/cancel', requireOperator, (req, res) => {
    const pnr = sanitizeText(req.params.pnr, 20).toUpperCase();
    const booking = db.bookings.find((b) => b.pnr === pnr);
    if (!booking) {
      const parsedManifest = parseManifestPnr(pnr);
      if (parsedManifest) {
        const list = db.manifests[parsedManifest.coachId] || [];
        const entry = list.find((m) => m.berthCode === parsedManifest.berthCode);
        if (entry) {
          const coach = db.coaches.find((c) => c.id === parsedManifest.coachId);
          db.manifests[parsedManifest.coachId] = list.filter((m) => m.id !== entry.id);
          if (coach) {
            const berth = coach.berths.find((b) => b.code === parsedManifest.berthCode);
            if (berth) berth.status = 'available';
          }
          saveDatabase(db);
          res.json({
            booking: {
              id: entry.id,
              pnr,
              coachId: parsedManifest.coachId,
              coachCode: coach?.coachCode || `Coach #${parsedManifest.coachId}`,
              operatorName: coach?.operatorName || '',
              coachNumber: coach?.coachNumber || '',
              busType: coach?.busType || '',
              journeyDate: entry.journeyDate,
              fromCity: coach?.fromCity || '',
              toCity: coach?.toCity || '',
              departureTime: coach?.departureTime || '',
              arrivalTime: coach?.arrivalTime || '',
              duration: coach?.duration || '',
              boardingPoint: coach?.boardingPoints?.[0]?.name || coach?.fromCity || '',
              boardingTime: coach?.boardingPoints?.[0]?.time || coach?.departureTime || '',
              droppingPoint: coach?.droppingPoints?.[coach.droppingPoints.length - 1]?.name || coach?.toCity || '',
              droppingTime: coach?.droppingPoints?.[coach.droppingPoints.length - 1]?.time || coach?.arrivalTime || '',
              countryCode: '+91',
              mobile: entry.mobile || '',
              email: '',
              stateOfResidence: 'Maharashtra',
              whatsappUpdates: false,
              passengers: [
                {
                  berthCode: entry.berthCode,
                  fullName: entry.passengerName,
                  age: entry.age,
                  gender: entry.gender,
                  fare: coach?.berths.find((b) => b.code === entry.berthCode)?.fare ?? coach?.baseFare ?? 0,
                },
              ],
              totalFare: coach?.berths.find((b) => b.code === entry.berthCode)?.fare ?? coach?.baseFare ?? 0,
              status: 'cancelled',
              recordSource: 'manifest',
              createdAt: `${entry.journeyDate}T00:00:00.000Z`,
            },
          });
          return;
        }
      }
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.status === 'cancelled') {
      res.json({ booking });
      return;
    }
    booking.status = 'cancelled';
    const coach = db.coaches.find((c) => c.id === booking.coachId);
    if (coach) {
      for (const p of booking.passengers) {
        const berth = coach.berths.find((b) => b.code === p.berthCode);
        if (berth) berth.status = 'available';
      }
      if (db.manifests[coach.id]) {
        db.manifests[coach.id] = db.manifests[coach.id].filter((m) => m.pnr !== pnr);
      }
    }
    saveDatabase(db);
    res.json({ booking });
  });

  // Permanently remove booking (or manifest entry) from Bookings & PNRs
  app.delete('/api/operator/bookings/:pnr', requireOperator, (req, res) => {
    const pnr = sanitizeText(req.params.pnr, 20).toUpperCase();
    const idx = db.bookings.findIndex((b) => b.pnr === pnr);
    if (idx !== -1) {
      const [removed] = db.bookings.splice(idx, 1);
      const coach = db.coaches.find((c) => c.id === removed.coachId);
      if (coach) {
        for (const p of removed.passengers) {
          const berth = coach.berths.find((b) => b.code === p.berthCode);
          if (berth && removed.status !== 'cancelled') berth.status = 'available';
        }
        if (db.manifests[coach.id]) {
          db.manifests[coach.id] = db.manifests[coach.id].filter((m) => m.pnr !== pnr);
        }
      }
      saveDatabase(db);
      res.json({ ok: true, pnr });
      return;
    }

    const parsedManifest = parseManifestPnr(pnr);
    if (parsedManifest) {
      const list = db.manifests[parsedManifest.coachId] || [];
      const entry = list.find((m) => m.berthCode === parsedManifest.berthCode);
      if (entry) {
        db.manifests[parsedManifest.coachId] = list.filter((m) => m.id !== entry.id);
        const coach = db.coaches.find((c) => c.id === parsedManifest.coachId);
        if (coach) {
          const berth = coach.berths.find((b) => b.code === parsedManifest.berthCode);
          if (berth) berth.status = 'available';
        }
        saveDatabase(db);
        res.json({ ok: true, pnr });
        return;
      }
    }

    res.status(404).json({ error: 'Booking not found.' });
  });

  // Loyalty tracker CRUD (supports mobile enrollment AND manifest entryKey updates)
  app.post('/api/operator/loyalty', requireOperator, (req, res) => {
    const mobile = normalizeLoyaltyMobile(sanitizeText(req.body?.mobile, 20));
    const entryKey = sanitizeText(req.body?.entryKey, 60);
    const berthCode = sanitizeText(req.body?.berthCode, 10).toUpperCase() || undefined;
    const passengerName = sanitizeText(req.body?.passengerName, 80);
    const paidTrips = Math.max(0, Math.round(Number(req.body?.paidTrips) || 0));
    const notes = sanitizeText(req.body?.notes, 160);
    const isManifestKey = entryKey.startsWith('MANIFEST-C');

    if (mobile.length < 7 && !isManifestKey) {
      res.status(400).json({ error: 'Valid mobile number (or Jogeshwari manifest entry) required.' });
      return;
    }
    const jogeshwariCoach = db.coaches.find((c) => isJogeshwariCoach(c.operatorName));
    const resolvedCoachId = jogeshwariCoach?.id ?? 9;
    const resolvedOperatorName = jogeshwariCoach?.operatorName ?? 'Jogeshwari Travels';
    const offer = formatJogeshwariOfferStatus(paidTrips);

    const existing = db.loyalty.find((l) => {
      if (isManifestKey && l.entryKey === entryKey) return true;
      if (mobile.length >= 7 && normalizeLoyaltyMobile(l.mobile) === mobile) return true;
      return false;
    });

    if (existing) {
      existing.passengerName = passengerName || existing.passengerName;
      if (mobile.length >= 7) existing.mobile = mobile;
      if (isManifestKey) existing.entryKey = entryKey;
      if (berthCode) existing.berthCode = berthCode;
      existing.coachId = resolvedCoachId;
      existing.operatorName = resolvedOperatorName;
      existing.paidTrips = paidTrips;
      existing.freeTripsEarned = offer.freeTripsEarned;
      existing.offerStatus = offer.offerStatus;
      existing.lastTripDate = getTodayIso();
      existing.notes = notes || existing.notes;
    } else {
      const targetKey = isManifestKey
        ? entryKey
        : berthCode
          ? getManifestLoyaltyKey(resolvedCoachId, berthCode)
          : `MOB-${mobile}`;
      db.loyalty.unshift({
        entryKey: isManifestKey ? entryKey : targetKey,
        mobile: mobile.length >= 7 ? mobile : '',
        passengerName: passengerName || 'Guest Passenger',
        coachId: resolvedCoachId,
        operatorName: resolvedOperatorName,
        berthCode,
        source: isManifestKey ? 'preloaded' : 'manual',
        paidTrips,
        freeTripsEarned: offer.freeTripsEarned,
        offerStatus: offer.offerStatus,
        lastTripDate: getTodayIso(),
        notes: notes || `3+1 Loyalty updated for ${resolvedOperatorName}`,
      });
    }
    saveDatabase(db);
    const mergedLoyalty = buildJogeshwariLoyaltyEntries({
      coaches: db.coaches,
      manifests: db.manifests,
      bookings: db.bookings,
      manualLoyalty: db.loyalty,
    });
    res.json({ loyalty: mergedLoyalty });
  });

  // Full JSON Database Backup (protected)
  app.get('/api/operator/backup', requireOperator, (_req, res) => {
    const {
      sitePasswordHash: _s,
      operatorPasswordHash: _o,
      operatorPinHash: _p,
      partnerReviewEmail: _pre,
      partnerReviewPinHash: _prp,
      passengerAccounts: _pa,
      ...safeExport
    } = db;
    res.setHeader('Content-Disposition', `attachment; filename="vanshraj-backup-${getTodayIso()}.json"`);
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify(safeExport, null, 2));
  });

  // Reset Demo Data (protected; restores exact #1-#10 manifests & 70 coaches)
  app.post('/api/operator/reset', requireOperator, (_req, res) => {
    db = buildFreshDatabase({
      sitePasswordHash: db.sitePasswordHash,
      operatorPasswordHash: db.operatorPasswordHash,
      operatorPinHash: db.operatorPinHash,
      partnerReviewEmail: db.partnerReviewEmail,
      partnerReviewPinHash: db.partnerReviewPinHash,
      siteLockEnabled: db.siteLockEnabled,
      passengerAccounts: db.passengerAccounts,
    });
    saveDatabase(db);
    res.json({ ok: true });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  // Vite middleware in dev / static dist in prod
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Vite 8 in middlewareMode with ws:false/hmr:false still emits a top-level
    // transport.connect(...) targeting port 24678, which fails behind the
    // port-3000 proxy with "Error: WebSocket closed without opened.".
    app.get(['/@vite/client', '/node_modules/vite/dist/client/client.mjs'], async (req, res, next) => {
      try {
        const result = await vite.transformRequest(req.path);
        if (!result) return next();
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middleware mode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return undefined;'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vanshraj Tours & Travels server listening on http://localhost:${PORT}`);
  });
}

function isMainModule(): boolean {
  if (!process.argv[1]) return false;
  try {
    if (typeof import.meta !== 'undefined' && import.meta.url) {
      return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
    }
  } catch {
    return false;
  }
  return false;
}

if (isMainModule()) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
