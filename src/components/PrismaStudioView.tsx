import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  Box,
  Check,
  Code2,
  Copy,
  Download,
  Film,
  GitBranch,
  Layers,
  Move,
  Pause,
  Play,
  Plus,
  RotateCw,
  Scale,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { PublishGithubModal } from './PublishGithubModal';
import {
  PRISMA_PRESETS,
  PRISMA_SHAPE_CATALOG,
  PRISMA_TIMELINE_DURATION,
  createPrismaNode,
  generateBlenderPythonFromScene,
  getPrismaPresetNodes,
  interpolatePrismaTransform,
  removePrismaKeyframe,
  upsertPrismaKeyframe,
  type PrismaLightingMood,
  type PrismaPresetId,
  type PrismaPrimitiveShape,
  type PrismaSceneNode,
} from '../utils/prismaStudioLogic';

type GizmoMode = 'translate' | 'rotate' | 'scale';

function buildGeometryForShape(shape: PrismaPrimitiveShape): THREE.BufferGeometry {
  switch (shape) {
    case 'sphere':
      return new THREE.SphereGeometry(0.5, 28, 18);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, 28);
    case 'torus':
      return new THREE.TorusGeometry(0.5, 0.16, 18, 36);
    case 'capsule':
      return new THREE.CapsuleGeometry(0.32, 0.45, 10, 20);
    case 'torusKnot':
      return new THREE.TorusKnotGeometry(0.38, 0.12, 72, 16);
    case 'plane':
      return new THREE.BoxGeometry(2.2, 0.06, 2.2);
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(0.52, 1);
    case 'cube':
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

function createMaterialForNode(node: PrismaSceneNode): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(node.color),
    metalness: node.metalness,
    roughness: node.roughness,
    clearcoat: node.clearcoat,
    clearcoatRoughness: Math.max(0.08, node.roughness * 0.4),
    emissive: new THREE.Color(node.emissive),
    emissiveIntensity: node.emissiveIntensity,
  });
}

function buildStandalonePrismaWebHtml(
  nodes: PrismaSceneNode[],
  title: string,
  lightingMood: PrismaLightingMood
): string {
  const safeNodesJson = JSON.stringify(nodes).replace(/</g, '\\u003c');
  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — NEXORA 3D</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { overflow: hidden; background: #0f172a; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
    canvas { display: block; width: 100vw; height: 100vh; }
    .hud { position: fixed; left: 16px; top: 16px; background: rgba(15, 23, 42, 0.88); border: 1px solid rgba(148, 163, 184, 0.25); padding: 10px 14px; border-radius: 12px; }
    .hud h1 { font-size: 14px; font-weight: 700; }
    .hud p { font-size: 12px; color: #94a3b8; margin-top: 2px; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div class="hud">
    <h1>${safeTitle}</h1>
    <p>Drag to orbit · Scroll to zoom · Built in NEXORA Prisma / Blender 3D Studio</p>
  </div>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const NODES = ${safeNodesJson};
    const MOOD = ${JSON.stringify(lightingMood)};
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = MOOD === 'daylight' ? 0xdbeafe : MOOD === 'sunset' ? 0x2e1f27 : MOOD === 'neon' ? 0x090d16 : 0x171c26;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 16, 46);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(5.5, 4.0, 6.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1.1, 0);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.8));
    const key = new THREE.DirectionalLight(MOOD === 'sunset' ? 0xfdba74 : 0xfff7ed, 2.2);
    key.position.set(6, 9, 5);
    scene.add(key);

    const grid = new THREE.GridHelper(24, 24, 0x475569, 0x334155);
    scene.add(grid);

    const meshEntries = [];
    for (const n of NODES) {
      let geo;
      if (n.shape === 'sphere') geo = new THREE.SphereGeometry(0.5, 28, 18);
      else if (n.shape === 'cylinder') geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
      else if (n.shape === 'cone') geo = new THREE.ConeGeometry(0.5, 1, 28);
      else if (n.shape === 'torus') geo = new THREE.TorusGeometry(0.5, 0.16, 18, 36);
      else if (n.shape === 'capsule') geo = new THREE.CapsuleGeometry(0.32, 0.45, 10, 20);
      else if (n.shape === 'torusKnot') geo = new THREE.TorusKnotGeometry(0.38, 0.12, 72, 16);
      else if (n.shape === 'icosahedron') geo = new THREE.IcosahedronGeometry(0.52, 1);
      else geo = new THREE.BoxGeometry(1, 1, 1);

      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(n.color),
        metalness: n.metalness,
        roughness: n.roughness,
        clearcoat: n.clearcoat,
        emissive: new THREE.Color(n.emissive || '#000000'),
        emissiveIntensity: n.emissiveIntensity || 0
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...n.position);
      mesh.rotation.set(THREE.MathUtils.degToRad(n.rotation[0]), THREE.MathUtils.degToRad(n.rotation[1]), THREE.MathUtils.degToRad(n.rotation[2]));
      mesh.scale.set(...n.scale);
      scene.add(mesh);
      meshEntries.push({ node: n, mesh });
    }

    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime() % ${PRISMA_TIMELINE_DURATION};
      for (const entry of meshEntries) {
        const kfs = entry.node.keyframes || [];
        if (kfs.length >= 2) {
          let a = kfs[0], b = kfs[kfs.length - 1];
          for (let i = 0; i < kfs.length - 1; i++) {
            if (t >= kfs[i].time && t <= kfs[i + 1].time) { a = kfs[i]; b = kfs[i + 1]; break; }
          }
          const span = Math.max(0.001, b.time - a.time);
          const u = Math.max(0, Math.min(1, (t - a.time) / span));
          const s = u * u * (3 - 2 * u);
          entry.mesh.position.set(
            a.position[0] + (b.position[0] - a.position[0]) * s,
            a.position[1] + (b.position[1] - a.position[1]) * s,
            a.position[2] + (b.position[2] - a.position[2]) * s
          );
          entry.mesh.rotation.set(
            THREE.MathUtils.degToRad(a.rotation[0] + (b.rotation[0] - a.rotation[0]) * s),
            THREE.MathUtils.degToRad(a.rotation[1] + (b.rotation[1] - a.rotation[1]) * s),
            THREE.MathUtils.degToRad(a.rotation[2] + (b.rotation[2] - a.rotation[2]) * s)
          );
        }
      }
      controls.update();
      renderer.render(scene, camera);
    }
    animate();
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  </script>
</body>
</html>`;
}

export const PrismaStudioView: React.FC = () => {
  const [sceneTitle, setSceneTitle] = useState('GT Sport Car');
  const [activePreset, setActivePreset] = useState<PrismaPresetId>('sport_racer');
  const [nodes, setNodes] = useState<PrismaSceneNode[]>(() => getPrismaPresetNodes('sport_racer'));
  const [selectedId, setSelectedId] = useState<string>('car_body');
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate');
  const [lightingMood, setLightingMood] = useState<PrismaLightingMood>('studio');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showPythonModal, setShowPythonModal] = useState<boolean>(false);
  const [copiedPy, setCopiedPy] = useState<boolean>(false);
  const [publishOpen, setPublishOpen] = useState<boolean>(false);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef(nodes);
  const selectedIdRef = useRef(selectedId);
  const gizmoModeRef = useRef(gizmoMode);
  const lightingMoodRef = useRef(lightingMood);
  const currentTimeRef = useRef(currentTime);
  const isPlayingRef = useRef(isPlaying);

  nodesRef.current = nodes;
  selectedIdRef.current = selectedId;
  gizmoModeRef.current = gizmoMode;
  lightingMoodRef.current = lightingMood;
  currentTimeRef.current = currentTime;
  isPlayingRef.current = isPlaying;

  // Imperative scene callbacks/refs shared with single-mount WebGL effect
  const sceneHooksRef = useRef<{
    syncScene: () => void;
    applyMood: () => void;
    updateSelectionGizmo: () => void;
    applyTimelinePose: (t: number) => void;
    exportGlb: () => void;
    renderNow: () => void;
  } | null>(null);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || nodes[0] || null,
    [nodes, selectedId]
  );

  const blenderPythonCode = useMemo(
    () => generateBlenderPythonFromScene(nodes, sceneTitle, lightingMood),
    [nodes, sceneTitle, lightingMood]
  );

  // Sync WebGL viewport once on mount (Three.js skill single-mount pattern + software WebGL path)
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnvTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = roomEnvTexture;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    camera.position.set(5.4, 3.8, 6.2);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.target.set(0, 1.0, 0);
    orbit.maxPolarAngle = Math.PI * 0.49;
    orbit.minDistance = 2.0;
    orbit.maxDistance = 30;

    // 3-point lighting with warm/cool contrast
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(6, 10, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-6, 5, -6);
    scene.add(rimLight);

    // Studio floor & anti-Z-fight grid
    const floorGeo = new THREE.CircleGeometry(18, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1e2433,
      roughness: 0.86,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = !isSoftwareGl;
    floorMesh.userData.isStudioFloor = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(22, 22, 0x475569, 0x2b3446);
    gridHelper.position.y = 0.008;
    scene.add(gridHelper);

    // Sculpted editable group
    const modelGroup = new THREE.Group();
    modelGroup.name = 'NEXORA_SceneRoot';
    scene.add(modelGroup);

    const meshMap = new Map<string, { mesh: THREE.Mesh; shape: PrismaPrimitiveShape }>();

    // TransformControls gizmo (Three.js r169+ uses getHelper())
    const transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.setSize(0.8);
    scene.add(transformControls.getHelper());

    let disposed = false;
    let rafId = 0;
    let frameTimerId: number | null = null;
    let renderPending = false;
    let isDraggingGizmo = false;

    const renderFrame = () => {
      renderPending = false;
      if (disposed) return;
      orbit.update();
      renderer.render(scene, camera);
    };

    const scheduleRender = () => {
      if (disposed || renderPending || isPlayingRef.current) return;
      renderPending = true;
      rafId = requestAnimationFrame(renderFrame);
    };

    const applyMood = () => {
      const mood = lightingMoodRef.current;
      const palette: Record<
        PrismaLightingMood,
        { bg: number; floor: number; key: number; keyInt: number; rim: number; hemiSky: number }
      > = {
        studio: { bg: 0x171c26, floor: 0x1d2331, key: 0xfff5eb, keyInt: 2.2, rim: 0x38bdf8, hemiSky: 0xdbeafe },
        daylight: { bg: 0xdbeafe, floor: 0xcbd5e1, key: 0xfffbeb, keyInt: 2.5, rim: 0x93c5fd, hemiSky: 0xeff6ff },
        sunset: { bg: 0x2b1d26, floor: 0x251a24, key: 0xfdba74, keyInt: 2.4, rim: 0xf472b6, hemiSky: 0xfde68a },
        neon: { bg: 0x090d16, floor: 0x0f1624, key: 0x22d3ee, keyInt: 1.9, rim: 0xec4899, hemiSky: 0x818cf8 },
      };
      const cfg = palette[mood];
      scene.background = new THREE.Color(cfg.bg);
      scene.fog = new THREE.Fog(cfg.bg, 15, 42);
      floorMat.color.setHex(cfg.floor);
      keyLight.color.setHex(cfg.key);
      keyLight.intensity = cfg.keyInt;
      rimLight.color.setHex(cfg.rim);
      hemiLight.color.setHex(cfg.hemiSky);
      scheduleRender();
    };

    const updateSelectionGizmo = () => {
      const targetEntry = meshMap.get(selectedIdRef.current);
      if (targetEntry && !isPlayingRef.current) {
        transformControls.setMode(gizmoModeRef.current);
        transformControls.attach(targetEntry.mesh);
        transformControls.getHelper().visible = true;
      } else {
        transformControls.detach();
        transformControls.getHelper().visible = false;
      }
      scheduleRender();
    };

    const syncScene = () => {
      const currentNodes = nodesRef.current;
      const activeIds = new Set(currentNodes.map((n) => n.id));

      for (const [id, entry] of meshMap.entries()) {
        if (!activeIds.has(id)) {
          if (transformControls.object === entry.mesh) {
            transformControls.detach();
          }
          modelGroup.remove(entry.mesh);
          entry.mesh.geometry.dispose();
          (entry.mesh.material as THREE.Material).dispose();
          meshMap.delete(id);
        }
      }

      for (const node of currentNodes) {
        let entry = meshMap.get(node.id);
        if (!entry || entry.shape !== node.shape) {
          if (entry) {
            if (transformControls.object === entry.mesh) {
              transformControls.detach();
            }
            modelGroup.remove(entry.mesh);
            entry.mesh.geometry.dispose();
            (entry.mesh.material as THREE.Material).dispose();
          }
          const geo = buildGeometryForShape(node.shape);
          const mat = createMaterialForNode(node);
          const mesh = new THREE.Mesh(geo, mat);
          mesh.castShadow = !isSoftwareGl;
          mesh.receiveShadow = !isSoftwareGl;
          mesh.userData.nodeId = node.id;
          modelGroup.add(mesh);
          entry = { mesh, shape: node.shape };
          meshMap.set(node.id, entry);
        }

        const { mesh } = entry;
        mesh.name = node.name;
        if (!isDraggingGizmo) {
          const pose =
            node.keyframes.length >= 2 && (isPlayingRef.current || currentTimeRef.current > 0.001)
              ? interpolatePrismaTransform(node, currentTimeRef.current)
              : { position: node.position, rotation: node.rotation, scale: node.scale };
          mesh.position.set(pose.position[0], pose.position[1], pose.position[2]);
          mesh.rotation.set(
            THREE.MathUtils.degToRad(pose.rotation[0]),
            THREE.MathUtils.degToRad(pose.rotation[1]),
            THREE.MathUtils.degToRad(pose.rotation[2])
          );
          mesh.scale.set(pose.scale[0], pose.scale[1], pose.scale[2]);
        }

        const mat = mesh.material as THREE.MeshPhysicalMaterial;
        mat.color.set(node.color);
        mat.metalness = node.metalness;
        mat.roughness = node.roughness;
        mat.clearcoat = node.clearcoat;
        mat.emissive.set(node.emissive);
        mat.emissiveIntensity = node.emissiveIntensity;
      }

      updateSelectionGizmo();
    };

    const applyTimelinePose = (t: number) => {
      for (const node of nodesRef.current) {
        const entry = meshMap.get(node.id);
        if (!entry) continue;
        const pose = node.keyframes.length >= 2 ? interpolatePrismaTransform(node, t) : node;
        entry.mesh.position.set(pose.position[0], pose.position[1], pose.position[2]);
        entry.mesh.rotation.set(
          THREE.MathUtils.degToRad(pose.rotation[0]),
          THREE.MathUtils.degToRad(pose.rotation[1]),
          THREE.MathUtils.degToRad(pose.rotation[2])
        );
        entry.mesh.scale.set(pose.scale[0], pose.scale[1], pose.scale[2]);
      }
      scheduleRender();
    };

    const exportGlb = () => {
      const exporter = new GLTFExporter();
      exporter.parse(
        modelGroup,
        (result) => {
          const blob =
            result instanceof ArrayBuffer
              ? new Blob([result], { type: 'model/gltf-binary' })
              : new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' });
          const ext = result instanceof ArrayBuffer ? 'glb' : 'gltf';
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${sceneTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'nexora_model'}.${ext}`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          setStatusMessage(`Exported .${ext.toUpperCase()} 3D model cleanly.`);
        },
        () => {
          setStatusMessage('Unable to export GLB for this scene.');
        },
        { binary: true }
      );
    };

    sceneHooksRef.current = {
      syncScene,
      applyMood,
      updateSelectionGizmo,
      applyTimelinePose,
      exportGlb,
      renderNow: scheduleRender,
    };

    // Gizmo interaction listeners
    const onDraggingChanged = (event: { value: unknown }) => {
      const dragging = Boolean(event.value);
      isDraggingGizmo = dragging;
      orbit.enabled = !dragging;
      scheduleRender();
    };

    const onObjectChange = () => {
      const attached = transformControls.object;
      if (!attached) return;
      const nodeId = attached.userData.nodeId as string | undefined;
      if (!nodeId) return;
      const round2 = (n: number) => Math.round(n * 100) / 100;
      const nextPos: [number, number, number] = [
        round2(attached.position.x),
        round2(attached.position.y),
        round2(attached.position.z),
      ];
      const nextRot: [number, number, number] = [
        round2(THREE.MathUtils.radToDeg(attached.rotation.x)),
        round2(THREE.MathUtils.radToDeg(attached.rotation.y)),
        round2(THREE.MathUtils.radToDeg(attached.rotation.z)),
      ];
      const nextScale: [number, number, number] = [
        Math.max(0.05, round2(attached.scale.x)),
        Math.max(0.05, round2(attached.scale.y)),
        Math.max(0.05, round2(attached.scale.z)),
      ];
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, position: nextPos, rotation: nextRot, scale: nextScale }
            : n
        )
      );
      scheduleRender();
    };

    transformControls.addEventListener('dragging-changed', onDraggingChanged as never);
    transformControls.addEventListener('objectChange', onObjectChange);
    orbit.addEventListener('change', scheduleRender);

    // Click / tap selection via raycaster
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };
    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos.x = ev.clientX;
      pointerDownPos.y = ev.clientY;
    };
    const onPointerUp = (ev: PointerEvent) => {
      if (isDraggingGizmo) return;
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const selectableMeshes = Array.from(meshMap.values()).map((e) => e.mesh);
      const hits = raycaster.intersectObjects(selectableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string | undefined;
        if (hitId) setSelectedId(hitId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Initial scene hydration + render
    applyMood();
    syncScene();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    renderer.render(scene, camera);

    // Animation loop (active while isPlaying, software-WebGL aware)
    let lastStamp = performance.now();
    let hudSyncAccum = 0;
    const afterDraw = (fn: FrameRequestCallback) => {
      if (isSoftwareGl) {
        frameTimerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(fn);
        }, 40);
      } else {
        rafId = requestAnimationFrame(fn);
      }
    };

    const tickPlayback = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.1, (now - lastStamp) / 1000);
      lastStamp = now;

      if (isPlayingRef.current) {
        const nextT = (currentTimeRef.current + dt) % PRISMA_TIMELINE_DURATION;
        currentTimeRef.current = nextT;
        for (const node of nodesRef.current) {
          const entry = meshMap.get(node.id);
          if (!entry || node.keyframes.length < 2) continue;
          const pose = interpolatePrismaTransform(node, nextT);
          entry.mesh.position.set(pose.position[0], pose.position[1], pose.position[2]);
          entry.mesh.rotation.set(
            THREE.MathUtils.degToRad(pose.rotation[0]),
            THREE.MathUtils.degToRad(pose.rotation[1]),
            THREE.MathUtils.degToRad(pose.rotation[2])
          );
          entry.mesh.scale.set(pose.scale[0], pose.scale[1], pose.scale[2]);
        }
        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.1) {
          hudSyncAccum = 0;
          setCurrentTime(Math.round(nextT * 100) / 100);
        }
        orbit.update();
        renderer.render(scene, camera);
        afterDraw(tickPlayback);
      } else {
        frameTimerId = window.setTimeout(() => {
          lastStamp = performance.now();
          if (!disposed) rafId = requestAnimationFrame(tickPlayback);
        }, 120);
      }
    };
    rafId = requestAnimationFrame(tickPlayback);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      scheduleRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (frameTimerId !== null) clearTimeout(frameTimerId);
      resizeObserver.disconnect();
      transformControls.removeEventListener('dragging-changed', onDraggingChanged as never);
      transformControls.removeEventListener('objectChange', onObjectChange);
      orbit.removeEventListener('change', scheduleRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      transformControls.dispose();
      orbit.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      for (const entry of meshMap.values()) {
        entry.mesh.geometry.dispose();
        (entry.mesh.material as THREE.Material).dispose();
      }
      roomEnvTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      sceneHooksRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneHooksRef.current?.syncScene();
  }, [nodes]);

  useEffect(() => {
    sceneHooksRef.current?.updateSelectionGizmo();
  }, [selectedId, gizmoMode, isPlaying]);

  useEffect(() => {
    sceneHooksRef.current?.applyMood();
  }, [lightingMood]);

  useEffect(() => {
    if (!isPlaying) {
      sceneHooksRef.current?.applyTimelinePose(currentTime);
    }
  }, [currentTime, isPlaying]);

  const handleLoadPreset = (presetId: PrismaPresetId) => {
    const meta = PRISMA_PRESETS.find((p) => p.id === presetId);
    const nextNodes = getPrismaPresetNodes(presetId);
    setActivePreset(presetId);
    setSceneTitle(meta?.label || '3D Assembly');
    setNodes(nextNodes);
    setSelectedId(nextNodes[0]?.id || '');
    setCurrentTime(0);
    setIsPlaying(false);
    setStatusMessage(`Loaded ${meta?.label || 'preset'} assembly.`);
  };

  const handleAddPrimitive = (shape: PrismaPrimitiveShape) => {
    const node = createPrismaNode(shape, nodes.length + 1, {
      position: [
        Math.round(((nodes.length % 5) - 2) * 0.45 * 100) / 100,
        shape === 'plane' ? 0.04 : 0.75,
        Math.round((Math.floor(nodes.length / 5) % 3) * 0.45 * 100) / 100,
      ],
    });
    setNodes((prev) => [...prev, node]);
    setSelectedId(node.id);
    setStatusMessage(`Added ${node.name} to scene.`);
  };

  const handleDuplicateSelected = () => {
    if (!selectedNode) return;
    const copy: PrismaSceneNode = {
      ...selectedNode,
      id: `node_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${selectedNode.name}_Copy`,
      position: [
        Math.round((selectedNode.position[0] + 0.6) * 100) / 100,
        selectedNode.position[1],
        selectedNode.position[2],
      ],
      rotation: [...selectedNode.rotation],
      scale: [...selectedNode.scale],
      keyframes: selectedNode.keyframes.map((k) => ({ ...k })),
    };
    setNodes((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedNode || nodes.length <= 1) {
      setStatusMessage('Keep at least one 3D mesh inside the studio.');
      return;
    }
    setNodes((prev) => {
      const remaining = prev.filter((n) => n.id !== selectedNode.id);
      if (remaining[0]) setSelectedId(remaining[0].id);
      return remaining;
    });
  };

  const updateSelectedNode = (patch: Partial<PrismaSceneNode>) => {
    if (!selectedNode) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNode.id ? { ...n, ...patch } : n))
    );
  };

  const handleAddKeyframe = () => {
    if (!selectedNode) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNode.id ? upsertPrismaKeyframe(n, currentTime) : n))
    );
    setStatusMessage(`Saved keyframe for ${selectedNode.name} at ${currentTime.toFixed(1)}s.`);
  };

  const handleRemoveKeyframeAtTime = (t: number) => {
    if (!selectedNode) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNode.id ? removePrismaKeyframe(n, t) : n))
    );
  };

  const handleDownloadBlenderPy = () => {
    const blob = new Blob([blenderPythonCode], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sceneTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'nexora_scene'}_blender.py`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Downloaded Blender Python (.py) script.');
  };

  const handleCopyPython = async () => {
    await navigator.clipboard.writeText(blenderPythonCode);
    setCopiedPy(true);
    setTimeout(() => setCopiedPy(false), 1800);
  };

  const publishHtml = useMemo(
    () => buildStandalonePrismaWebHtml(nodes, sceneTitle, lightingMood),
    [nodes, sceneTitle, lightingMood]
  );

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-slate-50 dark:bg-[#090D16]">
      {/* Studio Header Bar */}
      <div className="border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-[#0D1321] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <Box className="h-5 w-5 text-indigo-600 dark:text-cyan-400" />
              <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Prisma / Blender 3D Studio
              </h1>
            </div>
            <label htmlFor="prisma-scene-name" className="sr-only">
              Scene Name
            </label>
            <input
              id="prisma-scene-name"
              type="text"
              value={sceneTitle}
              onChange={(e) => setSceneTitle(e.target.value)}
              className="w-40 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => sceneHooksRef.current?.exportGlb()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export .GLB
            </button>
            <button
              type="button"
              onClick={() => setShowPythonModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Code2 className="h-3.5 w-3.5" />
              Blender .py
            </button>
            <button
              type="button"
              onClick={() => setPublishOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
            >
              <GitBranch className="h-3.5 w-3.5" />
              Publish 3D Web
            </button>
          </div>
        </div>

        {/* Modeling Add Strip & Gizmo Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mr-1">
              Add Mesh:
            </span>
            {PRISMA_SHAPE_CATALOG.map((item) => (
              <button
                key={item.shape}
                type="button"
                onClick={() => handleAddPrimitive(item.shape)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-cyan-400 dark:hover:text-cyan-300"
              >
                <Plus className="h-3 w-3" />
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Transform Gizmo Mode */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-900">
              {(
                [
                  { id: 'translate', label: 'Move', Icon: Move },
                  { id: 'rotate', label: 'Rotate', Icon: RotateCw },
                  { id: 'scale', label: 'Scale', Icon: Scale },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGizmoMode(id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                    gizmoMode === id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Lighting Mood Selector */}
            <div className="flex items-center gap-1.5">
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <label htmlFor="prisma-lighting" className="sr-only">
                Studio Lighting
              </label>
              <select
                id="prisma-lighting"
                value={lightingMood}
                onChange={(e) => setLightingMood(e.target.value as PrismaLightingMood)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="studio">Studio Dark</option>
                <option value="daylight">Soft Daylight</option>
                <option value="sunset">Golden Sunset</option>
                <option value="neon">Neon Rim</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Main 3D Workspace Grid: Outliner | Unobstructed 3D Viewport + Timeline | Inspector */}
      <div className="grid flex-1 grid-cols-1 gap-3 p-3 sm:p-4 lg:grid-cols-12 lg:overflow-hidden">
        {/* Center Viewport & Timeline First on Mobile, Middle 6 Cols on Desktop */}
        <div className="order-1 flex flex-col gap-3 lg:order-2 lg:col-span-6 lg:min-h-0">
          <div className="relative h-[340px] sm:h-[420px] lg:flex-1 lg:min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-[#171c26] shadow-sm dark:border-slate-800">
            <div
              ref={canvasMountRef}
              data-testid="prisma-3d-canvas"
              className="h-full w-full"
            />
            {statusMessage && (
              <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-cyan-300 border border-slate-700">
                {statusMessage}
              </div>
            )}
          </div>

          {/* Animation Timeline */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0D1321]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pause Timeline' : 'Play Timeline'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {currentTime.toFixed(1)}s / {PRISMA_TIMELINE_DURATION}.0s
                </span>
              </div>

              <button
                type="button"
                disabled={!selectedNode}
                onClick={handleAddKeyframe}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-50 dark:text-cyan-300"
              >
                <Film className="h-3.5 w-3.5" />
                <span>+ Keyframe ({selectedNode?.name || 'None'})</span>
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-3">
              <label htmlFor="prisma-timeline-scrubber" className="sr-only">
                Timeline Scrubber
              </label>
              <input
                id="prisma-timeline-scrubber"
                type="range"
                min={0}
                max={PRISMA_TIMELINE_DURATION}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentTime(Number(e.target.value));
                }}
                className="w-full accent-indigo-600"
              />
            </div>

            {selectedNode && selectedNode.keyframes.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Keyframes:
                </span>
                {selectedNode.keyframes.map((kf) => (
                  <button
                    key={kf.time}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentTime(kf.time);
                    }}
                    title="Jump to keyframe"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span>{kf.time.toFixed(1)}s</span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveKeyframeAtTime(kf.time);
                      }}
                      className="text-slate-400 hover:text-red-500 ml-0.5 cursor-pointer"
                    >
                      ×
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Left Panel: Presets & Scene Outliner */}
        <div className="order-2 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0D1321] lg:order-1 lg:col-span-3 lg:overflow-y-auto">
          <div>
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              <span>3D Starter Scenes</span>
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {PRISMA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleLoadPreset(preset.id)}
                  className={`rounded-xl border p-2 text-left transition-colors ${
                    activePreset === preset.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{preset.label}</p>
                  <p className="text-[10px] opacity-75 line-clamp-1">{preset.description}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <Layers className="h-3.5 w-3.5 text-cyan-500" />
                <span>Outliner ({nodes.length})</span>
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  aria-label="Duplicate selected mesh"
                  title="Duplicate selected mesh"
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  aria-label="Delete selected mesh"
                  title="Delete selected mesh"
                  className="rounded-md p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <ul className="mt-2 space-y-1">
              {nodes.map((node) => {
                const active = node.id === selectedId;
                return (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{node.name}</span>
                      <span
                        className={`text-[10px] uppercase ${
                          active ? 'text-indigo-100' : 'text-slate-400'
                        }`}
                      >
                        {node.shape}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Right Panel: Transform & PBR Material Inspector */}
        <div className="order-3 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0D1321] lg:order-3 lg:col-span-3 lg:overflow-y-auto">
          {selectedNode ? (
            <>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Object Properties
                </h2>
                <label htmlFor="prisma-obj-name" className="mt-2 block text-[11px] font-medium text-slate-500">
                  Name
                </label>
                <input
                  id="prisma-obj-name"
                  type="text"
                  value={selectedNode.name}
                  onChange={(e) => updateSelectedNode({ name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              {/* Numeric Position / Rotation / Scale */}
              {(
                [
                  { key: 'position', label: 'Position (m)', step: 0.1 },
                  { key: 'rotation', label: 'Rotation (°)', step: 5 },
                  { key: 'scale', label: 'Scale', step: 0.1 },
                ] as const
              ).map(({ key, label, step }) => (
                <div key={key} className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {label}
                  </p>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                      <div key={axis}>
                        <label
                          htmlFor={`prisma-${key}-${axis}`}
                          className="block text-[10px] font-semibold text-slate-400"
                        >
                          {axis}
                        </label>
                        <input
                          id={`prisma-${key}-${axis}`}
                          type="number"
                          step={step}
                          value={selectedNode[key][idx]}
                          onChange={(e) => {
                            const num = Number(e.target.value);
                            if (!Number.isFinite(num)) return;
                            const nextVec = [...selectedNode[key]] as [number, number, number];
                            nextVec[idx] = key === 'scale' ? Math.max(0.05, num) : num;
                            updateSelectedNode({ [key]: nextVec });
                          }}
                          className="w-full rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-xs font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* PBR Material Shader Controls */}
              <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800 space-y-2.5">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  PBR Material (Principled BSDF)
                </p>

                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="prisma-mat-color" className="text-xs text-slate-600 dark:text-slate-300">
                    Base Color
                  </label>
                  <input
                    id="prisma-mat-color"
                    type="color"
                    value={selectedNode.color}
                    onChange={(e) => updateSelectedNode({ color: e.target.value })}
                    className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <label htmlFor="prisma-mat-metal">Metallic</label>
                    <span className="font-mono">{selectedNode.metalness.toFixed(2)}</span>
                  </div>
                  <input
                    id="prisma-mat-metal"
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={selectedNode.metalness}
                    onChange={(e) => updateSelectedNode({ metalness: Number(e.target.value) })}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <label htmlFor="prisma-mat-rough">Roughness</label>
                    <span className="font-mono">{selectedNode.roughness.toFixed(2)}</span>
                  </div>
                  <input
                    id="prisma-mat-rough"
                    type="range"
                    min={0.04}
                    max={1}
                    step={0.02}
                    value={selectedNode.roughness}
                    onChange={(e) => updateSelectedNode({ roughness: Number(e.target.value) })}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <label htmlFor="prisma-mat-coat">Clearcoat</label>
                    <span className="font-mono">{selectedNode.clearcoat.toFixed(2)}</span>
                  </div>
                  <input
                    id="prisma-mat-coat"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={selectedNode.clearcoat}
                    onChange={(e) => updateSelectedNode({ clearcoat: Number(e.target.value) })}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <label htmlFor="prisma-mat-emissive" className="text-xs text-slate-600 dark:text-slate-300">
                    Emission Glow
                  </label>
                  <input
                    id="prisma-mat-emissive"
                    type="color"
                    value={selectedNode.emissive}
                    onChange={(e) =>
                      updateSelectedNode({
                        emissive: e.target.value,
                        emissiveIntensity:
                          selectedNode.emissiveIntensity === 0 ? 1.2 : selectedNode.emissiveIntensity,
                      })
                    }
                    className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <label htmlFor="prisma-mat-emissive-int">Glow Strength</label>
                    <span className="font-mono">{selectedNode.emissiveIntensity.toFixed(1)}</span>
                  </div>
                  <input
                    id="prisma-mat-emissive-int"
                    type="range"
                    min={0}
                    max={3}
                    step={0.1}
                    value={selectedNode.emissiveIntensity}
                    onChange={(e) =>
                      updateSelectedNode({ emissiveIntensity: Number(e.target.value) })
                    }
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">Select or add a 3D mesh to edit its properties.</p>
          )}
        </div>
      </div>

      {/* Blender Python Export Modal */}
      {showPythonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0D1321]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Blender Python Script (`bpy`)
              </h2>
              <button
                type="button"
                onClick={() => setShowPythonModal(false)}
                aria-label="Close Blender script viewer"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="flex-1 overflow-auto bg-slate-950 p-4 text-xs font-mono text-slate-100 leading-relaxed">
              {blenderPythonCode}
            </pre>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCopyPython}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {copiedPy ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedPy ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={handleDownloadBlenderPy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
              >
                <Download className="h-3.5 w-3.5" />
                Download .py
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GitHub Pages 3D Publish Modal */}
      <PublishGithubModal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={sceneTitle}
        description={`Interactive 3D showcase sculpted in NEXORA Prisma / Blender 3D Studio (${nodes.length} objects).`}
        engine="blender"
        creationKind="video3d"
        html={publishHtml}
        files={[
          {
            path: 'index.html',
            language: 'html',
            content: publishHtml,
          },
          {
            path: 'scripts/scene_blender.py',
            language: 'python',
            content: blenderPythonCode,
          },
        ]}
        setupGuide="Open index.html for interactive WebGL preview or run scripts/scene_blender.py inside Blender Scripting."
      />
    </div>
  );
};
