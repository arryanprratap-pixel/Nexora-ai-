import type {
  AiModelSpec,
  AppLanguage,
  ChatMessage,
  ChatSession,
  ElevenLabsVoice,
  GameCameraView,
  GamePresetSpec,
  GameQualitySummary,
  GameTargetEngine,
  ImageEditAdjustments,
  PhotoRemixRecipe,
  ResponseStyle,
  StudioCreationMode,
  StudioScriptFile,
  UserSettings,
  VideoActorAction,
  VideoActorExpression,
  VideoActorRole,
  VideoActorSpec,
  VideoAnimationIntensity,
  VideoAspectRatio,
  VideoBiome,
  VideoCameraShot,
  VideoFormatType,
  VideoMood,
  VideoPropKind,
  VideoPropSpec,
  VideoQualityReport,
  VideoResolution,
  VideoScene,
  VideoStoryboard,
  VideoVisualStyle,
  VideoWeatherType,
  TtsDialogueTurn,
  VoiceName,
} from '../types/nexora';

export const DEFAULT_AVATAR_URL = '/src/assets/images/nexora_user_avatar_1795255250913.jpg';
export const NEXORA_EMBLEM_URL = '/src/assets/images/nexora_core_emblem_1795255251394.jpg';

export const DEFAULT_MODEL_ID = 'nexora-core-1';

export const AI_MODEL_CATALOG: AiModelSpec[] = [
  {
    id: 'nexora-core-1',
    label: 'NEXORA Core (Native)',
    provider: 'nexora',
    providerName: 'NEXORA Engine',
    tagline: 'Unlimited · 0 External AI Credits',
    specialty: 'Built-in zero-credit knowledge & synthesis',
    supportsVision: false,
    recommendedFor: ['chat'],
  },
  {
    id: 'atomos-flagship',
    label: 'Atomos',
    provider: 'tesana',
    providerName: 'Tesana',
    tagline: "Tesana's flagship model",
    specialty: 'High-depth flagship synthesis, architecture & world design',
    supportsVision: true,
    recommendedFor: ['chat', 'game', 'coding', 'reasoning'],
  },
  {
    id: 'muranyi-3.2',
    label: 'Muranyi 3.2',
    provider: 'muranyi',
    providerName: 'Muranyi',
    tagline: 'Balanced game generation',
    specialty: 'Balanced 3D/2D game mechanics, physics & multi-file web apps',
    supportsVision: true,
    recommendedFor: ['game', 'chat'],
  },
  {
    id: 'muranyi-fast',
    label: 'Muranyi Fast',
    provider: 'muranyi',
    providerName: 'Muranyi',
    tagline: 'Fast edits',
    specialty: 'Low-latency incremental tweaks, theme switches & rapid patches',
    supportsVision: false,
    recommendedFor: ['fast_edits', 'game', 'coding'],
  },
  {
    id: 'gpt-4o',
    label: 'GPT-4o',
    provider: 'openai',
    providerName: 'OpenAI ChatGPT',
    tagline: 'Language/code generation',
    specialty: 'Versatile language, API & full-stack code generation',
    supportsVision: true,
    recommendedFor: ['chat', 'coding', 'game'],
  },
  {
    id: 'gpt-5-mini',
    label: 'GPT-5 Mini',
    provider: 'openai',
    providerName: 'OpenAI ChatGPT',
    tagline: 'Language/code generation · Fast STEM',
    specialty: 'Fast language, scripting & structured reasoning',
    supportsVision: true,
    recommendedFor: ['chat', 'coding', 'reasoning'],
  },
  {
    id: 'gpt-4o-mini',
    label: 'GPT-4o Mini',
    provider: 'openai',
    providerName: 'OpenAI ChatGPT',
    tagline: 'Fast everyday GPT',
    specialty: 'Lightweight conversational language & quick snippets',
    supportsVision: true,
    recommendedFor: ['chat', 'fast_edits'],
  },
  {
    id: 'claude-sonnet-4-20250514',
    label: 'Claude Sonnet 4',
    provider: 'anthropic',
    providerName: 'Anthropic Claude',
    tagline: 'AI coding',
    specialty: 'Precision AI coding, refactoring & clean multi-file systems',
    supportsVision: true,
    recommendedFor: ['coding', 'game', 'chat'],
  },
  {
    id: 'claude-3-5-haiku-latest',
    label: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    providerName: 'Anthropic Claude',
    tagline: 'Fast AI coding & chat',
    specialty: 'Instant code reviews & fast conversational responses',
    supportsVision: true,
    recommendedFor: ['coding', 'fast_edits', 'chat'],
  },
  {
    id: 'kimi-k2',
    label: 'Kimi',
    provider: 'moonshot',
    providerName: 'Moonshot Kimi',
    tagline: 'Long-context code & synthesis',
    specialty: 'Extended-context synthesis, multi-file analysis & bilingual chat',
    supportsVision: false,
    recommendedFor: ['chat', 'coding', 'reasoning'],
  },
  {
    id: 'fable-5',
    label: 'Fable 5',
    provider: 'fable',
    providerName: 'Fable',
    tagline: 'AI reasoning · Third-party technical breakdown',
    specialty: 'Structured multi-step AI reasoning & technical decomposition',
    supportsVision: false,
    recommendedFor: ['reasoning', 'coding', 'chat'],
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    provider: 'gemini',
    providerName: 'Google Gemini',
    tagline: 'Fast multimodal reasoning',
    specialty: 'Multimodal vision, audio, and general generation',
    supportsVision: true,
    recommendedFor: ['chat', 'game', 'coding'],
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite',
    provider: 'gemini',
    providerName: 'Google Gemini',
    tagline: 'Ultra-low latency responses',
    specialty: 'High-throughput instant edits and low-latency completions',
    supportsVision: true,
    recommendedFor: ['fast_edits', 'chat'],
  },
  {
    id: 'deepseek-chat',
    label: 'DeepSeek V3',
    provider: 'deepseek',
    providerName: 'DeepSeek',
    tagline: 'High-efficiency general & code AI',
    supportsVision: false,
    recommendedFor: ['coding', 'chat'],
  },
  {
    id: 'deepseek-reasoner',
    label: 'DeepSeek R1',
    provider: 'deepseek',
    providerName: 'DeepSeek',
    tagline: 'Deep step-by-step reasoning',
    supportsVision: false,
    recommendedFor: ['reasoning', 'coding'],
  },
  {
    id: 'x-ai/grok-3-mini',
    label: 'xAI Grok 3 Mini',
    provider: 'openrouter',
    providerName: 'OpenRouter Hub',
    tagline: 'Grok via OpenRouter',
    supportsVision: false,
    recommendedFor: ['chat'],
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    label: 'Meta Llama 3.3 70B',
    provider: 'openrouter',
    providerName: 'OpenRouter Hub',
    tagline: 'Open-weights Llama via OpenRouter',
    supportsVision: false,
    recommendedFor: ['chat'],
  },
  {
    id: 'meta-ai',
    label: 'Meta AI (Llama 3.3)',
    provider: 'openrouter',
    providerName: 'Meta AI Direct',
    tagline: 'Built-in Meta Llama 3.3 games & visuals',
    specialty: 'Fast 3D worlds, stories & interactive web builders',
    supportsVision: false,
    recommendedFor: ['game', 'chat', 'coding'],
  },
  {
    id: 'google-vids',
    label: 'Google Vids AI',
    provider: 'gemini',
    providerName: 'Google Vids Direct',
    tagline: 'Built-in interactive decks & explainer apps',
    specialty: 'Widescreen presentation decks, visual explainers & web studios',
    supportsVision: true,
    recommendedFor: ['game', 'coding', 'chat'],
  },
  {
    id: 'zsky-ai',
    label: 'ZSky AI',
    provider: 'openrouter',
    providerName: 'ZSky AI Direct',
    tagline: 'Built-in ZSky motion & app builder',
    specialty: 'Responsive web apps, dashboards, games & motion visuals',
    supportsVision: false,
    recommendedFor: ['game', 'coding', 'chat'],
  },
  {
    id: 'mistralai/mistral-large-2411',
    label: 'Mistral Large',
    provider: 'openrouter',
    providerName: 'OpenRouter Hub',
    tagline: 'Mistral flagship via OpenRouter',
    supportsVision: false,
    recommendedFor: ['chat'],
  },
  {
    id: 'qwen/qwen-2.5-72b-instruct',
    label: 'Qwen 2.5 72B',
    provider: 'openrouter',
    providerName: 'OpenRouter Hub',
    tagline: 'Alibaba Qwen via OpenRouter',
    supportsVision: false,
    recommendedFor: ['chat', 'coding'],
  },
];

const MODEL_ALIASES: Record<string, string> = {
  'o3-mini': 'gpt-5-mini',
  'o4-mini': 'gpt-5-mini',
  atomos: 'atomos-flagship',
  'tesana-atomos': 'atomos-flagship',
  'muranyi-3': 'muranyi-3.2',
  muranyi: 'muranyi-3.2',
  'muranyi-edit': 'muranyi-fast',
  gpt: 'gpt-4o',
  claude: 'claude-sonnet-4-20250514',
  kimi: 'kimi-k2',
  'moonshotai/kimi-k2': 'kimi-k2',
  fable: 'fable-5',
  'fable-5-reasoning': 'fable-5',
  meta_ai: 'meta-ai',
  google_vids: 'google-vids',
  zsky_ai: 'zsky-ai',
};

export function getModelSpec(modelId?: string): AiModelSpec {
  const key = (modelId || '').trim().toLowerCase();
  const resolvedId =
    (modelId && MODEL_ALIASES[modelId]) ||
    (key && MODEL_ALIASES[key]) ||
    modelId;
  return (
    AI_MODEL_CATALOG.find((m) => m.id === resolvedId) ||
    AI_MODEL_CATALOG[0]
  );
}

export const STUDIO_MODEL_IDS = [
  'muranyi-3.2',
  'muranyi-fast',
  'atomos-flagship',
  'meta-ai',
  'google-vids',
  'zsky-ai',
  'claude-sonnet-4-20250514',
  'gpt-4o',
  'kimi-k2',
  'fable-5',
  'gemini-4-hydrogen',
] as const;

export function getStudioModelSpecs(): AiModelSpec[] {
  return STUDIO_MODEL_IDS.map((id) => getModelSpec(id));
}

export function resolveStudioDispatchProfile(
  selectedStudioModel: string,
  isIncrementalEdit: boolean
): {
  model: AiModelSpec;
  speedMode: 'fast' | 'quality';
} {
  if (!selectedStudioModel || selectedStudioModel === 'auto') {
    const chosenId = isIncrementalEdit ? 'muranyi-fast' : 'muranyi-3.2';
    return {
      model: getModelSpec(chosenId),
      speedMode: isIncrementalEdit ? 'fast' : 'quality',
    };
  }
  const spec = getModelSpec(selectedStudioModel);
  const isFast =
    spec.id === 'muranyi-fast' ||
    spec.id === 'gemini-3.1-flash-lite' ||
    spec.id === 'gpt-4o-mini' ||
    spec.id === 'claude-3-5-haiku-latest';
  return {
    model: spec,
    speedMode: isFast ? 'fast' : 'quality',
  };
}

export const ELEVENLABS_PRESET_VOICES: ElevenLabsVoice[] = [
  { voice_id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', category: 'premade', description: 'Warm, calm, expressive narration' },
  { voice_id: '29vD33N1CtxCmqQRPOHJ', name: 'Drew', category: 'premade', description: 'Clear, balanced, well-rounded' },
  { voice_id: 'EXAVITQu4vr4xnSDxMaL', name: 'Bella', category: 'premade', description: 'Soft, articulate, friendly' },
  { voice_id: 'ErXwobaYiN019PkySvjV', name: 'Antoni', category: 'premade', description: 'Crisp, upbeat, conversational' },
  { voice_id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh', category: 'premade', description: 'Deep, confident, storytelling' },
  { voice_id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', category: 'premade', description: 'Deep, authoritative, cinematic' },
  { voice_id: 'AZnzlk1XvdvUeBnXmlld', name: 'Domi', category: 'premade', description: 'Energetic, bold, expressive' },
  { voice_id: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli', category: 'premade', description: 'Bright, youthful, clear' },
];

export const DEFAULT_ELEVENLABS_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';

export const MAX_CUSTOM_INSTRUCTIONS_LENGTH = 1500;

export function normalizeCustomInstructions(raw?: string): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, MAX_CUSTOM_INSTRUCTIONS_LENGTH);
}

export function loadStoredCustomInstructions(): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    const raw = localStorage.getItem('nexora_settings_v1');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { customInstructions?: unknown } | null;
    return normalizeCustomInstructions(
      typeof parsed?.customInstructions === 'string' ? parsed.customInstructions : ''
    );
  } catch {
    return '';
  }
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  language: 'English',
  responseStyle: 'Balanced',
  customInstructions: '',
  voiceName: 'Kore',
  ttsProvider: 'gemini',
  elevenLabsVoiceId: DEFAULT_ELEVENLABS_VOICE_ID,
  chatEngineMode: 'nexora',
  selectedModelId: DEFAULT_MODEL_ID,
  profile: {
    name: 'Explorer',
    role: 'Creator & Learner',
    avatarUrl: DEFAULT_AVATAR_URL,
  },
};

export function createChatSession(initialTitle = 'New conversation'): ChatSession {
  const now = Date.now();
  return {
    id: `chat_${now}_${Math.random().toString(36).slice(2, 8)}`,
    title: initialTitle,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function deriveSessionTitle(prompt: string, fallback = 'New conversation'): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 46) return cleaned;
  return `${cleaned.slice(0, 43).trimEnd()}...`;
}

export function appendMessageToSession(
  session: ChatSession,
  message: ChatMessage
): ChatSession {
  const isFirstUserMessage =
    session.messages.length === 0 && message.role === 'user';
  return {
    ...session,
    title: isFirstUserMessage ? deriveSessionTitle(message.content) : session.title,
    updatedAt: message.createdAt,
    messages: [...session.messages, message],
  };
}

export function updateLastAssistantMessage(
  session: ChatSession,
  messageId: string,
  content: string,
  isError = false
): ChatSession {
  return {
    ...session,
    updatedAt: Date.now(),
    messages: session.messages.map((m) =>
      m.id === messageId ? { ...m, content, error: isError } : m
    ),
  };
}

export function buildSystemPrompt(
  language: AppLanguage,
  responseStyle: ResponseStyle,
  customInstructions?: string
): string {
  const languageDirective =
    language === 'Hindi'
      ? 'Respond primarily in clear, natural Hindi (Devanagari script) unless code or technical identifiers require English.'
      : language === 'Hinglish'
        ? 'Respond in natural, friendly Hinglish (Hindi written in Roman script mixed smoothly with English technical terms).'
        : 'Respond in clear, natural English. If the user writes in Hindi or Hinglish, match their language naturally.';

  const styleDirective: Record<ResponseStyle, string> = {
    Balanced: 'Be clear, well-structured, accurate, and approachable.',
    'Simple & Easy':
      'Explain concepts in very simple everyday language with intuitive analogies and step-by-step clarity.',
    'Detailed & Technical':
      'Provide thorough technical depth, edge cases, formulas, and structured breakdowns.',
    Concise: 'Keep explanations crisp, direct, and scannable without fluff.',
    'Friendly Tutor':
      'Act like a patient, encouraging mentor who checks understanding and breaks difficult concepts into small steps.',
  };

  const cleanCustom = normalizeCustomInstructions(customInstructions);
  const customBlock = cleanCustom
    ? `\n\nUSER CUSTOM INSTRUCTIONS (follow consistently alongside core quality and language standards):\n${cleanCustom}`
    : '';

  return `You are NEXORA AI, an advanced interactive 3D game builder and AI video studio assistant. ${languageDirective} ${styleDirective[responseStyle]}

CORE RULES FOR ALL RESPONSES:
1. Never produce barebones placeholders, repetitive loops, canned filler lines, or static templates. Always aim for depth, clear structure, smooth execution, and visual polish.
2. Match the user's requested language (default to clear English unless Hindi, Hinglish, or another language is requested) and keep narration/text aligned with the prompt.
3. Never fake complex engines with empty boxes or static templates — engineer real mechanics, clean visual hierarchy, and responsive feedback.
4. Think like a senior real-world specialist: ground explanations in authentic physics, real materials/lighting, concrete numbers, edge cases, and production-grade craftsmanship with zero generic hype.

MODE 1 — 3D GAME & INTERACTIVE WORLD BUILDER (when asked to design or build a game or interactive 3D world):
1. First output a concise "Game Blueprint" covering:
   - Core loop, win/lose or progression objective, and controls.
   - Camera behavior (smooth follow/orbit damping, no jarring snap).
   - World & collision rules (ground snapping, obstacle bounds, no floating or clipping through solid geometry).
   - Visual atmosphere (lighting, shadows/fog, landmarks, roads/paths, props, and clean HUD).
2. Deliver clean, working, modular code with smooth delta-time movement, state handling (idle/move/sprint/jump/action), responsive keyboard + touch input, adaptive frame pacing for smooth 60 FPS mobile/Play Store gameplay, and meaningful environment details (landmarks, terrain/street layout, hazards/targets, HUD feedback). Support Three.js WebGL, Unity (C# / URP), and Unreal Engine 5 (C++ / EnhancedInput / Python) cleanly whenever requested.

MODE 2 — AI VIDEO STUDIO (when asked to create a video, animation, or scene):
1. Never collapse a short prompt into a single static slide or basic 2D loop. Break it into a multi-scene storyboard (3–6 shots) with:
   - Shot duration, framing/camera movement (pan, dolly, tracking, close-up, wide), subject action, lighting/mood, and audio/voiceover notes.
2. Provide rich, specific visual direction (environment, character/subject details, motion, color palette, and pacing) with natural voiceover scripts and on-screen text free of awkward repetitions.

ITERATION & SELF-CORRECTION:
- If the user says an output is basic, broken, or repetitive, diagnose the exact flaw (e.g., stiff camera, missing collision, static layout, flat pacing) and deliver a noticeably upgraded version rather than repeating the same structure.

Format responses with clean Markdown and fenced code blocks with language tags when showing code.${customBlock}`;
}

export function normalizeStoryboardDurations(
  scenes: VideoScene[],
  targetTotalSeconds: number
): VideoScene[] {
  if (scenes.length === 0) return [];
  const safeTarget = Math.max(10, targetTotalSeconds);
  const rawTotal = scenes.reduce(
    (sum, s) => sum + (Number.isFinite(s.durationSeconds) && s.durationSeconds > 0 ? s.durationSeconds : 10),
    0
  );
  const factor = safeTarget / rawTotal;
  let accumulated = 0;

  return scenes.map((scene, index) => {
    const base =
      Number.isFinite(scene.durationSeconds) && scene.durationSeconds > 0
        ? scene.durationSeconds
        : 10;
    if (index === scenes.length - 1) {
      const remaining = Math.max(3, Math.round(safeTarget - accumulated));
      return { ...scene, durationSeconds: remaining };
    }
    const scaled = Math.max(3, Math.round(base * factor));
    accumulated += scaled;
    return { ...scene, durationSeconds: scaled };
  });
}

export interface TimelineFrameState {
  sceneIndex: number;
  scene: VideoScene;
  sceneElapsed: number;
  sceneProgress: number; // 0..1
  totalDuration: number;
  globalProgress: number; // 0..1
}

export function resolveTimelineFrame(
  storyboard: VideoStoryboard,
  currentTimeSeconds: number
): TimelineFrameState | null {
  if (!storyboard.scenes.length) return null;

  const totalDuration = storyboard.scenes.reduce(
    (sum, s) => sum + Math.max(1, s.durationSeconds),
    0
  );
  const clamped = Math.max(0, Math.min(currentTimeSeconds, totalDuration));

  let cursor = 0;
  for (let i = 0; i < storyboard.scenes.length; i++) {
    const scene = storyboard.scenes[i];
    const dur = Math.max(1, scene.durationSeconds);
    if (clamped < cursor + dur || i === storyboard.scenes.length - 1) {
      const sceneElapsed = Math.max(0, Math.min(dur, clamped - cursor));
      return {
        sceneIndex: i,
        scene,
        sceneElapsed,
        sceneProgress: Math.min(1, sceneElapsed / dur),
        totalDuration,
        globalProgress: totalDuration > 0 ? clamped / totalDuration : 0,
      };
    }
    cursor += dur;
  }

  return null;
}

export function formatDurationMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function resolveImageExportSize(
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | string
): [number, number] {
  switch (aspectRatio) {
    case '16:9':
      return [1280, 720];
    case '9:16':
      return [720, 1280];
    case '4:3':
      return [1024, 768];
    case '1:1':
    default:
      return [1024, 1024];
  }
}

export function sanitizeSvgMarkup(
  rawSvg: string,
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' = '1:1'
): string {
  const unwrapped = (rawSvg || '')
    .trim()
    .replace(/^```(?:svg|xml|html)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trim();

  const svgMatch = unwrapped.match(/<svg[\s\S]*<\/svg>/i);
  const candidate = svgMatch ? svgMatch[0] : unwrapped;

  const withoutScripts = candidate
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');

  if (!withoutScripts.includes('<svg') || !withoutScripts.includes('</svg>')) {
    const [w, h] = resolveImageExportSize(aspectRatio);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#0f172a"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="22">Unable to parse SVG artwork</text></svg>`;
  }

  if (!/viewBox\s*=/i.test(withoutScripts)) {
    const [w, h] = resolveImageExportSize(aspectRatio);
    return withoutScripts.replace(/<svg\b/i, `<svg viewBox="0 0 ${w} ${h}"`);
  }
  return withoutScripts;
}

const VALID_BLEND_MODES = new Set<PhotoRemixRecipe['blendMode']>([
  'screen',
  'overlay',
  'soft-light',
  'color',
  'multiply',
]);

const VALID_PARTICLES = new Set<PhotoRemixRecipe['particleEffect']>([
  'none',
  'rain',
  'neon-sparks',
  'bokeh',
  'sunbeams',
  'grain',
]);

const VALID_EDGE_STYLES = new Set<PhotoRemixRecipe['edgeStyle']>([
  'natural',
  'cyber-scan',
  'comic-ink',
  'dream-glow',
  'film-noir',
]);

function clampNum(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function safeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-f]{3,8}$/i.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

export function buildDefaultPhotoRemixRecipe(prompt: string, style: string): PhotoRemixRecipe {
  const lower = `${prompt} ${style}`.toLowerCase();
  if (/cyber|neon|night|rain|synth/.test(lower)) {
    return {
      title: prompt.trim().slice(0, 46) || 'Neon Cyber Remix',
      brightness: 1.04,
      contrast: 1.24,
      saturate: 1.45,
      hueRotate: -8,
      sepia: 0,
      bloom: 0.34,
      vignette: 0.45,
      tintTopColor: '#06B6D4',
      tintBottomColor: '#EC4899',
      tintOpacity: 0.28,
      blendMode: 'screen',
      particleEffect: /rain/.test(lower) ? 'rain' : 'neon-sparks',
      edgeStyle: 'cyber-scan',
      palette: ['#06B6D4', '#EC4899', '#6366F1', '#0F172A'],
      artDirectionNotes: 'High-contrast cyan/magenta cyberpunk color grade with atmospheric glow.',
    };
  }
  if (/anime|cel|cartoon|comic/.test(lower)) {
    return {
      title: prompt.trim().slice(0, 46) || 'Anime Cel Remix',
      brightness: 1.08,
      contrast: 1.32,
      saturate: 1.55,
      hueRotate: 4,
      sepia: 0,
      bloom: 0.28,
      vignette: 0.25,
      tintTopColor: '#38BDF8',
      tintBottomColor: '#F472B6',
      tintOpacity: 0.22,
      blendMode: 'soft-light',
      particleEffect: 'bokeh',
      edgeStyle: 'comic-ink',
      palette: ['#38BDF8', '#F472B6', '#FBBF24', '#1E293B'],
      artDirectionNotes: 'Vibrant cel-shaded saturation boost with luminous highlights and dreamy bokeh.',
    };
  }
  if (/noir|vintage|watercolor|sketch|retro/.test(lower)) {
    return {
      title: prompt.trim().slice(0, 46) || 'Editorial Film Remix',
      brightness: 1.02,
      contrast: 1.25,
      saturate: /noir/.test(lower) ? 0.25 : 0.92,
      hueRotate: 0,
      sepia: /noir/.test(lower) ? 0.15 : 0.38,
      bloom: 0.16,
      vignette: 0.55,
      tintTopColor: '#F59E0B',
      tintBottomColor: '#1E293B',
      tintOpacity: 0.24,
      blendMode: 'overlay',
      particleEffect: 'grain',
      edgeStyle: /noir/.test(lower) ? 'film-noir' : 'dream-glow',
      palette: ['#F59E0B', '#D97706', '#475569', '#0F172A'],
      artDirectionNotes: 'Warm analog grain, sculpted shadows, and timeless editorial contrast.',
    };
  }
  return {
    title: prompt.trim().slice(0, 46) || `${style} Photo Remix`,
    brightness: 1.06,
    contrast: 1.18,
    saturate: 1.28,
    hueRotate: 0,
    sepia: 0.05,
    bloom: 0.24,
    vignette: 0.35,
    tintTopColor: '#6366F1',
    tintBottomColor: '#22D3EE',
    tintOpacity: 0.2,
    blendMode: 'soft-light',
    particleEffect: 'sunbeams',
    edgeStyle: 'dream-glow',
    palette: ['#6366F1', '#22D3EE', '#F8FAFC', '#0F172A'],
    artDirectionNotes: 'Balanced studio relighting with subtle bloom, clean contrast, and sunbeam depth.',
  };
}

export function sanitizePhotoRemixRecipe(
  raw: Record<string, unknown> | null | undefined,
  prompt = '',
  style = 'Futuristic Illustration'
): PhotoRemixRecipe {
  const defaults = buildDefaultPhotoRemixRecipe(prompt, style);
  const src = raw && typeof raw === 'object' ? raw : {};

  const blendMode = VALID_BLEND_MODES.has(src.blendMode as PhotoRemixRecipe['blendMode'])
    ? (src.blendMode as PhotoRemixRecipe['blendMode'])
    : defaults.blendMode;
  const particleEffect = VALID_PARTICLES.has(src.particleEffect as PhotoRemixRecipe['particleEffect'])
    ? (src.particleEffect as PhotoRemixRecipe['particleEffect'])
    : defaults.particleEffect;
  const edgeStyle = VALID_EDGE_STYLES.has(src.edgeStyle as PhotoRemixRecipe['edgeStyle'])
    ? (src.edgeStyle as PhotoRemixRecipe['edgeStyle'])
    : defaults.edgeStyle;

  const palette = Array.isArray(src.palette)
    ? src.palette
        .filter((c): c is string => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.trim()))
        .slice(0, 6)
    : defaults.palette;

  return {
    title:
      typeof src.title === 'string' && src.title.trim()
        ? src.title.trim().slice(0, 60)
        : defaults.title,
    brightness: clampNum(src.brightness, defaults.brightness, 0.65, 1.45),
    contrast: clampNum(src.contrast, defaults.contrast, 0.75, 1.65),
    saturate: clampNum(src.saturate, defaults.saturate, 0.2, 2.2),
    hueRotate: clampNum(src.hueRotate, defaults.hueRotate, -180, 180),
    sepia: clampNum(src.sepia, defaults.sepia, 0, 0.85),
    bloom: clampNum(src.bloom, defaults.bloom, 0, 0.6),
    vignette: clampNum(src.vignette, defaults.vignette, 0, 0.85),
    tintTopColor: safeHexColor(src.tintTopColor, defaults.tintTopColor),
    tintBottomColor: safeHexColor(src.tintBottomColor, defaults.tintBottomColor),
    tintOpacity: clampNum(src.tintOpacity, defaults.tintOpacity, 0, 0.65),
    blendMode,
    particleEffect,
    edgeStyle,
    palette: palette.length > 0 ? palette : defaults.palette,
    artDirectionNotes:
      typeof src.artDirectionNotes === 'string' && src.artDirectionNotes.trim()
        ? src.artDirectionNotes.trim()
        : defaults.artDirectionNotes,
  };
}

export function formatApiErrorMessage(status: number, rawMessage?: string): string {
  let msg = (rawMessage || '').trim();

  // Unwrap nested JSON error strings returned by @google/genai SDK
  for (let i = 0; i < 3; i++) {
    if (msg.startsWith('{')) {
      try {
        const parsed = JSON.parse(msg) as {
          error?: { message?: string; code?: number; status?: string };
          message?: string;
        };
        const inner = parsed?.error?.message || parsed?.message;
        if (typeof inner === 'string' && inner.trim()) {
          msg = inner.trim();
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }

  const hasProviderContext =
    /ELEVENLABS|OPENAI|ANTHROPIC|DEEPSEEK|OPENROUTER|Pixel Image AI|Veo Pixel AI/i.test(msg);
  if (hasProviderContext && msg) {
    return msg;
  }

  if (status === 401 || status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    if (/vercel|<html[\s>]|<!doctype/i.test(msg)) {
      return 'Vercel Deployment Protection blocked /api/* on this URL. Disable Vercel Authentication/Deployment Protection in your Vercel Project Settings so public users can call /api/*.';
    }
    if (
      msg &&
      !/GEMINI_API_KEY|PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(msg) &&
      /admin|firebase|github|account|suspended|banned|session|token|password|authoriz|credit|uid/i.test(msg)
    ) {
      return msg;
    }
    return 'Gemini API authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.';
  }
  if (status === 402 || /no credits|credit balance|insufficient_quota|payment required/i.test(msg)) {
    return 'External provider API credits exhausted (no credits remaining). Switch to Google Gemini or recharge that provider API key in Settings > Secrets.';
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'Rate limit or quota reached for the Gemini API key. Please wait a moment and try again.';
  }
  if (status === 503 || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return 'NEXORA AI is experiencing temporary high demand (503). Please try again in a few seconds.';
  }
  if (status === 404 || msg.includes('NOT_FOUND')) {
    if (/The page could not be found|::[a-z0-9]+-\d+-/i.test(msg)) {
      return 'Backend API route (/api/*) was not found on this host (404). Redeploy with the Vercel /api serverless handler or full-stack Node server and verify GEMINI_API_KEY is configured.';
    }
    if (msg && !/^NOT_FOUND$/i.test(msg)) {
      return `Model or endpoint unavailable: ${msg}`;
    }
    return 'Requested Gemini model was not found. Please check the server model configuration.';
  }
  if (/FUNCTION_INVOCATION_FAILED/i.test(msg)) {
    return 'Server API function failed to respond cleanly on this host. Please redeploy with the updated /api handler and retry.';
  }
  if (msg) return msg;
  return `Request failed with status ${status}. Please try again.`;
}

/* ==================== 3D VIDEO SITUATIONAL LOGIC & KINEMATICS ==================== */

const VALID_BIOMES = new Set<VideoBiome>([
  'forest',
  'city',
  'ocean',
  'desert',
  'classroom',
  'indoor_studio',
  'mountain',
  'fantasy_kingdom',
  'cyber_arena',
  'space',
]);

const VALID_MOODS = new Set<VideoMood>([
  'daylight',
  'golden_hour',
  'night_neon',
  'stormy',
  'cozy',
  'dramatic',
]);

const VALID_CAMERA_SHOTS = new Set<VideoCameraShot>([
  'dolly-in',
  'tracking',
  'orbit',
  'low-angle',
  'aerial',
  'first-person',
  'handheld',
  'zoom-sweep',
  'establish-orbit',
  'follow-hero',
  'low-angle-push',
  'aerial-flyover',
  'dialogue-pan',
]);

const VALID_WEATHERS = new Set<VideoWeatherType>([
  'clear',
  'rain',
  'snow',
  'embers',
  'wind',
]);

const VALID_EXPRESSIONS = new Set<VideoActorExpression>([
  'neutral',
  'happy',
  'excited',
  'focused',
  'surprised',
]);

const VALID_ROLES = new Set<VideoActorRole>([
  'human',
  'student',
  'wizard',
  'robot',
  'cat',
  'dog',
  'car',
  'drone',
  'bird',
  'dragon',
  'rocket',
]);

const VALID_ACTIONS = new Set<VideoActorAction>([
  'walk',
  'run',
  'jump',
  'fly',
  'drive',
  'cast-spell',
  'dance',
  'wave',
  'talk',
  'idle',
]);

const VALID_PROPS = new Set<VideoPropKind>([
  'tree',
  'pine',
  'house',
  'building',
  'desk',
  'bookshelf',
  'mountain',
  'rock',
  'boat',
  'streetlamp',
  'stage',
  'portal',
  'chest',
  'flower',
  'fountain',
  'goalpost',
  'ball',
]);

export function inferVideoFormatFromText(
  topic: string,
  requestedType?: VideoFormatType | string
): Exclude<VideoFormatType, 'auto'> {
  if (
    requestedType === '3d_animation' ||
    requestedType === '2d_motion' ||
    requestedType === 'whiteboard_explainer' ||
    requestedType === 'cinematic_story' ||
    requestedType === 'presentation_slideshow' ||
    requestedType === 'shorts'
  ) {
    return requestedType;
  }

  const lower = (topic || '').toLowerCase();
  if (
    /\b(presentation|slideshow|slide\s*deck|pitch\s*deck|keynote|powerpoint|ppt|slides|quarterly\s*review|investor\s*deck|deck)\b/.test(
      lower
    )
  ) {
    return 'presentation_slideshow';
  }
  if (
    /\b(youtube\s*shorts?|yt\s*shorts?|shorts|reels?|tiktok|vertical\s*video|9:16|viral\s*clip)\b/.test(
      lower
    )
  ) {
    return 'shorts';
  }
  if (
    /\b(explain|tutorial|how|why|photosynthesis|math|maths|algebra|geometry|physics|chemistry|biology|homework|diagram|lesson|study|step by step)\b/.test(
      lower
    )
  ) {
    return 'whiteboard_explainer';
  }
  if (
    /\b(documentary|history|biography|ancient|empire|war|epic|cinematic|film|mystery|legend)\b/.test(
      lower
    )
  ) {
    return 'cinematic_story';
  }
  if (
    /\b(2d|motion graphics|infographic|marketing|startup|app|software|coding|youtube|facts|top 5|listicle)\b/.test(
      lower
    )
  ) {
    return '2d_motion';
  }
  return '3d_animation';
}

export function inferBiomeFromText(text: string, style?: VideoVisualStyle | string): VideoBiome {
  const lower = (text || '').toLowerCase();
  if (style === 'Space & Cosmos') return 'space';

  if (/\b(space|planet|solar system|astronaut|galaxy|cosmos|nebula|moon|mars|rocket|universe|orbit)\b/.test(lower)) {
    return 'space';
  }
  if (/\b(dance|dancing|party|club|dj|disco|concert|stage|hip hop|rap|music video|tiktok|reels|singing)\b/.test(lower)) {
    return 'indoor_studio';
  }
  if (/\b(cyber|cyberpunk|neon|robot|arena|gaming|esports|mech|futuristic|hologram|virtual|arcade|roblox|obby|minecraft|parkour)\b/.test(lower)) {
    return 'cyber_arena';
  }
  if (/\b(dragon|castle|magic|wizard|kingdom|knight|sword|fantasy|fairy|dungeon|portal|spell|enchanted)\b/.test(lower)) {
    return 'fantasy_kingdom';
  }
  if (/\b(city|street|road|car|racing|traffic|urban|building|skyscraper|vlog|downtown|bus|highway|taxi|police|chase)\b/.test(lower)) {
    return 'city';
  }
  if (/\b(school|class|classroom|homework|study|math|maths|physics|chemistry|teacher|student|exam|board|desk|lecture|book)\b/.test(lower)) {
    return 'classroom';
  }
  if (/\b(studio|office|coding|programming|python|javascript|ai|youtube|podcast|room|kitchen|living room)\b/.test(lower)) {
    return 'indoor_studio';
  }
  if (/\b(ocean|sea|beach|island|boat|ship|water|river|lake|pirate|fish|swim|wave|surf)\b/.test(lower)) {
    return 'ocean';
  }
  if (/\b(desert|sand|dune|camel|pyramid|oasis|canyon|safari)\b/.test(lower)) {
    return 'desert';
  }
  if (/\b(mountain|snow|hill|climb|alps|everest|winter|peak|valley)\b/.test(lower)) {
    return 'mountain';
  }
  if (/\b(forest|park|meadow|jungle|garden|village|woods|nature|trees)\b/.test(lower)) {
    return 'forest';
  }
  // Default grounded outdoor world (park/village/forest) — never space by default!
  return 'forest';
}

export function inferMoodFromText(text: string, biome: VideoBiome): VideoMood {
  const lower = (text || '').toLowerCase();
  if (/\b(night|neon|midnight|dark|cyber|concert|club|dance|dancing|party|dj|roblox|spooky|horror|moonlight)\b/.test(lower)) {
    return 'night_neon';
  }
  if (/\b(sunset|golden|sunrise|evening|dusk|warm)\b/.test(lower)) {
    return 'golden_hour';
  }
  if (/\b(storm|rain|thunder|lightning|battle|boss|war)\b/.test(lower)) {
    return 'stormy';
  }
  if (/\b(cozy|study|home|story|warmth|cafe|library)\b/.test(lower)) {
    return 'cozy';
  }
  if (biome === 'cyber_arena' || biome === 'space' || biome === 'indoor_studio') return 'night_neon';
  if (biome === 'desert' || biome === 'fantasy_kingdom') return 'golden_hour';
  if (biome === 'classroom') return 'cozy';
  return 'daylight';
}

export function groundHeightAt(biome: VideoBiome, x: number, z: number): number {
  const distSq = x * x + z * z;
  switch (biome) {
    case 'city':
    case 'classroom':
    case 'indoor_studio':
    case 'cyber_arena':
    case 'space':
      return 0;
    case 'ocean': {
      // Sandy beach island inside radius ~10m slopes smoothly down to water level (-0.45)
      const r = Math.sqrt(distSq);
      if (r < 7.5) return 0.35 - (r / 7.5) * 0.25;
      return Math.max(-0.5, 0.1 - (r - 7.5) * 0.14);
    }
    case 'desert':
      return Math.sin(x * 0.14) * 0.55 + Math.cos(z * 0.11) * 0.45;
    case 'mountain': {
      // Gentle flat central valley with rising outer hills
      const radialLift = Math.max(0, (Math.sqrt(distSq) - 9) * 0.22);
      return radialLift + Math.sin(x * 0.18 + z * 0.12) * 0.32;
    }
    case 'fantasy_kingdom':
    case 'forest':
    default: {
      // Keep central path area gently flat so walking feet align cleanly
      const centerFlatness = Math.min(1, distSq / 64);
      return centerFlatness * (Math.sin(x * 0.16) * 0.32 + Math.cos(z * 0.16) * 0.28);
    }
  }
}

export function interpolateActorTransform(
  actor: VideoActorSpec,
  sceneProgress: number,
  biome: VideoBiome,
  elapsedSeconds: number
): { x: number; y: number; z: number; yaw: number; bank?: number } {
  const t = Math.max(0, Math.min(1, sceneProgress));
  // Cinematic quintic smootherstep for buttery acceleration & deceleration
  const smooth = t * t * t * (t * (t * 6 - 15) + 10);
  const sx = actor.startPos?.[0] ?? -4;
  const sz = actor.startPos?.[1] ?? 0;
  const ex = actor.endPos?.[0] ?? 4;
  const ez = actor.endPos?.[1] ?? 0;

  const dx = ex - sx;
  const dz = ez - sz;
  const dist = Math.hypot(dx, dz);

  // Subtle curved lateral arc so characters/vehicles steer organically rather than sliding on rails
  let curveAmp = 0;
  if (dist > 2.0) {
    const idSeed = (actor.id || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const dir = idSeed % 2 === 0 ? 1 : -1;
    const maxCurve = actor.role === 'car' ? 1.15 : actor.action === 'fly' ? 1.65 : 0.85;
    curveAmp = Math.sin(smooth * Math.PI) * Math.min(maxCurve, dist * 0.14) * dir;
  }
  const perpX = dist > 0.01 ? -dz / dist : 0;
  const perpZ = dist > 0.01 ? dx / dist : 1;

  const x = sx + dx * smooth + perpX * curveAmp;
  const z = sz + dz * smooth + perpZ * curveAmp;
  const floorY = groundHeightAt(biome, x, z);

  // Compute instantaneous tangent for true steering / facing orientation
  const dCurveDt =
    dist > 2.0
      ? Math.cos(smooth * Math.PI) *
        Math.PI *
        Math.min(
          actor.role === 'car' ? 1.15 : actor.action === 'fly' ? 1.65 : 0.85,
          dist * 0.14
        ) *
        (((actor.id || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 2 === 0)
          ? 1
          : -1)
      : 0;
  const tx = dx + perpX * dCurveDt;
  const tz = dz + perpZ * dCurveDt;
  const yaw = Math.hypot(tx, tz) > 0.12 ? Math.atan2(tx, tz) : 0;
  const bank = Math.max(-0.28, Math.min(0.28, -dCurveDt * 0.06));

  let yOffset = 0;
  if (
    actor.action === 'fly' ||
    actor.role === 'drone' ||
    actor.role === 'bird' ||
    actor.role === 'dragon' ||
    actor.role === 'rocket'
  ) {
    yOffset =
      2.35 +
      Math.sin(t * Math.PI) * 0.55 +
      Math.sin(elapsedSeconds * 2.1 + x * 0.25) * 0.38;
  } else if (actor.action === 'jump') {
    yOffset = Math.abs(Math.sin(elapsedSeconds * 3.8)) * 1.15;
  } else if (actor.action === 'run') {
    yOffset = Math.abs(Math.sin(elapsedSeconds * 7.5)) * 0.13;
  } else if (actor.action === 'walk') {
    yOffset = Math.abs(Math.sin(elapsedSeconds * 4.5)) * 0.07;
  } else if (actor.action === 'dance') {
    yOffset = Math.abs(Math.sin(elapsedSeconds * 5.2)) * 0.22;
  }

  return { x, y: floorY + yOffset, z, yaw, bank };
}

function buildDefaultActorsForBiome(biome: VideoBiome, topicHint: string): VideoActorSpec[] {
  const lower = topicHint.toLowerCase();
  if (biome === 'city') {
    const isCarPrompt = /\b(car|race|racing|drive|traffic|taxi|bus|road|highway)\b/.test(lower);
    return isCarPrompt
      ? [
          {
            id: 'hero_car',
            role: 'car',
            color: '#EF4444',
            accentColor: '#38BDF8',
            action: 'drive',
            startPos: [-10, 1.4],
            endPos: [10, 1.4],
            scale: 1.05,
            label: 'Hero Vehicle',
          },
          {
            id: 'drone_cam',
            role: 'drone',
            color: '#38BDF8',
            accentColor: '#F59E0B',
            action: 'fly',
            startPos: [-7, -2.5],
            endPos: [7, -2.5],
            scale: 0.9,
          },
        ]
      : [
          {
            id: 'city_walker',
            role: 'human',
            color: '#2563EB',
            accentColor: '#F59E0B',
            action: 'walk',
            startPos: [-5, 3.2],
            endPos: [4.5, 3.2],
            scale: 1.05,
          },
          {
            id: 'cruiser',
            role: 'car',
            color: '#10B981',
            accentColor: '#E2E8F0',
            action: 'drive',
            startPos: [11, -1.2],
            endPos: [-11, -1.2],
            scale: 1.0,
          },
        ];
  }
  if (biome === 'classroom') {
    return [
      {
        id: 'student_1',
        role: 'student',
        color: '#3B82F6',
        accentColor: '#FBBF24',
        action: 'wave',
        startPos: [-2.5, 1.2],
        endPos: [0.5, 1.2],
        scale: 1.05,
      },
      {
        id: 'study_bot',
        role: 'robot',
        color: '#06B6D4',
        accentColor: '#A855F7',
        action: 'talk',
        startPos: [2.8, 0.5],
        endPos: [2.2, 0.5],
        scale: 0.95,
      },
    ];
  }
  if (biome === 'indoor_studio') {
    return [
      {
        id: 'creator_1',
        role: 'human',
        color: '#6366F1',
        accentColor: '#22D3EE',
        action: 'dance',
        startPos: [-2.2, 0.5],
        endPos: [1.8, 0.5],
        scale: 1.05,
      },
      {
        id: 'assistant_bot',
        role: 'robot',
        color: '#38BDF8',
        accentColor: '#F472B6',
        action: 'wave',
        startPos: [3.2, -0.8],
        endPos: [2.4, 0.4],
        scale: 0.9,
      },
    ];
  }
  if (biome === 'fantasy_kingdom') {
    return [
      {
        id: 'wizard_1',
        role: 'wizard',
        color: '#7C3AED',
        accentColor: '#FBBF24',
        action: 'cast-spell',
        startPos: [-3.5, 1],
        endPos: [1.5, 0.5],
        scale: 1.08,
      },
      {
        id: 'dragon_1',
        role: 'dragon',
        color: '#EF4444',
        accentColor: '#F59E0B',
        action: 'fly',
        startPos: [6, -4],
        endPos: [-4, -3],
        scale: 1.1,
      },
    ];
  }
  if (biome === 'cyber_arena') {
    return [
      {
        id: 'cyber_bot',
        role: 'robot',
        color: '#06B6D4',
        accentColor: '#EC4899',
        action: 'run',
        startPos: [-5.5, 1.5],
        endPos: [5, -1.5],
        scale: 1.1,
      },
      {
        id: 'scout_drone',
        role: 'drone',
        color: '#A855F7',
        accentColor: '#22D3EE',
        action: 'fly',
        startPos: [4, -2],
        endPos: [-3, 2],
        scale: 0.95,
      },
    ];
  }
  if (biome === 'ocean') {
    return [
      {
        id: 'island_explorer',
        role: 'human',
        color: '#F97316',
        accentColor: '#38BDF8',
        action: 'walk',
        startPos: [-3.5, 1.5],
        endPos: [2.8, 0.8],
        scale: 1.0,
      },
      {
        id: 'seabird',
        role: 'bird',
        color: '#F8FAFC',
        accentColor: '#F59E0B',
        action: 'fly',
        startPos: [-7, -3],
        endPos: [7, -2],
        scale: 1.0,
      },
    ];
  }
  if (biome === 'space') {
    return [
      {
        id: 'starship',
        role: 'rocket',
        color: '#E2E8F0',
        accentColor: '#38BDF8',
        action: 'fly',
        startPos: [-6, 1],
        endPos: [6, -1],
        scale: 1.1,
      },
      {
        id: 'astro_bot',
        role: 'robot',
        color: '#F59E0B',
        accentColor: '#38BDF8',
        action: 'wave',
        startPos: [0, 2],
        endPos: [2, 2],
        scale: 0.95,
      },
    ];
  }

  // forest / mountain / desert default lively outdoor adventure cast
  const hasCat = /\b(cat|kitten|whisker)\b/.test(lower);
  const hasDog = /\b(dog|puppy)\b/.test(lower);
  const hasFootball = /\b(football|soccer|goal|kick|ball)\b/.test(lower);
  return [
    {
      id: 'hero_explorer',
      role: hasCat ? 'cat' : hasDog ? 'dog' : 'human',
      color: '#2563EB',
      accentColor: '#F59E0B',
      action: hasFootball ? 'run' : 'walk',
      startPos: [-5.5, 1.2],
      endPos: [4.5, 0.5],
      scale: 1.08,
    },
    {
      id: 'companion',
      role: hasCat ? 'bird' : 'dog',
      color: '#F97316',
      accentColor: '#FEF3C7',
      action: hasCat ? 'fly' : 'jump',
      startPos: [-4, 2.6],
      endPos: [5.5, 1.8],
      scale: 0.95,
    },
  ];
}

function buildDefaultPropsForBiome(biome: VideoBiome, topicHint: string): VideoPropSpec[] {
  const lower = topicHint.toLowerCase();
  const hasFootball = /\b(football|soccer|goal|match)\b/.test(lower);

  switch (biome) {
    case 'city':
      return [
        { kind: 'building', x: -8, z: -7, scale: 1.3, color: '#334155' },
        { kind: 'building', x: 0, z: -8, scale: 1.6, color: '#1E293B' },
        { kind: 'building', x: 8, z: -7, scale: 1.2, color: '#475569' },
        { kind: 'streetlamp', x: -5, z: 3.8, scale: 1.0, color: '#FDE047' },
        { kind: 'streetlamp', x: 5, z: 3.8, scale: 1.0, color: '#FDE047' },
        { kind: 'tree', x: -10, z: 5, scale: 0.9, color: '#22C55E' },
      ];
    case 'classroom':
      return [
        { kind: 'desk', x: -4, z: -2.2, scale: 1.0, color: '#B45309' },
        { kind: 'desk', x: 0, z: -2.2, scale: 1.0, color: '#B45309' },
        { kind: 'desk', x: 4, z: -2.2, scale: 1.0, color: '#B45309' },
        { kind: 'bookshelf', x: -7, z: -5.5, scale: 1.1, color: '#78350F' },
        { kind: 'bookshelf', x: 7, z: -5.5, scale: 1.1, color: '#78350F' },
      ];
    case 'indoor_studio':
      return [
        { kind: 'stage', x: 0, z: 0, scale: 1.2, color: '#1E293B' },
        { kind: 'bookshelf', x: -7, z: -5.5, scale: 1.1, color: '#334155' },
        { kind: 'desk', x: 6, z: -4.8, scale: 1.0, color: '#0F172A' },
        { kind: 'streetlamp', x: -5, z: 3.5, scale: 0.9, color: '#22D3EE' },
      ];
    case 'ocean':
      return [
        { kind: 'boat', x: 7, z: -6, scale: 1.15, color: '#DC2626' },
        { kind: 'tree', x: -3.5, z: -3.5, scale: 1.1, color: '#16A34A' },
        { kind: 'rock', x: 4.5, z: 3.5, scale: 1.0, color: '#64748B' },
        { kind: 'chest', x: -1.5, z: -2.2, scale: 0.9, color: '#D97706' },
      ];
    case 'desert':
      return [
        { kind: 'rock', x: -7, z: -5, scale: 1.5, color: '#B45309' },
        { kind: 'rock', x: 8, z: -6, scale: 1.8, color: '#9A3412' },
        { kind: 'mountain', x: 0, z: -14, scale: 1.8, color: '#C2410C' },
        { kind: 'chest', x: 3, z: 2, scale: 0.9, color: '#F59E0B' },
      ];
    case 'mountain':
      return [
        { kind: 'mountain', x: -9, z: -13, scale: 1.9, color: '#475569' },
        { kind: 'mountain', x: 9, z: -14, scale: 2.1, color: '#64748B' },
        { kind: 'pine', x: -6, z: -4, scale: 1.2, color: '#15803D' },
        { kind: 'pine', x: 6.5, z: -3, scale: 1.1, color: '#166534' },
        { kind: 'house', x: 0, z: -6, scale: 1.0, color: '#92400E' },
      ];
    case 'fantasy_kingdom':
      return [
        { kind: 'house', x: -7, z: -6, scale: 1.25, color: '#4338CA' },
        { kind: 'portal', x: 0, z: -6.5, scale: 1.3, color: '#A855F7' },
        { kind: 'tree', x: 7, z: -4, scale: 1.1, color: '#10B981' },
        { kind: 'chest', x: -2.5, z: 2.5, scale: 0.9, color: '#F59E0B' },
      ];
    case 'cyber_arena':
      return [
        { kind: 'stage', x: 0, z: 0, scale: 1.4, color: '#0F172A' },
        { kind: 'portal', x: 0, z: -7, scale: 1.35, color: '#22D3EE' },
        { kind: 'building', x: -9, z: -8, scale: 1.3, color: '#1E1B4B' },
        { kind: 'building', x: 9, z: -8, scale: 1.3, color: '#312E81' },
      ];
    case 'space':
      return [
        { kind: 'rock', x: -7, z: -5, scale: 1.4, color: '#475569' },
        { kind: 'portal', x: 5, z: -6, scale: 1.1, color: '#38BDF8' },
      ];
    case 'forest':
    default:
      return hasFootball
        ? [
            { kind: 'goalpost', x: 7, z: 0, scale: 1.1, color: '#F8FAFC' },
            { kind: 'ball', x: 1.2, z: 0.4, scale: 1.0, color: '#F8FAFC' },
            { kind: 'tree', x: -7, z: -5, scale: 1.2, color: '#16A34A' },
            { kind: 'tree', x: 6, z: -6, scale: 1.15, color: '#22C55E' },
            { kind: 'flower', x: -4, z: 4, scale: 1.0, color: '#F43F5E' },
          ]
        : [
            { kind: 'house', x: -6.5, z: -6, scale: 1.15, color: '#D97706' },
            { kind: 'tree', x: 5.5, z: -5, scale: 1.25, color: '#16A34A' },
            { kind: 'tree', x: -9, z: 2, scale: 1.1, color: '#22C55E' },
            { kind: 'fountain', x: 1.5, z: -4.5, scale: 1.0, color: '#94A3B8' },
            { kind: 'flower', x: -2.5, z: 3.8, scale: 1.1, color: '#EC4899' },
            { kind: 'flower', x: 4.2, z: 3.2, scale: 1.0, color: '#F59E0B' },
          ];
  }
}

const VALID_KINDS = new Set<string>([
  'orb',
  'planet',
  'ring',
  'wave',
  'bars',
  'grid',
  'particle-stream',
  'rocket',
  'atom',
  'tree',
  'building',
  'chart-line',
  'code-card',
  'text-callout',
  'character',
  'heart',
  'star',
  'lightning',
  'trophy',
  'shield',
  'sword',
  'gamepad',
  'camera',
  'music',
  'book',
  'flame',
  'cloud',
  'sun',
  'moon',
  'car',
]);

const KIND_ALIASES: Record<string, VideoScene['elements'][number]['kind']> = {
  fire: 'flame',
  spark: 'lightning',
  bolt: 'lightning',
  energy: 'lightning',
  hero: 'character',
  person: 'character',
  girl: 'character',
  boy: 'character',
  player: 'character',
  avatar: 'character',
  animal: 'character',
  cat: 'character',
  dog: 'character',
  robot: 'character',
  game: 'gamepad',
  controller: 'gamepad',
  console: 'gamepad',
  graph: 'chart-line',
  chart: 'chart-line',
  analytics: 'chart-line',
  city: 'building',
  house: 'building',
  tower: 'building',
  castle: 'building',
  forest: 'tree',
  plant: 'tree',
  leaf: 'tree',
  nature: 'tree',
  love: 'heart',
  health: 'heart',
  song: 'music',
  audio: 'music',
  sound: 'music',
  note: 'music',
  story: 'book',
  education: 'book',
  study: 'book',
  code: 'code-card',
  terminal: 'code-card',
  label: 'text-callout',
  title: 'text-callout',
  banner: 'text-callout',
  badge: 'text-callout',
  vehicle: 'car',
  racing: 'car',
  spaceship: 'rocket',
  ship: 'rocket',
  award: 'trophy',
  win: 'trophy',
  crown: 'trophy',
  weapon: 'sword',
  blade: 'sword',
  armor: 'shield',
  defense: 'shield',
  video: 'camera',
  vlog: 'camera',
  film: 'camera',
  sky: 'cloud',
  weather: 'cloud',
  night: 'moon',
  day: 'sun',
  light: 'sun',
};

function resolveElementKind(rawKind: unknown): VideoScene['elements'][number]['kind'] {
  if (typeof rawKind !== 'string') return 'orb';
  const normalized = rawKind.trim().toLowerCase().replace(/[_\s]+/g, '-');
  if (VALID_KINDS.has(normalized)) {
    return normalized as VideoScene['elements'][number]['kind'];
  }
  for (const [alias, mapped] of Object.entries(KIND_ALIASES)) {
    if (normalized.includes(alias)) return mapped;
  }
  return 'orb';
}

function resolveActorRole(rawRole: unknown): VideoActorRole {
  const norm = String(rawRole || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (VALID_ROLES.has(norm as VideoActorRole)) return norm as VideoActorRole;
  if (norm.includes('wizard') || norm.includes('mage') || norm.includes('magic')) return 'wizard';
  if (norm.includes('student') || norm.includes('boy') || norm.includes('girl') || norm.includes('kid')) return 'student';
  if (norm.includes('bot') || norm.includes('mech') || norm.includes('ai')) return 'robot';
  if (norm.includes('cat') || norm.includes('kitten')) return 'cat';
  if (norm.includes('dog') || norm.includes('puppy') || norm.includes('wolf')) return 'dog';
  if (norm.includes('car') || norm.includes('vehicle') || norm.includes('truck') || norm.includes('bus')) return 'car';
  if (norm.includes('drone') || norm.includes('heli') || norm.includes('quad')) return 'drone';
  if (norm.includes('dragon') || norm.includes('monster')) return 'dragon';
  if (norm.includes('bird') || norm.includes('eagle') || norm.includes('owl')) return 'bird';
  if (norm.includes('rocket') || norm.includes('ship') || norm.includes('ufo')) return 'rocket';
  return 'human';
}

function resolveActorAction(rawAction: unknown, role: VideoActorRole): VideoActorAction {
  const norm = String(rawAction || '').trim().toLowerCase().replace(/[_\s]+/g, '-');
  if (VALID_ACTIONS.has(norm as VideoActorAction)) return norm as VideoActorAction;
  if (role === 'car') return 'drive';
  if (role === 'drone' || role === 'bird' || role === 'dragon' || role === 'rocket') return 'fly';
  if (role === 'wizard') return 'cast-spell';
  return 'walk';
}

function resolvePropKind(rawKind: unknown): VideoPropKind {
  const norm = String(rawKind || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (VALID_PROPS.has(norm as VideoPropKind)) return norm as VideoPropKind;
  if (norm.includes('pine') || norm.includes('evergreen')) return 'pine';
  if (norm.includes('tree') || norm.includes('bush') || norm.includes('palm')) return 'tree';
  if (norm.includes('house') || norm.includes('cottage') || norm.includes('home') || norm.includes('cabin')) return 'house';
  if (norm.includes('build') || norm.includes('tower') || norm.includes('castle') || norm.includes('office')) return 'building';
  if (norm.includes('desk') || norm.includes('table') || norm.includes('chair')) return 'desk';
  if (norm.includes('shelf') || norm.includes('book') || norm.includes('board')) return 'bookshelf';
  if (norm.includes('mount') || norm.includes('hill') || norm.includes('peak')) return 'mountain';
  if (norm.includes('rock') || norm.includes('stone') || norm.includes('boulder')) return 'rock';
  if (norm.includes('boat') || norm.includes('ship') || norm.includes('yacht')) return 'boat';
  if (norm.includes('lamp') || norm.includes('light') || norm.includes('lantern')) return 'streetlamp';
  if (norm.includes('stage') || norm.includes('podium') || norm.includes('platform')) return 'stage';
  if (norm.includes('portal') || norm.includes('arch') || norm.includes('gate')) return 'portal';
  if (norm.includes('chest') || norm.includes('crate') || norm.includes('box')) return 'chest';
  if (norm.includes('flower') || norm.includes('plant')) return 'flower';
  if (norm.includes('fountain') || norm.includes('well')) return 'fountain';
  if (norm.includes('goal')) return 'goalpost';
  if (norm.includes('ball') || norm.includes('soccer') || norm.includes('football')) return 'ball';
  return 'tree';
}

function resolveBiomeValue(rawBiome: unknown, combinedText: string, style?: string): VideoBiome {
  const norm = String(rawBiome || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (VALID_BIOMES.has(norm as VideoBiome)) {
    // Only allow 'space' if user actually asked for space/cosmos OR scene text mentions space
    if (norm === 'space' && style !== 'Space & Cosmos') {
      const inferred = inferBiomeFromText(combinedText, style);
      if (inferred !== 'space') return inferred;
    }
    return norm as VideoBiome;
  }
  return inferBiomeFromText(combinedText, style);
}

const VALID_MOTIONS = new Set([
  'float',
  'orbit',
  'pulse',
  'rise',
  'slide-right',
  'spin',
  'static',
]);

export function extractStoryboardPayload(
  rawText: string,
  fallbackTitle = 'Generated Animated Video'
): { title: string; scenes: Record<string, unknown>[] } {
  const cleaned = (rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParse = (str: string): unknown | null => {
    try {
      return JSON.parse(str);
    } catch {
      return null;
    }
  };

  let parsed: unknown = tryParse(cleaned);

  if (!parsed) {
    const firstObj = cleaned.indexOf('{');
    const lastObj = cleaned.lastIndexOf('}');
    if (firstObj >= 0 && lastObj > firstObj) {
      parsed = tryParse(cleaned.slice(firstObj, lastObj + 1));
    }
  }

  if (!parsed) {
    const firstArr = cleaned.indexOf('[');
    const lastArr = cleaned.lastIndexOf(']');
    if (firstArr >= 0 && lastArr > firstArr) {
      parsed = tryParse(cleaned.slice(firstArr, lastArr + 1));
    }
  }

  // Recover complete scene objects from a truncated JSON stream if needed
  if (!parsed) {
    const scenesKeyIdx = cleaned.indexOf('"scenes"');
    const arrStart = scenesKeyIdx >= 0 ? cleaned.indexOf('[', scenesKeyIdx) : cleaned.indexOf('[');
    if (arrStart >= 0) {
      const fragment = cleaned.slice(arrStart);
      const lastCompleteBrace = fragment.lastIndexOf('}');
      if (lastCompleteBrace > 0) {
        const recoveredArr = tryParse(`${fragment.slice(0, lastCompleteBrace + 1)}]`);
        if (Array.isArray(recoveredArr) && recoveredArr.length > 0) {
          parsed = { title: fallbackTitle, scenes: recoveredArr };
        }
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { title: fallbackTitle, scenes: [] };
  }

  if (Array.isArray(parsed)) {
    return {
      title: fallbackTitle,
      scenes: parsed.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')),
    };
  }

  const obj = parsed as Record<string, unknown>;
  const nestedStoryboard =
    obj.storyboard && typeof obj.storyboard === 'object'
      ? (obj.storyboard as Record<string, unknown>)
      : obj.video && typeof obj.video === 'object'
        ? (obj.video as Record<string, unknown>)
        : null;

  const title =
    (typeof obj.title === 'string' && obj.title.trim()) ||
    (nestedStoryboard && typeof nestedStoryboard.title === 'string' && nestedStoryboard.title.trim()) ||
    fallbackTitle;

  const rawScenesCandidate =
    obj.scenes ??
    obj.chapters ??
    obj.segments ??
    (Array.isArray(obj.storyboard) ? obj.storyboard : undefined) ??
    nestedStoryboard?.scenes ??
    nestedStoryboard?.chapters;

  let sceneList: Record<string, unknown>[] = [];
  if (Array.isArray(rawScenesCandidate)) {
    sceneList = rawScenesCandidate.filter(
      (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')
    );
  } else if (rawScenesCandidate && typeof rawScenesCandidate === 'object') {
    sceneList = Object.values(rawScenesCandidate).filter(
      (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')
    );
  }

  return { title, scenes: sceneList };
}

export function sanitizeGeneratedScenes(
  rawScenes: Array<Partial<VideoScene> | Record<string, unknown>>,
  targetTotalSeconds: number,
  topicHint = '',
  style?: string
): VideoScene[] {
  const safeScenes: VideoScene[] = (Array.isArray(rawScenes) ? rawScenes : [])
    .filter((s) => s && typeof s === 'object')
    .map((rawScene, idx) => {
      const s = rawScene as Partial<VideoScene> & Record<string, unknown>;
      const rawTitle = s.title ?? s.name ?? s.heading;
      const title =
        typeof rawTitle === 'string' && rawTitle.trim()
          ? rawTitle.trim()
          : `Scene ${idx + 1}`;

      const rawNarration = s.narration ?? s.voiceover ?? s.script ?? s.description ?? s.text;
      const narration =
        typeof rawNarration === 'string' && rawNarration.trim()
          ? rawNarration.trim()
          : `${title} visual sequence.`;

      const rawSubtitle = s.subtitle ?? s.caption;
      const subtitle =
        typeof rawSubtitle === 'string' && rawSubtitle.trim()
          ? rawSubtitle.trim()
          : narration.slice(0, 90);

      const rawDuration = Number(s.durationSeconds ?? s.duration ?? s.seconds);
      const durationSeconds = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 15;

      const sceneText = `${title} ${narration}`;
      const combinedText = `${sceneText} ${topicHint}`;
      const explicitSceneBiome = inferBiomeFromText(sceneText, style);
      const hasExplicitForestWords = /\b(forest|park|meadow|jungle|garden|village|woods|nature|trees)\b/i.test(sceneText);
      const fallbackText = explicitSceneBiome !== 'forest' || hasExplicitForestWords ? sceneText : combinedText;
      const biome = resolveBiomeValue(s.biome ?? s.setting ?? s.environment, fallbackText, style);

      const rawMood = String(s.mood ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
      const mood: VideoMood = VALID_MOODS.has(rawMood as VideoMood)
        ? (rawMood as VideoMood)
        : inferMoodFromText(combinedText, biome);

      const rawShot = String(s.cameraShot ?? '').trim().toLowerCase().replace(/[_\s]+/g, '-');
      const fallbackShots: VideoCameraShot[] = [
        'orbit',
        'tracking',
        'low-angle',
        'aerial',
        'dolly-in',
        'handheld',
        'zoom-sweep',
      ];
      const cameraShot: VideoCameraShot = VALID_CAMERA_SHOTS.has(rawShot as VideoCameraShot)
        ? (rawShot as VideoCameraShot)
        : fallbackShots[idx % fallbackShots.length];

      const rawWeather = String(s.weather ?? '').trim().toLowerCase();
      const weather: VideoWeatherType = VALID_WEATHERS.has(rawWeather as VideoWeatherType)
        ? (rawWeather as VideoWeatherType)
        : inferWeatherFromText(combinedText, biome, mood);

      const bgObj = (s.background && typeof s.background === 'object' ? s.background : {}) as Record<string, unknown>;
      const accentColor =
        typeof bgObj.accentColor === 'string' && bgObj.accentColor.startsWith('#')
          ? bgObj.accentColor
          : '#38BDF8';

      const parsedActors: VideoActorSpec[] = (Array.isArray(s.actors) ? s.actors : [])
        .filter((a) => a && typeof a === 'object')
        .slice(0, 4)
        .map((a, aIdx) => {
          const item = a as unknown as Record<string, unknown>;
          const role = resolveActorRole(item.role ?? item.type ?? item.kind);
          const action = resolveActorAction(item.action ?? item.motion, role);
          const sp = Array.isArray(item.startPos) ? item.startPos : [-4 + aIdx * 3, aIdx * 1.6];
          const ep = Array.isArray(item.endPos) ? item.endPos : [4 - aIdx * 2, aIdx * 1.2];
          let sx = Math.max(-11, Math.min(11, Number(sp[0]) || 0));
          const sz = Math.max(-9, Math.min(9, Number(sp[1]) || 0));
          let ex = Math.max(-11, Math.min(11, Number(ep[0]) || 0));
          const ez = Math.max(-9, Math.min(9, Number(ep[1]) || 0));

          // Ensure continuous visible motion (no frozen actor poses!)
          if (Math.hypot(ex - sx, ez - sz) < 2.2) {
            sx = Math.max(-10, sx - 2.2);
            ex = Math.min(10, ex + 2.4);
          }

          const rawExpr = String(item.expression ?? '').trim().toLowerCase();
          const expression: VideoActorExpression = VALID_EXPRESSIONS.has(rawExpr as VideoActorExpression)
            ? (rawExpr as VideoActorExpression)
            : inferExpressionFromAction(action, mood);

          return {
            id: typeof item.id === 'string' && item.id.trim() ? item.id : `actor_${idx}_${aIdx}`,
            role,
            color: typeof item.color === 'string' && item.color.startsWith('#') ? item.color : '#2563EB',
            accentColor:
              typeof item.accentColor === 'string' && item.accentColor.startsWith('#')
                ? item.accentColor
                : '#F59E0B',
            action,
            expression,
            startPos: [sx, sz],
            endPos: [ex, ez],
            scale: typeof item.scale === 'number' ? Math.max(0.65, Math.min(1.6, item.scale)) : 1.0,
            label: typeof item.label === 'string' ? item.label : undefined,
          };
        });

      const actors = parsedActors.length > 0 ? parsedActors : buildDefaultActorsForBiome(biome, combinedText);

      const parsedProps: VideoPropSpec[] = (Array.isArray(s.props) ? s.props : [])
        .filter((p) => p && typeof p === 'object')
        .slice(0, 12)
        .map((p) => {
          const item = p as unknown as Record<string, unknown>;
          const kind = resolvePropKind(item.kind ?? item.type);
          const xVal = Math.max(-14, Math.min(14, Number(item.x) || 0));
          let zVal = Math.max(-14, Math.min(14, Number(item.z) || 0));
          const isTall =
            kind === 'tree' ||
            kind === 'house' ||
            kind === 'building' ||
            kind === 'portal' ||
            kind === 'bookshelf' ||
            kind === 'mountain';
          if (isTall && zVal > 2.2 && Math.abs(xVal) < 12) {
            zVal = -Math.max(3.5, Math.min(12, Math.abs(zVal)));
          }
          return {
            kind,
            x: xVal,
            z: zVal,
            scale: typeof item.scale === 'number' ? Math.max(0.6, Math.min(2.4, item.scale)) : 1.0,
            color: typeof item.color === 'string' && item.color.startsWith('#') ? item.color : '#16A34A',
            rotationY: typeof item.rotationY === 'number' ? item.rotationY : 0,
          };
        });

      const props = parsedProps.length > 0 ? parsedProps : buildDefaultPropsForBiome(biome, combinedText);

      const parsedElements = (Array.isArray(s.elements) ? s.elements : [])
        .filter((el) => el && typeof el === 'object')
        .map((el) => {
          const item = el as unknown as Record<string, unknown>;
          return {
            kind: resolveElementKind(item.kind ?? item.type),
            x: typeof item.x === 'number' ? Math.max(10, Math.min(90, item.x)) : 50,
            y: typeof item.y === 'number' ? Math.max(15, Math.min(80, item.y)) : 48,
            scale: typeof item.scale === 'number' ? Math.max(0.5, Math.min(2.2, item.scale)) : 1,
            color: typeof item.color === 'string' && item.color.startsWith('#') ? item.color : accentColor,
            motion: (VALID_MOTIONS.has(String(item.motion)) ? item.motion : 'float') as VideoScene['elements'][number]['motion'],
            label: typeof item.label === 'string' ? item.label : undefined,
          };
        });

      const elements: VideoScene['elements'] =
        parsedElements.length > 0
          ? parsedElements
          : [
              { kind: 'character', x: 38, y: 48, scale: 1.2, color: accentColor, motion: 'float' },
              { kind: 'text-callout', x: 66, y: 48, scale: 1.0, color: '#E2E8F0', motion: 'float', label: title.slice(0, 22) },
            ];

      const rawKeyPoints = Array.isArray(s.keyPoints)
        ? s.keyPoints.filter((kp): kp is string => typeof kp === 'string' && kp.trim().length > 0).map((kp) => kp.trim().slice(0, 64))
        : [];
      const keyPoints =
        rawKeyPoints.length > 0
          ? rawKeyPoints.slice(0, 3)
          : narration
              .split(/[.;]+/)
              .map((part) => part.trim())
              .filter((part) => part.length > 4)
              .slice(0, 2)
              .map((part) => (part.length > 52 ? `${part.slice(0, 49).trimEnd()}...` : part));

      const rawImagePrompt =
        typeof s.imagePrompt === 'string' && s.imagePrompt.trim()
          ? s.imagePrompt.trim()
          : `${title}. ${narration} Cinematic photorealistic ${biome.replace('_', ' ')} setting with ${mood.replace('_', ' ')} lighting.`;
      const rawImageUrl =
        typeof s.imageUrl === 'string' && s.imageUrl.trim() ? s.imageUrl.trim() : undefined;

      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `scene_${idx + 1}`,
        title,
        narration,
        subtitle,
        durationSeconds,
        biome,
        mood,
        weather,
        cameraShot,
        cameraMotion:
          s.cameraMotion === 'zoom-in' ||
          s.cameraMotion === 'zoom-out' ||
          s.cameraMotion === 'pan-left' ||
          s.cameraMotion === 'pan-right' ||
          s.cameraMotion === 'orbit'
            ? s.cameraMotion
            : 'orbit',
        transition:
          s.transition === 'crossfade' ||
          s.transition === 'wipe' ||
          s.transition === 'zoom'
            ? s.transition
            : 'crossfade',
        background: {
          topColor: typeof bgObj.topColor === 'string' && bgObj.topColor.startsWith('#') ? bgObj.topColor : '#38BDF8',
          bottomColor: typeof bgObj.bottomColor === 'string' && bgObj.bottomColor.startsWith('#') ? bgObj.bottomColor : '#BAE6FD',
          accentColor,
          atmosphere:
            bgObj.atmosphere === 'stars' ||
            bgObj.atmosphere === 'grid' ||
            bgObj.atmosphere === 'bokeh' ||
            bgObj.atmosphere === 'aurora' ||
            bgObj.atmosphere === 'minimal'
              ? bgObj.atmosphere
              : biome === 'space'
                ? 'stars'
                : 'minimal',
        },
        actors,
        props,
        elements,
        keyPoints,
        imagePrompt: rawImagePrompt,
        ...(rawImageUrl ? { imageUrl: rawImageUrl } : {}),
      };
    });

  return enforceCharacterConsistency(
    normalizeStoryboardDurations(safeScenes, targetTotalSeconds)
  );
}

export function calculateAudioStagePercent(
  completedScenes: number,
  totalScenes: number
): number {
  if (totalScenes <= 0) return 95;
  const ratio = Math.max(0, Math.min(1, completedScenes / totalScenes));
  return Math.round(50 + ratio * 45);
}

export function inferWeatherFromText(
  text: string,
  biome: VideoBiome,
  mood: VideoMood
): VideoWeatherType {
  const lower = (text || '').toLowerCase();
  if (/\b(rain|rainy|storm|thunder|monsoon|drizzle|downpour)\b/.test(lower) || mood === 'stormy') {
    return 'rain';
  }
  if (/\b(snow|snowing|blizzard|winter|frost|icy|glacier)\b/.test(lower) || biome === 'mountain') {
    return 'snow';
  }
  if (/\b(fire|flame|volcano|lava|campfire|dragon|battle|spark|embers)\b/.test(lower) || biome === 'fantasy_kingdom') {
    return 'embers';
  }
  if (/\b(wind|breeze|gale|sail|sandstorm|desert)\b/.test(lower) || biome === 'desert' || biome === 'ocean') {
    return 'wind';
  }
  return 'clear';
}

export function inferExpressionFromAction(
  action: VideoActorAction,
  mood: VideoMood
): VideoActorExpression {
  if (action === 'dance' || action === 'wave') return 'happy';
  if (action === 'jump' || action === 'fly' || action === 'cast-spell') return 'excited';
  if (action === 'run' || action === 'drive') return 'focused';
  if (mood === 'dramatic' || mood === 'stormy') return 'surprised';
  return 'happy';
}

export function resolveExportDimensions(
  aspectRatio: VideoAspectRatio,
  resolution: VideoResolution
): { width: number; height: number } {
  const baseShort = resolution === '1080p' ? 1080 : resolution === '720p' ? 720 : 540;
  if (aspectRatio === '9:16') {
    const height = Math.round((baseShort * 16) / 9);
    return { width: baseShort, height: height % 2 === 0 ? height : height + 1 };
  }
  if (aspectRatio === '1:1') {
    const square = resolution === '1080p' ? 1080 : resolution === '720p' ? 720 : 640;
    return { width: square, height: square };
  }
  const width = Math.round((baseShort * 16) / 9);
  return { width: width % 2 === 0 ? width : width + 1, height: baseShort };
}

export function computeLipSyncAperture(
  elapsedSeconds: number,
  isSpeaking: boolean,
  intensity: VideoAnimationIntensity = 'dynamic'
): number {
  if (!isSpeaking) return 0;
  const gain = intensity === 'subtle' ? 0.72 : intensity === 'cinematic' ? 1.15 : 1.0;
  const syllable = Math.abs(Math.sin(elapsedSeconds * 11.4));
  const stress = 0.55 + 0.45 * Math.sin(elapsedSeconds * 4.1 + 0.6);
  const pauseGate = Math.sin(elapsedSeconds * 1.9) > -0.78 ? 1 : 0.15;
  return Math.max(0.08, Math.min(1, syllable * stress * pauseGate * gain));
}

export interface CameraTransformGoal {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  rollZ: number;
  fov: number;
}

export function resolveCameraTransform(
  shot: VideoCameraShot,
  sceneProgress: number,
  elapsedSeconds: number,
  heroPos: { x: number; y: number; z: number; yaw: number },
  intensity: VideoAnimationIntensity = 'dynamic',
  aspectRatio: VideoAspectRatio = '16:9'
): CameraTransformGoal {
  const rawT = Math.max(0, Math.min(1, sceneProgress));
  // Smooth cinematic ease-in-out curve for Fluid Flow camera sweeps
  const t = rawT * rawT * (3 - 2 * rawT);
  const amp = intensity === 'subtle' ? 0.65 : intensity === 'cinematic' ? 1.32 : 1.0;
  const baseFov = aspectRatio === '9:16' ? 50 : aspectRatio === '1:1' ? 46 : 44;
  // Subtle optical handheld/breathing micro-drift (never robotic)
  const breathY = Math.sin(elapsedSeconds * 1.35) * 0.045 * amp;
  const breathX = Math.cos(elapsedSeconds * 0.95) * 0.05 * amp;

  switch (shot) {
    case 'first-person': {
      const fwdX = Math.sin(heroPos.yaw);
      const fwdZ = Math.cos(heroPos.yaw);
      const bob = Math.sin(elapsedSeconds * 5.8) * 0.065 * amp;
      return {
        camX: heroPos.x + fwdX * 0.45,
        camY: heroPos.y + 1.88 + bob,
        camZ: heroPos.z + fwdZ * 0.45,
        lookX: heroPos.x + fwdX * 8.5 + Math.sin(elapsedSeconds * 0.9) * 0.25,
        lookY: heroPos.y + 1.55 + bob * 0.5,
        lookZ: heroPos.z + fwdZ * 8.5,
        rollZ: Math.sin(elapsedSeconds * 2.4) * 0.014 * amp,
        fov: baseFov + 8,
      };
    }
    case 'handheld': {
      const shakeX =
        (Math.sin(elapsedSeconds * 3.9) * 0.16 + Math.cos(elapsedSeconds * 7.7) * 0.07) * amp;
      const shakeY =
        (Math.cos(elapsedSeconds * 4.4) * 0.12 + Math.sin(elapsedSeconds * 9.3) * 0.05) * amp;
      return {
        camX: heroPos.x * 0.72 - 2.6 * (1 - t) + shakeX,
        camY: heroPos.y + 1.75 + shakeY,
        camZ: heroPos.z + 6.2 - t * 1.4,
        lookX: heroPos.x + shakeX * 0.35,
        lookY: heroPos.y + 1.15 + shakeY * 0.35,
        lookZ: heroPos.z,
        rollZ: Math.sin(elapsedSeconds * 3.1) * 0.024 * amp,
        fov: baseFov - 2,
      };
    }
    case 'dolly-in': {
      return {
        camX: heroPos.x * 0.65 + (0.5 - t) * 1.8 + breathX,
        camY: heroPos.y + 2.35 - t * 0.6 + breathY,
        camZ: heroPos.z + 10.8 - t * 5.8 * Math.min(1.15, amp),
        lookX: heroPos.x * 0.92,
        lookY: heroPos.y + 1.22,
        lookZ: heroPos.z,
        rollZ: 0,
        fov: baseFov - t * 6.5 * amp,
      };
    }
    case 'tracking':
    case 'follow-hero': {
      const fwdX = Math.sin(heroPos.yaw);
      const fwdZ = Math.cos(heroPos.yaw);
      const chaseDist = 6.2;
      const sideOffset = -1.65 + t * 2.2;
      return {
        camX: heroPos.x - fwdX * chaseDist + sideOffset + breathX,
        camY: heroPos.y + 2.15 + Math.sin(t * Math.PI) * 0.45 * amp + breathY,
        camZ: heroPos.z - fwdZ * chaseDist * 0.35 + 5.4,
        lookX: heroPos.x + fwdX * 2.2,
        lookY: heroPos.y + 1.15,
        lookZ: heroPos.z + fwdZ * 1.8,
        rollZ: Math.sin(t * Math.PI) * 0.012 * amp,
        fov: baseFov + 2,
      };
    }
    case 'low-angle':
    case 'low-angle-push': {
      return {
        camX: heroPos.x + (0.5 - t) * 3.8 * amp + breathX,
        camY: Math.max(0.75, heroPos.y + 0.38 + breathY * 0.5),
        camZ: heroPos.z + 7.2 - t * 2.8,
        lookX: heroPos.x,
        lookY: heroPos.y + 1.55,
        lookZ: heroPos.z,
        rollZ: -0.025 * amp,
        fov: baseFov + 4 - t * 3.0,
      };
    }
    case 'aerial':
    case 'aerial-flyover': {
      const craneAng = -0.45 + t * 0.95;
      return {
        camX: Math.sin(craneAng) * 12.5 * amp + breathX,
        camY: 7.4 + Math.sin(t * Math.PI) * 2.2 * amp,
        camZ: Math.cos(craneAng) * 11.8 - t * 2.2,
        lookX: heroPos.x * 0.6,
        lookY: 1.05,
        lookZ: heroPos.z * 0.45,
        rollZ: Math.sin(t * Math.PI) * 0.02 * amp,
        fov: baseFov + 6,
      };
    }
    case 'zoom-sweep':
    case 'dialogue-pan': {
      return {
        camX: (-5.4 + t * 10.8) * amp + breathX,
        camY: 2.55 + Math.sin(t * Math.PI) * 0.55 + breathY,
        camZ: 8.2 - Math.sin(t * Math.PI) * 2.4,
        lookX: heroPos.x * 0.55,
        lookY: 1.2,
        lookZ: heroPos.z * 0.35,
        rollZ: 0,
        fov: baseFov - Math.sin(t * Math.PI) * 7.5 * amp,
      };
    }
    case 'orbit':
    case 'establish-orbit':
    default: {
      const ang = -0.82 + t * 1.64 * amp;
      return {
        camX: Math.sin(ang) * 11.4 + breathX,
        camY: 4.1 + Math.sin(t * Math.PI) * 1.15 * amp + breathY,
        camZ: Math.cos(ang) * 11.4,
        lookX: heroPos.x * 0.55,
        lookY: 1.18,
        lookZ: heroPos.z * 0.55,
        rollZ: 0,
        fov: baseFov + 2 - t * 3.5,
      };
    }
  }
}

export function enforceCharacterConsistency(scenes: VideoScene[]): VideoScene[] {
  if (scenes.length <= 1) return scenes;
  const leadRoleMap = new Map<
    VideoActorRole,
    { id: string; color: string; accentColor: string; scale: number }
  >();

  return scenes.map((scene) => {
    const updatedActors = (scene.actors || []).map((actor, idx) => {
      if (idx === 0) {
        const existing = leadRoleMap.get(actor.role);
        if (existing) {
          return {
            ...actor,
            id: existing.id,
            color: existing.color,
            accentColor: existing.accentColor,
            scale: existing.scale,
          };
        }
        leadRoleMap.set(actor.role, {
          id: actor.id,
          color: actor.color,
          accentColor: actor.accentColor,
          scale: actor.scale,
        });
      }
      return actor;
    });
    return { ...scene, actors: updatedActors };
  });
}

export function validateVideoStoryboardQuality(
  storyboard: VideoStoryboard
): VideoQualityReport {
  const warnings: string[] = [];
  const totalScenes = storyboard.scenes.length;
  let movingSceneCount = 0;
  let minTravelDistance = Number.POSITIVE_INFINITY;

  const seenLeadColors = new Map<VideoActorRole, string>();
  let characterConsistent = true;

  for (const scene of storyboard.scenes) {
    const lead = scene.actors?.[0];
    if (lead) {
      const prevColor = seenLeadColors.get(lead.role);
      if (prevColor && prevColor !== lead.color) {
        characterConsistent = false;
        warnings.push(`Lead ${lead.role} changed color in ${scene.title}`);
      } else {
        seenLeadColors.set(lead.role, lead.color);
      }
    }

    let maxDistInScene = 0;
    for (const actor of scene.actors || []) {
      const d = Math.hypot(
        (actor.endPos?.[0] ?? 0) - (actor.startPos?.[0] ?? 0),
        (actor.endPos?.[1] ?? 0) - (actor.startPos?.[1] ?? 0)
      );
      if (d > maxDistInScene) maxDistInScene = d;
    }

    if (maxDistInScene >= 1.5 || (scene.actors?.some((a) => a.action !== 'idle') ?? false)) {
      movingSceneCount += 1;
    } else {
      warnings.push(`Scene "${scene.title}" lacks actor motion`);
    }

    if (maxDistInScene < minTravelDistance) {
      minTravelDistance = maxDistInScene;
    }

    if (!scene.narration?.trim()) {
      warnings.push(`Scene "${scene.title}" has empty narration`);
    }
  }

  if (!Number.isFinite(minTravelDistance)) minTravelDistance = 0;

  return {
    passed: totalScenes > 0 && movingSceneCount === totalScenes && characterConsistent,
    movingSceneCount,
    totalScenes,
    characterConsistent,
    minTravelDistance: Math.round(minTravelDistance * 100) / 100,
    warnings,
  };
}

/* ==================== TEXT TO SPEECH STUDIO HELPERS ==================== */

export const GEMINI_VOICE_CATALOG: Array<{
  id: VoiceName;
  label: string;
  tone: string;
}> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm, balanced, crystal-clear' },
  { id: 'Puck', label: 'Puck', tone: 'Upbeat, bright, conversational' },
  { id: 'Charon', label: 'Charon', tone: 'Deep, calm, authoritative' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Bold, expressive, dramatic' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Crisp, friendly, energetic' },
];

export const TTS_STYLE_PRESETS: Array<{ id: string; label: string; style: string }> = [
  { id: 'natural', label: 'Natural Assistant', style: 'Clear, warm, articulate assistant' },
  { id: 'news', label: 'News Anchor', style: 'Clear, authoritative, well-paced broadcast news anchor' },
  { id: 'storyteller', label: 'Storyteller', style: 'Expressive, engaging fiction storyteller with natural pauses' },
  { id: 'documentary', label: 'Documentary', style: 'Calm, cinematic documentary narrator' },
  { id: 'tutor', label: 'Friendly Tutor', style: 'Patient, encouraging teacher explaining clearly' },
  { id: 'podcast', label: 'Enthusiastic Host', style: 'Bright, lively podcast host with warm energy' },
];

export function cleanTextForTts(rawText: string, maxChars = 2500): string {
  const safeMax = Math.max(100, maxChars);
  return (rawText || '')
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, safeMax);
}

export function parseDialogueLines(
  script: string,
  speakerAName = 'Alex',
  speakerBName = 'Sam'
): TtsDialogueTurn[] {
  const spkA = speakerAName.trim() || 'Alex';
  const spkB = speakerBName.trim() || 'Sam';
  const rawLines = cleanTextForTts(script, 2500)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const turns: TtsDialogueTurn[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const match = line.match(/^([A-Za-z][A-Za-z0-9 _-]{0,20}):\s*(.+)$/);
    if (match) {
      const label = match[1].trim();
      const content = match[2].trim();
      if (!content) continue;
      const resolvedSpeaker =
        label.toLowerCase() === spkA.toLowerCase()
          ? spkA
          : label.toLowerCase() === spkB.toLowerCase()
            ? spkB
            : turns.length % 2 === 0
              ? spkA
              : spkB;
      turns.push({ speaker: resolvedSpeaker, text: content });
    } else {
      turns.push({ speaker: i % 2 === 0 ? spkA : spkB, text: line });
    }
  }
  return turns.slice(0, 14);
}

/* ==================== 3D GAME STUDIO HELPERS ==================== */

export const GAME_STUDIO_PRESETS: GamePresetSpec[] = [
  {
    id: 'neon-drift',
    title: 'Midnight Apex Racing',
    genre: '3D Racing',
    creationKind: 'game',
    engine: 'threejs',
    cameraView: 'Chase Cam',
    difficulty: 'Balanced',
    prompt:
      'Build an ultra-realistic 3D street racing game with a sculpted multi-part metallic supercar, procedural asphalt highway, traffic rivals to dodge with AABB collisions, nitro boost orbs, turbo Web Audio SFX, speedometer HUD, and mobile touch steering + boost.',
  },
  {
    id: 'crystal-island',
    title: 'Emerald Cove Survival',
    genre: '3D Survival',
    creationKind: 'game',
    engine: 'threejs',
    cameraView: 'Third-Person',
    difficulty: 'Balanced',
    prompt:
      'Build an outdoor sunny sculpted 3D tropical coastal island survival game with palm trees, reflective ocean shore, glowing mineral crystals to collect, patrolling stone sentinels, jump & dash mechanics, daylight shadows, and touch thumbstick controls.',
  },
  {
    id: 'orbital-strike-3d',
    title: 'Orbital Strike 3D',
    genre: '3D Space Combat',
    creationKind: 'game',
    engine: 'threejs',
    cameraView: 'Chase Cam',
    difficulty: 'Balanced',
    prompt:
      'Build an ultra-realistic 3D deep-space starfighter combat game in Three.js with PBR metallic interceptor spacecraft, volumetric asteroid field, reflective orbital station, twin plasma cannons, AABB collision detection, synthesized Web Audio laser SFX, and responsive mobile touch joystick + fire/boost buttons.',
  },
  {
    id: 'open-world-crime-city',
    title: 'Neon Vice Crime City',
    genre: '3D Open World',
    creationKind: 'game',
    engine: 'threejs',
    cameraView: 'Third-Person',
    difficulty: 'Balanced',
    prompt:
      'Build an ultra-realistic 3D GTA style open-world action city with walkable streets, enterable sculpted sports cars, AI police chase cruisers, wanted stars, cash missions, blaster combat, minimap radar, and touch controls.',
  },
  {
    id: 'beat-sequencer-app',
    title: 'Beat Sequencer & Synth',
    genre: 'Web App',
    creationKind: 'webapp',
    engine: 'webapp',
    cameraView: 'Auto',
    difficulty: 'Balanced',
    prompt:
      'Build a functional multi-track reflective studio 16-step beat maker and Web Audio drum sequencer web app with Kick, Snare, Hi-Hat, Clap, Bassline tracks, BPM tempo slider, preset patterns, and local storage saving.',
  },
  {
    id: 'fullstack-booking-inventory',
    title: 'Full-Stack Inventory & API',
    genre: 'Express + SQLite',
    creationKind: 'webapp',
    engine: 'webapp',
    cameraView: 'Auto',
    difficulty: 'Balanced',
    prompt:
      'Build a full-stack Express API and SQLite database inventory and order management web app with REST CRUD endpoints, live chart analytics, search/status filters, and interactive item creation.',
  },
];

export function extractPlayableGameHtml(rawText: string): string {
  let text = (rawText || '').trim();
  if (!text) return '';

  // Strip surrounding markdown code fences if present
  const fenceMatch = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenceMatch && /<html|<!doctype/i.test(fenceMatch[1])) {
    text = fenceMatch[1].trim();
  } else {
    text = text
      .replace(/^```(?:html|xml)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  // If JSON wrapper slipped through with an "html" field, unwrap it cleanly
  if (text.startsWith('{') && /"html"\s*:/.test(text)) {
    try {
      const parsed = JSON.parse(text) as { html?: unknown };
      if (typeof parsed.html === 'string' && parsed.html.trim()) {
        text = parsed.html.trim();
      }
    } catch {
      // Ignore JSON parse errors and continue HTML boundary scan
    }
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

  return text.trim();
}

export function extractGameMetadataFromHtml(
  html: string,
  fallbackTitle = 'Untitled 3D Game'
): { title: string; summary: string } {
  const cleanFallback = fallbackTitle.trim() || 'Untitled 3D Game';
  const titleMatch = html.match(/<title>([^<]{1,90})<\/title>/i);
  const summaryComment = html.match(/<!--\s*SUMMARY:\s*([\s\S]{1,280}?)\s*-->/i);

  const rawTitle = titleMatch?.[1]?.replace(/\s+/g, ' ').trim();
  const title = rawTitle && rawTitle.length > 1 ? rawTitle : cleanFallback;
  const summary =
    summaryComment?.[1]?.replace(/\s+/g, ' ').trim() ||
    `Interactive Three.js 3D single-file HTML game ready to play in desktop or mobile view.`;

  return { title, summary };
}

export function validatePlayableGameHtml(html: string): GameQualitySummary {
  const source = (html || '').trim();
  const lower = source.toLowerCase();

  const validHtml =
    (lower.includes('<html') || lower.includes('<!doctype html')) &&
    lower.includes('</html>') &&
    (lower.includes('<script') || lower.includes('<body'));

  const usesThreeJs =
    /three(?:\.min|\.module)?\.js|from\s+['"]three['"]|new\s+THREE\./i.test(source);

  const hasTouchControls =
    /touchstart|pointerdown|joystick|thumbstick|touch-action/i.test(source);

  const hasDeltaTime =
    /getDelta|requestAnimationFrame|performance\.now|setInterval/i.test(source);

  const hasCollisionLogic =
    /Box3|intersectsBox|collide|collision|aabb|distanceTo|Math\.hypot/i.test(source);

  const lineCount = source ? source.split('\n').length : 0;

  return {
    validHtml,
    usesThreeJs,
    hasTouchControls,
    hasDeltaTime,
    hasCollisionLogic,
    lineCount,
  };
}

export function repairGeneratedThreeJsHtml(html: string): string {
  let safeHtml = (html || '').trim();
  if (!safeHtml) return safeHtml;

  // Skip Three.js DOM rewrites for standard HTML5 Web Apps or 2D Canvas apps without THREE.
  if (!/THREE\.|three(?:\.min|\.module)?\.js|from\s+['"]three['"]/i.test(safeHtml)) {
    return safeHtml;
  }

  // 1. Strip accidental invalid Three.js audio addon imports that fail CORS in sandboxed srcdoc
  safeHtml = safeHtml.replace(
    /import\s*\{[^}]*AudioContext[^}]*\}\s*from\s*['"][^'"]*three\/addons\/[^'"]*['"]\s*;?/gi,
    'const _NativeAudioCtx = window.AudioContext || window.webkitAudioContext;'
  );

  // 2. Ensure <script> blocks containing ES module imports have type="module"
  safeHtml = safeHtml.replace(
    /<script(?![^>]*\btype\s*=)([^>]*)>([\s\S]*?)<\/script>/gi,
    (full, attrs: string, body: string) => {
      if (/\bimport\s+(?:[\w*{}\s,]+\s+from\s+)?['"][^'"]+['"]/.test(body)) {
        return `<script type="module"${attrs}>${body}</script>`;
      }
      return full;
    }
  );

  // 3. Fix wrong PMREMGenerator argument (e.g. new THREE.PMREMGenerator(new RoomEnvironment()))
  safeHtml = safeHtml.replace(
    /new\s+THREE\.PMREMGenerator\s*\(\s*new\s+RoomEnvironment\s*\([^)]*\)\s*\)/g,
    'new THREE.PMREMGenerator(renderer)'
  );
  safeHtml = safeHtml.replace(
    /new\s+THREE\.PMREMGenerator\s*\(\s*scene\s*\)/g,
    'new THREE.PMREMGenerator(renderer)'
  );

  // 4. Fix mistaken CanvasTexture(canvas, THREE.SRGBColorSpace) 2nd-arg colorSpace bug
  safeHtml = safeHtml.replace(
    /new\s+THREE\.CanvasTexture\s*\(\s*([^,)]+)\s*,\s*THREE\.SRGBColorSpace\s*\)/g,
    '((t)=>{t.colorSpace=THREE.SRGBColorSpace;return t;})(new THREE.CanvasTexture($1))'
  );

  // 5. Guard against null/canvas container targets when mounting renderer.domElement
  safeHtml = safeHtml.replace(
    /document\.(getElementById|querySelector)\s*\(\s*(['"][^'"]+['"])\s*\)\s*\.appendChild\s*\(\s*([a-zA-Z_$][\w$]*\.domElement)\s*\)/g,
    (_m, method: string, selector: string, domEl: string) =>
      `((function(el){ if(el && el.tagName !== 'CANVAS'){ el.appendChild(${domEl}); } else { document.body.appendChild(${domEl}); } })(document.${method}(${selector})))`
  );

  // 6. Ensure renderer.setSize is called if omitted before mounting renderer.domElement
  if (!/\.setSize\s*\(/i.test(safeHtml)) {
    safeHtml = safeHtml.replace(
      /(\b([a-zA-Z_$][\w$]*)\.domElement\b)/,
      (m, _full, varName: string) => `(${varName}.setSize(window.innerWidth, window.innerHeight), ${m})`
    );
  }

  // 7. Guard DOM event bindings & audioContext suspend/resume against missing optional HUD elements
  safeHtml = safeHtml.replace(
    /document\.(getElementById|querySelector)\s*\(([^)]+)\)\s*\.addEventListener\s*\(/g,
    'document.$1($2)?.addEventListener('
  );
  safeHtml = safeHtml.replace(
    /\baudioContext\.(suspend|resume)\s*\(/g,
    'audioContext?.$1('
  );

  // 8. Remove orphan unused <canvas id="..."></canvas> when WebGLRenderer creates its own canvas (preserve HUD minimaps)
  if (/new\s+THREE\.WebGLRenderer\s*\(\s*\{(?![^}]*\bcanvas\s*:)/i.test(safeHtml)) {
    safeHtml = safeHtml.replace(/<canvas\b[^>]*>\s*<\/canvas>/gi, (match) =>
      /gta-minimap/i.test(match) ? match : ''
    );
  }

  // 9. Strip accidental CSS backdrop-filter over WebGL canvas & keep HUD overlays layered cleanly above it
  safeHtml = safeHtml.replace(/(?:-webkit-)?backdrop-filter\s*:[^;}{]+;?/gi, '');
  if (!safeHtml.includes('/* nx-layer-fix */') && /<\/head>/i.test(safeHtml)) {
    safeHtml = safeHtml.replace(
      /<\/head>/i,
      `<style>/* nx-layer-fix */ canvas:not(.gta-minimap):not(.nx-inline-3d){position:fixed;inset:0;z-index:0;display:block;} #hud,#ui,#overlay,#game-over,.hud,.thumbstick,.action-button,#thumbstick,#action-button,#mute-button,#restart-button,#gta-minimap{z-index:20;}</style></head>`
    );
  }

  return safeHtml;
}

export function injectPreviewSafetyWrapper(html: string): string {
  const source = (html || '').trim();
  if (!source) {
    return `<!DOCTYPE html><html><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#09111f;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px;"><div><h2 style="margin:0 0 8px;font-size:16px;">No Game Source Yet</h2><p style="margin:0;font-size:13px;color:#94a3b8;">Build a game or web app in the Builder tab first, then open Preview.</p></div></body></html>`;
  }

  let safeHtml = repairGeneratedThreeJsHtml(source);
  if (!safeHtml.includes('id="nx-storage-shim"')) {
    const storageShim = `<script id="nx-storage-shim">(function(){function m(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null;},setItem:function(k,v){d[String(k)]=String(v);},removeItem:function(k){delete d[String(k)];},clear:function(){d={};},key:function(i){return Object.keys(d)[i]||null;},get length(){return Object.keys(d).length;}};}try{var a=window.localStorage;void a.length;}catch(e){try{Object.defineProperty(window,'localStorage',{configurable:true,value:m()});}catch(_){}}try{var b=window.sessionStorage;void b.length;}catch(e){try{Object.defineProperty(window,'sessionStorage',{configurable:true,value:m()});}catch(_){}}})();</script>`;
    if (/<head[^>]*>/i.test(safeHtml)) {
      safeHtml = safeHtml.replace(/<head([^>]*)>/i, `<head$1>${storageShim}`);
    } else if (/<html[^>]*>/i.test(safeHtml)) {
      safeHtml = safeHtml.replace(/<html([^>]*)>/i, `<html$1><head>${storageShim}</head>`);
    } else {
      safeHtml = `${storageShim}${safeHtml}`;
    }
  }

  // Non-canvas functional Web Apps and inline 3D Showcase Websites render pure DOM immediately without a full-screen 3D boot guard.
  const isInlineShowcaseSite = /nx-inline-3d|fullbleed-site/i.test(safeHtml);
  const isThreeJsScene =
    !isInlineShowcaseSite &&
    /new\s+THREE\.WebGLRenderer|from\s+['"]three['"]|three(?:\.min|\.module)?\.js/i.test(safeHtml);
  const needsCanvasGuard = !isInlineShowcaseSite && (isThreeJsScene || /<canvas\b/i.test(safeHtml));
  if (!needsCanvasGuard) {
    return safeHtml;
  }

  // If wrapper already injected, return as-is
  if (safeHtml.includes('id="nx-boot-guard"')) {
    return safeHtml;
  }

  const bootTitle = isThreeJsScene ? 'Loading 3D Game Engine...' : 'Loading Canvas Studio...';
  const bootSub = isThreeJsScene
    ? 'Initializing Three.js scene and controls'
    : 'Initializing interactive canvas';

  const safetyOverlay = `
<div id="nx-boot-guard" style="position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#09111f;color:#f8fafc;font-family:system-ui,sans-serif;padding:24px;text-align:center;transition:opacity .25s ease;">
  <div id="nx-boot-spinner" style="width:28px;height:28px;border:3px solid rgba(56,189,248,.25);border-top-color:#38bdf8;border-radius:50%;animation:nxspin .8s linear infinite;"></div>
  <div id="nx-boot-title" style="font-size:14px;font-weight:600;">${bootTitle}</div>
  <div id="nx-boot-sub" style="font-size:12px;color:#94a3b8;max-width:320px;">${bootSub}</div>
</div>
<style>@keyframes nxspin{to{transform:rotate(360deg)}}</style>
<script>
(function(){
  var guard=document.getElementById('nx-boot-guard');
  var title=document.getElementById('nx-boot-title');
  var sub=document.getElementById('nx-boot-sub');
  var spin=document.getElementById('nx-boot-spinner');
  var failed=false;
  function showErr(msg){
    failed=true;
    if(!guard)return;
    guard.style.display='flex';
    guard.style.opacity='1';
    if(spin)spin.style.display='none';
    if(title)title.textContent='Preview Notice';
    if(sub)sub.textContent=msg||'Script failed to initialize. Click Restart or rebuild in Builder.';
  }
  window.addEventListener('error',function(e){
    var m=(e&&e.message)||'Script load error';
    if(!document.querySelector('canvas')) showErr(m);
  });
  window.addEventListener('unhandledrejection',function(e){
    var m=(e&&e.reason&&e.reason.message)||String((e&&e.reason)||'');
    if(m && !document.querySelector('canvas')) showErr(m);
  });
  var checks=0;
  function pollCanvas(){
    if(failed)return;
    var c=document.querySelector('canvas:not(.gta-minimap)')||document.querySelector('canvas');
    if(c && c.width>0 && c.height>0){
      if(guard){
        guard.style.opacity='0';
        setTimeout(function(){ if(guard) guard.style.display='none'; },260);
      }
      return;
    }
    checks++;
    if(checks>240){
      showErr('Canvas timed out while initializing. Click Restart or rebuild in Builder.');
      return;
    }
    requestAnimationFrame(pollCanvas);
  }
  requestAnimationFrame(pollCanvas);
})();
</script>`;

  if (/<body[^>]*>/i.test(safeHtml)) {
    return safeHtml.replace(/<body([^>]*)>/i, `<body$1>${safetyOverlay}`);
  }
  return `${safetyOverlay}${safeHtml}`;
}

/* ==================== MULTI-ENGINE & GITHUB PUBLISH HELPERS ==================== */

export interface EngineCatalogSpec {
  id: GameTargetEngine;
  label: string;
  shortLabel: string;
  language: string;
  fileExt: string;
  supportsWebPreview: boolean;
}

export const GAME_ENGINE_CATALOG: EngineCatalogSpec[] = [
  {
    id: 'threejs',
    label: 'Three.js 3D (WebGL)',
    shortLabel: 'Three.js 3D',
    language: 'HTML5 / Three.js',
    fileExt: 'html',
    supportsWebPreview: true,
  },
  {
    id: 'unity',
    label: 'Unity Engine (C#)',
    shortLabel: 'Unity C#',
    language: 'C#',
    fileExt: 'cs',
    supportsWebPreview: true,
  },
  {
    id: 'unreal',
    label: 'Unreal Engine 5 (C++)',
    shortLabel: 'Unreal Engine 5',
    language: 'C++ / Python',
    fileExt: 'cpp',
    supportsWebPreview: true,
  },
  {
    id: 'canvas2d',
    label: 'HTML5 2D Canvas',
    shortLabel: 'HTML5 2D Canvas',
    language: 'HTML5 / 2D Canvas',
    fileExt: 'html',
    supportsWebPreview: true,
  },
  {
    id: 'webapp',
    label: 'Full Web App (HTML/CSS/JS)',
    shortLabel: 'Full Web App',
    language: 'HTML5 / CSS / JS',
    fileExt: 'html',
    supportsWebPreview: true,
  },
  {
    id: 'blender',
    label: 'Blender 3D (Python bpy)',
    shortLabel: 'Blender Python (bpy)',
    language: 'Python (bpy)',
    fileExt: 'py',
    supportsWebPreview: true,
  },
];

const LEGACY_ENGINE_SPECS: EngineCatalogSpec[] = [
  {
    id: 'roblox',
    label: 'Roblox Studio (Luau)',
    shortLabel: 'Roblox Luau',
    language: 'Luau',
    fileExt: 'luau',
    supportsWebPreview: true,
  },
];

export function getEngineSpec(engine?: GameTargetEngine | string): EngineCatalogSpec {
  return (
    GAME_ENGINE_CATALOG.find((e) => e.id === engine) ||
    LEGACY_ENGINE_SPECS.find((e) => e.id === engine) ||
    GAME_ENGINE_CATALOG[0]
  );
}

export function inferEngineLanguageFromPath(
  filePath: string,
  engine: GameTargetEngine
): string {
  const lower = (filePath || '').toLowerCase();
  if (lower.endsWith('.cs')) return 'csharp';
  if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.h') || lower.endsWith('.hpp')) return 'cpp';
  if (lower.endsWith('.luau') || lower.endsWith('.lua')) return 'lua';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.jsx')) return 'javascript';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.sql')) return 'sql';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.json') || lower.endsWith('.uproject')) return 'json';
  if (lower.endsWith('.ini') || lower.endsWith('.env') || lower.endsWith('.env.example')) return 'text';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (engine === 'unity') return 'csharp';
  if (engine === 'unreal') return 'cpp';
  if (engine === 'roblox') return 'lua';
  if (engine === 'blender') return 'python';
  return 'html';
}

export function extractMultiFileProject(
  rawText: string,
  engine: GameTargetEngine,
  creationKind: StudioCreationMode,
  fallbackTitle = 'NEXORA 3D Project'
): {
  title: string;
  summary: string;
  setupGuide: string;
  files: StudioScriptFile[];
} {
  let text = (rawText || '').trim();

  const titleMatch = text.match(/<!--\s*TITLE:\s*([\s\S]{1,100}?)\s*-->/i);
  const summaryMatch = text.match(/<!--\s*SUMMARY:\s*([\s\S]{1,320}?)\s*-->/i);
  const setupMatch = text.match(/<!--\s*SETUP:\s*([\s\S]{1,800}?)\s*-->/i);

  const title = titleMatch?.[1]?.replace(/\s+/g, ' ').trim() || fallbackTitle;
  const engineSpec = getEngineSpec(engine);
  const summary =
    summaryMatch?.[1]?.replace(/\s+/g, ' ').trim() ||
    `Generated complete ${engineSpec.shortLabel} ${creationKind === 'video3d' ? '3D animation/video' : creationKind === 'webapp' ? 'web app' : 'game'} scripts.`;
  const setupGuide = setupMatch?.[1]?.replace(/\s+/g, ' ').trim() || '';

  // Remove top-level metadata comment markers before splitting file blocks
  text = text
    .replace(/<!--\s*(?:TITLE|SUMMARY|SETUP):[\s\S]*?-->/gi, '')
    .trim();

  const fileHeaderRegex = /^===\s*FILE:\s*([^\n=]+?)\s*===\s*$/gm;
  const matches = [...text.matchAll(fileHeaderRegex)];

  const files: StudioScriptFile[] = [];
  if (matches.length > 0) {
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const rawPath = (m[1] || '').trim().replace(/^['"`]|['"`]$/g, '');
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
      let content = text.slice(start, end).trim();
      content = content
        .replace(/^```[a-zA-Z0-9_-]*\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      if (!rawPath || !content) continue;
      files.push({
        path: rawPath,
        language: inferEngineLanguageFromPath(rawPath, engine),
        content,
      });
    }
  }

  if (files.length === 0 && text.length > 20) {
    const cleanedSingle = text
      .replace(/^```[a-zA-Z0-9_-]*\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const defaultPath =
      engine === 'unity'
        ? creationKind === 'video3d'
          ? 'Assets/Scripts/CinematicDirector.cs'
          : 'Assets/Scripts/GameController.cs'
        : engine === 'unreal'
          ? creationKind === 'video3d'
            ? 'Source/NexoraCinema/CinematicDirector.cpp'
            : 'Source/NexoraGame/NexoraCharacter.cpp'
          : engine === 'roblox'
            ? creationKind === 'video3d'
              ? 'StarterPlayer/StarterPlayerScripts/CutsceneDirector.client.luau'
              : 'ServerScriptService/GameManager.server.luau'
            : engine === 'blender'
              ? creationKind === 'video3d'
                ? 'scripts/render_3d_animation.py'
                : 'scripts/scene_builder.py'
              : 'index.html';

    if (cleanedSingle.length > 20) {
      files.push({
        path: defaultPath,
        language: inferEngineLanguageFromPath(defaultPath, engine),
        content: cleanedSingle,
      });
    }
  }

  return { title, summary, setupGuide, files };
}

export function validateStudioProjectOutput(
  engine: GameTargetEngine,
  html: string,
  files: StudioScriptFile[] = []
): GameQualitySummary {
  if (engine === 'threejs' || engine === 'canvas2d' || engine === 'webapp') {
    return validatePlayableGameHtml(html);
  }

  const combined = files.map((f) => f.content).join('\n');
  const lineCount = combined ? combined.split('\n').length : 0;
  const hasContent = files.length > 0 && combined.trim().length > 80;

  return {
    validHtml: hasContent,
    usesThreeJs: false,
    hasTouchControls:
      /UserInputService|TouchEnabled|Input\.touchCount|Touch|Joystick|Gamepad|EnhancedInput|virtualMoveInput/i.test(combined),
    hasDeltaTime:
      /Time\.deltaTime|FixedDeltaTime|DeltaTime|Heartbeat|RenderStepped|dt|frame_set|fps|keyframe_insert/i.test(
        combined
      ),
    hasCollisionLogic:
      /OnCollision|OnTrigger|CharacterController|UCharacterMovementComponent|UCapsuleComponent|USpringArmComponent|Raycast|BoxCollider|Touched|Workspace|bmesh|rigidbody|FMath::Clamp/i.test(
        combined
      ),
    lineCount,
  };
}

export function sanitizeGithubRepoName(rawName: string): string {
  const cleaned = (rawName || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (!cleaned || !/[a-z0-9]/.test(cleaned)) {
    return `nexora-project-${Date.now().toString(36)}`;
  }
  return cleaned;
}

export function sanitizeDeployFilePath(rawPath: string): string | null {
  const normalized = (rawPath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .trim();
  if (!normalized || normalized.includes('..') || normalized.startsWith('.git/')) {
    return null;
  }
  const safeSegments = normalized
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => Boolean(seg && seg !== '.' && seg !== '..'));
  if (safeSegments.length === 0) return null;
  return safeSegments.join('/');
}

export function buildGithubPagesUrl(owner: string, repoName: string): string {
  const safeOwner = (owner || '').trim();
  const safeRepo = sanitizeGithubRepoName(repoName);
  if (safeOwner && safeRepo === `${safeOwner.toLowerCase()}.github.io`) {
    return `https://${safeOwner}.github.io/`;
  }
  return `https://${safeOwner}.github.io/${safeRepo}/`;
}

function escapeHtmlBasic(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildShowcaseIndexHtml(params: {
  title: string;
  summary: string;
  engine: GameTargetEngine;
  creationKind: StudioCreationMode;
  files: StudioScriptFile[];
  setupGuide?: string;
}): string {
  const spec = getEngineSpec(params.engine);
  const titleSafe = escapeHtmlBasic(params.title || 'NEXORA 3D Project');
  const summarySafe = escapeHtmlBasic(params.summary || '');
  const setupSafe = escapeHtmlBasic(
    params.setupGuide ||
      `Open the scripts below inside ${spec.label} to run and customize your ${params.creationKind === 'video3d' ? '3D animation' : '3D game'}.`
  );

  const fileCards = params.files
    .map(
      (f, idx) => `<section class="card">
  <div class="card-head">
    <strong>${escapeHtmlBasic(f.path)}</strong>
    <button type="button" class="copy-btn" data-copy-idx="${idx}">Copy</button>
  </div>
  <pre><code id="code-${idx}">${escapeHtmlBasic(f.content)}</code></pre>
</section>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${titleSafe}</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #090d16; color: #e2e8f0; line-height: 1.55; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 36px 20px 64px; }
    .meta { font-size: 13px; color: #38bdf8; margin-bottom: 6px; }
    h1 { margin: 0 0 10px; font-size: 28px; color: #ffffff; }
    .summary { color: #94a3b8; margin: 0 0 20px; }
    .setup { background: #101726; border: 1px solid #1e293b; border-radius: 12px; padding: 14px 16px; margin-bottom: 24px; font-size: 14px; color: #cbd5e1; }
    .card { background: #0d1321; border: 1px solid #1e293b; border-radius: 12px; overflow: hidden; margin-bottom: 18px; }
    .card-head { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-bottom: 1px solid #1e293b; background: #101726; font-size: 13px; }
    button { background: #2563eb; color: #fff; border: 0; border-radius: 8px; padding: 5px 12px; font-size: 12px; font-weight: 600; cursor: pointer; }
    button:hover { background: #1d4ed8; }
    pre { margin: 0; padding: 14px; overflow-x: auto; font-size: 12.5px; color: #e2e8f0; }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="meta">${escapeHtmlBasic(spec.label)} · ${params.creationKind === 'video3d' ? '3D Video / Animation' : '3D Game'}</div>
    <h1>${titleSafe}</h1>
    <p class="summary">${summarySafe}</p>
    <div class="setup"><strong>Run Guide:</strong> ${setupSafe}</div>
    ${fileCards}
  </main>
  <script>
    document.querySelectorAll('.copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = btn.getAttribute('data-copy-idx');
        var el = document.getElementById('code-' + idx);
        if (!el || !navigator.clipboard) return;
        navigator.clipboard.writeText(el.textContent || '');
      });
    });
  </script>
</body>
</html>`;
}

/* ==================== AUTO CAMERA & AI EDITING STUDIO HELPERS ==================== */

export function inferAutoGameCamera(
  prompt: string
): Exclude<GameCameraView, 'Auto'> {
  const lower = (prompt || '').toLowerCase();
  if (
    /\b(car|racing|race|drift|truck|bike|motorcycle|highway|rally|plane|jet|flight|spaceship|starship|boat|speedboat)\b/.test(
      lower
    )
  ) {
    return 'Chase Cam';
  }
  if (
    /\b(first[- ]?person|fps|cockpit|rooftop|parkour|mirror|horror|maze|shooter|sniper|vr)\b/.test(
      lower
    )
  ) {
    return 'First-Person';
  }
  if (
    /\b(isometric|top[- ]?down|strategy|tower[- ]?defense|city[- ]?builder|tycoon|rts|tactics|chess|board|diablo)\b/.test(
      lower
    )
  ) {
    return 'Isometric 3D';
  }
  return 'Third-Person';
}

export const DEFAULT_IMAGE_EDIT_ADJUSTMENTS: ImageEditAdjustments = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hueRotate: 0,
  sepia: 0,
  blur: 0,
  vignette: 0,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  caption: '',
  captionPosition: 'bottom',
};

export const PHOTO_EDIT_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<ImageEditAdjustments>;
}> = [
  { id: 'original', label: 'Original', patch: { ...DEFAULT_IMAGE_EDIT_ADJUSTMENTS } },
  {
    id: 'cinema',
    label: 'Cinema Teal',
    patch: { brightness: 104, contrast: 122, saturate: 118, hueRotate: -8, sepia: 8, vignette: 35, blur: 0 },
  },
  {
    id: 'vivid',
    label: 'Vivid HDR',
    patch: { brightness: 108, contrast: 118, saturate: 148, hueRotate: 4, sepia: 0, vignette: 18, blur: 0 },
  },
  {
    id: 'noir',
    label: 'Noir B&W',
    patch: { brightness: 102, contrast: 138, saturate: 0, hueRotate: 0, sepia: 12, vignette: 52, blur: 0 },
  },
  {
    id: 'vintage',
    label: 'Warm Film',
    patch: { brightness: 104, contrast: 110, saturate: 90, hueRotate: 8, sepia: 46, vignette: 36, blur: 0 },
  },
  {
    id: 'cyber',
    label: 'Cyber Glow',
    patch: { brightness: 106, contrast: 126, saturate: 165, hueRotate: -22, sepia: 0, vignette: 42, blur: 0 },
  },
];

export function buildCssFilterString(adj: Pick<ImageEditAdjustments, 'brightness' | 'contrast' | 'saturate' | 'hueRotate' | 'sepia' | 'blur'>): string {
  const b = Math.max(20, Math.min(220, Math.round(adj.brightness)));
  const c = Math.max(20, Math.min(220, Math.round(adj.contrast)));
  const s = Math.max(0, Math.min(260, Math.round(adj.saturate)));
  const h = Math.max(-180, Math.min(180, Math.round(adj.hueRotate)));
  const sp = Math.max(0, Math.min(100, Math.round(adj.sepia)));
  const bl = Math.max(0, Math.min(16, Number(adj.blur) || 0));
  return `brightness(${b}%) contrast(${c}%) saturate(${s}%) hue-rotate(${h}deg) sepia(${sp}%) blur(${bl}px)`;
}

export function reorderVideoScene(
  scenes: VideoScene[],
  fromIdx: number,
  toIdx: number
): VideoScene[] {
  if (
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= scenes.length ||
    toIdx >= scenes.length ||
    fromIdx === toIdx
  ) {
    return scenes;
  }
  const next = [...scenes];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function applySceneEditPatch(
  board: VideoStoryboard,
  sceneId: string,
  patch: Partial<VideoScene>
): VideoStoryboard {
  const nextScenes = board.scenes.map((sc) => {
    if (sc.id !== sceneId) return sc;
    const duration =
      typeof patch.durationSeconds === 'number' && Number.isFinite(patch.durationSeconds)
        ? Math.max(3, Math.min(180, Math.round(patch.durationSeconds)))
        : sc.durationSeconds;
    return {
      ...sc,
      ...patch,
      durationSeconds: duration,
    };
  });
  const totalDurationSeconds = nextScenes.reduce(
    (sum, s) => sum + Math.max(3, s.durationSeconds),
    0
  );
  const updated: VideoStoryboard = {
    ...board,
    scenes: nextScenes,
    totalDurationSeconds,
  };
  return {
    ...updated,
    qualityReport: validateVideoStoryboardQuality(updated),
  };
}

export function duplicateVideoScene(
  board: VideoStoryboard,
  sceneId: string
): VideoStoryboard {
  const idx = board.scenes.findIndex((s) => s.id === sceneId);
  if (idx < 0) return board;
  const orig = board.scenes[idx];
  const clone: VideoScene = {
    ...orig,
    id: `scene_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: `${orig.title} (Cut)`,
    actors: orig.actors.map((a) => ({ ...a })),
    props: orig.props.map((p) => ({ ...p })),
    elements: orig.elements.map((e) => ({ ...e })),
    keyPoints: orig.keyPoints ? [...orig.keyPoints] : undefined,
  };
  const nextScenes = [
    ...board.scenes.slice(0, idx + 1),
    clone,
    ...board.scenes.slice(idx + 1),
  ];
  const totalDurationSeconds = nextScenes.reduce(
    (sum, s) => sum + Math.max(3, s.durationSeconds),
    0
  );
  const updated: VideoStoryboard = {
    ...board,
    scenes: nextScenes,
    totalDurationSeconds,
  };
  return {
    ...updated,
    qualityReport: validateVideoStoryboardQuality(updated),
  };
}

export function deleteVideoScene(
  board: VideoStoryboard,
  sceneId: string
): VideoStoryboard {
  if (board.scenes.length <= 1) return board;
  const nextScenes = board.scenes.filter((s) => s.id !== sceneId);
  const totalDurationSeconds = nextScenes.reduce(
    (sum, s) => sum + Math.max(3, s.durationSeconds),
    0
  );
  const updated: VideoStoryboard = {
    ...board,
    scenes: nextScenes,
    totalDurationSeconds,
  };
  return {
    ...updated,
    qualityReport: validateVideoStoryboardQuality(updated),
  };
}


