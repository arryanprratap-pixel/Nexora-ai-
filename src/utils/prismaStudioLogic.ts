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

export type PrismaLightingMood = 'studio' | 'daylight' | 'sunset' | 'neon';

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
}

export interface PrismaSceneNode {
  id: string;
  name: string;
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
  keyframes: PrismaKeyframe[];
}

export interface PrismaTransformSample {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export const PRISMA_TIMELINE_DURATION = 6;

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
    keyframes: [],
    ...overrides,
  };
}

export function upsertPrismaKeyframe(
  node: PrismaSceneNode,
  time: number
): PrismaSceneNode {
  const t = round3(clamp(time, 0, PRISMA_TIMELINE_DURATION));
  const kf: PrismaKeyframe = {
    time: t,
    position: [...node.position],
    rotation: [...node.rotation],
    scale: [...node.scale],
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
    };
  }
  if (frames.length === 1 || time <= frames[0].time) {
    const f = frames[0];
    return {
      position: [...f.position],
      rotation: [...f.rotation],
      scale: [...f.scale],
    };
  }
  const last = frames[frames.length - 1];
  if (time >= last.time) {
    return {
      position: [...last.position],
      rotation: [...last.rotation],
      scale: [...last.scale],
    };
  }
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const rawT = (time - a.time) / span;
      const smoothT = rawT * rawT * (3 - 2 * rawT);
      return {
        position: lerpVec3(a.position, b.position, smoothT),
        rotation: lerpVec3(a.rotation, b.rotation, smoothT),
        scale: lerpVec3(a.scale, b.scale, smoothT),
      };
    }
  }
  return {
    position: [...node.position],
    rotation: [...node.rotation],
    scale: [...node.scale],
  };
}

export function getPrismaPresetNodes(preset: PrismaPresetId): PrismaSceneNode[] {
  if (preset === 'sport_racer') {
    return [
      {
        id: 'car_body',
        name: 'Chassis_Main',
        shape: 'cube',
        position: [0, 0.56, 0],
        rotation: [0, 0, 0],
        scale: [1.85, 0.48, 4.1],
        color: '#E11D48',
        metalness: 0.65,
        roughness: 0.22,
        clearcoat: 0.95,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [
          { time: 0, position: [0, 0.56, 0], rotation: [0, 0, 0], scale: [1.85, 0.48, 4.1] },
          { time: 3, position: [0, 0.61, 0], rotation: [0, 12, 0], scale: [1.85, 0.48, 4.1] },
          { time: 6, position: [0, 0.56, 0], rotation: [0, 0, 0], scale: [1.85, 0.48, 4.1] },
        ],
      },
      {
        id: 'car_cabin',
        name: 'Glass_Canopy',
        shape: 'cube',
        position: [0, 1.0, -0.15],
        rotation: [0, 0, 0],
        scale: [1.38, 0.44, 1.9],
        color: '#0F172A',
        metalness: 0.25,
        roughness: 0.08,
        clearcoat: 1,
        emissive: '#0EA5E9',
        emissiveIntensity: 0.12,
        keyframes: [],
      },
      {
        id: 'car_spoiler',
        name: 'Aero_Spoiler',
        shape: 'cube',
        position: [0, 1.04, -1.85],
        rotation: [-12, 0, 0],
        scale: [1.88, 0.08, 0.38],
        color: '#1E293B',
        metalness: 0.8,
        roughness: 0.28,
        clearcoat: 0.5,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_fl',
        name: 'Wheel_Front_L',
        shape: 'cylinder',
        position: [-0.98, 0.36, 1.25],
        rotation: [0, 0, 90],
        scale: [0.72, 0.34, 0.72],
        color: '#18181B',
        metalness: 0.1,
        roughness: 0.85,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_fr',
        name: 'Wheel_Front_R',
        shape: 'cylinder',
        position: [0.98, 0.36, 1.25],
        rotation: [0, 0, 90],
        scale: [0.72, 0.34, 0.72],
        color: '#18181B',
        metalness: 0.1,
        roughness: 0.85,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_rl',
        name: 'Wheel_Rear_L',
        shape: 'cylinder',
        position: [-0.98, 0.36, -1.25],
        rotation: [0, 0, 90],
        scale: [0.76, 0.38, 0.76],
        color: '#18181B',
        metalness: 0.1,
        roughness: 0.85,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_wheel_rr',
        name: 'Wheel_Rear_R',
        shape: 'cylinder',
        position: [0.98, 0.36, -1.25],
        rotation: [0, 0, 90],
        scale: [0.76, 0.38, 0.76],
        color: '#18181B',
        metalness: 0.1,
        roughness: 0.85,
        clearcoat: 0,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'car_headlight_l',
        name: 'Headlight_L',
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
        shape: 'cube',
        position: [0, 1.55, 0],
        rotation: [0, 0, 0],
        scale: [1.25, 1.3, 0.85],
        color: '#2563EB',
        metalness: 0.72,
        roughness: 0.25,
        clearcoat: 0.8,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'bot_core',
        name: 'Chest_Reactor',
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
        shape: 'capsule',
        position: [0, 2.58, 0],
        rotation: [0, 0, 0],
        scale: [0.68, 0.58, 0.68],
        color: '#F8FAFC',
        metalness: 0.45,
        roughness: 0.2,
        clearcoat: 0.9,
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
        shape: 'cube',
        position: [0, 2.6, 0.32],
        rotation: [0, 0, 0],
        scale: [0.62, 0.2, 0.18],
        color: '#0F172A',
        metalness: 0.3,
        roughness: 0.08,
        clearcoat: 1,
        emissive: '#22D3EE',
        emissiveIntensity: 1.5,
        keyframes: [],
      },
      {
        id: 'bot_arm_l',
        name: 'Left_Arm',
        shape: 'capsule',
        position: [-0.95, 1.52, 0],
        rotation: [0, 0, 14],
        scale: [0.34, 0.9, 0.34],
        color: '#475569',
        metalness: 0.8,
        roughness: 0.32,
        clearcoat: 0.3,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [
          { time: 0, position: [-0.95, 1.52, 0], rotation: [-10, 0, 14], scale: [0.34, 0.9, 0.34] },
          { time: 3, position: [-0.95, 1.62, 0.12], rotation: [25, 0, 14], scale: [0.34, 0.9, 0.34] },
          { time: 6, position: [-0.95, 1.52, 0], rotation: [-10, 0, 14], scale: [0.34, 0.9, 0.34] },
        ],
      },
      {
        id: 'bot_arm_r',
        name: 'Right_Arm',
        shape: 'capsule',
        position: [0.95, 1.52, 0],
        rotation: [0, 0, -14],
        scale: [0.34, 0.9, 0.34],
        color: '#475569',
        metalness: 0.8,
        roughness: 0.32,
        clearcoat: 0.3,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'bot_leg_l',
        name: 'Left_Leg',
        shape: 'cylinder',
        position: [-0.36, 0.48, 0],
        rotation: [0, 0, 0],
        scale: [0.38, 0.96, 0.42],
        color: '#334155',
        metalness: 0.82,
        roughness: 0.38,
        clearcoat: 0.2,
        emissive: '#000000',
        emissiveIntensity: 0,
        keyframes: [],
      },
      {
        id: 'bot_leg_r',
        name: 'Right_Leg',
        shape: 'cylinder',
        position: [0.36, 0.48, 0],
        rotation: [0, 0, 0],
        scale: [0.38, 0.96, 0.42],
        color: '#334155',
        metalness: 0.82,
        roughness: 0.38,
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

  // forest_cabin
  return [
    {
      id: 'cabin_base',
      name: 'Timber_Cabin',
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

export function generateBlenderPythonFromScene(
  nodes: PrismaSceneNode[],
  sceneName = 'NEXORA_Prisma3D_Scene',
  lightingMood: PrismaLightingMood = 'studio'
): string {
  const safeName = sceneName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'NEXORA_Scene';
  const lines: string[] = [
    `# Generated by NEXORA Prisma / Blender 3D Studio`,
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
    // Map Y-up (Three.js: x, y, z) -> Z-up (Blender: x, -z, y)
    const bx = round3(node.position[0]);
    const by = round3(-node.position[2]);
    const bz = round3(node.position[1]);
    const rx = round3(node.rotation[0]);
    const ry = round3(-node.rotation[2]);
    const rz = round3(node.rotation[1]);

    lines.push(``);
    lines.push(`# Object: ${node.name}`);
    lines.push(opsMap[node.shape]);
    lines.push(`${varName} = bpy.context.active_object`);
    lines.push(`${varName}.name = ${JSON.stringify(node.name)}`);
    lines.push(`${varName}.location = (${bx}, ${by}, ${bz})`);
    lines.push(`${varName}.rotation_euler = (math.radians(${rx}), math.radians(${ry}), math.radians(${rz}))`);
    lines.push(`${varName}.scale = (${round3(node.scale[0])}, ${round3(node.scale[2])}, ${round3(node.scale[1])})`);
    if (node.shape === 'sphere' || node.shape === 'cylinder' || node.shape === 'torus' || node.shape === 'capsule' || node.shape === 'torusKnot') {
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
  lines.push(`print("Loaded ${nodes.length} sculpted objects from NEXORA Prisma / Blender 3D Studio.")`);
  return lines.join('\n');
}
