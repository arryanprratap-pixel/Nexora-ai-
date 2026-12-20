import { inferAutoGameCamera } from './nexoraLogic';
import type {
  GameCameraView,
  GameDifficulty,
  GameTargetEngine,
  StudioCreationMode,
  StudioScriptFile,
} from '../types/nexora';

export type EnginePreviewBiome =
  | 'city'
  | 'forest'
  | 'ocean'
  | 'desert'
  | 'mountain'
  | 'arena'
  | 'parkour'
  | 'space';

export type EnginePreviewHeroType = 'car' | 'knight' | 'astronaut' | 'explorer';

export interface EngineSceneBlueprint {
  title: string;
  engine: GameTargetEngine;
  engineBadge: string;
  creationKind: StudioCreationMode;
  biome: EnginePreviewBiome;
  heroType: EnginePreviewHeroType;
  cameraView: Exclude<GameCameraView, 'Auto'>;
  difficulty: GameDifficulty;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  groundColor: string;
  propKinds: Array<'tower' | 'pillar' | 'tree' | 'crystal' | 'arch' | 'ramp' | 'rock'>;
  detectedEntities: string[];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function colorSaturationAndLuma(hex: string): { sat: number; luma: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { sat: 0, luma: 0.5 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;
  return { sat, luma };
}

export function extractColorsFromEngineScripts(files: StudioScriptFile[]): string[] {
  const combined = files.map((f) => f.content).join('\n');
  const found: string[] = [];

  // 1. Roblox Color3.fromRGB(r, g, b)
  for (const m of combined.matchAll(/Color3\.fromRGB\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/gi)) {
    found.push(rgbToHex(Number(m[1]), Number(m[2]), Number(m[3])));
  }

  // 2. Unity new Color(r, g, b) or Blender float tuples (0.xx, 0.yy, 0.zz[, a])
  for (const m of combined.matchAll(/\(\s*(0?\.\d+|1(?:\.0+)?)\s*,\s*(0?\.\d+|1(?:\.0+)?)\s*,\s*(0?\.\d+|1(?:\.0+)?)(?:\s*,\s*(?:0?\.\d+|1(?:\.0+)?))?\s*\)/g)) {
    found.push(rgbToHex(Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255));
  }

  // 3. Explicit hex literals #RRGGBB
  for (const m of combined.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
    found.push(`#${m[1].toLowerCase()}`);
  }

  // Deduplicate and prefer rich non-grayscale accent colors first
  const unique = Array.from(new Set(found)).filter((hex) => {
    const { luma } = colorSaturationAndLuma(hex);
    return luma > 0.08 && luma < 0.94;
  });

  unique.sort((a, b) => colorSaturationAndLuma(b).sat - colorSaturationAndLuma(a).sat);
  return unique.slice(0, 6);
}

export function extractNamedEntitiesFromScripts(files: StudioScriptFile[]): string[] {
  const combined = files.map((f) => f.content).join('\n');
  const names = new Set<string>();

  // Match .Name = "PartName", .name = 'Obj', new GameObject("Name")
  for (const m of combined.matchAll(/(?:\.Name|\.name|GameObject)\s*(?:=|\()\s*['"]([A-Za-z0-9 _-]{2,28})['"]/g)) {
    const clean = m[1].trim();
    if (!/^(Camera|Light|Sun|World|Main|Script|LocalScript|Player)$/i.test(clean)) {
      names.add(clean);
    }
  }

  // Match Blender primitives or common scene objects
  const vocab = [
    ['car|vehicle|chassis|wheel', 'Vehicle'],
    ['sword|blade|shield|gladiator|knight', 'Champion'],
    ['coin|gem|crystal|orb|ring|token', 'Collectible'],
    ['tower|skyscraper|building|pillar|column', 'Structure'],
    ['tree|palm|pine|foliage|forest', 'Foliage'],
    ['bridge|ramp|platform|obby|checkpoint', 'Platform'],
    ['drone|turret|sentinel|enemy|guard', 'Sentinel'],
    ['water|ocean|lake|river|pool', 'Water'],
  ] as const;

  for (const [pattern, label] of vocab) {
    if (new RegExp(`\\b(${pattern})\\b`, 'i').test(combined)) {
      names.add(label);
    }
  }

  return Array.from(names).slice(0, 8);
}

export function extractEngineSceneBlueprint(params: {
  engine: GameTargetEngine;
  creationKind?: StudioCreationMode;
  title?: string;
  prompt?: string;
  summary?: string;
  cameraView?: GameCameraView;
  difficulty?: GameDifficulty;
  files?: StudioScriptFile[];
}): EngineSceneBlueprint {
  const files = params.files || [];
  const combinedText = [
    params.title || '',
    params.prompt || '',
    params.summary || '',
    files.map((f) => f.content).join('\n').slice(0, 10000),
  ]
    .join(' ')
    .toLowerCase();

  let biome: EnginePreviewBiome = 'forest';
  if (/\b(space|starship|planet|nebula|orbit|asteroid|galaxy|rocket|mars|moon)\b/.test(combinedText)) {
    biome = 'space';
  } else if (/\b(parkour|obby|rooftop|skyscraper|checkpoint|vault|jump pad|obstacle course)\b/.test(combinedText)) {
    biome = 'parkour';
  } else if (/\b(colosseum|gladiator|knight|arena|castle|sword|dungeon|medieval|medieval|combat|duel)\b/.test(combinedText)) {
    biome = 'arena';
  } else if (/\b(car|racing|drift|highway|cyber|neon|city|street|traffic|urban|metropolis)\b/.test(combinedText)) {
    biome = 'city';
  } else if (/\b(ocean|island|pirate|beach|cove|boat|sea|coastal|tropical|lagoon)\b/.test(combinedText)) {
    biome = 'ocean';
  } else if (/\b(desert|sand|dune|canyon|pyramid|oasis)\b/.test(combinedText)) {
    biome = 'desert';
  } else if (/\b(mountain|snow|alpine|peak|glacier|ice|winter)\b/.test(combinedText)) {
    biome = 'mountain';
  }

  let heroType: EnginePreviewHeroType = 'explorer';
  if (/\b(car|racing|drift|truck|buggy|kart|bike|vehicle|highway)\b/.test(combinedText)) {
    heroType = 'car';
  } else if (/\b(knight|gladiator|warrior|samurai|paladin|sword|shield)\b/.test(combinedText)) {
    heroType = 'knight';
  } else if (biome === 'space' || /\b(astronaut|cosmonaut|spaceman|sci-fi suit)\b/.test(combinedText)) {
    heroType = 'astronaut';
  }

  const scriptColors = extractColorsFromEngineScripts(files);
  const themeDefaults: Record<
    EnginePreviewBiome,
    {
      primary: string;
      secondary: string;
      accent: string;
      skyTop: string;
      skyHorizon: string;
      fog: string;
      ground: string;
      props: EngineSceneBlueprint['propKinds'];
    }
  > = {
    city: {
      primary: '#e11d48',
      secondary: '#1e293b',
      accent: '#22d3ee',
      skyTop: '#070b1a',
      skyHorizon: '#1e1b4b',
      fog: '#141736',
      ground: '#181f2c',
      props: ['tower', 'arch', 'crystal', 'ramp'],
    },
    arena: {
      primary: '#d97706',
      secondary: '#475569',
      accent: '#f59e0b',
      skyTop: '#1e3a5f',
      skyHorizon: '#f59e0b',
      fog: '#9a6b42',
      ground: '#b48a5a',
      props: ['pillar', 'arch', 'crystal', 'rock'],
    },
    parkour: {
      primary: '#38bdf8',
      secondary: '#0f172a',
      accent: '#a855f7',
      skyTop: '#0b1124',
      skyHorizon: '#312e81',
      fog: '#1e2246',
      ground: '#1e293b',
      props: ['tower', 'ramp', 'arch', 'crystal'],
    },
    ocean: {
      primary: '#f97316',
      secondary: '#0284c7',
      accent: '#10b981',
      skyTop: '#0284c7',
      skyHorizon: '#bae6fd',
      fog: '#7dd3fc',
      ground: '#e2c286',
      props: ['tree', 'rock', 'crystal', 'arch'],
    },
    desert: {
      primary: '#ea580c',
      secondary: '#92400e',
      accent: '#fbbf24',
      skyTop: '#0369a1',
      skyHorizon: '#fdba74',
      fog: '#e5a96d',
      ground: '#d99b52',
      props: ['rock', 'pillar', 'arch', 'crystal'],
    },
    mountain: {
      primary: '#ef4444',
      secondary: '#334155',
      accent: '#38bdf8',
      skyTop: '#1d4ed8',
      skyHorizon: '#e0f2fe',
      fog: '#cbd5e1',
      ground: '#94a3b8',
      props: ['tree', 'rock', 'pillar', 'crystal'],
    },
    space: {
      primary: '#38bdf8',
      secondary: '#475569',
      accent: '#c084fc',
      skyTop: '#030611',
      skyHorizon: '#1e1b4b',
      fog: '#090d1f',
      ground: '#1e2436',
      props: ['rock', 'arch', 'crystal', 'tower'],
    },
    forest: {
      primary: '#2563eb',
      secondary: '#15803d',
      accent: '#fbbf24',
      skyTop: '#0284c7',
      skyHorizon: '#bae6fd',
      fog: '#9dd6ec',
      ground: '#3f7d3a',
      props: ['tree', 'rock', 'crystal', 'arch'],
    },
  };

  const theme = themeDefaults[biome];
  const cameraView =
    params.cameraView && params.cameraView !== 'Auto'
      ? params.cameraView
      : inferAutoGameCamera(params.prompt || params.title || '');

  const engineBadge =
    params.engine === 'roblox'
      ? 'Roblox Luau · Live 3D View'
      : params.engine === 'blender'
        ? 'Blender Python · Live 3D View'
        : params.engine === 'unity'
          ? 'Unity C# · Live 3D View'
          : params.engine === 'unreal'
            ? 'Unreal Engine 5 · Live 3D View'
            : 'Three.js Web · Live 3D View';

  return {
    title: (params.title || 'NEXORA 3D Build').slice(0, 64),
    engine: params.engine,
    engineBadge,
    creationKind: params.creationKind === 'video3d' ? 'video3d' : 'game',
    biome,
    heroType,
    cameraView,
    difficulty: params.difficulty || 'Balanced',
    primaryColor: scriptColors[0] || theme.primary,
    secondaryColor: scriptColors[1] || theme.secondary,
    accentColor: scriptColors[2] || theme.accent,
    skyTop: theme.skyTop,
    skyHorizon: theme.skyHorizon,
    fogColor: theme.fog,
    groundColor: theme.ground,
    propKinds: theme.props,
    detectedEntities: extractNamedEntitiesFromScripts(files),
  };
}

function escapeHtmlSafe(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildEngineWebPreviewHtml(params: {
  engine: GameTargetEngine;
  creationKind?: StudioCreationMode;
  title?: string;
  prompt?: string;
  summary?: string;
  cameraView?: GameCameraView;
  difficulty?: GameDifficulty;
  files?: StudioScriptFile[];
}): string {
  const bp = extractEngineSceneBlueprint(params);
  const safeJsonConfig = JSON.stringify(bp).replace(/</g, '\\u003c');
  const safeTitle = escapeHtmlSafe(bp.title);
  const isVideoMode = bp.creationKind === 'video3d';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${safeTitle}</title>
  <script type="importmap">
  {
    "imports": {
      "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
      "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
    }
  }
  </script>
  <style>
    * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #070b14; font-family: system-ui, -apple-system, sans-serif; color: #f8fafc; }
    canvas { display: block; position: fixed; inset: 0; width: 100%; height: 100%; touch-action: none; }
    .hud-top { position: fixed; top: 12px; left: 12px; right: 12px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; z-index: 20; pointer-events: none; }
    .hud-card { pointer-events: auto; background: rgba(9, 13, 24, 0.86); border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 12px; padding: 8px 12px; }
    .badge { font-size: 11px; font-weight: 600; color: #38bdf8; letter-spacing: 0.02em; }
    .title { font-size: 13px; font-weight: 700; color: #ffffff; margin-top: 2px; }
    .stats { display: flex; align-items: center; gap: 14px; font-size: 12px; font-variant-numeric: tabular-nums; }
    .btn { pointer-events: auto; cursor: pointer; border: 1px solid rgba(148, 163, 184, 0.3); background: rgba(15, 23, 42, 0.92); color: #f8fafc; border-radius: 10px; padding: 7px 12px; font-size: 12px; font-weight: 600; }
    .btn:hover { background: rgba(30, 41, 59, 0.95); }
    .btn-primary { background: linear-gradient(135deg, #2563eb, #06b6d4); border-color: transparent; }
    .controls-bar { position: fixed; bottom: 16px; left: 16px; right: 16px; display: flex; align-items: flex-end; justify-content: space-between; z-index: 20; pointer-events: none; }
    .thumbstick { pointer-events: auto; width: 112px; height: 112px; border-radius: 50%; background: rgba(15, 23, 42, 0.65); border: 2px solid rgba(56, 189, 248, 0.45); position: relative; touch-action: none; }
    .thumb-knob { width: 44px; height: 44px; border-radius: 50%; background: rgba(56, 189, 248, 0.92); position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); pointer-events: none; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45); }
    .action-cluster { pointer-events: auto; display: flex; gap: 10px; align-items: center; }
    .action-btn { width: 72px; height: 72px; border-radius: 50%; border: 2px solid rgba(34, 211, 238, 0.65); background: rgba(14, 116, 144, 0.85); color: #ffffff; font-size: 12px; font-weight: 700; cursor: pointer; touch-action: none; }
    .action-btn:active { transform: scale(0.95); }
    .cinema-dock { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; background: rgba(9, 13, 24, 0.88); border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 14px; padding: 8px 14px; z-index: 20; }
    .hint { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); background: rgba(9, 13, 24, 0.78); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: 10px; padding: 6px 12px; font-size: 11px; color: #cbd5e1; z-index: 19; pointer-events: none; white-space: nowrap; }
    @media (max-width: 720px) { .hint { display: none; } }
  </style>
</head>
<body>
  <div class="hud-top">
    <div class="hud-card">
      <div class="badge">${escapeHtmlSafe(bp.engineBadge)} · Auto ${escapeHtmlSafe(bp.cameraView)}</div>
      <div class="title">${safeTitle}</div>
    </div>
    <div class="hud-card stats">
      ${
        isVideoMode
          ? '<span id="hud-shot">Shot: Establishing Orbit</span><span id="hud-time">00:00</span>'
          : '<span>Score: <strong id="hud-score">0</strong></span><span>Speed: <strong id="hud-speed">0</strong></span>'
      }
      <button type="button" id="mute-button" class="btn">Sound Off</button>
    </div>
  </div>

  ${
    isVideoMode
      ? `<div class="cinema-dock">
          <button type="button" id="vid-toggle" class="btn btn-primary">Pause</button>
          <button type="button" id="vid-cam" class="btn">Next Camera</button>
          <button type="button" id="vid-reset" class="btn">Restart</button>
        </div>`
      : `<div class="hint">WASD / Arrows: Move · Space: ${bp.heroType === 'car' ? 'Turbo Boost' : 'Jump / Action'} · Drag: Look</div>
        <div class="controls-bar">
          <div id="thumbstick" class="thumbstick" aria-label="Virtual movement joystick">
            <div id="thumb-knob" class="thumb-knob"></div>
          </div>
          <div class="action-cluster">
            <button type="button" id="action-button" class="action-btn">${bp.heroType === 'car' ? 'BOOST' : 'JUMP'}</button>
          </div>
        </div>`
  }

  <script type="module">
    import * as THREE from 'three';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const CFG = ${safeJsonConfig};
    const IS_VIDEO = CFG.creationKind === 'video3d';

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(CFG.fogColor, CFG.biome === 'space' ? 0.008 : 0.013);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Procedural multi-stop sky dome with sunlit cloud banks & distant mountain horizon
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 512;
    skyCanvas.height = 256;
    const sCtx = skyCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createLinearGradient(0, 0, 0, 175);
      grad.addColorStop(0, CFG.skyTop);
      grad.addColorStop(0.65, CFG.skyHorizon);
      grad.addColorStop(1, CFG.fogColor);
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 512, 256);
      if (CFG.biome !== 'space') {
        for (let i = 0; i < 20; i++) {
          const cx = ((i * 83) % 512);
          const cy = 44 + ((i * 37) % 82);
          const rx = 28 + (i % 4) * 14;
          const cg = sCtx.createRadialGradient(cx, cy - 3, 2, cx, cy, rx);
          cg.addColorStop(0, 'rgba(255,255,255,0.42)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          sCtx.fillStyle = cg;
          sCtx.beginPath();
          sCtx.ellipse(cx, cy, rx, rx * 0.4, 0, 0, Math.PI * 2);
          sCtx.fill();
        }
      }
    }
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(260, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    scene.add(skyDome);

    if (CFG.biome !== 'space') {
      const rGeo = new THREE.BufferGeometry();
      const verts = [], idx = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const r = 132 + Math.sin(a * 6) * 8;
        const h = 10 + Math.abs(Math.sin(a * 5) * 11 + Math.cos(a * 9) * 5);
        verts.push(Math.cos(a) * r, -2, Math.sin(a) * r, Math.cos(a) * r * 0.96, h, Math.sin(a) * r * 0.96);
      }
      for (let i = 0; i < 48; i++) {
        const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
        idx.push(b0, t0, b1, t0, t1, b1);
      }
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      rGeo.setIndex(idx);
      rGeo.computeVertexNormals();
      scene.add(new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ color: CFG.fogColor, roughness: 0.95, side: THREE.DoubleSide })));
    }

    // Three-point warm/cool studio & outdoor lighting
    const hemiLight = new THREE.HemisphereLight(CFG.skyHorizon, CFG.groundColor, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff4df', 2.35);
    keyLight.position.set(22, 34, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -45;
      keyLight.shadow.camera.right = 45;
      keyLight.shadow.camera.top = 45;
      keyLight.shadow.camera.bottom = -45;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(CFG.accentColor, 1.0);
    rimLight.position.set(-18, 12, -24);
    scene.add(rimLight);

    // Procedural organic ground CanvasTexture (clean asphalt/grid for city/parkour, natural speckles for outdoor)
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = 512;
    tileCanvas.height = 512;
    const gCtx = tileCanvas.getContext('2d');
    if (gCtx) {
      gCtx.fillStyle = CFG.groundColor;
      gCtx.fillRect(0, 0, 512, 512);
      if (CFG.biome === 'city' || CFG.biome === 'parkour') {
        gCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        gCtx.lineWidth = 3;
        for (let i = 0; i <= 512; i += 64) {
          gCtx.beginPath(); gCtx.moveTo(i, 0); gCtx.lineTo(i, 512); gCtx.stroke();
          gCtx.beginPath(); gCtx.moveTo(0, i); gCtx.lineTo(512, i); gCtx.stroke();
        }
        gCtx.fillStyle = CFG.accentColor;
        gCtx.globalAlpha = 0.22;
        gCtx.fillRect(250, 0, 12, 512);
      } else {
        for (let i = 0; i < 1600; i++) {
          const sx = (i * 73) % 512;
          const sy = (i * 139) % 512;
          gCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.065)';
          gCtx.fillRect(sx, sy, 2, 4);
        }
      }
    }
    const groundTex = new THREE.CanvasTexture(tileCanvas);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    groundTex.wrapS = THREE.RepeatWrapping;
    groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(22, 22);
    groundTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 256;
    bumpCanvas.height = 256;
    const bCtx = bumpCanvas.getContext('2d');
    if (bCtx) {
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2400; i++) {
        const bx = (i * 53) % 256;
        const by = (i * 97) % 256;
        const v = 90 + ((i * 29) % 85);
        bCtx.fillStyle = \`rgb(\${v},\${v},\${v})\`;
        bCtx.fillRect(bx, by, 2 + (i % 3), 2 + ((i + 1) % 3));
      }
    }
    const groundBump = new THREE.CanvasTexture(bumpCanvas);
    groundBump.wrapS = THREE.RepeatWrapping;
    groundBump.wrapT = THREE.RepeatWrapping;
    groundBump.repeat.set(22, 22);

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: groundBump,
      bumpScale: CFG.biome === 'city' || CFG.biome === 'parkour' ? 0.04 : 0.14,
      roughness: CFG.biome === 'ocean' ? 0.28 : 0.86,
      metalness: CFG.biome === 'city' ? 0.18 : 0.04,
      envMapIntensity: 0.35,
    });
    const groundGeo = new THREE.PlaneGeometry(240, 240, 36, 36);
    if (CFG.biome === 'mountain' || CFG.biome === 'desert' || CFG.biome === 'forest') {
      const gPos = groundGeo.attributes.position;
      for (let i = 0; i < gPos.count; i++) {
        const gx = gPos.getX(i);
        const gy = gPos.getY(i);
        const dist = Math.hypot(gx, gy);
        if (dist > 34) {
          const factor = Math.min(1, (dist - 34) / 38);
          const ridge = Math.sin(gx * 0.07) * Math.cos(gy * 0.07) * 4.5 + Math.sin(gx * 0.03 + gy * 0.04) * 3.0;
          gPos.setZ(i, Math.max(0, ridge * factor));
        }
      }
      groundGeo.computeVertexNormals();
    }
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Reusable soft radial contact shadow disc texture (grounds hero & props cleanly)
    const shadowDiscTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const cx = c.getContext('2d');
      if (cx) {
        const rg = cx.createRadialGradient(64, 64, 8, 64, 64, 60);
        rg.addColorStop(0, 'rgba(0,0,0,0.62)');
        rg.addColorStop(0.55, 'rgba(0,0,0,0.24)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = rg;
        cx.fillRect(0, 0, 128, 128);
      }
      return new THREE.CanvasTexture(c);
    })();
    function addContactShadow(parent, radius = 1.6) {
      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 2, radius * 2),
        new THREE.MeshBasicMaterial({ map: shadowDiscTex, transparent: true, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.025;
      parent.add(disc);
      return disc;
    }

    // Soft-glow atmospheric particle field (motes / embers / stars / snow)
    const ptCount = isSoftwareGl ? 140 : 420;
    const ptArr = new Float32Array(ptCount * 3);
    for (let i = 0; i < ptCount; i++) {
      ptArr[i * 3] = (Math.random() - 0.5) * 90;
      ptArr[i * 3 + 1] = 0.8 + Math.random() * 24;
      ptArr[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(ptArr, 3));
    const ptMat = new THREE.PointsMaterial({
      color: CFG.biome === 'mountain' ? '#f8fafc' : CFG.accentColor,
      size: CFG.biome === 'space' ? 0.28 : 0.22,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ambientParticles = new THREE.Points(ptGeo, ptMat);
    scene.add(ambientParticles);

    if (CFG.biome === 'ocean') {
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: '#0ea5e9',
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.86,
      });
      const ocean = new THREE.Mesh(new THREE.RingGeometry(24, 150, 48), waterMat);
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.y = 0.03;
      scene.add(ocean);
    }

    // Build sculpted multi-part hero group (6-10 PBR components, grounded pivot at y=0)
    function createHeroGroup() {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: CFG.primaryColor,
        roughness: 0.22,
        metalness: CFG.heroType === 'car' || CFG.heroType === 'knight' ? 0.72 : 0.18,
        clearcoat: CFG.heroType === 'car' ? 0.92 : 0.35,
      });
      const trimMat = new THREE.MeshStandardMaterial({ color: CFG.secondaryColor, roughness: 0.55, metalness: 0.35 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: CFG.accentColor,
        emissive: CFG.accentColor,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });

      if (CFG.heroType === 'car') {
        const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.36, 3.88), bodyMat);
        lowerBody.position.y = 0.44;
        lowerBody.castShadow = true;
        group.add(lowerBody);

        const noseWedge = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.24, 1.35), bodyMat);
        noseWedge.position.set(0, 0.52, -1.35);
        noseWedge.rotation.x = 0.14;
        noseWedge.castShadow = true;
        group.add(noseWedge);

        const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.34, 1.2), bodyMat);
        rearDeck.position.set(0, 0.64, 1.32);
        rearDeck.castShadow = true;
        group.add(rearDeck);

        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(1.42, 0.46, 1.8),
          new THREE.MeshPhysicalMaterial({ color: '#07111f', roughness: 0.05, metalness: 0.35, clearcoat: 1.0 })
        );
        cabin.position.set(0, 0.94, -0.1);
        cabin.castShadow = true;
        group.add(cabin);

        const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 0.42), trimMat);
        wingBlade.position.set(0, 1.12, 1.72);
        const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.26), trimMat);
        wingL.position.set(-0.62, 0.94, 1.66);
        const wingR = wingL.clone();
        wingR.position.x = 0.62;
        group.add(wingBlade, wingL, wingR);

        const headL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.08), glowMat);
        headL.position.set(-0.56, 0.5, -1.96);
        const headR = headL.clone();
        headR.position.x = 0.56;
        const tailBar = new THREE.Mesh(
          new THREE.BoxGeometry(1.56, 0.1, 0.08),
          new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.2 })
        );
        tailBar.position.set(0, 0.68, 1.94);
        group.add(headL, headR, tailBar);

        const exhaustMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 });
        [-0.36, 0.36].forEach((ex) => {
          const exTip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 12), trimMat);
          exTip.rotation.x = Math.PI / 2;
          exTip.position.set(ex, 0.34, 1.98);
          const exGlow = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 10), exhaustMat);
          exGlow.rotation.x = Math.PI / 2;
          exGlow.position.set(ex, 0.34, 2.22);
          exGlow.name = 'exhaustGlow';
          group.add(exTip, exGlow);
        });

        const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 22);
        wheelGeo.rotateZ(Math.PI / 2);
        const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 12);
        rimGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.85, metalness: 0.2 });
        const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.9 });
        [
          [-0.98, 0.38, -1.2],
          [0.98, 0.38, -1.2],
          [-0.98, 0.38, 1.2],
          [0.98, 0.38, 1.2],
        ].forEach(([wx, wy, wz]) => {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          const rim = new THREE.Mesh(rimGeo, rimMat);
          w.position.set(wx, wy, wz);
          rim.position.set(wx, wy, wz);
          w.castShadow = true;
          group.add(w, rim);
        });
        addContactShadow(group, 2.25);
      } else {
        const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.26, 0.4), trimMat);
        pelvis.position.y = 0.92;
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.33, 0.72, 16), bodyMat);
        torso.position.y = 1.38;
        torso.castShadow = true;
        group.add(pelvis, torso);

        const pauldronGeo = new THREE.SphereGeometry(0.24, 16, 12);
        const pL = new THREE.Mesh(pauldronGeo, trimMat);
        pL.scale.set(1.1, 0.75, 1.0);
        pL.position.set(-0.52, 1.66, 0);
        const pR = pL.clone();
        pR.position.x = 0.52;
        group.add(pL, pR);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 22, 18), trimMat);
        head.position.y = 2.04;
        head.castShadow = true;
        group.add(head);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.26), glowMat);
        visor.position.set(0, 2.06, -0.21);
        group.add(visor);

        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.28), trimMat);
        pack.position.set(0, 1.4, 0.36);
        group.add(pack);

        const legGeo = new THREE.CapsuleGeometry(0.145, 0.56, 6, 12);
        const leftLeg = new THREE.Mesh(legGeo, trimMat);
        leftLeg.position.set(-0.21, 0.48, 0);
        leftLeg.name = 'leftLeg';
        const rightLeg = new THREE.Mesh(legGeo, trimMat);
        rightLeg.position.set(0.21, 0.48, 0);
        rightLeg.name = 'rightLeg';
        group.add(leftLeg, rightLeg);

        const armGeo = new THREE.CapsuleGeometry(0.115, 0.52, 6, 12);
        const leftArm = new THREE.Mesh(armGeo, bodyMat);
        leftArm.position.set(-0.58, 1.32, 0);
        leftArm.name = 'leftArm';
        const rightArm = new THREE.Mesh(armGeo, bodyMat);
        rightArm.position.set(0.58, 1.32, 0);
        rightArm.name = 'rightArm';
        group.add(leftArm, rightArm);

        if (CFG.heroType === 'knight') {
          const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.52), glowMat);
          crest.position.set(0, 2.34, 0.02);
          const cape = new THREE.Mesh(
            new THREE.PlaneGeometry(0.76, 1.35),
            new THREE.MeshStandardMaterial({ color: CFG.primaryColor, roughness: 0.78, side: THREE.DoubleSide })
          );
          cape.position.set(0, 1.12, 0.46);
          cape.rotation.x = 0.22;
          const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.1, 6), trimMat);
          shield.rotation.x = Math.PI / 2;
          shield.position.set(-0.68, 1.25, -0.25);
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 0.13), glowMat);
          blade.position.set(0.7, 1.48, -0.5);
          blade.rotation.x = Math.PI / 4;
          group.add(crest, cape, shield, blade);
        }
        addContactShadow(group, 1.1);
      }
      return group;
    }

    const hero = createHeroGroup();
    scene.add(hero);

    // Sculpted environmental obstacles/landmarks & glowing collectibles
    const obstacles = [];
    const pickups = [];
    const obstacleMat = new THREE.MeshStandardMaterial({ color: CFG.secondaryColor, roughness: 0.48, metalness: 0.35 });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: CFG.accentColor,
      emissive: CFG.accentColor,
      emissiveIntensity: 0.75,
      roughness: 0.15,
      metalness: 0.3,
      clearcoat: 1.0,
    });

    function createLandmarkProp(idx, x, z) {
      const g = new THREE.Group();
      const kind = CFG.propKinds[idx % CFG.propKinds.length];
      if (kind === 'tree') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.4, 3.0, 12),
          new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.92 })
        );
        trunk.position.y = 1.5;
        trunk.castShadow = true;
        const cMat1 = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.78 });
        const cMat2 = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.72 });
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.5, 10), cMat1);
        c1.position.y = 2.9;
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.58, 2.2, 10), cMat2);
        c2.position.y = 4.25;
        c2.castShadow = true;
        const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.7, 10), cMat2);
        c3.position.y = 5.45;
        g.add(trunk, c1, c2, c3);
        addContactShadow(g, 2.2);
      } else if (kind === 'arch') {
        const baseL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.1), obstacleMat);
        baseL.position.set(-1.9, 0.275, 0);
        const baseR = baseL.clone();
        baseR.position.x = 1.9;
        const leftP = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 4.1, 14), obstacleMat);
        leftP.position.set(-1.9, 2.55, 0);
        leftP.castShadow = true;
        const rightP = leftP.clone();
        rightP.position.x = 1.9;
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.58, 0.92), obstacleMat);
        topBeam.position.set(0, 4.65, 0);
        const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.98), crystalMat);
        neonStrip.position.set(0, 4.65, 0);
        g.add(baseL, baseR, leftP, rightP, topBeam, neonStrip);
      } else if (kind === 'tower') {
        const h = 6 + (idx % 4) * 3.2;
        const podium = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 3.4), obstacleMat);
        podium.position.y = 0.6;
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.75, h, 2.75), obstacleMat);
        base.position.y = h / 2;
        base.castShadow = true;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.42, 2.4, 8), crystalMat);
        spire.position.y = h + 1.2;
        g.add(podium, base, spire);
        for (let wy = 2.0; wy < h - 0.8; wy += 1.65) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(2.83, 0.22, 2.83), crystalMat);
          strip.position.y = wy;
          g.add(strip);
        }
        addContactShadow(g, 2.8);
      } else if (kind === 'ramp') {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.46, 5.6), obstacleMat);
        deck.position.y = 0.85;
        deck.rotation.x = -0.22;
        const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 5.65), crystalMat);
        trimL.position.set(-1.75, 1.04, 0);
        trimL.rotation.x = -0.22;
        const trimR = trimL.clone();
        trimR.position.x = 1.75;
        g.add(deck, trimL, trimR);
      } else {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 1.85), obstacleMat);
        plinth.position.y = 0.275;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 3.6, 16), obstacleMat);
        p.position.y = 2.1;
        p.castShadow = true;
        const capital = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 1.65), obstacleMat);
        capital.position.y = 4.0;
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), crystalMat);
        cap.position.y = 4.85;
        g.add(plinth, p, capital, cap);
        addContactShadow(g, 1.6);
      }
      g.position.set(x, 0, z);
      scene.add(g);
      return { mesh: g, box: new THREE.Box3(), isPassable: kind === 'arch' || kind === 'ramp' };
    }

    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const radius = 12 + (i % 3) * 9;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      obstacles.push(createLandmarkProp(i, x, z));
    }

    const pickupGeo = new THREE.OctahedronGeometry(0.55, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.25;
      const r = 8 + (i % 2) * 8;
      const m = new THREE.Mesh(pickupGeo, crystalMat);
      m.position.set(Math.cos(a) * r, 1.35, Math.sin(a) * r);
      scene.add(m);
      pickups.push({ mesh: m, baseY: 1.35, phase: i * 0.7, active: true, respawn: 0 });
    }

    // Instanced subtle ground markers / pebbles for depth
    const pebbleCount = 60;
    const pebbleInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: CFG.accentColor, roughness: 0.5 }),
      pebbleCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pebbleCount; i++) {
      const a = i * 2.39996;
      const r = 6 + (i / pebbleCount) * 42;
      dummy.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
      dummy.scale.setScalar(0.6 + (i % 5) * 0.22);
      dummy.updateMatrix();
      pebbleInst.setMatrixAt(i, dummy.matrix);
    }
    pebbleInst.computeBoundingSphere();
    scene.add(pebbleInst);

    // Procedural Web Audio SFX (zero external files)
    let audioCtx = null;
    let soundEnabled = false;
    const muteBtn = document.getElementById('mute-button');
    function playTone(freq, dur, type = 'triangle') {
      if (!soundEnabled) return;
      try {
        if (!audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          audioCtx = new AC();
        }
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + dur);
      } catch {}
    }
    muteBtn?.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      muteBtn.textContent = soundEnabled ? 'Sound On' : 'Sound Off';
      if (soundEnabled) playTone(520, 0.12);
    });

    // Camera setup respecting auto perspective (positioned cleanly outside hero before Frame 1)
    const camera = new THREE.PerspectiveCamera(
      CFG.cameraView === 'First-Person' ? 72 : 56,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    if (IS_VIDEO) {
      hero.position.set(10.5, 0, 0);
      camera.position.set(15.2, 5.2, 9.8);
      camera.lookAt(10.5, 1.3, 0);
    } else if (CFG.cameraView === 'First-Person') {
      hero.visible = false;
      camera.position.set(0, 1.85, 0);
      camera.lookAt(0, 1.5, -8);
    } else if (CFG.cameraView === 'Isometric 3D') {
      camera.position.set(12, 13, 12);
      camera.lookAt(0, 1.0, 0);
    } else {
      const startDist = CFG.cameraView === 'Chase Cam' ? 7.8 : 6.4;
      camera.position.set(0, 3.5, startDist);
      camera.lookAt(0, 1.25, 0);
    }

    const inputState = { forward: 0, strafe: 0, jump: false, yaw: 0, pitch: 0.28 };
    const keys = new Set();
    window.addEventListener('keydown', (e) => {
      keys.add(e.code);
      if (e.code === 'Space') {
        inputState.jump = true;
      }
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));

    // Touch thumbstick & drag orbit look
    const stick = document.getElementById('thumbstick');
    const knob = document.getElementById('thumb-knob');
    const actionBtn = document.getElementById('action-button');
    let stickPid = null;
    let joyX = 0;
    let joyY = 0;
    if (stick && knob) {
      stick.addEventListener('pointerdown', (e) => {
        stickPid = e.pointerId;
        stick.setPointerCapture?.(e.pointerId);
      });
      stick.addEventListener('pointermove', (e) => {
        if (stickPid !== e.pointerId) return;
        const rect = stick.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const maxR = rect.width * 0.36;
        const dist = Math.hypot(dx, dy) || 1;
        const clamped = Math.min(dist, maxR);
        joyX = (dx / dist) * (clamped / maxR);
        joyY = (dy / dist) * (clamped / maxR);
        knob.style.transform = \`translate(calc(-50% + \${joyX * maxR}px), calc(-50% + \${joyY * maxR}px))\`;
      });
      const resetStick = () => {
        stickPid = null;
        joyX = 0;
        joyY = 0;
        knob.style.transform = 'translate(-50%, -50%)';
      };
      stick.addEventListener('pointerup', resetStick);
      stick.addEventListener('pointercancel', resetStick);
    }
    actionBtn?.addEventListener('pointerdown', () => {
      inputState.jump = true;
    });

    let dragLook = false;
    let prevPtrX = 0;
    let prevPtrY = 0;
    renderer.domElement.addEventListener('pointerdown', (e) => {
      dragLook = true;
      prevPtrX = e.clientX;
      prevPtrY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragLook) return;
      inputState.yaw -= (e.clientX - prevPtrX) * 0.0055;
      inputState.pitch = THREE.MathUtils.clamp(inputState.pitch + (e.clientY - prevPtrY) * 0.004, 0.05, 1.05);
      prevPtrX = e.clientX;
      prevPtrY = e.clientY;
    });
    window.addEventListener('pointerup', () => { dragLook = false; });

    // Cinema video mode controls
    let vidPaused = false;
    let vidShotIndex = 0;
    const SHOTS = ['Establishing Orbit', 'Low-Angle Tracking', 'Aerial Flyover', 'Hero Showcase'];
    document.getElementById('vid-toggle')?.addEventListener('click', (e) => {
      vidPaused = !vidPaused;
      e.currentTarget.textContent = vidPaused ? 'Play' : 'Pause';
    });
    document.getElementById('vid-cam')?.addEventListener('click', () => {
      vidShotIndex = (vidShotIndex + 1) % SHOTS.length;
    });
    document.getElementById('vid-reset')?.addEventListener('click', () => {
      simTime = 0;
      vidShotIndex = 0;
      vidPaused = false;
      const tgl = document.getElementById('vid-toggle');
      if (tgl) tgl.textContent = 'Pause';
    });

    // Reusable math helpers (zero per-frame GC)
    const _heroBox = new THREE.Box3();
    const _camGoal = new THREE.Vector3();
    const _lookGoal = new THREE.Vector3();
    const _moveVec = new THREE.Vector3();

    const scoreEl = document.getElementById('hud-score');
    const speedEl = document.getElementById('hud-speed');
    const shotEl = document.getElementById('hud-shot');
    const timeEl = document.getElementById('hud-time');

    const clock = new THREE.Clock();
    let score = 0;
    let simTime = 0;
    let velY = 0;
    let speed = 0;
    let heroYaw = 0;
    const maxSpeed = CFG.difficulty === 'Hardcore' ? 18 : CFG.difficulty === 'Relaxed' ? 11 : 14;

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    function afterDraw(cb) {
      try {
        const gl = renderer.getContext();
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            setTimeout(cb, 80);
          }
        };
        setTimeout(poll, 5);
      } catch {
        setTimeout(cb, 80);
      }
    }

    function stepSimulation(dt) {
      if (IS_VIDEO) {
        if (!vidPaused) simTime += dt;
        const r = 10.5;
        const angle = simTime * 0.42;
        hero.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
        hero.rotation.y = -angle;

        const shot = Math.floor(simTime / 6 + vidShotIndex) % SHOTS.length;
        if (shotEl) shotEl.textContent = 'Shot: ' + SHOTS[shot];
        if (timeEl) {
          const m = String(Math.floor(simTime / 60)).padStart(2, '0');
          const s = String(Math.floor(simTime % 60)).padStart(2, '0');
          timeEl.textContent = m + ':' + s;
        }

        if (shot === 0) {
          _camGoal.set(hero.position.x + Math.cos(angle + 1.1) * 11, 5.2, hero.position.z + Math.sin(angle + 1.1) * 11);
        } else if (shot === 1) {
          _camGoal.set(hero.position.x - Math.sin(angle) * 6.5, 1.8, hero.position.z + Math.cos(angle) * 6.5);
        } else if (shot === 2) {
          _camGoal.set(hero.position.x * 0.4, 15.5, hero.position.z * 0.4 + 14);
        } else {
          _camGoal.set(hero.position.x + 5.2, 3.0, hero.position.z + 5.2);
        }
        _lookGoal.set(hero.position.x, 1.3, hero.position.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 4.5, dt);
        camera.lookAt(_lookGoal);
        return;
      }

      const fwdKey = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const strKey = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const fwd = THREE.MathUtils.clamp(fwdKey - joyY, -1, 1);
      const str = THREE.MathUtils.clamp(strKey + joyX, -1, 1);

      if (Math.abs(fwd) > 0.05 || Math.abs(str) > 0.05) {
        const targetYaw = inputState.yaw + Math.atan2(-str, -fwd);
        heroYaw = Math.atan2(Math.sin(targetYaw), Math.cos(targetYaw));
        hero.rotation.y = heroYaw;
        speed = THREE.MathUtils.damp(speed, maxSpeed * Math.min(1, Math.hypot(fwd, str)), 6, dt);
      } else {
        speed = THREE.MathUtils.damp(speed, 0, 7, dt);
      }

      if (inputState.jump && hero.position.y <= 0.02) {
        velY = CFG.heroType === 'car' ? 6.5 : 8.8;
        if (CFG.heroType === 'car') speed = Math.min(maxSpeed * 1.45, speed + 7);
        playTone(420, 0.16);
      }
      inputState.jump = false;

      velY -= 21 * dt;
      hero.position.y += velY * dt;
      if (hero.position.y < 0) {
        hero.position.y = 0;
        velY = 0;
      }

      _moveVec.set(-Math.sin(heroYaw), 0, -Math.cos(heroYaw)).multiplyScalar(speed * dt);
      const prevX = hero.position.x;
      const prevZ = hero.position.z;
      hero.position.x = THREE.MathUtils.clamp(hero.position.x + _moveVec.x, -48, 48);
      hero.position.z = THREE.MathUtils.clamp(hero.position.z + _moveVec.z, -48, 48);

      // Walk/stride animation on humanoid limbs
      const stride = performance.now() * 0.01;
      const legL = hero.getObjectByName('leftLeg');
      const legR = hero.getObjectByName('rightLeg');
      const armL = hero.getObjectByName('leftArm');
      const armR = hero.getObjectByName('rightArm');
      if (legL && legR) {
        const amp = Math.min(0.65, speed * 0.05);
        legL.rotation.x = Math.sin(stride) * amp;
        legR.rotation.x = -Math.sin(stride) * amp;
        if (armL && armR) {
          armL.rotation.x = -Math.sin(stride) * amp * 0.8;
          armR.rotation.x = Math.sin(stride) * amp * 0.8;
        }
      }

      // AABB obstacle collision
      _heroBox.setFromObject(hero);
      for (const ob of obstacles) {
        if (ob.isPassable) continue;
        ob.box.setFromObject(ob.mesh);
        if (_heroBox.intersectsBox(ob.box)) {
          hero.position.x = prevX;
          hero.position.z = prevZ;
          speed *= 0.25;
          playTone(160, 0.14, 'sawtooth');
          break;
        }
      }

      // AABB collectible pickups
      for (const pk of pickups) {
        if (!pk.active) {
          pk.respawn -= dt;
          if (pk.respawn <= 0) {
            pk.active = true;
            pk.mesh.visible = true;
          }
          continue;
        }
        pk.mesh.rotation.y += dt * 2.2;
        pk.mesh.position.y = pk.baseY + Math.sin(performance.now() * 0.003 + pk.phase) * 0.28;
        if (hero.position.distanceTo(pk.mesh.position) < 2.2) {
          pk.active = false;
          pk.mesh.visible = false;
          pk.respawn = 5.5;
          score += 100;
          if (scoreEl) scoreEl.textContent = String(score);
          playTone(680, 0.18, 'sine');
        }
      }

      if (speedEl) speedEl.textContent = String(Math.round(speed * 6));

      // Auto perspective camera follow
      const camYaw = inputState.yaw;
      if (CFG.cameraView === 'First-Person') {
        _camGoal.set(hero.position.x, hero.position.y + 1.85, hero.position.z);
        _lookGoal.set(hero.position.x - Math.sin(camYaw) * 8, hero.position.y + 1.5, hero.position.z - Math.cos(camYaw) * 8);
      } else if (CFG.cameraView === 'Isometric 3D') {
        _camGoal.set(hero.position.x + 12, hero.position.y + 13, hero.position.z + 12);
        _lookGoal.set(hero.position.x, hero.position.y + 1.0, hero.position.z);
      } else {
        const dist = CFG.cameraView === 'Chase Cam' ? 7.8 : 6.4;
        _camGoal.set(
          hero.position.x + Math.sin(camYaw) * dist,
          hero.position.y + 2.6 + inputState.pitch * 3.2,
          hero.position.z + Math.cos(camYaw) * dist
        );
        _lookGoal.set(hero.position.x, hero.position.y + 1.25, hero.position.z);
      }
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 8, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 8, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 8, dt);
      camera.lookAt(_lookGoal);
    }

    let emaFrameMs = 16.6;
    let activeDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    let lastAdaptiveCheck = performance.now();

    function tick() {
      const dt = Math.min(clock.getDelta(), 0.05);
      const rawMs = dt * 1000;
      emaFrameMs = emaFrameMs * 0.92 + rawMs * 0.08;
      if (!isSoftwareGl && performance.now() - lastAdaptiveCheck > 1500) {
        lastAdaptiveCheck = performance.now();
        const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
        const nextDpr = emaFrameMs > 25 ? Math.max(0.9, activeDpr - 0.15) : emaFrameMs < 15.5 ? Math.min(maxDpr, activeDpr + 0.1) : activeDpr;
        if (Math.abs(nextDpr - activeDpr) > 0.05) {
          activeDpr = nextDpr;
          renderer.setPixelRatio(activeDpr);
          renderer.setSize(window.innerWidth, window.innerHeight);
        }
      }
      ambientParticles.rotation.y += dt * 0.03;
      stepSimulation(dt);
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();
  </script>
</body>
</html>`;
}
