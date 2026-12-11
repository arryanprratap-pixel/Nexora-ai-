import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AutoGlbAssetPayload } from './motion2DEngine';
import {
  computeLipSyncAperture,
  groundHeightAt,
  interpolateActorTransform,
  resolveCameraTransform,
  resolveTimelineFrame,
} from './nexoraLogic';
import type {
  VideoActorSpec,
  VideoAnimationIntensity,
  VideoAspectRatio,
  VideoBiome,
  VideoCameraOverride,
  VideoCameraShot,
  VideoFilmGrade,
  VideoMood,
  VideoPropSpec,
  VideoScene,
  VideoStoryboard,
  VideoVisualStyle,
  VideoWeatherType,
} from '../types/nexora';

export interface CinemaRenderOptions {
  cameraOverride: VideoCameraOverride;
  animationIntensity: VideoAnimationIntensity;
  visualStyle: VideoVisualStyle;
  aspectRatio: VideoAspectRatio;
  filmGrade: VideoFilmGrade;
  cinemaBars: boolean;
  isSpeaking: boolean;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const CinemaFilmGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uGradeMode: { value: 1 }, // 0=clean, 1=anamorphic, 2=neon_cyber, 3=kodak_gold, 4=noir
    uVignette: { value: 0.28 },
    uGrain: { value: 0.022 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform int uGradeMode;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

      if (uGradeMode == 1) {
        // Anamorphic Teal & Warm Skin Highlights
        vec3 shadowTint = vec3(0.86, 0.98, 1.06);
        vec3 highTint = vec3(1.06, 0.99, 0.90);
        col = mix(col * shadowTint, col * highTint, smoothstep(0.25, 0.78, luma));
        col = clamp((col - 0.5) * 1.07 + 0.5, 0.0, 1.0);
      } else if (uGradeMode == 2) {
        // Neon Cyber Split Tone
        vec3 shadowTint = vec3(0.88, 0.90, 1.14);
        vec3 highTint = vec3(1.02, 1.08, 1.12);
        col = mix(col * shadowTint, col * highTint, smoothstep(0.2, 0.75, luma));
        col = mix(vec3(luma), col, 1.18);
      } else if (uGradeMode == 3) {
        // Kodak Gold Warm Film
        vec3 warm = vec3(1.07, 1.01, 0.89);
        col = col * warm;
        col = clamp((col - 0.5) * 1.05 + 0.5, 0.0, 1.0);
      } else if (uGradeMode == 4) {
        // Silver Halide Film Noir
        float bw = smoothstep(0.05, 0.95, luma);
        col = mix(vec3(bw) * vec3(0.96, 0.98, 1.02), col, 0.14);
      }

      // Soft optical cinema vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      float vig = 1.0 - smoothstep(0.16, 0.72, dist) * uVignette;
      col *= vig;

      // Subtle animated 35mm grain
      float noise = (rand(vUv * 420.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
      col = clamp(col + noise, 0.0, 1.0);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

function createVolumetricBeamMesh(
  colorHex: string,
  topRadius: number,
  bottomRadius: number,
  height: number,
  opacity: number
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 20, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float edge = pow(abs(dot(n, v)), 1.35);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float alpha = edge * verticalFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

export interface ActorRig {
  spec: VideoActorSpec;
  group: THREE.Group;
  shadow: THREE.Mesh;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  head?: THREE.Object3D;
  mouth?: THREE.Object3D;
  eyeL?: THREE.Object3D;
  eyeR?: THREE.Object3D;
  browL?: THREE.Object3D;
  browR?: THREE.Object3D;
  chassis?: THREE.Object3D;
  staffOrb?: THREE.Object3D;
  tail?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  wheels?: THREE.Object3D[];
  rotors?: THREE.Object3D[];
  extraLegs?: THREE.Object3D[];
  flame?: THREE.Object3D;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface PaletteConfig {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  groundBase: string;
  groundDetail: string;
  accentGlow: string;
}

function getBiomeMoodPalette(biome: VideoBiome, mood: VideoMood): PaletteConfig {
  const isNight = mood === 'night_neon' || biome === 'space' || biome === 'cyber_arena';
  const isGolden = mood === 'golden_hour';
  const isStorm = mood === 'stormy';
  const isCozy = mood === 'cozy';

  if (biome === 'space') {
    return {
      skyTop: '#03050F',
      skyMid: '#0F1738',
      skyHorizon: '#232056',
      fogColor: '#090D22',
      fogDensity: 0.011,
      sunColor: 0xfff1d6,
      sunIntensity: 2.4,
      hemiSky: 0x60a5fa,
      hemiGround: 0x1e1b4b,
      hemiIntensity: 0.85,
      groundBase: '#182235',
      groundDetail: '#334155',
      accentGlow: '#38BDF8',
    };
  }

  if (biome === 'cyber_arena') {
    return {
      skyTop: '#050414',
      skyMid: '#1C0E45',
      skyHorizon: '#3B0764',
      fogColor: '#12082E',
      fogDensity: 0.015,
      sunColor: 0x38bdf8,
      sunIntensity: 2.0,
      hemiSky: 0xa855f7,
      hemiGround: 0x0f172a,
      hemiIntensity: 0.9,
      groundBase: '#0B1120',
      groundDetail: '#22D3EE',
      accentGlow: '#EC4899',
    };
  }

  if (biome === 'classroom' || biome === 'indoor_studio') {
    const isClassroom = biome === 'classroom';
    return {
      skyTop: isClassroom && !isNight ? '#334155' : '#050714',
      skyMid: isClassroom && !isNight ? '#475569' : '#16113A',
      skyHorizon: isClassroom && !isNight ? '#94A3B8' : '#31105E',
      fogColor: isClassroom && !isNight ? '#64748B' : '#0C0F24',
      fogDensity: 0.0085,
      sunColor: isClassroom ? 0xffe6c2 : 0xbae6fd,
      sunIntensity: isClassroom ? 1.4 : 1.5,
      hemiSky: isClassroom ? 0xe2e8f0 : 0x6366f1,
      hemiGround: 0x1e1b4b,
      hemiIntensity: 0.62,
      groundBase: isClassroom ? '#8C5832' : '#0B1021',
      groundDetail: isClassroom ? '#683E1E' : '#22D3EE',
      accentGlow: isClassroom ? '#38BDF8' : '#EC4899',
    };
  }

  if (biome === 'desert') {
    return {
      skyTop: isNight ? '#0B132B' : isGolden ? '#1E3A8A' : '#075985',
      skyMid: isNight ? '#1E293B' : isGolden ? '#C2410C' : '#0284C7',
      skyHorizon: isNight ? '#334155' : isGolden ? '#FDBA74' : '#BAE6FD',
      fogColor: isNight ? '#1E293B' : isGolden ? '#EA580C' : '#7DD3FC',
      fogDensity: 0.0052,
      sunColor: 0xffe8b3,
      sunIntensity: 1.65,
      hemiSky: 0x38bdf8,
      hemiGround: 0x92400e,
      hemiIntensity: 0.56,
      groundBase: '#B9781A',
      groundDetail: '#8B4513',
      accentGlow: '#F59E0B',
    };
  }

  if (biome === 'ocean') {
    return {
      skyTop: isStorm ? '#0F172A' : isGolden ? '#1E1B4B' : '#07477A',
      skyMid: isStorm ? '#334155' : isGolden ? '#BE185D' : '#0284C7',
      skyHorizon: isStorm ? '#64748B' : isGolden ? '#FDBA74' : '#7DD3FC',
      fogColor: isStorm ? '#475569' : isGolden ? '#FB923C' : '#7DD3FC',
      fogDensity: 0.005,
      sunColor: 0xfff0d4,
      sunIntensity: 1.62,
      hemiSky: 0x38bdf8,
      hemiGround: 0x075985,
      hemiIntensity: 0.58,
      groundBase: '#C89B3C',
      groundDetail: '#92400E',
      accentGlow: '#06B6D4',
    };
  }

  if (biome === 'mountain') {
    return {
      skyTop: isNight ? '#090F24' : isGolden ? '#1E1B4B' : '#07477A',
      skyMid: isNight ? '#1E293B' : isGolden ? '#C2410C' : '#0284C7',
      skyHorizon: isNight ? '#334155' : isGolden ? '#FDBA74' : '#93C5FD',
      fogColor: isNight ? '#1E293B' : isGolden ? '#FB923C' : '#93C5FD',
      fogDensity: 0.0055,
      sunColor: 0xffefd6,
      sunIntensity: 1.58,
      hemiSky: 0x7dd3fc,
      hemiGround: 0x334155,
      hemiIntensity: 0.56,
      groundBase: '#475569',
      groundDetail: '#94A3B8',
      accentGlow: '#38BDF8',
    };
  }

  if (biome === 'city') {
    return {
      skyTop: isNight ? '#050814' : isGolden ? '#1E3A8A' : '#07477A',
      skyMid: isNight ? '#13163B' : isGolden ? '#C2410C' : '#0284C7',
      skyHorizon: isNight ? '#271E54' : isGolden ? '#FDBA74' : '#7DD3FC',
      fogColor: isNight ? '#111430' : isGolden ? '#FB923C' : '#7DD3FC',
      fogDensity: isNight ? 0.011 : 0.0055,
      sunColor: isNight ? 0x93c5fd : isGolden ? 0xffedd5 : 0xfff1d6,
      sunIntensity: isNight ? 1.4 : 1.6,
      hemiSky: isNight ? 0x6366f1 : 0x7dd3fc,
      hemiGround: 0x1e293b,
      hemiIntensity: isNight ? 0.72 : 0.58,
      groundBase: '#1E293B',
      groundDetail: '#FACC15',
      accentGlow: isNight ? '#38BDF8' : '#F59E0B',
    };
  }

  if (biome === 'fantasy_kingdom') {
    return {
      skyTop: isNight ? '#0B0824' : '#1E1B4B',
      skyMid: isNight ? '#2E1065' : isGolden ? '#B45309' : '#5B21B6',
      skyHorizon: isNight ? '#4C1D95' : isGolden ? '#FBBF24' : '#A78BFA',
      fogColor: isNight ? '#1E1042' : isGolden ? '#D97706' : '#7C3AED',
      fogDensity: 0.0055,
      sunColor: 0xffe9b8,
      sunIntensity: 1.55,
      hemiSky: 0xa78bfa,
      hemiGround: 0x14532d,
      hemiIntensity: 0.58,
      groundBase: '#136F3A',
      groundDetail: '#0C4A26',
      accentGlow: '#A855F7',
    };
  }

  // forest / park / sunny meadow default — rich sapphire sky & deep emerald grass, zero white blowout
  return {
    skyTop: isNight ? '#080F24' : isStorm ? '#1E293B' : isGolden ? '#1E1B4B' : '#07477A',
    skyMid: isNight ? '#162038' : isStorm ? '#334155' : isGolden ? '#C2410C' : '#0284C7',
    skyHorizon: isNight ? '#27354E' : isStorm ? '#64748B' : isGolden ? '#FDBA74' : '#7DD3FC',
    fogColor: isNight ? '#162038' : isStorm ? '#475569' : isGolden ? '#EA580C' : '#7EC8F2',
    fogDensity: 0.0048,
    sunColor: isGolden ? 0xffd59e : 0xfff0d4,
    sunIntensity: isNight ? 1.35 : 1.55,
    hemiSky: isNight ? 0x60a5fa : 0x7dd3fc,
    hemiGround: 0x1e3a12,
    hemiIntensity: 0.56,
    groundBase: '#16753B',
    groundDetail: '#0D4D26',
    accentGlow: '#FBBF24',
  };
}

function createProceduralGroundTextures(
  biome: VideoBiome,
  mood: VideoMood,
  palette: PaletteConfig,
  maxAniso: number
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  ctx.fillStyle = palette.groundBase;
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#D8D8D8';
  rctx.fillRect(0, 0, size, size);

  if (biome === 'city') {
    const isWet = mood === 'night_neon' || mood === 'stormy';
    // Sidewalks + curbs + asphalt aggregate + wet puddles + dashed yellow markings
    ctx.fillStyle = '#3B4659';
    ctx.fillRect(0, 0, size, 240);
    ctx.fillRect(0, 784, size, 240);

    // Sidewalk stone tiles
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 3;
    for (let x = 0; x < size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 240);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, 784);
      ctx.lineTo(x, size);
      ctx.stroke();
    }

    // Asphalt highway core
    ctx.fillStyle = isWet ? '#0F172A' : '#1E293B';
    ctx.fillRect(0, 240, size, 544);

    // Asphalt aggregate grain
    for (let i = 0; i < 1600; i++) {
      const gx = (i * 397) % size;
      const gy = 240 + ((i * 613) % 544);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(gx, gy, 4, 4);
    }

    // Center dashed lane dividers & edge stripes
    ctx.fillStyle = '#FACC15';
    for (let x = 24; x < size; x += 128) {
      ctx.fillRect(x, 500, 68, 22);
    }
    ctx.fillStyle = isWet ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(0, 252, size, 10);
    ctx.fillRect(0, 762, size, 10);

    // Roughness map: sidewalks rougher, road asphalt medium, rain puddles super-glossy!
    rctx.fillStyle = '#C8C8C8';
    rctx.fillRect(0, 0, size, size);
    rctx.fillStyle = isWet ? '#5A5A5A' : '#A5A5A5';
    rctx.fillRect(0, 240, size, 544);
    if (isWet) {
      for (let p = 0; p < 18; p++) {
        const px = ((p * 271) % (size - 160)) + 80;
        const py = 280 + ((p * 193) % 440);
        const radX = 48 + (p % 4) * 26;
        const radY = 26 + (p % 3) * 14;
        const grad = rctx.createRadialGradient(px, py, 6, px, py, radX);
        grad.addColorStop(0, '#181818'); // ultra glossy reflection
        grad.addColorStop(1, 'rgba(90,90,90,0)');
        rctx.fillStyle = grad;
        rctx.beginPath();
        rctx.ellipse(px, py, radX, radY, 0.15, 0, Math.PI * 2);
        rctx.fill();
      }
    }
  } else if (biome === 'cyber_arena') {
    ctx.fillStyle = '#070B19';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
    ctx.lineWidth = 4;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 32; i < size; i += 128) {
      ctx.strokeRect(i - 20, i - 20, 40, 40);
    }
    rctx.fillStyle = '#3A3A3A';
    rctx.fillRect(0, 0, size, size);
  } else if (biome === 'classroom' || biome === 'indoor_studio') {
    // Rich parquet oak / studio slate tiles
    ctx.strokeStyle = palette.groundDetail;
    ctx.lineWidth = 4;
    for (let y = 0; y < size; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let row = 0; row < 16; row++) {
      const xOffset = (row % 2) * 96;
      for (let x = xOffset; x < size; x += 192) {
        ctx.beginPath();
        ctx.moveTo(x, row * 64);
        ctx.lineTo(x, (row + 1) * 64);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect((i * 157) % size, (i * 239) % size, 72, 3);
    }
    rctx.fillStyle = '#6E6E6E';
    rctx.fillRect(0, 0, size, size);
  } else {
    // Organic sculpted meadow / desert dunes / snowfield with subtle pebbles and tufts
    for (let i = 0; i < 1400; i++) {
      const rx = (i * 397) % size;
      const ry = (i * 613) % size;
      const w = 10 + (i % 24);
      const h = 6 + (i % 14);
      ctx.fillStyle = i % 3 === 0 ? palette.groundDetail : i % 3 === 1 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.ellipse(rx, ry, w * 0.5, h * 0.5, (i % 7) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    rctx.fillStyle = '#E0E0E0';
    rctx.fillRect(0, 0, size, size);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(biome === 'city' ? 6 : 9, biome === 'city' ? 1 : 9);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(biome === 'city' ? 6 : 9, biome === 'city' ? 1 : 9);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function createSkyDomeTexture(
  palette: PaletteConfig,
  mood: VideoMood,
  biome: VideoBiome
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.32, palette.skyMid);
  grad.addColorStop(0.54, palette.skyHorizon);
  grad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const isNight = mood === 'night_neon' || biome === 'space' || biome === 'cyber_arena';
  const isGolden = mood === 'golden_hour';

  if (isNight || biome === 'fantasy_kingdom') {
    // Crisp starfield & diagonal aurora nebula ribbons
    for (let i = 0; i < 240; i++) {
      const sx = (i * 193) % w;
      const sy = (i * 97) % Math.round(h * 0.5);
      const r = i % 9 === 0 ? 1.8 : 0.9;
      ctx.fillStyle = i % 5 === 0 ? '#93C5FD' : '#F8FAFC';
      ctx.globalAlpha = 0.35 + ((i * 37) % 65) / 100;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Subtle atmospheric aurora glow
    const aur = ctx.createLinearGradient(0, h * 0.14, w, h * 0.42);
    aur.addColorStop(0, 'rgba(56, 189, 248, 0)');
    aur.addColorStop(0.4, biome === 'cyber_arena' ? 'rgba(236, 72, 153, 0.22)' : 'rgba(56, 189, 248, 0.2)');
    aur.addColorStop(0.7, 'rgba(168, 85, 247, 0.18)');
    aur.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aur;
    ctx.fillRect(0, h * 0.12, w, h * 0.32);
  }

  // Sun or Moon celestial corona near horizon/upper sky (kept subtle so GPU Bloom never blows out)
  const sunX = w * 0.72;
  const sunY = isGolden ? h * 0.36 : h * 0.24;
  const coronaRadius = isGolden ? 105 : isNight ? 62 : 76;
  const corona = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, coronaRadius);
  corona.addColorStop(0, isNight ? 'rgba(203, 213, 225, 0.85)' : 'rgba(255, 248, 220, 0.82)');
  corona.addColorStop(0.26, isGolden ? 'rgba(251, 146, 60, 0.42)' : isNight ? 'rgba(96, 165, 250, 0.25)' : 'rgba(253, 230, 138, 0.32)');
  corona.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(sunX, sunY, coronaRadius, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.7, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function buildHorizonSilhouetteRing(
  biome: VideoBiome,
  mood: VideoMood,
  palette: PaletteConfig
): THREE.Group | null {
  if (biome === 'classroom' || biome === 'indoor_studio') return null;

  const group = new THREE.Group();
  const isCity = biome === 'city' || biome === 'cyber_arena';
  const isNight = mood === 'night_neon' || biome === 'cyber_arena' || biome === 'space';

  if (isCity) {
    const count = 32;
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const towerMat = new THREE.MeshStandardMaterial({
      color: isNight ? '#0B1222' : '#334155',
      roughness: 0.75,
      metalness: 0.35,
    });
    const inst = new THREE.InstancedMesh(towerGeo, towerMat, count);
    const crownGeo = new THREE.BoxGeometry(1.02, 0.25, 1.02);
    const crownMat = new THREE.MeshBasicMaterial({ color: palette.accentGlow });
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const rad = 39 + (i % 3) * 3.5;
      const h = 8 + ((i * 7) % 14);
      const w = 3.2 + (i % 4) * 0.9;
      _dummy.position.set(Math.cos(ang) * rad, h * 0.5 - 0.5, Math.sin(ang) * rad);
      _dummy.rotation.set(0, -ang, 0);
      _dummy.scale.set(w, h, w);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(Math.cos(ang) * rad, h - 0.4, Math.sin(ang) * rad);
      _dummy.scale.set(w, 1, w);
      _dummy.updateMatrix();
      crowns.setMatrixAt(i, _dummy.matrix);
    }
    inst.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(inst, crowns);
    return group;
  }

  // Sculpted 360-degree distant mountain/ridge silhouette ring
  const ridgeGeo = new THREE.CylinderGeometry(41, 46, 13, 48, 1, true);
  const pos = ridgeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0) {
      const angle = Math.atan2(pos.getZ(i), pos.getX(i));
      const peak =
        Math.sin(angle * 7.0) * 3.2 +
        Math.cos(angle * 13.0) * 1.9 +
        Math.sin(angle * 3.0) * 2.1;
      pos.setY(i, 4.5 + Math.abs(peak));
    } else {
      pos.setY(i, -2.5);
    }
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: isNight ? '#16213E' : palette.fogColor,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
  group.add(ridge);
  return group;
}

function buildActorGroup(spec: VideoActorSpec, shadowTex: THREE.CanvasTexture): ActorRig {
  const group = new THREE.Group();
  const primaryMat =
    spec.role === 'car'
      ? new THREE.MeshPhysicalMaterial({
          color: spec.color || '#2563EB',
          roughness: 0.18,
          metalness: 0.78,
          clearcoat: 0.92,
          clearcoatRoughness: 0.1,
        })
      : new THREE.MeshStandardMaterial({
          color: spec.color || '#2563EB',
          roughness: 0.42,
          metalness: spec.role === 'robot' || spec.role === 'rocket' ? 0.68 : 0.14,
        });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor || '#F59E0B',
    roughness: 0.25,
    metalness: 0.45,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#FCD5B5',
    roughness: 0.62,
    metalness: 0.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.7,
    metalness: 0.2,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: spec.accentColor || '#38BDF8',
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });

  const rig: ActorRig = { spec, group, shadow: new THREE.Mesh() };

  if (spec.role === 'car') {
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.26, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const hubMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.18, metalness: 0.9 });

    const wheels: THREE.Object3D[] = [];
    const wheelOffsets: Array<[number, number, number]> = [
      [-0.76, 0.32, 0.92],
      [0.76, 0.32, 0.92],
      [-0.76, 0.32, -0.92],
      [0.76, 0.32, -0.92],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(wheelGeo, darkMat);
      const rim = new THREE.Mesh(rimGeo, hubMat);
      tire.castShadow = true;
      wg.add(tire, rim);
      group.add(wg);
      wheels.push(wg);
    }

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-1.42, 0.32);
    bodyShape.lineTo(1.45, 0.32);
    bodyShape.lineTo(1.42, 0.62);
    bodyShape.lineTo(0.85, 0.78);
    bodyShape.lineTo(0.38, 1.14);
    bodyShape.lineTo(-0.52, 1.14);
    bodyShape.lineTo(-1.18, 0.84);
    bodyShape.lineTo(-1.44, 0.72);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.36,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    bodyGeo.translate(0, 0, -0.68);
    bodyGeo.rotateY(-Math.PI / 2);
    const chassis = new THREE.Mesh(bodyGeo, primaryMat);
    chassis.castShadow = true;

    const glassMatCar = new THREE.MeshPhysicalMaterial({
      color: '#0F172A',
      roughness: 0.08,
      metalness: 0.85,
      clearcoat: 1.0,
    });
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.3, 1.18), glassMatCar);
    windshield.position.set(0, 0.96, -0.04);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 2.35), accentMat);
    stripe.position.set(0, 0.8, 0.25);

    const strutGeo = new THREE.BoxGeometry(0.08, 0.24, 0.14);
    const strutL = new THREE.Mesh(strutGeo, darkMat);
    strutL.position.set(-0.48, 0.94, -1.26);
    const strutR = strutL.clone();
    strutR.position.x = 0.48;
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 0.3), darkMat);
    spoiler.position.set(0, 1.08, -1.3);

    const headlightL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.08), glowMat);
    headlightL.position.set(-0.46, 0.56, 1.44);
    const headlightR = headlightL.clone();
    headlightR.position.x = 0.46;

    // Volumetric forward headlight beams!
    const beamL = createVolumetricBeamMesh('#E0F2FE', 0.12, 1.15, 5.2, 0.28);
    beamL.rotation.x = Math.PI / 2;
    beamL.position.set(-0.46, 0.48, 4.0);
    const beamR = createVolumetricBeamMesh('#E0F2FE', 0.12, 1.15, 5.2, 0.28);
    beamR.rotation.x = Math.PI / 2;
    beamR.position.set(0.46, 0.48, 4.0);

    // Subtle neon underglow strip
    const underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 2.5),
      new THREE.MeshBasicMaterial({
        color: spec.accentColor || '#22D3EE',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.set(0, 0.05, 0);

    const tailMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#EF4444',
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.08), tailMat);
    tailL.position.set(-0.45, 0.62, -1.45);
    const tailR = tailL.clone();
    tailR.position.x = 0.45;

    const mirrorGeo = new THREE.BoxGeometry(0.18, 0.1, 0.14);
    const mirrorL = new THREE.Mesh(mirrorGeo, primaryMat);
    mirrorL.position.set(-0.8, 0.86, 0.38);
    const mirrorR = mirrorL.clone();
    mirrorR.position.x = 0.8;

    const chassisPivot = new THREE.Group();
    chassisPivot.add(
      chassis,
      windshield,
      stripe,
      strutL,
      strutR,
      spoiler,
      headlightL,
      headlightR,
      beamL,
      beamR,
      underglow,
      tailL,
      tailR,
      mirrorL,
      mirrorR
    );
    group.add(chassisPivot);
    rig.chassis = chassisPivot;
    rig.wheels = wheels;
  } else if (spec.role === 'drone') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), primaryMat);
    body.scale.set(1.2, 0.55, 1.2);
    body.position.y = 0.5;
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.15, 12), glowMat);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(0, 0.44, 0.45);
    const searchCone = createVolumetricBeamMesh(spec.accentColor || '#38BDF8', 0.12, 1.35, 3.8, 0.22);
    searchCone.rotation.x = Math.PI / 6;
    searchCone.position.set(0, -1.25, 0.9);
    group.add(body, eye, searchCone);

    const rotors: THREE.Object3D[] = [];
    const armAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    for (const ang of armAngles) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.95), darkMat);
      arm.position.set(Math.cos(ang) * 0.42, 0.54, Math.sin(ang) * 0.42);
      arm.rotation.y = -ang + Math.PI / 2;
      group.add(arm);

      const rotorPivot = new THREE.Group();
      rotorPivot.position.set(Math.cos(ang) * 0.85, 0.62, Math.sin(ang) * 0.85);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 0.09), accentMat);
      rotorPivot.add(blade);
      group.add(rotorPivot);
      rotors.push(rotorPivot);
    }
    rig.rotors = rotors;
  } else if (spec.role === 'rocket') {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.65, 16), primaryMat);
    hull.position.y = 1.0;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.65, 16), accentMat);
    nose.position.y = 2.15;
    const windowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), glowMat);
    windowMesh.position.set(0, 1.25, 0.34);

    const finGeo = new THREE.BoxGeometry(0.08, 0.55, 0.45);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(Math.cos(a) * 0.45, 0.4, Math.sin(a) * 0.45);
      fin.rotation.y = -a;
      group.add(fin);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.95, 12),
      new THREE.MeshBasicMaterial({ color: '#F59E0B' })
    );
    flame.rotation.x = Math.PI;
    flame.position.y = -0.22;
    group.add(hull, nose, windowMesh, flame);
    rig.flame = flame;
  } else if (spec.role === 'cat' || spec.role === 'dog') {
    const isCat = spec.role === 'cat';
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.52, 8, 12), primaryMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.56, 0);
    torso.castShadow = true;

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16), accentMat);
    collar.position.set(0, 0.68, 0.34);

    const head = new THREE.Group();
    head.position.set(0, 0.88, 0.48);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), primaryMat);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(isCat ? 0.18 : 0.24, 0.16, 0.22), accentMat);
    snout.position.set(0, -0.06, 0.28);
    const earGeo = isCat ? new THREE.ConeGeometry(0.11, 0.24, 8) : new THREE.BoxGeometry(0.12, 0.26, 0.1);
    const earL = new THREE.Mesh(earGeo, accentMat);
    earL.position.set(-0.18, 0.28, 0);
    const earR = earL.clone();
    earR.position.x = 0.18;
    const eyeGeo = new THREE.SphereGeometry(0.05, 8, 8);
    const eyeL = new THREE.Mesh(eyeGeo, darkMat);
    eyeL.position.set(-0.12, 0.06, 0.28);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    head.add(skull, snout, earL, earR, eyeL, eyeR);

    const tail = new THREE.Group();
    tail.position.set(0, 0.65, -0.46);
    const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 8), accentMat);
    tailMesh.rotation.x = -Math.PI / 3;
    tailMesh.position.set(0, 0.15, -0.18);
    tail.add(tailMesh);

    const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.4, 8);
    const legOffsets: Array<[number, number]> = [
      [-0.18, 0.34],
      [0.18, 0.34],
      [-0.18, -0.34],
      [0.18, -0.34],
    ];
    const extraLegs: THREE.Object3D[] = [];
    for (const [lx, lz] of legOffsets) {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.4, lz);
      const lm = new THREE.Mesh(legGeo, primaryMat);
      lm.position.y = -0.2;
      lm.castShadow = true;
      lp.add(lm);
      group.add(lp);
      extraLegs.push(lp);
    }

    group.add(torso, collar, head, tail);
    rig.head = head;
    rig.tail = tail;
    rig.extraLegs = extraLegs;
  } else if (spec.role === 'bird' || spec.role === 'dragon') {
    const isDragon = spec.role === 'dragon';
    const bodyScale = isDragon ? 1.35 : 0.75;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38 * bodyScale, 14, 12), primaryMat);
    body.scale.set(0.9, 0.85, 1.55);
    body.position.y = 0.55;

    const head = new THREE.Group();
    head.position.set(0, 0.75, 0.55 * bodyScale);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24 * bodyScale, 12, 12), primaryMat);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11 * bodyScale, 0.32 * bodyScale, 8), accentMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.02, 0.25 * bodyScale);
    head.add(headMesh, beak);

    const leftWing = new THREE.Group();
    leftWing.position.set(-0.28 * bodyScale, 0.62, 0.05);
    const lwMesh = new THREE.Mesh(new THREE.BoxGeometry(1.0 * bodyScale, 0.06, 0.5 * bodyScale), accentMat);
    lwMesh.position.x = -0.5 * bodyScale;
    leftWing.add(lwMesh);

    const rightWing = new THREE.Group();
    rightWing.position.set(0.28 * bodyScale, 0.62, 0.05);
    const rwMesh = new THREE.Mesh(new THREE.BoxGeometry(1.0 * bodyScale, 0.06, 0.5 * bodyScale), accentMat);
    rwMesh.position.x = 0.5 * bodyScale;
    rightWing.add(rwMesh);

    const tail = new THREE.Group();
    tail.position.set(0, 0.54, -0.6 * bodyScale);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.14 * bodyScale, 0.75 * bodyScale, 8), primaryMat);
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.z = -0.3 * bodyScale;
    tail.add(tailCone);

    group.add(body, head, leftWing, rightWing, tail);
    rig.head = head;
    rig.leftWing = leftWing;
    rig.rightWing = rightWing;
    rig.tail = tail;
  } else {
    // Articulated Human / Student / Wizard / Robot with jacket collar, belt, shoulder pads & expressive eyes
    const isRobot = spec.role === 'robot';
    const isWizard = spec.role === 'wizard';
    const isStudent = spec.role === 'student';

    const legGeo = new THREE.CylinderGeometry(0.12, 0.1, 0.66, 10);
    const shoeGeo = new THREE.BoxGeometry(0.24, 0.14, 0.34);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.18, 0.78, 0);
    const llMesh = new THREE.Mesh(legGeo, darkMat);
    llMesh.position.y = -0.35;
    llMesh.castShadow = true;
    const lShoe = new THREE.Mesh(shoeGeo, accentMat);
    lShoe.position.set(0, -0.71, 0.05);
    leftLeg.add(llMesh, lShoe);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.18, 0.78, 0);
    const rlMesh = new THREE.Mesh(legGeo, darkMat);
    rlMesh.position.y = -0.35;
    rlMesh.castShadow = true;
    const rShoe = new THREE.Mesh(shoeGeo, accentMat);
    rShoe.position.set(0, -0.71, 0.05);
    rightLeg.add(rlMesh, rShoe);

    const torso = new THREE.Mesh(
      isWizard
        ? new THREE.CylinderGeometry(0.26, 0.44, 0.88, 12)
        : new THREE.BoxGeometry(0.58, 0.72, 0.34),
      primaryMat
    );
    torso.position.set(0, 1.16, 0);
    torso.castShadow = true;

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.38), darkMat);
    belt.position.set(0, 0.86, 0);

    const chestBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.2, 0.06),
      isRobot ? glowMat : accentMat
    );
    chestBadge.position.set(0, 1.24, 0.18);

    const shoulderGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const shL = new THREE.Mesh(shoulderGeo, accentMat);
    shL.position.set(-0.36, 1.44, 0);
    const shR = shL.clone();
    shR.position.x = 0.36;

    if (isStudent) {
      const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.22), accentMat);
      backpack.position.set(0, 1.18, -0.25);
      group.add(backpack);
    }

    const armGeo = new THREE.CylinderGeometry(0.09, 0.08, 0.58, 10);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.38, 1.44, 0);
    const laMesh = new THREE.Mesh(armGeo, primaryMat);
    laMesh.position.y = -0.26;
    laMesh.castShadow = true;
    leftArm.add(laMesh);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.38, 1.44, 0);
    const raMesh = new THREE.Mesh(armGeo, primaryMat);
    raMesh.position.y = -0.26;
    raMesh.castShadow = true;
    rightArm.add(raMesh);

    if (isWizard) {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.45, 8), darkMat);
      staff.position.set(0, -0.3, 0.25);
      staff.rotation.x = Math.PI / 3;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), glowMat);
      orb.position.set(0, 0.15, 0.86);
      rightArm.add(staff, orb);
      rig.staffOrb = orb;
    }

    const head = new THREE.Group();
    head.position.set(0, 1.72, 0);
    const skull = new THREE.Mesh(
      isRobot ? new THREE.BoxGeometry(0.46, 0.42, 0.42) : new THREE.SphereGeometry(0.27, 16, 14),
      isRobot ? primaryMat : skinMat
    );
    skull.castShadow = true;
    head.add(skull);

    if (isRobot) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), glowMat);
      visor.position.set(0, 0.04, 0.2);
      const voiceBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.06), glowMat);
      voiceBar.position.set(0, -0.11, 0.21);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8), accentMat);
      antenna.position.set(0, 0.32, 0);
      head.add(visor, voiceBar, antenna);
      rig.mouth = voiceBar;
    } else {
      const eyeGeo = new THREE.SphereGeometry(0.044, 8, 8);
      const eyeL = new THREE.Mesh(eyeGeo, darkMat);
      eyeL.position.set(-0.09, 0.04, 0.24);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.09;

      const browGeo = new THREE.BoxGeometry(0.09, 0.024, 0.03);
      const browL = new THREE.Mesh(browGeo, darkMat);
      browL.position.set(-0.09, 0.11, 0.25);
      const browR = browL.clone();
      browR.position.x = 0.09;

      const mouthMat = new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.45 });
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.04), mouthMat);
      mouth.position.set(0, -0.09, 0.245);

      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        darkMat
      );
      hair.position.y = 0.02;
      head.add(eyeL, eyeR, browL, browR, mouth, hair);
      rig.eyeL = eyeL;
      rig.eyeR = eyeR;
      rig.browL = browL;
      rig.browR = browR;
      rig.mouth = mouth;

      if (isWizard) {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), accentMat);
        brim.position.y = 0.22;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.56, 16), primaryMat);
        cone.position.y = 0.5;
        head.add(brim, cone);
      }
    }

    group.add(leftLeg, rightLeg, torso, belt, chestBadge, shL, shR, leftArm, rightArm, head);
    rig.leftLeg = leftLeg;
    rig.rightLeg = rightLeg;
    rig.leftArm = leftArm;
    rig.rightArm = rightArm;
    rig.head = head;
  }

  group.scale.setScalar(spec.scale || 1);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.85 * (spec.scale || 1), 20),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  rig.shadow = shadow;
  return rig;
}

function buildPropGroup(spec: VideoPropSpec, mood: VideoMood): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: spec.color || '#16A34A',
    roughness: 0.72,
    metalness: 0.08,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.85, metalness: 0.05 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.88, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#BAE6FD', roughness: 0.16, metalness: 0.58 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.28, metalness: 0.78 });

  switch (spec.kind) {
    case 'tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.8, 10), woodMat);
      trunk.position.y = 0.9;
      trunk.castShadow = true;
      const canopy1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), baseMat);
      canopy1.position.set(0, 2.25, 0);
      canopy1.castShadow = true;
      const canopy2 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), baseMat);
      canopy2.position.set(0.55, 1.9, 0.2);
      const canopy3 = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 10), baseMat);
      canopy3.position.set(-0.5, 2.0, -0.2);
      g.add(trunk, canopy1, canopy2, canopy3);
      break;
    }
    case 'pine': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.3, 10), woodMat);
      trunk.position.y = 0.65;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.4, 12), baseMat);
      c1.position.y = 1.6;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 12), baseMat);
      c2.position.y = 2.4;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.0, 12), baseMat);
      c3.position.y = 3.1;
      g.add(trunk, c1, c2, c3);
      break;
    }
    case 'house': {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.36, 2.95), stoneMat);
      plinth.position.y = 0.18;
      const wallMat = new THREE.MeshStandardMaterial({
        color: '#E2D4C0',
        roughness: 0.85,
        metalness: 0.04,
      });
      const walls = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.0, 2.45), wallMat);
      walls.position.y = 1.36;
      walls.castShadow = true;
      const beamMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.88 });
      const timberBar = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.14, 2.54), beamMat);
      timberBar.position.y = 2.34;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.58, 1.5, 4),
        new THREE.MeshStandardMaterial({ color: spec.color || '#7C2D12', roughness: 0.78 })
      );
      roof.position.y = 3.06;
      roof.rotation.y = Math.PI / 4;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.0, 0.4), stoneMat);
      chimney.position.set(0.78, 3.3, -0.5);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.22, 0.12), woodMat);
      door.position.set(0, 0.94, 1.24);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldMat);
      knob.position.set(0.2, 0.9, 1.32);
      const isDarkScene = mood === 'night_neon' || mood === 'stormy';
      const warmWinMat = new THREE.MeshStandardMaterial({
        color: isDarkScene ? '#FDE047' : '#93C5FD',
        emissive: isDarkScene ? '#F59E0B' : '#000000',
        emissiveIntensity: isDarkScene ? 1.45 : 0,
        roughness: 0.25,
      });
      const winL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.1), warmWinMat);
      winL.position.set(-0.82, 1.45, 1.24);
      const winR = winL.clone();
      winR.position.x = 0.82;
      g.add(plinth, walls, timberBar, roof, chimney, door, knob, winL, winR);
      break;
    }
    case 'building': {
      const h = 6.2;
      const bCanvas = document.createElement('canvas');
      bCanvas.width = 256;
      bCanvas.height = 512;
      const bCtx = bCanvas.getContext('2d')!;
      bCtx.fillStyle = spec.color || '#1E293B';
      bCtx.fillRect(0, 0, 256, 512);
      const winColor = mood === 'night_neon' ? '#38BDF8' : mood === 'golden_hour' ? '#FDE047' : '#BAE6FD';
      for (let row = 0; row < 12; row++) {
        for (let col = 0; col < 6; col++) {
          const lit = (row * 7 + col * 3) % 5 !== 0;
          bCtx.fillStyle = lit ? winColor : '#090D16';
          bCtx.fillRect(14 + col * 39, 18 + row * 40, 26, 26);
        }
      }
      const facadeTex = new THREE.CanvasTexture(bCanvas);
      facadeTex.colorSpace = THREE.SRGBColorSpace;
      const towerMat = new THREE.MeshStandardMaterial({
        map: facadeTex,
        emissive: mood === 'night_neon' ? '#0EA5E9' : '#000000',
        emissiveMap: mood === 'night_neon' ? facadeTex : null,
        emissiveIntensity: mood === 'night_neon' ? 0.65 : 0,
        roughness: 0.28,
        metalness: 0.62,
      });

      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.75, h, 2.75), towerMat);
      tower.position.y = h / 2 + 0.4;
      tower.castShadow = true;
      const podium = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.75, 3.25), stoneMat);
      podium.position.y = 0.375;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.12, 0.78),
        new THREE.MeshStandardMaterial({ color: '#0EA5E9', emissive: '#38BDF8', emissiveIntensity: 1.4 })
      );
      canopy.position.set(0, 0.95, 1.65);
      const penthouse = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.5), stoneMat);
      penthouse.position.y = h + 0.65;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 1.35, 8), goldMat);
      spire.position.y = h + 1.55;
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#38BDF8', emissiveIntensity: 2.2 })
      );
      beacon.position.y = h + 2.22;
      g.add(podium, canopy, tower, penthouse, spire, beacon);
      break;
    }
    case 'desk': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.95), baseMat);
      top.position.y = 0.82;
      const legGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.8, 8);
      for (const [lx, lz] of [[-0.76, -0.38], [0.76, -0.38], [-0.76, 0.38], [0.76, 0.38]]) {
        const leg = new THREE.Mesh(legGeo, stoneMat);
        leg.position.set(lx, 0.4, lz);
        g.add(leg);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.56), stoneMat);
      seat.position.set(0, 0.48, 0.68);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.08), stoneMat);
      back.position.set(0, 0.76, 0.94);
      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.44, 0.06),
        new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.95, roughness: 0.2 })
      );
      monitor.position.set(-0.2, 1.14, -0.2);
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.07, 0.32),
        new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.65 })
      );
      book.position.set(0.45, 0.92, 0.12);
      g.add(top, seat, back, monitor, book);
      break;
    }
    case 'bookshelf': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.55), baseMat);
      frame.position.y = 1.3;
      const rowColors = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'];
      for (let r = 0; r < 3; r++) {
        const row = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 0.38, 0.42),
          new THREE.MeshStandardMaterial({ color: rowColors[r % rowColors.length], roughness: 0.6 })
        );
        row.position.set(0, 0.65 + r * 0.72, 0.08);
        g.add(row);
      }
      g.add(frame);
      break;
    }
    case 'mountain': {
      const mainPeak = new THREE.Mesh(new THREE.ConeGeometry(2.9, 5.2, 7), baseMat);
      mainPeak.position.y = 2.6;
      const snowCap = new THREE.Mesh(
        new THREE.ConeGeometry(1.08, 1.9, 7),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7 })
      );
      snowCap.position.y = 4.25;
      const sidePeak = new THREE.Mesh(new THREE.ConeGeometry(2.0, 3.4, 6), baseMat);
      sidePeak.position.set(1.9, 1.7, 0.6);
      g.add(mainPeak, snowCap, sidePeak);
      break;
    }
    case 'rock': {
      const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), baseMat);
      r1.scale.set(1.2, 0.78, 1.0);
      r1.position.y = 0.52;
      const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), stoneMat);
      r2.position.set(0.75, 0.34, 0.3);
      const r3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), baseMat);
      r3.position.set(-0.68, 0.28, -0.2);
      g.add(r1, r2, r3);
      break;
    }
    case 'boat': {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 3.2), baseMat);
      hull.position.y = 0.28;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 2.8), woodMat);
      deck.position.y = 0.58;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8), woodMat);
      mast.position.set(0, 1.85, 0.1);
      const sail = new THREE.Mesh(
        new THREE.ConeGeometry(1.0, 1.9, 3),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.6 })
      );
      sail.position.set(0, 1.95, 0.35);
      sail.scale.set(0.12, 1, 1.1);
      g.add(hull, deck, mast, sail);
      break;
    }
    case 'streetlamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.4, 10), stoneMat);
      base.position.y = 0.2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.3, 10), stoneMat);
      post.position.y = 1.9;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.08), stoneMat);
      arm.position.set(0.3, 3.5, 0);
      const bulbColor = spec.color || '#FDE047';
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 10),
        new THREE.MeshStandardMaterial({
          color: bulbColor,
          emissive: bulbColor,
          emissiveIntensity: 2.3,
        })
      );
      bulb.position.set(0.58, 3.38, 0);
      const cone = createVolumetricBeamMesh(bulbColor, 0.18, 1.55, 3.25, 0.26);
      cone.position.set(0.58, 1.72, 0);
      g.add(base, post, arm, bulb, cone);
      break;
    }
    case 'portal': {
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.2, 0.65), stoneMat);
      pillarL.position.set(-1.35, 1.6, 0);
      const pillarR = pillarL.clone();
      pillarR.position.x = 1.35;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 0.75), stoneMat);
      lintel.position.y = 3.35;
      const portalColor = spec.color || '#A855F7';
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.14, 12, 24),
        new THREE.MeshStandardMaterial({
          color: portalColor,
          emissive: portalColor,
          emissiveIntensity: 2.3,
        })
      );
      ring.position.set(0, 1.75, 0);
      const portalDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.86, 24),
        new THREE.MeshBasicMaterial({
          color: portalColor,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      portalDisc.position.set(0, 1.75, 0);
      g.add(pillarL, pillarR, lintel, ring, portalDisc);
      break;
    }
    case 'stage': {
      const deckMat = new THREE.MeshStandardMaterial({
        color: '#0F172A',
        roughness: 0.28,
        metalness: 0.65,
      });
      const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.45, 8), deckMat);
      platform.position.y = 0.22;
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(3.45, 0.08, 10, 32),
        new THREE.MeshStandardMaterial({ color: '#22D3EE', emissive: '#22D3EE', emissiveIntensity: 2.1 })
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.44;
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.05, 8, 32),
        new THREE.MeshStandardMaterial({ color: '#EC4899', emissive: '#EC4899', emissiveIntensity: 2.0 })
      );
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.46;

      // Concert light truss towers + overhead gantry + speaker stacks + multi-beam lasers
      const trussMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.8 });
      const towerL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.8, 0.28), trussMat);
      towerL.position.set(-3.1, 2.4, -1.8);
      const towerR = towerL.clone();
      towerR.position.x = 3.1;
      const gantry = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.26, 0.3), trussMat);
      gantry.position.set(0, 4.75, -1.8);

      const speakerL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.8, 0.85), deckMat);
      speakerL.position.set(-3.9, 0.9, -1.4);
      const speakerR = speakerL.clone();
      speakerR.position.x = 3.9;
      const eqMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#38BDF8', emissiveIntensity: 2.0 });
      const coneL = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 16), eqMat);
      coneL.position.set(-3.9, 1.2, -0.95);
      const coneR = coneL.clone();
      coneR.position.x = 3.9;

      const beamC = createVolumetricBeamMesh('#38BDF8', 0.38, 2.2, 4.8, 0.2);
      beamC.position.set(0, 2.8, -0.4);
      const beamL = createVolumetricBeamMesh('#EC4899', 0.22, 1.5, 4.6, 0.18);
      beamL.position.set(-2.0, 2.7, -0.9);
      beamL.rotation.z = -0.28;
      const beamR = createVolumetricBeamMesh('#A855F7', 0.22, 1.5, 4.6, 0.18);
      beamR.position.set(2.0, 2.7, -0.9);
      beamR.rotation.z = 0.28;

      g.add(platform, trim, innerRing, towerL, towerR, gantry, speakerL, speakerR, coneL, coneR, beamC, beamL, beamR);
      break;
    }
    case 'chest': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.75), woodMat);
      box.position.y = 0.32;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.1, 10, 1, false, 0, Math.PI), baseMat);
      lid.rotation.z = Math.PI / 2;
      lid.position.y = 0.64;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.08), goldMat);
      lock.position.set(0, 0.58, 0.39);
      g.add(box, lid, lock);
      break;
    }
    case 'fountain': {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.45, 20), stoneMat);
      basin.position.y = 0.22;
      const water = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.08, 20), glassMat);
      water.position.y = 0.44;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 1.25, 12), stoneMat);
      pillar.position.y = 0.95;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.25, 0.28, 16), stoneMat);
      bowl.position.y = 1.55;
      g.add(basin, water, pillar, bowl);
      break;
    }
    case 'goalpost': {
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 10), baseMat);
      pL.position.set(0, 1.1, -1.6);
      const pR = pL.clone();
      pR.position.z = 1.6;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.3, 10), baseMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(0, 2.2, 0);
      g.add(pL, pR, bar);
      break;
    }
    case 'ball': {
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 16, 16),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.4 })
      );
      sphere.position.y = 0.36;
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.04, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.5 })
      );
      stripe.position.y = 0.36;
      g.add(sphere, stripe);
      break;
    }
    case 'flower':
    default: {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.65, 8),
        new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.7 })
      );
      stem.position.y = 0.32;
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
      center.position.y = 0.72;
      g.add(stem, center);
      const petalGeo = new THREE.SphereGeometry(0.14, 8, 8);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const petal = new THREE.Mesh(petalGeo, baseMat);
        petal.scale.set(1.2, 0.5, 0.8);
        petal.position.set(Math.cos(a) * 0.22, 0.7, Math.sin(a) * 0.22);
        g.add(petal);
      }
      break;
    }
  }

  g.scale.setScalar(spec.scale || 1);
  if (spec.rotationY) g.rotation.y = spec.rotationY;
  return g;
}

export class ThreeVideoEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldGroup: THREE.Group;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private heroLight: THREE.PointLight;
  private worldAccentLight: THREE.PointLight;
  private shadowTex: THREE.CanvasTexture;
  private skyMesh: THREE.Mesh;
  private waterMesh: THREE.Mesh | null = null;
  private particlesMesh: THREE.InstancedMesh | null = null;
  private particleSeeds: Array<{ x: number; y: number; z: number; speed: number; phase: number }> = [];
  private trailMesh: THREE.InstancedMesh | null = null;
  private trailHistory: Array<{ x: number; y: number; z: number; scale: number }> = [];
  private cloudGroups: Array<{ group: THREE.Group; speed: number; radius: number; angle: number; baseY: number }> = [];
  private swayProps: Array<{ group: THREE.Object3D; kind: VideoPropSpec['kind']; baseY: number; phase: number }> = [];
  private fireFlames: THREE.Object3D[] = [];
  private baseSunIntensity = 2.2;
  private baseSunColor = 0xfffbeb;
  private activeActors: ActorRig[] = [];
  private activeMixers: THREE.AnimationMixer[] = [];
  private autoGlbAssets: AutoGlbAssetPayload[] = [];
  private autoGlbEpoch = 0;
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private customPropRoot: THREE.Group | null = null;
  private autoPropRoot: THREE.Group | null = null;
  private activeSceneId = '';
  private activeBiome: VideoBiome = 'forest';
  private activeMood: VideoMood = 'daylight';
  private activeWeather: VideoWeatherType = 'clear';
  private camPos = new THREE.Vector3(0, 5.5, 13.5);
  private camLook = new THREE.Vector3(0, 1.2, 0);
  private renderOptions: CinemaRenderOptions = {
    cameraOverride: 'auto',
    animationIntensity: 'dynamic',
    visualStyle: 'Auto (AI Decides)',
    aspectRatio: '16:9',
    filmGrade: 'auto',
    cinemaBars: false,
    isSpeaking: false,
  };

  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private renderBusy = false;
  private renderDirty = false;
  private isPlaying = false;
  private lastClockMs = 0;
  private storyboard: VideoStoryboard | null = null;
  private currentTime = 0;
  private onTimeAdvance?: (nextTime: number, finished: boolean) => void;

  constructor(container: HTMLElement, onTimeAdvance?: (nextTime: number, finished: boolean) => void) {
    this.container = container;
    this.onTimeAdvance = onTimeAdvance;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth || 960);
    const height = Math.max(180, container.clientHeight || 540);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.borderRadius = '0.75rem';
    this.renderer.domElement.setAttribute('data-testid', 'video-studio-canvas');

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 220);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x3f6212, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffbeb, 2.3);
    this.keyLight.position.set(12, 18, 10);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 60;
      const d = 18;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    this.rimLight.position.set(-14, 11, -15);
    this.scene.add(this.rimLight);

    // Dynamic focal practical lights (non-shadow for mobile 60 FPS)
    this.heroLight = new THREE.PointLight(0x38bdf8, 1.4, 14, 1.6);
    this.heroLight.position.set(0, 2, 0);
    this.scene.add(this.heroLight);

    this.worldAccentLight = new THREE.PointLight(0xa855f7, 1.2, 18, 1.5);
    this.worldAccentLight.position.set(0, 3, -5);
    this.scene.add(this.worldAccentLight);

    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(92, 24, 16),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false })
    );
    this.scene.add(this.skyMesh);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.shadowTex = createContactShadowTexture();

    // Hardware GPU cinema post-processing stack:
    // Render HDR -> Selective Bloom (threshold > 1.18 so daylight/sky NEVER blow out!) -> OutputPass (ACES + sRGB) -> CinemaFilmGradeShader
    if (!this.isSoftwareGl) {
      const rt = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.35, 1.18);
      this.composer.addPass(this.bloomPass);

      this.composer.addPass(new OutputPass());

      this.gradePass = new ShaderPass(CinemaFilmGradeShader);
      this.composer.addPass(this.gradePass);
    }
  }

  private renderScene() {
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private resolveEffectiveGradeMode(mood: VideoMood, biome: VideoBiome): number {
    const requested = this.renderOptions.filmGrade;
    if (requested === 'clean') return 0;
    if (requested === 'anamorphic') return 1;
    if (requested === 'neon_cyber') return 2;
    if (requested === 'kodak_gold') return 3;
    if (requested === 'noir') return 4;

    // Auto director film grade selection based on scene mood/biome
    if (mood === 'night_neon' || biome === 'cyber_arena') return 2;
    if (mood === 'golden_hour' || biome === 'desert') return 3;
    return 1;
  }

  public getCanvasElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public setRenderOptions(opts: Partial<CinemaRenderOptions>) {
    this.renderOptions = { ...this.renderOptions, ...opts };
    if (this.renderOptions.visualStyle === 'Cinematic 3D') {
      this.renderer.toneMappingExposure = 1.05;
    } else if (this.renderOptions.visualStyle === 'Realistic 3D') {
      this.renderer.toneMappingExposure = 1.15;
    } else {
      this.renderer.toneMappingExposure = 1.1;
    }
    if (this.gradePass) {
      this.gradePass.uniforms.uGradeMode.value = this.resolveEffectiveGradeMode(
        this.activeMood,
        this.activeBiome
      );
    }
    if (!this.isPlaying && this.storyboard && !this.disposed) {
      const frame = resolveTimelineFrame(this.storyboard, this.currentTime);
      if (frame) {
        this.updateSceneKinematics(
          frame.scene,
          frame.sceneProgress,
          this.currentTime,
          0.033,
          opts.cameraOverride !== undefined
        );
        this.requestRender();
      }
    }
  }

  public resize() {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || 960);
    const height = Math.max(180, this.container.clientHeight || 540);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    if (!this.isPlaying) {
      this.requestRender();
    }
  }

  public syncTimeline(storyboard: VideoStoryboard, currentTime: number, playing: boolean) {
    if (this.disposed) return;
    const wasPlaying = this.isPlaying;
    const storyboardChanged = this.storyboard?.id !== storyboard.id;
    const jumped = Math.abs(currentTime - this.currentTime) >= 0.35;
    const prevSceneId = this.activeSceneId;

    this.storyboard = storyboard;
    this.isPlaying = playing;

    if (!playing || !wasPlaying || storyboardChanged || jumped) {
      this.currentTime = currentTime;
      const frame = resolveTimelineFrame(storyboard, currentTime);
      if (frame) {
        this.ensureSceneWorld(frame.scene);
        const sceneChanged = this.activeSceneId !== prevSceneId;
        this.updateSceneKinematics(
          frame.scene,
          frame.sceneProgress,
          currentTime,
          0.033,
          storyboardChanged || jumped || sceneChanged
        );
      }
    }

    if (playing && !wasPlaying) {
      this.cancelPendingFrames();
      this.lastClockMs = performance.now();
      this.loopTick();
    } else if (!playing) {
      if (wasPlaying || storyboardChanged || jumped || this.activeSceneId !== prevSceneId) {
        this.cancelPendingFrames();
        this.renderBusy = false;
        this.renderDirty = false;
      }
      this.requestRender();
    }
  }

  public renderFrameAtTime(storyboard: VideoStoryboard, timeSeconds: number) {
    if (this.disposed) return;
    this.storyboard = storyboard;
    this.currentTime = timeSeconds;
    const frame = resolveTimelineFrame(storyboard, timeSeconds);
    if (frame) {
      this.ensureSceneWorld(frame.scene);
      this.updateSceneKinematics(frame.scene, frame.sceneProgress, timeSeconds, 0.033, true);
    }
    this.renderScene();
  }

  public captureCompositeFrame(
    exportCtx: CanvasRenderingContext2D,
    width: number,
    height: number,
    storyboard: VideoStoryboard,
    timeSeconds: number
  ) {
    this.renderFrameAtTime(storyboard, timeSeconds);
    exportCtx.clearRect(0, 0, width, height);
    exportCtx.drawImage(this.renderer.domElement, 0, 0, width, height);

    const frame = resolveTimelineFrame(storyboard, timeSeconds);
    if (!frame) return;

    exportCtx.save();

    // Optional 2.39:1 widescreen cinema letterbox bars
    if (this.renderOptions.cinemaBars || storyboard.cinemaBars) {
      const barH = Math.max(20, Math.round(height * 0.088));
      exportCtx.fillStyle = '#04060A';
      exportCtx.fillRect(0, 0, width, barH);
      exportCtx.fillRect(0, height - barH, width, barH);
    }

    // Subtle film-grade bottom subtitle (clean drop-shadow typography, no heavy dark box)
    const subText = frame.scene.subtitle || frame.scene.narration;
    if (subText) {
      const yBase =
        this.renderOptions.cinemaBars || storyboard.cinemaBars
          ? height - Math.max(36, Math.round(height * 0.115))
          : height - 34;
      exportCtx.font = `600 ${Math.max(15, Math.round(width * 0.017))}px "DM Sans", sans-serif`;
      exportCtx.textAlign = 'center';
      exportCtx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      exportCtx.shadowBlur = 10;
      exportCtx.shadowOffsetY = 2;
      exportCtx.fillStyle = '#F8FAFC';
      exportCtx.fillText(subText.slice(0, 88), width / 2, yBase);
    }

    // Minimal hairline cinema progress bar at very bottom edge
    exportCtx.shadowColor = 'transparent';
    exportCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    exportCtx.fillRect(0, height - 3, width, 3);
    exportCtx.fillStyle = '#22D3EE';
    exportCtx.fillRect(0, height - 3, Math.max(4, Math.round(width * frame.globalProgress)), 3);
    exportCtx.restore();
  }

  private cancelPendingFrames() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = 0;
    }
  }

  private afterDraw(cb: () => void, cooldownMs = 80) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.timerId = window.setTimeout(cb, cooldownMs);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        if (cooldownMs <= 0) {
          cb();
        } else {
          this.timerId = window.setTimeout(cb, cooldownMs);
        }
      }
    };
    this.timerId = window.setTimeout(poll, 5);
  }

  private requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.rafId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.rafId = 0;
      this.renderDirty = false;
      this.renderScene();
      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty && !this.disposed && !this.isPlaying) {
          this.requestRender();
        }
      };
      if (this.isSoftwareGl) this.afterDraw(done, 0);
      else done();
    });
  }

  private loopTick = () => {
    if (this.disposed || !this.isPlaying || !this.storyboard) return;
    const now = performance.now();
    const dt = Math.min(0.12, Math.max(0.005, (now - this.lastClockMs) / 1000));
    this.lastClockMs = now;

    let nextTime = this.currentTime + dt;
    let finished = false;
    if (nextTime >= this.storyboard.totalDurationSeconds) {
      nextTime = this.storyboard.totalDurationSeconds;
      this.isPlaying = false;
      finished = true;
    }
    this.currentTime = nextTime;

    const prevSceneId = this.activeSceneId;
    const frame = resolveTimelineFrame(this.storyboard, nextTime);
    if (frame) {
      this.ensureSceneWorld(frame.scene);
      this.updateSceneKinematics(
        frame.scene,
        frame.sceneProgress,
        nextTime,
        dt,
        this.activeSceneId !== prevSceneId
      );
    }

    this.renderScene();
    this.onTimeAdvance?.(nextTime, finished);

    if (!finished && this.isPlaying) {
      if (this.isSoftwareGl) {
        this.afterDraw(this.loopTick, 80);
      } else {
        this.rafId = requestAnimationFrame(this.loopTick);
      }
    }
  };

  private disposeObjectResources(root: THREE.Object3D) {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose?.();
          std.roughnessMap?.dispose?.();
          std.emissiveMap?.dispose?.();
          m.dispose?.();
        }
      }
    });
  }

  private disposeWorldGroup() {
    for (const mixer of this.activeMixers) {
      mixer.stopAllAction();
    }
    this.activeMixers = [];
    this.disposeObjectResources(this.worldGroup);
    this.worldGroup.clear();
    this.activeActors = [];
    this.autoPropRoot = null;
    this.cloudGroups = [];
    this.swayProps = [];
    this.fireFlames = [];
    this.waterMesh = null;
    this.particlesMesh = null;
    this.particleSeeds = [];
    this.trailMesh = null;
    this.trailHistory = [];
  }

  private ensureSceneWorld(sceneSpec: VideoScene) {
    const weather = sceneSpec.weather || 'clear';
    const key = `${sceneSpec.id}_${sceneSpec.biome}_${sceneSpec.mood}_${weather}`;
    if (this.activeSceneId === key) return;
    this.activeSceneId = key;
    this.activeBiome = sceneSpec.biome;
    this.activeMood = sceneSpec.mood;
    this.activeWeather = weather;

    this.disposeWorldGroup();

    const palette = getBiomeMoodPalette(sceneSpec.biome, sceneSpec.mood);
    this.scene.background = new THREE.Color(palette.fogColor);
    this.scene.fog = new THREE.FogExp2(palette.fogColor, palette.fogDensity);

    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map?.dispose();
    skyMat.map = createSkyDomeTexture(palette, sceneSpec.mood, sceneSpec.biome);
    skyMat.needsUpdate = true;

    this.hemiLight.color.setHex(palette.hemiSky);
    this.hemiLight.groundColor.setHex(palette.hemiGround);
    this.hemiLight.intensity = palette.hemiIntensity;
    this.keyLight.color.setHex(palette.sunColor);
    this.keyLight.intensity = palette.sunIntensity;
    this.baseSunIntensity = palette.sunIntensity;
    this.baseSunColor = palette.sunColor;

    if (this.bloomPass) {
      const isGlowHeavy =
        sceneSpec.mood === 'night_neon' ||
        sceneSpec.biome === 'cyber_arena' ||
        sceneSpec.biome === 'indoor_studio' ||
        sceneSpec.biome === 'space';
      this.bloomPass.threshold = isGlowHeavy ? 1.08 : 1.24;
      this.bloomPass.strength = isGlowHeavy ? 0.34 : 0.16;
    }
    if (this.gradePass) {
      this.gradePass.uniforms.uGradeMode.value = this.resolveEffectiveGradeMode(
        sceneSpec.mood,
        sceneSpec.biome
      );
    }

    if (sceneSpec.biome === 'cyber_arena' || sceneSpec.mood === 'night_neon') {
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 1.25;
    } else if (sceneSpec.mood === 'golden_hour') {
      this.rimLight.color.setHex(0xfdba74);
      this.rimLight.intensity = 1.05;
    } else {
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.85;
    }

    this.worldAccentLight.color.set(palette.accentGlow);

    // 1024x1024 PBR Ground Terrain with wet puddles / wood / meadow roughnessMap
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const { map: groundTex, roughnessMap: groundRough } = createProceduralGroundTextures(
      sceneSpec.biome,
      sceneSpec.mood,
      palette,
      maxAniso
    );
    const groundGeo = new THREE.PlaneGeometry(90, 90, 32, 32);
    groundGeo.rotateX(-Math.PI / 2);
    const posAttr = groundGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      posAttr.setY(i, groundHeightAt(sceneSpec.biome, x, z));
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: groundTex,
      roughnessMap: groundRough,
      roughness: sceneSpec.biome === 'city' && (sceneSpec.mood === 'night_neon' || sceneSpec.mood === 'stormy') ? 0.72 : 0.9,
      metalness: sceneSpec.biome === 'cyber_arena' ? 0.4 : 0.08,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    this.worldGroup.add(groundMesh);

    // 360 distant horizon silhouette ring (skyline or undulating mountain ridge)
    const horizonRing = buildHorizonSilhouetteRing(sceneSpec.biome, sceneSpec.mood, palette);
    if (horizonRing) {
      this.worldGroup.add(horizonRing);
    }

    // Winding central stone pathway in forest / fantasy_kingdom worlds
    if (sceneSpec.biome === 'forest' || sceneSpec.biome === 'fantasy_kingdom') {
      const pathCanvas = document.createElement('canvas');
      pathCanvas.width = 256;
      pathCanvas.height = 128;
      const pCtx = pathCanvas.getContext('2d')!;
      pCtx.fillStyle = '#C7B28F';
      pCtx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 42; i++) {
        pCtx.fillStyle = i % 2 === 0 ? '#B59E7A' : '#D6C4A3';
        pCtx.beginPath();
        pCtx.ellipse((i * 47) % 246 + 5, (i * 29) % 108 + 10, 14 + (i % 8), 8 + (i % 5), 0.15, 0, Math.PI * 2);
        pCtx.fill();
      }
      const pathTex = new THREE.CanvasTexture(pathCanvas);
      pathTex.colorSpace = THREE.SRGBColorSpace;
      pathTex.wrapS = THREE.RepeatWrapping;
      pathTex.wrapT = THREE.ClampToEdgeWrapping;
      pathTex.repeat.set(6, 1);

      const pathGeo = new THREE.PlaneGeometry(30, 2.7, 28, 4);
      pathGeo.rotateX(-Math.PI / 2);
      const pathPos = pathGeo.attributes.position;
      for (let i = 0; i < pathPos.count; i++) {
        const px = pathPos.getX(i);
        const pz = pathPos.getZ(i) + 0.35;
        pathPos.setZ(i, pz);
        pathPos.setY(i, groundHeightAt(sceneSpec.biome, px, pz) + 0.035);
      }
      pathGeo.computeVertexNormals();
      const pathMesh = new THREE.Mesh(
        pathGeo,
        new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.9, metalness: 0.02 })
      );
      pathMesh.receiveShadow = true;
      this.worldGroup.add(pathMesh);
    }

    if (sceneSpec.biome === 'ocean') {
      const waterGeo = new THREE.PlaneGeometry(90, 90, 24, 24);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: '#0369A1',
        roughness: 0.08,
        metalness: 0.35,
        clearcoat: 0.92,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.88,
      });
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.position.y = -0.24;
      this.worldGroup.add(water);
      this.waterMesh = water;
    }

    // Golden-hour / daylight diagonal atmospheric sunbeam shafts
    if (
      (sceneSpec.mood === 'golden_hour' || sceneSpec.mood === 'daylight') &&
      sceneSpec.biome !== 'classroom' &&
      sceneSpec.biome !== 'indoor_studio' &&
      sceneSpec.biome !== 'space'
    ) {
      const beamColor = sceneSpec.mood === 'golden_hour' ? '#FDE68A' : '#E0F2FE';
      for (let b = 0; b < 2; b++) {
        const sunRay = createVolumetricBeamMesh(beamColor, 1.2, 4.2, 22, 0.09);
        sunRay.position.set(-4 + b * 9, 8.5, -5.5);
        sunRay.rotation.z = -0.26;
        sunRay.rotation.x = 0.14;
        this.worldGroup.add(sunRay);
      }
    }

    // Indoor room architecture for classroom; Neon concert backdrop with equalizer pillars for indoor_studio
    if (sceneSpec.biome === 'classroom') {
      const wallMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.85 });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 7.5, 0.5), wallMat);
      backWall.position.set(0, 3.75, -7.5);
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.5, 16), wallMat);
      leftWall.position.set(-11, 3.75, 0);
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.5, 16), wallMat);
      rightWall.position.set(11, 3.75, 0);
      this.worldGroup.add(backWall, leftWall, rightWall);

      const boardCanvas = document.createElement('canvas');
      boardCanvas.width = 512;
      boardCanvas.height = 200;
      const bc = boardCanvas.getContext('2d')!;
      bc.fillStyle = '#14532D';
      bc.fillRect(0, 0, 512, 200);
      bc.strokeStyle = '#92400E';
      bc.lineWidth = 14;
      bc.strokeRect(0, 0, 512, 200);
      bc.fillStyle = '#F8FAFC';
      bc.font = 'bold 26px sans-serif';
      bc.fillText(sceneSpec.title.slice(0, 30), 28, 52);
      bc.strokeStyle = '#38BDF8';
      bc.lineWidth = 3;
      bc.beginPath();
      bc.moveTo(40, 155);
      bc.quadraticCurveTo(130, 80, 220, 145);
      bc.stroke();
      bc.strokeStyle = '#FDE047';
      bc.beginPath();
      bc.moveTo(280, 150);
      bc.lineTo(360, 88);
      bc.lineTo(420, 150);
      bc.closePath();
      bc.stroke();

      const boardTex = new THREE.CanvasTexture(boardCanvas);
      boardTex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 2.5, 0.14),
        new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.65 })
      );
      board.position.set(0, 2.8, -7.18);
      this.worldGroup.add(board);
    } else if (sceneSpec.biome === 'indoor_studio') {
      const backdrop = new THREE.Mesh(
        new THREE.CylinderGeometry(16, 16, 9, 24, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        new THREE.MeshStandardMaterial({
          color: '#0B1120',
          roughness: 0.45,
          metalness: 0.5,
          side: THREE.BackSide,
        })
      );
      backdrop.position.set(0, 4.2, -1);
      this.worldGroup.add(backdrop);

      const eqColors = ['#22D3EE', '#EC4899', '#A855F7', '#38BDF8', '#F59E0B'];
      for (let i = 0; i < 9; i++) {
        const barH = 1.8 + ((i * 3) % 4) * 0.95;
        const barColor = eqColors[i % eqColors.length];
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, barH, 0.25),
          new THREE.MeshStandardMaterial({
            color: barColor,
            emissive: barColor,
            emissiveIntensity: 1.75,
            roughness: 0.25,
          })
        );
        bar.position.set(-5.6 + i * 1.4, barH * 0.5 + 0.4, -7.8);
        this.worldGroup.add(bar);
      }
    }

    // Perimeter trees / peaks for natural depth
    if (sceneSpec.biome === 'forest' || sceneSpec.biome === 'fantasy_kingdom' || sceneSpec.biome === 'mountain') {
      const ringCount = 26;
      const isMount = sceneSpec.biome === 'mountain';
      const coneGeo = new THREE.ConeGeometry(isMount ? 1.8 : 1.4, isMount ? 4.8 : 3.9, 8);
      const coneMat = new THREE.MeshStandardMaterial({
        color: isMount ? '#475569' : '#166534',
        roughness: 0.85,
      });
      const grove = new THREE.InstancedMesh(coneGeo, coneMat, ringCount);

      let trunks: THREE.InstancedMesh | null = null;
      if (!isMount) {
        trunks = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.24, 0.34, 1.8, 8),
          new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.88 }),
          ringCount
        );
      }

      for (let i = 0; i < ringCount; i++) {
        const ang = (i / ringCount) * Math.PI * 2;
        const rad = 19 + (i % 4) * 3.4;
        const px = Math.cos(ang) * rad;
        const pz = Math.sin(ang) * rad;
        const gy = groundHeightAt(sceneSpec.biome, px, pz);
        const s = 0.85 + (i % 3) * 0.25;
        if (trunks) {
          _dummy.position.set(px, gy + 0.9 * s, pz);
          _dummy.scale.set(s, s, s);
          _dummy.rotation.set(0, 0, 0);
          _dummy.updateMatrix();
          trunks.setMatrixAt(i, _dummy.matrix);
        }
        _dummy.position.set(px, gy + (isMount ? 2.1 * s : 2.9 * s), pz);
        _dummy.scale.set(s, s * 1.15, s);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        grove.setMatrixAt(i, _dummy.matrix);
      }
      grove.computeBoundingSphere();
      if (trunks) {
        trunks.computeBoundingSphere();
        this.worldGroup.add(trunks);
      }
      this.worldGroup.add(grove);
    }

    // Outdoor drifting 3D cloud clusters
    if (
      sceneSpec.biome !== 'classroom' &&
      sceneSpec.biome !== 'indoor_studio' &&
      sceneSpec.biome !== 'space'
    ) {
      const cloudMat = new THREE.MeshStandardMaterial({
        color:
          sceneSpec.mood === 'stormy'
            ? '#64748B'
            : sceneSpec.mood === 'golden_hour'
              ? '#FED7AA'
              : sceneSpec.mood === 'night_neon'
                ? '#334155'
                : '#F8FAFC',
        roughness: 0.92,
        metalness: 0.0,
      });
      const puffGeo = new THREE.SphereGeometry(1.1, 10, 8);
      for (let c = 0; c < 6; c++) {
        const cg = new THREE.Group();
        const p1 = new THREE.Mesh(puffGeo, cloudMat);
        const p2 = new THREE.Mesh(puffGeo, cloudMat);
        p2.scale.set(0.85, 0.8, 0.85);
        p2.position.set(1.15, -0.15, 0.15);
        const p3 = new THREE.Mesh(puffGeo, cloudMat);
        p3.scale.set(0.75, 0.72, 0.75);
        p3.position.set(-1.1, -0.18, -0.1);
        cg.add(p1, p2, p3);
        const ang = (c / 6) * Math.PI * 2;
        const rad = 24 + (c % 2) * 8;
        const baseY = 12.8 + (c % 3) * 2.2;
        cg.scale.set(1.55 + (c % 2) * 0.4, 0.75, 1.0);
        cg.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
        this.worldGroup.add(cg);
        this.cloudGroups.push({
          group: cg,
          speed: 0.035 + (c % 3) * 0.012,
          radius: rad,
          angle: ang,
          baseY,
        });
      }
    }

    // Scene Props anchored flush to groundHeightAt
    for (let pIdx = 0; pIdx < (sceneSpec.props || []).length; pIdx++) {
      const propSpec = sceneSpec.props[pIdx];
      const isTall =
        propSpec.kind === 'tree' ||
        propSpec.kind === 'house' ||
        propSpec.kind === 'building' ||
        propSpec.kind === 'portal' ||
        propSpec.kind === 'bookshelf' ||
        propSpec.kind === 'mountain';
      const safeZ =
        isTall && propSpec.z > 2.2 && Math.abs(propSpec.x) < 12
          ? -Math.max(3.5, Math.min(12, Math.abs(propSpec.z)))
          : propSpec.z;
      const propGroup = buildPropGroup(propSpec, sceneSpec.mood);
      const gy = groundHeightAt(sceneSpec.biome, propSpec.x, safeZ);
      propGroup.position.set(propSpec.x, gy, safeZ);
      this.worldGroup.add(propGroup);
      if (propSpec.kind === 'portal' || propSpec.kind === 'stage' || propSpec.kind === 'streetlamp') {
        this.worldAccentLight.position.set(propSpec.x, gy + 2.6, safeZ);
      }
      if (
        propSpec.kind === 'tree' ||
        propSpec.kind === 'pine' ||
        propSpec.kind === 'flower' ||
        propSpec.kind === 'boat' ||
        propSpec.kind === 'ball'
      ) {
        this.swayProps.push({
          group: propGroup,
          kind: propSpec.kind,
          baseY: gy,
          phase: pIdx * 1.15,
        });
      }
    }

    // Add flickering campfire when weather === 'embers'
    if (weather === 'embers') {
      const campGroup = new THREE.Group();
      const logMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.9 });
      for (let l = 0; l < 3; l++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.1, 8), logMat);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (l * Math.PI) / 3;
        log.position.y = 0.1;
        campGroup.add(log);
      }
      const flameMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.95, 10),
        new THREE.MeshBasicMaterial({ color: '#F97316' })
      );
      flameMesh.position.y = 0.55;
      const innerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.62, 8),
        new THREE.MeshBasicMaterial({ color: '#FDE047' })
      );
      innerFlame.position.y = 0.45;
      campGroup.add(flameMesh, innerFlame);
      const fx = -5.0;
      const fz = -2.2;
      campGroup.position.set(fx, groundHeightAt(sceneSpec.biome, fx, fz), fz);
      this.worldGroup.add(campGroup);
      this.fireFlames.push(flameMesh, innerFlame);
    }

    // Scene Actors (Composite articulated 3D characters + contact shadows)
    this.activeActors = [];
    for (const actorSpec of sceneSpec.actors || []) {
      const rig = buildActorGroup(actorSpec, this.shadowTex);
      this.worldGroup.add(rig.group);
      this.worldGroup.add(rig.shadow);
      this.activeActors.push(rig);
    }

    const heroRole = sceneSpec.actors?.[0]?.role;
    this.heroLight.color.set(
      heroRole === 'wizard'
        ? '#A855F7'
        : heroRole === 'rocket'
          ? '#F97316'
          : sceneSpec.actors?.[0]?.accentColor || '#38BDF8'
    );

    // Hero speed dust / plasma / magic sparkle trail (zero-GC pooled InstancedMesh)
    const trailCount = 24;
    const trailColor =
      heroRole === 'wizard' || heroRole === 'dragon'
        ? '#C084FC'
        : heroRole === 'car' && sceneSpec.mood !== 'night_neon'
          ? '#CBD5E1'
          : '#38BDF8';
    const trailMat = new THREE.MeshBasicMaterial({
      color: trailColor,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const trailMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 6), trailMat, trailCount);
    trailMesh.frustumCulled = false;
    this.trailHistory = [];
    for (let i = 0; i < trailCount; i++) {
      this.trailHistory.push({ x: 0, y: -50, z: 0, scale: 0.001 });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      trailMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.worldGroup.add(trailMesh);
    this.trailMesh = trailMesh;

    // Weather & Atmospheric InstancedMesh particles
    const isRain = weather === 'rain';
    const isEmbers = weather === 'embers';
    const isSnow = weather === 'snow';
    const isWind = weather === 'wind';
    const pCount = isRain ? 76 : isEmbers || isSnow || isWind ? 48 : 34;

    const pColor = isRain
      ? '#93C5FD'
      : isEmbers
        ? '#FB923C'
        : isSnow
          ? '#F8FAFC'
          : isWind
            ? '#FDE68A'
            : sceneSpec.biome === 'space'
              ? '#E2E8F0'
              : sceneSpec.biome === 'cyber_arena'
                ? '#22D3EE'
                : '#FDE047';
    const pGeo = isRain
      ? new THREE.BoxGeometry(0.032, 0.72, 0.032)
      : isWind
        ? new THREE.BoxGeometry(0.24, 0.05, 0.14)
        : new THREE.SphereGeometry(sceneSpec.biome === 'space' ? 0.14 : 0.095, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: pColor });
    const inst = new THREE.InstancedMesh(pGeo, pMat, pCount);
    inst.frustumCulled = false;
    this.particleSeeds = [];
    for (let i = 0; i < pCount; i++) {
      this.particleSeeds.push({
        x: Math.sin(i * 1.7) * 15,
        y: 0.6 + (i % 9) * 1.1,
        z: Math.cos(i * 2.3) * 12,
        speed: isRain ? 6.8 + (i % 5) * 1.1 : 0.55 + (i % 5) * 0.25,
        phase: i * 0.65,
      });
    }
    inst.computeBoundingSphere();
    this.worldGroup.add(inst);
    this.particlesMesh = inst;

    if (this.autoGlbAssets.length > 0) {
      this.applyAutoGlbToWorld();
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private updateSceneKinematics(
    sceneSpec: VideoScene,
    sceneProgress: number,
    elapsedSeconds: number,
    dt: number,
    snapCamera = false
  ) {
    const intensity = this.renderOptions.animationIntensity;
    const speedMult = intensity === 'subtle' ? 0.72 : intensity === 'cinematic' ? 1.25 : 1.0;
    for (const mixer of this.activeMixers) {
      mixer.update(dt * speedMult);
    }

    if (this.gradePass) {
      this.gradePass.uniforms.uTime.value = elapsedSeconds;
    }

    // 1. Animate all 3D actors along smooth curved paths + banking + expressions + lip sync
    let heroFocusX = 0;
    let heroFocusY = 1.1;
    let heroFocusZ = 0;
    let heroYaw = 0;

    for (let i = 0; i < this.activeActors.length; i++) {
      const rig = this.activeActors[i];
      const tr = interpolateActorTransform(
        rig.spec,
        sceneProgress,
        this.activeBiome,
        elapsedSeconds * speedMult
      );
      rig.group.position.set(tr.x, tr.y, tr.z);
      rig.group.rotation.y = tr.yaw;
      rig.group.rotation.z = tr.bank || 0;

      const groundY = groundHeightAt(this.activeBiome, tr.x, tr.z);
      rig.shadow.position.set(tr.x, groundY + 0.02, tr.z);

      if (i === 0) {
        heroFocusX = tr.x;
        heroFocusY = tr.y + 1.1;
        heroFocusZ = tr.z;
        heroYaw = tr.yaw;
        this.heroLight.position.set(
          tr.x + Math.sin(tr.yaw) * 1.4,
          tr.y + 1.35,
          tr.z + Math.cos(tr.yaw) * 1.4
        );
      }

      const action = rig.spec.action;
      const cycle = elapsedSeconds * speedMult * (action === 'run' ? 8.5 : action === 'dance' ? 6.0 : 4.2);

      if (action === 'jump') {
        const bounce = Math.abs(Math.sin(elapsedSeconds * 3.8 * speedMult));
        const stretch = 1 + (bounce - 0.5) * 0.08;
        rig.group.scale.set(
          (rig.spec.scale || 1) / Math.sqrt(stretch),
          (rig.spec.scale || 1) * stretch,
          (rig.spec.scale || 1) / Math.sqrt(stretch)
        );
      }

      if (rig.leftLeg && rig.rightLeg) {
        if (action === 'walk' || action === 'run' || action === 'dance') {
          const amp = (action === 'run' ? 0.68 : 0.42) * Math.min(1.2, speedMult);
          rig.leftLeg.rotation.x = Math.sin(cycle) * amp;
          rig.rightLeg.rotation.x = -Math.sin(cycle) * amp;
        } else {
          rig.leftLeg.rotation.x = 0;
          rig.rightLeg.rotation.x = 0;
        }
      }

      if (rig.leftArm && rig.rightArm) {
        if (action === 'wave') {
          rig.leftArm.rotation.x = Math.sin(cycle * 0.5) * 0.15;
          rig.rightArm.rotation.z = -2.2 + Math.sin(elapsedSeconds * 7) * 0.35;
        } else if (action === 'cast-spell') {
          rig.rightArm.rotation.x = -1.4 + Math.sin(elapsedSeconds * 5) * 0.25;
          rig.leftArm.rotation.x = -0.6;
        } else if (action === 'dance') {
          rig.leftArm.rotation.z = 0.8 + Math.sin(cycle) * 0.5;
          rig.rightArm.rotation.z = -0.8 - Math.sin(cycle) * 0.5;
        } else if (action === 'walk' || action === 'run') {
          const amp = (action === 'run' ? 0.72 : 0.42) * Math.min(1.2, speedMult);
          rig.leftArm.rotation.x = -Math.sin(cycle) * amp;
          rig.rightArm.rotation.x = Math.sin(cycle) * amp;
          rig.rightArm.rotation.z = 0;
        } else {
          rig.leftArm.rotation.x = Math.sin(elapsedSeconds * 2) * 0.12;
          rig.rightArm.rotation.x = -Math.sin(elapsedSeconds * 2) * 0.12;
          rig.rightArm.rotation.z = 0;
        }
      }

      if (rig.head) {
        rig.head.rotation.y = Math.sin(elapsedSeconds * 1.8 + i) * 0.18;
        const speaking = i === 0 && (this.renderOptions.isSpeaking || action === 'talk');
        const aperture = computeLipSyncAperture(elapsedSeconds, speaking, intensity);
        if (rig.mouth) {
          rig.mouth.scale.y = 0.4 + aperture * 1.85;
          rig.mouth.scale.x = 1.0 - aperture * 0.12;
        }
        if (speaking) {
          rig.head.rotation.x = -0.04 + Math.sin(elapsedSeconds * 6.2) * 0.05;
        }
        if (rig.eyeL && rig.eyeR) {
          const blinkCycle = (elapsedSeconds + i * 1.3) % 3.4;
          const eyeScaleY = blinkCycle > 3.25 ? 0.15 : 1.0;
          rig.eyeL.scale.y = eyeScaleY;
          rig.eyeR.scale.y = eyeScaleY;
        }
        if (rig.browL && rig.browR) {
          const expr = rig.spec.expression || 'happy';
          if (expr === 'focused') {
            rig.browL.rotation.z = -0.18;
            rig.browR.rotation.z = 0.18;
          } else if (expr === 'surprised' || expr === 'excited') {
            rig.browL.position.y = 0.135;
            rig.browR.position.y = 0.135;
            rig.browL.rotation.z = 0.12;
            rig.browR.rotation.z = -0.12;
          } else {
            rig.browL.position.y = 0.115;
            rig.browR.position.y = 0.115;
            rig.browL.rotation.z = 0.08;
            rig.browR.rotation.z = -0.08;
          }
        }
      }

      if (rig.chassis) {
        rig.chassis.position.y = Math.sin(elapsedSeconds * 14) * 0.025 * speedMult;
        rig.chassis.rotation.x = -0.025 * speedMult;
      }
      if (rig.staffOrb) {
        rig.staffOrb.scale.setScalar(1 + Math.sin(elapsedSeconds * 7) * 0.25);
      }
      if (rig.tail) {
        rig.tail.rotation.y = Math.sin(elapsedSeconds * 6.5 + i) * 0.45;
      }
      if (rig.extraLegs) {
        for (let l = 0; l < rig.extraLegs.length; l++) {
          const dir = l % 2 === 0 ? 1 : -1;
          rig.extraLegs[l].rotation.x = Math.sin(cycle * 1.2) * 0.45 * dir;
        }
      }
      if (rig.leftWing && rig.rightWing) {
        const flap = Math.sin(elapsedSeconds * 8.0 + i) * 0.65;
        rig.leftWing.rotation.z = flap;
        rig.rightWing.rotation.z = -flap;
      }
      if (rig.wheels) {
        for (const w of rig.wheels) {
          w.rotation.x = elapsedSeconds * 10.5 * speedMult;
        }
      }
      if (rig.rotors) {
        for (const r of rig.rotors) {
          r.rotation.y = elapsedSeconds * 19.0 * speedMult;
        }
      }
      if (rig.flame) {
        const flicker = 0.85 + Math.sin(elapsedSeconds * 22) * 0.28;
        rig.flame.scale.set(1, flicker, 1);
      }
    }

    // Update hero wake / magic sparkle trail
    if (this.trailMesh && this.activeActors[0]) {
      const h = this.activeActors[0].group.position;
      this.trailHistory.pop();
      this.trailHistory.unshift({
        x: h.x - Math.sin(heroYaw) * 0.9,
        y: h.y + 0.35,
        z: h.z - Math.cos(heroYaw) * 0.9,
        scale: 1.0,
      });
      for (let i = 0; i < this.trailHistory.length; i++) {
        const pt = this.trailHistory[i];
        const fade = Math.max(0.01, (1 - i / this.trailHistory.length) * 0.95);
        _dummy.position.set(pt.x, pt.y, pt.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(fade);
        _dummy.updateMatrix();
        this.trailMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.trailMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Ocean waves vertex undulation + crisp specular normal recompute & drifting 3D clouds
    if (this.waterMesh) {
      const posAttr = this.waterMesh.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const wx = posAttr.getX(i);
        const wz = posAttr.getZ(i);
        const waveY =
          Math.sin(wx * 0.35 + elapsedSeconds * 2.1) * 0.16 +
          Math.cos(wz * 0.3 + elapsedSeconds * 1.6) * 0.12;
        posAttr.setY(i, waveY);
      }
      posAttr.needsUpdate = true;
      this.waterMesh.geometry.computeVertexNormals();
      this.waterMesh.position.y = -0.22;
    }

    for (const cl of this.cloudGroups) {
      const ang = cl.angle + elapsedSeconds * cl.speed * speedMult;
      cl.group.position.set(
        Math.cos(ang) * cl.radius,
        cl.baseY + Math.sin(elapsedSeconds * 0.5 + cl.angle) * 0.35,
        Math.sin(ang) * cl.radius
      );
      cl.group.rotation.y = -ang;
    }

    // 3. Wind sway on trees/flowers + water bob on boats + rolling balls + fire flicker
    const windStrength = this.activeWeather === 'wind' || this.activeWeather === 'rain' ? 2.1 : 1.0;
    for (const sp of this.swayProps) {
      if (sp.kind === 'boat') {
        sp.group.position.y = sp.baseY + Math.sin(elapsedSeconds * 2.0 + sp.phase) * 0.14;
        sp.group.rotation.z = Math.sin(elapsedSeconds * 1.6 + sp.phase) * 0.07;
      } else if (sp.kind === 'ball') {
        sp.group.position.y = sp.baseY + Math.abs(Math.sin(elapsedSeconds * 3.0 + sp.phase)) * 0.28;
        sp.group.rotation.x = elapsedSeconds * 2.4;
      } else {
        sp.group.rotation.z = Math.sin(elapsedSeconds * 1.9 + sp.phase) * 0.038 * windStrength * speedMult;
      }
    }

    for (let f = 0; f < this.fireFlames.length; f++) {
      const fl = this.fireFlames[f];
      fl.scale.set(
        1 + Math.sin(elapsedSeconds * 14 + f) * 0.12,
        0.82 + Math.sin(elapsedSeconds * 19 + f * 2) * 0.28,
        1 + Math.cos(elapsedSeconds * 16 + f) * 0.12
      );
    }

    // 4. Dynamic sun progression & ambient light breathing
    const sunOrbit = -0.35 + sceneProgress * 0.7;
    this.keyLight.position.set(
      Math.cos(sunOrbit) * 16,
      15 + Math.sin(sceneProgress * Math.PI) * 4,
      Math.sin(sunOrbit) * 14 + 8
    );
    if (this.activeMood === 'stormy') {
      const flash = Math.sin(elapsedSeconds * 3.7) > 0.96 ? 1.85 : 0;
      this.keyLight.intensity = this.baseSunIntensity + flash;
    } else {
      this.keyLight.intensity = this.baseSunIntensity + Math.sin(sceneProgress * Math.PI) * 0.18;
    }
    this.keyLight.color.setHex(this.baseSunColor);
    this.worldAccentLight.intensity = 1.15 + Math.sin(elapsedSeconds * 3.2) * 0.35;

    // 5. Weather particles
    if (this.particlesMesh) {
      for (let i = 0; i < this.particleSeeds.length; i++) {
        const s = this.particleSeeds[i];
        if (this.activeWeather === 'rain') {
          const py = 10 - ((elapsedSeconds * s.speed * speedMult + s.phase * 2) % 10.5);
          const px = s.x + Math.sin(elapsedSeconds + s.phase) * 0.4;
          _dummy.position.set(px, py, s.z);
          _dummy.rotation.set(0, 0, -0.14);
          _dummy.scale.set(1, 1.15, 1);
        } else if (this.activeWeather === 'embers') {
          const py = 0.4 + ((elapsedSeconds * s.speed * 1.8 * speedMult + s.phase) % 8.5);
          _dummy.position.set(
            s.x + Math.sin(elapsedSeconds * 2 + s.phase) * 0.9,
            py,
            s.z + Math.cos(elapsedSeconds * 1.5 + s.phase) * 0.6
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.65 + 0.4 * Math.sin(elapsedSeconds * 5 + s.phase));
        } else if (this.activeWeather === 'snow') {
          const py = 9.5 - ((elapsedSeconds * s.speed * 1.4 * speedMult + s.phase) % 9.5);
          _dummy.position.set(
            s.x + Math.sin(elapsedSeconds * 1.2 + s.phase) * 1.2,
            py,
            s.z + Math.cos(elapsedSeconds + s.phase) * 0.7
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.9);
        } else if (this.activeWeather === 'wind') {
          const px = -14 + ((elapsedSeconds * s.speed * 5.2 * speedMult + s.phase * 4) % 28);
          _dummy.position.set(
            px,
            s.y + Math.sin(elapsedSeconds * 3 + s.phase) * 0.5,
            s.z
          );
          _dummy.rotation.set(elapsedSeconds * 2, elapsedSeconds * 3, 0);
          _dummy.scale.setScalar(0.85);
        } else {
          _dummy.position.set(
            s.x + Math.sin(elapsedSeconds * s.speed + s.phase) * 0.85,
            s.y + Math.cos(elapsedSeconds * s.speed * 1.3 + s.phase) * 0.55,
            s.z
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.8 + 0.35 * Math.sin(elapsedSeconds * 2 + s.phase));
        }
        _dummy.updateMatrix();
        this.particlesMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.particlesMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Smooth exponential camera cinematography
    const chosenShot: VideoCameraShot =
      this.renderOptions.cameraOverride !== 'auto'
        ? this.renderOptions.cameraOverride
        : sceneSpec.cameraShot || 'orbit';

    const camGoal = resolveCameraTransform(
      chosenShot,
      sceneProgress,
      elapsedSeconds,
      { x: heroFocusX, y: Math.max(0, heroFocusY - 1.1), z: heroFocusZ, yaw: heroYaw },
      intensity,
      this.renderOptions.aspectRatio
    );

    _camGoal.set(camGoal.camX, camGoal.camY, camGoal.camZ);
    _lookGoal.set(camGoal.lookX, camGoal.lookY, camGoal.lookZ);

    const safeDt = Math.max(0.016, dt);
    if (Math.abs(this.camera.fov - camGoal.fov) > 0.15) {
      this.camera.fov = snapCamera
        ? camGoal.fov
        : THREE.MathUtils.damp(this.camera.fov, camGoal.fov, 6.2, safeDt);
      this.camera.updateProjectionMatrix();
    }

    if (snapCamera) {
      this.camPos.copy(_camGoal);
      this.camLook.copy(_lookGoal);
    } else {
      const lambda = dt >= 0.03 ? 9.5 : 5.2;
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _camGoal.x, lambda, safeDt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _camGoal.y, lambda, safeDt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _camGoal.z, lambda, safeDt);
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _lookGoal.x, lambda, safeDt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _lookGoal.y, lambda, safeDt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _lookGoal.z, lambda, safeDt);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (camGoal.rollZ) {
      this.camera.rotation.z += camGoal.rollZ;
    }
    if (this.customPropRoot) {
      const gy = groundHeightAt(this.activeBiome, 0, -3.2);
      this.customPropRoot.position.set(0, gy, -3.2);
      this.customPropRoot.rotation.y = elapsedSeconds * 0.45;
    }
  }

  public setAutoGlbAssets(assets: AutoGlbAssetPayload[]) {
    if (this.disposed) return;
    this.autoGlbAssets = Array.isArray(assets) ? assets : [];
    this.autoGlbEpoch += 1;
    if (this.storyboard) {
      this.applyAutoGlbToWorld();
    }
  }

  private applyAutoGlbToWorld() {
    if (this.disposed || this.autoGlbAssets.length === 0) return;
    const epoch = this.autoGlbEpoch;
    const sceneKey = this.activeSceneId;

    const mountGlbIntoActor = (rig: ActorRig, rawBuf: ArrayBuffer, targetSpan: number) => {
      const copy = rawBuf.slice(0);
      this.gltfLoader.parse(
        copy,
        '',
        (gltf) => {
          if (this.disposed || epoch !== this.autoGlbEpoch || sceneKey !== this.activeSceneId) {
            this.disposeObjectResources(gltf.scene);
            return;
          }
          const obj = gltf.scene;
          let solidMeshCount = 0;
          let linePointCount = 0;
          obj.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              solidMeshCount += 1;
              child.castShadow = !this.isSoftwareGl;
              child.receiveShadow = !this.isSoftwareGl;
            } else if ((child as THREE.Line).isLine || (child as THREE.Points).isPoints) {
              linePointCount += 1;
            }
          });
          if (solidMeshCount === 0 || linePointCount > solidMeshCount * 3) {
            this.disposeObjectResources(obj);
            return;
          }
          const box = new THREE.Box3().setFromObject(obj);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(0.05, size.x, size.y, size.z);
          const s = targetSpan / maxDim;
          obj.position.set(-center.x * s, -box.min.y * s, -center.z * s);
          obj.scale.multiplyScalar(s);

          this.disposeObjectResources(rig.group);
          rig.group.clear();
          rig.leftLeg = undefined;
          rig.rightLeg = undefined;
          rig.leftArm = undefined;
          rig.rightArm = undefined;
          rig.head = undefined;
          rig.mouth = undefined;
          rig.eyeL = undefined;
          rig.eyeR = undefined;
          rig.browL = undefined;
          rig.browR = undefined;
          rig.chassis = undefined;
          rig.staffOrb = undefined;
          rig.tail = undefined;
          rig.leftWing = undefined;
          rig.rightWing = undefined;
          rig.wheels = undefined;
          rig.rotors = undefined;
          rig.extraLegs = undefined;
          rig.flame = undefined;

          rig.group.add(obj);
          if (gltf.animations && gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(obj);
            mixer.clipAction(gltf.animations[0]).play();
            this.activeMixers.push(mixer);
          }
          this.scheduleSingleDraw();
        },
        () => {
          // keep procedural actor mesh on GLB parse failure
        }
      );
    };

    for (const asset of this.autoGlbAssets) {
      if ((asset.slot === 'hero' || asset.slot === 'vehicle') && this.activeActors[0]) {
        mountGlbIntoActor(this.activeActors[0], asset.buffer, 2.25);
      } else if (asset.slot === 'enemy' && this.activeActors[1]) {
        mountGlbIntoActor(this.activeActors[1], asset.buffer, 2.15);
      } else if (asset.slot === 'prop') {
        const copy = asset.buffer.slice(0);
        this.gltfLoader.parse(
          copy,
          '',
          (gltf) => {
            if (this.disposed || epoch !== this.autoGlbEpoch || sceneKey !== this.activeSceneId) {
              this.disposeObjectResources(gltf.scene);
              return;
            }
            if (this.autoPropRoot) {
              this.disposeObjectResources(this.autoPropRoot);
              this.worldGroup.remove(this.autoPropRoot);
              this.autoPropRoot = null;
            }
            const obj = gltf.scene;
            const box = new THREE.Box3().setFromObject(obj);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const maxDim = Math.max(0.05, size.x, size.y, size.z);
            const s = 2.4 / maxDim;
            obj.position.set(-center.x * s, -box.min.y * s, -center.z * s);
            obj.scale.multiplyScalar(s);
            const holder = new THREE.Group();
            holder.add(obj);
            const gy = groundHeightAt(this.activeBiome, 2.8, -3.5);
            holder.position.set(2.8, gy, -3.5);
            this.worldGroup.add(holder);
            this.autoPropRoot = holder;
            if (gltf.animations && gltf.animations.length > 0) {
              const mixer = new THREE.AnimationMixer(obj);
              mixer.clipAction(gltf.animations[0]).play();
              this.activeMixers.push(mixer);
            }
            this.scheduleSingleDraw();
          },
          () => {
            // keep procedural props
          }
        );
      }
    }
  }

  public setCustomGlbProp(buffer: ArrayBuffer | null) {
    if (this.disposed) return;
    if (this.customPropRoot) {
      this.disposeObjectResources(this.customPropRoot);
      this.scene.remove(this.customPropRoot);
      this.customPropRoot = null;
    }

    if (!buffer) {
      this.scheduleSingleDraw();
      return;
    }

    this.gltfLoader.parse(
      buffer.slice(0),
      '',
      (gltf) => {
        if (this.disposed) return;
        const obj = gltf.scene;
        const box = new THREE.Box3().setFromObject(obj);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(0.01, size.x, size.y, size.z);
        const s = 2.6 / maxDim;
        obj.position.set(-center.x * s, -box.min.y * s, -center.z * s);
        obj.scale.multiplyScalar(s);

        const holder = new THREE.Group();
        holder.add(obj);
        const gy = groundHeightAt(this.activeBiome, 0, -3.2);
        holder.position.set(0, gy, -3.2);
        this.scene.add(holder);
        this.customPropRoot = holder;
        this.scheduleSingleDraw();
      },
      () => {
        // ignore unparseable GLB silently
      }
    );
  }

  private scheduleSingleDraw() {
    if (this.disposed || this.isPlaying || !this.storyboard) return;
    this.renderDirty = true;
    this.renderScene();
  }

  public dispose() {
    this.disposed = true;
    this.isPlaying = false;
    this.autoGlbAssets = [];
    this.autoGlbEpoch += 1;
    this.setCustomGlbProp(null);
    this.cancelPendingFrames();
    this.disposeWorldGroup();
    this.dracoLoader.dispose();
    this.shadowTex.dispose();
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map?.dispose();
    skyMat.dispose();
    this.skyMesh.geometry.dispose();
    this.bloomPass?.dispose();
    this.gradePass?.dispose();
    this.composer?.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
