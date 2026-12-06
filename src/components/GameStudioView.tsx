import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FolderOpen,
  Gamepad2,
  Globe,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { buildEngineWebPreviewHtml } from '../utils/enginePreviewBuilder';
import { extractDirectTypedCode } from '../utils/directCodeRunner';
import {
  GAME_ENGINE_CATALOG,
  GAME_STUDIO_PRESETS,
  getEngineSpec,
  inferAutoGameCamera,
  injectPreviewSafetyWrapper,
  validatePlayableGameHtml,
  validateStudioProjectOutput,
} from '../utils/nexoraLogic';
import {
  isIncrementalTweakPrompt,
  synthesizeUniversalProject,
} from '../utils/universalProjectEngine';
import { deriveAssetQueriesForState } from '../utils/assetLibraryLogic';
import {
  autoResolveFreeSketchfabAssets,
  fetchCachedAssetGlbBuffer,
} from '../utils/apiClient';
import { PublishGithubModal } from './PublishGithubModal';
import type {
  GameCameraView,
  GameDifficulty,
  GamePresetSpec,
  GameSpeedMode,
  GameTargetEngine,
  GeneratedGameProject,
  StudioCreationMode,
} from '../types/nexora';

const GAMES_STORAGE_KEY = 'nexora_games_v1';

const DIFFICULTIES: GameDifficulty[] = ['Relaxed', 'Balanced', 'Hardcore'];

type BuildTier = 'default' | 'plan' | 'max';

const QUICK_REFINEMENTS_GAME = [
  'Add rain reflections and volumetric mist',
  'Add AI rivals and combo multiplier',
  'Upgrade boost trail particles and turbo speed',
  'Add dynamic camera shake and neon night lighting',
];

const QUICK_REFINEMENTS_2D = [
  'Add faster waves and combo multiplier',
  'Switch to neon cyber night theme',
  'Add boost trail and screen shake',
  'Add rain particles and crimson colors',
];

const QUICK_REFINEMENTS_APP = [
  'Switch to dark mode studio theme',
  'Apply purple synthwave accent palette',
  'Switch to clean bright light theme',
  'Apply emerald accent colors',
];

const QUICK_REFINEMENTS_VIDEO = [
  'Add dramatic orbit camera pan and depth mist',
  'Add rain particles and sunset golden hour lighting',
  'Switch to neon cyberpunk night palette',
  'Add emerald glowing boost trail FX',
];

const COMPOSER_STYLE_BOOSTERS = [
  { label: 'GTA Open-World City', append: 'open world GTA style city with drivable cars & police chase' },
  { label: 'Neon Rain Night', append: 'neon rain night atmosphere with reflections' },
  { label: 'Sunny Coastal World', append: 'sunny coastal daylight environment' },
  { label: 'Hindi / Hinglish Prompt', append: 'Desi open world action game' },
];

export interface StudioLaunchRequest {
  engine: GameTargetEngine;
  creationKind: StudioCreationMode;
  prompt: string;
  nonce: number;
}

interface GameStudioViewProps {
  initialProjectId?: string;
  launchRequest?: StudioLaunchRequest | null;
  onOpenInEditor?: (payload: {
    title: string;
    code: string;
    language?: string;
    engine?: GameTargetEngine;
  }) => void;
}

const VALID_ENGINES: GameTargetEngine[] = [
  'threejs',
  'canvas2d',
  'webapp',
  'blender',
  'unity',
  'roblox',
];

const VALID_MODES: StudioCreationMode[] = ['game', 'game2d', 'webapp', 'video3d'];

function normalizeEngine(val: unknown): GameTargetEngine {
  return typeof val === 'string' && VALID_ENGINES.includes(val as GameTargetEngine)
    ? (val as GameTargetEngine)
    : 'threejs';
}

function normalizeMode(val: unknown, engine: GameTargetEngine): StudioCreationMode {
  if (typeof val === 'string' && VALID_MODES.includes(val as StudioCreationMode)) {
    return val as StudioCreationMode;
  }
  if (engine === 'webapp') return 'webapp';
  if (engine === 'canvas2d') return 'game2d';
  return 'game';
}

function formatCreationLabel(mode: StudioCreationMode): string {
  switch (mode) {
    case 'game2d':
      return '2D Game';
    case 'webapp':
      return 'Web App';
    case 'video3d':
      return '3D Video';
    default:
      return '3D Game';
  }
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Updated just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Updated ${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `Updated ${diffDays}d ago`;
}

function loadSavedGames(): GeneratedGameProject[] {
  try {
    const raw = localStorage.getItem(GAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is GeneratedGameProject => {
        if (!item || typeof item !== 'object') return false;
        const engine = normalizeEngine(item.engine);
        if (engine === 'threejs' || engine === 'canvas2d' || engine === 'webapp') {
          if (typeof item.html !== 'string') return false;
          const trimmed = item.html.trim();
          if (trimmed.length < 12) return false;
          return validatePlayableGameHtml(trimmed).validHtml;
        }
        return Array.isArray(item.files) && item.files.length > 0;
      })
      .map((item) => {
        const engine = normalizeEngine(item.engine);
        const creationKind = normalizeMode(item.creationKind, engine);
        return {
          ...item,
          engine,
          creationKind,
          title:
            typeof item.title === 'string' && item.title.trim()
              ? item.title
              : 'Interactive Project Build',
          files: Array.isArray(item.files) ? item.files : [],
          turns: Array.isArray(item.turns)
            ? item.turns.filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string')
            : [],
          quality:
            item.quality && typeof item.quality.lineCount === 'number'
              ? item.quality
              : validateStudioProjectOutput(engine, item.html || '', item.files || []),
        };
      });
  } catch {
    return [];
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

type StudioPane = 'builder' | 'preview' | 'code';

export const GameStudioView: React.FC<GameStudioViewProps> = ({
  initialProjectId,
  launchRequest,
  onOpenInEditor,
}) => {
  const [projects, setProjects] = useState<GeneratedGameProject[]>(loadSavedGames);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => initialProjectId || loadSavedGames()[0]?.id || ''
  );

  const [prompt, setPrompt] = useState('');
  const [targetEngine, setTargetEngine] = useState<GameTargetEngine>(() => {
    const first =
      loadSavedGames().find((p) => p.id === (initialProjectId || '')) || loadSavedGames()[0];
    return first?.engine || 'threejs';
  });
  const [creationKind, setCreationKind] = useState<StudioCreationMode>(() => {
    const first =
      loadSavedGames().find((p) => p.id === (initialProjectId || '')) || loadSavedGames()[0];
    return first?.creationKind || 'game';
  });
  const [difficulty, setDifficulty] = useState<GameDifficulty>('Balanced');
  const [buildTier, setBuildTier] = useState<BuildTier>('default');

  const [studioPane, setStudioPane] = useState<StudioPane>('builder');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showStylePopover, setShowStylePopover] = useState(false);
  const [savedSearch, setSavedSearch] = useState('');
  const [publishOpen, setPublishOpen] = useState(false);
  const [restartCounter, setRestartCounter] = useState(0);

  const [isBuilding, setIsBuilding] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [autoAssetInfo, setAutoAssetInfo] = useState<{
    projectId: string;
    status: 'idle' | 'resolving' | 'ready' | 'procedural';
    labels: string[];
  }>({ projectId: '', status: 'idle', labels: [] });

  const chatEndRef = useRef<HTMLDivElement>(null);
  const handledLaunchRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoAssetsRef = useRef<{
    projectId: string;
    items: Array<{ slot: string; name: string; buffer: ArrayBuffer }>;
  }>({ projectId: '', items: [] });
  const ackedSlotsRef = useRef<Set<string>>(new Set());
  const autoAssetReqRef = useRef<number>(0);

  const speedMode: GameSpeedMode = buildTier === 'max' ? 'quality' : 'fast';

  // Sync when opening a specific project from Creation History
  useEffect(() => {
    if (!initialProjectId) return;
    const saved = loadSavedGames();
    setProjects(saved);
    const found = saved.find((p) => p.id === initialProjectId);
    if (found) {
      setActiveProjectId(found.id);
      setTargetEngine(found.engine || 'threejs');
      setCreationKind(found.creationKind || 'game');
      setDifficulty(found.difficulty);
      setSelectedFileIndex(0);
      setShowSavedDrawer(false);
      setStudioPane('preview');
    }
  }, [initialProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const activeEngineSpec = useMemo(
    () => getEngineSpec(activeProject?.engine || targetEngine),
    [activeProject?.engine, targetEngine]
  );

  const projectFiles = useMemo(() => {
    if (!activeProject) return [];
    if (activeProject.files && activeProject.files.length > 0) {
      return activeProject.files;
    }
    if (activeProject.html) {
      return [{ path: 'index.html', language: 'html', content: activeProject.html }];
    }
    return [];
  }, [activeProject]);

  const activeFile = projectFiles[selectedFileIndex] || projectFiles[0] || null;

  const filteredSavedProjects = useMemo(() => {
    const q = savedSearch.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q) ||
        (p.engine || '').toLowerCase().includes(q)
    );
  }, [projects, savedSearch]);

  const safePreviewHtml = useMemo(() => {
    if (!activeProject) return '';
    const projEngine = activeProject.engine || 'threejs';
    if (
      projEngine === 'threejs' ||
      projEngine === 'canvas2d' ||
      projEngine === 'webapp' ||
      (projEngine === 'blender' && Boolean(activeProject.html && activeProject.html.trim()))
    ) {
      return injectPreviewSafetyWrapper(activeProject.html);
    }
    const synthesized = buildEngineWebPreviewHtml({
      engine: projEngine,
      creationKind: activeProject.creationKind,
      title: activeProject.title,
      prompt: activeProject.prompt,
      summary: activeProject.summary,
      cameraView: activeProject.cameraView,
      difficulty: activeProject.difficulty,
      files: projectFiles,
    });
    return injectPreviewSafetyWrapper(synthesized);
  }, [activeProject, projectFiles]);

  useEffect(() => {
    try {
      localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(projects.slice(0, 14)));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [projects]);

  useEffect(() => {
    if (studioPane === 'builder' && activeProject?.turns.length) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeProject?.turns.length, studioPane]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSettingsModal) setShowSettingsModal(false);
        else if (showStylePopover) setShowStylePopover(false);
        else if (isFullscreen) setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, showSettingsModal, showStylePopover]);

  const pushSingleGlbToIframe = (
    expectedProjectId: string,
    item: { slot: string; name: string; buffer: ArrayBuffer }
  ) => {
    const win = previewIframeRef.current?.contentWindow;
    if (!win || autoAssetsRef.current.projectId !== expectedProjectId) return;
    if (ackedSlotsRef.current.has(item.slot)) return;
    try {
      const copy = item.buffer.slice(0);
      win.postMessage(
        { type: 'NEXORA_LOAD_GLB', slot: item.slot, name: item.name, buffer: copy },
        '*',
        [copy]
      );
    } catch {
      // Ignore while iframe script initializes; NEXORA_GAME_READY retries cleanly
    }
  };

  const pushAutoGlbsToIframe = (expectedProjectId?: string) => {
    const win = previewIframeRef.current?.contentWindow;
    const bundle = autoAssetsRef.current;
    if (!win || !bundle.projectId) return;
    if (expectedProjectId && bundle.projectId !== expectedProjectId) return;
    if (bundle.items.length > 0) {
      for (const item of bundle.items) {
        pushSingleGlbToIframe(bundle.projectId, item);
      }
      try {
        win.postMessage({ type: 'NEXORA_ASSETS_ACK' }, '*');
      } catch {}
    }
  };

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!ev.data) return;
      if (ev.data.type === 'NEXORA_GAME_READY') {
        pushAutoGlbsToIframe();
      } else if (ev.data.type === 'NEXORA_GLB_RESULT' && typeof ev.data.slot === 'string') {
        if (ev.data.ok) {
          ackedSlotsRef.current.add(ev.data.slot);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      recognitionRef.current?.stop();
    };
  }, []);

  const triggerAutoSketchfabForProject = async (proj: GeneratedGameProject) => {
    const eng = proj.engine || 'threejs';
    if ((eng !== 'threejs' && eng !== 'blender') || !proj.projectState) {
      autoAssetsRef.current = { projectId: proj.id, items: [] };
      ackedSlotsRef.current.clear();
      setAutoAssetInfo({ projectId: proj.id, status: 'idle', labels: [] });
      return;
    }

    const slots = deriveAssetQueriesForState(proj.projectState);
    if (slots.length === 0) {
      autoAssetsRef.current = { projectId: proj.id, items: [] };
      ackedSlotsRef.current.clear();
      setAutoAssetInfo({ projectId: proj.id, status: 'procedural', labels: [] });
      return;
    }

    const reqId = ++autoAssetReqRef.current;
    autoAssetsRef.current = { projectId: proj.id, items: [] };
    ackedSlotsRef.current.clear();
    setAutoAssetInfo({ projectId: proj.id, status: 'resolving', labels: [] });

    try {
      const res = await autoResolveFreeSketchfabAssets(slots);
      if (autoAssetReqRef.current !== reqId) return;
      if (!res.configured) {
        setAutoAssetInfo({ projectId: proj.id, status: 'procedural', labels: [] });
        return;
      }

      const entries = Object.entries(res.resolved || {}).filter(
        (pair): pair is [string, NonNullable<(typeof res.resolved)[keyof typeof res.resolved]>] =>
          Boolean(pair[1])
      );
      if (entries.length === 0) {
        setAutoAssetInfo({ projectId: proj.id, status: 'procedural', labels: [] });
        return;
      }

      const loadedItems: Array<{ slot: string; name: string; buffer: ArrayBuffer }> = [];
      await Promise.all(
        entries.map(async ([slot, asset]) => {
          try {
            const buffer = await fetchCachedAssetGlbBuffer(asset);
            if (autoAssetReqRef.current !== reqId) return;
            const entry = { slot, name: asset.name, buffer };
            loadedItems.push(entry);
            autoAssetsRef.current = { projectId: proj.id, items: [...loadedItems] };
            setAutoAssetInfo({
              projectId: proj.id,
              status: 'ready',
              labels: loadedItems.map((v) => v.name),
            });
            pushSingleGlbToIframe(proj.id, entry);
          } catch {
            // Skip failed single slot without blocking remaining slots
          }
        })
      );

      if (autoAssetReqRef.current !== reqId) return;
      if (loadedItems.length === 0) {
        setAutoAssetInfo({ projectId: proj.id, status: 'procedural', labels: [] });
        return;
      }
      pushAutoGlbsToIframe(proj.id);
    } catch {
      if (autoAssetReqRef.current === reqId) {
        setAutoAssetInfo({ projectId: proj.id, status: 'procedural', labels: [] });
      }
    }
  };

  useEffect(() => {
    if (!activeProject) return;
    if (autoAssetsRef.current.projectId !== activeProject.id) {
      void triggerAutoSketchfabForProject(activeProject);
    }
  }, [activeProject?.id]);

  useEffect(() => {
    ackedSlotsRef.current.clear();
  }, [restartCounter, deviceMode]);

  const handleModeChange = (nextMode: StudioCreationMode) => {
    setCreationKind(nextMode);
    if (nextMode === 'webapp') {
      setTargetEngine('webapp');
    } else if (nextMode === 'game2d') {
      setTargetEngine('canvas2d');
    } else if (targetEngine === 'webapp' || targetEngine === 'canvas2d') {
      setTargetEngine('threejs');
    }
  };

  const handleEngineChange = (nextEng: GameTargetEngine) => {
    setTargetEngine(nextEng);
    if (nextEng === 'webapp') {
      setCreationKind('webapp');
    } else if (nextEng === 'canvas2d') {
      setCreationKind('game2d');
    } else if (creationKind === 'webapp' || creationKind === 'game2d') {
      setCreationKind('game');
    }
  };

  const handleToggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice input is unavailable in this browser. Type your prompt in any language.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = navigator.language || 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setError(null);
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleBuild = (overrideSpec?: {
    promptText?: string;
    cam?: GameCameraView;
    diff?: GameDifficulty;
    eng?: GameTargetEngine;
    mode?: StudioCreationMode;
    startFresh?: boolean;
  }) => {
    const rawPrompt = (overrideSpec?.promptText ?? prompt).trim();
    if (!rawPrompt || isBuilding) return;

    const chosenEngine = overrideSpec?.eng ?? targetEngine;
    const chosenMode = overrideSpec?.mode ?? creationKind;
    const isDirectCode = extractDirectTypedCode(rawPrompt, chosenEngine).detected;
    const isIncremental =
      !isDirectCode &&
      Boolean(activeProject) &&
      !overrideSpec?.startFresh &&
      (activeProject!.engine || 'threejs') === chosenEngine &&
      (activeProject!.creationKind || 'game') === chosenMode &&
      isIncrementalTweakPrompt(rawPrompt, activeProject?.projectState || null);

    const baseProject = isIncremental ? activeProject : null;
    const targetCam =
      overrideSpec?.cam ??
      (baseProject?.cameraView && baseProject.cameraView !== 'Auto'
        ? baseProject.cameraView
        : inferAutoGameCamera(rawPrompt));
    const targetDiff =
      overrideSpec?.diff ?? (buildTier === 'max' && difficulty === 'Balanced' ? 'Balanced' : difficulty);

    setError(null);
    setIsBuilding(true);
    setShowSavedDrawer(false);
    setShowStylePopover(false);
    setPrompt('');

    try {
      const enrichedPrompt =
        !isDirectCode && buildTier === 'plan' && !isIncremental
          ? `${rawPrompt} (multi-feature structured progression & atmospheric lighting)`
          : rawPrompt;

      const response = synthesizeUniversalProject(
        {
          prompt: enrichedPrompt,
          engine: chosenEngine,
          creationKind: chosenMode,
          difficulty: targetDiff,
          cameraView: targetCam,
          speedMode,
        },
        baseProject?.projectState || null
      );

      setTargetEngine(response.engine);
      setCreationKind(response.creationKind);

      const now = Date.now();
      const userTurn = {
        id: `gt_u_${now}`,
        role: 'user' as const,
        text: rawPrompt,
        createdAt: now,
      };
      const assistantTurn = {
        id: `gt_a_${now + 1}`,
        role: 'assistant' as const,
        text: response.summary,
        createdAt: now + 1,
      };

      if (baseProject) {
        const updated: GeneratedGameProject = {
          ...baseProject,
          engine: response.engine,
          creationKind: response.creationKind,
          title: response.title || baseProject.title,
          summary: response.summary,
          setupGuide: response.setupGuide,
          cameraView: response.projectState.cameraView,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: response.html,
          files: response.files,
          projectState: response.projectState,
          quality: response.quality,
          turns: [...baseProject.turns, userTurn, assistantTurn],
          updatedAt: now,
        };
        setProjects((prev) => [updated, ...prev.filter((p) => p.id !== baseProject.id)]);
        setActiveProjectId(updated.id);
        void triggerAutoSketchfabForProject(updated);
      } else {
        const created: GeneratedGameProject = {
          id: `game_${now}_${Math.random().toString(36).slice(2, 7)}`,
          engine: response.engine,
          creationKind: response.creationKind,
          title: response.title,
          summary: response.summary,
          setupGuide: response.setupGuide,
          prompt: rawPrompt,
          cameraView: response.projectState.cameraView,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: response.html,
          files: response.files,
          projectState: response.projectState,
          quality: response.quality,
          turns: [userTurn, assistantTurn],
          createdAt: now,
          updatedAt: now,
        };
        setProjects((prev) => [created, ...prev]);
        setActiveProjectId(created.id);
        void triggerAutoSketchfabForProject(created);
      }

      setSelectedFileIndex(0);
      setRestartCounter((c) => c + 1);
      setStudioPane('preview');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to compile build. Please try again.'
      );
    } finally {
      setIsBuilding(false);
    }
  };

  // Trigger external launch requests (e.g. from Video Studio -> Blender)
  useEffect(() => {
    if (!launchRequest || launchRequest.nonce === handledLaunchRef.current) return;
    handledLaunchRef.current = launchRequest.nonce;
    setTargetEngine(launchRequest.engine);
    setCreationKind(launchRequest.creationKind);
    handleBuild({
      promptText: launchRequest.prompt,
      eng: launchRequest.engine,
      mode: launchRequest.creationKind,
      startFresh: true,
    });
  }, [launchRequest]);

  const handleLaunchPreset = (preset: GamePresetSpec) => {
    const presetEngine = preset.engine || targetEngine;
    const presetMode = preset.creationKind || creationKind;
    setDifficulty(preset.difficulty);
    setTargetEngine(presetEngine);
    setCreationKind(presetMode);
    handleBuild({
      promptText: preset.prompt,
      cam: preset.cameraView,
      diff: preset.difficulty,
      eng: presetEngine,
      mode: presetMode,
      startFresh: true,
    });
  };

  const handleNewGameSession = () => {
    setActiveProjectId('');
    setPrompt('');
    setError(null);
    setShowSavedDrawer(false);
    setSelectedFileIndex(0);
    setStudioPane('builder');
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (id === activeProjectId) {
        setActiveProjectId(next[0]?.id || '');
        if (next.length === 0) setStudioPane('builder');
      }
      return next;
    });
  };

  const handleCopyCode = async () => {
    const codeText = activeFile?.content || activeProject?.html;
    if (!codeText) return;
    try {
      await navigator.clipboard.writeText(codeText);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = codeText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      } catch {
        // Ignore fallback copy restrictions
      }
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleEditActiveCode = (newContent: string) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== activeProject.id) return proj;
        const currentFiles =
          proj.files && proj.files.length > 0
            ? proj.files
            : [{ path: 'index.html', language: 'html', content: proj.html }];
        const idx = selectedFileIndex < currentFiles.length ? selectedFileIndex : 0;
        const nextFiles = currentFiles.map((f, i) =>
          i === idx ? { ...f, content: newContent } : f
        );
        const editedFile = nextFiles[idx];
        const nextHtml =
          editedFile &&
          (editedFile.language === 'html' || editedFile.path.endsWith('.html'))
            ? newContent
            : proj.html;
        return {
          ...proj,
          html: nextHtml,
          files: nextFiles,
          quality: validateStudioProjectOutput(proj.engine || 'threejs', nextHtml, nextFiles),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleDownloadProject = () => {
    if (!activeProject) return;
    const safeSlug =
      activeProject.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'nexora-build';

    const projEngine = activeProject.engine || 'threejs';
    if (
      (projEngine === 'threejs' || projEngine === 'canvas2d' || projEngine === 'webapp') &&
      activeProject.html
    ) {
      const blob = new Blob([activeProject.html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeSlug}.html`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return;
    }

    const targetFile = activeFile || projectFiles[0];
    if (targetFile) {
      const baseName = targetFile.path.split('/').pop() || `${safeSlug}.txt`;
      const blob = new Blob([targetFile.content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = baseName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }
  };

  const hasCodeOrProject = Boolean(activeProject);
  const currentEngine = activeProject?.engine || targetEngine;
  const currentMode = activeProject?.creationKind || creationKind;
  const supportsWebPreview = Boolean(activeProject);
  const isUpdatingActive =
    Boolean(activeProject) &&
    (!prompt.trim() || isIncrementalTweakPrompt(prompt, activeProject!.projectState));

  const quickChips =
    currentMode === 'webapp'
      ? QUICK_REFINEMENTS_APP
      : currentMode === 'video3d'
        ? QUICK_REFINEMENTS_VIDEO
        : currentMode === 'game2d'
          ? QUICK_REFINEMENTS_2D
          : QUICK_REFINEMENTS_GAME;

  const renderComposerCard = (variant: 'hero' | 'docked') => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleBuild();
      }}
      className="relative w-full"
    >
      {error && (
        <div className="mb-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {showStylePopover && (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-72 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-[#111827]">
          <div className="mb-1.5 flex items-center justify-between px-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Quick Worlds & Modes
            </span>
            <button
              type="button"
              onClick={() => setShowStylePopover(false)}
              className="rounded-md p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Close quick styles"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-1">
            {COMPOSER_STYLE_BOOSTERS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setPrompt((prev) => (prev.trim() ? `${prev.trim()}, ${item.append}` : item.append));
                  setShowStylePopover(false);
                }}
                className="rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-3xl bg-gradient-to-r from-blue-500/45 via-purple-500/35 to-cyan-400/45 p-[1.5px] shadow-md shadow-indigo-500/5">
        <div className="rounded-[22.5px] bg-white p-3 sm:p-3.5 dark:bg-[#101726]">
          <textarea
            rows={variant === 'hero' ? 3 : 2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleBuild();
              }
            }}
            placeholder={
              activeProject
                ? 'Type a new game/app in any language (e.g. "GTA 6", "कार रेसिंग गेम बनाओ") OR an update ("Add rain", "Dark mode")...'
                : 'Describe any 3D game, GTA open world, 2D arcade, or web app in any language...'
            }
            aria-label="Universal game and web app builder prompt"
            className="w-full resize-none bg-transparent px-1 py-0.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            {/* Left Composer Controls: + Add Style, Default/Plan/Max, Studio Settings Trigger */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowStylePopover((s) => !s)}
                aria-label="Add world style or inspiration"
                title="Add quick style"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
              </button>

              <div
                role="group"
                aria-label="Build detail tier"
                className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700/80 dark:bg-slate-900"
              >
                {(
                  [
                    { id: 'default', label: 'Default' },
                    { id: 'plan', label: 'Plan' },
                    { id: 'max', label: 'Max' },
                  ] as const
                ).map((tier) => {
                  const active = buildTier === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setBuildTier(tier.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {tier.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Settings className="h-3 w-3" />
                <span>
                  {getEngineSpec(targetEngine).shortLabel} · {formatCreationLabel(creationKind)}
                </span>
              </button>
            </div>

            {/* Right Composer Actions: Voice Mic + Sparkle Submit */}
            <div className="flex items-center gap-1.5 shrink-0">
              {activeProject && (
                <button
                  type="button"
                  onClick={handleNewGameSession}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">New</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleVoiceInput}
                aria-label={isListening ? 'Stop voice dictation' : 'Voice prompt input'}
                title={isListening ? 'Listening... Tap to stop' : 'Speak prompt in any language'}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                  isListening
                    ? 'border-red-500 bg-red-500/15 text-red-500 animate-pulse'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <button
                type="submit"
                disabled={!prompt.trim() || isBuilding}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 px-4 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                {isBuilding ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Building...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>{isUpdatingActive ? 'Update Build' : 'Build'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );

  return (
    <div
      className={
        isFullscreen && (studioPane === 'preview' || studioPane === 'code')
          ? 'fixed inset-0 z-50 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#080C14]'
          : 'flex h-full w-full min-w-0 flex-col overflow-hidden bg-slate-50 dark:bg-[#090D16]'
      }
    >
      {/* Top Studio Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-1.5 sm:gap-2 border-b border-slate-200 bg-white px-2 sm:px-5 dark:border-slate-800/80 dark:bg-[#0D1321]">
        <div className="hidden sm:flex min-w-0 items-center gap-2">
          {studioPane !== 'builder' && (
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                setStudioPane('builder');
              }}
              aria-label="Back to Builder"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Builder</span>
            </button>
          )}
          <Gamepad2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-cyan-400" />
          <span className="truncate font-display text-xs font-semibold text-slate-900 dark:text-white sm:text-sm">
            {activeProject ? activeProject.title : 'AI 3D Game Studio'}
          </span>
        </div>

        {/* Workspace Switcher: Builder | Preview | Code */}
        <div
          role="tablist"
          aria-label="Game studio workspace mode"
          className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioPane === 'builder'}
            onClick={() => {
              setIsFullscreen(false);
              setStudioPane('builder');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 sm:px-2.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
              studioPane === 'builder'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Builder</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={studioPane === 'preview'}
            disabled={!activeProject}
            onClick={() => setStudioPane('preview')}
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 sm:px-2.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
              studioPane === 'preview'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={studioPane === 'code'}
            disabled={!hasCodeOrProject}
            onClick={() => setStudioPane('code')}
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 sm:px-2.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
              studioPane === 'code'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Code2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Code</span>
          </button>
        </div>

        {/* Right Contextual Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {studioPane === 'preview' &&
            activeProject &&
            (currentEngine === 'threejs' || currentEngine === 'blender') &&
            autoAssetInfo.projectId === activeProject.id &&
            (autoAssetInfo.status === 'resolving' ||
              (autoAssetInfo.status === 'ready' && autoAssetInfo.labels.length > 0)) && (
              <span
                title={
                  autoAssetInfo.status === 'resolving'
                    ? 'Fetching free Sketchfab 3D models...'
                    : `Auto-imported Sketchfab 3D: ${autoAssetInfo.labels.join(', ')}`
                }
                className="hidden md:inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 max-w-[200px] truncate"
              >
                {autoAssetInfo.status === 'resolving'
                  ? 'Sketchfab 3D...'
                  : `3D: ${autoAssetInfo.labels[0]}`}
              </span>
            )}
          {activeProject && (
            <button
              type="button"
              onClick={() => setPublishOpen(true)}
              aria-label="Publish website to GitHub"
              title="Publish to GitHub Pages"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-1.5 sm:px-2 sm:py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Publish</span>
            </button>
          )}

          {studioPane === 'builder' ? (
            <>
              <button
                type="button"
                onClick={() => setShowSavedDrawer((s) => !s)}
                aria-label="Saved builds"
                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 sm:px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  showSavedDrawer
                    ? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">My Builds ({projects.length})</span>
                <span className="sm:hidden">{projects.length}</span>
              </button>
              <button
                type="button"
                onClick={handleNewGameSession}
                aria-label="New Build"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1.5 sm:px-2 sm:py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Build</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                aria-label="Studio settings"
                title="Studio Settings (Engine, Mode, Tuning)"
                className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              {studioPane === 'preview' && supportsWebPreview && (
                <div
                  role="group"
                  aria-label="Preview viewport size"
                  className="hidden sm:flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setDeviceMode('desktop')}
                    aria-label="Desktop preview"
                    className={`rounded-md p-1 transition-colors ${
                      deviceMode === 'desktop'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeviceMode('mobile')}
                    aria-label="Mobile preview"
                    className={`rounded-md p-1 transition-colors ${
                      deviceMode === 'mobile'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {activeProject && studioPane === 'preview' && supportsWebPreview && (
                <button
                  type="button"
                  onClick={() => setRestartCounter((c) => c + 1)}
                  aria-label="Restart preview"
                  title="Restart"
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}

              {hasCodeOrProject && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label="Copy Code"
                  title="Copy Code"
                  className={`inline-flex items-center gap-1 rounded-lg border p-1.5 sm:px-2 sm:py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    copiedCode
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Copy Code</span>
                    </>
                  )}
                </button>
              )}

              {activeProject && (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadProject}
                    aria-label="Download project file"
                    title={`Download .${activeEngineSpec.fileExt}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1.5 sm:px-2 sm:py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">.{activeEngineSpec.fileExt}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen((f) => !f)}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Open fullscreen'}
                    title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* SINGLE PANE CONTENT */}
      {studioPane === 'builder' && (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-gradient-to-b from-slate-50 via-white to-slate-100/70 dark:from-[#090D16] dark:via-[#0B101D] dark:to-[#080C14]">
          {showSavedDrawer ? (
            <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
              <div className="mx-auto max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Your Builds
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      All games & web apps saved locally on this device
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSavedDrawer(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Close
                  </button>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={savedSearch}
                    onChange={(e) => setSavedSearch(e.target.value)}
                    placeholder="Search for a build..."
                    aria-label="Search saved builds"
                    className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-[#101726] dark:text-white"
                  />
                </div>

                {filteredSavedProjects.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-800">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {projects.length === 0
                        ? 'No builds saved yet. Create a 3D game, GTA city, or web app below.'
                        : 'No builds matched your search.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/80 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-[#101726]">
                    {filteredSavedProjects.map((proj) => {
                      const isCurrent = proj.id === activeProject?.id;
                      const projSpec = getEngineSpec(proj.engine);
                      return (
                        <div
                          key={proj.id}
                          className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                            isCurrent
                              ? 'bg-blue-50/70 dark:bg-cyan-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveProjectId(proj.id);
                              setTargetEngine(proj.engine || 'threejs');
                              setCreationKind(proj.creationKind || 'game');
                              setDifficulty(proj.difficulty);
                              setSelectedFileIndex(0);
                              setShowSavedDrawer(false);
                              setRestartCounter((c) => c + 1);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-cyan-400">
                              <Sparkles className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {proj.title}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                {projSpec.shortLabel} · {formatCreationLabel(proj.creationKind || 'game')} · {formatRelativeTime(proj.updatedAt)}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(proj.id)}
                            aria-label={`Delete ${proj.title}`}
                            className="rounded-lg p-2 text-slate-400 hover:bg-red-500/10 hover:text-red-500 shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : !activeProject ? (
            /* Empty / Hero Landing State inspired by Google AI Studio Clean Canvas */
            <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
              <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center space-y-6">
                <div className="flex flex-col items-center text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/80 dark:bg-[#101726]">
                    <Sparkles className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
                  </div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                    {creationKind === 'webapp'
                      ? 'Build web apps in seconds'
                      : creationKind === 'game2d'
                        ? 'Build 60fps 2D arcade games'
                        : creationKind === 'video3d'
                          ? 'Direct interactive 3D scenes'
                          : 'Build your ideas in 3D'}
                  </h1>
                  <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
                    Type in any language — English, Hindi, Hinglish, Spanish, or French. Synthesize complete 3D open-world cities, games, and web apps with zero credits.
                  </p>
                </div>

                {/* Iridescent Ringed Hero Composer */}
                {renderComposerCard('hero')}

                {/* Horizontal Quick-Start Suggestion Chips */}
                <div className="w-full space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Quick-start templates
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSettingsModal(true)}
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-cyan-400 sm:hidden"
                    >
                      Engine: {getEngineSpec(targetEngine).shortLabel}
                    </button>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {GAME_STUDIO_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isBuilding}
                        onClick={() => handleLaunchPreset(preset)}
                        className="group inline-flex shrink-0 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-all hover:border-blue-500/50 hover:shadow-xs disabled:opacity-50 dark:border-slate-800 dark:bg-[#101726] dark:hover:border-cyan-500/50"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-blue-500 dark:text-cyan-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                          {preset.title}
                        </span>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {preset.genre}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Builds Preview Row */}
                {projects.length > 0 && (
                  <div className="w-full space-y-2 pt-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Recent builds
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowSavedDrawer(true)}
                        className="text-xs font-medium text-blue-600 hover:underline dark:text-cyan-400"
                      >
                        View all ({projects.length})
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {projects.slice(0, 4).map((proj) => (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => {
                            setActiveProjectId(proj.id);
                            setTargetEngine(proj.engine || 'threejs');
                            setCreationKind(proj.creationKind || 'game');
                            setStudioPane('preview');
                          }}
                          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-blue-500/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#101726] dark:hover:bg-[#141d30]"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-cyan-400">
                            <Gamepad2 className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {proj.title}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {getEngineSpec(proj.engine).shortLabel} · {formatRelativeTime(proj.updatedAt)}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Active Project Workspace (Conversation + Quick Upgrade Chips + Docked Composer) */
            <>
              <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                <div className="mx-auto max-w-3xl space-y-4">
                  {activeProject.turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        turn.role === 'user'
                          ? 'ml-8 bg-gradient-to-br from-blue-600 to-indigo-600 text-white'
                          : 'mr-6 border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-[#101726] dark:text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{turn.text}</p>
                    </div>
                  ))}

                  {/* Project Ready Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                          {activeProject.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {activeEngineSpec.shortLabel} · {formatCreationLabel(currentMode)} ·{' '}
                          {projectFiles.length} {projectFiles.length === 1 ? 'file' : 'files'} ·{' '}
                          {activeProject.quality.lineCount} lines
                        </p>
                        {(currentEngine === 'threejs' || currentEngine === 'blender') &&
                          autoAssetInfo.projectId === activeProject.id &&
                          autoAssetInfo.status !== 'idle' && (
                            <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400 truncate">
                              {autoAssetInfo.status === 'resolving'
                                ? 'Resolving free 3D assets automatically...'
                                : autoAssetInfo.status === 'ready' && autoAssetInfo.labels.length > 0
                                  ? `Auto-imported free 3D assets: ${autoAssetInfo.labels.join(', ')}`
                                  : 'Procedural PBR 3D meshes active (zero-credit)'}
                            </p>
                          )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStudioPane('preview')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Open Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudioPane('code')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Code2 className="h-3.5 w-3.5" />
                          <span>Edit Code</span>
                        </button>
                        {onOpenInEditor && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenInEditor({
                                title: activeProject.title,
                                code: activeFile?.content || activeProject.html || '',
                                language: activeFile?.language || 'html',
                                engine: currentEngine,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
                            <span>Studio Editor</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPublishOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>Publish Website</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {!isBuilding && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        Upgrade this {activeEngineSpec.shortLabel} build
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {quickChips.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleBuild({ promptText: chip })}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-500/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-500/40 dark:hover:bg-slate-800"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              </div>

              <div className="border-t border-slate-200/80 bg-white/95 px-4 py-3 dark:border-slate-800/80 dark:bg-[#0D1321]/95 sm:px-6">
                <div className="mx-auto max-w-3xl">{renderComposerCard('docked')}</div>
              </div>
            </>
          )}
        </div>
      )}

      {studioPane === 'preview' && (
        <div className="relative min-h-0 flex-1 overflow-auto bg-[#05080f]">
          {activeProject ? (
            deviceMode === 'mobile' && !isFullscreen ? (
              <div className="flex h-full w-full items-center justify-center bg-slate-200 p-4 dark:bg-[#080C14]">
                <div className="h-[min(800px,100%)] w-[390px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-slate-800 bg-[#09111f] shadow-2xl">
                  <iframe
                    ref={previewIframeRef}
                    key={`${activeProject.id}-mobile-${restartCounter}-${activeProject.updatedAt}`}
                    title={`${activeProject.title} Mobile Preview`}
                    srcDoc={safePreviewHtml}
                    onLoad={() => window.setTimeout(() => pushAutoGlbsToIframe(activeProject.id), 90)}
                    sandbox="allow-scripts allow-pointer-lock allow-forms"
                    allow="fullscreen; gamepad"
                    className="h-full w-full border-0 bg-[#09111f]"
                  />
                </div>
              </div>
            ) : (
              <iframe
                ref={previewIframeRef}
                key={`${activeProject.id}-desktop-${restartCounter}-${activeProject.updatedAt}`}
                title={activeProject.title}
                srcDoc={safePreviewHtml}
                onLoad={() => window.setTimeout(() => pushAutoGlbsToIframe(activeProject.id), 90)}
                sandbox="allow-scripts allow-pointer-lock allow-forms"
                allow="fullscreen; gamepad"
                className="h-full w-full border-0 bg-[#09111f]"
              />
            )
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-slate-300">
              <p className="text-sm font-medium">No build selected yet.</p>
              <button
                type="button"
                onClick={() => setStudioPane('builder')}
                className="mt-3 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Go to Builder
              </button>
            </div>
          )}
        </div>
      )}

      {studioPane === 'code' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0B101B]">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0D1321] px-4 py-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {projectFiles.map((file, idx) => {
                const selected = idx === selectedFileIndex;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedFileIndex(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-mono transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    <span>{file.path}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {(activeFile?.content || activeProject?.html || '').split('\n').length} lines · Live Editable
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  copiedCode
                    ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden p-3 sm:p-4">
            {activeFile || activeProject?.html ? (
              <textarea
                aria-label="Editable source code"
                spellCheck={false}
                value={activeFile?.content ?? activeProject?.html ?? ''}
                onChange={(e) => handleEditActiveCode(e.target.value)}
                className="h-full w-full resize-none rounded-xl border border-slate-800 bg-[#080C14] p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">
                No source code generated yet. Build a game or web app in the Builder tab first.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Studio Settings Modal (Engine, Mode, Tuning — inspired by AI Studio Settings sheet) */}
      {showSettingsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Studio settings"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#0D1321]">
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Studio settings
              </h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                aria-label="Close studio settings"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="game-engine"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Select engine to build with
                </label>
                <select
                  id="game-engine"
                  value={targetEngine}
                  onChange={(e) => handleEngineChange(e.target.value as GameTargetEngine)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {GAME_ENGINE_CATALOG.map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="game-mode"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Creation mode
                </label>
                <select
                  id="game-mode"
                  value={creationKind}
                  onChange={(e) => handleModeChange(e.target.value as StudioCreationMode)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="game">3D Game</option>
                  <option value="game2d">2D Game</option>
                  <option value="webapp">Functional Web App</option>
                  <option value="video3d">3D Video / Cutscene</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="game-difficulty"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Gameplay tuning
                </label>
                <select
                  id="game-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as GameDifficulty)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {DIFFICULTIES.map((diff) => (
                    <option key={diff} value={diff}>
                      {diff}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  100% Free · Zero Credits
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  All 3D games, open-world GTA cities, 2D arcade games, and web apps are synthesized locally with zero credit usage in any language.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {activeProject && (
        <PublishGithubModal
          open={publishOpen}
          onClose={() => setPublishOpen(false)}
          title={activeProject.title}
          description={activeProject.summary}
          engine={currentEngine}
          creationKind={currentMode}
          html={activeProject.html}
          files={projectFiles}
          setupGuide={activeProject.setupGuide}
          sourceProjectId={activeProject.id}
        />
      )}
    </div>
  );
};
