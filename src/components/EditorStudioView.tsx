import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  Globe,
  Image as ImageIcon,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { generateVectorArtwork } from '../utils/apiClient';
import { loadAllHistoryStores, saveImageToHistory, saveVideoToHistory } from '../utils/creationHistory';
import { extractDirectTypedCode } from '../utils/directCodeRunner';
import { buildEngineWebPreviewHtml } from '../utils/enginePreviewBuilder';
import { renderPhotoRemixCanvas } from '../utils/imageRemixRenderer';
import {
  applySceneEditPatch,
  buildCssFilterString,
  DEFAULT_IMAGE_EDIT_ADJUSTMENTS,
  deleteVideoScene,
  duplicateVideoScene,
  formatDurationMMSS,
  injectPreviewSafetyWrapper,
  PHOTO_EDIT_PRESETS,
  reorderVideoScene,
  sanitizePhotoRemixRecipe,
} from '../utils/nexoraLogic';
import { PublishGithubModal } from './PublishGithubModal';
import { CapCutEditorWorkspace } from './CapCutEditorWorkspace';
import type {
  EditorLaunchPayload,
  EditorMode,
  GameTargetEngine,
  ImageEditAdjustments,
  VideoBiome,
  VideoCameraShot,
  VideoMood,
  VideoScene,
  VideoStoryboard,
  VideoWeatherType,
} from '../types/nexora';

interface EditorStudioViewProps {
  launchPayload?: EditorLaunchPayload | null;
  onApplyVideoStoryboard?: (board: VideoStoryboard) => void;
}

const BIOME_OPTIONS: VideoBiome[] = [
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
];

const MOOD_OPTIONS: VideoMood[] = [
  'daylight',
  'golden_hour',
  'night_neon',
  'stormy',
  'cozy',
  'dramatic',
];

const WEATHER_OPTIONS: VideoWeatherType[] = [
  'clear',
  'rain',
  'snow',
  'embers',
  'wind',
];

const SHOT_OPTIONS: VideoCameraShot[] = [
  'establish-orbit',
  'tracking',
  'dolly-in',
  'low-angle',
  'aerial',
  'orbit',
  'first-person',
  'handheld',
  'zoom-sweep',
];

function createSampleStudioCanvasUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const sky = ctx.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, '#0F172A');
  sky.addColorStop(0.52, '#1D4ED8');
  sky.addColorStop(1, '#F59E0B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 600);

  // Glowing horizon sun
  const sunGrad = ctx.createRadialGradient(480, 320, 12, 480, 320, 150);
  sunGrad.addColorStop(0, '#FEF3C7');
  sunGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.7)');
  sunGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(480, 320, 150, 0, Math.PI * 2);
  ctx.fill();

  // Mountain ridges
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(0, 460);
  ctx.lineTo(180, 310);
  ctx.lineTo(350, 410);
  ctx.lineTo(540, 270);
  ctx.lineTo(740, 390);
  ctx.lineTo(960, 290);
  ctx.lineTo(960, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();

  // Lake reflection band
  const lake = ctx.createLinearGradient(0, 440, 0, 600);
  lake.addColorStop(0, '#0284C7');
  lake.addColorStop(1, '#090D16');
  ctx.fillStyle = lake;
  ctx.fillRect(0, 440, 960, 160);

  return canvas.toDataURL('image/png');
}

function createEditableSampleStoryboard(): VideoStoryboard {
  const scenes: VideoScene[] = [
    {
      id: 'edit_sc_1',
      title: 'Chapter 1: Neon Departure',
      narration: 'Beneath towering city skylines, our racer accelerates into the golden-hour avenue.',
      subtitle: 'Our racer accelerates down the city avenue.',
      keyPoints: ['Downtown establishing shot', 'Hero vehicle launches forward'],
      durationSeconds: 15,
      biome: 'city',
      mood: 'golden_hour',
      weather: 'clear',
      cameraShot: 'establish-orbit',
      cameraMotion: 'orbit',
      transition: 'crossfade',
      background: { topColor: '#1D4ED8', bottomColor: '#FDBA74', accentColor: '#F59E0B', atmosphere: 'minimal' },
      actors: [
        {
          id: 'hero_car',
          role: 'car',
          color: '#EF4444',
          accentColor: '#38BDF8',
          action: 'drive',
          expression: 'focused',
          startPos: [-8, 1],
          endPos: [8, 1],
          scale: 1.05,
        },
      ],
      props: [
        { kind: 'building', x: -8, z: -7, scale: 1.4, color: '#334155' },
        { kind: 'building', x: 0, z: -8, scale: 1.7, color: '#1E293B' },
        { kind: 'streetlamp', x: -4, z: -3.5, scale: 1.0, color: '#FDE047' },
        { kind: 'streetlamp', x: 5, z: -3.5, scale: 1.0, color: '#FDE047' },
      ],
      elements: [],
    },
    {
      id: 'edit_sc_2',
      title: 'Chapter 2: Mountain Pass Finale',
      narration: 'Climbing past snow-dusted peaks, an aerial drone captures the triumphant finish.',
      subtitle: 'Aerial drone captures the mountain summit finish.',
      keyPoints: ['Snowy mountain ridge', 'Aerial tracking finale'],
      durationSeconds: 15,
      biome: 'mountain',
      mood: 'daylight',
      weather: 'snow',
      cameraShot: 'aerial',
      cameraMotion: 'zoom-in',
      transition: 'crossfade',
      background: { topColor: '#38BDF8', bottomColor: '#E0F2FE', accentColor: '#22D3EE', atmosphere: 'minimal' },
      actors: [
        {
          id: 'hero_car',
          role: 'car',
          color: '#EF4444',
          accentColor: '#38BDF8',
          action: 'drive',
          expression: 'excited',
          startPos: [-7, 0],
          endPos: [7, 0],
          scale: 1.05,
        },
        {
          id: 'sky_drone',
          role: 'drone',
          color: '#38BDF8',
          accentColor: '#F59E0B',
          action: 'fly',
          expression: 'neutral',
          startPos: [6, -2],
          endPos: [-6, -2],
          scale: 0.95,
        },
      ],
      props: [
        { kind: 'mountain', x: -8, z: -12, scale: 1.8, color: '#475569' },
        { kind: 'mountain', x: 8, z: -12, scale: 2.0, color: '#64748B' },
        { kind: 'pine', x: -5, z: -4, scale: 1.2, color: '#15803D' },
        { kind: 'pine', x: 6, z: -4, scale: 1.1, color: '#166534' },
      ],
      elements: [],
    },
  ];
  return {
    id: `vid_edit_${Date.now()}`,
    title: 'Horizon Velocity Cut',
    videoType: '3d_animation',
    style: 'Cinematic 3D',
    aspectRatio: '16:9',
    totalDurationSeconds: 30,
    createdAt: Date.now(),
    scenes,
  };
}

export const EditorStudioView: React.FC<EditorStudioViewProps> = ({
  launchPayload,
  onApplyVideoStoryboard,
}) => {
  const [mode, setMode] = useState<EditorMode>('nle');

  // Photo Editor State
  const [photoTitle, setPhotoTitle] = useState('Studio Canvas Edit');
  const [sourcePhotoUrl, setSourcePhotoUrl] = useState<string>('');
  const [adj, setAdj] = useState<ImageEditAdjustments>(DEFAULT_IMAGE_EDIT_ADJUSTMENTS);
  const [aiRemixPrompt, setAiRemixPrompt] = useState('');
  const [isAiEditing, setIsAiEditing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoCanvasRef = useRef<HTMLCanvasElement>(null);
  const photoFileInputRef = useRef<HTMLInputElement>(null);

  // Video Storyboard Editor State
  const savedVideos = useMemo(() => {
    void mode;
    return loadAllHistoryStores().videos ?? [];
  }, [mode]);
  const [storyboard, setStoryboard] = useState<VideoStoryboard>(() => {
    const existing = loadAllHistoryStores().videos?.[0];
    return existing || createEditableSampleStoryboard();
  });
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    () => (loadAllHistoryStores().videos?.[0]?.scenes[0]?.id) || 'edit_sc_1'
  );
  const [videoSavedToast, setVideoSavedToast] = useState(false);

  // Code Editor State
  const savedGames = useMemo(() => {
    void mode;
    return loadAllHistoryStores().games ?? [];
  }, [mode]);
  const [codeTitle, setCodeTitle] = useState('Interactive 3D Page');
  const [codeEngine, setCodeEngine] = useState<GameTargetEngine>('threejs');
  const [codeSource, setCodeSource] = useState<string>(() => {
    const first = loadAllHistoryStores().games?.[0];
    if (first?.html) return first.html;
    if (first?.files?.[0]?.content) return first.files[0].content;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>NEXORA Custom Scene</title>
  <style>
    body { margin: 0; overflow: hidden; background: #090d16; color: #f8fafc; font-family: system-ui, sans-serif; }
    .hud { position: fixed; top: 16px; left: 16px; background: rgba(9,13,22,0.8); padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.12); z-index: 20; }
  </style>
</head>
<body>
  <div class="hud"><strong>NEXORA Studio</strong> · Edit source code & click Live Preview</div>
  <script type="module">
    import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 200);
    camera.position.set(0, 1.1, 4.8);
    camera.lookAt(0, 0, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(innerWidth, innerHeight);
    document.body.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.1));
    const dir = new THREE.DirectionalLight(0xffffff, 1.6);
    dir.position.set(4, 7, 5);
    scene.add(dir);
    const knot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.1, 0.34, 96, 18),
      new THREE.MeshPhysicalMaterial({ color: '#38bdf8', roughness: 0.2, metalness: 0.6, clearcoat: 0.8 })
    );
    scene.add(knot);
    const clock = new THREE.Clock();
    function tick() {
      const dt = Math.min(clock.getDelta(), 0.05);
      knot.rotation.y += dt * 0.9;
      knot.rotation.x += dt * 0.45;
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    }
    tick();
  </script>
</body>
</html>`;
  });
  const [codePreviewOpen, setCodePreviewOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);

  const handledLaunchNonceRef = useRef<number>(0);

  // Receive cross-tool launches cleanly
  useEffect(() => {
    if (!launchPayload || launchPayload.nonce === handledLaunchNonceRef.current) return;
    handledLaunchNonceRef.current = launchPayload.nonce;
    setMode(launchPayload.mode);

    if (launchPayload.mode === 'photo' && launchPayload.imageUrl) {
      setSourcePhotoUrl(launchPayload.imageUrl);
      setPhotoTitle(launchPayload.title || 'Photo Edit');
      setAdj(DEFAULT_IMAGE_EDIT_ADJUSTMENTS);
    } else if (launchPayload.mode === 'video' && launchPayload.storyboard) {
      setStoryboard(launchPayload.storyboard);
      setSelectedSceneId(launchPayload.storyboard.scenes[0]?.id || '');
    } else if (launchPayload.mode === 'code' && launchPayload.code !== undefined) {
      setCodeTitle(launchPayload.title || 'Edited Project');
      setCodeEngine(launchPayload.engine || 'threejs');
      setCodeSource(launchPayload.code);
      setCodePreviewOpen(false);
    }
  }, [launchPayload]);

  // Render live Canvas2D compositor whenever photo or adjustments change
  useEffect(() => {
    if (mode !== 'photo' || !sourcePhotoUrl || !photoCanvasRef.current) return;
    const canvas = photoCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const rotatedQuarterTurns = ((Math.round(adj.rotateDeg / 90) % 4) + 4) % 4;
      const swapAxes = rotatedQuarterTurns % 2 === 1;
      const baseW = img.naturalWidth || img.width || 960;
      const baseH = img.naturalHeight || img.height || 600;
      const maxDim = 1080;
      const scale = Math.min(1, maxDim / Math.max(baseW, baseH));
      const drawW = Math.max(2, Math.round(baseW * scale));
      const drawH = Math.max(2, Math.round(baseH * scale));

      canvas.width = swapAxes ? drawH : drawW;
      canvas.height = swapAxes ? drawW : drawH;

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.filter = buildCssFilterString(adj);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotatedQuarterTurns * Math.PI) / 2);
      ctx.scale(adj.flipH ? -1 : 1, adj.flipV ? -1 : 1);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      if (adj.vignette > 0) {
        const rad = Math.hypot(canvas.width, canvas.height) * 0.56;
        const grad = ctx.createRadialGradient(
          canvas.width / 2,
          canvas.height / 2,
          rad * 0.35,
          canvas.width / 2,
          canvas.height / 2,
          rad
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const cap = adj.caption.trim();
      if (cap) {
        const fontSize = Math.max(18, Math.round(canvas.height * 0.044));
        ctx.save();
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const barH = fontSize * 1.9;
        const barY = adj.captionPosition === 'top' ? 0 : canvas.height - barH;
        ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
        ctx.fillRect(0, barY, canvas.width, barH);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(cap.slice(0, 64), canvas.width / 2, barY + barH / 2);
        ctx.restore();
      }
    };
    img.src = sourcePhotoUrl;
  }, [mode, sourcePhotoUrl, adj]);

  const handleLoadPhotoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose a PNG, JPG, or WebP image file.');
      return;
    }
    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setSourcePhotoUrl(String(reader.result || ''));
      setPhotoTitle(file.name.replace(/\.[^.]+$/, '') || 'Uploaded Photo');
      setAdj(DEFAULT_IMAGE_EDIT_ADJUSTMENTS);
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadEditedPng = () => {
    const canvas = photoCanvasRef.current;
    if (!canvas || !sourcePhotoUrl) return;
    const dataUrl = canvas.toDataURL('image/png');
    saveImageToHistory({
      id: `img_edit_${Date.now()}`,
      prompt: `Edited image: ${photoTitle}`,
      style: 'Photo Editor',
      aspectRatio: '16:9',
      title: `${photoTitle} (Edited)`,
      svgMarkup: '',
      imageUrl: dataUrl,
      palette: [],
      artDirectionNotes: 'Edited in NEXORA AI Editing Studio',
      createdAt: Date.now(),
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${photoTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'edited-photo'}.png`;
    a.click();
  };

  const handleAiPhotoRemix = async () => {
    if (!aiRemixPrompt.trim() || !photoCanvasRef.current || !sourcePhotoUrl || isAiEditing) return;
    setIsAiEditing(true);
    setPhotoError(null);
    try {
      const currentPng = photoCanvasRef.current.toDataURL('image/png');
      const base64 = currentPng.split(',')[1] || '';
      const res = await generateVectorArtwork({
        prompt: aiRemixPrompt.trim(),
        style: 'Cinematic Grade',
        aspectRatio: '16:9',
        mode: 'remix',
        referenceImages: [{ name: 'canvas-edit.png', mimeType: 'image/png', dataBase64: base64 }],
      });
      const recipe = sanitizePhotoRemixRecipe(
        (res.remixRecipe as unknown as Record<string, unknown>) || {},
        aiRemixPrompt,
        'Cinematic Grade'
      );
      const remixed = await renderPhotoRemixCanvas({
        referenceDataUrls: [currentPng],
        aspectRatio: '16:9',
        recipe,
        prompt: aiRemixPrompt,
        style: 'Cinematic Grade',
      });
      setSourcePhotoUrl(remixed);
      setAdj(DEFAULT_IMAGE_EDIT_ADJUSTMENTS);
      setAiRemixPrompt('');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'AI edit failed.');
    } finally {
      setIsAiEditing(false);
    }
  };

  const activeScene = useMemo(
    () => storyboard.scenes.find((s) => s.id === selectedSceneId) || storyboard.scenes[0],
    [storyboard.scenes, selectedSceneId]
  );

  const handleMoveScene = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= storyboard.scenes.length) return;
    const reordered = reorderVideoScene(storyboard.scenes, index, nextIdx);
    setStoryboard((prev) => ({
      ...prev,
      scenes: reordered,
    }));
  };

  const handleAddBlankScene = () => {
    const prevLast = storyboard.scenes[storyboard.scenes.length - 1];
    const newId = `scene_cut_${Date.now()}`;
    const newScene: VideoScene = {
      ...(prevLast || createEditableSampleStoryboard().scenes[0]),
      id: newId,
      title: `Chapter ${storyboard.scenes.length + 1}: New Scene`,
      narration: 'Our hero continues the journey through an atmospheric new horizon.',
      subtitle: 'Continuing the adventure into a new scene.',
      durationSeconds: 12,
    };
    setStoryboard((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      totalDurationSeconds: prev.totalDurationSeconds + 12,
    }));
    setSelectedSceneId(newId);
  };

  const handleSaveAndPreviewStoryboard = () => {
    saveVideoToHistory(storyboard);
    setVideoSavedToast(true);
    setTimeout(() => setVideoSavedToast(false), 1800);
    onApplyVideoStoryboard?.(storyboard);
  };

  const safeCodePreviewHtml = useMemo(() => {
    const direct = extractDirectTypedCode(codeSource, codeEngine);
    if (direct.detected && direct.html) {
      return injectPreviewSafetyWrapper(direct.html);
    }
    const trimmed = codeSource.trim();
    if (codeEngine === 'threejs' || trimmed.startsWith('<')) {
      return injectPreviewSafetyWrapper(codeSource);
    }
    const simHtml = buildEngineWebPreviewHtml({
      engine: codeEngine,
      title: codeTitle,
      files: [
        {
          path: codeEngine === 'blender' ? 'main.py' : codeEngine === 'roblox' ? 'main.luau' : 'Main.cs',
          language: codeEngine === 'blender' ? 'python' : codeEngine === 'roblox' ? 'lua' : 'csharp',
          content: codeSource,
        },
      ],
    });
    return injectPreviewSafetyWrapper(simHtml);
  }, [codeSource, codeEngine, codeTitle]);

  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-slate-50 dark:bg-[#090D16]">
      {/* Studio Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800/80 dark:bg-[#0D1321] sm:px-6">
        <div
          role="tablist"
          aria-label="AI Editing Studio modes"
          className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'nle'}
            onClick={() => setMode('nle')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'nle'
                ? 'bg-cyan-500 text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span>CapCut / VN Studio</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'photo'}
            onClick={() => setMode('photo')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'photo'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Photo Editor</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'video'}
            onClick={() => setMode('video')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'video'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span>Storyboard Cut</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'code'}
            onClick={() => setMode('code')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'code'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Code Editor</span>
          </button>
        </div>

        <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
          Multi-Track Video, AI Captions, Audio Mixing & Photo Grading
        </span>
      </div>

      {/* ==================== 0. CAPCUT / VN MULTI-TRACK STUDIO ==================== */}
      {mode === 'nle' && <CapCutEditorWorkspace />}

      {/* ==================== 1. PHOTO EDITOR ==================== */}
      {mode === 'photo' && (
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={photoFileInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Upload photo to edit"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleLoadPhotoFile(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => photoFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourcePhotoUrl(createSampleStudioCanvasUrl());
                      setPhotoTitle('Sunset Horizon Sample');
                      setAdj(DEFAULT_IMAGE_EDIT_ADJUSTMENTS);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
                    <span>Load Sample Canvas</span>
                  </button>
                </div>

                {sourcePhotoUrl && (
                  <button
                    type="button"
                    onClick={handleDownloadEditedPng}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export PNG</span>
                  </button>
                )}
              </div>

              <div className="flex min-h-[220px] items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[#090D16] p-3 sm:min-h-[380px] sm:p-4 dark:border-slate-800">
                {sourcePhotoUrl ? (
                  <canvas
                    ref={photoCanvasRef}
                    data-testid="photo-editor-canvas"
                    className="max-h-[480px] max-w-full rounded-xl object-contain"
                  />
                ) : (
                  <div className="max-w-sm text-center">
                    <SlidersHorizontal className="mx-auto h-10 w-10 text-slate-500" />
                    <h2 className="mt-3 font-display text-base font-semibold text-white">
                      Upload a photo or load sample canvas
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Adjust exposure, contrast, color filters, rotation, vignette blur, and text overlays in real time.
                    </p>
                  </div>
                )}
              </div>

              {sourcePhotoUrl && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#101726]">
                  <input
                    type="text"
                    value={aiRemixPrompt}
                    onChange={(e) => setAiRemixPrompt(e.target.value)}
                    placeholder="Optional AI Edit prompt (e.g., Golden sunset bloom or Neon night rain glow)..."
                    aria-label="AI image edit instruction"
                    className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={!aiRemixPrompt.trim() || isAiEditing}
                    onClick={handleAiPhotoRemix}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-45 whitespace-nowrap"
                  >
                    {isAiEditing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    <span>AI Relight</span>
                  </button>
                </div>
              )}

              {photoError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                  {photoError}
                </div>
              )}
            </div>

            {/* Sliders & Presets */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Filter Presets & Adjustments
                </h2>
                <button
                  type="button"
                  onClick={() => setAdj(DEFAULT_IMAGE_EDIT_ADJUSTMENTS)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-cyan-400"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {PHOTO_EDIT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setAdj((prev) => ({
                        ...prev,
                        ...preset.patch,
                      }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-500/50 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Transform toolbar */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAdj((p) => ({ ...p, rotateDeg: (p.rotateDeg + 90) % 360 }))}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Rotate 90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdj((p) => ({ ...p, flipH: !p.flipH }))}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    adj.flipH
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  <span>Flip H</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdj((p) => ({ ...p, flipV: !p.flipV }))}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    adj.flipV
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  <FlipVertical2 className="h-3.5 w-3.5" />
                  <span>Flip V</span>
                </button>
              </div>

              {/* Numeric Sliders */}
              <div className="space-y-3">
                {(
                  [
                    { key: 'brightness', label: 'Brightness', min: 50, max: 180, unit: '%' },
                    { key: 'contrast', label: 'Contrast', min: 50, max: 180, unit: '%' },
                    { key: 'saturate', label: 'Saturation', min: 0, max: 220, unit: '%' },
                    { key: 'hueRotate', label: 'Color Hue Shift', min: -180, max: 180, unit: '°' },
                    { key: 'sepia', label: 'Warm Sepia', min: 0, max: 100, unit: '%' },
                    { key: 'blur', label: 'Soft Blur', min: 0, max: 12, unit: 'px' },
                    { key: 'vignette', label: 'Cinema Vignette', min: 0, max: 85, unit: '%' },
                  ] as const
                ).map((slider) => (
                  <div key={slider.key}>
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor={`edit-${slider.key}`} className="font-medium text-slate-700 dark:text-slate-300">
                        {slider.label}
                      </label>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {adj[slider.key]}
                        {slider.unit}
                      </span>
                    </div>
                    <input
                      id={`edit-${slider.key}`}
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      value={adj[slider.key]}
                      onChange={(e) =>
                        setAdj((p) => ({ ...p, [slider.key]: Number(e.target.value) }))
                      }
                      className="mt-1 h-1.5 w-full accent-indigo-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              {/* Caption Overlay */}
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <label htmlFor="edit-caption" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Text Overlay Banner
                </label>
                <div className="flex gap-2">
                  <input
                    id="edit-caption"
                    type="text"
                    value={adj.caption}
                    onChange={(e) => setAdj((p) => ({ ...p, caption: e.target.value }))}
                    placeholder="Optional caption text..."
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <select
                    aria-label="Caption position"
                    value={adj.captionPosition}
                    onChange={(e) =>
                      setAdj((p) => ({ ...p, captionPosition: e.target.value as 'top' | 'bottom' }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="bottom">Bottom</option>
                    <option value="top">Top</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. VIDEO STORYBOARD EDITOR ==================== */}
      {mode === 'video' && (
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={storyboard.title}
                  onChange={(e) =>
                    setStoryboard((prev) => ({ ...prev, title: e.target.value }))
                  }
                  aria-label="Storyboard project title"
                  className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
                {savedVideos.length > 0 && (
                  <select
                    aria-label="Load saved video into editor"
                    value={storyboard.id}
                    onChange={(e) => {
                      const found = savedVideos.find((v) => v.id === e.target.value);
                      if (found) {
                        setStoryboard(found);
                        setSelectedSceneId(found.scenes[0]?.id || '');
                      }
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {!savedVideos.some((v) => v.id === storyboard.id) && (
                      <option value={storyboard.id}>{storyboard.title} (Active)</option>
                    )}
                    {savedVideos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title} ({v.scenes.length} scenes)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {storyboard.scenes.length} scenes · {formatDurationMMSS(storyboard.totalDurationSeconds)}
                </span>
                <button
                  type="button"
                  onClick={handleAddBlankScene}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Scene</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndPreviewStoryboard}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
                >
                  {videoSavedToast ? <Check className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                  <span>{videoSavedToast ? 'Saved!' : 'Apply & Preview Video'}</span>
                </button>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Scene Timeline Stack */}
              <div className="space-y-2.5 lg:col-span-5">
                {storyboard.scenes.map((sc, idx) => {
                  const selected = sc.id === activeScene?.id;
                  return (
                    <div
                      key={sc.id}
                      className={`rounded-xl border p-3 transition-colors ${
                        selected
                          ? 'border-indigo-500 bg-indigo-500/10'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#101726]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSceneId(sc.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {idx + 1}. {sc.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {sc.biome.replace('_', ' ')} · {sc.cameraShot} · {sc.durationSeconds}s
                          </p>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveScene(idx, -1)}
                            aria-label={`Move ${sc.title} up`}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-30 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === storyboard.scenes.length - 1}
                            onClick={() => handleMoveScene(idx, 1)}
                            aria-label={`Move ${sc.title} down`}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-30 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setStoryboard((prev) => duplicateVideoScene(prev, sc.id))}
                            aria-label={`Duplicate ${sc.title}`}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={storyboard.scenes.length <= 1}
                            onClick={() => {
                              const nextBoard = deleteVideoScene(storyboard, sc.id);
                              setStoryboard(nextBoard);
                              if (sc.id === activeScene?.id) {
                                setSelectedSceneId(nextBoard.scenes[0]?.id || '');
                              }
                            }}
                            aria-label={`Delete ${sc.title}`}
                            className="rounded-md p-1 text-slate-400 hover:bg-red-500/10 hover:text-red-500 disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Scene Inspector */}
              {activeScene && (
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-7">
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Inspect & Edit Scene
                  </h2>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="scene-title-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Chapter Title
                      </label>
                      <input
                        id="scene-title-input"
                        type="text"
                        value={activeScene.title}
                        onChange={(e) =>
                          setStoryboard((prev) =>
                            applySceneEditPatch(prev, activeScene.id, { title: e.target.value })
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="scene-dur-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Duration (sec)
                      </label>
                      <input
                        id="scene-dur-input"
                        type="number"
                        min={3}
                        max={120}
                        value={activeScene.durationSeconds}
                        onChange={(e) =>
                          setStoryboard((prev) =>
                            applySceneEditPatch(prev, activeScene.id, {
                              durationSeconds: Number(e.target.value) || 5,
                            })
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 tabular-nums dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="scene-narration-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Voiceover Narration
                    </label>
                    <textarea
                      id="scene-narration-input"
                      rows={3}
                      value={activeScene.narration}
                      onChange={(e) =>
                        setStoryboard((prev) =>
                          applySceneEditPatch(prev, activeScene.id, { narration: e.target.value })
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="scene-subtitle-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      On-Screen Subtitle
                    </label>
                    <input
                      id="scene-subtitle-input"
                      type="text"
                      value={activeScene.subtitle}
                      onChange={(e) =>
                        setStoryboard((prev) =>
                          applySceneEditPatch(prev, activeScene.id, { subtitle: e.target.value })
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label htmlFor="scene-biome-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        World Biome
                      </label>
                      <select
                        id="scene-biome-select"
                        value={activeScene.biome}
                        onChange={(e) =>
                          setStoryboard((prev) =>
                            applySceneEditPatch(prev, activeScene.id, {
                              biome: e.target.value as VideoBiome,
                            })
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      >
                        {BIOME_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="scene-mood-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Lighting Mood
                      </label>
                      <select
                        id="scene-mood-select"
                        value={activeScene.mood}
                        onChange={(e) =>
                          setStoryboard((prev) =>
                            applySceneEditPatch(prev, activeScene.id, {
                              mood: e.target.value as VideoMood,
                            })
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      >
                        {MOOD_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="scene-weather-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Weather
                      </label>
                      <select
                        id="scene-weather-select"
                        value={activeScene.weather || 'clear'}
                        onChange={(e) =>
                          setStoryboard((prev) =>
                            applySceneEditPatch(prev, activeScene.id, {
                              weather: e.target.value as VideoWeatherType,
                            })
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      >
                        {WEATHER_OPTIONS.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="scene-shot-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Camera Cut
                      </label>
                      <select
                        id="scene-shot-select"
                        value={activeScene.cameraShot}
                        onChange={(e) =>
                          setStoryboard((prev) =>
                            applySceneEditPatch(prev, activeScene.id, {
                              cameraShot: e.target.value as VideoCameraShot,
                            })
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                      >
                        {SHOT_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. LIVE HTML5 / 3D CODE EDITOR ==================== */}
      {mode === 'code' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-[#101726] sm:px-6">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={codeTitle}
                onChange={(e) => setCodeTitle(e.target.value)}
                aria-label="Project code title"
                className="min-w-[180px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
              {savedGames.length > 0 && (
                <select
                  aria-label="Load saved 3D build code"
                  defaultValue=""
                  onChange={(e) => {
                    const found = savedGames.find((g) => g.id === e.target.value);
                    if (found) {
                      setCodeTitle(found.title);
                      setCodeEngine(found.engine || 'threejs');
                      setCodeSource(found.html || found.files?.[0]?.content || '');
                    }
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="" disabled>
                    Load 3D Build...
                  </option>
                  {savedGames.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.engine || 'threejs'})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCodePreviewOpen((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  codePreviewOpen
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{codePreviewOpen ? 'Back to Code' : 'Live Preview'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(codeSource);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1600);
                }}
                aria-label="Copy edited code"
                className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([codeSource], { type: 'text/html;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${codeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexora-edit'}.html`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                aria-label="Download edited file"
                className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPublishOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Publish Website</span>
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden bg-[#0B101B]">
            {codePreviewOpen ? (
              <iframe
                title={`${codeTitle} Live Preview`}
                srcDoc={safeCodePreviewHtml}
                sandbox="allow-scripts allow-pointer-lock"
                allow="fullscreen; gamepad"
                className="h-full w-full border-0 bg-[#09111f]"
              />
            ) : (
              <textarea
                value={codeSource}
                onChange={(e) => setCodeSource(e.target.value)}
                aria-label="HTML and 3D code editor"
                spellCheck={false}
                className="h-full w-full resize-none bg-[#0B101B] p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none sm:p-6"
              />
            )}
          </div>
        </div>
      )}

      <PublishGithubModal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={codeTitle}
        description="Published from NEXORA AI Editing Studio"
        engine={codeEngine}
        creationKind="game"
        html={codeEngine === 'threejs' ? codeSource : ''}
        files={[{ path: 'index.html', language: 'html', content: codeSource }]}
      />
    </div>
  );
};
