import {
  formatApiErrorMessage,
  loadStoredCustomInstructions,
  normalizeCustomInstructions,
} from './nexoraLogic';
import type {
  AiProviderId,
  AppLanguage,
  BookCoverTheme,
  BookFormatMode,
  BookGenre,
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
  GeneratedBookProject,
  HomeworkMode,
  HomeworkSubject,
  ImageGenerationMode,
  MusicBlueprint,
  MusicGenre,
  MusicMood,
  PaperbackPaperType,
  PaperbackTrimSize,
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
  VideoDirectSource,
  VideoFormatType,
  VideoResolution,
  VideoScene,
  VideoStoryboard,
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

function withCustomInstructions<T extends Record<string, unknown>>(
  payload: T
): T & { customInstructions?: string } {
  const customInstructions = normalizeCustomInstructions(loadStoredCustomInstructions());
  return customInstructions ? { ...payload, customInstructions } : payload;
}

export async function streamChatCompletion(
  messages: ChatMessage[],
  systemInstruction: string,
  onChunk: (fullText: string) => void,
  signal?: AbortSignal,
  provider: AiProviderId = 'gemini',
  modelId = 'gemini-4-hydrogen',
  skipCreditCheck = false
): Promise<string> {
  const receipt = skipCreditCheck ? null : await consumeToolCreditsAndGetReceipt('chat');
  const customInstructions = normalizeCustomInstructions(loadStoredCustomInstructions());
  let accumulated = '';
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
      provider,
      modelId,
      systemInstruction,
      ...(customInstructions ? { customInstructions } : {}),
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

    if (!accumulated.trim()) {
      throw new Error('AI model returned an empty response. Please try again.');
    }

    return accumulated;
  } catch (err) {
    if (receipt && !accumulated && (err as Error)?.name !== 'AbortError') {
      await refundConsumeReceipt(receipt);
    }
    throw err;
  }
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
  return withCreditRefund('homework', async () => {
    const res = await postJson<{ result: string }>('/api/homework', withCustomInstructions(params));
    return res.result;
  });
}

export async function runYoutubeSeo(params: {
  topic: string;
  category: YoutubeCategory;
  language: AppLanguage;
}): Promise<YoutubeSeoResult> {
  return withCreditRefund('youtube', () =>
    postJson<YoutubeSeoResult>('/api/youtube', withCustomInstructions(params))
  );
}

export async function runCodingAssistant(params: {
  language: CodingLanguage;
  mode: CodingMode;
  prompt: string;
  code?: string;
  outputLanguage: AppLanguage;
  modelId?: string;
  provider?: AiProviderId;
}): Promise<string> {
  return withCreditRefund(
    'coding',
    async () => {
      const res = await postJson<{ result: string }>('/api/coding', withCustomInstructions(params));
      return res.result;
    },
    { mode: params.mode }
  );
}

export async function runUtilityTool<T = { result: string }>(
  tool: 'story' | 'translator' | 'summarizer' | 'brainstorming' | 'voice',
  payload: Record<string, string>
): Promise<T> {
  return withCreditRefund(tool, () =>
    postJson<T>('/api/utility', withCustomInstructions({ tool, payload }))
  );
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
  return withCreditRefund('image', () => postJson('/api/image', params));
}

export async function generateAiImagePro(params: {
  prompt: string;
  style: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3';
  negativePrompt?: string;
  enhancePrompt?: boolean;
  seed?: number;
  referenceImage?: {
    name: string;
    mimeType: string;
    dataBase64: string;
  };
}): Promise<{
  title: string;
  imageUrl: string;
  svgMarkup?: string;
  refinedPrompt: string;
  model: string;
  providerLabel: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3';
  seed: number;
  palette: string[];
  artDirectionNotes: string;
}> {
  return withCreditRefund('image_pro', () =>
    postJson('/api/image-pro', withCustomInstructions(params))
  );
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
  signal?: AbortSignal,
  options?: { skipCreditCharge?: boolean }
): Promise<{
  title: string;
  videoType?: VideoFormatType;
  scenes: VideoScene[];
}> {
  if (options?.skipCreditCharge) {
    return postJson('/api/video/storyboard', withCustomInstructions(params), signal);
  }
  return withCreditRefund(
    'video',
    () => postJson('/api/video/storyboard', withCustomInstructions(params), signal),
    {
      durationSeconds: params.durationSeconds,
    }
  );
}

export async function generateVeoVideo(
  params: {
    prompt: string;
    durationSeconds: number;
    aspectRatio: VideoAspectRatio;
    resolution: VideoResolution;
    style?: VideoVisualStyle;
    cameraOverride?: VideoCameraOverride;
    filmGrade?: string;
    language?: AppLanguage;
    videoSource?: VideoDirectSource;
    previousInteractionId?: string;
    previousStoryboard?: VideoStoryboard | null;
    referenceImages?: Array<{ mimeType: string; dataBase64: string }>;
  },
  signal?: AbortSignal,
  options?: { skipCreditCharge?: boolean }
): Promise<{
  mode?: 'mp4' | 'storyboard';
  provider?: string;
  videoBase64?: string;
  videoUrl?: string;
  mimeType: string;
  model: string;
  durationSeconds: number;
  aspectRatio: string;
  resolution: string;
  interactionId?: string | null;
  storyboard?: VideoStoryboard;
}> {
  if (options?.skipCreditCharge) {
    return postJson('/api/video/veo', withCustomInstructions(params), signal);
  }
  return withCreditRefund(
    'video',
    () => postJson('/api/video/veo', withCustomInstructions(params), signal),
    {
      durationSeconds: params.durationSeconds,
    }
  );
}

export async function generateLumaVideo(
  params: {
    prompt: string;
    durationSeconds: number;
    aspectRatio: VideoAspectRatio;
    resolution: VideoResolution;
    style?: VideoVisualStyle;
    cameraOverride?: VideoCameraOverride;
    filmGrade?: string;
    model?: 'ray-2' | 'ray-flash-2';
    previousGenerationId?: string;
    startImageUrl?: string;
  },
  signal?: AbortSignal,
  options?: { skipCreditCharge?: boolean }
): Promise<{
  videoUrl: string;
  videoBase64?: string;
  mimeType: string;
  model: string;
  durationSeconds: number;
  aspectRatio: string;
  resolution: string;
  generationId?: string | null;
}> {
  if (options?.skipCreditCharge) {
    return postJson('/api/video/luma', params, signal);
  }
  return withCreditRefund('video', () => postJson('/api/video/luma', params, signal), {
    durationSeconds: params.durationSeconds,
  });
}

export async function fetchLumaStatus(): Promise<{
  configured: boolean;
  envVar: string;
  alternateEnvVar: string;
  videoModels: string[];
  imageModels: string[];
  connectedTools: string[];
}> {
  const response = await fetch('/api/luma/status');
  if (!response.ok) {
    return {
      configured: false,
      envVar: 'LUMAAI_API_KEY',
      alternateEnvVar: 'LUMA_API_KEY',
      videoModels: ['ray-2', 'ray-flash-2'],
      imageModels: ['photon-1', 'photon-flash-1'],
      connectedTools: [],
    };
  }
  return response.json();
}

export async function generateLumaImage(
  params: {
    prompt: string;
    aspectRatio?: string;
    model?: 'photon-1' | 'photon-flash-1';
    imageRefUrl?: string;
    imageRefWeight?: number;
  },
  signal?: AbortSignal
): Promise<{
  imageUrl: string;
  model: string;
  aspectRatio: string;
  generationId: string;
  providerLabel: string;
}> {
  return postJson('/api/luma/image', params, signal);
}

export const DEFAULT_HF_VIDEO_SPACE = 'Lightricks/LTX-2.5';

export const HF_VIDEO_SPACE_PRESETS = [
  { id: 'Lightricks/LTX-2.5', label: 'LTX-2.5 (Default)' },
  { id: 'Lightricks/ltx-video-distilled', label: 'LTX-Video Distilled (Fast)' },
  { id: 'Wan-AI/Wan2.2-T2V-A14B', label: 'Wan 2.2 T2V (Open-Source)' },
] as const;

export async function fetchHfVideoStatus(): Promise<{
  hfTokenConfigured: boolean;
  defaultSpace: string;
  presets: Array<{ id: string; label: string }>;
}> {
  const response = await fetch('/api/video/hf-gradio/status');
  if (!response.ok) {
    return {
      hfTokenConfigured: false,
      defaultSpace: DEFAULT_HF_VIDEO_SPACE,
      presets: [...HF_VIDEO_SPACE_PRESETS],
    };
  }
  return response.json();
}

export async function generateRealVideo(
  params: {
    prompt: string;
    spaceUrl?: string;
    aspectRatio?: string;
    resolution?: string;
    durationSeconds?: number;
    enhancePrompt?: boolean;
  },
  signal?: AbortSignal,
  onStatus?: (stage: string, percent: number) => void
): Promise<{
  videoUrl: string;
  videoBase64?: string;
  mimeType: string;
  space: string;
  durationSeconds: number;
  aspectRatio: string;
  resolution: string;
  model: string;
}> {
  onStatus?.('Connecting to GPU...', 18);
  const timer1 = window.setTimeout(() => onStatus?.('Queued on Hugging Face GPU...', 42), 2500);
  const timer2 = window.setTimeout(() => onStatus?.('Rendering Video...', 68), 8000);
  const timer3 = window.setTimeout(() => onStatus?.('Finalizing MP4...', 86), 24000);
  try {
    const result = await postJson<{
      videoUrl: string;
      videoBase64?: string;
      mimeType: string;
      space: string;
      durationSeconds: number;
      aspectRatio: string;
      resolution: string;
      model: string;
    }>(
      '/api/video/hf-gradio',
      {
        prompt: params.prompt,
        spaceUrl: params.spaceUrl || DEFAULT_HF_VIDEO_SPACE,
        aspectRatio: params.aspectRatio || '16:9',
        resolution: params.resolution || '720p',
        durationSeconds: params.durationSeconds || 5,
        enhancePrompt: params.enhancePrompt !== false,
      },
      signal
    );
    onStatus?.('MP4 ready!', 100);
    return result;
  } finally {
    window.clearTimeout(timer1);
    window.clearTimeout(timer2);
    window.clearTimeout(timer3);
  }
}

export async function generateVideoSceneImages(
  params: {
    aspectRatio: VideoAspectRatio;
    style: VideoVisualStyle;
    videoType: VideoFormatType;
    scenes: Array<{ id: string; title: string; prompt: string }>;
  },
  signal?: AbortSignal,
  onProgress?: (done: number, total: number, detail: string) => void
): Promise<{
  images: Array<{ id: string; imageUrl: string; model: string }>;
  model: string;
}> {
  const total = params.scenes.length;
  onProgress?.(0, total, `Generating ${total} AI scene frames (Gemini Flash Image / Flux)...`);
  const payload = await postJson<{
    images: Array<{
      id: string;
      imageUrl: string;
      model: string;
    }>;
    model: string;
  }>('/api/video/scene-images', params, signal);

  const items = Array.isArray(payload.images) ? payload.images : [];
  onProgress?.(
    items.length,
    total,
    `AI scene visuals ready (${payload.model || items[0]?.model || 'gemini-2.5-flash-image'})`
  );

  return {
    images: items,
    model: payload.model || items[0]?.model || 'gemini-2.5-flash-image',
  };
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
  signal?: AbortSignal,
  options?: { skipCreditCharge?: boolean }
): Promise<{ audioBase64: string; mimeType: string; provider?: TtsProvider }> {
  if (options?.skipCreditCharge) {
    return postJson('/api/tts', params, signal);
  }
  return withCreditRefund('tts', () => postJson('/api/tts', params, signal));
}

export async function generateMusicTrack(params: {
  prompt: string;
  genre?: MusicGenre | 'Auto';
  mood?: MusicMood | 'Auto';
  bpm?: number | 'Auto';
  musicalKey?: string | 'Auto';
  durationSeconds?: number;
  instrumentalOnly?: boolean;
  language?: AppLanguage;
}): Promise<{ blueprint: MusicBlueprint }> {
  return withCreditRefund('music', () =>
    postJson('/api/music', withCustomInstructions(params))
  );
}

export async function generateKindleBook(params: {
  prompt: string;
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
}): Promise<{ book: GeneratedBookProject }> {
  return withCreditRefund('ebook', () =>
    postJson('/api/ebook', withCustomInstructions(params))
  );
}

export async function generateEbookCoverArt(params: {
  prompt: string;
  title: string;
  theme: BookCoverTheme;
  seed?: number;
}): Promise<{ coverArtUrl: string; providerLabel: string }> {
  return postJson('/api/ebook/cover', params);
}

export async function transcribeAudio(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<{ text: string }> {
  return withCreditRefund('voice', () => postJson('/api/transcribe', params));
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
    modelId?: string;
    provider?: AiProviderId;
  },
  signal?: AbortSignal
): Promise<Partial<UniversalProjectState>> {
  return postJson('/api/game-director', withCustomInstructions(params), signal);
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
    previousState?: UniversalProjectState | null;
    previousHtml?: string;
    previousFiles?: StudioScriptFile[];
    modelId?: string;
    provider?: AiProviderId;
  },
  signal?: AbortSignal
): Promise<StudioBuildResult> {
  return postJson('/api/game', withCustomInstructions(params), signal);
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
    previousState?: UniversalProjectState | null;
    previousHtml?: string;
    previousFiles?: StudioScriptFile[];
    modelId?: string;
    provider?: AiProviderId;
  },
  onChunk: (partialCode: string) => void,
  signal?: AbortSignal
): Promise<StudioBuildResult> {
  const response = await fetch('/api/game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(withCustomInstructions({ ...params, stream: true })),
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

const GUEST_UID_STORAGE_KEY = 'nexora_guest_uid_v1';

export function getOrCreateGuestUid(): string {
  try {
    const existing = localStorage.getItem(GUEST_UID_STORAGE_KEY);
    if (existing && /^guest_[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const created = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(GUEST_UID_STORAGE_KEY, created);
    return created;
  } catch {
    return 'guest_nexora_browser';
  }
}

export interface ClientAccountSessionState {
  uid: string;
  email: string;
  displayName: string;
  creditTenths: number;
  isUnlimited?: boolean;
  isBanned: boolean;
  banMessage: string;
  banUntil: number | null;
}

type AccountSyncListener = (account: import('../types/nexora').AccountCreditRecord) => void;
type BuyCreditsTriggerListener = (reason?: string) => void;

const accountListeners = new Set<AccountSyncListener>();
const buyCreditsListeners = new Set<BuyCreditsTriggerListener>();

let activeClientIdentity: {
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
} = {
  uid: typeof window !== 'undefined' ? getOrCreateGuestUid() : 'guest_nexora_browser',
};
let latestActiveAccountRecord: import('../types/nexora').AccountCreditRecord | null = null;

export function setActiveAccountIdentity(identity: {
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
}): void {
  activeClientIdentity = identity;
}

export function getActiveAccountUid(): string {
  return activeClientIdentity.uid || getOrCreateGuestUid();
}

export function getLatestActiveAccountRecord(): import('../types/nexora').AccountCreditRecord | null {
  return latestActiveAccountRecord;
}

export function subscribeAccountUpdates(listener: AccountSyncListener): () => void {
  accountListeners.add(listener);
  return () => {
    accountListeners.delete(listener);
  };
}

export function emitAccountUpdate(account: import('../types/nexora').AccountCreditRecord): void {
  latestActiveAccountRecord = account;
  accountListeners.forEach((fn) => fn(account));
}

export function subscribeBuyCreditsTrigger(listener: BuyCreditsTriggerListener): () => void {
  buyCreditsListeners.add(listener);
  return () => {
    buyCreditsListeners.delete(listener);
  };
}

export function openBuyCreditsPrompt(reason?: string): void {
  buyCreditsListeners.forEach((fn) => fn(reason));
}

const LEDGER_TOKENS_STORAGE_KEY = 'nexora_ledger_tokens_v1';
const LOCAL_AUTH_SESSION_KEY = 'nexora_local_auth_user_v1';

export interface NexoraLocalUser {
  uid: string;
  email: string;
  displayName: string;
}

export function loadSavedNexoraLocalUser(): NexoraLocalUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NexoraLocalUser>;
    if (parsed.uid && parsed.email) {
      return {
        uid: parsed.uid,
        email: parsed.email,
        displayName: parsed.displayName || parsed.email.split('@')[0] || 'Creator',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveNexoraLocalUser(user: NexoraLocalUser | null): void {
  try {
    if (user) {
      localStorage.setItem(LOCAL_AUTH_SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(LOCAL_AUTH_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function getStoredLedgerToken(uid: string): string | undefined {
  try {
    const raw = localStorage.getItem(LEDGER_TOKENS_STORAGE_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[uid] === 'string' ? map[uid] : undefined;
  } catch {
    return undefined;
  }
}

function saveLedgerToken(uid: string, token: string | undefined): void {
  if (!uid || !token) return;
  try {
    const raw = localStorage.getItem(LEDGER_TOKENS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[uid] = token;
    localStorage.setItem(LEDGER_TOKENS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export async function registerNexoraLocalAccount(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{
  user: NexoraLocalUser;
  account: import('../types/nexora').AccountCreditRecord;
}> {
  const data = await postJson<{
    ok: boolean;
    user: NexoraLocalUser;
    account: import('../types/nexora').AccountCreditRecord;
    ledgerToken?: string;
  }>('/api/auth/register', {
    ...params,
    guestUidToMerge: getOrCreateGuestUid(),
  });
  saveNexoraLocalUser(data.user);
  setActiveAccountIdentity(data.user);
  saveLedgerToken(data.account.uid, data.ledgerToken);
  emitAccountUpdate(data.account);
  return { user: data.user, account: data.account };
}

export async function loginNexoraLocalAccount(params: {
  email: string;
  password: string;
}): Promise<{
  user: NexoraLocalUser;
  account: import('../types/nexora').AccountCreditRecord;
}> {
  const data = await postJson<{
    ok: boolean;
    user: NexoraLocalUser;
    account: import('../types/nexora').AccountCreditRecord;
    ledgerToken?: string;
  }>('/api/auth/login', {
    ...params,
    guestUidToMerge: getOrCreateGuestUid(),
  });
  saveNexoraLocalUser(data.user);
  setActiveAccountIdentity(data.user);
  saveLedgerToken(data.account.uid, data.ledgerToken);
  emitAccountUpdate(data.account);
  return { user: data.user, account: data.account };
}

export async function syncAccountWithServer(params: {
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  idToken?: string;
  guestUidToMerge?: string;
}): Promise<{
  account: import('../types/nexora').AccountCreditRecord;
  isBanned: boolean;
  banMessage: string;
  paymentRequests: import('../types/nexora').PaymentRequestRecord[];
}> {
  const ledgerToken = getStoredLedgerToken(params.uid);
  const data = await postJson<{
    account: import('../types/nexora').AccountCreditRecord;
    ledgerToken?: string;
    isBanned: boolean;
    banMessage: string;
    paymentRequests: import('../types/nexora').PaymentRequestRecord[];
  }>('/api/account/sync', { ...params, ledgerToken });
  if (data.account) {
    saveLedgerToken(data.account.uid, data.ledgerToken);
    emitAccountUpdate(data.account);
  }
  return data;
}

export async function fetchAccountStatusFromServer(uid: string): Promise<{
  account: import('../types/nexora').AccountCreditRecord;
  isBanned: boolean;
  banMessage: string;
  paymentRequests: import('../types/nexora').PaymentRequestRecord[];
}> {
  const ledgerToken = getStoredLedgerToken(uid);
  const resp = await fetch(`/api/account/status?uid=${encodeURIComponent(uid)}`, {
    headers: ledgerToken ? { 'x-nexora-ledger': ledgerToken } : undefined,
  });
  const rawText = await resp.text().catch(() => '');
  let parsed: Record<string, unknown> = {};
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }
  if (!resp.ok) {
    const errMsg =
      (typeof parsed.error === 'string' && parsed.error) ||
      (typeof parsed.message === 'string' && parsed.message) ||
      rawText;
    throw new Error(formatApiErrorMessage(resp.status, errMsg || 'Could not load account credit balance.'));
  }
  const data = parsed as {
    account: import('../types/nexora').AccountCreditRecord;
    ledgerToken?: string;
    isBanned: boolean;
    banMessage: string;
    paymentRequests: import('../types/nexora').PaymentRequestRecord[];
  };
  if (data.account) {
    saveLedgerToken(data.account.uid, data.ledgerToken);
    emitAccountUpdate(data.account);
  }
  return data;
}

export async function refundConsumeReceipt(receipt: string | null | undefined): Promise<void> {
  if (!receipt) return;
  try {
    const uid = getActiveAccountUid();
    const resp = await fetch('/api/credits/refund', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receipt, ledgerToken: getStoredLedgerToken(uid) }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      account?: import('../types/nexora').AccountCreditRecord;
      ledgerToken?: string;
    };
    if (data.account) {
      saveLedgerToken(data.account.uid, data.ledgerToken);
      emitAccountUpdate(data.account);
    }
  } catch {
    // ignore best-effort refund errors
  }
}

export async function consumeToolCreditsAndGetReceipt(
  tool: import('../types/nexora').ToolId,
  options?: { engine?: GameTargetEngine | 'auto'; durationSeconds?: number; mode?: string }
): Promise<string | null> {
  const uid = getActiveAccountUid();
  const response = await fetch('/api/credits/consume', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uid,
      tool,
      engine: options?.engine,
      durationSeconds: options?.durationSeconds,
      mode: options?.mode,
      email: activeClientIdentity.email,
      displayName: activeClientIdentity.displayName,
      ledgerToken: getStoredLedgerToken(uid),
    }),
  });

  const rawText = await response.text().catch(() => '');
  let data: {
    ok?: boolean;
    error?: string;
    insufficientCredits?: boolean;
    isBanned?: boolean;
    consumeReceipt?: string;
    ledgerToken?: string;
    account?: import('../types/nexora').AccountCreditRecord;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }

  if (data.account) {
    saveLedgerToken(data.account.uid, data.ledgerToken);
    emitAccountUpdate(data.account);
  }

  if (!response.ok) {
    const errMsg =
      data.error ||
      (response.status === 402
        ? 'Insufficient credits. Buy 10 credits for ₹2 to continue.'
        : response.status === 403 && data.isBanned
          ? 'Account access restricted.'
          : formatApiErrorMessage(response.status, rawText));
    if (response.status === 402 || data.insufficientCredits) {
      openBuyCreditsPrompt(errMsg);
    }
    throw new Error(errMsg);
  }

  return data.consumeReceipt || null;
}

export async function withCreditRefund<T>(
  tool: import('../types/nexora').ToolId,
  runner: () => Promise<T>,
  options?: { engine?: GameTargetEngine | 'auto'; durationSeconds?: number; mode?: string }
): Promise<T> {
  const receipt = await consumeToolCreditsAndGetReceipt(tool, options);
  try {
    return await runner();
  } catch (err) {
    if ((err as Error)?.name !== 'AbortError') {
      await refundConsumeReceipt(receipt);
    }
    throw err;
  }
}

/**
 * Deducts tool credits on the server before invoking AI generation.
 * Throws a user-friendly error if banned or out of credits (and automatically opens Buy Credits UI).
 */
export async function consumeToolCredits(
  tool: import('../types/nexora').ToolId,
  options?: { engine?: GameTargetEngine | 'auto'; durationSeconds?: number; mode?: string }
): Promise<import('../types/nexora').AccountCreditRecord | null> {
  const uid = getActiveAccountUid();
  const response = await fetch('/api/credits/consume', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uid,
      tool,
      engine: options?.engine,
      durationSeconds: options?.durationSeconds,
      mode: options?.mode,
      email: activeClientIdentity.email,
      displayName: activeClientIdentity.displayName,
      ledgerToken: getStoredLedgerToken(uid),
    }),
  });

  const rawText = await response.text().catch(() => '');
  let data: {
    ok?: boolean;
    error?: string;
    insufficientCredits?: boolean;
    isBanned?: boolean;
    ledgerToken?: string;
    account?: import('../types/nexora').AccountCreditRecord;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }

  if (data.account) {
    saveLedgerToken(data.account.uid, data.ledgerToken);
    emitAccountUpdate(data.account);
  }

  if (!response.ok) {
    const errMsg =
      data.error ||
      (response.status === 402
        ? 'Insufficient credits. Buy 10 credits for ₹2 to continue.'
        : response.status === 403 && data.isBanned
          ? 'Account access restricted.'
          : formatApiErrorMessage(response.status, rawText));
    if (response.status === 402 || data.insufficientCredits) {
      openBuyCreditsPrompt(errMsg);
    }
    throw new Error(errMsg);
  }

  return data.account || null;
}

export async function submitPaymentConfirmation(params: {
  creditsAmount: number;
  amountInr?: number;
  confirmationId?: string;
}): Promise<{
  ok: boolean;
  request: import('../types/nexora').PaymentRequestRecord;
  message: string;
}> {
  const uid = getActiveAccountUid();
  return postJson('/api/payments/submit', {
    uid,
    email: activeClientIdentity.email,
    displayName: activeClientIdentity.displayName,
    creditsAmount: params.creditsAmount,
    confirmationId: params.confirmationId || '',
    ledgerToken: getStoredLedgerToken(uid),
  });
}

export async function adminLoginOnServer(params: {
  id: string;
  password: string;
}): Promise<{ ok: boolean; adminId: string; token: string }> {
  return postJson('/api/admin/login', params);
}

export async function adminLoginWithFirebaseOnServer(
  idToken: string
): Promise<{ ok: boolean; adminId: string; token: string }> {
  return postJson('/api/admin/login-firebase', { idToken });
}

export async function fetchAdminOverview(token: string): Promise<{
  users: import('../types/nexora').AccountCreditRecord[];
  paymentRequests: import('../types/nexora').PaymentRequestRecord[];
  stats: {
    totalUsers: number;
    pendingPayments: number;
    bannedUsers: number;
    totalCreditsInSystem: number;
  };
}> {
  const resp = await fetch('/api/admin/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const rawText = await resp.text().catch(() => '');
  let data: {
    error?: string;
    message?: string;
    users?: import('../types/nexora').AccountCreditRecord[];
    paymentRequests?: import('../types/nexora').PaymentRequestRecord[];
    stats?: {
      totalUsers: number;
      pendingPayments: number;
      bannedUsers: number;
      totalCreditsInSystem: number;
    };
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }
  if (!resp.ok) {
    const errMsg = data.error || data.message || rawText;
    throw new Error(
      errMsg
        ? formatApiErrorMessage(resp.status, errMsg)
        : 'Admin session expired. Please sign in again.'
    );
  }
  return {
    users: data.users || [],
    paymentRequests: data.paymentRequests || [],
    stats: data.stats || {
      totalUsers: 0,
      pendingPayments: 0,
      bannedUsers: 0,
      totalCreditsInSystem: 0,
    },
  };
}

export async function adminSyncCloudUsersOnServer(
  token: string,
  users: import('../types/nexora').AccountCreditRecord[]
): Promise<{ ok: boolean; mergedCount: number; totalUsers: number }> {
  if (!token || users.length === 0) {
    return { ok: true, mergedCount: 0, totalUsers: 0 };
  }
  const resp = await fetch('/api/admin/sync-users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ users }),
  });
  if (!resp.ok) {
    return { ok: false, mergedCount: 0, totalUsers: 0 };
  }
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    mergedCount?: number;
    totalUsers?: number;
  };
  return {
    ok: Boolean(data.ok),
    mergedCount: Number(data.mergedCount || 0),
    totalUsers: Number(data.totalUsers || 0),
  };
}

export async function adminSendCreditsOnServer(
  token: string,
  params: {
    uid: string;
    credits: number;
    userSeed?: Partial<import('../types/nexora').AccountCreditRecord>;
  }
): Promise<{ ok: boolean; account: import('../types/nexora').AccountCreditRecord }> {
  const resp = await fetch('/api/admin/send-credits', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const rawText = await resp.text().catch(() => '');
  let data: {
    error?: string;
    message?: string;
    ok?: boolean;
    ledgerToken?: string;
    account?: import('../types/nexora').AccountCreditRecord;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }
  if (!resp.ok || !data.account) {
    throw new Error(formatApiErrorMessage(resp.status, data.error || data.message || rawText || 'Failed to send credits.'));
  }
  saveLedgerToken(data.account.uid, data.ledgerToken);
  if (data.account.uid === getActiveAccountUid()) {
    emitAccountUpdate(data.account);
  }
  return { ok: true, account: data.account };
}

export async function adminDeductCreditsOnServer(
  token: string,
  params: {
    uid: string;
    credits: number;
    userSeed?: Partial<import('../types/nexora').AccountCreditRecord>;
  }
): Promise<{
  ok: boolean;
  account: import('../types/nexora').AccountCreditRecord;
  deductedCredits: number;
}> {
  const resp = await fetch('/api/admin/deduct-credits', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const rawText = await resp.text().catch(() => '');
  let data: {
    error?: string;
    message?: string;
    ok?: boolean;
    ledgerToken?: string;
    deductedCredits?: number;
    account?: import('../types/nexora').AccountCreditRecord;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }
  if (!resp.ok || !data.account) {
    throw new Error(
      formatApiErrorMessage(resp.status, data.error || data.message || rawText || 'Failed to deduct credits.')
    );
  }
  saveLedgerToken(data.account.uid, data.ledgerToken);
  if (data.account.uid === getActiveAccountUid()) {
    emitAccountUpdate(data.account);
  }
  return {
    ok: true,
    account: data.account,
    deductedCredits:
      typeof data.deductedCredits === 'number' ? data.deductedCredits : params.credits,
  };
}

export async function adminResolvePaymentOnServer(
  token: string,
  paymentId: string,
  params: {
    action: 'approve' | 'reject';
    creditsOverride?: number;
    adminNote?: string;
    paymentSeed?: Partial<import('../types/nexora').PaymentRequestRecord>;
    userSeed?: Partial<import('../types/nexora').AccountCreditRecord>;
  }
): Promise<{
  ok: boolean;
  request: import('../types/nexora').PaymentRequestRecord;
  account: import('../types/nexora').AccountCreditRecord | null;
}> {
  const resp = await fetch(`/api/admin/payments/${encodeURIComponent(paymentId)}/resolve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const rawText = await resp.text().catch(() => '');
  let data: {
    error?: string;
    message?: string;
    ok?: boolean;
    ledgerToken?: string;
    request?: import('../types/nexora').PaymentRequestRecord;
    account?: import('../types/nexora').AccountCreditRecord | null;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }
  if (!resp.ok || !data.request) {
    throw new Error(formatApiErrorMessage(resp.status, data.error || data.message || rawText || 'Failed to resolve payment request.'));
  }
  if (data.account) {
    saveLedgerToken(data.account.uid, data.ledgerToken);
    if (data.account.uid === getActiveAccountUid()) {
      emitAccountUpdate(data.account);
    }
  }
  return { ok: true, request: data.request, account: data.account || null };
}

export async function adminSetUserBanOnServer(
  token: string,
  uid: string,
  params: {
    unban?: boolean;
    permanent?: boolean;
    banUntil?: number | null;
    reason?: string;
    userSeed?: Partial<import('../types/nexora').AccountCreditRecord>;
  }
): Promise<{
  ok: boolean;
  account: import('../types/nexora').AccountCreditRecord;
}> {
  const resp = await fetch(`/api/admin/users/${encodeURIComponent(uid)}/ban`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const rawText = await resp.text().catch(() => '');
  let data: {
    error?: string;
    message?: string;
    ok?: boolean;
    ledgerToken?: string;
    account?: import('../types/nexora').AccountCreditRecord;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }
  if (!resp.ok || !data.account) {
    throw new Error(formatApiErrorMessage(resp.status, data.error || data.message || rawText || 'Failed to update suspension status.'));
  }
  saveLedgerToken(data.account.uid, data.ledgerToken);
  if (data.account.uid === getActiveAccountUid()) {
    emitAccountUpdate(data.account);
  }
  return { ok: true, account: data.account };
}

export async function adminSetUnlimitedOnServer(
  token: string,
  uid: string,
  isUnlimited: boolean,
  userSeed?: Partial<import('../types/nexora').AccountCreditRecord>
): Promise<{
  ok: boolean;
  account: import('../types/nexora').AccountCreditRecord;
}> {
  const resp = await fetch(`/api/admin/users/${encodeURIComponent(uid)}/unlimited`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ isUnlimited, ...(userSeed ? { userSeed } : {}) }),
  });
  const rawText = await resp.text().catch(() => '');
  let data: {
    error?: string;
    message?: string;
    ok?: boolean;
    ledgerToken?: string;
    account?: import('../types/nexora').AccountCreditRecord;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = {};
  }
  if (!resp.ok || !data.account) {
    throw new Error(formatApiErrorMessage(resp.status, data.error || data.message || rawText || 'Failed to update unlimited status.'));
  }
  saveLedgerToken(data.account.uid, data.ledgerToken);
  if (data.account.uid === getActiveAccountUid()) {
    emitAccountUpdate(data.account);
  }
  return { ok: true, account: data.account };
}

