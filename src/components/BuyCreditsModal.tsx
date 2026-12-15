import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  calculateCreditsPriceInr,
  clampPurchaseCredits,
  CREDIT_PACKS,
  CREDIT_SLIDER_STEP,
  formatCredits,
  formatInrAmount,
  MAX_PURCHASE_CREDITS,
  MIN_PURCHASE_CREDITS,
} from '../utils/creditsConfig';
import type { User } from 'firebase/auth';
import {
  createPaymentRequestInFirestore,
  loadMyPaymentRequestsFromFirestore,
} from '../firebase';
import {
  fetchAccountStatusFromServer,
  getActiveAccountUid,
  submitPaymentConfirmation,
} from '../utils/apiClient';
import { mergeAdminPaymentRequests } from '../utils/adminSync';
import type { PaymentRequestRecord } from '../types/nexora';

interface BuyCreditsModalProps {
  open: boolean;
  onClose: () => void;
  currentCreditTenths: number;
  isUnlimited?: boolean;
  initialReason?: string | null;
  firebaseUser?: User | null;
}

export const BuyCreditsModal: React.FC<BuyCreditsModalProps> = ({
  open,
  onClose,
  currentCreditTenths,
  isUnlimited = false,
  initialReason,
  firebaseUser = null,
}) => {
  const [selectedCredits, setSelectedCredits] = useState<number>(CREDIT_PACKS[0].credits);
  const [creditsInputText, setCreditsInputText] = useState<string>(
    String(CREDIT_PACKS[0].credits)
  );
  const [step, setStep] = useState<'notice' | 'scanner' | 'submitted'>('notice');
  const [confirmationId, setConfirmationId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentPayments, setRecentPayments] = useState<PaymentRequestRecord[]>([]);

  const clampedCredits = clampPurchaseCredits(selectedCredits);
  const calculatedInr = calculateCreditsPriceInr(clampedCredits);
  const priceLabel = formatInrAmount(calculatedInr);

  useEffect(() => {
    if (!open) return;
    setStep('notice');
    setError(null);
    setConfirmationId('');
    setSelectedCredits(CREDIT_PACKS[0].credits);
    setCreditsInputText(String(CREDIT_PACKS[0].credits));
    Promise.all([
      fetchAccountStatusFromServer(getActiveAccountUid()).then((r) => r.paymentRequests || []).catch(() => []),
      loadMyPaymentRequestsFromFirestore(firebaseUser).catch(() => []),
    ])
      .then(([serverReqs, cloudReqs]) => {
        setRecentPayments(mergeAdminPaymentRequests(serverReqs, cloudReqs));
      })
      .catch(() => {});
  }, [open, firebaseUser]);

  if (!open) return null;

  const updateCreditsSelection = (nextRaw: number) => {
    const clamped = clampPurchaseCredits(nextRaw);
    setSelectedCredits(clamped);
    setCreditsInputText(String(clamped));
  };

  const handleManualInputChange = (rawVal: string) => {
    setCreditsInputText(rawVal);
    if (!rawVal.trim()) return;
    const parsed = Number(rawVal);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(1, Math.min(MAX_PURCHASE_CREDITS, Math.round(parsed)));
      setSelectedCredits(clamped);
    }
  };

  const handleManualInputBlur = () => {
    const parsed = Number(creditsInputText);
    const clamped = clampPurchaseCredits(
      Number.isFinite(parsed) && creditsInputText.trim() !== '' ? parsed : MIN_PURCHASE_CREDITS
    );
    setSelectedCredits(clamped);
    setCreditsInputText(String(clamped));
  };

  const handleProceedToScanner = () => {
    const parsed = Number(creditsInputText);
    const finalCredits = clampPurchaseCredits(
      Number.isFinite(parsed) && creditsInputText.trim() !== '' ? parsed : selectedCredits
    );
    setSelectedCredits(finalCredits);
    setCreditsInputText(String(finalCredits));
    setError(null);
    setStep('scanner');
  };

  const handleSubmitPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitPaymentConfirmation({
        creditsAmount: clampedCredits,
        amountInr: calculatedInr,
        confirmationId: confirmationId.trim(),
      });
      if (firebaseUser?.emailVerified) {
        await createPaymentRequestInFirestore(firebaseUser, res.request).catch(() => {});
      }
      setRecentPayments((prev) => [res.request, ...prev]);
      setStep('submitted');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not send payment confirmation.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Purchase NEXORA Credits"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0D1321]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Purchase Credits · 10 Credits = ₹2
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Current Balance:{' '}
                {isUnlimited
                  ? 'Unlimited Credits (Owner Privilege)'
                  : `${formatCredits(currentCreditTenths)} Credits`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close purchase modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {isUnlimited && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              Unlimited Owner Credits active — every AI model, chat, image, video, and 3D build runs with zero credit deduction.
            </div>
          )}

          {initialReason && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              {initialReason}
            </div>
          )}

          {/* Mandatory 24-Hour Delivery Notice Popup Banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-3 text-xs text-cyan-900 dark:text-cyan-200">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
            <div>
              <p className="font-semibold">Credit will be sent in 24 hours</p>
              <p className="mt-0.5 text-[11px] opacity-90">
                App / Full Site = 5 cr/gen · AI Image Pro = 5 cr/gen · Image = 2 cr/gen · Video = 15 cr / 30s · Chat = 10 cr / 100 msgs · Editing &amp; Blender = Free.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {step === 'notice' && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Quick Credit Packages
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {CREDIT_PACKS.map((pack) => {
                    const active = clampedCredits === pack.credits;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => updateCreditsSelection(pack.credits)}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-indigo-500 bg-indigo-500/10 dark:border-cyan-400 dark:bg-cyan-500/10'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                            {pack.label}
                          </span>
                          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            ₹{pack.priceInr}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {pack.highlight}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Credit Slider ("scroll side button") + Manual Numeric Input */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="custom-credits-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Custom Credits ({MIN_PURCHASE_CREDITS} – {MAX_PURCHASE_CREDITS.toLocaleString()} Max)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateCreditsSelection(MAX_PURCHASE_CREDITS)}
                      className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-300"
                    >
                      Max ({MAX_PURCHASE_CREDITS.toLocaleString()})
                    </button>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      ₹{priceLabel}
                    </span>
                  </div>
                </div>

                {/* Side Decrement/Increment Buttons + Direct Manual Type Input */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease credits"
                    disabled={clampedCredits <= MIN_PURCHASE_CREDITS}
                    onClick={() => updateCreditsSelection(clampedCredits - CREDIT_SLIDER_STEP)}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Minus className="h-4 w-4" />
                  </button>

                  <div className="relative flex-1">
                    <input
                      id="custom-credits-input"
                      aria-label="Custom credit amount"
                      type="number"
                      inputMode="numeric"
                      min={MIN_PURCHASE_CREDITS}
                      max={MAX_PURCHASE_CREDITS}
                      step={1}
                      value={creditsInputText}
                      onChange={(e) => handleManualInputChange(e.target.value)}
                      onBlur={handleManualInputBlur}
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 pr-20 text-center font-display text-base font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white tabular-nums"
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium text-slate-400">
                      Credits
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="Increase credits"
                    disabled={clampedCredits >= MAX_PURCHASE_CREDITS}
                    onClick={() => updateCreditsSelection(clampedCredits + CREDIT_SLIDER_STEP)}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Horizontal Credit Scroll Slider */}
                <div className="space-y-1.5 pt-1">
                  <input
                    id="custom-credits-slider"
                    aria-label="Credit slider"
                    type="range"
                    min={MIN_PURCHASE_CREDITS}
                    max={MAX_PURCHASE_CREDITS}
                    step={CREDIT_SLIDER_STEP}
                    value={clampedCredits}
                    onChange={(e) => updateCreditsSelection(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer accent-indigo-600 dark:accent-cyan-400"
                  />
                  <div className="flex items-center justify-between text-[10px] font-medium text-slate-400 tabular-nums">
                    <span>10</span>
                    <span>2,500</span>
                    <span>5,000</span>
                    <span>7,500</span>
                    <span>10,000 Max</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {clampedCredits.toLocaleString()} Credits = ₹{priceLabel} ·{' '}
                  {(clampedCredits * 10).toLocaleString()} Chats or{' '}
                  {Math.floor(clampedCredits / 5).toLocaleString()} App / Pro Image Gens (5 Cr/gen)
                </p>
              </div>

              <button
                type="button"
                onClick={handleProceedToScanner}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                <QrCode className="h-4 w-4" />
                <span>
                  Proceed to Pay ₹{priceLabel} ({clampedCredits.toLocaleString()} Credits)
                </span>
              </button>
            </div>
          )}

          {step === 'scanner' && (
            <form onSubmit={handleSubmitPaid} className="space-y-4">
              <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Scan QR via PhonePe / GPay / Paytm · Pay ₹{priceLabel}
                </p>
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
                  <img
                    src="/assets/aistudio/IMG-20260519-WA0012_b3c82983.jpg"
                    alt="UPI Payment QR Scanner"
                    className="h-56 w-56 object-contain"
                  />
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Selected: {clampedCredits.toLocaleString()} Credits for ₹{priceLabel}
                </p>
              </div>

              <div>
                <label
                  htmlFor="payment-confirmation-id"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Confirmation ID of Payment (Optional)
                </label>
                <input
                  id="payment-confirmation-id"
                  type="text"
                  value={confirmationId}
                  onChange={(e) => setConfirmationId(e.target.value)}
                  placeholder="Enter UTR / Transaction ID (optional)"
                  maxLength={120}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('notice')}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{submitting ? 'Sending to Admin...' : 'Paid'}</span>
                </button>
              </div>
            </form>
          )}

          {step === 'submitted' && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Payment Confirmation Sent to Admin
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  Credit will be sent in 24 hours once Admin approves your ₹{priceLabel} ({clampedCredits.toLocaleString()} Credits) request.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
              >
                Done
              </button>
            </div>
          )}

          {recentPayments.length > 0 && (
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                Your Recent Payment Requests
              </p>
              <div className="space-y-1.5">
                {recentPayments.slice(0, 4).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                        {p.creditsAmount.toLocaleString()} Credits · ₹{formatInrAmount(p.amountInr)}
                      </span>
                      {p.confirmationId && (
                        <span className="ml-2 font-mono text-[11px] text-slate-500">
                          ID: {p.confirmationId}
                        </span>
                      )}
                    </div>
                    <span
                      className={`shrink-0 font-semibold capitalize ${
                        p.status === 'approved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : p.status === 'rejected'
                            ? 'text-red-500'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
