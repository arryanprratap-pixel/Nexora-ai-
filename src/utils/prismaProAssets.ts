import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  PrismaModifiers,
  PrismaParticleConfig,
  PrismaPrimitiveShape,
  PrismaSceneNode,
} from './prismaStudioLogic';
import { DEFAULT_PRISMA_MODIFIERS } from './prismaStudioLogic';

let cachedWoodTexture: THREE.CanvasTexture | null = null;
let cachedBrickTexture: THREE.CanvasTexture | null = null;
let cachedGridCanvasTexture: THREE.CanvasTexture | null = null;
let cachedStudioFloorSet: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null = null;
let cachedBrushedMetalNormal: THREE.CanvasTexture | null = null;

export function getProceduralWoodTexture(): THREE.CanvasTexture {
  if (cachedWoodTexture) return cachedWoodTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9A5B25';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const grain = Math.sin(y * 0.08 + Math.sin(y * 0.015) * 4) * 16;
    const tone = Math.max(0, Math.min(255, Math.round(138 + grain)));
    ctx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.58)}, ${Math.round(tone * 0.24)})`;
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.strokeStyle = 'rgba(65, 32, 10, 0.26)';
  ctx.lineWidth = 2;
  for (let x = 32; x < 512; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  cachedWoodTexture = tex;
  return tex;
}

export function getProceduralBrickTexture(): THREE.CanvasTexture {
  if (cachedBrickTexture) return cachedBrickTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#CBD5E1'; // mortar
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 4;
  const brickH = 512 / rows;
  const brickW = 512 / cols;
  const mortar = 6;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : brickW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = ((r * 7 + c * 13) & 15) - 8;
      ctx.fillStyle = `rgb(${168 + shade}, ${54 + Math.floor(shade / 2)}, ${42 + Math.floor(shade / 2)})`;
      ctx.fillRect(c * brickW + offset + mortar / 2, r * brickH + mortar / 2, brickW - mortar, brickH - mortar);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  cachedBrickTexture = tex;
  return tex;
}

export function getProceduralStudioFloorSet(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedStudioFloorSet) return cachedStudioFloorSet;
  const sz = 512;
  const albedoCv = document.createElement('canvas');
  const roughCv = document.createElement('canvas');
  const bumpCv = document.createElement('canvas');
  albedoCv.width = roughCv.width = bumpCv.width = sz;
  albedoCv.height = roughCv.height = bumpCv.height = sz;

  const actx = albedoCv.getContext('2d')!;
  const rctx = roughCv.getContext('2d')!;
  const bctx = bumpCv.getContext('2d')!;

  // Radial studio cyclorama spotlight gradient
  const radA = actx.createRadialGradient(sz * 0.5, sz * 0.5, 24, sz * 0.5, sz * 0.5, sz * 0.5);
  radA.addColorStop(0, '#1C253B');
  radA.addColorStop(0.45, '#111827');
  radA.addColorStop(1, '#070A12');
  actx.fillStyle = radA;
  actx.fillRect(0, 0, sz, sz);

  const radR = rctx.createRadialGradient(sz * 0.5, sz * 0.5, 20, sz * 0.5, sz * 0.5, sz * 0.5);
  radR.addColorStop(0, '#444444'); // glossy center reflection pool
  radR.addColorStop(0.55, '#787878');
  radR.addColorStop(1, '#C4C4C4');
  rctx.fillStyle = radR;
  rctx.fillRect(0, 0, sz, sz);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, sz, sz);

  // Subtle architectural tile seams + brushed concrete micro-grain
  let seed = 9187;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 3200; i++) {
    const x = rand() * sz;
    const y = rand() * sz;
    const s = 1 + rand() * 2;
    const bright = rand() > 0.5;
    actx.fillStyle = bright ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    actx.fillRect(x, y, s, s);
    rctx.fillStyle = bright ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    rctx.fillRect(x, y, s + 1, s + 1);
    bctx.fillStyle = bright ? '#888888' : '#767676';
    bctx.fillRect(x, y, s, s);
  }

  actx.strokeStyle = 'rgba(99, 102, 241, 0.12)';
  actx.lineWidth = 1.5;
  bctx.strokeStyle = '#585858';
  bctx.lineWidth = 2;
  const step = sz / 8;
  for (let p = step; p < sz; p += step) {
    actx.beginPath();
    actx.moveTo(p, 0);
    actx.lineTo(p, sz);
    actx.stroke();
    actx.beginPath();
    actx.moveTo(0, p);
    actx.lineTo(sz, p);
    actx.stroke();

    bctx.beginPath();
    bctx.moveTo(p, 0);
    bctx.lineTo(p, sz);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, p);
    bctx.lineTo(sz, p);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCv);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughCv);
  const bumpMap = new THREE.CanvasTexture(bumpCv);
  [map, roughnessMap, bumpMap].forEach((t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
  });

  cachedStudioFloorSet = { map, roughnessMap, bumpMap };
  return cachedStudioFloorSet;
}

export function getProceduralBrushedMetalNormalTexture(): THREE.CanvasTexture {
  if (cachedBrushedMetalNormal) return cachedBrushedMetalNormal;
  const sz = 256;
  const cv = document.createElement('canvas');
  cv.width = sz;
  cv.height = sz;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(sz, sz);
  const d = img.data;
  let seed = 4049;
  for (let y = 0; y < sz; y++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const rowStreak = ((seed >>> 24) - 128) * 0.14;
    for (let x = 0; x < sz; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const micro = ((seed >>> 24) - 128) * 0.08;
      const idx = (y * sz + x) * 4;
      d[idx] = Math.max(96, Math.min(160, Math.round(128 + micro)));
      d[idx + 1] = Math.max(96, Math.min(160, Math.round(128 + rowStreak)));
      d[idx + 2] = 250;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 4;
  cachedBrushedMetalNormal = tex;
  return tex;
}

export function getStudioFloorGridTexture(): THREE.CanvasTexture {
  if (cachedGridCanvasTexture) return cachedGridCanvasTexture;
  cachedGridCanvasTexture = getProceduralStudioFloorSet().map;
  return cachedGridCanvasTexture;
}

function subdivideTriangles(geo: THREE.BufferGeometry, levels: number): THREE.BufferGeometry {
  let current = geo.index ? geo.toNonIndexed() : geo.clone();
  for (let lvl = 0; lvl < levels; lvl++) {
    const pos = current.attributes.position as THREE.BufferAttribute;
    const uv = current.attributes.uv as THREE.BufferAttribute | undefined;
    const triCount = Math.floor(pos.count / 3);
    if (triCount * 4 > 40000) break; // guard mobile GPU vertex budget
    const nextPos = new Float32Array(triCount * 12 * 3);
    const nextUv = uv ? new Float32Array(triCount * 12 * 2) : null;

    let pIdx = 0;
    let uIdx = 0;
    for (let t = 0; t < triCount; t++) {
      const i0 = t * 3;
      const i1 = t * 3 + 1;
      const i2 = t * 3 + 2;

      const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
      const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
      const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2);

      const abx = (ax + bx) * 0.5, aby = (ay + by) * 0.5, abz = (az + bz) * 0.5;
      const bcx = (bx + cx) * 0.5, bcy = (by + cy) * 0.5, bcz = (bz + cz) * 0.5;
      const cax = (cx + ax) * 0.5, cay = (cy + ay) * 0.5, caz = (cz + az) * 0.5;

      const pts = [
        ax, ay, az, abx, aby, abz, cax, cay, caz,
        abx, aby, abz, bx, by, bz, bcx, bcy, bcz,
        cax, cay, caz, bcx, bcy, bcz, cx, cy, cz,
        abx, aby, abz, bcx, bcy, bcz, cax, cay, caz,
      ];
      for (let k = 0; k < pts.length; k++) {
        nextPos[pIdx++] = pts[k];
      }

      if (uv && nextUv) {
        const ua = uv.getX(i0), va = uv.getY(i0);
        const ub = uv.getX(i1), vb = uv.getY(i1);
        const uc = uv.getX(i2), vc = uv.getY(i2);
        const uab = (ua + ub) * 0.5, vab = (va + vb) * 0.5;
        const ubc = (ub + uc) * 0.5, vbc = (vb + vc) * 0.5;
        const uca = (uc + ua) * 0.5, vca = (vc + va) * 0.5;
        const uvs = [
          ua, va, uab, vab, uca, vca,
          uab, vab, ub, vb, ubc, vbc,
          uca, vca, ubc, vbc, uc, vc,
          uab, vab, ubc, vbc, uca, vca,
        ];
        for (let k = 0; k < uvs.length; k++) {
          nextUv[uIdx++] = uvs[k];
        }
      }
    }

    const nextGeo = new THREE.BufferGeometry();
    nextGeo.setAttribute('position', new THREE.BufferAttribute(nextPos, 3));
    if (nextUv) {
      nextGeo.setAttribute('uv', new THREE.BufferAttribute(nextUv, 2));
    }
    current.dispose();
    current = nextGeo;
  }
  return current;
}

export function createBasePrimitiveGeometry(shape: PrismaPrimitiveShape): THREE.BufferGeometry {
  switch (shape) {
    case 'sphere':
      return new THREE.SphereGeometry(0.55, 32, 24);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 32, 4);
    case 'cone':
      return new THREE.ConeGeometry(0.55, 1, 32, 4);
    case 'torus':
      return new THREE.TorusGeometry(0.45, 0.16, 20, 48);
    case 'capsule':
      return new THREE.CapsuleGeometry(0.32, 0.45, 10, 24);
    case 'torusKnot':
      return new THREE.TorusKnotGeometry(0.38, 0.12, 96, 16);
    case 'plane': {
      const geo = new THREE.PlaneGeometry(2.5, 2.5, 8, 8);
      geo.rotateX(-Math.PI / 2);
      return geo;
    }
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(0.55, 2);
    case 'cube':
    default:
      return new THREE.BoxGeometry(1, 1, 1, 6, 6, 6);
  }
}

export function buildModifiedGeometry(
  shape: PrismaPrimitiveShape,
  modifiersInput?: Partial<PrismaModifiers>,
  sculptOffsets?: number[]
): THREE.BufferGeometry {
  const mods: PrismaModifiers = { ...DEFAULT_PRISMA_MODIFIERS, ...(modifiersInput || {}) };
  let geo = createBasePrimitiveGeometry(shape);

  if (mods.subdivisions > 0) {
    const sub = subdivideTriangles(geo, Math.min(2, mods.subdivisions));
    geo.dispose();
    geo = sub;
  }

  if (mods.smoothShading) {
    // Merge coincident seam vertices for true Blender Shade Smooth normals
    const smoothed = mergeVertices(geo, 1e-4);
    geo.dispose();
    geo = smoothed;
  } else if (geo.index) {
    const flat = geo.toNonIndexed();
    geo.dispose();
    geo = flat;
  }

  const twistDeg = Number(mods.twistDeg || 0);
  const taperAmount = Number(mods.taperAmount || 0);
  if (Math.abs(twistDeg) > 0.01 || Math.abs(taperAmount) > 0.005) {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 1; i < arr.length; i += 3) {
      if (arr[i] < minY) minY = arr[i];
      if (arr[i] > maxY) maxY = arr[i];
    }
    const spanY = Math.max(0.001, maxY - minY);
    const twistRad = THREE.MathUtils.degToRad(twistDeg);
    for (let i = 0; i < arr.length; i += 3) {
      const normY = (arr[i + 1] - minY) / spanY - 0.5;
      const taperScale = Math.max(0.15, 1 + normY * taperAmount);
      const sx = arr[i] * taperScale;
      const sz = arr[i + 2] * taperScale;
      if (Math.abs(twistRad) > 0.0001) {
        const ang = normY * twistRad;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        arr[i] = sx * c - sz * s;
        arr[i + 2] = sx * s + sz * c;
      } else {
        arr[i] = sx;
        arr[i + 2] = sz;
      }
    }
    pos.needsUpdate = true;
  }

  if (sculptOffsets && sculptOffsets.length > 0) {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const len = Math.min(pos.array.length, sculptOffsets.length);
    const arr = pos.array as Float32Array;
    for (let i = 0; i < len; i++) {
      arr[i] += sculptOffsets[i];
    }
    pos.needsUpdate = true;
  }

  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

export function buildMergedGeometryFromChildren(
  childEntries: Array<{ node: PrismaSceneNode; geometry: THREE.BufferGeometry }>
): THREE.BufferGeometry | null {
  if (childEntries.length === 0) return null;
  const prepared: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();

  for (const { node, geometry } of childEntries) {
    const clone = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    // Ensure compatible attributes (position + normal + uv)
    if (!clone.attributes.uv) {
      const count = clone.attributes.position.count;
      clone.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!clone.attributes.normal) {
      clone.computeVertexNormals();
    }
    pos.set(node.position[0], node.position[1], node.position[2]);
    euler.set(
      THREE.MathUtils.degToRad(node.rotation[0]),
      THREE.MathUtils.degToRad(node.rotation[1]),
      THREE.MathUtils.degToRad(node.rotation[2])
    );
    quat.setFromEuler(euler);
    scale.set(
      Math.max(0.05, node.scale[0]),
      Math.max(0.05, node.scale[1]),
      Math.max(0.05, node.scale[2])
    );
    mat4.compose(pos, quat, scale);
    clone.applyMatrix4(mat4);
    prepared.push(clone);
  }

  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return null;
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export interface ParticleSystemHandle {
  points: THREE.Points;
  velocities: Float32Array;
  ages: Float32Array;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
}

const MAX_PARTICLES = 180;

export function createParticleSystemHandle(config: PrismaParticleConfig): ParticleSystemHandle {
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  const velocities = new Float32Array(MAX_PARTICLES * 3);
  const ages = new Float32Array(MAX_PARTICLES);

  const baseColor = new THREE.Color(config.color || '#F97316');
  for (let i = 0; i < MAX_PARTICLES; i++) {
    ages[i] = Math.random();
    resetSingleParticle(i, positions, velocities, colors, config, baseColor);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: config.effect === 'smoke' ? 0.34 : config.effect === 'rain' ? 0.12 : 0.18,
    vertexColors: true,
    transparent: true,
    opacity: config.effect === 'smoke' ? 0.45 : 0.88,
    depthWrite: false,
    blending:
      config.effect === 'fire' || config.effect === 'sparks'
        ? THREE.AdditiveBlending
        : THREE.NormalBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, velocities, ages, geometry, material };
}

function resetSingleParticle(
  i: number,
  positions: Float32Array,
  velocities: Float32Array,
  colors: Float32Array,
  config: PrismaParticleConfig,
  baseColor: THREE.Color
) {
  const ix = i * 3;
  const spread = config.effect === 'rain' || config.effect === 'snow' ? 3.5 : 0.35;
  positions[ix] = (Math.random() - 0.5) * spread;
  positions[ix + 1] = (Math.random() - 0.5) * 0.25;
  positions[ix + 2] = (Math.random() - 0.5) * spread;

  if (config.effect === 'fire') {
    velocities[ix] = (Math.random() - 0.5) * 0.6;
    velocities[ix + 1] = 1.4 + Math.random() * 1.4;
    velocities[ix + 2] = (Math.random() - 0.5) * 0.6;
  } else if (config.effect === 'smoke') {
    velocities[ix] = (Math.random() - 0.5) * 0.55;
    velocities[ix + 1] = 0.8 + Math.random() * 0.9;
    velocities[ix + 2] = (Math.random() - 0.5) * 0.55;
  } else if (config.effect === 'rain') {
    velocities[ix] = -0.25;
    velocities[ix + 1] = -4.6 - Math.random() * 2.0;
    velocities[ix + 2] = 0;
  } else if (config.effect === 'snow') {
    velocities[ix] = (Math.random() - 0.5) * 0.6;
    velocities[ix + 1] = -0.8 - Math.random() * 0.7;
    velocities[ix + 2] = (Math.random() - 0.5) * 0.6;
  } else if (config.effect === 'confetti') {
    velocities[ix] = (Math.random() - 0.5) * 1.8;
    velocities[ix + 1] = -1.2 - Math.random() * 0.8;
    velocities[ix + 2] = (Math.random() - 0.5) * 1.8;
  } else {
    // sparks
    velocities[ix] = (Math.random() - 0.5) * 3.4;
    velocities[ix + 1] = 1.5 + Math.random() * 2.6;
    velocities[ix + 2] = (Math.random() - 0.5) * 3.4;
  }

  if (config.effect === 'confetti') {
    const c = new THREE.Color().setHSL(Math.random(), 0.9, 0.6);
    colors[ix] = c.r;
    colors[ix + 1] = c.g;
    colors[ix + 2] = c.b;
  } else {
    colors[ix] = baseColor.r;
    colors[ix + 1] = baseColor.g;
    colors[ix + 2] = baseColor.b;
  }
}

export function updateParticleSystemHandle(
  handle: ParticleSystemHandle,
  config: PrismaParticleConfig,
  dt: number
): void {
  const posAttr = handle.geometry.attributes.position as THREE.BufferAttribute;
  const colAttr = handle.geometry.attributes.color as THREE.BufferAttribute;
  const positions = posAttr.array as Float32Array;
  const colors = colAttr.array as Float32Array;
  const activeCount = Math.min(MAX_PARTICLES, Math.max(15, Math.round(config.rate * 1.5)));
  handle.geometry.setDrawRange(0, activeCount);

  const baseColor = new THREE.Color(config.color || '#F97316');
  const lifeSpeed = config.effect === 'sparks' ? 1.5 : config.effect === 'rain' ? 1.1 : 0.75;

  for (let i = 0; i < activeCount; i++) {
    const ix = i * 3;
    handle.ages[i] += dt * lifeSpeed;
    if (handle.ages[i] >= 1) {
      handle.ages[i] = 0;
      resetSingleParticle(i, positions, handle.velocities, colors, config, baseColor);
    } else {
      if (config.effect === 'sparks') {
        handle.velocities[ix + 1] -= 4.5 * dt;
      }
      positions[ix] += handle.velocities[ix] * dt;
      positions[ix + 1] += handle.velocities[ix + 1] * dt;
      positions[ix + 2] += handle.velocities[ix + 2] * dt;
    }
  }
  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;
}

export function createStarfieldPoints(): THREE.Points {
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 26 + Math.random() * 28;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 1;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: '#E0F2FE',
    size: 0.16,
    transparent: true,
    opacity: 0.85,
  });
  return new THREE.Points(geo, mat);
}
