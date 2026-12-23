export type ToolId =
  | 'chat'
  | 'video'
  | 'game'
  | 'prisma3d'
  | 'editor'
  | 'history'
  | 'image'
  | 'image_pro'
  | 'music'
  | 'ebook'
  | 'coding'
  | 'homework'
  | 'story'
  | 'youtube'
  | 'translator'
  | 'summarizer'
  | 'tts'
  | 'voice'
  | 'brainstorming'
  | 'admin';

export interface AccountCreditRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  creditTenths: number;
  isUnlimited?: boolean;
  banUntil: number | null; // null = active, -1 = permanent, >0 = epoch ms expiry
  banReason?: string;
  totalChatsUsed: number;
  totalAppsBuilt: number;
  createdAt: number;
  updatedAt: number;
}

export interface PaymentRequestRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  creditsAmount: number;
  amountInr: number;
  confirmationId: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAt: number;
  resolvedAt?: number;
}

export type AppLanguage = 'English' | 'Hindi' | 'Hinglish';

export type ResponseStyle =
  | 'Balanced'
  | 'Simple & Easy'
  | 'Detailed & Technical'
  | 'Concise'
  | 'Friendly Tutor';

export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type TtsProvider = 'gemini' | 'elevenlabs';

export interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category?: string;
  description?: string;
}

export type TtsSpeechMode = 'single' | 'dialogue';

export interface TtsDialogueTurn {
  speaker: string;
  text: string;
}

export interface TtsClipRecord {
  id: string;
  title: string;
  text: string;
  provider: TtsProvider;
  mode: TtsSpeechMode;
  voiceLabel: string;
  style: string;
  audioUrl: string;
  mimeType: string;
  createdAt: number;
}

export type MusicGenre =
  | 'Lo-Fi Chill'
  | 'Desi Pop / Bollywood'
  | 'Synthwave'
  | 'Cinematic Orchestral'
  | 'Trap / Hip-Hop'
  | 'EDM / House'
  | 'Acoustic Indie'
  | 'Ambient Meditation';

export type MusicMood =
  | 'Uplifting'
  | 'Melancholic'
  | 'Energetic'
  | 'Romantic'
  | 'Dark & Suspense'
  | 'Peaceful'
  | 'Heroic';

export type MusicScale = 'major' | 'minor' | 'dorian' | 'pentatonic' | 'harmonicMinor';

export type MusicDrumPattern =
  | 'boom_bap'
  | 'desi_dholak'
  | 'synthwave'
  | 'orchestral'
  | 'trap_808'
  | 'four_on_floor'
  | 'acoustic'
  | 'ambient';

export type MusicLeadVoice = 'piano' | 'synth' | 'pluck' | 'sitar' | 'bells' | 'strings';

export interface MusicSectionPlan {
  name: 'Intro' | 'Verse' | 'Chorus' | 'Bridge' | 'Outro';
  bars: number;
  energy: number;
  layers: Array<'drums' | 'bass' | 'chords' | 'melody'>;
}

export interface MusicBlueprint {
  id: string;
  title: string;
  prompt: string;
  genre: MusicGenre;
  mood: MusicMood;
  bpm: number;
  musicalKey: string;
  scale: MusicScale;
  chords: number[][];
  chordLabels: string[];
  motifOffsets: number[];
  bassRootOffsets: number[];
  drumPattern: MusicDrumPattern;
  leadVoice: MusicLeadVoice;
  sections: MusicSectionPlan[];
  durationSeconds: number;
  instrumentalOnly: boolean;
  lyrics: string;
  productionNotes: string;
  palette: [string, string];
  modelLabel: string;
  createdAt: number;
}

export interface MusicStemGains {
  drums: number;
  bass: number;
  chords: number;
  melody: number;
}

export interface GeneratedMusicTrack extends MusicBlueprint {
  audioUrl?: string;
  mimeType: string;
  durationActual: number;
}

export type BookFormatMode = 'ebook_and_paperback' | 'kindle_ebook' | 'paperback';

export type BookGenre =
  | 'Self-Help & Mindset'
  | 'Business & Entrepreneurship'
  | 'Sci-Fi & Cyberpunk'
  | 'Fantasy & Adventure'
  | 'Romance & Drama'
  | 'Thriller & Mystery'
  | 'Biography & Memoir'
  | 'Children & Illustrated'
  | 'Academic & Study Guide'
  | 'Poetry & Literature';

export type PaperbackTrimSize = '5x8' | '5.5x8.5' | '6x9' | '8.5x11';

export type PaperbackPaperType = 'white' | 'cream' | 'color';

export type BookCoverTheme =
  | 'Editorial Noir'
  | 'Minimalist Serif'
  | 'Golden Horizon'
  | 'Cyberpunk Neon'
  | 'Botanical Sage'
  | 'Royal Crimson';

export interface BookChapter {
  id: string;
  number: number;
  title: string;
  summary: string;
  content: string;
  wordCount: number;
}

export interface BookTitleIdea {
  title: string;
  subtitle: string;
  hook: string;
}

export interface KdpMetadata {
  language: string;
  title: string;
  subtitle: string;
  seriesName: string;
  seriesNumber: string;
  editionNumber: string;
  authorFirstName: string;
  authorLastName: string;
  penName: string;
  descriptionHtml: string;
  descriptionPlain: string;
  keywords: string[];
  bisacCategories: string[];
  readingAgeMin: string;
  readingAgeMax: string;
  primaryMarketplace: 'Amazon.com' | 'Amazon.in' | 'Amazon.co.uk';
  publishingRights: 'own_copyright' | 'public_domain';
  adultContent: boolean;
  trimSize: PaperbackTrimSize;
  paperType: PaperbackPaperType;
  bleed: boolean;
  estimatedPageCount: number;
  spineWidthInches: number;
  coverWrapWidthInches: number;
  coverWrapHeightInches: number;
}

export interface GeneratedBookProject {
  id: string;
  prompt: string;
  formatMode: BookFormatMode;
  genre: BookGenre;
  language: AppLanguage;
  targetPages: number;
  targetWordCount: number;
  targetChapters?: number;
  coverTheme: BookCoverTheme;
  coverArtPrompt: string;
  coverArtUrl?: string;
  renderedEbookCoverDataUrl?: string;
  renderedPaperbackWrapDataUrl?: string;
  titleIdeas: BookTitleIdea[];
  dedication: string;
  foreword: string;
  chapters: BookChapter[];
  epilogue: string;
  aboutAuthor: string;
  kdp: KdpMetadata;
  publishChecklist?: Record<string, boolean>;
  modelLabel: string;
  createdAt: number;
  updatedAt: number;
}

export type AiProviderId =
  | 'nexora'
  | 'gemini'
  | 'tesana'
  | 'muranyi'
  | 'openai'
  | 'anthropic'
  | 'moonshot'
  | 'fable'
  | 'deepseek'
  | 'openrouter';

export type AiModelCapability =
  | 'chat'
  | 'game'
  | 'fast_edits'
  | 'coding'
  | 'reasoning';

export interface AiModelSpec {
  id: string;
  label: string;
  provider: AiProviderId;
  providerName: string;
  tagline: string;
  specialty?: string;
  supportsVision?: boolean;
  recommendedFor?: AiModelCapability[];
}

export interface ProviderStatus {
  id: AiProviderId;
  name: string;
  envVar: string;
  configured: boolean;
  routedFallback?: boolean;
}

export interface UserProfile {
  name: string;
  role: string;
  avatarUrl: string;
}

export interface UserSettings {
  theme: 'dark' | 'light';
  language: AppLanguage;
  responseStyle: ResponseStyle;
  customInstructions?: string;
  voiceName: VoiceName;
  ttsProvider: TtsProvider;
  elevenLabsVoiceId: string;
  chatEngineMode?: 'nexora' | 'external';
  selectedModelId: string;
  profile: UserProfile;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
  size: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: ChatAttachment[];
  error?: boolean;
  modelLabel?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export type HomeworkSubject = 'Maths' | 'Science' | 'SST' | 'English' | 'Hindi' | 'Other';
export type HomeworkMode = 'Explain' | 'Solve' | 'Give Hint' | 'Check My Answer';

export type YoutubeCategory = 'Shorts' | 'Gaming' | 'Educational' | 'Entertainment' | 'Vlog';

export interface YoutubeSeoResult {
  titles: string[];
  description: string;
  tags: string[];
  hashtags: string[];
  thumbnailIdeas: Array<{
    headlineText: string;
    visualConcept: string;
  }>;
  hookScript: string;
}

export type CodingLanguage =
  | 'HTML/CSS/JS'
  | 'Python'
  | 'JavaScript'
  | 'TypeScript'
  | 'Lua'
  | 'C++'
  | 'Java'
  | 'SQL';

export type CodingMode =
  | 'Generate Code'
  | 'Explain Code'
  | 'Fix Errors'
  | 'Complete Website'
  | 'Game Script';

export type VideoAspectRatio = '16:9' | '9:16' | '1:1';

export type VideoResolution = '540p' | '720p' | '1080p';

export type VideoFps = 24 | 30 | 60;

export type VideoAnimationIntensity = 'subtle' | 'dynamic' | 'cinematic';

export type DirectAiEngineId = 'meta_ai' | 'yt_ai' | 'google_vids' | 'zsky_ai';

export type VideoDirectSource = 'auto' | DirectAiEngineId;

export type VideoEngineMode = 'hf_gradio' | 'nexora_cinema' | 'veo_ai' | 'luma_ai';

export type VideoFilmGrade =
  | 'auto'
  | 'anamorphic'
  | 'neon_cyber'
  | 'kodak_gold'
  | 'noir'
  | 'clean';

export type VideoFormatType =
  | 'auto'
  | '3d_animation'
  | '2d_motion'
  | 'whiteboard_explainer'
  | 'cinematic_story'
  | 'presentation_slideshow'
  | 'shorts';

export type VideoVisualStyle =
  | 'Auto (AI Decides)'
  | 'Realistic 3D'
  | 'Cinematic 3D'
  | '3D Cartoon / Pixar'
  | 'Anime 3D'
  | 'Educational 3D'
  | 'Gaming & Action'
  | 'Storybook 3D'
  | 'Space & Cosmos';

export type VideoBiome =
  | 'forest'
  | 'city'
  | 'ocean'
  | 'desert'
  | 'classroom'
  | 'indoor_studio'
  | 'mountain'
  | 'fantasy_kingdom'
  | 'cyber_arena'
  | 'space';

export type VideoMood =
  | 'daylight'
  | 'golden_hour'
  | 'night_neon'
  | 'stormy'
  | 'cozy'
  | 'dramatic';

export type VideoWeatherType = 'clear' | 'rain' | 'snow' | 'embers' | 'wind';

export type VideoCameraShot =
  | 'dolly-in'
  | 'tracking'
  | 'orbit'
  | 'low-angle'
  | 'aerial'
  | 'first-person'
  | 'handheld'
  | 'zoom-sweep'
  | 'establish-orbit'
  | 'follow-hero'
  | 'low-angle-push'
  | 'aerial-flyover'
  | 'dialogue-pan';

export type VideoCameraOverride =
  | 'auto'
  | 'dolly-in'
  | 'tracking'
  | 'orbit'
  | 'low-angle'
  | 'aerial'
  | 'first-person'
  | 'handheld'
  | 'zoom-sweep';

export type VideoActorRole =
  | 'human'
  | 'student'
  | 'wizard'
  | 'robot'
  | 'cat'
  | 'dog'
  | 'car'
  | 'drone'
  | 'bird'
  | 'dragon'
  | 'rocket';

export type VideoActorAction =
  | 'walk'
  | 'run'
  | 'jump'
  | 'fly'
  | 'drive'
  | 'cast-spell'
  | 'dance'
  | 'wave'
  | 'talk'
  | 'idle';

export type VideoActorExpression =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'focused'
  | 'surprised';

export interface VideoActorSpec {
  id: string;
  role: VideoActorRole;
  color: string;
  accentColor: string;
  action: VideoActorAction;
  expression?: VideoActorExpression;
  startPos: [number, number];
  endPos: [number, number];
  scale: number;
  label?: string;
}

export type VideoPropKind =
  | 'tree'
  | 'pine'
  | 'house'
  | 'building'
  | 'desk'
  | 'bookshelf'
  | 'mountain'
  | 'rock'
  | 'boat'
  | 'streetlamp'
  | 'stage'
  | 'portal'
  | 'chest'
  | 'flower'
  | 'fountain'
  | 'goalpost'
  | 'ball';

export interface VideoPropSpec {
  kind: VideoPropKind;
  x: number;
  z: number;
  scale: number;
  color: string;
  rotationY?: number;
}

export type VideoElementKind =
  | 'orb'
  | 'planet'
  | 'ring'
  | 'wave'
  | 'bars'
  | 'grid'
  | 'particle-stream'
  | 'rocket'
  | 'atom'
  | 'tree'
  | 'building'
  | 'chart-line'
  | 'code-card'
  | 'text-callout'
  | 'character'
  | 'heart'
  | 'star'
  | 'lightning'
  | 'trophy'
  | 'shield'
  | 'sword'
  | 'gamepad'
  | 'camera'
  | 'music'
  | 'book'
  | 'flame'
  | 'cloud'
  | 'sun'
  | 'moon'
  | 'car';

export interface VideoSceneElement {
  kind: VideoElementKind;
  x: number;
  y: number;
  scale: number;
  color: string;
  motion: 'float' | 'orbit' | 'pulse' | 'rise' | 'slide-right' | 'spin' | 'static';
  label?: string;
}

export interface VideoScene {
  id: string;
  title: string;
  narration: string;
  subtitle: string;
  durationSeconds: number;
  biome: VideoBiome;
  mood: VideoMood;
  weather?: VideoWeatherType;
  cameraShot: VideoCameraShot;
  cameraMotion: 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'orbit';
  transition: 'crossfade' | 'wipe' | 'zoom';
  background: {
    topColor: string;
    bottomColor: string;
    accentColor: string;
    atmosphere: 'stars' | 'grid' | 'bokeh' | 'aurora' | 'minimal';
  };
  actors: VideoActorSpec[];
  props: VideoPropSpec[];
  elements: VideoSceneElement[];
  keyPoints?: string[];
  imagePrompt?: string;
  imageUrl?: string;
}

export interface VideoQualityReport {
  passed: boolean;
  movingSceneCount: number;
  totalScenes: number;
  characterConsistent: boolean;
  minTravelDistance: number;
  warnings: string[];
}

export interface VideoStoryboard {
  id: string;
  title: string;
  videoType: Exclude<VideoFormatType, 'auto'>;
  style: VideoVisualStyle;
  aspectRatio: VideoAspectRatio;
  filmGrade?: VideoFilmGrade;
  cinemaBars?: boolean;
  totalDurationSeconds: number;
  createdAt: number;
  scenes: VideoScene[];
  qualityReport?: VideoQualityReport;
}

export type ImageGenerationMode = 'remix' | 'vector' | 'pixel';

export interface PhotoRemixRecipe {
  title: string;
  brightness: number; // 0.65..1.45
  contrast: number; // 0.75..1.65
  saturate: number; // 0.2..2.2
  hueRotate: number; // -180..180
  sepia: number; // 0..0.85
  bloom: number; // 0..0.6
  vignette: number; // 0..0.85
  tintTopColor: string;
  tintBottomColor: string;
  tintOpacity: number; // 0..0.65
  blendMode: 'screen' | 'overlay' | 'soft-light' | 'color' | 'multiply';
  particleEffect: 'none' | 'rain' | 'neon-sparks' | 'bokeh' | 'sunbeams' | 'grain';
  edgeStyle: 'natural' | 'cyber-scan' | 'comic-ink' | 'dream-glow' | 'film-noir';
  palette: string[];
  artDirectionNotes: string;
}

export interface ReferenceImageInput {
  id: string;
  name: string;
  mimeType: string;
  dataBase64: string;
  previewUrl: string;
}

export interface GeneratedArtwork {
  id: string;
  prompt: string;
  style: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3';
  title: string;
  svgMarkup: string;
  imageUrl?: string;
  mode?: ImageGenerationMode;
  referenceCount?: number;
  remixRecipe?: PhotoRemixRecipe;
  palette: string[];
  artDirectionNotes: string;
  createdAt: number;
}

export interface BrainstormResult {
  topic: string;
  summary: string;
  pillars: Array<{
    category: string;
    ideas: Array<{
      title: string;
      description: string;
      actionStep: string;
    }>;
  }>;
}

export type GameCameraView =
  | 'Auto'
  | 'Third-Person'
  | 'Chase Cam'
  | 'First-Person'
  | 'Isometric 3D';

export type GameVisualAtmosphere =
  | 'Photoreal Daylight'
  | 'Golden Sunset'
  | 'Neon Rain Night'
  | 'Cyberpunk Arena'
  | 'Misty Forest';

export type GameDifficulty = 'Relaxed' | 'Balanced' | 'Hardcore';

export type GameSpeedMode = 'fast' | 'quality';

export type GameTargetEngine =
  | 'threejs'
  | 'canvas2d'
  | 'webapp'
  | 'blender'
  | 'unity'
  | 'unreal'
  | 'roblox';

export type StudioCreationMode = 'game' | 'game2d' | 'webapp' | 'video3d';

export type UniversalProjectCategory =
  | 'racing'
  | 'shooter'
  | 'runner'
  | 'platformer'
  | 'puzzle'
  | 'survival'
  | 'fighting'
  | 'sports'
  | 'simulator'
  | 'sandbox'
  | 'calculator'
  | 'todo'
  | 'drawing'
  | 'beatmaker'
  | 'photo_editor'
  | 'dashboard'
  | 'timer'
  | 'quiz'
  | 'notes'
  | 'converter'
  | 'password_gen'
  | 'custom_app';

export type UniversalSubArchetype =
  | 'open_world_gta'
  | 'supercar'
  | 'open_world_drive'
  | 'fps_shooter'
  | 'space_shooter'
  | 'tank_war'
  | 'zombie_survival'
  | 'horror_survival'
  | 'knight_duel'
  | 'soccer'
  | 'basketball'
  | 'cricket'
  | 'flight_sim'
  | 'parkour'
  | 'maze_puzzle'
  | 'voxel_sandbox'
  | 'sandbox_world'
  | 'snake'
  | 'flappy'
  | 'brick_breaker'
  | 'pong'
  | 'platformer_2d'
  | 'shooter_2d'
  | 'racing_2d'
  | 'calculator'
  | 'beatmaker'
  | 'piano'
  | 'drawing'
  | 'photo_editor'
  | 'timer'
  | 'quiz'
  | 'notes'
  | 'converter'
  | 'password_gen'
  | 'kanban'
  | 'weather'
  | 'fitness'
  | 'dashboard'
  | 'todo'
  | 'tic_tac_toe'
  | 'memory_match'
  | 'bmi_calc'
  | 'music_player'
  | 'clock_app'
  | 'portfolio_site'
  | 'typing_test'
  | 'color_studio'
  | 'fullstack_app'
  | 'custom_app';

export type UniversalWorldBiome =
  | 'city'
  | 'coastal'
  | 'forest'
  | 'desert'
  | 'space'
  | 'stadium'
  | 'colosseum'
  | 'cyber_grid'
  | 'snow_peak';

export type UniversalThemeMode =
  | 'daylight'
  | 'sunset'
  | 'neon_night'
  | 'cyber'
  | 'studio_light'
  | 'studio_dark'
  | 'emerald';

export type StudioAssetSlotKey = 'hero' | 'enemy' | 'vehicle' | 'prop';

export interface ImportedSketchfabAsset {
  id: string;
  source: 'sketchfab' | 'blendswap' | 'local';
  name: string;
  author: string;
  license: string;
  thumbnailUrl: string | null;
  viewerUrl: string | null;
  downloadUrl?: string | null;
  vertexCount: number;
  faceCount: number;
  downloadable: boolean;
  isFree: true;
  tags: string[];
}

export interface UniversalProjectState {
  category: UniversalProjectCategory;
  subArchetype?: UniversalSubArchetype;
  worldBiome?: UniversalWorldBiome;
  kind: StudioCreationMode;
  engine: GameTargetEngine;
  title: string;
  rawPrompt?: string;
  promptKeywords?: string[];
  themeMode: UniversalThemeMode;
  cameraView: Exclude<GameCameraView, 'Auto'>;
  difficulty: GameDifficulty;
  weather: 'clear' | 'rain' | 'snow' | 'mist';
  primaryColor: string;
  accentColor: string;
  playerSpeed: number;
  enemyCount: number;
  hasBoostTrail: boolean;
  hasCameraShake: boolean;
  hasComboMultiplier: boolean;
  upgrades: string[];
  features: string[];
  promptHistory: string[];
  customAssetQueries?: {
    hero?: string;
    vehicle?: string;
    enemy?: string;
    prop?: string;
  };
  importedAssets?: Partial<Record<StudioAssetSlotKey, ImportedSketchfabAsset>>;
  isFullStack?: boolean;
  aiDirectedSummary?: string;
}

export interface StudioScriptFile {
  path: string;
  language: string;
  content: string;
}

export interface GamePresetSpec {
  id: string;
  title: string;
  genre: string;
  creationKind?: StudioCreationMode;
  engine?: GameTargetEngine;
  cameraView: GameCameraView;
  atmosphere?: GameVisualAtmosphere | 'Auto';
  difficulty: GameDifficulty;
  prompt: string;
}

export interface GameIterationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
}

export interface GameQualitySummary {
  validHtml: boolean;
  usesThreeJs: boolean;
  hasTouchControls: boolean;
  hasDeltaTime: boolean;
  hasCollisionLogic: boolean;
  lineCount: number;
}

export interface GeneratedGameProject {
  id: string;
  title: string;
  summary: string;
  prompt: string;
  engine?: GameTargetEngine;
  creationKind?: StudioCreationMode;
  cameraView: GameCameraView;
  atmosphere?: GameVisualAtmosphere | 'Auto';
  difficulty: GameDifficulty;
  html: string;
  files?: StudioScriptFile[];
  setupGuide?: string;
  projectState?: UniversalProjectState;
  importedAssets?: Partial<Record<StudioAssetSlotKey, ImportedSketchfabAsset>>;
  turns: GameIterationTurn[];
  quality: GameQualitySummary;
  hasCustomCode?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface PublishedGithubSite {
  id: string;
  repoName: string;
  owner: string;
  title: string;
  engine: GameTargetEngine;
  creationKind: StudioCreationMode;
  repoUrl: string;
  pagesUrl: string;
  sourceProjectId?: string;
  deployedFiles: string[];
  createdAt: number;
}

export interface SavedCodingProject {
  id: string;
  title: string;
  language: CodingLanguage;
  mode: CodingMode;
  prompt: string;
  result: string;
  createdAt: number;
}

export type EditorMode = 'nle' | 'photo' | 'video' | 'code';

export interface ImageEditAdjustments {
  brightness: number;
  contrast: number;
  saturate: number;
  hueRotate: number;
  sepia: number;
  blur: number;
  vignette: number;
  rotateDeg: number;
  flipH: boolean;
  flipV: boolean;
  caption: string;
  captionPosition: 'top' | 'bottom';
}

export interface EditorLaunchPayload {
  mode: EditorMode;
  nonce: number;
  title?: string;
  imageUrl?: string;
  storyboard?: VideoStoryboard;
  code?: string;
  language?: string;
  engine?: GameTargetEngine;
}

