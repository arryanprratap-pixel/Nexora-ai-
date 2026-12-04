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
  Minimize2,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { buildEngineWebPreviewHtml } from '../utils/enginePreviewBuilder';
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
          if (trimmed.length < 120) return false;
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
  const [speedMode, setSpeedMode] = useState<GameSpeedMode>('fast');

  const [studioPane, setStudioPane] = useState<StudioPane>('builder');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [restartCounter, setRestartCounter] = useState(0);

  const [isBuilding, setIsBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const handledLaunchRef = useRef<number>(0);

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
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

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
    const isIncremental =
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
    const targetDiff = overrideSpec?.diff ?? difficulty;

    setError(null);
    setIsBuilding(true);
    setShowSavedDrawer(false);
    setPrompt('');

    try {
      const response = synthesizeUniversalProject(
        {
          prompt: rawPrompt,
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
      }

      setSelectedFileIndex(0);
      setRestartCounter((c) => c + 1);
      setStudioPane('preview');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to compile build. Please try again.'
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
        // Ignore fallback copy restrictions in sandboxed environments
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

  const quickChips =
    currentMode === 'webapp'
      ? QUICK_REFINEMENTS_APP
      : currentMode === 'video3d'
        ? QUICK_REFINEMENTS_VIDEO
        : currentMode === 'game2d'
          ? QUICK_REFINEMENTS_2D
          : QUICK_REFINEMENTS_GAME;

  return (
    <div
      className={
        isFullscreen && (studioPane === 'preview' || studioPane === 'code')
          ? 'fixed inset-0 z-50 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#080C14]'
          : 'flex h-full w-full min-w-0 flex-col overflow-hidden bg-slate-50 dark:bg-[#090D16]'
      }
    >
      {/* Single-Pane Studio Top Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:px-5 dark:border-slate-800/80 dark:bg-[#0D1321]">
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
          <Gamepad2 className="h-4 w-4 shrink-0 text-indigo-600 dark:text-cyan-400" />
          <span className="truncate font-display text-xs font-semibold text-slate-900 dark:text-white sm:text-sm">
            {activeProject ? activeProject.title : 'AI Game & App Builder'}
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
            <Sparkles className="h-3.5 w-3.5" />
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
            <Eye className="h-3.5 w-3.5" />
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
            <Code2 className="h-3.5 w-3.5" />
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
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-1 sm:px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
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
                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  showSavedDrawer
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Saved ({projects.length})</span>
                <span className="sm:hidden">{projects.length}</span>
              </button>
              <button
                type="button"
                onClick={handleNewGameSession}
                aria-label="New Build"
                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 sm:px-2.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                  activeProject
                    ? 'border-indigo-500/60 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-cyan-500/50 dark:bg-cyan-500/15 dark:text-cyan-300 dark:hover:bg-cyan-500/25'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="sm:hidden">New</span>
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
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    copiedCode
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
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
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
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
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Spec Selector Strip */}
          <div className="border-b border-slate-200/80 bg-white/70 px-4 py-2.5 dark:border-slate-800/80 dark:bg-[#0D1321]/70 sm:px-6">
            <div className="mx-auto grid max-w-4xl grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <label
                  htmlFor="game-mode"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Creation
                </label>
                <select
                  id="game-mode"
                  value={creationKind}
                  onChange={(e) => handleModeChange(e.target.value as StudioCreationMode)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="game">3D Game</option>
                  <option value="game2d">2D Game</option>
                  <option value="webapp">Functional Web App</option>
                  <option value="video3d">3D Video / Cutscene</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="game-engine"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Engine
                </label>
                <select
                  id="game-engine"
                  value={targetEngine}
                  onChange={(e) => handleEngineChange(e.target.value as GameTargetEngine)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  {GAME_ENGINE_CATALOG.map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="game-difficulty"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Tuning
                </label>
                <select
                  id="game-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as GameDifficulty)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  {DIFFICULTIES.map((diff) => (
                    <option key={diff} value={diff}>
                      {diff}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="game-speed"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Build Speed
                </label>
                <select
                  id="game-speed"
                  value={speedMode}
                  onChange={(e) => setSpeedMode(e.target.value as GameSpeedMode)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="fast">Instant Local (Free)</option>
                  <option value="quality">Pro Detail (Free)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Scrollable Builder Area */}
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            <div className="mx-auto max-w-3xl space-y-4">
              {showSavedDrawer ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Saved Builds
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowSavedDrawer(false)}
                      className="text-xs font-medium text-indigo-600 hover:underline dark:text-cyan-400"
                    >
                      Close
                    </button>
                  </div>
                  {projects.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-800">
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No saved builds yet. Pick a preset or describe any game or app below.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {projects.map((proj) => {
                        const isCurrent = proj.id === activeProject?.id;
                        const projSpec = getEngineSpec(proj.engine);
                        return (
                          <div
                            key={proj.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-3.5 transition-colors ${
                              isCurrent
                                ? 'border-indigo-500 bg-indigo-50/70 dark:border-cyan-500/60 dark:bg-cyan-500/10'
                                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-[#101726] dark:hover:bg-[#141d30]'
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
                              className="min-w-0 flex-1 text-left"
                            >
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {proj.title}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                {projSpec.shortLabel} · {formatCreationLabel(proj.creationKind || 'game')} · {proj.quality.lineCount} lines
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(proj.id)}
                              aria-label={`Delete ${proj.title}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-500 shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : !activeProject ? (
                <div className="space-y-5 pt-2">
                  <div className="text-center">
                    <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                      {creationKind === 'webapp'
                        ? 'Build Functional Web Apps — 100% Free & Local'
                        : creationKind === 'game2d'
                          ? 'Build 60fps HTML5 2D Games Instantly'
                          : creationKind === 'video3d'
                            ? `Create 3D Videos in ${getEngineSpec(targetEngine).shortLabel}`
                            : `Build Playable 3D Games & Apps (${getEngineSpec(targetEngine).shortLabel})`}
                    </h1>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
                      Zero credits required. Synthesize complete single-file 3D games, 2D arcade games, interactive calculators/beat makers/dashboards, or Blender Python scripts with instant live preview.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {GAME_STUDIO_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isBuilding}
                        onClick={() => handleLaunchPreset(preset)}
                        className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-indigo-500/60 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-[#101726] dark:hover:border-cyan-500/50 dark:hover:bg-[#141d30]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                            {preset.title}
                          </span>
                          <span className="text-xs font-medium text-indigo-600 dark:text-cyan-400 whitespace-nowrap">
                            {preset.genre}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {getEngineSpec(preset.engine || targetEngine).shortLabel} · Zero-Credit Instant Build
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {activeProject.turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        turn.role === 'user'
                          ? 'ml-8 bg-gradient-to-br from-indigo-600 to-blue-600 text-white'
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
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStudioPane('preview')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 whitespace-nowrap"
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
                        <button
                          type="button"
                          onClick={handleNewGameSession}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500/20 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>New Build</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Iterative Chips */}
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
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-500/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-500/40 dark:hover:bg-slate-800"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>

          {/* Prompt Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleBuild();
            }}
            className="border-t border-slate-200 bg-white/95 px-4 py-3 dark:border-slate-800/80 dark:bg-[#0D1321]/95 sm:px-6"
          >
            <div className="mx-auto max-w-3xl">
              {error && (
                <div className="mb-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-600 dark:text-red-300">
                  {error}
                </div>
              )}
              <div className="rounded-2xl border border-slate-300 bg-slate-50 p-2.5 focus-within:border-indigo-500 dark:border-slate-700/80 dark:bg-[#131B2E]">
                <textarea
                  rows={2}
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
                      ? `Type a new game/app (e.g. "3D supercar racing", "Workout tracker") OR an update ("Add rain", "Dark mode")...`
                      : creationKind === 'webapp'
                        ? 'Describe any web app (e.g. "Scientific calculator", "Beat maker", "Pomodoro timer", "Markdown notes", "Workout log")...'
                        : creationKind === 'game2d'
                          ? 'Describe any 2D Canvas game (snake, flappy bird, brick breaker, space shooter, platformer)...'
                          : creationKind === 'video3d'
                            ? `Describe your 3D video/cutscene for ${getEngineSpec(targetEngine).shortLabel}...`
                            : `Describe any 3D game or app (racing, FPS shooter, soccer, zombie survival, calculator, piano)...`
                  }
                  aria-label="Universal game and web app builder prompt"
                  className="min-h-[48px] w-full resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {activeProject && (!prompt.trim() || isIncrementalTweakPrompt(prompt, activeProject.projectState))
                        ? `Updating ${activeEngineSpec.shortLabel} build · Zero credits`
                        : `${getEngineSpec(targetEngine).label} · ${formatCreationLabel(creationKind)} · Free`}
                    </span>
                    {activeProject && (
                      <button
                        type="button"
                        onClick={handleNewGameSession}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500/20 whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3 w-3" />
                        <span>New Build</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={!prompt.trim() || isBuilding}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {isBuilding ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Building...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {activeProject && (!prompt.trim() || isIncrementalTweakPrompt(prompt, activeProject.projectState))
                            ? 'Update Build'
                            : prompt.trim()
                              ? 'Generate Build'
                              : creationKind === 'webapp'
                                ? 'Build Web App'
                                : creationKind === 'game2d'
                                  ? 'Build 2D Game'
                                  : creationKind === 'video3d'
                                    ? 'Build 3D Video'
                                    : 'Build 3D Game'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {studioPane === 'preview' && (
        <div className="relative min-h-0 flex-1 overflow-auto bg-[#05080f]">
          {activeProject ? (
            deviceMode === 'mobile' && !isFullscreen ? (
              <div className="flex h-full w-full items-center justify-center bg-slate-200 p-4 dark:bg-[#080C14]">
                <div className="h-[min(800px,100%)] w-[390px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-slate-800 bg-[#09111f] shadow-2xl">
                  <iframe
                    key={`${activeProject.id}-mobile-${restartCounter}-${activeProject.updatedAt}`}
                    title={`${activeProject.title} Mobile Preview`}
                    srcDoc={safePreviewHtml}
                    sandbox="allow-scripts allow-pointer-lock allow-forms"
                    allow="fullscreen; gamepad"
                    className="h-full w-full border-0 bg-[#09111f]"
                  />
                </div>
              </div>
            ) : (
              <iframe
                key={`${activeProject.id}-desktop-${restartCounter}-${activeProject.updatedAt}`}
                title={activeProject.title}
                srcDoc={safePreviewHtml}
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
                className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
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
                        ? 'bg-indigo-600 text-white'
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
