import {
  isAccountCurrentlyBanned,
  isUnlimitedCreditEmail,
  STARTER_CREDIT_TENTHS,
} from './creditsConfig';
import type {
  AccountCreditRecord,
  PaymentRequestRecord,
} from '../types/nexora';

export interface AdminOverviewStats {
  totalUsers: number;
  pendingPayments: number;
  bannedUsers: number;
  totalCreditsInSystem: number;
}

export function isGuestAccountRecord(account: Pick<AccountCreditRecord, 'uid' | 'email'>): boolean {
  return (
    account.uid.startsWith('guest_') ||
    account.email.trim().toLowerCase() === 'guest@nexora.local'
  );
}

export function isVerifiedAdminEmail(
  email?: string | null,
  emailVerified?: boolean
): boolean {
  return Boolean(emailVerified && isUnlimitedCreditEmail(email));
}

function pickBestDisplayName(a?: string, b?: string): string {
  const cleanA = (a || '').trim();
  const cleanB = (b || '').trim();
  const isGeneric = (v: string) =>
    !v || v === 'NEXORA Creator' || v === 'Guest Creator' || v === 'Creator';
  if (!isGeneric(cleanA)) return cleanA;
  if (!isGeneric(cleanB)) return cleanB;
  return cleanA || cleanB || 'NEXORA Creator';
}

function pickBestEmail(a?: string, b?: string): string {
  const cleanA = (a || '').trim();
  const cleanB = (b || '').trim();
  const isPlaceholder = (v: string) =>
    !v || v.endsWith('@nexora.user') || v === 'guest@nexora.local';
  if (!isPlaceholder(cleanA)) return cleanA;
  if (!isPlaceholder(cleanB)) return cleanB;
  return cleanA || cleanB || 'unknown@nexora.local';
}

export function mergeAdminUsers(
  serverUsers: AccountCreditRecord[],
  cloudUsers: AccountCreditRecord[]
): AccountCreditRecord[] {
  const map = new Map<string, AccountCreditRecord>();

  for (const u of serverUsers) {
    if (!u || !u.uid) continue;
    map.set(u.uid, {
      ...u,
      creditTenths: Math.max(0, Math.round(Number(u.creditTenths ?? STARTER_CREDIT_TENTHS))),
      totalChatsUsed: Math.max(0, Math.round(Number(u.totalChatsUsed || 0))),
      totalAppsBuilt: Math.max(0, Math.round(Number(u.totalAppsBuilt || 0))),
      banUntil: u.banUntil ?? null,
    });
  }

  for (const cu of cloudUsers) {
    if (!cu || !cu.uid) continue;
    const existing = map.get(cu.uid);
    if (!existing) {
      map.set(cu.uid, {
        ...cu,
        creditTenths: Math.max(0, Math.round(Number(cu.creditTenths ?? STARTER_CREDIT_TENTHS))),
        totalChatsUsed: Math.max(0, Math.round(Number(cu.totalChatsUsed || 0))),
        totalAppsBuilt: Math.max(0, Math.round(Number(cu.totalAppsBuilt || 0))),
        banUntil: cu.banUntil ?? null,
      });
      continue;
    }

    const cloudIsNewer = (cu.updatedAt || 0) >= (existing.updatedAt || 0);
    const newer = cloudIsNewer ? cu : existing;
    const older = cloudIsNewer ? existing : cu;

    const mergedBanUntil =
      newer.banUntil !== undefined ? newer.banUntil : (older.banUntil ?? null);
    const mergedBanReason =
      mergedBanUntil != null
        ? (newer.banReason || older.banReason)
        : undefined;

    map.set(cu.uid, {
      uid: cu.uid,
      email: pickBestEmail(cu.email, existing.email),
      displayName: pickBestDisplayName(cu.displayName, existing.displayName),
      photoURL: cu.photoURL || existing.photoURL,
      creditTenths: Math.max(
        0,
        Math.round(Number(newer.creditTenths ?? older.creditTenths ?? STARTER_CREDIT_TENTHS))
      ),
      isUnlimited:
        Boolean(newer.isUnlimited) ||
        isUnlimitedCreditEmail(pickBestEmail(cu.email, existing.email)),
      banUntil: mergedBanUntil,
      ...(mergedBanReason ? { banReason: mergedBanReason } : {}),
      totalChatsUsed: Math.max(
        0,
        Math.round(Number(existing.totalChatsUsed || 0)),
        Math.round(Number(cu.totalChatsUsed || 0))
      ),
      totalAppsBuilt: Math.max(
        0,
        Math.round(Number(existing.totalAppsBuilt || 0)),
        Math.round(Number(cu.totalAppsBuilt || 0))
      ),
      createdAt: Math.min(
        existing.createdAt || cu.createdAt || Date.now(),
        cu.createdAt || existing.createdAt || Date.now()
      ),
      updatedAt: Math.max(existing.updatedAt || 0, cu.updatedAt || 0),
    });
  }

  return Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function mergeAdminPaymentRequests(
  serverPayments: PaymentRequestRecord[],
  cloudPayments: PaymentRequestRecord[]
): PaymentRequestRecord[] {
  const map = new Map<string, PaymentRequestRecord>();

  for (const p of serverPayments) {
    if (!p || !p.id) continue;
    map.set(p.id, p);
  }

  for (const cp of cloudPayments) {
    if (!cp || !cp.id) continue;
    const existing = map.get(cp.id);
    if (!existing) {
      map.set(cp.id, cp);
      continue;
    }

    // Prefer resolved status over pending; otherwise take newer timestamp
    const existingResolved = existing.status !== 'pending';
    const cloudResolved = cp.status !== 'pending';
    if (cloudResolved && !existingResolved) {
      map.set(cp.id, cp);
    } else if (!cloudResolved && existingResolved) {
      map.set(cp.id, existing);
    } else {
      const cpTime = cp.resolvedAt || cp.createdAt || 0;
      const exTime = existing.resolvedAt || existing.createdAt || 0;
      map.set(cp.id, cpTime >= exTime ? cp : existing);
    }
  }

  return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function computeAdminOverviewStats(
  users: AccountCreditRecord[],
  payments: PaymentRequestRecord[],
  nowMs = Date.now()
): AdminOverviewStats {
  const pendingPayments = payments.filter((p) => p.status === 'pending').length;
  const bannedUsers = users.filter((u) => isAccountCurrentlyBanned(u.banUntil, nowMs)).length;
  const totalCreditsTenths = users.reduce(
    (sum, u) => sum + Math.max(0, Number(u.creditTenths) || 0),
    0
  );

  return {
    totalUsers: users.length,
    pendingPayments,
    bannedUsers,
    totalCreditsInSystem: Number((totalCreditsTenths / 10).toFixed(1)),
  };
}
