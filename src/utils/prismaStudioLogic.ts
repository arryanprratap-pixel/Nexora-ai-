export type PrismaPrimitiveShape =
  | 'cube'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'capsule'
  | 'torusKnot'
  | 'plane'
  | 'icosahedron';

export type PrismaNodeKind =
  | 'mesh'
  | 'group'
  | 'imported'
  | 'light'
  | 'camera'
  | 'particle';

export type PrismaLightType = 'point' | 'spot' | 'directional' | 'area';
export type PrismaParticleEffect = 'fire' | 'smoke' | 'rain' | 'snow' | 'sparks' | 'confetti';
export type PrismaPhysicsMode = 'none' | 'gravity_drop' | 'rigid_bounce' | 'spin_orbit' | 'hover_float';
export type PrismaMotionPreset = 'none' | 'walk_cycle' | 'wave_hello' | 'turntable' | 'bounce_loop' | 'hover_idle';
export type PrismaMaterialPreset = 'custom' | 'gold' | 'chrome' | 'matte_plastic' | 'neon' | 'glass' | 'wood' | 'brick';
export type PrismaSculptBrush = 'push' | 'pull' | 'smooth' | 'inflate' | 'flatten';
export type PrismaEasingType = 'ease' | 'linear';
export type PrismaAspectGuide = 'none' | '16:9' | '9:16' | '1:1';
export type PrismaLightingMood = 'studio' | 'daylight' | 'sunset' | 'neon' | 'space' | 'greenscreen';

export type PrismaPresetId =
  | 'sport_racer'
  | 'mech_bot'
  | 'forest_cabin'
  | 'orbital_core';

export interface PrismaKeyframe {
  time: number; // 0..6 seconds
  position: [number, number, number];
  rotation: [number, number, number]; // degrees
  scale: [number, number, number];
  color?: string;
  cameraFov?: number;
  easing?: PrismaEasingType;
}

export interface PrismaCameraKeyframe {
  time: number;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  easing?: PrismaEasingType;
}

export interface PrismaModifiers {
  smoothShading: boolean;
  wireframe: boolean;
  subdivisions: number; // 0..2
  mirrorX: boolean;
  mirrorY: boolean;
  mirrorZ: boolean;
  arrayType: 'none' | 'linear' | 'radial';
  arrayCount: number; // 1..10
  arraySpacing: number; // 0.5..5.0
  twistDeg?: number; // -360..360
  taperAmount?: number; // -0.8..1.2
}

export interface PrismaLightConfig {
  lightType: PrismaLightType;
  color: string;
  intensity: number;
  castShadow: boolean;
}

export interface PrismaParticleConfig {
  effect: PrismaParticleEffect;
  rate: number; // 10..120
  color: string;
}

export interface PrismaPostProcessSettings {
  bloom: boolean;
  bloomStrength: number; // 0.1..2.0
  ao: boolean;
  vignette: boolean;
}

export interface PrismaSceneNode {
  id: string;
  name: string;
  kind?: PrismaNodeKind;
  parentId?: string | null;
  visible?: boolean;
  locked?: boolean;
  shape: PrismaPrimitiveShape;
  position: [number, number, number];
  rotation: [number, number, number]; // Euler degrees
  scale: [number, number, number];
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  emissive: string;
  emissiveIntensity: number;
  transmission?: number; // 0..1 glass
  opacity?: number; // 0.05..1
  materialPreset?: PrismaMaterialPreset;
  textureDataUrl?: string;
  textureKind?: 'image' | 'video' | 'procedural_wood' | 'procedural_brick';
  modifiers?: PrismaModifiers;
  physicsMode?: PrismaPhysicsMode;
  motionPreset?: PrismaMotionPreset;
  lightConfig?: PrismaLightConfig;
  particleConfig?: PrismaParticleConfig;
  sculptOffsets?: number[];
  keyframes: PrismaKeyframe[];
}

export interface PrismaStudioProjectFile {
  version: number;
  sceneTitle: string;
  lightingMood: PrismaLightingMood;
  aspectGuide: PrismaAspectGuide;
  cameraFov: number;
  postProcess: PrismaPostProcessSettings;
  cameraKeyframes: PrismaCameraKeyframe[];
  nodes: PrismaSceneNode[];
}

export interface PrismaTransformSample {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color?: string;
  cameraFov?: number;
}

export const PRISMA_TIMELINE_DURATION = 6;
export const PRISMA_HANDOFF_STORAGE_KEY = 'nexora_prisma_handoff_v1';

export const DEFAULT_PRISMA_MODIFIERS: PrismaModifiers = {
  smoothShading: true,
  wireframe: false,
  subdivisions: 0,
  mirrorX: false,
  mirrorY: false,
  mirrorZ: false,
  arrayType: 'none',
  arrayCount: 3,
  arraySpacing: 1.8,
  twistDeg: 0,
  taperAmount: 0,
};

export const DEFAULT_POST_PROCESS: PrismaPostProcessSettings = {
  bloom: true,
  bloomStrength: 0.45,
  ao: true,
  vignette: false,
};

export const PRISMA_SHAPE_CATALOG: Array<{
  shape: PrismaPrimitiveShape;
  label: string;
}> = [
  { shape: 'cube', label: 'Cube' },
  { shape: 'sphere', label: 'Sphere' },
  { shape: 'cylinder', label: 'Cylinder' },
  { shape: 'cone', label: 'Cone' },
  { shape: 'torus', label: 'Torus' },
  { shape: 'capsule', label: 'Capsule' },
  { shape: 'icosahedron', label: 'Ico' },
  { shape: 'torusKnot', label: 'Knot' },
  { shape: 'plane', label: 'Plane' },
];

export const PRISMA_MATERIAL_PRESETS: Array<{
  id: PrismaMaterialPreset;
  label: string;
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  emissive: string;
  emissiveIntensity: number;
  transmission: number;
  opacity: number;
  textureKind?: PrismaSceneNode['textureKind'];
}> = [
  {
    id: 'gold',
    label: 'Gold',
    color: '#F59E0B',
    metalness: 0.96,
    roughness: 0.18,
    clearcoat: 0.4,
    emissive: '#000000',
    emissiveIntensity: 0,
    transmission: 0,
    opacity: 1,
  },
  {
    id: 'chrome',
    label: 'Chrome',
    color: '#E2E8F0',
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 0.9,
    emissive: '#000000',
    emissiveIntensity: 0,
    transmission: 0,
    opacity: 1,
  },
  {
    id: 'matte_plastic',
    label: 'Matte Plastic',
    color: '#3B82F6',
    metalness: 0.05,
    roughness: 0.78,
    clearcoat: 0.05,
    emissive: '#000000',
    emissiveIntensity: 0,
    transmission: 0,
    opacity: 1,
  },
  {
    id: 'neon',
    label: 'Neon Glow',
    color: '#22D3EE',
    metalness: 0.1,
    roughness: 0.2,
    clearcoat: 0.8,
    emissive: '#06B6D4',
    emissiveIntensity: 1.9,
    transmission: 0,
    opacity: 1,
  },
  {
    id: 'glass',
    label: 'Optical Glass',
    color: '#BAE6FD',
    metalness: 0.02,
    roughness: 0.06,
    clearcoat: 1,
    emissive: '#000000',
    emissiveIntensity: 0,
    transmission: 0.92,
    opacity: 0.38,
  },
  {
    id: 'wood',
    label: 'Oak Wood',
    color: '#B45309',
    metalness: 0.02,
    roughness: 0.72,
    clearcoat: 0.12,
    emissive: '#000000',
    emissiveIntensity: 0,
    transmission: 0,
    opacity: 1,
    textureKind: 'procedural_wood',
  },
  {
    id: 'brick',
    label: 'Red Brick',
    color: '#B91C1C',
    metalness: 0.02,
    roughness: 0.88,
    clearcoat: 0,
    emissive: '#000000',
    emissiveIntensity: 0,
    transmission: 0,
    opacity: 1,
    textureKind: 'procedural_brick',
  },
];

export const PRISMA_PRESETS: Array<{
  id: PrismaPresetId;
  label: string;
  description: string;
}> = [
  { id: 'sport_racer', label: 'GT Sport Car', description: 'Chassis, canopy & 4 wheels' },
  { id: 'mech_bot', label: 'Mecha Bot', description: 'Torso, visor & core reactor' },
  { id: 'orbital_core', label: 'Reactor Gyro', description: 'Animated energy rings' },
  { id: 'forest_cabin', label: 'Alpine Cabin', description: 'Cabin, roof & pine trees' },
];

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function createPrismaNode(
  shape: PrismaPrimitiveShape,
  indexNumber: number,
  overrides: Partial<PrismaSceneNode> = {}
): PrismaSceneNode {
  const defaultY = shape === 'plane' ? 0.03 : 0.65;
  const labelMap: Record<PrismaPrimitiveShape, string> = {
    cube: 'Cube',
    sphere: 'Sphere',
    cylinder: 'Cylinder',
    cone: 'Cone',
    torus: 'Torus',
    capsule: 'Capsule',
    torusKnot: 'TorusKnot',
    plane: 'Plane',
    icosahedron: 'IcoSphere',
  };
  return {
    id: `node_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: `${labelMap[shape]}.${String(indexNumber).padStart(3, '0')}`,
    kind: 'mesh',
    parentId: null,
    visible: true,
    locked: false,
    shape,
    position: [0, defaultY, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: '#3B82F6',
    metalness: 0.25,
    roughness: 0.35,
    clearcoat: 0.2,
    emissive: '#000000',
    emissiveIntensity: 0,
    transmission: 0,
    opacity: 1,
    materialPreset: 'custom',
    modifiers: { ...DEFAULT_PRISMA_MODIFIERS },
    physicsMode: 'none',
    motionPreset: 'none',
    keyframes: [],
    ...overrides,
  };
}

export function createPrismaLightNode(
  lightType: PrismaLightType,
  indexNumber: number
): PrismaSceneNode {
  const labelMap: Record<PrismaLightType, string> = {
    point: 'PointLight',
    spot: 'SpotLight',
    directional: 'SunLight',
    area: 'AreaSoftbox',
  };
  const colorMap: Record<PrismaLightType, string> = {
    point: '#FEF08A',
    spot: '#38BDF8',
    directional: '#FFF7ED',
    area: '#E0F2FE',
  };
  return createPrismaNode('sphere', indexNumber, {
    name: `${labelMap[lightType]}.${String(indexNumber).padStart(2, '0')}`,
    kind: 'light',
    position: [2.2, 3.2, 2.0],
    scale: [0.3, 0.3, 0.3],
    color: colorMap[lightType],
    emissive: colorMap[lightType],
    emissiveIntensity: 1.8,
    lightConfig: {
      lightType,
      color: colorMap[lightType],
      intensity: lightType === 'area' ? 3.2 : 2.4,
      castShadow: lightType !== 'area',
    },
  });
}

export function createPrismaParticleNode(
  effect: PrismaParticleEffect,
  indexNumber: number
): PrismaSceneNode {
  const colorMap: Record<PrismaParticleEffect, string> = {
    fire: '#F97316',
    smoke: '#94A3B8',
    rain: '#38BDF8',
    snow: '#F8FAFC',
    sparks: '#FACC15',
    confetti: '#EC4899',
  };
  const label = effect.charAt(0).toUpperCase() + effect.slice(1);
  return createPrismaNode('icosahedron', indexNumber, {
    name: `${label}_FX.${String(indexNumber).padStart(2, '0')}`,
    kind: 'particle',
    position: [0, effect === 'rain' || effect === 'snow' || effect === 'confetti' ? 3.5 : 0.8, 0],
    scale: [0.35, 0.35, 0.35],
    color: colorMap[effect],
    emissive: colorMap[effect],
    emissiveIntensity: 1.3,
    particleConfig: {
      effect,
      rate: 55,
      color: colorMap[effect],
    },
  });
}

export function createPrismaGroupNode(indexNumber: number, name?: string): PrismaSceneNode {
  return createPrismaNode('cube', indexNumber, {
    name: name || `Group.${String(indexNumber).padStart(2, '0')}`,
    kind: 'group',
    position: [0, 0, 0],
    scale: [1, 1, 1],
  });
}

export function createPrismaCameraNode(indexNumber: number): PrismaSceneNode {
  return createPrismaNode('cube', indexNumber, {
    name: `CameraRig.${String(indexNumber).padStart(2, '0')}`,
    kind: 'camera',
    position: [3.2, 2.2, 4.2],
    rotation: [-12, 34, 0],
    scale: [0.65, 0.45, 0.85],
    color: '#38BDF8',
    metalness: 0.7,
    roughness: 0.25,
    emissive: '#0EA5E9',
    emissiveIntensity: 0.4,
  });
}

export function createArticulatedCharacterNodes(
  indexOffset: number
): PrismaSceneNode[] {
  const suffix = String(indexOffset).padStart(2, '0');
  const rootId = `char_root_${Date.now().toString(36)}_${indexOffset}`;
  const root = createPrismaGroupNode(indexOffset, `Character_${suffix}`);
  root.id = rootId;
  root.position = [0, 0, 0];

  const torso = createPrismaNode('cube', indexOffset + 1, {
    name: `Char_${suffix}_Torso`,
    parentId: rootId,
    position: [0, 1.45, 0],
    scale: [0.76, 0.92, 0.42],
    color: '#2563EB',
    roughness: 0.42,
    metalness: 0.12,
  });

  const head = createPrismaNode('capsule', indexOffset + 2, {
    name: `Char_${suffix}_Head`,
    parentId: rootId,
    position: [0, 2.28, 0],
    scale: [0.46, 0.44, 0.46],
    color: '#FDE68A',
    roughness: 0.55,
    metalness: 0.02,
    keyframes: [
      { time: 0, position: [0, 2.28, 0], rotation: [0, -8, 0], scale: [0.46, 0.44, 0.46], easing: 'ease' },
      { time: 3, position: [0, 2.34, 0], rotation: [0, 8, 0], scale: [0.46, 0.44, 0.46], easing: 'ease' },
      { time: 6, position: [0, 2.28, 0], rotation: [0, -8, 0], scale: [0.46, 0.44, 0.46], easing: 'ease' },
    ],
  });

  const visor = createPrismaNode('cube', indexOffset + 3, {
    name: `Char_${suffix}_Glasses`,
    parentId: rootId,
    position: [0, 2.34, 0.22],
    scale: [0.38, 0.12, 0.14],
    color: '#0F172A',
    emissive: '#38BDF8',
    emissiveIntensity: 1.1,
    roughness: 0.1,
  });

  const armL = createPrismaNode('capsule', indexOffset + 4, {
    name: `Char_${suffix}_Arm_L`,
    parentId: rootId,
    position: [-0.56, 1.46, 0],
    rotation: [0, 0, 10],
    scale: [0.22, 0.72, 0.22],
    color: '#1D4ED8',
    keyframes: [
      { time: 0, position: [-0.56, 1.46, 0], rotation: [-18, 0, 10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 1.5, position: [-0.56, 1.46, 0], rotation: [22, 0, 10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 3, position: [-0.56, 1.46, 0], rotation: [-18, 0, 10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 4.5, position: [-0.56, 1.46, 0], rotation: [22, 0, 10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 6, position: [-0.56, 1.46, 0], rotation: [-18, 0, 10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
    ],
  });

  const armR = createPrismaNode('capsule', indexOffset + 5, {
    name: `Char_${suffix}_Arm_R`,
    parentId: rootId,
    position: [0.56, 1.46, 0],
    rotation: [0, 0, -10],
    scale: [0.22, 0.72, 0.22],
    color: '#1D4ED8',
    keyframes: [
      { time: 0, position: [0.56, 1.46, 0], rotation: [22, 0, -10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 1.5, position: [0.56, 1.46, 0], rotation: [-18, 0, -10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 3, position: [0.56, 1.46, 0], rotation: [22, 0, -10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 4.5, position: [0.56, 1.46, 0], rotation: [-18, 0, -10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
      { time: 6, position: [0.56, 1.46, 0], rotation: [22, 0, -10], scale: [0.22, 0.72, 0.22], easing: 'ease' },
    ],
  });

  const legL = createPrismaNode('cylinder', indexOffset + 6, {
    name: `Char_${suffix}_Leg_L`,
    parentId: rootId,
    position: [-0.21, 0.5, 0],
    scale: [0.26, 0.96, 0.28],
    color: '#1E293B',
    roughness: 0.75,
    keyframes: [
      { time: 0, position: [-0.21, 0.5, 0.08], rotation: [20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 1.5, position: [-0.21, 0.5, -0.08], rotation: [-20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 3, position: [-0.21, 0.5, 0.08], rotation: [20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 4.5, position: [-0.21, 0.5, -0.08], rotation: [-20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 6, position: [-0.21, 0.5, 0.08], rotation: [20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
    ],
  });

  const legR = createPrismaNode('cylinder', indexOffset + 7, {
    name: `Char_${suffix}_Leg_R`,
    parentId: rootId,
    position: [0.21, 0.5, 0],
    scale: [0.26, 0.96, 0.28],
    color: '#1E293B',
    roughness: 0.75,
    keyframes: [
      { time: 0, position: [0.21, 0.5, -0.08], rotation: [-20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 1.5, position: [0.21, 0.5, 0.08], rotation: [20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 3, position: [0.21, 0.5, -0.08], rotation: [-20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 4.5, position: [0.21, 0.5, 0.08], rotation: [20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
      { time: 6, position: [0.21, 0.5, -0.08], rotation: [-20, 0, 0], scale: [0.26, 0.96, 0.28], easing: 'ease' },
    ],
  });

  return [root, torso, head, visor, armL, armR, legL, legR];
}

export function buildMotionPresetKeyframes(
  node: PrismaSceneNode,
  preset: PrismaMotionPreset
): PrismaKeyframe[] {
  const [px, py, pz] = node.position;
  const [rx, ry, rz] = node.rotation;
  const [sx, sy, sz] = node.scale;

  if (preset === 'none') return [];
  if (preset === 'turntable') {
    return [
      { time: 0, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz], easing: 'linear' },
      { time: 3, position: [px, py, pz], rotation: [rx, ry + 180, rz], scale: [sx, sy, sz], easing: 'linear' },
      { time: 6, position: [px, py, pz], rotation: [rx, ry + 360, rz], scale: [sx, sy, sz], easing: 'linear' },
    ];
  }
  if (preset === 'bounce_loop') {
    return [
      { time: 0, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
      { time: 1.5, position: [px, round3(py + 1.15), pz], rotation: [rx, ry + 90, rz], scale: [sx, sy, sz], easing: 'ease' },
      { time: 3, position: [px, py, pz], rotation: [rx, ry + 180, rz], scale: [round3(sx * 1.1), round3(sy * 0.88), round3(sz * 1.1)], easing: 'ease' },
      { time: 4.5, position: [px, round3(py + 0.85), pz], rotation: [rx, ry + 270, rz], scale: [sx, sy, sz], easing: 'ease' },
      { time: 6, position: [px, py, pz], rotation: [rx, ry + 360, rz], scale: [sx, sy, sz], easing: 'ease' },
    ];
  }
  if (preset === 'wave_hello') {
    return [
      { time: 0, position: [px, py, pz], rotation: [rx, ry, rz - 12], scale: [sx, sy, sz], easing: 'ease' },
      { time: 1.5, position: [px, round3(py + 0.15), pz], rotation: [rx + 18, ry, rz + 28], scale: [sx, sy, sz], easing: 'ease' },
      { time: 3, position: [px, py, pz], rotation: [rx - 12, ry, rz - 18], scale: [sx, sy, sz], easing: 'ease' },
      { time: 4.5, position: [px, round3(py + 0.15), pz], rotation: [rx + 18, ry, rz + 28], scale: [sx, sy, sz], easing: 'ease' },
      { time: 6, position: [px, py, pz], rotation: [rx, ry, rz - 12], scale: [sx, sy, sz], easing: 'ease' },
    ];
  }
  if (preset === 'walk_cycle') {
    return [
      { time: 0, position: [px, py, pz], rotation: [rx - 14, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
      { time: 1.5, position: [px, round3(py + 0.12), round3(pz + 0.6)], rotation: [rx + 14, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
      { time: 3, position: [px, py, round3(pz + 1.2)], rotation: [rx - 14, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
      { time: 4.5, position: [px, round3(py + 0.12), round3(pz + 0.6)], rotation: [rx + 14, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
      { time: 6, position: [px, py, pz], rotation: [rx - 14, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
    ];
  }
  // hover_idle
  return [
    { time: 0, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
    { time: 3, position: [px, round3(py + 0.35), pz], rotation: [rx, ry + 15, rz], scale: [sx, sy, sz], easing: 'ease' },
    { time: 6, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz], easing: 'ease' },
  ];
}

export function upsertPrismaKeyframe(
  node: PrismaSceneNode,
  time: number,
  easing: PrismaEasingType = 'ease'
): PrismaSceneNode {
  const t = round3(clamp(time, 0, PRISMA_TIMELINE_DURATION));
  const kf: PrismaKeyframe = {
    time: t,
    position: [...node.position],
    rotation: [...node.rotation],
    scale: [...node.scale],
    color: node.color,
    easing,
  };
  const filtered = node.keyframes.filter((item) => Math.abs(item.time - t) > 0.04);
  const nextFrames = [...filtered, kf].sort((a, b) => a.time - b.time);
  return { ...node, keyframes: nextFrames };
}

export function removePrismaKeyframe(
  node: PrismaSceneNode,
  time: number
): PrismaSceneNode {
  return {
    ...node,
    keyframes: node.keyframes.filter((item) => Math.abs(item.time - time) > 0.05),
  };
}

function lerpVec3(
  a: [number, number, number],
  b: [number, number, number],
  alpha: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * alpha,
    a[1] + (b[1] - a[1]) * alpha,
    a[2] + (b[2] - a[2]) * alpha,
  ];
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [0.5, 0.5, 0.5];
  const n = parseInt(clean, 16);
  return [
    round3(((n >> 16) & 255) / 255),
    round3(((n >> 8) & 255) / 255),
    round3((n & 255) / 255),
  ];
}

function lerpHexColor(a: string, b: string, alpha: number): string {
  const [ar, ag, ab] = hexToRgbTuple(a);
  const [br, bg, bb] = hexToRgbTuple(b);
  const toHex = (v: number) => Math.round(clamp(v * 255, 0, 255)).toString(16).padStart(2, '0');
  return `#${toHex(ar + (br - ar) * alpha)}${toHex(ag + (bg - ag) * alpha)}${toHex(ab + (bb - ab) * alpha)}`;
}

export function interpolatePrismaTransform(
  node: PrismaSceneNode,
  time: number
): PrismaTransformSample {
  const frames = node.keyframes;
  if (!frames || frames.length === 0) {
    return {
      position: [...node.position],
      rotation: [...node.rotation],
      scale: [...node.scale],
      color: node.color,
    };
  }
  if (frames.length === 1 || time <= frames[0].time) {
    const f = frames[0];
    return {
      position: [...f.position],
      rotation: [...f.rotation],
      scale: [...f.scale],
      color: f.color || node.color,
    };
  }
  const last = frames[frames.length - 1];
  if (time >= last.time) {
    return {
      position: [...last.position],
      rotation: [...last.rotation],
      scale: [...last.scale],
      color: last.color || node.color,
    };
  }
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const rawT = (time - a.time) / span;
      const useLinear = a.easing === 'linear' || b.easing === 'linear';
      const smoothT = useLinear ? rawT : rawT * rawT * (3 - 2 * rawT);
      return {
        position: lerpVec3(a.position, b.position, smoothT),
        rotation: lerpVec3(a.rotation, b.rotation, smoothT),
        scale: lerpVec3(a.scale, b.scale, smoothT),
        color: a.color && b.color ? lerpHexColor(a.color, b.color, smoothT) : (a.color || node.color),
      };
    }
  }
  return {
    position: [...node.position],
    rotation: [...node.rotation],
    scale: [...node.scale],
    color: node.color,
  };
}

export function interpolateCameraTrack(
  frames: PrismaCameraKeyframe[],
  time: number
): PrismaCameraKeyframe | null {
  if (!frames.length) return null;
  if (frames.length === 1 || time <= frames[0].time) return frames[0];
  const last = frames[frames.length - 1];
  if (time >= last.time) return last;

  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const rawT = (time - a.time) / span;
      const smoothT = a.easing === 'linear' ? rawT : rawT * rawT * (3 - 2 * rawT);
      return {
        time,
        position: lerpVec3(a.position, b.position, smoothT),
        target: lerpVec3(a.target, b.target, smoothT),
        fov: a.fov + (b.fov - a.fov) * smoothT,
        easing: a.easing,
      };
    }
  }
  return last;
}

/**
 * Pure vertex sculpt displacement helper (shared by Sculpt Mode viewport & unit tests).
 */
export function applySculptBrushToPositions(
  positions: Float32Array,
  normals: Float32Array,
  localHitPoint: [number, number, number],
  brush: PrismaSculptBrush,
  radius: number,
  strength: number
): boolean {
  if (positions.length < 3 || normals.length < 3) return false;
  const r = Math.max(0.05, radius);
  const str = clamp(strength, 0.01, 1.0) * 0.08;
  const hx = localHitPoint[0];
  const hy = localHitPoint[1];
  const hz = localHitPoint[2];

  const vertexCount = Math.floor(positions.length / 3);
  let touched = false;

  // Gather average position inside radius for smooth & flatten brushes
  let avgX = 0;
  let avgY = 0;
  let avgZ = 0;
  let countInRadius = 0;
  if (brush === 'smooth' || brush === 'flatten') {
    for (let i = 0; i < vertexCount; i++) {
      const px = positions[i * 3];
      const py = positions[i * 3 + 1];
      const pz = positions[i * 3 + 2];
      const dist = Math.hypot(px - hx, py - hy, pz - hz);
      if (dist <= r) {
        avgX += px;
        avgY += py;
        avgZ += pz;
        countInRadius++;
      }
    }
    if (countInRadius > 0) {
      avgX /= countInRadius;
      avgY /= countInRadius;
      avgZ /= countInRadius;
    }
  }

  for (let i = 0; i < vertexCount; i++) {
    const ix = i * 3;
    const px = positions[ix];
    const py = positions[ix + 1];
    const pz = positions[ix + 2];
    const dist = Math.hypot(px - hx, py - hy, pz - hz);
    if (dist > r) continue;

    touched = true;
    const falloff = 1 - dist / r;
    const smoothFalloff = falloff * falloff * (3 - 2 * falloff);
    const nx = normals[ix];
    const ny = normals[ix + 1];
    const nz = normals[ix + 2];

    if (brush === 'push' || brush === 'inflate') {
      const mag = str * smoothFalloff * (brush === 'inflate' ? 1.35 : 1.0);
      positions[ix] = px + nx * mag;
      positions[ix + 1] = py + ny * mag;
      positions[ix + 2] = pz + nz * mag;
    } else if (brush === 'pull') {
      const mag = str * smoothFalloff;
      positions[ix] = px - nx * mag;
      positions[ix + 1] = py - ny * mag;
      positions[ix + 2] = pz - nz * mag;
    } else if ((brush === 'smooth' || brush === 'flatten') && countInRadius > 0) {
      const blend = clamp(str * 2.5 * smoothFalloff, 0, 0.85);
      positions[ix] = px + (avgX - px) * blend;
      positions[ix + 1] = py + (avgY - py) * blend;
      positions[ix + 2] = pz + (avgZ - pz) * blend;
    }
  }

  return touched;
}

export function getNodeDescendants(nodes: PrismaSceneNode[], parentId: string): Set<string> {
  const result = new Set<string>();
  const queue = [parentId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of nodes) {
      if (n.parentId === cur && !result.has(n.id)) {
        result.add(n.id);
        queue.push(n.id);
      }
    }
  }
  return result;
}

export function serializeStudioProject(project: PrismaStudioProjectFile): string {
  return JSON.stringify(project, null, 2);
}

export function parseStudioProjectJson(raw: string): PrismaStudioProjectFile {
  const parsed = JSON.parse(raw) as Partial<PrismaStudioProjectFile>;
  if (!parsed || !Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
    throw new Error('Invalid Studio Project JSON: missing scene nodes.');
  }
  return {
    version: typeof parsed.version === 'number' ? parsed.version : 2,
    sceneTitle: typeof parsed.sceneTitle === 'string' && parsed.sceneTitle.trim() ? parsed.sceneTitle : 'Imported 3D Studio Scene',
    lightingMood: parsed.lightingMood || 'studio',
    aspectGuide: parsed.aspectGuide || 'none',
    cameraFov: typeof parsed.cameraFov === 'number' ? clamp(parsed.cameraFov, 20, 100) : 46,
    postProcess: { ...DEFAULT_POST_PROCESS, ...(parsed.postProcess || {}) },
    cameraKeyframes: Array.isArray(parsed.cameraKeyframes) ? parsed.cameraKeyframes : [],
    nodes: parsed.nodes,
  };
}

export function getPrismaPresetNodes(preset: PrismaPresetId): PrismaSceneNode[] {
  if (preset === 'sport_racer') {
    return [
      {
        id: 'car_body',
        name: 'Chassis_Main',
        kind: 'mesh',
        parentId: null,
        visible: true,
        locked: false,
        shape: 'cube',
        position: [0, 0.56, 0],
        rotation: [0, 0, 0],
        scale: [1.85, 0.44, 4.15],
        color: '#E11D48',
        metalness: 0.76,
        roughness: 0.16,
        clearcoat: 1.0,
        emissive: '#000000',
        emissiveIntensity: 0,
        modifiers: { ...DEFAULT_PRISMA_MODIFIERS, subdivisions: 1, smoothShading: true, taperAmount: -0.14 },
        keyframes: [
          { time: 0, position: [0, 0.56, 0], rotation: [0, 0, 0], scale: [1.85, 0.44, 4.15] },
          { time: 3, position: [0, 0.61, 0], rotation: [0, 12, 0], scale: [1.85, 0.44, 4.15] },
          { time: 6, position: [0, 0.56, 0], rotation: [0, 0, 0], scale: [1.85, 0.44, 4.15] },
        ],
      },
      {
        id: 'car_cabin',
        name: 'Glass_Canopy',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'sphere',
        position: [0, 0.88, -0.12],
        rotation: [0, 0, 0],
        scale: [1.32, 0.64, 2.05],
        color: '#0B1322',
        metalness: 0.3,
        roughness: 0.06,
        clearcoat: 1,
        transmission: 0.42,
        opacity: 0.88,
        emissive: '#0EA5E9',
        emissiveIntensity: 0.1,
        keyframes: [],
      },
      {
        id: 'car_splitter',
        name: 'Front_Splitter',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'cube',
        position: [0, 0.3, 1.98],
        rotation: [0, 0, 0],
        scale: [1.86, 0.07, 0.46],
        color: '#111827',
        metalness: 0.82,
        roughness: 0.28,
        clearcoat: 0.4,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_spoiler',
        name: 'Aero_Spoiler',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'cube',
        position: [0, 1.04, -1.85],
        rotation: [-12, 0, 0],
        scale: [1.9, 0.08, 0.38],
        color: '#1E293B',
        metalness: 0.84,
        roughness: 0.24,
        clearcoat: 0.6,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_fl',
        name: 'Wheel_Front_L',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'torus',
        position: [-0.98, 0.36, 1.25],
        rotation: [0, 90, 0],
        scale: [0.68, 0.68, 0.82],
        color: '#18181B',
        metalness: 0.14,
        roughness: 0.84,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_fr',
        name: 'Wheel_Front_R',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'torus',
        position: [0.98, 0.36, 1.25],
        rotation: [0, 90, 0],
        scale: [0.68, 0.68, 0.82],
        color: '#18181B',
        metalness: 0.14,
        roughness: 0.84,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_rl',
        name: 'Wheel_Rear_L',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'torus',
        position: [-0.98, 0.36, -1.25],
        rotation: [0, 90, 0],
        scale: [0.72, 0.72, 0.9],
        color: '#18181B',
        metalness: 0.14,
        roughness: 0.84,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_rr',
        name: 'Wheel_Rear_R',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'torus',
        position: [0.98, 0.36, -1.25],
        rotation: [0, 90, 0],
        scale: [0.72, 0.72, 0.9],
        color: '#18181B',
        metalness: 0.14,
        roughness: 0.84,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_headlight_l',
        name: 'Headlight_L',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'sphere',
        position: [-0.64, 0.58, 2.02],
        rotation: [0, 0, 0],
        scale: [0.32, 0.18, 0.16],
        color: '#E0F2FE',
        metalness: 0,
        roughness: 0.1,
        clearcoat: 1,
        emissive: '#38BDF8',
        emissiveIntensity: 1.8,
        keyframes: [],
      },
      {
        id: 'car_headlight_r',
        name: 'Headlight_R',
        kind: 'mesh',
        parentId: 'car_body',
        visible: true,
        locked: false,
        shape: 'sphere',
        position: [0.64, 0.58, 2.02],
        rotation: [0, 0, 0],
        scale: [0.32, 0.18, 0.16],
        color: '#E0F2FE',
        metalness: 0,
        roughness: 0.1,
        clearcoat: 1,
        emissive: '#38BDF8',
        emissiveIntensity: 1.8,
        keyframes: [],
      },
    ];
  }

  if (preset === 'mech_bot') {
    return [
      {
        id: 'bot_torso',
        name: 'Armor_Torso',
        kind: 'mesh',
        parentId: null,
        visible: true,
        locked: false,
        shape: 'cube',
        position: [0, 1.55, 0],
        rotation: [0, 0, 0],
        scale: [1.25, 1.3, 0.85],
        color: '#2563EB',
        metalness: 0.78,
        roughness: 0.22,
        clearcoat: 0.85,
        emissive: '#000000',
        emissiveIntensity: 0,
        modifiers: { ...DEFAULT_PRISMA_MODIFIERS, subdivisions: 1, smoothShading: true, taperAmount: 0.18 },
        keyframes: [],
      },
      {
        id: 'bot_core',
        name: 'Chest_Reactor',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'torus',
        position: [0, 1.62, 0.43],
        rotation: [0, 0, 0],
        scale: [0.36, 0.36, 0.28],
        color: '#67E8F9',
        metalness: 0.2,
        roughness: 0.15,
        clearcoat: 1,
        emissive: '#06B6D4',
        emissiveIntensity: 2.0,
        keyframes: [],
      },
      {
        id: 'bot_head',
        name: 'Helmet_Head',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'capsule',
        position: [0, 2.58, 0],
        rotation: [0, 0, 0],
        scale: [0.68, 0.58, 0.68],
        color: '#F8FAFC',
        metalness: 0.55,
        roughness: 0.18,
        clearcoat: 0.92,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [
          { time: 0, position: [0, 2.58, 0], rotation: [0, -18, 0], scale: [0.68, 0.58, 0.68] },
          { time: 3, position: [0, 2.63, 0], rotation: [0, 18, 0], scale: [0.68, 0.58, 0.68] },
          { time: 6, position: [0, 2.58, 0], rotation: [0, -18, 0], scale: [0.68, 0.58, 0.68] },
        ],
      },
      {
        id: 'bot_visor',
        name: 'Optic_Visor',
        kind: 'mesh',
        parentId: 'bot_head',
        visible: true,
        locked: false,
        shape: 'capsule',
        position: [0, 2.6, 0.32],
        rotation: [0, 0, 90],
        scale: [0.18, 0.42, 0.18],
        color: '#0F172A',
        metalness: 0.3,
        roughness: 0.08,
        clearcoat: 1,
        emissive: '#22D3EE',
        emissiveIntensity: 1.5,
        keyframes: [],
      },
      {
        id: 'bot_pauldron_l',
        name: 'Left_Pauldron',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'sphere',
        position: [-0.88, 2.02, 0],
        rotation: [0, 0, 18],
        scale: [0.46, 0.38, 0.52],
        color: '#1D4ED8',
        metalness: 0.84,
        roughness: 0.2,
        clearcoat: 0.8,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'bot_pauldron_r',
        name: 'Right_Pauldron',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'sphere',
        position: [0.88, 2.02, 0],
        rotation: [0, 0, -18],
        scale: [0.46, 0.38, 0.52],
        color: '#1D4ED8',
        metalness: 0.84,
        roughness: 0.2,
        clearcoat: 0.8,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'bot_arm_l',
        name: 'Left_Arm',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'capsule',
        position: [-0.95, 1.48, 0],
        rotation: [0, 0, 14],
        scale: [0.34, 0.9, 0.34],
        color: '#475569',
        metalness: 0.82,
        roughness: 0.28,
        clearcoat: 0.35,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [
          { time: 0, position: [-0.95, 1.48, 0], rotation: [-10, 0, 14], scale: [0.34, 0.9, 0.34] },
          { time: 3, position: [-0.95, 1.58, 0.12], rotation: [25, 0, 14], scale: [0.34, 0.9, 0.34] },
          { time: 6, position: [-0.95, 1.48, 0], rotation: [-10, 0, 14], scale: [0.34, 0.9, 0.34] },
        ],
      },
      {
        id: 'bot_arm_r',
        name: 'Right_Arm',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'capsule',
        position: [0.95, 1.48, 0],
        rotation: [0, 0, -14],
        scale: [0.34, 0.9, 0.34],
        color: '#475569',
        metalness: 0.82,
        roughness: 0.28,
        clearcoat: 0.35,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'bot_leg_l',
        name: 'Left_Leg',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'cylinder',
        position: [-0.36, 0.48, 0],
        rotation: [0, 0, 0],
        scale: [0.38, 0.96, 0.42],
        color: '#334155',
        metalness: 0.84,
        roughness: 0.34,
        clearcoat: 0.2,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'bot_leg_r',
        name: 'Right_Leg',
        kind: 'mesh',
        parentId: 'bot_torso',
        visible: true,
        locked: false,
        shape: 'cylinder',
        position: [0.36, 0.48, 0],
        rotation: [0, 0, 0],
        scale: [0.38, 0.96, 0.42],
        color: '#334155',
        metalness: 0.84,
        roughness: 0.34,
        clearcoat: 0.2,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
    ];
  }

  if (preset === 'orbital_core') {
    return [
      {
        id: 'orb_center',
        name: 'Plasma_Core',
        kind: 'mesh',
        parentId: null,
        visible: true,
        locked: false,
        shape: 'icosahedron',
        position: [0, 1.85, 0],
        rotation: [0, 0, 0],
        scale: [0.75, 0.75, 0.75],
        color: '#38BDF8',
        metalness: 0.3,
        roughness: 0.15,
        clearcoat: 1,
        emissive: '#0EA5E9',
        emissiveIntensity: 1.65,
        keyframes: [
          { time: 0, position: [0, 1.85, 0], rotation: [0, 0, 0], scale: [0.75, 0.75, 0.75] },
          { time: 3, position: [0, 2.15, 0], rotation: [45, 180, 0], scale: [0.85, 0.85, 0.85] },
          { time: 6, position: [0, 1.85, 0], rotation: [90, 360, 0], scale: [0.75, 0.75, 0.75] },
        ],
      },
      {
        id: 'orb_ring_1',
        name: 'Gyro_Ring_Outer',
        kind: 'mesh',
        parentId: null,
        visible: true,
        locked: false,
        shape: 'torus',
        position: [0, 1.85, 0],
        rotation: [24, 0, 0],
        scale: [2.25, 2.25, 0.35],
        color: '#F59E0B',
        metalness: 0.9,
        roughness: 0.2,
        clearcoat: 0.6,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [
          { time: 0, position: [0, 1.85, 0], rotation: [24, 0, 0], scale: [2.25, 2.25, 0.35] },
          { time: 6, position: [0, 1.85, 0], rotation: [24, 360, 0], scale: [2.25, 2.25, 0.35] },
        ],
      },
      {
        id: 'orb_ring_2',
        name: 'Gyro_Ring_Inner',
        kind: 'mesh',
        parentId: null,
        visible: true,
        locked: false,
        shape: 'torus',
        position: [0, 1.85, 0],
        rotation: [-45, 30, 0],
        scale: [1.55, 1.55, 0.28],
        color: '#E2E8F0',
        metalness: 0.92,
        roughness: 0.16,
        clearcoat: 0.8,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [
          { time: 0, position: [0, 1.85, 0], rotation: [-45, 30, 0], scale: [1.55, 1.55, 0.28] },
          { time: 6, position: [0, 1.85, 0], rotation: [315, 30, 180], scale: [1.55, 1.55, 0.28] },
        ],
      },
      {
        id: 'orb_pedestal',
        name: 'Emitter_Base',
        kind: 'mesh',
        parentId: null,
        visible: true,
        locked: false,
        shape: 'cylinder',
        position: [0, 0.22, 0],
        rotation: [0, 0, 0],
        scale: [2.1, 0.44, 2.1],
        color: '#1E293B',
        metalness: 0.78,
        roughness: 0.36,
        clearcoat: 0.4,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'orb_satellite',
        name: 'Drone_Probe',
        kind: 'mesh',
        parentId: null,
        visible: true,
        locked: false,
        shape: 'sphere',
        position: [2.2, 2.4, 0.4],
        rotation: [0, 0, 0],
        scale: [0.32, 0.32, 0.32],
        color: '#EC4899',
        metalness: 0.4,
        roughness: 0.18,
        clearcoat: 1,
        emissive: '#EC4899',
        emissiveIntensity: 1.4,
        keyframes: [
          { time: 0, position: [2.2, 2.4, 0.4], rotation: [0, 0, 0], scale: [0.32, 0.32, 0.32] },
          { time: 3, position: [-2.2, 1.7, -0.4], rotation: [0, 0, 0], scale: [0.32, 0.32, 0.32] },
          { time: 6, position: [2.2, 2.4, 0.4], rotation: [0, 0, 0], scale: [0.32, 0.32, 0.32] },
        ],
      },
    ];
  }

  return [
    {
      id: 'cabin_base',
      name: 'Timber_Cabin',
      kind: 'mesh',
      parentId: null,
      visible: true,
      locked: false,
      shape: 'cube',
      position: [0, 0.85, 0],
      rotation: [0, 0, 0],
      scale: [2.6, 1.7, 2.3],
      color: '#92400E',
      metalness: 0.05,
      roughness: 0.82,
      clearcoat: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      keyframes: [],
    },
    {
      id: 'cabin_roof',
      name: 'Alpine_Roof',
      kind: 'mesh',
      parentId: 'cabin_base',
      visible: true,
      locked: false,
      shape: 'cone',
      position: [0, 2.35, 0],
      rotation: [0, 45, 0],
      scale: [2.7, 1.45, 2.7],
      color: '#334155',
      metalness: 0.15,
      roughness: 0.72,
      clearcoat: 0.1,
      emissive: '#000000',
      emissiveIntensity: 0,
      keyframes: [],
    },
    {
      id: 'cabin_chimney',
      name: 'Stone_Chimney',
      kind: 'mesh',
      parentId: 'cabin_base',
      visible: true,
      locked: false,
      shape: 'cube',
      position: [0.75, 2.42, -0.45],
      rotation: [0, 0, 0],
      scale: [0.42, 1.05, 0.42],
      color: '#64748B',
      metalness: 0.05,
      roughness: 0.9,
      clearcoat: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      keyframes: [],
    },
    {
      id: 'cabin_window',
      name: 'Warm_Window',
      kind: 'mesh',
      parentId: 'cabin_base',
      visible: true,
      locked: false,
      shape: 'cube',
      position: [0, 0.92, 1.17],
      rotation: [0, 0, 0],
      scale: [0.78, 0.62, 0.08],
      color: '#FEF08A',
      metalness: 0.1,
      roughness: 0.15,
      clearcoat: 0.8,
      emissive: '#F59E0B',
      emissiveIntensity: 1.45,
      keyframes: [],
    },
    {
      id: 'pine_trunk_l',
      name: 'Pine_Trunk_L',
      kind: 'mesh',
      parentId: null,
      visible: true,
      locked: false,
      shape: 'cylinder',
      position: [-2.65, 0.65, -0.9],
      rotation: [0, 0, 0],
      scale: [0.28, 1.3, 0.28],
      color: '#78350F',
      metalness: 0,
      roughness: 0.92,
      clearcoat: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      keyframes: [],
    },
    {
      id: 'pine_crown_l',
      name: 'Pine_Foliage_L',
      kind: 'mesh',
      parentId: 'pine_trunk_l',
      visible: true,
      locked: false,
      shape: 'cone',
      position: [-2.65, 2.1, -0.9],
      rotation: [0, 0, 0],
      scale: [1.45, 2.2, 1.45],
      color: '#15803D',
      metalness: 0,
      roughness: 0.78,
      clearcoat: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      keyframes: [],
    },
    {
      id: 'pine_trunk_r',
      name: 'Pine_Trunk_R',
      kind: 'mesh',
      parentId: null,
      visible: true,
      locked: false,
      shape: 'cylinder',
      position: [2.45, 0.55, 0.85],
      rotation: [0, 0, 0],
      scale: [0.24, 1.1, 0.24],
      color: '#78350F',
      metalness: 0,
      roughness: 0.92,
      clearcoat: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      keyframes: [],
    },
    {
      id: 'pine_crown_r',
      name: 'Pine_Foliage_R',
      kind: 'mesh',
      parentId: 'pine_trunk_r',
      visible: true,
      locked: false,
      shape: 'cone',
      position: [2.45, 1.8, 0.85],
      rotation: [0, 0, 0],
      scale: [1.2, 1.9, 1.2],
      color: '#166534',
      metalness: 0,
      roughness: 0.78,
      clearcoat: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      keyframes: [],
    },
  ];
}

export function generateBlenderPythonFromScene(
  nodes: PrismaSceneNode[],
  sceneName = 'NEXORA_Prisma3D_Scene',
  lightingMood: PrismaLightingMood = 'studio'
): string {
  const safeName = sceneName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'NEXORA_Scene';
  const lines: string[] = [
    `# Generated by NEXORA Prisma / Blender 3D Studio Pro`,
    `# Run inside Blender 3.x / 4.x Scripting Workspace`,
    `import bpy`,
    `import math`,
    ``,
    `# 1. Reset default scene`,
    `bpy.ops.object.select_all(action='SELECT')`,
    `bpy.ops.object.delete(use_global=False)`,
    `scene = bpy.context.scene`,
    `scene.name = ${JSON.stringify(safeName)}`,
    `scene.frame_start = 1`,
    `scene.frame_end = ${PRISMA_TIMELINE_DURATION * 24}`,
    `scene.render.fps = 24`,
    ``,
    `# 2. Studio Lighting (${lightingMood})`,
    `bpy.ops.object.light_add(type='SUN', location=(6, -6, 10))`,
    `sun = bpy.context.active_object`,
    `sun.data.energy = ${lightingMood === 'neon' ? '1.8' : '3.4'}`,
    `sun.rotation_euler = (math.radians(48), math.radians(12), math.radians(32))`,
    ``,
    `bpy.ops.object.camera_add(location=(6.5, -6.5, 4.4))`,
    `cam = bpy.context.active_object`,
    `cam.rotation_euler = (math.radians(66), 0, math.radians(45))`,
    `scene.camera = cam`,
    ``,
    `# 3. Scene Meshes, Principled BSDF Materials & Keyframes`,
  ];

  const opsMap: Record<PrismaPrimitiveShape, string> = {
    cube: `bpy.ops.mesh.primitive_cube_add(size=1)`,
    sphere: `bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.5)`,
    cylinder: `bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.5, depth=1)`,
    cone: `bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.5, depth=1)`,
    torus: `bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.16)`,
    capsule: `bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.5)`,
    torusKnot: `bpy.ops.mesh.primitive_torus_add(major_radius=0.55, minor_radius=0.18)`,
    plane: `bpy.ops.mesh.primitive_plane_add(size=2)`,
    icosahedron: `bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.5)`,
  };

  nodes.forEach((node, idx) => {
    const varName = `obj_${idx}`;
    const matVar = `mat_${idx}`;
    const [r, g, b] = hexToRgbTuple(node.color);
    const [er, eg, eb] = hexToRgbTuple(node.emissive);
    const bx = round3(node.position[0]);
    const by = round3(-node.position[2]);
    const bz = round3(node.position[1]);
    const rx = round3(node.rotation[0]);
    const ry = round3(-node.rotation[2]);
    const rz = round3(node.rotation[1]);

    if (node.kind === 'light' && node.lightConfig) {
      const bType = node.lightConfig.lightType === 'directional' ? 'SUN' : node.lightConfig.lightType.toUpperCase();
      const [lr, lg, lb] = hexToRgbTuple(node.lightConfig.color);
      lines.push(``);
      lines.push(`bpy.ops.object.light_add(type='${bType}', location=(${bx}, ${by}, ${bz}))`);
      lines.push(`${varName} = bpy.context.active_object`);
      lines.push(`${varName}.name = ${JSON.stringify(node.name)}`);
      lines.push(`${varName}.data.color = (${lr}, ${lg}, ${lb})`);
      lines.push(`${varName}.data.energy = ${round3(node.lightConfig.intensity * 100)}`);
      return;
    }

    if (node.kind === 'camera') {
      lines.push(``);
      lines.push(`bpy.ops.object.camera_add(location=(${bx}, ${by}, ${bz}))`);
      lines.push(`${varName} = bpy.context.active_object`);
      lines.push(`${varName}.name = ${JSON.stringify(node.name)}`);
      lines.push(`${varName}.rotation_euler = (math.radians(${rx}), math.radians(${ry}), math.radians(${rz}))`);
      return;
    }

    lines.push(``);
    lines.push(`# Object: ${node.name}`);
    lines.push(opsMap[node.shape]);
    lines.push(`${varName} = bpy.context.active_object`);
    lines.push(`${varName}.name = ${JSON.stringify(node.name)}`);
    lines.push(`${varName}.location = (${bx}, ${by}, ${bz})`);
    lines.push(`${varName}.rotation_euler = (math.radians(${rx}), math.radians(${ry}), math.radians(${rz}))`);
    lines.push(`${varName}.scale = (${round3(node.scale[0])}, ${round3(node.scale[2])}, ${round3(node.scale[1])})`);
    if (node.modifiers?.smoothShading ?? true) {
      lines.push(`bpy.ops.object.shade_smooth()`);
    }
    lines.push(`${matVar} = bpy.data.materials.new(name=${JSON.stringify(`${node.name}_Mat`)})`);
    lines.push(`${matVar}.use_nodes = True`);
    lines.push(`bsdf = ${matVar}.node_tree.nodes.get("Principled BSDF")`);
    lines.push(`if bsdf:`);
    lines.push(`    bsdf.inputs["Base Color"].default_value = (${r}, ${g}, ${b}, 1.0)`);
    lines.push(`    bsdf.inputs["Metallic"].default_value = ${round3(node.metalness)}`);
    lines.push(`    bsdf.inputs["Roughness"].default_value = ${round3(node.roughness)}`);
    if (node.emissiveIntensity > 0) {
      lines.push(`    if "Emission Color" in bsdf.inputs: bsdf.inputs["Emission Color"].default_value = (${er}, ${eg}, ${eb}, 1.0)`);
      lines.push(`    if "Emission Strength" in bsdf.inputs: bsdf.inputs["Emission Strength"].default_value = ${round3(node.emissiveIntensity)}`);
    }
    lines.push(`${varName}.data.materials.append(${matVar})`);

    for (const kf of node.keyframes) {
      const frameNum = Math.max(1, Math.round(kf.time * 24) + 1);
      lines.push(`${varName}.location = (${round3(kf.position[0])}, ${round3(-kf.position[2])}, ${round3(kf.position[1])})`);
      lines.push(`${varName}.rotation_euler = (math.radians(${round3(kf.rotation[0])}), math.radians(${round3(-kf.rotation[2])}), math.radians(${round3(kf.rotation[1])}))`);
      lines.push(`${varName}.scale = (${round3(kf.scale[0])}, ${round3(kf.scale[2])}, ${round3(kf.scale[1])})`);
      lines.push(`${varName}.keyframe_insert(data_path="location", frame=${frameNum})`);
      lines.push(`${varName}.keyframe_insert(data_path="rotation_euler", frame=${frameNum})`);
      lines.push(`${varName}.keyframe_insert(data_path="scale", frame=${frameNum})`);
    }
  });

  lines.push(``);
  lines.push(`print("Loaded ${nodes.length} objects from NEXORA Prisma / Blender 3D Pro.")`);
  return lines.join('\n');
}
