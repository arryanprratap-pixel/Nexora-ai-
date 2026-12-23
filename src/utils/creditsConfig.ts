import type { GameTargetEngine, ToolId } from '../types/nexora';

/**
 * Credits are stored in integer tenths so fractional chat costs (0.1 credit per chat =
 * 10 credits for 100 chats) never suffer IEEE-754 floating-point drift.
 */
export const STARTER_CREDIT_TENTHS = 150; // 15.0 starter credits
export const CHAT_COST_TENTHS = 1; // 0.1 credit per chat/text AI request -> 10 credits = 100 chats
export const APP_GEN_COST_TENTHS = 50; // 5.0 credits per app/game/website generation or upgrade
export const IMAGE_GEN_COST_TENTHS = 20; // 2.0 credits per AI Image Generator run
export const MUSIC_GEN_COST_TENTHS = 20; // 2.0 credits per AI Music Generator track
export const EBOOK_GEN_COST_TENTHS = 30; // 3.0 credits per Amazon Kindle & Paperback Book generation
export const AI_IMAGE_PRO_COST_TENTHS = 50; // 5.0 credits per AI Image Studio Pro generation
export const VIDEO_BASE_DURATION_SECONDS = 30;
export const VIDEO_GEN_COST_TENTHS = 50; // 5.0 credits per 30s AI video generation (scaled proportionally)

export const MIN_PURCHASE_CREDITS = 10;
export const MAX_PURCHASE_CREDITS = 10000;
export const CREDIT_SLIDER_STEP = 10;

export function clampPurchaseCredits(rawCredits: number): number {
  if (!Number.isFinite(rawCredits)) return MIN_PURCHASE_CREDITS;
  return Math.max(MIN_PURCHASE_CREDITS, Math.min(MAX_PURCHASE_CREDITS, Math.round(rawCredits)));
}

export function calculateCreditsPriceInr(credits: number): number {
  const safeCredits = clampPurchaseCredits(credits);
  return Math.max(2, Number(((safeCredits * 2) / 10).toFixed(2)));
}

export function formatInrAmount(amount: number): string {
  const safe = Math.max(0, Number(amount) || 0);
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(2).replace(/\.?0+$/, '');
}

export interface CreditPack {
  id: string;
  credits: number;
  priceInr: number;
  label: string;
  highlight: string;
}

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 'pack_10',
    credits: 10,
    priceInr: 2,
    label: '10 Credits',
    highlight: '₹2 · 100 Chats, 2 App Gens, or 60s Video (5 Cr / 30s)',
  },
  {
    id: 'pack_25',
    credits: 25,
    priceInr: 5,
    label: '25 Credits',
    highlight: '₹5 · 250 Chats, 5 App Gens, or 150s Video (5 Cr / 30s)',
  },
  {
    id: 'pack_50',
    credits: 50,
    priceInr: 10,
    label: '50 Credits',
    highlight: '₹10 · 500 Chats, 10 App Gens, or 5m Video (5 Cr / 30s)',
  },
  {
    id: 'pack_100',
    credits: 100,
    priceInr: 20,
    label: '100 Credits',
    highlight: '₹20 · 1,000 Chats, 20 App Gens, or 10m Video (5 Cr / 30s)',
  },
];

export const EXEMPT_TOOLS = new Set<ToolId>(['editor', 'prisma3d', 'history', 'admin']);

export function getToolCreditCostTenths(
  tool: ToolId,
  options?: { engine?: GameTargetEngine | 'auto'; durationSeconds?: number; mode?: string }
): number {
  if (EXEMPT_TOOLS.has(tool)) {
    return 0;
  }
  if (tool === 'game') {
    // Blender 3D scripts inside Game Studio are exempt along with Prisma / Blender 3D & Editing Studio
    if (options?.engine === 'blender') {
      return 0;
    }
    return APP_GEN_COST_TENTHS;
  }
  if (tool === 'coding' && (options?.mode === 'Complete Website' || options?.mode === 'Game Script')) {
    return APP_GEN_COST_TENTHS;
  }
  if (tool === 'video') {
    if (options?.mode === 'free_cinema') {
      return 0;
    }
    const rawDuration = options?.durationSeconds;
    const durationSeconds =
      typeof rawDuration === 'number' && Number.isFinite(rawDuration)
        ? Math.max(4, Math.min(600, Math.round(rawDuration)))
        : VIDEO_BASE_DURATION_SECONDS;
    return Math.max(
      1,
      Math.round((durationSeconds * VIDEO_GEN_COST_TENTHS) / VIDEO_BASE_DURATION_SECONDS)
    );
  }
  if (tool === 'image_pro') {
    return AI_IMAGE_PRO_COST_TENTHS;
  }
  if (tool === 'image') {
    return IMAGE_GEN_COST_TENTHS;
  }
  if (tool === 'music') {
    return MUSIC_GEN_COST_TENTHS;
  }
  if (tool === 'ebook') {
    return EBOOK_GEN_COST_TENTHS;
  }
  // Chat + Coding snippets + Homework + Story + YouTube + Translator + Summarizer + TTS + Voice + Brainstorming
  return CHAT_COST_TENTHS;
}

export const UNLIMITED_CREDIT_EMAILS = ['arryanprratap@gmail.com'] as const;

export function isUnlimitedCreditEmail(email?: string | null): boolean {
  if (typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return (UNLIMITED_CREDIT_EMAILS as readonly string[]).includes(normalized);
}

export function formatCredits(creditTenths: number): string {
  const safe = Math.max(0, Math.round(Number(creditTenths) || 0));
  if (safe % 10 === 0) {
    return String(safe / 10);
  }
  return (safe / 10).toFixed(1);
}

export function formatCreditBalanceLabel(
  creditTenths: number,
  isUnlimited?: boolean
): string {
  if (isUnlimited) return 'Unlimited';
  return formatCredits(creditTenths);
}

export function isAccountCurrentlyBanned(
  banUntil: number | null | undefined,
  nowMs = Date.now()
): boolean {
  if (banUntil === -1) return true;
  if (typeof banUntil === 'number' && banUntil > nowMs) return true;
  return false;
}

export function formatBanStatusLabel(
  banUntil: number | null | undefined,
  banReason?: string,
  nowMs = Date.now()
): string {
  if (banUntil === -1) {
    return banReason
      ? `Account permanently suspended (${banReason}).`
      : 'Account permanently suspended by Admin.';
  }
  if (typeof banUntil === 'number' && banUntil > nowMs) {
    const formatted = new Date(banUntil).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    return banReason
      ? `Account suspended until ${formatted} (${banReason}).`
      : `Account suspended until ${formatted}.`;
  }
  return '';
}
