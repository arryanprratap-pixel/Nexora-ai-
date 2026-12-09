import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CREDIT_PACKS, formatCredits } from '../utils/creditsConfig';
import {
  fetchAccountStatusFromServer,
  getActiveAccountUid,
  submitPaymentConfirmation,
} from '../utils/apiClient';
import type { PaymentRequestRecord } from '../types/nexora';

interface BuyCreditsModalProps {
  open: boolean;
  onClose: () => void;
  currentCreditTenths: number;
  initialReason?: string | null;
}

export const BuyCreditsModal: React.FC<BuyCreditsModalProps> = ({
  open,
  onClose,
  currentCreditTenths,
  initialReason,
}) => {
  const [selectedPackId, setSelectedPackId] = useState<string>(CREDIT_PACKS[0].id);
  const [step, setStep] = useState<'notice' | 'scanner' | 'submitted'>('notice');
  const [confirmationId, setConfirmationId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentPayments, setRecentPayments] = useState<PaymentRequestRecord[]>([]);

  const selectedPack =
    CREDIT_PACKS.find((p) => p.id === selectedPackId) || CREDIT_PACKS[0];

  useEffect(() => {
    if (!open) return;
    setStep('notice');
    setError(null);
    setConfirmationId('');
    fetchAccountStatusFromServer(getActiveAccountUid())
      .then((res) => setRecentPayments(res.paymentRequests || []))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleSubmitPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitPaymentConfirmation({
        creditsAmount: selectedPack.credits,
        amountInr: selectedPack.priceInr,
        confirmationId: confirmationId.trim(),
      });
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
                Current Balance: {formatCredits(currentCreditTenths)} Credits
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
                App/Game build or upgrade = 5 credits · Chat = 10 credits for 100 chats (0.1/msg) · Editing &amp; Blender = Free.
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
                  Select Credit Package
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {CREDIT_PACKS.map((pack) => {
                    const active = pack.id === selectedPackId;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setSelectedPackId(pack.id)}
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

              <button
                type="button"
                onClick={() => setStep('scanner')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                <QrCode className="h-4 w-4" />
                <span>Proceed to Pay ₹{selectedPack.priceInr} ({selectedPack.credits} Credits)</span>
              </button>
            </div>
          )}

          {step === 'scanner' && (
            <form onSubmit={handleSubmitPaid} className="space-y-4">
              <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Scan QR via PhonePe / GPay / Paytm · Pay ₹{selectedPack.priceInr}
                </p>
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
                  <img
                    src="/assets/aistudio/IMG-20260519-WA0012_b3c82983.jpg"
                    alt="UPI Payment QR Scanner"
                    className="h-56 w-56 object-contain"
                  />
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Selected: {selectedPack.credits} Credits for ₹{selectedPack.priceInr}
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
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Credit will be sent in 24 hours once Admin approves your ₹{selectedPack.priceInr} ({selectedPack.credits} Credits) request.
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
                        {p.creditsAmount} Credits · ₹{p.amountInr}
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
