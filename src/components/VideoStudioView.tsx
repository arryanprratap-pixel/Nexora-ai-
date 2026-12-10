import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FreeAssetLibraryModal } from './FreeAssetLibraryModal';
import {
  deriveAssetSlotsForVideoStoryboard,
  type FreeAssetItem,
} from '../utils/assetLibraryLogic';
import {
  autoResolveFreeSketchfabAssets,
  consumeToolCreditsAndGetReceipt,
  fetchCachedAssetGlbBuffer,
  getLatestActiveAccountRecord,
  refundConsumeReceipt,
  subscribeAccountUpdates,
} from '../utils/apiClient';
import { formatCredits, getToolCreditCostTenths } from '../utils/creditsConfig';
import { getFirebaseAuth, saveCloudHistoryItem } from '../firebase';
import {
  saveVideoToHistory,
} from '../utils/creationHistory';
import {
  formatDurationMMSS,
  inferVideoFormatFromText,
  resolveExportDimensions,
  resolveTimelineFrame,
  validateVideoStoryboardQuality,
} from '../utils/nexoraLogic';
import { synthesizeLocalVideoStoryboard } from '../utils/localVideoDirector';
import {
  Motion2DEngine,
  type AutoGlbAssetPayload,
  type VideoEngineController,
} from '../utils/motion2DEngine';
import { ProceduralAudioEngine } from '../utils/proceduralAudioEngine';
import { ThreeVideoEngine } from '../utils/threeVideoEngine';
import type {
  AppLanguage,
  GameTargetEngine,
  TtsProvider,
  VideoAnimationIntensity,
  VideoAspectRatio,
  VideoCameraOverride,
  VideoFormatType,
  VideoFps,
  VideoResolution,
  VideoScene,
  VideoStoryboard,
  VideoVisualStyle,
  VoiceName,
} from '../types/nexora';

interface VideoStudioViewProps {
  language: AppLanguage;
  voiceName: VoiceName;
  ttsProvider?: TtsProvider;
  elevenLabsVoiceId?: string;
  initialStoryboard?: VideoStoryboard | null;
  onOpenInEngineStudio?: (engine: GameTargetEngine, prompt: string) => void;
  onEditStoryboard?: (storyboard: VideoStoryboard) => void;
}

const VIDEO_STARTER_CHIPS: Array<{ label: string; prompt: string; style: VideoVisualStyle }> = [
  {
    label: 'Cyberpunk Rain Chase',
    prompt: 'A neon sports car and scouting drone chase through a rain-slicked futuristic city highway at midnight',
    style: 'Cinematic 3D',
  },
  {
    label: 'Dragon Kingdom Quest',
    prompt: 'A wizard casts glowing spells beside an ancient castle while a crimson dragon soars above emerald hills',
    style: 'Realistic 3D',
  },
  {
    label: 'How Black Holes Work',
    prompt: 'Explain how black holes form and bend starlight step by step with visual astronomy chapters',
    style: 'Educational 3D',
  },
  {
    label: 'Tropical Pirate Cove',
    prompt: 'An island explorer discovers golden treasure near crashing ocean waves as seabirds glide overhead',
    style: '3D Cartoon / Pixar',
  },
];

const VIDEO_TYPES: Array<{ id: VideoFormatType; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: '3d_animation', label: '3D Animated' },
  { id: '2d_motion', label: '2D Motion' },
  { id: 'whiteboard_explainer', label: 'Explainer' },
  { id: 'cinematic_story', label: 'Story' },
];

const DURATION_OPTIONS = [
  { label: '30 sec', seconds: 30 },
  { label: '1 min', seconds: 60 },
  { label: '2 min', seconds: 120 },
  { label: '3 min', seconds: 180 },
  { label: '5 min', seconds: 300 },
];

const STYLES: VideoVisualStyle[] = [
  'Auto (AI Decides)',
  'Realistic 3D',
  'Cinematic 3D',
  '3D Cartoon / Pixar',
  'Anime 3D',
  'Educational 3D',
  'Gaming & Action',
  'Storybook 3D',
  'Space & Cosmos',
];

const CAMERA_OPTIONS: Array<{ value: VideoCameraOverride; label: string }> = [
  { value: 'auto', label: 'Auto Director' },
  { value: 'dolly-in', label: 'Dolly Push-In' },
  { value: 'tracking', label: 'Tracking Follow' },
  { value: 'orbit', label: '360 Orbit' },
  { value: 'low-angle', label: 'Low-Angle Hero' },
  { value: 'aerial', label: 'Aerial Flyover' },
  { value: 'first-person', label: 'First-Person POV' },
  { value: 'handheld', label: 'Handheld Action' },
  { value: 'zoom-sweep', label: 'Zoom Sweep' },
];

const INTENSITY_OPTIONS: Array<{ id: VideoAnimationIntensity; label: string }> = [
  { id: 'subtle', label: 'Subtle' },
  { id: 'dynamic', label: 'Dynamic' },
  { id: 'cinematic', label: 'Cinematic' },
];

const BASE_SAMPLE_SCENES: VideoScene[] = [
  {
    id: 's1',
    title: 'Chapter 1: Sunny Meadow Trail',
    narration:
      'As morning sunlight warms Willow Village, an explorer and a playful dog set off along the garden path.',
    subtitle: 'Morning sunlight warms the village trail as the journey begins.',
    keyPoints: ['Sunrise over Willow Village', 'Explorer & pup begin trail'],
    durationSeconds: 30,
    biome: 'forest',
    mood: 'daylight',
    weather: 'wind',
    cameraShot: 'orbit',
    cameraMotion: 'orbit',
    transition: 'crossfade',
    background: {
      topColor: '#0284C7',
      bottomColor: '#BAE6FD',
      accentColor: '#22C55E',
      atmosphere: 'minimal',
    },
    actors: [
      {
        id: 'explorer',
        role: 'human',
        color: '#2563EB',
        accentColor: '#F59E0B',
        action: 'walk',
        expression: 'happy',
        startPos: [-6, 1.2],
        endPos: [5, 0.5],
        scale: 1.08,
      },
      {
        id: 'pup',
        role: 'dog',
        color: '#D97706',
        accentColor: '#FEF3C7',
        action: 'run',
        expression: 'excited',
        startPos: [-4.2, 2.4],
        endPos: [6.4, 1.6],
        scale: 0.95,
      },
    ],
    props: [
      { kind: 'house', x: -6.5, z: -6.2, scale: 1.15, color: '#EA580C' },
      { kind: 'tree', x: 5.5, z: -5.2, scale: 1.25, color: '#16A34A' },
      { kind: 'tree', x: -9, z: 2.2, scale: 1.1, color: '#22C55E' },
      { kind: 'fountain', x: 1.2, z: -4.2, scale: 1.0, color: '#94A3B8' },
      { kind: 'flower', x: -2.4, z: 3.6, scale: 1.1, color: '#EC4899' },
      { kind: 'flower', x: 4.0, z: 3.4, scale: 1.0, color: '#F59E0B' },
    ],
    elements: [],
  },
  {
    id: 's2',
    title: 'Chapter 2: Downtown Avenue Sprint',
    narration:
      'Reaching the bustling city avenue, our explorer speeds forward while a crimson sports car and drone track alongside.',
    subtitle: 'Continuous tracking shot down the sunlit city avenue.',
    keyPoints: ['Continuous urban tracking shot', 'Aerial drone & cruiser in motion'],
    durationSeconds: 30,
    biome: 'city',
    mood: 'daylight',
    weather: 'clear',
    cameraShot: 'tracking',
    cameraMotion: 'pan-right',
    transition: 'crossfade',
    background: {
      topColor: '#0EA5E9',
      bottomColor: '#E0F2FE',
      accentColor: '#EF4444',
      atmosphere: 'minimal',
    },
    actors: [
      {
        id: 'explorer',
        role: 'human',
        color: '#2563EB',
        accentColor: '#F59E0B',
        action: 'run',
        expression: 'focused',
        startPos: [-7, 2.8],
        endPos: [6.5, 2.5],
        scale: 1.08,
      },
      {
        id: 'sports_car',
        role: 'car',
        color: '#EF4444',
        accentColor: '#F8FAFC',
        action: 'drive',
        expression: 'focused',
        startPos: [-10, -0.5],
        endPos: [9.5, -0.5],
        scale: 1.05,
      },
      {
        id: 'city_drone',
        role: 'drone',
        color: '#38BDF8',
        accentColor: '#F59E0B',
        action: 'fly',
        expression: 'neutral',
        startPos: [-8, -2.5],
        endPos: [7.5, -2.0],
        scale: 0.95,
      },
    ],
    props: [
      { kind: 'building', x: -8, z: -7, scale: 1.35, color: '#334155' },
      { kind: 'building', x: 0, z: -8, scale: 1.65, color: '#1E293B' },
      { kind: 'building', x: 8, z: -7, scale: 1.25, color: '#475569' },
      { kind: 'streetlamp', x: -5, z: -3.2, scale: 1.0, color: '#FDE047' },
      { kind: 'streetlamp', x: 5, z: -3.2, scale: 1.0, color: '#FDE047' },
      { kind: 'tree', x: -11.5, z: -4.5, scale: 0.95, color: '#22C55E' },
      { kind: 'tree', x: 11.5, z: -4.5, scale: 0.95, color: '#22C55E' },
    ],
    elements: [],
  },
  {
    id: 's3',
    title: 'Chapter 3: Discovery Workshop',
    narration:
      'Inside a warm classroom studio, our explorer and an AI companion robot collaborate on bold new blueprints.',
    subtitle: 'Inside the workshop, explorer and robot sketch new inventions.',
    keyPoints: ['Explorer & AI robot team up', 'Blueprints sketched on board'],
    durationSeconds: 30,
    biome: 'classroom',
    mood: 'cozy',
    weather: 'clear',
    cameraShot: 'dolly-in',
    cameraMotion: 'pan-left',
    transition: 'wipe',
    background: {
      topColor: '#E0F2FE',
      bottomColor: '#FEF3C7',
      accentColor: '#3B82F6',
      atmosphere: 'minimal',
    },
    actors: [
      {
        id: 'explorer',
        role: 'human',
        color: '#2563EB',
        accentColor: '#F59E0B',
        action: 'wave',
        expression: 'happy',
        startPos: [-3.8, 1.4],
        endPos: [0.6, 1.2],
        scale: 1.08,
      },
      {
        id: 'helper_bot',
        role: 'robot',
        color: '#06B6D4',
        accentColor: '#A855F7',
        action: 'dance',
        expression: 'excited',
        startPos: [3.4, 0.2],
        endPos: [1.0, 1.6],
        scale: 0.95,
      },
    ],
    props: [
      { kind: 'desk', x: -4.0, z: -2.5, scale: 1.0, color: '#B45309' },
      { kind: 'desk', x: 0, z: -2.5, scale: 1.0, color: '#B45309' },
      { kind: 'desk', x: 4.0, z: -2.5, scale: 1.0, color: '#B45309' },
      { kind: 'bookshelf', x: -7.2, z: -5.6, scale: 1.1, color: '#78350F' },
      { kind: 'bookshelf', x: 7.2, z: -5.6, scale: 1.1, color: '#78350F' },
    ],
    elements: [],
  },
  {
    id: 's4',
    title: 'Chapter 4: Golden Valley Finale',
    narration:
      'At sunset over an enchanted valley, our explorer activates the glowing archway while a friendly dragon glides overhead.',
    subtitle: 'At golden sunset, magic lights up the valley sky.',
    keyPoints: ['Archway awakens at dusk', 'Friendly dragon glides overhead'],
    durationSeconds: 30,
    biome: 'fantasy_kingdom',
    mood: 'golden_hour',
    weather: 'embers',
    cameraShot: 'aerial',
    cameraMotion: 'zoom-out',
    transition: 'crossfade',
    background: {
      topColor: '#4F46E5',
      bottomColor: '#FDE047',
      accentColor: '#A855F7',
      atmosphere: 'bokeh',
    },
    actors: [
      {
        id: 'explorer',
        role: 'human',
        color: '#2563EB',
        accentColor: '#F59E0B',
        action: 'jump',
        expression: 'excited',
        startPos: [-4.2, 1.5],
        endPos: [1.6, 0.4],
        scale: 1.08,
      },
      {
        id: 'sky_dragon',
        role: 'dragon',
        color: '#EF4444',
        accentColor: '#F59E0B',
        action: 'fly',
        expression: 'happy',
        startPos: [7.0, -3.5],
        endPos: [-6.0, -2.0],
        scale: 1.12,
      },
    ],
    props: [
      { kind: 'house', x: -7.0, z: -6.0, scale: 1.2, color: '#4338CA' },
      { kind: 'portal', x: 0, z: -6.5, scale: 1.35, color: '#A855F7' },
      { kind: 'tree', x: 7.0, z: -4.0, scale: 1.15, color: '#10B981' },
      { kind: 'chest', x: -2.4, z: 2.6, scale: 0.95, color: '#F59E0B' },
    ],
    elements: [],
  },
];

const SAMPLE_STORYBOARD: VideoStoryboard = (() => {
  const board: VideoStoryboard = {
    id: 'sample_village_adventure',
    title: 'Morning Adventure Across Living Worlds',
    videoType: '3d_animation',
    style: 'Auto (AI Decides)',
    aspectRatio: '16:9',
    totalDurationSeconds: 120,
    createdAt: Date.now(),
    scenes: BASE_SAMPLE_SCENES,
  };
  return {
    ...board,
    qualityReport: validateVideoStoryboardQuality(board),
  };
})();

function getFormatBadgeLabel(type: Exclude<VideoFormatType, 'auto'>): string {
  switch (type) {
    case '3d_animation':
      return '3D Cinema';
    case '2d_motion':
      return '2D Motion';
    case 'whiteboard_explainer':
      return 'Explainer';
    case 'cinematic_story':
      return 'Cinematic';
  }
}

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  language,
  voiceName,
  initialStoryboard,
  onOpenInEngineStudio,
  onEditStoryboard,
}) => {
  const [topic, setTopic] = useState('');
  const [videoType, setVideoType] = useState<VideoFormatType>('auto');
  const [durationSeconds, setDurationSeconds] = useState(120);
  const [style, setStyle] = useState<VideoVisualStyle>('Realistic 3D');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [resolution, setResolution] = useState<VideoResolution>('720p');
  const [fps, setFps] = useState<VideoFps>(30);
  const [animationIntensity, setAnimationIntensity] =
    useState<VideoAnimationIntensity>('dynamic');
  const [cameraOverride, setCameraOverride] = useState<VideoCameraOverride>('auto');
  const [enableVoiceover, setEnableVoiceover] = useState(true);
  const [enableMusicAndSfx, setEnableMusicAndSfx] = useState(true);

  const [storyboard, setStoryboard] = useState<VideoStoryboard>(
    () => initialStoryboard || SAMPLE_STORYBOARD
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genPercent, setGenPercent] = useState(0);
  const [genStage, setGenStage] = useState('');
  const [genElapsed, setGenElapsed] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportPercent, setExportPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [assetLibraryOpen, setAssetLibraryOpen] = useState(false);
  const [importedPropName, setImportedPropName] = useState<string | null>(null);
  const [autoAssetLabels, setAutoAssetLabels] = useState<string[]>([]);
  const [isAccountUnlimited, setIsAccountUnlimited] = useState<boolean>(() =>
    Boolean(getLatestActiveAccountRecord()?.isUnlimited)
  );

  useEffect(() => {
    setIsAccountUnlimited(Boolean(getLatestActiveAccountRecord()?.isUnlimited));
    return subscribeAccountUpdates((acct) => {
      setIsAccountUnlimited(Boolean(acct.isUnlimited));
    });
  }, []);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const importedPropBufferRef = useRef<ArrayBuffer | null>(null);
  const autoGlbAssetsRef = useRef<AutoGlbAssetPayload[]>([]);
  const autoAssetReqRef = useRef<number>(0);
  const engineRef = useRef<VideoEngineController | null>(null);
  const audioEngineRef = useRef<ProceduralAudioEngine | null>(null);
  const lastAudioSceneRef = useRef<string | null>(null);
  const speechKeepAliveRef = useRef<number | null>(null);
  const currentTimeRef = useRef(0);
  const storyboardRef = useRef(storyboard);
  const isPlayingRef = useRef(isPlaying);

  currentTimeRef.current = currentTime;
  storyboardRef.current = storyboard;
  isPlayingRef.current = isPlaying;

  const activeEngineType = useMemo<Exclude<VideoFormatType, 'auto'>>(() => {
    if (videoType !== 'auto') return videoType;
    return storyboard.videoType || '3d_animation';
  }, [videoType, storyboard.videoType]);

  const exportDims = useMemo(
    () => resolveExportDimensions(aspectRatio, resolution),
    [aspectRatio, resolution]
  );

  // Lazy-initialize Procedural Audio Engine
  if (!audioEngineRef.current) {
    audioEngineRef.current = new ProceduralAudioEngine();
  }

  // Mount appropriate engine (Three.js 3D vs Motion2D/Whiteboard/Story) cleanly
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const handleAdvance = (nextTime: number, finished: boolean) => {
      setCurrentTime(nextTime);
      if (finished) {
        setIsPlaying(false);
      }
    };

    const engine: VideoEngineController =
      activeEngineType === '3d_animation'
        ? new ThreeVideoEngine(mount, handleAdvance)
        : new Motion2DEngine(mount, activeEngineType, handleAdvance);

    engineRef.current = engine;
    engine.setRenderOptions?.({
      cameraOverride,
      animationIntensity,
      visualStyle: style,
      aspectRatio,
      isSpeaking: isPlayingRef.current && enableVoiceover,
    });
    engine.syncTimeline(storyboardRef.current, currentTimeRef.current, isPlayingRef.current);
    if (importedPropBufferRef.current) {
      engine.setCustomGlbProp?.(importedPropBufferRef.current);
    }
    if (autoGlbAssetsRef.current.length > 0) {
      engine.setAutoGlbAssets?.(autoGlbAssetsRef.current);
    }

    const ro = new ResizeObserver(() => {
      engine.resize();
    });
    ro.observe(mount);

    return () => {
      ro.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, [activeEngineType]);

  // Keep camera override, animation intensity, style, aspect ratio & lip-sync synchronized
  useEffect(() => {
    engineRef.current?.setRenderOptions?.({
      cameraOverride,
      animationIntensity,
      visualStyle: style,
      aspectRatio,
      isSpeaking: isPlaying && enableVoiceover,
    });
  }, [cameraOverride, animationIntensity, style, aspectRatio, isPlaying, enableVoiceover]);

  useEffect(() => {
    if (initialStoryboard && initialStoryboard.id) {
      setStoryboard(initialStoryboard);
      setCurrentTime(0);
      setIsPlaying(false);
    }
  }, [initialStoryboard]);

  useEffect(() => {
    engineRef.current?.resize();
  }, [aspectRatio]);

  useEffect(() => {
    engineRef.current?.syncTimeline(storyboard, currentTime, isPlaying);
  }, [storyboard, currentTime, isPlaying]);

  const activeFrame = resolveTimelineFrame(storyboard, currentTime);

  // Sync Procedural BGM, Ambient Environment Audio & Transition SFX
  useEffect(() => {
    const audioEng = audioEngineRef.current;
    if (!audioEng) return;

    if (!isPlaying || !enableMusicAndSfx || !activeFrame) {
      audioEng.stopLive();
      return;
    }

    audioEng.startLive(activeFrame.scene);
  }, [isPlaying, enableMusicAndSfx, activeFrame?.scene.id]);

  // Sync 100% Free Native Web Speech API voiceover with Chromium keep-alive & role/mood pitch tuning
  useEffect(() => {
    const clearKeepAlive = () => {
      if (speechKeepAliveRef.current !== null) {
        window.clearInterval(speechKeepAliveRef.current);
        speechKeepAliveRef.current = null;
      }
    };

    if (!isPlaying || !enableVoiceover) {
      clearKeepAlive();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      lastAudioSceneRef.current = null;
      return;
    }

    const frame = resolveTimelineFrame(storyboard, currentTime);
    if (!frame || !frame.scene.narration) return;

    if (lastAudioSceneRef.current !== frame.scene.id) {
      lastAudioSceneRef.current = frame.scene.id;
      clearKeepAlive();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(frame.scene.narration);
        const langMap: Partial<Record<AppLanguage, string>> = {
          Hindi: 'hi-IN',
          Hinglish: 'en-IN',
          English: 'en-US',
        };
        utter.lang = langMap[language] || 'en-US';
        const leadRole = frame.scene.actors[0]?.role;
        let basePitch = voiceName === 'Fenrir' || voiceName === 'Charon' ? 0.9 : voiceName === 'Zephyr' ? 1.1 : 1.0;
        let baseRate = 1.0;
        if (leadRole === 'wizard' || leadRole === 'dragon') {
          basePitch = Math.max(0.75, basePitch - 0.12);
          baseRate = 0.94;
        } else if (leadRole === 'robot' || leadRole === 'drone') {
          basePitch = Math.min(1.28, basePitch + 0.08);
          baseRate = 1.04;
        } else if (leadRole === 'bird' || leadRole === 'cat' || leadRole === 'student') {
          basePitch = Math.min(1.3, basePitch + 0.12);
        }
        if (frame.scene.mood === 'dramatic' || frame.scene.mood === 'stormy') {
          baseRate *= 0.95;
        }
        utter.pitch = basePitch;
        utter.rate = baseRate;
        utter.onend = clearKeepAlive;
        utter.onerror = clearKeepAlive;
        window.speechSynthesis.speak(utter);

        speechKeepAliveRef.current = window.setInterval(() => {
          if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
            window.speechSynthesis.pause();
            window.speechSynthesis.resume();
          }
        }, 9000);
      }
    }

    return () => {
      // Keep-alive is cleared when paused/unmounted or scene transitions
    };
  }, [isPlaying, enableVoiceover, currentTime, storyboard, voiceName, language]);

  useEffect(() => {
    return () => {
      if (speechKeepAliveRef.current !== null) {
        window.clearInterval(speechKeepAliveRef.current);
      }
      audioEngineRef.current?.dispose();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;

    audioEngineRef.current?.unlock();
    const startedAt = Date.now();
    const resolvedType = inferVideoFormatFromText(topic, videoType);
    const videoCostTenths = getToolCreditCostTenths('video');
    let consumeReceipt: string | null = null;

    setIsGenerating(true);
    setGenPercent(15);
    setGenElapsed(0);
    setError(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setGenStage(
      resolvedType === 'whiteboard_explainer'
        ? 'Drafting whiteboard explainer & motion cues...'
        : resolvedType === '2d_motion'
          ? 'Composing 2D parallax motion scenes...'
          : resolvedType === 'cinematic_story'
            ? 'Staging cinematic lighting, chapters & camera shots...'
            : 'Directing 3D world, articulated actors & camera shots...'
    );

    try {
      if (videoCostTenths > 0) {
        consumeReceipt = await consumeToolCreditsAndGetReceipt('video');
      }

      await new Promise((r) => setTimeout(r, 90));
      setGenElapsed(Math.floor((Date.now() - startedAt) / 1000));
      setGenPercent(65);

      const nextBoard = synthesizeLocalVideoStoryboard({
        topic,
        durationSeconds,
        videoType: resolvedType,
        style,
        aspectRatio,
        language,
        cameraOverride,
      });

      saveVideoToHistory(nextBoard);
      const fbUser = getFirebaseAuth().currentUser;
      if (fbUser?.emailVerified) {
        void saveCloudHistoryItem(fbUser, {
          id: nextBoard.id,
          category: 'video',
          title: nextBoard.title,
          subtitle: `${nextBoard.scenes.length} scenes · ${nextBoard.style}`,
          prompt: topic.trim().slice(0, 2000),
          summary: nextBoard.scenes.map((s) => s.title).join(' -> ').slice(0, 2000),
        });
      }
      setStoryboard(nextBoard);
      lastAudioSceneRef.current = null;
      autoGlbAssetsRef.current = [];
      setAutoAssetLabels([]);

      if (nextBoard.videoType === '3d_animation') {
        const reqId = ++autoAssetReqRef.current;
        const slots = deriveAssetSlotsForVideoStoryboard(topic, nextBoard.scenes);
        if (slots.length > 0) {
          void (async () => {
            try {
              const res = await autoResolveFreeSketchfabAssets(slots);
              if (!res.configured || autoAssetReqRef.current !== reqId) return;
              const entries = Object.entries(res.resolved || {}).filter(
                (
                  pair
                ): pair is [
                  AutoGlbAssetPayload['slot'],
                  NonNullable<(typeof res.resolved)[keyof typeof res.resolved]>,
                ] => Boolean(pair[1])
              );
              const fetched = await Promise.all(
                entries.map(async ([slot, item]) => {
                  try {
                    const buffer = await fetchCachedAssetGlbBuffer(item);
                    return { slot, name: item.name, buffer } as AutoGlbAssetPayload;
                  } catch {
                    return null;
                  }
                })
              );
              if (autoAssetReqRef.current !== reqId) return;
              const valid = fetched.filter((x): x is AutoGlbAssetPayload => Boolean(x));
              if (valid.length > 0) {
                autoGlbAssetsRef.current = valid;
                setAutoAssetLabels(valid.map((v) => v.name || v.slot));
                engineRef.current?.setAutoGlbAssets?.(valid);
              }
            } catch {
              // keep procedural 3D characters cleanly
            }
          })();
        }
      }

      setGenPercent(100);
      setGenStage('3D Video ready!');
      await new Promise((r) => setTimeout(r, 120));
      setCurrentTime(0);
      setIsPlaying(true);
    } catch (err) {
      if (consumeReceipt) {
        void refundConsumeReceipt(consumeReceipt);
      }
      setError(err instanceof Error ? err.message : 'Failed to create animated video.');
      setGenPercent(0);
      setGenStage('');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportWebM = async () => {
    const engine = engineRef.current;
    if (!engine || typeof MediaRecorder === 'undefined') {
      setError('Video export via MediaRecorder is not supported in this browser.');
      return;
    }

    audioEngineRef.current?.unlock();
    setIsExporting(true);
    setExportPercent(0);
    setError(null);
    setIsPlaying(false);
    setCurrentTime(0);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = exportDims.width;
    exportCanvas.height = exportDims.height;
    const exportCtx = exportCanvas.getContext('2d');
    if (!exportCtx) {
      setIsExporting(false);
      setError('Could not initialize export buffer.');
      return;
    }

    engine.setRenderOptions?.({
      cameraOverride,
      animationIntensity,
      visualStyle: style,
      aspectRatio,
      isSpeaking: enableVoiceover,
    });

    const canvasStream = exportCanvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    const exportDuration = Math.min(storyboard.totalDurationSeconds, 30);

    let audioCtx: AudioContext | null = null;
    if (enableMusicAndSfx && typeof AudioContext !== 'undefined') {
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        if (audioEngineRef.current) {
          audioEngineRef.current.scheduleExportSoundtrack(
            audioCtx,
            dest,
            storyboard,
            exportDuration
          );
          tracks.push(...dest.stream.getAudioTracks());
        }
      } catch {
        // Video-only export fallback if AudioContext fails
      }
    }

    const mixedStream = new MediaStream(tracks);
    const supportedMime =
      ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) =>
        MediaRecorder.isTypeSupported(m)
      ) || '';
    const recorder = supportedMime
      ? new MediaRecorder(mixedStream, { mimeType: supportedMime })
      : new MediaRecorder(mixedStream);
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      mixedStream.getTracks().forEach((t) => t.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
      if (chunks.length === 0) {
        setIsExporting(false);
        setError('No video frames were captured during export.');
        return;
      }
      const actualMime = recorder.mimeType || supportedMime || 'video/webm';
      const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: actualMime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${storyboard.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexora-video'}-${resolution}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      setExportPercent(100);
      setIsExporting(false);
    };

    try {
      recorder.start(250);
      const totalFrames = Math.max(fps, Math.round(exportDuration * fps));
      const stepSeconds = storyboard.totalDurationSeconds / totalFrames;

      for (let f = 0; f < totalFrames; f++) {
        engine.captureCompositeFrame(
          exportCtx,
          exportDims.width,
          exportDims.height,
          storyboard,
          f * stepSeconds
        );
        if (f % Math.max(4, Math.floor(fps / 5)) === 0 || f === totalFrames - 1) {
          setExportPercent(Math.round(((f + 1) / totalFrames) * 100));
        }
        await new Promise((r) => setTimeout(r, 1000 / fps));
      }

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch (exportErr) {
      mixedStream.getTracks().forEach((t) => t.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
      setIsExporting(false);
      setError(exportErr instanceof Error ? exportErr.message : 'Video export failed.');
    }
  };

  const qcReport = storyboard.qualityReport;
  const activeCameraDisplay =
    cameraOverride !== 'auto'
      ? cameraOverride
      : activeFrame?.scene.cameraShot || 'orbit';

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              AI Video Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              AI 3D/2D cinema animation with articulated characters, dynamic cameras, Web Speech voiceover &amp; WebM export ·{' '}
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                {isAccountUnlimited
                  ? 'Unlimited (0 Cr)'
                  : `${formatCredits(getToolCreditCostTenths('video'))} Credits / generation`}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://labs.google/fx/tools/flow"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <span>Open Google Flow</span>
              <ExternalLink className="h-3.5 w-3.5 text-indigo-400" />
            </a>
            <button
              type="button"
              onClick={() => {
                audioEngineRef.current?.unlock();
                setStoryboard(SAMPLE_STORYBOARD);
                setCurrentTime(0);
                setIsPlaying(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>Load Sample Story</span>
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Controls */}
          <form
            onSubmit={handleGenerate}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-4"
          >
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-300">
                <span>NEXORA 3D Cinema Engine</span>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px]">
                  {isAccountUnlimited
                    ? 'Unlimited · 0 Cr'
                    : `${formatCredits(getToolCreditCostTenths('video'))} Credits / Gen`}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                Real-time 3D/2D cinema rendering, native voice synthesis &amp; unlimited WebM exports.
              </p>
            </div>

            <div>
              <label
                htmlFor="video-topic"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Video Topic or Story Script
              </label>
              <textarea
                id="video-topic"
                rows={3}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., A young detective races through rainy neon streets tracking a glowing drone..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VIDEO_STARTER_CHIPS.map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() => {
                      setTopic(starter.prompt);
                      setStyle(starter.style);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-indigo-500/50 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {starter.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                Video Type
              </label>
              <div
                role="group"
                aria-label="Video format type"
                className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3"
              >
                {VIDEO_TYPES.map((vt) => {
                  const selected = videoType === vt.id;
                  return (
                    <button
                      key={vt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setVideoType(vt.id);
                        if (vt.id !== 'auto') {
                          setStoryboard((prev) => ({
                            ...prev,
                            videoType: vt.id as Exclude<VideoFormatType, 'auto'>,
                          }));
                        }
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {vt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                Video Duration
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {DURATION_OPTIONS.map((opt) => {
                  const selected = durationSeconds === opt.seconds;
                  return (
                    <button
                      key={opt.seconds}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDurationSeconds(opt.seconds)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="video-style"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Visual Style
                </label>
                <select
                  id="video-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as VideoVisualStyle)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  {STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="video-ratio"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Aspect Ratio
                </label>
                <select
                  id="video-ratio"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as VideoAspectRatio)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="video-resolution"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Resolution
                </label>
                <select
                  id="video-resolution"
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as VideoResolution)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="540p">540p SD</option>
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="video-fps"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Frame Rate (FPS)
                </label>
                <select
                  id="video-fps"
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value) as VideoFps)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value={24}>24 FPS Cinema</option>
                  <option value={30}>30 FPS Smooth</option>
                  <option value={60}>60 FPS Action</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="video-camera"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Camera Movement
                </label>
                <select
                  id="video-camera"
                  value={cameraOverride}
                  onChange={(e) => setCameraOverride(e.target.value as VideoCameraOverride)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  {CAMERA_OPTIONS.map((cam) => (
                    <option key={cam.value} value={cam.value}>
                      {cam.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Motion Intensity
                </label>
                <div
                  role="group"
                  aria-label="Animation intensity"
                  className="mt-1 grid grid-cols-3 gap-1.5"
                >
                  {INTENSITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={animationIntensity === opt.id}
                      onClick={() => setAnimationIntensity(opt.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        animationIntensity === opt.id
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Voiceover + Lip-Sync ({voiceName})
                </span>
                <button
                  type="button"
                  onClick={() => setEnableVoiceover((v) => !v)}
                  aria-label="Toggle AI voiceover"
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    enableVoiceover
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {enableVoiceover ? 'On' : 'Off'}
                </button>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  BGM, Ambience & SFX
                </span>
                <button
                  type="button"
                  onClick={() => setEnableMusicAndSfx((v) => !v)}
                  aria-label="Toggle background music and SFX"
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    enableMusicAndSfx
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {enableMusicAndSfx ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            {(isGenerating || genPercent === 100) && (
              <div
                aria-live="polite"
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {genStage}
                  </span>
                  <span className="font-mono font-semibold text-indigo-600 dark:text-cyan-400 tabular-nums shrink-0">
                    {genPercent}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Video generation progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={genPercent}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-400 transition-all duration-300"
                    style={{ width: `${genPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    {enableVoiceover || enableMusicAndSfx ? 'Audio: On' : 'Audio: Off'}
                  </span>
                  <span>
                    {formatDurationMMSS(genElapsed)}
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!topic.trim() || isGenerating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-45"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating ({genPercent}%)...</span>
                </>
              ) : (
                <>
                  <Film className="h-4 w-4" />
                  <span>
                    Generate Video ·{' '}
                    {isAccountUnlimited
                      ? 'Unlimited (0 Cr)'
                      : `${formatCredits(getToolCreditCostTenths('video'))} Cr`}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Player & Timeline */}
          <div className="space-y-4 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#090D16] dark:border-slate-800">
              <div className="relative flex items-center justify-center bg-[#060911] p-2">
                <div
                  ref={canvasMountRef}
                  data-video-type={activeEngineType}
                  data-biome={activeFrame?.scene.biome || 'forest'}
                  data-camera={activeCameraDisplay}
                  data-playing={isPlaying ? 'true' : 'false'}
                  className={`overflow-hidden rounded-xl ${
                    aspectRatio === '16:9'
                      ? 'w-full aspect-video'
                      : aspectRatio === '1:1'
                        ? 'h-[420px] max-w-full aspect-square'
                        : 'h-[420px] max-w-full aspect-[9/16]'
                  }`}
                />

                {activeFrame && !isGenerating && (
                  <>
                    <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-[#090D16]/85 px-2.5 py-1 font-display text-xs font-semibold text-white border border-white/10 truncate max-w-[60%]">
                        {activeFrame.scene.title}
                      </span>
                      <span className="rounded-lg bg-[#090D16]/85 px-2.5 py-1 text-[11px] font-medium text-cyan-300 border border-white/10 shrink-0 whitespace-nowrap">
                        {getFormatBadgeLabel(activeEngineType)} · {activeFrame.scene.biome.replace('_', ' ')} · {activeCameraDisplay}
                      </span>
                    </div>

                    {(activeFrame.scene.subtitle || activeFrame.scene.narration) && (
                      <div className="pointer-events-none absolute bottom-3.5 left-4 right-4 flex justify-center">
                        <div className="max-w-2xl rounded-xl bg-[#090D16]/88 px-3.5 py-1.5 text-center text-xs sm:text-sm font-medium text-slate-100 border border-white/10 shadow-md">
                          {activeFrame.scene.subtitle || activeFrame.scene.narration}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {isGenerating && (
                  <div className="absolute inset-2 flex flex-col items-center justify-center rounded-xl bg-[#060911]/90 p-6 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
                    <p className="mt-3 font-display text-base font-semibold text-white">
                      {genStage}
                    </p>
                    <div className="mt-3 h-2.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${genPercent}%` }}
                      />
                    </div>
                    <p className="mt-2 font-mono text-xs text-cyan-300 tabular-nums">
                      {genPercent}% · {formatDurationMMSS(genElapsed)}
                    </p>
                  </div>
                )}
              </div>

              {/* Player Controls */}
              <div className="space-y-3 border-t border-slate-800 bg-[#0D1321] p-4 text-slate-200">
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={storyboard.totalDurationSeconds}
                    step={0.5}
                    value={currentTime}
                    aria-label="Seek video timeline"
                    onChange={(e) => setCurrentTime(Number(e.target.value))}
                    className="h-1.5 flex-1 accent-cyan-400 cursor-pointer"
                  />
                  <span className="font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">
                    {formatDurationMMSS(currentTime)} / {formatDurationMMSS(storyboard.totalDurationSeconds)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngineRef.current?.unlock();
                        if (
                          !isPlaying &&
                          currentTime >= storyboard.totalDurationSeconds - 0.15
                        ) {
                          setCurrentTime(0);
                        }
                        setIsPlaying((p) => !p);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 whitespace-nowrap"
                    >
                      {isPlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>{isPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentTime(0);
                      }}
                      aria-label="Restart video"
                      className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnableVoiceover((v) => !v)}
                      aria-label="Mute or unmute narration"
                      title="Narration & Lip-Sync"
                      className={`rounded-xl border p-2 ${
                        enableVoiceover
                          ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          : 'border-slate-800 text-slate-500 hover:bg-slate-800'
                      }`}
                    >
                      {enableVoiceover ? (
                        <Volume2 className="h-3.5 w-3.5" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnableMusicAndSfx((v) => !v)}
                      aria-label="Mute or unmute music and SFX"
                      title="Music, Ambience & SFX"
                      className={`rounded-xl border p-2 ${
                        enableMusicAndSfx
                          ? 'border-slate-700 text-cyan-300 hover:bg-slate-800'
                          : 'border-slate-800 text-slate-500 hover:bg-slate-800'
                      }`}
                    >
                      <Music className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeEngineType === '3d_animation' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setAssetLibraryOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                        >
                          <Box className="h-3.5 w-3.5" />
                          <span>
                            {importedPropName
                              ? `3D Prop: ${importedPropName}`
                              : autoAssetLabels.length > 0
                                ? `Auto 3D (${autoAssetLabels.length})`
                                : 'Free 3D Prop'}
                          </span>
                        </button>
                        {importedPropName && (
                          <button
                            type="button"
                            onClick={() => {
                              importedPropBufferRef.current = null;
                              setImportedPropName(null);
                              engineRef.current?.setCustomGlbProp?.(null);
                            }}
                            aria-label="Remove imported 3D prop"
                            className="rounded-xl border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={handleExportWebM}
                      disabled={isExporting || isGenerating}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      {isExporting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isExporting
                          ? `Rendering ${resolution} (${exportPercent}%)...`
                          : `Export ${resolution} ${fps}fps (.webm)`}
                      </span>
                    </button>
                  </div>
                </div>
                {isExporting && (
                  <div
                    role="progressbar"
                    aria-label="Video export progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={exportPercent}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
                  >
                    <div
                      className="h-full rounded-full bg-cyan-400 transition-all duration-150"
                      style={{ width: `${exportPercent}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Scene Timeline Strip */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {storyboard.title}
                    </h2>
                    {qcReport?.passed && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Motion QC Verified</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {getFormatBadgeLabel(activeEngineType)} · {resolution} {fps}fps · {storyboard.scenes.length} scenes · {formatDurationMMSS(storyboard.totalDurationSeconds)}
                    </span>
                    {onEditStoryboard && (
                      <button
                        type="button"
                        onClick={() => onEditStoryboard(storyboard)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-cyan-300 whitespace-nowrap"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>Edit Storyboard</span>
                      </button>
                    )}
                    {onOpenInEngineStudio && (
                      <div className="flex items-center gap-1">
                        {(['blender', 'unity', 'roblox'] as GameTargetEngine[]).map((eng) => (
                          <button
                            key={eng}
                            type="button"
                            onClick={() => {
                              const summaryPrompt = `${storyboard.title}: ${storyboard.scenes
                                .slice(0, 3)
                                .map((s) => `${s.title} (${s.biome}, ${s.cameraShot})`)
                                .join(' -> ')}`;
                              onOpenInEngineStudio(eng, summaryPrompt);
                            }}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-500/50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            {eng === 'blender' ? 'Blender .py' : eng === 'unity' ? 'Unity C#' : 'Roblox Luau'}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {storyboard.scenes.map((scene: VideoScene, idx: number) => {
                    const startOffset = storyboard.scenes
                      .slice(0, idx)
                      .reduce((sum, s) => sum + s.durationSeconds, 0);
                    const isCurrent = activeFrame?.sceneIndex === idx;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => {
                          setCurrentTime(startOffset + 0.1);
                        }}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          isCurrent
                            ? 'border-indigo-500 bg-indigo-500/10'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {scene.title}
                          </span>
                          <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                            {scene.biome.replace('_', ' ')} · {scene.cameraShot} · {scene.durationSeconds}s
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                          {scene.narration}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
          </div>
        </div>
      </div>
      <FreeAssetLibraryModal
        open={assetLibraryOpen}
        onClose={() => setAssetLibraryOpen(false)}
        contextLabel="3D Animated Video"
        onImportGlb={(buffer: ArrayBuffer, item: FreeAssetItem) => {
          importedPropBufferRef.current = buffer;
          setImportedPropName(item.name);
          engineRef.current?.setCustomGlbProp?.(buffer, item.name);
        }}
      />
    </div>
  );
};
