import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  formatBanStatusLabel,
  formatCredits,
  getToolCreditCostTenths,
  isAccountCurrentlyBanned,
  STARTER_CREDIT_TENTHS,
} from './src/utils/creditsConfig.ts';
import type {
  AccountCreditRecord,
  GameTargetEngine,
  PaymentRequestRecord,
  ToolId,
} from './src/types/nexora.ts';

interface LedgerDatabase {
  accounts: Record<string, AccountCreditRecord>;
  paymentRequests: PaymentRequestRecord[];
}

const STORE_PATH = path.resolve(process.cwd(), '.nexora-store.json');
const TEMP_STORE_PATH = path.resolve(process.cwd(), '.nexora-store.json.tmp');

const DEFAULT_ADMIN_ID = 'Aryan';
const DEFAULT_ADMIN_SCRYPT_SALT = 'nexora_admin_salt_v1';
const DEFAULT_ADMIN_SCRYPT_HEX =
  'eaaa591d0f7733209614c1c1621ee470661d40ec298f223bb7863c23663d7da5a6cb7f62f43243df9194b398cd8d62f94af4a448fbc79ed78e2cc82dec93dc0e';

const ADMIN_TOKEN_SECRET =
  (process.env.ADMIN_TOKEN_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function loadStore(): LedgerDatabase {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { accounts: {}, paymentRequests: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LedgerDatabase>;
    return {
      accounts: parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
      paymentRequests: Array.isArray(parsed.paymentRequests) ? parsed.paymentRequests : [],
    };
  } catch {
    return { accounts: {}, paymentRequests: [] };
  }
}

let ledger: LedgerDatabase = loadStore();

function persistStore(): void {
  try {
    fs.writeFileSync(TEMP_STORE_PATH, JSON.stringify(ledger, null, 2), 'utf8');
    fs.renameSync(TEMP_STORE_PATH, STORE_PATH);
  } catch {
    // non-fatal fallback to memory if container FS is read-only
  }
}

function sanitizeUid(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(clean)) return '';
  return clean;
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

function signAdminToken(adminId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: adminId,
      role: 'admin',
      exp: Date.now() + ADMIN_TOKEN_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): { valid: boolean; adminId?: string } {
  const parts = (token || '').split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) {
    return { valid: false };
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { sub?: string; role?: string; exp?: number };
    if (
      parsed.role !== 'admin' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return { valid: false };
    }
    return { valid: true, adminId: parsed.sub || DEFAULT_ADMIN_ID };
  } catch {
    return { valid: false };
  }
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

async function verifyFirebaseIdTokenIfProvided(
  idToken: string | undefined,
  expectedUid: string
): Promise<{ ok: boolean; email?: string; displayName?: string; photoURL?: string }> {
  if (!idToken || !idToken.trim()) {
    return { ok: true };
  }
  try {
    const apiKey = (firebaseConfig as { apiKey?: string }).apiKey;
    if (!apiKey) return { ok: true };
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: idToken.trim() }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!resp.ok) return { ok: false };
    const data = (await resp.json().catch(() => ({}))) as {
      users?: Array<{
        localId?: string;
        email?: string;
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
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoUrl,
    };
  } catch {
    return { ok: true };
  }
}

function getOrCreateAccount(
  uid: string,
  meta?: { email?: string; displayName?: string; photoURL?: string }
): AccountCreditRecord {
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
    // Automatically clear expired temporary suspension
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

  const created: AccountCreditRecord = {
    uid,
    email:
      (meta?.email || '').trim().slice(0, 160) ||
      (uid.startsWith('guest_') ? 'guest@nexora.local' : `${uid.slice(0, 16)}@nexora.user`),
    displayName:
      (meta?.displayName || '').trim().slice(0, 100) ||
      (uid.startsWith('guest_') ? 'Guest Creator' : 'NEXORA Creator'),
    ...(meta?.photoURL ? { photoURL: meta.photoURL.trim().slice(0, 512) } : {}),
    creditTenths: STARTER_CREDIT_TENTHS,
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
      };
      const uid = sanitizeUid(body.uid);
      if (!uid) {
        res.status(400).json({ error: 'Valid uid is required.' });
        return;
      }

      const idToken = typeof body.idToken === 'string' ? body.idToken : undefined;
      const verified = await verifyFirebaseIdTokenIfProvided(idToken, uid);
      if (!verified.ok) {
        res.status(401).json({ error: 'Invalid Firebase session token.' });
        return;
      }

      const account = getOrCreateAccount(uid, {
        email: verified.email || (typeof body.email === 'string' ? body.email : undefined),
        displayName:
          verified.displayName ||
          (typeof body.displayName === 'string' ? body.displayName : undefined),
        photoURL:
          verified.photoURL || (typeof body.photoURL === 'string' ? body.photoURL : undefined),
      });

      const guestUid = sanitizeUid(body.guestUidToMerge);
      if (guestUid && guestUid !== uid && guestUid.startsWith('guest_') && ledger.accounts[guestUid]) {
        const guest = ledger.accounts[guestUid];
        if (isAccountCurrentlyBanned(guest.banUntil)) {
          account.banUntil = guest.banUntil;
          account.banReason = guest.banReason;
        }
        // Re-link any pending payment requests made from that guest device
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
    const account = getOrCreateAccount(uid);
    const userPayments = ledger.paymentRequests
      .filter((p) => p.uid === uid)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);

    res.json({
      account,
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
      email?: unknown;
      displayName?: unknown;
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

    const account = getOrCreateAccount(uid, {
      email: typeof body.email === 'string' ? body.email : undefined,
      displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
    });

    if (isAccountCurrentlyBanned(account.banUntil)) {
      res.status(403).json({
        error: formatBanStatusLabel(account.banUntil, account.banReason),
        isBanned: true,
        banUntil: account.banUntil,
        account,
      });
      return;
    }

    const costTenths = getToolCreditCostTenths(tool, { engine });
    if (costTenths === 0) {
      res.json({ ok: true, deductedTenths: 0, account });
      return;
    }

    if (account.creditTenths < costTenths) {
      res.status(402).json({
        error: `Insufficient credits (${formatCredits(account.creditTenths)} left, need ${formatCredits(costTenths)}). Purchase 10 credits for ₹2 to continue.`,
        insufficientCredits: true,
        neededTenths: costTenths,
        account,
      });
      return;
    }

    account.creditTenths -= costTenths;
    if (tool === 'game') {
      account.totalAppsBuilt += 1;
    } else {
      account.totalChatsUsed += 1;
    }
    account.updatedAt = Date.now();
    persistStore();

    res.json({
      ok: true,
      deductedTenths: costTenths,
      account,
    });
  });

  // 4. Submit UPI / QR credit purchase confirmation request -> Admin queue
  app.post('/api/payments/submit', (req, res) => {
    const body = (req.body || {}) as {
      uid?: unknown;
      email?: unknown;
      displayName?: unknown;
      creditsAmount?: unknown;
      amountInr?: unknown;
      confirmationId?: unknown;
    };
    const uid = sanitizeUid(body.uid);
    if (!uid) {
      res.status(400).json({ error: 'Valid uid is required to submit payment.' });
      return;
    }

    const creditsAmount = Math.round(Number(body.creditsAmount));
    const amountInr = Math.round(Number(body.amountInr));
    if (
      !Number.isFinite(creditsAmount) ||
      creditsAmount < 10 ||
      creditsAmount > 100000 ||
      !Number.isFinite(amountInr) ||
      amountInr < 2 ||
      amountInr > 50000
    ) {
      res.status(400).json({ error: 'Minimum package is 10 credits for ₹2.' });
      return;
    }

    const account = getOrCreateAccount(uid, {
      email: typeof body.email === 'string' ? body.email : undefined,
      displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
    });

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
      amountInr,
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

  // 6. Admin Overview (All users + payment requests + totals)
  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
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

  // 7. Admin Send Credits directly to any user
  app.post('/api/admin/send-credits', requireAdminAuth, (req, res) => {
    const body = (req.body || {}) as { uid?: unknown; credits?: unknown };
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

    const account = getOrCreateAccount(uid);
    const addTenths = Math.round(credits * 10);
    account.creditTenths += addTenths;
    account.updatedAt = Date.now();
    persistStore();

    res.json({ ok: true, account, addedCredits: credits });
  });

  // 8. Admin Approve / Reject user payment request
  app.post('/api/admin/payments/:id/resolve', requireAdminAuth, (req, res) => {
    const reqId = (req.params.id || '').trim();
    const body = (req.body || {}) as {
      action?: unknown;
      creditsOverride?: unknown;
      adminNote?: unknown;
    };
    const action = body.action === 'approve' || body.action === 'reject' ? body.action : null;
    if (!action) {
      res.status(400).json({ error: 'Action must be approve or reject.' });
      return;
    }

    const record = ledger.paymentRequests.find((p) => p.id === reqId);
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
      updatedAccount = getOrCreateAccount(record.uid, {
        email: record.email,
        displayName: record.displayName,
      });
      updatedAccount.creditTenths += Math.round(grantCredits * 10);
      updatedAccount.updatedAt = Date.now();
    }

    persistStore();
    res.json({ ok: true, request: record, account: updatedAccount });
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
    };

    const account = getOrCreateAccount(uid);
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
      isBanned: isAccountCurrentlyBanned(account.banUntil),
      banMessage: formatBanStatusLabel(account.banUntil, account.banReason),
    });
  });
}
