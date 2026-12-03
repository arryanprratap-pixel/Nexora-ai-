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
  Zap,
} from 'lucide-react';
import { streamThreeJsGame } from '../utils/apiClient';
import {
  GAME_ENGINE_CATALOG,
  GAME_STUDIO_PRESETS,
  getEngineSpec,
  injectPreviewSafetyWrapper,
  validatePlayableGameHtml,
  validateStudioProjectOutput,
} from '../utils/nexoraLogic';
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

const CAMERA_VIEWS: GameCameraView[] = [
  'Third-Person',
  'Chase Cam',
  'First-Person',
  'Isometric 3D',
];

const DIFFICULTIES: GameDifficulty[] = ['Relaxed', 'Balanced', 'Hardcore'];

const QUICK_REFINEMENTS_GAME = [
  'Add rain reflections and volumetric mist',
  'Add AI rivals and combo multiplier',
  'Upgrade sculpted 3D detail and boost trail',
  'Add dynamic camera shake and impact audio',
];

const QUICK_REFINEMENTS_VIDEO = [
  'Add dramatic orbit camera pan and depth fog',
  'Add dynamic weather particles and lens bloom',
  'Refine character keyframes and lighting mood',
  'Extend sequence with second camera cut',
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
        const engine: GameTargetEngine =
          item.engine === 'unity' || item.engine === 'roblox' || item.engine === 'blender'
            ? item.engine
            : 'threejs';
        if (engine === 'threejs') {
          if (typeof item.html !== 'string') return false;
          const trimmed = item.html.trim();
          if (trimmed.length < 150) return false;
          return validatePlayableGameHtml(trimmed).validHtml;
        }
        return Array.isArray(item.files) && item.files.length > 0;
      })
      .map((item) => {
        const engine: GameTargetEngine =
          item.engine === 'unity' || item.engine === 'roblox' || item.engine === 'blender'
            ? item.engine
            : 'threejs';
        return {
          ...item,
          engine,
          creationKind: item.creationKind === 'video3d' ? 'video3d' : 'game',
          title: typeof item.title === 'string' && item.title.trim() ? item.title : '3D Project Build',
          files: Array.isArray(item.files) ? item.files : [],
          turns: Array.isArray(item.turns)
            ? item.turns.filter(
                (t) => t && typeof t.id === 'string' && typeof t.text === 'string'
              )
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
}) => {
  const [projects, setProjects] = useState<GeneratedGameProject[]>(loadSavedGames);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => initialProjectId || loadSavedGames()[0]?.id || ''
  );

  const [prompt, setPrompt] = useState('');
  const [targetEngine, setTargetEngine] = useState<GameTargetEngine>(() => {
    const first = loadSavedGames().find((p) => p.id === (initialProjectId || '')) || loadSavedGames()[0];
    return first?.engine || 'threejs';
  });
  const [creationKind, setCreationKind] = useState<StudioCreationMode>(() => {
    const first = loadSavedGames().find((p) => p.id === (initialProjectId || '')) || loadSavedGames()[0];
    return first?.creationKind || 'game';
  });
  const [cameraView, setCameraView] = useState<GameCameraView>('Third-Person');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('Balanced');
  const [speedMode, setSpeedMode] = useState<GameSpeedMode>('fast');

  // Single-pane workspace: no split screen; Preview & Code open strictly when chosen
  const [studioPane, setStudioPane] = useState<StudioPane>('builder');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [restartCounter, setRestartCounter] = useState(0);

  const [isBuilding, setIsBuilding] = useState(false);
  const [streamingCode, setStreamingCode] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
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
      setCameraView(found.cameraView);
      setDifficulty(found.difficulty);
      setSelectedFileIndex(0);
      setShowSavedDrawer(false);
      setStudioPane('builder');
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

  const safePreviewHtml = useMemo(
    () =>
      activeProject && (activeProject.engine || 'threejs') === 'threejs'
        ? injectPreviewSafetyWrapper(activeProject.html)
        : '',
    [activeProject]
  );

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
    if (!isBuilding) return;
    const start = Date.now();
    setElapsedMs(0);
    const id = setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 200);
    return () => clearInterval(id);
  }, [isBuilding]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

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

    const chosenEngine = overrideSpec?.eng ?? targetEngine;
    const chosenMode = overrideSpec?.mode ?? creationKind;
    const targetCam = overrideSpec?.cam ?? cameraView;
    const targetDiff = overrideSpec?.diff ?? difficulty;
    const isFresh =
      overrideSpec?.startFresh ||
      !activeProject ||
      (activeProject.engine || 'threejs') !== chosenEngine ||
      (activeProject.creationKind || 'game') !== chosenMode;
    const baseProject = isFresh ? null : activeProject;

    setError(null);
    setIsBuilding(true);
    setStreamingCode('');
    setShowSavedDrawer(false);
    setPrompt('');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await streamThreeJsGame(
        {
          prompt: rawPrompt,
          engine: chosenEngine,
          creationKind: chosenMode,
          cameraView: targetCam,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          speedMode,
          previousHtml: chosenEngine === 'threejs' ? baseProject?.html : undefined,
          previousFiles: chosenEngine !== 'threejs' ? baseProject?.files : undefined,
        },
        (partialCode) => {
          setStreamingCode(partialCode);
        },
        controller.signal
      );

      const finalEngine = response.engine || chosenEngine;
      const finalMode = response.creationKind || chosenMode;
      const cleanHtml = (response.html || '').trim();
      const generatedFiles =
        response.files && response.files.length > 0
          ? response.files
          : cleanHtml
            ? [{ path: 'index.html', language: 'html', content: cleanHtml }]
            : [];

      const quality = validateStudioProjectOutput(finalEngine, cleanHtml, generatedFiles);
      if (finalEngine === 'threejs' && (!quality.validHtml || cleanHtml.length < 150)) {
        throw new Error('Generated Three.js HTML was incomplete. Please try building again.');
      }
      if (finalEngine !== 'threejs' && generatedFiles.length === 0) {
        throw new Error('Generated project scripts were empty. Please try building again.');
      }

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
          engine: finalEngine,
          creationKind: finalMode,
          title: response.title || baseProject.title,
          summary: response.summary,
          setupGuide: response.setupGuide || baseProject.setupGuide,
          cameraView: targetCam,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: cleanHtml,
          files: generatedFiles,
          quality,
          turns: [...baseProject.turns, userTurn, assistantTurn],
          updatedAt: now,
        };
        setProjects((prev) => [updated, ...prev.filter((p) => p.id !== baseProject.id)]);
        setActiveProjectId(updated.id);
      } else {
        const created: GeneratedGameProject = {
          id: `game_${now}_${Math.random().toString(36).slice(2, 7)}`,
          engine: finalEngine,
          creationKind: finalMode,
          title: response.title || 'NEXORA 3D Project',
          summary: response.summary,
          setupGuide: response.setupGuide,
          prompt: rawPrompt,
          cameraView: targetCam,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: cleanHtml,
          files: generatedFiles,
          quality,
          turns: [userTurn, assistantTurn],
          createdAt: now,
          updatedAt: now,
        };
        setProjects((prev) => [created, ...prev]);
        setActiveProjectId(created.id);
      }

      setSelectedFileIndex(0);
      setRestartCounter((c) => c + 1);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to compile 3D project. Please try again.'
        );
      }
    } finally {
      setIsBuilding(false);
      setStreamingCode('');
      abortRef.current = null;
    }
  };

  // Trigger external launch requests (e.g. from Video Studio -> Blender / Unity / Roblox)
  useEffect(() => {
    if (!launchRequest || launchRequest.nonce === handledLaunchRef.current) return;
    handledLaunchRef.current = launchRequest.nonce;
    setTargetEngine(launchRequest.engine);
    setCreationKind(launchRequest.creationKind);
    setStudioPane('builder');
    handleBuild({
      promptText: launchRequest.prompt,
      eng: launchRequest.engine,
      mode: launchRequest.creationKind,
      startFresh: true,
    });
  }, [launchRequest]);

  const handleLaunchPreset = (preset: GamePresetSpec) => {
    setCameraView(preset.cameraView);
    setDifficulty(preset.difficulty);
    handleBuild({
      promptText: preset.prompt,
      cam: preset.cameraView,
      diff: preset.difficulty,
      eng: targetEngine,
      mode: creationKind,
      startFresh: true,
    });
  };

  const handleNewGameSession = () => {
    abortRef.current?.abort();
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
    const codeText =
      isBuilding && streamingCode
        ? streamingCode
        : activeFile?.content || activeProject?.html;
    if (!codeText) return;
    await navigator.clipboard.writeText(codeText);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleDownloadProject = () => {
    if (!activeProject) return;
    const safeSlug =
      activeProject.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'nexora-3d-project';

    const projEngine = activeProject.engine || 'threejs';
    if (projEngine === 'threejs' && activeProject.html) {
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

    // For multi-file Unity / Roblox / Blender projects, download current active file or combined bundle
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

  const streamedLineCount = streamingCode ? streamingCode.split('\n').length : 0;
  const elapsedSecText = `${(elapsedMs / 1000).toFixed(1)}s`;
  const hasCodeOrProject = Boolean(activeProject || (isBuilding && streamingCode));
  const currentEngine = activeProject?.engine || targetEngine;
  const currentMode = activeProject?.creationKind || creationKind;
  const supportsWebPreview = currentEngine === 'threejs';
  const quickChips =
    creationKind === 'video3d' ? QUICK_REFINEMENTS_VIDEO : QUICK_REFINEMENTS_GAME;

  return (
    <div
      className={
        isFullscreen && (studioPane === 'preview' || studioPane === 'code')
          ? 'fixed inset-0 z-50 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#080C14]'
          : 'flex h-full w-full min-w-0 flex-col overflow-hidden bg-slate-50 dark:bg-[#090D16]'
      }
    >
      {/* Single-Pane Studio Top Bar (No Split Screen) */}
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
            {activeProject ? activeProject.title : 'AI 3D Game & Scene Studio'}
          </span>
        </div>

        {/* Center Single-Pane View Switcher: Builder | Preview | Code */}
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
                aria-label="Saved 3D projects"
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
                aria-label="New Game"
                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 sm:px-2.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                  activeProject
                    ? 'border-indigo-500/60 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-cyan-500/50 dark:bg-cyan-500/15 dark:text-cyan-300 dark:hover:bg-cyan-500/25'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="sm:hidden">New</span>
                <span className="hidden sm:inline">New Game</span>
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
                  aria-label="Restart game preview"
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
                  aria-label="Copy source code"
                  title="Copy code"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              {activeProject && (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadProject}
                    aria-label="Download project script"
                    title={`Download .${activeEngineSpec.fileExt}`}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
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
          {/* Spec Selector Strip (Multi-Engine + Game / 3D Video + Auto-Matched Lighting) */}
          <div className="border-b border-slate-200/80 bg-white/70 px-4 py-2.5 dark:border-slate-800/80 dark:bg-[#0D1321]/70 sm:px-6">
            <div className="mx-auto grid max-w-4xl grid-cols-2 gap-2 sm:grid-cols-5">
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
                  onChange={(e) => setCreationKind(e.target.value as StudioCreationMode)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="game">3D Game</option>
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
                  onChange={(e) => setTargetEngine(e.target.value as GameTargetEngine)}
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
                  htmlFor="game-camera"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Camera
                </label>
                <select
                  id="game-camera"
                  value={cameraView}
                  onChange={(e) => setCameraView(e.target.value as GameCameraView)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  {CAMERA_VIEWS.map((cam) => (
                    <option key={cam} value={cam}>
                      {cam}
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
              <div className="col-span-2 sm:col-span-1">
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
                  <option value="fast">Fast Turbo</option>
                  <option value="quality">Pro Detail</option>
                </select>
              </div>
            </div>
          </div>

          {/* Scrollable Builder Conversation / Templates / Saved Drawer */}
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            <div className="mx-auto max-w-3xl space-y-4">
              {showSavedDrawer ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Saved 3D Builds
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
                        No saved 3D builds yet. Pick a template or describe your own below.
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
                                setCameraView(proj.cameraView);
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
                                {projSpec.shortLabel} · {proj.creationKind === 'video3d' ? '3D Video' : '3D Game'} · {proj.quality.lineCount} lines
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
                      {creationKind === 'video3d'
                        ? `Create 3D Videos in ${getEngineSpec(targetEngine).shortLabel}`
                        : `Build Ultra-Realistic 3D Games in ${getEngineSpec(targetEngine).shortLabel}`}
                    </h1>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
                      Generate sculpted 3D games or cinematic 3D animations for Three.js Web, Unity C#, Roblox Studio Luau, or Blender Python — then publish live to GitHub Pages.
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
                          {getEngineSpec(targetEngine).shortLabel} · {preset.cameraView} · Auto Lighting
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

                  {/* Project Ready Action Card (Optional Preview / Code / Publish to GitHub on Demand) */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                          {activeProject.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {activeEngineSpec.shortLabel} · {currentMode === 'video3d' ? '3D Video' : '3D Game'} · {projectFiles.length} {projectFiles.length === 1 ? 'file' : 'files'} · {activeProject.quality.lineCount} lines
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStudioPane('preview')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{supportsWebPreview ? 'Open Preview' : 'Engine Guide'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudioPane('code')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Code2 className="h-3.5 w-3.5" />
                          <span>View Code</span>
                        </button>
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
                          <span>New Game</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Iterative Chips */}
                  {!isBuilding && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        Iterate on this {activeEngineSpec.shortLabel} build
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

              {/* Live Streaming Build Status */}
              {isBuilding && (
                <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4 dark:border-cyan-500/30 dark:bg-cyan-500/10">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-600 dark:text-cyan-400" />
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {streamedLineCount > 0
                          ? `Streaming ${getEngineSpec(targetEngine).shortLabel} · ${streamedLineCount} lines`
                          : `Generating ${getEngineSpec(targetEngine).shortLabel} ${creationKind === 'video3d' ? '3D Video' : 'Game'}...`}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {elapsedSecText}
                      </span>
                      {streamedLineCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setStudioPane('code')}
                          className="text-xs font-medium text-indigo-600 hover:underline dark:text-cyan-400"
                        >
                          Watch Code
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => abortRef.current?.abort()}
                        className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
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
                      ? `Describe updates to this ${activeEngineSpec.shortLabel} project...`
                      : creationKind === 'video3d'
                        ? `Describe your 3D video/cutscene for ${getEngineSpec(targetEngine).shortLabel}...`
                        : `Describe your 3D game for ${getEngineSpec(targetEngine).shortLabel}...`
                  }
                  aria-label="3D studio builder prompt"
                  className="min-h-[48px] w-full resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {activeProject
                        ? `Editing ${activeEngineSpec.shortLabel} build`
                        : `${getEngineSpec(targetEngine).label} · ${creationKind === 'video3d' ? '3D Video' : '3D Game'}`}
                    </span>
                    {activeProject && (
                      <button
                        type="button"
                        onClick={handleNewGameSession}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500/20 whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Make New Game</span>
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
                          {activeProject
                            ? 'Update Build'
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
            supportsWebPreview ? (
              deviceMode === 'mobile' && !isFullscreen ? (
                <div className="flex h-full w-full items-center justify-center bg-slate-200 p-4 dark:bg-[#080C14]">
                  <div className="h-[min(800px,100%)] w-[390px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-slate-800 bg-[#09111f] shadow-2xl">
                    <iframe
                      key={`${activeProject.id}-mobile-${restartCounter}`}
                      title={`${activeProject.title} Mobile Preview`}
                      srcDoc={safePreviewHtml}
                      sandbox="allow-scripts allow-pointer-lock"
                      allow="fullscreen; gamepad"
                      className="h-full w-full border-0 bg-[#09111f]"
                    />
                  </div>
                </div>
              ) : (
                <iframe
                  key={`${activeProject.id}-desktop-${restartCounter}`}
                  title={activeProject.title}
                  srcDoc={safePreviewHtml}
                  sandbox="allow-scripts allow-pointer-lock"
                  allow="fullscreen; gamepad"
                  className="h-full w-full border-0 bg-[#09111f]"
                />
              )
            ) : (
              /* Native Desktop Engine Blueprint & Run Guide for Unity / Roblox / Blender */
              <div className="mx-auto max-w-3xl space-y-5 p-6 text-slate-200">
                <div className="border-b border-slate-800 pb-4">
                  <p className="text-xs font-medium text-cyan-400">
                    {activeEngineSpec.label} · {currentMode === 'video3d' ? '3D Video / Animation' : '3D Game'}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    {activeProject.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-400">
                    {activeProject.summary}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#0D1321] p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    How to Run in {activeEngineSpec.shortLabel}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-200">
                    {activeProject.setupGuide ||
                      `Import the generated ${activeEngineSpec.language} files below into ${activeEngineSpec.label}, attach/place them in your scene, and press Play/Run Script.`}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Generated Project Files ({projectFiles.length})
                  </h3>
                  <div className="divide-y divide-slate-800 overflow-hidden rounded-xl border border-slate-800 bg-[#0D1321]">
                    {projectFiles.map((file, idx) => (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => {
                          setSelectedFileIndex(idx);
                          setStudioPane('code');
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs hover:bg-slate-800/60"
                      >
                        <span className="flex items-center gap-2 font-mono text-slate-100 truncate">
                          <FileCode2 className="h-4 w-4 text-cyan-400 shrink-0" />
                          <span className="truncate">{file.path}</span>
                        </span>
                        <span className="text-slate-400 tabular-nums shrink-0">
                          {file.content.split('\n').length} lines · Inspect
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStudioPane('code')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Inspect All Scripts</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadProject}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Active Script</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Publish Showcase & Code on GitHub Pages</span>
                  </button>
                </div>
              </div>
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
          {!isBuilding && projectFiles.length > 1 && (
            <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-800 bg-[#0D1321] px-4 py-2">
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
          )}

          <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
            {isBuilding && streamingCode ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                  <Zap className="h-3.5 w-3.5" />
                  <span>
                    Streaming live ({streamedLineCount} lines · {elapsedSecText})
                  </span>
                </div>
                <pre className="w-max min-w-full font-mono text-xs leading-relaxed text-slate-200">
                  <code>{streamingCode}</code>
                </pre>
              </div>
            ) : activeFile?.content ? (
              <pre className="w-max min-w-full font-mono text-xs leading-relaxed text-slate-200">
                <code>{activeFile.content}</code>
              </pre>
            ) : activeProject?.html ? (
              <pre className="w-max min-w-full font-mono text-xs leading-relaxed text-slate-200">
                <code>{activeProject.html}</code>
              </pre>
            ) : (
              <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">
                No source code generated yet. Build a 3D game or video in the Builder tab first.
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
