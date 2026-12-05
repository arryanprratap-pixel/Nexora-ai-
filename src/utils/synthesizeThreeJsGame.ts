import type { UniversalProjectState } from '../types/nexora';

interface ThemePalette {
  skyTop: string;
  skyBottom: string;
  fog: string;
  groundA: string;
  groundB: string;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  isDark: boolean;
}

function getThemePalette(state: UniversalProjectState): ThemePalette {
  const biome = state.worldBiome || 'city';
  if (biome === 'space') {
    return {
      skyTop: '#020617',
      skyBottom: '#0f172a',
      fog: '#090f24',
      groundA: '#1e1b4b',
      groundB: '#312e81',
      sunColor: '#bae6fd',
      sunIntensity: 1.9,
      hemiSky: '#67e8f9',
      hemiGround: '#1e1b4b',
      hemiIntensity: 1.1,
      isDark: true,
    };
  }
  if (biome === 'desert') {
    return {
      skyTop: '#0284c7',
      skyBottom: '#fde68a',
      fog: '#f5d08a',
      groundA: '#d97706',
      groundB: '#b45309',
      sunColor: '#fff7ed',
      sunIntensity: 2.6,
      hemiSky: '#fef3c7',
      hemiGround: '#78350f',
      hemiIntensity: 1.15,
      isDark: false,
    };
  }
  if (biome === 'snow_peak') {
    return {
      skyTop: '#1d4ed8',
      skyBottom: '#e0f2fe',
      fog: '#cfe8fa',
      groundA: '#e2e8f0',
      groundB: '#cbd5e1',
      sunColor: '#ffffff',
      sunIntensity: 2.4,
      hemiSky: '#e0f2fe',
      hemiGround: '#475569',
      hemiIntensity: 1.25,
      isDark: false,
    };
  }
  switch (state.themeMode) {
    case 'neon_night':
    case 'cyber':
      return {
        skyTop: '#050816',
        skyBottom: '#1e1b4b',
        fog: '#111633',
        groundA: '#0f172a',
        groundB: '#1e293b',
        sunColor: '#a5f3fc',
        sunIntensity: 1.65,
        hemiSky: '#67e8f9',
        hemiGround: '#1e1b4b',
        hemiIntensity: 1.15,
        isDark: true,
      };
    case 'sunset':
      return {
        skyTop: '#1e3a8a',
        skyBottom: '#fb923c',
        fog: '#ea8d5b',
        groundA: biome === 'stadium' ? '#2e6f33' : '#3f6212',
        groundB: biome === 'stadium' ? '#36803b' : '#4d7c0f',
        sunColor: '#fdba74',
        sunIntensity: 2.4,
        hemiSky: '#fde68a',
        hemiGround: '#451a03',
        hemiIntensity: 1.05,
        isDark: false,
      };
    case 'studio_dark':
      return {
        skyTop: '#0b1120',
        skyBottom: '#1e293b',
        fog: '#172033',
        groundA: '#1e293b',
        groundB: '#283548',
        sunColor: '#f8fafc',
        sunIntensity: 2.1,
        hemiSky: '#93c5fd',
        hemiGround: '#0f172a',
        hemiIntensity: 1.1,
        isDark: true,
      };
    case 'emerald':
      return {
        skyTop: '#0284c7',
        skyBottom: '#bae6fd',
        fog: '#93d5eb',
        groundA: '#2f6f36',
        groundB: '#3d8543',
        sunColor: '#fffbeb',
        sunIntensity: 2.45,
        hemiSky: '#e0f2fe',
        hemiGround: '#14532d',
        hemiIntensity: 1.15,
        isDark: false,
      };
    case 'studio_light':
    case 'daylight':
    default:
      return {
        skyTop: '#2563eb',
        skyBottom: '#dbeafe',
        fog: '#bfdcf7',
        groundA:
          biome === 'stadium'
            ? '#2d7a36'
            : biome === 'coastal'
              ? '#eab308'
              : state.category === 'racing'
                ? '#27303f'
                : '#3d7a3c',
        groundB:
          biome === 'stadium'
            ? '#388e3c'
            : biome === 'coastal'
              ? '#ca8a04'
              : state.category === 'racing'
                ? '#323e52'
                : '#4a8f48',
        sunColor: '#fff7ed',
        sunIntensity: 2.5,
        hemiSky: '#e0f2fe',
        hemiGround: '#334155',
        hemiIntensity: 1.2,
        isDark: false,
      };
  }
}

export function synthesizeCompleteThreeJsHtml(state: UniversalProjectState): string {
  const palette = getThemePalette(state);
  const safeTitle = state.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const subArchetype = state.subArchetype || 'supercar';
  const worldBiome = state.worldBiome || 'city';
  const isGtaCity = subArchetype === 'open_world_gta';
  const safeCategoryLabel =
    state.kind === 'video3d'
      ? '3D CINEMATIC SCENE'
      : isGtaCity
        ? 'OPEN-WORLD 3D CITY'
        : `${subArchetype.replace('_', ' ').toUpperCase()} 3D`;

  const configJson = JSON.stringify({
    title: state.title,
    category: state.category,
    subArchetype,
    worldBiome,
    kind: state.kind,
    themeMode: state.themeMode,
    cameraView: state.cameraView,
    difficulty: state.difficulty,
    weather: state.weather,
    primaryColor: state.primaryColor,
    accentColor: state.accentColor,
    playerSpeed: state.playerSpeed,
    enemyCount: state.enemyCount,
    hasBoostTrail: state.hasBoostTrail,
    hasCameraShake: state.hasCameraShake,
    hasComboMultiplier: state.hasComboMultiplier,
    palette,
  });

  const actionLabel = isGtaCity
    ? 'FIRE'
    : state.category === 'racing' || state.category === 'simulator'
      ? 'BOOST'
      : state.category === 'shooter'
        ? 'FIRE'
        : state.category === 'fighting'
          ? 'STRIKE'
          : state.category === 'sports'
            ? 'KICK'
            : 'JUMP';

  const summaryFeatures = state.upgrades.length
    ? `Upgrades: ${state.upgrades.join(', ')}`
    : `${subArchetype.replace('_', ' ')} · ${worldBiome} · Sculpted PBR 3D`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${safeTitle}</title>
  <!-- SUMMARY: Ultra-realistic zero-credit ${safeTitle} (${summaryFeatures}) -->
  <style>
    * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
      background: ${palette.skyTop};
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      color: #f8fafc;
      touch-action: none;
    }
    canvas:not(.gta-minimap) { position: fixed; inset: 0; display: block; width: 100%; height: 100%; z-index: 0; }
    .hud-top {
      position: fixed; top: 14px; left: 16px; right: 16px; z-index: 20;
      display: none; align-items: flex-start; justify-content: space-between; pointer-events: none;
    }
    body[data-state="playing"] .hud-top { display: flex; }
    .hud-cluster {
      display: flex; gap: 18px; align-items: baseline;
      background: rgba(9, 13, 24, 0.76); border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 12px; padding: 8px 14px; pointer-events: auto;
    }
    .metric { display: flex; flex-direction: column; }
    .metric-kicker {
      font-size: 10px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: #94a3b8;
    }
    .metric-val {
      font-size: 22px; font-weight: 800; line-height: 1.05;
      font-variant-numeric: tabular-nums; color: #ffffff;
    }
    .hp-bar-wrap {
      width: 112px; height: 8px; border-radius: 99px;
      background: rgba(255, 255, 255, 0.16); overflow: hidden; margin-top: 6px;
    }
    .hp-bar-fill {
      width: 100%; height: 100%; background: linear-gradient(90deg, #10b981, #34d399);
      transition: width 0.15s ease;
    }
    .hud-actions { display: flex; gap: 8px; pointer-events: auto; }
    .icon-btn {
      width: 36px; height: 36px; border-radius: 10px; cursor: pointer;
      background: rgba(9, 13, 24, 0.78); border: 1px solid rgba(255, 255, 255, 0.18);
      color: #f8fafc; font-weight: 700; font-size: 12px;
      display: grid; place-items: center;
    }
    .icon-btn:hover { background: rgba(30, 41, 59, 0.95); }
    .gta-minimap {
      position: fixed; top: 62px; right: 16px; left: auto; bottom: auto; width: 92px; height: 92px; z-index: 20;
      border-radius: 14px; border: 2px solid rgba(255, 255, 255, 0.34);
      background: rgba(15, 23, 42, 0.92); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
      display: none; pointer-events: none;
    }
    body[data-state="playing"].is-gta .gta-minimap { display: block; }
    .prompt-toast {
      position: fixed; bottom: 112px; left: 50%; transform: translateX(-50%); z-index: 23;
      padding: 6px 14px; border-radius: 99px; font-size: 12px; font-weight: 700;
      background: rgba(9, 13, 24, 0.84); border: 1px solid rgba(255, 255, 255, 0.22);
      color: #fde047; opacity: 0; pointer-events: none; transition: opacity 0.18s ease; white-space: nowrap;
    }
    .crosshair {
      position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
      width: 22px; height: 22px; pointer-events: none; z-index: 15; display: none;
    }
    body[data-state="playing"].is-shooter .crosshair { display: block; }
    .crosshair::before, .crosshair::after {
      content: ''; position: absolute; background: rgba(255, 255, 255, 0.9);
      box-shadow: 0 0 6px ${state.accentColor};
    }
    .crosshair::before { left: 10px; top: 2px; width: 2px; height: 18px; }
    .crosshair::after { top: 10px; left: 2px; width: 18px; height: 2px; }
    .overlay-screen {
      position: fixed; inset: 0; z-index: 30;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 24px; text-align: center;
      background: linear-gradient(180deg, rgba(6, 10, 20, 0.25), rgba(6, 10, 20, 0.78));
    }
    body[data-state="playing"] #start-screen,
    body[data-state="gameover"] #start-screen { display: none; }
    #gameover-screen { display: none; }
    body[data-state="gameover"] #gameover-screen { display: flex; }
    .title-kicker {
      font-size: 11px; font-weight: 700; letter-spacing: 0.14em;
      color: ${state.accentColor}; margin-bottom: 10px; text-transform: uppercase;
    }
    .title-h1 {
      margin: 0; font-size: clamp(2rem, 5vw, 3.6rem); font-weight: 800;
      line-height: 1.05; letter-spacing: -0.02em; color: #ffffff;
      text-shadow: 0 6px 24px rgba(0, 0, 0, 0.65); max-width: 16ch;
    }
    .title-sub {
      margin: 12px 0 24px; max-width: 460px; font-size: 14px; line-height: 1.5; color: #e2e8f0;
      text-shadow: 0 2px 10px rgba(0,0,0,0.55);
    }
    .primary-cta {
      border: 0; border-radius: 14px; padding: 14px 32px; cursor: pointer;
      background: ${state.primaryColor}; color: #ffffff; font-size: 15px; font-weight: 800;
      letter-spacing: 0.02em; box-shadow: 0 12px 28px rgba(0, 0, 0, 0.4);
      transition: transform 0.14s ease, filter 0.14s ease;
    }
    .primary-cta:hover { transform: translateY(-2px); filter: brightness(1.08); }
    .controls-hint {
      position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
      font-size: 12px; color: rgba(226, 232, 240, 0.9); white-space: nowrap;
      text-shadow: 0 2px 8px rgba(0,0,0,0.6);
    }
    .banner-flash {
      position: fixed; top: 76px; left: 50%; transform: translateX(-50%);
      z-index: 21; font-size: 18px; font-weight: 900; letter-spacing: 0.08em;
      color: ${state.accentColor}; text-shadow: 0 4px 16px rgba(0,0,0,0.75);
      pointer-events: none; opacity: 0; transition: opacity 0.2s ease;
    }
    .touch-controls {
      position: fixed; inset: 0; z-index: 22; pointer-events: none; display: none;
    }
    body[data-state="playing"] .touch-controls { display: block; }
    #thumbstick-zone {
      position: fixed; left: 22px; bottom: 22px; width: 112px; height: 112px;
      border-radius: 50%; background: rgba(15, 23, 42, 0.48);
      border: 2px solid rgba(255, 255, 255, 0.26); pointer-events: auto;
    }
    #thumbstick-knob {
      position: absolute; left: 50%; top: 50%; width: 44px; height: 44px;
      margin-left: -22px; margin-top: -22px; border-radius: 50%;
      background: rgba(255, 255, 255, 0.9); box-shadow: 0 4px 12px rgba(0,0,0,0.45);
    }
    .action-pad {
      position: fixed; right: 22px; bottom: 28px; display: flex; gap: 12px; pointer-events: auto;
    }
    .action-button {
      min-width: 72px; height: 72px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.32);
      background: ${state.primaryColor}; color: #fff; font-weight: 800; font-size: 12px;
      letter-spacing: 0.05em; cursor: pointer; box-shadow: 0 8px 20px rgba(0,0,0,0.45);
    }
    .action-button.secondary {
      min-width: 56px; height: 56px; align-self: flex-end; background: rgba(15, 23, 42, 0.8);
    }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
      }
    }
  </script>
</head>
<body data-state="title" class="${state.category === 'shooter' ? 'is-shooter' : ''} ${isGtaCity ? 'is-gta' : ''}">
  <div class="hud-top">
    <div class="hud-cluster">
      <div class="metric">
        <span class="metric-kicker">${isGtaCity ? '$ CASH' : state.category === 'sports' ? 'GOALS / PTS' : state.kind === 'video3d' ? 'SHOT' : 'SCORE'}</span>
        <span class="metric-val" id="hud-score">0</span>
      </div>
      <div class="metric">
        <span class="metric-kicker" id="hud-stat-label">${isGtaCity ? 'WANTED' : state.category === 'racing' ? 'KM/H' : state.category === 'sports' ? 'GOALS' : state.hasComboMultiplier ? 'COMBO' : 'WAVE'}</span>
        <span class="metric-val" id="hud-stat-val">${isGtaCity ? '☆☆☆☆☆' : state.category === 'racing' ? '0' : state.category === 'sports' ? '0' : '1x'}</span>
      </div>
      <div class="metric">
        <span class="metric-kicker">${isGtaCity ? 'HEALTH' : 'INTEGRITY'}</span>
        <div class="hp-bar-wrap"><div class="hp-bar-fill" id="hud-hp-fill"></div></div>
      </div>
    </div>
    <div class="hud-actions">
      <button type="button" class="icon-btn" id="mute-button" title="Mute Sound [M]">SFX</button>
      <button type="button" class="icon-btn" id="restart-button" title="Restart [R]">RST</button>
    </div>
  </div>

  <canvas id="gta-minimap" class="gta-minimap" width="92" height="92" aria-label="City radar minimap"></canvas>
  <div id="prompt-toast" class="prompt-toast"></div>
  <div id="banner-flash" class="banner-flash"></div>
  <div class="crosshair" aria-hidden="true"></div>

  <div id="start-screen" class="overlay-screen">
    <div class="title-kicker">${safeCategoryLabel} · ${worldBiome.toUpperCase()} WORLD</div>
    <h1 class="title-h1">${safeTitle}</h1>
    <p class="title-sub">${
      state.kind === 'video3d'
        ? 'Ultra-realistic 3D showcase with sculpted PBR models, atmospheric lighting, and dynamic camera choreography.'
        : isGtaCity
          ? 'Explore the 3D open-world city on foot, press F (or tap CAR) near any parked vehicle to drive, collect cash stacks, and evade police cruisers.'
          : state.category === 'sports'
            ? 'Dribble with WASD / Arrow keys or thumbstick and press Space (KICK) to fire the ball past defenders into the 3D goal.'
            : state.category === 'shooter'
              ? 'Move with WASD / Arrows, steer aim left/right, and press Space (or tap FIRE) to blast patrolling drones and mechs.'
              : 'WASD / Arrow keys to steer & move, Space to trigger actions, or use the virtual thumbstick on mobile.'
    }</p>
    <button type="button" id="start-btn" class="primary-cta" data-start="true">
      ${state.kind === 'video3d' ? 'Watch 3D Scene' : 'Play Now'}
    </button>
    <div class="controls-hint">${isGtaCity ? 'WASD Move/Drive · F Enter/Exit Car · Space Fire/Nitro · R Restart' : `WASD / Arrows Move · Space ${actionLabel} · M Mute · R Restart`}</div>
  </div>

  <div id="gameover-screen" class="overlay-screen">
    <div class="title-kicker">${isGtaCity ? 'WASTED' : 'RUN COMPLETE'}</div>
    <h1 class="title-h1">${isGtaCity ? 'Cash Stashed: $' : 'Final Score: '}<span id="final-score">0</span></h1>
    <p class="title-sub">Best run: <span id="best-score">0</span> pts</p>
    <button type="button" id="play-again-btn" class="primary-cta">Play Again</button>
  </div>

  <div class="touch-controls">
    <div id="thumbstick-zone" class="thumbstick"><div id="thumbstick-knob"></div></div>
    <div class="action-pad">
      <button type="button" id="secondary-btn" class="action-button secondary">${isGtaCity ? 'CAR' : 'DASH'}</button>
      <button type="button" id="action-button" class="action-button">${actionLabel}</button>
    </div>
  </div>

  <script type="module">
    import * as THREE from 'three';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const CFG = ${configJson};
    if (CFG.category === 'shooter') document.body.classList.add('is-shooter');

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const label = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(label);
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CFG.palette.skyBottom);
    scene.fog = new THREE.FogExp2(CFG.palette.fog, CFG.weather === 'mist' ? 0.018 : CFG.worldBiome === 'space' ? 0.005 : 0.009);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 320);
    camera.position.set(0, 5.8, 11.5);
    scene.add(camera);

    // Atmospheric Sky Dome + Solar/Moon Disc
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 32; skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d');
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, CFG.palette.skyTop);
    grad.addColorStop(0.75, CFG.palette.skyBottom);
    grad.addColorStop(1, CFG.palette.fog);
    sctx.fillStyle = grad; sctx.fillRect(0, 0, 32, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(210, 24, 14),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    ));

    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(10, 24),
      new THREE.MeshBasicMaterial({ color: CFG.palette.sunColor, fog: false })
    );
    sunDisc.position.set(55, 72, -135);
    sunDisc.lookAt(0, 0, 0);
    scene.add(sunDisc);

    // Space Starfield & Ringed Planet
    if (CFG.worldBiome === 'space' || CFG.palette.isDark) {
      const starGeo = new THREE.BufferGeometry();
      const starPos = new Float32Array(360 * 3);
      for (let i = 0; i < 360; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.48;
        const r = 155 + Math.random() * 25;
        starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
        starPos[i * 3 + 1] = Math.cos(phi) * r;
        starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#e2e8f0', size: 1.1, fog: false })));
    }
    if (CFG.worldBiome === 'space') {
      const planetGrp = new THREE.Group();
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(18, 28, 20),
        new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.72, metalness: 0.1 })
      );
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(24, 34, 40),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', side: THREE.DoubleSide, transparent: true, opacity: 0.62, roughness: 0.5 })
      );
      ring.rotation.x = Math.PI * 0.42;
      planetGrp.add(planet, ring);
      planetGrp.position.set(-48, 42, -110);
      scene.add(planetGrp);
    }

    // 3-Point Warm/Cool Studio Lighting
    const hemi = new THREE.HemisphereLight(CFG.palette.hemiSky, CFG.palette.hemiGround, CFG.palette.hemiIntensity);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(CFG.palette.sunColor, CFG.palette.sunIntensity);
    sun.position.set(24, 38, 20);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -32; sun.shadow.camera.right = 32;
    sun.shadow.camera.top = 32; sun.shadow.camera.bottom = -32;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight(CFG.accentColor, 0.75);
    rimLight.position.set(-20, 14, -22);
    scene.add(rimLight);

    // High-Res 512x512 Procedural Albedo + Bump PBR Ground Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;
    function createGroundTextures() {
      const c = document.createElement('canvas');
      const b = document.createElement('canvas');
      c.width = b.width = 512; c.height = b.height = 512;
      const ctx = c.getContext('2d');
      const bctx = b.getContext('2d');

      ctx.fillStyle = CFG.palette.groundA;
      ctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, 512, 512);

      // Micro-grain surface detail
      for (let i = 0; i < 1100; i++) {
        const x = Math.random() * 512, y = Math.random() * 512;
        const sz = 2 + Math.random() * 7;
        ctx.fillStyle = i % 3 === 0 ? CFG.palette.groundB : 'rgba(255,255,255,0.04)';
        ctx.fillRect(x, y, sz, sz);
        bctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
        bctx.fillRect(x, y, sz, sz);
      }

      if (CFG.category === 'racing' || CFG.category === 'runner') {
        // Multi-lane asphalt highway + reflective curbs + shoulder stripes
        ctx.fillStyle = '#171f2e';
        ctx.fillRect(108, 0, 296, 512);
        // Asphalt micro aggregate
        for (let i = 0; i < 1600; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(112 + Math.random() * 288, Math.random() * 512, 2, 2);
        }
        // Red & white racing curbs
        for (let y = 0; y < 512; y += 32) {
          ctx.fillStyle = (y / 32) % 2 === 0 ? '#ef4444' : '#f8fafc';
          ctx.fillRect(102, y, 10, 32);
          ctx.fillRect(400, y, 10, 32);
        }
        // Lane dividers
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(116, 0, 4, 512);
        ctx.fillRect(392, 0, 4, 512);
        ctx.fillStyle = CFG.accentColor;
        for (let y = 0; y < 512; y += 64) {
          ctx.fillRect(204, y, 5, 34);
          ctx.fillRect(303, y, 5, 34);
        }
      } else if (CFG.worldBiome === 'stadium') {
        for (let y = 0; y < 512; y += 64) {
          ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
          ctx.fillRect(0, y, 512, 64);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 4;
        ctx.strokeRect(24, 24, 464, 464);
        ctx.beginPath(); ctx.arc(256, 256, 68, 0, Math.PI * 2); ctx.stroke();
      } else if (CFG.worldBiome === 'cyber_grid' || CFG.worldBiome === 'colosseum') {
        ctx.strokeStyle = CFG.worldBiome === 'cyber_grid' ? CFG.accentColor : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        for (let k = 0; k <= 512; k += 64) {
          ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 512); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(512, k); ctx.stroke();
          bctx.strokeStyle = '#383838'; bctx.lineWidth = 3;
          bctx.beginPath(); bctx.moveTo(k, 0); bctx.lineTo(k, 512); bctx.stroke();
          bctx.beginPath(); bctx.moveTo(0, k); bctx.lineTo(512, k); bctx.stroke();
        }
      }

      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = maxAniso;

      const bump = new THREE.CanvasTexture(b);
      bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

      const repX = CFG.category === 'racing' || CFG.category === 'runner' || CFG.worldBiome === 'stadium' ? 1 : 16;
      const repY = CFG.worldBiome === 'stadium' ? 1 : 20;
      map.repeat.set(repX, repY);
      bump.repeat.set(repX, repY);
      return { map, bump };
    }

    const { map: groundTex, bump: groundBump } = createGroundTextures();
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: groundBump,
      bumpScale: 0.14,
      color: 0xffffff,
      roughness: CFG.weather === 'rain' ? 0.22 : CFG.worldBiome === 'snow_peak' ? 0.45 : 0.82,
      metalness: CFG.weather === 'rain' ? 0.38 : 0.08,
    });
    const groundW = CFG.worldBiome === 'stadium' ? 74 : 260;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundW, groundW), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = !isSoftwareGl;
    scene.add(ground);

    const isGtaCity = CFG.subArchetype === 'open_world_gta';
    let roadTex = null;
    if (isGtaCity) {
      // Intersecting Open-World City Avenue Asphalt + Crosswalks + Sidewalk Blocks
      const ac = document.createElement('canvas');
      ac.width = 256; ac.height = 256;
      const actx = ac.getContext('2d');
      actx.fillStyle = '#1f2937';
      actx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        actx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.14)';
        actx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
      actx.fillStyle = '#e2e8f0';
      actx.fillRect(8, 0, 4, 256);
      actx.fillRect(244, 0, 4, 256);
      actx.fillStyle = '#facc15';
      for (let y = 0; y < 256; y += 44) actx.fillRect(125, y, 6, 24);
      const aveTex = new THREE.CanvasTexture(ac);
      aveTex.colorSpace = THREE.SRGBColorSpace;
      aveTex.wrapS = aveTex.wrapT = THREE.RepeatWrapping;
      aveTex.repeat.set(1, 14);
      const aveMat = new THREE.MeshStandardMaterial({ map: aveTex, roughness: CFG.weather === 'rain' ? 0.2 : 0.72, metalness: 0.1 });
      const avenues = [-54, -18, 18, 54];
      avenues.forEach((pos) => {
        const ns = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 188), aveMat);
        ns.rotation.x = -Math.PI / 2;
        ns.position.set(pos, 0.02, 0);
        ns.receiveShadow = !isSoftwareGl;
        const ew = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 188), aveMat);
        ew.rotation.x = -Math.PI / 2;
        ew.rotation.z = Math.PI / 2;
        ew.position.set(0, 0.025, pos);
        ew.receiveShadow = !isSoftwareGl;
        scene.add(ns, ew);
      });
    } else if (CFG.category === 'racing' || CFG.category === 'runner') {
      const rc = document.createElement('canvas');
      rc.width = 512; rc.height = 512;
      const rctx = rc.getContext('2d');
      rctx.fillStyle = '#182030';
      rctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2400; i++) {
        rctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
        rctx.fillRect(16 + Math.random() * 480, Math.random() * 512, 2, 2);
      }
      for (let y = 0; y < 512; y += 32) {
        rctx.fillStyle = (y / 32) % 2 === 0 ? '#ef4444' : '#f8fafc';
        rctx.fillRect(0, y, 16, 32);
        rctx.fillRect(496, y, 16, 32);
      }
      rctx.fillStyle = '#e2e8f0';
      rctx.fillRect(22, 0, 5, 512);
      rctx.fillRect(485, 0, 5, 512);
      rctx.fillStyle = CFG.themeMode === 'daylight' ? '#f8fafc' : CFG.accentColor;
      for (let y = 0; y < 512; y += 64) {
        rctx.fillRect(172, y, 7, 34);
        rctx.fillRect(333, y, 7, 34);
      }
      roadTex = new THREE.CanvasTexture(rc);
      roadTex.colorSpace = THREE.SRGBColorSpace;
      roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
      roadTex.anisotropy = maxAniso;
      roadTex.repeat.set(1, 22);
      const roadMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(25, 260),
        new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: CFG.weather === 'rain' ? 0.16 : 0.62,
          metalness: CFG.weather === 'rain' ? 0.42 : 0.12,
        })
      );
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.position.y = 0.018;
      roadMesh.receiveShadow = !isSoftwareGl;
      scene.add(roadMesh);
    }

    if (CFG.worldBiome === 'coastal') {
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: '#0284c7',
        roughness: 0.14,
        metalness: 0.15,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.86,
      });
      const ocean = new THREE.Mesh(new THREE.RingGeometry(24, 150, 48), waterMat);
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.y = 0.04;
      scene.add(ocean);
    }

    // Procedural Lit Building Window Texture
    function createWindowTex() {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 256;
      const wctx = cv.getContext('2d');
      wctx.fillStyle = CFG.palette.isDark ? '#0f172a' : '#334155';
      wctx.fillRect(0, 0, 128, 256);
      for (let r = 8; r < 248; r += 18) {
        for (let col = 10; col < 118; col += 20) {
          const lit = Math.random() > 0.35;
          wctx.fillStyle = lit ? (Math.random() > 0.25 ? '#bae6fd' : '#fde68a') : '#1e293b';
          wctx.fillRect(col, r, 12, 11);
        }
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
    const windowTex = createWindowTex();

    // Web Audio Synthesizer (Zero External Files)
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let audioCtx = null;
    let isMuted = false;
    function playTone(freq, dur, type = 'triangle', gainVal = 0.08) {
      if (isMuted || !AudioCtx) return;
      try {
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.5), audioCtx.currentTime + dur);
        g.gain.setValueAtTime(gainVal, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + dur);
      } catch {}
    }

    // Sculpted Multi-Part Wheel Helper (Torus Tire + Metallic Spoke Rim)
    function makeWheel() {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.13, 12, 22),
        new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.9, metalness: 0.05 })
      );
      tire.rotation.y = Math.PI / 2;
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.2, 14),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.22, metalness: 0.92 })
      );
      rim.rotation.z = Math.PI / 2;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: CFG.accentColor, roughness: 0.35, metalness: 0.8 })
      );
      disc.rotation.z = Math.PI / 2;
      wg.add(tire, rim, disc);
      return wg;
    }

    // Sculpted Street / Police Vehicle Builder (Reusable for GTA Traffic, Parked Cars & Police Cruisers)
    function makeStreetCar(bodyColor, isCop = false) {
      const cg = new THREE.Group();
      const wheels = [];
      const side = new THREE.Shape();
      side.moveTo(-2.05, 0.22);
      side.lineTo(-2.0, 0.56);
      side.quadraticCurveTo(-1.35, 0.72, -0.72, 0.76);
      side.quadraticCurveTo(-0.2, 1.24, 0.45, 1.22);
      side.quadraticCurveTo(1.2, 1.15, 1.9, 0.8);
      side.lineTo(2.04, 0.44);
      side.lineTo(1.88, 0.22);
      side.closePath();
      const cGeo = new THREE.ExtrudeGeometry(side, { depth: 1.66, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 2 });
      cGeo.center();
      cGeo.rotateY(Math.PI / 2);
      const paintMat = new THREE.MeshPhysicalMaterial({ color: bodyColor, metalness: 0.72, roughness: 0.2, clearcoat: 1.0 });
      const body = new THREE.Mesh(cGeo, paintMat);
      body.position.y = 0.66;
      body.castShadow = !isSoftwareGl;
      cg.add(body);

      const canopyGeo = new THREE.SphereGeometry(0.72, 16, 12);
      canopyGeo.scale(1.0, 0.54, 1.48);
      const canopy = new THREE.Mesh(canopyGeo, new THREE.MeshPhysicalMaterial({ color: '#0f172a', metalness: 0.2, roughness: 0.08, clearcoat: 1.0 }));
      canopy.position.set(0, 1.0, 0.08);
      cg.add(canopy);

      const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
      [-0.6, 0.6].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.1), headMat);
        hl.position.set(lx, 0.54, -2.06);
        cg.add(hl);
      });
      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.08), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      tail.position.set(0, 0.68, 2.06);
      cg.add(tail);

      let sirenA = null, sirenB = null;
      if (isCop) {
        const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.36, 1.4), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }));
        doorStripe.position.set(0, 0.62, 0.05);
        sirenA = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        sirenA.position.set(-0.26, 1.38, 0.08);
        sirenB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: '#3b82f6' }));
        sirenB.position.set(0.26, 1.38, 0.08);
        cg.add(doorStripe, sirenA, sirenB);
      }

      [[-0.94, 0.4, -1.26], [0.94, 0.4, -1.26], [-0.94, 0.4, 1.26], [0.94, 0.4, 1.26]].forEach(([wx, wy, wz]) => {
        const w = makeWheel();
        w.position.set(wx, wy, wz);
        cg.add(w);
        wheels.push(w);
      });
      return { group: cg, wheels, sirenA, sirenB };
    }

    // Build Sculpted Composite 3D Hero Assembly (Zero plain boxes!)
    const heroParts = { leftArm: null, rightArm: null, leftLeg: null, rightLeg: null, wheels: [], weapon: null, flame: null };
    function buildHeroModel() {
      const g = new THREE.Group();
      const shadowDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.3, 24),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false })
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.025;
      g.add(shadowDisc);

      if (CFG.category === 'racing' || CFG.subArchetype === 'supercar' || CFG.subArchetype === 'open_world_drive') {
        // Sculpted ExtrudeGeometry Aerodynamic Supercar Silhouette
        const side = new THREE.Shape();
        side.moveTo(-2.15, 0.22);
        side.lineTo(-2.12, 0.56);
        side.quadraticCurveTo(-1.45, 0.72, -0.78, 0.76);
        side.quadraticCurveTo(-0.22, 1.24, 0.45, 1.22);
        side.quadraticCurveTo(1.25, 1.15, 1.98, 0.82);
        side.lineTo(2.12, 0.45);
        side.lineTo(1.95, 0.22);
        side.closePath();

        const chassisGeo = new THREE.ExtrudeGeometry(side, {
          depth: 1.72,
          bevelEnabled: true,
          bevelThickness: 0.12,
          bevelSize: 0.08,
          bevelSegments: 3,
        });
        chassisGeo.center();
        chassisGeo.rotateY(Math.PI / 2); // align car nose toward -Z

        const paintMat = new THREE.MeshPhysicalMaterial({
          color: CFG.primaryColor,
          metalness: 0.75,
          roughness: 0.18,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
        });
        const chassis = new THREE.Mesh(chassisGeo, paintMat);
        chassis.position.y = 0.68;
        chassis.castShadow = !isSoftwareGl;
        g.add(chassis);

        // Glass Cockpit Canopy
        const canopyGeo = new THREE.SphereGeometry(0.76, 20, 14);
        canopyGeo.scale(1.02, 0.55, 1.55);
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: '#0b1322',
          metalness: 0.15,
          roughness: 0.06,
          clearcoat: 1.0,
        });
        const canopy = new THREE.Mesh(canopyGeo, glassMat);
        canopy.position.set(0, 1.02, 0.1);
        g.add(canopy);

        // Front Carbon Splitter & Rear GT Wing
        const carbonMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.82, roughness: 0.34 });
        const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.07, 0.42), carbonMat);
        splitter.position.set(0, 0.26, -2.06);
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.08, 0.38), carbonMat);
        wing.position.set(0, 1.28, 1.92);
        wing.rotation.x = 0.14;
        [-0.58, 0.58].forEach((sx) => {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.18), carbonMat);
          strut.position.set(sx, 1.08, 1.88);
          g.add(strut);
        });
        g.add(splitter, wing);

        // Dual Projector LED Headlights & Full-Width Tail Bar
        const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
        [-0.64, 0.64].forEach((lx) => {
          const hl = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.16, 4, 8), headMat);
          hl.rotation.z = Math.PI / 2;
          hl.position.set(lx, 0.56, -2.14);
          g.add(hl);
        });
        const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.09, 0.08), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        tailBar.position.set(0, 0.72, 2.15);
        g.add(tailBar);

        [[-0.96, 0.42, -1.32], [0.96, 0.42, -1.32], [-0.96, 0.42, 1.32], [0.96, 0.42, 1.32]].forEach(([wx, wy, wz]) => {
          const w = makeWheel();
          w.position.set(wx, wy, wz);
          g.add(w);
          heroParts.wheels.push(w);
        });
      } else if (CFG.subArchetype === 'flight_sim' || CFG.subArchetype === 'space_shooter') {
        // Sculpted Starfighter / Supersonic Jet
        const fusePts = [
          new THREE.Vector2(0.01, -2.3),
          new THREE.Vector2(0.32, -1.2),
          new THREE.Vector2(0.48, 0.2),
          new THREE.Vector2(0.36, 1.7),
          new THREE.Vector2(0.24, 2.0),
        ];
        const fuseGeo = new THREE.LatheGeometry(fusePts, 18);
        fuseGeo.rotateX(Math.PI / 2);
        const hullMat = new THREE.MeshPhysicalMaterial({ color: CFG.primaryColor, metalness: 0.85, roughness: 0.2, clearcoat: 0.9 });
        const fuse = new THREE.Mesh(fuseGeo, hullMat);
        fuse.position.y = 1.4;
        g.add(fuse);

        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, -0.6);
        wingShape.lineTo(2.35, 1.15);
        wingShape.lineTo(2.35, 1.55);
        wingShape.lineTo(0, 1.2);
        wingShape.closePath();
        const rWingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
        rWingGeo.rotateX(Math.PI / 2);
        const wingMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.78, roughness: 0.28 });
        const rWing = new THREE.Mesh(rWingGeo, wingMat);
        rWing.position.set(0, 1.38, 0);
        const lWing = rWing.clone();
        lWing.scale.x = -1;
        g.add(rWing, lWing);

        const canopy = new THREE.Mesh(
          new THREE.SphereGeometry(0.38, 16, 12),
          new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', metalness: 0.2, roughness: 0.08, clearcoat: 1 })
        );
        canopy.scale.set(0.85, 0.65, 2.1);
        canopy.position.set(0, 1.72, -0.45);
        g.add(canopy);

        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.26, 1.2, 12),
          new THREE.MeshBasicMaterial({ color: CFG.accentColor, transparent: true, opacity: 0.85 })
        );
        flame.rotation.x = Math.PI / 2;
        flame.position.set(0, 1.4, 2.55);
        g.add(flame);
        heroParts.flame = flame;
      } else {
        // Sculpted Articulated Warrior / Cyber Hero Rig
        const armorMat = new THREE.MeshPhysicalMaterial({ color: CFG.primaryColor, metalness: 0.62, roughness: 0.28, clearcoat: 0.6 });
        const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.75, roughness: 0.35 });
        const visorMat = new THREE.MeshStandardMaterial({ color: CFG.accentColor, emissive: CFG.accentColor, emissiveIntensity: 1.5 });

        const torsoPts = [
          new THREE.Vector2(0.26, 0),
          new THREE.Vector2(0.32, 0.35),
          new THREE.Vector2(0.46, 0.88),
          new THREE.Vector2(0.36, 1.04),
          new THREE.Vector2(0.01, 1.06),
        ];
        const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);
        const torso = new THREE.Mesh(torsoGeo, armorMat);
        torso.scale.set(1.05, 1.0, 0.72);
        torso.position.y = 0.88;
        torso.castShadow = !isSoftwareGl;
        g.add(torso);

        // Pauldrons + Helmet + Visor
        [-0.52, 0.52].forEach((px) => {
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), armorMat);
          p.scale.set(1.1, 0.8, 1.0);
          p.position.set(px, 1.78, 0);
          g.add(p);
        });
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 14), trimMat);
        helm.position.y = 2.18;
        const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.12, 16, 1, false, -0.8, 1.6), visorMat);
        visor.position.set(0, 2.2, -0.05);
        visor.rotation.y = Math.PI;
        g.add(helm, visor);

        // Articulated Limbs
        const armGeo = new THREE.CapsuleGeometry(0.11, 0.48, 6, 10);
        const legGeo = new THREE.CapsuleGeometry(0.13, 0.56, 6, 10);

        const lArm = new THREE.Group(); lArm.position.set(-0.56, 1.72, 0);
        const lArmM = new THREE.Mesh(armGeo, trimMat); lArmM.position.y = -0.32; lArm.add(lArmM);
        const rArm = new THREE.Group(); rArm.position.set(0.56, 1.72, 0);
        const rArmM = new THREE.Mesh(armGeo, trimMat); rArmM.position.y = -0.32; rArm.add(rArmM);

        if (CFG.category === 'fighting') {
          const blade = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 1.25, 0.14),
            new THREE.MeshStandardMaterial({ color: CFG.accentColor, emissive: CFG.accentColor, emissiveIntensity: 1.4, metalness: 0.8, roughness: 0.15 })
          );
          blade.position.set(0, -0.58, -0.55);
          blade.rotation.x = Math.PI / 2.2;
          rArm.add(blade);
          heroParts.weapon = rArm;
        } else if (CFG.category === 'shooter' || isGtaCity) {
          const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.72), trimMat);
          rifle.position.set(0, -0.45, -0.3);
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), visorMat);
          barrel.rotation.x = Math.PI / 2;
          barrel.position.set(0, -0.44, -0.72);
          rArm.add(rifle, barrel);
          heroParts.weapon = rArm;
        }

        const lLeg = new THREE.Group(); lLeg.position.set(-0.22, 0.9, 0);
        const lLegM = new THREE.Mesh(legGeo, trimMat); lLegM.position.y = -0.42; lLeg.add(lLegM);
        const rLeg = new THREE.Group(); rLeg.position.set(0.22, 0.9, 0);
        const rLegM = new THREE.Mesh(legGeo, trimMat); rLegM.position.y = -0.42; rLeg.add(rLegM);

        g.add(lArm, rArm, lLeg, rLeg);
        heroParts.leftArm = lArm; heroParts.rightArm = rArm;
        heroParts.leftLeg = lLeg; heroParts.rightLeg = rLeg;
      }
      return g;
    }

    const hero = buildHeroModel();
    scene.add(hero);

    // Optional First-Person Blaster Viewmodel attached to Camera
    let fpsBlaster = null;
    if (CFG.cameraView === 'First-Person' && CFG.category === 'shooter') {
      fpsBlaster = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.11, 0.56),
        new THREE.MeshPhysicalMaterial({ color: '#1e293b', metalness: 0.88, roughness: 0.22, clearcoat: 0.7 })
      );
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, 0.46, 12),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.92, roughness: 0.18 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, -0.34);
      const glowStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.025, 0.38),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      glowStrip.position.set(0, 0.068, -0.08);
      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.01, 8, 16),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      muzzleRing.position.set(0, 0.02, -0.57);
      fpsBlaster.add(body, barrel, glowStrip, muzzleRing);
      fpsBlaster.position.set(0.28, -0.24, -0.66);
      camera.add(fpsBlaster);
      hero.visible = false;
    }

    // Build Rich Multi-Part World Scenery & Perimeter Architecture
    const bldgMat = new THREE.MeshStandardMaterial({ map: windowTex, color: 0xffffff, roughness: 0.45, metalness: 0.35 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: CFG.worldBiome === 'desert' ? '#b45309' : '#475569', roughness: 0.85, metalness: 0.08 });
    const barkMat = new THREE.MeshStandardMaterial({ color: '#713f12', roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: CFG.worldBiome === 'snow_peak' ? '#cbd5e1' : '#15803d', roughness: 0.78 });

    const cityColliders = [];
    const parkedCars = [];

    if (isGtaCity) {
      // Open-World City Blocks with Skyscrapers, Palms, Sidewalks, Streetlamps & Enterable Cars
      const curbMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 });
      const blockCenters = [-72, -36, 0, 36, 72];
      let bIdx = 0;
      for (const bx of blockCenters) {
        for (const bz of blockCenters) {
          if (bx === 0 && bz === 0) continue; // Keep central intersection plaza wide open
          bIdx++;
          const plaza = new THREE.Mesh(new THREE.BoxGeometry(22, 0.24, 22), curbMat);
          plaza.position.set(bx, 0.12, bz);
          plaza.receiveShadow = !isSoftwareGl;
          scene.add(plaza);

          const h = 11 + (bIdx % 5) * 4.5;
          const w = 11 + (bIdx % 3) * 2.5;
          const tint = ['#38bdf8', '#f472b6', '#fbbf24', '#a78bfa', '#34d399'][bIdx % 5];
          const tower = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, w),
            new THREE.MeshStandardMaterial({ map: windowTex, color: 0xffffff, roughness: 0.4, metalness: 0.35 })
          );
          tower.position.set(bx, h / 2 + 0.24, bz);
          tower.castShadow = !isSoftwareGl;
          const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.7, w * 0.88), new THREE.MeshBasicMaterial({ color: tint }));
          crown.position.set(bx, h + 0.6, bz);
          scene.add(tower, crown);
          cityColliders.push({ minX: bx - w / 2 - 1.1, maxX: bx + w / 2 + 1.1, minZ: bz - w / 2 - 1.1, maxZ: bz + w / 2 + 1.1 });

          // Tropical Palm / Street Tree at block corner
          const px = bx + 9.2, pz = bz + 9.2;
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.6, 7), barkMat);
          trunk.position.set(px, 2.0, pz);
          const frond = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.5, 7), leafMat);
          frond.position.set(px, 4.1, pz);
          scene.add(trunk, frond);
        }
      }

      // 4 Enterable Street Vehicles Parked Cleanly Along Avenues
      const isDesiStyle = /desi|india|mumbai|auto/i.test(CFG.title);
      const carSpawns = [
        { name: 'Neon GT', color: CFG.primaryColor || '#2563eb', x: 5.5, z: -13.5, yaw: 0 },
        { name: 'Crimson Muscle', color: '#ef4444', x: -15.5, z: 13.5, yaw: Math.PI },
        { name: isDesiStyle ? 'Street Taxi' : 'Amber Coupe', color: '#f59e0b', x: 18.0, z: 14.5, yaw: Math.PI * 0.5 },
        { name: 'Emerald Turbo', color: '#10b981', x: -18.0, z: -14.5, yaw: -Math.PI * 0.5 },
      ];
      carSpawns.forEach((sp) => {
        const built = makeStreetCar(sp.color, false);
        built.group.position.set(sp.x, 0, sp.z);
        built.group.rotation.y = sp.yaw;
        scene.add(built.group);
        parkedCars.push({ name: sp.name, mesh: built.group, wheels: built.wheels, speed: 0, yaw: sp.yaw, initX: sp.x, initZ: sp.z, initYaw: sp.yaw });
      });
    } else if (CFG.worldBiome === 'stadium') {
      // Two 3D Goalposts + Floodlight Towers + Perimeter Boards
      function buildGoal(zPos) {
        const gg = new THREE.Group();
        const postMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.5, roughness: 0.25 });
        [-4.2, 4.2].forEach((px) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 12), postMat);
          post.position.set(px, 1.6, 0);
          gg.add(post);
        });
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 8.6, 12), postMat);
        bar.rotation.z = Math.PI / 2; bar.position.set(0, 3.2, 0);
        const net = new THREE.Mesh(
          new THREE.BoxGeometry(8.3, 3.1, 1.8),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', wireframe: true, transparent: true, opacity: 0.45 })
        );
        net.position.set(0, 1.55, zPos < 0 ? -0.9 : 0.9);
        gg.add(bar, net);
        gg.position.set(0, 0, zPos);
        scene.add(gg);
      }
      buildGoal(-28);
      buildGoal(28);
      [[-24, -24], [24, -24], [-24, 24], [24, 24]].forEach(([tx, tz]) => {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 16, 10), stoneMat);
        mast.position.set(tx, 8, tz);
        const lampHead = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.6), new THREE.MeshBasicMaterial({ color: '#fef9c3' }));
        lampHead.position.set(tx, 16.2, tz);
        lampHead.lookAt(0, 0, 0);
        scene.add(mast, lampHead);
      });
    } else {
      for (let i = 0; i < 34; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const dist = 16 + (i % 5) * 4.5;
        const z = -95 + (i / 34) * 190;
        const grp = new THREE.Group();
        if (CFG.worldBiome === 'city' || CFG.worldBiome === 'cyber_grid') {
          const h = 8 + (i % 5) * 4.5;
          const w = 3.8 + (i % 3) * 1.1;
          const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bldgMat);
          tower.position.y = h / 2;
          const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.9, w * 0.72), stoneMat);
          roof.position.y = h + 0.45;
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 3.2, 6), new THREE.MeshBasicMaterial({ color: CFG.accentColor }));
          spire.position.y = h + 2.2;
          grp.add(tower, roof, spire);
        } else if (CFG.worldBiome === 'desert' || CFG.worldBiome === 'space' || CFG.worldBiome === 'colosseum') {
          const rad = 1.6 + (i % 3) * 0.9;
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), stoneMat);
          rock.scale.set(1.2, 1.4 + (i % 3) * 0.5, 1.0);
          rock.position.y = rad * 0.7;
          grp.add(rock);
        } else {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 2.8, 8), barkMat);
          trunk.position.y = 1.4;
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.8, 10), leafMat);
          c1.position.y = 3.1;
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.4, 10), leafMat);
          c2.position.y = 4.6;
          grp.add(trunk, c1, c2);
        }
        grp.position.set(side * dist, 0, z);
        scene.add(grp);
      }
    }

    // Build Sculpted Composite Enemy Archetypes (Police Cruisers, Rival Cars, Hover Drones, or Creatures)
    function buildEnemyModel(idx) {
      if (isGtaCity) {
        const cop = makeStreetCar('#111827', true);
        cop.group.userData.sirenA = cop.sirenA;
        cop.group.userData.sirenB = cop.sirenB;
        return cop.group;
      }
      const eg = new THREE.Group();
      if (CFG.category === 'racing') {
        const rivalColor = ['#ef4444', '#f59e0b', '#a855f7', '#06b6d4'][idx % 4];
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.54, 3.7),
          new THREE.MeshPhysicalMaterial({ color: rivalColor, metalness: 0.7, roughness: 0.22, clearcoat: 1 })
        );
        body.position.y = 0.52;
        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(1.32, 0.42, 1.7),
          new THREE.MeshPhysicalMaterial({ color: '#0f172a', roughness: 0.08, metalness: 0.2, clearcoat: 1 })
        );
        cabin.position.set(0, 0.94, -0.1);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.08), new THREE.MeshBasicMaterial({ color: '#fb7185' }));
        tail.position.set(0, 0.62, 1.86);
        eg.add(body, cabin, tail);
        [[-0.9, 0.35, -1.15], [0.9, 0.35, -1.15], [-0.9, 0.35, 1.15], [0.9, 0.35, 1.15]].forEach(([wx, wy, wz]) => {
          const w = makeWheel(); w.scale.setScalar(0.85); w.position.set(wx, wy, wz); eg.add(w);
        });
      } else if (CFG.category === 'shooter' || CFG.worldBiome === 'space' || CFG.worldBiome === 'cyber_grid') {
        // Sculpted Hover Sentinel Drone
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 16, 12),
          new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.85, roughness: 0.22 })
        );
        core.position.y = 1.35;
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 12, 10),
          new THREE.MeshBasicMaterial({ color: '#ef4444' })
        );
        eye.position.set(0, 1.35, 0.46);
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.86, 0.06, 8, 22),
          new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#f97316', emissiveIntensity: 1.2, metalness: 0.6 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 1.35;
        eg.add(core, eye, halo);
      } else {
        // Articulated Rival Defender / Undead Stalker
        const mat = new THREE.MeshStandardMaterial({ color: CFG.category === 'survival' ? '#4d7c0f' : '#dc2626', roughness: 0.55, metalness: 0.2 });
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.68, 6, 10), mat);
        torso.position.y = 1.18;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), mat);
        head.position.y = 1.85;
        const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.14), new THREE.MeshBasicMaterial({ color: '#fde047' }));
        eyes.position.set(0, 1.88, 0.2);
        const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.45, 4, 8), mat);
        armL.position.set(-0.44, 1.32, 0.22); armL.rotation.x = -0.85;
        const armR = armL.clone(); armR.position.x = 0.44;
        eg.add(torso, head, eyes, armL, armR);
      }
      return eg;
    }

    const enemies = [];
    const pickups = [];
    const bullets = [];
    const weatherParticles = [];
    const sparks = [];

    for (let i = 0; i < (isGtaCity ? Math.max(4, CFG.enemyCount) : CFG.enemyCount); i++) {
      const m = buildEnemyModel(i);
      const copZones = [[-18, -54], [54, -18], [-54, 18], [18, 54], [54, 54], [-54, -54]];
      const cz = copZones[i % copZones.length];
      m.position.set(
        isGtaCity ? cz[0] : (Math.random() - 0.5) * 18,
        0,
        isGtaCity ? cz[1] : CFG.category === 'racing' ? -28 - i * 18 : -16 - (i % 4) * 7
      );
      scene.add(m);
      enemies.push({ mesh: m, speed: isGtaCity ? 7.5 + (i % 3) * 2.2 : 5.5 + Math.random() * 5.5, vx: (Math.random() - 0.5) * 3.2, policy: i % 3 });
    }

    // Sports Interactive Ball
    let sportsBall = null;
    const ballVel = new THREE.Vector3();
    if (CFG.category === 'sports') {
      sportsBall = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.45, 1),
        new THREE.MeshStandardMaterial({ color: CFG.subArchetype === 'basketball' ? '#ea580c' : '#f8fafc', roughness: 0.32, metalness: 0.15, flatShading: true })
      );
      sportsBall.position.set(0, 0.45, -3);
      scene.add(sportsBall);
    }

    const gemGeo = isGtaCity ? new THREE.BoxGeometry(0.95, 0.42, 0.62) : new THREE.OctahedronGeometry(0.55, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: isGtaCity ? '#22c55e' : CFG.accentColor,
      emissive: isGtaCity ? '#16a34a' : CFG.accentColor,
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 1,
    });
    const cashAvenues = [-54, -18, 18, 54];
    for (let i = 0; i < (isGtaCity ? 10 : 8); i++) {
      const g = new THREE.Mesh(gemGeo, gemMat);
      g.position.set(
        isGtaCity ? cashAvenues[i % 4] + (i % 2 === 0 ? 2 : -2) : (Math.random() - 0.5) * 14,
        1.0,
        isGtaCity ? -54 + ((i * 27) % 108) : -14 - i * 11
      );
      scene.add(g);
      pickups.push(g);
    }

    if (CFG.weather === 'rain' || CFG.weather === 'snow') {
      const dropGeo = new THREE.BoxGeometry(0.05, CFG.weather === 'rain' ? 0.65 : 0.14, 0.05);
      const dropMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65 });
      for (let i = 0; i < 90; i++) {
        const d = new THREE.Mesh(dropGeo, dropMat);
        d.position.set((Math.random() - 0.5) * 36, Math.random() * 18, (Math.random() - 0.5) * 36);
        scene.add(d);
        weatherParticles.push(d);
      }
    }

    // Pooled Impact Sparks
    const sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: CFG.accentColor });
    for (let i = 0; i < 36; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.visible = false;
      scene.add(sp);
      sparks.push({ mesh: sp, vx: 0, vy: 0, vz: 0, life: 0 });
    }
    function spawnSparks(x, y, z, count = 8) {
      let n = 0;
      for (const sp of sparks) {
        if (sp.life <= 0) {
          sp.mesh.position.set(x, y, z);
          sp.mesh.visible = true;
          sp.vx = (Math.random() - 0.5) * 11;
          sp.vy = 3 + Math.random() * 6;
          sp.vz = (Math.random() - 0.5) * 11;
          sp.life = 0.45;
          if (++n >= count) break;
        }
      }
    }

    // Input State
    const keys = {};
    const joy = { x: 0, y: 0, active: false };
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (document.body.dataset.state === 'title' && (k === 'enter' || k === ' ')) {
        e.preventDefault(); startGame();
      } else if (document.body.dataset.state === 'playing') {
        if (k === ' ') { e.preventDefault(); triggerPrimaryAction(); }
        if (isGtaCity && (k === 'f' || k === 'e')) { e.preventDefault(); toggleVehicle(); }
        if (k === 'm') toggleMute();
        if (k === 'r') resetAndStart();
      }
    });
    window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

    const stickZone = document.getElementById('thumbstick-zone');
    const stickKnob = document.getElementById('thumbstick-knob');
    function updateStick(clientX, clientY) {
      const rect = stickZone.getBoundingClientRect();
      const maxR = rect.width * 0.38;
      let dx = clientX - (rect.left + rect.width / 2);
      let dy = clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joy.x = dx / maxR; joy.y = dy / maxR;
      stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    stickZone?.addEventListener('pointerdown', (e) => { joy.active = true; updateStick(e.clientX, e.clientY); });
    window.addEventListener('pointermove', (e) => { if (joy.active) updateStick(e.clientX, e.clientY); });
    window.addEventListener('pointerup', () => {
      joy.active = false; joy.x = 0; joy.y = 0;
      if (stickKnob) stickKnob.style.transform = 'translate(0,0)';
    });

    let score = 0, bestScore = 0, combo = 1, goals = 0, hp = 100, vy = 0, boostTimer = 0, shakeTrauma = 0, shotAngle = 0, walkPhase = 0, meleeSwing = 0;
    let activeCar = null, wantedStars = 0, gtaClock = 0;
    const scoreEl = document.getElementById('hud-score');
    const statEl = document.getElementById('hud-stat-val');
    const hpFillEl = document.getElementById('hud-hp-fill');
    const bannerEl = document.getElementById('banner-flash');
    const toastEl = document.getElementById('prompt-toast');
    const minimapEl = document.getElementById('gta-minimap');
    const minimapCtx = minimapEl ? minimapEl.getContext('2d') : null;

    function resolveCityCollisions(pos, radius) {
      if (!isGtaCity) return;
      for (const box of cityColliders) {
        const cx = Math.max(box.minX, Math.min(pos.x, box.maxX));
        const cz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
        const dx = pos.x - cx, dz = pos.z - cz;
        if (dx * dx + dz * dz < radius * radius) {
          const penX = Math.min(Math.abs(pos.x - box.minX), Math.abs(box.maxX - pos.x));
          const penZ = Math.min(Math.abs(pos.z - box.minZ), Math.abs(box.maxZ - pos.z));
          if (penX < penZ) {
            pos.x = pos.x < (box.minX + box.maxX) / 2 ? box.minX - radius : box.maxX + radius;
          } else {
            pos.z = pos.z < (box.minZ + box.maxZ) / 2 ? box.minZ - radius : box.maxZ + radius;
          }
        }
      }
    }

    function drawGtaMinimap() {
      if (!isGtaCity || !minimapCtx) return;
      const ctx = minimapCtx;
      const w = 92, h = 92, scale = w / 184;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#475569';
      [-54, -18, 18, 54].forEach((p) => {
        const mp = (p + 92) * scale;
        ctx.fillRect(mp - 3, 0, 6, h);
        ctx.fillRect(0, mp - 3, w, 6);
      });
      ctx.fillStyle = '#4ade80';
      for (const p of pickups) {
        ctx.fillRect((p.position.x + 92) * scale - 2, (p.position.z + 92) * scale - 2, 4, 4);
      }
      ctx.fillStyle = '#fde047';
      for (const c of parkedCars) {
        if (c === activeCar) continue;
        ctx.fillRect((c.mesh.position.x + 92) * scale - 2.5, (c.mesh.position.z + 92) * scale - 2.5, 5, 5);
      }
      ctx.fillStyle = Math.floor(gtaClock * 5) % 2 === 0 ? '#ef4444' : '#3b82f6';
      for (const e of enemies) {
        ctx.beginPath();
        ctx.arc((e.mesh.position.x + 92) * scale, (e.mesh.position.z + 92) * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc((hero.position.x + 92) * scale, (hero.position.z + 92) * scale, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc((hero.position.x + 92) * scale, (hero.position.z + 92) * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    function flashBanner(msg) {
      if (!bannerEl) return;
      bannerEl.textContent = msg;
      bannerEl.style.opacity = '1';
      setTimeout(() => { bannerEl.style.opacity = '0'; }, 1100);
    }

    function toggleVehicle() {
      if (!isGtaCity) return;
      if (activeCar) {
        const exitYaw = activeCar.yaw;
        hero.position.set(
          activeCar.mesh.position.x - Math.cos(exitYaw) * 2.5,
          0,
          activeCar.mesh.position.z + Math.sin(exitYaw) * 2.5
        );
        activeCar.speed = 0;
        activeCar = null;
        hero.visible = true;
        playTone(220, 0.14, 'triangle', 0.08);
        flashBanner('ON FOOT');
        return;
      }
      let best = null, bestD = 7.0;
      for (const c of parkedCars) {
        const d = hero.position.distanceTo(c.mesh.position);
        if (d < bestD) { best = c; bestD = d; }
      }
      if (best) {
        activeCar = best;
        hero.visible = false;
        wantedStars = Math.max(wantedStars, 1);
        playTone(480, 0.2, 'sawtooth', 0.09);
        flashBanner('DRIVING ' + best.name.toUpperCase());
      } else {
        flashBanner('WALK NEAR A CAR');
      }
    }

    function syncHud() {
      if (scoreEl) scoreEl.textContent = String(Math.round(score));
      if (statEl) {
        if (isGtaCity) {
          statEl.textContent = '★'.repeat(wantedStars) + '☆'.repeat(5 - wantedStars);
        } else {
          statEl.textContent = CFG.category === 'racing'
            ? String(Math.round((CFG.playerSpeed + (boostTimer > 0 ? 14 : 0)) * 9))
            : CFG.category === 'sports'
              ? String(goals)
              : (combo + 'x');
        }
      }
      if (hpFillEl) {
        hpFillEl.style.width = Math.max(0, Math.min(100, hp)) + '%';
        hpFillEl.style.background = hp > 35 ? 'linear-gradient(90deg, #10b981, #34d399)' : '#ef4444';
      }
    }

    function toggleMute() {
      isMuted = !isMuted;
      const btn = document.getElementById('mute-button');
      if (btn) btn.textContent = isMuted ? 'OFF' : 'SFX';
    }

    function triggerPrimaryAction() {
      if (document.body.dataset.state !== 'playing') return;
      if (isGtaCity && activeCar) {
        boostTimer = 1.4;
        playTone(340, 0.18, 'sawtooth', 0.09);
        return;
      }
      if (CFG.category === 'racing' || CFG.category === 'simulator') {
        boostTimer = 1.35;
        playTone(520, 0.22, 'sawtooth', 0.08);
      } else if (CFG.category === 'sports' && sportsBall) {
        const dx = sportsBall.position.x - hero.position.x;
        const dz = sportsBall.position.z - hero.position.z;
        if (Math.hypot(dx, dz) < 3.4) {
          ballVel.set(dx * 5.2, 6.2, -26);
          spawnSparks(sportsBall.position.x, 0.6, sportsBall.position.z, 10);
          playTone(320, 0.16, 'triangle', 0.1);
        } else {
          vy = 9.5;
        }
      } else if (CFG.category === 'shooter' || isGtaCity) {
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8),
          new THREE.MeshBasicMaterial({ color: CFG.accentColor })
        );
        b.rotation.x = Math.PI / 2;
        const yaw = hero.rotation.y;
        b.position.set(hero.position.x - Math.sin(yaw) * 0.9, hero.position.y + 1.35, hero.position.z - Math.cos(yaw) * 0.9);
        b.rotation.y = yaw;
        scene.add(b);
        bullets.push({ mesh: b, vx: -Math.sin(yaw) * 38, vz: -Math.cos(yaw) * 38, life: 1.5 });
        if (fpsBlaster) fpsBlaster.position.z = -0.45;
        playTone(760, 0.1, 'square', 0.07);
      } else if (CFG.category === 'fighting') {
        meleeSwing = 0.28;
        playTone(460, 0.14, 'sawtooth', 0.09);
        for (const e of enemies) {
          if (hero.position.distanceTo(e.mesh.position) < 3.8) {
            score += 90 * combo;
            combo = Math.min(8, combo + 1);
            spawnSparks(e.mesh.position.x, 1.2, e.mesh.position.z, 12);
            e.mesh.position.set((Math.random() - 0.5) * 20, 0, -24 - Math.random() * 14);
            playTone(260, 0.18, 'square', 0.09);
          }
        }
      } else {
        if (hero.position.y <= 0.08) {
          vy = 11.5;
          playTone(440, 0.16, 'triangle', 0.09);
        }
      }
    }

    function resetAndStart() {
      score = 0; combo = 1; goals = 0; hp = 100; vy = 0; boostTimer = 0; shakeTrauma = 0; wantedStars = 0;
      activeCar = null;
      hero.visible = !(CFG.cameraView === 'First-Person' && CFG.category === 'shooter');
      hero.position.set(0, 0, 0);
      hero.rotation.set(0, 0, 0);
      parkedCars.forEach((c) => {
        c.mesh.position.set(c.initX, 0, c.initZ);
        c.mesh.rotation.set(0, c.initYaw, 0);
        c.yaw = c.initYaw;
        c.speed = 0;
      });
      if (sportsBall) { sportsBall.position.set(0, 0.45, -3); ballVel.set(0, 0, 0); }
      const copZones = [[-18, -54], [54, -18], [-54, 18], [18, 54], [54, 54], [-54, -54]];
      enemies.forEach((e, idx) => {
        const cz = copZones[idx % copZones.length];
        e.mesh.position.set(
          isGtaCity ? cz[0] : (Math.random() - 0.5) * 18,
          0,
          isGtaCity ? cz[1] : CFG.category === 'racing' ? -28 - idx * 18 : -16 - (idx % 4) * 7
        );
      });
      pickups.forEach((p, idx) => {
        p.position.set(
          isGtaCity ? [-54, -18, 18, 54][idx % 4] + 2 : (Math.random() - 0.5) * 14,
          isGtaCity ? 1.0 : 1.1,
          isGtaCity ? -54 + ((idx * 27) % 108) : -14 - idx * 11
        );
      });
      bullets.forEach((b) => scene.remove(b.mesh));
      bullets.length = 0;
      syncHud();
      startGame();
    }

    function startGame() {
      document.body.dataset.state = 'playing';
      document.activeElement?.blur?.();
      playTone(587, 0.18, 'triangle', 0.08);
    }

    document.getElementById('start-btn')?.addEventListener('click', startGame);
    document.getElementById('play-again-btn')?.addEventListener('click', resetAndStart);
    document.getElementById('mute-button')?.addEventListener('click', (e) => { e.currentTarget.blur(); toggleMute(); });
    document.getElementById('restart-button')?.addEventListener('click', (e) => { e.currentTarget.blur(); resetAndStart(); });
    document.getElementById('action-button')?.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerPrimaryAction(); });
    document.getElementById('secondary-btn')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (isGtaCity) toggleVehicle();
      else { boostTimer = 1.0; playTone(620, 0.14); }
    });

    if (new URLSearchParams(window.location.search).get('autostart') === '1') startGame();

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const heroBox = new THREE.Box3();
    const otherBox = new THREE.Box3();
    const camTarget = new THREE.Vector3();
    const clock = new THREE.Clock();
    let animId = 0;

    function afterDraw(cb) {
      const gl = renderer.getContext();
      if (!gl || typeof gl.fenceSync !== 'function') {
        animId = setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          animId = setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          animId = setTimeout(cb, 80);
        }
      };
      animId = setTimeout(poll, 5);
    }

    function tick() {
      const dt = Math.min(0.05, Math.max(0.008, clock.getDelta()));
      const st = document.body.dataset.state;

      for (const d of weatherParticles) {
        d.position.y -= (CFG.weather === 'rain' ? 24 : 5) * dt;
        if (d.position.y < 0) d.position.y = 18;
      }
      for (const sp of sparks) {
        if (sp.life > 0) {
          sp.life -= dt;
          sp.vy -= 18 * dt;
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.z += sp.vz * dt;
          if (sp.life <= 0 || sp.mesh.position.y < 0) sp.mesh.visible = false;
        }
      }
      if (fpsBlaster) {
        fpsBlaster.position.z = THREE.MathUtils.lerp(fpsBlaster.position.z, -0.66, 1 - Math.exp(-14 * dt));
      }

      if (st === 'title' || CFG.kind === 'video3d') {
        shotAngle += dt * 0.45;
        const r = CFG.kind === 'video3d' ? 10 : 11;
        camera.position.set(Math.sin(shotAngle) * r, 4.4 + Math.sin(shotAngle * 0.5) * 0.8, Math.cos(shotAngle) * r);
        camera.lookAt(hero.position.x, 1.1, hero.position.z);
        hero.rotation.y += dt * 0.3;
        for (const w of heroParts.wheels) w.rotation.x -= dt * 6;
        if (CFG.kind === 'video3d' && st === 'playing') { score += dt * 10; syncHud(); }
        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick); else animId = requestAnimationFrame(tick);
        return;
      }

      if (st === 'playing') {
        gtaClock += dt;
        const moveX = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0) + joy.x;
        const moveZ = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0) + joy.y;
        const speedBoost = boostTimer > 0 ? 1.55 : 1;
        if (boostTimer > 0) boostTimer -= dt;

        if (isGtaCity && activeCar) {
          const throttle = -moveZ;
          const maxSpd = 32 * speedBoost;
          if (Math.abs(throttle) > 0.05) {
            activeCar.speed = THREE.MathUtils.clamp(activeCar.speed + throttle * 46 * dt, -14, maxSpd);
          } else {
            activeCar.speed *= Math.exp(-3.4 * dt);
          }
          const steerFactor = Math.abs(activeCar.speed) > 0.8 ? Math.sign(activeCar.speed) : 0.45;
          activeCar.yaw -= moveX * 2.4 * steerFactor * dt;
          activeCar.mesh.position.x = Math.max(-88, Math.min(88, activeCar.mesh.position.x - Math.sin(activeCar.yaw) * activeCar.speed * dt));
          activeCar.mesh.position.z = Math.max(-88, Math.min(88, activeCar.mesh.position.z - Math.cos(activeCar.yaw) * activeCar.speed * dt));
          resolveCityCollisions(activeCar.mesh.position, 2.0);
          activeCar.mesh.rotation.y = activeCar.yaw;
          for (const w of activeCar.wheels) w.rotation.x -= activeCar.speed * dt * 0.85;
          hero.position.copy(activeCar.mesh.position);
          hero.rotation.y = activeCar.yaw;
          score += dt * 4;
        } else if (CFG.category === 'racing' || CFG.category === 'runner') {
          hero.position.x = Math.max(-10.5, Math.min(10.5, hero.position.x + moveX * CFG.playerSpeed * dt));
          hero.rotation.z = THREE.MathUtils.lerp(hero.rotation.z, -moveX * 0.14, 1 - Math.exp(-10 * dt));
          hero.rotation.y = THREE.MathUtils.lerp(hero.rotation.y, -moveX * 0.08, 1 - Math.exp(-10 * dt));
          groundTex.offset.y -= dt * (CFG.playerSpeed * 0.14 * speedBoost);
          groundBump.offset.y = groundTex.offset.y;
          if (roadTex) roadTex.offset.y -= dt * (CFG.playerSpeed * 0.48 * speedBoost);
          for (const w of heroParts.wheels) w.rotation.x -= dt * CFG.playerSpeed * 0.9 * speedBoost;
          score += dt * 24 * speedBoost * combo;
        } else {
          const moving = Math.hypot(moveX, moveZ) > 0.08;
          const bound = isGtaCity ? 88 : 24;
          hero.position.x = Math.max(-bound, Math.min(bound, hero.position.x + moveX * CFG.playerSpeed * dt * speedBoost));
          hero.position.z = Math.max(-bound, Math.min(bound, hero.position.z + moveZ * CFG.playerSpeed * dt * speedBoost));
          resolveCityCollisions(hero.position, 0.9);
          if (moving) {
            hero.rotation.y = Math.atan2(-moveX, -moveZ);
            walkPhase += dt * 12;
            if (heroParts.leftLeg) heroParts.leftLeg.rotation.x = Math.sin(walkPhase) * 0.55;
            if (heroParts.rightLeg) heroParts.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.55;
            if (heroParts.leftArm) heroParts.leftArm.rotation.x = -Math.sin(walkPhase) * 0.45;
            if (heroParts.rightArm && meleeSwing <= 0) heroParts.rightArm.rotation.x = Math.sin(walkPhase) * 0.45;
          }
          if (meleeSwing > 0 && heroParts.weapon) {
            meleeSwing -= dt;
            heroParts.weapon.rotation.x = -1.6;
          }
          if (heroParts.flame) heroParts.flame.scale.y = 0.8 + Math.random() * 0.5;
          score += dt * (isGtaCity ? 2 : 6);
        }

        if (isGtaCity && toastEl) {
          if (activeCar) {
            toastEl.textContent = 'DRIVING ' + activeCar.name.toUpperCase() + ' · F / CAR TO EXIT';
            toastEl.style.opacity = '1';
          } else {
            const nearCar = parkedCars.find((c) => hero.position.distanceTo(c.mesh.position) < 6.8);
            if (nearCar) {
              toastEl.textContent = 'PRESS F OR TAP CAR TO DRIVE ' + nearCar.name.toUpperCase();
              toastEl.style.opacity = '1';
            } else {
              toastEl.style.opacity = '0';
            }
          }
        }

        if (hero.position.y > 0 || vy !== 0) {
          vy -= 28 * dt;
          hero.position.y += vy * dt;
          if (hero.position.y <= 0) { hero.position.y = 0; vy = 0; }
        }

        if (sportsBall) {
          if (hero.position.distanceTo(sportsBall.position) < 1.35 && ballVel.lengthSq() < 25) {
            ballVel.x = (sportsBall.position.x - hero.position.x) * 8;
            ballVel.z = (sportsBall.position.z - hero.position.z) * 8;
          }
          ballVel.y -= 18 * dt;
          sportsBall.position.addScaledVector(ballVel, dt);
          sportsBall.rotation.x += ballVel.z * dt * 0.4;
          if (sportsBall.position.y < 0.45) {
            sportsBall.position.y = 0.45;
            ballVel.y *= -0.48;
            ballVel.x *= 0.92; ballVel.z *= 0.92;
          }
          if (sportsBall.position.z < -27.2 && Math.abs(sportsBall.position.x) < 4.2) {
            goals++; score += 250; combo = Math.min(8, combo + 1);
            flashBanner('GOAL! +250');
            spawnSparks(sportsBall.position.x, 1.5, -27.5, 16);
            playTone(880, 0.25, 'triangle', 0.12);
            sportsBall.position.set(0, 0.45, -2); ballVel.set(0, 0, 0);
          } else if (Math.abs(sportsBall.position.x) > 30 || Math.abs(sportsBall.position.z) > 32) {
            sportsBall.position.set(0, 0.45, -2); ballVel.set(0, 0, 0);
          }
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.mesh.position.x += b.vx * dt;
          b.mesh.position.z += b.vz * dt;
          b.life -= dt;
          if (b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); }
        }

        heroBox.setFromObject(activeCar ? activeCar.mesh : hero);
        for (const p of pickups) {
          p.rotation.y += dt * 2.5;
          if (CFG.category === 'racing' || CFG.category === 'runner') {
            p.position.z += CFG.playerSpeed * speedBoost * dt;
            if (p.position.z > 10) p.position.set((Math.random() - 0.5) * 14, 1.1, -78 - Math.random() * 25);
          }
          otherBox.setFromObject(p);
          if (heroBox.intersectsBox(otherBox)) {
            score += isGtaCity ? 500 : 60 * combo;
            if (CFG.hasComboMultiplier) combo = Math.min(8, combo + 1);
            hp = Math.min(100, hp + 10);
            spawnSparks(p.position.x, p.position.y, p.position.z, 8);
            p.position.set(
              isGtaCity ? [-54, -18, 18, 54][Math.floor(Math.random() * 4)] : (Math.random() - 0.5) * 16,
              1.05,
              isGtaCity ? (Math.random() - 0.5) * 120 : CFG.category === 'racing' ? -82 : (Math.random() - 0.5) * 32
            );
            playTone(880, 0.16, 'sine', 0.08);
          }
        }

        for (const e of enemies) {
          if (CFG.category === 'racing' || CFG.category === 'runner') {
            e.mesh.position.z += (CFG.playerSpeed * speedBoost + e.speed) * dt;
            e.mesh.position.x = Math.max(-10, Math.min(10, e.mesh.position.x + e.vx * dt));
            if (e.mesh.position.z > 12) e.mesh.position.set((Math.random() - 0.5) * 16, 0, -78 - Math.random() * 35);
          } else {
            const dx = hero.position.x - e.mesh.position.x;
            const dz = hero.position.z - e.mesh.position.z;
            const dist = Math.max(0.01, Math.hypot(dx, dz));
            if (isGtaCity) {
              const sA = e.mesh.userData.sirenA, sB = e.mesh.userData.sirenB;
              if (sA && sB) {
                const flash = Math.floor(gtaClock * 8) % 2 === 0;
                sA.visible = wantedStars > 0 ? flash : false;
                sB.visible = wantedStars > 0 ? !flash : false;
              }
              const chaseMult = wantedStars > 0 ? (0.72 + wantedStars * 0.14) : 0.35;
              e.mesh.position.x += (dx / dist) * e.speed * chaseMult * dt;
              e.mesh.position.z += (dz / dist) * e.speed * chaseMult * dt;
              resolveCityCollisions(e.mesh.position, 1.8);
              e.mesh.rotation.y = Math.atan2(-dx, -dz);
            } else if (e.policy === 1) {
              e.mesh.position.x += ((dx - dz * 0.6) / dist) * (e.speed * 0.52) * dt;
              e.mesh.position.z += ((dz + dx * 0.6) / dist) * (e.speed * 0.52) * dt;
              e.mesh.rotation.y = Math.atan2(dx, dz);
            } else {
              e.mesh.position.x += (dx / dist) * (e.speed * 0.55) * dt;
              e.mesh.position.z += (dz / dist) * (e.speed * 0.55) * dt;
              e.mesh.rotation.y = Math.atan2(dx, dz);
            }
          }

          otherBox.setFromObject(e.mesh);
          for (let bi = bullets.length - 1; bi >= 0; bi--) {
            if (otherBox.distanceToPoint(bullets[bi].mesh.position) < (isGtaCity ? 2.1 : 1.2)) {
              score += isGtaCity ? 200 : 85 * combo;
              if (isGtaCity) wantedStars = Math.min(5, wantedStars + 1);
              spawnSparks(e.mesh.position.x, 1.2, e.mesh.position.z, 12);
              e.mesh.position.set(isGtaCity ? [-54, 54][bi % 2] : (Math.random() - 0.5) * 20, 0, isGtaCity ? [-54, 54][(bi + 1) % 2] : -45 - Math.random() * 25);
              scene.remove(bullets[bi].mesh);
              bullets.splice(bi, 1);
              playTone(320, 0.16, 'sawtooth', 0.08);
            }
          }

          if (heroBox.intersectsBox(otherBox)) {
            if (isGtaCity && activeCar && Math.abs(activeCar.speed) > 10) {
              score += 250;
              wantedStars = Math.min(5, wantedStars + 1);
              flashBanner('TAKEDOWN! +$250');
              spawnSparks(e.mesh.position.x, 1.0, e.mesh.position.z, 14);
              e.mesh.position.set(Math.random() > 0.5 ? -54 : 54, 0, Math.random() > 0.5 ? -54 : 54);
              playTone(280, 0.2, 'sawtooth', 0.1);
            } else {
              hp -= CFG.difficulty === 'Hardcore' ? 32 : 20;
              combo = 1;
              if (CFG.hasCameraShake) shakeTrauma = 0.72;
              spawnSparks(hero.position.x, 1.0, hero.position.z, 10);
              e.mesh.position.set(isGtaCity ? 54 : (Math.random() - 0.5) * 18, 0, isGtaCity ? -54 : -55 - Math.random() * 25);
              playTone(140, 0.24, 'sawtooth', 0.11);
              if (hp <= 0) {
                hp = 0;
                bestScore = Math.max(bestScore, Math.round(score));
                document.getElementById('final-score').textContent = String(Math.round(score));
                document.getElementById('best-score').textContent = String(bestScore);
                document.body.dataset.state = 'gameover';
              }
            }
          }
        }

        // Camera Follow & Trauma Shake
        const isFps = CFG.cameraView === 'First-Person' && !activeCar;
        if (isGtaCity && activeCar) {
          const distBack = 9.5;
          camTarget.set(
            hero.position.x + Math.sin(activeCar.yaw) * distBack,
            hero.position.y + 4.4,
            hero.position.z + Math.cos(activeCar.yaw) * distBack
          );
          camera.position.lerp(camTarget, 1 - Math.exp(-8 * dt));
          camera.lookAt(hero.position.x, hero.position.y + 1.35, hero.position.z);
        } else {
          const camOffsetY = isFps ? 1.85 : CFG.cameraView === 'Isometric 3D' ? 11.5 : 4.2;
          const camOffsetZ = isFps ? -0.35 : CFG.cameraView === 'Isometric 3D' ? 9.5 : 8.2;
          camTarget.set(hero.position.x * 0.88, hero.position.y + camOffsetY, hero.position.z + camOffsetZ);
          camera.position.lerp(camTarget, 1 - Math.exp(-9 * dt));
          const lookZ = isFps ? hero.position.z - 14 : hero.position.z - 4;
          camera.lookAt(hero.position.x, hero.position.y + (isFps ? 1.65 : 1.15), lookZ);
        }
        camera.fov = THREE.MathUtils.lerp(camera.fov, boostTimer > 0 ? 70 : 60, 1 - Math.exp(-6 * dt));
        camera.updateProjectionMatrix();
        if (shakeTrauma > 0) {
          shakeTrauma = Math.max(0, shakeTrauma - dt * 1.8);
          camera.position.x += (Math.random() - 0.5) * shakeTrauma * 0.55;
          camera.position.y += (Math.random() - 0.5) * shakeTrauma * 0.38;
        }
        drawGtaMinimap();
        syncHud();
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick); else animId = requestAnimationFrame(tick);
    }

    syncHud();
    tick();
  </script>
</body>
</html>`;
}
