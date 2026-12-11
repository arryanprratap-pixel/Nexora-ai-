import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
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
  adminDeductCreditsOnServer,
  adminLoginOnServer,
  adminResolvePaymentOnServer,
  adminSendCreditsOnServer,
  adminSetUnlimitedOnServer,
  adminSetUserBanOnServer,
  fetchAdminOverview,
} from '../utils/apiClient';
import {
  formatBanStatusLabel,
  formatCreditBalanceLabel,
  isAccountCurrentlyBanned,
} from '../utils/creditsConfig';
import type {
  AccountCreditRecord,
  PaymentRequestRecord,
} from '../types/nexora';

export const AdminDashboardView: React.FC = () => {
  // Token kept strictly in component memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string>('');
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
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');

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

  const loadOverview = useCallback(async (token: string) => {
    if (!token) return;
    setLoading(true);
    setActionError(null);
    try {
      const res = await fetchAdminOverview(token);
      setUsers(res.users);
      setPayments(res.paymentRequests);
      setStats(res.stats);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load admin overview.';
      setActionError(msg);
      if (/expired|authentication/i.test(msg)) {
        setAdminToken('');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      void loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await adminLoginOnServer({
        id: adminIdInput.trim(),
        password: passwordInput,
      });
      setAdminToken(res.token);
      setPasswordInput('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Invalid Admin ID or Password.');
    } finally {
      setLoginBusy(false);
    }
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
      const res = await adminSendCreditsOnServer(adminToken, { uid, credits: raw });
      setActionNotice(`Sent ${raw} credits to ${res.account.displayName} (${res.account.email}).`);
      setCreditInputs((prev) => ({ ...prev, [uid]: '' }));
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not send credits.');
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
      const res = await adminDeductCreditsOnServer(adminToken, { uid, credits: raw });
      setActionNotice(
        `Deducted ${res.deductedCredits} credits from ${res.account.displayName} (${res.account.email}).`
      );
      setCreditInputs((prev) => ({ ...prev, [uid]: '' }));
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not deduct credits.');
    }
  };

  const handleResolvePayment = async (
    payment: PaymentRequestRecord,
    action: 'approve' | 'reject'
  ) => {
    setActionError(null);
    setActionNotice(null);
    try {
      await adminResolvePaymentOnServer(adminToken, payment.id, { action });
      setActionNotice(
        action === 'approve'
          ? `Approved ₹${payment.amountInr} payment & sent ${payment.creditsAmount} credits to ${payment.displayName}.`
          : `Rejected payment request from ${payment.displayName}.`
      );
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to process payment request.');
    }
  };

  const handleApplyBan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banTarget) return;
    setActionError(null);
    setActionNotice(null);
    try {
      if (banMode === 'permanent') {
        await adminSetUserBanOnServer(adminToken, banTarget.uid, {
          permanent: true,
          reason: banReason.trim() || 'Suspended by Admin',
        });
        setActionNotice(`Permanently banned ${banTarget.displayName}.`);
      } else {
        const untilMs = new Date(banDateTime).getTime();
        if (!Number.isFinite(untilMs) || untilMs <= Date.now()) {
          setActionError('Choose a valid future date and time.');
          return;
        }
        await adminSetUserBanOnServer(adminToken, banTarget.uid, {
          banUntil: untilMs,
          reason: banReason.trim() || 'Suspended by Admin',
        });
        setActionNotice(
          `Suspended ${banTarget.displayName} until ${new Date(untilMs).toLocaleString()}.`
        );
      }
      setBanTarget(null);
      setBanReason('');
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not apply suspension.');
    }
  };

  const handleUnbanUser = async (user: AccountCreditRecord) => {
    setActionError(null);
    setActionNotice(null);
    try {
      await adminSetUserBanOnServer(adminToken, user.uid, { unban: true });
      setActionNotice(`Lifted suspension for ${user.displayName}.`);
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to unban user.');
    }
  };

  const handleToggleUnlimited = async (user: AccountCreditRecord) => {
    setActionError(null);
    setActionNotice(null);
    const nextUnlimited = !user.isUnlimited;
    try {
      await adminSetUnlimitedOnServer(adminToken, user.uid, nextUnlimited);
      setActionNotice(
        nextUnlimited
          ? `Granted Unlimited Credits to ${user.displayName} (${user.email}).`
          : `Reverted ${user.displayName} (${user.email}) to standard credit balance.`
      );
      await loadOverview(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to update unlimited credit status.'
      );
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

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
                Direct Admin access (no Firebase sign-in required).
              </p>
            </div>
          </div>

          {loginError && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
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
            <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-6 w-6 text-indigo-500 dark:text-cyan-400" />
              <span>Admin Dashboard · {adminIdInput}</span>
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Approve QR payment confirmations, send or deduct user credits, and manage account suspensions until any date.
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
              onClick={() => setAdminToken('')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock Admin</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Users</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.totalUsers}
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

          {filteredUsers.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching user accounts recorded yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {filteredUsers.map((u) => {
                const banned = isAccountCurrentlyBanned(u.banUntil);
                const banText = banned ? formatBanStatusLabel(u.banUntil, u.banReason) : '';
                return (
                  <div
                    key={u.uid}
                    className="flex flex-col gap-3 py-3.5 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {u.displayName}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {u.email}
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
                        UID: {u.uid}
                      </p>
                      {banText && (
                        <p className="text-xs text-red-500">{banText}</p>
                      )}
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
