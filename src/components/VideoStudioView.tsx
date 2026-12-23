import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  Download,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  DEFAULT_HF_VIDEO_SPACE,
  HF_VIDEO_SPACE_PRESETS,
  consumeToolCreditsAndGetReceipt,
  fetchHfVideoStatus,
  generateLumaVideo,
  generateRealVideo,
  generateVeoVideo,
  generateVideoSceneImages,
  generateVideoStoryboard,
  getLatestActiveAccountRecord,
  refundConsumeReceipt,
  subscribeAccountUpdates,
  synthesizeSpeech,
} from '../utils/apiClient';
import { formatCredits, getToolCreditCostTenths } from '../utils/creditsConfig';
import { getFirebaseAuth, saveCloudHistoryItem } from '../firebase';
import { saveVideoToHistory } from '../utils/creationHistory';
import {
  deleteVideoScene,
  formatDurationMMSS,
  inferVideoFormatFromText,
  reorderVideoScene,
  resolveExportDimensions,
  resolveTimelineFrame,
  sanitizeGeneratedScenes,
  validateVideoStoryboardQuality,
} from '../utils/nexoraLogic';
import {
  extendLocalVideoStoryboard,
  synthesizeLocalVideoStoryboard,
} from '../utils/localVideoDirector';
import {
  Motion2DEngine,
  type VideoEngineController,
} from '../utils/motion2DEngine';
import { ProceduralAudioEngine } from '../utils/proceduralAudioEngine';
import { getFreeAiToolsByCategory } from '../utils/freeAiTools';
import type {
  AppLanguage,
  DirectAiEngineId,
  TtsProvider,
  VideoAnimationIntensity,
  VideoAspectRatio,
  VideoCameraOverride,
  VideoDirectSource,
  VideoEngineMode,
  VideoFilmGrade,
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
  onEditStoryboard?: (storyboard: VideoStoryboard) => void;
}

const VIDEO_STARTER_CHIPS: Array<{
  label: string;
  prompt: string;
  style: VideoVisualStyle;
  engineMode: VideoEngineMode;
  directSource?: VideoDirectSource;
  videoType?: VideoFormatType;
  aspectRatio?: VideoAspectRatio;
  durationSeconds?: number;
}> = [
  {
    label: 'Cinematic Supercar (Free Cinema)',
    prompt: 'A matte black supercar drifting through rain-soaked Tokyo neon streets at midnight, volumetric mist, anamorphic lens flare, photorealistic cinema',
    style: 'Realistic 3D',
    engineMode: 'nexora_cinema',
    directSource: 'auto',
    videoType: '2d_motion',
    aspectRatio: '16:9',
  },
  {
    label: 'Viral 30s Short (YT AI)',
    prompt: 'Create a fast-paced 9:16 YouTube Shorts dance stage showcase "Dancer ki taiyaari" with dramatic purple spotlights and kinetic beat captions',
    style: 'Cinematic 3D',
    engineMode: 'veo_ai',
    directSource: 'yt_ai',
    videoType: 'shorts',
    aspectRatio: '9:16',
    durationSeconds: 30,
  },
  {
    label: 'Presentation Deck (Google Vids)',
    prompt: 'Create a startup presentation slideshow covering AI climate analytics, satellite monitoring, customer growth KPIs, and 2026 global roadmap',
    style: 'Educational 3D',
    engineMode: 'veo_ai',
    directSource: 'google_vids',
    videoType: 'presentation_slideshow',
    aspectRatio: '16:9',
    durationSeconds: 30,
  },
  {
    label: 'Motion Reel (ZSky AI)',
    prompt: 'ZSky futuristic neon skyline drone flythrough with glowing cyber towers and ocean mist reflections, crisp ultra-detailed film look',
    style: 'Realistic 3D',
    engineMode: 'veo_ai',
    directSource: 'zsky_ai',
    videoType: '2d_motion',
    aspectRatio: '16:9',
    durationSeconds: 30,
  },
];

const IMAGEN_VIDEO_TYPES: Array<{ id: VideoFormatType; label: string }> = [
  { id: 'shorts', label: 'Shorts (9:16 AI)' },
  { id: 'presentation_slideshow', label: 'Slideshow (16:9)' },
  { id: '2d_motion', label: 'Cinematic Scenes' },
  { id: 'whiteboard_explainer', label: 'Visual Explainer' },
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
  'Educational 3D',
  'Space & Cosmos',
  'Anime 3D',
  'Storybook 3D',
];

const CAMERA_OPTIONS: Array<{ value: VideoCameraOverride; label: string }> = [
  { value: 'auto', label: 'Auto Director' },
  { value: 'dolly-in', label: 'Dolly Push-In' },
  { value: 'tracking', label: 'Tracking Pan' },
  { value: 'orbit', label: 'Orbital Drift' },
  { value: 'aerial', label: 'Aerial Sweep' },
  { value: 'zoom-sweep', label: 'Zoom Pull-Out' },
];

const INTENSITY_OPTIONS: Array<{ id: VideoAnimationIntensity; label: string }> = [
  { id: 'subtle', label: 'Subtle' },
  { id: 'dynamic', label: 'Dynamic' },
  { id: 'cinematic', label: 'Cinematic' },
];

const FILM_GRADE_OPTIONS: Array<{ value: VideoFilmGrade; label: string }> = [
  { value: 'auto', label: 'Auto Cinema Look' },
  { value: 'anamorphic', label: 'Anamorphic Teal/Amber' },
  { value: 'neon_cyber', label: 'Cyber Neon Glow' },
  { value: 'kodak_gold', label: 'Kodak Gold 35mm' },
  { value: 'noir', label: 'Silver Film Noir' },
  { value: 'clean', label: 'Clean Natural' },
];

const VEO_DURATION_OPTIONS = [8, 15, 30, 60];
const LUMA_DURATION_OPTIONS = [5, 9];
const HF_DURATION_OPTIONS = [5, 8, 10];

const INITIAL_EMPTY_STORYBOARD: VideoStoryboard = {
  id: 'initial_empty_deck',
  title: 'NEXORA Free AI Cinema',
  videoType: '2d_motion',
  style: 'Realistic 3D',
  aspectRatio: '16:9',
  totalDurationSeconds: 30,
  createdAt: Date.now(),
  scenes: [
    {
      id: 'ready_1',
      title: 'NEXORA Free AI Cinema Ready',
      narration:
        'Describe your movie scene to generate 4 cinematic keyframes with smooth camera motion, ambient audio, and optional voiceover — 100% free with 0 credits.',
      subtitle: '',
      keyPoints: [],
      durationSeconds: 30,
      biome: 'indoor_studio',
      mood: 'dramatic',
      weather: 'clear',
      cameraShot: 'dolly-in',
      cameraMotion: 'zoom-in',
      transition: 'crossfade',
      background: {
        topColor: '#050812',
        bottomColor: '#0F172A',
        accentColor: '#38BDF8',
        atmosphere: 'minimal',
      },
      actors: [],
      props: [],
      elements: [],
    },
  ],
};

function getFormatBadgeLabel(type: Exclude<VideoFormatType, 'auto'>): string {
  switch (type) {
    case '3d_animation':
      return 'Meta AI Cinema';
    case '2d_motion':
      return 'AI Scenes';
    case 'presentation_slideshow':
      return 'AI Slideshow';
    case 'shorts':
      return '9:16 AI Shorts';
    case 'whiteboard_explainer':
      return 'Visual Explainer';
    case 'cinematic_story':
      return 'Cinematic Story';
  }
}

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  language,
  voiceName,
  initialStoryboard,
  onEditStoryboard,
}) => {
  const [topic, setTopic] = useState('');
  const [engineMode, setEngineMode] = useState<VideoEngineMode>('hf_gradio');
  const [hfSpaceUrl, setHfSpaceUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('nexora_hf_video_space_url') || DEFAULT_HF_VIDEO_SPACE;
    } catch {
      return DEFAULT_HF_VIDEO_SPACE;
    }
  });
  const [hfEnhancePrompt, setHfEnhancePrompt] = useState<boolean>(true);
  const [hfTokenConfigured, setHfTokenConfigured] = useState<boolean>(false);
  const [showHfSettings, setShowHfSettings] = useState<boolean>(false);
  const [hfVideoUrl, setHfVideoUrl] = useState<string | null>(null);
  const [hfVideoSpaceLabel, setHfVideoSpaceLabel] = useState<string>('');
  const [hfVideoError, setHfVideoError] = useState<string | null>(null);
  const [hfDurationSeconds, setHfDurationSeconds] = useState<number>(5);
  const [flowMode, setFlowMode] = useState<'text_to_video' | 'frames_to_video' | 'scenebuilder'>(
    'text_to_video'
  );
  const [videoType, setVideoType] = useState<VideoFormatType>('2d_motion');
  const [durationSeconds, setDurationSeconds] = useState(30);
  const [veoDurationSeconds, setVeoDurationSeconds] = useState(15);
  const [metaYtSource, setMetaYtSource] = useState<VideoDirectSource>('auto');
  const [directEngineNotice, setDirectEngineNotice] = useState<string>('');
  const [style, setStyle] = useState<VideoVisualStyle>('Realistic 3D');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [resolution, setResolution] = useState<VideoResolution>('720p');
  const [fps, setFps] = useState<VideoFps>(30);
  const [animationIntensity, setAnimationIntensity] =
    useState<VideoAnimationIntensity>('cinematic');
  const [cameraOverride, setCameraOverride] = useState<VideoCameraOverride>('auto');
  const [filmGrade, setFilmGrade] = useState<VideoFilmGrade>('auto');
  const [cinemaBars, setCinemaBars] = useState<boolean>(false);
  const [enableVoiceover, setEnableVoiceover] = useState(true);
  const [enableMusicAndSfx, setEnableMusicAndSfx] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [nativeVideoModel, setNativeVideoModel] = useState<
    'gemini-omni-1.2-flash' | 'veo-3.1-generate-001'
  >('gemini-omni-1.2-flash');
  const [nativeVideoUrl, setNativeVideoUrl] = useState<string | null>(null);
  const [nativeApiError, setNativeApiError] = useState<string | null>(null);
  const [isNativeGenerating, setIsNativeGenerating] = useState(false);
  const [regeneratingSceneId, setRegeneratingSceneId] = useState<string | null>(null);

  const [storyboard, setStoryboard] = useState<VideoStoryboard>(
    () => initialStoryboard || INITIAL_EMPTY_STORYBOARD
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExtending, setIsExtending] = useState(false);
  const [extendPrompt, setExtendPrompt] = useState('');
  const [genPercent, setGenPercent] = useState(0);
  const [genStage, setGenStage] = useState('');
  const [genElapsed, setGenElapsed] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportPercent, setExportPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [veoVideoUrl, setVeoVideoUrl] = useState<string | null>(null);
  const [veoInteractionId, setVeoInteractionId] = useState<string | null>(null);
  const [lumaGenerationId, setLumaGenerationId] = useState<string | null>(null);
  const [lumaDurationSeconds, setLumaDurationSeconds] = useState<number>(5);
  const [veoClipDuration, setVeoClipDuration] = useState<number>(0);
  const [activeMediaModel, setActiveMediaModel] = useState<string>('');
  const [veoRefs, setVeoRefs] = useState<
    Array<{ id: string; name: string; mimeType: string; dataBase64: string; previewUrl: string }>
  >([]);
  const [isAccountUnlimited, setIsAccountUnlimited] = useState<boolean>(() =>
    Boolean(getLatestActiveAccountRecord()?.isUnlimited)
  );
  const freeVideoTools = useMemo(() => getFreeAiToolsByCategory('video'), []);

  const activeDurationSeconds =
    engineMode === 'hf_gradio'
      ? hfDurationSeconds
      : engineMode === 'luma_ai'
        ? lumaDurationSeconds
        : engineMode === 'veo_ai'
          ? veoDurationSeconds
          : durationSeconds;
  const activeVideoCostTenths =
    engineMode === 'nexora_cinema'
      ? 0
      : getToolCreditCostTenths('video', {
          durationSeconds: activeDurationSeconds,
        });
  const activeExtendDuration =
    engineMode === 'luma_ai' ? 5 : engineMode === 'veo_ai' ? 15 : 15;
  const activeExtendCostTenths =
    engineMode === 'nexora_cinema'
      ? 0
      : getToolCreditCostTenths('video', {
          durationSeconds: activeExtendDuration,
        });

  useEffect(() => {
    try {
      localStorage.setItem('nexora_hf_video_space_url', hfSpaceUrl);
    } catch {
      // Ignore storage quota errors
    }
  }, [hfSpaceUrl]);

  useEffect(() => {
    fetchHfVideoStatus()
      .then((res) => setHfTokenConfigured(Boolean(res.hfTokenConfigured)))
      .catch(() => {});
  }, []);

  const getDirectSourceLabel = (src: VideoDirectSource): string => {
    switch (src) {
      case 'meta_ai':
        return 'Meta AI';
      case 'yt_ai':
        return 'YT AI';
      case 'google_vids':
        return 'Google Vids';
      case 'zsky_ai':
        return 'ZSky AI';
      default:
        return 'Meta AI · YT AI · Google Vids · ZSky';
    }
  };

  const selectDirectAiSource = (
    src: VideoDirectSource,
    options?: { fillPromptIfEmpty?: boolean }
  ) => {
    setEngineMode('veo_ai');
    setIsPlaying(false);
    setMetaYtSource(src);

    if (src === 'yt_ai') {
      setAspectRatio('9:16');
      setVideoType('shorts');
      setCinemaBars(false);
    } else if (src === 'google_vids') {
      setAspectRatio('16:9');
      setVideoType('presentation_slideshow');
      setCinemaBars(false);
    } else if (src === 'zsky_ai') {
      setAspectRatio('16:9');
      setVideoType('2d_motion');
      setCinemaBars(false);
    } else if (src === 'meta_ai') {
      setVideoType('cinematic_story');
    }

    if (options?.fillPromptIfEmpty && !topic.trim() && src !== 'auto') {
      const matched = freeVideoTools.find((t) => t.id === (src as DirectAiEngineId));
      if (matched?.starterPrompt) {
        setTopic(matched.starterPrompt);
      }
    }

    setDirectEngineNotice(`${getDirectSourceLabel(src)} active inside NEXORA`);
    window.setTimeout(() => setDirectEngineNotice(''), 2200);
  };

  useEffect(() => {
    setIsAccountUnlimited(Boolean(getLatestActiveAccountRecord()?.isUnlimited));
    return subscribeAccountUpdates((acct) => {
      setIsAccountUnlimited(Boolean(acct.isUnlimited));
    });
  }, []);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<VideoEngineController | null>(null);
  const audioEngineRef = useRef<ProceduralAudioEngine | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const sceneAudioMapRef = useRef<Map<string, string>>(new Map());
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
    return storyboard.videoType || 'shorts';
  }, [videoType, storyboard.videoType]);

  const exportDims = useMemo(
    () => resolveExportDimensions(aspectRatio, resolution),
    [aspectRatio, resolution]
  );

  if (!audioEngineRef.current) {
    audioEngineRef.current = new ProceduralAudioEngine();
  }

  // Mount Ken Burns Imagen Scene Renderer whenever canvas mode is active
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const handleAdvance = (nextTime: number, finished: boolean) => {
      setCurrentTime(nextTime);
      if (finished) {
        setIsPlaying(false);
      }
    };

    const canvasMode: Exclude<VideoFormatType, 'auto' | '3d_animation'> =
      activeEngineType === '3d_animation' ? '2d_motion' : activeEngineType;

    const engine = new Motion2DEngine(mount, canvasMode, handleAdvance);
    engineRef.current = engine;
    engine.setRenderOptions?.({
      cameraOverride,
      animationIntensity,
      visualStyle: style,
      aspectRatio,
      filmGrade,
      cinemaBars,
      isSpeaking: isPlayingRef.current && enableVoiceover,
      showSubtitles,
    });
    engine.syncTimeline(storyboardRef.current, currentTimeRef.current, isPlayingRef.current);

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

  useEffect(() => {
    engineRef.current?.setRenderOptions?.({
      cameraOverride,
      animationIntensity,
      visualStyle: style,
      aspectRatio,
      filmGrade,
      cinemaBars,
      isSpeaking: isPlaying && enableVoiceover,
      showSubtitles,
    });
  }, [
    cameraOverride,
    animationIntensity,
    style,
    aspectRatio,
    filmGrade,
    cinemaBars,
    isPlaying,
    enableVoiceover,
    showSubtitles,
  ]);

  useEffect(() => {
    if (initialStoryboard && initialStoryboard.id) {
      setStoryboard(initialStoryboard);
      setEngineMode('nexora_cinema');
      setCurrentTime(0);
      setIsPlaying(false);
    }
  }, [initialStoryboard]);

  useEffect(() => {
    engineRef.current?.resize();
  }, [aspectRatio, engineMode]);

  useEffect(() => {
    return () => {
      if (veoVideoUrl && veoVideoUrl.startsWith('blob:')) {
        URL.revokeObjectURL(veoVideoUrl);
      }
    };
  }, [veoVideoUrl]);

  useEffect(() => {
    engineRef.current?.syncTimeline(storyboard, currentTime, isPlaying);
  }, [storyboard, currentTime, isPlaying]);

  const activeFrame = resolveTimelineFrame(storyboard, currentTime);
  const hasRealImagenScenes = storyboard.scenes.some((sc) => Boolean(sc.imageUrl));
  const isCanvasPlaybackActive =
    !nativeVideoUrl &&
    !hfVideoUrl &&
    engineMode !== 'hf_gradio' &&
    (engineMode === 'nexora_cinema' ||
      (engineMode === 'veo_ai' && !veoVideoUrl && hasRealImagenScenes));

  useEffect(() => {
    engineRef.current?.resize();
  }, [aspectRatio, engineMode, veoVideoUrl, hasRealImagenScenes]);

  // Sync Ambient BGM & SFX for Shorts / Slideshow / Meta AI + YT AI playback
  useEffect(() => {
    const audioEng = audioEngineRef.current;
    if (!audioEng) return;

    if (!isCanvasPlaybackActive || !isPlaying || !enableMusicAndSfx || !activeFrame) {
      audioEng.stopLive();
      return;
    }

    audioEng.startLive(activeFrame.scene, storyboard.title || topic);
  }, [isCanvasPlaybackActive, isPlaying, enableMusicAndSfx, activeFrame?.scene.id, storyboard.title, topic]);

  // Sync TTS / Web Speech API voiceover across scenes
  useEffect(() => {
    const clearKeepAlive = () => {
      if (speechKeepAliveRef.current !== null) {
        window.clearInterval(speechKeepAliveRef.current);
        speechKeepAliveRef.current = null;
      }
    };

    const stopActiveVoice = () => {
      clearKeepAlive();
      if (ttsAudioRef.current) {
        ttsAudioRef.current.pause();
        ttsAudioRef.current.src = '';
        ttsAudioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };

    if (!isCanvasPlaybackActive || !isPlaying || !enableVoiceover) {
      stopActiveVoice();
      lastAudioSceneRef.current = null;
      return;
    }

    const frame = resolveTimelineFrame(storyboard, currentTime);
    if (!frame || !frame.scene.narration) return;

    if (lastAudioSceneRef.current !== frame.scene.id) {
      lastAudioSceneRef.current = frame.scene.id;
      stopActiveVoice();

      const speakWebSpeech = () => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
        const utter = new SpeechSynthesisUtterance(frame.scene.narration);
        const langMap: Partial<Record<AppLanguage, string>> = {
          Hindi: 'hi-IN',
          Hinglish: 'en-IN',
          English: 'en-US',
        };
        utter.lang = langMap[language] || 'en-US';
        utter.pitch =
          voiceName === 'Fenrir' || voiceName === 'Charon'
            ? 0.92
            : voiceName === 'Zephyr'
              ? 1.08
              : 1.0;
        utter.rate = activeEngineType === 'shorts' ? 1.08 : 1.0;
        utter.onend = clearKeepAlive;
        utter.onerror = clearKeepAlive;
        window.speechSynthesis.speak(utter);

        speechKeepAliveRef.current = window.setInterval(() => {
          if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
            window.speechSynthesis.pause();
            window.speechSynthesis.resume();
          }
        }, 9000);
      };

      const cachedGeminiVoiceUrl = sceneAudioMapRef.current.get(frame.scene.id);
      if (cachedGeminiVoiceUrl && typeof Audio !== 'undefined') {
        const audio = new Audio(cachedGeminiVoiceUrl);
        audio.playbackRate = activeEngineType === 'shorts' ? 1.06 : 1.0;
        ttsAudioRef.current = audio;
        audio.play().catch(() => {
          speakWebSpeech();
        });
      } else {
        speakWebSpeech();
      }
    }
  }, [isCanvasPlaybackActive, isPlaying, enableVoiceover, currentTime, storyboard, voiceName, language, activeEngineType]);

  useEffect(() => {
    return () => {
      if (speechKeepAliveRef.current !== null) {
        window.clearInterval(speechKeepAliveRef.current);
      }
      if (ttsAudioRef.current) {
        ttsAudioRef.current.pause();
        ttsAudioRef.current = null;
      }
      audioEngineRef.current?.dispose();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleVeoRefUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const picked = Array.from(files).slice(0, 2 - veoRefs.length);
    for (const file of picked) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read reference image.'));
        reader.readAsDataURL(file);
      }).catch(() => '');
      if (!dataUrl) continue;
      const commaIdx = dataUrl.indexOf(',');
      const dataBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      setVeoRefs((prev) => [
        ...prev.slice(0, 1),
        {
          id: `vref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'image/png',
          dataBase64,
          previewUrl: dataUrl,
        },
      ]);
    }
  };

  const base64VideoToObjectUrl = (b64: string, mimeType: string): string => {
    const clean = b64.replace(/^data:[^;]+;base64,/, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'video/mp4' });
    return URL.createObjectURL(blob);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;

    audioEngineRef.current?.unlock();
    const startedAt = Date.now();
    const resolvedFormat = inferVideoFormatFromText(topic, videoType);
    const isImagenDeckMode =
      engineMode === 'nexora_cinema' &&
      (resolvedFormat === 'shorts' ||
        resolvedFormat === 'presentation_slideshow' ||
        resolvedFormat === '2d_motion' ||
        resolvedFormat === 'whiteboard_explainer');
    const targetEngine: VideoEngineMode =
      engineMode === 'hf_gradio'
        ? 'hf_gradio'
        : isImagenDeckMode
          ? 'nexora_cinema'
          : engineMode === 'luma_ai'
            ? 'luma_ai'
            : 'veo_ai';

    if (targetEngine !== engineMode) {
      setEngineMode(targetEngine);
    }

    const effectiveCostDuration =
      targetEngine === 'hf_gradio'
        ? hfDurationSeconds
        : targetEngine === 'luma_ai'
          ? lumaDurationSeconds
          : targetEngine === 'veo_ai'
            ? veoDurationSeconds
            : durationSeconds;
    const videoCostTenths =
      targetEngine === 'nexora_cinema'
        ? 0
        : getToolCreditCostTenths('video', {
            durationSeconds: effectiveCostDuration,
          });
    setNativeVideoUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    setNativeApiError(null);
    setHfVideoError(null);
    let consumeReceipt: string | null = null;

    setIsGenerating(true);
    setGenPercent(targetEngine === 'hf_gradio' ? 12 : 10);
    setGenElapsed(0);
    setGenStage(targetEngine === 'hf_gradio' ? 'Connecting to GPU...' : '');
    setError(null);
    setIsPlaying(false);
    setCurrentTime(0);

    const ticker = window.setInterval(() => {
      setGenElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);

    try {
      if (videoCostTenths > 0) {
        consumeReceipt = await consumeToolCreditsAndGetReceipt('video', {
          durationSeconds: effectiveCostDuration,
        });
      }

      if (targetEngine === 'hf_gradio') {
        const hfRes = await generateRealVideo(
          {
            prompt: topic.trim(),
            spaceUrl: hfSpaceUrl.trim() || DEFAULT_HF_VIDEO_SPACE,
            aspectRatio,
            resolution,
            durationSeconds: hfDurationSeconds,
            enhancePrompt: hfEnhancePrompt,
          },
          undefined,
          (stage, pct) => {
            setGenStage(stage);
            setGenPercent(pct);
          }
        );
        const playableUrl = hfRes.videoBase64
          ? base64VideoToObjectUrl(hfRes.videoBase64, hfRes.mimeType || 'video/mp4')
          : hfRes.videoUrl;
        if (!playableUrl) {
          throw new Error('GPU Space returned an empty video file.');
        }
        setHfVideoUrl((prev) => {
          if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
          return playableUrl;
        });
        setHfVideoSpaceLabel(hfRes.space || hfSpaceUrl.trim() || DEFAULT_HF_VIDEO_SPACE);
        setActiveMediaModel(hfRes.model || hfRes.space || 'LTX-2.5');
        setVeoClipDuration(hfRes.durationSeconds || hfDurationSeconds);
        setGenPercent(100);
        setGenStage('MP4 ready!');
        return;
      }

      if (targetEngine === 'luma_ai') {
        setGenStage('Luma Labs · Rendering Ray-2 MP4 stream (may take 30-90s)...');
        setGenPercent(32);

        const lumaRes = await generateLumaVideo(
          {
            prompt: topic.trim(),
            durationSeconds: lumaDurationSeconds,
            aspectRatio,
            resolution,
            style,
            cameraOverride,
            filmGrade,
            model: 'ray-2',
          },
          undefined,
          { skipCreditCharge: true }
        );

        const nextUrl = lumaRes.videoBase64
          ? base64VideoToObjectUrl(lumaRes.videoBase64, lumaRes.mimeType)
          : lumaRes.videoUrl;
        if (!nextUrl) {
          throw new Error('Luma Labs returned an empty video stream.');
        }
        setVeoVideoUrl((prev) => {
          if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setLumaGenerationId(lumaRes.generationId || null);
        setActiveMediaModel(lumaRes.model || 'ray-2');
        setVeoClipDuration(lumaRes.durationSeconds || lumaDurationSeconds);
        setGenPercent(100);
        setGenStage('Luma Labs Ray-2 MP4 ready!');
        return;
      }

      if (targetEngine === 'veo_ai') {
        setGenStage(`${getDirectSourceLabel(metaYtSource)} · Generating scenes & artwork...`);
        setGenPercent(36);

        const veoRes = await generateVeoVideo(
          {
            prompt: topic.trim(),
            durationSeconds: veoDurationSeconds,
            aspectRatio,
            resolution,
            style,
            cameraOverride,
            filmGrade,
            language,
            videoSource: metaYtSource,
            referenceImages: veoRefs.map((r) => ({
              mimeType: r.mimeType,
              dataBase64: r.dataBase64,
            })),
          },
          undefined,
          { skipCreditCharge: true }
        );

        const nextUrl = veoRes.videoBase64
          ? base64VideoToObjectUrl(veoRes.videoBase64, veoRes.mimeType)
          : veoRes.videoUrl || '';

        if (nextUrl) {
          setVeoVideoUrl((prev) => {
            if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
            return nextUrl;
          });
          setVeoInteractionId(veoRes.interactionId || null);
          setActiveMediaModel(veoRes.model || 'Meta AI · YT AI');
          setVeoClipDuration(veoRes.durationSeconds || veoDurationSeconds);
          setGenPercent(100);
          setGenStage('Meta AI · YT AI MP4 ready!');
          return;
        }

        if (veoRes.storyboard && Array.isArray(veoRes.storyboard.scenes) && veoRes.storyboard.scenes.length > 0) {
          setVeoVideoUrl((prev) => {
            if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
            return null;
          });

          const finalBoard: VideoStoryboard = {
            ...veoRes.storyboard,
            aspectRatio: (veoRes.aspectRatio as VideoAspectRatio) || aspectRatio,
            filmGrade,
          };
          if (finalBoard.aspectRatio && finalBoard.aspectRatio !== aspectRatio) {
            setAspectRatio(finalBoard.aspectRatio);
          }
          if (finalBoard.videoType) {
            setVideoType(finalBoard.videoType);
          }

          sceneAudioMapRef.current.clear();
          setVeoInteractionId(veoRes.interactionId || finalBoard.id || null);
          setActiveMediaModel(veoRes.model || 'Meta AI + YT AI Studio');
          setVeoClipDuration(finalBoard.totalDurationSeconds || veoDurationSeconds);
          saveVideoToHistory(finalBoard);
          const fbUser = getFirebaseAuth().currentUser;
          if (fbUser?.emailVerified) {
            void saveCloudHistoryItem(fbUser, {
              id: finalBoard.id,
              category: 'video',
              title: finalBoard.title,
              subtitle: `${finalBoard.scenes.length} scenes · ${veoRes.model || 'Meta AI + YT AI'}`,
              prompt: topic.trim().slice(0, 2000),
              summary: finalBoard.scenes.map((s) => s.title).join(' -> ').slice(0, 2000),
            });
          }

          setStoryboard(finalBoard);
          lastAudioSceneRef.current = null;
          setGenPercent(100);
          setGenStage(`${veoRes.model || 'Meta AI · YT AI'} ready!`);
          await new Promise((r) => setTimeout(r, 120));
          setCurrentTime(0);
          setIsPlaying(true);
          return;
        }

        throw new Error('Meta AI · YT AI returned an empty video payload.');
      }

      // Imagen Multi-Scene Shorts / Slideshow Path (NO fake blocky shapes!)
      const effectiveAspectRatio: VideoAspectRatio =
        resolvedFormat === 'shorts'
          ? '9:16'
          : resolvedFormat === 'presentation_slideshow'
            ? '16:9'
            : aspectRatio;
      const effectiveCinemaBars =
        resolvedFormat === 'shorts' || resolvedFormat === 'presentation_slideshow'
          ? false
          : cinemaBars;

      if (effectiveAspectRatio !== aspectRatio) {
        setAspectRatio(effectiveAspectRatio);
      }
      if (effectiveCinemaBars !== cinemaBars) {
        setCinemaBars(effectiveCinemaBars);
      }

      setGenStage(
        resolvedFormat === 'presentation_slideshow'
          ? 'Gemini 3.5 Flash Lite · Writing deck script & voiceover...'
          : 'Gemini 3.5 Flash Lite · Writing viral Shorts script & prompts...'
      );
      setGenPercent(24);

      let nextBoard: VideoStoryboard | null = null;
      try {
        const aiBoard = await generateVideoStoryboard(
          {
            topic: topic.trim(),
            durationSeconds,
            videoType: resolvedFormat,
            style,
            aspectRatio: effectiveAspectRatio,
            language,
            animationIntensity,
            cameraOverride,
          },
          AbortSignal.timeout(26000),
          { skipCreditCharge: true }
        );
        if (aiBoard && Array.isArray(aiBoard.scenes) && aiBoard.scenes.length > 0) {
          const sanitized = sanitizeGeneratedScenes(aiBoard.scenes, durationSeconds, topic, style);
          const candidate: VideoStoryboard = {
            id: `vid_poll_${Date.now()}`,
            title: aiBoard.title || topic.trim().slice(0, 64),
            videoType:
              aiBoard.videoType && aiBoard.videoType !== 'auto'
                ? aiBoard.videoType
                : resolvedFormat,
            style,
            aspectRatio: effectiveAspectRatio,
            filmGrade,
            cinemaBars: effectiveCinemaBars,
            totalDurationSeconds: sanitized.reduce((sum, s) => sum + s.durationSeconds, 0),
            createdAt: Date.now(),
            scenes: sanitized,
          };
          nextBoard = {
            ...candidate,
            qualityReport: validateVideoStoryboardQuality(candidate),
          };
        }
      } catch {
        // Script fallback below only writes text beats — real visuals come from Pollinations.ai below
      }

      if (!nextBoard) {
        nextBoard = synthesizeLocalVideoStoryboard({
          topic,
          durationSeconds,
          videoType: resolvedFormat,
          style,
          aspectRatio: effectiveAspectRatio,
          language,
          cameraOverride,
        });
        nextBoard = {
          ...nextBoard,
          filmGrade,
          cinemaBars: effectiveCinemaBars,
        };
      }

      // Generate AI scene frames via Gemini 2.5 Flash Image -> Pollinations Flux -> clean SVG fallback + Gemini TTS voiceover
      setGenStage(
        `Gemini Image · Rendering ${nextBoard.scenes.length} ${effectiveAspectRatio} AI scenes + voiceover...`
      );
      setGenPercent(52);

      const voiceoverPromise = enableVoiceover
        ? Promise.allSettled(
            nextBoard.scenes.slice(0, 6).map(async (sc) => {
              if (!sc.narration?.trim()) return null;
              const ttsRes = await synthesizeSpeech(
                {
                  text: sc.narration,
                  voiceName,
                  style:
                    resolvedFormat === 'shorts'
                      ? 'Energetic, crisp short-form creator voiceover'
                      : 'Warm, clear executive narrator',
                  provider: 'gemini',
                },
                AbortSignal.timeout(15000),
                { skipCreditCharge: true }
              );
              return ttsRes.audioBase64
                ? { id: sc.id, audioUrl: `data:${ttsRes.mimeType};base64,${ttsRes.audioBase64}` }
                : null;
            })
          )
        : Promise.resolve([]);

      const [imageBatch, voiceResults] = await Promise.all([
        generateVideoSceneImages(
          {
            aspectRatio: effectiveAspectRatio,
            style,
            videoType: resolvedFormat,
            scenes: nextBoard.scenes.map((sc) => ({
              id: sc.id,
              title: sc.title,
              prompt: sc.imagePrompt || `${sc.title}. ${sc.narration}`,
            })),
          },
          undefined,
          (done, total, detail) => {
            setGenStage(detail);
            const pct = 50 + Math.round((done / Math.max(1, total)) * 45);
            setGenPercent(Math.min(96, pct));
          }
        ),
        voiceoverPromise,
      ]);

      sceneAudioMapRef.current.clear();
      for (const vr of voiceResults) {
        if (vr.status === 'fulfilled' && vr.value?.id && vr.value.audioUrl) {
          sceneAudioMapRef.current.set(vr.value.id, vr.value.audioUrl);
        }
      }

      const urlMap = new Map<string, string>();
      for (const item of imageBatch.images || []) {
        if (item.id && item.imageUrl) {
          urlMap.set(item.id, item.imageUrl);
        }
      }

      const scenesWithImages: VideoScene[] = nextBoard.scenes.map((sc, idx) => ({
        ...sc,
        actors: [],
        props: [],
        imageUrl: urlMap.get(sc.id) || imageBatch.images?.[idx]?.imageUrl || '',
      }));

      if (scenesWithImages.some((sc) => !sc.imageUrl)) {
        throw new Error('Scene renderer returned incomplete scene frames. Please retry.');
      }

      const finalBoard: VideoStoryboard = {
        ...nextBoard,
        scenes: scenesWithImages,
      };

      setActiveMediaModel(imageBatch.model || 'gemini-2.5-flash-image');
      saveVideoToHistory(finalBoard);
      const fbUser = getFirebaseAuth().currentUser;
      if (fbUser?.emailVerified) {
        void saveCloudHistoryItem(fbUser, {
          id: finalBoard.id,
          category: 'video',
          title: finalBoard.title,
          subtitle: `${finalBoard.scenes.length} AI scenes · ${finalBoard.style}`,
          prompt: topic.trim().slice(0, 2000),
          summary: finalBoard.scenes.map((s) => s.title).join(' -> ').slice(0, 2000),
        });
      }

      setStoryboard(finalBoard);
      lastAudioSceneRef.current = null;
      setGenPercent(100);
      setGenStage('AI scenes & voiceover ready!');
      await new Promise((r) => setTimeout(r, 120));
      setCurrentTime(0);
      setIsPlaying(true);
    } catch (err) {
      if (consumeReceipt) {
        void refundConsumeReceipt(consumeReceipt);
      }
      const errMessage = err instanceof Error ? err.message : 'Failed to generate AI video.';
      if (targetEngine === 'hf_gradio') {
        setHfVideoError(errMessage);
      } else {
        setError(errMessage);
      }
      setGenPercent(0);
      setGenStage('');
    } finally {
      window.clearInterval(ticker);
      setIsGenerating(false);
    }
  };

  const handleExtendScene = async () => {
    if (isGenerating || isExtending) return;

    if (engineMode === 'luma_ai') {
      if (!lumaGenerationId) {
        setError('Generate an initial Luma Labs MP4 clip first to extend it.');
        return;
      }
      const videoCostTenths = getToolCreditCostTenths('video', { durationSeconds: 5 });
      let consumeReceipt: string | null = null;
      setIsExtending(true);
      setError(null);
      try {
        if (videoCostTenths > 0) {
          consumeReceipt = await consumeToolCreditsAndGetReceipt('video', {
            durationSeconds: 5,
          });
        }
        const lumaRes = await generateLumaVideo(
          {
            prompt:
              extendPrompt.trim() ||
              'Continue the shot smoothly with sweeping cinematic camera movement and dramatic lighting.',
            durationSeconds: 5,
            aspectRatio,
            resolution,
            style,
            cameraOverride,
            filmGrade,
            model: 'ray-2',
            previousGenerationId: lumaGenerationId,
          },
          undefined,
          { skipCreditCharge: true }
        );
        const nextUrl = lumaRes.videoBase64
          ? base64VideoToObjectUrl(lumaRes.videoBase64, lumaRes.mimeType)
          : lumaRes.videoUrl;
        setVeoVideoUrl((prev) => {
          if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setLumaGenerationId(lumaRes.generationId || lumaGenerationId);
        setVeoClipDuration((prev) => prev + (lumaRes.durationSeconds || 5));
        setExtendPrompt('');
      } catch (err) {
        if (consumeReceipt) {
          void refundConsumeReceipt(consumeReceipt);
        }
        setError(err instanceof Error ? err.message : 'Failed to extend Luma Labs clip.');
      } finally {
        setIsExtending(false);
      }
      return;
    }

    if (engineMode === 'veo_ai') {
      if (!veoInteractionId && !hasRealImagenScenes) {
        setError('Generate a Meta AI / YT AI video first before extending it.');
        return;
      }
      const videoCostTenths = getToolCreditCostTenths('video', { durationSeconds: 15 });
      let consumeReceipt: string | null = null;
      setIsExtending(true);
      setError(null);
      try {
        if (videoCostTenths > 0) {
          consumeReceipt = await consumeToolCreditsAndGetReceipt('video', {
            durationSeconds: 15,
          });
        }
        const prevTotal = storyboard.totalDurationSeconds;
        const veoRes = await generateVeoVideo(
          {
            prompt:
              extendPrompt.trim() ||
              'Continue the shot smoothly with sweeping cinematic camera movement and dramatic atmosphere.',
            durationSeconds: 15,
            aspectRatio,
            resolution,
            style,
            cameraOverride,
            filmGrade,
            language,
            videoSource: metaYtSource,
            previousInteractionId: veoInteractionId || storyboard.id,
            previousStoryboard: veoVideoUrl ? null : storyboard,
          },
          undefined,
          { skipCreditCharge: true }
        );
        const nextUrl = veoRes.videoBase64
          ? base64VideoToObjectUrl(veoRes.videoBase64, veoRes.mimeType)
          : veoRes.videoUrl || '';
        if (nextUrl) {
          setVeoVideoUrl((prev) => {
            if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
            return nextUrl;
          });
          setVeoInteractionId(veoRes.interactionId || veoInteractionId);
          setVeoClipDuration((prev) => prev + (veoRes.durationSeconds || 15));
          setExtendPrompt('');
          return;
        }
        if (veoRes.storyboard && Array.isArray(veoRes.storyboard.scenes) && veoRes.storyboard.scenes.length > 0) {
          setStoryboard(veoRes.storyboard);
          setVeoInteractionId(veoRes.interactionId || veoInteractionId);
          setExtendPrompt('');
          setCurrentTime(Math.max(0, prevTotal - 0.5));
          setIsPlaying(true);
          return;
        }
        throw new Error('Extended Meta AI / YT AI video returned empty data.');
      } catch (err) {
        if (consumeReceipt) {
          void refundConsumeReceipt(consumeReceipt);
        }
        setError(err instanceof Error ? err.message : 'Failed to extend Meta AI / YT AI clip.');
      } finally {
        setIsExtending(false);
      }
      return;
    }

    if (!hasRealImagenScenes) {
      setError('Generate an AI Shorts or Slideshow deck first before extending it.');
      return;
    }

    const extendCostTenths = 0;
    let imagenExtendReceipt: string | null = null;
    setIsExtending(true);
    setError(null);
    try {
      void extendCostTenths;
      const prevTotal = storyboard.totalDurationSeconds;
      const extendedDraft = extendLocalVideoStoryboard(storyboard, 15, extendPrompt);
      const lastNewScene = extendedDraft.scenes[extendedDraft.scenes.length - 1];
      const [imgResp, ttsAttempt] = await Promise.all([
        generateVideoSceneImages({
          aspectRatio: storyboard.aspectRatio,
          style: storyboard.style,
          videoType: storyboard.videoType,
          scenes: [
            {
              id: lastNewScene.id,
              title: lastNewScene.title,
              prompt:
                extendPrompt.trim() ||
                lastNewScene.imagePrompt ||
                `${lastNewScene.title}. ${lastNewScene.narration}`,
            },
          ],
        }),
        enableVoiceover && lastNewScene.narration
          ? synthesizeSpeech(
              {
                text: lastNewScene.narration,
                voiceName,
                style: 'Warm, clear narrator',
                provider: 'gemini',
              },
              AbortSignal.timeout(15000),
              { skipCreditCharge: true }
            ).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (ttsAttempt?.audioBase64) {
        sceneAudioMapRef.current.set(
          lastNewScene.id,
          `data:${ttsAttempt.mimeType};base64,${ttsAttempt.audioBase64}`
        );
      }
      const newUrl = imgResp.images?.[0]?.imageUrl;
      if (!newUrl) {
        throw new Error('Scene renderer returned an empty extension scene.');
      }
      const updatedScenes = extendedDraft.scenes.map((sc, idx) =>
        idx === extendedDraft.scenes.length - 1
          ? { ...sc, actors: [], props: [], imageUrl: newUrl }
          : sc
      );
      setStoryboard({ ...extendedDraft, scenes: updatedScenes });
      setExtendPrompt('');
      setCurrentTime(Math.max(0, prevTotal - 0.5));
      setIsPlaying(true);
    } catch (err) {
      if (imagenExtendReceipt) {
        void refundConsumeReceipt(imagenExtendReceipt);
      }
      setError(err instanceof Error ? err.message : 'Failed to extend AI scene.');
    } finally {
      setIsExtending(false);
    }
  };

  const handleGenerateNativeVideo = async () => {
    const cleanPrompt = topic.trim();
    if (!cleanPrompt || isGenerating || isNativeGenerating) return;
    setNativeApiError(null);
    setError(null);
    setIsPlaying(false);
    setIsNativeGenerating(true);
    setGenPercent(15);
    setGenStage('Sending prompt to video model...');
    const startedAt = Date.now();
    const ticker = window.setInterval(() => {
      setGenElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    try {
      const firstRef = flowMode === 'frames_to_video' ? veoRefs[0] : undefined;
      const startRes = await fetch('/api/video/generate-native', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: cleanPrompt,
          aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
          mode: firstRef ? 'frames_to_video' : 'text_to_video',
          imageBase64: firstRef?.dataBase64,
          imageMimeType: firstRef?.mimeType,
          model: nativeVideoModel,
        }),
      });
      const startData = (await startRes.json().catch(() => ({}))) as {
        error?: string;
        requiresPaidVideoAccess?: boolean;
        operationId?: string;
        done?: boolean;
        status?: string;
        videoBase64?: string;
        videoUri?: string;
        mimeType?: string;
      };
      if (!startRes.ok) {
        throw new Error(
          startData.error ||
            'A Gemini API key with video model access (billing enabled) is required for native MP4 models.'
        );
      }
      if (startData.done && (startData.videoBase64 || startData.videoUri)) {
        const nextUrl = startData.videoBase64
          ? base64VideoToObjectUrl(startData.videoBase64, startData.mimeType || 'video/mp4')
          : String(startData.videoUri || '');
        setNativeVideoUrl((prev) => {
          if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setActiveMediaModel(nativeVideoModel);
        setGenPercent(100);
        setGenStage('Finalizing MP4...');
        return;
      }
      if (!startData.operationId) {
        throw new Error('Native video API returned no operation ID or video stream.');
      }
      let attempts = 0;
      while (attempts < 36) {
        attempts += 1;
        setGenPercent(Math.min(92, 22 + attempts * 2));
        setGenStage('Rendering motion & physics...');
        await new Promise((r) => setTimeout(r, 5000));
        const pollRes = await fetch(
          `/api/video/generate-native/status?operationId=${encodeURIComponent(startData.operationId)}`
        );
        const pollData = (await pollRes.json().catch(() => ({}))) as {
          done?: boolean;
          status?: string;
          videoBase64?: string;
          videoUri?: string;
          mimeType?: string;
          error?: string;
        };
        if (!pollRes.ok || pollData.error) {
          throw new Error(pollData.error || 'Native video generation failed while polling.');
        }
        if (pollData.done) {
          setGenStage('Finalizing MP4...');
          const nextUrl = pollData.videoBase64
            ? base64VideoToObjectUrl(pollData.videoBase64, pollData.mimeType || 'video/mp4')
            : String(pollData.videoUri || '');
          if (!nextUrl) {
            throw new Error('Native video model completed with an empty MP4 stream.');
          }
          setNativeVideoUrl((prev) => {
            if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
            return nextUrl;
          });
          setActiveMediaModel(nativeVideoModel);
          setGenPercent(100);
          return;
        }
      }
      throw new Error('Timed out waiting for native video generation to finish.');
    } catch (err) {
      setNativeApiError(
        err instanceof Error
          ? err.message
          : 'A Gemini API key with video model access is required for native MP4 models.'
      );
      setGenPercent(0);
      setGenStage('');
    } finally {
      window.clearInterval(ticker);
      setIsNativeGenerating(false);
    }
  };

  const handleRegenerateScene = async (scene: VideoScene) => {
    if (isGenerating || regeneratingSceneId) return;
    setRegeneratingSceneId(scene.id);
    setError(null);
    try {
      const imgResp = await generateVideoSceneImages({
        aspectRatio: storyboard.aspectRatio,
        style: storyboard.style,
        videoType: storyboard.videoType,
        scenes: [
          {
            id: scene.id,
            title: scene.title,
            prompt:
              `${scene.imagePrompt || `${scene.title}. ${scene.narration}`}, alternate dramatic angle, seed ${Date.now() % 997}`,
          },
        ],
      });
      const newUrl = imgResp.images?.[0]?.imageUrl;
      if (!newUrl) throw new Error('Failed to regenerate scene frame.');
      setStoryboard((prev) => ({
        ...prev,
        scenes: prev.scenes.map((sc) =>
          sc.id === scene.id ? { ...sc, imageUrl: newUrl } : sc
        ),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate scene.');
    } finally {
      setRegeneratingSceneId(null);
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
      filmGrade,
      cinemaBars,
      isSpeaking: enableVoiceover,
      showSubtitles,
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
        // Video-only export if AudioContext fails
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

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              AI Video Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              100% Free Flow-style AI Cinema with smooth motion, ambient audio &amp; Scenebuilder ·{' '}
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Free · 0 Credits · Unlimited
              </span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Built-in direct AI video engines">
              {freeVideoTools.map((tool) => {
                const isSelected = engineMode === 'veo_ai' && metaYtSource === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    aria-pressed={isSelected}
                    title={tool.tagline}
                    onClick={() => selectDirectAiSource(tool.id, { fillPromptIfEmpty: true })}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:border-cyan-400 dark:text-cyan-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-500/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Sparkles className={`h-3 w-3 ${isSelected ? 'text-cyan-400' : 'text-indigo-400'}`} />
                    <span>{tool.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            {directEngineNotice && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {directEngineNotice}
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Controls */}
          <form
            onSubmit={handleGenerate}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-4"
          >
            {/* AI Media Engine Switcher */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                <span>Video Engine</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {engineMode === 'nexora_cinema'
                      ? 'FREE · 0 Cr'
                      : isAccountUnlimited
                        ? 'Unlimited · 0 Cr'
                        : `${formatCredits(activeVideoCostTenths)} Cr · ${activeDurationSeconds}s`}
                  </span>
                  <button
                    type="button"
                    aria-label="Open Hugging Face Space video settings"
                    aria-expanded={showHfSettings}
                    title="Model Space Settings (LTX-2.5 / Wan 2.2)"
                    onClick={() => setShowHfSettings((v) => !v)}
                    className={`rounded-lg border p-1 transition-colors ${
                      showHfSettings
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEngineMode('hf_gradio');
                    setNativeApiError(null);
                    setError(null);
                    setIsPlaying(false);
                  }}
                  className={`flex min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] xl:text-[11px] font-medium transition-colors whitespace-nowrap ${
                    engineMode === 'hf_gradio'
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Film className="h-3 w-3 shrink-0" />
                  <span className="truncate">LTX-2.5 / Wan 2.2</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEngineMode('nexora_cinema');
                    setNativeApiError(null);
                    setHfVideoError(null);
                    setIsPlaying(false);
                  }}
                  className={`flex min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] xl:text-[11px] font-medium transition-colors whitespace-nowrap ${
                    engineMode === 'nexora_cinema'
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Clapperboard className="h-3 w-3 shrink-0" />
                  <span className="truncate">Free Cinema</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEngineMode('veo_ai');
                    setHfVideoError(null);
                    setIsPlaying(false);
                  }}
                  className={`flex min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] xl:text-[11px] font-medium transition-colors whitespace-nowrap ${
                    engineMode === 'veo_ai'
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Wand2 className="h-3 w-3 shrink-0" />
                  <span className="truncate">Veo / Omni</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEngineMode('luma_ai');
                    setHfVideoError(null);
                    setIsPlaying(false);
                  }}
                  className={`flex min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] xl:text-[11px] font-medium transition-colors whitespace-nowrap ${
                    engineMode === 'luma_ai'
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span className="truncate">Luma Ray-2</span>
                </button>
              </div>

              {showHfSettings && (
                <div className="mt-2.5 space-y-2 rounded-xl border border-cyan-500/30 bg-slate-50 p-3 dark:bg-slate-900/80">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                      Open-Source Video Space
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHfSettings(false)}
                      aria-label="Close Space settings"
                      className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {HF_VIDEO_SPACE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setHfSpaceUrl(preset.id)}
                        className={`rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors ${
                          hfSpaceUrl === preset.id
                            ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label
                      htmlFor="hf-space-url-input"
                      className="block text-[10px] font-medium text-slate-600 dark:text-slate-400"
                    >
                      Hugging Face Space URL or slug (saved locally)
                    </label>
                    <input
                      id="hf-space-url-input"
                      type="text"
                      value={hfSpaceUrl}
                      onChange={(e) => setHfSpaceUrl(e.target.value)}
                      placeholder="Lightricks/LTX-2.5 or Wan-AI/Wan2.2-T2V-A14B"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={hfEnhancePrompt}
                      onChange={(e) => setHfEnhancePrompt(e.target.checked)}
                      className="accent-cyan-500"
                    />
                    <span>Silently refine prompt with AI before sending</span>
                  </label>
                  <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Hugging Face Read Token (<code>HF_TOKEN</code>):{' '}
                    <span className={hfTokenConfigured ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-amber-600 dark:text-amber-300'}>
                      {hfTokenConfigured ? 'Configured in Secrets' : 'Not set — add in Settings → Secrets'}
                    </span>{' '}
                    to avoid public GPU queue limits (get a free token at{' '}
                    <span className="font-mono">huggingface.co/settings/tokens</span>).
                  </p>
                </div>
              )}

              {engineMode !== 'hf_gradio' && (
                <div className="mt-2 grid grid-cols-3 gap-1" role="group" aria-label="Flow creation mode">
                  {(
                    [
                      { id: 'text_to_video', label: 'Text-to-Video' },
                      { id: 'frames_to_video', label: 'Frames-to-Video' },
                      { id: 'scenebuilder', label: 'Scenebuilder' },
                    ] as const
                  ).map((fm) => (
                    <button
                      key={fm.id}
                      type="button"
                      aria-pressed={flowMode === fm.id}
                      onClick={() => setFlowMode(fm.id)}
                      className={`rounded-lg border px-1.5 py-1 text-[10px] font-medium transition-colors whitespace-nowrap ${
                        flowMode === fm.id
                          ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {fm.label}
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {engineMode === 'hf_gradio'
                  ? `Calls ${hfSpaceUrl.trim() || DEFAULT_HF_VIDEO_SPACE} via Gradio API and plays the returned .mp4 directly (no slideshow, no prompt dump).`
                  : engineMode === 'luma_ai'
                    ? 'Luma Labs Ray-2 MP4 + camera concepts (with Photon-1 powering keyframes, Image Studio & Book Covers when LUMAAI_API_KEY is set).'
                    : engineMode === 'veo_ai'
                      ? 'Calls real Gemini Omni / Veo video API with async polling (billing-enabled key required).'
                      : 'Generates 4 AI keyframes, smooth 60fps cubic-bezier camera motion, ambient audio & voiceover — 0 credits.'}
              </p>
            </div>

            <div>
              <label
                htmlFor="video-topic"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Video Prompt or Deck Script
              </label>
              <textarea
                id="video-topic"
                rows={3}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., A photorealistic aerial tracking shot through misty alpine peaks at golden hour..."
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
                      setEngineMode(starter.engineMode);
                      setMetaYtSource(starter.directSource || 'auto');
                      if (starter.videoType) {
                        setVideoType(starter.videoType);
                        if (starter.videoType !== 'auto') {
                          setStoryboard((prev) => ({
                            ...prev,
                            videoType: starter.videoType as Exclude<VideoFormatType, 'auto'>,
                          }));
                        }
                        if (
                          starter.videoType === 'presentation_slideshow' ||
                          starter.videoType === 'shorts'
                        ) {
                          setCinemaBars(false);
                        }
                      }
                      if (starter.aspectRatio) {
                        setAspectRatio(starter.aspectRatio);
                      }
                      if (starter.durationSeconds) {
                        setDurationSeconds(starter.durationSeconds);
                      }
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-indigo-500/50 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {starter.label}
                  </button>
                ))}
              </div>
            </div>

            {engineMode === 'veo_ai' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Direct AI Engine (Built-In)
                  </label>
                  <div
                    role="group"
                    aria-label="Direct AI video engine"
                    className="mt-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5"
                  >
                    {[
                      { id: 'auto' as const, label: 'Auto (All 4)' },
                      { id: 'meta_ai' as const, label: 'Meta AI' },
                      { id: 'yt_ai' as const, label: 'YT AI' },
                      { id: 'google_vids' as const, label: 'Google Vids' },
                      { id: 'zsky_ai' as const, label: 'ZSky AI' },
                    ].map((src) => (
                      <button
                        key={src.id}
                        type="button"
                        aria-pressed={metaYtSource === src.id}
                        onClick={() => selectDirectAiSource(src.id)}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          metaYtSource === src.id
                            ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        {src.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      Start / Reference Frames ({veoRefs.length}/2)
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-500/20 dark:text-cyan-300">
                      <ImagePlus className="h-3 w-3" />
                      <span>Add Frame</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        className="hidden"
                        onChange={(ev) => {
                          void handleVeoRefUpload(ev.target.files);
                          ev.currentTarget.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {veoRefs.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {veoRefs.map((ref) => (
                        <div key={ref.id} className="relative h-12 w-16 overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
                          <img src={ref.previewUrl} alt={ref.name} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setVeoRefs((prev) => prev.filter((item) => item.id !== ref.id))}
                            aria-label={`Remove ${ref.name}`}
                            className="absolute top-0.5 right-0.5 rounded bg-black/70 p-0.5 text-white hover:bg-black"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {engineMode === 'nexora_cinema' && (
              <div>
                <label className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Shorts &amp; Slides Format
                </label>
                <div
                  role="group"
                  aria-label="Video format type"
                  className="mt-1.5 grid grid-cols-2 gap-1.5"
                >
                  {IMAGEN_VIDEO_TYPES.map((vt) => {
                    const selected = videoType === vt.id;
                    return (
                      <button
                        key={vt.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setVideoType(vt.id);
                          setStoryboard((prev) => ({
                            ...prev,
                            videoType: vt.id as Exclude<VideoFormatType, 'auto'>,
                          }));
                          if (vt.id === 'shorts') {
                            setAspectRatio('9:16');
                            setCinemaBars(false);
                            setDurationSeconds((prev) => (prev > 60 ? 30 : prev));
                          } else if (vt.id === 'presentation_slideshow') {
                            setAspectRatio('16:9');
                            setCinemaBars(false);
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
            )}

            <div>
              <label className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                {engineMode === 'nexora_cinema' ? 'Video Duration' : 'Clip Length'}
              </label>
              {engineMode === 'hf_gradio' ? (
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {HF_DURATION_OPTIONS.map((secs) => {
                    const selected = hfDurationSeconds === secs;
                    const crLabel = isAccountUnlimited
                      ? '0 Cr'
                      : `${formatCredits(getToolCreditCostTenths('video', { durationSeconds: secs }))} Cr`;
                    return (
                      <button
                        key={secs}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setHfDurationSeconds(secs)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        {secs}s · {crLabel}
                      </button>
                    );
                  })}
                </div>
              ) : engineMode === 'luma_ai' ? (
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {LUMA_DURATION_OPTIONS.map((secs) => {
                    const selected = lumaDurationSeconds === secs;
                    const crLabel = isAccountUnlimited
                      ? '0 Cr'
                      : `${formatCredits(getToolCreditCostTenths('video', { durationSeconds: secs }))} Cr`;
                    return (
                      <button
                        key={secs}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setLumaDurationSeconds(secs)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        {secs}s · {crLabel}
                      </button>
                    );
                  })}
                </div>
              ) : engineMode === 'veo_ai' ? (
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {VEO_DURATION_OPTIONS.map((secs) => {
                    const selected = veoDurationSeconds === secs;
                    const crLabel = isAccountUnlimited
                      ? '0 Cr'
                      : `${formatCredits(getToolCreditCostTenths('video', { durationSeconds: secs }))} Cr`;
                    return (
                      <button
                        key={secs}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setVeoDurationSeconds(secs)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        {secs}s · {crLabel}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {DURATION_OPTIONS.map((opt) => {
                    const selected = durationSeconds === opt.seconds;
                    const crLabel = '0 Cr';
                    return (
                      <button
                        key={opt.seconds}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setDurationSeconds(opt.seconds)}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        {opt.label} · {crLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="video-style"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Visual Tone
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
                  Export FPS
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="video-camera"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Camera Motion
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
                  <label
                    htmlFor="video-film-grade"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Film Color Grade
                  </label>
                  <select
                    id="video-film-grade"
                    value={filmGrade}
                    onChange={(e) => setFilmGrade(e.target.value as VideoFilmGrade)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {FILM_GRADE_OPTIONS.map((g) => (
                      <option key={g.value} value={g.value}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(engineMode === 'nexora_cinema' || engineMode === 'veo_ai') && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Ken Burns Intensity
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

                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Voiceover ({voiceName})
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
                        Ambient BGM &amp; Transitions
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
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Movie Subtitles (CC)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowSubtitles((v) => !v)}
                        aria-label="Toggle movie subtitles"
                        aria-pressed={showSubtitles}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          showSubtitles
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {showSubtitles ? 'On' : 'Off'}
                      </button>
                    </div>
                  </div>
                </>
              )}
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
                  <span>{activeMediaModel || 'AI Media Pipeline'}</span>
                  <span>{formatDurationMMSS(genElapsed)}</span>
                </div>
              </div>
            )}

            {hfVideoError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200"
              >
                <span className="flex-1">{hfVideoError}</span>
                <button
                  type="button"
                  disabled={!topic.trim() || isGenerating}
                  onClick={() => {
                    const fakeEvent = { preventDefault() {} } as React.FormEvent;
                    void handleGenerate(fakeEvent);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-500/30 disabled:opacity-45 dark:text-amber-100"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            {nativeApiError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-200"
              >
                <p className="font-semibold">Native Video Model Access Required</p>
                <p className="mt-1">{nativeApiError}</p>
              </div>
            )}

            {flowMode === 'frames_to_video' && engineMode === 'nexora_cinema' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Starting Frame ({veoRefs.length}/1)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300">
                    <ImagePlus className="h-3 w-3" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(ev) => {
                        void handleVeoRefUpload(ev.target.files);
                        ev.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>
                {veoRefs[0] && (
                  <div className="mt-2 relative h-14 w-24 overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
                    <img src={veoRefs[0].previewUrl} alt={veoRefs[0].name} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setVeoRefs([])}
                      aria-label="Remove starting frame"
                      className="absolute top-0.5 right-0.5 rounded bg-black/70 p-0.5 text-white"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={!topic.trim() || isGenerating || isNativeGenerating}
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
                    {engineMode === 'hf_gradio'
                      ? 'Generate Video'
                      : engineMode === 'nexora_cinema'
                        ? 'Generate Free AI Movie · 0 Cr'
                        : engineMode === 'veo_ai'
                          ? `Generate ${metaYtSource === 'auto' ? 'Direct AI' : getDirectSourceLabel(metaYtSource)} Video`
                          : `Generate MP4 Video · ${isAccountUnlimited ? 'Unlimited (0 Cr)' : `${formatCredits(activeVideoCostTenths)} Cr`}`}
                  </span>
                </>
              )}
            </button>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/50 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Real Video API (Optional)
                </span>
                <select
                  aria-label="Native video API model"
                  value={nativeVideoModel}
                  onChange={(e) =>
                    setNativeVideoModel(
                      e.target.value === 'veo-3.1-generate-001'
                        ? 'veo-3.1-generate-001'
                        : 'gemini-omni-1.2-flash'
                    )
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[10px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="gemini-omni-1.2-flash">Gemini Omni 1.2 Flash</option>
                  <option value="veo-3.1-generate-001">Veo 3.1 Generate</option>
                </select>
              </div>
              <button
                type="button"
                disabled={!topic.trim() || isGenerating || isNativeGenerating}
                onClick={handleGenerateNativeVideo}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-45 dark:text-cyan-300"
              >
                {isNativeGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{genStage || 'Rendering MP4...'}</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Real Video API (Veo / Omni)</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Player & Timeline */}
          <div className="space-y-4 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#070A12] dark:border-slate-800">
              <div className="relative flex items-center justify-center bg-[#04060C] p-1.5 sm:p-2">
                <div
                  className={`relative overflow-hidden rounded-xl bg-black ${
                    aspectRatio === '16:9'
                      ? 'w-full aspect-video'
                      : aspectRatio === '1:1'
                        ? 'w-full max-w-[440px] aspect-square mx-auto'
                        : 'w-full max-w-[290px] sm:max-w-[320px] aspect-[9/16] mx-auto'
                  }`}
                >
                  <div
                    ref={canvasMountRef}
                    data-video-type={activeEngineType}
                    data-playing={isPlaying ? 'true' : 'false'}
                    className={`h-full w-full ${
                      !isCanvasPlaybackActive ? 'hidden' : ''
                    }`}
                  />

                  {hfVideoUrl && engineMode === 'hf_gradio' && (
                    <video
                      src={hfVideoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="h-full w-full bg-black object-contain"
                    />
                  )}

                  {!hfVideoUrl && nativeVideoUrl && (
                    <video
                      src={nativeVideoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="h-full w-full bg-black object-contain"
                    />
                  )}

                  {!hfVideoUrl && !nativeVideoUrl && engineMode !== 'nexora_cinema' && engineMode !== 'hf_gradio' && veoVideoUrl && (
                    <video
                      src={veoVideoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="h-full w-full bg-black object-contain"
                    />
                  )}

                  {!hfVideoUrl && !nativeVideoUrl && engineMode !== 'nexora_cinema' && !veoVideoUrl && !isCanvasPlaybackActive && !isGenerating && (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_top,#162038_0%,#050812_70%)] p-6 text-center">
                      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-200">
                        <Wand2 className="h-3.5 w-3.5" />
                        <span>
                          {engineMode === 'hf_gradio'
                            ? hfSpaceUrl.trim() || DEFAULT_HF_VIDEO_SPACE
                            : engineMode === 'luma_ai'
                              ? 'Luma Dream Machine Ray-2'
                              : 'Gemini Omni · Veo 3.1 Video API'}
                        </span>
                      </div>
                      <h2 className="font-display text-lg font-semibold text-white">
                        {engineMode === 'hf_gradio'
                          ? 'Open-Source MP4 Video Player'
                          : engineMode === 'luma_ai'
                            ? 'Luma Ray-2 Video Stage'
                            : `${getDirectSourceLabel(metaYtSource)} Video Stage`}
                      </h2>
                      <p className="mt-1.5 max-w-md text-xs text-slate-400">
                        {engineMode === 'hf_gradio'
                          ? 'Enter a prompt and click Generate Video to call the Gradio / Hugging Face GPU Space directly and play the returned .mp4 here.'
                          : engineMode === 'luma_ai'
                            ? 'Enter a prompt on the left to stream native MP4 video from Luma Ray-2, or switch to Direct AI.'
                            : 'All 4 video AI engines run directly inside NEXORA with zero external links — pick an engine below:'}
                      </p>
                      {engineMode === 'veo_ai' && (
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                          {freeVideoTools.map((tool) => {
                            const selected = metaYtSource === tool.id;
                            return (
                              <button
                                key={tool.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => selectDirectAiSource(tool.id, { fillPromptIfEmpty: true })}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                  selected
                                    ? 'border-cyan-400 bg-cyan-500/20 text-white'
                                    : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-cyan-400/50 hover:text-white'
                                }`}
                              >
                                <Sparkles className="h-3 w-3 text-cyan-400" />
                                <span>{tool.shortLabel}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {isCanvasPlaybackActive &&
                    showSubtitles &&
                    activeFrame &&
                    activeEngineType !== 'shorts' &&
                    activeEngineType !== 'presentation_slideshow' &&
                    !isGenerating && (
                      <>
                        {activeFrame.scene.subtitle && (
                          <div className="pointer-events-none absolute left-3 right-3 bottom-2.5 flex justify-center">
                            <p className="max-w-2xl rounded-lg bg-black/55 px-3 py-1 text-center text-[11px] sm:text-sm font-medium text-white line-clamp-2">
                              {activeFrame.scene.subtitle}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                </div>

                {isGenerating && engineMode !== 'hf_gradio' && (
                  <div className="absolute inset-2 flex flex-col items-center justify-center rounded-xl bg-[#060911]/92 p-6 text-center">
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

              {isGenerating && engineMode === 'hf_gradio' && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0D1321] px-4 py-3 text-xs text-slate-200">
                  <div className="flex items-center gap-2.5">
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                    <span className="font-medium text-white">{genStage || 'Connecting to GPU...'}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-800 sm:w-44">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${genPercent}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                      {genPercent}% · {formatDurationMMSS(genElapsed)}
                    </span>
                  </div>
                </div>
              )}

              {/* Player Controls (Canvas / Meta AI · YT AI / Shorts & Slideshow playback) */}
              {isCanvasPlaybackActive && (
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
                        title="Narration"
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
                        title="Music & SFX"
                        className={`rounded-xl border p-2 ${
                          enableMusicAndSfx
                            ? 'border-slate-700 text-cyan-300 hover:bg-slate-800'
                            : 'border-slate-800 text-slate-500 hover:bg-slate-800'
                        }`}
                      >
                        <Music className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSubtitles((v) => !v)}
                        aria-label="Toggle movie subtitles"
                        aria-pressed={showSubtitles}
                        title="Subtitles (CC)"
                        className={`rounded-xl border p-2 ${
                          showSubtitles
                            ? 'border-slate-700 text-cyan-300 hover:bg-slate-800'
                            : 'border-slate-800 text-slate-500 hover:bg-slate-800'
                        }`}
                      >
                        <Subtitles className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportWebM}
                        disabled={isExporting || isGenerating || !hasRealImagenScenes}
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
              )}
            </div>

            {/* Scene Timeline Strip & Download Controls */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {engineMode !== 'nexora_cinema' && veoVideoUrl
                      ? topic.trim() || 'Generated AI Video'
                      : storyboard.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {engineMode === 'hf_gradio' && hfVideoUrl
                      ? `${hfVideoSpaceLabel || hfSpaceUrl} · ${resolution} · ${veoClipDuration}s MP4`
                      : engineMode === 'luma_ai' && veoVideoUrl
                        ? `Luma Labs Ray-2 · ${resolution} · ${veoClipDuration}s MP4`
                        : engineMode === 'veo_ai' && veoVideoUrl
                          ? `${activeMediaModel || 'Meta AI · YT AI'} · ${resolution} · ${veoClipDuration}s MP4`
                          : engineMode === 'hf_gradio'
                            ? `${hfSpaceUrl.trim() || DEFAULT_HF_VIDEO_SPACE} · Direct MP4`
                            : `${engineMode === 'veo_ai' ? activeMediaModel || 'Meta AI · YT AI' : getFormatBadgeLabel(activeEngineType)} · ${resolution} ${fps}fps · ${storyboard.scenes.length} scenes · ${formatDurationMMSS(storyboard.totalDurationSeconds)}`}
                  </span>
                  {engineMode !== 'hf_gradio' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={extendPrompt}
                        onChange={(e) => setExtendPrompt(e.target.value)}
                        placeholder="Optional next shot action..."
                        className="w-40 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={handleExtendScene}
                        disabled={
                          isGenerating ||
                          isExtending ||
                          (engineMode === 'veo_ai' && !veoInteractionId && !hasRealImagenScenes) ||
                          (engineMode === 'luma_ai' && !lumaGenerationId) ||
                          (engineMode === 'nexora_cinema' && !hasRealImagenScenes)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-700 hover:bg-cyan-500/20 disabled:opacity-45 dark:text-cyan-300 whitespace-nowrap"
                      >
                        {isExtending ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Plus className="h-3 w-3" />
                        )}
                        <span>
                          {engineMode === 'luma_ai'
                            ? `Extend Clip (+5s${isAccountUnlimited ? '' : ` · ${formatCredits(activeExtendCostTenths)} Cr`})`
                            : engineMode === 'nexora_cinema'
                              ? '+ Extend Scene (0 Cr)'
                              : `Add AI Scene (+15s${isAccountUnlimited ? '' : ` · ${formatCredits(activeExtendCostTenths)} Cr`})`}
                        </span>
                      </button>
                    </div>
                  )}
                  {((engineMode === 'hf_gradio' && hfVideoUrl) || nativeVideoUrl || ((engineMode === 'veo_ai' || engineMode === 'luma_ai') && veoVideoUrl)) && (
                    <a
                      href={(engineMode === 'hf_gradio' ? hfVideoUrl : null) || nativeVideoUrl || veoVideoUrl || '#'}
                      download={`nexora-${engineMode === 'hf_gradio' ? 'ltx-wan' : nativeVideoUrl ? nativeVideoModel : engineMode === 'luma_ai' ? 'luma-ray2' : 'video'}-${Date.now()}.mp4`}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download MP4</span>
                    </a>
                  )}
                  {onEditStoryboard && isCanvasPlaybackActive && hasRealImagenScenes && (
                    <button
                      type="button"
                      onClick={() => onEditStoryboard(storyboard)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-cyan-300 whitespace-nowrap"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>Edit Storyboard</span>
                    </button>
                  )}
                </div>
              </div>

              {isCanvasPlaybackActive && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {storyboard.scenes.map((scene: VideoScene, idx: number) => {
                    const startOffset = storyboard.scenes
                      .slice(0, idx)
                      .reduce((sum, s) => sum + s.durationSeconds, 0);
                    const isCurrent = activeFrame?.sceneIndex === idx;
                    const isRegen = regeneratingSceneId === scene.id;
                    return (
                      <div
                        key={scene.id}
                        className={`flex flex-col gap-2 rounded-xl border p-3 transition-colors ${
                          isCurrent
                            ? 'border-indigo-500 bg-indigo-500/10'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setCurrentTime(startOffset + 0.1)}
                          className="flex gap-3 text-left"
                        >
                          {scene.imageUrl && (
                            <img
                              src={scene.imageUrl}
                              alt={scene.title}
                              className="h-14 w-20 shrink-0 rounded-lg object-cover border border-slate-700/40"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {idx + 1}. {scene.title}
                              </span>
                              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                {scene.durationSeconds}s
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                              {scene.narration}
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center justify-end gap-1 border-t border-slate-200/70 pt-2 dark:border-slate-800/80">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setStoryboard((prev) => ({
                                ...prev,
                                scenes: reorderVideoScene(prev.scenes, idx, idx - 1),
                              }))
                            }
                            title="Move left"
                            aria-label={`Move scene ${idx + 1} left`}
                            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === storyboard.scenes.length - 1}
                            onClick={() =>
                              setStoryboard((prev) => ({
                                ...prev,
                                scenes: reorderVideoScene(prev.scenes, idx, idx + 1),
                              }))
                            }
                            title="Move right"
                            aria-label={`Move scene ${idx + 1} right`}
                            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <ArrowRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isRegen || isGenerating}
                            onClick={() => void handleRegenerateScene(scene)}
                            title="Regenerate scene image"
                            aria-label={`Regenerate scene ${idx + 1}`}
                            className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-medium text-cyan-700 hover:bg-cyan-500/20 disabled:opacity-40 dark:text-cyan-300"
                          >
                            <RefreshCw className={`h-3 w-3 ${isRegen ? 'animate-spin' : ''}`} />
                            <span>Regen</span>
                          </button>
                          <button
                            type="button"
                            disabled={storyboard.scenes.length <= 1}
                            onClick={() =>
                              setStoryboard((prev) => deleteVideoScene(prev, scene.id))
                            }
                            title="Delete scene"
                            aria-label={`Delete scene ${idx + 1}`}
                            className="rounded-md border border-red-500/30 p-1 text-red-600 hover:bg-red-500/10 disabled:opacity-35 dark:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
