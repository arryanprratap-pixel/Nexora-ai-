import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FolderOpen,
  Gamepad2,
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
  GAME_STUDIO_PRESETS,
  injectPreviewSafetyWrapper,
  validatePlayableGameHtml,
} from '../utils/nexoraLogic';
import type {
  GameCameraView,
  GameDifficulty,
  GamePresetSpec,
  GameSpeedMode,
  GeneratedGameProject,
} from '../types/nexora';

const GAMES_STORAGE_KEY = 'nexora_games_v1';

const CAMERA_VIEWS: GameCameraView[] = [
  'Third-Person',
  'Chase Cam',
  'First-Person',
  'Isometric 3D',
];

const DIFFICULTIES: GameDifficulty[] = ['Relaxed', 'Balanced', 'Hardcore'];

const QUICK_REFINEMENTS = [
  'Add rain reflections and volumetric mist',
  'Add AI rivals and combo multiplier',
  'Upgrade sculpted 3D detail and boost trail',
  'Add dynamic camera shake and impact audio',
];

function loadSavedGames(): GeneratedGameProject[] {
  try {
    const raw = localStorage.getItem(GAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is GeneratedGameProject => {
        if (!item || typeof item !== 'object' || typeof item.html !== 'string') return false;
        const trimmed = item.html.trim();
        if (trimmed.length < 150) return false;
        return validatePlayableGameHtml(trimmed).validHtml;
      })
      .map((item) => ({
        ...item,
        title: typeof item.title === 'string' && item.title.trim() ? item.title : '3D Game Build',
        turns: Array.isArray(item.turns)
          ? item.turns.filter(
              (t) => t && typeof t.id === 'string' && typeof t.text === 'string'
            )
          : [],
        quality:
          item.quality && typeof item.quality.lineCount === 'number'
            ? item.quality
            : validatePlayableGameHtml(item.html),
      }));
  } catch {
    return [];
  }
}

type StudioPane = 'builder' | 'preview' | 'code';

export const GameStudioView: React.FC = () => {
  const [projects, setProjects] = useState<GeneratedGameProject[]>(loadSavedGames);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadSavedGames()[0]?.id || ''
  );

  const [prompt, setPrompt] = useState('');
  const [cameraView, setCameraView] = useState<GameCameraView>('Third-Person');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('Balanced');
  const [speedMode, setSpeedMode] = useState<GameSpeedMode>('fast');

  // Single-pane workspace: no split screen; Preview & Code open strictly when chosen
  const [studioPane, setStudioPane] = useState<StudioPane>('builder');
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [restartCounter, setRestartCounter] = useState(0);

  const [isBuilding, setIsBuilding] = useState(false);
  const [streamingCode, setStreamingCode] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const safePreviewHtml = useMemo(
    () => (activeProject ? injectPreviewSafetyWrapper(activeProject.html) : ''),
    [activeProject]
  );

  useEffect(() => {
    try {
      localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(projects.slice(0, 10)));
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
    startFresh?: boolean;
  }) => {
    const rawPrompt = (overrideSpec?.promptText ?? prompt).trim();
    if (!rawPrompt || isBuilding) return;

    const targetCam = overrideSpec?.cam ?? cameraView;
    const targetDiff = overrideSpec?.diff ?? difficulty;
    const isFresh = overrideSpec?.startFresh || !activeProject;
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
          cameraView: targetCam,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          speedMode,
          previousHtml: baseProject?.html,
        },
        (partialCode) => {
          setStreamingCode(partialCode);
        },
        controller.signal
      );

      const cleanHtml = (response.html || '').trim();
      const quality = validatePlayableGameHtml(cleanHtml);
      if (!quality.validHtml || cleanHtml.length < 150) {
        throw new Error('Generated game HTML was incomplete. Please try building again.');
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
          title: response.title || baseProject.title,
          summary: response.summary,
          cameraView: targetCam,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: cleanHtml,
          quality,
          turns: [...baseProject.turns, userTurn, assistantTurn],
          updatedAt: now,
        };
        setProjects((prev) => [updated, ...prev.filter((p) => p.id !== baseProject.id)]);
        setActiveProjectId(updated.id);
      } else {
        const created: GeneratedGameProject = {
          id: `game_${now}_${Math.random().toString(36).slice(2, 7)}`,
          title: response.title || '3D Arena Game',
          summary: response.summary,
          prompt: rawPrompt,
          cameraView: targetCam,
          atmosphere: 'Auto',
          difficulty: targetDiff,
          html: cleanHtml,
          quality,
          turns: [userTurn, assistantTurn],
          createdAt: now,
          updatedAt: now,
        };
        setProjects((prev) => [created, ...prev]);
        setActiveProjectId(created.id);
      }

      setRestartCounter((c) => c + 1);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to compile 3D game. Please try again.'
        );
      }
    } finally {
      setIsBuilding(false);
      setStreamingCode('');
      abortRef.current = null;
    }
  };

  const handleLaunchPreset = (preset: GamePresetSpec) => {
    setCameraView(preset.cameraView);
    setDifficulty(preset.difficulty);
    handleBuild({
      promptText: preset.prompt,
      cam: preset.cameraView,
      diff: preset.difficulty,
      startFresh: true,
    });
  };

  const handleNewGameSession = () => {
    abortRef.current?.abort();
    setActiveProjectId('');
    setPrompt('');
    setError(null);
    setShowSavedDrawer(false);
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
    const codeText = isBuilding && streamingCode ? streamingCode : activeProject?.html;
    if (!codeText) return;
    await navigator.clipboard.writeText(codeText);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleDownloadHtml = () => {
    if (!activeProject?.html) return;
    const safeSlug =
      activeProject.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'nexora-3d-game';
    const blob = new Blob([activeProject.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeSlug}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const streamedLineCount = streamingCode ? streamingCode.split('\n').length : 0;
  const elapsedSecText = `${(elapsedMs / 1000).toFixed(1)}s`;
  const hasCodeOrProject = Boolean(activeProject || (isBuilding && streamingCode));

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
            {activeProject ? activeProject.title : 'AI 3D Game Studio'}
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
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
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
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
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
        <div className="flex items-center gap-1.5 shrink-0">
          {studioPane === 'builder' ? (
            <>
              <button
                type="button"
                onClick={() => setShowSavedDrawer((s) => !s)}
                aria-label="Saved 3D games"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeProject
                    ? 'border-indigo-500/60 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-cyan-500/50 dark:bg-cyan-500/15 dark:text-cyan-300 dark:hover:bg-cyan-500/25'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Game</span>
              </button>
            </>
          ) : (
            <>
              {studioPane === 'preview' && (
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

              {activeProject && studioPane === 'preview' && (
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
                  aria-label="Copy HTML code"
                  title="Copy HTML"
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
                    onClick={handleDownloadHtml}
                    aria-label="Download standalone HTML game"
                    title="Download .html"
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
          {/* Spec Selector Strip (Auto-Matched Lighting — No Manual Lighting Selector) */}
          <div className="border-b border-slate-200/80 bg-white/70 px-4 py-2.5 dark:border-slate-800/80 dark:bg-[#0D1321]/70 sm:px-6">
            <div className="mx-auto grid max-w-3xl grid-cols-3 gap-2">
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
                  <option value="fast">Fast Turbo (5–12s)</option>
                  <option value="quality">Pro Detail (Deep)</option>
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
                      Saved 3D Games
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
                        No saved 3D games yet. Pick a template or describe your own game below.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {projects.map((proj) => {
                        const isCurrent = proj.id === activeProject?.id;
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
                                setCameraView(proj.cameraView);
                                setDifficulty(proj.difficulty);
                                setShowSavedDrawer(false);
                                setRestartCounter((c) => c + 1);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {proj.title}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                {proj.cameraView} · {proj.quality.lineCount} lines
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
                      Build Ultra-Realistic 3D Games
                    </h1>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
                      Describe any sculpted PBR 3D game below or launch a template. Lighting and atmosphere adapt automatically to your world.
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
                          {preset.cameraView} · Auto-Matched Lighting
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

                  {/* Game Ready Action Card (Optional Preview / Code on Demand) */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                          {activeProject.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {activeProject.quality.lineCount} lines ·{' '}
                          {[
                            activeProject.quality.usesThreeJs ? 'Three.js 3D' : null,
                            activeProject.quality.hasTouchControls ? 'Touch + Keys' : 'Keyboard',
                            activeProject.quality.hasCollisionLogic ? 'AABB Physics' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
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
                          <span>View Code</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadHtml}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>.html</span>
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
                        Iterate on this game
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_REFINEMENTS.map((chip) => (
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
                          ? `Streaming 3D Game · ${streamedLineCount} lines`
                          : 'Generating 3D Game...'}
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
                      ? 'Describe updates to this 3D game (e.g. Add boss enemy, turbo boost, rain)...'
                      : 'Describe your 3D game (e.g. Alpine rally car drift with checkpoints)...'
                  }
                  aria-label="3D game builder prompt"
                  className="min-h-[48px] w-full resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {activeProject
                        ? 'Editing active game'
                        : 'Ultra-Realistic PBR Three.js Builder'}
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
                        <span>{activeProject ? 'Update Game' : 'Build 3D Game'}</span>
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
        <div className="relative min-h-0 flex-1 overflow-hidden bg-[#05080f]">
          {activeProject ? (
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
            <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-slate-300">
              <p className="text-sm font-medium">No game built yet.</p>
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
        <div className="min-h-0 flex-1 overflow-auto bg-[#0B101B] p-4 sm:p-6">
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
          ) : activeProject?.html ? (
            <pre className="w-max min-w-full font-mono text-xs leading-relaxed text-slate-200">
              <code>{activeProject.html}</code>
            </pre>
          ) : (
            <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">
              No HTML source available yet. Build a 3D game in the Builder tab first.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
