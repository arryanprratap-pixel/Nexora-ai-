import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import {
  calculateCreditsPriceInr,
  clampPurchaseCredits,
  formatBanStatusLabel,
  formatCredits,
  getToolCreditCostTenths,
  isAccountCurrentlyBanned,
  isUnlimitedCreditEmail,
  MAX_PURCHASE_CREDITS,
  MIN_PURCHASE_CREDITS,
  STARTER_CREDIT_TENTHS,
} from './src/utils/creditsConfig.ts';
import type {
  AccountCreditRecord,
  GameTargetEngine,
  PaymentRequestRecord,
  ToolId,
} from './src/types/nexora.ts';

interface LocalAuthRecord {
  uid: string;
  email: string;
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: number;
}

interface LedgerDatabase {
  accounts: Record<string, AccountCreditRecord>;
  paymentRequests: PaymentRequestRecord[];
  localAuth?: Record<string, LocalAuthRecord>;
}

function loadFirebaseConfig(): {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
} {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    ...(typeof __dirname === 'string'
      ? [path.resolve(__dirname, 'firebase-applet-config.json')]
      : []),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8')) as {
          apiKey?: string;
          projectId?: string;
          firestoreDatabaseId?: string;
        };
        return parsed || {};
      }
    } catch {
      // continue to next candidate
    }
  }
  return {
    apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '',
    projectId: process.env.FIREBASE_PROJECT_ID || 'practical-galaxy-ppp0d',
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || '(default)',
  };
}

const FIREBASE_CONFIG = loadFirebaseConfig();

function resolveStoreDir(): string {
  const cwd = process.cwd();
  if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    try {
      fs.accessSync(cwd, fs.constants.W_OK);
      return cwd;
    } catch {
      // fall through to os.tmpdir()
    }
  }
  return os.tmpdir();
}

const STORE_DIR = resolveStoreDir();
const STORE_PATH = (process.env.NEXORA_STORE_PATH || '').trim() || path.join(STORE_DIR, '.nexora-store.json');
const TEMP_STORE_PATH = `${STORE_PATH}.tmp`;

const DEFAULT_ADMIN_ID = 'Aryan';
const DEFAULT_ADMIN_SCRYPT_SALT = 'nexora_admin_salt_v1';
const DEFAULT_ADMIN_SCRYPT_HEX =
  'eaaa591d0f7733209614c1c1621ee470661d40ec298f223bb7863c23663d7da5a6cb7f62f43243df9194b398cd8d62f94af4a448fbc79ed78e2cc82dec93dc0e';

const ADMIN_TOKEN_SECRET =
  (process.env.ADMIN_TOKEN_SECRET || '').trim() ||
  crypto
    .createHash('sha256')
    .update(
      `nexora_server_hmac_v2:${(process.env.ADMIN_PASSWORD || '').trim() || DEFAULT_ADMIN_SCRYPT_HEX}:${FIREBASE_CONFIG.projectId || 'practical-galaxy-ppp0d'}`
    )
    .digest('hex');

const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const RECEIPT_TTL_MS = 5 * 60 * 1000;
const refundedReceiptIds = new Set<string>();

let lastLoadedMtimeMs = 0;

function backfillLocalAuthAccounts(db: LedgerDatabase): boolean {
  let changed = false;
  if (!db.localAuth) return false;
  for (const authRec of Object.values(db.localAuth)) {
    if (!authRec || !authRec.uid) continue;
    if (!db.accounts[authRec.uid]) {
      const now = Date.now();
      db.accounts[authRec.uid] = {
        uid: authRec.uid,
        email: authRec.email,
        displayName: authRec.displayName || authRec.email.split('@')[0] || 'Creator',
        creditTenths: STARTER_CREDIT_TENTHS,
        ...(isUnlimitedCreditEmail(authRec.email) ? { isUnlimited: true } : {}),
        banUntil: null,
        totalChatsUsed: 0,
        totalAppsBuilt: 0,
        createdAt: authRec.createdAt || now,
        updatedAt: authRec.createdAt || now,
      };
      changed = true;
    }
  }
  return changed;
}

function loadStore(): LedgerDatabase {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { accounts: {}, paymentRequests: [], localAuth: {} };
    }
    const stat = fs.statSync(STORE_PATH);
    lastLoadedMtimeMs = stat.mtimeMs || 0;
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LedgerDatabase>;
    const db: LedgerDatabase = {
      accounts: parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
      paymentRequests: Array.isArray(parsed.paymentRequests) ? parsed.paymentRequests : [],
      localAuth: parsed.localAuth && typeof parsed.localAuth === 'object' ? parsed.localAuth : {},
    };
    backfillLocalAuthAccounts(db);
    return db;
  } catch {
    return { accounts: {}, paymentRequests: [], localAuth: {} };
  }
}

let ledger: LedgerDatabase = loadStore();

function syncStoreFromDiskIfUpdated(): void {
  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const mtime = fs.statSync(STORE_PATH).mtimeMs || 0;
    if (mtime <= lastLoadedMtimeMs) return;
    const disk = loadStore();
    for (const [uid, diskAcct] of Object.entries(disk.accounts)) {
      const mem = ledger.accounts[uid];
      if (!mem || (diskAcct.updatedAt || 0) > (mem.updatedAt || 0)) {
        ledger.accounts[uid] = diskAcct;
      }
    }
    if (disk.localAuth) {
      ledger.localAuth = { ...(ledger.localAuth || {}), ...disk.localAuth };
    }
    const seenPay = new Set(ledger.paymentRequests.map((p) => p.id));
    for (const pr of disk.paymentRequests) {
      if (!seenPay.has(pr.id)) {
        ledger.paymentRequests.push(pr);
      }
    }
  } catch {
    // non-fatal if store path is transiently inaccessible
  }
}

function persistStore(): void {
  try {
    fs.writeFileSync(TEMP_STORE_PATH, JSON.stringify(ledger, null, 2), 'utf8');
    fs.renameSync(TEMP_STORE_PATH, STORE_PATH);
    lastLoadedMtimeMs = fs.statSync(STORE_PATH).mtimeMs || Date.now();
  } catch {
    // non-fatal fallback to memory if FS is read-only
  }
}

function sanitizeUid(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(clean)) return '';
  return clean;
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 160);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyAdminCredentials(id: string, password: string): boolean {
  const expectedId = (process.env.ADMIN_ID || '').trim() || DEFAULT_ADMIN_ID;
  if (!timingSafeEqualStr(id.trim(), expectedId)) {
    return false;
  }

  const envPassword = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPassword) {
    return timingSafeEqualStr(password, envPassword);
  }

  const derived = crypto
    .scryptSync(password, DEFAULT_ADMIN_SCRYPT_SALT, 64)
    .toString('hex');
  return timingSafeEqualStr(derived, DEFAULT_ADMIN_SCRYPT_HEX);
}

function signHmacPayload(data: unknown): string {
  const payload = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyHmacPayload<T>(token: string): T | null {
  const parts = (token || '').split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

function signAdminToken(adminId: string): string {
  return signHmacPayload({
    sub: adminId,
    role: 'admin',
    exp: Date.now() + ADMIN_TOKEN_TTL_MS,
  });
}

function verifyAdminToken(token: string): { valid: boolean; adminId?: string } {
  const parsed = verifyHmacPayload<{ sub?: string; role?: string; exp?: number }>(token);
  if (!parsed || parsed.role !== 'admin' || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
    return { valid: false };
  }
  return { valid: true, adminId: parsed.sub || DEFAULT_ADMIN_ID };
}

function signLedgerSnapshot(account: AccountCreditRecord): string {
  return signHmacPayload({
    typ: 'ledger_v1',
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    creditTenths: account.creditTenths,
    isUnlimited: Boolean(account.isUnlimited),
    banUntil: account.banUntil ?? null,
    banReason: account.banReason || '',
    totalChatsUsed: account.totalChatsUsed || 0,
    totalAppsBuilt: account.totalAppsBuilt || 0,
    updatedAt: account.updatedAt || Date.now(),
  });
}

function tryRestoreAccountFromSnapshot(
  snapshotToken: string | undefined,
  expectedUid: string
): AccountCreditRecord | null {
  if (!snapshotToken || !expectedUid) return null;
  const parsed = verifyHmacPayload<{
    typ?: string;
    uid?: string;
    email?: string;
    displayName?: string;
    creditTenths?: number;
    isUnlimited?: boolean;
    banUntil?: number | null;
    banReason?: string;
    totalChatsUsed?: number;
    totalAppsBuilt?: number;
    updatedAt?: number;
  }>(snapshotToken.trim());

  if (!parsed || parsed.typ !== 'ledger_v1' || parsed.uid !== expectedUid) {
    return null;
  }

  const existing = ledger.accounts[expectedUid];
  const snapUpdated = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0;
  if (existing && existing.updatedAt >= snapUpdated) {
    return existing;
  }

  const restoredEmail =
    (typeof parsed.email === 'string' && parsed.email.trim()) ||
    existing?.email ||
    (expectedUid.startsWith('guest_') ? 'guest@nexora.local' : `${expectedUid.slice(0, 16)}@nexora.user`);

  const restored: AccountCreditRecord = {
    uid: expectedUid,
    email: restoredEmail,
    displayName:
      (typeof parsed.displayName === 'string' && parsed.displayName.trim()) ||
      existing?.displayName ||
      (expectedUid.startsWith('guest_') ? 'Guest Creator' : 'NEXORA Creator'),
    ...(existing?.photoURL ? { photoURL: existing.photoURL } : {}),
    creditTenths: Math.max(0, Math.round(Number(parsed.creditTenths) || 0)),
    ...(parsed.isUnlimited || (!expectedUid.startsWith('guest_') && isUnlimitedCreditEmail(restoredEmail) && existing?.isUnlimited)
      ? { isUnlimited: true }
      : {}),
    banUntil: parsed.banUntil ?? null,
    ...(parsed.banReason ? { banReason: parsed.banReason } : {}),
    totalChatsUsed: Math.max(0, Math.round(Number(parsed.totalChatsUsed) || 0)),
    totalAppsBuilt: Math.max(0, Math.round(Number(parsed.totalAppsBuilt) || 0)),
    createdAt: existing?.createdAt || snapUpdated || Date.now(),
    updatedAt: snapUpdated || Date.now(),
  };
  ledger.accounts[expectedUid] = restored;
  persistStore();
  return restored;
}

function signConsumeReceipt(params: {
  uid: string;
  costTenths: number;
  tool: ToolId;
}): string {
  return signHmacPayload({
    typ: 'consume_receipt_v1',
    id: crypto.randomBytes(8).toString('hex'),
    uid: params.uid,
    costTenths: params.costTenths,
    tool: params.tool,
    exp: Date.now() + RECEIPT_TTL_MS,
  });
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  const check = verifyAdminToken(token);
  if (!check.valid) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

let cachedCerts: { expiresAt: number; certs: Record<string, string> } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string> | null> {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.certs;
  }
  try {
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      { signal: AbortSignal.timeout(4500) }
    );
    if (!resp.ok) return null;
    const certs = (await resp.json()) as Record<string, string>;
    const cc = resp.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
    cachedCerts = { certs, expiresAt: Date.now() + Math.min(ttlMs, 6 * 3600 * 1000) };
    return certs;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdTokenIfProvided(
  idToken: string | undefined,
  expectedUid: string
): Promise<{
  ok: boolean;
  verifiedByAuthority?: boolean;
  emailVerified?: boolean;
  email?: string;
  displayName?: string;
  photoURL?: string;
}> {
  if (!idToken || !idToken.trim()) {
    return { ok: true, verifiedByAuthority: false };
  }
  const token = idToken.trim();
  const segments = token.split('.');
  if (segments.length !== 3) {
    return { ok: false };
  }

  try {
    const header = JSON.parse(Buffer.from(segments[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      user_id?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    const projectId = FIREBASE_CONFIG.projectId || 'practical-galaxy-ppp0d';
    const uidInToken = payload.sub || payload.user_id || '';
    const nowSec = Math.floor(Date.now() / 1000);

    if (
      uidInToken !== expectedUid ||
      (payload.aud && payload.aud !== projectId) ||
      (payload.iss && !payload.iss.endsWith(projectId)) ||
      (typeof payload.exp === 'number' && payload.exp < nowSec - 60)
    ) {
      return { ok: false };
    }

    if (header.alg === 'RS256' && header.kid) {
      const certs = await getFirebasePublicCerts();
      const pem = certs?.[header.kid];
      if (pem) {
        const verifier = crypto.createVerify('RSA-SHA256');
        verifier.update(`${segments[0]}.${segments[1]}`);
        const validSig = verifier.verify(pem, Buffer.from(segments[2], 'base64url'));
        if (!validSig) {
          return { ok: false };
        }
        return {
          ok: true,
          verifiedByAuthority: true,
          emailVerified: Boolean(payload.email_verified),
          email: payload.email,
          displayName: payload.name,
          photoURL: payload.picture,
        };
      }
    }

    // Fallback to Identity Toolkit if public X509 cert wasn't reachable
    const apiKey = FIREBASE_CONFIG.apiKey;
    if (apiKey) {
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: token }),
          signal: AbortSignal.timeout(4500),
        }
      );
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as {
          users?: Array<{
            localId?: string;
            email?: string;
            emailVerified?: boolean;
            displayName?: string;
            photoUrl?: string;
          }>;
        };
        const user = data.users?.[0];
        if (!user || user.localId !== expectedUid) {
          return { ok: false };
        }
        return {
          ok: true,
          verifiedByAuthority: true,
          emailVerified: Boolean(user.emailVerified ?? payload.email_verified),
          email: user.email || payload.email,
          displayName: user.displayName || payload.name,
          photoURL: user.photoUrl || payload.picture,
        };
      }
    }

    return {
      ok: true,
      verifiedByAuthority: false,
      emailVerified: Boolean(payload.email_verified),
      email: payload.email,
      displayName: payload.name,
      photoURL: payload.picture,
    };
  } catch {
    return { ok: true, verifiedByAuthority: false, emailVerified: false };
  }
}

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
}

function parseFirestoreTimestampMs(v: FirestoreValue | undefined): number {
  if (!v) return 0;
  if (typeof v.timestampValue === 'string') {
    const ms = Date.parse(v.timestampValue);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof v.integerValue === 'string') {
    const n = Number(v.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function parseFirestoreInt(v: FirestoreValue | undefined): number | undefined {
  if (!v) return undefined;
  if (typeof v.integerValue === 'string') {
    const n = Number(v.integerValue);
    return Number.isFinite(n) ? Math.round(n) : undefined;
  }
  if (typeof v.doubleValue === 'number' && Number.isFinite(v.doubleValue)) {
    return Math.round(v.doubleValue);
  }
  return undefined;
}

async function fetchFirestoreUserDocWithIdToken(
  uid: string,
  idToken: string
): Promise<Partial<AccountCreditRecord> | null> {
  if (!uid || !idToken) return null;
  const projectId = FIREBASE_CONFIG.projectId || 'practical-galaxy-ppp0d';
  const dbId = FIREBASE_CONFIG.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(uid)}`;
  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!resp.ok) return null;
    const docJson = (await resp.json().catch(() => null)) as {
      fields?: Record<string, FirestoreValue>;
    } | null;
    const fields = docJson?.fields;
    if (!fields) return null;

    const creditTenths = parseFirestoreInt(fields.creditTenths);
    const banUntilRaw = fields.banUntil
      ? fields.banUntil.nullValue !== undefined
        ? null
        : parseFirestoreInt(fields.banUntil)
      : undefined;
    const banReason = fields.banReason?.stringValue;
    const isUnlimited =
      typeof fields.isUnlimited?.booleanValue === 'boolean'
        ? fields.isUnlimited.booleanValue
        : undefined;
    const totalChatsUsed = parseFirestoreInt(fields.totalChatsUsed);
    const totalAppsBuilt = parseFirestoreInt(fields.totalAppsBuilt);
    const updatedAt = parseFirestoreTimestampMs(fields.updatedAt);

    return {
      uid,
      ...(fields.email?.stringValue ? { email: fields.email.stringValue } : {}),
      ...(fields.displayName?.stringValue ? { displayName: fields.displayName.stringValue } : {}),
      ...(fields.photoURL?.stringValue ? { photoURL: fields.photoURL.stringValue } : {}),
      ...(typeof creditTenths === 'number' ? { creditTenths } : {}),
      ...(typeof isUnlimited === 'boolean' ? { isUnlimited } : {}),
      ...(banUntilRaw !== undefined ? { banUntil: banUntilRaw } : {}),
      ...(banReason ? { banReason } : {}),
      ...(typeof totalChatsUsed === 'number' ? { totalChatsUsed } : {}),
      ...(typeof totalAppsBuilt === 'number' ? { totalAppsBuilt } : {}),
      ...(updatedAt > 0 ? { updatedAt } : {}),
    };
  } catch {
    return null;
  }
}

interface AdminUserSeed {
  email?: unknown;
  displayName?: unknown;
  photoURL?: unknown;
  creditTenths?: unknown;
  isUnlimited?: unknown;
  banUntil?: unknown;
  banReason?: unknown;
  totalChatsUsed?: unknown;
  totalAppsBuilt?: unknown;
}

function getOrSeedAccountForAdmin(uid: string, rawSeed?: AdminUserSeed): AccountCreditRecord {
  const seedEmail = typeof rawSeed?.email === 'string' ? rawSeed.email.trim().slice(0, 160) : undefined;
  const seedName = typeof rawSeed?.displayName === 'string' ? rawSeed.displayName.trim().slice(0, 100) : undefined;
  const seedPhoto = typeof rawSeed?.photoURL === 'string' ? rawSeed.photoURL.trim().slice(0, 512) : undefined;
  const existedBefore = Boolean(ledger.accounts[uid]);
  const account = getOrCreateAccount(uid, {
    email: seedEmail,
    displayName: seedName,
    photoURL: seedPhoto,
  });

  if (!existedBefore && rawSeed) {
    if (typeof rawSeed.creditTenths === 'number' && Number.isFinite(rawSeed.creditTenths)) {
      account.creditTenths = Math.max(0, Math.round(rawSeed.creditTenths));
    }
    if (typeof rawSeed.isUnlimited === 'boolean') {
      account.isUnlimited = rawSeed.isUnlimited;
    }
    if (rawSeed.banUntil === -1 || rawSeed.banUntil === null || typeof rawSeed.banUntil === 'number') {
      account.banUntil = rawSeed.banUntil;
    }
    if (typeof rawSeed.banReason === 'string' && rawSeed.banReason.trim()) {
      account.banReason = rawSeed.banReason.trim().slice(0, 240);
    }
    if (typeof rawSeed.totalChatsUsed === 'number' && Number.isFinite(rawSeed.totalChatsUsed)) {
      account.totalChatsUsed = Math.max(0, Math.round(rawSeed.totalChatsUsed));
    }
    if (typeof rawSeed.totalAppsBuilt === 'number' && Number.isFinite(rawSeed.totalAppsBuilt)) {
      account.totalAppsBuilt = Math.max(0, Math.round(rawSeed.totalAppsBuilt));
    }
    persistStore();
  }
  return account;
}

function hasTrustedUnlimitedStatus(
  uid: string,
  email: string | undefined,
  verifiedUnlimited?: boolean
): boolean {
  if (uid.startsWith('guest_')) return false;
  if (verifiedUnlimited) return true;
  const norm = normalizeEmail(email);
  if (!norm || !isUnlimitedCreditEmail(norm)) return false;
  const localMatch = ledger.localAuth?.[norm];
  if (localMatch && localMatch.uid === uid) return true;
  const expectedLocalUid = `nx_${crypto.createHash('sha256').update(norm).digest('hex').slice(0, 20)}`;
  if (uid === expectedLocalUid && ledger.accounts[uid]?.email?.toLowerCase() === norm) {
    return true;
  }
  return Boolean(ledger.accounts[uid]?.isUnlimited);
}

function getOrCreateAccount(
  uid: string,
  meta?: { email?: string; displayName?: string; photoURL?: string },
  snapshotToken?: string,
  options?: { verifiedUnlimited?: boolean }
): AccountCreditRecord {
  if (snapshotToken) {
    tryRestoreAccountFromSnapshot(snapshotToken, uid);
  }
  const now = Date.now();
  const existing = ledger.accounts[uid];
  if (existing) {
    let changed = false;
    if (meta?.email && meta.email.trim() && meta.email !== existing.email) {
      existing.email = meta.email.trim().slice(0, 160);
      changed = true;
    }
    if (
      meta?.displayName &&
      meta.displayName.trim() &&
      meta.displayName !== existing.displayName
    ) {
      existing.displayName = meta.displayName.trim().slice(0, 100);
      changed = true;
    }
    if (meta?.photoURL && meta.photoURL.trim() && meta.photoURL !== existing.photoURL) {
      existing.photoURL = meta.photoURL.trim().slice(0, 512);
      changed = true;
    }
    if (
      hasTrustedUnlimitedStatus(uid, existing.email, options?.verifiedUnlimited) &&
      !existing.isUnlimited
    ) {
      existing.isUnlimited = true;
      changed = true;
    }
    if (
      typeof existing.banUntil === 'number' &&
      existing.banUntil > 0 &&
      existing.banUntil <= now
    ) {
      existing.banUntil = null;
      existing.banReason = undefined;
      changed = true;
    }
    if (changed) {
      existing.updatedAt = now;
      persistStore();
    }
    return existing;
  }

  const resolvedEmail =
    (meta?.email || '').trim().slice(0, 160) ||
    (uid.startsWith('guest_') ? 'guest@nexora.local' : `${uid.slice(0, 16)}@nexora.user`);
  const grantUnlimited = hasTrustedUnlimitedStatus(
    uid,
    resolvedEmail,
    options?.verifiedUnlimited
  );

  const created: AccountCreditRecord = {
    uid,
    email: resolvedEmail,
    displayName:
      (meta?.displayName || '').trim().slice(0, 100) ||
      (uid.startsWith('guest_') ? 'Guest Creator' : 'NEXORA Creator'),
    ...(meta?.photoURL ? { photoURL: meta.photoURL.trim().slice(0, 512) } : {}),
    creditTenths: STARTER_CREDIT_TENTHS,
    ...(grantUnlimited ? { isUnlimited: true } : {}),
    banUntil: null,
    totalChatsUsed: 0,
    totalAppsBuilt: 0,
    createdAt: now,
    updatedAt: now,
  };
  ledger.accounts[uid] = created;
  persistStore();
  return created;
}

export function registerCreditAndAdminRoutes(app: Express): void {
  // 0. Fallback / Vercel-safe NEXORA Cloud Email Auth (used smoothly if Firebase domain isn't whitelisted yet)
  app.post('/api/auth/register', (req, res) => {
    const body = (req.body || {}) as {
      email?: unknown;
      password?: unknown;
      displayName?: unknown;
      guestUidToMerge?: unknown;
    };
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 100)
        : email.split('@')[0] || 'Creator';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    ledger.localAuth = ledger.localAuth || {};
    if (ledger.localAuth[email]) {
      res.status(409).json({ error: 'An account with this email already exists. Switch to Sign In.' });
      return;
    }

    const uid = `nx_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 20)}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');

    ledger.localAuth[email] = {
      uid,
      email,
      displayName,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: Date.now(),
    };

    const snapshotHeader =
      typeof req.headers['x-nexora-ledger'] === 'string' ? req.headers['x-nexora-ledger'] : undefined;
    const account = getOrCreateAccount(
      uid,
      { email, displayName },
      snapshotHeader,
      { verifiedUnlimited: isUnlimitedCreditEmail(email) }
    );
    const guestUid = sanitizeUid(body.guestUidToMerge);
    if (guestUid && guestUid !== uid && guestUid.startsWith('guest_') && ledger.accounts[guestUid]) {
      const guest = ledger.accounts[guestUid];
      if (isAccountCurrentlyBanned(guest.banUntil)) {
        account.banUntil = guest.banUntil;
        account.banReason = guest.banReason;
      }
      for (const pr of ledger.paymentRequests) {
        if (pr.uid === guestUid) {
          pr.uid = uid;
          pr.email = account.email;
          pr.displayName = account.displayName;
        }
      }
    }
    persistStore();

    res.json({
      ok: true,
      user: { uid, email, displayName },
      account,
      ledgerToken: signLedgerSnapshot(account),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = (req.body || {}) as {
      email?: unknown;
      password?: unknown;
      guestUidToMerge?: unknown;
    };
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const authRec = ledger.localAuth?.[email];
    if (!authRec) {
      res.status(401).json({ error: 'No NEXORA account found for this email. Use Sign Up or Sign In with Google/Firebase.' });
      return;
    }

    const derived = crypto.scryptSync(password, authRec.passwordSalt, 64).toString('hex');
    if (!timingSafeEqualStr(derived, authRec.passwordHash)) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }

    const snapshotHeader =
      typeof req.headers['x-nexora-ledger'] === 'string' ? req.headers['x-nexora-ledger'] : undefined;
    const account = getOrCreateAccount(
      authRec.uid,
      { email: authRec.email, displayName: authRec.displayName },
      snapshotHeader,
      { verifiedUnlimited: isUnlimitedCreditEmail(authRec.email) }
    );
    persistStore();

    res.json({
      ok: true,
      user: {
        uid: authRec.uid,
        email: authRec.email,
        displayName: authRec.displayName,
      },
      account,
      ledgerToken: signLedgerSnapshot(account),
    });
  });

  // 1. Sync / register user or guest account in ledger
  app.post('/api/account/sync', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        uid?: unknown;
        email?: unknown;
        displayName?: unknown;
        photoURL?: unknown;
        idToken?: unknown;
        guestUidToMerge?: unknown;
        ledgerToken?: unknown;
      };
      const uid = sanitizeUid(body.uid);
      if (!uid) {
        res.status(400).json({ error: 'Valid uid is required.' });
        return;
      }

      const idToken = typeof body.idToken === 'string' ? body.idToken : undefined;
      const verified = await verifyFirebaseIdTokenIfProvided(idToken, uid);
      if (!verified.ok) {
        res.status(401).json({ error: 'Firebase session token expired. Please sign in again.' });
        return;
      }

      const snapshotToken =
        (typeof body.ledgerToken === 'string' ? body.ledgerToken : undefined) ||
        (typeof req.headers['x-nexora-ledger'] === 'string' ? req.headers['x-nexora-ledger'] : undefined);

      const verifiedUnlimited = Boolean(
        (verified.verifiedByAuthority &&
          verified.emailVerified &&
          isUnlimitedCreditEmail(verified.email)) ||
          (verified.emailVerified && isUnlimitedCreditEmail(verified.email) && verified.email?.toLowerCase() === normalizeEmail(body.email)) ||
          (!uid.startsWith('guest_') &&
            isUnlimitedCreditEmail(normalizeEmail(body.email)) &&
            ledger.localAuth?.[normalizeEmail(body.email)]?.uid === uid)
      );

      const existedBeforeSync = Boolean(ledger.accounts[uid]);
      const account = getOrCreateAccount(
        uid,
        {
          email: verified.email || (typeof body.email === 'string' ? body.email : undefined),
          displayName:
            verified.displayName ||
            (typeof body.displayName === 'string' ? body.displayName : undefined),
          photoURL:
            verified.photoURL || (typeof body.photoURL === 'string' ? body.photoURL : undefined),
        },
        snapshotToken,
        { verifiedUnlimited }
      );

      if (idToken && verified.verifiedByAuthority) {
        const fsDoc = await fetchFirestoreUserDocWithIdToken(uid, idToken);
        if (fsDoc) {
          let fsApplied = false;
          const fsUpdatedAt = fsDoc.updatedAt || 0;
          const shouldTakeFirestoreLedger = !existedBeforeSync || fsUpdatedAt > account.updatedAt;
          if (shouldTakeFirestoreLedger) {
            if (typeof fsDoc.creditTenths === 'number') {
              account.creditTenths = Math.max(0, Math.round(fsDoc.creditTenths));
              fsApplied = true;
            }
            if (typeof fsDoc.isUnlimited === 'boolean') {
              account.isUnlimited = fsDoc.isUnlimited || verifiedUnlimited;
              fsApplied = true;
            }
            if (fsDoc.banUntil !== undefined) {
              account.banUntil = fsDoc.banUntil;
              account.banReason = fsDoc.banUntil != null ? fsDoc.banReason : undefined;
              fsApplied = true;
            }
          } else {
            // Always apply active Admin bans or unlimited grants from Firestore immediately
            if (isAccountCurrentlyBanned(fsDoc.banUntil) && !isAccountCurrentlyBanned(account.banUntil)) {
              account.banUntil = fsDoc.banUntil ?? null;
              account.banReason = fsDoc.banReason;
              fsApplied = true;
            }
            if (fsDoc.isUnlimited && !account.isUnlimited) {
              account.isUnlimited = true;
              fsApplied = true;
            }
          }
          if (typeof fsDoc.totalChatsUsed === 'number') {
            account.totalChatsUsed = Math.max(account.totalChatsUsed, fsDoc.totalChatsUsed);
          }
          if (typeof fsDoc.totalAppsBuilt === 'number') {
            account.totalAppsBuilt = Math.max(account.totalAppsBuilt, fsDoc.totalAppsBuilt);
          }
          if (fsApplied) {
            account.updatedAt = Math.max(account.updatedAt, fsUpdatedAt || Date.now());
            persistStore();
          }
        }
      }

      const guestUid = sanitizeUid(body.guestUidToMerge);
      if (guestUid && guestUid !== uid && guestUid.startsWith('guest_') && ledger.accounts[guestUid]) {
        const guest = ledger.accounts[guestUid];
        if (isAccountCurrentlyBanned(guest.banUntil)) {
          account.banUntil = guest.banUntil;
          account.banReason = guest.banReason;
        }
        for (const pr of ledger.paymentRequests) {
          if (pr.uid === guestUid) {
            pr.uid = uid;
            pr.email = account.email;
            pr.displayName = account.displayName;
          }
        }
        account.updatedAt = Date.now();
        persistStore();
      }

      const userPayments = ledger.paymentRequests
        .filter((p) => p.uid === uid)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 20);

      res.json({
        account,
        ledgerToken: signLedgerSnapshot(account),
        isBanned: isAccountCurrentlyBanned(account.banUntil),
        banMessage: formatBanStatusLabel(account.banUntil, account.banReason),
        paymentRequests: userPayments,
      });
    } catch {
      res.status(500).json({ error: 'Could not sync account status.' });
    }
  });

  // 2. Read live balance & suspension status
  app.get('/api/account/status', (req, res) => {
    const uid = sanitizeUid(req.query.uid);
    if (!uid) {
      res.status(400).json({ error: 'Valid uid query parameter is required.' });
      return;
    }
    const snapshotToken =
      typeof req.headers['x-nexora-ledger'] === 'string' ? req.headers['x-nexora-ledger'] : undefined;
    const account = getOrCreateAccount(uid, undefined, snapshotToken);
    const userPayments = ledger.paymentRequests
      .filter((p) => p.uid === uid)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);

    res.json({
      account,
      ledgerToken: signLedgerSnapshot(account),
      isBanned: isAccountCurrentlyBanned(account.banUntil),
      banMessage: formatBanStatusLabel(account.banUntil, account.banReason),
      paymentRequests: userPayments,
    });
  });

  // 3. Consume tool credit & enforce ban/suspension checks
  app.post('/api/credits/consume', (req, res) => {
    const body = (req.body || {}) as {
      uid?: unknown;
      tool?: unknown;
      engine?: unknown;
      durationSeconds?: unknown;
      mode?: unknown;
      email?: unknown;
      displayName?: unknown;
      ledgerToken?: unknown;
    };
    const uid = sanitizeUid(body.uid);
    if (!uid) {
      res.status(400).json({ error: 'Valid uid is required.' });
      return;
    }

    const tool = (typeof body.tool === 'string' ? body.tool : 'chat') as ToolId;
    const engine = (typeof body.engine === 'string' ? body.engine : undefined) as
      | GameTargetEngine
      | 'auto'
      | undefined;
    const durationSeconds =
      typeof body.durationSeconds === 'number' && Number.isFinite(body.durationSeconds)
        ? body.durationSeconds
        : undefined;
    const mode = typeof body.mode === 'string' ? body.mode : undefined;

    const snapshotToken =
      (typeof body.ledgerToken === 'string' ? body.ledgerToken : undefined) ||
      (typeof req.headers['x-nexora-ledger'] === 'string' ? req.headers['x-nexora-ledger'] : undefined);

    const account = getOrCreateAccount(
      uid,
      {
        email: typeof body.email === 'string' ? body.email : undefined,
        displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
      },
      snapshotToken
    );

    if (isAccountCurrentlyBanned(account.banUntil)) {
      res.status(403).json({
        error: formatBanStatusLabel(account.banUntil, account.banReason),
        isBanned: true,
        banUntil: account.banUntil,
        account,
        ledgerToken: signLedgerSnapshot(account),
      });
      return;
    }

    const costTenths = getToolCreditCostTenths(tool, { engine, durationSeconds, mode });
    if (account.isUnlimited) {
      if (costTenths > 0) {
        if (tool === 'game' || (tool === 'coding' && (mode === 'Complete Website' || mode === 'Game Script'))) {
          account.totalAppsBuilt += 1;
        } else {
          account.totalChatsUsed += 1;
        }
        account.updatedAt = Date.now();
        persistStore();
      }
      res.json({
        ok: true,
        deductedTenths: 0,
        isUnlimited: true,
        account,
        ledgerToken: signLedgerSnapshot(account),
      });
      return;
    }

    if (costTenths === 0) {
      res.json({
        ok: true,
        deductedTenths: 0,
        account,
        ledgerToken: signLedgerSnapshot(account),
      });
      return;
    }

    if (account.creditTenths < costTenths) {
      res.status(402).json({
        error: `Insufficient credits (${formatCredits(account.creditTenths)} left, need ${formatCredits(costTenths)}). Purchase 10 credits for ₹2 to continue.`,
        insufficientCredits: true,
        neededTenths: costTenths,
        account,
        ledgerToken: signLedgerSnapshot(account),
      });
      return;
    }

    account.creditTenths -= costTenths;
    if (tool === 'game' || (tool === 'coding' && (mode === 'Complete Website' || mode === 'Game Script'))) {
      account.totalAppsBuilt += 1;
    } else {
      account.totalChatsUsed += 1;
    }
    account.updatedAt = Date.now();
    persistStore();

    res.json({
      ok: true,
      deductedTenths: costTenths,
      consumeReceipt: signConsumeReceipt({ uid: account.uid, costTenths, tool }),
      account,
      ledgerToken: signLedgerSnapshot(account),
    });
  });

  // 3b. Refund deducted credits if upstream generation failed (single-use signed receipt)
  app.post('/api/credits/refund', (req, res) => {
    const body = (req.body || {}) as { receipt?: unknown; ledgerToken?: unknown };
    const receiptToken = typeof body.receipt === 'string' ? body.receipt.trim() : '';
    const parsed = verifyHmacPayload<{
      typ?: string;
      id?: string;
      uid?: string;
      costTenths?: number;
      tool?: ToolId;
      exp?: number;
    }>(receiptToken);

    if (
      !parsed ||
      parsed.typ !== 'consume_receipt_v1' ||
      !parsed.id ||
      !parsed.uid ||
      typeof parsed.costTenths !== 'number' ||
      parsed.costTenths <= 0 ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      res.status(400).json({ error: 'Invalid or expired credit refund receipt.' });
      return;
    }

    if (refundedReceiptIds.has(parsed.id)) {
      res.status(409).json({ error: 'Credit refund already processed.' });
      return;
    }

    refundedReceiptIds.add(parsed.id);
    if (refundedReceiptIds.size > 2000) {
      const first = refundedReceiptIds.values().next().value;
      if (first) refundedReceiptIds.delete(first);
    }

    const snapshotToken =
      (typeof body.ledgerToken === 'string' ? body.ledgerToken : undefined) ||
      (typeof req.headers['x-nexora-ledger'] === 'string' ? req.headers['x-nexora-ledger'] : undefined);
    const account = getOrCreateAccount(parsed.uid, undefined, snapshotToken);
    account.creditTenths += Math.round(parsed.costTenths);
    if (parsed.tool === 'game' && account.totalAppsBuilt > 0) {
      account.totalAppsBuilt -= 1;
    } else if (parsed.tool !== 'game' && account.totalChatsUsed > 0) {
      account.totalChatsUsed -= 1;
    }
    account.updatedAt = Date.now();
    persistStore();

    res.json({
      ok: true,
      refundedTenths: parsed.costTenths,
      account,
      ledgerToken: signLedgerSnapshot(account),
    });
  });

  // 4. Submit UPI / QR credit purchase confirmation request -> Admin queue (server derives INR price)
  app.post('/api/payments/submit', (req, res) => {
    const body = (req.body || {}) as {
      uid?: unknown;
      email?: unknown;
      displayName?: unknown;
      creditsAmount?: unknown;
      confirmationId?: unknown;
      ledgerToken?: unknown;
    };
    const uid = sanitizeUid(body.uid);
    if (!uid) {
      res.status(400).json({ error: 'Valid uid is required to submit payment.' });
      return;
    }

    const rawCredits = Number(body.creditsAmount);
    if (
      !Number.isFinite(rawCredits) ||
      rawCredits < MIN_PURCHASE_CREDITS ||
      rawCredits > MAX_PURCHASE_CREDITS
    ) {
      res.status(400).json({
        error: `Select between ${MIN_PURCHASE_CREDITS} and ${MAX_PURCHASE_CREDITS.toLocaleString()} credits (10 credits = ₹2).`,
      });
      return;
    }

    const creditsAmount = clampPurchaseCredits(rawCredits);
    // Authoritative server-side INR pricing (10 credits = ₹2)
    const authoritativeAmountInr = calculateCreditsPriceInr(creditsAmount);

    const snapshotToken =
      (typeof body.ledgerToken === 'string' ? body.ledgerToken : undefined) ||
      (typeof req.headers['x-nexora-ledger'] === 'string' ? req.headers['x-nexora-ledger'] : undefined);

    const account = getOrCreateAccount(
      uid,
      {
        email: typeof body.email === 'string' ? body.email : undefined,
        displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
      },
      snapshotToken
    );

    const confirmationId =
      typeof body.confirmationId === 'string'
        ? body.confirmationId.trim().slice(0, 120)
        : '';

    const requestRecord: PaymentRequestRecord = {
      id: `pay_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      creditsAmount,
      amountInr: authoritativeAmountInr,
      confirmationId,
      status: 'pending',
      createdAt: Date.now(),
    };

    ledger.paymentRequests.unshift(requestRecord);
    if (ledger.paymentRequests.length > 500) {
      ledger.paymentRequests.length = 500;
    }
    persistStore();

    res.json({
      ok: true,
      request: requestRecord,
      message: 'Credit will be sent in 24 hours after payment verification.',
    });
  });

  // 5. Standalone Admin Login (no Firebase required)
  app.post('/api/admin/login', (req, res) => {
    const body = (req.body || {}) as { id?: unknown; password?: unknown };
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!id || !password || !verifyAdminCredentials(id, password)) {
      res.status(401).json({ error: 'Invalid Admin ID or Password.' });
      return;
    }

    const token = signAdminToken(id);
    res.json({
      ok: true,
      adminId: id,
      token,
      expiresInMs: ADMIN_TOKEN_TTL_MS,
    });
  });

  // 5b. Verified Google/Firebase Admin Login (requires verified authority token for admin email)
  app.post('/api/admin/login-firebase', async (req, res) => {
    const body = (req.body || {}) as { idToken?: unknown };
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }
    const segments = idToken.split('.');
    if (segments.length !== 3) {
      res.status(401).json({ error: 'Invalid Firebase session token.' });
      return;
    }
    let expectedUid = '';
    try {
      const payload = JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8')) as {
        sub?: string;
        user_id?: string;
      };
      expectedUid = payload.sub || payload.user_id || '';
    } catch {
      res.status(401).json({ error: 'Malformed Firebase session token.' });
      return;
    }
    if (!expectedUid) {
      res.status(401).json({ error: 'Missing user ID in Firebase token.' });
      return;
    }

    const verified = await verifyFirebaseIdTokenIfProvided(idToken, expectedUid);
    if (
      !verified.ok ||
      !verified.verifiedByAuthority ||
      !verified.emailVerified ||
      !isUnlimitedCreditEmail(verified.email)
    ) {
      res.status(403).json({
        error: 'Only the verified Admin Google account (arryanprratap@gmail.com) can unlock Admin Console.',
      });
      return;
    }

    const adminId = verified.email || 'Admin';
    const token = signAdminToken(adminId);
    res.json({
      ok: true,
      adminId,
      token,
      expiresInMs: ADMIN_TOKEN_TTL_MS,
    });
  });

  // 6. Admin Overview (All users + payment requests + totals)
  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    syncStoreFromDiskIfUpdated();
    if (backfillLocalAuthAccounts(ledger)) {
      persistStore();
    }
    const now = Date.now();
    const users = Object.values(ledger.accounts).sort((a, b) => b.updatedAt - a.updatedAt);
    const pendingPayments = ledger.paymentRequests.filter((p) => p.status === 'pending');
    const bannedCount = users.filter((u) => isAccountCurrentlyBanned(u.banUntil, now)).length;
    const totalCreditsTenths = users.reduce((sum, u) => sum + Math.max(0, u.creditTenths), 0);

    res.json({
      users,
      paymentRequests: ledger.paymentRequests,
      stats: {
        totalUsers: users.length,
        pendingPayments: pendingPayments.length,
        bannedUsers: bannedCount,
        totalCreditsInSystem: Number((totalCreditsTenths / 10).toFixed(1)),
      },
    });
  });

  // 6b. Admin Cloud-to-Server User Mirror (persists Firestore-fetched accounts into server ledger)
  app.post('/api/admin/sync-users', requireAdminAuth, (req, res) => {
    syncStoreFromDiskIfUpdated();
    const body = (req.body || {}) as { users?: unknown };
    const incomingUsers = Array.isArray(body.users) ? body.users : [];
    let mergedCount = 0;

    for (const raw of incomingUsers.slice(0, 2000)) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Partial<AccountCreditRecord>;
      const uid = sanitizeUid(item.uid);
      if (!uid) continue;

      const existing = ledger.accounts[uid];
      const nextEmail =
        typeof item.email === 'string' && item.email.trim()
          ? item.email.trim().slice(0, 160)
          : existing?.email || `${uid}@nexora.user`;
      const nextName =
        typeof item.displayName === 'string' && item.displayName.trim()
          ? item.displayName.trim().slice(0, 100)
          : existing?.displayName || 'NEXORA Creator';

      if (!existing) {
        ledger.accounts[uid] = {
          uid,
          email: nextEmail,
          displayName: nextName,
          ...(typeof item.photoURL === 'string' && item.photoURL.trim()
            ? { photoURL: item.photoURL.trim().slice(0, 512) }
            : {}),
          creditTenths:
            typeof item.creditTenths === 'number' && Number.isFinite(item.creditTenths)
              ? Math.max(0, Math.round(item.creditTenths))
              : STARTER_CREDIT_TENTHS,
          ...(item.isUnlimited || isUnlimitedCreditEmail(nextEmail) ? { isUnlimited: true } : {}),
          banUntil: item.banUntil ?? null,
          ...(typeof item.banReason === 'string' && item.banReason ? { banReason: item.banReason.slice(0, 200) } : {}),
          totalChatsUsed: Math.max(0, Math.round(item.totalChatsUsed || 0)),
          totalAppsBuilt: Math.max(0, Math.round(item.totalAppsBuilt || 0)),
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
          updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
        };
        mergedCount += 1;
      } else {
        let updated = false;
        if (!existing.email.includes('@') || existing.email.endsWith('@nexora.user')) {
          existing.email = nextEmail;
          updated = true;
        }
        if (existing.displayName === 'NEXORA Creator' && nextName !== 'NEXORA Creator') {
          existing.displayName = nextName;
          updated = true;
        }
        if (typeof item.photoURL === 'string' && item.photoURL.trim() && !existing.photoURL) {
          existing.photoURL = item.photoURL.trim().slice(0, 512);
          updated = true;
        }
        const incomingUpdated = typeof item.updatedAt === 'number' ? item.updatedAt : 0;
        if (incomingUpdated > existing.updatedAt) {
          if (typeof item.creditTenths === 'number' && Number.isFinite(item.creditTenths)) {
            existing.creditTenths = Math.max(0, Math.round(item.creditTenths));
          }
          if (typeof item.isUnlimited === 'boolean') {
            existing.isUnlimited = item.isUnlimited || isUnlimitedCreditEmail(existing.email);
          }
          existing.banUntil = item.banUntil ?? null;
          existing.banReason = item.banUntil != null ? item.banReason : undefined;
          existing.updatedAt = incomingUpdated;
          updated = true;
        }
        if (typeof item.totalChatsUsed === 'number') {
          existing.totalChatsUsed = Math.max(existing.totalChatsUsed, Math.round(item.totalChatsUsed));
        }
        if (typeof item.totalAppsBuilt === 'number') {
          existing.totalAppsBuilt = Math.max(existing.totalAppsBuilt, Math.round(item.totalAppsBuilt));
        }
        if (updated) mergedCount += 1;
      }
    }

    if (mergedCount > 0) {
      persistStore();
    }
    res.json({ ok: true, mergedCount, totalUsers: Object.keys(ledger.accounts).length });
  });

  // 7. Admin Send Credits directly to any user
  app.post('/api/admin/send-credits', requireAdminAuth, (req, res) => {
    const body = (req.body || {}) as {
      uid?: unknown;
      credits?: unknown;
      userSeed?: AdminUserSeed;
    };
    const uid = sanitizeUid(body.uid);
    const credits = Number(body.credits);
    if (!uid) {
      res.status(400).json({ error: 'Valid target user uid is required.' });
      return;
    }
    if (!Number.isFinite(credits) || credits <= 0 || credits > 100000) {
      res.status(400).json({ error: 'Enter a valid positive credit amount.' });
      return;
    }

    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    const addTenths = Math.round(credits * 10);
    account.creditTenths += addTenths;
    account.updatedAt = Date.now();
    persistStore();

    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account),
      addedCredits: credits,
    });
  });

  // 7b. Admin Deduct Credits directly from any user (clamped at 0)
  app.post('/api/admin/deduct-credits', requireAdminAuth, (req, res) => {
    const body = (req.body || {}) as {
      uid?: unknown;
      credits?: unknown;
      userSeed?: AdminUserSeed;
    };
    const uid = sanitizeUid(body.uid);
    const credits = Number(body.credits);
    if (!uid) {
      res.status(400).json({ error: 'Valid target user uid is required.' });
      return;
    }
    if (!Number.isFinite(credits) || credits <= 0 || credits > 100000) {
      res.status(400).json({ error: 'Enter a valid positive credit amount to deduct.' });
      return;
    }

    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    const deductTenths = Math.round(credits * 10);
    if (deductTenths <= 0) {
      res.status(400).json({ error: 'Credit deduction amount must be at least 0.1 credits.' });
      return;
    }
    const actualDeductedTenths = Math.min(Math.max(0, account.creditTenths), deductTenths);
    account.creditTenths = Math.max(0, account.creditTenths - deductTenths);
    account.updatedAt = Date.now();
    persistStore();

    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account),
      deductedCredits: Number((actualDeductedTenths / 10).toFixed(1)),
    });
  });

  // 8. Admin Approve / Reject user payment request
  app.post('/api/admin/payments/:id/resolve', requireAdminAuth, (req, res) => {
    const reqId = (req.params.id || '').trim();
    const body = (req.body || {}) as {
      action?: unknown;
      creditsOverride?: unknown;
      adminNote?: unknown;
      paymentSeed?: Partial<PaymentRequestRecord>;
      userSeed?: AdminUserSeed;
    };
    const action = body.action === 'approve' || body.action === 'reject' ? body.action : null;
    if (!action) {
      res.status(400).json({ error: 'Action must be approve or reject.' });
      return;
    }

    let record = ledger.paymentRequests.find((p) => p.id === reqId);
    if (!record && body.paymentSeed && sanitizeUid(body.paymentSeed.uid)) {
      const seedUid = sanitizeUid(body.paymentSeed.uid);
      const seededCredits = clampPurchaseCredits(Number(body.paymentSeed.creditsAmount || MIN_PURCHASE_CREDITS));
      record = {
        id: reqId,
        uid: seedUid,
        email:
          typeof body.paymentSeed.email === 'string' && body.paymentSeed.email.trim()
            ? body.paymentSeed.email.trim().slice(0, 160)
            : `${seedUid}@nexora.user`,
        displayName:
          typeof body.paymentSeed.displayName === 'string' && body.paymentSeed.displayName.trim()
            ? body.paymentSeed.displayName.trim().slice(0, 100)
            : 'Creator',
        creditsAmount: seededCredits,
        amountInr: calculateCreditsPriceInr(seededCredits),
        confirmationId:
          typeof body.paymentSeed.confirmationId === 'string'
            ? body.paymentSeed.confirmationId.trim().slice(0, 120)
            : '',
        status: 'pending',
        createdAt:
          typeof body.paymentSeed.createdAt === 'number' && Number.isFinite(body.paymentSeed.createdAt)
            ? body.paymentSeed.createdAt
            : Date.now(),
      };
      ledger.paymentRequests.unshift(record);
    }

    if (!record) {
      res.status(404).json({ error: 'Payment request not found.' });
      return;
    }
    if (record.status !== 'pending') {
      res.status(400).json({ error: `Payment request already ${record.status}.` });
      return;
    }

    record.status = action === 'approve' ? 'approved' : 'rejected';
    record.resolvedAt = Date.now();
    if (typeof body.adminNote === 'string' && body.adminNote.trim()) {
      record.adminNote = body.adminNote.trim().slice(0, 200);
    }

    let updatedAccount: AccountCreditRecord | null = null;
    if (action === 'approve') {
      const overrideVal = Number(body.creditsOverride);
      const grantCredits =
        Number.isFinite(overrideVal) && overrideVal > 0 && overrideVal <= 100000
          ? overrideVal
          : record.creditsAmount;
      updatedAccount = getOrSeedAccountForAdmin(record.uid, {
        ...(body.userSeed || {}),
        email: body.userSeed?.email || record.email,
        displayName: body.userSeed?.displayName || record.displayName,
      });
      updatedAccount.creditTenths += Math.round(grantCredits * 10);
      updatedAccount.updatedAt = Date.now();
    }

    persistStore();
    res.json({
      ok: true,
      request: record,
      account: updatedAccount,
      ...(updatedAccount ? { ledgerToken: signLedgerSnapshot(updatedAccount) } : {}),
    });
  });

  // 9. Admin Ban / Suspend until chosen date or permanently, or Unban
  app.post('/api/admin/users/:uid/ban', requireAdminAuth, (req, res) => {
    const uid = sanitizeUid(req.params.uid);
    if (!uid) {
      res.status(400).json({ error: 'Valid uid is required.' });
      return;
    }
    const body = (req.body || {}) as {
      unban?: unknown;
      permanent?: unknown;
      banUntil?: unknown;
      reason?: unknown;
      userSeed?: AdminUserSeed;
    };

    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    if (body.unban === true) {
      account.banUntil = null;
      account.banReason = undefined;
    } else if (body.permanent === true) {
      account.banUntil = -1;
      account.banReason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim().slice(0, 200)
          : 'Suspended by Admin';
    } else {
      const untilMs = Number(body.banUntil);
      if (!Number.isFinite(untilMs) || untilMs <= Date.now()) {
        res.status(400).json({
          error: 'Please choose a future date/time for suspension or select Permanent Ban.',
        });
        return;
      }
      account.banUntil = untilMs;
      account.banReason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim().slice(0, 200)
          : 'Suspended by Admin';
    }
    account.updatedAt = Date.now();
    persistStore();

    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account),
      isBanned: isAccountCurrentlyBanned(account.banUntil),
      banMessage: formatBanStatusLabel(account.banUntil, account.banReason),
    });
  });

  // 10. Admin Grant / Revoke Unlimited Credits for any verified/owner account
  app.post('/api/admin/users/:uid/unlimited', requireAdminAuth, (req, res) => {
    const uid = sanitizeUid(req.params.uid);
    if (!uid) {
      res.status(400).json({ error: 'Valid uid is required.' });
      return;
    }
    const body = (req.body || {}) as {
      isUnlimited?: unknown;
      userSeed?: AdminUserSeed;
    };
    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    account.isUnlimited = body.isUnlimited !== false;
    account.updatedAt = Date.now();
    persistStore();

    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account),
    });
  });
}
