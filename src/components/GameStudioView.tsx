import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Folder,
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
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { buildEngineWebPreviewHtml } from '../utils/enginePreviewBuilder';
import { buildEngineExportZipBlob } from '../utils/engineExportBuilders';
import { extractDirectTypedCode } from '../utils/directCodeRunner';
import {
  assembleModularFilesToHtml,
  buildProjectZipBlob,
  ensureModularProjectFiles,
  groupFilesByFolder,
} from '../utils/projectFileTree';
import {
  GAME_STUDIO_PRESETS,
  getEngineSpec,
  getStudioModelSpecs,
  injectPreviewSafetyWrapper,
  repairGeneratedThreeJsHtml,
  resolveStudioDispatchProfile,
  validatePlayableGameHtml,
  validateStudioProjectOutput,
} from '../utils/nexoraLogic';
import {
  isIncrementalTweakPrompt,
  parseUniversalPrompt,
  synthesizeUniversalProject,
} from '../utils/universalProjectEngine';
import { synthesizeCompleteThreeJsProject } from '../utils/synthesizeThreeJsGame';
import {
  autoResolveFreeSketchfabAssets,
  consumeToolCreditsAndGetReceipt,
  fetchCachedAssetGlbBuffer,
  getLatestActiveAccountRecord,
  refundConsumeReceipt,
  streamThreeJsGame,
} from '../utils/apiClient';
import { getFirebaseAuth, saveCloudHistoryItem } from '../firebase';
import { formatCredits, getToolCreditCostTenths } from '../utils/creditsConfig';
import {
  deriveAssetQueriesForState,
  type FreeAssetItem,
} from '../utils/assetLibraryLogic';
import { FreeAssetLibraryModal } from './FreeAssetLibraryModal';
import { PublishGithubModal } from './PublishGithubModal';
import {
  getFreeAiToolsByCategory,
  type FreeAiToolEntry,
} from '../utils/freeAiTools';
import type {
  GameCameraView,
  GameDifficulty,
  GamePresetSpec,
  GameTargetEngine,
  GeneratedGameProject,
  ImportedSketchfabAsset,
  StudioAssetSlotKey,
  StudioCreationMode,
} from '../types/nexora';

const GAMES_STORAGE_KEY = 'nexora_games_v1';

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

const QUICK_REFINEMENTS_FULLSTACK = [
  'Add CSV export button and dark theme polish',
  'Switch to clean studio light theme',
  'Add sorting by amount and priority status',
  'Add emerald accent theme colors',
];

const COMPOSER_STYLE_BOOSTERS = [
  { label: 'GTA Open-World City', append: 'open world GTA style city with drivable cars & police chase' },
  { label: 'Full-Stack Express + SQLite', append: 'full-stack Express REST API and SQLite database web app' },
  { label: 'Photorealistic Storefront', append: 'modern online store website with cart and category filters' },
  { label: 'Sunny Coastal World', append: 'sunny coastal daylight environment' },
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
  isUnlimited?: boolean;
  onOpenInEditor?: (payload: {
    title: string;
    code: string;
    language?: string;
    engine?: GameTargetEngine;
  }) => void;
}

const VALID_ENGINES: GameTargetEngine[] = [
  'threejs',
  'unity',
  'unreal',
  'canvas2d',
  'webapp',
  'blender',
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
        const title =
          typeof item.title === 'string' && item.title.trim()
            ? item.title
            : 'Interactive Project Build';
        const modular = ensureModularProjectFiles(
          item.html || '',
          Array.isArray(item.files) ? item.files : [],
          engine,
          creationKind,
          title
        );
        return {
          ...item,
          engine,
          creationKind,
          title,
          html: modular.html || item.html || '',
          files: modular.files,
          turns: Array.isArray(item.turns)
            ? item.turns.filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string')
            : [],
          quality:
            item.quality && typeof item.quality.lineCount === 'number'
              ? item.quality
              : validateStudioProjectOutput(engine, modular.html || item.html || '', modular.files),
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
  isUnlimited = false,
  onOpenInEditor,
}) => {
  const [projects, setProjects] = useState<GeneratedGameProject[]>(loadSavedGames);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => initialProjectId || loadSavedGames()[0]?.id || ''
  );

  const [prompt, setPrompt] = useState('');
  const [studioModelId, setStudioModelId] = useState<string>('auto');
  const [selectedTargetEngine, setSelectedTargetEngine] = useState<'auto' | GameTargetEngine>('auto');
  const [studioPane, setStudioPane] = useState<StudioPane>('builder');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showStylePopover, setShowStylePopover] = useState(false);
  const [savedSearch, setSavedSearch] = useState('');
  const [publishOpen, setPublishOpen] = useState(false);
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [assetModalSlot, setAssetModalSlot] = useState<StudioAssetSlotKey>('vehicle');
  const [isResolvingAssets, setIsResolvingAssets] = useState(false);
  const [restartCounter, setRestartCounter] = useState(0);

  const [isBuilding, setIsBuilding] = useState(false);
  const [buildElapsedMs, setBuildElapsedMs] = useState(0);
  const [buildStreamLines, setBuildStreamLines] = useState(0);
  const [buildPendingPrompt, setBuildPendingPrompt] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [directEngineNotice, setDirectEngineNotice] = useState('');
  const freeAppTools = useMemo(() => getFreeAiToolsByCategory('app'), []);

  const handleSelectDirectAppEngine = (tool: FreeAiToolEntry) => {
    setStudioModelId(tool.studioModelId);
    if (!prompt.trim() && tool.starterPrompt) {
      setPrompt(tool.starterPrompt);
    }
    setDirectEngineNotice(`${tool.name} connected inside Builder`);
    window.setTimeout(() => setDirectEngineNotice(''), 2400);
  };
  const [lastBuildReport, setLastBuildReport] = useState<{
    isUpgrade: boolean;
    title: string;
    modelLabel: string;
    creditsLabel: string;
    highlights: string[];
    controlsHint: string;
    summary: string;
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const handledLaunchRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const buildAbortRef = useRef<AbortController | null>(null);
  const buildTimerRef = useRef<number | null>(null);
  const activeProjectIdRef = useRef<string>(activeProjectId);
  const resolvedProjectSlotsRef = useRef<
    Record<string, Partial<Record<StudioAssetSlotKey, { buffer: ArrayBuffer; meta: ImportedSketchfabAsset }>>>
  >({});
  const autoResolveAttemptedRef = useRef<Set<string>>(new Set());

  // Sync when opening a specific project from Creation History
  useEffect(() => {
    if (!initialProjectId) return;
    const saved = loadSavedGames();
    setProjects(saved);
    const found = saved.find((p) => p.id === initialProjectId);
    if (found) {
      setActiveProjectId(found.id);
      setSelectedFileIndex(0);
      setShowSavedDrawer(false);
      setStudioPane('preview');
    }
  }, [initialProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const activeProjectState = useMemo(
    () =>
      activeProject
        ? activeProject.projectState ||
          parseUniversalPrompt(
            activeProject.prompt || activeProject.title,
            activeProject.engine || 'threejs',
            activeProject.creationKind || 'game',
            activeProject.difficulty
          )
        : null,
    [activeProject]
  );

  const activeEngineSpec = useMemo(
    () => getEngineSpec(activeProject?.engine || 'threejs'),
    [activeProject?.engine]
  );

  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});

  const projectFiles = useMemo(() => {
    if (!activeProject) return [];
    const eng = activeProject.engine || 'threejs';
    const mode = activeProject.creationKind || 'game';
    if (activeProject.files && activeProject.files.length > 1) {
      return activeProject.files;
    }
    if (
      (eng === 'threejs' || eng === 'canvas2d' || eng === 'webapp') &&
      (activeProject.html || activeProject.files?.length)
    ) {
      return ensureModularProjectFiles(
        activeProject.html || '',
        activeProject.files || [],
        eng,
        mode,
        activeProject.title
      ).files;
    }
    if (activeProject.files && activeProject.files.length > 0) {
      return activeProject.files;
    }
    if (activeProject.html) {
      return [{ path: 'index.html', language: 'html', content: activeProject.html }];
    }
    return [];
  }, [activeProject]);

  const folderGroups = useMemo(() => groupFilesByFolder(projectFiles), [projectFiles]);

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
      Boolean(activeProject.html && activeProject.html.trim().length > 200)
    ) {
      return injectPreviewSafetyWrapper(activeProject.html);
    }
    if (activeProjectState) {
      try {
        const highFidelity = synthesizeCompleteThreeJsProject(activeProjectState);
        if (highFidelity.html && highFidelity.html.trim().length > 200) {
          return injectPreviewSafetyWrapper(highFidelity.html);
        }
      } catch {
        // Fall through cleanly to upgraded enginePreviewBuilder
      }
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
  }, [activeProject, activeProjectState, projectFiles]);

  useEffect(() => {
    try {
      localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(projects.slice(0, 14)));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [projects]);

  useEffect(() => {
    if (studioPane === 'builder' && (activeProject?.turns.length || isBuilding)) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeProject?.turns.length, isBuilding, studioPane]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showStylePopover) setShowStylePopover(false);
        else if (isFullscreen) setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, showStylePopover]);

  useEffect(() => {
    activeProjectIdRef.current = activeProjectId;
  }, [activeProjectId]);

  const pushGlbsToIframe = (projectId: string) => {
    const win = previewIframeRef.current?.contentWindow;
    if (!win || !projectId) return;
    const slotMap = resolvedProjectSlotsRef.current[projectId];
    if (!slotMap || Object.keys(slotMap).length === 0) return;
    win.postMessage({ type: 'NEXORA_INJECT_GLB_ASSETS', assets: slotMap }, '*');
  };

  useEffect(() => {
    const handleIframeMsg = (ev: MessageEvent) => {
      if (ev.data && typeof ev.data === 'object' && ev.data.type === 'NEXORA_REQUEST_GLB_ASSETS') {
        if (activeProjectIdRef.current) {
          pushGlbsToIframe(activeProjectIdRef.current);
        }
      }
    };
    window.addEventListener('message', handleIframeMsg);
    return () => window.removeEventListener('message', handleIframeMsg);
  }, []);

  // Automatically resolve & download verified free Sketchfab .GLB models for Three.js games & 3D showcase sites
  useEffect(() => {
    if (!activeProject) return;
    const projEng = activeProject.engine || 'threejs';
    const projMode = activeProject.creationKind || 'game';
    if (projEng !== 'threejs' && projEng !== 'webapp') return;

    const projState =
      activeProject.projectState ||
      parseUniversalPrompt(activeProject.prompt || activeProject.title, projEng, projMode, activeProject.difficulty);
    const slotQueries = deriveAssetQueriesForState(projState);
    if (slotQueries.length === 0) return;

    const projId = activeProject.id;
    const existingBuffers = resolvedProjectSlotsRef.current[projId] || {};
    const manualOverrides = activeProject.importedAssets || {};
    let cancelled = false;

    const resolveMissing = async () => {
      // First fetch any stored importedAssets metadata that don't yet have cached buffers (e.g. reload from localStorage)
      const overrideEntries = Object.entries(manualOverrides) as Array<[StudioAssetSlotKey, ImportedSketchfabAsset]>;
      for (const [slotKey, meta] of overrideEntries) {
        if (!meta || !meta.id || meta.id.startsWith('local_') || existingBuffers[slotKey]) continue;
        try {
          const item: FreeAssetItem = {
            id: meta.id,
            source: meta.source === 'blendswap' ? 'blendswap' : 'sketchfab',
            name: meta.name,
            author: meta.author,
            thumbnailUrl: meta.thumbnailUrl || '',
            viewerUrl: meta.viewerUrl || '',
            license: meta.license || 'CC',
            vertexCount: meta.vertexCount || 0,
            faceCount: meta.faceCount || 0,
            downloadable: true,
            isFree: true,
            tags: meta.tags || [],
            downloadUrl: meta.downloadUrl || undefined,
          };
          const buf = await fetchCachedAssetGlbBuffer(item);
          if (cancelled) return;
          if (!resolvedProjectSlotsRef.current[projId]) resolvedProjectSlotsRef.current[projId] = {};
          resolvedProjectSlotsRef.current[projId][slotKey] = { buffer: buf, meta };
          if (activeProjectIdRef.current === projId) {
            previewIframeRef.current?.contentWindow?.postMessage(
              { type: 'NEXORA_INJECT_GLB_SLOT', slot: slotKey, buffer: buf, meta },
              '*'
            );
          }
        } catch {
          // Ignore single override fetch errors cleanly
        }
      }

      // Skip auto-resolve if all slots already overridden or already attempted for this build
      const unresolvedSlots = slotQueries.filter(
        (sq) => !manualOverrides[sq.slot] && !resolvedProjectSlotsRef.current[projId]?.[sq.slot]
      );
      const attemptKey = `${projId}:${projState.rawPrompt}`;
      if (unresolvedSlots.length === 0 || autoResolveAttemptedRef.current.has(attemptKey)) {
        pushGlbsToIframe(projId);
        return;
      }
      autoResolveAttemptedRef.current.add(attemptKey);

      setIsResolvingAssets(true);
      try {
        const res = await autoResolveFreeSketchfabAssets(unresolvedSlots);
        if (cancelled || !res.configured || !res.resolved) return;

        const downloadedMeta: Partial<Record<StudioAssetSlotKey, ImportedSketchfabAsset>> = {};
        await Promise.all(
          (Object.entries(res.resolved) as Array<[StudioAssetSlotKey, FreeAssetItem]>).map(async ([slotKey, item]) => {
            if (!item || !item.id) return;
            try {
              const buf = await fetchCachedAssetGlbBuffer(item);
              if (cancelled) return;
              const meta: ImportedSketchfabAsset = {
                id: item.id,
                source: item.source,
                name: item.name,
                author: item.author,
                license: item.license,
                thumbnailUrl: item.thumbnailUrl,
                viewerUrl: item.viewerUrl,
                downloadUrl: item.downloadUrl,
                vertexCount: item.vertexCount,
                faceCount: item.faceCount || 0,
                downloadable: true,
                isFree: true,
                tags: item.tags || [],
              };
              if (!resolvedProjectSlotsRef.current[projId]) resolvedProjectSlotsRef.current[projId] = {};
              resolvedProjectSlotsRef.current[projId][slotKey] = { buffer: buf, meta };
              downloadedMeta[slotKey] = meta;
              if (activeProjectIdRef.current === projId) {
                previewIframeRef.current?.contentWindow?.postMessage(
                  { type: 'NEXORA_INJECT_GLB_SLOT', slot: slotKey, buffer: buf, meta },
                  '*'
                );
              }
            } catch {
              // Keep procedural fallback if single download fails
            }
          })
        );

        if (!cancelled && Object.keys(downloadedMeta).length > 0) {
          setProjects((prev) =>
            prev.map((p) =>
              p.id === projId
                ? { ...p, importedAssets: { ...(p.importedAssets || {}), ...downloadedMeta } }
                : p
            )
          );
        }
      } finally {
        if (!cancelled) setIsResolvingAssets(false);
      }
    };

    resolveMissing();
    return () => {
      cancelled = true;
    };
  }, [activeProject?.id, activeProject?.updatedAt]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      buildAbortRef.current?.abort();
      if (buildTimerRef.current !== null) {
        window.clearInterval(buildTimerRef.current);
        buildTimerRef.current = null;
      }
    };
  }, []);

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

  const handleCancelBuild = () => {
    buildAbortRef.current?.abort();
  };

  const getBuildStageLabel = (elapsedMs: number, lines: number) => {
    if (lines <= 2 && elapsedMs < 2500) {
      return 'Analyzing prompt & planning architecture...';
    }
    if (lines < 80) {
      return 'Generating structure, visuals & environment...';
    }
    if (lines < 220) {
      return 'Wiring gameplay physics, controls & audio...';
    }
    return 'Finalizing & verifying live preview...';
  };

  const handleBuild = async (overrideSpec?: {
    promptText?: string;
    cam?: GameCameraView;
    diff?: GameDifficulty;
    eng?: GameTargetEngine;
    mode?: StudioCreationMode;
    startFresh?: boolean;
  }) => {
    const rawPrompt = (overrideSpec?.promptText ?? prompt).trim();
    if (!rawPrompt || isBuilding) return;

    const hasExplicitEngineOverride = Boolean(overrideSpec?.eng || overrideSpec?.mode);
    const isDirectCode = extractDirectTypedCode(rawPrompt, overrideSpec?.eng || 'threejs').detected;
    const isIncremental =
      !isDirectCode &&
      !hasExplicitEngineOverride &&
      Boolean(activeProject) &&
      !overrideSpec?.startFresh &&
      isIncrementalTweakPrompt(rawPrompt, activeProjectState);

    const baseProject = isIncremental ? activeProject : null;
    const baseProjectState = isIncremental ? activeProjectState : null;
    const explicitEngineSwitchInPrompt =
      /\b(export|switch|convert|connect)\s+(?:to|with)?\s*(?:unity|unreal|ue5|blender|roblox|2d|3d)\b/i.test(
        rawPrompt
      );
    const chosenEngine: GameTargetEngine | 'auto' =
      overrideSpec?.eng ??
      (baseProject && !explicitEngineSwitchInPrompt
        ? baseProject.engine || 'auto'
        : selectedTargetEngine !== 'auto'
          ? selectedTargetEngine
          : baseProject
            ? baseProject.engine || 'auto'
            : 'auto');
    const chosenMode: StudioCreationMode | 'auto' =
      overrideSpec?.mode ?? (baseProject ? baseProject.creationKind || 'auto' : 'auto');
    const targetDiff = overrideSpec?.diff ?? baseProject?.difficulty ?? 'Balanced';
    const dispatchProfile = resolveStudioDispatchProfile(studioModelId, isIncremental);

    if (buildTimerRef.current !== null) {
      window.clearInterval(buildTimerRef.current);
      buildTimerRef.current = null;
    }

    const predictedIntent = parseUniversalPrompt(
      rawPrompt,
      chosenEngine,
      chosenMode,
      targetDiff,
      baseProjectState
    );

    const creditCostTenths = getToolCreditCostTenths('game', {
      engine: overrideSpec?.eng ?? predictedIntent.engine,
    });

    let consumeReceipt: string | null = null;
    try {
      consumeReceipt = await consumeToolCreditsAndGetReceipt('game', {
        engine: overrideSpec?.eng ?? predictedIntent.engine,
      });
    } catch (creditErr) {
      setError(
        creditErr instanceof Error
          ? creditErr.message
          : 'Credits required to generate or upgrade this project.'
      );
      return;
    }

    const startMs = Date.now();
    const controller = new AbortController();
    buildAbortRef.current = controller;

    setError(null);
    setIsBuilding(true);
    setBuildElapsedMs(0);
    setBuildStreamLines(0);
    setBuildPendingPrompt(rawPrompt);
    setShowSavedDrawer(false);
    setShowStylePopover(false);
    if (!overrideSpec?.promptText) {
      setPrompt('');
    }

    buildTimerRef.current = window.setInterval(() => {
      setBuildElapsedMs(Date.now() - startMs);
    }, 100);

    try {
      let resolvedEngine: GameTargetEngine;
      let resolvedKind: StudioCreationMode;
      let resolvedTitle: string;
      let resolvedSummary: string;
      let resolvedSetupGuide: string | undefined;
      let resolvedHtml: string;
      let resolvedFiles: import('../types/nexora').StudioScriptFile[];
      let resolvedState: import('../types/nexora').UniversalProjectState;
      let resolvedQuality: import('../types/nexora').GameQualitySummary;
      let resolvedHasCustomCode = Boolean(baseProject?.hasCustomCode);

      if (isDirectCode) {
        const localRes = synthesizeUniversalProject(
          {
            prompt: rawPrompt,
            engine: chosenEngine,
            creationKind: chosenMode,
            difficulty: targetDiff,
            cameraView: overrideSpec?.cam ?? 'Auto',
            speedMode: dispatchProfile.speedMode,
          },
          baseProjectState
        );
        resolvedEngine = localRes.engine;
        resolvedKind = localRes.creationKind;
        resolvedTitle = localRes.title;
        resolvedSummary = localRes.summary;
        resolvedSetupGuide = localRes.setupGuide;
        resolvedHtml = localRes.html;
        resolvedFiles = localRes.files;
        resolvedState = localRes.projectState;
        resolvedQuality = localRes.quality;
        resolvedHasCustomCode = true;
      } else if (predictedIntent.isFullStack && !baseProject) {
        const fsRes = synthesizeUniversalProject(
          {
            prompt: rawPrompt,
            engine: chosenEngine,
            creationKind: chosenMode,
            difficulty: targetDiff,
            cameraView: overrideSpec?.cam ?? 'Auto',
            speedMode: 'quality',
          },
          null
        );
        resolvedEngine = fsRes.engine;
        resolvedKind = fsRes.creationKind;
        resolvedTitle = fsRes.title;
        resolvedSummary = fsRes.summary;
        resolvedSetupGuide = fsRes.setupGuide;
        resolvedHtml = fsRes.html;
        resolvedFiles = fsRes.files;
        resolvedState = fsRes.projectState;
        resolvedQuality = fsRes.quality;
      } else {
        try {
          const aiRes = await streamThreeJsGame(
            {
              prompt: rawPrompt,
              engine: chosenEngine,
              creationKind: chosenMode,
              cameraView: overrideSpec?.cam ?? 'Auto',
              atmosphere: 'Auto',
              difficulty: targetDiff,
              speedMode: dispatchProfile.speedMode,
              modelId: dispatchProfile.model.id,
              provider: dispatchProfile.model.provider,
              previousState: baseProjectState,
              previousHtml: baseProject?.html,
              previousFiles: baseProject?.files,
            },
            (partialCode) => {
              const lineCount = partialCode ? partialCode.split('\n').length : 0;
              setBuildStreamLines(lineCount);
            },
            controller.signal
          );

          resolvedEngine = (baseProject?.engine && isIncremental && !explicitEngineSwitchInPrompt ? baseProject.engine : aiRes.engine) || 'threejs';
          resolvedKind = (baseProject?.creationKind && isIncremental ? baseProject.creationKind : aiRes.creationKind) || 'game';
          let candidateHtml = aiRes.html || (baseProject && isIncremental ? baseProject.html : '');
          if (resolvedEngine === 'threejs' && candidateHtml) {
            candidateHtml = repairGeneratedThreeJsHtml(candidateHtml);
          }

          if (
            (resolvedEngine === 'threejs' ||
              resolvedEngine === 'canvas2d' ||
              resolvedEngine === 'webapp') &&
            !validatePlayableGameHtml(candidateHtml).validHtml
          ) {
            throw new Error('AI returned incomplete web HTML.');
          }

          if (predictedIntent.isFullStack) {
            const filesList = aiRes.files || [];
            const hasSql = filesList.some((f) => f.path.toLowerCase().endsWith('.sql'));
            const hasSrv = filesList.some((f) => /^server\/|^backend\//i.test(f.path));
            const hasChart = /<canvas/i.test(candidateHtml);
            const hasTheme = /data-theme/i.test(candidateHtml);
            if (!hasSql || !hasSrv || !hasChart || !hasTheme) {
              throw new Error('AI returned incomplete full-stack Express + SQLite build.');
            }
          }

          const wantsRename = /\brename\b/i.test(rawPrompt);
          resolvedTitle =
            baseProject?.title && isIncremental && !wantsRename
              ? baseProject.title
              : aiRes.title || 'AI Studio Build';
          resolvedSummary = aiRes.summary || 'Generated complete interactive multi-file build.';
          resolvedSetupGuide = aiRes.setupGuide;
          const modularAi = ensureModularProjectFiles(
            candidateHtml,
            aiRes.files && aiRes.files.length > 0 ? aiRes.files : undefined,
            resolvedEngine,
            resolvedKind,
            resolvedTitle
          );
          resolvedHtml =
            resolvedEngine === 'threejs' && modularAi.html
              ? repairGeneratedThreeJsHtml(modularAi.html)
              : modularAi.html || candidateHtml;
          resolvedFiles =
            modularAi.files.length > 0
              ? modularAi.files
              : [{ path: 'index.html', language: 'html', content: resolvedHtml }];
          resolvedState =
            parseUniversalPrompt(
              rawPrompt,
              resolvedEngine,
              resolvedKind,
              targetDiff,
              baseProjectState
            ) || aiRes.projectState;
          if (aiRes.projectState?.aiDirectedSummary) {
            resolvedState.aiDirectedSummary = aiRes.projectState.aiDirectedSummary;
          }
          resolvedQuality = validateStudioProjectOutput(
            resolvedEngine,
            resolvedHtml,
            resolvedFiles
          );
          resolvedHasCustomCode = true;
        } catch (aiErr) {
          if (
            controller.signal.aborted ||
            (aiErr instanceof Error && aiErr.name === 'AbortError')
          ) {
            if (consumeReceipt) {
              void refundConsumeReceipt(consumeReceipt);
            }
            if (!overrideSpec?.promptText) {
              setPrompt(rawPrompt);
            }
            return;
          }

          if (isIncremental && baseProject?.hasCustomCode) {
            if (consumeReceipt) {
              void refundConsumeReceipt(consumeReceipt);
            }
            if (!overrideSpec?.promptText) {
              setPrompt(rawPrompt);
            }
            setError(
              `Upgrade did not complete — your existing "${baseProject.title}" was kept safe and credits were refunded. Try a shorter, focused upgrade prompt or retry.`
            );
            return;
          }

          const fallbackRes = synthesizeUniversalProject(
            {
              prompt: rawPrompt,
              engine: chosenEngine,
              creationKind: chosenMode,
              difficulty: targetDiff,
              cameraView: overrideSpec?.cam ?? 'Auto',
              speedMode: 'quality',
            },
            baseProjectState
          );
          resolvedEngine = fallbackRes.engine;
          resolvedKind = fallbackRes.creationKind;
          resolvedTitle = baseProject && isIncremental ? baseProject.title : fallbackRes.title;
          resolvedSummary = fallbackRes.summary;
          resolvedSetupGuide = fallbackRes.setupGuide;
          resolvedHtml = fallbackRes.html;
          resolvedFiles = fallbackRes.files;
          resolvedState = fallbackRes.projectState;
          resolvedQuality = fallbackRes.quality;
        }
      }

      const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
      const now = Date.now();
      const isAccountUnlimited = Boolean(getLatestActiveAccountRecord()?.isUnlimited);
      const creditsLabel =
        creditCostTenths === 0
          ? '0 Credits (Blender Free)'
          : isAccountUnlimited
            ? '0 Credits (Unlimited)'
            : `${formatCredits(creditCostTenths)} Credits used`;

      const controlsHint =
        resolvedEngine === 'webapp'
          ? 'Interactive UI controls · Responsive Desktop & Mobile'
          : resolvedEngine === 'canvas2d'
            ? 'Arrow Keys / WASD + On-screen Touch Pad'
            : 'WASD / Arrows + Shift Sprint + Space Jump/Action + Touch Joystick & Orbit Drag';

      const cameraBehaviorNote =
        resolvedEngine === 'webapp'
          ? 'Responsive viewport layout with optional 3D turntable orbit'
          : `Smooth exponential-damped ${resolvedState.cameraView} follow + touch-drag orbit (no jarring snap)`;

      const collisionRuleNote =
        resolvedEngine === 'webapp'
          ? 'Validated form/state transitions with zero layout overflow'
          : 'Terrain ground-snapping + contact shadows + AABB solid obstacle & perimeter bounds (no floating or clipping)';

      const hasFlawComplaint = /\b(basic|broken|repetitive|stiff|clipping|floating|empty|flat|boring|fix|improve)\b/i.test(rawPrompt);

      const highlights: string[] = [
        ...(baseProject && hasFlawComplaint
          ? [`Diagnosis & Upgrade: Refined camera damping, ground-snapped collisions, and world depth inside "${resolvedTitle}"`]
          : []),
        baseProject
          ? `Core Loop (Upgraded): "${resolvedTitle}" (${resolvedState.subArchetype?.replace(/_/g, ' ') || resolvedState.category}) — ${resolvedSummary}`
          : `Core Loop & Objective: ${resolvedSummary}`,
        `Controls: ${controlsHint}`,
        `Camera Behavior: ${cameraBehaviorNote}`,
        `World & Collision Rules: ${collisionRuleNote}`,
        `Visual Atmosphere: ${resolvedState.worldBiome?.replace(/_/g, ' ') || '3D'} world · ${resolvedState.themeMode.replace(/_/g, ' ')} lighting & ${resolvedState.weather} weather, landmarks & HUD`,
        ...(resolvedState.features.length > 0
          ? [`Active FX & Modules: ${resolvedState.features.join(', ')}`]
          : []),
        ...(resolvedState.upgrades.length > 0
          ? [`Applied Upgrades: ${resolvedState.upgrades.slice(-3).join(' · ')}`]
          : []),
      ];

      const blueprintHeader =
        resolvedEngine === 'webapp'
          ? `${baseProject ? 'Upgraded' : 'Built'} "${resolvedTitle}" in ${elapsedSec}s (${dispatchProfile.model.label} · ${creditsLabel})`
          : `Game Blueprint — "${resolvedTitle}" (${baseProject ? 'Upgraded' : 'Built'} in ${elapsedSec}s · ${dispatchProfile.model.label} · ${creditsLabel})`;

      const detailedTurnText = [
        blueprintHeader,
        ...highlights.map((h) => `• ${h}`),
      ].join('\n');

      const userTurn = {
        id: `gt_u_${now}`,
        role: 'user' as const,
        text: rawPrompt,
        createdAt: now,
      };
      const assistantTurn = {
        id: `gt_a_${now + 1}`,
        role: 'assistant' as const,
        text: detailedTurnText,
        createdAt: now + 1,
      };

      const savedId = baseProject
        ? baseProject.id
        : `game_${now}_${Math.random().toString(36).slice(2, 7)}`;

      if (baseProject) {
        const updated: GeneratedGameProject = {
          ...baseProject,
          engine: resolvedEngine,
          creationKind: resolvedKind,
          title: resolvedTitle || baseProject.title,
          summary: resolvedSummary,
          setupGuide: resolvedSetupGuide,
          cameraView: resolvedState.cameraView,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: resolvedHtml,
          files: resolvedFiles,
          projectState: resolvedState,
          quality: resolvedQuality,
          hasCustomCode: resolvedHasCustomCode,
          importedAssets: baseProject.importedAssets,
          turns: [...baseProject.turns, userTurn, assistantTurn],
          updatedAt: now,
        };
        setProjects((prev) => [updated, ...prev.filter((p) => p.id !== baseProject.id)]);
        setActiveProjectId(updated.id);
      } else {
        const created: GeneratedGameProject = {
          id: savedId,
          engine: resolvedEngine,
          creationKind: resolvedKind,
          title: resolvedTitle,
          summary: resolvedSummary,
          setupGuide: resolvedSetupGuide,
          prompt: rawPrompt,
          cameraView: resolvedState.cameraView,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: resolvedHtml,
          files: resolvedFiles,
          projectState: resolvedState,
          quality: resolvedQuality,
          hasCustomCode: resolvedHasCustomCode,
          turns: [userTurn, assistantTurn],
          createdAt: now,
          updatedAt: now,
        };
        setProjects((prev) => [created, ...prev]);
        setActiveProjectId(created.id);
      }

      setLastBuildReport({
        isUpgrade: Boolean(baseProject),
        title: resolvedTitle,
        modelLabel: dispatchProfile.model.label,
        creditsLabel,
        highlights,
        controlsHint,
        summary: resolvedSummary,
      });

      try {
        const fbUser = getFirebaseAuth().currentUser;
        if (fbUser?.emailVerified) {
          void saveCloudHistoryItem(fbUser, {
            id: savedId,
            category: 'game',
            title: resolvedTitle,
            subtitle: `${getEngineSpec(resolvedEngine).shortLabel} · ${formatCreationLabel(resolvedKind)}`,
            prompt: rawPrompt,
            engine: resolvedEngine,
            summary: resolvedSummary,
          });
        }
      } catch {
        // ignore optional cloud sync failure
      }

      setSelectedFileIndex(0);
      setRestartCounter((c) => c + 1);
      setStudioPane('preview');
    } catch (err) {
      if (consumeReceipt) {
        void refundConsumeReceipt(consumeReceipt);
      }
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error ? err.message : 'Unable to compile build. Please try again.'
        );
      }
    } finally {
      if (buildTimerRef.current !== null) {
        window.clearInterval(buildTimerRef.current);
        buildTimerRef.current = null;
      }
      if (buildAbortRef.current === controller) {
        buildAbortRef.current = null;
      }
      setIsBuilding(false);
      setBuildPendingPrompt('');
    }
  };

  // Trigger external launch requests (e.g. from Video Studio -> Blender)
  useEffect(() => {
    if (!launchRequest || launchRequest.nonce === handledLaunchRef.current) return;
    handledLaunchRef.current = launchRequest.nonce;
    handleBuild({
      promptText: launchRequest.prompt,
      eng: launchRequest.engine,
      mode: launchRequest.creationKind,
      startFresh: true,
    });
  }, [launchRequest]);

  const handleLaunchPreset = (preset: GamePresetSpec) => {
    handleBuild({
      promptText: preset.prompt,
      cam: preset.cameraView,
      diff: preset.difficulty,
      eng: preset.engine,
      mode: preset.creationKind,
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
        const projEng = proj.engine || 'threejs';
        const projMode = proj.creationKind || 'game';
        const currentFiles =
          proj.files && proj.files.length > 0
            ? proj.files
            : ensureModularProjectFiles(proj.html || '', [], projEng, projMode, proj.title).files;
        const idx = selectedFileIndex < currentFiles.length ? selectedFileIndex : 0;
        const nextFiles = currentFiles.map((f, i) =>
          i === idx ? { ...f, content: newContent } : f
        );
        const isWebEngine =
          projEng === 'threejs' || projEng === 'canvas2d' || projEng === 'webapp';
        const reassembled = isWebEngine ? assembleModularFilesToHtml(nextFiles) : '';
        const nextHtml = reassembled || proj.html;
        return {
          ...proj,
          html: nextHtml,
          files: nextFiles,
          hasCustomCode: true,
          quality: validateStudioProjectOutput(projEng, nextHtml, nextFiles),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleDownloadZipProject = () => {
    if (!activeProject || projectFiles.length === 0) return;
    const safeSlug =
      activeProject.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'nexora-build';
    const zipBlob = buildProjectZipBlob(projectFiles);
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeSlug}-project.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportToEngine = (engine: 'unity' | 'unreal') => {
    if (!activeProject) return;
    const baseState =
      activeProject.projectState ||
      parseUniversalPrompt(
        activeProject.prompt || activeProject.title,
        engine,
        activeProject.creationKind || 'game',
        activeProject.difficulty || 'Balanced',
        null
      );
    const safeSlug =
      activeProject.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'nexora-build';
    const zipBlob = buildEngineExportZipBlob(engine, baseState, activeProject.title);
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeSlug}-${engine === 'unreal' ? 'ue5-cpp' : 'unity-csharp'}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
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
  const currentEngine = activeProject?.engine || 'threejs';
  const currentMode = activeProject?.creationKind || 'game';
  const supportsWebPreview = Boolean(activeProject);
  const isUpdatingActive =
    Boolean(activeProject) &&
    Boolean(prompt.trim()) &&
    isIncrementalTweakPrompt(prompt, activeProjectState);

  const quickChips =
    activeProject?.projectState?.isFullStack
      ? QUICK_REFINEMENTS_FULLSTACK
      : currentMode === 'webapp'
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
          {activeProject && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-blue-500/20 bg-blue-50/70 px-2.5 py-1 text-[11px] dark:border-cyan-500/20 dark:bg-cyan-500/10">
              <span className="truncate font-medium text-blue-700 dark:text-cyan-300">
                {!prompt.trim() || isUpdatingActive
                  ? `Upgrading: ${activeProject.title} (keeps existing game intact)`
                  : `New build detected — click "New" to start fresh or phrase as an upgrade`}
              </span>
              <button
                type="button"
                onClick={handleNewGameSession}
                className="shrink-0 font-semibold text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline dark:text-slate-300 dark:hover:text-white"
              >
                Start New
              </button>
            </div>
          )}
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
                : 'Describe any ultra-realistic 3D game, GTA open world, or interactive web app in any language...'
            }
            aria-label="Universal game and web app builder prompt"
            className="w-full resize-none bg-transparent px-1 py-0.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            {/* Left Composer Controls: Quick Style Inspiration + AI Model Selector */}
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowStylePopover((s) => !s)}
                aria-label="Add world style or inspiration"
                title="Add quick style"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
              </button>
              <label htmlFor="studio-model-select" className="sr-only">
                Studio AI Model
              </label>
              <select
                id="studio-model-select"
                value={studioModelId}
                onChange={(e) => setStudioModelId(e.target.value)}
                aria-label="Studio AI Model"
                className="h-9 max-w-[165px] sm:max-w-[260px] truncate rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="auto">
                  {isUpdatingActive
                    ? 'Auto · Muranyi Fast (Fast edits)'
                    : 'Auto · Muranyi 3.2 (Balanced)'}
                </option>
                {getStudioModelSpecs().map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    {spec.label} — {spec.tagline}
                  </option>
                ))}
              </select>

              <label htmlFor="studio-engine-select" className="sr-only">
                Target Game Engine
              </label>
              <select
                id="studio-engine-select"
                value={selectedTargetEngine}
                onChange={(e) => setSelectedTargetEngine(e.target.value as 'auto' | GameTargetEngine)}
                aria-label="Target Game Engine"
                className="h-9 max-w-[150px] sm:max-w-[175px] truncate rounded-full border border-indigo-500/35 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-700 focus:border-indigo-500 focus:outline-none dark:border-cyan-500/35 dark:bg-cyan-500/10 dark:text-cyan-300"
              >
                <option value="auto">Engine: Auto</option>
                <option value="threejs">Three.js 3D (Web)</option>
                <option value="unity">Unity Engine (C#)</option>
                <option value="unreal">Unreal Engine 5 (C++)</option>
                <option value="canvas2d">HTML5 2D Canvas</option>
                <option value="webapp">Full Web App</option>
                <option value="blender">Blender 3D (bpy)</option>
              </select>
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

              {isBuilding ? (
                <button
                  type="button"
                  onClick={handleCancelBuild}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-red-600 px-4 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 tabular-nums"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop · {(buildElapsedMs / 1000).toFixed(1)}s</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!prompt.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 px-4 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-45 whitespace-nowrap shrink-0 tabular-nums"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {isUpdatingActive
                      ? isUnlimited
                        ? 'Update Build'
                        : 'Update Build · 5 Cr'
                      : isUnlimited
                        ? 'Build'
                        : 'Build · 5 Cr'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );

  const renderWorkingBanner = () =>
    isBuilding ? (
      <div
        data-testid="ai-working-banner"
        className="w-full rounded-2xl border border-blue-500/35 bg-gradient-to-r from-blue-600/10 via-indigo-600/10 to-cyan-500/10 p-4 shadow-sm dark:border-cyan-500/35"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  AI Studio Working
                </span>
                <span
                  data-testid="ai-working-timer"
                  className="inline-flex items-center gap-1 rounded-md border border-blue-500/30 bg-white/85 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700 tabular-nums dark:bg-slate-900/90 dark:text-cyan-300"
                >
                  <Clock className="h-3 w-3" />
                  Working · {(buildElapsedMs / 1000).toFixed(1)}s
                </span>
                {buildStreamLines > 0 && (
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {buildStreamLines} lines written
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                {getBuildStageLabel(buildElapsedMs, buildStreamLines)}
                {buildPendingPrompt
                  ? ` — "${buildPendingPrompt.slice(0, 52)}${buildPendingPrompt.length > 52 ? '...' : ''}"`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancelBuild}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/20 dark:text-red-300 whitespace-nowrap"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Stop</span>
          </button>
        </div>
      </div>
    ) : null;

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

              {activeProject && (currentEngine === 'threejs' || currentEngine === 'webapp') && (
                <button
                  type="button"
                  onClick={() => {
                    const st =
                      activeProject.projectState ||
                      parseUniversalPrompt(activeProject.prompt || activeProject.title, currentEngine, currentMode, activeProject.difficulty);
                    const queries = deriveAssetQueriesForState(st);
                    setAssetModalSlot(queries[0]?.slot || (currentEngine === 'webapp' ? 'prop' : 'vehicle'));
                    setAssetModalOpen(true);
                  }}
                  aria-label="Choose Sketchfab 3D Models"
                  title="Swap 3D Models (Sketchfab)"
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 p-1.5 sm:px-2 sm:py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                >
                  <Box className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">3D Models</span>
                </button>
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
                    Build ultra-realistic 3D games &amp; web apps
                  </h1>
                  <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
                    Type in any language — English, Hindi, Hinglish, Spanish, or French. No settings needed: camera, lighting, world theme, and gameplay adapt automatically.
                  </p>
                </div>

                {/* Live AI Working Timer Card */}
                {renderWorkingBanner()}

                {/* Iridescent Ringed Hero Composer */}
                {renderComposerCard('hero')}

                {/* Horizontal Quick-Start Suggestion Chips */}
                <div className="w-full space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Quick-start templates
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {isUnlimited ? 'Unlimited Mode' : '5 Credits per generation'}
                    </span>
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

                {/* Built-In Direct AI Engines */}
                <div className="w-full space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Built-In Direct AI Engines
                    </span>
                    {directEngineNotice && (
                      <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        {directEngineNotice}
                      </span>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {freeAppTools.map((tool) => {
                      const isSelected = studioModelId === tool.studioModelId;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectDirectAppEngine(tool)}
                          className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                            isSelected
                              ? 'border-blue-500 bg-blue-500/10 dark:border-cyan-400 dark:bg-cyan-500/10'
                              : 'border-slate-200 bg-white hover:border-blue-500/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#101726] dark:hover:bg-[#141d30]'
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {tool.name}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {tool.tagline}
                            </span>
                          </span>
                          <Sparkles
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected ? 'text-cyan-400' : 'text-blue-500 dark:text-cyan-400'
                            }`}
                          />
                        </button>
                      );
                    })}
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
                        {(activeProject.importedAssets && Object.keys(activeProject.importedAssets).length > 0) && (
                          <p className="mt-1 truncate text-[11px] text-indigo-600 dark:text-cyan-300">
                            Sketchfab 3D ·{' '}
                            {Object.entries(activeProject.importedAssets)
                              .map(([slot, m]) => (m ? `${slot}: ${m.name}` : ''))
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                        {isResolvingAssets && (!activeProject.importedAssets || Object.keys(activeProject.importedAssets).length === 0) && (
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Fetching Sketchfab 3D models...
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
                        {(currentEngine === 'threejs' || currentEngine === 'webapp') && (
                          <button
                            type="button"
                            onClick={() => {
                              const st =
                                activeProject.projectState ||
                                parseUniversalPrompt(activeProject.prompt || activeProject.title, currentEngine, currentMode, activeProject.difficulty);
                              const queries = deriveAssetQueriesForState(st);
                              setAssetModalSlot(queries[0]?.slot || (currentEngine === 'webapp' ? 'prop' : 'vehicle'));
                              setAssetModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                          >
                            <Box className="h-3.5 w-3.5" />
                            <span>Sketchfab 3D</span>
                          </button>
                        )}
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
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Upgrade this {activeEngineSpec.shortLabel} build
                        </p>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {isUnlimited
                            ? 'Unlimited'
                            : currentEngine === 'blender'
                              ? 'Blender · 0 Cr'
                              : '5 Credits per generation'}
                        </span>
                      </div>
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
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Direct AI Engine:
                        </span>
                        {freeAppTools.map((tool) => {
                          const isSelected = studioModelId === tool.studioModelId;
                          return (
                            <button
                              key={tool.id}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => handleSelectDirectAppEngine(tool)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                                isSelected
                                  ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:border-cyan-400 dark:text-cyan-300'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-500/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Sparkles className="h-3 w-3 text-blue-500 dark:text-cyan-400" />
                              <span>{tool.shortLabel}</span>
                            </button>
                          );
                        })}
                        {directEngineNotice && (
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            {directEngineNotice}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {renderWorkingBanner()}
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
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#05080f]">
          {lastBuildReport && activeProject && (
            <div className="shrink-0 border-b border-cyan-500/25 bg-[#0C1322] px-4 py-2.5 text-xs text-slate-200">
              <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-semibold text-cyan-300">
                      {lastBuildReport.isUpgrade ? 'Upgrade Applied' : 'Build Complete'}: {lastBuildReport.title}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {lastBuildReport.modelLabel} · {lastBuildReport.creditsLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {lastBuildReport.summary}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Controls: {lastBuildReport.controlsHint}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStudioPane('builder')}
                    className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                  >
                    Upgrade Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastBuildReport(null)}
                    aria-label="Dismiss build summary"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="relative min-h-0 flex-1 overflow-auto">
            {activeProject ? (
              deviceMode === 'mobile' && !isFullscreen ? (
                <div className="flex h-full w-full items-center justify-center bg-slate-200 p-4 dark:bg-[#080C14]">
                  <div className="h-[min(800px,100%)] w-[390px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-slate-800 bg-[#09111f] shadow-2xl">
                    <iframe
                      ref={previewIframeRef}
                      key={`${activeProject.id}-mobile-${restartCounter}-${activeProject.updatedAt}`}
                      title={`${activeProject.title} Mobile Preview`}
                      srcDoc={safePreviewHtml}
                      onLoad={() => pushGlbsToIframe(activeProject.id)}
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
                  onLoad={() => pushGlbsToIframe(activeProject.id)}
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
        </div>
      )}

      {studioPane === 'code' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0B101B]">
          {/* Code Toolbar Header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0D1321] px-4 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 text-[11px] font-mono text-cyan-300">
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{projectFiles.length} files</span>
              </span>
              {activeFile && (
                <span className="truncate font-mono text-xs font-semibold text-slate-200">
                  {activeFile.path}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden sm:inline text-[11px] font-mono text-slate-400 tabular-nums">
                {(activeFile?.content || activeProject?.html || '').split('\n').length} lines · Live Editable
              </span>
              {activeProject && activeProject.creationKind !== 'webapp' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleExportToEngine('unity')}
                    aria-label="Export to Unity C# ZIP"
                    title="Export complete Unity 6 / URP C# project package"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unity (.zip)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportToEngine('unreal')}
                    aria-label="Export to Unreal Engine 5 ZIP"
                    title="Export complete Unreal Engine 5.4+ C++ & Python project package"
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-500/25 dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/30 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>UE5 (.zip)</span>
                  </button>
                </>
              )}
              {projectFiles.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadZipProject}
                  aria-label="Download project ZIP"
                  title="Download complete multi-folder ZIP project"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>Download .zip</span>
                </button>
              )}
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
                    <span>Copy File</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Mobile File Strip */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-[#0A0F1A] px-3 py-1.5 md:hidden">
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

          {/* Desktop Folder Explorer + Source Code Editor */}
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <aside
              aria-label="Project folder explorer"
              className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-800 bg-[#090D17] overflow-y-auto p-2.5 space-y-1.5"
            >
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Project Explorer
              </div>
              {folderGroups.map((group) => {
                const isRoot = group.folder === '/';
                const isCollapsed = Boolean(collapsedFolders[group.folder]);
                return (
                  <div key={group.folder} className="space-y-0.5">
                    {!isRoot && (
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedFolders((prev) => ({
                            ...prev,
                            [group.folder]: !prev[group.folder],
                          }))
                        }
                        className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-xs font-mono font-semibold text-slate-300 hover:bg-slate-800/60"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        )}
                        <Folder className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">{group.folder}/</span>
                      </button>
                    )}
                    {!isCollapsed && (
                      <div className={isRoot ? 'space-y-0.5' : 'ml-3 space-y-0.5 border-l border-slate-800 pl-2'}>
                        {group.items.map(({ file, index, fileName }) => {
                          const selected = index === selectedFileIndex;
                          const extLabel = (fileName.split('.').pop() || file.language || 'txt')
                            .toUpperCase()
                            .slice(0, 4);
                          return (
                            <button
                              key={file.path}
                              type="button"
                              onClick={() => setSelectedFileIndex(index)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-mono transition-colors ${
                                selected
                                  ? 'bg-blue-600/90 text-white'
                                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{fileName}</span>
                              </span>
                              <span
                                className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold ${
                                  selected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {extLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </aside>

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
        </div>
      )}

      {activeProject && (
        <FreeAssetLibraryModal
          open={assetModalOpen}
          onClose={() => setAssetModalOpen(false)}
          contextLabel={activeProject.title}
          targetSlot={assetModalSlot}
          onTargetSlotChange={setAssetModalSlot}
          initialQuery={
            deriveAssetQueriesForState(
              activeProject.projectState ||
                parseUniversalPrompt(
                  activeProject.prompt || activeProject.title,
                  currentEngine,
                  currentMode,
                  activeProject.difficulty
                )
            ).find((q) => q.slot === assetModalSlot)?.queries?.[0]
          }
          onImportGlb={(buffer, item, targetSlot) => {
            const slot: StudioAssetSlotKey = targetSlot || assetModalSlot || 'vehicle';
            const meta: ImportedSketchfabAsset = {
              id: item.id,
              source: item.source,
              name: item.name,
              author: item.author,
              license: item.license,
              thumbnailUrl: item.thumbnailUrl,
              viewerUrl: item.viewerUrl,
              downloadUrl: item.downloadUrl,
              vertexCount: item.vertexCount,
              faceCount: item.faceCount || 0,
              downloadable: true,
              isFree: true,
              tags: item.tags || [],
            };
            const projId = activeProject.id;
            if (!resolvedProjectSlotsRef.current[projId]) resolvedProjectSlotsRef.current[projId] = {};
            resolvedProjectSlotsRef.current[projId][slot] = { buffer, meta };
            setProjects((prev) =>
              prev.map((p) =>
                p.id === projId
                  ? { ...p, importedAssets: { ...(p.importedAssets || {}), [slot]: meta } }
                  : p
              )
            );
            previewIframeRef.current?.contentWindow?.postMessage(
              { type: 'NEXORA_INJECT_GLB_SLOT', slot, buffer, meta },
              '*'
            );
            if (studioPane === 'code') {
              setStudioPane('preview');
            }
          }}
        />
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
