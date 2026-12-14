import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Ban,
  Check,
  Cloud,
  Coins,
  Lock,
  LogOut,
  Minus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  adminResolvePaymentInFirestore,
  adminUpsertUserInFirestore,
  fetchAllPaymentRequestsFromFirestore,
  fetchAllUsersFromFirestore,
  signInWithEmail,
  signInWithGoogle,
} from '../firebase';
import {
  adminDeductCreditsOnServer,
  adminLoginOnServer,
  adminLoginWithFirebaseOnServer,
  adminResolvePaymentOnServer,
  adminSendCreditsOnServer,
  adminSetUnlimitedOnServer,
  adminSetUserBanOnServer,
  adminSyncCloudUsersOnServer,
  fetchAdminOverview,
} from '../utils/apiClient';
import {
  computeAdminOverviewStats,
  isGuestAccountRecord,
  isVerifiedAdminEmail,
  mergeAdminPaymentRequests,
  mergeAdminUsers,
} from '../utils/adminSync';
import {
  formatBanStatusLabel,
  formatCreditBalanceLabel,
  isAccountCurrentlyBanned,
} from '../utils/creditsConfig';
import type {
  AccountCreditRecord,
  PaymentRequestRecord,
} from '../types/nexora';

interface AdminDashboardViewProps {
  firebaseUser?: User | null;
}

type UserFilterTab = 'all' | 'registered' | 'guests' | 'suspended';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  firebaseUser = null,
}) => {
  // Token kept strictly in component memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string>('');
  const [adminLabel, setAdminLabel] = useState<string>('Aryan');
  const [lockedManually, setLockedManually] = useState(false);
  const [adminIdInput, setAdminIdInput] = useState('Aryan');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [users, setUsers] = useState<AccountCreditRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRequestRecord[]>([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    pendingPayments: 0,
    bannedUsers: 0,
    totalCreditsInSystem: 0,
  });
  const [loading, setLoading] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudWarning, setCloudWarning] = useState<string | null>(null);
  const [sourceCounts, setSourceCounts] = useState<{ server: number; cloud: number }>({
    server: 0,
    cloud: 0,
  });
  const [showCloudEmailForm, setShowCloudEmailForm] = useState(false);
  const [cloudAdminEmail, setCloudAdminEmail] = useState('arryanprratap@gmail.com');
  const [cloudAdminPassword, setCloudAdminPassword] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilterTab>('all');

  // Per-user quick send credits state
  const [creditInputs, setCreditInputs] = useState<Record<string, string>>({});

  // Ban modal state
  const [banTarget, setBanTarget] = useState<AccountCreditRecord | null>(null);
  const [banMode, setBanMode] = useState<'until' | 'permanent'>('until');
  const [banDateTime, setBanDateTime] = useState<string>(() => {
    const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    return localIso;
  });
  const [banReason, setBanReason] = useState('');

  const isFirebaseAdmin = isVerifiedAdminEmail(
    firebaseUser?.email,
    firebaseUser?.emailVerified
  );

  const loadOverview = useCallback(
    async (token: string) => {
      if (!token) return;
      setLoading(true);
      setActionError(null);
      setCloudWarning(null);
      try {
        const serverPromise = fetchAdminOverview(token);
        let cloudUsers: AccountCreditRecord[] = [];
        let cloudPayments: PaymentRequestRecord[] = [];
        let cloudOk = false;

        if (isFirebaseAdmin && firebaseUser) {
          const [uRes, pRes] = await Promise.allSettled([
            fetchAllUsersFromFirestore(firebaseUser),
            fetchAllPaymentRequestsFromFirestore(firebaseUser),
          ]);
          if (uRes.status === 'fulfilled') {
            cloudUsers = uRes.value;
            cloudOk = true;
            if (cloudUsers.length > 0) {
              void adminSyncCloudUsersOnServer(token, cloudUsers).catch(() => {});
            }
          } else {
            const errDetail = uRes.reason instanceof Error ? uRes.reason.message : String(uRes.reason || '');
            setCloudWarning(
              `Could not read Cloud Firestore users (${errDetail.slice(0, 160)}). Showing server ledger users.`
            );
          }
          if (pRes.status === 'fulfilled') {
            cloudPayments = pRes.value;
          } else if (uRes.status === 'fulfilled') {
            const pErr = pRes.reason instanceof Error ? pRes.reason.message : String(pRes.reason || '');
            setCloudWarning(
              `Could not read Cloud Firestore payment requests (${pErr.slice(0, 160)}).`
            );
          }
        }

        const serverRes = await serverPromise;
        const mergedUsers = mergeAdminUsers(serverRes.users, cloudUsers);
        const mergedPayments = mergeAdminPaymentRequests(
          serverRes.paymentRequests,
          cloudPayments
        );

        setCloudSynced(cloudOk);
        setSourceCounts({ server: serverRes.users.length, cloud: cloudUsers.length });
        setUsers(mergedUsers);
        setPayments(mergedPayments);
        setStats(computeAdminOverviewStats(mergedUsers, mergedPayments));
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to load admin overview.';
        setActionError(msg);
        if (/expired|authentication/i.test(msg)) {
          setAdminToken('');
        }
      } finally {
        setLoading(false);
      }
    },
    [firebaseUser, isFirebaseAdmin]
  );

  const unlockWithFirebaseUser = useCallback(async (user: User) => {
    setLoginBusy(true);
    setLoginError(null);
    try {
      const idToken = await user.getIdToken(true);
      const res = await adminLoginWithFirebaseOnServer(idToken);
      setLockedManually(false);
      setAdminLabel(res.adminId || user.email || 'Admin');
      setAdminToken(res.token);
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'Could not unlock Admin Console with Google account.'
      );
    } finally {
      setLoginBusy(false);
    }
  }, []);

  // Automatically unlock Admin Console when signed in as verified Admin Google account
  useEffect(() => {
    if (isFirebaseAdmin && firebaseUser && !adminToken && !lockedManually) {
      void unlockWithFirebaseUser(firebaseUser);
    }
  }, [
    isFirebaseAdmin,
    firebaseUser,
    adminToken,
    lockedManually,
    unlockWithFirebaseUser,
  ]);

  useEffect(() => {
    if (adminToken) {
      void loadOverview(adminToken);
    }
  }, [adminToken, isFirebaseAdmin, loadOverview]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await adminLoginOnServer({
        id: adminIdInput.trim(),
        password: passwordInput,
      });
      setLockedManually(false);
      setAdminLabel(res.adminId || adminIdInput.trim());
      setAdminToken(res.token);
      setPasswordInput('');
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Invalid Admin ID or Password.'
      );
    } finally {
      setLoginBusy(false);
    }
  };

  const handleGoogleAdminConnect = async () => {
    setLoginBusy(true);
    setLoginError(null);
    setActionError(null);
    try {
      const user =
        isFirebaseAdmin && firebaseUser ? firebaseUser : await signInWithGoogle();
      if (!isVerifiedAdminEmail(user.email, user.emailVerified)) {
        setLoginError(
          `Signed in as ${user.email || 'another account'}. Cloud Admin access requires arryanprratap@gmail.com.`
        );
        return;
      }
      if (!adminToken) {
        await unlockWithFirebaseUser(user);
      } else {
        await loadOverview(adminToken);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google Admin sign-in failed.';
      if (/unauthorized-domain|popup/i.test(msg)) {
        setShowCloudEmailForm(true);
      }
      if (adminToken) {
        setActionError(msg);
      } else {
        setLoginError(msg);
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleCloudEmailAdminConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudAdminEmail.trim() || !cloudAdminPassword) return;
    setLoginBusy(true);
    setLoginError(null);
    setActionError(null);
    try {
      const user = await signInWithEmail(cloudAdminEmail.trim(), cloudAdminPassword);
      if (!isVerifiedAdminEmail(user.email, user.emailVerified)) {
        const msg = `Signed in as ${user.email || 'another account'}. Verified Cloud Admin access requires arryanprratap@gmail.com.`;
        if (adminToken) setActionError(msg);
        else setLoginError(msg);
        return;
      }
      setCloudAdminPassword('');
      setShowCloudEmailForm(false);
      if (!adminToken) {
        await unlockWithFirebaseUser(user);
      } else {
        await loadOverview(adminToken);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cloud Admin sign-in failed.';
      if (adminToken) setActionError(msg);
      else setLoginError(msg);
    } finally {
      setLoginBusy(false);
    }
  };

  const findUserSeed = (uid: string): Partial<AccountCreditRecord> | undefined => {
    const u = users.find((item) => item.uid === uid);
    if (!u) return undefined;
    return {
      email: u.email,
      displayName: u.displayName,
      photoURL: u.photoURL,
      creditTenths: u.creditTenths,
      isUnlimited: u.isUnlimited,
      banUntil: u.banUntil,
      banReason: u.banReason,
      totalChatsUsed: u.totalChatsUsed,
      totalAppsBuilt: u.totalAppsBuilt,
    };
  };

  const syncAccountToCloud = async (account: AccountCreditRecord | null) => {
    if (!account || !isFirebaseAdmin || !firebaseUser) return;
    await adminUpsertUserInFirestore(firebaseUser, account).catch((err) => {
      setCloudWarning(
        err instanceof Error
          ? `Server updated, but Cloud Firestore sync failed: ${err.message}`
          : 'Server updated, but Cloud Firestore sync failed.'
      );
    });
  };

  const handleSendCredits = async (uid: string, amountOverride?: number) => {
    const raw = amountOverride ?? Number(creditInputs[uid] || '10');
    if (!Number.isFinite(raw) || raw <= 0) {
      setActionError('Enter a valid positive number of credits.');
      return;
    }
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await adminSendCreditsOnServer(adminToken, {
        uid,
        credits: raw,
        userSeed: findUserSeed(uid),
      });
      await syncAccountToCloud(res.account);
      setActionNotice(
        `Sent ${raw} credits to ${res.account.displayName} (${res.account.email}).`
      );
      setCreditInputs((prev) => ({ ...prev, [uid]: '' }));
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not send credits.'
      );
    }
  };

  const handleDeductCredits = async (uid: string, amountOverride?: number) => {
    const raw = amountOverride ?? Number(creditInputs[uid] || '10');
    if (!Number.isFinite(raw) || raw <= 0) {
      setActionError('Enter a valid positive number of credits to deduct.');
      return;
    }
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await adminDeductCreditsOnServer(adminToken, {
        uid,
        credits: raw,
        userSeed: findUserSeed(uid),
      });
      await syncAccountToCloud(res.account);
      setActionNotice(
        `Deducted ${res.deductedCredits} credits from ${res.account.displayName} (${res.account.email}).`
      );
      setCreditInputs((prev) => ({ ...prev, [uid]: '' }));
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not deduct credits.'
      );
    }
  };

  const handleResolvePayment = async (
    payment: PaymentRequestRecord,
    action: 'approve' | 'reject'
  ) => {
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await adminResolvePaymentOnServer(adminToken, payment.id, {
        action,
        paymentSeed: payment,
        userSeed: findUserSeed(payment.uid),
      });
      if (isFirebaseAdmin && firebaseUser) {
        await Promise.all([
          adminResolvePaymentInFirestore(firebaseUser, payment, action).catch(
            () => {}
          ),
          syncAccountToCloud(res.account),
        ]);
      }
      setActionNotice(
        action === 'approve'
          ? `Approved ₹${payment.amountInr} payment & sent ${payment.creditsAmount} credits to ${payment.displayName}.`
          : `Rejected payment request from ${payment.displayName}.`
      );
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to process payment request.'
      );
    }
  };

  const handleApplyBan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banTarget) return;
    setActionError(null);
    setActionNotice(null);
    try {
      let updatedAccount: AccountCreditRecord;
      if (banMode === 'permanent') {
        const res = await adminSetUserBanOnServer(adminToken, banTarget.uid, {
          permanent: true,
          reason: banReason.trim() || 'Suspended by Admin',
          userSeed: findUserSeed(banTarget.uid),
        });
        updatedAccount = res.account;
        setActionNotice(`Permanently banned ${banTarget.displayName}.`);
      } else {
        const untilMs = new Date(banDateTime).getTime();
        if (!Number.isFinite(untilMs) || untilMs <= Date.now()) {
          setActionError('Choose a valid future date and time.');
          return;
        }
        const res = await adminSetUserBanOnServer(adminToken, banTarget.uid, {
          banUntil: untilMs,
          reason: banReason.trim() || 'Suspended by Admin',
          userSeed: findUserSeed(banTarget.uid),
        });
        updatedAccount = res.account;
        setActionNotice(
          `Suspended ${banTarget.displayName} until ${new Date(untilMs).toLocaleString()}.`
        );
      }
      await syncAccountToCloud(updatedAccount);
      setBanTarget(null);
      setBanReason('');
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not apply suspension.'
      );
    }
  };

  const handleUnbanUser = async (user: AccountCreditRecord) => {
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await adminSetUserBanOnServer(adminToken, user.uid, {
        unban: true,
        userSeed: findUserSeed(user.uid),
      });
      await syncAccountToCloud(res.account);
      setActionNotice(`Lifted suspension for ${user.displayName}.`);
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to unban user.'
      );
    }
  };

  const handleToggleUnlimited = async (user: AccountCreditRecord) => {
    setActionError(null);
    setActionNotice(null);
    const nextUnlimited = !user.isUnlimited;
    try {
      const res = await adminSetUnlimitedOnServer(
        adminToken,
        user.uid,
        nextUnlimited,
        findUserSeed(user.uid)
      );
      await syncAccountToCloud(res.account);
      setActionNotice(
        nextUnlimited
          ? `Granted Unlimited Credits to ${user.displayName} (${user.email}).`
          : `Reverted ${user.displayName} (${user.email}) to standard credit balance.`
      );
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to update unlimited credit status.'
      );
    }
  };

  const userCounts = useMemo(() => {
    let registered = 0;
    let guests = 0;
    let suspended = 0;
    for (const u of users) {
      if (isGuestAccountRecord(u)) guests += 1;
      else registered += 1;
      if (isAccountCurrentlyBanned(u.banUntil)) suspended += 1;
    }
    return {
      all: users.length,
      registered,
      guests,
      suspended,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'registered' && isGuestAccountRecord(u)) return false;
      if (userFilter === 'guests' && !isGuestAccountRecord(u)) return false;
      if (userFilter === 'suspended' && !isAccountCurrentlyBanned(u.banUntil)) {
        return false;
      }
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  if (!adminToken) {
    return (
      <div className="flex h-full items-center justify-center overflow-y-auto px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#0D1321]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-cyan-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                NEXORA Admin Console
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sign in with Google Admin to sync all Cloud users, or use Admin ID &amp; password.
              </p>
            </div>
          </div>

          {loginError && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
              {loginError}
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={loginBusy}
              onClick={() => void handleGoogleAdminConnect()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-800 transition-colors hover:bg-cyan-500/20 disabled:opacity-60 dark:text-cyan-300"
            >
              <Cloud className="h-4 w-4 shrink-0" />
              <span>
                {isFirebaseAdmin && firebaseUser
                  ? `Unlock as ${firebaseUser.email}`
                  : 'Sign in with Google Admin (Cloud Sync)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowCloudEmailForm((v) => !v)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <span>Use Cloud Admin Email &amp; Password ({cloudAdminEmail})</span>
            </button>

            {showCloudEmailForm && (
              <form
                onSubmit={handleCloudEmailAdminConnect}
                className="space-y-2 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3"
              >
                <input
                  type="email"
                  value={cloudAdminEmail}
                  onChange={(e) => setCloudAdminEmail(e.target.value)}
                  placeholder="arryanprratap@gmail.com"
                  required
                  className="w-full rounded-lg border border-cyan-500/30 bg-white px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="password"
                  value={cloudAdminPassword}
                  onChange={(e) => setCloudAdminPassword(e.target.value)}
                  placeholder="Firebase Admin password"
                  required
                  className="w-full rounded-lg border border-cyan-500/30 bg-white px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={loginBusy}
                  className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
                >
                  {loginBusy ? 'Signing in...' : 'Unlock & Sync Cloud Users'}
                </button>
              </form>
            )}
          </div>

          <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>or Admin credentials</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-id-input"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Admin ID
              </label>
              <input
                id="admin-id-input"
                type="text"
                value={adminIdInput}
                onChange={(e) => setAdminIdInput(e.target.value)}
                placeholder="Enter Admin ID"
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password-input"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Admin Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-password-input"
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter Admin password"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3.5 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              {loginBusy ? 'Verifying...' : 'Open Admin Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-6 w-6 text-indigo-500 dark:text-cyan-400" />
              <span>Admin Dashboard · {adminLabel}</span>
              {cloudSynced && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Cloud className="h-3.5 w-3.5" />
                  Cloud + Server Synced
                </span>
              )}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Approve QR payment confirmations, send or deduct user credits, grant Unlimited access, and manage account suspensions across every user.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadOverview(adminToken)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLockedManually(true);
                setAdminToken('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock Admin</span>
            </button>
          </div>
        </div>

        {!isFirebaseAdmin && (
          <div className="space-y-3 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-xs text-cyan-900 dark:text-cyan-200">
                <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
                <div>
                  <p className="font-semibold">Connect Cloud Admin for Every Cross-Device User</p>
                  <p className="mt-0.5 opacity-90">
                    Showing {sourceCounts.server} server ledger users. Connect <strong>arryanprratap@gmail.com</strong> to pull every Cloud Firestore user &amp; payment request.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={loginBusy}
                  onClick={() => void handleGoogleAdminConnect()}
                  className="rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
                >
                  Connect Google Admin
                </button>
                <button
                  type="button"
                  onClick={() => setShowCloudEmailForm((v) => !v)}
                  className="rounded-xl border border-cyan-500/40 bg-white/70 px-3 py-2 text-xs font-semibold text-cyan-900 hover:bg-white dark:bg-slate-900/70 dark:text-cyan-200 dark:hover:bg-slate-900 whitespace-nowrap"
                >
                  Email Sign-In
                </button>
              </div>
            </div>

            {showCloudEmailForm && (
              <form
                onSubmit={handleCloudEmailAdminConnect}
                className="flex flex-col gap-2 border-t border-cyan-500/20 pt-3 sm:flex-row sm:items-center"
              >
                <input
                  type="email"
                  value={cloudAdminEmail}
                  onChange={(e) => setCloudAdminEmail(e.target.value)}
                  placeholder="arryanprratap@gmail.com"
                  required
                  className="flex-1 rounded-xl border border-cyan-500/30 bg-white px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="password"
                  value={cloudAdminPassword}
                  onChange={(e) => setCloudAdminPassword(e.target.value)}
                  placeholder="Firebase Admin password"
                  required
                  className="flex-1 rounded-xl border border-cyan-500/30 bg-white px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={loginBusy}
                  className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 whitespace-nowrap"
                >
                  {loginBusy ? 'Connecting...' : 'Sync Cloud Users'}
                </button>
              </form>
            )}
          </div>
        )}

        {cloudWarning && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
            {cloudWarning}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Users</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.totalUsers}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
              Server: {sourceCounts.server} · Cloud: {sourceCounts.cloud}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Payment Requests</p>
            <p className="mt-1 font-display text-2xl font-bold text-amber-500 tabular-nums">
              {stats.pendingPayments}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Suspended / Banned</p>
            <p className="mt-1 font-display text-2xl font-bold text-red-500 tabular-nums">
              {stats.bannedUsers}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active User Credits</p>
            <p className="mt-1 font-display text-2xl font-bold text-emerald-500 tabular-nums">
              {stats.totalCreditsInSystem}
            </p>
          </div>
        </div>

        {actionError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-600 dark:text-red-300">
            {actionError}
          </div>
        )}
        {actionNotice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300">
            {actionNotice}
          </div>
        )}

        {/* Section 1: User Payment Confirmations Queue */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <Coins className="h-4 w-4 text-amber-500" />
              <span>Payment Confirmation Requests ({payments.length})</span>
            </h2>
          </div>

          {payments.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No payment notifications yet. When users click &ldquo;Paid&rdquo; after scanning the QR code, requests appear here immediately.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {p.displayName}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {p.email}
                      </span>
                      <span
                        className={`text-xs font-semibold capitalize ${
                          p.status === 'approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : p.status === 'rejected'
                              ? 'text-red-500'
                              : 'text-amber-500'
                        }`}
                      >
                        · {p.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      Requested: <strong>{p.creditsAmount} Credits</strong> for <strong>₹{p.amountInr}</strong>
                      {p.confirmationId ? (
                        <span className="ml-2 font-mono text-cyan-600 dark:text-cyan-400">
                          Payment ID: {p.confirmationId}
                        </span>
                      ) : (
                        <span className="ml-2 text-slate-400">No Confirmation ID provided</span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {new Date(p.createdAt).toLocaleString()} · UID: {p.uid}
                    </p>
                  </div>

                  {p.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleResolvePayment(p, 'approve')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Approve &amp; Send {p.creditsAmount} Credits</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolvePayment(p, 'reject')}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Users, Send Credits & Ban / Suspend */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-indigo-500 dark:text-cyan-400" />
              <span>Users, Credits &amp; Suspensions ({filteredUsers.length})</span>
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user name, email, UID..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `All Users (${userCounts.all})` },
                { id: 'registered', label: `Registered (${userCounts.registered})` },
                { id: 'guests', label: `Guests (${userCounts.guests})` },
                { id: 'suspended', label: `Suspended (${userCounts.suspended})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setUserFilter(tab.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  userFilter === tab.id
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:border-cyan-400 dark:bg-cyan-500/15 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredUsers.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching user accounts recorded yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {filteredUsers.map((u) => {
                const banned = isAccountCurrentlyBanned(u.banUntil);
                const banText = banned ? formatBanStatusLabel(u.banUntil, u.banReason) : '';
                const isGuest = isGuestAccountRecord(u);
                return (
                  <div
                    key={u.uid}
                    className="flex flex-col gap-3 py-3.5 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      {u.photoURL ? (
                        <img
                          src={u.photoURL}
                          alt={u.displayName}
                          referrerPolicy="no-referrer"
                          className="mt-0.5 h-9 w-9 shrink-0 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-xs font-bold text-indigo-600 dark:bg-cyan-500/15 dark:text-cyan-300">
                          {(u.displayName || u.email || 'U').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {u.displayName}
                          </span>
                          <span className="min-w-0 break-all text-xs text-slate-500 dark:text-slate-400">
                            {u.email}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">
                            · {isGuest ? 'Guest' : 'Registered'}
                          </span>
                          {banned && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-500">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Suspended
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          Balance:{' '}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {formatCreditBalanceLabel(u.creditTenths, u.isUnlimited)} Credits
                          </strong>
                          {' · '}Chats: {u.totalChatsUsed} · Apps/Games: {u.totalAppsBuilt}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400 truncate">
                          UID: {u.uid} · Active {new Date(u.updatedAt || u.createdAt).toLocaleDateString()}
                        </p>
                        {banText && (
                          <p className="text-xs text-red-500">{banText}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleUnlimited(u)}
                        className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                          u.isUnlimited
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {u.isUnlimited ? '∞ Unlimited (On)' : 'Grant Unlimited'}
                      </button>

                      <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900">
                        <input
                          type="number"
                          min={0.1}
                          step="any"
                          value={creditInputs[u.uid] ?? ''}
                          onChange={(e) =>
                            setCreditInputs((prev) => ({ ...prev, [u.uid]: e.target.value }))
                          }
                          placeholder="10"
                          aria-label={`Credits to adjust for ${u.displayName}`}
                          className="w-16 bg-transparent px-2 py-1 text-xs text-slate-900 focus:outline-none dark:text-white tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSendCredits(u.uid)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
                        >
                          <Send className="h-3 w-3" />
                          <span>Send</span>
                        </button>
                        <button
                          type="button"
                          disabled={u.creditTenths <= 0}
                          onClick={() => void handleDeductCredits(u.uid)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-40 whitespace-nowrap"
                        >
                          <Minus className="h-3 w-3" />
                          <span>Deduct</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleSendCredits(u.uid, 10)}
                        className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                      >
                        +10
                      </button>

                      <button
                        type="button"
                        disabled={u.creditTenths <= 0}
                        onClick={() => void handleDeductCredits(u.uid, 10)}
                        className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 disabled:opacity-40 dark:text-rose-300 whitespace-nowrap"
                      >
                        -10
                      </button>

                      {banned ? (
                        <button
                          type="button"
                          onClick={() => void handleUnbanUser(u)}
                          className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap"
                        >
                          Unban
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBanTarget(u);
                            setBanMode('until');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 whitespace-nowrap"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          <span>Ban / Suspend</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Ban / Suspend Modal with Flexible Date Picker */}
      {banTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ban or Suspend User"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#0D1321]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Suspend {banTarget.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                aria-label="Close suspend dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyBan} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBanMode('until')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    banMode === 'until'
                      ? 'border-red-500 bg-red-500/10 text-red-600 dark:text-red-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'
                  }`}
                >
                  Suspend Until Date
                </button>
                <button
                  type="button"
                  onClick={() => setBanMode('permanent')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    banMode === 'permanent'
                      ? 'border-red-500 bg-red-500/10 text-red-600 dark:text-red-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'
                  }`}
                >
                  Permanent Ban
                </button>
              </div>

              {banMode === 'until' && (
                <div>
                  <label
                    htmlFor="ban-until-datetime"
                    className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Suspend Until (Any Date &amp; Time)
                  </label>
                  <input
                    id="ban-until-datetime"
                    type="datetime-local"
                    value={banDateTime}
                    onChange={(e) => setBanDateTime(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-red-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[
                      { label: '24 Hours', days: 1 },
                      { label: '7 Days', days: 7 },
                      { label: '30 Days', days: 30 },
                      { label: '1 Year', days: 365 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          const dt = new Date(Date.now() + preset.days * 86400 * 1000);
                          const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
                            .toISOString()
                            .slice(0, 16);
                          setBanDateTime(localIso);
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="ban-reason-input"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Reason (Optional)
                </label>
                <input
                  id="ban-reason-input"
                  type="text"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Policy violation / fake payment"
                  maxLength={200}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-red-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBanTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
                >
                  Confirm Suspension
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
