import { formatApiErrorMessage } from './nexoraLogic';
import type {
  AiProviderId,
  AppLanguage,
  BrainstormResult,
  ChatMessage,
  CodingLanguage,
  CodingMode,
  ElevenLabsVoice,
  GameCameraView,
  GameDifficulty,
  GameSpeedMode,
  GameTargetEngine,
  GameVisualAtmosphere,
  HomeworkMode,
  HomeworkSubject,
  ImageGenerationMode,
  PhotoRemixRecipe,
  ProviderStatus,
  StudioCreationMode,
  StudioScriptFile,
  TtsDialogueTurn,
  TtsProvider,
  TtsSpeechMode,
  UniversalProjectState,
  VideoAnimationIntensity,
  VideoAspectRatio,
  VideoCameraOverride,
  VideoFormatType,
  VideoResolution,
  VideoScene,
  VideoVisualStyle,
  VoiceName,
  YoutubeCategory,
  YoutubeSeoResult,
} from '../types/nexora';

export async function fetchProviders(): Promise<ProviderStatus[]> {
  const response = await fetch('/api/providers');
  if (!response.ok) return [];
  const data = (await response.json().catch(() => ({}))) as { providers?: ProviderStatus[] };
  return Array.isArray(data.providers) ? data.providers : [];
}

export async function streamChatCompletion(
  messages: ChatMessage[],
  systemInstruction: string,
  onChunk: (fullText: string) => void,
  signal?: AbortSignal,
  provider: AiProviderId = 'gemini',
  modelId = 'gemini-4-hydrogen'
): Promise<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      provider,
      modelId,
      systemInstruction,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          dataBase64: a.dataBase64,
          textContent: a.textContent,
        })),
      })),
    }),
  });

  if (!response.ok || !response.body) {
    const rawText = await response.text().catch(() => '');
    let errText = rawText;
    try {
      const json = JSON.parse(rawText) as { error?: string; message?: string };
      errText = json.error || json.message || rawText;
    } catch {
      // Keep plain-text error body
    }
    throw new Error(formatApiErrorMessage(response.status, errText));
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payloadStr = trimmed.slice(5).trim();
      if (!payloadStr || payloadStr === '[DONE]') continue;
      let parsed: {
        text?: string;
        error?: string;
        status?: number;
        done?: boolean;
      };
      try {
        parsed = JSON.parse(payloadStr) as typeof parsed;
      } catch {
        continue;
      }
      if (parsed.error) {
        throw new Error(formatApiErrorMessage(parsed.status ?? 500, parsed.error));
      }
      if (parsed.text) {
        accumulated += parsed.text;
        onChunk(accumulated);
      }
    }
  }

  return accumulated;
}

async function postJson<T>(
  url: string,
  body: unknown,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(body),
  });
  const rawText = await response.text().catch(() => '');
  let data: Record<string, unknown> = {};
  try {
    data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    const errMsg =
      (typeof data.error === 'string' && data.error) ||
      (typeof data.message === 'string' && data.message) ||
      rawText;
    throw new Error(formatApiErrorMessage(response.status, errMsg));
  }
  return data as T;
}

export async function runHomeworkHelper(params: {
  subject: HomeworkSubject;
  mode: HomeworkMode;
  question: string;
  studentAnswer?: string;
  language: AppLanguage;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<string> {
  const res = await postJson<{ result: string }>('/api/homework', params);
  return res.result;
}

export async function runYoutubeSeo(params: {
  topic: string;
  category: YoutubeCategory;
  language: AppLanguage;
}): Promise<YoutubeSeoResult> {
  return postJson<YoutubeSeoResult>('/api/youtube', params);
}

export async function runCodingAssistant(params: {
  language: CodingLanguage;
  mode: CodingMode;
  prompt: string;
  code?: string;
  outputLanguage: AppLanguage;
}): Promise<string> {
  const res = await postJson<{ result: string }>('/api/coding', params);
  return res.result;
}

export async function runUtilityTool<T = { result: string }>(
  tool: 'story' | 'translator' | 'summarizer' | 'brainstorming' | 'voice',
  payload: Record<string, string>
): Promise<T> {
  return postJson<T>('/api/utility', { tool, payload });
}

export async function generateVectorArtwork(params: {
  prompt: string;
  style: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3';
  previousSvg?: string;
  previousImageBase64?: string;
  previousImageMimeType?: string;
  mode?: ImageGenerationMode;
  referenceImages?: Array<{
    name: string;
    mimeType: string;
    dataBase64: string;
  }>;
}): Promise<{
  mode?: ImageGenerationMode;
  title: string;
  svgMarkup: string;
  imageUrl?: string;
  remixRecipe?: PhotoRemixRecipe;
  palette: string[];
  artDirectionNotes: string;
}> {
  return postJson('/api/image', params);
}

export async function generateVideoStoryboard(
  params: {
    topic: string;
    durationSeconds: number;
    videoType?: VideoFormatType;
    style: VideoVisualStyle;
    aspectRatio: VideoAspectRatio;
    language: AppLanguage;
    animationIntensity?: VideoAnimationIntensity;
    cameraOverride?: VideoCameraOverride;
  },
  signal?: AbortSignal
): Promise<{
  title: string;
  videoType?: VideoFormatType;
  scenes: VideoScene[];
}> {
  return postJson('/api/video/storyboard', params, signal);
}

export async function generateVeoVideo(
  params: {
    prompt: string;
    durationSeconds: number;
    aspectRatio: VideoAspectRatio;
    resolution: VideoResolution;
    style?: VideoVisualStyle;
    cameraOverride?: VideoCameraOverride;
  },
  signal?: AbortSignal
): Promise<{
  videoBase64: string;
  mimeType: string;
  model: string;
  durationSeconds: number;
  aspectRatio: string;
  resolution: string;
}> {
  return postJson('/api/video/veo', params, signal);
}

export async function fetchElevenLabsVoices(): Promise<{
  configured: boolean;
  voices: ElevenLabsVoice[];
}> {
  const response = await fetch('/api/elevenlabs/voices');
  if (!response.ok) {
    return { configured: false, voices: [] };
  }
  const data = (await response.json().catch(() => ({}))) as {
    configured?: boolean;
    voices?: ElevenLabsVoice[];
  };
  return {
    configured: Boolean(data.configured),
    voices: Array.isArray(data.voices) ? data.voices : [],
  };
}

export async function synthesizeSpeech(
  params: {
    text: string;
    voiceName: VoiceName;
    style?: string;
    provider?: TtsProvider;
    elevenLabsVoiceId?: string;
    mode?: TtsSpeechMode;
    secondaryVoiceName?: VoiceName;
    speakerAName?: string;
    speakerBName?: string;
    dialogueLines?: TtsDialogueTurn[];
    stability?: number;
    similarityBoost?: number;
  },
  signal?: AbortSignal
): Promise<{ audioBase64: string; mimeType: string; provider?: TtsProvider }> {
  return postJson('/api/tts', params, signal);
}

export async function transcribeAudio(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<{ text: string }> {
  return postJson('/api/transcribe', params);
}

export interface StudioBuildResult {
  engine: GameTargetEngine;
  creationKind: StudioCreationMode;
  title: string;
  summary: string;
  setupGuide?: string;
  projectState?: UniversalProjectState;
  html: string;
  files: StudioScriptFile[];
}

export async function directThreeJsGame(
  params: {
    prompt: string;
    cameraView: GameCameraView;
    difficulty: GameDifficulty;
    previousState?: UniversalProjectState | null;
  },
  signal?: AbortSignal
): Promise<Partial<UniversalProjectState>> {
  return postJson('/api/game-director', params, signal);
}

export async function generateThreeJsGame(
  params: {
    prompt: string;
    cameraView: GameCameraView;
    atmosphere?: GameVisualAtmosphere | 'Auto';
    difficulty: GameDifficulty;
    speedMode?: GameSpeedMode;
    engine?: GameTargetEngine | 'auto';
    creationKind?: StudioCreationMode | 'auto';
    previousHtml?: string;
    previousFiles?: StudioScriptFile[];
  },
  signal?: AbortSignal
): Promise<StudioBuildResult> {
  return postJson('/api/game', params, signal);
}

export async function streamThreeJsGame(
  params: {
    prompt: string;
    cameraView: GameCameraView;
    atmosphere?: GameVisualAtmosphere | 'Auto';
    difficulty: GameDifficulty;
    speedMode?: GameSpeedMode;
    engine?: GameTargetEngine | 'auto';
    creationKind?: StudioCreationMode | 'auto';
    previousHtml?: string;
    previousFiles?: StudioScriptFile[];
  },
  onChunk: (partialCode: string) => void,
  signal?: AbortSignal
): Promise<StudioBuildResult> {
  const response = await fetch('/api/game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ ...params, stream: true }),
  });

  if (!response.ok || !response.body) {
    const rawText = await response.text().catch(() => '');
    let errText = rawText;
    try {
      const json = JSON.parse(rawText) as { error?: string; message?: string };
      errText = json.error || json.message || rawText;
    } catch {
      // Keep raw error body
    }
    throw new Error(formatApiErrorMessage(response.status, errText));
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let finalResult: StudioBuildResult | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payloadStr = trimmed.slice(5).trim();
      if (!payloadStr || payloadStr === '[DONE]') continue;
      let parsed: {
        text?: string;
        error?: string;
        status?: number;
        done?: boolean;
        engine?: GameTargetEngine;
        creationKind?: StudioCreationMode;
        title?: string;
        summary?: string;
        setupGuide?: string;
        projectState?: UniversalProjectState;
        html?: string;
        files?: StudioScriptFile[];
      };
      try {
        parsed = JSON.parse(payloadStr) as typeof parsed;
      } catch {
        continue;
      }
      if (parsed.error) {
        throw new Error(formatApiErrorMessage(parsed.status ?? 500, parsed.error));
      }
      if (parsed.text) {
        accumulated += parsed.text;
        onChunk(accumulated);
      }
      if (parsed.done && (parsed.html || (Array.isArray(parsed.files) && parsed.files.length > 0))) {
        const resolvedEngine: GameTargetEngine =
          parsed.engine || (params.engine && params.engine !== 'auto' ? params.engine : 'threejs');
        const resolvedKind: StudioCreationMode =
          parsed.creationKind ||
          (params.creationKind && params.creationKind !== 'auto'
            ? params.creationKind
            : resolvedEngine === 'webapp'
              ? 'webapp'
              : resolvedEngine === 'canvas2d'
                ? 'game2d'
                : 'game');
        finalResult = {
          engine: resolvedEngine,
          creationKind: resolvedKind,
          title: parsed.title || 'Untitled Project',
          summary: parsed.summary || 'Generated complete interactive build.',
          setupGuide: parsed.setupGuide,
          projectState: parsed.projectState,
          html: parsed.html || '',
          files: Array.isArray(parsed.files) ? parsed.files : [],
        };
      }
    }
  }

  if (!finalResult) {
    throw new Error('Studio stream ended before build completed. Please try again.');
  }

  return finalResult;
}

export async function generateAiCaptions(params: {
  audioBase64?: string;
  audioMimeType?: string;
  topicOrScript?: string;
  durationSeconds?: number;
  language?: string;
}): Promise<{
  transcript: string;
  captions: Array<{ startSec: number; endSec: number; text: string }>;
}> {
  const response = await fetch('/api/captions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const rawText = await response.text().catch(() => '');
  let data: Record<string, unknown> = {};
  try {
    data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    const errMsg =
      (typeof data.error === 'string' && data.error) ||
      (typeof data.message === 'string' && data.message) ||
      rawText;
    throw new Error(formatApiErrorMessage(response.status, errMsg));
  }
  return {
    transcript: typeof data.transcript === 'string' ? data.transcript : '',
    captions: Array.isArray(data.captions)
      ? (data.captions as Array<{ startSec: number; endSec: number; text: string }>)
      : [],
  };
}

export interface GithubStatusResponse {
  oauthConfigured: boolean;
  connected: boolean;
  callbackUrl: string;
  user: {
    login: string;
    name: string;
    avatarUrl: string;
  } | null;
}

export async function fetchGithubStatus(sessionToken?: string): Promise<GithubStatusResponse> {
  const response = await fetch('/api/auth/github/status', {
    credentials: 'include',
    headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
  });
  if (!response.ok) {
    return { oauthConfigured: false, connected: false, callbackUrl: '', user: null };
  }
  return (await response.json()) as GithubStatusResponse;
}

export async function fetchGithubOAuthUrl(): Promise<{
  configured: boolean;
  url: string | null;
  callbackUrl: string;
}> {
  const response = await fetch('/api/auth/github/url', { credentials: 'include' });
  if (!response.ok) {
    throw new Error('Could not start GitHub authentication.');
  }
  return (await response.json()) as {
    configured: boolean;
    url: string | null;
    callbackUrl: string;
  };
}

export async function logoutGithub(sessionToken?: string): Promise<void> {
  await fetch('/api/auth/github/logout', {
    method: 'POST',
    credentials: 'include',
    headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
  });
}

export async function publishProjectToGithub(
  params: {
    repoName: string;
    title: string;
    description: string;
    engine: GameTargetEngine;
    creationKind: StudioCreationMode;
    html?: string;
    files?: StudioScriptFile[];
    setupGuide?: string;
    githubToken?: string;
  },
  sessionToken?: string
): Promise<{
  ok: boolean;
  owner: string;
  repoName: string;
  repoUrl: string;
  pagesUrl: string;
  deployedFiles: string[];
}> {
  const response = await fetch('/api/github/publish', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
    },
    body: JSON.stringify(params),
  });
  const rawText = await response.text().catch(() => '');
  let data: Record<string, unknown> = {};
  try {
    data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    const errMsg =
      (typeof data.error === 'string' && data.error) ||
      (typeof data.message === 'string' && data.message) ||
      rawText;
    throw new Error(formatApiErrorMessage(response.status, errMsg));
  }
  return data as {
    ok: boolean;
    owner: string;
    repoName: string;
    repoUrl: string;
    pagesUrl: string;
    deployedFiles: string[];
  };
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio.'));
    reader.readAsDataURL(blob);
  });
}

export interface AssetLibraryStatus {
  sketchfabConfigured: boolean;
  blendswapConfigured: boolean;
  blendswapQuota: {
    dateKey: string;
    used: number;
    remaining: number;
    limit: number;
  };
}

export async function fetchAssetLibraryStatus(): Promise<AssetLibraryStatus> {
  const response = await fetch('/api/assets/status');
  if (!response.ok) {
    return {
      sketchfabConfigured: false,
      blendswapConfigured: false,
      blendswapQuota: { dateKey: '', used: 0, remaining: 5, limit: 5 },
    };
  }
  return (await response.json()) as AssetLibraryStatus;
}

export async function searchFreeSketchfabAssets(
  q: string
): Promise<{ items: import('./assetLibraryLogic').FreeAssetItem[] }> {
  const response = await fetch(`/api/assets/sketchfab?q=${encodeURIComponent(q)}`);
  const raw = await response.text().catch(() => '');
  let data: Record<string, unknown> = {};
  try {
    data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    const msg =
      (typeof data.error === 'string' && data.error) || raw || `HTTP ${response.status}`;
    throw new Error(formatApiErrorMessage(response.status, msg));
  }
  return {
    items: Array.isArray(data.items)
      ? (data.items as import('./assetLibraryLogic').FreeAssetItem[])
      : [],
  };
}

export async function searchFreeBlendSwapAssets(
  q: string
): Promise<{
  items: import('./assetLibraryLogic').FreeAssetItem[];
  quota: AssetLibraryStatus['blendswapQuota'];
}> {
  return postJson('/api/assets/blendswap', { q });
}

export async function fetchFreeAssetGlbBuffer(
  item: import('./assetLibraryLogic').FreeAssetItem
): Promise<ArrayBuffer> {
  const endpoint =
    item.source === 'sketchfab'
      ? `/api/assets/sketchfab/${encodeURIComponent(item.id)}/download`
      : `/api/assets/proxy-model?url=${encodeURIComponent(item.downloadUrl || '')}`;
  const response = await fetch(endpoint);
  if (!response.ok) {
    const raw = await response.text().catch(() => '');
    let msg = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) msg = parsed.error;
    } catch {
      // keep raw
    }
    throw new Error(formatApiErrorMessage(response.status, msg));
  }
  return response.arrayBuffer();
}

export type AutoResolvedAssetMap = Partial<
  Record<
    import('./assetLibraryLogic').AssetSlotKey,
    import('./assetLibraryLogic').FreeAssetItem
  >
>;

export async function autoResolveFreeSketchfabAssets(
  slots: import('./assetLibraryLogic').AssetSlotQuery[]
): Promise<{
  configured: boolean;
  freeOnly: boolean;
  resolved: AutoResolvedAssetMap;
}> {
  if (!slots || slots.length === 0) {
    return { configured: true, freeOnly: true, resolved: {} };
  }
  try {
    const response = await fetch('/api/assets/auto-resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slots }),
    });
    if (!response.ok) {
      return { configured: false, freeOnly: true, resolved: {} };
    }
    const data = (await response.json()) as {
      configured?: boolean;
      freeOnly?: boolean;
      resolved?: AutoResolvedAssetMap;
    };
    return {
      configured: Boolean(data.configured),
      freeOnly: true,
      resolved: data.resolved || {},
    };
  } catch {
    return { configured: false, freeOnly: true, resolved: {} };
  }
}

const glbBufferCache = new Map<string, Promise<ArrayBuffer>>();
const MAX_CACHED_GLBS = 20;

export function fetchCachedAssetGlbBuffer(
  item: import('./assetLibraryLogic').FreeAssetItem
): Promise<ArrayBuffer> {
  const cacheKey = `${item.source}:${item.id}`;
  const existing = glbBufferCache.get(cacheKey);
  if (existing) {
    // refresh LRU position
    glbBufferCache.delete(cacheKey);
    glbBufferCache.set(cacheKey, existing);
    return existing;
  }

  if (glbBufferCache.size >= MAX_CACHED_GLBS) {
    const oldestKey = glbBufferCache.keys().next().value;
    if (oldestKey) glbBufferCache.delete(oldestKey);
  }

  const pending = fetchFreeAssetGlbBuffer(item).catch((err) => {
    glbBufferCache.delete(cacheKey);
    throw err;
  });
  glbBufferCache.set(cacheKey, pending);
  return pending;
}

export type { BrainstormResult };
