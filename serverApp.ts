import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildGithubPagesUrl,
  buildShowcaseIndexHtml,
  extractMultiFileProject,
  getEngineSpec,
  getModelSpec,
  inferAutoGameCamera,
  inferVideoFormatFromText,
  sanitizeDeployFilePath,
  sanitizeGithubRepoName,
} from './src/utils/nexoraLogic.ts';
import {
  assembleModularFilesToHtml,
  ensureModularProjectFiles,
} from './src/utils/projectFileTree.ts';
import { isIncrementalTweakPrompt, parseUniversalPrompt, synthesizeUniversalProject } from './src/utils/universalProjectEngine.ts';
import { synthesizeCompleteThreeJsProject } from './src/utils/synthesizeThreeJsGame.ts';
import {
  BLENDSWAP_DAILY_LIMIT,
  BlendSwapDailyQuotaTracker,
  filterFreeBlendSwapAssets,
  filterFreeSketchfabModels,
  isAllowedAssetDownloadUrl,
  isValidAssetUid,
  sanitizeSearchQuery,
  scoreSketchfabCandidateForSlot,
  type AssetSlotKey,
  type FreeAssetItem,
} from './src/utils/assetLibraryLogic.ts';
import { registerCreditAndAdminRoutes } from './serverLedger.ts';
import { generateNexoraChatReply } from './src/utils/nexoraChatbot.ts';
import {
  extendLocalVideoStoryboard,
  synthesizeLocalVideoStoryboard,
} from './src/utils/localVideoDirector.ts';
import {
  composeMusicBlueprint,
  MUSIC_GENRES,
  MUSIC_MOODS,
  sanitizeMusicBlueprint,
} from './src/utils/musicDirector.ts';
import {
  BOOK_GENRES,
  sanitizeGeneratedBookProject,
  synthesizeLocalBookManuscript,
} from './src/utils/ebookBuilder.ts';
import type {
  AiProviderId,
  AppLanguage,
  BookCoverTheme,
  BookFormatMode,
  BookGenre,
  GameCameraView,
  GameTargetEngine,
  MusicGenre,
  MusicMood,
  PaperbackPaperType,
  PaperbackTrimSize,
  StudioCreationMode,
  StudioScriptFile,
  UniversalProjectState,
  VideoAspectRatio,
  VideoDirectSource,
  VideoFormatType,
  VideoVisualStyle,
} from './src/types/nexora.ts';

const TEXT_MODEL = 'gemini-4-hydrogen';
const FREE_SCRIPT_MODEL = 'gemini-3.5-flash-lite';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 403;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorInfo(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: number; message?: string };
  let status =
    typeof anyErr?.status === 'number'
      ? anyErr.status
      : typeof anyErr?.code === 'number' && anyErr.code >= 400 && anyErr.code < 600
        ? anyErr.code
        : 500;
  let message = (anyErr?.message || 'An unexpected server error occurred.').trim();

  for (let i = 0; i < 3; i++) {
    if (message.startsWith('{')) {
      try {
        const parsed = JSON.parse(message) as {
          error?: { message?: string; code?: number };
          message?: string;
        };
        if (typeof parsed?.error?.code === 'number') {
          status = parsed.error.code;
        }
        const inner = parsed?.error?.message || parsed?.message;
        if (typeof inner === 'string' && inner.trim()) {
          message = inner.trim();
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }

  return { status, message };
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2, delayMs = 1100): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const { status, message } = extractErrorInfo(err);
    if (
      retries > 0 &&
      (status === 429 || status >= 500 || message.includes('UNAVAILABLE') || message.includes('high demand'))
    ) {
      await new Promise((r) => setTimeout(r, delayMs));
      return withRetry(fn, retries - 1, delayMs * 1.8);
    }
    throw err;
  }
}

async function generateContentWithFallback<T>(
  runner: (modelName: string) => Promise<T>,
  preferredModel: string = TEXT_MODEL
): Promise<T> {
  const candidates =
    preferredModel === 'gemini-3.1-flash-lite'
      ? ['gemini-3.1-flash-lite', TEXT_MODEL]
      : [preferredModel, 'gemini-3.1-flash-lite'];

  let lastErr: unknown;
  for (const modelName of candidates) {
    try {
      return await withRetry(() => runner(modelName), 1);
    } catch (err) {
      lastErr = err;
      const { status } = extractErrorInfo(err);
      if (status === 401 || status === 403) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export const app = express();
const jsonParser = express.json({ limit: '25mb' });
app.use((req, res, next) => {
  if (Buffer.isBuffer(req.body)) {
    try {
      const txt = req.body.toString('utf8').trim();
      req.body = txt ? JSON.parse(txt) : {};
    } catch {
      req.body = {};
    }
    next();
    return;
  }
  if (typeof req.body === 'string') {
    try {
      const txt = req.body.trim();
      req.body = txt ? JSON.parse(txt) : {};
    } catch {
      req.body = {};
    }
    next();
    return;
  }
  if (req.body !== undefined && typeof req.body === 'object') {
    next();
    return;
  }
  if (req.readableEnded) {
    req.body = {};
    next();
    return;
  }
  jsonParser(req, res, next);
});

app.get('/api/health', (_req, res) => {
  const hasKey = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  res.json({ ok: true, model: TEXT_MODEL, configured: hasKey });
});

function isEnvConfigured(name: string, placeholder?: string): boolean {
  const val = (process.env[name] || '').trim();
  return Boolean(val && val !== placeholder);
}

function sanitizeCustomInstructions(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n/g, '\n').trim().slice(0, 1500);
}

function appendCustomInstructions(baseInstruction: string, rawCustom?: unknown): string {
  const clean = sanitizeCustomInstructions(rawCustom);
  if (!clean) return baseInstruction;
  if (baseInstruction.includes('USER CUSTOM INSTRUCTIONS')) return baseInstruction;
  return `${baseInstruction}\n\nUSER CUSTOM INSTRUCTIONS (follow consistently alongside core quality and language standards):\n${clean}`;
}

interface ModelExecutionProfile {
  modelId: string;
  provider: AiProviderId;
  label: string;
  thinkingLevel: ThinkingLevel;
  geminiCandidates: string[];
  systemDirective: string;
  openRouterModel?: string;
}

function resolveModelExecutionProfile(
  rawProvider?: string,
  rawModelId?: string
): ModelExecutionProfile {
  const spec = getModelSpec(rawModelId);
  const effectiveProvider =
    rawProvider && rawProvider !== 'auto'
      ? (rawProvider as AiProviderId)
      : spec.provider;
  const id = spec.id;

  const fastModels = new Set([
    'muranyi-fast',
    'gemini-3.1-flash-lite',
    'gpt-4o-mini',
    'claude-3-5-haiku-latest',
  ]);
  const deepReasoningModels = new Set([
    'atomos-flagship',
    'fable-5',
    'deepseek-reasoner',
  ]);

  const isFast = fastModels.has(id);
  const isDeep = deepReasoningModels.has(id);

  const directiveMap: Record<string, string> = {
    'atomos-flagship':
      'Model Profile — Atomos (Tesana Flagship): Deliver flagship-depth architectural precision, cohesive system design, crisp engineering trade-offs, and thorough multi-step accuracy.',
    'muranyi-3.2':
      'Model Profile — Muranyi 3.2 (Balanced Game Generation): Prioritize balanced 60 FPS gameplay loops, tactile physics, responsive controls, cohesive procedural visuals, and complete playable structure.',
    'muranyi-fast':
      'Model Profile — Muranyi Fast (Fast Edits): Apply clean, surgical, low-latency edits and preserve existing working logic while executing the exact requested modification concisely.',
    'gpt-4o':
      'Model Profile — GPT-4o (Language/Code Generation): Deliver crisp, well-structured language and production code with clear modular boundaries and complete working logic.',
    'gpt-5-mini':
      'Model Profile — GPT-5 Mini (Language/Code Generation): Deliver concise, accurate STEM, scripting, and full-stack code generation.',
    'claude-sonnet-4-20250514':
      'Model Profile — Claude Sonnet 4 (AI Coding): Prioritize disciplined software craftsmanship, clean separation of concerns, strict type/syntax safety, and zero stub implementations.',
    'claude-3-5-haiku-latest':
      'Model Profile — Claude 3.5 Haiku (Fast AI Coding): Deliver rapid, clean code edits and clear developer explanations.',
    'kimi-k2':
      'Model Profile — Kimi (Long-Context Synthesis): Maintain holistic cross-file consistency across long specifications, schemas, and multi-module codebases.',
    'fable-5':
      'Model Profile — Fable 5 (AI Reasoning): Perform rigorous, step-by-step causal technical decomposition, verify edge cases before outputting, and deliver logically airtight solutions.',
    'meta-ai':
      'Model Profile — Meta AI (Llama 3.3): Build ultra-realistic, fluid 3D worlds, dynamic games, and sleek interactive experiences with vivid atmosphere.',
    'google-vids':
      'Model Profile — Google Vids AI: Build widescreen interactive presentation decks, animated KPI slideshows, and executive visual storytelling web apps.',
    'zsky-ai':
      'Model Profile — ZSky AI: Build modern high-craft motion web apps, 3D showcases, and full-featured interactive SaaS studios with crisp responsiveness.',
  };

  const openRouterMap: Record<string, string> = {
    'gpt-4o': 'openai/gpt-4o',
    'gpt-4o-mini': 'openai/gpt-4o-mini',
    'gpt-5-mini': 'openai/gpt-5-mini',
    'claude-sonnet-4-20250514': 'anthropic/claude-sonnet-4',
    'claude-3-5-haiku-latest': 'anthropic/claude-3.5-haiku',
    'kimi-k2': 'moonshotai/kimi-k2',
    'deepseek-chat': 'deepseek/deepseek-chat',
    'deepseek-reasoner': 'deepseek/deepseek-r1',
    'meta-ai': 'meta-llama/llama-3.3-70b-instruct',
    'zsky-ai': 'qwen/qwen-2.5-72b-instruct',
  };

  return {
    modelId: id,
    provider: effectiveProvider,
    label: spec.label,
    thinkingLevel: isFast
      ? ThinkingLevel.LOW
      : isDeep
        ? ThinkingLevel.HIGH
        : ThinkingLevel.MEDIUM,
    geminiCandidates: isFast
      ? ['gemini-3.1-flash-lite', TEXT_MODEL]
      : [TEXT_MODEL, 'gemini-3.1-flash-lite'],
    systemDirective: directiveMap[id] || '',
    openRouterModel:
      effectiveProvider === 'openrouter' ? openRouterMap[id] || id : openRouterMap[id],
  };
}

function getNativeEndpointConfig(profile: ModelExecutionProfile): {
  kind: 'openai-compat' | 'anthropic';
  url: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
} | null {
  if (profile.provider === 'tesana') {
    const key = (process.env.TESANA_API_KEY || '').trim();
    const baseUrl = (process.env.TESANA_BASE_URL || '').trim().replace(/\/+$/, '');
    if (key && baseUrl) {
      return {
        kind: 'openai-compat',
        url: `${baseUrl}/chat/completions`,
        apiKey: key,
        model: profile.modelId,
      };
    }
  }
  if (profile.provider === 'muranyi') {
    const key = (process.env.MURANYI_API_KEY || '').trim();
    const baseUrl = (process.env.MURANYI_BASE_URL || '').trim().replace(/\/+$/, '');
    if (key && baseUrl) {
      return {
        kind: 'openai-compat',
        url: `${baseUrl}/chat/completions`,
        apiKey: key,
        model: profile.modelId,
      };
    }
  }
  if (profile.provider === 'moonshot') {
    const key = (process.env.MOONSHOT_API_KEY || '').trim();
    if (key) {
      return {
        kind: 'openai-compat',
        url: 'https://api.moonshot.ai/v1/chat/completions',
        apiKey: key,
        model: 'kimi-k2-0711-preview',
      };
    }
  }
  if (profile.provider === 'fable') {
    const key = (process.env.FABLE_API_KEY || '').trim();
    const baseUrl = (process.env.FABLE_BASE_URL || '').trim().replace(/\/+$/, '');
    if (key && baseUrl) {
      return {
        kind: 'openai-compat',
        url: `${baseUrl}/chat/completions`,
        apiKey: key,
        model: profile.modelId,
      };
    }
  }
  if (profile.provider === 'openai') {
    const key = (process.env.OPENAI_API_KEY || '').trim();
    if (key) {
      const deprecatedOpenAiMap: Record<string, string> = {
        'o3-mini': 'gpt-5-mini',
        'o4-mini': 'gpt-5-mini',
      };
      return {
        kind: 'openai-compat',
        url: 'https://api.openai.com/v1/chat/completions',
        apiKey: key,
        model: deprecatedOpenAiMap[profile.modelId] || profile.modelId || 'gpt-4o',
      };
    }
  }
  if (profile.provider === 'anthropic') {
    const key = (process.env.ANTHROPIC_API_KEY || '').trim();
    if (key) {
      return {
        kind: 'anthropic',
        url: 'https://api.anthropic.com/v1/messages',
        apiKey: key,
        model: profile.modelId || 'claude-sonnet-4-20250514',
      };
    }
  }
  if (profile.provider === 'deepseek') {
    const key = (process.env.DEEPSEEK_API_KEY || '').trim();
    if (key) {
      return {
        kind: 'openai-compat',
        url: 'https://api.deepseek.com/chat/completions',
        apiKey: key,
        model: profile.modelId || 'deepseek-chat',
      };
    }
  }
  if (profile.provider === 'openrouter') {
    const key = (process.env.OPENROUTER_API_KEY || '').trim();
    if (key) {
      return {
        kind: 'openai-compat',
        url: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey: key,
        model: profile.openRouterModel || profile.modelId || 'meta-llama/llama-3.3-70b-instruct',
        extraHeaders: { 'X-Title': 'NEXORA AI' },
      };
    }
  }
  return null;
}

// --- Luma Labs Dream Machine & Photon Unified Engine Helpers (server-side only) ---
function getLumaApiKey(): string {
  const key = (process.env.LUMAAI_API_KEY || process.env.LUMA_API_KEY || '').trim();
  if (!key || key === 'MY_LUMA_API_KEY') return '';
  return key;
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.startsWith('[')
  ) {
    return false;
  }
  // Reject dotted-quad private/loopback/link-local IPv4 ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return false;
    }
  }
  return true;
}

const LUMA_ALLOWED_IMAGE_RATIOS = new Set([
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '21:9',
  '9:21',
]);

function normalizeLumaImageRatio(ratio?: string): string {
  const clean = (ratio || '16:9').trim();
  return LUMA_ALLOWED_IMAGE_RATIOS.has(clean) ? clean : '16:9';
}

function mapCameraOverrideToLumaConcept(cameraOverride?: string): string | null {
  const key = (cameraOverride || '').trim().toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_');
  const conceptMap: Record<string, string> = {
    dolly_zoom: 'dolly_zoom',
    push_in: 'push_in',
    pull_out: 'pull_out',
    pan_left: 'pan_left',
    pan_right: 'pan_right',
    orbit_left: 'orbit_left',
    orbit_right: 'orbit_right',
    tilt_up: 'tilt_up',
    tilt_down: 'tilt_down',
    crane_up: 'crane_up',
    crane_down: 'crane_down',
    aerial_drone: 'aerial_drone',
    handheld: 'handheld',
    static: 'static',
  };
  return conceptMap[key] || null;
}

async function generateLumaPhotonImage(params: {
  prompt: string;
  aspectRatio?: string;
  model?: 'photon-1' | 'photon-flash-1';
  imageRefUrl?: string;
  imageRefWeight?: number;
  timeoutMs?: number;
}): Promise<{
  imageUrl: string;
  remoteUrl: string;
  model: string;
  generationId: string;
} | null> {
  const lumaKey = getLumaApiKey();
  if (!lumaKey) return null;

  const cleanPrompt = (params.prompt || '').replace(/\r\n/g, ' ').trim().slice(0, 1200);
  if (!cleanPrompt) return null;

  const lumaModel = params.model === 'photon-flash-1' ? 'photon-flash-1' : 'photon-1';
  const body: Record<string, unknown> = {
    prompt: cleanPrompt,
    model: lumaModel,
    aspect_ratio: normalizeLumaImageRatio(params.aspectRatio),
  };

  if (params.imageRefUrl && isSafeExternalHttpsUrl(params.imageRefUrl)) {
    const rawW = Number(params.imageRefWeight);
    const weight = Number.isFinite(rawW) ? Math.min(1, Math.max(0.1, rawW)) : 0.85;
    body.image_ref = [{ url: params.imageRefUrl.trim(), weight }];
  }

  const createRes = await fetch('https://api.lumalabs.ai/dream-machine/v1/generations/image', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${lumaKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  if (createRes.status === 401 || createRes.status === 402 || createRes.status === 403 || createRes.status === 429) {
    const err = new Error(`Luma Photon auth/quota error (HTTP ${createRes.status})`);
    (err as { status?: number }).status = createRes.status;
    throw err;
  }
  if (!createRes.ok) {
    return null;
  }

  const created = (await createRes.json().catch(() => ({}))) as {
    id?: string;
    state?: string;
    assets?: { image?: string };
  };

  let remoteUrl =
    created.state === 'completed' && created.assets?.image && isSafeExternalHttpsUrl(created.assets.image)
      ? created.assets.image
      : '';
  const generationId = typeof created.id === 'string' ? created.id : '';
  if (!remoteUrl && !generationId) return null;

  const maxWaitMs = Math.min(Math.max(params.timeoutMs ?? 45000, 12000), 90000);
  const startedAt = Date.now();
  while (!remoteUrl && Date.now() - startedAt < maxWaitMs) {
    await new Promise((r) => setTimeout(r, 1800));
    const pollRes = await fetch(
      `https://api.lumalabs.ai/dream-machine/v1/generations/${encodeURIComponent(generationId)}`,
      {
        headers: {
          Authorization: `Bearer ${lumaKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!pollRes.ok) {
      if (pollRes.status === 401 || pollRes.status === 403 || pollRes.status === 429) {
        const err = new Error(`Luma Photon poll error (HTTP ${pollRes.status})`);
        (err as { status?: number }).status = pollRes.status;
        throw err;
      }
      continue;
    }
    const pollJson = (await pollRes.json().catch(() => ({}))) as {
      state?: string;
      assets?: { image?: string };
    };
    if (pollJson.state === 'completed' && pollJson.assets?.image && isSafeExternalHttpsUrl(pollJson.assets.image)) {
      remoteUrl = pollJson.assets.image;
      break;
    }
    if (pollJson.state === 'failed') {
      return null;
    }
  }

  if (!remoteUrl) return null;

  // Relay CDN image as base64 data URL (<10MB) so Canvas, PDF, and EPUB exports stay CORS-clean
  let finalImageUrl = remoteUrl;
  try {
    const imgRes = await fetch(remoteUrl, { signal: AbortSignal.timeout(15000) });
    if (imgRes.ok) {
      const ctype = (imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
      const len = Number(imgRes.headers.get('content-length') || '0');
      if (ctype.startsWith('image/') && (!len || len < 10 * 1024 * 1024)) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        if (buf.length >= 1024 && buf.length < 10 * 1024 * 1024) {
          finalImageUrl = `data:${ctype};base64,${buf.toString('base64')}`;
        }
      }
    }
  } catch {
    // Keep validated remote HTTPS URL
  }

  return {
    imageUrl: finalImageUrl,
    remoteUrl,
    model: lumaModel,
    generationId,
  };
}

app.get('/api/luma/status', (_req, res) => {
  const configured = Boolean(getLumaApiKey());
  res.json({
    configured,
    envVar: 'LUMAAI_API_KEY',
    alternateEnvVar: 'LUMA_API_KEY',
    videoModels: ['ray-2', 'ray-flash-2'],
    imageModels: ['photon-1', 'photon-flash-1'],
    connectedTools: [
      'Video Studio (Ray-2 & Ray-Flash-2 MP4 + Extend)',
      'Video Keyframes (Photon-Flash-1)',
      'AI Image Studio Pro (Photon-1)',
      'Pixel Image AI (Photon-1)',
      'Kindle & Book Studio Covers (Photon-1)',
    ],
  });
});

app.post('/api/luma/image', async (req, res) => {
  try {
    if (!getLumaApiKey()) {
      res.status(503).json({
        error:
          'Luma Labs Photon requires LUMAAI_API_KEY (or LUMA_API_KEY) in Settings > Secrets. Add your Luma API key to enable Photon image generation.',
      });
      return;
    }

    const {
      prompt = '',
      aspectRatio = '16:9',
      model = 'photon-1',
      imageRefUrl = '',
      imageRefWeight = 0.85,
    } = req.body as {
      prompt?: string;
      aspectRatio?: string;
      model?: 'photon-1' | 'photon-flash-1';
      imageRefUrl?: string;
      imageRefWeight?: number;
    };

    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Prompt is required for Luma Photon image generation.' });
      return;
    }

    if (imageRefUrl && !isSafeExternalHttpsUrl(imageRefUrl)) {
      res.status(400).json({ error: 'Reference image URL must be a valid public HTTPS URL.' });
      return;
    }

    const hit = await generateLumaPhotonImage({
      prompt: cleanPrompt,
      aspectRatio,
      model: model === 'photon-flash-1' ? 'photon-flash-1' : 'photon-1',
      imageRefUrl: imageRefUrl || undefined,
      imageRefWeight,
      timeoutMs: 60000,
    });

    if (!hit) {
      res.status(502).json({ error: 'Luma Photon did not return an image. Please retry.' });
      return;
    }

    res.json({
      imageUrl: hit.imageUrl,
      model: hit.model,
      aspectRatio: normalizeLumaImageRatio(aspectRatio),
      generationId: hit.generationId,
      providerLabel: hit.model === 'photon-flash-1' ? 'Luma Labs Photon Flash' : 'Luma Labs Photon',
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 502).json({ error: info.message });
  }
});

// --- Direct Open-Source Video Model Proxy (LTX-2.5 / Wan 2.2 via Gradio / HF Spaces) ---
function normalizeHfSpaceBaseUrl(rawInput: string): { baseUrl: string; label: string } | null {
  const input = (rawInput || '').trim();
  if (!input) return null;

  // Format 1: owner/space-name slug
  const slugMatch = input.match(/^([a-zA-Z0-9][a-zA-Z0-9._-]{0,63})\/([a-zA-Z0-9][a-zA-Z0-9._-]{0,95})$/);
  if (slugMatch) {
    const subdomain = `${slugMatch[1]}-${slugMatch[2]}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    return {
      baseUrl: `https://${subdomain}.hf.space`,
      label: `${slugMatch[1]}/${slugMatch[2]}`,
    };
  }

  // Format 2: https://huggingface.co/spaces/owner/space-name
  const hfPageMatch = input.match(/^https:\/\/(?:www\.)?huggingface\.co\/spaces\/([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)/i);
  if (hfPageMatch) {
    const owner = hfPageMatch[1];
    const space = hfPageMatch[2];
    const subdomain = `${owner}-${space}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    return {
      baseUrl: `https://${subdomain}.hf.space`,
      label: `${owner}/${space}`,
    };
  }

  // Format 3: direct https://*.hf.space URL
  if (!isSafeExternalHttpsUrl(input)) return null;
  try {
    const parsed = new URL(input);
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith('.hf.space')) {
      return null;
    }
    return {
      baseUrl: `https://${host}`,
      label: host.replace(/\.hf\.space$/, ''),
    };
  } catch {
    return null;
  }
}

interface GradioEndpointParam {
  label?: string;
  parameter_name?: string;
  parameter_has_default?: boolean;
  parameter_default?: unknown;
  type?: { type?: string };
  python_type?: { type?: string };
  component?: string;
}

interface GradioApiInfo {
  named_endpoints?: Record<string, { parameters?: GradioEndpointParam[] }>;
}

function buildGradioPayloadFromSchema(
  info: GradioApiInfo | null,
  params: {
    prompt: string;
    negativePrompt: string;
    width: number;
    height: number;
    durationSeconds: number;
    seed: number;
    spaceLabel?: string;
  }
): { apiName: string; data: unknown[] } {
  const endpoints = info?.named_endpoints || {};
  const names = Object.keys(endpoints);

  const preferredOrder = [
    '/text_to_video',
    '/t2v',
    '/generate_video',
    '/generate',
    '/predict',
    '/infer',
    '/run',
  ];
  const chosen =
    preferredOrder.find((n) => names.includes(n)) ||
    names.find((n) => /video|gen|t2v|predict|infer/i.test(n) && !/enhance|refine|lora|clear|reset/i.test(n)) ||
    names[0] ||
    '/predict';

  const epParams = endpoints[chosen]?.parameters;
  if (!Array.isArray(epParams) || epParams.length === 0) {
    return {
      apiName: chosen.replace(/^\//, ''),
      data: [params.prompt],
    };
  }

  const isWanSpace = /wan/i.test(params.spaceLabel || '');
  // Detect Space FPS from schema default so frame count matches requested seconds accurately
  let detectedFps = isWanSpace ? 16 : 24;
  for (const p of epParams) {
    const lbl = `${p.parameter_name || ''} ${p.label || ''}`.toLowerCase();
    if (/\bfps\b|frame_?rate/.test(lbl) && p.parameter_has_default && Number(p.parameter_default) >= 8) {
      detectedFps = Math.min(60, Math.max(8, Number(p.parameter_default)));
      break;
    }
  }
  const rawFrames = Math.round(params.durationSeconds * detectedFps);
  const stride = isWanSpace ? 4 : 8;
  const maxFrames = isWanSpace ? 161 : 257;
  const computedFrames = Math.min(maxFrames, Math.max(49, Math.round(rawFrames / stride) * stride + 1));

  let promptPlaced = false;
  const data = epParams.map((p) => {
    const label = `${p.parameter_name || ''} ${p.label || ''}`.toLowerCase();
    const comp = (p.component || '').toLowerCase();
    const pType = (p.type?.type || p.python_type?.type || '').toLowerCase();

    // Always override prompt, negative prompt, duration, frame count, dimensions, and seed
    // so Spaces with tiny defaults (e.g., 2s / 33 frames) honor the user's requested clip length.
    if (/neg/i.test(label)) {
      return params.negativePrompt;
    }
    if (!promptPlaced && (label.includes('prompt') || comp === 'textbox' || pType === 'string' || pType === 'str')) {
      promptPlaced = true;
      return params.prompt;
    }
    if (/duration|second|clip_?length|video_?length/i.test(label)) {
      return params.durationSeconds;
    }
    if (/(num_?frames|frame_?count|\bframes\b|total_?frames)/i.test(label) && !/frame_?rate/i.test(label)) {
      return computedFrames;
    }
    if (/\bwidth\b/i.test(label)) return params.width;
    if (/\bheight\b/i.test(label)) return params.height;
    if (/random.*seed|randomize/i.test(label)) return true;
    if (/\bseed\b/i.test(label)) return params.seed;

    // For all other knobs (scheduler, audio toggle, lora, fps, etc.) keep the Space's default
    if (p.parameter_has_default && p.parameter_default !== undefined) {
      return p.parameter_default;
    }
    if (/\bfps\b|frame_?rate/i.test(label)) return detectedFps;
    if (/step/i.test(label)) return 24;
    if (/guidance|cfg/i.test(label)) return 3.5;
    if (comp === 'checkbox' || pType === 'boolean' || pType === 'bool') return true;
    if (pType === 'number' || pType === 'integer' || pType === 'float' || pType === 'int') return 0;
    return null;
  });

  return {
    apiName: chosen.replace(/^\//, ''),
    data,
  };
}

function extractGradioVideoUrl(payload: unknown, spaceBaseUrl: string): string | null {
  const resolveCandidate = (val: unknown): string | null => {
    if (!val) return null;
    if (typeof val === 'string') {
      const s = val.trim();
      if (s.startsWith('https://') && /\.(mp4|webm|mov)(\?|$)/i.test(s)) return s;
      if (s.startsWith('/gradio_api/file=') || s.startsWith('/file=')) {
        return `${spaceBaseUrl}${s}`;
      }
      if (s.endsWith('.mp4') || s.endsWith('.webm')) {
        return `${spaceBaseUrl}/gradio_api/file=${encodeURIComponent(s)}`;
      }
      return null;
    }
    if (Array.isArray(val)) {
      for (const item of val) {
        const hit = resolveCandidate(item);
        if (hit) return hit;
      }
      return null;
    }
    if (typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      if (typeof obj.url === 'string' && obj.url.trim()) {
        const u = obj.url.trim();
        if (u.startsWith('https://')) return u;
        if (u.startsWith('/')) return `${spaceBaseUrl}${u}`;
      }
      if (obj.video) {
        const hit = resolveCandidate(obj.video);
        if (hit) return hit;
      }
      if (typeof obj.path === 'string' && obj.path.trim()) {
        const p = obj.path.trim();
        if (p.startsWith('https://')) return p;
        return `${spaceBaseUrl}/gradio_api/file=${p}`;
      }
      for (const v of Object.values(obj)) {
        const hit = resolveCandidate(v);
        if (hit) return hit;
      }
    }
    return null;
  };
  return resolveCandidate(payload);
}

function classifyHfSpaceError(rawMsg: string, status: number): { status: number; message: string; retryable: boolean } {
  const lower = (rawMsg || '').toLowerCase();
  if (
    status === 429 ||
    /zerogpu|quota|queue|exceeded|too many|busy|capacity|rate limit/.test(lower)
  ) {
    return {
      status: 429,
      message: 'GPU queue busy—retry or add your free Hugging Face token (HF_TOKEN) in Settings → Secrets.',
      retryable: true,
    };
  }
  if (
    status === 503 ||
    /sleeping|paused|building|starting|unavailable|503/.test(lower)
  ) {
    return {
      status: 503,
      message: 'Space is sleeping or starting up—retry shortly, switch Space URL, or add HF_TOKEN in Settings → Secrets.',
      retryable: true,
    };
  }
  if (status === 401 || status === 403 || /unauthorized|forbidden|gated|private/.test(lower)) {
    return {
      status: 403,
      message: 'This Hugging Face Space requires a Read Token—add HF_TOKEN in Settings → Secrets.',
      retryable: false,
    };
  }
  return {
    status: status >= 400 ? status : 502,
    message: rawMsg
      ? `Video Space error: ${rawMsg.slice(0, 180)}`
      : 'GPU Space did not return a playable MP4—retry or try another Space URL in Video Settings.',
    retryable: true,
  };
}

app.get('/api/video/hf-gradio/status', (_req, res) => {
  const hfTokenConfigured = isEnvConfigured('HF_TOKEN', 'HUGGINGFACE_API_KEY');
  res.json({
    hfTokenConfigured,
    defaultSpace: 'Lightricks/LTX-2.5',
    presets: [
      { id: 'Lightricks/LTX-2.5', label: 'LTX-2.5 (Default)' },
      { id: 'Lightricks/ltx-video-distilled', label: 'LTX-Video Distilled (Fast)' },
      { id: 'Wan-AI/Wan2.2-T2V-A14B', label: 'Wan 2.2 T2V (Open-Source)' },
    ],
  });
});

app.post('/api/video/hf-gradio', async (req, res) => {
  try {
    const {
      prompt = '',
      spaceUrl = 'Lightricks/LTX-2.5',
      aspectRatio = '16:9',
      resolution = '720p',
      durationSeconds = 5,
      enhancePrompt = true,
      negativePrompt = 'blurry, distorted, low quality, jitter, watermark, text',
    } = req.body as {
      prompt?: string;
      spaceUrl?: string;
      aspectRatio?: string;
      resolution?: string;
      durationSeconds?: number;
      enhancePrompt?: boolean;
      negativePrompt?: string;
    };

    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Please enter a video prompt first.', retryable: false });
      return;
    }

    const resolvedSpace = normalizeHfSpaceBaseUrl(spaceUrl || 'Lightricks/LTX-2.5');
    if (!resolvedSpace) {
      res.status(400).json({
        error:
          'Invalid Hugging Face Space URL. Use owner/space-name (e.g., Lightricks/LTX-2.5), a huggingface.co/spaces/... link, or an https://*.hf.space URL.',
        retryable: false,
      });
      return;
    }

    // Optional silent background prompt refinement with Gemini (never shown instead of video)
    let finalPrompt = cleanPrompt;
    if (enhancePrompt && isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      try {
        const ai = getGeminiClient();
        const polish = await generateContentWithFallback((modelName) =>
          ai.models.generateContent({
            model: modelName,
            contents: `Rewrite this into one vivid 25-45 word cinematic text-to-video prompt describing subject motion, lighting, lens, and atmosphere. No headings or quotes. Input: ${cleanPrompt}`,
            config: {
              abortSignal: AbortSignal.timeout(5500),
              ...(modelName === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            },
          })
        );
        const polishedText = (polish.text || '').replace(/^["'\s]+|["'\s]+$/g, '').trim();
        if (polishedText.length >= 16 && polishedText.length <= 420) {
          finalPrompt = polishedText;
        }
      } catch {
        // Proceed with the user's original prompt silently
      }
    }

    const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim();
    const authHeaders: Record<string, string> = hfToken
      ? {
          Authorization: `Bearer ${hfToken}`,
          'X-HF-Authorization': `Bearer ${hfToken}`,
        }
      : {};

    const dims =
      aspectRatio === '9:16'
        ? resolution === '1080p'
          ? { width: 720, height: 1280 }
          : { width: 512, height: 768 }
        : aspectRatio === '1:1'
          ? { width: 640, height: 640 }
          : resolution === '1080p'
            ? { width: 1280, height: 720 }
            : { width: 768, height: 512 };

    const safeSecs = Math.min(Math.max(Number(durationSeconds) || 5, 3), 15);
    const seed = Math.floor(Math.random() * 999999);

    // Step 1: Discover Space Gradio API schema (non-fatal fallback to /predict)
    let apiInfo: GradioApiInfo | null = null;
    let apiPrefix = '/gradio_api';
    for (const infoUrl of [
      `${resolvedSpace.baseUrl}/gradio_api/info`,
      `${resolvedSpace.baseUrl}/info`,
    ]) {
      try {
        const infoRes = await fetch(infoUrl, {
          headers: { Accept: 'application/json', ...authHeaders },
          signal: AbortSignal.timeout(10000),
        });
        if (infoRes.status === 401 || infoRes.status === 403 || infoRes.status === 429 || infoRes.status === 503) {
          const errText = await infoRes.text().catch(() => '');
          const classified = classifyHfSpaceError(errText, infoRes.status);
          res.status(classified.status).json({ error: classified.message, retryable: classified.retryable });
          return;
        }
        if (infoRes.ok) {
          apiInfo = (await infoRes.json().catch(() => null)) as GradioApiInfo | null;
          apiPrefix = infoUrl.includes('/gradio_api/') ? '/gradio_api' : '';
          break;
        }
      } catch {
        // Space may be cold or reject /info — try call directly
      }
    }

    const payload = buildGradioPayloadFromSchema(apiInfo, {
      prompt: finalPrompt,
      negativePrompt: typeof negativePrompt === 'string' ? negativePrompt.slice(0, 300) : '',
      width: dims.width,
      height: dims.height,
      durationSeconds: safeSecs,
      seed,
      spaceLabel: resolvedSpace.label,
    });

    // Step 2: Enqueue job via Gradio /call/{apiName}
    let callPrefix = apiPrefix;
    let postRes: Response | null = null;
    const callCandidates = [
      `${apiPrefix}/call/${encodeURIComponent(payload.apiName)}`,
      apiPrefix === '/gradio_api'
        ? `/call/${encodeURIComponent(payload.apiName)}`
        : `/gradio_api/call/${encodeURIComponent(payload.apiName)}`,
    ];

    for (const pathSuffix of callCandidates) {
      try {
        const attempt = await fetch(`${resolvedSpace.baseUrl}${pathSuffix}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({ data: payload.data }),
          signal: AbortSignal.timeout(20000),
        });
        if (attempt.status === 404 && pathSuffix !== callCandidates[callCandidates.length - 1]) {
          continue;
        }
        postRes = attempt;
        callPrefix = pathSuffix.startsWith('/gradio_api/') ? '/gradio_api' : '';
        break;
      } catch (err) {
        if (pathSuffix === callCandidates[callCandidates.length - 1]) {
          const msg = err instanceof Error ? err.message : 'Unable to reach Hugging Face Space.';
          const classified = classifyHfSpaceError(msg, 503);
          res.status(classified.status).json({ error: classified.message, retryable: classified.retryable });
          return;
        }
      }
    }

    if (!postRes || !postRes.ok) {
      const errBody = postRes ? await postRes.text().catch(() => '') : '';
      const classified = classifyHfSpaceError(errBody, postRes?.status || 503);
      res.status(classified.status).json({ error: classified.message, retryable: classified.retryable });
      return;
    }

    const postJson = (await postRes.json().catch(() => ({}))) as { event_id?: string; error?: string };
    const eventId = postJson.event_id;
    if (!eventId) {
      const classified = classifyHfSpaceError(postJson.error || 'No queue event_id returned', 502);
      res.status(classified.status).json({ error: classified.message, retryable: classified.retryable });
      return;
    }

    // Step 3: Stream Gradio SSE result until complete / error / timeout
    const sseRes = await fetch(
      `${resolvedSpace.baseUrl}${callPrefix}/call/${encodeURIComponent(payload.apiName)}/${encodeURIComponent(eventId)}`,
      {
        headers: {
          Accept: 'text/event-stream',
          ...authHeaders,
        },
        signal: AbortSignal.timeout(240000),
      }
    );

    if (!sseRes.ok || !sseRes.body) {
      const errBody = await sseRes.text().catch(() => '');
      const classified = classifyHfSpaceError(errBody, sseRes.status || 502);
      res.status(classified.status).json({ error: classified.message, retryable: classified.retryable });
      return;
    }

    const sseText = await sseRes.text();
    let currentEvent = '';
    let finalVideoUrl: string | null = null;
    let errorMsg = '';

    for (const rawLine of sseText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        currentEvent = '';
        continue;
      }
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim().toLowerCase();
        continue;
      }
      if (line.startsWith('data:')) {
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === 'null') continue;
        if (currentEvent === 'error') {
          errorMsg = dataStr;
          continue;
        }
        if (currentEvent === 'complete') {
          try {
            const parsedData = JSON.parse(dataStr) as unknown;
            finalVideoUrl = extractGradioVideoUrl(parsedData, resolvedSpace.baseUrl);
          } catch {
            // Keep checking remaining lines
          }
        }
      }
    }

    if (errorMsg && !finalVideoUrl) {
      const classified = classifyHfSpaceError(errorMsg, 503);
      res.status(classified.status).json({ error: classified.message, retryable: classified.retryable });
      return;
    }

    if (!finalVideoUrl || !isSafeExternalHttpsUrl(finalVideoUrl)) {
      res.status(502).json({
        error:
          'GPU Space finished without returning a playable MP4 URL—retry or try another Space URL in Video Settings.',
        retryable: true,
      });
      return;
    }

    // Relay MP4 bytes as base64 (<25MB) so browser <video> playback & Download MP4 stay CORS-free
    let videoBase64 = '';
    try {
      const mp4Res = await fetch(finalVideoUrl, {
        headers: authHeaders,
        signal: AbortSignal.timeout(45000),
      });
      if (mp4Res.ok) {
        const len = Number(mp4Res.headers.get('content-length') || '0');
        if (!len || len < 25 * 1024 * 1024) {
          const buf = Buffer.from(await mp4Res.arrayBuffer());
          if (buf.length >= 1024 && buf.length < 25 * 1024 * 1024) {
            videoBase64 = buf.toString('base64');
          }
        }
      }
    } catch {
      // Fall back to verified HTTPS videoUrl
    }

    res.json({
      videoUrl: finalVideoUrl,
      videoBase64: videoBase64 || undefined,
      mimeType: 'video/mp4',
      space: resolvedSpace.label,
      durationSeconds: safeSecs,
      aspectRatio,
      resolution,
      model: resolvedSpace.label,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Hugging Face GPU request failed.';
    const classified = classifyHfSpaceError(msg, /timeout|abort/i.test(msg) ? 504 : 503);
    res.status(classified.status).json({ error: classified.message, retryable: classified.retryable });
  }
});

app.get('/api/providers', (_req, res) => {
  const hasGemini = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
  const hasOpenRouter = isEnvConfigured('OPENROUTER_API_KEY');
  const hasLuma = Boolean(getLumaApiKey());
  const makeStatus = (
    id: string,
    name: string,
    envVar: string,
    nativeConfigured: boolean,
    allowAdaptiveFallback = true
  ) => ({
    id,
    name,
    envVar,
    configured: nativeConfigured || (allowAdaptiveFallback && (hasGemini || hasOpenRouter)),
    routedFallback: !nativeConfigured && allowAdaptiveFallback && (hasGemini || hasOpenRouter),
  });

  res.json({
    providers: [
      makeStatus('gemini', 'Google Gemini', 'GEMINI_API_KEY', hasGemini, false),
      makeStatus('luma', 'Luma Labs (Ray-2 & Photon)', 'LUMAAI_API_KEY', hasLuma, false),
      makeStatus('tesana', 'Tesana (Atomos)', 'TESANA_API_KEY', isEnvConfigured('TESANA_API_KEY')),
      makeStatus('muranyi', 'Muranyi (3.2 & Fast)', 'MURANYI_API_KEY', isEnvConfigured('MURANYI_API_KEY')),
      makeStatus('openai', 'OpenAI ChatGPT (GPT)', 'OPENAI_API_KEY', isEnvConfigured('OPENAI_API_KEY')),
      makeStatus('anthropic', 'Anthropic Claude', 'ANTHROPIC_API_KEY', isEnvConfigured('ANTHROPIC_API_KEY')),
      makeStatus('moonshot', 'Moonshot Kimi', 'MOONSHOT_API_KEY', isEnvConfigured('MOONSHOT_API_KEY')),
      makeStatus('fable', 'Fable (Fable 5)', 'FABLE_API_KEY', isEnvConfigured('FABLE_API_KEY')),
      makeStatus('deepseek', 'DeepSeek', 'DEEPSEEK_API_KEY', isEnvConfigured('DEEPSEEK_API_KEY')),
      makeStatus('openrouter', 'OpenRouter (Grok · Llama · Mistral · Qwen)', 'OPENROUTER_API_KEY', hasOpenRouter, hasGemini),
      makeStatus('elevenlabs', 'ElevenLabs Voice AI', 'ELEVENLABS_API_KEY', isEnvConfigured('ELEVENLABS_API_KEY'), false),
    ],
  });
});

async function streamOpenAICompatibleChat(params: {
  url: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Array<{ name: string; mimeType: string; dataBase64?: string; textContent?: string }>;
  }>;
  extraHeaders?: Record<string, string>;
  onToken: (text: string) => void;
}) {
  const formattedMessages = [
    ...(params.systemInstruction
      ? [{ role: 'system', content: params.systemInstruction }]
      : []),
    ...params.messages.map((m) => {
      const textBlocks: string[] = [];
      const imageBlocks: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
      if (m.attachments) {
        for (const att of m.attachments) {
          if (att.textContent) {
            textBlocks.push(`[Attached file: ${att.name}]\n${att.textContent}`);
          } else if (att.dataBase64 && att.mimeType.startsWith('image/')) {
            imageBlocks.push({
              type: 'image_url',
              image_url: { url: `data:${att.mimeType};base64,${att.dataBase64}` },
            });
          }
        }
      }
      if (m.content) textBlocks.push(m.content);
      const joinedText = textBlocks.join('\n\n') || 'Analyze the attached file.';
      if (imageBlocks.length > 0 && m.role === 'user') {
        return {
          role: m.role,
          content: [{ type: 'text', text: joinedText }, ...imageBlocks],
        };
      }
      return { role: m.role, content: joinedText };
    }),
  ];

  const resp = await fetch(params.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
      ...(params.extraHeaders || {}),
    },
    body: JSON.stringify({
      model: params.model,
      messages: formattedMessages,
      stream: true,
    }),
  });

  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => '');
    const err = new Error(errText || `Provider returned HTTP ${resp.status}`) as Error & { status?: number };
    err.status = resp.status;
    throw err;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const parsed = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) params.onToken(delta);
      } catch {
        // ignore partial keepalive frames
      }
    }
  }
}

async function streamAnthropicChat(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Array<{ name: string; mimeType: string; dataBase64?: string; textContent?: string }>;
  }>;
  onToken: (text: string) => void;
}) {
  const formattedMessages = params.messages.map((m) => {
    const parts: string[] = [];
    if (m.attachments) {
      for (const att of m.attachments) {
        if (att.textContent) parts.push(`[Attached file: ${att.name}]\n${att.textContent}`);
      }
    }
    if (m.content) parts.push(m.content);
    return {
      role: m.role,
      content: parts.join('\n\n') || 'Analyze the attached file.',
    };
  });

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': params.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: 4096,
      system: params.systemInstruction || 'You are NEXORA AI.',
      messages: formattedMessages,
      stream: true,
    }),
  });

  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => '');
    const err = new Error(errText || `Anthropic returned HTTP ${resp.status}`) as Error & { status?: number };
    err.status = resp.status;
    throw err;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (!data) continue;
      try {
        const parsed = JSON.parse(data) as {
          type?: string;
          delta?: { type?: string; text?: string };
        };
        if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
          params.onToken(parsed.delta.text);
        }
      } catch {
        // ignore keepalives
      }
    }
  }
}

async function buildServerFallbackChatReply(
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Array<{ name: string; mimeType: string; dataBase64?: string; textContent?: string }>;
  }>,
  customInstructions = ''
): Promise<string> {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content?.trim() || '';
  const isCasualGreeting =
    /^(hlo+|hi+|helo+|hello+|hey+|hola|namaste|namaskar|hii+|yo+|sup|what'?s up|wassup|good (?:morning|afternoon|evening|night)|kaise ho|how are you|thanks?|thank you|thx|shukriya)[!.\s?,]*$/i.test(
      lastUser
    );
  const cleanQuery = lastUser
    .replace(
      /^(?:please\s+)?(?:can you\s+|could you\s+)?(?:tell me about|who is|who was|what is|what are|explain|define)\s+/i,
      ''
    )
    .replace(/[?!.]+$/, '')
    .trim();

  if (!isCasualGreeting && cleanQuery.length >= 3) {
    try {
      const ddgResp = await fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQuery)}&format=json&no_html=1&skip_disambig=1`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (ddgResp.ok) {
        const ddg = (await ddgResp.json().catch(() => ({}))) as {
          AbstractText?: string;
          Answer?: string;
          Definition?: string;
        };
        const ans = (ddg.Answer || ddg.AbstractText || ddg.Definition || '').trim();
        if (ans) return ans;
      }
    } catch {
      // continue to Wikipedia
    }
    try {
      const wikiTitle = encodeURIComponent(cleanQuery.replace(/\s+/g, '_'));
      const wikiResp = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${wikiTitle}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (wikiResp.ok) {
        const wiki = (await wikiResp.json().catch(() => ({}))) as { extract?: string };
        if (wiki.extract && wiki.extract.trim()) {
          return wiki.extract.trim();
        }
      }
    } catch {
      // continue to native reply
    }
  }

  return generateNexoraChatReply({
    messages: messages.map((m, idx) => ({
      id: `srv_${idx}`,
      role: m.role,
      content: m.content,
      createdAt: Date.now(),
    })),
    language: 'English',
    responseStyle: 'Balanced',
    customInstructions,
  });
}

// 1. Streaming AI Chat (Multi-provider: Gemini, ChatGPT, Claude, DeepSeek, OpenRouter)
app.post('/api/chat', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    const {
      messages = [],
      systemInstruction = '',
      customInstructions = '',
      provider = 'gemini',
      modelId = TEXT_MODEL,
    } = req.body as {
      messages: Array<{
        role: 'user' | 'assistant';
        content: string;
        attachments?: Array<{
          name: string;
          mimeType: string;
          dataBase64?: string;
          textContent?: string;
        }>;
      }>;
      systemInstruction?: string;
      customInstructions?: string;
      provider?: AiProviderId;
      modelId?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.write(`data: ${JSON.stringify({ error: 'Messages array is required.' })}\n\n`);
      res.end();
      return;
    }

    const cleanCustom = sanitizeCustomInstructions(customInstructions);
    const profile = resolveModelExecutionProfile(provider, modelId);
    const safeSystemBase = appendCustomInstructions(
      systemInstruction ||
        `You are NEXORA AI, an advanced interactive 3D game builder and AI video studio assistant capable of natural English, Hindi, and Hinglish.
CORE RULES: Never produce barebones placeholders, repetitive loops, canned filler lines, or static templates. Always match the user's requested language and engineer real mechanics, clean visual hierarchy, and responsive feedback.
- When asked to create a 3D game or interactive world: first output a concise "Game Blueprint" (core loop & objective, controls, smooth damped camera behavior, ground snapping & collision bounds, visual atmosphere/landmarks/HUD), then deliver clean modular code with delta-time movement, state handling (idle/move/sprint/jump/action), and meaningful world details.
- When asked to create a video, animation, or scene: break even short prompts into a 3–6 shot multi-scene storyboard (duration, camera framing/movement, subject action, lighting/mood, audio/voiceover notes) with zero awkward repetitions.
- When the user says an output is basic, broken, or repetitive: diagnose the exact flaw (stiff camera, missing collision, static layout, flat pacing) and deliver a noticeably upgraded version.`,
      cleanCustom
    );
    const safeSystem = profile.systemDirective
      ? `${safeSystemBase}\n\n${profile.systemDirective}`
      : safeSystemBase;

    const hasGeminiConfigured = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
    const openRouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const isCreditOrBillingFailure = (status: number, msg: string) =>
      status === 402 ||
      status === 429 ||
      /no credits|insufficient|credit balance|billing|exceeded your current quota|payment required/i.test(
        msg
      );

    if (provider === 'nexora' && !hasGeminiConfigured) {
      const fallbackReply = await buildServerFallbackChatReply(messages, cleanCustom);
      res.write(`data: ${JSON.stringify({ text: fallbackReply })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
      return;
    }

    if (provider !== 'gemini' && provider !== 'nexora') {
      let providerSent = false;
      try {
        const nativeCfg = getNativeEndpointConfig(profile);
        if (nativeCfg) {
          if (nativeCfg.kind === 'anthropic') {
            await streamAnthropicChat({
              apiKey: nativeCfg.apiKey,
              model: nativeCfg.model,
              systemInstruction: safeSystem,
              messages,
              onToken: (text) => {
                providerSent = true;
                res.write(`data: ${JSON.stringify({ text })}\n\n`);
              },
            });
          } else {
            await streamOpenAICompatibleChat({
              url: nativeCfg.url,
              apiKey: nativeCfg.apiKey,
              model: nativeCfg.model,
              systemInstruction: safeSystem,
              messages,
              extraHeaders: nativeCfg.extraHeaders,
              onToken: (text) => {
                providerSent = true;
                res.write(`data: ${JSON.stringify({ text })}\n\n`);
              },
            });
          }
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
          return;
        }

        if (openRouterKey && profile.openRouterModel) {
          await streamOpenAICompatibleChat({
            url: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: openRouterKey,
            model: profile.openRouterModel,
            systemInstruction: safeSystem,
            messages,
            extraHeaders: { 'X-Title': 'NEXORA AI' },
            onToken: (text) => {
              providerSent = true;
              res.write(`data: ${JSON.stringify({ text })}\n\n`);
            },
          });
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
          return;
        }

        if (!hasGeminiConfigured) {
          const fallbackAnswer = await buildServerFallbackChatReply(messages);
          res.write(`data: ${JSON.stringify({ text: fallbackAnswer })}\n\n`);
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
          return;
        }
        // Adaptive routing to Gemini engine with model specialization profile below
      } catch (providerErr) {
        const { status, message } = extractErrorInfo(providerErr);
        if (
          providerSent ||
          !hasGeminiConfigured ||
          !isCreditOrBillingFailure(status, message)
        ) {
          throw providerErr;
        }
        // Automatically fall through to Google Gemini below when an external key is out of credits
      }
    }

    if (!hasGeminiConfigured) {
      const fallbackAnswer = await buildServerFallbackChatReply(messages);
      res.write(`data: ${JSON.stringify({ text: fallbackAnswer })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
      return;
    }

    // Default (or adaptive routed / credit fallback): Google Gemini with model profile
    const ai = getGeminiClient();
    const geminiCandidates =
      provider === 'gemini'
        ? modelId === 'gemini-3.1-flash-lite'
          ? ['gemini-3.1-flash-lite', TEXT_MODEL]
          : [TEXT_MODEL, 'gemini-3.1-flash-lite']
        : profile.geminiCandidates;

    const contents = messages.map((msg) => {
      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (msg.attachments && msg.attachments.length > 0) {
        for (const att of msg.attachments) {
          if (att.dataBase64 && att.mimeType) {
            parts.push({
              inlineData: {
                mimeType: att.mimeType,
                data: att.dataBase64,
              },
            });
          } else if (att.textContent) {
            parts.push({
              text: `[Attached file: ${att.name}]\n${att.textContent}`,
            });
          }
        }
      }

      if (msg.content) {
        parts.push({ text: msg.content });
      } else if (parts.length === 0) {
        parts.push({ text: 'Please analyze the attached file.' });
      }

      return {
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

    const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.content?.trim() || '';
    const needsMediumReasoning =
      lastUserText.length > 240 ||
      /\b(code|debug|algorithm|architecture|proof|derive|compare|optimize|sql|react|typescript)\b/i.test(
        lastUserText
      );
    const chatThinkingLevel =
      needsMediumReasoning && profile.thinkingLevel !== ThinkingLevel.LOW
        ? ThinkingLevel.MEDIUM
        : ThinkingLevel.LOW;

    let sentAnyChunk = false;
    let streamErr: unknown = null;
    for (const candidateModel of geminiCandidates) {
      try {
        const stream = await withRetry(
          () =>
            ai.models.generateContentStream({
              model: candidateModel,
              contents,
              config: {
                abortSignal: AbortSignal.timeout(18000),
                systemInstruction: safeSystem,
                ...(candidateModel === TEXT_MODEL
                  ? {
                      thinkingConfig: {
                        thinkingLevel: chatThinkingLevel,
                      },
                    }
                  : {}),
              },
            }),
          1
        );

        for await (const chunk of stream) {
          const text = chunk.text;
          if (text) {
            sentAnyChunk = true;
            res.write(`data: ${JSON.stringify({ text })}\n\n`);
          }
        }
        if (sentAnyChunk) {
          streamErr = null;
          break;
        }
      } catch (err) {
        streamErr = err;
        const { status } = extractErrorInfo(err);
        if (sentAnyChunk || status === 401 || status === 403) {
          if (!sentAnyChunk && status === 403) {
            break;
          }
          throw err;
        }
      }
    }

    if (!sentAnyChunk) {
      const fallbackAnswer = await buildServerFallbackChatReply(messages);
      if (fallbackAnswer) {
        res.write(`data: ${JSON.stringify({ text: fallbackAnswer })}\n\n`);
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
        return;
      }
      if (streamErr) {
        throw streamErr;
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    const info = extractErrorInfo(err);
    res.write(
      `data: ${JSON.stringify({ error: info.message, status: info.status })}\n\n`
    );
    res.end();
  }
});

// 2. Homework Helper (multimodal image reading + 4 modes)
app.post('/api/homework', async (req, res) => {
  try {
    const {
      subject = 'Maths',
      mode = 'Solve',
      question = '',
      studentAnswer = '',
      language = 'English',
      imageBase64,
      imageMimeType,
      customInstructions = '',
    } = req.body as {
      subject: string;
      mode: string;
      question: string;
      studentAnswer?: string;
      language?: string;
      imageBase64?: string;
      imageMimeType?: string;
      customInstructions?: string;
    };

    if (!question.trim() && !imageBase64) {
      res.status(400).json({ error: 'Please provide a question or upload an image.' });
      return;
    }

    const cleanCustom = sanitizeCustomInstructions(customInstructions);
    if (!isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      const localAnswer = generateNexoraChatReply({
        messages: [
          {
            id: 'hw_local',
            role: 'user',
            content: `[${subject} · ${mode}] ${question.trim() || 'Explain this homework step by step.'}${studentAnswer?.trim() ? `\nStudent attempt: ${studentAnswer.trim()}` : ''}`,
            createdAt: Date.now(),
          },
        ],
        language: (language as AppLanguage) || 'English',
        responseStyle: 'Balanced',
        customInstructions: cleanCustom,
      });
      res.json({ result: localAnswer });
      return;
    }

    const ai = getGeminiClient();

    const modeInstructions: Record<string, string> = {
      Explain:
        'Explain the underlying concept clearly from scratch in simple language, then walk through how it applies to this question.',
      Solve:
        'First state the exact question (transcribing it accurately if an image is attached), then solve it step-by-step with clear formulas and a final highlighted answer.',
      'Give Hint':
        'Do NOT reveal the final answer yet. Provide 2-3 progressive, encouraging hints and the starting formula/approach so the student can solve it themselves.',
      'Check My Answer':
        'Carefully inspect the student’s proposed answer, identify whether it is right or where the first mistake happened, and walk through the correct steps kindly.',
    };

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (imageBase64 && imageMimeType) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: imageBase64,
        },
      });
    }

    const promptText = [
      `Subject: ${subject}`,
      `Mode: ${mode} — ${modeInstructions[mode] || modeInstructions.Solve}`,
      `Preferred Output Language: ${language}`,
      question.trim() ? `Question text: ${question.trim()}` : 'Please read the question directly from the attached image.',
      mode === 'Check My Answer' && studentAnswer?.trim()
        ? `Student's Answer to Check: ${studentAnswer.trim()}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    parts.push({ text: promptText });

    const response = await generateContentWithFallback((modelName) =>
      ai.models.generateContent({
        model: modelName,
        contents: { parts },
        config: {
          systemInstruction: appendCustomInstructions(
            'You are NEXORA AI Homework Tutor. Be accurate, crystal clear, encouraging, and format math/science steps cleanly with Markdown.',
            cleanCustom
          ),
          ...(modelName === TEXT_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } }
            : {}),
        },
      })
    );

    res.json({ result: response.text || '' });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 3. YouTube SEO Generator (structured JSON)
app.post('/api/youtube', async (req, res) => {
  try {
    const {
      topic = '',
      category = 'Educational',
      language = 'English',
      customInstructions = '',
    } = req.body as {
      topic: string;
      category: string;
      language: string;
      customInstructions?: string;
    };

    if (!topic.trim()) {
      res.status(400).json({ error: 'Please enter a video topic or idea.' });
      return;
    }

    if (!isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      const cleanTopic = topic.trim();
      const slugTag = cleanTopic.toLowerCase().replace(/[^a-z0-9]+/g, '');
      res.json({
        titles: [
          `${cleanTopic}: Complete ${category} Guide (Step-by-Step)`,
          `Why Everyone Is Talking About ${cleanTopic} Right Now`,
          `${cleanTopic} Explained in Minutes (${language})`,
          `Top 5 Secrets About ${cleanTopic} You Need to Know`,
          `Mastering ${cleanTopic} — Beginner to Pro Breakdown`,
        ],
        description: `${cleanTopic} — Full ${category} walkthrough in ${language}.\n\n00:00 Hook & Overview\n00:25 Key Concepts Explained\n01:30 Practical Tips & Real Examples\n03:00 Summary & Next Steps\n\nSubscribe for more ${category} deep dives!`,
        tags: [
          cleanTopic,
          `${cleanTopic} tutorial`,
          `${cleanTopic} guide`,
          `${cleanTopic} ${language}`,
          category,
          `${category} tips`,
          'NEXORA AI',
        ],
        hashtags: [
          `#${slugTag || 'nexora'}`,
          `#${category.replace(/[^a-zA-Z0-9]/g, '') || 'youtube'}`,
          '#tutorial',
          '#guide',
        ],
        thumbnailIdeas: [
          {
            headlineText: `${cleanTopic.slice(0, 24).toUpperCase()} GUIDE`,
            visualConcept: 'Bold high-contrast subject cutout on vibrant rim-lit backdrop with 3-word punchy badge.',
          },
          {
            headlineText: 'DO THIS FIRST!',
            visualConcept: 'Split before/after comparison highlighting key result arrow.',
          },
        ],
        hookScript: `In the next few minutes, you will learn everything that actually matters about ${cleanTopic} without the fluff — let's jump straight in.`,
      });
      return;
    }

    const ai = getGeminiClient();

    const response = await generateContentWithFallback((modelName) =>
      ai.models.generateContent({
        model: modelName,
        contents: `Generate a complete YouTube SEO growth package for a ${category} video about: "${topic.trim()}". Output language: ${language}. Make titles high-CTR, description rich with timestamps/hook/CTA, 15 relevant SEO tags, 8 hashtags, 3 punchy thumbnail text concepts, and an engaging 15-second intro hook script.`,
        config: {
          systemInstruction: appendCustomInstructions(
            'You are a top-performing YouTube growth strategist and SEO copywriter.',
            customInstructions
          ),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              titles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '5 catchy, high-CTR video title options.',
              },
              description: {
                type: Type.STRING,
                description: 'Long, well-formatted SEO YouTube description with hook, summary, chapters placeholder, and CTA.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '12-18 comma-ready YouTube search tags.',
              },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '6-10 hashtags starting with #.',
              },
              thumbnailIdeas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    headlineText: { type: Type.STRING },
                    visualConcept: { type: Type.STRING },
                  },
                },
              },
              hookScript: {
                type: Type.STRING,
                description: 'First 15-second spoken hook script.',
              },
            },
          },
        },
      })
    );

    const parsed = JSON.parse((response.text || '{}').trim());
    res.json(parsed);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 4. Coding Assistant
app.post('/api/coding', async (req, res) => {
  try {
    const {
      language = 'Python',
      mode = 'Generate Code',
      prompt = '',
      code = '',
      outputLanguage = 'English',
      modelId = 'claude-sonnet-4-20250514',
      provider = 'anthropic',
      customInstructions = '',
    } = req.body as {
      language: string;
      mode: string;
      prompt: string;
      code?: string;
      outputLanguage?: string;
      modelId?: string;
      provider?: AiProviderId;
      customInstructions?: string;
    };

    if (!prompt.trim() && !code.trim()) {
      res.status(400).json({ error: 'Please describe what to build or paste code to inspect.' });
      return;
    }

    const cleanCustom = sanitizeCustomInstructions(customInstructions);
    const profile = resolveModelExecutionProfile(provider, modelId);
    const systemInstruction = appendCustomInstructions(
      [
        `You are NEXORA AI Principal Software & 3D Game Engineer. Write complete, bug-free, production-quality modular code (never barebones placeholders, never "// TODO" stubs, never repetitive loops, never HTML/CSS-only when JS logic is needed) with clear fenced Markdown code blocks.
- When building a 3D game or interactive world (or in Game Script mode): first provide a concise "Game Blueprint" covering Core Loop & Controls, Damped Camera Behavior, World & Collision Rules (ground snapping, AABB bounds, zero floating/clipping), and Visual Atmosphere, then deliver clean modular code with smooth delta-time movement and state handling (idle/move/sprint/jump/action).
- When the user says existing code or output looks basic, broken, or repetitive: explicitly diagnose the root flaw (e.g., stiff camera, missing collision, static layout, flat pacing) and deliver a noticeably upgraded version preserving what works.`,
        profile.systemDirective,
      ]
        .filter(Boolean)
        .join('\n\n'),
      cleanCustom
    );

    const hasExistingCode = Boolean(code && code.trim().length > 0);
    const isFlawComplaint = /\b(basic|broken|repetitive|stiff|clipping|floating|flat|boring|not working)\b/i.test(prompt);
    const fullPrompt = [
      `Target Language / Stack: ${language}`,
      `Task Mode: ${mode}`,
      `Explanation Language: ${outputLanguage}`,
      prompt.trim() ? `Instructions: ${prompt.trim()}` : '',
      hasExistingCode && (mode === 'Generate Code' || mode === 'Complete Website' || mode === 'Game Script')
        ? `STRICT UPGRADE PRESERVATION: Modify and upgrade the Existing Code below in-place. Keep its core game/app concept, title, layout, controls, visuals, and working logic intact—ONLY add or upgrade what the user requested.${isFlawComplaint ? ' First diagnose the specific flaw reported by the user (e.g., stiff camera, missing ground/obstacle collision, static layout, or flat pacing) and fix it cleanly.' : ''}`
        : '',
      hasExistingCode ? `Existing Code:\n\`\`\`\n${code.trim()}\n\`\`\`` : '',
      mode === 'Complete Website' || mode === 'Game Script' || language === 'HTML/CSS/JS'
        ? 'Deliver COMPLETE working JavaScript/application logic alongside styles and markup (never just HTML/CSS boilerplate). Organize complex builds across separated files using === FILE: <path> === sections or clean fenced blocks, and when generating a browser app include a runnable HTML preview.'
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const nativeCfg = getNativeEndpointConfig(profile);
    const openRouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    if (nativeCfg) {
      try {
        let collected = '';
        if (nativeCfg.kind === 'anthropic') {
          await streamAnthropicChat({
            apiKey: nativeCfg.apiKey,
            model: nativeCfg.model,
            systemInstruction,
            messages: [{ role: 'user', content: fullPrompt }],
            onToken: (t) => {
              collected += t;
            },
          });
        } else {
          await streamOpenAICompatibleChat({
            url: nativeCfg.url,
            apiKey: nativeCfg.apiKey,
            model: nativeCfg.model,
            systemInstruction,
            messages: [{ role: 'user', content: fullPrompt }],
            extraHeaders: nativeCfg.extraHeaders,
            onToken: (t) => {
              collected += t;
            },
          });
        }
        if (collected.trim()) {
          res.json({ result: collected, model: profile.label });
          return;
        }
      } catch {
        // Fall through to OpenRouter / Gemini adaptive engine
      }
    }

    if (openRouterKey && profile.openRouterModel) {
      try {
        let collected = '';
        await streamOpenAICompatibleChat({
          url: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model: profile.openRouterModel,
          systemInstruction,
          messages: [{ role: 'user', content: fullPrompt }],
          extraHeaders: { 'X-Title': 'NEXORA AI' },
          onToken: (t) => {
            collected += t;
          },
        });
        if (collected.trim()) {
          res.json({ result: collected, model: profile.label });
          return;
        }
      } catch {
        // Fall through to Gemini adaptive engine
      }
    }

    if (!isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      const localCodeReply = generateNexoraChatReply({
        messages: [
          {
            id: 'code_local',
            role: 'user',
            content: `Write ${language} code for (${mode}): ${prompt.trim() || code.trim()}`,
            createdAt: Date.now(),
          },
        ],
        language: (outputLanguage as AppLanguage) || 'English',
        responseStyle: 'Balanced',
        customInstructions: cleanCustom,
      });
      res.json({ result: localCodeReply, model: `${profile.label} (Native)` });
      return;
    }

    const ai = getGeminiClient();
    const response = await generateContentWithFallback(
      (modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: fullPrompt,
          config: {
            systemInstruction,
            ...(modelName === TEXT_MODEL
              ? { thinkingConfig: { thinkingLevel: profile.thinkingLevel } }
              : {}),
          },
        }),
      profile.geminiCandidates[0]
    );

    res.json({ result: response.text || '', model: profile.label });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 5. General Utility Tool Endpoint (Story, Translator, Summarizer, Brainstorming, Voice)
app.post('/api/utility', async (req, res) => {
  try {
    const { tool, payload, customInstructions = '' } = req.body as {
      tool: 'story' | 'translator' | 'summarizer' | 'brainstorming' | 'voice';
      payload: Record<string, string>;
      customInstructions?: string;
    };
    const cleanCustom = sanitizeCustomInstructions(customInstructions);

    if (!isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      if (tool === 'brainstorming') {
        const topic = (payload.topic || 'Creative Project').trim();
        res.json({
          topic,
          summary: `Actionable brainstorming angles for "${topic}" (${payload.category || 'General'}).`,
          pillars: [
            {
              category: 'Core Product & Hook',
              ideas: [
                {
                  title: `${topic} Quick-Start MVP`,
                  description: `Launch a focused flagship version solving the #1 pain point around ${topic}.`,
                  actionStep: 'Prototype the main user flow and test with 5 real users.',
                },
                {
                  title: 'Interactive Community Loop',
                  description: `Add shareable results or templates around ${topic} to drive organic growth.`,
                  actionStep: 'Build a one-click share/export card.',
                },
              ],
            },
            {
              category: 'Content & Growth',
              ideas: [
                {
                  title: 'Short-Form Demo Series',
                  description: `Record 30-second before/after transformations featuring ${topic}.`,
                  actionStep: 'Publish 3 concise demo clips this week.',
                },
              ],
            },
          ],
        });
        return;
      }

      const utilityPrompt =
        tool === 'story'
          ? `Write a ${payload.genre || 'Sci-Fi'} story (${payload.tone || 'Inspiring'}): ${payload.prompt || ''}`
          : tool === 'translator'
            ? `Translate (${payload.sourceLang || 'Auto'} -> ${payload.targetLang || 'Hindi'}): ${payload.text || ''}`
            : tool === 'summarizer'
              ? `Summarize (${payload.format || 'Bullet Points'}): ${payload.text || ''}`
              : payload.prompt || '';

      const reply = generateNexoraChatReply({
        messages: [{ id: 'util_local', role: 'user', content: utilityPrompt, createdAt: Date.now() }],
        language: ((payload.language || payload.targetLang || 'English') as AppLanguage),
        responseStyle: 'Balanced',
        customInstructions: cleanCustom,
      });
      res.json({ result: reply });
      return;
    }

    const ai = getGeminiClient();

    if (tool === 'brainstorming') {
      const response = await generateContentWithFallback((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: `Brainstorm creative, practical ideas for topic: "${payload.topic}" in category "${payload.category || 'General'}". Output language: ${payload.language || 'English'}.`,
          config: {
            ...(cleanCustom ? { systemInstruction: appendCustomInstructions('You are NEXORA AI.', cleanCustom) } : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                summary: { type: Type.STRING },
                pillars: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING },
                      ideas: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            title: { type: Type.STRING },
                            description: { type: Type.STRING },
                            actionStep: { type: Type.STRING },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        })
      );
      res.json(JSON.parse((response.text || '{}').trim()));
      return;
    }

    let prompt = '';
    let systemInstruction = 'You are NEXORA AI.';

    if (tool === 'story') {
      systemInstruction =
        'You are an imaginative fiction writer and storyteller. Craft vivid, engaging stories with natural pacing.';
      prompt = `Write a ${payload.length || 'Medium'} ${payload.genre || 'Sci-Fi'} story with a ${payload.tone || 'Inspiring'} tone in ${payload.language || 'English'}.\nPrompt / Premise: ${payload.prompt}`;
    } else if (tool === 'translator') {
      systemInstruction =
        'You are a fluent multilingual translator specializing in English, Hindi, Hinglish, and global languages. Return accurate, natural-sounding translations with brief nuance notes if helpful.';
      prompt = `Translate the following text from ${payload.sourceLang || 'Auto-detect'} to ${payload.targetLang || 'Hindi'} using a ${payload.tone || 'Natural'} tone:\n\n${payload.text}`;
    } else if (tool === 'summarizer') {
      systemInstruction =
        'You are an executive analyst. Distill dense text into clear, accurate takeaways without losing critical facts.';
      prompt = `Summarize the following content in "${payload.format || 'Bullet Points'}" format in ${payload.language || 'English'}:\n\n${payload.text}`;
    } else if (tool === 'voice') {
      systemInstruction = `You are NEXORA Voice Assistant. Respond in ${payload.language || 'English'} in a natural, conversational spoken style (2 to 4 clear sentences, avoiding complex markdown symbols so it sounds great when read aloud).`;
      prompt = payload.prompt || '';
    } else {
      res.status(400).json({ error: 'Unknown utility tool.' });
      return;
    }

    const finalUtilitySystem = appendCustomInstructions(systemInstruction, cleanCustom);
    const response = await generateContentWithFallback((modelName) =>
      ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: { systemInstruction: finalUtilitySystem },
      })
    );

    res.json({ result: response.text || '' });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 6. AI Image, Photo Remix & Vector Illustration Generator (supports text + user-uploaded reference images)
function sanitizeCompleteSvg(rawSvg: string): string {
  const trimmed = (rawSvg || '').trim();
  const start = trimmed.search(/<svg\b/i);
  if (start < 0) return '';
  const endMatch = trimmed.match(/<\/svg>/i);
  if (!endMatch || endMatch.index === undefined || endMatch.index <= start) {
    return '';
  }
  let svg = trimmed.slice(start, endMatch.index + '</svg>'.length);
  svg = svg
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-fA-F]+;)/gi, '&amp;');
  if (!/\bxmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  const shapeCount = (svg.match(/<(?:path|rect|circle|ellipse|polygon|polyline|line)\b/gi) || []).length;
  if (shapeCount < 2) return '';
  return svg;
}

function extractVectorArtworkPayload(
  rawText: string,
  fallbackTitle: string
): { title: string; svgMarkup: string; palette: string[]; artDirectionNotes: string } {
  const cleaned = (rawText || '')
    .trim()
    .replace(/^```(?:json|svg|xml)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryJson = (str: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(str);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  let obj = tryJson(cleaned);
  if (!obj) {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      obj = tryJson(cleaned.slice(first, last + 1));
    }
  }

  if (obj && typeof obj.svgMarkup === 'string') {
    const validSvg = sanitizeCompleteSvg(obj.svgMarkup);
    if (validSvg) {
      return {
        title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : fallbackTitle,
        svgMarkup: validSvg,
        palette: Array.isArray(obj.palette)
          ? obj.palette.filter((p): p is string => typeof p === 'string')
          : [],
        artDirectionNotes:
          typeof obj.artDirectionNotes === 'string' ? obj.artDirectionNotes : '',
      };
    }
  }

  // Recover inline <svg>...</svg> even when JSON quotes inside SVG attributes broke JSON.parse
  const unescaped = cleaned.replace(/\\"/g, '"').replace(/\\n/g, '\n');
  const svgMatch = unescaped.match(/<svg[\s\S]*?<\/svg>/i);
  if (svgMatch) {
    const validSvg = sanitizeCompleteSvg(svgMatch[0]);
    if (validSvg) {
      const titleMatch = unescaped.match(/"title"\s*:\s*"([^"]+)"/);
      return {
        title: titleMatch?.[1] || fallbackTitle,
        svgMarkup: validSvg,
        palette: [],
        artDirectionNotes: 'Recovered layered vector illustration.',
      };
    }
  }

  return { title: fallbackTitle, svgMarkup: '', palette: [], artDirectionNotes: '' };
}

app.post('/api/image', async (req, res) => {
  try {
    const {
      prompt = '',
      style = 'Futuristic Illustration',
      aspectRatio = '1:1',
      previousSvg = '',
      previousImageBase64 = '',
      previousImageMimeType = 'image/png',
      mode = 'vector',
      referenceImages = [],
    } = req.body as {
      prompt?: string;
      style?: string;
      aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3';
      previousSvg?: string;
      previousImageBase64?: string;
      previousImageMimeType?: string;
      mode?: 'remix' | 'vector' | 'pixel';
      referenceImages?: Array<{
        name?: string;
        mimeType?: string;
        dataBase64?: string;
      }>;
    };

    const validRefs = (Array.isArray(referenceImages) ? referenceImages : [])
      .filter(
        (img) =>
          img &&
          typeof img.dataBase64 === 'string' &&
          img.dataBase64.length > 0 &&
          typeof img.mimeType === 'string' &&
          img.mimeType.startsWith('image/')
      )
      .slice(0, 3);

    const cleanPrompt = (prompt || '').trim();
    if (!cleanPrompt && validRefs.length === 0) {
      res.status(400).json({
        error: 'Please describe your image or upload a reference image.',
      });
      return;
    }

    const effectivePrompt =
      cleanPrompt ||
      `Transform and reimagine the uploaded reference image(s) in a cohesive ${style} visual style.`;

    if (!isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      if (mode === 'remix') {
        res.json({
          mode: 'remix',
          title: cleanPrompt || `${style} Photo Remix`,
          svgMarkup: '',
          remixRecipe: {},
          palette: ['#0f172a', '#2563eb', '#22d3ee', '#f59e0b'],
          artDirectionNotes: 'Applied NEXORA local atmospheric color grading and shader lighting.',
        });
        return;
      }

      const [vw, vh] =
        aspectRatio === '16:9'
          ? [1280, 720]
          : aspectRatio === '9:16'
            ? [720, 1280]
            : aspectRatio === '4:3'
              ? [960, 720]
              : [800, 800];
      const safeTitle = (cleanPrompt || style).slice(0, 48);
      if (mode === 'pixel') {
        if (getLumaApiKey() && validRefs.length === 0) {
          try {
            const lumaHit = await generateLumaPhotonImage({
              prompt: `${effectivePrompt}. Visual style: ${style}. Ultra-detailed cinematic lighting.`,
              aspectRatio,
              model: 'photon-1',
              timeoutMs: 45000,
            });
            if (lumaHit?.imageUrl) {
              res.json({
                mode: 'pixel',
                title: safeTitle,
                svgMarkup: '',
                imageUrl: lumaHit.imageUrl,
                palette: [],
                artDirectionNotes: 'Synthesized with Luma Labs Photon-1.',
              });
              return;
            }
          } catch {
            // Fall through cleanly to FLUX/vector fallback
          }
        }
        const photoSubject = expandHinglishVisualSubject(effectivePrompt);
        const seed = Math.floor(10000 + (Date.now() % 89999));
        const enc = encodeURIComponent(`${photoSubject}, ${style}, photorealistic photography, dramatic lighting, ultra detailed`.slice(0, 280));
        for (const pModel of ['flux', 'turbo']) {
          try {
            const pResp = await fetch(
              `https://image.pollinations.ai/prompt/${enc}?model=${pModel}&width=${vw}&height=${vh}&nologo=true&seed=${seed}`,
              { headers: { Accept: 'image/jpeg,image/png,image/webp,image/*' }, signal: AbortSignal.timeout(22000) }
            );
            if (pResp.ok) {
              const ctype = (pResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
              if (ctype.startsWith('image/')) {
                const buf = Buffer.from(await pResp.arrayBuffer());
                if (buf.length >= 2048) {
                  res.json({
                    mode: 'pixel',
                    title: safeTitle,
                    svgMarkup: '',
                    imageUrl: `data:${ctype};base64,${buf.toString('base64')}`,
                    palette: [],
                    artDirectionNotes: `Synthesized with FLUX (${pModel}) photorealistic diffusion.`,
                  });
                  return;
                }
              }
            }
          } catch {
            // Try next model
          }
        }
      }
      const richDataUrl = buildEditorialSceneSvgDataUrl(
        { id: 'img_local', title: safeTitle, prompt: effectivePrompt },
        Math.floor(Date.now() % 4),
        { width: vw, height: vh },
        style
      );
      const richSvg = Buffer.from(richDataUrl.replace(/^data:image\/svg\+xml;base64,/, ''), 'base64').toString('utf8');
      res.json({
        mode: 'vector',
        title: safeTitle,
        svgMarkup: richSvg,
        palette: ['#0f172a', '#1e3a8a', '#38bdf8', '#f59e0b'],
        artDirectionNotes: 'Synthesized via NEXORA layered studio vector renderer.',
      });
      return;
    }

    const ai = getGeminiClient();

    // Mode 1: Photo Remix (analyzes real uploaded photo(s) with gemini-4-hydrogen & returns shader/lighting/particle recipe)
    if (mode === 'remix') {
      if (validRefs.length === 0) {
        res.status(400).json({
          error: 'Photo Remix requires at least one uploaded reference image.',
        });
        return;
      }

      const remixPrompt = `Examine the uploaded reference photo(s) carefully. Design a cinematic color-grading, lighting, atmosphere, and particle remix recipe for the user's request: "${effectivePrompt}" in visual style "${style}".
Respond ONLY with JSON matching this schema so our high-resolution canvas compositor transforms the user's real photograph cleanly without destroying the real subject:
- brightness: 0.65..1.45
- contrast: 0.75..1.65
- saturate: 0.2..2.2
- hueRotate: -180..180
- sepia: 0..0.85
- bloom: 0..0.6
- vignette: 0..0.85
- tintTopColor & tintBottomColor: vivid hex colors matching the requested mood
- tintOpacity: 0..0.65
- blendMode: "screen" | "overlay" | "soft-light" | "color" | "multiply"
- particleEffect: "none" | "rain" | "neon-sparks" | "bokeh" | "sunbeams" | "grain"
- edgeStyle: "natural" | "cyber-scan" | "comic-ink" | "dream-glow" | "film-noir"
- palette: 4 hex colors
- title: short creative title
- artDirectionNotes: 1 sentence describing the exact relighting/grade applied to their photo.`;

      let recipeObj: Record<string, unknown> = {};
      try {
        const remixResp = await generateContentWithFallback((modelName) =>
          ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                ...validRefs.map((img) => ({
                  inlineData: {
                    mimeType: img.mimeType || 'image/jpeg',
                    data: img.dataBase64!,
                  },
                })),
                { text: remixPrompt },
              ],
            },
            config: {
              abortSignal: AbortSignal.timeout(18000),
              ...(modelName === TEXT_MODEL
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                required: ['title', 'brightness', 'contrast', 'saturate', 'tintTopColor', 'tintBottomColor'],
                properties: {
                  title: { type: Type.STRING },
                  brightness: { type: Type.NUMBER },
                  contrast: { type: Type.NUMBER },
                  saturate: { type: Type.NUMBER },
                  hueRotate: { type: Type.NUMBER },
                  sepia: { type: Type.NUMBER },
                  bloom: { type: Type.NUMBER },
                  vignette: { type: Type.NUMBER },
                  tintTopColor: { type: Type.STRING },
                  tintBottomColor: { type: Type.STRING },
                  tintOpacity: { type: Type.NUMBER },
                  blendMode: { type: Type.STRING },
                  particleEffect: { type: Type.STRING },
                  edgeStyle: { type: Type.STRING },
                  palette: { type: Type.ARRAY, items: { type: Type.STRING } },
                  artDirectionNotes: { type: Type.STRING },
                },
              },
            },
          })
        );
        recipeObj = JSON.parse((remixResp.text || '{}').trim()) as Record<string, unknown>;
      } catch {
        // Safe empty fallback lets client apply smart prompt-matched defaults
        recipeObj = {};
      }

      res.json({
        mode: 'remix',
        title:
          typeof recipeObj.title === 'string' && recipeObj.title.trim()
            ? recipeObj.title.trim()
            : cleanPrompt || `${style} Photo Remix`,
        svgMarkup: '',
        remixRecipe: recipeObj,
        palette: Array.isArray(recipeObj.palette) ? recipeObj.palette : [],
        artDirectionNotes:
          typeof recipeObj.artDirectionNotes === 'string'
            ? recipeObj.artDirectionNotes
            : 'Applied AI lighting, atmosphere, and color grading directly to your photo.',
      });
      return;
    }

    // Mode 2: Pixel Image AI (Luma Photon-1 when configured -> Gemini Image -> OpenAI -> FLUX)
    if (mode === 'pixel') {
      if (getLumaApiKey() && validRefs.length === 0 && !previousImageBase64) {
        try {
          const lumaHit = await generateLumaPhotonImage({
            prompt: `${effectivePrompt}. Style direction: ${style}.`,
            aspectRatio,
            model: 'photon-1',
            timeoutMs: 45000,
          });
          if (lumaHit?.imageUrl) {
            res.json({
              mode: 'pixel',
              title: cleanPrompt ? cleanPrompt.slice(0, 48) : `${style} Render`,
              svgMarkup: '',
              imageUrl: lumaHit.imageUrl,
              palette: [],
              artDirectionNotes: 'Generated with Luma Labs Photon-1 flagship image engine.',
            });
            return;
          }
        } catch {
          // Fall through cleanly to Gemini/OpenAI/FLUX
        }
      }
      const pixelParts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = validRefs.map((img) => ({
        inlineData: {
          mimeType: img.mimeType || 'image/jpeg',
          data: img.dataBase64!,
        },
      }));

      if (previousImageBase64) {
        pixelParts.push({
          inlineData: {
            mimeType: previousImageMimeType || 'image/png',
            data: previousImageBase64,
          },
        });
      }

      pixelParts.push({
        text:
          validRefs.length > 0 || previousImageBase64
            ? `Using the provided reference image(s), ${effectivePrompt} Style direction: ${style}.`
            : `${effectivePrompt}. Style direction: ${style}.`,
      });

      try {
        const pixelResponse = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: { parts: pixelParts },
          config: {
            imageConfig: {
              aspectRatio,
            },
          },
        });

        let generatedBase64 = '';
        let generatedMime = 'image/png';
        let notes = '';

        for (const part of pixelResponse.candidates?.[0]?.content?.parts ?? []) {
          if (part.inlineData?.data && !generatedBase64) {
            generatedBase64 = part.inlineData.data;
            generatedMime = part.inlineData.mimeType || 'image/png';
          } else if (part.text) {
            notes += `${part.text} `;
          }
        }

        if (!generatedBase64) {
          res.status(502).json({
            error:
              'Pixel Image AI returned no image pixels. Switch to Photo Remix (for uploaded photos) or Vector Studio.',
          });
          return;
        }

        res.json({
          mode: 'pixel',
          title: cleanPrompt ? cleanPrompt.slice(0, 48) : `${style} Edit`,
          svgMarkup: '',
          imageUrl: `data:${generatedMime};base64,${generatedBase64}`,
          palette: [],
          artDirectionNotes: notes.trim(),
        });
        return;
      } catch (pixelErr) {
        const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
        if (openaiKey && validRefs.length === 0) {
          try {
            const sizeMap: Record<string, string> = {
              '1:1': '1024x1024',
              '16:9': '1536x1024',
              '9:16': '1024x1536',
              '4:3': '1536x1024',
            };
            const oaResp = await fetch('https://api.openai.com/v1/images/generations', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${openaiKey}`,
              },
              body: JSON.stringify({
                model: 'gpt-image-1',
                prompt: `${effectivePrompt}. Visual style: ${style}.`,
                size: sizeMap[aspectRatio] || '1024x1024',
              }),
            });
            if (oaResp.ok) {
              const oaData = (await oaResp.json()) as {
                data?: Array<{ b64_json?: string; url?: string }>;
              };
              const b64 = oaData.data?.[0]?.b64_json;
              const url = oaData.data?.[0]?.url;
              if (b64 || url) {
                res.json({
                  mode: 'pixel',
                  title: cleanPrompt ? cleanPrompt.slice(0, 48) : `${style} Render`,
                  svgMarkup: '',
                  imageUrl: b64 ? `data:image/png;base64,${b64}` : url,
                  palette: [],
                  artDirectionNotes: 'Generated using OpenAI gpt-image-1.',
                });
                return;
              }
            }
          } catch {
            // Fall through to structured Gemini quota guidance
          }
        }

        if (validRefs.length === 0) {
          const [pw, ph] =
            aspectRatio === '16:9'
              ? [1280, 720]
              : aspectRatio === '9:16'
                ? [720, 1280]
                : aspectRatio === '4:3'
                  ? [1024, 768]
                  : [1024, 1024];
          const photoSubject = expandHinglishVisualSubject(effectivePrompt);
          const enc = encodeURIComponent(`${photoSubject}. ${style}, photorealistic lighting, shallow depth of field`.slice(0, 280));
          const seed = Math.floor(10000 + (Date.now() % 89999));
          for (const pModel of ['flux', 'turbo']) {
            try {
              const pResp = await fetch(
                `https://image.pollinations.ai/prompt/${enc}?model=${pModel}&width=${pw}&height=${ph}&nologo=true&seed=${seed}`,
                { headers: { Accept: 'image/jpeg,image/png,image/webp,image/*' }, signal: AbortSignal.timeout(22000) }
              );
              if (pResp.ok) {
                const ctype = (pResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
                if (ctype.startsWith('image/')) {
                  const buf = Buffer.from(await pResp.arrayBuffer());
                  if (buf.length >= 2048) {
                    res.json({
                      mode: 'pixel',
                      title: cleanPrompt ? cleanPrompt.slice(0, 48) : `${style} Render`,
                      svgMarkup: '',
                      imageUrl: `data:${ctype};base64,${buf.toString('base64')}`,
                      palette: [],
                      artDirectionNotes: `Rendered via FLUX (${pModel}) diffusion pipeline.`,
                    });
                    return;
                  }
                }
              }
            } catch {
              // Try next model
            }
          }
        }

        const info = extractErrorInfo(pixelErr);
        const lower = info.message.toLowerCase();
        const isBillingOrQuota =
          info.status === 401 ||
          info.status === 402 ||
          info.status === 403 ||
          info.status === 429 ||
          /billing|paid|tier|quota|permission|not enabled|found|unavailable/.test(lower);

        if (isBillingOrQuota) {
          res.status(info.status >= 400 ? info.status : 402).json({
            error: `Pixel Image AI (gemini-3.1-flash-lite-image) requires a billing-enabled paid Gemini API key or OPENAI_API_KEY in Settings > Secrets. Use Photo Remix for your uploaded photos or Vector Studio for text illustrations right away.`,
          });
          return;
        }
        throw pixelErr;
      }
    }

    // Mode 3: Detailed Layered Vector Studio (SVG)
    const viewBoxMap: Record<string, string> = {
      '1:1': '0 0 800 800',
      '16:9': '0 0 1280 720',
      '9:16': '0 0 720 1280',
      '4:3': '0 0 960 720',
    };
    const viewBox = viewBoxMap[aspectRatio] || '0 0 800 800';

    let instruction: string;
    if (previousSvg && validRefs.length > 0) {
      instruction = `Analyze the uploaded reference image(s) AND edit the existing SVG illustration according to: "${effectivePrompt}". Preserve recognizable subjects, poses, and colors while adding rich layered SVG detail (${style} style, viewBox="${viewBox}").\nExisting SVG:\n${previousSvg.slice(0, 6000)}`;
    } else if (previousSvg) {
      instruction = `Edit the existing SVG illustration according to this instruction: "${effectivePrompt}". Maintain viewBox="${viewBox}" and rich multi-layered gradients, lighting, and foreground detail.\nExisting SVG:\n${previousSvg.slice(0, 6000)}`;
    } else if (validRefs.length > 0) {
      instruction = `Examine the uploaded reference image(s) carefully — preserve the exact main subject(s), pose, composition, proportions, and colors — and craft a richly detailed, multi-layered vector illustration (<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">) with at least 25+ distinct SVG paths/shapes/gradients across sky/backdrop, midground, recognizable hero subject(s), highlights, and atmospheric lighting. User instruction: "${effectivePrompt}". Style: ${style}. Never output just 2-3 basic circles! Avoid <script> or external URLs.`;
    } else {
      instruction = `Create a richly detailed, museum-grade multi-layered vector illustration as valid standalone SVG markup (<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">) for: "${effectivePrompt}". Visual Style: ${style}. Build depth with at least 25+ distinct SVG shapes/paths: <defs> linear/radial gradients and soft glow filters, sky/backdrop layer, midground architecture/landscape silhouettes, detailed foreground focal subject(s), rim lighting, and atmospheric particles. Never return a sparse 2-circle placeholder. Avoid <script> or external URLs.`;
    }

    const contents =
      validRefs.length > 0
        ? {
            parts: [
              ...validRefs.map((img) => ({
                inlineData: {
                  mimeType: img.mimeType || 'image/jpeg',
                  data: img.dataBase64!,
                },
              })),
              { text: instruction },
            ],
          }
        : instruction;

    const runVectorGen = (modelName: string, timeoutMs: number) =>
      ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          abortSignal: AbortSignal.timeout(timeoutMs),
          systemInstruction:
            'You are a master vector illustrator and SVG technical artist. Always produce intricate, recognizable, layered scenes with rich gradients, shadows, highlights, and clear composition — never crude 2-shape placeholders.',
          ...(modelName === TEXT_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            required: ['title', 'svgMarkup'],
            properties: {
              title: { type: Type.STRING },
              svgMarkup: {
                type: Type.STRING,
                description: `Complete valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">...</svg> code with 25+ layered shapes, rich gradients, lighting, and recognizable subject detail.`,
              },
              palette: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '4 to 6 hex color codes used in the artwork.',
              },
              artDirectionNotes: { type: Type.STRING },
            },
          },
        },
      });

    let extracted = {
      title: cleanPrompt || `${style} Illustration`,
      svgMarkup: '',
      palette: [] as string[],
      artDirectionNotes: '',
    };
    let lastErr: unknown = null;

    for (const candidateModel of [TEXT_MODEL, 'gemini-3.1-flash-lite']) {
      try {
        const resp = await withRetry(() => runVectorGen(candidateModel, 26000), 1);
        const parsed = extractVectorArtworkPayload(
          resp.text || '',
          cleanPrompt || `${style} Illustration`
        );
        if (parsed.svgMarkup.includes('<svg')) {
          extracted = parsed;
          break;
        }
      } catch (err) {
        lastErr = err;
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) throw err;
      }
    }

    if (!extracted.svgMarkup.includes('<svg')) {
      if (lastErr) throw lastErr;
      res.status(502).json({
        error: 'Vector generator could not build a valid SVG illustration. Please try a clearer description.',
      });
      return;
    }

    res.json({ ...extracted, mode: 'vector' });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 6b. AI Image Studio Pro (5 Credits / generation · Multi-Engine Prompt-to-Image)
app.post('/api/image-pro', async (req, res) => {
  try {
    const {
      prompt = '',
      style = 'Photorealistic',
      aspectRatio = '1:1',
      negativePrompt = '',
      enhancePrompt = true,
      seed,
      referenceImage = null,
      customInstructions = '',
    } = req.body as {
      prompt?: string;
      style?: string;
      aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3';
      negativePrompt?: string;
      enhancePrompt?: boolean;
      seed?: number;
      referenceImage?: {
        name?: string;
        mimeType?: string;
        dataBase64?: string;
      } | null;
      customInstructions?: string;
    };

    const cleanPrompt = (prompt || '').replace(/\r\n/g, ' ').trim();
    const hasValidRef = Boolean(
      referenceImage &&
        typeof referenceImage.dataBase64 === 'string' &&
        referenceImage.dataBase64.length > 0 &&
        typeof referenceImage.mimeType === 'string' &&
        referenceImage.mimeType.startsWith('image/')
    );

    if (!cleanPrompt && !hasValidRef) {
      res.status(400).json({
        error: 'Describe the image you want AI to generate or attach a reference image.',
      });
      return;
    }

    const validRatio: '1:1' | '16:9' | '9:16' | '4:3' =
      aspectRatio === '16:9' || aspectRatio === '9:16' || aspectRatio === '4:3'
        ? aspectRatio
        : '1:1';
    const dimMap: Record<'1:1' | '16:9' | '9:16' | '4:3', { width: number; height: number }> = {
      '1:1': { width: 1024, height: 1024 },
      '16:9': { width: 1280, height: 720 },
      '9:16': { width: 720, height: 1280 },
      '4:3': { width: 1024, height: 768 },
    };
    const dims = dimMap[validRatio];
    const resolvedSeed =
      typeof seed === 'number' && Number.isFinite(seed) && seed >= 0
        ? Math.floor(seed)
        : Math.floor(100000 + (Date.now() % 899999));

    const hasGeminiKey = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
    const ai = hasGeminiKey ? getGeminiClient() : null;
    const openRouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
    const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim();
    const pollinationsKey = (process.env.POLLINATIONS_API_KEY || '').trim();
    const cleanCustom = sanitizeCustomInstructions(customInstructions);
    const cleanNeg = (negativePrompt || '').trim();

    const baseSubject = cleanPrompt || 'Creative visual artwork guided by the uploaded reference';
    let refinedPrompt = `${baseSubject}. Style: ${style}, high detail, rich lighting, balanced composition.${
      cleanNeg ? ` Avoid: ${cleanNeg}.` : ''
    }`;
    let derivedTitle = cleanPrompt ? cleanPrompt.slice(0, 56) : `${style} AI Artwork`;

    // Optional AI Prompt Refiner (respecting Custom Instructions)
    if (ai && enhancePrompt !== false) {
      try {
        const refinerSys = appendCustomInstructions(
          'You are an expert AI image prompt director. Expand user concepts into one vivid, visually concrete 35-60 word prompt specifying subject detail, environment, lighting, lens/material texture, and mood. Avoid buzzwords like "8k masterpiece". Return JSON only.',
          cleanCustom
        );
        const refinerResp = await generateContentWithFallback((modelName) =>
          ai.models.generateContent({
            model: modelName,
            contents: `Prompt: "${baseSubject}"\nStyle: ${style}\nAspect ratio: ${validRatio}${
              cleanNeg ? `\nNegative constraints: ${cleanNeg}` : ''
            }`,
            config: {
              abortSignal: AbortSignal.timeout(6500),
              systemInstruction: refinerSys,
              ...(modelName === TEXT_MODEL
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                required: ['title', 'refinedPrompt'],
                properties: {
                  title: { type: Type.STRING },
                  refinedPrompt: { type: Type.STRING },
                },
              },
            },
          })
        );
        const parsedRefiner = JSON.parse((refinerResp.text || '{}').trim()) as {
          title?: string;
          refinedPrompt?: string;
        };
        if (typeof parsedRefiner.title === 'string' && parsedRefiner.title.trim()) {
          derivedTitle = parsedRefiner.title.trim().slice(0, 64);
        }
        if (typeof parsedRefiner.refinedPrompt === 'string' && parsedRefiner.refinedPrompt.trim()) {
          refinedPrompt = `${parsedRefiner.refinedPrompt.trim()}${
            cleanNeg ? ` Avoid: ${cleanNeg}.` : ''
          }`;
        }
      } catch {
        // Proceed smoothly with direct prompt
      }
    }

    let generatedImageUrl = '';
    let generatedSvgMarkup = '';
    let generatedModel = '';
    let providerLabel = '';
    let notes = '';
    let palette: string[] = [];

    // 0. Luma Labs Photon-1 flagship image generator (when LUMAAI_API_KEY / LUMA_API_KEY is configured)
    if (!generatedImageUrl && getLumaApiKey() && !hasValidRef) {
      try {
        const lumaHit = await generateLumaPhotonImage({
          prompt: refinedPrompt,
          aspectRatio: validRatio,
          model: 'photon-1',
          timeoutMs: 50000,
        });
        if (lumaHit?.imageUrl) {
          generatedImageUrl = lumaHit.imageUrl;
          generatedModel = lumaHit.model;
          providerLabel = 'Luma Labs Photon-1';
          notes = 'Rendered in high resolution via Luma Labs Photon-1.';
        }
      } catch {
        // Fall through cleanly to OpenRouter / Gemini / OpenAI / FLUX
      }
    }

    // 1. OpenRouter Image Models (if configured)
    if (!generatedImageUrl && openRouterKey && !hasValidRef) {
      for (const orModel of ['google/gemini-2.5-flash-image', 'black-forest-labs/flux.2-klein-4b']) {
        try {
          const orResp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${openRouterKey}`,
              'Content-Type': 'application/json',
              'X-Title': 'NEXORA AI',
            },
            body: JSON.stringify({
              model: orModel,
              modalities: ['image', 'text'],
              messages: [{ role: 'user', content: refinedPrompt }],
            }),
            signal: AbortSignal.timeout(24000),
          });
          if (orResp.status === 401 || orResp.status === 402 || orResp.status === 403) break;
          if (orResp.ok) {
            const orData = (await orResp.json().catch(() => ({}))) as {
              choices?: Array<{
                message?: {
                  images?: Array<{ image_url?: { url?: string }; url?: string }>;
                };
              }>;
            };
            const candidateUrl =
              orData.choices?.[0]?.message?.images?.[0]?.image_url?.url ||
              orData.choices?.[0]?.message?.images?.[0]?.url ||
              '';
            if (candidateUrl && (candidateUrl.startsWith('data:image/') || candidateUrl.startsWith('https://'))) {
              generatedImageUrl = candidateUrl;
              generatedModel = orModel;
              providerLabel = orModel.includes('flux') ? 'FLUX Klein · OpenRouter' : 'Gemini Image · OpenRouter';
              notes = 'Generated in high resolution via OpenRouter image synthesis.';
              break;
            }
          }
        } catch {
          // Try next provider
        }
      }
    }

    // 2. Gemini Native Image (supports text-to-image & optional reference image)
    if (!generatedImageUrl && ai) {
      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
      if (hasValidRef && referenceImage?.dataBase64) {
        parts.push({
          inlineData: {
            mimeType: referenceImage.mimeType || 'image/jpeg',
            data: referenceImage.dataBase64,
          },
        });
      }
      parts.push({
        text: hasValidRef
          ? `Using the reference image as visual inspiration, generate: ${refinedPrompt}`
          : refinedPrompt,
      });

      for (const gemModel of ['gemini-2.5-flash-image', 'gemini-3.1-flash-lite-image']) {
        try {
          const resp = await ai.models.generateContent({
            model: gemModel,
            contents: { parts },
            config: {
              abortSignal: AbortSignal.timeout(26000),
              imageConfig: { aspectRatio: validRatio },
            },
          });
          for (const part of resp.candidates?.[0]?.content?.parts ?? []) {
            if (part.thought) continue;
            if (part.inlineData?.data) {
              const mime = part.inlineData.mimeType || 'image/png';
              generatedImageUrl = `data:${mime};base64,${part.inlineData.data}`;
              generatedModel = gemModel;
              providerLabel = gemModel === 'gemini-2.5-flash-image' ? 'Gemini 2.5 Flash Image' : 'Gemini 3.1 Image';
              notes = 'Rendered directly using native AI image generation.';
              break;
            }
          }
          if (generatedImageUrl) break;
        } catch (err) {
          const info = extractErrorInfo(err);
          const lower = info.message.toLowerCase();
          if (
            info.status === 401 ||
            info.status === 402 ||
            info.status === 403 ||
            info.status === 429 ||
            /quota|billing|paid|tier|permission|exceeded|exhausted/.test(lower)
          ) {
            break;
          }
        }
      }
    }

    // 3. OpenAI Image (if OPENAI_API_KEY configured)
    if (!generatedImageUrl && openAiKey && !hasValidRef) {
      const sizeMap: Record<string, string> = {
        '1:1': '1024x1024',
        '16:9': '1536x1024',
        '9:16': '1024x1536',
        '4:3': '1536x1024',
      };
      try {
        const oaResp = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openAiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-image-1',
            prompt: refinedPrompt.slice(0, 950),
            size: sizeMap[validRatio] || '1024x1024',
          }),
          signal: AbortSignal.timeout(26000),
        });
        if (oaResp.ok) {
          const oaData = (await oaResp.json().catch(() => ({}))) as {
            data?: Array<{ b64_json?: string; url?: string }>;
          };
          const b64 = oaData.data?.[0]?.b64_json;
          const url = oaData.data?.[0]?.url;
          if (b64 || url) {
            generatedImageUrl = b64 ? `data:image/png;base64,${b64}` : url!;
            generatedModel = 'gpt-image-1';
            providerLabel = 'OpenAI gpt-image-1';
            notes = 'Rendered with OpenAI gpt-image-1.';
          }
        }
      } catch {
        // Fall through to next provider
      }
    }

    // 4. Hugging Face FLUX.1-schnell (if configured)
    if (!generatedImageUrl && hfToken) {
      try {
        const hfResp = await fetch(
          'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${hfToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ inputs: refinedPrompt.slice(0, 500) }),
            signal: AbortSignal.timeout(26000),
          }
        );
        if (hfResp.ok) {
          const ctype = (hfResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
          if (ctype.startsWith('image/')) {
            const buf = Buffer.from(await hfResp.arrayBuffer());
            if (buf.length >= 1024) {
              generatedImageUrl = `data:${ctype};base64,${buf.toString('base64')}`;
              generatedModel = 'black-forest-labs/FLUX.1-schnell';
              providerLabel = 'FLUX.1 Schnell';
              notes = 'Synthesized with FLUX.1-schnell diffusion.';
            }
          }
        }
      } catch {
        // Fall through
      }
    }

    // 5. Pollinations.ai FLUX (authenticated gen.pollinations.ai when key is configured, or standard image.pollinations.ai)
    if (!generatedImageUrl && !hasValidRef) {
      const pUrls: Array<{ url: string; modelTag: string; headers: Record<string, string>; timeoutMs: number }> = [];
      const photoPrompt = expandHinglishVisualSubject(refinedPrompt);
      const encodedPrompt = encodeURIComponent(photoPrompt.slice(0, 320));
      if (pollinationsKey) {
        pUrls.push({
          url: `https://gen.pollinations.ai/image/${encodedPrompt}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${resolvedSeed}`,
          modelTag: 'pollinations/flux',
          headers: {
            Authorization: `Bearer ${pollinationsKey}`,
            Accept: 'image/jpeg,image/png,image/webp,image/*',
          },
          timeoutMs: 12000,
        });
      }
      pUrls.push({
        url: `https://image.pollinations.ai/prompt/${encodedPrompt}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${resolvedSeed}`,
        modelTag: 'pollinations/flux',
        headers: {
          Accept: 'image/jpeg,image/png,image/webp,image/*',
        },
        timeoutMs: 11000,
      });
      pUrls.push({
        url: `https://image.pollinations.ai/prompt/${encodedPrompt}?model=turbo&width=${dims.width}&height=${dims.height}&nologo=true&seed=${resolvedSeed + 7}`,
        modelTag: 'pollinations/turbo',
        headers: {
          Accept: 'image/jpeg,image/png,image/webp,image/*',
        },
        timeoutMs: 9000,
      });
      for (const candidate of pUrls) {
        try {
          const pResp = await fetch(candidate.url, {
            headers: candidate.headers,
            signal: AbortSignal.timeout(candidate.timeoutMs),
          });
          if (pResp.ok) {
            const ctype = (pResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
            if (ctype.startsWith('image/')) {
              const buf = Buffer.from(await pResp.arrayBuffer());
              if (buf.length >= 2048) {
                generatedImageUrl = `data:${ctype};base64,${buf.toString('base64')}`;
                generatedModel = candidate.modelTag;
                providerLabel = candidate.modelTag.includes('turbo') ? 'FLUX Turbo Diffusion' : 'FLUX Diffusion AI';
                notes = 'Generated in high detail via FLUX diffusion pipeline.';
                break;
              }
            }
          }
        } catch {
          // Try next or photography / Gemini AI art renderer
        }
      }
    }

    // 5b. High-resolution photography lookup when photorealistic/studio diffusion backends are unavailable
    if (
      !generatedImageUrl &&
      !hasValidRef &&
      /photoreal|cinematic|product|architect|studio|portrait|real/i.test(`${style} ${baseSubject}`)
    ) {
      try {
        const photoHit = await tryRealPhotographySearch(
          baseSubject,
          resolvedSeed % 4,
          validRatio,
          new Set<string>()
        );
        if (photoHit?.imageUrl) {
          generatedImageUrl = photoHit.imageUrl;
          generatedModel = photoHit.model;
          providerLabel = 'NEXORA Photoreal Studio';
          notes = 'Resolved with real studio photography matching your directed scene.';
        }
      } catch {
        // Fall through to SVG renderer
      }
    }

    // 6. Gemini AI Bespoke Multi-Layered Artwork Synthesis (follows exact prompt + reference image)
    if (!generatedImageUrl && ai) {
      const viewBox = `0 0 ${dims.width} ${dims.height}`;
      const svgParts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
      if (hasValidRef && referenceImage?.dataBase64) {
        svgParts.push({
          inlineData: {
            mimeType: referenceImage.mimeType || 'image/jpeg',
            data: referenceImage.dataBase64,
          },
        });
      }
      svgParts.push({
        text: `Generate a complete, valid multi-layered SVG artwork (<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">...</svg>) with 18 to 32 compact, crisp vector paths/shapes, <defs> linear/radial gradients, ambient lighting, foreground focal silhouette/details, and balanced color palette for: "${refinedPrompt}". Visual Style: ${style}. Always close cleanly with </svg>.`,
      });

      try {
        const svgResp = await generateContentWithFallback((modelName) =>
          ai.models.generateContent({
            model: modelName,
            contents: hasValidRef ? { parts: svgParts } : svgParts[0],
            config: {
              abortSignal: AbortSignal.timeout(22000),
              maxOutputTokens: 8192,
              systemInstruction: appendCustomInstructions(
                'You are a master digital illustrator. Output complete, valid layered SVG artwork closing cleanly with </svg>, with rich gradients, highlights, shadows, and crisp compact geometry.',
                cleanCustom
              ),
              ...(modelName === TEXT_MODEL
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                required: ['title', 'svgMarkup'],
                properties: {
                  title: { type: Type.STRING },
                  svgMarkup: { type: Type.STRING },
                  palette: { type: Type.ARRAY, items: { type: Type.STRING } },
                  artDirectionNotes: { type: Type.STRING },
                },
              },
            },
          })
        );
        const extractedSvg = extractVectorArtworkPayload(svgResp.text || '', derivedTitle);
        if (extractedSvg.svgMarkup.includes('<svg') && extractedSvg.svgMarkup.includes('</svg>')) {
          derivedTitle = extractedSvg.title || derivedTitle;
          generatedSvgMarkup = extractedSvg.svgMarkup;
          generatedImageUrl = `data:image/svg+xml;base64,${Buffer.from(
            extractedSvg.svgMarkup,
            'utf8'
          ).toString('base64')}`;
          generatedModel = 'nexora-ai-art-engine';
          providerLabel = 'NEXORA AI Art Engine';
          palette = extractedSvg.palette;
          notes = extractedSvg.artDirectionNotes || 'Crafted multi-layered AI illustration.';
        }
      } catch {
        // Fall through to clean editorial SVG fallback below
      }
    }

    if (!generatedImageUrl) {
      generatedImageUrl = buildEditorialSceneSvgDataUrl(
        { id: `pro_${resolvedSeed}`, title: derivedTitle, prompt: refinedPrompt },
        resolvedSeed % 5,
        dims,
        style
      );
      generatedModel = 'nexora-studio-canvas';
      providerLabel = 'NEXORA Studio Renderer';
      notes = 'Synthesized locally with layered atmospheric geometry and lighting.';
    }

    res.json({
      title: derivedTitle,
      imageUrl: generatedImageUrl,
      svgMarkup: generatedSvgMarkup || undefined,
      refinedPrompt,
      model: generatedModel,
      providerLabel,
      aspectRatio: validRatio,
      seed: resolvedSeed,
      palette,
      artDirectionNotes: notes,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

function extractStoryboardJson(rawText: string, fallbackTitle: string): { title: string; scenes: unknown[] } {
  const cleaned = (rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParse = (s: string): unknown | null => {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };

  let parsed: unknown = tryParse(cleaned);
  if (!parsed) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      parsed = tryParse(cleaned.slice(start, end + 1));
    }
  }
  if (!parsed) {
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start >= 0 && end > start) {
      parsed = tryParse(cleaned.slice(start, end + 1));
    }
  }
  if (!parsed) {
    const idx = cleaned.indexOf('"scenes"');
    const arrStart = idx >= 0 ? cleaned.indexOf('[', idx) : cleaned.indexOf('[');
    if (arrStart >= 0) {
      const frag = cleaned.slice(arrStart);
      const lastBrace = frag.lastIndexOf('}');
      if (lastBrace > 0) {
        const arr = tryParse(`${frag.slice(0, lastBrace + 1)}]`);
        if (Array.isArray(arr) && arr.length > 0) {
          parsed = { title: fallbackTitle, scenes: arr };
        }
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { title: fallbackTitle, scenes: [] };
  }
  if (Array.isArray(parsed)) {
    return { title: fallbackTitle, scenes: parsed.filter((x) => x && typeof x === 'object') };
  }
  const obj = parsed as Record<string, unknown>;
  const nested =
    (obj.storyboard && typeof obj.storyboard === 'object' ? (obj.storyboard as Record<string, unknown>) : null) ||
    (obj.video && typeof obj.video === 'object' ? (obj.video as Record<string, unknown>) : null);
  const title =
    (typeof obj.title === 'string' && obj.title.trim()) ||
    (nested && typeof nested.title === 'string' && nested.title.trim()) ||
    fallbackTitle;
  const candidate =
    obj.scenes ??
    obj.chapters ??
    obj.segments ??
    (Array.isArray(obj.storyboard) ? obj.storyboard : undefined) ??
    nested?.scenes ??
    nested?.chapters;

  let scenes: unknown[] = [];
  if (Array.isArray(candidate)) {
    scenes = candidate.filter((x) => x && typeof x === 'object');
  } else if (candidate && typeof candidate === 'object') {
    scenes = Object.values(candidate).filter((x) => x && typeof x === 'object');
  }
  return { title, scenes };
}

// 7. Multi-Minute Multi-Format Animated Video Storyboard Generator (powered by gemini-4-hydrogen + fast fallback)
app.post('/api/video/storyboard', async (req, res) => {
  try {
    const {
      topic = '',
      durationSeconds = 120,
      videoType = 'auto',
      style = 'Auto (AI Decides)',
      aspectRatio = '16:9',
      language = 'English',
      animationIntensity = 'dynamic',
      cameraOverride = 'auto',
      customInstructions = '',
    } = req.body as {
      topic: string;
      durationSeconds: number;
      videoType?: string;
      style: string;
      aspectRatio: string;
      language: string;
      animationIntensity?: string;
      cameraOverride?: string;
      customInstructions?: string;
    };

    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      res.status(400).json({ error: 'Please describe your video topic or script.' });
      return;
    }

    if (!isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      const localSb = synthesizeLocalVideoStoryboard({
        topic: cleanTopic,
        durationSeconds: Number(durationSeconds) || 120,
        videoType: inferVideoFormatFromText(cleanTopic, videoType),
        style: (style as VideoVisualStyle) || 'Auto (AI Decides)',
        aspectRatio: (aspectRatio as VideoAspectRatio) || '16:9',
        language: (language as AppLanguage) || 'English',
      });
      res.json({ title: localSb.title, scenes: localSb.scenes });
      return;
    }

    const ai = getGeminiClient();

    const sceneCount = Math.max(3, Math.min(6, durationSeconds <= 45 ? 4 : durationSeconds <= 120 ? 5 : 6));
    const perScene = Math.max(3, Math.round(durationSeconds / sceneCount));

    const formatDirective =
      videoType === 'presentation_slideshow'
        ? 'Format: Executive Presentation Slideshow Video — structure each scene as a numbered Slide ("Slide 1: ...", "Slide 2: ...") with 3 crisp executive bullet "keyPoints" (4-8 words each) designed for sleek animated deck cards plus clear presenter voiceover.'
        : videoType === 'shorts'
          ? 'Format: Vertical YouTube Shorts / Reels Video — open Scene 1 with a punchy scroll-stopping hook, keep spoken narration fast and energetic (8-16 words per beat), and include 2 punchy "keyPoints" for kinetic short-form captions.'
          : videoType === 'whiteboard_explainer'
            ? 'Format: Whiteboard Explainer Video — focus on crisp educational breakdown with 2-3 short punchy "keyPoints" per scene for on-screen diagram callouts plus supporting characters.'
            : videoType === '2d_motion'
              ? 'Format: 2D Motion Graphics Video — crisp visual storytelling with 2 short "keyPoints" callouts per scene, dynamic vector characters, and vibrant color palettes.'
              : videoType === 'cinematic_story'
                ? 'Format: Cinematic Story / Documentary — dramatic film-grade storytelling, moody lighting moods ("golden_hour", "dramatic", "stormy"), wide camera framing, and poignant keyPoints.'
                : videoType === '3d_animation'
                  ? 'Format: Real-Time 3D Animated Movie — dynamic 3D world biomes, moving articulated 3D actors, vehicles/animals, and expressive camera cinematography.'
                  : 'Format: Auto — decide the best format ("3d_animation", "2d_motion", "whiteboard_explainer", "cinematic_story", "presentation_slideshow", or "shorts") for this exact topic.';

    const cameraRule =
      cameraOverride && cameraOverride !== 'auto'
        ? `3. Use "${cameraOverride}" for cameraShot across scenes to honor the user's requested camera direction.`
        : '3. Vary dynamic "cameraShot" across scenes for cinema pacing (wide establish-orbit -> tracking -> low-angle-push / dolly-in -> close-up / aerial-flyover -> zoom-sweep). Never collapse into a single static shot or repeat the same shot twice in a row.';

    const prompt = `Direct a continuous, visually vivid, film-grade ${durationSeconds}-second (${Math.round((durationSeconds / 60) * 10) / 10} minute) multi-scene storyboard (strictly ${sceneCount} shots, NEVER 1 static slide) about: "${cleanTopic}".
${formatDirective}
Direction Style: ${style}
Animation Intensity: ${animationIntensity}
Aspect Ratio: ${aspectRatio}
Language for title, narration, keyPoints, and subtitles: ${language}

CRITICAL SITUATIONAL, PACING & ANTI-REPETITION RULES:
1. Choose the world "biome" for EACH scene dynamically to match the exact situation of the story AND evolve locations across acts so consecutive scenes look visually distinct:
   - Allowed biomes: "forest" (parks, meadows, villages, sports fields, nature), "city" (streets, racing cars, buildings, vlogs), "classroom" (school, math, science, homework), "indoor_studio" (coding, YouTube, podcast, music, stage, home), "ocean" (beach, island, sea, pirates, boats), "desert" (dunes, pyramids, safari), "mountain" (snow peaks, valley, winter), "fantasy_kingdom" (castles, magic, dragons, wizards), "cyber_arena" (esports, robots, sci-fi arena), "space" (ONLY if the prompt explicitly asks about planets, stars, rockets, astronauts, or outer space!).
   - NEVER use "space" as a default for everyday stories, comedy, sports, cars, coding, school, or animals!
2. Evolve scene "mood" and "weather" naturally as a dramatic multi-act lighting arc (e.g., daylight/clear -> golden_hour/wind -> night_neon/rain or embers):
   - mood: "daylight", "golden_hour", "night_neon", "stormy", "cozy", or "dramatic".
   - weather: "clear", "rain", "snow", "embers", or "wind".
${cameraRule}
4. CHARACTER CONSISTENCY, CHOREOGRAPHY, VOICEOVER & VISUAL DIRECTION:
   - Keep the main hero actor (same "role", same "color", same "accentColor") consistent across every scene in the story so viewers follow one unified protagonist.
   - Stage 2 to 3 actively moving "actors" per scene with distinct blocking coordinates across acts (varying travel directions—left-to-right, diagonal depth sweeps, counter-crossings—never identical coordinates or repetitive loops in consecutive scenes).
   - Create ${sceneCount} progressive shots (~${perScene}s each, summing to ${durationSeconds}s) that advance the story smoothly:
   - Write natural, non-repetitive voiceover "narration" (1-2 crisp spoken sentences ~12-26 words) and on-screen "subtitle" (<78 chars) strictly matching ${language} and tone with zero canned filler.
   - Include "keyPoints": 2 to 3 punchy visual/audio direction notes per shot (e.g., framing, lighting mood, pacing cue).
   - Include "imagePrompt": rich visual direction in English (22-36 words, zero embedded text, zero watermarks) specifying environment details, character/subject motion, camera framing/movement (wide/pan/dolly/tracking/close-up), color palette, and dramatic lighting.
   - Each actor MUST include:
     - role: one of "human", "student", "wizard", "robot", "cat", "dog", "car", "drone", "bird", "dragon", "rocket"
     - action: one of "walk", "run", "jump", "fly", "drive", "cast-spell", "dance", "wave", "talk" (never static "idle")
     - expression: one of "neutral", "happy", "excited", "focused", "surprised" matching the emotional beat
     - startPos: [x, z] where x is -9..9, z is -6..6
     - endPos: [x, z] at least 5 units away from startPos so every actor travels visibly across the camera frame!
     - color & accentColor (contrasting vivid hex colors), scale (0.9..1.35)
   - Each scene MUST include 5 to 7 environment "props" grounded cleanly around the stage:
     - kind: one of "tree", "pine", "house", "building", "desk", "bookshelf", "mountain", "rock", "boat", "streetlamp", "stage", "portal", "chest", "flower", "fountain", "goalpost", "ball"
     - x (-12..12), z (-12..10), scale (0.8..1.8), hex color.`;

    const storyboardSchema = {
      type: Type.OBJECT,
      required: ['title', 'scenes'],
      properties: {
        title: { type: Type.STRING },
        scenes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['title', 'narration', 'imagePrompt', 'durationSeconds', 'biome', 'mood', 'cameraShot', 'actors', 'props'],
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              narration: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              imagePrompt: { type: Type.STRING },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              durationSeconds: { type: Type.INTEGER },
              biome: { type: Type.STRING },
              mood: { type: Type.STRING },
              weather: { type: Type.STRING },
              cameraShot: { type: Type.STRING },
              transition: { type: Type.STRING },
              actors: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ['role', 'action', 'color', 'startPos', 'endPos'],
                  properties: {
                    id: { type: Type.STRING },
                    role: { type: Type.STRING },
                    action: { type: Type.STRING },
                    expression: { type: Type.STRING },
                    color: { type: Type.STRING },
                    accentColor: { type: Type.STRING },
                    startPos: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    endPos: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    scale: { type: Type.NUMBER },
                  },
                },
              },
              props: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ['kind', 'x', 'z', 'color'],
                  properties: {
                    kind: { type: Type.STRING },
                    x: { type: Type.NUMBER },
                    z: { type: Type.NUMBER },
                    scale: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      },
    };

    const runStoryboard = (modelName: string, timeoutMs: number, useSchema: boolean) =>
      ai.models.generateContent({
        model: modelName,
        contents: useSchema
          ? prompt
          : `${prompt}\n\nReturn ONLY a valid JSON object: {"title":"...","scenes":[{"id":"s1","title":"...","narration":"...","subtitle":"...","keyPoints":["Point 1","Point 2"],"durationSeconds":${perScene},"biome":"forest","mood":"daylight","cameraShot":"establish-orbit","actors":[{"role":"human","action":"walk","color":"#2563EB","accentColor":"#F59E0B","startPos":[-5,1],"endPos":[5,0],"scale":1.0}],"props":[{"kind":"tree","x":-6,"z":-5,"scale":1.2,"color":"#16A34A"}]}]}`,
        config: {
          abortSignal: AbortSignal.timeout(timeoutMs),
          systemInstruction: appendCustomInstructions(
            'You are NEXORA AI Video Studio Director. Break every prompt into a rich 3–6 shot multi-scene storyboard (never a single static slide or repetitive loop). Specify distinct camera framing/movement, lighting/mood, non-repetitive narration matching the requested language, and concrete environmental visual direction. Avoid space unless explicitly requested.',
            customInstructions
          ),
          ...(modelName === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          ...(useSchema ? { responseSchema: storyboardSchema } : {}),
        },
      });

    let extracted: { title: string; scenes: unknown[] } = { title: cleanTopic, scenes: [] };
    let lastErr: unknown = null;

    const attempts: Array<{ model: string; timeoutMs: number; useSchema: boolean }> = [
      { model: FREE_SCRIPT_MODEL, timeoutMs: 22000, useSchema: true },
      { model: FREE_SCRIPT_MODEL, timeoutMs: 22000, useSchema: false },
      { model: TEXT_MODEL, timeoutMs: 22000, useSchema: true },
    ];

    for (const attempt of attempts) {
      try {
        const resp = await runStoryboard(attempt.model, attempt.timeoutMs, attempt.useSchema);
        const candidate = extractStoryboardJson(resp.text || '', cleanTopic);
        if (candidate.scenes.length > 0) {
          extracted = candidate;
          break;
        }
      } catch (err) {
        lastErr = err;
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) {
          throw err;
        }
      }
    }

    if (extracted.scenes.length === 0) {
      if (lastErr) throw lastErr;
      res.status(502).json({
        error: 'Video model returned an empty storyboard. Please try again in a moment.',
      });
      return;
    }

    res.json(extracted);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 8. ElevenLabs Voices Catalog & Multi-Engine Text-to-Speech (Gemini TTS + ElevenLabs)
const ELEVENLABS_FALLBACK_VOICES = [
  { voice_id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', category: 'premade', description: 'Warm, calm, expressive narration' },
  { voice_id: '29vD33N1CtxCmqQRPOHJ', name: 'Drew', category: 'premade', description: 'Clear, balanced, well-rounded' },
  { voice_id: 'EXAVITQu4vr4xnSDxMaL', name: 'Bella', category: 'premade', description: 'Soft, articulate, friendly' },
  { voice_id: 'ErXwobaYiN019PkySvjV', name: 'Antoni', category: 'premade', description: 'Crisp, upbeat, conversational' },
  { voice_id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh', category: 'premade', description: 'Deep, confident, storytelling' },
  { voice_id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', category: 'premade', description: 'Deep, authoritative, cinematic' },
  { voice_id: 'AZnzlk1XvdvUeBnXmlld', name: 'Domi', category: 'premade', description: 'Energetic, bold, expressive' },
  { voice_id: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli', category: 'premade', description: 'Bright, youthful, clear' },
];

app.get('/api/elevenlabs/voices', async (_req, res) => {
  const apiKey = (process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) {
    res.json({ configured: false, voices: ELEVENLABS_FALLBACK_VOICES });
    return;
  }

  try {
    const resp = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: {
        'xi-api-key': apiKey,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      res.json({ configured: true, voices: ELEVENLABS_FALLBACK_VOICES });
      return;
    }
    const data = (await resp.json()) as {
      voices?: Array<{ voice_id: string; name: string; category?: string; description?: string }>;
    };
    const live = Array.isArray(data.voices) && data.voices.length > 0
      ? data.voices.map((v) => ({
          voice_id: v.voice_id,
          name: v.name,
          category: v.category || 'custom',
          description: v.description || '',
        }))
      : ELEVENLABS_FALLBACK_VOICES;
    res.json({ configured: true, voices: live });
  } catch {
    res.json({ configured: true, voices: ELEVENLABS_FALLBACK_VOICES });
  }
});

// 6c. AI Music Studio Composition Endpoint (Gemini Interactions Director + Local Multi-Stem Fallback)
app.post('/api/music', async (req, res) => {
  try {
    const {
      prompt = '',
      genre = 'Auto',
      mood = 'Auto',
      bpm = 'Auto',
      musicalKey = 'Auto',
      durationSeconds = 30,
      instrumentalOnly = false,
      language = 'English',
      customInstructions = '',
    } = req.body as {
      prompt?: string;
      genre?: MusicGenre | 'Auto';
      mood?: MusicMood | 'Auto';
      bpm?: number | 'Auto';
      musicalKey?: string | 'Auto';
      durationSeconds?: number;
      instrumentalOnly?: boolean;
      language?: AppLanguage;
      customInstructions?: string;
    };

    const cleanPrompt = (prompt || '').replace(/\r\n/g, ' ').trim();
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Describe the song, mood, instruments, or beat you want to create.' });
      return;
    }

    const baseBlueprint = composeMusicBlueprint({
      prompt: cleanPrompt,
      genre,
      mood,
      bpm,
      musicalKey,
      durationSeconds,
      instrumentalOnly,
      language,
    });

    const hasGeminiKey = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
    if (hasGeminiKey) {
      try {
        const ai = getGeminiClient();
        const cleanCustom = sanitizeCustomInstructions(customInstructions);
        const sysPrompt = appendCustomInstructions(
          'You are an award-winning music producer, composer, and lyricist. Output crisp JSON musical direction matching the requested genre, language, and mood without repetitive filler lines.',
          cleanCustom
        );

        const interaction = await Promise.race([
          ai.interactions.create({
            model: TEXT_MODEL,
            input: `Compose a song direction for: "${cleanPrompt}".
Target genre: ${genre === 'Auto' ? baseBlueprint.genre : genre}
Target mood: ${mood === 'Auto' ? baseBlueprint.mood : mood}
Duration: ${baseBlueprint.durationSeconds}s
Instrumental only: ${baseBlueprint.instrumentalOnly ? 'yes' : 'no'}
Language for lyrics (if vocal): ${language}`,
            system_instruction: sysPrompt,
            generation_config: { thinking_level: 'low' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                required: ['title', 'genre', 'mood', 'bpm', 'musicalKey', 'chordLabels', 'productionNotes'],
                properties: {
                  title: { type: 'string' },
                  genre: { type: 'string', enum: MUSIC_GENRES },
                  mood: { type: 'string', enum: MUSIC_MOODS },
                  bpm: { type: 'integer' },
                  musicalKey: { type: 'string' },
                  chordLabels: { type: 'array', items: { type: 'string' } },
                  lyrics: { type: 'string' },
                  productionNotes: { type: 'string' },
                },
              },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Music director timeout')), 8000)
          ),
        ]);

        const rawJson = (interaction.output_text || '').trim();
        if (rawJson) {
          const parsed = JSON.parse(rawJson) as Record<string, unknown>;
          const merged = sanitizeMusicBlueprint(
            {
              title: typeof parsed.title === 'string' ? parsed.title : undefined,
              genre:
                genre === 'Auto' && typeof parsed.genre === 'string'
                  ? (parsed.genre as MusicGenre)
                  : baseBlueprint.genre,
              mood:
                mood === 'Auto' && typeof parsed.mood === 'string'
                  ? (parsed.mood as MusicMood)
                  : baseBlueprint.mood,
              bpm:
                bpm === 'Auto' && typeof parsed.bpm === 'number'
                  ? parsed.bpm
                  : baseBlueprint.bpm,
              musicalKey:
                musicalKey === 'Auto' && typeof parsed.musicalKey === 'string'
                  ? parsed.musicalKey
                  : baseBlueprint.musicalKey,
              chordLabels: Array.isArray(parsed.chordLabels)
                ? parsed.chordLabels.map((c) => String(c))
                : undefined,
              lyrics: typeof parsed.lyrics === 'string' ? parsed.lyrics : undefined,
              productionNotes:
                typeof parsed.productionNotes === 'string' ? parsed.productionNotes : undefined,
              modelLabel: 'Gemini 4 Director + Multi-Stem DSP',
            },
            baseBlueprint
          );
          res.json({ blueprint: merged });
          return;
        }
      } catch {
        // Fall through cleanly to local MusicDirector composition
      }
    }

    res.json({ blueprint: baseBlueprint });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 6d. Amazon Kindle eBook & Paperback Studio Endpoints
app.post('/api/ebook', async (req, res) => {
  try {
    const {
      prompt = '',
      formatMode = 'ebook_and_paperback',
      genre = 'Auto',
      language = 'English',
      targetPages,
      targetChapters,
      penName = 'A. R. Sterling',
      trimSize = '6x9',
      paperType = 'cream',
      coverTheme = 'Editorial Noir',
      primaryMarketplace = 'Amazon.com',
      customInstructions = '',
    } = req.body as {
      prompt?: string;
      formatMode?: BookFormatMode;
      genre?: BookGenre | 'Auto';
      language?: AppLanguage;
      targetPages?: number;
      targetChapters?: number;
      penName?: string;
      trimSize?: PaperbackTrimSize;
      paperType?: PaperbackPaperType;
      coverTheme?: BookCoverTheme;
      primaryMarketplace?: 'Amazon.com' | 'Amazon.in' | 'Amazon.co.uk';
      customInstructions?: string;
    };

    const cleanPrompt = (prompt || '').replace(/\r\n/g, ' ').trim();
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Describe the book, story, or non-fiction topic you want to create.' });
      return;
    }

    const baseBook = synthesizeLocalBookManuscript({
      prompt: cleanPrompt,
      formatMode,
      genre,
      language,
      targetPages,
      targetChapters,
      penName,
      trimSize,
      paperType,
      coverTheme,
      primaryMarketplace,
    });

    const hasGeminiKey = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
    if (hasGeminiKey) {
      try {
        const ai = getGeminiClient();
        const cleanCustom = sanitizeCustomInstructions(customInstructions);
        const chapterCount = baseBook.chapters.length;
        const sysPrompt = appendCustomInstructions(
          'You are an acclaimed bestselling book author, developmental editor, and Amazon KDP publishing strategist. Write deeply informative, original, concrete, publish-ready prose tailored to the exact book topic and genre. Never repeat templates, filler sentences, or vague summaries. Include vivid scenes, concrete frameworks, real-world examples, and clear Markdown ## section subheadings.',
          cleanCustom
        );

        // Stage 1: Master Blueprint, Title Ideas, Full Amazon KDP Metadata & Chapter-by-Chapter Outline
        const outlineInteraction = await Promise.race([
          ai.interactions.create({
            model: TEXT_MODEL,
            input: `Design the complete publishing blueprint and ${chapterCount}-chapter outline for a ${baseBook.targetPages}-page Amazon KDP book (~${baseBook.targetWordCount} words at ${baseBook.kdp.trimSize}" trim).
Topic / Brief: "${cleanPrompt}"
Format: ${formatMode}
Genre: ${baseBook.genre}
Language: ${language}
Author Pen Name: ${baseBook.kdp.penName}
Marketplace: ${baseBook.kdp.primaryMarketplace}

Requirements:
1. Provide 4 authentic, genre-appropriate titleIdeas (real compelling book titles—do not force buzzwords like "Blueprint" onto fiction novels).
2. Set title, subtitle, seriesName, and a rich Amazon KDP descriptionHtml (<p><b>...</b></p>, compelling hook <p>, benefit bullets <ul><li>...</li></ul>, closing CTA <p><i>...</i></p>).
3. Provide 7 high-intent Amazon KDP SEO keywords (each <= 50 characters) and 2 accurate Amazon BISAC categories.
4. Write warm, book-specific dedication, foreword, epilogue, aboutAuthor, and a text-free coverArtPrompt.
5. Provide an outline array of exactly ${chapterCount} distinct chapters—each with a strong title, detailed 2-sentence summary, and 3 specific keyTopics/scenes to write in full prose.`,
            system_instruction: sysPrompt,
            generation_config: { thinking_level: 'low' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                required: ['title', 'titleIdeas', 'descriptionHtml', 'keywords', 'bisacCategories', 'outline'],
                properties: {
                  title: { type: 'string' },
                  subtitle: { type: 'string' },
                  seriesName: { type: 'string' },
                  titleIdeas: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['title', 'subtitle', 'hook'],
                      properties: {
                        title: { type: 'string' },
                        subtitle: { type: 'string' },
                        hook: { type: 'string' },
                      },
                    },
                  },
                  descriptionHtml: { type: 'string' },
                  keywords: { type: 'array', items: { type: 'string' } },
                  bisacCategories: { type: 'array', items: { type: 'string' } },
                  dedication: { type: 'string' },
                  foreword: { type: 'string' },
                  epilogue: { type: 'string' },
                  aboutAuthor: { type: 'string' },
                  coverArtPrompt: { type: 'string' },
                  outline: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['number', 'title', 'summary', 'keyTopics'],
                      properties: {
                        number: { type: 'integer' },
                        title: { type: 'string' },
                        summary: { type: 'string' },
                        keyTopics: { type: 'array', items: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Book outline timeout')), 18000)
          ),
        ]);

        const rawOutline = (outlineInteraction.output_text || '').trim();
        if (rawOutline) {
          const parsedOutline = JSON.parse(rawOutline) as Record<string, unknown>;
          const rawOutlines = Array.isArray(parsedOutline.outline)
            ? (parsedOutline.outline as Array<{
                number?: number;
                title?: string;
                summary?: string;
                keyTopics?: string[];
              }>)
            : [];

          const chapterTargets = baseBook.chapters.map((fallbackCh, idx) => {
            const matched = rawOutlines[idx];
            return {
              number: idx + 1,
              title: matched?.title?.trim() || fallbackCh.title,
              summary: matched?.summary?.trim() || fallbackCh.summary,
              keyTopics:
                Array.isArray(matched?.keyTopics) && matched.keyTopics.length > 0
                  ? matched.keyTopics.slice(0, 4)
                  : [fallbackCh.title],
            };
          });

          // Stage 2: Parallel batched full-prose chapter generation (3-4 chapters per batch)
          const batchSize = 4;
          const batches: typeof chapterTargets[] = [];
          for (let i = 0; i < chapterTargets.length; i += batchSize) {
            batches.push(chapterTargets.slice(i, i + batchSize));
          }

          const batchResults = await Promise.all(
            batches.slice(0, 5).map(async (batch) => {
              try {
                const chInteraction = await Promise.race([
                  ai.interactions.create({
                    model: TEXT_MODEL,
                    input: `Write complete, deep, publish-ready chapter manuscripts for the book "${String(parsedOutline.title || baseBook.kdp.title)}" (${baseBook.genre}, Language: ${language}).
Core premise: "${cleanPrompt}"

For EACH chapter below, write 700–1,000 words of rich, non-repetitive, substantive content structured with 3 clear Markdown subsections (using "## Section Heading"), vivid concrete details/examples/dialogue, actionable lists where relevant, and strong narrative flow. Do NOT write summaries or placeholders—write the actual book pages ready for Kindle & print readers.

Chapters to write:
${batch
  .map(
    (c) =>
      `- Chapter ${c.number}: "${c.title}" — ${c.summary} | Cover specifically: ${c.keyTopics.join('; ')}`
  )
  .join('\n')}`,
                    system_instruction: sysPrompt,
                    generation_config: { thinking_level: 'low' },
                    store: false,
                    response_format: {
                      type: 'text',
                      mime_type: 'application/json',
                      schema: {
                        type: 'object',
                        required: ['chapters'],
                        properties: {
                          chapters: {
                            type: 'array',
                            items: {
                              type: 'object',
                              required: ['number', 'title', 'content'],
                              properties: {
                                number: { type: 'integer' },
                                title: { type: 'string' },
                                summary: { type: 'string' },
                                content: { type: 'string' },
                              },
                            },
                          },
                        },
                      },
                    },
                  }),
                  new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('Chapter batch timeout')), 28000)
                  ),
                ]);

                const chRaw = (chInteraction.output_text || '').trim();
                if (!chRaw) return [];
                const chParsed = JSON.parse(chRaw) as {
                  chapters?: Array<{
                    number?: number;
                    title?: string;
                    summary?: string;
                    content?: string;
                  }>;
                };
                return Array.isArray(chParsed.chapters) ? chParsed.chapters : [];
              } catch {
                return [];
              }
            })
          );

          const flatGenerated = batchResults.flat();
          const finalAiChapters = chapterTargets.map((target, idx) => {
            const found =
              flatGenerated.find((g) => Number(g.number) === target.number) ||
              flatGenerated[idx];
            return {
              number: target.number,
              title: found?.title?.trim() || target.title,
              summary: found?.summary?.trim() || target.summary,
              content:
                found?.content && found.content.trim().length > 180
                  ? found.content.trim()
                  : baseBook.chapters[idx % baseBook.chapters.length].content,
            };
          });

          const merged = sanitizeGeneratedBookProject(
            {
              titleIdeas: Array.isArray(parsedOutline.titleIdeas)
                ? (parsedOutline.titleIdeas as Array<{ title?: string; subtitle?: string; hook?: string }>)
                : undefined,
              chapters: finalAiChapters,
              dedication: typeof parsedOutline.dedication === 'string' ? parsedOutline.dedication : undefined,
              foreword: typeof parsedOutline.foreword === 'string' ? parsedOutline.foreword : undefined,
              epilogue: typeof parsedOutline.epilogue === 'string' ? parsedOutline.epilogue : undefined,
              aboutAuthor: typeof parsedOutline.aboutAuthor === 'string' ? parsedOutline.aboutAuthor : undefined,
              coverArtPrompt:
                typeof parsedOutline.coverArtPrompt === 'string' ? parsedOutline.coverArtPrompt : undefined,
              kdp: {
                title: typeof parsedOutline.title === 'string' ? parsedOutline.title : undefined,
                subtitle: typeof parsedOutline.subtitle === 'string' ? parsedOutline.subtitle : undefined,
                seriesName: typeof parsedOutline.seriesName === 'string' ? parsedOutline.seriesName : undefined,
                descriptionHtml:
                  typeof parsedOutline.descriptionHtml === 'string'
                    ? parsedOutline.descriptionHtml
                    : undefined,
                keywords: Array.isArray(parsedOutline.keywords)
                  ? parsedOutline.keywords.map((k) => String(k))
                  : undefined,
                bisacCategories: Array.isArray(parsedOutline.bisacCategories)
                  ? parsedOutline.bisacCategories.map((b) => String(b))
                  : undefined,
              },
              modelLabel: 'Gemini 4 KDP Book Architect',
            },
            baseBook
          );
          res.json({ book: merged, genres: BOOK_GENRES });
          return;
        }
      } catch {
        // Fall through cleanly to deterministic topic-rich book synthesizer
      }
    }

    res.json({ book: baseBook, genres: BOOK_GENRES });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ebook/cover', async (req, res) => {
  try {
    const {
      prompt = '',
      title = 'Kindle Edition',
      theme = 'Editorial Noir',
      seed = Date.now(),
    } = req.body as {
      prompt?: string;
      title?: string;
      theme?: BookCoverTheme;
      seed?: number;
    };

    const cleanPrompt = (prompt || title || '').trim();
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Cover prompt is required.' });
      return;
    }

    const safeSeed = Number.isFinite(Number(seed)) ? Math.floor(Number(seed)) % 999999 : 4242;
    const artPrompt = `${cleanPrompt}, book cover art without any text or letters, rich atmospheric editorial lighting, ${theme} palette`;

    // 0. Try Luma Labs Photon-1 portrait cover art (3:4 Kindle proportion) when configured
    if (getLumaApiKey()) {
      try {
        const lumaCover = await generateLumaPhotonImage({
          prompt: artPrompt,
          aspectRatio: '3:4',
          model: 'photon-1',
          timeoutMs: 45000,
        });
        if (lumaCover?.imageUrl) {
          res.json({
            coverArtUrl: lumaCover.imageUrl,
            providerLabel: 'Luma Labs Photon-1 Cover Art',
          });
          return;
        }
      } catch {
        // Fall through cleanly to FLUX / photography / SVG fallback
      }
    }

    // 1. Try FLUX diffusion portrait art (800x1280 = 1:1.6 Kindle proportion)
    const encodedPrompt = encodeURIComponent(artPrompt.slice(0, 480));
    const pollinationsKey = (process.env.POLLINATIONS_API_KEY || '').trim();
    const candidates: Array<{ url: string; headers: Record<string, string>; label: string }> = [
      ...(pollinationsKey
        ? [
            {
              url: `https://gen.pollinations.ai/image/${encodedPrompt}?model=flux&width=800&height=1280&nologo=true&seed=${safeSeed}`,
              headers: { Authorization: `Bearer ${pollinationsKey}`, Accept: 'image/*' },
              label: 'FLUX Diffusion Cover Art',
            },
          ]
        : []),
      {
        url: `https://image.pollinations.ai/prompt/${encodedPrompt}?model=flux&width=800&height=1280&nologo=true&seed=${safeSeed}`,
        headers: { Accept: 'image/*' },
        label: 'FLUX Diffusion Cover Art',
      },
    ];

    for (const c of candidates) {
      try {
        const resp = await fetch(c.url, {
          headers: c.headers,
          signal: AbortSignal.timeout(9000),
        });
        if (resp.ok) {
          const ctype = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
          if (ctype.startsWith('image/')) {
            const buf = Buffer.from(await resp.arrayBuffer());
            if (buf.length >= 2048) {
              res.json({
                coverArtUrl: `data:${ctype};base64,${buf.toString('base64')}`,
                providerLabel: c.label,
              });
              return;
            }
          }
        }
      } catch {
        // Fall through cleanly to photography/SVG fallback
      }
    }

    // 2. Try curated photography search
    try {
      const photoHit = await tryRealPhotographySearch(cleanPrompt, safeSeed % 4, '9:16', new Set<string>());
      if (photoHit?.imageUrl) {
        res.json({
          coverArtUrl: photoHit.imageUrl,
          providerLabel: 'Editorial Photography Cover',
        });
        return;
      }
    } catch {
      // Fall through cleanly to bespoke SVG cover illustration
    }

    // 3. Always return a crisp bespoke SVG editorial illustration data URL (zero text so Canvas renders sharp title)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1280" width="800" height="1280">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="55%" stop-color="#1e1b4b"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="54%" r="42%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.48"/>
      <stop offset="65%" stop-color="#6366f1" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="1280" fill="url(#bg)"/>
  <circle cx="400" cy="690" r="380" fill="url(#halo)"/>
  <circle cx="400" cy="690" r="210" fill="none" stroke="#fbbf24" stroke-opacity="0.35" stroke-width="2.5"/>
  <circle cx="400" cy="690" r="140" fill="none" stroke="#fde68a" stroke-opacity="0.25" stroke-width="1.5"/>
  <path d="M0 980 Q 220 880 420 960 T 800 920 L 800 1280 L 0 1280 Z" fill="#090d16" fill-opacity="0.65"/>
</svg>`;
    const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
    res.json({
      coverArtUrl: svgDataUrl,
      providerLabel: 'NEXORA Editorial Foil Studio',
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const {
      text = '',
      voiceName = 'Kore',
      style = 'Clear, warm, articulate assistant',
      provider = 'gemini',
      elevenLabsVoiceId = '21m00Tcm4TlvDq8ikWAM',
      mode = 'single',
      secondaryVoiceName = 'Puck',
      speakerAName = 'Alex',
      speakerBName = 'Sam',
      dialogueLines = [],
      stability = 0.48,
      similarityBoost = 0.78,
    } = req.body as {
      text: string;
      voiceName?: string;
      style?: string;
      provider?: 'gemini' | 'elevenlabs';
      elevenLabsVoiceId?: string;
      mode?: 'single' | 'dialogue';
      secondaryVoiceName?: string;
      speakerAName?: string;
      speakerBName?: string;
      dialogueLines?: Array<{ speaker: string; text: string }>;
      stability?: number;
      similarityBoost?: number;
    };

    const cleanText = String(text || '')
      .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/[*_~>]/g, '')
      .trim()
      .slice(0, 2500);

    const validDialogue = Array.isArray(dialogueLines)
      ? dialogueLines
          .filter((d) => d && typeof d.text === 'string' && d.text.trim())
          .slice(0, 14)
      : [];

    if (!cleanText && validDialogue.length === 0) {
      res.status(400).json({ error: 'No speakable text provided.' });
      return;
    }

    if (provider === 'elevenlabs') {
      const elKey = (process.env.ELEVENLABS_API_KEY || '').trim();
      const hasGeminiForTts = Boolean(
        (process.env.GEMINI_API_KEY || '').trim() &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      );
      if (!elKey) {
        res.status(403).json({
          error:
            'ELEVENLABS_API_KEY is not configured. Add ELEVENLABS_API_KEY in Settings > Secrets to synthesize ElevenLabs voices, or switch Voice Engine to Gemini TTS.',
        });
        return;
      }

      const safeStability = Math.max(0, Math.min(1, Number.isFinite(Number(stability)) ? Number(stability) : 0.48));
      const safeSimilarity = Math.max(0, Math.min(1, Number.isFinite(Number(similarityBoost)) ? Number(similarityBoost) : 0.78));
      const elScript =
        cleanText ||
        validDialogue.map((d) => `${d.speaker}: ${d.text}`).join('\n').slice(0, 2500);

      const safeVoiceId = encodeURIComponent(
        (elevenLabsVoiceId || '21m00Tcm4TlvDq8ikWAM').trim()
      );
      const elResp = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${safeVoiceId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
            'xi-api-key': elKey,
          },
          body: JSON.stringify({
            text: elScript,
            model_id: 'eleven_multilingual_v2',
            voice_settings: {
              stability: safeStability,
              similarity_boost: safeSimilarity,
            },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      if (elResp.ok) {
        const arrayBuf = await elResp.arrayBuffer();
        const audioBase64 = Buffer.from(arrayBuf).toString('base64');
        res.json({
          audioBase64,
          mimeType: 'audio/mpeg',
          provider: 'elevenlabs',
        });
        return;
      }

      const errBody = await elResp.text().catch(() => '');
      let detail = `ElevenLabs API returned HTTP ${elResp.status}.`;
      try {
        const parsed = JSON.parse(errBody) as { detail?: { message?: string } | string };
        if (typeof parsed.detail === 'string') detail = parsed.detail;
        else if (parsed.detail?.message) detail = parsed.detail.message;
      } catch {
        if (errBody) detail = errBody.slice(0, 200);
      }

      const isElQuotaOrCredit =
        elResp.status === 402 ||
        elResp.status === 429 ||
        /credit|quota|limit|exceeded/i.test(detail);

      if (!hasGeminiForTts || !isElQuotaOrCredit) {
        res.status(elResp.status).json({
          error: `ElevenLabs TTS failed: ${detail}`,
        });
        return;
      }
      // Fall through seamlessly to Gemini TTS when ElevenLabs credits are exhausted
    }

    // Default: Google Gemini TTS
    getGeminiClient();
    const apiKey = process.env.GEMINI_API_KEY!;

    const makeClient = (apiVersion?: string) =>
      new GoogleGenAI({
        apiKey,
        ...(apiVersion ? { apiVersion } : {}),
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

    // Dual-speaker dialogue mode (gemini-3.8-flash-tts with automatic fallback to single-speaker TTS_MODEL)
    if (mode === 'dialogue' && validDialogue.length > 0) {
      const spkA = (speakerAName || 'Alex').trim() || 'Alex';
      const spkB = (speakerBName || 'Sam').trim() || 'Sam';
      const voiceA = voiceName || 'Kore';
      const voiceB = secondaryVoiceName || 'Puck';

      const callMultiTts = async (apiVersion?: string) => {
        const client = makeClient(apiVersion);
        return client.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [
            {
              role: 'user',
              parts: validDialogue.map((turn) => ({
                text: `${turn.speaker}: ${turn.text}`,
                speechMetadata: {
                  speaker: turn.speaker === spkB ? spkB : spkA,
                  style: style || 'Expressive, natural conversational dialogue',
                },
              })),
            },
          ],
          config: {
            abortSignal: AbortSignal.timeout(24000),
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: spkA,
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceA } },
                  },
                  {
                    speaker: spkB,
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceB } },
                  },
                ],
              },
            },
          },
        });
      };

      let multiAudio = '';
      for (const apiVer of ['v1alpha', undefined] as const) {
        try {
          const multiResponse = await withRetry(() => callMultiTts(apiVer), 1);
          multiAudio =
            multiResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || '';
          if (multiAudio) break;
        } catch (multiErr) {
          const { status } = extractErrorInfo(multiErr);
          if (status === 401 || status === 403 || status === 429) {
            throw multiErr;
          }
        }
      }

      if (multiAudio) {
        res.json({ audioBase64: multiAudio, mimeType: 'audio/wav', provider: 'gemini' });
        return;
      }
      // Graceful fall-through to single-speaker TTS_MODEL below if dual-speaker model is unavailable
    }

    const effectiveSingleText =
      cleanText ||
      validDialogue
        .map((d) => `${d.speaker}: ${d.text}`)
        .join('. ')
        .slice(0, 2500);

    // Single speaker (gemini-3.8-flash-lite-tts)
    const callTts = async (apiVersion: string | undefined, includeMetadata: boolean, includeSpeechConfig: boolean) => {
      const client = makeClient(apiVersion);
      return client.models.generateContent({
        model: TTS_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              includeMetadata
                ? { text: effectiveSingleText, speechMetadata: { style } }
                : { text: effectiveSingleText },
            ],
          },
        ],
        config: {
          abortSignal: AbortSignal.timeout(22000),
          responseModalities: ['AUDIO'],
          ...(includeSpeechConfig
            ? {
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              }
            : {}),
        },
      });
    };

    let response;
    try {
      response = await withRetry(() => callTts('v1alpha', false, true), 1);
    } catch (primaryTtsErr) {
      const { status, message } = extractErrorInfo(primaryTtsErr);
      if (status === 429 || status === 401 || status === 403 || message.includes('quota')) {
        throw primaryTtsErr;
      }
      try {
        response = await withRetry(() => callTts(undefined, true, true), 1);
      } catch {
        response = await callTts('v1alpha', false, false);
      }
    }

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      res.status(502).json({ error: 'Voice model returned empty audio.' });
      return;
    }

    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', provider: 'gemini' });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 9. Audio Transcription (gemini-3.5-transcribe with multimodal fallback)
app.post('/api/transcribe', async (req, res) => {
  try {
    const ai = getGeminiClient();
    const apiKey = process.env.GEMINI_API_KEY!;
    const { audioBase64, mimeType = 'audio/webm' } = req.body as {
      audioBase64: string;
      mimeType?: string;
    };

    if (!audioBase64) {
      res.status(400).json({ error: 'Audio data is required for transcription.' });
      return;
    }

    const transcribeContents = {
      parts: [
        {
          inlineData: {
            mimeType,
            data: audioBase64,
          },
        },
        {
          text: 'Transcribe this spoken audio accurately. Return only the transcribed words verbatim, preserving English, Hindi, or Hinglish phrases naturally without adding commentary.',
        },
      ],
    };

    const attempts: Array<{ model: string; apiVersion?: string }> = [
      { model: TRANSCRIBE_MODEL, apiVersion: 'v1alpha' },
      { model: TRANSCRIBE_MODEL },
      { model: TEXT_MODEL },
      { model: 'gemini-3.1-flash-lite' },
    ];

    let transcriptText = '';
    let lastErr: unknown = null;

    for (const attempt of attempts) {
      try {
        const client = attempt.apiVersion
          ? new GoogleGenAI({
              apiKey,
              apiVersion: attempt.apiVersion,
              httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
            })
          : ai;
        const response = await withRetry(
          () =>
            client.models.generateContent({
              model: attempt.model,
              contents: transcribeContents,
            }),
          1
        );
        transcriptText = (response.text || '').trim();
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) {
          throw err;
        }
      }
    }

    if (lastErr) {
      throw lastErr;
    }

    res.json({ text: transcriptText });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 9b. AI Auto Closed-Captions (CC) Generator from uploaded audio OR video topic/script
app.post('/api/captions', async (req, res) => {
  try {
    const ai = getGeminiClient();
    const apiKey = process.env.GEMINI_API_KEY!;
    const {
      audioBase64 = '',
      audioMimeType = 'audio/webm',
      topicOrScript = '',
      durationSeconds = 10,
      language = 'English',
    } = req.body as {
      audioBase64?: string;
      audioMimeType?: string;
      topicOrScript?: string;
      durationSeconds?: number;
      language?: string;
    };

    const safeDuration = Math.max(2, Math.min(300, Number(durationSeconds) || 10));
    let sourceText = (topicOrScript || '').trim();

    if (audioBase64 && audioBase64.trim()) {
      const transcribeContents = {
        parts: [
          {
            inlineData: {
              mimeType: audioMimeType || 'audio/webm',
              data: audioBase64.trim(),
            },
          },
          {
            text: `Transcribe all spoken words from this audio accurately in ${language} so they can be formatted into closed captions. Return only the spoken words.`,
          },
        ],
      };

      const attempts: Array<{ model: string; apiVersion?: string }> = [
        { model: TRANSCRIBE_MODEL, apiVersion: 'v1alpha' },
        { model: TRANSCRIBE_MODEL },
        { model: TEXT_MODEL },
        { model: 'gemini-3.1-flash-lite' },
      ];

      let lastErr: unknown = null;
      for (const attempt of attempts) {
        try {
          const client = attempt.apiVersion
            ? new GoogleGenAI({
                apiKey,
                apiVersion: attempt.apiVersion,
                httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
              })
            : ai;
          const resp = await withRetry(
            () =>
              client.models.generateContent({
                model: attempt.model,
                contents: transcribeContents,
              }),
            1
          );
          const transcribed = (resp.text || '').trim();
          if (transcribed) {
            sourceText = transcribed;
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          const { status } = extractErrorInfo(err);
          if (status === 401 || status === 403) {
            throw err;
          }
        }
      }

      if (lastErr && !sourceText) {
        throw lastErr;
      }
    }

    if (!sourceText) {
      res.status(400).json({ error: 'Provide either an audio/voiceover track or a script/topic to generate AI CC.' });
      return;
    }

    const schema = {
      type: Type.OBJECT,
      properties: {
        captions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              startSec: { type: Type.NUMBER },
              endSec: { type: Type.NUMBER },
              text: { type: Type.STRING },
            },
            required: ['startSec', 'endSec', 'text'],
          },
        },
      },
      required: ['captions'],
    };

    const promptText = audioBase64
      ? `Split the following transcribed spoken audio into snappy, readable short-form video closed captions (3 to 7 words per cue) spanning 0s to ${safeDuration.toFixed(1)}s. Keep timestamps strictly ascending and within [0, ${safeDuration.toFixed(1)}]. Language: ${language}.\n\nTranscript:\n${sourceText}`
      : `Create natural, punchy timed closed captions (3 to 7 words per cue) in ${language} spanning 0s to ${safeDuration.toFixed(1)}s based on the following script or video topic. If it is already a spoken script, break it accurately without skipping lines; if it is a topic, write natural voiceover caption cues.\n\nInput:\n${sourceText}`;

    const ccResponse = await generateContentWithFallback((modelName) =>
      ai.models.generateContent({
        model: modelName,
        contents: promptText,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      })
    );

    const parsed = JSON.parse(ccResponse.text || '{"captions":[]}') as {
      captions?: Array<{ startSec?: number; endSec?: number; text?: string }>;
    };

    const cleanCaptions = (Array.isArray(parsed.captions) ? parsed.captions : [])
      .map((item, idx, arr) => {
        const start = Math.max(0, Math.min(safeDuration - 0.3, Number(item.startSec) || (idx * safeDuration) / Math.max(1, arr.length)));
        const rawEnd = Number(item.endSec) || start + safeDuration / Math.max(1, arr.length);
        const end = Math.max(start + 0.35, Math.min(safeDuration, rawEnd));
        return {
          startSec: Number(start.toFixed(2)),
          endSec: Number(end.toFixed(2)),
          text: String(item.text || '').trim(),
        };
      })
      .filter((c) => c.text.length > 0);

    res.json({
      transcript: sourceText,
      captions: cleanCaptions,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

function expandHinglishVisualSubject(rawText: string): string {
  const input = (rawText || '').trim();
  const lower = input.toLowerCase();
  const hints: string[] = [];

  if (/\b(dance|dancer|dancing|taiyaari|taiyari|naach|choreo|hiphop|breakdance|bollywood|bhangra|stage|performance|groove)\b/.test(lower)) {
    hints.push('athletic stage dancer in mid-motion rehearsal under dramatic volumetric spotlights, studio mirrors, backlit mist, 35mm cinema still');
  }
  if (/\b(supercar|car|gaadi|gadi|lamborghini|ferrari|racing|drift|highway|bike|motorcycle|turbo|porsche)\b/.test(lower)) {
    hints.push('glossy aerodynamic supercar speeding along rain-slick neon highway at night, realistic reflections, headlight beams, motion blur');
  }
  if (/\b(shehar|city|street|tokyo|neon|skyline|night|bazaar|mumbai|delhi|downtown)\b/.test(lower)) {
    hints.push('cinematic metropolitan skyline with illuminated skyscrapers, wet asphalt reflections, dramatic atmospheric haze');
  }
  if (/\b(pahad|mountain|alpine|peak|jungle|forest|sunrise|sunset|nature|himalaya|barf|snow)\b/.test(lower)) {
    hints.push('majestic snow-dusted mountain peaks bathed in golden hour sunlight, drifting alpine mist, crisp natural photography');
  }
  if (/\b(samundar|ocean|sea|water|coral|reef|wave|beach|island|underwater)\b/.test(lower)) {
    hints.push('crystal clear ocean water with volumetric underwater sunbeams, dramatic coastal waves, ultra realistic nature photography');
  }
  if (/\b(chai|tea|coffee|espresso|latte|food|khana|kitchen|chef|cafe|pizza|burger)\b/.test(lower)) {
    hints.push('artisan steaming cup on warm oak table, golden rim lighting, rich dark espresso bokeh, commercial food photography');
  }
  if (/\b(cricket|football|soccer|stadium|sport|gym|workout|fitness|athlete|khiladi|match)\b/.test(lower)) {
    hints.push('dramatic night stadium floodlights, intense athletic action, flying turf spray, ultra sharp sports photography');
  }
  if (/\b(space|cosmos|galaxy|planet|nebula|rocket|chand|taare|astronaut|mars)\b/.test(lower)) {
    hints.push('deep space nebula and ringed planet illuminated by warm stellar corona, realistic spacecraft silhouette');
  }

  if (hints.length === 0) return input;
  const cleanAscii = input.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
  return `${hints.join(', ')}, concept: ${cleanAscii}`.slice(0, 320);
}

function buildEditorialSceneSvgDataUrl(
  sc: { id?: string; title?: string; prompt?: string; narration?: string },
  idx: number,
  dims: { width: number; height: number },
  style: string
): string {
  const { width: w, height: h } = dims;
  const text = `${sc.title || ''} ${sc.prompt || ''} ${sc.narration || ''} ${style}`.toLowerCase();

  const palettes = [
    { top: '#040612', mid: '#0E1736', bot: '#190E30', accent: '#38BDF8', warm: '#F59E0B', rim: '#EC4899' },
    { top: '#070316', mid: '#1D0C3C', bot: '#2A0D35', accent: '#F472B6', warm: '#22D3EE', rim: '#A855F7' },
    { top: '#020F16', mid: '#072738', bot: '#091426', accent: '#2DD4BF', warm: '#FBBF24', rim: '#38BDF8' },
    { top: '#100609', mid: '#281117', bot: '#0B1426', accent: '#FB923C', warm: '#FACC15', rim: '#F43F5E' },
  ];

  let pal = palettes[idx % palettes.length];
  type SceneMotif =
    | 'dance'
    | 'car'
    | 'tech'
    | 'sports'
    | 'food'
    | 'city'
    | 'mountain'
    | 'ocean'
    | 'space'
    | 'deck'
    | 'studio';
  let motif: SceneMotif = 'studio';

  if (
    /\b(dance|dancer|dancing|taiyaari|taiyari|naach|choreo|hiphop|breakdance|bollywood|bhangra|disco|party|concert|stage|music|dj|club|groove|performance|beat|rhythm)\b/.test(
      text
    )
  ) {
    motif = 'dance';
    pal = idx % 2 === 0
      ? { top: '#050212', mid: '#180932', bot: '#070B1A', accent: '#22D3EE', warm: '#F43F5E', rim: '#A855F7' }
      : { top: '#070312', mid: '#250A2D', bot: '#0A1022', accent: '#FACC15', warm: '#EC4899', rim: '#38BDF8' };
  } else if (
    /\b(supercar|car|gaadi|lamborghini|ferrari|racing|drift|highway|motorcycle|bike|turbo|asphalt|f1)\b/.test(
      text
    )
  ) {
    motif = 'car';
    pal = { top: '#03050D', mid: '#101432', bot: '#170A24', accent: '#22D3EE', warm: '#F43F5E', rim: '#F59E0B' };
  } else if (/\b(ocean|sea|samundar|water|coral|reef|manta|wave|marine|island|underwater|whale)\b/.test(text)) {
    motif = 'ocean';
    pal = { top: '#021020', mid: '#063254', bot: '#021628', accent: '#22D3EE', warm: '#38BDF8', rim: '#2DD4BF' };
  } else if (/\b(space|cosmos|galaxy|planet|nebula|orbit|rocket|star|lunar|astronaut|mars)\b/.test(text)) {
    motif = 'space';
    pal = { top: '#03040E', mid: '#130D32', bot: '#1D0F3B', accent: '#A855F7', warm: '#38BDF8', rim: '#F472B6' };
  } else if (/\b(mountain|pahad|alpine|peak|forest|sunset|sunrise|valley|snow|nature|desert|himalaya)\b/.test(text)) {
    motif = 'mountain';
    pal = { top: '#0A0D1E', mid: '#27234B', bot: '#10172A', accent: '#F59E0B', warm: '#FB7185', rim: '#38BDF8' };
  } else if (/\b(espresso|coffee|latte|cafe|food|chef|kitchen|pizza|burger|cooking|cake|tea|chai)\b/.test(text)) {
    motif = 'food';
    pal = { top: '#110804', mid: '#2E160B', bot: '#0C0908', accent: '#F59E0B', warm: '#FDE68A', rim: '#EA580C' };
  } else if (/\b(cricket|football|soccer|basketball|stadium|sport|sports|gym|workout|fitness|athlete|match)\b/.test(text)) {
    motif = 'sports';
    pal = { top: '#040B14', mid: '#0C2538', bot: '#06151C', accent: '#34D399', warm: '#FACC15', rim: '#38BDF8' };
  } else if (/\b(ai|tech|robot|cyber|gadget|smartphone|chip|hud|drone|futuristic|hologram|matrix|code)\b/.test(text)) {
    motif = 'tech';
    pal = { top: '#030816', mid: '#0B1E3D', bot: '#100E2B', accent: '#06B6D4', warm: '#818CF8', rim: '#22D3EE' };
  } else if (/\b(city|shehar|street|tokyo|neon|skyline|night|downtown|metropolis)\b/.test(text)) {
    motif = 'city';
    pal = { top: '#050612', mid: '#121536', bot: '#1E1033', accent: '#06B6D4', warm: '#F43F5E', rim: '#A855F7' };
  } else if (/\b(slide|deck|startup|analytics|kpi|roadmap|business|growth|chart|finance|presentation|google vids)\b/.test(text)) {
    motif = 'deck';
    pal = { top: '#050914', mid: '#0E1B38', bot: '#081022', accent: '#38BDF8', warm: '#818CF8', rim: '#2DD4BF' };
  }

  const gid = `s${idx}_${Math.abs((sc.id || 'x').split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % 999}`;
  const cx = Math.round(w * (0.5 + ((idx % 3) - 1) * 0.06));
  const cy = Math.round(h * 0.44);
  const rOrb = Math.round(Math.min(w, h) * 0.28);

  let motifLayer = '';
  if (motif === 'dance') {
    const floorY = Math.round(h * 0.72);
    const dx = Math.round(w * (0.5 + ((idx % 3) - 1) * 0.05));
    const dy = Math.round(floorY - h * 0.24);
    const scale = Math.min(w, h) / 640;
    const floorGrid = Array.from({ length: 9 }, (_, g) => {
      const gxTop = Math.round(w * (0.06 + g * 0.11));
      const gxBot = Math.round(w * (-0.3 + g * 0.2));
      return `<line x1="${gxTop}" y1="${floorY}" x2="${gxBot}" y2="${h}" stroke="${pal.accent}" stroke-width="1.3" opacity="0.28"/>`;
    }).join('');
    const eqBars = Array.from({ length: 16 }, (_, k) => {
      const barH = Math.round((0.05 + ((k * 37 + idx * 19) % 9) * 0.016) * h);
      const bx = Math.round((k * w) / 16 + w * 0.01);
      const bw = Math.max(8, Math.round((w / 16) * 0.64));
      return `<rect x="${bx}" y="${floorY - barH}" width="${bw}" height="${barH}" rx="2" fill="${k % 2 === 0 ? pal.accent : pal.warm}" opacity="0.22"/>`;
    }).join('');
    const poseArmL = idx % 2 === 0 ? 'M-18,-58 L-68,-98 L-96,-126' : 'M-18,-58 L-74,-46 L-102,-78';
    const poseArmR = idx % 2 === 0 ? 'M18,-58 L72,-78 L104,-42' : 'M18,-58 L64,-108 L84,-142';
    const poseLegL = idx % 2 === 0 ? 'M-12,18 L-42,88 L-54,148' : 'M-12,18 L-28,92 L-18,150';
    const poseLegR = idx % 2 === 0 ? 'M12,18 L48,84 L62,148' : 'M12,18 L58,76 L88,136';
    motifLayer = `
      <rect x="0" y="0" width="${w}" height="${Math.round(h * 0.048)}" fill="#040712" opacity="0.92"/>
      <polygon points="${Math.round(w * 0.15)},${Math.round(h * 0.05)} ${Math.round(w * 0.25)},${Math.round(h * 0.05)} ${Math.round(w * 0.78)},${floorY} ${Math.round(w * 0.22)},${floorY}" fill="url(#beam_${gid})"/>
      <polygon points="${Math.round(w * 0.75)},${Math.round(h * 0.05)} ${Math.round(w * 0.85)},${Math.round(h * 0.05)} ${Math.round(w * 0.78)},${floorY} ${Math.round(w * 0.22)},${floorY}" fill="url(#beamWarm_${gid})"/>
      ${eqBars}
      <rect x="0" y="${floorY}" width="${w}" height="${h - floorY}" fill="url(#floor_${gid})"/>
      <line x1="0" y1="${floorY}" x2="${w}" y2="${floorY}" stroke="${pal.accent}" stroke-width="2.5" opacity="0.82"/>
      ${floorGrid}
      <ellipse cx="${dx}" cy="${Math.round(floorY + 18 * scale)}" rx="${Math.round(145 * scale)}" ry="${Math.round(24 * scale)}" fill="${pal.accent}" opacity="0.32" filter="url(#blur_${gid})"/>
      <ellipse cx="${dx}" cy="${Math.round(floorY + 12 * scale)}" rx="${Math.round(78 * scale)}" ry="${Math.round(11 * scale)}" fill="${pal.warm}" opacity="0.52"/>
      <g transform="translate(${dx}, ${Math.round(dy + 22 * scale)}) scale(${(scale * 1.15).toFixed(2)})" filter="url(#glow_${gid})">
        <path d="M-24,-64 Q0,-76 24,-64 L18,18 L-18,18 Z" fill="#090D1C" stroke="${pal.accent}" stroke-width="3"/>
        <circle cx="0" cy="-94" r="20" fill="#090D1C" stroke="${pal.warm}" stroke-width="3"/>
        <path d="${poseArmL}" fill="none" stroke="${pal.accent}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${poseArmR}" fill="none" stroke="${pal.warm}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${poseLegL}" fill="none" stroke="${pal.rim}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${poseLegR}" fill="none" stroke="${pal.accent}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${poseArmL}" fill="none" stroke="#090D1C" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${poseArmR}" fill="none" stroke="#090D1C" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${poseLegL}" fill="none" stroke="#090D1C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${poseLegR}" fill="none" stroke="#090D1C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <circle cx="${Math.round(w * 0.16)}" cy="${Math.round(h * 0.34)}" r="${Math.round(28 * scale)}" fill="${pal.warm}" opacity="0.22" filter="url(#blur_${gid})"/>
      <circle cx="${Math.round(w * 0.84)}" cy="${Math.round(h * 0.28)}" r="${Math.round(36 * scale)}" fill="${pal.accent}" opacity="0.22" filter="url(#blur_${gid})"/>
    `;
  } else if (motif === 'car') {
    const roadY = Math.round(h * 0.62);
    const scale = Math.min(w, h) / 640;
    const towers = [0.05, 0.15, 0.26, 0.67, 0.77, 0.88].map((rx, k) => {
      const tx = Math.round(w * rx);
      const tw = Math.round(w * 0.085);
      const th = Math.round(h * (0.22 + (k % 3) * 0.09));
      const ty = roadY - th;
      return `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="#070B18" stroke="${k % 2 === 0 ? pal.accent : pal.warm}" stroke-width="1.2" opacity="0.92"/>
              <line x1="${tx + 6}" y1="${ty + 18}" x2="${tx + tw - 6}" y2="${ty + 18}" stroke="${pal.accent}" stroke-width="2" opacity="0.55"/>
              <line x1="${tx + 6}" y1="${ty + 36}" x2="${tx + tw - 6}" y2="${ty + 36}" stroke="${pal.warm}" stroke-width="2" opacity="0.45"/>`;
    }).join('');
    const carX = Math.round(w * 0.5);
    const carY = Math.round(h * 0.73);
    motifLayer = `
      ${towers}
      <rect x="0" y="${roadY}" width="${w}" height="${h - roadY}" fill="url(#floor_${gid})"/>
      <line x1="0" y1="${roadY}" x2="${w}" y2="${roadY}" stroke="${pal.accent}" stroke-width="2.5" opacity="0.8"/>
      <line x1="${Math.round(w * 0.5)}" y1="${roadY}" x2="${Math.round(w * 0.06)}" y2="${h}" stroke="${pal.accent}" stroke-width="2.5" opacity="0.45"/>
      <line x1="${Math.round(w * 0.5)}" y1="${roadY}" x2="${Math.round(w * 0.94)}" y2="${h}" stroke="${pal.warm}" stroke-width="2.5" opacity="0.45"/>
      <ellipse cx="${carX}" cy="${Math.round(carY + 34 * scale)}" rx="${Math.round(165 * scale)}" ry="${Math.round(28 * scale)}" fill="${pal.accent}" opacity="0.35" filter="url(#blur_${gid})"/>
      <g transform="translate(${carX}, ${carY}) scale(${(scale * 1.15).toFixed(2)})" filter="url(#glow_${gid})">
        <path d="M-155,10 L-138,-22 L-65,-34 L-12,-66 L76,-64 L132,-26 L160,-6 L152,22 L-148,22 Z" fill="#0B132B" stroke="${pal.accent}" stroke-width="3"/>
        <path d="M-42,-32 L-4,-58 L64,-56 L108,-26 Z" fill="#1E293B" stroke="${pal.warm}" stroke-width="2"/>
        <circle cx="-94" cy="20" r="24" fill="#050812" stroke="#CBD5E1" stroke-width="4"/>
        <circle cx="96" cy="20" r="24" fill="#050812" stroke="#CBD5E1" stroke-width="4"/>
        <ellipse cx="145" cy="-6" rx="14" ry="6" fill="#E0F2FE"/>
        <ellipse cx="-146" cy="-4" rx="10" ry="5" fill="#F43F5E"/>
      </g>
    `;
  } else if (motif === 'sports') {
    const fieldY = Math.round(h * 0.66);
    const scale = Math.min(w, h) / 680;
    motifLayer = `
      <rect x="${Math.round(w * 0.12)}" y="${Math.round(h * 0.12)}" width="${Math.round(14 * scale)}" height="${fieldY - Math.round(h * 0.12)}" fill="#0B1324"/>
      <rect x="${Math.round(w * 0.86)}" y="${Math.round(h * 0.12)}" width="${Math.round(14 * scale)}" height="${fieldY - Math.round(h * 0.12)}" fill="#0B1324"/>
      <polygon points="${Math.round(w * 0.13)},${Math.round(h * 0.14)} ${Math.round(w * 0.72)},${fieldY} ${Math.round(w * 0.18)},${fieldY}" fill="url(#beam_${gid})"/>
      <polygon points="${Math.round(w * 0.87)},${Math.round(h * 0.14)} ${Math.round(w * 0.82)},${fieldY} ${Math.round(w * 0.28)},${fieldY}" fill="url(#beamWarm_${gid})"/>
      <path d="M0,${fieldY} Q${Math.round(w * 0.5)},${Math.round(h * 0.52)} ${w},${fieldY} L${w},${h} L0,${h} Z" fill="#041F19"/>
      <line x1="0" y1="${fieldY}" x2="${w}" y2="${fieldY}" stroke="${pal.accent}" stroke-width="2.5" opacity="0.75"/>
      <ellipse cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.8)}" rx="${Math.round(w * 0.28)}" ry="${Math.round(h * 0.08)}" fill="none" stroke="${pal.accent}" stroke-width="2.5" opacity="0.48"/>
      <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.45)}" r="${Math.round(42 * scale)}" fill="#0B1324" stroke="${pal.warm}" stroke-width="3.5" filter="url(#glow_${gid})"/>
      <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.45)}" r="${Math.round(18 * scale)}" fill="${pal.accent}" opacity="0.35"/>
    `;
  } else if (motif === 'food') {
    const scale = Math.min(w, h) / 680;
    const tableY = Math.round(h * 0.72);
    const cupX = Math.round(w * 0.5);
    const cupY = Math.round(h * 0.6);
    motifLayer = `
      <circle cx="${cupX}" cy="${Math.round(h * 0.44)}" r="${Math.round(170 * scale)}" fill="${pal.accent}" opacity="0.2" filter="url(#blur_${gid})"/>
      <path d="M${cupX - Math.round(28 * scale)},${cupY - Math.round(70 * scale)} Q${cupX - Math.round(52 * scale)},${cupY - Math.round(145 * scale)} ${cupX - Math.round(14 * scale)},${cupY - Math.round(215 * scale)}" fill="none" stroke="#FDE68A" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
      <path d="M${cupX + Math.round(18 * scale)},${cupY - Math.round(75 * scale)} Q${cupX + Math.round(48 * scale)},${cupY - Math.round(150 * scale)} ${cupX + Math.round(12 * scale)},${cupY - Math.round(225 * scale)}" fill="none" stroke="${pal.accent}" stroke-width="3.5" stroke-linecap="round" opacity="0.5"/>
      <rect x="0" y="${tableY}" width="${w}" height="${h - tableY}" fill="#140B06"/>
      <line x1="0" y1="${tableY}" x2="${w}" y2="${tableY}" stroke="${pal.accent}" stroke-width="2" opacity="0.6"/>
      <g transform="translate(${cupX}, ${cupY}) scale(${scale.toFixed(2)})" filter="url(#glow_${gid})">
        <ellipse cx="0" cy="95" rx="135" ry="22" fill="#291408" stroke="${pal.accent}" stroke-width="2.5"/>
        <path d="M-85,-42 L85,-42 L62,78 C54,96 -54,96 -62,78 Z" fill="#1C100B" stroke="${pal.warm}" stroke-width="3"/>
        <path d="M80,-20 C125,-20 125,42 72,42" fill="none" stroke="${pal.warm}" stroke-width="10" stroke-linecap="round"/>
        <ellipse cx="0" cy="-42" rx="85" ry="20" fill="${pal.accent}"/>
        <ellipse cx="0" cy="-42" rx="64" ry="13" fill="#FDE68A" opacity="0.82"/>
      </g>
    `;
  } else if (motif === 'tech') {
    const scale = Math.min(w, h) / 680;
    motifLayer = `
      <g opacity="0.22" stroke="${pal.accent}" stroke-width="1.2">
        <line x1="${Math.round(w * 0.2)}" y1="0" x2="${Math.round(w * 0.2)}" y2="${h}"/>
        <line x1="${Math.round(w * 0.8)}" y1="0" x2="${Math.round(w * 0.8)}" y2="${h}"/>
        <line x1="0" y1="${Math.round(h * 0.25)}" x2="${w}" y2="${Math.round(h * 0.25)}"/>
        <line x1="0" y1="${Math.round(h * 0.72)}" x2="${w}" y2="${Math.round(h * 0.72)}"/>
      </g>
      <circle cx="${cx}" cy="${cy}" r="${Math.round(145 * scale)}" fill="none" stroke="${pal.accent}" stroke-width="3" stroke-dasharray="18 10" opacity="0.72"/>
      <circle cx="${cx}" cy="${cy}" r="${Math.round(105 * scale)}" fill="none" stroke="${pal.warm}" stroke-width="2" opacity="0.65"/>
      <polygon points="${cx},${cy - Math.round(78 * scale)} ${cx + Math.round(72 * scale)},${cy} ${cx},${cy + Math.round(78 * scale)} ${cx - Math.round(72 * scale)},${cy}" fill="#0C1732" stroke="${pal.accent}" stroke-width="3.5" filter="url(#glow_${gid})"/>
      <circle cx="${cx}" cy="${cy}" r="${Math.round(24 * scale)}" fill="${pal.accent}" opacity="0.85"/>
    `;
  } else if (motif === 'mountain') {
    motifLayer = `
      <circle cx="${cx}" cy="${Math.round(h * 0.34)}" r="${Math.round(rOrb * 0.65)}" fill="${pal.warm}" opacity="0.34" filter="url(#blur_${gid})"/>
      <circle cx="${cx}" cy="${Math.round(h * 0.34)}" r="${Math.round(rOrb * 0.28)}" fill="#FDE68A" opacity="0.9"/>
      <polygon points="0,${Math.round(h * 0.74)} ${Math.round(w * 0.24)},${Math.round(h * 0.4)} ${Math.round(w * 0.48)},${Math.round(h * 0.65)} ${Math.round(w * 0.72)},${Math.round(h * 0.34)} ${w},${Math.round(h * 0.62)} ${w},${h} 0,${h}" fill="#111A36"/>
      <polygon points="${Math.round(w * 0.24)},${Math.round(h * 0.4)} ${Math.round(w * 0.31)},${Math.round(h * 0.49)} ${Math.round(w * 0.22)},${Math.round(h * 0.48)} ${Math.round(w * 0.17)},${Math.round(h * 0.52)}" fill="#E0F2FE" opacity="0.78"/>
      <polygon points="${Math.round(w * 0.72)},${Math.round(h * 0.34)} ${Math.round(w * 0.8)},${Math.round(h * 0.45)} ${Math.round(w * 0.71)},${Math.round(h * 0.44)} ${Math.round(w * 0.65)},${Math.round(h * 0.47)}" fill="#FDE68A" opacity="0.74"/>
      <path d="M0,${Math.round(h * 0.8)} Q${Math.round(w * 0.34)},${Math.round(h * 0.62)} ${Math.round(w * 0.62)},${Math.round(h * 0.76)} T${w},${Math.round(h * 0.68)} L${w},${h} L0,${h} Z" fill="#050914"/>
    `;
  } else if (motif === 'ocean') {
    motifLayer = `
      <ellipse cx="${cx}" cy="${Math.round(h * 0.16)}" rx="${Math.round(w * 0.42)}" ry="${Math.round(h * 0.14)}" fill="${pal.accent}" opacity="0.24" filter="url(#blur_${gid})"/>
      <polygon points="${Math.round(w * 0.26)},0 ${Math.round(w * 0.42)},0 ${Math.round(w * 0.66)},${h} ${Math.round(w * 0.16)},${h}" fill="url(#beam_${gid})"/>
      <polygon points="${Math.round(w * 0.56)},0 ${Math.round(w * 0.72)},0 ${Math.round(w * 0.92)},${h} ${Math.round(w * 0.46)},${h}" fill="url(#beamWarm_${gid})"/>
      <path d="M${Math.round(w * 0.36)},${Math.round(h * 0.46)} Q${Math.round(w * 0.5)},${Math.round(h * 0.36)} ${Math.round(w * 0.64)},${Math.round(h * 0.44)} Q${Math.round(w * 0.52)},${Math.round(h * 0.52)} ${Math.round(w * 0.36)},${Math.round(h * 0.46)} Z" fill="#0B3B5A" stroke="${pal.accent}" stroke-width="2.5"/>
      <path d="M0,${Math.round(h * 0.72)} C${Math.round(w * 0.3)},${Math.round(h * 0.6)} ${Math.round(w * 0.65)},${Math.round(h * 0.78)} ${w},${Math.round(h * 0.66)} L${w},${h} L0,${h} Z" fill="#04263D"/>
      <path d="M0,${Math.round(h * 0.82)} C${Math.round(w * 0.28)},${Math.round(h * 0.74)} ${Math.round(w * 0.72)},${Math.round(h * 0.88)} ${w},${Math.round(h * 0.78)} L${w},${h} L0,${h} Z" fill="#02101D"/>
    `;
  } else if (motif === 'space') {
    motifLayer = `
      <circle cx="${cx}" cy="${cy}" r="${Math.round(rOrb * 1.15)}" fill="${pal.accent}" opacity="0.22" filter="url(#blur_${gid})"/>
      <circle cx="${cx}" cy="${cy}" r="${rOrb}" fill="url(#orb_${gid})" opacity="0.96"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(rOrb * 1.65)}" ry="${Math.round(rOrb * 0.34)}" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${pal.accent}" stroke-width="3" opacity="0.72"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(rOrb * 1.92)}" ry="${Math.round(rOrb * 0.44)}" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${pal.warm}" stroke-width="1.5" opacity="0.45"/>
      <circle cx="${Math.round(w * 0.16)}" cy="${Math.round(h * 0.2)}" r="2.5" fill="#FFFFFF" opacity="0.9"/>
      <circle cx="${Math.round(w * 0.84)}" cy="${Math.round(h * 0.18)}" r="3" fill="#FFFFFF" opacity="0.85"/>
      <circle cx="${Math.round(w * 0.24)}" cy="${Math.round(h * 0.74)}" r="2" fill="${pal.warm}" opacity="0.9"/>
      <circle cx="${Math.round(w * 0.78)}" cy="${Math.round(h * 0.72)}" r="2.5" fill="${pal.accent}" opacity="0.9"/>
    `;
  } else if (motif === 'city') {
    const roadY = Math.round(h * 0.68);
    const towers = [0.05, 0.16, 0.28, 0.44, 0.62, 0.76, 0.88].map((rx, k) => {
      const tx = Math.round(w * rx);
      const tw = Math.round(w * 0.09);
      const th = Math.round(h * (0.22 + ((k + idx) % 3) * 0.1));
      const ty = roadY - th;
      return `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="#080C1E" stroke="${k % 2 === 0 ? pal.accent : pal.warm}" stroke-width="1.4"/>
              <rect x="${tx + 8}" y="${ty + 14}" width="${Math.max(8, tw - 16)}" height="5" fill="${k % 2 === 0 ? pal.accent : pal.warm}" opacity="0.55"/>
              <rect x="${tx + 8}" y="${ty + 28}" width="${Math.max(8, tw - 16)}" height="5" fill="#FDE68A" opacity="0.45"/>`;
    }).join('');
    motifLayer = `
      ${towers}
      <path d="M0,${roadY} L${w},${roadY} L${w},${h} L0,${h} Z" fill="url(#floor_${gid})"/>
      <line x1="0" y1="${roadY}" x2="${w}" y2="${roadY}" stroke="${pal.accent}" stroke-width="2.5" opacity="0.82"/>
      <path d="M${Math.round(w * 0.5)},${roadY} L${Math.round(w * 0.14)},${h} M${Math.round(w * 0.5)},${roadY} L${Math.round(w * 0.86)},${h}" stroke="${pal.warm}" stroke-width="2.5" opacity="0.55"/>
    `;
  } else if (motif === 'deck') {
    const cxCard = Math.round(w * 0.74);
    const cyCard = Math.round(h * 0.48);
    motifLayer = `
      <g opacity="0.2" stroke="${pal.accent}" stroke-width="1">
        <line x1="${Math.round(w * 0.56)}" y1="0" x2="${Math.round(w * 0.56)}" y2="${h}"/>
        <line x1="${Math.round(w * 0.78)}" y1="0" x2="${Math.round(w * 0.78)}" y2="${h}"/>
        <line x1="0" y1="${Math.round(h * 0.34)}" x2="${w}" y2="${Math.round(h * 0.34)}"/>
        <line x1="0" y1="${Math.round(h * 0.66)}" x2="${w}" y2="${Math.round(h * 0.66)}"/>
      </g>
      <circle cx="${cxCard}" cy="${cyCard}" r="${Math.round(rOrb * 0.96)}" fill="none" stroke="${pal.accent}" stroke-width="2.5" opacity="0.45"/>
      <rect x="${cxCard - 95}" y="${cyCard - 70}" width="190" height="140" rx="14" fill="#0C1732" stroke="${pal.accent}" stroke-width="2" opacity="0.92" filter="url(#glow_${gid})"/>
      <polyline points="${cxCard - 70},${cyCard + 36} ${cxCard - 25},${cyCard + 8} ${cxCard + 18},${cyCard + 20} ${cxCard + 68},${cyCard - 34}" fill="none" stroke="${pal.warm}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${cxCard + 68}" cy="${cyCard - 34}" r="6" fill="${pal.accent}"/>
    `;
  } else {
    const floorY = Math.round(h * 0.72);
    const scale = Math.min(w, h) / 680;
    motifLayer = `
      <polygon points="${Math.round(w * 0.16)},0 ${Math.round(w * 0.34)},0 ${Math.round(w * 0.68)},${floorY} ${Math.round(w * 0.24)},${floorY}" fill="url(#beam_${gid})"/>
      <polygon points="${Math.round(w * 0.66)},0 ${Math.round(w * 0.84)},0 ${Math.round(w * 0.76)},${floorY} ${Math.round(w * 0.32)},${floorY}" fill="url(#beamWarm_${gid})"/>
      <rect x="0" y="${floorY}" width="${w}" height="${h - floorY}" fill="url(#floor_${gid})"/>
      <line x1="0" y1="${floorY}" x2="${w}" y2="${floorY}" stroke="${pal.accent}" stroke-width="2.5" opacity="0.78"/>
      <ellipse cx="${cx}" cy="${Math.round(floorY + 12 * scale)}" rx="${Math.round(135 * scale)}" ry="${Math.round(20 * scale)}" fill="${pal.accent}" opacity="0.28" filter="url(#blur_${gid})"/>
      <circle cx="${cx}" cy="${cy}" r="${Math.round(125 * scale)}" fill="none" stroke="${pal.accent}" stroke-width="2.5" stroke-dasharray="22 10" opacity="0.58"/>
      <polygon points="${cx},${cy - Math.round(86 * scale)} ${cx + Math.round(82 * scale)},${cy} ${cx},${cy + Math.round(86 * scale)} ${cx - Math.round(82 * scale)},${cy}" fill="#091328" stroke="${pal.warm}" stroke-width="3" filter="url(#glow_${gid})"/>
      <circle cx="${cx}" cy="${cy}" r="${Math.round(32 * scale)}" fill="${pal.accent}" opacity="0.85"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg_${gid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.top}"/>
      <stop offset="52%" stop-color="${pal.mid}"/>
      <stop offset="100%" stop-color="${pal.bot}"/>
    </linearGradient>
    <linearGradient id="floor_${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0B1328"/>
      <stop offset="45%" stop-color="#050814"/>
      <stop offset="100%" stop-color="#020309"/>
    </linearGradient>
    <linearGradient id="beam_${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${pal.accent}" stop-opacity="0.02"/>
    </linearGradient>
    <linearGradient id="beamWarm_${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.warm}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${pal.warm}" stop-opacity="0.02"/>
    </linearGradient>
    <radialGradient id="orb_${gid}" cx="38%" cy="35%" r="65%">
      <stop offset="0%" stop-color="${pal.warm}"/>
      <stop offset="55%" stop-color="${pal.accent}"/>
      <stop offset="100%" stop-color="${pal.bot}"/>
    </radialGradient>
    <filter id="blur_${gid}" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="16"/>
    </filter>
    <filter id="glow_${gid}" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="0" stdDeviation="10" flood-color="${pal.accent}" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg_${gid})"/>
  ${motifLayer}
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function extractVisualPhotoQueries(rawText: string, sceneIdx: number): string[] {
  const lower = (rawText || '').toLowerCase();
  const domainGroups: Array<{ re: RegExp; queries: string[] }> = [
    {
      re: /\b(dance|dancer|dancing|taiyaari|taiyari|naach|choreo|hiphop|breakdance|bollywood|bhangra|disco|party|concert|stage|dj|club|groove|performance|beat|rhythm)\b/,
      queries: ['stage dancer', 'hip hop dance', 'concert spotlight', 'modern dance'],
    },
    {
      re: /\b(supercar|car|gaadi|lamborghini|ferrari|racing|drift|highway|motorcycle|bike|turbo|asphalt|f1|porsche|bugatti)\b/,
      queries: ['sports car', 'racing car', 'supercar night', 'highway road'],
    },
    {
      re: /\b(ocean|sea|samundar|water|coral|reef|manta|wave|marine|island|underwater|whale|coastal)\b/,
      queries: ['coral reef', 'ocean wave', 'underwater sea', 'tropical coast'],
    },
    {
      re: /\b(space|cosmos|galaxy|planet|nebula|orbit|rocket|star|lunar|astronaut|mars|satellite)\b/,
      queries: ['rocket launch', 'galaxy nebula', 'satellite earth', 'astronaut space'],
    },
    {
      re: /\b(mountain|pahad|alpine|peak|forest|sunset|sunrise|valley|snow|nature|desert|himalaya)\b/,
      queries: ['mountain peak', 'snowy alps', 'sunset valley', 'forest sunlight'],
    },
    {
      re: /\b(espresso|coffee|latte|cafe|food|chef|kitchen|pizza|burger|cooking|cake|tea|chai)\b/,
      queries: ['espresso coffee', 'latte art', 'cafe barista', 'artisan food'],
    },
    {
      re: /\b(cricket|football|soccer|basketball|stadium|sport|sports|gym|workout|fitness|athlete|match)\b/,
      queries: ['stadium lights', 'football match', 'athlete training', 'cricket stadium'],
    },
    {
      re: /\b(tokyo|cyberpunk|neon|city|shehar|skyline|night|downtown|metropolis|street)\b/,
      queries: ['neon city', 'tokyo night', 'city skyline', 'urban street'],
    },
    {
      re: /\b(ai|tech|robot|cyber|gadget|smartphone|chip|hud|drone|futuristic|hologram|matrix|code)\b/,
      queries: ['futuristic technology', 'data center', 'circuit board', 'modern robotics'],
    },
    {
      re: /\b(slide|deck|startup|analytics|kpi|roadmap|business|growth|chart|finance|presentation|google vids|climate)\b/,
      queries: ['modern architecture', 'solar energy', 'tech conference', 'city skyline'],
    },
  ];

  const out: string[] = [];
  for (const grp of domainGroups) {
    if (grp.re.test(lower)) {
      const len = grp.queries.length;
      out.push(grp.queries[sceneIdx % len]);
      out.push(grp.queries[(sceneIdx + 1) % len]);
    }
  }

  const stopWords = new Set([
    'photorealistic', 'cinematic', 'vertical', 'widescreen', 'drama', 'dramatic', 'lighting',
    'ultra', 'detailed', 'depth', 'field', 'watermark', 'text', 'scene', 'style', 'realistic',
    'studio', 'backdrop', 'frame', 'film', 'shot', 'video', 'shorts', 'youtube', 'meta', 'zsky',
    'google', 'vids', 'with', 'from', 'that', 'this', 'into', 'over', 'your', 'about', 'for', 'and',
    'the', 'high', 'energy', 'motion', 'camera', 'orbit', 'neon', 'vibrant', 'modern', 'create',
    'make', 'build', 'generate', 'taiyaari', 'taiyari', 'kaise', 'kare', 'mein',
  ]);
  const tokens = (rawText || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));
  const uniqueTokens = Array.from(new Set(tokens));
  if (uniqueTokens.length >= 2) {
    const start = (sceneIdx * 2) % Math.max(1, uniqueTokens.length - 1);
    const pair = uniqueTokens.slice(start, start + 2).join(' ');
    if (pair) out.push(pair);
    const firstPair = uniqueTokens.slice(0, 2).join(' ');
    if (firstPair && firstPair !== pair) out.push(firstPair);
  } else if (uniqueTokens.length === 1) {
    out.push(uniqueTokens[0]);
  }

  if (out.length === 0) {
    const defaults = ['cinematic landscape', 'city night', 'modern stage', 'abstract light'];
    out.push(defaults[sceneIdx % defaults.length]);
  }

  return Array.from(new Set(out)).slice(0, 4);
}

async function fetchImageAsBase64DataUrl(
  imageUrl: string,
  timeoutMs = 8000
): Promise<string | null> {
  if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return null;
  if (/\.svg(\?|$)/i.test(imageUrl)) return null;
  try {
    const resp = await fetch(imageUrl, {
      method: 'GET',
      headers: {
        Accept: 'image/jpeg,image/png,image/webp,image/*;q=0.8',
        'User-Agent': 'NEXORA-AI/1.0 (https://nexora.ai)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) return null;
    const rawType = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!rawType.startsWith('image/') || rawType.includes('svg')) return null;
    const bytes = Buffer.from(await resp.arrayBuffer());
    if (bytes.length < 4096 || bytes.length > 6 * 1024 * 1024) return null;
    return `data:${rawType};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

async function tryRealPhotographySearch(
  rawText: string,
  sceneIdx: number,
  aspectRatio: string,
  usedUrls: Set<string>
): Promise<{ imageUrl: string; model: string } | null> {
  const queries = extractVisualPhotoQueries(rawText, sceneIdx);
  const preferPortrait = aspectRatio === '9:16';

  for (const q of queries) {
    try {
      const ovResp = await fetch(
        `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=12`,
        {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'NEXORA-AI/1.0 (https://nexora.ai)',
          },
          signal: AbortSignal.timeout(7000),
        }
      );
      if (ovResp.ok) {
        const ovData = (await ovResp.json().catch(() => ({}))) as {
          results?: Array<{
            url?: string;
            thumbnail?: string;
            width?: number;
            height?: number;
            filetype?: string;
          }>;
        };
        const results = Array.isArray(ovData.results) ? ovData.results : [];
        const scored = results
          .filter((item) => {
            const url = item.url || '';
            if (!/^https?:\/\//i.test(url)) return false;
            if (/\.svg(\?|$)/i.test(url) || (item.filetype || '').toLowerCase() === 'svg') return false;
            if (usedUrls.has(url)) return false;
            if (typeof item.width === 'number' && item.width < 420) return false;
            if (typeof item.height === 'number' && item.height < 320) return false;
            return true;
          })
          .sort((a, b) => {
            const aW = a.width || 1000;
            const aH = a.height || 1000;
            const bW = b.width || 1000;
            const bH = b.height || 1000;
            const aFit = preferPortrait ? (aH >= aW * 0.9 ? 1 : 0) : aW >= aH ? 1 : 0;
            const bFit = preferPortrait ? (bH >= bW * 0.9 ? 1 : 0) : bW >= bH ? 1 : 0;
            if (aFit !== bFit) return bFit - aFit;
            return bW * bH - aW * aH;
          });

        for (const candidate of scored.slice(0, 3)) {
          const url = candidate.url!;
          if (usedUrls.has(url)) continue;
          usedUrls.add(url);
          const dataUrl = await fetchImageAsBase64DataUrl(url, 7500);
          if (dataUrl) {
            return { imageUrl: dataUrl, model: 'openverse-photo' };
          }
        }
      }
    } catch {
      // Try next query or Wikimedia
    }
  }

  for (const q of queries.slice(0, 2)) {
    try {
      const wpResp = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=6&prop=pageimages&piprop=original|thumbnail&pithumbsize=1280&format=json`,
        {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'NEXORA-AI/1.0 (https://nexora.ai)',
          },
          signal: AbortSignal.timeout(7000),
        }
      );
      if (wpResp.ok) {
        const wpData = (await wpResp.json().catch(() => ({}))) as {
          query?: {
            pages?: Record<
              string,
              { original?: { source?: string }; thumbnail?: { source?: string } }
            >;
          };
        };
        const pages = wpData.query?.pages ? Object.values(wpData.query.pages) : [];
        for (const p of pages) {
          const url = p.thumbnail?.source || p.original?.source || '';
          if (!url || !/^https?:\/\//i.test(url)) continue;
          if (/\.svg(\?|$)|flag|logo|icon|map_of/i.test(url)) continue;
          if (usedUrls.has(url)) continue;
          usedUrls.add(url);
          const dataUrl = await fetchImageAsBase64DataUrl(url, 7500);
          if (dataUrl) {
            return { imageUrl: dataUrl, model: 'wikimedia-photo' };
          }
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  return null;
}

// 9b. Scene Images for Shorts & Slideshows:
//     1) Gemini Native Image Generation (gemini-2.5-flash-image -> gemini-3.1-flash-lite-image) using existing GEMINI_API_KEY
//     2) Optional Pollinations.ai Flux (https://gen.pollinations.ai/image/{prompt}?model=flux + Bearer POLLINATIONS_API_KEY)
//     3) Clean Illustrated SVG Scene Frame fallback when Pollinations key is missing or HTTP 402 is returned
app.post('/api/video/scene-images', async (req, res) => {
  try {
    const {
      aspectRatio = '16:9',
      style = 'Photorealistic Cinema',
      videoType = 'shorts',
      scenes = [],
    } = req.body as {
      aspectRatio?: string;
      style?: string;
      videoType?: string;
      scenes: Array<{ id?: string; title?: string; prompt?: string }>;
    };

    if (!Array.isArray(scenes) || scenes.length === 0) {
      res.status(400).json({ error: 'At least one scene prompt is required.' });
      return;
    }

    const validRatio =
      aspectRatio === '9:16'
        ? '9:16'
        : aspectRatio === '1:1'
          ? '1:1'
          : '16:9';
    const dims =
      validRatio === '9:16'
        ? { width: 720, height: 1280 }
        : validRatio === '1:1'
          ? { width: 1024, height: 1024 }
          : { width: 1280, height: 720 };

    const isShorts = videoType === 'shorts' || validRatio === '9:16';
    const isSlideshow = videoType === 'presentation_slideshow';
    const limitedScenes = scenes.slice(0, 6);
    const seedBase = Math.floor(Date.now() % 100000);
    const hasGeminiKey = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
    const pollinationsKey = (process.env.POLLINATIONS_API_KEY || '').trim();
    const ai = hasGeminiKey ? getGeminiClient() : null;

    const buildScenePrompt = (sc: { title?: string; prompt?: string }, idx: number): string => {
      const base = (sc.prompt || sc.title || `Scene ${idx + 1}`)
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 260);
      if (isShorts) {
        return `Photorealistic vertical 9:16 cinematic frame, dramatic studio lighting, ultra-detailed photography, shallow depth of field, no text, no watermark: ${base}, ${style}`;
      }
      if (isSlideshow) {
        return `Clean executive widescreen photography, dark architectural studio backdrop with negative space on left for typography, ultra sharp, no embedded text, no watermark: ${base}, ${style}`;
      }
      return `Photorealistic cinematic film still, volumetric lighting, rich atmospheric depth, ultra-detailed textures, no text, no watermark: ${base}, ${style}`;
    };

    let lumaQuotaExhausted = !getLumaApiKey();
    let geminiQuotaExhausted = !ai;
    let pollinationsBlocked = !pollinationsKey;
    const usedPhotoUrls = new Set<string>();

    const tryLumaPhotonSceneImage = async (
      fullPrompt: string
    ): Promise<{ imageUrl: string; model: string } | null> => {
      if (lumaQuotaExhausted) return null;
      try {
        const hit = await generateLumaPhotonImage({
          prompt: fullPrompt,
          aspectRatio: validRatio,
          model: 'photon-flash-1',
          timeoutMs: 32000,
        });
        if (hit?.imageUrl) {
          return { imageUrl: hit.imageUrl, model: `luma/${hit.model}` };
        }
      } catch (err) {
        const info = extractErrorInfo(err);
        if (info.status === 401 || info.status === 402 || info.status === 403 || info.status === 429) {
          lumaQuotaExhausted = true;
        }
      }
      return null;
    };

    const tryGeminiNativeImage = async (
      fullPrompt: string
    ): Promise<{ imageUrl: string; model: string } | null> => {
      if (!ai || geminiQuotaExhausted) return null;
      const models = ['gemini-2.5-flash-image', 'gemini-3.1-flash-lite-image'];
      for (const modelName of models) {
        try {
          const resp = await ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [{ text: fullPrompt }],
            },
            config: {
              abortSignal: AbortSignal.timeout(25000),
              imageConfig: {
                aspectRatio: validRatio,
              },
            },
          });
          for (const part of resp.candidates?.[0]?.content?.parts ?? []) {
            if (part.thought) continue;
            if (part.inlineData?.data) {
              const mime = part.inlineData.mimeType || 'image/png';
              return {
                imageUrl: `data:${mime};base64,${part.inlineData.data}`,
                model: modelName,
              };
            }
          }
        } catch (err) {
          const info = extractErrorInfo(err);
          const lower = info.message.toLowerCase();
          if (
            info.status === 401 ||
            info.status === 402 ||
            info.status === 403 ||
            info.status === 429 ||
            /quota|billing|paid|tier|permission|exceeded|exhausted/.test(lower)
          ) {
            geminiQuotaExhausted = true;
            return null;
          }
          // Try next Gemini image model on 404/NOT_FOUND
        }
      }
      return null;
    };

    const tryPollinationsFlux = async (
      fullPrompt: string,
      seed: number
    ): Promise<{ imageUrl: string; model: string } | null> => {
      const translated = expandHinglishVisualSubject(fullPrompt).slice(0, 260);
      const enc = encodeURIComponent(translated);
      const candidates: Array<{ url: string; modelTag: string; headers: Record<string, string>; timeoutMs: number }> = [];
      if (pollinationsKey && !pollinationsBlocked) {
        candidates.push({
          url: `https://gen.pollinations.ai/image/${enc}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seed}`,
          modelTag: 'pollinations/flux',
          headers: {
            Authorization: `Bearer ${pollinationsKey}`,
            Accept: 'image/jpeg,image/png,image/webp,image/*',
          },
          timeoutMs: 24000,
        });
      }
      candidates.push({
        url: `https://image.pollinations.ai/prompt/${enc}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seed}`,
        modelTag: 'pollinations/flux',
        headers: { Accept: 'image/jpeg,image/png,image/webp,image/*' },
        timeoutMs: 22000,
      });
      candidates.push({
        url: `https://image.pollinations.ai/prompt/${enc}?model=turbo&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seed + 13}`,
        modelTag: 'pollinations/turbo',
        headers: { Accept: 'image/jpeg,image/png,image/webp,image/*' },
        timeoutMs: 16000,
      });

      for (const candidate of candidates) {
        try {
          const resp = await fetch(candidate.url, {
            method: 'GET',
            headers: candidate.headers,
            signal: AbortSignal.timeout(candidate.timeoutMs),
          });
          if (resp.status === 402 || resp.status === 401 || resp.status === 403) {
            if (candidate.url.includes('gen.pollinations.ai')) {
              pollinationsBlocked = true;
            }
            continue;
          }
          if (!resp.ok) continue;
          const contentType = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
          if (!contentType.startsWith('image/')) continue;
          const bytes = Buffer.from(await resp.arrayBuffer());
          if (bytes.length < 1024) continue;
          return {
            imageUrl: `data:${contentType};base64,${bytes.toString('base64')}`,
            model: candidate.modelTag,
          };
        } catch {
          // Try next endpoint
        }
      }
      return null;
    };

    const generateOneSceneFrame = async (
      sc: { id?: string; title?: string; prompt?: string },
      idx: number
    ): Promise<{ id: string; imageUrl: string; model: string }> => {
      const sceneId = sc.id || `scene_${idx + 1}`;
      const fullPrompt = buildScenePrompt(sc, idx);
      const seed = seedBase + idx * 137;

      const lumaHit = await tryLumaPhotonSceneImage(fullPrompt);
      if (lumaHit) {
        return { id: sceneId, ...lumaHit };
      }

      const geminiHit = await tryGeminiNativeImage(fullPrompt);
      if (geminiHit) {
        return { id: sceneId, ...geminiHit };
      }

      const pollinationsHit = await tryPollinationsFlux(fullPrompt, seed);
      if (pollinationsHit) {
        return { id: sceneId, ...pollinationsHit };
      }

      const photoHit = await tryRealPhotographySearch(
        `${sc.title || ''} ${sc.prompt || ''}`,
        idx,
        validRatio,
        usedPhotoUrls
      );
      if (photoHit) {
        return { id: sceneId, ...photoHit };
      }

      // Clean architectural SVG scene fallback when offline & no AI image key/balance is available
      return {
        id: sceneId,
        imageUrl: buildEditorialSceneSvgDataUrl(sc, idx, dims, style),
        model: 'editorial-svg-fallback',
      };
    };

    const results: Array<{ id: string; imageUrl: string; model: string }> = [];
    for (let i = 0; i < limitedScenes.length; i += 2) {
      const batch = limitedScenes.slice(i, i + 2);
      const settled = await Promise.all(
        batch.map((sc, offset) => generateOneSceneFrame(sc, i + offset))
      );
      results.push(...settled);
    }

    res.json({
      images: results,
      model: results[0]?.model || 'gemini-2.5-flash-image',
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 502).json({ error: info.message });
  }
});

// 10. Direct Integrated AI Video Studio (Meta AI · YT AI · Google Vids · ZSky AI — Zero External Links)
app.post('/api/video/veo', async (req, res) => {
  try {
    const {
      prompt = '',
      durationSeconds = 15,
      aspectRatio = '16:9',
      resolution = '720p',
      style = 'Realistic 3D',
      cameraOverride = 'auto',
      filmGrade = 'auto',
      language = 'English',
      videoSource = 'auto',
      previousInteractionId = '',
      previousStoryboard = null,
      referenceImages = [],
      customInstructions = '',
    } = req.body as {
      prompt: string;
      durationSeconds?: number;
      aspectRatio?: string;
      resolution?: string;
      style?: string;
      cameraOverride?: string;
      filmGrade?: string;
      language?: string;
      videoSource?: VideoDirectSource;
      previousInteractionId?: string;
      previousStoryboard?: {
        id?: string;
        title?: string;
        videoType?: string;
        style?: string;
        aspectRatio?: string;
        totalDurationSeconds?: number;
        createdAt?: number;
        scenes?: Array<Record<string, unknown>>;
      } | null;
      referenceImages?: Array<{ mimeType?: string; dataBase64?: string }>;
      customInstructions?: string;
    };

    const cleanPrompt = prompt.trim();
    const cleanPrevId = typeof previousInteractionId === 'string' ? previousInteractionId.trim() : '';
    const isExtend = Boolean(cleanPrevId || (previousStoryboard && Array.isArray(previousStoryboard.scenes) && previousStoryboard.scenes.length > 0));
    if (!cleanPrompt && !isExtend) {
      res.status(400).json({ error: 'Please describe your video prompt.' });
      return;
    }

    const effectiveSource: VideoDirectSource =
      videoSource === 'meta_ai' ||
      videoSource === 'yt_ai' ||
      videoSource === 'google_vids' ||
      videoSource === 'zsky_ai'
        ? videoSource
        : /\b(google vids|presentation|slideshow|pitch deck|slides)\b/i.test(cleanPrompt)
          ? 'google_vids'
          : /\b(zsky)\b/i.test(cleanPrompt)
            ? 'zsky_ai'
            : /\b(yt|youtube|shorts?|reels?|viral|hook|subscribe|caption)\b/i.test(cleanPrompt)
              ? 'yt_ai'
              : 'auto';

    const clampedSecs = Math.max(5, Math.min(180, Math.round(Number(durationSeconds) || 15)));
    const validRatio: VideoAspectRatio =
      aspectRatio === '9:16'
        ? '9:16'
        : aspectRatio === '1:1'
          ? '1:1'
          : effectiveSource === 'yt_ai' && aspectRatio !== '16:9'
            ? '9:16'
            : '16:9';
    const veoRes = resolution === '1080p' ? '1080p' : resolution === '540p' ? '540p' : '720p';
    const dims =
      validRatio === '9:16'
        ? { width: 720, height: 1280 }
        : validRatio === '1:1'
          ? { width: 1024, height: 1024 }
          : { width: 1280, height: 720 };

    const camDirective =
      cameraOverride && cameraOverride !== 'auto'
        ? ` Use ${cameraOverride} cinematography.`
        : ' Use continuous fluid camera choreography (tracking shot, dolly push, or orbital sweep).';
    const gradeDirective =
      filmGrade && filmGrade !== 'auto' && filmGrade !== 'clean'
        ? ` Color grade: ${filmGrade.replace('_', ' ')} film look with volumetric atmospheric depth.`
        : ' Film-grade lighting, shallow depth of field, and atmospheric depth.';

    const baseText =
      cleanPrompt || 'Continue the scene seamlessly with continuous camera motion and natural lighting.';
    const directedPrompt = `${baseText}. Style: ${style}.${camDirective}${gradeDirective} Photorealistic continuous motion.`;

    const validImages = Array.isArray(referenceImages)
      ? referenceImages
          .filter(
            (img) =>
              img &&
              typeof img.dataBase64 === 'string' &&
              img.dataBase64.trim().length > 32
          )
          .slice(0, 2)
      : [];

    const sourceDisplayName =
      effectiveSource === 'yt_ai'
        ? 'YT AI'
        : effectiveSource === 'google_vids'
          ? 'Google Vids'
          : effectiveSource === 'zsky_ai'
            ? 'ZSky AI'
            : effectiveSource === 'meta_ai'
              ? 'Meta AI'
              : 'Meta AI · YT AI';

    // 1. Optional open-weight video synthesis (HuggingFace Inference when HF_TOKEN is provided)
    const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim();
    if (hfToken && !isExtend && validImages.length === 0 && effectiveSource !== 'google_vids') {
      const hfVideoModels = ['Lightricks/LTX-Video', 'Wan-AI/Wan2.1-T2V-14B'];
      for (const hfModel of hfVideoModels) {
        try {
          const hfResp = await fetch(`https://router.huggingface.co/hf-inference/models/${hfModel}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${hfToken}`,
              'Content-Type': 'application/json',
              Accept: 'video/mp4',
            },
            body: JSON.stringify({ inputs: directedPrompt }),
            signal: AbortSignal.timeout(45000),
          });
          if (hfResp.ok) {
            const ctype = (hfResp.headers.get('content-type') || '').toLowerCase();
            if (ctype.startsWith('video/')) {
              const buf = Buffer.from(await hfResp.arrayBuffer());
              if (buf.length > 4096 && buf.length < 35 * 1024 * 1024) {
                res.json({
                  mode: 'mp4',
                  provider: effectiveSource === 'auto' ? 'meta_ai' : effectiveSource,
                  videoBase64: buf.toString('base64'),
                  mimeType: ctype.split(';')[0] || 'video/mp4',
                  model: `${sourceDisplayName} · ${hfModel}`,
                  durationSeconds: Math.min(15, clampedSecs),
                  aspectRatio: validRatio,
                  resolution: veoRes,
                  interactionId: `direct_mp4_${Date.now()}`,
                });
                return;
              }
            }
          }
        } catch {
          // Fall through seamlessly to built-in direct AI multi-scene director
        }
      }
    }

    // 2. Direct Multi-Engine AI Script & Visual Director (Meta AI · YT AI · Google Vids · ZSky AI)
    const inferredFormat: Exclude<VideoFormatType, 'auto'> =
      effectiveSource === 'google_vids'
        ? 'presentation_slideshow'
        : effectiveSource === 'zsky_ai'
          ? validRatio === '9:16'
            ? 'shorts'
            : '2d_motion'
          : effectiveSource === 'yt_ai'
            ? validRatio === '9:16'
              ? 'shorts'
              : '2d_motion'
            : validRatio === '9:16'
              ? 'shorts'
              : 'cinematic_story';

    let baseBoard =
      isExtend && previousStoryboard && Array.isArray(previousStoryboard.scenes) && previousStoryboard.scenes.length > 0
        ? extendLocalVideoStoryboard(
            previousStoryboard as unknown as Parameters<typeof extendLocalVideoStoryboard>[0],
            Math.max(8, Math.min(30, clampedSecs)),
            cleanPrompt
          )
        : synthesizeLocalVideoStoryboard({
            topic: cleanPrompt,
            durationSeconds: clampedSecs,
            videoType: inferredFormat,
            style: (style as VideoVisualStyle) || 'Realistic 3D',
            aspectRatio: validRatio,
            language: (language as AppLanguage) || 'English',
            cameraOverride: (cameraOverride as Parameters<typeof synthesizeLocalVideoStoryboard>[0]['cameraOverride']) || 'auto',
          });

    let directorModelLabel =
      effectiveSource === 'yt_ai'
        ? 'YT AI Creator Pipeline'
        : effectiveSource === 'google_vids'
          ? 'Google Vids · AI Deck'
          : effectiveSource === 'zsky_ai'
            ? 'ZSky AI · Motion Director'
            : effectiveSource === 'meta_ai'
              ? 'NEXORA Free Cinema Director'
              : 'NEXORA Free Cinema Director';

    const openRouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const togetherKey = (process.env.TOGETHER_API_KEY || '').trim();
    const hasGeminiKey = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
    const ai = hasGeminiKey ? getGeminiClient() : null;

    const llamaAuthUrl = togetherKey
      ? 'https://api.together.xyz/v1/chat/completions'
      : openRouterKey
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : '';
    const llamaAuthKey = togetherKey || openRouterKey;
    const llamaModelId = togetherKey
      ? 'meta-llama/Llama-3.3-70B-Instruct-Turbo'
      : effectiveSource === 'zsky_ai'
        ? 'qwen/qwen-2.5-72b-instruct'
        : 'meta-llama/llama-3.3-70b-instruct';

    let scriptApplied = false;
    const promptWordCount = cleanPrompt.split(/\s+/).filter(Boolean).length;
    const isDetailedVideoPrompt = promptWordCount >= 22 || cleanPrompt.includes('.');
    const directorJsonPrompt = `Create a cohesive ${Math.max(3, baseBoard.scenes.length)}-shot ${sourceDisplayName} (${
      inferredFormat === 'presentation_slideshow'
        ? 'widescreen executive presentation deck with 3 crisp bullets per slide'
        : inferredFormat === 'shorts'
          ? 'vertical YouTube Shorts with scroll-stopping hook and fast non-repetitive narration'
          : 'cinematic motion video storyboard with evolving camera shots, subject motion, and dramatic lighting'
    }) about: "${cleanPrompt}". Style: ${style}. Language for title/narration/subtitle/keyPoints: ${language}.
${isDetailedVideoPrompt ? 'DETAILED PROMPT SCALING: The user wrote a detailed prompt. Cover EVERY character, location, action beat, mood, color, lighting cue, and transition mentioned across distinct shots — never omit, summarize away, or flatten specific user details!' : 'Expand creatively with rich environments, distinct camera lenses/movements, volumetric lighting, and specific visual textures for every shot.'}
Never repeat identical lines, loops, or canned filler across shots. Match tone and language cleanly.
Return ONLY valid JSON:
{"title":"...","scenes":[{"title":"Shot 1 · ...","narration":"...","subtitle":"...","keyPoints":[],"imagePrompt":"rich English visual direction specifying environment, subject details, lens/framing (pan/dolly/tracking/close-up/wide), motion, color palette, and volumetric lighting with zero text overlays"}]}`;

    if (llamaAuthUrl && llamaAuthKey && !isExtend) {
      try {
        const llamaResp = await fetch(llamaAuthUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${llamaAuthKey}`,
            'Content-Type': 'application/json',
            ...(openRouterKey ? { 'X-Title': 'NEXORA AI' } : {}),
          },
          body: JSON.stringify({
            model: llamaModelId,
            messages: [
              {
                role: 'system',
                content: appendCustomInstructions(
                  `You are ${sourceDisplayName} Video Director inside NEXORA AI. Output strictly valid JSON breaking prompts into 3–6 distinct shots with varied camera framing/movement, rich lighting & palette direction, and non-repetitive narration in the requested language.`,
                  customInstructions
                ),
              },
              { role: 'user', content: directorJsonPrompt },
            ],
            temperature: 0.7,
          }),
          signal: AbortSignal.timeout(14000),
        });
        if (llamaResp.ok) {
          const llamaJson = (await llamaResp.json().catch(() => ({}))) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const rawContent = llamaJson.choices?.[0]?.message?.content || '';
          const parsed = extractStoryboardJson(rawContent, cleanPrompt);
          if (parsed.scenes.length > 0) {
            scriptApplied = true;
            directorModelLabel = `${sourceDisplayName} · ${effectiveSource === 'zsky_ai' ? 'Qwen 2.5' : 'Llama 3.3'}`;
            baseBoard = {
              ...baseBoard,
              title: parsed.title || baseBoard.title,
              scenes: baseBoard.scenes.map((sc, idx) => {
                const aiSc = parsed.scenes[idx] as Record<string, unknown> | undefined;
                if (!aiSc) return sc;
                return {
                  ...sc,
                  title: typeof aiSc.title === 'string' && aiSc.title.trim() ? aiSc.title.trim() : sc.title,
                  narration:
                    typeof aiSc.narration === 'string' && aiSc.narration.trim()
                      ? aiSc.narration.trim()
                      : sc.narration,
                  subtitle:
                    typeof aiSc.subtitle === 'string' && aiSc.subtitle.trim()
                      ? aiSc.subtitle.trim()
                      : sc.subtitle,
                  keyPoints: Array.isArray(aiSc.keyPoints)
                    ? aiSc.keyPoints.filter((k): k is string => typeof k === 'string' && Boolean(k.trim())).slice(0, 3)
                    : sc.keyPoints,
                  imagePrompt:
                    typeof aiSc.imagePrompt === 'string' && aiSc.imagePrompt.trim()
                      ? aiSc.imagePrompt.trim()
                      : sc.imagePrompt,
                };
              }),
            };
          }
        }
      } catch {
        // Try Gemini free text script next
      }
    }

    if (!scriptApplied && ai && !isExtend) {
      try {
        let groundedFacts = '';
        try {
          const searchResp = await ai.models.generateContent({
            model: FREE_SCRIPT_MODEL,
            contents: `Provide 3 concise, verified, unbiased factual highlights about: "${cleanPrompt}". No fluff.`,
            config: {
              tools: [{ googleSearch: {} }],
              abortSignal: AbortSignal.timeout(7000),
            },
          });
          if (searchResp.text && searchResp.text.trim().length > 20) {
            groundedFacts = `\n\nGrounded real-world context (use accurately without bias):\n${searchResp.text.trim().slice(0, 700)}`;
          }
        } catch {
          // Search grounding optional on keys/quotas that disable it
        }
        const gemResp = await generateContentWithFallback(
          (modelName) =>
            ai.models.generateContent({
              model: modelName,
              contents: `${directorJsonPrompt}${groundedFacts}`,
              config: {
                ...(sanitizeCustomInstructions(customInstructions)
                  ? {
                      systemInstruction: appendCustomInstructions(
                        `You are NEXORA AI Cinema Director. Output clean JSON storyboards with zero debug overlays or canned templates.`,
                        customInstructions
                      ),
                    }
                  : {}),
                abortSignal: AbortSignal.timeout(12000),
                responseMimeType: 'application/json',
              },
            }),
          FREE_SCRIPT_MODEL
        );
        const parsed = extractStoryboardJson(gemResp.text || '', cleanPrompt);
        if (parsed.scenes.length > 0) {
          directorModelLabel = `${sourceDisplayName} · AI Director`;
          baseBoard = {
            ...baseBoard,
            title: parsed.title || baseBoard.title,
            scenes: baseBoard.scenes.map((sc, idx) => {
              const aiSc = parsed.scenes[idx] as Record<string, unknown> | undefined;
              if (!aiSc) return sc;
              return {
                ...sc,
                title: typeof aiSc.title === 'string' && aiSc.title.trim() ? aiSc.title.trim() : sc.title,
                narration:
                  typeof aiSc.narration === 'string' && aiSc.narration.trim()
                    ? aiSc.narration.trim()
                    : sc.narration,
                subtitle:
                  typeof aiSc.subtitle === 'string' && aiSc.subtitle.trim()
                    ? aiSc.subtitle.trim()
                    : sc.subtitle,
                keyPoints: Array.isArray(aiSc.keyPoints)
                  ? aiSc.keyPoints.filter((k): k is string => typeof k === 'string' && Boolean(k.trim())).slice(0, 3)
                  : sc.keyPoints,
                imagePrompt:
                  typeof aiSc.imagePrompt === 'string' && aiSc.imagePrompt.trim()
                    ? aiSc.imagePrompt.trim()
                    : sc.imagePrompt,
              };
            }),
          };
        }
      } catch {
        // Keep synthesized local storyboard
      }
    }

    // 3. Multi-provider visual frame renderer:
    //    Uploaded ref frames -> OpenRouter Image -> Gemini Native Image -> Pollinations Flux -> HF Flux -> OpenAI Image -> Free Real Photography (Openverse/Wikimedia) -> Crisp Architectural Backdrop
    const pollinationsKey = (process.env.POLLINATIONS_API_KEY || '').trim();
    const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
    let pollinationsBlocked = !pollinationsKey;
    let openRouterImgBlocked = !openRouterKey;
    let geminiImgBlocked = !ai;
    let openAiImgBlocked = !openAiKey;
    const seedBase = Math.floor(Date.now() % 100000);
    const usedVeoPhotoUrls = new Set<string>();

    const resolveMetaYtSceneFrame = async (
      sc: (typeof baseBoard.scenes)[number],
      idx: number
    ): Promise<string> => {
      if (sc.imageUrl && sc.imageUrl.trim()) {
        return sc.imageUrl;
      }
      if (!isExtend && validImages[idx]?.dataBase64) {
        const mime =
          validImages[idx].mimeType && validImages[idx].mimeType!.startsWith('image/')
            ? validImages[idx].mimeType
            : 'image/png';
        const cleanB64 = validImages[idx].dataBase64!.replace(/^data:image\/[^;]+;base64,/, '');
        return `data:${mime};base64,${cleanB64}`;
      }

      const scenePrompt = `${sc.imagePrompt || `${sc.title}. ${sc.narration}`}. ${style}, photorealistic cinema, rich focal subject, dramatic lighting, no text, no watermark`;

      if (openRouterKey && !openRouterImgBlocked) {
        for (const orImgModel of ['google/gemini-2.5-flash-image', 'black-forest-labs/flux.2-klein-4b']) {
          try {
            const orResp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${openRouterKey}`,
                'Content-Type': 'application/json',
                'X-Title': 'NEXORA AI',
              },
              body: JSON.stringify({
                model: orImgModel,
                modalities: ['image', 'text'],
                messages: [{ role: 'user', content: scenePrompt }],
              }),
              signal: AbortSignal.timeout(18000),
            });
            if (orResp.status === 401 || orResp.status === 402 || orResp.status === 403) {
              openRouterImgBlocked = true;
              break;
            }
            if (orResp.ok) {
              const orData = (await orResp.json().catch(() => ({}))) as {
                choices?: Array<{
                  message?: {
                    images?: Array<{ image_url?: { url?: string }; url?: string }>;
                  };
                }>;
              };
              const imgUrl =
                orData.choices?.[0]?.message?.images?.[0]?.image_url?.url ||
                orData.choices?.[0]?.message?.images?.[0]?.url ||
                '';
              if (imgUrl && (imgUrl.startsWith('data:image/') || imgUrl.startsWith('https://'))) {
                return imgUrl;
              }
            }
          } catch {
            // Try next model or fall through
          }
        }
        openRouterImgBlocked = true;
      }

      if (ai && !geminiImgBlocked) {
        for (const gemImgModel of ['gemini-2.5-flash-image', 'gemini-3.1-flash-lite-image']) {
          try {
            const resp = await ai.models.generateContent({
              model: gemImgModel,
              contents: { parts: [{ text: scenePrompt }] },
              config: {
                abortSignal: AbortSignal.timeout(18000),
                imageConfig: { aspectRatio: validRatio },
              },
            });
            for (const part of resp.candidates?.[0]?.content?.parts ?? []) {
              if (part.thought) continue;
              if (part.inlineData?.data) {
                const mime = part.inlineData.mimeType || 'image/png';
                return `data:${mime};base64,${part.inlineData.data}`;
              }
            }
          } catch (err) {
            const info = extractErrorInfo(err);
            const lower = info.message.toLowerCase();
            if (
              info.status === 401 ||
              info.status === 402 ||
              info.status === 403 ||
              info.status === 429 ||
              /quota|billing|paid|tier|permission|exceeded|exhausted/.test(lower)
            ) {
              geminiImgBlocked = true;
              break;
            }
          }
        }
      }

      const encScene = encodeURIComponent(expandHinglishVisualSubject(scenePrompt).slice(0, 260));
      const veoPollinations: Array<{ url: string; headers: Record<string, string>; timeoutMs: number }> = [];
      if (pollinationsKey && !pollinationsBlocked) {
        veoPollinations.push({
          url: `https://gen.pollinations.ai/image/${encScene}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seedBase + idx * 131}`,
          headers: {
            Authorization: `Bearer ${pollinationsKey}`,
            Accept: 'image/jpeg,image/png,image/webp,image/*',
          },
          timeoutMs: 20000,
        });
      }
      veoPollinations.push({
        url: `https://image.pollinations.ai/prompt/${encScene}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seedBase + idx * 131}`,
        headers: { Accept: 'image/jpeg,image/png,image/webp,image/*' },
        timeoutMs: 20000,
      });
      veoPollinations.push({
        url: `https://image.pollinations.ai/prompt/${encScene}?model=turbo&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seedBase + idx * 131 + 19}`,
        headers: { Accept: 'image/jpeg,image/png,image/webp,image/*' },
        timeoutMs: 14000,
      });

      for (const candidate of veoPollinations) {
        try {
          const resp = await fetch(candidate.url, {
            headers: candidate.headers,
            signal: AbortSignal.timeout(candidate.timeoutMs),
          });
          if (resp.status === 401 || resp.status === 402 || resp.status === 403) {
            if (candidate.url.includes('gen.pollinations.ai')) {
              pollinationsBlocked = true;
            }
            continue;
          }
          if (resp.ok) {
            const ctype = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
            if (ctype.startsWith('image/')) {
              const buf = Buffer.from(await resp.arrayBuffer());
              if (buf.length >= 1024) {
                return `data:${ctype};base64,${buf.toString('base64')}`;
              }
            }
          }
        } catch {
          // Try next endpoint
        }
      }

      if (hfToken) {
        try {
          const hfImgResp = await fetch(
            'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${hfToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ inputs: scenePrompt }),
              signal: AbortSignal.timeout(20000),
            }
          );
          if (hfImgResp.ok) {
            const ctype = (hfImgResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
            if (ctype.startsWith('image/')) {
              const buf = Buffer.from(await hfImgResp.arrayBuffer());
              if (buf.length >= 1024) {
                return `data:${ctype};base64,${buf.toString('base64')}`;
              }
            }
          }
        } catch {
          // Fall through cleanly
        }
      }

      if (openAiKey && !openAiImgBlocked) {
        try {
          const oaiSize =
            validRatio === '9:16'
              ? '1024x1792'
              : validRatio === '16:9'
                ? '1792x1024'
                : '1024x1024';
          const oaiResp = await fetch('https://api.openai.com/v1/images/generations', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${openAiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'dall-e-3',
              prompt: scenePrompt.slice(0, 900),
              n: 1,
              size: oaiSize,
              response_format: 'b64_json',
            }),
            signal: AbortSignal.timeout(22000),
          });
          if (oaiResp.status === 401 || oaiResp.status === 402 || oaiResp.status === 403) {
            openAiImgBlocked = true;
          } else if (oaiResp.ok) {
            const oaiData = (await oaiResp.json().catch(() => ({}))) as {
              data?: Array<{ b64_json?: string; url?: string }>;
            };
            const b64 = oaiData.data?.[0]?.b64_json;
            if (b64) {
              return `data:image/png;base64,${b64}`;
            }
          }
        } catch {
          // Fall through cleanly
        }
      }

      const photoHit = await tryRealPhotographySearch(
        `${baseText} ${sc.title || ''} ${sc.imagePrompt || ''}`,
        idx,
        validRatio,
        usedVeoPhotoUrls
      );
      if (photoHit) {
        return photoHit.imageUrl;
      }

      return buildEditorialSceneSvgDataUrl(
        { id: sc.id, title: sc.title, prompt: `${baseText} ${sc.imagePrompt || ''}`, narration: sc.narration },
        idx,
        dims,
        style
      );
    };

    const resolvedScenes: typeof baseBoard.scenes = [];
    for (let i = 0; i < baseBoard.scenes.length; i += 2) {
      const batch = baseBoard.scenes.slice(i, i + 2);
      const frames = await Promise.all(
        batch.map((sc, offset) => resolveMetaYtSceneFrame(sc, i + offset))
      );
      batch.forEach((sc, offset) => {
        resolvedScenes.push({
          ...sc,
          actors: [],
          props: [],
          imageUrl: frames[offset],
        });
      });
    }

    const sessionId = cleanPrevId || `direct_ai_${Date.now()}`;
    const finalStoryboard = {
      ...baseBoard,
      id: baseBoard.id || sessionId,
      aspectRatio: validRatio,
      filmGrade: (filmGrade as typeof baseBoard.filmGrade) || baseBoard.filmGrade,
      scenes: resolvedScenes,
    };

    res.json({
      mode: 'storyboard',
      provider: effectiveSource === 'auto' ? 'meta_yt_ai' : effectiveSource,
      videoBase64: '',
      mimeType: 'video/webm',
      model: directorModelLabel,
      durationSeconds: finalStoryboard.totalDurationSeconds,
      aspectRatio: validRatio,
      resolution: veoRes,
      interactionId: sessionId,
      storyboard: finalStoryboard,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 500).json({ error: info.message });
  }
});

// 10a-bis. Native Gemini Video API (Optional real MP4 model with async polling — honest error if key lacks billing/access)
const nativeVideoOperations = new Map<
  string,
  { done: boolean; status: string; videoUri?: string; videoBase64?: string; mimeType?: string; error?: string; operation?: unknown }
>();

app.post('/api/video/generate-native', async (req, res) => {
  try {
    const {
      prompt,
      aspectRatio = '16:9',
      mode = 'text_to_video',
      imageBase64,
      imageMimeType = 'image/png',
      model = 'gemini-omni-1.2-flash',
    } = req.body as {
      prompt?: string;
      aspectRatio?: string;
      mode?: 'text_to_video' | 'frames_to_video' | 'extend';
      imageBase64?: string;
      imageMimeType?: string;
      model?: string;
    };

    const cleanPrompt = (prompt || '').trim();
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Please enter a video prompt first.' });
      return;
    }

    const geminiKey = (process.env.GEMINI_API_KEY || process.env.MY_GEMINI_API_KEY || '').trim();
    if (!geminiKey) {
      res.status(403).json({
        error:
          'A Gemini API key with video model access (billing enabled) is required for native MP4 video models. Switch to Free Cinema Mode for unlimited 0-credit generation.',
        requiresPaidVideoAccess: true,
      });
      return;
    }

    const targetModel = model === 'veo-3.1-generate-001' ? 'veo-3.1-generate-001' : 'gemini-omni-1.2-flash';
    const mediaBetaAi = new GoogleGenAI({
      apiKey: geminiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' }, timeout: 120000 },
    });

    if (targetModel === 'gemini-omni-1.2-flash') {
      const inputBlocks: Array<Record<string, unknown>> = [];
      if (mode === 'frames_to_video' && imageBase64 && imageBase64.trim().length > 32) {
        inputBlocks.push({
          type: 'image',
          mime_type: imageMimeType,
          data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
        });
      }
      inputBlocks.push({ type: 'text', text: cleanPrompt });
      const opId = `omni_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      nativeVideoOperations.set(opId, { done: false, status: 'Rendering motion & physics...' });
      try {
        const interaction = await (mediaBetaAi.interactions.create as unknown as (p: Record<string, unknown>) => Promise<{
          output_video?: { data?: string; uri?: string; mime_type?: string };
        }>)({
          model: targetModel,
          input: inputBlocks.length === 1 ? cleanPrompt : inputBlocks,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
          },
          store: false,
        });
        const vid = interaction?.output_video;
        if (vid?.data || vid?.uri) {
          nativeVideoOperations.set(opId, {
            done: true,
            status: 'Finalizing MP4...',
            videoBase64: vid.data,
            videoUri: vid.uri,
            mimeType: vid.mime_type || 'video/mp4',
          });
          res.json({
            operationId: opId,
            done: true,
            model: targetModel,
            status: 'MP4 ready',
            videoBase64: vid.data || '',
            videoUri: vid.uri || '',
            mimeType: vid.mime_type || 'video/mp4',
          });
          return;
        }
        nativeVideoOperations.set(opId, {
          done: true,
          status: 'No video output returned.',
          error: 'The video model did not return an MP4 stream for this API key.',
        });
        res.status(403).json({
          error:
            'A Gemini API key with paid video model access (billing enabled) is required for native MP4 video generation. Switch to Free Cinema Mode for 0-credit unlimited video creation.',
          requiresPaidVideoAccess: true,
        });
        return;
      } catch (err) {
        const info = extractErrorInfo(err);
        const isAccessIssue = info.status === 400 || info.status === 401 || info.status === 403 || info.status === 404 || info.status === 429;
        res.status(isAccessIssue ? 403 : info.status || 500).json({
          error: isAccessIssue
            ? `Native video generation (${targetModel}) requires a Gemini API key with billing/video model access (${info.status}). No fake fallback was substituted — switch to Free Cinema Mode for 0-credit unlimited videos.`
            : info.message,
          requiresPaidVideoAccess: isAccessIssue,
        });
        return;
      }
    }

    // Async Veo polling flow via operations.getVideosOperation
    const op = await (mediaBetaAi.models as unknown as {
      generateVideos: (p: Record<string, unknown>) => Promise<Record<string, unknown>>;
    }).generateVideos({
      model: targetModel,
      prompt: cleanPrompt,
      config: {
        aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
        numberOfVideos: 1,
      },
      ...(mode === 'frames_to_video' && imageBase64
        ? {
            image: {
              imageBytes: imageBase64.replace(/^data:[^;]+;base64,/, ''),
              mimeType: imageMimeType,
            },
          }
        : {}),
    });

    const opId = `veo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    nativeVideoOperations.set(opId, {
      done: Boolean(op?.done),
      status: 'Rendering motion & physics...',
      operation: op,
    });
    res.json({
      operationId: opId,
      done: Boolean(op?.done),
      model: targetModel,
      status: 'Sending prompt to video model...',
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    const isAccessIssue = info.status === 400 || info.status === 401 || info.status === 403 || info.status === 404 || info.status === 429;
    res.status(isAccessIssue ? 403 : info.status || 500).json({
      error: isAccessIssue
        ? `Native video generation requires a Gemini API key with video model access/billing (${info.status}). Switch to Free Cinema Mode for unlimited 0-credit generation.`
        : info.message,
      requiresPaidVideoAccess: isAccessIssue,
    });
  }
});

app.get('/api/video/generate-native/status', async (req, res) => {
  const opId = String(req.query.operationId || '').trim();
  const entry = nativeVideoOperations.get(opId);
  if (!entry) {
    res.status(404).json({ error: 'Video operation not found.' });
    return;
  }
  if (entry.done) {
    res.json({
      done: true,
      status: entry.error ? 'Failed' : 'Finalizing MP4...',
      videoUri: entry.videoUri || '',
      videoBase64: entry.videoBase64 || '',
      mimeType: entry.mimeType || 'video/mp4',
      error: entry.error,
    });
    return;
  }
  try {
    const geminiKey = (process.env.GEMINI_API_KEY || process.env.MY_GEMINI_API_KEY || '').trim();
    const mediaBetaAi = new GoogleGenAI({
      apiKey: geminiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const updated = await (mediaBetaAi.operations as unknown as {
      getVideosOperation: (p: { operation: unknown }) => Promise<{
        done?: boolean;
        response?: { generatedVideos?: Array<{ video?: { uri?: string; videoBytes?: string } }> };
      }>;
    }).getVideosOperation({ operation: entry.operation });

    if (updated?.done) {
      const genVid = updated.response?.generatedVideos?.[0]?.video;
      entry.done = true;
      entry.status = 'Finalizing MP4...';
      entry.videoUri = genVid?.uri || '';
      entry.videoBase64 = genVid?.videoBytes || '';
      entry.mimeType = 'video/mp4';
      res.json({
        done: true,
        status: 'Finalizing MP4...',
        videoUri: entry.videoUri,
        videoBase64: entry.videoBase64,
        mimeType: entry.mimeType,
      });
      return;
    }
    entry.operation = updated;
    res.json({ done: false, status: 'Rendering motion & physics...' });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 500).json({ error: info.message });
  }
});

// 10a-ter. Google Search Grounded Research Endpoint (unbiased verified sources)
app.post('/api/research', async (req, res) => {
  try {
    const { query } = req.body as { query?: string };
    const cleanQuery = (query || '').trim();
    if (!cleanQuery) {
      res.status(400).json({ error: 'Research query is required.' });
      return;
    }
    const ai = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY') ? getGeminiClient() : null;
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured for grounded search.' });
      return;
    }
    const resp = await ai.models.generateContent({
      model: FREE_SCRIPT_MODEL,
      contents: `Provide concise, neutral, evidence-based research highlights for: "${cleanQuery}". Avoid bias or speculation.`,
      config: {
        tools: [{ googleSearch: {} }],
        abortSignal: AbortSignal.timeout(15000),
      },
    });
    const chunks = (resp as unknown as {
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
        };
      }>;
    }).candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = chunks
      .map((c) => ({ title: c.web?.title || '', uri: c.web?.uri || '' }))
      .filter((s) => s.uri.startsWith('https://'))
      .slice(0, 8);
    res.json({
      query: cleanQuery,
      summary: (resp.text || '').trim(),
      sources,
      grounded: sources.length > 0,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 500).json({ error: info.message });
  }
});

// 10a-quater. NumPy & Pandas Terrain, Slope & Spawn Table Analytics Endpoint
app.post('/api/game/terrain-analytics', async (req, res) => {
  try {
    const body = (req.body || {}) as {
      seed?: number;
      biome?: string;
      gridSize?: number;
      worldSize?: number;
      maxHeight?: number;
      enemyCount?: number;
    };
    const seed = Number.isFinite(Number(body.seed)) ? Math.max(1, Math.min(999999, Math.round(Number(body.seed)))) : 1337;
    const biome = String(body.biome || 'forest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'forest';
    const gridSize = Number.isFinite(Number(body.gridSize)) ? Math.max(17, Math.min(129, Math.round(Number(body.gridSize)))) : 49;
    const worldSize = Number.isFinite(Number(body.worldSize)) ? Math.max(40, Math.min(1000, Number(body.worldSize))) : 160;
    const maxHeight = Number.isFinite(Number(body.maxHeight)) ? Math.max(2, Math.min(120, Number(body.maxHeight))) : 14;
    const enemyCount = Number.isFinite(Number(body.enemyCount)) ? Math.max(1, Math.min(48, Math.round(Number(body.enemyCount)))) : 6;

    const scriptPath = path.join(process.cwd(), 'scripts', 'nexora_terrain_analytics.py');
    const pythonResult = await new Promise<Record<string, unknown> | null>((resolve) => {
      execFile(
        'python3',
        [
          scriptPath,
          '--seed',
          String(seed),
          '--biome',
          biome,
          '--grid',
          String(gridSize),
          '--world-size',
          String(worldSize),
          '--max-height',
          String(maxHeight),
          '--enemies',
          String(enemyCount),
          '--json',
        ],
        { timeout: 12000, maxBuffer: 2 * 1024 * 1024 },
        (err, stdout) => {
          if (err || !stdout) {
            resolve(null);
            return;
          }
          try {
            resolve(JSON.parse(stdout) as Record<string, unknown>);
          } catch {
            resolve(null);
          }
        }
      );
    });

    if (pythonResult) {
      res.json(pythonResult);
      return;
    }

    // Mathematical parity fallback when host container Python lacks numpy/pandas wheels
    const phase = (seed % 997) * 19.37;
    const hash2 = (ix: number, iz: number, s: number) => {
      const raw = Math.sin(ix * 127.1 + iz * 311.7 + ((s % 997) * 19.37 || phase)) * 43758.5453123;
      return raw - Math.floor(raw);
    };
    const noise2 = (x: number, z: number, s: number) => {
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      const fx = x - ix;
      const fz = z - iz;
      const ux = fx * fx * (3 - 2 * fx);
      const uz = fz * fz * (3 - 2 * fz);
      const a = hash2(ix, iz, s);
      const b = hash2(ix + 1, iz, s);
      const c = hash2(ix, iz + 1, s);
      const d = hash2(ix + 1, iz + 1, s);
      return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
    };
    const step = worldSize / Math.max(1, gridSize - 1);
    const heights: number[] = [];
    for (let zi = 0; zi < gridSize; zi++) {
      const z = -worldSize * 0.5 + zi * step;
      for (let xi = 0; xi < gridSize; xi++) {
        const x = -worldSize * 0.5 + xi * step;
        const dist = Math.hypot(x, z);
        const t = Math.max(0, Math.min(1, (dist - 14) / 22));
        const mask = t * t * (3 - 2 * t);
        const n =
          (noise2(x * 0.025, z * 0.025, seed) - 0.5) +
          (noise2(x * 0.06, z * 0.06, seed + 17) - 0.5) * 0.45 +
          (noise2(x * 0.13, z * 0.13, seed + 43) - 0.5) * 0.2;
        const combined = Math.max(0, Math.min(1, (n + 0.85) / 1.7));
        const outerRidge = Math.pow(Math.max(0, Math.min(1, (dist - 62) / 56)), 2) * 0.45;
        heights.push(Math.max(0, Math.min(1, combined * mask + outerRidge)) * maxHeight);
      }
    }

    const slopeZones = { flat: 0, gentle: 0, steep: 0, cliff: 0 };
    const dxArr = new Float64Array(heights.length);
    const dzArr = new Float64Array(heights.length);
    const slopeDegArr = new Float64Array(heights.length);
    let slopeSum = 0;
    let maxSlope = 0;
    let walkableCount = 0;
    let nSumX = 0;
    let nSumY = 0;
    let nSumZ = 0;
    let peakIdx = 0;
    let peakH = -Infinity;
    for (let zi = 0; zi < gridSize; zi++) {
      for (let xi = 0; xi < gridSize; xi++) {
        const idx = zi * gridSize + xi;
        const h = heights[idx];
        if (h > peakH) {
          peakH = h;
          peakIdx = idx;
        }
        const hL = heights[zi * gridSize + Math.max(0, xi - 1)];
        const hR = heights[zi * gridSize + Math.min(gridSize - 1, xi + 1)];
        const hD = heights[Math.max(0, zi - 1) * gridSize + xi];
        const hU = heights[Math.min(gridSize - 1, zi + 1) * gridSize + xi];
        const dz = (hU - hD) / (step * 2);
        const dx = (hR - hL) / (step * 2);
        dxArr[idx] = dx;
        dzArr[idx] = dz;
        const nLen = Math.hypot(-dx, 1, -dz) || 1;
        nSumX += -dx / nLen;
        nSumY += 1 / nLen;
        nSumZ += -dz / nLen;
        const deg = (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
        slopeDegArr[idx] = deg;
        slopeSum += deg;
        if (deg > maxSlope) maxSlope = deg;
        if (deg < 32) walkableCount++;
        if (deg <= 10) slopeZones.flat++;
        else if (deg <= 22) slopeZones.gentle++;
        else if (deg <= 32) slopeZones.steep++;
        else slopeZones.cliff++;
      }
    }

    // Linear Algebra: normalized mean surface normal + orthonormal frame determinant
    const mnLen = Math.hypot(nSumX, nSumY, nSumZ) || 1;
    const meanNormal = [nSumX / mnLen, nSumY / mnLen, nSumZ / mnLen];
    const refVec = Math.abs(meanNormal[0]) < 0.85 ? [1, 0, 0] : [0, 0, 1];
    const rxRaw = meanNormal[1] * refVec[2] - meanNormal[2] * refVec[1];
    const ryRaw = meanNormal[2] * refVec[0] - meanNormal[0] * refVec[2];
    const rzRaw = meanNormal[0] * refVec[1] - meanNormal[1] * refVec[0];
    const rLen = Math.hypot(rxRaw, ryRaw, rzRaw) || 1;
    const rightVec = [rxRaw / rLen, ryRaw / rLen, rzRaw / rLen];
    const fwdVec = [
      rightVec[1] * meanNormal[2] - rightVec[2] * meanNormal[1],
      rightVec[2] * meanNormal[0] - rightVec[0] * meanNormal[2],
      rightVec[0] * meanNormal[1] - rightVec[1] * meanNormal[0],
    ];
    const basisDet =
      rightVec[0] * (meanNormal[1] * fwdVec[2] - meanNormal[2] * fwdVec[1]) -
      meanNormal[0] * (rightVec[1] * fwdVec[2] - rightVec[2] * fwdVec[1]) +
      fwdVec[0] * (rightVec[1] * meanNormal[2] - rightVec[2] * meanNormal[1]);

    // Calculus: Laplacian curvature + 2D trapezoidal volume integral + gradient descent path
    let lapSum = 0;
    let maxLap = -Infinity;
    let minLap = Infinity;
    for (let zi = 0; zi < gridSize; zi++) {
      for (let xi = 0; xi < gridSize; xi++) {
        const d2x = (dxArr[zi * gridSize + Math.min(gridSize - 1, xi + 1)] - dxArr[zi * gridSize + Math.max(0, xi - 1)]) / (step * 2);
        const d2z = (dzArr[Math.min(gridSize - 1, zi + 1) * gridSize + xi] - dzArr[Math.max(0, zi - 1) * gridSize + xi]) / (step * 2);
        const lap = d2x + d2z;
        lapSum += lap;
        if (lap > maxLap) maxLap = lap;
        if (lap < minLap) minLap = lap;
      }
    }
    let volumeIntegral = 0;
    for (let zi = 0; zi < gridSize; zi++) {
      const wz = zi === 0 || zi === gridSize - 1 ? 0.5 : 1.0;
      let rowInt = 0;
      for (let xi = 0; xi < gridSize; xi++) {
        const wx = xi === 0 || xi === gridSize - 1 ? 0.5 : 1.0;
        rowInt += heights[zi * gridSize + xi] * wx * step;
      }
      volumeIntegral += rowInt * wz * step;
    }
    let gdZ = Math.floor(peakIdx / gridSize);
    let gdX = peakIdx % gridSize;
    const gdPath: Array<{ x: number; y: number; z: number }> = [];
    for (let iter = 0; iter < 8; iter++) {
      const iz = Math.max(0, Math.min(gridSize - 1, Math.round(gdZ)));
      const ix = Math.max(0, Math.min(gridSize - 1, Math.round(gdX)));
      const idx = iz * gridSize + ix;
      gdPath.push({
        x: Number((-worldSize * 0.5 + ix * step).toFixed(2)),
        y: Number(heights[idx].toFixed(2)),
        z: Number((-worldSize * 0.5 + iz * step).toFixed(2)),
      });
      const gx = dxArr[idx];
      const gz = dzArr[idx];
      const gn = Math.hypot(gx, gz);
      if (gn < 1e-3) break;
      gdX = Math.max(0, Math.min(gridSize - 1, gdX - 1.5 * (gx / gn)));
      gdZ = Math.max(0, Math.min(gridSize - 1, gdZ - 1.5 * (gz / gn)));
    }

    // Probability: Gaussian mean/std, Softmax spawn weights, Shannon entropy, Bayesian loot posterior
    const sorted = [...heights].sort((a, b) => a - b);
    const meanH = heights.reduce((acc, v) => acc + v, 0) / heights.length;
    const stdH = Math.max(0.5, Math.sqrt(heights.reduce((acc, v) => acc + (v - meanH) ** 2, 0) / heights.length));
    const logits = new Float64Array(heights.length);
    let maxLogit = -Infinity;
    let highCount = 0;
    let steepCount = 0;
    const p70 = sorted[Math.floor(sorted.length * 0.7)];
    for (let i = 0; i < heights.length; i++) {
      if (heights[i] > p70) highCount++;
      if (slopeDegArr[i] > 18) steepCount++;
      const gauss = Math.exp(-0.5 * ((heights[i] - meanH) / stdH) ** 2) / (stdH * Math.sqrt(2 * Math.PI));
      const lg = gauss * 4 + (slopeDegArr[i] < 32 ? 1.0 : -3.5);
      logits[i] = lg;
      if (lg > maxLogit) maxLogit = lg;
    }
    let expSum = 0;
    for (let i = 0; i < logits.length; i++) expSum += Math.exp(logits[i] - maxLogit);
    let entropyBits = 0;
    for (let i = 0; i < logits.length; i++) {
      const p = Math.exp(logits[i] - maxLogit) / expSum;
      if (p > 1e-12) entropyBits -= p * Math.log2(p);
    }
    const highRatio = highCount / heights.length;
    const steepRatio = steepCount / heights.length;
    const priors = [0.62, 0.28, 0.1];
    const evidence = [
      Math.max(0.1, 1 - 0.55 * steepRatio),
      Math.max(0.1, 0.45 + 0.65 * highRatio),
      Math.max(0.05, 0.2 + 1.25 * (highRatio * steepRatio + 0.12)) * (['space', 'colosseum', 'snow_peak'].includes(biome) ? 1.3 : 1),
    ];
    const postRaw = priors.map((p, i) => p * evidence[i]);
    const postSum = postRaw[0] + postRaw[1] + postRaw[2];
    const tierLogits = [1.2, 0.35 + highRatio * 0.6, -0.85 + steepRatio * 0.9];
    const maxTier = Math.max(...tierLogits);
    const tierExp = tierLogits.map((v) => Math.exp(v - maxTier));
    const tierSum = tierExp[0] + tierExp[1] + tierExp[2];

    res.json({
      engine: 'ts_parity_fallback',
      pythonScript: 'scripts/nexora_terrain_analytics.py',
      pythonCommand: `pip install -r requirements.txt && python3 scripts/nexora_terrain_analytics.py --seed ${seed} --biome ${biome} --grid ${gridSize}`,
      note: 'Host runtime Python does not have numpy/pandas preinstalled; computed identical grid, linear algebra, calculus, and probability metrics in TypeScript.',
      seed,
      biome,
      gridSize,
      worldSize,
      elevationStats: {
        min: Number(sorted[0].toFixed(3)),
        mean: Number(meanH.toFixed(3)),
        p90: Number(sorted[Math.floor(sorted.length * 0.9)].toFixed(3)),
        max: Number(sorted[sorted.length - 1].toFixed(3)),
      },
      slopeStats: {
        meanDeg: Number((slopeSum / heights.length).toFixed(2)),
        maxDeg: Number(maxSlope.toFixed(2)),
        walkablePercent: Number(((walkableCount / heights.length) * 100).toFixed(2)),
      },
      slopeZones,
      linearAlgebra: {
        meanNormalVector: meanNormal.map((v) => Number(v.toFixed(4))),
        basisDeterminant: Number(basisDet.toFixed(4)),
      },
      calculus: {
        meanCurvatureLaplacian: Number((lapSum / heights.length).toFixed(5)),
        minBasinLaplacian: Number(minLap.toFixed(4)),
        maxRidgeLaplacian: Number(maxLap.toFixed(4)),
        terrainVolumeIntegralM3: Number(volumeIntegral.toFixed(1)),
        gradientDescentPath: gdPath,
      },
      probability: {
        elevationMeanMu: Number(meanH.toFixed(3)),
        elevationStdSigma: Number(stdH.toFixed(3)),
        shannonEntropyBits: Number(entropyBits.toFixed(3)),
        softmaxSpawnTiers: {
          standard: Number((tierExp[0] / tierSum).toFixed(4)),
          veteran: Number((tierExp[1] / tierSum).toFixed(4)),
          boss: Number((tierExp[2] / tierSum).toFixed(4)),
        },
        bayesianLootPosterior: {
          common: Number((postRaw[0] / postSum).toFixed(4)),
          rare: Number((postRaw[1] / postSum).toFixed(4)),
          mythic: Number((postRaw[2] / postSum).toFixed(4)),
        },
      },
      spawnCount: 1 + enemyCount + 36,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 500).json({ error: info.message });
  }
});

// 10b. Luma Labs Dream Machine Video Generation & Extension (ray-2 / ray-flash-2)
app.post('/api/video/luma', async (req, res) => {
  try {
    const lumaKey = getLumaApiKey();
    if (!lumaKey) {
      res.status(503).json({
        error:
          'Luma Labs Dream Machine requires LUMAAI_API_KEY (or LUMA_API_KEY) in Settings > Secrets. Add your Luma API key or use Free AI Cinema.',
      });
      return;
    }

    const {
      prompt,
      durationSeconds = 5,
      aspectRatio = '16:9',
      resolution = '720p',
      style = 'Cinematic 3D',
      cameraOverride = 'auto',
      filmGrade = 'auto',
      model = 'ray-2',
      previousGenerationId,
      startImageUrl,
    } = req.body as {
      prompt?: string;
      durationSeconds?: number;
      aspectRatio?: string;
      resolution?: string;
      style?: string;
      cameraOverride?: string;
      filmGrade?: string;
      model?: 'ray-2' | 'ray-flash-2';
      previousGenerationId?: string;
      startImageUrl?: string;
    };

    const cleanPrevId = typeof previousGenerationId === 'string' ? previousGenerationId.trim() : '';
    const isExtend = Boolean(cleanPrevId);
    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    const cleanStartImg = typeof startImageUrl === 'string' ? startImageUrl.trim() : '';

    if (cleanStartImg && !isSafeExternalHttpsUrl(cleanStartImg)) {
      res.status(400).json({ error: 'startImageUrl must be a valid public HTTPS image URL.' });
      return;
    }

    if (!cleanPrompt && !isExtend) {
      res.status(400).json({ error: 'Prompt is required for Luma Labs generation.' });
      return;
    }

    const lumaRatio =
      aspectRatio === '9:16'
        ? '9:16'
        : aspectRatio === '1:1'
          ? '1:1'
          : '16:9';
    const lumaRes =
      resolution === '1080p'
        ? '1080p'
        : resolution === '540p'
          ? '540p'
          : '720p';
    const clampedSecs = Number(durationSeconds) >= 8 ? 9 : 5;
    const lumaModel = model === 'ray-flash-2' ? 'ray-flash-2' : 'ray-2';

    const lumaConcept = mapCameraOverrideToLumaConcept(cameraOverride);
    const camDirective =
      cameraOverride && cameraOverride !== 'auto'
        ? ` Camera movement: ${cameraOverride.replace(/[-_]/g, ' ')}.`
        : '';
    const gradeDirective =
      filmGrade && filmGrade !== 'auto' && filmGrade !== 'clean'
        ? ` Color grade: ${filmGrade.replace('_', ' ')} cinema look.`
        : '';
    const directedPrompt = isExtend
      ? `${cleanPrompt || 'Continue seamlessly with continuous cinematic camera motion'}.${camDirective}${gradeDirective}`
      : `${cleanPrompt}. Style: ${style}.${camDirective}${gradeDirective} Photorealistic continuous cinema motion.`;

    const createBody: Record<string, unknown> = {
      model: lumaModel,
      prompt: directedPrompt,
      aspect_ratio: lumaRatio,
      resolution: lumaRes,
      duration: `${clampedSecs}s`,
    };
    if (lumaConcept) {
      createBody.concepts = [{ key: lumaConcept }];
    }
    if (cleanPrevId) {
      createBody.keyframes = {
        frame0: {
          type: 'generation',
          id: cleanPrevId,
        },
      };
    } else if (cleanStartImg) {
      createBody.keyframes = {
        frame0: {
          type: 'image',
          url: cleanStartImg,
        },
      };
    }

    const createRes = await fetch('https://api.lumalabs.ai/dream-machine/v1/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${lumaKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(createBody),
    });

    const createdJson = (await createRes.json().catch(() => ({}))) as {
      id?: string;
      state?: string;
      failure_reason?: string;
      detail?: string;
      error?: string;
    };

    if (!createRes.ok || !createdJson.id) {
      const errMsg =
        createdJson.failure_reason ||
        createdJson.detail ||
        createdJson.error ||
        `Luma API error (HTTP ${createRes.status})`;
      res.status(createRes.status >= 400 ? createRes.status : 502).json({ error: errMsg });
      return;
    }

    const generationId = createdJson.id;
    let finalVideoUrl = '';
    const startedAt = Date.now();
    const maxWaitMs = 180000;

    while (Date.now() - startedAt < maxWaitMs) {
      const pollRes = await fetch(
        `https://api.lumalabs.ai/dream-machine/v1/generations/${encodeURIComponent(generationId)}`,
        {
          headers: {
            Authorization: `Bearer ${lumaKey}`,
            Accept: 'application/json',
          },
        }
      );
      const pollJson = (await pollRes.json().catch(() => ({}))) as {
        state?: string;
        failure_reason?: string;
        assets?: { video?: string };
      };
      if (pollJson.state === 'completed' && pollJson.assets?.video) {
        finalVideoUrl = pollJson.assets.video;
        break;
      }
      if (pollJson.state === 'failed') {
        res.status(502).json({
          error: pollJson.failure_reason || 'Luma Dream Machine generation failed.',
        });
        return;
      }
      await new Promise((r) => setTimeout(r, 3500));
    }

    if (!finalVideoUrl) {
      res.status(504).json({
        error: 'Luma Labs rendering timed out before completion. Please try a shorter 5s clip.',
      });
      return;
    }

    // Attempt small-clip base64 relay (<18MB) for direct download without CORS blocks, falling back to signed URL
    let videoBase64 = '';
    if (isSafeExternalHttpsUrl(finalVideoUrl)) {
      try {
        const vidFetch = await fetch(finalVideoUrl, { signal: AbortSignal.timeout(25000) });
        if (vidFetch.ok) {
          const len = Number(vidFetch.headers.get('content-length') || '0');
          if (!len || len < 18 * 1024 * 1024) {
            const buf = Buffer.from(await vidFetch.arrayBuffer());
            if (buf.length < 18 * 1024 * 1024) {
              videoBase64 = buf.toString('base64');
            }
          }
        }
      } catch {
        // Keep direct CDN videoUrl
      }
    }

    res.json({
      videoUrl: finalVideoUrl,
      videoBase64: videoBase64 || undefined,
      mimeType: 'video/mp4',
      model: lumaModel,
      durationSeconds: clampedSecs,
      aspectRatio: lumaRatio,
      resolution: lumaRes,
      generationId,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 11. Single-File 3D Three.js Game Studio Generator & Iterative Editor
function extractServerGameHtml(rawText: string): string {
  let text = (rawText || '').trim();
  if (!text) return '';

  const fenceMatch = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenceMatch && /<html|<!doctype/i.test(fenceMatch[1])) {
    text = fenceMatch[1].trim();
  } else {
    text = text
      .replace(/^```(?:html|xml)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  const doctypeIdx = text.search(/<!doctype\s+html/i);
  const htmlIdx = text.search(/<html[\s>]/i);
  const startIdx = doctypeIdx >= 0 ? doctypeIdx : htmlIdx;
  if (startIdx > 0) {
    text = text.slice(startIdx);
  }

  const endHtmlIdx = text.toLowerCase().lastIndexOf('</html>');
  if (endHtmlIdx >= 0) {
    text = text.slice(0, endHtmlIdx + '</html>'.length);
  }

  // Guard against hallucinated nonexistent three/addons/audio/AudioContext.js imports that fail CORS in srcdoc iframes
  text = text.replace(
    /import\s*\{[^}]*AudioContext[^}]*\}\s*from\s*['"][^'"]*three\/addons\/[^'"]*['"]\s*;?/gi,
    'const _NativeAudioCtx = window.AudioContext || window.webkitAudioContext;'
  );

  // Ensure <script> blocks with ES imports use type="module"
  text = text.replace(
    /<script(?![^>]*\btype\s*=)([^>]*)>([\s\S]*?)<\/script>/gi,
    (full, attrs: string, body: string) =>
      /\bimport\s+(?:[\w*{}\s,]+\s+from\s+)?['"][^'"]+['"]/.test(body)
        ? `<script type="module"${attrs}>${body}</script>`
        : full
  );

  // Fix wrong PMREMGenerator argument (e.g. new THREE.PMREMGenerator(new RoomEnvironment()))
  text = text.replace(
    /new\s+THREE\.PMREMGenerator\s*\(\s*new\s+RoomEnvironment\s*\([^)]*\)\s*\)/g,
    'new THREE.PMREMGenerator(renderer)'
  );

  // Fix mistaken CanvasTexture(canvas, THREE.SRGBColorSpace) 2nd-arg colorSpace bug
  text = text.replace(
    /new\s+THREE\.CanvasTexture\s*\(\s*([^,)]+)\s*,\s*THREE\.SRGBColorSpace\s*\)/g,
    '((t)=>{t.colorSpace=THREE.SRGBColorSpace;return t;})(new THREE.CanvasTexture($1))'
  );

  // Guard against null or canvas DOM targets on appendChild(renderer.domElement)
  text = text.replace(
    /document\.(getElementById|querySelector)\s*\(\s*(['"][^'"]+['"])\s*\)\s*\.appendChild\s*\(\s*([a-zA-Z_$][\w$]*\.domElement)\s*\)/g,
    (_m, method: string, selector: string, domEl: string) =>
      `((function(el){ if(el && el.tagName !== 'CANVAS'){ el.appendChild(${domEl}); } else { document.body.appendChild(${domEl}); } })(document.${method}(${selector})))`
  );

  // Ensure renderer.setSize is called if omitted before appending renderer.domElement
  if (!/\.setSize\s*\(/i.test(text)) {
    text = text.replace(
      /(\b([a-zA-Z_$][\w$]*)\.domElement\b)/,
      (m, _full, varName: string) => `(${varName}.setSize(window.innerWidth, window.innerHeight), ${m})`
    );
  }

  // Guard DOM event bindings & audioContext suspend/resume against missing optional HUD elements
  text = text.replace(
    /document\.(getElementById|querySelector)\s*\(([^)]+)\)\s*\.addEventListener\s*\(/g,
    'document.$1($2)?.addEventListener('
  );
  text = text.replace(
    /\baudioContext\.(suspend|resume)\s*\(/g,
    'audioContext?.$1('
  );

  if (/new\s+THREE\.WebGLRenderer\s*\(\s*\{(?![^}]*\bcanvas\s*:)/i.test(text)) {
    text = text.replace(/<canvas\b[^>]*>\s*<\/canvas>/gi, '');
  }

  if (!text.includes('/* nx-layer-fix */') && /<\/head>/i.test(text)) {
    text = text.replace(
      /<\/head>/i,
      `<style>/* nx-layer-fix */ canvas{position:fixed;inset:0;z-index:0;display:block;} #hud,#ui,#overlay,#game-over,.hud,.thumbstick,.action-button,#thumbstick,#action-button,#mute-button,#restart-button{z-index:20;}</style></head>`
    );
  }

  // Never leave CSS backdrop-filter over active WebGL/2D canvases (prevents headless/mobile compositor stalls)
  if (/three|<canvas/i.test(text)) {
    text = text.replace(/(?:-webkit-)?backdrop-filter\s*:[^;}{]+;?/gi, '');
  }

  return text.trim();
}

function extractServerGameMeta(
  html: string,
  fallbackTitle: string
): { title: string; summary: string } {
  const titleMatch = html.match(/<title>([^<]{1,90})<\/title>/i);
  const summaryComment = html.match(/<!--\s*SUMMARY:\s*([\s\S]{1,280}?)\s*-->/i);
  const rawTitle = titleMatch?.[1]?.replace(/\s+/g, ' ').trim();
  return {
    title: rawTitle && rawTitle.length > 1 ? rawTitle : fallbackTitle,
    summary:
      summaryComment?.[1]?.replace(/\s+/g, ' ').trim() ||
      'Generated complete self-contained Three.js 3D game with PBR lighting, procedural textures, Web Audio SFX, AABB physics, and mobile + desktop controls.',
  };
}

const VALID_SUB_ARCHETYPES = new Set([
  'open_world_gta',
  'supercar',
  'open_world_drive',
  'fps_shooter',
  'space_shooter',
  'tank_war',
  'zombie_survival',
  'horror_survival',
  'knight_duel',
  'soccer',
  'basketball',
  'cricket',
  'flight_sim',
  'parkour',
  'maze_puzzle',
  'voxel_sandbox',
  'sandbox_world',
]);

const VALID_BIOMES = new Set([
  'city',
  'coastal',
  'forest',
  'desert',
  'space',
  'stadium',
  'colosseum',
  'cyber_grid',
  'snow_peak',
]);

const VALID_THEME_MODES = new Set([
  'daylight',
  'sunset',
  'neon_night',
  'cyber',
  'studio_light',
  'studio_dark',
  'emerald',
]);

const VALID_WEATHERS = new Set(['clear', 'rain', 'snow', 'mist']);

const VALID_CAMERAS = new Set([
  'Third-Person',
  'Chase Cam',
  'First-Person',
  'Isometric 3D',
]);

const SUB_TO_CATEGORY: Record<string, string> = {
  open_world_gta: 'sandbox',
  supercar: 'racing',
  open_world_drive: 'racing',
  fps_shooter: 'shooter',
  space_shooter: 'shooter',
  tank_war: 'shooter',
  zombie_survival: 'survival',
  horror_survival: 'survival',
  knight_duel: 'fighting',
  soccer: 'sports',
  basketball: 'sports',
  cricket: 'sports',
  flight_sim: 'simulator',
  parkour: 'platformer',
  maze_puzzle: 'puzzle',
  voxel_sandbox: 'sandbox',
  sandbox_world: 'sandbox',
};

app.post('/api/game-director', async (req, res) => {
  const {
    prompt = '',
    cameraView = 'Auto',
    difficulty = 'Balanced',
    previousState = null,
    modelId = 'muranyi-3.2',
    provider = 'muranyi',
    customInstructions = '',
  } = req.body as {
    prompt?: string;
    cameraView?: string;
    difficulty?: string;
    previousState?: Record<string, unknown> | null;
    modelId?: string;
    provider?: AiProviderId;
    customInstructions?: string;
  };

  const cleanPrompt = (prompt || '').trim();
  if (!cleanPrompt) {
    res.status(400).json({ error: 'Prompt is required.' });
    return;
  }

  const normalizedDiff: 'Relaxed' | 'Balanced' | 'Hardcore' =
    difficulty === 'Relaxed' || difficulty === 'Hardcore' ? difficulty : 'Balanced';
  const prevTypedState: UniversalProjectState | null =
    previousState && typeof previousState === 'object' && typeof previousState.category === 'string'
      ? (previousState as unknown as UniversalProjectState)
      : null;
  const isIncremental = Boolean(prevTypedState && isIncrementalTweakPrompt(cleanPrompt, prevTypedState));
  const baseParsed = parseUniversalPrompt(cleanPrompt, 'threejs', 'game', normalizedDiff, prevTypedState);
  const profile = resolveModelExecutionProfile(provider, modelId);

  try {
    if (!isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY')) {
      res.json({
        title: baseParsed.title,
        category: baseParsed.category,
        subArchetype: baseParsed.subArchetype,
        worldBiome: baseParsed.worldBiome,
        themeMode: baseParsed.themeMode,
        weather: baseParsed.weather,
        cameraView: cameraView !== 'Auto' ? cameraView : baseParsed.cameraView,
        primaryColor: baseParsed.primaryColor,
        accentColor: baseParsed.accentColor,
        playerSpeed: baseParsed.playerSpeed,
        enemyCount: baseParsed.enemyCount,
      });
      return;
    }
    const ai = getGeminiClient();
    const systemPrompt = appendCustomInstructions(
      `You are NEXORA AI, the Lead 3D Game & Interactive World Director for an ultra-realistic, 100% procedural Three.js PBR engine.
${profile.systemDirective}
Interpret the user's prompt in ANY language (English, Hindi, Hinglish, Spanish, French, Arabic, Japanese, etc.) and output ONLY a compact JSON blueprint choosing the ideal AAA 3D world configuration.

ALLOWED ENUMS:
- subArchetype: "open_world_gta" | "supercar" | "open_world_drive" | "fps_shooter" | "space_shooter" | "tank_war" | "zombie_survival" | "horror_survival" | "knight_duel" | "soccer" | "basketball" | "cricket" | "flight_sim" | "parkour" | "maze_puzzle" | "voxel_sandbox" | "sandbox_world"
- worldBiome: "city" | "coastal" | "forest" | "desert" | "space" | "stadium" | "colosseum" | "cyber_grid" | "snow_peak"
- themeMode: "daylight" | "sunset" | "neon_night" | "cyber" | "emerald"
- weather: "clear" | "rain" | "snow" | "mist"
- cameraView: "Third-Person" | "Chase Cam" | "First-Person" | "Isometric 3D"

RULES:
- Pick rich atmospheric hex colors ("primaryColor", "accentColor") that match the exact vibe requested (e.g. Vice City sunset pink/cyan, Mumbai monsoon slate/amber, Dark horror crimson/teal, Cricket emerald/gold).
- Write "title" (2-5 punchy words) and "summary" as a concise Game Blueprint note (core loop/objective, damped camera behavior, ground-snapped collision rules, and lighting/landmark atmosphere).
- CRITICAL UPGRADE PRESERVATION: When previousState is provided for an upgrade/tweak request, KEEP title, subArchetype, worldBiome, themeMode, weather, primaryColor, accentColor, and cameraView identical to previousState unless the user explicitly asks to change that specific setting!
- ITERATION & SELF-CORRECTION: If the user says a previous build felt basic, broken, or repetitive, diagnose the exact flaw in "summary" (e.g. stiff camera, missing bounds, flat terrain) and boost gameplay tuning accordingly.`,
      customInstructions
    );

    const userContent = prevTypedState
      ? `Previous 3D World State (${isIncremental ? 'INCREMENTAL UPGRADE — DO NOT REPLACE CORE GAME' : 'Context'}): ${JSON.stringify({
          title: prevTypedState.title,
          subArchetype: prevTypedState.subArchetype,
          worldBiome: prevTypedState.worldBiome,
          themeMode: prevTypedState.themeMode,
          weather: prevTypedState.weather,
          cameraView: prevTypedState.cameraView,
          primaryColor: prevTypedState.primaryColor,
          accentColor: prevTypedState.accentColor,
        })}\nUser Request (${cameraView}, ${normalizedDiff}): ${cleanPrompt}`
      : `New 3D Request (${cameraView}, ${normalizedDiff}): ${cleanPrompt}`;

    const candidates = profile.geminiCandidates;
    let rawJsonText = '';

    for (const model of candidates) {
      try {
        const resp = await ai.models.generateContent({
          model,
          contents: userContent,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            abortSignal: AbortSignal.timeout(14000),
            maxOutputTokens: 1024,
            ...(model === TEXT_MODEL
              ? { thinkingConfig: { thinkingLevel: profile.thinkingLevel === ThinkingLevel.HIGH ? ThinkingLevel.MEDIUM : profile.thinkingLevel } }
              : {}),
          },
        });
        if (resp.text && resp.text.trim().length > 10) {
          rawJsonText = resp.text.trim();
          break;
        }
      } catch (err) {
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) throw err;
      }
    }

    let parsedJson: Record<string, unknown> = {};
    if (rawJsonText) {
      const cleaned = rawJsonText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsedJson = JSON.parse(cleaned) as Record<string, unknown>;
    }

    const cleanLower = cleanPrompt.toLowerCase();
    const askedTheme = /\b(theme|mode|night|day|daylight|sunny|sunset|dusk|cyber|neon|dark|light|emerald|mood|lighting|atmosphere)\b/i.test(cleanLower);
    const askedWeather = /\b(rain|storm|snow|blizzard|mist|fog|haze|clear sky|sunny|weather)\b/i.test(cleanLower);
    const askedColor = /\b(color|colour|palette|red|crimson|blue|cyan|green|emerald|purple|violet|gold|orange|pink|neon)\b/i.test(cleanLower);
    const askedCamera = /\b(first[- ]?person|fps|chase|isometric|third[- ]?person|camera)\b/i.test(cleanLower);
    const askedSlowOrEasy = /\b(slower|slow down|easier|fewer|less enem)\b/i.test(cleanLower);

    const subArchetype = isIncremental
      ? prevTypedState?.subArchetype || baseParsed.subArchetype
      : typeof parsedJson.subArchetype === 'string' && VALID_SUB_ARCHETYPES.has(parsedJson.subArchetype)
        ? parsedJson.subArchetype
        : baseParsed.subArchetype;

    const worldBiome = isIncremental
      ? baseParsed.worldBiome
      : typeof parsedJson.worldBiome === 'string' && VALID_BIOMES.has(parsedJson.worldBiome)
        ? parsedJson.worldBiome
        : baseParsed.worldBiome;

    const themeMode =
      isIncremental && !askedTheme
        ? baseParsed.themeMode
        : typeof parsedJson.themeMode === 'string' && VALID_THEME_MODES.has(parsedJson.themeMode)
          ? parsedJson.themeMode
          : baseParsed.themeMode;

    const weather =
      isIncremental && !askedWeather
        ? baseParsed.weather
        : typeof parsedJson.weather === 'string' && VALID_WEATHERS.has(parsedJson.weather)
          ? parsedJson.weather
          : baseParsed.weather;

    const chosenCamera =
      cameraView !== 'Auto' && VALID_CAMERAS.has(cameraView)
        ? cameraView
        : isIncremental && !askedCamera
          ? baseParsed.cameraView
          : typeof parsedJson.cameraView === 'string' && VALID_CAMERAS.has(parsedJson.cameraView)
            ? parsedJson.cameraView
            : baseParsed.cameraView;

    const hexRx = /^#[0-9a-fA-F]{6}$/;
    const primaryColor =
      isIncremental && !askedColor
        ? baseParsed.primaryColor
        : typeof parsedJson.primaryColor === 'string' && hexRx.test(parsedJson.primaryColor)
          ? parsedJson.primaryColor
          : baseParsed.primaryColor;
    const accentColor =
      isIncremental && !askedColor
        ? baseParsed.accentColor
        : typeof parsedJson.accentColor === 'string' && hexRx.test(parsedJson.accentColor)
          ? parsedJson.accentColor
          : baseParsed.accentColor;

    const parsedSpeed =
      typeof parsedJson.playerSpeed === 'number' && Number.isFinite(parsedJson.playerSpeed)
        ? Math.min(40, Math.max(14, Math.round(parsedJson.playerSpeed)))
        : baseParsed.playerSpeed;
    const parsedEnemies =
      typeof parsedJson.enemyCount === 'number' && Number.isFinite(parsedJson.enemyCount)
        ? Math.min(18, Math.max(2, Math.round(parsedJson.enemyCount)))
        : baseParsed.enemyCount;

    res.json({
      title: isIncremental
        ? prevTypedState?.title || baseParsed.title
        : typeof parsedJson.title === 'string' && parsedJson.title.trim().length > 1
          ? parsedJson.title.trim().slice(0, 60)
          : baseParsed.title,
      aiDirectedSummary: (() => {
        if (typeof parsedJson.summary !== 'string') return undefined;
        const cleanedSummary = parsedJson.summary
          .trim()
          .replace(/^core\s+loop\s*(?:&\s*objective)?\s*[:\-–]\s*/i, '')
          .trim();
        if (cleanedSummary.length <= 6) return undefined;
        if (cleanedSummary.length <= 480) return cleanedSummary;
        const clipped = cleanedSummary.slice(0, 480);
        const lastPeriod = clipped.lastIndexOf('.');
        return lastPeriod > 160 ? clipped.slice(0, lastPeriod + 1) : `${clipped.replace(/\s+\S*$/, '')}...`;
      })(),
      category: (subArchetype && SUB_TO_CATEGORY[subArchetype]) || baseParsed.category,
      subArchetype,
      worldBiome,
      themeMode,
      weather,
      cameraView: chosenCamera,
      primaryColor,
      accentColor,
      playerSpeed: isIncremental && !askedSlowOrEasy ? Math.max(baseParsed.playerSpeed, parsedSpeed) : parsedSpeed,
      enemyCount: isIncremental && !askedSlowOrEasy ? Math.max(baseParsed.enemyCount, parsedEnemies) : parsedEnemies,
      features: baseParsed.features,
      upgrades: baseParsed.upgrades,
      promptKeywords: baseParsed.promptKeywords,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/game', async (req, res) => {
  const {
    prompt = '',
    cameraView: rawCameraView = 'Auto',
    atmosphere = 'Auto',
    difficulty = 'Balanced',
    previousState = null,
    previousHtml = '',
    previousFiles = [],
    engine: rawEngine = 'auto',
    creationKind: rawCreationKind = 'auto',
    speedMode = 'quality',
    modelId = 'muranyi-3.2',
    provider = 'muranyi',
    stream = false,
    customInstructions = '',
  } = req.body as {
    prompt?: string;
    cameraView?: string;
    atmosphere?: string;
    difficulty?: string;
    previousState?: Record<string, unknown> | null;
    previousHtml?: string;
    previousFiles?: StudioScriptFile[];
    engine?: GameTargetEngine | 'auto';
    creationKind?: StudioCreationMode | 'auto';
    speedMode?: 'fast' | 'quality';
    modelId?: string;
    provider?: AiProviderId;
    stream?: boolean;
    customInstructions?: string;
  };

  const cleanPrompt = (prompt || '').trim();
  if (!cleanPrompt) {
    res.status(400).json({ error: 'Please describe the 3D game, 2D game, or website you want to build.' });
    return;
  }

  const normalizedDiff: 'Relaxed' | 'Balanced' | 'Hardcore' =
    difficulty === 'Relaxed' || difficulty === 'Hardcore' ? difficulty : 'Balanced';
  const prevGameState: UniversalProjectState | null =
    previousState && typeof previousState === 'object' && typeof previousState.category === 'string'
      ? (previousState as unknown as UniversalProjectState)
      : null;
  const parsedIntent = parseUniversalPrompt(
    cleanPrompt,
    rawEngine,
    rawCreationKind,
    normalizedDiff,
    prevGameState
  );

  const targetEngine: GameTargetEngine = parsedIntent.engine;
  const targetMode: StudioCreationMode = parsedIntent.kind;
  const cameraView =
    !rawCameraView || rawCameraView === 'Auto'
      ? parsedIntent.cameraView || inferAutoGameCamera(cleanPrompt)
      : rawCameraView;

  let sseStarted = false;
  const sendSse = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const profile = resolveModelExecutionProfile(provider, modelId);
    const hasGeminiConfigured = isEnvConfigured('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
    const openRouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const nativeStudioCfg = getNativeEndpointConfig(profile);

    if (!hasGeminiConfigured && !openRouterKey && !nativeStudioCfg) {
      const localBuilt = synthesizeUniversalProject(
        {
          prompt: cleanPrompt,
          engine: rawEngine,
          creationKind: rawCreationKind,
          difficulty: normalizedDiff,
          cameraView: (rawCameraView || 'Auto') as GameCameraView,
          speedMode,
        },
        prevGameState
      );
      if (stream) {
        sseStarted = true;
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        sendSse({
          done: true,
          engine: localBuilt.engine,
          creationKind: localBuilt.creationKind,
          title: localBuilt.title,
          summary: localBuilt.summary,
          setupGuide: localBuilt.setupGuide,
          projectState: localBuilt.projectState,
          html: localBuilt.html,
          files: localBuilt.files,
        });
        res.end();
        return;
      }
      res.json({
        engine: localBuilt.engine,
        creationKind: localBuilt.creationKind,
        title: localBuilt.title,
        summary: localBuilt.summary,
        setupGuide: localBuilt.setupGuide,
        projectState: localBuilt.projectState,
        html: localBuilt.html,
        files: localBuilt.files,
      });
      return;
    }

    const ai = hasGeminiConfigured ? getGeminiClient() : null;
    const isFastMode = speedMode === 'fast' || profile.modelId === 'muranyi-fast';
    const hasCustomAtmosphere = Boolean(atmosphere && atmosphere !== 'Auto');
    const fallbackTitle =
      parsedIntent.title ||
      cleanPrompt.replace(/\s+/g, ' ').trim().slice(0, 46) ||
      (targetMode === 'webapp'
        ? 'Interactive Web Studio'
        : targetMode === 'game2d'
          ? '2D Arcade Game'
          : targetMode === 'video3d'
            ? '3D Cinematic Scene'
            : '3D Arena Game');

    const modelCandidates = isFastMode
      ? ['gemini-3.1-flash-lite', TEXT_MODEL]
      : profile.geminiCandidates;
    const thinkingLevel = isFastMode
      ? ThinkingLevel.LOW
      : targetEngine === 'threejs'
        ? ThinkingLevel.MEDIUM
        : profile.thinkingLevel;
    const timeoutMs = isFastMode ? 35000 : 75000;
    const maxOutputTokens = 16384;

    /* ---------- NON-WEB ENGINES: UNITY C# | UNREAL ENGINE 5 C++ | ROBLOX LUAU | BLENDER PYTHON ---------- */
    if (
      targetEngine === 'unity' ||
      targetEngine === 'unreal' ||
      targetEngine === 'roblox' ||
      targetEngine === 'blender'
    ) {
      const engineSpec = getEngineSpec(targetEngine);
      const isRefinement = Array.isArray(previousFiles) && previousFiles.length > 0;

      const engineInstructions: Record<'unity' | 'unreal' | 'roblox' | 'blender', string> = {
        unreal:
          targetMode === 'video3d'
            ? `Target Engine: UNREAL ENGINE 5.4+ (C++ / Python Sequencer · Lumen & Nanite).
Deliver complete production-ready multi-file Unreal Engine 5 files separated STRICTLY by === FILE: <Path> === headers:
- Source/NexoraCinema/NexoraCinema.Build.cs (ModuleRules with Engine, EnhancedInput, LevelSequence, MovieScene)
- Source/NexoraCinema/NexoraCameraRig.h and .cpp (smooth damped USpringArmComponent/UCameraComponent matching ${cameraView} with FOV choreography)
- Scripts/build_ue5_level.py (executable Unreal Editor Python script using EditorActorSubsystem to spawn terrain, DirectionalLight, SkyAtmosphere, ExponentialHeightFog, and hero landmarks)
- Config/DefaultEngine.ini (Lumen GI, Virtual Shadow Maps, TSR, Android Vulkan ARM64 config)
- README_UNREAL5_SETUP.md (step-by-step UE5 setup & Sequencer playback)`
            : `Target Engine: UNREAL ENGINE 5.4+ (C++ · EnhancedInput · Lumen · Android Vulkan).
Deliver complete playable multi-file Unreal Engine 5 files separated STRICTLY by === FILE: <Path> === headers:
- Source/NexoraGame/NexoraGame.Build.cs (Core, CoreUObject, Engine, InputCore, EnhancedInput, UMG)
- Source/NexoraGame/NexoraCharacter.h and .cpp (ACharacter with USpringArmComponent camera lag matching ${cameraView}, smooth sprint/jump/coyote time, world clamping, and mobile virtual stick hooks)
- Source/NexoraGame/NexoraGameMode.h and .cpp (score, combo, reset loop, Android 60 FPS tuning)
- Scripts/build_ue5_level.py (Editor Python level generator spawning floor, landmarks, collectibles, SkyLight, SunLight, and PlayerStart)
- Config/DefaultEngine.ini (Lumen, Virtual Shadow Maps, Nanite, Android Vulkan Play Store settings)
- README_UNREAL5_SETUP.md (exact UE5 setup & Android AAB build guide)`,
        unity:
          targetMode === 'video3d'
            ? `Target Engine: UNITY ENGINE (C# · URP / HDRP Compatible).
Deliver complete production-ready multi-file Unity C# scripts separated STRICTLY by === FILE: Assets/Scripts/<Name>.cs === headers:
- Assets/Scripts/SceneEnvironmentBuilder.cs (builds sculpted procedural terrain, smooth Capsule/Sphere/Cylinder/Spline meshes — NO plain primitive box characters — assigns URP PBR Metallic/Smoothness Materials, Directional + Hemisphere/Fill lighting, Fog, and Post-Processing mood)
- Assets/Scripts/CameraRigAnimator.cs (smooth Catmull-Rom / damped multi-shot camera rail matching ${cameraView} with dolly/orbit/tracking keyframes and field-of-view transitions)
- Assets/Scripts/CinematicDirector.cs (timeline coroutine orchestrating character/vehicle animation keyframes, particle bursts, procedural AudioSource cues, Play/Pause/Restart HUD overlay, and ScreenCapture/Recorder trigger)
- README_UNITY.md (exact step-by-step Unity setup instructions: create Empty GameObject "NexoraDirector", attach the 3 scripts, press Play)`
            : `Target Engine: UNITY ENGINE (C# · URP Compatible).
Deliver complete playable multi-file Unity C# scripts separated STRICTLY by === FILE: Assets/Scripts/<Name>.cs === headers:
- Assets/Scripts/ProceduralWorldBuilder.cs (builds procedural PBR ground/track textures, sculpted vehicles/characters using multi-part meshes, auto-matched Skybox/Fog/Directional+Fill lighting, obstacles, collectibles, and roadside props)
- Assets/Scripts/PlayerController.cs (frame-rate independent Time.deltaTime movement, physics/CharacterController, BoxCollider/AABB trigger collisions, Desktop WASD/Arrows + Space AND OnGUI/Touch virtual controls)
- Assets/Scripts/GameManager.cs (score, combo, speed/health HUD, procedural AudioClip sound effects, camera follow rig matching ${cameraView}, Win/Game Over & Restart loop)
- README_UNITY.md (exact Unity setup steps to drag scripts onto an empty GameObject and hit Play immediately)`,
        roblox:
          targetMode === 'video3d'
            ? `Target Engine: ROBLOX STUDIO (Strict Luau --!strict).
Deliver complete multi-script Roblox Studio Luau files separated STRICTLY by === FILE: <Folder>/<ScriptName>.luau === headers:
- ServerScriptService/CutsceneWorldBuilder.server.luau (auto-generates rich 3D terrain/models with PBR MaterialVariants/SmoothPlastic/Neon/Metal, auto-matched Lighting Atmosphere/Sky/Bloom/ClockTime, animated NPC/Vehicle rigs on RunService.Heartbeat, and sound cues)
- StarterPlayer/StarterPlayerScripts/CinematicCameraDirector.client.luau (sets Camera.CameraType = Enum.CameraType.Scriptable, smooth TweenService & CFrame cubic bezier camera rails matching ${cameraView}, ScreenGui cinematic letterbox/subtitles, and Play/Replay UI controls)
- README_ROBLOX.md (exact Roblox Studio Explorer placement instructions for ServerScriptService and StarterPlayerScripts)`
            : `Target Engine: ROBLOX STUDIO (Strict Luau --!strict).
Deliver complete playable multi-script Roblox Studio Luau project separated STRICTLY by === FILE: <Folder>/<ScriptName>.luau === headers:
- ReplicatedStorage/GameConfig.luau (shared tuning for Difficulty=${difficulty}, colors, lighting preset, and constants)
- ServerScriptService/GameWorldAndLoop.server.luau (procedural 3D arena/track/island build with sculpted multi-part Models — NO plain blocky builds — auto-matched Lighting/Atmosphere, spawning obstacles/collectibles, AABB/.Touched collision handling, RemoteEvent sync, leaderstats scoring)
- StarterPlayer/StarterPlayerScripts/ClientController.client.luau (smooth CameraType Scriptable/Follow matching ${cameraView}, UserInputService WASD + Space + mobile Touch/ContextActionService virtual buttons, procedural Sound playback, responsive HUD & Restart)
- README_ROBLOX.md (exact step-by-step Roblox Studio setup & Play test instructions)`,
        blender:
          targetMode === 'video3d'
            ? `Target Engine: BLENDER 3D (Python bpy · Blender 4.0+ Compatible).
Deliver complete executable Blender Python scripts separated STRICTLY by === FILE: scripts/<name>.py === headers:
- scripts/render_3d_video.py (complete standalone script ready to run in Blender Scripting workspace or via 'blender -b -P scripts/render_3d_video.py': clears scene cleanly, builds ultra-realistic sculpted geometry with bmesh/SubdivisionSurface/Bevel/Smooth Shading — NO raw un-beveled cubes — creates procedural Principled BSDF shader node networks + procedural Nishita/ShaderNodeTexSky World lighting + Fog volume, animates characters/vehicles/elements with keyframes via fcurves/location/rotation across frames 1..240 at 30fps, configures tracked Bezier camera rail matching ${cameraView}, and sets EEVEE_NEXT/CYCLES + FFMPEG MP4 render output!)
- README_BLENDER.md (optional local Blender 4.x Scripting reference note)
- Ready to preview live inside NEXORA's Preview tab without any external copy-pasting or publishing.`
            : `Target Engine: BLENDER 3D (Python bpy Game Asset & World Builder + UPBGE/GLTF Pipeline).
Deliver complete executable Blender Python scripts separated STRICTLY by === FILE: scripts/<name>.py === headers:
- scripts/build_game_world.py (clears scene, procedurally sculpts hero model, modular track/arena environment, PBR Principled BSDF materials, COL_* AABB collision proxies, empty spawn markers, lighting rig, and automatic .glb GLTF export helper ready for Unity/Three.js/Godot)
- scripts/game_logic_controller.py (clean Python frame-delta gameplay/animation loop & physics rig controller for UPBGE / interactive Blender viewport playback)
- README_BLENDER.md (optional Blender 4.x reference notes)`,
      };

      const multiSystemInstruction = appendCustomInstructions(
        `You are a Principal 3D Engine Architect specializing in ${engineSpec.label}.
STRICT OUTPUT CONTRACT:
1. Start immediately with these exact 3 HTML-style metadata comment tags at the top of output:
<!-- TITLE: Short Project Name -->
<!-- SUMMARY: 1 concise sentence describing the 3D gameplay, characters, lighting mood, or camera motion -->
<!-- SETUP: 1 concise sentence summarizing scene architecture -->
2. Then output each file strictly using this exact delimiter on its own line:
=== FILE: relative/path/to/file.ext ===
<complete file code with ZERO markdown code fences around it and ZERO "// TODO" placeholders>
3. ${engineInstructions[targetEngine]}
4. Make every mesh sculpted and detailed (bevels, subdivisions, multi-part assembly, procedural PBR materials, and auto-matched lighting).`,
        customInstructions
      );

      const multiUserPrompt = isRefinement
        ? `STRICT UPGRADE PRESERVATION: Modify and upgrade the EXISTING ${engineSpec.label} project below per USER REQUEST: "${cleanPrompt}" (Mode=${targetMode}, Camera=${cameraView}, Difficulty=${difficulty}).
Keep the existing title, core genre, world, mechanics, controls, and working code intact—ONLY add or improve what the user asked for. Do NOT replace it with a different game.
Preserve complete working files separated strictly by === FILE: path === markers.

EXISTING PROJECT FILES:
${previousFiles
  .map((f) => `=== FILE: ${f.path} ===\n${f.content}`)
  .join('\n\n')
  .slice(0, 64000)}`
        : `Generate a complete, ultra-realistic ${engineSpec.label} ${targetMode === 'video3d' ? '3D animation / video production' : 'playable 3D game'} project:
CONCEPT: "${cleanPrompt}"
CAMERA: ${cameraView} | TUNING: ${difficulty} | LIGHTING: Auto-matched to world mood
Remember: Start with <!-- TITLE: ... -->, <!-- SUMMARY: ... -->, <!-- SETUP: ... --> and emit complete files using === FILE: path === markers.`;

      const isValidMultiOutput = (raw: string) => {
        const parsed = extractMultiFileProject(raw, targetEngine, targetMode, fallbackTitle);
        return parsed.files.length > 0 && parsed.files.some((f) => f.content.trim().length > 80);
      };

      if (stream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();
        sseStarted = true;

        let rawSuccess = '';
        let lastErr: unknown = null;

        if (ai) {
          for (const candidateModel of modelCandidates) {
            let rawBuffer = '';
            let sentAny = false;
            try {
              const genStream = await ai.models.generateContentStream({
                model: candidateModel,
                contents: multiUserPrompt,
                config: {
                  abortSignal: AbortSignal.timeout(timeoutMs),
                  maxOutputTokens,
                  systemInstruction: multiSystemInstruction,
                  ...(candidateModel === TEXT_MODEL ? { thinkingConfig: { thinkingLevel } } : {}),
                },
              });

              for await (const chunk of genStream) {
                const text = chunk.text;
                if (text) {
                  sentAny = true;
                  rawBuffer += text;
                  sendSse({ text });
                }
              }

              if (isValidMultiOutput(rawBuffer)) {
                rawSuccess = rawBuffer;
                break;
              }
              if (!sentAny) continue;
            } catch (err) {
              lastErr = err;
              const { status } = extractErrorInfo(err);
              if (status === 401 || status === 403) throw err;
            }
          }
        }

        if (!rawSuccess && openRouterKey) {
          let rawBuffer = '';
          try {
            await streamOpenAICompatibleChat({
              url: 'https://openrouter.ai/api/v1/chat/completions',
              apiKey: openRouterKey,
              model: 'meta-llama/llama-3.3-70b-instruct',
              systemInstruction: multiSystemInstruction,
              messages: [{ role: 'user', content: multiUserPrompt }],
              extraHeaders: { 'X-Title': 'NEXORA AI' },
              onToken: (text) => {
                rawBuffer += text;
                sendSse({ text });
              },
            });
            if (isValidMultiOutput(rawBuffer)) {
              rawSuccess = rawBuffer;
              lastErr = null;
            }
          } catch (orErr) {
            lastErr = orErr;
          }
        }

        if (!rawSuccess) {
          if (lastErr) throw lastErr;
          sendSse({
            error: `${engineSpec.shortLabel} generator returned incomplete scripts. Please try again.`,
            status: 502,
          });
          res.end();
          return;
        }

        const parsedProject = extractMultiFileProject(rawSuccess, targetEngine, targetMode, fallbackTitle);
        const livePreviewHtml = (() => {
          try {
            return synthesizeCompleteThreeJsProject(parsedIntent).html;
          } catch {
            return '';
          }
        })();
        sendSse({
          done: true,
          engine: targetEngine,
          creationKind: targetMode,
          title: parsedProject.title,
          summary: parsedProject.summary,
          setupGuide: parsedProject.setupGuide,
          projectState: parsedIntent,
          html: livePreviewHtml,
          files: parsedProject.files,
        });
        res.end();
        return;
      }

      let rawSuccess = '';
      let lastErr: unknown = null;
      if (ai) {
        for (const candidateModel of modelCandidates) {
          try {
            const resp = await ai.models.generateContent({
              model: candidateModel,
              contents: multiUserPrompt,
              config: {
                abortSignal: AbortSignal.timeout(timeoutMs),
                maxOutputTokens,
                systemInstruction: multiSystemInstruction,
                ...(candidateModel === TEXT_MODEL ? { thinkingConfig: { thinkingLevel } } : {}),
              },
            });
            const text = resp.text || '';
            if (isValidMultiOutput(text)) {
              rawSuccess = text;
              break;
            }
          } catch (err) {
            lastErr = err;
            const { status } = extractErrorInfo(err);
            if (status === 401 || status === 403) throw err;
          }
        }
      }

      if (!rawSuccess) {
        if (lastErr) throw lastErr;
        res.status(502).json({
          error: `${engineSpec.shortLabel} generator could not produce valid scripts. Please refine your prompt.`,
        });
        return;
      }

      const parsedProject = extractMultiFileProject(rawSuccess, targetEngine, targetMode, fallbackTitle);
      const livePreviewHtml = (() => {
        try {
          return synthesizeCompleteThreeJsProject(parsedIntent).html;
        } catch {
          return '';
        }
      })();
      res.json({
        engine: targetEngine,
        creationKind: targetMode,
        title: parsedProject.title,
        summary: parsedProject.summary,
        setupGuide: parsedProject.setupGuide,
        projectState: parsedIntent,
        html: livePreviewHtml,
        files: parsedProject.files,
      });
      return;
    }

    const isRefinement = Boolean(previousHtml && previousHtml.trim().length > 200);
    const atmosphereInstruction = hasCustomAtmosphere
      ? `Match lighting and sky to ${atmosphere}.`
      : `Match background, palette, lighting, and atmosphere strictly to "${cleanPrompt}" (${parsedIntent.worldBiome} / ${parsedIntent.themeMode}).`;

    let systemInstruction = '';
    let userPrompt = '';

    const wants3dShowcaseWeb =
      targetEngine === 'webapp' &&
      !(parsedIntent.isFullStack || parsedIntent.subArchetype === 'fullstack_app') &&
      (parsedIntent.subArchetype === 'portfolio_site' ||
        /\b(3d|sketchfab|showcase|configurator|supercar|hypercar|automotive|luxury|watch|sneaker|shoe|headphone|furniture|architecture|vehicle|car|showroom)\b/i.test(
          cleanPrompt
        )) &&
      !/\b(calculator|timer|stopwatch|bmi|emi|loan|todo|kanban|password|converter|clock|weather|typing|quiz|tic tac|memory match)\b/i.test(
        cleanPrompt
      );

    if (targetEngine === 'webapp') {
      const isFullStackReq = Boolean(parsedIntent.isFullStack || parsedIntent.subArchetype === 'fullstack_app');
      /* ---------- BESPOKE MULTI-FILE WEBSITE / FULL-STACK EXPRESS+SQLITE WEB APP ---------- */
      systemInstruction = isFullStackReq
        ? `You are a Principal Full-Stack Web Architect building complete, runnable Express + SQLite + HTML5/CSS/JS web applications.
STRICT OUTPUT CONTRACT:
1. Start with these exact 2 HTML metadata comments:
<!-- TITLE: Short Full-Stack App Name -->
<!-- SUMMARY: 1 concise sentence describing the full-stack Express API, SQLite schema, and client UI -->
2. Emit complete separated files STRICTLY using these exact headers (ZERO markdown code fences around file bodies and ZERO TODO placeholders):
=== FILE: index.html ===
(semantic HTML5 linking styles/main.css and <script src="src/app.js"></script>, featuring a domain-matched full-width or editorial top bar with Light/Dark theme toggle, mobile filter drawer toggle, KPI summary cards, interactive <canvas width="840" height="170"> analytics chart, create/edit drawer form, skeleton loading rows, and live record list + toast container)
=== FILE: styles/main.css ===
(distinct domain-specific palette & surface tokens tailored strictly to the business domain — e.g. warm cream/terracotta for hospitality, crisp bone/vermilion hairline grids for architecture/ops, matte obsidian/gold for finance/luxury, botanical sage for wellness — NEVER repeat generic centered dark-navy blue boilerplate; load Fraunces/Syne/Outfit + Plus Jakarta Sans + JetBrains Mono tabular-nums typography, zero horizontal overflow at 360px-430px and >=44px mobile touch targets)
=== FILE: src/app.js ===
(COMPLETE client JavaScript performing real fetch('/api/...') GET/POST/PUT/DELETE calls to Express endpoints, skeleton shimmer state, toast notifications on mutations, Light/Dark toggle, mobile filter drawer, Canvas chart, and safe localStorage wrapped in try/catch)
=== FILE: server/app.js ===
(COMPLETE Express v4 CommonJS server with cors(), express.json(), static serving, GET /api/health, GET /api/stats, GET/POST/PUT/PATCH/DELETE /api/<resource>, error middleware, listening on process.env.PORT || 3000)
=== FILE: server/db.js ===
(COMPLETE better-sqlite3 initializer enabling WAL mode and executing db/schema.sql if tables do not exist yet)
=== FILE: db/schema.sql ===
(CREATE TABLE IF NOT EXISTS <table_name> (...); followed by explicit flat INSERT INTO <table_name> (...) VALUES (...), (...); with 4-6 realistic seed rows!)
=== FILE: package.json ===
(valid JSON with "start": "node server/app.js" and dependencies "better-sqlite3", "cors", "express")
=== FILE: README.md ===
(concise local setup: npm install && npm start)
3. CRITICAL COMPATIBILITY: Keep client fetch('/api/...') paths simple and consistent with db/schema.sql table names. NEVER use inline onclick="..." or onchange="..." attributes in HTML or template strings — attach all handlers cleanly via addEventListener or event delegation in src/app.js, never use broken external image URLs or banned fonts (Inter/Geist/Space Grotesk/Roboto), and support both Array and { items } JSON shapes.`
        : `You are a Principal Frontend Design Engineer (Vercel / Linear / Stripe / Awwwards editorial craft).
Build a COMPLETE, STUNNING, 100% FUNCTIONAL interactive website or web application separated cleanly into organized folders and files.
STRICT OUTPUT CONTRACT:
1. Start with these exact 2 HTML metadata comments:
<!-- TITLE: Short App/Site Name -->
<!-- SUMMARY: 1 concise sentence describing what was built -->
2. Then emit separated files STRICTLY using these headers (ZERO markdown fences around file bodies):
=== FILE: index.html ===
(semantic HTML5 linking styles/main.css and <script src="src/app.js"></script> cleanly, with a crisp full-bleed sticky top navigation bar, collapsible mobile drawer <768px, and Light/Dark theme toggle — NEVER trap every website inside an identical centered box!)
=== FILE: styles/main.css ===
(BESPOKE domain-matched design architecture & palette — e.g. Editorial Culinary cream/terracotta with Fraunces serif, Matte Obsidian & Champagne Gold luxury showcase with Cormorant Garamond, Swiss Brutalist bone-paper hairline grid with Syne + JetBrains Mono, Botanical Organic sage/ivory, or Cyber Bento; NEVER repeat the same generic dark-navy blue card layout! Ensure CSS custom properties for Light & Dark themes, zero horizontal overflow on 360px-430px mobile, >=44px mobile touch targets)
=== FILE: src/app.js ===
(COMPLETE, rich working JavaScript logic powering every button, mobile drawer, theme toggle, category tabs, cart/drawer state, search filter, toast notifications, calculations, Canvas charts/art, Web Audio synth, and validated form submissions — NEVER leave HTML/CSS without real JavaScript!)
Optional helper modules under src/*.js if helpful, linked via <script> or type="module".
3. VISUAL & DESIGN DISCIPLINE (ZERO GENERIC PLACEHOLDERS):
    - NEVER use external image URLs (unsplash/picsum/placeholder), blank square placeholder SVGs, generic metric box boilerplate, or banned fonts (Inter/Geist/Space Grotesk/Roboto). Generate all hero artwork, icons, and product illustrations directly as crisp inline SVGs, CSS gradients, or Canvas artwork.${
        wants3dShowcaseWeb
          ? `
   - REQUIRED 3D SKETCHFAB SHOWCASE STAGE: Include an interactive Three.js 3D turntable hero viewer with <canvas id="nx-showcase-canvas" class="nx-inline-3d"> inside the hero panel, importmap for three@0.160.0 + OrbitControls + RoomEnvironment + GLTFLoader + DRACOLoader, procedural PBR fallback hero sculpture/vehicle, and window.addEventListener('message', ...) listening for NEXORA_INJECT_GLB_ASSETS / NEXORA_INJECT_GLB_SLOT (plus window.parent.postMessage({ type: 'NEXORA_REQUEST_GLB_ASSETS' }, '*')) so downloaded Sketchfab .GLB models render live.`
          : ''
      }
4. REAL INTERACTIVITY:
   - Guard all DOM queries and wrap localStorage/sessionStorage reads/writes in try/catch, and NEVER use inline onclick="..." attributes in template strings (attach listeners via addEventListener in src/app.js) so there are ZERO runtime console errors.`;

      const existingWebFiles =
        Array.isArray(previousFiles) && previousFiles.length > 0
          ? previousFiles.map((f) => `=== FILE: ${f.path} ===\n${f.content}`).join('\n\n')
          : previousHtml;

      userPrompt = isRefinement
        ? `STRICT UPGRADE PRESERVATION: Modify and upgrade this multi-file HTML5 ${isFullStackReq ? 'full-stack Express + SQLite' : 'website/web'} app per USER REQUEST: "${cleanPrompt}".
Keep the existing app title, brand, layout, palette, theme, existing data/features, and working JavaScript logic intact—ONLY add or upgrade what the user requested. Do NOT replace the whole app with a different design or generic template. Return ALL updated files separated strictly by === FILE: path === markers.

EXISTING PROJECT:
${existingWebFiles.slice(0, 64000)}`
        : isFullStackReq
          ? `Build a complete, bespoke full-stack Express API + SQLite database web application for:
USER REQUEST: "${cleanPrompt}"
DETECTED DOMAIN: ${parsedIntent.title}
ATMOSPHERE: ${atmosphereInstruction}
Remember: Emit === FILE: index.html ===, === FILE: styles/main.css ===, === FILE: src/app.js ===, === FILE: server/app.js ===, === FILE: server/db.js ===, === FILE: db/schema.sql ===, === FILE: package.json ===, and === FILE: README.md ===.`
          : `Design and build a complete, bespoke, deeply interactive multi-file website / web application for:
USER REQUEST: "${cleanPrompt}"
DETECTED INTENT: ${parsedIntent.subArchetype} (${parsedIntent.title})
ATMOSPHERE: ${atmosphereInstruction}${wants3dShowcaseWeb ? '\nIMPORTANT: Embed <canvas id="nx-showcase-canvas" class="nx-inline-3d"> with Three.js GLTFLoader/DRACOLoader + NEXORA_INJECT_GLB_ASSETS support for live Sketchfab 3D model mounting.' : ''}
Remember: Emit === FILE: index.html ===, === FILE: styles/main.css ===, and complete interactive JavaScript in === FILE: src/app.js === (plus optional src/*.js modules). Never omit working JS logic.`;
    } else if (targetEngine === 'canvas2d') {
      /* ---------- BESPOKE MULTI-FILE HTML5 2D ARCADE GAME ---------- */
      systemInstruction = `You are a Principal HTML5 2D Game Developer building lush, responsive 60 FPS multi-file Canvas 2D arcade games.
STRICT OUTPUT CONTRACT:
1. Start with:
<!-- TITLE: Short Game Name -->
<!-- SUMMARY: 1 concise sentence describing the 2D gameplay -->
2. Then emit separated files STRICTLY using these headers (ZERO markdown fences):
=== FILE: index.html ===
(links styles/arcade.css, includes <canvas id="game-canvas">, compact safe-area HUD with top-right icon-only SVG Sound/Pause/Restart buttons, Pause & GameOver overlays, bottom-left touch joystick + bottom-right non-overlapping Dash & Primary Action buttons, and <script src="src/game.js"></script>)
=== FILE: styles/arcade.css ===
(complete styling with env(safe-area-inset-*) padding and >=44px touch targets — NEVER use CSS backdrop-filter anywhere!)
=== FILE: src/game.js ===
(COMPLETE 60 FPS Canvas 2D engine, multi-layer parallax scenic backdrop, detailed multi-part sprites, particle bursts, hit-stop impact frames, floating score/damage popups, AABB/circle collisions, Web Audio SFX, keyboard + pause + touch joystick/dash/action buttons)
Optional src/levels.js or src/audio.js loaded before src/game.js.
3. WORLD & VISUAL ART DIRECTION (ZERO PLAIN SQUARES):
   - Render a multi-layer parallax scenic backdrop on the <canvas> matched specifically to "${cleanPrompt}" (sky gradient, stars/clouds/sun/nebula, distant skyline/mountains/trees, crisp ground/road).
   - Draw multi-part detailed sprites with gradients, shadows, highlights, articulated motion, particle bursts, hit-stop freeze frames, floating popups, and screen shake — NEVER plain single-color rectangles!`;

      const existing2dFiles =
        Array.isArray(previousFiles) && previousFiles.length > 0
          ? previousFiles.map((f) => `=== FILE: ${f.path} ===\n${f.content}`).join('\n\n')
          : previousHtml;

      userPrompt = isRefinement
        ? `STRICT UPGRADE PRESERVATION: Modify and upgrade this multi-file HTML5 Canvas 2D game per USER REQUEST: "${cleanPrompt}".
Keep the existing game title, genre, sprites, level/world, controls, and core loop intact—ONLY add or upgrade what the user asked for. Do NOT replace it with a different game. Return ALL updated files separated strictly by === FILE: path === markers.

EXISTING PROJECT:
${existing2dFiles.slice(0, 64000)}`
        : `Build a complete, high-craft 60 FPS multi-file HTML5 Canvas 2D game for:
CONCEPT: "${cleanPrompt}"
THEME: ${atmosphereInstruction}
Remember: Emit === FILE: index.html ===, === FILE: styles/arcade.css ===, and complete JS gameplay loop in === FILE: src/game.js ===.`;
    } else {
      /* ---------- WEB ENGINE: THREE.JS ULTRA-REALISTIC 3D GAME OR 3D ANIMATED VIDEO ---------- */
      systemInstruction = `You are NEXORA AI — Principal Three.js Graphics & 3D ${targetMode === 'video3d' ? 'Cinema Director' : 'Game Architect'} crafting bespoke, ultra-realistic, physically-based single-file HTML5 ${targetMode === 'video3d' ? '3D animated movies' : 'playable 3D games'}.
STRICT OUTPUT CONTRACT:
1. Output ONLY a single complete runnable HTML5 document starting with <!DOCTYPE html> and ending with </html>. Zero prose or markdown fences.
2. Include <title>Short Project Name</title>, <!-- SUMMARY: 1 concise sentence describing ${targetMode === 'video3d' ? '3D animation scene/camera' : 'core loop, controls, and world'} -->, and <!-- BLUEPRINT: Core loop & objective | Damped camera | Ground snapping & AABB bounds | Atmosphere & landmarks --> inside <head>.
3. Load Three.js via this importmap in <head> (supports both procedural PBR geometry and Sketchfab GLTF/DRACO .GLB slot injection via postMessage):
<script type="importmap">
{
  "imports": {
    "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
    "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
  }
}
</script>
Place your script at the VERY END of <body> inside <script type="module"> ... </script> (CRITICAL: always type="module"!).
Import valid r170 modules:
  import * as THREE from 'three';
  import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
  import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
  import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
  import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
  import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
  import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
  import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
(NEVER import three/addons/audio/AudioContext.js; use window.AudioContext || window.webkitAudioContext.)
NEVER put a placeholder <canvas> tag in HTML and NEVER call getElementById(...).appendChild — ALWAYS mount the renderer canvas directly via:
  document.body.appendChild(renderer.domElement);

4. ULTRA-REALISTIC SCULPTED ART DIRECTION, GROUND SNAPPING & DIVERSE MODULAR WORLDS — ZERO BLOCKS, ZERO REPEATED MAPS:
   - COORDINATE AXIS CONTRACT: +Y up, -Z forward, +X right! Set mesh.position.set(x,y,z) BEFORE parent.add(mesh) — NEVER pass a Vector3 into .add().
   - MODULAR ARCHITECTURE INSIDE <script type="module">: Organize code cleanly into distinct modules/sections (Config & Blueprint Constants, World & Landmarks Builder, Sculpted Player/Entity Rigs, Camera & State Controller [idle/move/sprint/jump/action], Collision & Ground Snapping Solver, HUD & Audio Manager) so follow-up upgrades attach cleanly.
   - SCULPTED MESHES (BANNED: plain BoxGeometry cars, plain box dragons/enemies, flat empty plains or 2-row box corridors):
     * Build every humanoid/NPC in a root THREE.Group at y=0 with hierarchical joints (pelvis, spine, chest, neck, head, shoulderL/R, elbowL/R, handL/R, thighL/R, kneeL/R, footL/R) using LatheGeometry/CapsuleGeometry/SphereGeometry — NEVER raw cubes.
     * For vehicles/ships/creatures/architecture: assemble 6-14 sculpted multi-part THREE.Group components using ExtrudeGeometry (beveled aero car silhouettes, tank sloped armor, flared boat hulls, dragon wings/head crests), LatheGeometry (tapered bodies, jet fuselages, ornate columns/domes), and CatmullRomCurve3 + TubeGeometry (winding highways, viaducts, horns, rails, branches)!
     * Distinct biome worlds per concept: winding S-curve highways with guardrails & overhead gantries for racing, circular columned amphitheaters for combat, meandering wave-shader streams & asymmetric forest groves, orbital stations/crystal spires for sci-fi, coastal sandbars + animated wave water (onBeforeCompile) for boats/islands — NEVER repeat the same corridor layout!
     * GROUND SNAPPING & COLLISION RULES: Place a soft radial gradient contact shadow disc at y = 0.025 directly underneath every hero, vehicle, and enemy AND snap entity Y strictly to terrain surface height + resolve solid obstacle AABB push-out so nothing EVER floats in mid-air or clips through geometry!
   - PHYSICALLY BASED MATERIALS, ATMOSPHERIC VFX & POST-PROCESSING:
     const pmrem = new THREE.PMREMGenerator(renderer);
     scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
     scene.environmentIntensity = 0.55;
     ALWAYS add HemisphereLight(skyHex, groundHex, 0.82) AND DirectionalLight(sunHex, 1.6) with castShadow = !isSoftwareGl!
     Generate seamless tileable 512x512 procedural CanvasTextures (albedo, normalMap, roughnessMap, emissive windows) with SRGBColorSpace & RepeatWrapping, MeshStandardMaterial({ map: groundTex, roughness: 0.88, metalness: 0.03, envMapIntensity: 0.14 }). Keep toneMappingExposure = 0.92.
     Include a THREE.Points soft-glow atmospheric particle field (motes/embers/fireflies/weather) and additive sunbeam/headlight volumetric cones where appropriate.
     Use EffectComposer + RenderPass + subtle UnrealBloomPass + OutputPass when !isSoftwareGl (fall back cleanly to renderer.render(scene, camera) on software WebGL).

5. VOLUMETRIC CLOUD SKY DOME, DISTANT MOUNTAINS & RENDERER:
   - AUTO-MATCHED SKY DOME & DISTANT HORIZON (FAR = 520): PerspectiveCamera(58, innerWidth / innerHeight, 0.2, 520), equirectangular 1024x512 procedural Sky Dome SphereGeometry(440, 32, 20) + distant mountain silhouette ring + scene.background + FogExp2 strictly matched to "${cleanPrompt}".
   - RENDERER: Check software WebGL safely (isSoftwareGl). Configure WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' }), outputColorSpace = THREE.SRGBColorSpace, toneMapping = THREE.ACESFilmicToneMapping, toneMappingExposure = 0.92, shadowMap.enabled = !isSoftwareGl, setPixelRatio(isSoftwareGl ? 1 : Math.min(devicePixelRatio, 2)), renderer.setSize(window.innerWidth, window.innerHeight), document.body.appendChild(renderer.domElement). Keep HUD/controls at z-index: 20.
   - NEVER use CSS backdrop-filter or backdrop-blur anywhere!

6. ${
        targetMode === 'video3d'
          ? `CINEMATIC 3D ANIMATION & TIMELINE CONTROLS:
   - Auto-play immediately with continuous dynamic animated actors/vehicles, weather/particle effects, and smooth multi-angle camera choreography (${cameraView} + spline tracking/orbit cuts, never stiff jumps).
   - Provide a sleek dark bottom playback bar (z-index: 20) with Play/Pause, Restart, Camera Cut toggle, Time progress readout, and timeline scrubber (<input type="range">), plus lazy Web Audio ambient synth/SFX on user click.`
          : `GAMEPLAY-FIRST PLAYABILITY, STATE HANDLING, DAMPED CAMERA & TOUCH HUD:
   - Make gameplay deeply faithful to "${cleanPrompt}" with clear Win/Lose or progression objective, smooth exponential camera damping (1 - Math.exp(-k * dt), zero jarring snap) + right-half screen touch-drag orbit, explicit state handling (idle / move / sprint / jump / action), hit-stop impact frames, micro directional shake, particle bursts, floating damage/score popups, and THREE.Box3 AABB collisions + perimeter bounds.
   - RESPONSIVE SAFE-AREA HUD (ZERO OVERLAP, NO DUPLICATE BUTTONS, NO backdrop-filter):
     * Top-left: Compact Score/Stat/Health+Armor glass pill with env(safe-area-inset-*) padding.
     * Top-right: Icon-only inline SVG utility buttons (Day/Night, Sound, Pause, Restart) aligned neatly above any radar/minimap.
     * Bottom-left: Circular virtual thumbstick.
     * Bottom-right: Ergonomic arc of distinct buttons (single Jump, Dash, Attack/Fire, Aim/Car) + contextual prompt-toast positioned cleanly ABOVE the controls (bottom: calc(150px + env(safe-area-inset-bottom, 0px))) so it NEVER covers buttons!
   - Lazy AudioContext SFX inside first gesture + clamped delta-time loop (Math.min(clock.getDelta(), 0.05)) + resize & webglcontextlost handlers.`
      }`;

      const hasFlawFeedback = /\b(basic|broken|repetitive|stiff|clipping|floating|empty|flat|boring|glitch|lag)\b/i.test(cleanPrompt);
      const isDetailedGamePrompt = cleanPrompt.split(/\s+/).filter(Boolean).length >= 18;
      const detailScalingNote = isDetailedGamePrompt
        ? `\nDETAILED PROMPT SCALING (MANDATORY): The user provided a detailed specification. Implement EVERY specific mechanic, enemy, vehicle, landmark, weather cue, color palette, HUD element, camera angle, and visual effect mentioned in: "${cleanPrompt}". Active parsed modules: ${parsedIntent.features.join(', ') || 'enhanced PBR lighting & VFX'}. Never compress or skip user details!`
        : '';
      userPrompt = isRefinement
        ? `STRICT UPGRADE PRESERVATION: Modify and upgrade the existing ultra-realistic Three.js 3D HTML ${targetMode === 'video3d' ? 'animation' : 'game'} below per USER REQUEST: "${cleanPrompt}" (Camera=${cameraView}, Difficulty=${difficulty}).
${hasFlawFeedback ? 'SELF-CORRECTION PRIORITY: The user flagged flaws in the current build (e.g., stiff camera, missing ground snapping/AABB collision, floating objects, empty terrain, or repetitive layout). Diagnose and fix those exact weaknesses while noticeably upgrading visual depth, landmarks, and responsiveness!' : ''}${detailScalingNote}
CRITICAL: Keep the existing game title (<title>), core genre, player/vehicle/entities, 3D world, controls, and working gameplay mechanics intact. ONLY add or upgrade what the user specifically requested—do NOT reset or replace the game with a different game! ${atmosphereInstruction}
Ensure <script type="module">, <!-- BLUEPRINT: ... -->, GLTFLoader/DRACOLoader + procedural PBR fallbacks, document.body.appendChild(renderer.domElement), articulated hierarchical THREE.Group rigs (pelvis/shoulder/elbow/thigh/knee), grounded radial contact shadows + AABB solid bounds, smooth damped camera + state handling (idle/move/sprint/jump/action), seamless fBm CanvasTexture ground, EffectComposer + UnrealBloomPass + OutputPass, right-half touch-drag camera orbit, hit-stop frames, icon-only top-right HUD SVG buttons, non-overlapping bottom-right action arc & prompt-toast, zero backdrop-filter, zero JS bugs, delta-time loop, and AudioContext SFX. Return the COMPLETE updated <!DOCTYPE html>...</html> document.

EXISTING HTML:
${previousHtml.slice(0, 64000)}`
        : `Build a richly sculpted, full-depth (320-520 lines, NEVER a short <220 line stub!), ultra-realistic single-file Three.js ${targetMode === 'video3d' ? '3D cinematic animated video' : 'playable 3D game'} specifically crafted for:
CONCEPT: "${cleanPrompt}"
CAMERA: ${cameraView} | ${atmosphereInstruction} | TUNING: ${difficulty}${detailScalingNote}

PROMPT FAITHFULNESS (CRITICAL — ZERO GENERIC SUBSTITUTIONS, ZERO BOX STUBS):
- Build the EXACT game world, hero/vehicle/character, enemies/obstacles, setting, props, colors, HUD metrics, and win/loss objective requested in CONCEPT!
- Every hero/vehicle/landmark MUST have sculpted multi-part geometry (NEVER 2 plain BoxGeometry blocks!):
  * Farm/tractor -> tractor chassis + hood grille + exhaust pipe + steering cabin with glass windows + 4 rotating CylinderGeometry wheels (large rear tires with rims/treads, smaller front tires) + headlights + plowed crop rows with golden swaying wheat stalks + pitched-roof red barn with wooden double doors & silo + village trees/fences + golden sunset sky dome & harvest score + win/restart screen.
  * Pirate/ship/ocean -> flared wooden galleon hull + 3 masts + curved billowed sails + cannons + animated vertex-wave ocean shader + tropical island fortress + enemy ships + cannonball arc physics & hit splashes.
  * Horror house/granny -> textured multi-room mansion walls/floors/doors/furniture + flickering flashlight SpotLight + patrolling articulated enemy + collectible keys/lock puzzle + tense Web Audio drone.
  * Cricket/football/sports -> stadium turf with white pitch/field lines + wickets/goals + articulated player + ball physics + scoring & restart.
  * Hindi/Hinglish concept -> understand it fully and build that EXACT rich 3D game (never default to an unrelated highway racer or bare box!).

Mandatory runtime checklist (ALL required — incomplete stubs are rejected):
- <script type="module"> at end of <body>, <!-- BLUEPRINT: ... --> in <head>, renderer.setSize(innerWidth, innerHeight), document.body.appendChild(renderer.domElement)
- BOTH desktop keyboard controls (window.addEventListener('keydown'/'keyup', ...) for WASD/Arrows + Space/Shift) AND responsive touch buttons (onpointerdown/onpointerup/touchstart/touchend, NEVER only onmousedown!)
- Real interactive game loop: collectibles/targets/enemies with collision detection, score/health updates, particle burst feedback, win/loss/restart overlay, and Web Audio SFX unlocked on first gesture
- Support GLTFLoader + DRACOLoader Sketchfab GLB slot swap via window.addEventListener('message', ...) NEXORA_INJECT_GLB_ASSETS alongside rich procedural PBR geometry
- Articulated hero/actors/vehicles in root THREE.Group at y=0 (spinning wheels / animated limbs, soft radial contact shadow disc under hero, ground snapping & solid obstacle push-out)
- Procedural 512x512 CanvasTexture ground & surfaces (albedo + RepeatWrapping, bump/roughness) + RoomEnvironment PMREM + HemisphereLight + shadow-casting DirectionalLight + EffectComposer/UnrealBloomPass/OutputPass (skip composer/shadows when isSoftwareGl)
- Gradient/cloud Sky Dome SphereGeometry(440, 24, 16) BackSide + distant mountain/tree horizon + FogExp2 + smooth damped chase/orbit camera + safe-area HUD (no backdrop-filter) + Math.min(clock.getDelta(), 0.05) delta loop
Start immediately with <!DOCTYPE html>.`;
    }

    const stripEsModuleForCheck = (code: string) =>
      code
        .replace(/^\s*import\s+(?:type\s+)?(?:[\w*\s{},$]+\s+from\s+)?['"][^'"]+['"];?\s*$/gm, '')
        .replace(/^\s*export\s+(?:default\s+)?(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '')
        .replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');

    const isThreeJsRichEnough = (html: string): boolean => {
      if (!/three/i.test(html) || !/requestAnimationFrame\s*\(/i.test(html)) return false;
      if (/ExtrudeGeometry\s*\(\s*new\s+THREE\.Shape\s*\(\s*\)/.test(html)) return false;
      if (isRefinement || targetMode !== 'game') return html.length >= 2200;
      const hasSculptedGeo =
        /\b(?:CylinderGeometry|SphereGeometry|ConeGeometry|CapsuleGeometry|ExtrudeGeometry|LatheGeometry|TubeGeometry|TorusGeometry|DodecahedronGeometry|IcosahedronGeometry)\b/.test(
          html
        );
      const hasKeyboard = /keydown/i.test(html);
      const hasGroundMesh = /\b(?:PlaneGeometry|RingGeometry)\b/.test(html);
      const hasCollision = /\b(?:distanceTo|intersectsBox|Math\.hypot)\b/.test(html);
      const hasTextureOrShader =
        /\b(?:CanvasTexture|DataTexture|ShaderMaterial|onBeforeCompile)\b/.test(html);
      return (
        html.length >= 9500 &&
        hasSculptedGeo &&
        hasKeyboard &&
        hasGroundMesh &&
        hasCollision &&
        hasTextureOrShader
      );
    };

    const parseAndValidateWebProject = (rawText: string, allowMinimalThreeJs = false): {
      title: string;
      summary: string;
      setupGuide?: string;
      html: string;
      files: StudioScriptFile[];
    } | null => {
      if (!rawText || rawText.trim().length < 120) return null;

      if (/^===\s*FILE:/m.test(rawText)) {
        const parsedMulti = extractMultiFileProject(
          rawText,
          targetEngine,
          targetMode,
          fallbackTitle
        );
        const sanitizedFiles = parsedMulti.files.map((f) => {
          if ((targetEngine === 'threejs' || targetEngine === 'canvas2d') && f.path.endsWith('.css')) {
            return {
              ...f,
              content: f.content.replace(/(?:-webkit-)?backdrop-filter\s*:[^;}{]+;?/gi, ''),
            };
          }
          return f;
        });

        const jsFiles = sanitizedFiles.filter((f) => f.path.endsWith('.js'));
        const totalJsLen = jsFiles.reduce((acc, f) => acc + f.content.trim().length, 0);
        if (totalJsLen < 120) return null;

        for (const jf of jsFiles) {
          try {
            new Function(stripEsModuleForCheck(jf.content));
          } catch {
            return null;
          }
        }

        const assembled = assembleModularFilesToHtml(sanitizedFiles);
        const repairedHtml = extractServerGameHtml(assembled);
        if (!repairedHtml || repairedHtml.length < 400) return null;
        if (targetEngine === 'threejs') {
          if (!allowMinimalThreeJs && !isThreeJsRichEnough(repairedHtml)) return null;
          if (!/three/i.test(repairedHtml) || !/requestAnimationFrame\s*\(/i.test(repairedHtml)) return null;
        } else if (targetEngine === 'canvas2d') {
          if (!/<canvas/i.test(repairedHtml) || !/getContext\s*\(\s*['"]2d['"]\s*\)/i.test(repairedHtml) || !/requestAnimationFrame\s*\(/i.test(repairedHtml)) {
            return null;
          }
        } else if (parsedIntent.isFullStack || parsedIntent.subArchetype === 'fullstack_app') {
          const hasSql = sanitizedFiles.some((f) => f.path.toLowerCase().endsWith('.sql'));
          const hasServer = sanitizedFiles.some((f) => /^server\/|^backend\//i.test(f.path));
          if (!hasSql || !hasServer || !/<canvas/i.test(repairedHtml) || !/data-theme/i.test(repairedHtml)) {
            return null;
          }
        } else if (wants3dShowcaseWeb) {
          if (!repairedHtml.includes('nx-inline-3d') || !repairedHtml.includes('NEXORA_INJECT_GLB_ASSETS')) {
            return null;
          }
        }

        const modular = ensureModularProjectFiles(
          repairedHtml,
          sanitizedFiles,
          targetEngine,
          targetMode,
          parsedMulti.title
        );
        return {
          title: parsedMulti.title,
          summary: parsedMulti.summary,
          setupGuide: parsedMulti.setupGuide || undefined,
          html: modular.html,
          files: modular.files,
        };
      }

      const candidateHtml = extractServerGameHtml(rawText);
      const low = candidateHtml.toLowerCase();
      if (!low.includes('<html') || !low.includes('</html>')) return null;

      if (targetEngine === 'threejs') {
        if (!allowMinimalThreeJs && !isThreeJsRichEnough(candidateHtml)) return null;
        if (!/three/i.test(candidateHtml) || !/requestAnimationFrame\s*\(/i.test(candidateHtml)) return null;
        if (/ExtrudeGeometry\s*\(\s*new\s+THREE\.Shape\s*\(\s*\)/.test(candidateHtml)) return null;
        const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
        let sm: RegExpExecArray | null;
        while ((sm = scriptRe.exec(candidateHtml)) !== null) {
          const attrs = sm[1] || '';
          const code = (sm[2] || '').trim();
          if (!code || /\bsrc\s*=/i.test(attrs) || /type\s*=\s*['"]importmap['"]/i.test(attrs)) continue;
          try {
            new Function(stripEsModuleForCheck(code));
          } catch {
            return null;
          }
        }
      } else if (targetEngine === 'canvas2d') {
        if (!/<canvas/i.test(candidateHtml) || !/getContext\s*\(\s*['"]2d['"]\s*\)/i.test(candidateHtml) || !/requestAnimationFrame\s*\(/i.test(candidateHtml)) {
          return null;
        }
      } else {
        let totalInlineJs = 0;
        const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
        let m: RegExpExecArray | null;
        while ((m = scriptRe.exec(candidateHtml)) !== null) {
          const attrs = m[1] || '';
          const code = (m[2] || '').trim();
          if (!code || /\bsrc\s*=/i.test(attrs) || /type\s*=\s*['"]importmap['"]/i.test(attrs)) continue;
          totalInlineJs += code.length;
          try {
            new Function(stripEsModuleForCheck(code));
          } catch {
            return null;
          }
        }
        if (candidateHtml.length < 600 || totalInlineJs < 120) return null;
        if (wants3dShowcaseWeb && (!candidateHtml.includes('nx-inline-3d') || !candidateHtml.includes('NEXORA_INJECT_GLB_ASSETS'))) {
          return null;
        }
      }

      const meta = extractServerGameMeta(candidateHtml, fallbackTitle);
      const modular = ensureModularProjectFiles(
        candidateHtml,
        undefined,
        targetEngine,
        targetMode,
        meta.title
      );
      return {
        title: meta.title,
        summary: meta.summary,
        html: modular.html,
        files: modular.files,
      };
    };

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      sseStarted = true;

      if (profile.systemDirective) {
        systemInstruction = `${systemInstruction}\n\n${profile.systemDirective}`;
      }
      systemInstruction = appendCustomInstructions(systemInstruction, customInstructions);

      let parsedWebOutput: ReturnType<typeof parseAndValidateWebProject> = null;
      let lastErr: unknown = null;

      if (nativeStudioCfg) {
        let rawBuffer = '';
        try {
          if (nativeStudioCfg.kind === 'anthropic') {
            await streamAnthropicChat({
              apiKey: nativeStudioCfg.apiKey,
              model: nativeStudioCfg.model,
              systemInstruction,
              messages: [{ role: 'user', content: userPrompt }],
              onToken: (text) => {
                rawBuffer += text;
                sendSse({ text });
              },
            });
          } else {
            await streamOpenAICompatibleChat({
              url: nativeStudioCfg.url,
              apiKey: nativeStudioCfg.apiKey,
              model: nativeStudioCfg.model,
              systemInstruction,
              messages: [{ role: 'user', content: userPrompt }],
              extraHeaders: nativeStudioCfg.extraHeaders,
              onToken: (text) => {
                rawBuffer += text;
                sendSse({ text });
              },
            });
          }
          const candidate = parseAndValidateWebProject(rawBuffer);
          if (candidate) parsedWebOutput = candidate;
        } catch (nativeErr) {
          lastErr = nativeErr;
        }
      }

      let fallbackValidMinimal: ReturnType<typeof parseAndValidateWebProject> = null;
      if (!parsedWebOutput && ai) {
        for (let ci = 0; ci < modelCandidates.length; ci++) {
          const candidateModel = modelCandidates[ci];
          let rawBuffer = '';
          let sentAny = false;
          const activePrompt =
            ci === 0 || targetEngine !== 'threejs' || isRefinement
              ? userPrompt
              : `${userPrompt}\n\nCRITICAL RETRY: The previous draft was rejected as too minimal (missing terrain/ocean mesh in scene.add(), real distanceTo/intersectsBox collision scoring, sculpted multi-part geometry, procedural CanvasTexture surfaces, or keyboard controls). Write the COMPLETE 320-520 line polished, richly sculpted 3D game now — every created texture MUST be attached to a visible scene mesh!`;
          try {
            const genStream = await ai.models.generateContentStream({
              model: candidateModel,
              contents: activePrompt,
              config: {
                abortSignal: AbortSignal.timeout(timeoutMs),
                maxOutputTokens,
                systemInstruction,
                ...(candidateModel === TEXT_MODEL
                  ? { thinkingConfig: { thinkingLevel } }
                  : {}),
              },
            });

            for await (const chunk of genStream) {
              const text = chunk.text;
              if (text) {
                sentAny = true;
                rawBuffer += text;
                sendSse({ text });
              }
            }

            const candidate = parseAndValidateWebProject(rawBuffer);
            if (candidate) {
              parsedWebOutput = candidate;
              break;
            }
            if (targetEngine === 'threejs') {
              const minimal = parseAndValidateWebProject(rawBuffer, true);
              if (
                minimal &&
                (!fallbackValidMinimal || minimal.html.length > fallbackValidMinimal.html.length)
              ) {
                fallbackValidMinimal = minimal;
              }
            }
            if (!sentAny) continue;
          } catch (err) {
            lastErr = err;
            const { status } = extractErrorInfo(err);
            if (status === 401 || status === 403) {
              throw err;
            }
          }
        }
      }

      if (!parsedWebOutput && openRouterKey) {
        let rawBuffer = '';
        try {
          await streamOpenAICompatibleChat({
            url: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: openRouterKey,
            model: profile.openRouterModel || 'meta-llama/llama-3.3-70b-instruct',
            systemInstruction,
            messages: [{ role: 'user', content: userPrompt }],
            extraHeaders: { 'X-Title': 'NEXORA AI' },
            onToken: (text) => {
              rawBuffer += text;
              sendSse({ text });
            },
          });
          const candidate = parseAndValidateWebProject(rawBuffer);
          if (candidate) {
            parsedWebOutput = candidate;
            lastErr = null;
          }
        } catch (orErr) {
          lastErr = orErr;
        }
      }

      if (!parsedWebOutput && fallbackValidMinimal) {
        parsedWebOutput = fallbackValidMinimal;
      }

      if (!parsedWebOutput) {
        if (lastErr) throw lastErr;
        sendSse({
          error: 'Studio returned incomplete multi-file output. Please try again.',
          status: 502,
        });
        res.end();
        return;
      }

      sendSse({
        done: true,
        engine: targetEngine,
        creationKind: targetMode,
        title: parsedWebOutput.title,
        summary: parsedWebOutput.summary,
        setupGuide: parsedWebOutput.setupGuide,
        projectState: parsedIntent,
        html: parsedWebOutput.html,
        files: parsedWebOutput.files,
      });
      res.end();
      return;
    }

    if (profile.systemDirective) {
      systemInstruction = `${systemInstruction}\n\n${profile.systemDirective}`;
    }
    systemInstruction = appendCustomInstructions(systemInstruction, customInstructions);

    let parsedWebOutput: ReturnType<typeof parseAndValidateWebProject> = null;
    let lastErr: unknown = null;

    if (ai) {
      for (const candidateModel of modelCandidates) {
        try {
          const resp = await ai.models.generateContent({
            model: candidateModel,
            contents: userPrompt,
            config: {
              abortSignal: AbortSignal.timeout(timeoutMs),
              maxOutputTokens,
              systemInstruction,
              ...(candidateModel === TEXT_MODEL
                ? { thinkingConfig: { thinkingLevel } }
                : {}),
            },
          });
          const candidate = parseAndValidateWebProject(resp.text || '');
          if (candidate) {
            parsedWebOutput = candidate;
            break;
          }
        } catch (err) {
          lastErr = err;
          const { status } = extractErrorInfo(err);
          if (status === 401 || status === 403) {
            throw err;
          }
        }
      }
    }

    if (!parsedWebOutput && openRouterKey) {
      let rawBuffer = '';
      try {
        await streamOpenAICompatibleChat({
          url: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model: 'meta-llama/llama-3.3-70b-instruct',
          systemInstruction,
          messages: [{ role: 'user', content: userPrompt }],
          extraHeaders: { 'X-Title': 'NEXORA AI' },
          onToken: (text) => {
            rawBuffer += text;
          },
        });
        const candidate = parseAndValidateWebProject(rawBuffer);
        if (candidate) {
          parsedWebOutput = candidate;
          lastErr = null;
        }
      } catch (orErr) {
        lastErr = orErr;
      }
    }

    if (!parsedWebOutput) {
      if (lastErr) throw lastErr;
      res.status(502).json({
        error: 'Studio could not produce valid complete output. Please refine your prompt and try again.',
      });
      return;
    }

    res.json({
      engine: targetEngine,
      creationKind: targetMode,
      title: parsedWebOutput.title,
      summary: parsedWebOutput.summary,
      setupGuide: parsedWebOutput.setupGuide,
      projectState: parsedIntent,
      html: parsedWebOutput.html,
      files: parsedWebOutput.files,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    if (sseStarted) {
      sendSse({ error: info.message, status: info.status });
      res.end();
      return;
    }
    res.status(info.status).json({ error: info.message });
  }
});

/* ==================== GITHUB OAUTH & DIRECT GITHUB PAGES PUBLISHING ==================== */

interface GithubSessionRecord {
  accessToken: string;
  login: string;
  name: string;
  avatarUrl: string;
  createdAt: number;
}

const githubOauthStates = new Map<string, number>();
const githubSessions = new Map<string, GithubSessionRecord>();
const GH_COOKIE_NAME = 'nexora_gh_sid';
const GH_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function getAppBaseUrl(req: express.Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && configured !== 'MY_APP_URL' && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function parseRequestCookies(req: express.Request): Record<string, string> {
  const raw = req.headers.cookie || '';
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function resolveGithubSession(req: express.Request): { sid: string; session: GithubSessionRecord } | null {
  const now = Date.now();
  for (const [key, rec] of githubSessions.entries()) {
    if (now - rec.createdAt > GH_SESSION_TTL_MS) githubSessions.delete(key);
  }
  const cookies = parseRequestCookies(req);
  const bearerHeader = String(req.headers.authorization || '').trim();
  const bearerToken = bearerHeader.toLowerCase().startsWith('bearer ')
    ? bearerHeader.slice(7).trim()
    : '';
  const sid = cookies[GH_COOKIE_NAME] || bearerToken;
  if (!sid) return null;
  const session = githubSessions.get(sid);
  if (!session) return null;
  return { sid, session };
}

function getGithubOAuthCredentials() {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

app.get('/api/auth/github/status', (req, res) => {
  const { configured } = getGithubOAuthCredentials();
  const resolved = resolveGithubSession(req);
  res.json({
    oauthConfigured: configured,
    connected: Boolean(resolved),
    callbackUrl: `${getAppBaseUrl(req)}/auth/github/callback`,
    user: resolved
      ? {
          login: resolved.session.login,
          name: resolved.session.name,
          avatarUrl: resolved.session.avatarUrl,
        }
      : null,
  });
});

app.get('/api/auth/github/url', (req, res) => {
  const { clientId, configured } = getGithubOAuthCredentials();
  const baseUrl = getAppBaseUrl(req);
  const callbackUrl = `${baseUrl}/auth/github/callback`;
  if (!configured) {
    res.json({ configured: false, url: null, callbackUrl });
    return;
  }

  const now = Date.now();
  for (const [k, exp] of githubOauthStates.entries()) {
    if (exp < now) githubOauthStates.delete(k);
  }
  const state = crypto.randomBytes(24).toString('hex');
  githubOauthStates.set(state, now + 10 * 60 * 1000);

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl,
    scope: 'public_repo read:user',
    state,
  });

  res.json({
    configured: true,
    url: `https://github.com/login/oauth/authorize?${authParams.toString()}`,
    callbackUrl,
  });
});

app.get(['/auth/github/callback', '/auth/github/callback/'], async (req, res) => {
  const sendPopupPage = (payload: Record<string, unknown>, isError = false) => {
    const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
    res.status(isError ? 400 : 200).setHeader('Content-Type', 'text/html; charset=utf-8').send(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>GitHub Auth</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#090d16;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px;">
  <div>
    <p style="font-size:15px;font-weight:600;">${isError ? 'GitHub authorization failed' : 'GitHub connected successfully'}</p>
    <p style="font-size:12px;color:#94a3b8;">You can close this window.</p>
  </div>
  <script>
    (function(){
      var data = ${safeJson};
      try {
        if (window.opener) {
          window.opener.postMessage(data, '*');
        }
      } catch (e) {}
      setTimeout(function(){ window.close(); }, 350);
    })();
  </script>
</body>
</html>`);
  };

  try {
    const code = String(req.query.code || '').trim();
    const state = String(req.query.state || '').trim();
    const errParam = String(req.query.error_description || req.query.error || '').trim();

    if (errParam) {
      sendPopupPage({ type: 'GITHUB_OAUTH_ERROR', error: errParam }, true);
      return;
    }

    const exp = state ? githubOauthStates.get(state) : undefined;
    if (state) githubOauthStates.delete(state);
    if (!code || !exp || exp < Date.now()) {
      sendPopupPage({ type: 'GITHUB_OAUTH_ERROR', error: 'Invalid or expired OAuth state.' }, true);
      return;
    }

    const { clientId, clientSecret, configured } = getGithubOAuthCredentials();
    if (!configured) {
      sendPopupPage({ type: 'GITHUB_OAUTH_ERROR', error: 'GitHub OAuth secrets are not configured on the server.' }, true);
      return;
    }

    const callbackUrl = `${getAppBaseUrl(req)}/auth/github/callback`;
    const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: callbackUrl,
      }),
    });

    const tokenJson = (await tokenResp.json().catch(() => ({}))) as {
      access_token?: string;
      error_description?: string;
      error?: string;
    };

    if (!tokenResp.ok || !tokenJson.access_token) {
      sendPopupPage(
        {
          type: 'GITHUB_OAUTH_ERROR',
          error: tokenJson.error_description || tokenJson.error || 'Failed to exchange GitHub code.',
        },
        true
      );
      return;
    }

    const userResp = await fetch('https://api.github.com/user', {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${tokenJson.access_token}`,
        'User-Agent': 'NEXORA-AI-Studio',
      },
    });
    const ghUser = (await userResp.json().catch(() => ({}))) as {
      login?: string;
      name?: string;
      avatar_url?: string;
    };
    if (!userResp.ok || !ghUser.login) {
      sendPopupPage({ type: 'GITHUB_OAUTH_ERROR', error: 'Failed to load GitHub profile.' }, true);
      return;
    }

    const sid = crypto.randomBytes(32).toString('hex');
    githubSessions.set(sid, {
      accessToken: tokenJson.access_token,
      login: ghUser.login,
      name: ghUser.name || ghUser.login,
      avatarUrl: ghUser.avatar_url || '',
      createdAt: Date.now(),
    });

    res.setHeader(
      'Set-Cookie',
      `${GH_COOKIE_NAME}=${encodeURIComponent(sid)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=86400`
    );

    sendPopupPage({
      type: 'GITHUB_OAUTH_SUCCESS',
      login: ghUser.login,
      name: ghUser.name || ghUser.login,
      avatarUrl: ghUser.avatar_url || '',
      sessionToken: sid,
    });
  } catch (err) {
    sendPopupPage(
      {
        type: 'GITHUB_OAUTH_ERROR',
        error: err instanceof Error ? err.message : 'GitHub OAuth error.',
      },
      true
    );
  }
});

app.post('/api/auth/github/logout', (req, res) => {
  const resolved = resolveGithubSession(req);
  if (resolved) {
    githubSessions.delete(resolved.sid);
  }
  res.setHeader(
    'Set-Cookie',
    `${GH_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
  res.json({ ok: true });
});

async function ghApiFetch(
  token: string,
  path: string,
  init?: RequestInit
): Promise<{ status: number; ok: boolean; data: Record<string, unknown> }> {
  const resp = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'NEXORA-AI-Studio',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
  const text = await resp.text().catch(() => '');
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = { message: text };
  }
  return { status: resp.status, ok: resp.ok, data };
}

app.post('/api/github/publish', async (req, res) => {
  try {
    const {
      repoName = '',
      title = 'NEXORA 3D Project',
      description = 'Published with NEXORA AI Studio',
      engine = 'threejs',
      creationKind = 'game',
      html = '',
      files = [],
      setupGuide = '',
      githubToken = '',
    } = req.body as {
      repoName?: string;
      title?: string;
      description?: string;
      engine?: GameTargetEngine;
      creationKind?: StudioCreationMode;
      html?: string;
      files?: StudioScriptFile[];
      setupGuide?: string;
      githubToken?: string;
    };

    const resolvedSession = resolveGithubSession(req);
    const activeToken = (resolvedSession?.session.accessToken || githubToken || '').trim();
    if (!activeToken) {
      res.status(401).json({
        error: 'GitHub authentication required. Connect with GitHub OAuth or enter a GitHub Personal Access Token (repo scope).',
      });
      return;
    }

    const safeRepo = sanitizeGithubRepoName(repoName || title);
    const targetEngine: GameTargetEngine =
      engine === 'unity' ||
      engine === 'unreal' ||
      engine === 'roblox' ||
      engine === 'blender' ||
      engine === 'canvas2d' ||
      engine === 'webapp'
        ? engine
        : 'threejs';
    const targetMode: StudioCreationMode =
      creationKind === 'video3d' || creationKind === 'webapp' || creationKind === 'game2d'
        ? creationKind
        : 'game';

    // 1. Verify GitHub token owner
    const me = await ghApiFetch(activeToken, '/user');
    if (!me.ok || typeof me.data.login !== 'string') {
      res.status(401).json({
        error:
          (typeof me.data.message === 'string' && me.data.message) ||
          'GitHub token is invalid or expired. Please reconnect GitHub.',
      });
      return;
    }
    const owner = me.data.login;

    // 2. Ensure public repository exists
    let defaultBranch = 'main';
    const existingRepo = await ghApiFetch(activeToken, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}`);
    if (!existingRepo.ok) {
      if (existingRepo.status !== 404) {
        res.status(existingRepo.status).json({
          error: String(existingRepo.data.message || 'Could not inspect GitHub repository.'),
        });
        return;
      }
      const created = await ghApiFetch(activeToken, '/user/repos', {
        method: 'POST',
        body: JSON.stringify({
          name: safeRepo,
          description: (description || title).slice(0, 220),
          private: false,
          auto_init: false,
        }),
      });
      if (!created.ok) {
        res.status(created.status).json({
          error: String(created.data.message || 'Could not create GitHub repository.'),
        });
        return;
      }
      if (typeof created.data.default_branch === 'string' && created.data.default_branch) {
        defaultBranch = created.data.default_branch;
      }
    } else if (typeof existingRepo.data.default_branch === 'string' && existingRepo.data.default_branch) {
      defaultBranch = existingRepo.data.default_branch;
    }

    // 3. Build sanitized files to deploy as a live GitHub Pages site + source repository
    const filesMap = new Map<string, string>();
    filesMap.set('.nojekyll', '');

    if (Array.isArray(files)) {
      for (const f of files) {
        if (!f || typeof f.path !== 'string' || typeof f.content !== 'string') continue;
        const cleanPath = sanitizeDeployFilePath(f.path);
        if (!cleanPath || !f.content.trim()) continue;
        filesMap.set(cleanPath, f.content);
      }
    }

    if (
      !filesMap.has('index.html') &&
      (targetEngine === 'threejs' || targetEngine === 'canvas2d' || targetEngine === 'webapp') &&
      html &&
      html.trim().length > 80
    ) {
      filesMap.set('index.html', html);
    } else if (!filesMap.has('index.html')) {
      const showcaseHtml = buildShowcaseIndexHtml({
        title,
        summary: description,
        engine: targetEngine,
        creationKind: targetMode,
        files: Array.from(filesMap.entries())
          .filter(([p]) => p !== '.nojekyll')
          .map(([p, content]) => ({
            path: p,
            language: 'text',
            content,
          })),
        setupGuide,
      });
      filesMap.set('index.html', showcaseHtml);
    }

    const deployedFiles: string[] = [];
    for (const [filePath, content] of filesMap.entries()) {
      const encodedPath = filePath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');

      let existingSha: string | undefined;
      const checkFile = await ghApiFetch(
        activeToken,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/contents/${encodedPath}?ref=${encodeURIComponent(defaultBranch)}`
      );
      if (checkFile.ok && typeof checkFile.data.sha === 'string') {
        existingSha = checkFile.data.sha;
      }

      const uploadRes = await ghApiFetch(
        activeToken,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/contents/${encodedPath}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            message: `Deploy ${filePath} from NEXORA AI Studio`,
            content: Buffer.from(content, 'utf8').toString('base64'),
            branch: defaultBranch,
            ...(existingSha ? { sha: existingSha } : {}),
          }),
        }
      );

      if (!uploadRes.ok) {
        res.status(uploadRes.status).json({
          error: `Failed pushing ${filePath}: ${String(uploadRes.data.message || 'GitHub Contents API error')}`,
        });
        return;
      }
      deployedFiles.push(filePath);
    }

    // 4. Enable GitHub Pages on default branch root '/'
    const pagesCheck = await ghApiFetch(
      activeToken,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/pages`
    );
    let pagesUrl = buildGithubPagesUrl(owner, safeRepo);
    if (pagesCheck.ok && typeof pagesCheck.data.html_url === 'string' && pagesCheck.data.html_url) {
      pagesUrl = pagesCheck.data.html_url;
    } else if (pagesCheck.status === 404) {
      const pagesEnable = await ghApiFetch(
        activeToken,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/pages`,
        {
          method: 'POST',
          body: JSON.stringify({
            source: {
              branch: defaultBranch,
              path: '/',
            },
          }),
        }
      );
      if (pagesEnable.ok && typeof pagesEnable.data.html_url === 'string' && pagesEnable.data.html_url) {
        pagesUrl = pagesEnable.data.html_url;
      }
    }

    res.json({
      ok: true,
      owner,
      repoName: safeRepo,
      repoUrl: `https://github.com/${owner}/${safeRepo}`,
      pagesUrl,
      deployedFiles,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

const blendSwapQuota = new BlendSwapDailyQuotaTracker(BLENDSWAP_DAILY_LIMIT);
const MAX_REMOTE_MODEL_BYTES = 28 * 1024 * 1024;

async function fetchAllowlistedModelBinary(
  initialUrl: string
): Promise<{ buffer: Buffer; contentType: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 3; hop++) {
    if (!isAllowedAssetDownloadUrl(currentUrl)) {
      const err = new Error('Blocked remote model URL outside Sketchfab/BlendSwap CDN allowlist.') as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }

    const resp = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(20_000),
      headers: {
        'User-Agent': 'NEXORA-AI-Studio',
      },
    });

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) {
        const err = new Error('Model download redirect had no destination.') as Error & { status?: number };
        err.status = 502;
        throw err;
      }
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }

    if (!resp.ok) {
      const err = new Error(`Model download failed with HTTP ${resp.status}.`) as Error & { status?: number };
      err.status = resp.status >= 400 && resp.status < 600 ? resp.status : 502;
      throw err;
    }

    const contentLength = Number(resp.headers.get('content-length') || 0);
    if (contentLength > MAX_REMOTE_MODEL_BYTES) {
      const err = new Error('3D model exceeds 28 MB browser import limit.') as Error & { status?: number };
      err.status = 413;
      throw err;
    }

    const reader = resp.body?.getReader();
    if (!reader) {
      const arr = await resp.arrayBuffer();
      if (arr.byteLength > MAX_REMOTE_MODEL_BYTES) {
        const err = new Error('3D model exceeds 28 MB browser import limit.') as Error & { status?: number };
        err.status = 413;
        throw err;
      }
      return {
        buffer: Buffer.from(arr),
        contentType: resp.headers.get('content-type') || 'model/gltf-binary',
      };
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_REMOTE_MODEL_BYTES) {
          await reader.cancel().catch(() => {});
          const err = new Error('3D model exceeds 28 MB browser import limit.') as Error & { status?: number };
          err.status = 413;
          throw err;
        }
        chunks.push(Buffer.from(value));
      }
    }

    return {
      buffer: Buffer.concat(chunks),
      contentType: resp.headers.get('content-type') || 'model/gltf-binary',
    };
  }

  const err = new Error('Too many redirects while fetching 3D asset.') as Error & { status?: number };
  err.status = 502;
  throw err;
}

app.use('/api/assets', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const AUTO_RESOLVE_CACHE_TTL_MS = 15 * 60 * 1000;
const AUTO_RESOLVE_NEGATIVE_TTL_MS = 3 * 60 * 1000;
const VERIFIED_GLB_URL_TTL_MS = 4 * 60 * 1000;
const autoResolveQueryCache = new Map<
  string,
  { expiresAt: number; item: (FreeAssetItem & { downloadUrl: string }) | null }
>();
const verifiedGlbUrlCache = new Map<string, { url: string; expiresAt: number }>();
const glbBinaryCache = new Map<string, Buffer>();

function cacheGlbBinary(uid: string, buf: Buffer) {
  if (buf.byteLength > 14 * 1024 * 1024) return;
  if (glbBinaryCache.size >= 18) {
    const oldest = glbBinaryCache.keys().next().value;
    if (oldest) glbBinaryCache.delete(oldest);
  }
  glbBinaryCache.set(uid, buf);
}

function isValidGlbBinary(buf: Buffer): boolean {
  return buf.byteLength >= 64 && buf.subarray(0, 4).toString('ascii') === 'glTF';
}

function setAutoResolveCache(
  queryKey: string,
  item: (FreeAssetItem & { downloadUrl: string }) | null
) {
  if (autoResolveQueryCache.size >= 200) {
    const oldestKey = autoResolveQueryCache.keys().next().value;
    if (oldestKey) autoResolveQueryCache.delete(oldestKey);
  }
  autoResolveQueryCache.set(queryKey, {
    expiresAt: Date.now() + (item ? AUTO_RESOLVE_CACHE_TTL_MS : AUTO_RESOLVE_NEGATIVE_TTL_MS),
    item,
  });
}

async function resolveBestFreeSketchfabModel(
  query: string,
  token: string,
  slot?: AssetSlotKey
): Promise<(FreeAssetItem & { downloadUrl: string }) | null> {
  const cacheKey = `${slot || 'any'}::${query.toLowerCase()}`;
  const cached = autoResolveQueryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.item;
  }

  const searchUrl = new URL('https://api.sketchfab.com/v3/search');
  searchUrl.searchParams.set('type', 'models');
  searchUrl.searchParams.set('q', query);
  searchUrl.searchParams.set('downloadable', 'true');
  searchUrl.searchParams.set('archives_flavours', 'false');
  searchUrl.searchParams.set('count', '24');

  const resp = await fetch(searchUrl.toString(), {
    method: 'GET',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Token ${token}`,
      Accept: 'application/json',
      'User-Agent': 'NEXORA-AI-Studio',
    },
  });
  if (!resp.ok) {
    setAutoResolveCache(cacheKey, null);
    return null;
  }

  const data = (await resp.json().catch(() => ({}))) as { results?: unknown[] };
  const freeItems = filterFreeSketchfabModels(Array.isArray(data.results) ? data.results : []);
  if (freeItems.length === 0) {
    setAutoResolveCache(cacheKey, null);
    return null;
  }

  const ranked = freeItems
    .map((item) => ({ item, score: scoreSketchfabCandidateForSlot(item, query, slot) }))
    .filter((entry) => entry.score > -100)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const distA = Math.abs((a.item.vertexCount || 15_000) - 15_000);
      const distB = Math.abs((b.item.vertexCount || 15_000) - 15_000);
      return distA - distB;
    })
    .map((entry) => entry.item);

  for (const candidate of ranked.slice(0, 6)) {
    try {
      const dlResp = await fetch(
        `https://api.sketchfab.com/v3/models/${encodeURIComponent(candidate.id)}/download`,
        {
          method: 'GET',
          signal: AbortSignal.timeout(9_000),
          headers: {
            Authorization: `Token ${token}`,
            Accept: 'application/json',
            'User-Agent': 'NEXORA-AI-Studio',
          },
        }
      );
      if (!dlResp.ok) continue;
      const dlJson = (await dlResp.json().catch(() => ({}))) as {
        glb?: { url?: string; size?: number };
      };
      const glbUrl = dlJson.glb?.url;
      const glbSize = Number(dlJson.glb?.size || 0);
      if (glbUrl && isAllowedAssetDownloadUrl(glbUrl) && (glbSize <= 0 || glbSize <= 14 * 1024 * 1024)) {
        verifiedGlbUrlCache.set(candidate.id, {
          url: glbUrl,
          expiresAt: Date.now() + VERIFIED_GLB_URL_TTL_MS,
        });
        const resolvedItem: FreeAssetItem & { downloadUrl: string } = {
          ...candidate,
          downloadUrl: `/api/assets/sketchfab/${encodeURIComponent(candidate.id)}/download`,
        };
        setAutoResolveCache(cacheKey, resolvedItem);
        return resolvedItem;
      }
    } catch {
      // try next candidate
    }
  }

  setAutoResolveCache(cacheKey, null);
  return null;
}

app.get('/api/assets/status', (_req, res) => {
  const sketchfabConfigured = Boolean((process.env.SKETCHFAB_API_TOKEN || '').trim());
  const blendswapConfigured = Boolean((process.env.BLENDSWAP_API_KEY || '').trim());
  res.json({
    sketchfabConfigured,
    blendswapConfigured,
    blendswapQuota: blendSwapQuota.getStatus(),
  });
});

app.post('/api/assets/auto-resolve', async (req, res) => {
  try {
    const token = (process.env.SKETCHFAB_API_TOKEN || '').trim();
    if (!token) {
      res.json({ configured: false, freeOnly: true, resolved: {} });
      return;
    }

    const rawSlots = Array.isArray((req.body as { slots?: unknown })?.slots)
      ? ((req.body as { slots: Array<{ slot?: unknown; queries?: unknown }> }).slots).slice(0, 4)
      : [];

    const validSlotNames = new Set<AssetSlotKey>(['hero', 'enemy', 'vehicle', 'prop']);
    const parsedSlots = rawSlots
      .map((entry) => {
        const slot = typeof entry?.slot === 'string' && validSlotNames.has(entry.slot as AssetSlotKey)
          ? (entry.slot as AssetSlotKey)
          : null;
        const queries = Array.isArray(entry?.queries)
          ? entry.queries.map((q) => sanitizeSearchQuery(q)).filter(Boolean).slice(0, 3)
          : [];
        return slot && queries.length > 0 ? { slot, queries } : null;
      })
      .filter((s): s is { slot: AssetSlotKey; queries: string[] } => Boolean(s));

    const resolved: Partial<Record<AssetSlotKey, FreeAssetItem & { downloadUrl: string }>> = {};

    await Promise.all(
      parsedSlots.map(async ({ slot, queries }) => {
        for (const q of queries) {
          const item = await resolveBestFreeSketchfabModel(q, token, slot);
          if (item) {
            resolved[slot] = item;
            return;
          }
        }
      })
    );

    res.json({
      configured: true,
      freeOnly: true,
      resolved,
    });
  } catch {
    res.json({ configured: true, freeOnly: true, resolved: {} });
  }
});

app.get('/api/assets/sketchfab', async (req, res) => {
  try {
    const token = (process.env.SKETCHFAB_API_TOKEN || '').trim();
    if (!token) {
      res.status(403).json({
        error: 'SKETCHFAB_API_TOKEN is not configured. Add SKETCHFAB_API_TOKEN in Settings > Secrets.',
      });
      return;
    }

    const q = sanitizeSearchQuery(req.query.q);
    if (!q) {
      res.status(400).json({ error: 'Search query "q" is required.' });
      return;
    }

    const searchUrl = new URL('https://api.sketchfab.com/v3/search');
    searchUrl.searchParams.set('type', 'models');
    searchUrl.searchParams.set('q', q);
    searchUrl.searchParams.set('downloadable', 'true');
    searchUrl.searchParams.set('archives_flavours', 'false');
    searchUrl.searchParams.set('count', '18');

    const resp = await fetch(searchUrl.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Token ${token}`,
        Accept: 'application/json',
        'User-Agent': 'NEXORA-AI-Studio',
      },
    });

    const rawText = await resp.text().catch(() => '');
    let data: { results?: unknown[]; detail?: string; error?: string } = {};
    try {
      data = rawText ? (JSON.parse(rawText) as typeof data) : {};
    } catch {
      data = {};
    }

    if (!resp.ok) {
      res.status(resp.status).json({
        error:
          data.detail ||
          data.error ||
          `Sketchfab search returned HTTP ${resp.status}.`,
      });
      return;
    }

    const items = filterFreeSketchfabModels(Array.isArray(data.results) ? data.results : []);
    res.json({
      source: 'sketchfab',
      freeOnly: true,
      items,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.get('/api/assets/sketchfab/:uid/download', async (req, res) => {
  try {
    const token = (process.env.SKETCHFAB_API_TOKEN || '').trim();
    if (!token) {
      res.status(403).json({
        error: 'SKETCHFAB_API_TOKEN is not configured. Add SKETCHFAB_API_TOKEN in Settings > Secrets.',
      });
      return;
    }

    const uid = req.params.uid;
    if (!isValidAssetUid(uid)) {
      res.status(400).json({ error: 'Invalid Sketchfab model ID.' });
      return;
    }

    const cachedBin = glbBinaryCache.get(uid);
    if (cachedBin && isValidGlbBinary(cachedBin)) {
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(cachedBin);
      return;
    }

    let glbUrl = '';
    const cachedUrlEntry = verifiedGlbUrlCache.get(uid);
    if (cachedUrlEntry && cachedUrlEntry.expiresAt > Date.now() && isAllowedAssetDownloadUrl(cachedUrlEntry.url)) {
      glbUrl = cachedUrlEntry.url;
    } else {
      // Verify model metadata first to guarantee free/non-store status
      const metaResp = await fetch(
        `https://api.sketchfab.com/v3/models/${encodeURIComponent(uid)}`,
        {
          method: 'GET',
          signal: AbortSignal.timeout(12_000),
          headers: {
            Authorization: `Token ${token}`,
            Accept: 'application/json',
            'User-Agent': 'NEXORA-AI-Studio',
          },
        }
      );
      if (!metaResp.ok) {
        res.status(metaResp.status).json({ error: 'Could not verify Sketchfab model details.' });
        return;
      }
      const meta = (await metaResp.json().catch(() => ({}))) as Record<string, unknown>;
      if (
        meta.isDownloadable !== true ||
        meta.isStore === true ||
        meta.store === true ||
        (typeof meta.price === 'number' && meta.price > 0)
      ) {
        res.status(403).json({
          error: 'Only free downloadable Sketchfab models are permitted.',
        });
        return;
      }

      const dlResp = await fetch(
        `https://api.sketchfab.com/v3/models/${encodeURIComponent(uid)}/download`,
        {
          method: 'GET',
          signal: AbortSignal.timeout(15_000),
          headers: {
            Authorization: `Token ${token}`,
            Accept: 'application/json',
            'User-Agent': 'NEXORA-AI-Studio',
          },
        }
      );

      const dlJson = (await dlResp.json().catch(() => ({}))) as {
        glb?: { url?: string; size?: number };
        gltf?: { url?: string; size?: number };
        detail?: string;
      };

      if (!dlResp.ok) {
        res.status(dlResp.status).json({
          error: dlJson.detail || `Sketchfab download endpoint returned HTTP ${dlResp.status}.`,
        });
        return;
      }

      glbUrl = dlJson.glb?.url || '';
      if (!glbUrl || !isAllowedAssetDownloadUrl(glbUrl)) {
        res.status(422).json({
          error:
            'This free model does not provide a direct .GLB stream. Open its Sketchfab page to download the archive manually.',
        });
        return;
      }
    }

    const { buffer } = await fetchAllowlistedModelBinary(glbUrl);
    if (!isValidGlbBinary(buffer)) {
      verifiedGlbUrlCache.delete(uid);
      res.status(422).json({ error: 'Downloaded file was not a valid GLB binary.' });
      return;
    }
    cacheGlbBinary(uid, buffer);
    res.setHeader('Content-Type', 'model/gltf-binary');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(buffer);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/assets/blendswap', async (req, res) => {
  try {
    const apiKey = (process.env.BLENDSWAP_API_KEY || '').trim();
    if (!apiKey) {
      res.status(403).json({
        error: 'BLENDSWAP_API_KEY is not configured. Add BLENDSWAP_API_KEY in Settings > Secrets.',
        quota: blendSwapQuota.getStatus(),
      });
      return;
    }

    const body = (req.body || {}) as { q?: unknown; toolName?: unknown };
    const q = sanitizeSearchQuery(body.q);
    if (!q) {
      res.status(400).json({ error: 'Search query "q" is required.', quota: blendSwapQuota.getStatus() });
      return;
    }

    const quota = blendSwapQuota.consume();
    if (!quota.allowed) {
      res.status(429).json({
        error: `Daily BlendSwap free limit reached (${BLENDSWAP_DAILY_LIMIT}/${BLENDSWAP_DAILY_LIMIT} calls used today UTC). Use Sketchfab Free or try again tomorrow UTC.`,
        quota,
      });
      return;
    }

    const requestedTool =
      typeof body.toolName === 'string' && /^[a-zA-Z0-9_-]{2,64}$/.test(body.toolName)
        ? body.toolName
        : 'search_models';

    const mcpResp = await fetch('https://blendswap.com/api/mcp', {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': 'NEXORA-AI-Studio',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: `bs_${Date.now()}`,
        method: 'tools/call',
        params: {
          name: requestedTool,
          arguments: {
            query: q,
            free_only: true,
            limit: 8,
          },
        },
      }),
    });

    const rawText = await mcpResp.text().catch(() => '');
    let parsedPayload: unknown = {};
    if (rawText.trim().startsWith('data:') || rawText.includes('\ndata:')) {
      const dataLines = rawText
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .filter((l) => l && l !== '[DONE]');
      const lastLine = dataLines[dataLines.length - 1];
      if (lastLine) {
        try {
          parsedPayload = JSON.parse(lastLine);
        } catch {
          parsedPayload = {};
        }
      }
    } else {
      try {
        parsedPayload = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsedPayload = {};
      }
    }

    if (!mcpResp.ok) {
      const errObj =
        parsedPayload && typeof parsedPayload === 'object'
          ? (parsedPayload as { error?: { message?: string } | string; message?: string })
          : {};
      const errMsg =
        typeof errObj.error === 'string'
          ? errObj.error
          : errObj.error?.message || errObj.message || `BlendSwap MCP returned HTTP ${mcpResp.status}.`;
      res.status(mcpResp.status).json({ error: errMsg, quota });
      return;
    }

    const rpcObj =
      parsedPayload && typeof parsedPayload === 'object'
        ? (parsedPayload as { result?: unknown; error?: { message?: string } })
        : {};
    if (rpcObj.error?.message) {
      res.status(502).json({ error: rpcObj.error.message, quota });
      return;
    }

    const items = filterFreeBlendSwapAssets(rpcObj.result ?? parsedPayload);
    res.json({
      source: 'blendswap',
      freeOnly: true,
      quota,
      items,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message, quota: blendSwapQuota.getStatus() });
  }
});

app.get('/api/assets/proxy-model', async (req, res) => {
  try {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!isAllowedAssetDownloadUrl(rawUrl)) {
      res.status(400).json({ error: 'Only verified HTTPS Sketchfab/BlendSwap asset URLs are allowed.' });
      return;
    }
    const { buffer } = await fetchAllowlistedModelBinary(rawUrl);
    res.setHeader('Content-Type', 'model/gltf-binary');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

registerCreditAndAdminRoutes(app);

app.use('/api', (req, res) => {
  res.status(404).json({
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});
