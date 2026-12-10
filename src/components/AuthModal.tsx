import React, { useState } from 'react';
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  resendVerificationEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
  signUpWithEmail,
} from '../firebase';
import {
  loginNexoraLocalAccount,
  registerNexoraLocalAccount,
  saveNexoraLocalUser,
  type NexoraLocalUser,
} from '../utils/apiClient';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  localUser?: NexoraLocalUser | null;
  onLocalUserChange?: (user: NexoraLocalUser | null) => void;
  onAuthSuccess?: (user: User) => void;
}

function getCurrentHostname(): string {
  try {
    return window.location.hostname || 'this domain';
  } catch {
    return 'this domain';
  }
}

function formatFirebaseAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in via Firebase is not enabled yet. Signed-in accounts will use NEXORA Cloud Auth automatically.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Incorrect email or password.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Sign-in popup was closed before finishing.';
  }
  if (msg.includes('auth/unauthorized-domain')) {
    return `Domain "${getCurrentHostname()}" is not yet whitelisted in Firebase Authorized Domains for Google popup login. Use Email Sign In / Sign Up below right away, or add "${getCurrentHostname()}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  return msg.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?/i, '');
}

function isDomainOrMethodBlockedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('auth/unauthorized-domain') ||
    msg.includes('auth/operation-not-allowed') ||
    msg.includes('auth/network-request-failed')
  );
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  firebaseUser,
  localUser = null,
  onLocalUserChange,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  const activeUserName =
    firebaseUser?.displayName ||
    localUser?.displayName ||
    firebaseUser?.email?.split('@')[0] ||
    localUser?.email?.split('@')[0] ||
    'Creator';
  const activeUserEmail = firebaseUser?.email || localUser?.email || firebaseUser?.uid || localUser?.uid || '';
  const isSignedIn = Boolean(firebaseUser || localUser);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const user = await signInWithGoogle();
      onAuthSuccess?.(user);
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/unauthorized-domain') || isDomainOrMethodBlockedError(err)) {
        setNotice(formatFirebaseAuthError(err));
      } else {
        setError(formatFirebaseAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'signup') {
        try {
          const user = await signUpWithEmail(email, password, displayName);
          onAuthSuccess?.(user);
          setNotice(
            'Account created! A verification link has been sent to your email so cloud history sync can activate.'
          );
        } catch (fbErr) {
          if (isDomainOrMethodBlockedError(fbErr)) {
            const res = await registerNexoraLocalAccount({
              email: email.trim(),
              password,
              displayName: displayName.trim() || email.split('@')[0] || 'Creator',
            });
            onLocalUserChange?.(res.user);
            onClose();
            return;
          }
          throw fbErr;
        }
      } else {
        try {
          const user = await signInWithEmail(email, password);
          onAuthSuccess?.(user);
          onClose();
        } catch (fbErr) {
          const msg = fbErr instanceof Error ? fbErr.message : String(fbErr);
          if (
            isDomainOrMethodBlockedError(fbErr) ||
            msg.includes('auth/invalid-credential') ||
            msg.includes('auth/user-not-found')
          ) {
            try {
              const res = await loginNexoraLocalAccount({
                email: email.trim(),
                password,
              });
              onLocalUserChange?.(res.user);
              onClose();
              return;
            } catch (localErr) {
              if (isDomainOrMethodBlockedError(fbErr)) {
                throw localErr;
              }
            }
          }
          throw fbErr;
        }
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setError(null);
    try {
      await resendVerificationEmail();
      setNotice('Verification email sent again. Check your inbox and refresh after clicking the link.');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setError(null);
    try {
      if (firebaseUser) {
        await signOutFirebase();
      }
      if (localUser) {
        saveNexoraLocalUser(null);
        onLocalUserChange?.(null);
      }
      onClose();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account Sign In and Sign Up"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0D1321]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {isSignedIn ? 'Your NEXORA Account' : 'Sign In / Create Account'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Sync credits, cloud creation history, and purchases across sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              {notice}
            </div>
          )}

          {isSignedIn ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                  {activeUserName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {activeUserName}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {activeUserEmail}
                  </p>
                </div>
                {firebaseUser ? (
                  firebaseUser.emailVerified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      <CheckCircle2 className="h-4 w-4" />
                      Verified
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      Pending Verify
                    </span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                    <CheckCircle2 className="h-4 w-4" />
                    Active
                  </span>
                )}
              </div>

              {firebaseUser && !firebaseUser.emailVerified && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                  Verify your email address to enable cloud Firestore creation history sync.
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResend}
                    className="ml-2 font-semibold underline hover:no-underline"
                  >
                    Resend email
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4 text-cyan-500" />
                <span>Continue with Google (Instant Verified)</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span>or email &amp; password</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Sign Up</span>
                </button>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {mode === 'signup' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Aryan Kumar"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {busy
                    ? 'Please wait...'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Sign In'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
