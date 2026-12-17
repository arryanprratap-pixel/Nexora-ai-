import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  ArrowLeft,
  Box,
  Camera,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Film,
  Grid,
  KeyRound,
  Magnet,
  Maximize2,
  Move,
  Paintbrush,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCw,
  Square,
  Trash2,
  Undo2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  applySculptBrushToPositions,
  buildMotionPresetKeyframes,
  createArticulatedCharacterNodes,
  createPrismaCameraNode,
  createPrismaGroupNode,
  createPrismaLightNode,
  createPrismaNode,
  createPrismaParticleNode,
  DEFAULT_POST_PROCESS,
  DEFAULT_PRISMA_MODIFIERS,
  generateBlenderPythonFromScene,
  getNodeDescendants,
  getPrismaPresetNodes,
  interpolateCameraTrack,
  interpolatePrismaTransform,
  parseStudioProjectJson,
  PRISMA_HANDOFF_STORAGE_KEY,
  PRISMA_TIMELINE_DURATION,
  removePrismaKeyframe,
  serializeStudioProject,
  upsertPrismaKeyframe,
  type PrismaAspectGuide,
  type PrismaCameraKeyframe,
  type PrismaEasingType,
  type PrismaLightingMood,
  type PrismaLightType,
  type PrismaMotionPreset,
  type PrismaParticleEffect,
  type PrismaPostProcessSettings,
  type PrismaPresetId,
  type PrismaPrimitiveShape,
  type PrismaSceneNode,
  type PrismaSculptBrush,
  type PrismaStudioProjectFile,
} from '../utils/prismaStudioLogic';
import {
  buildMergedGeometryFromChildren,
  buildModifiedGeometry,
  createParticleSystemHandle,
  createStarfieldPoints,
  getProceduralBrickTexture,
  getProceduralBrushedMetalNormalTexture,
  getProceduralStudioFloorSet,
  getProceduralWoodTexture,
  type ParticleSystemHandle,
  updateParticleSystemHandle,
} from '../utils/prismaProAssets';
import { PrismaOutlinerPanel } from './PrismaOutlinerPanel';
import { PrismaInspectorPanels } from './PrismaInspectorPanels';
import { FreeAssetLibraryModal } from './FreeAssetLibraryModal';
import type { FreeAssetItem } from '../utils/assetLibraryLogic';

export interface PrismaStudioViewProps {
  standalone?: boolean;
}

interface NodeThreeEntry {
  root: THREE.Group;
  primaryMesh?: THREE.Mesh;
  cloneGroup?: THREE.Group;
  lightObj?: THREE.Light;
  particleHandle?: ParticleSystemHandle;
  geomKey?: string;
  textureUrlKey?: string;
  videoEl?: HTMLVideoElement;
  ownedTexture?: THREE.Texture;
}

function loadInitialStudioState(): PrismaStudioProjectFile {
  const defaultState: PrismaStudioProjectFile = {
    version: 2,
    sceneTitle: 'GT Sport Concept',
    lightingMood: 'studio',
    aspectGuide: 'none',
    cameraFov: 46,
    postProcess: { ...DEFAULT_POST_PROCESS },
    cameraKeyframes: [],
    nodes: getPrismaPresetNodes('sport_racer'),
  };

  try {
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    const shouldLoadHandoff =
      hash.includes('handoff=') || search.includes('studio=prisma3d');
    if (shouldLoadHandoff) {
      const saved = localStorage.getItem(PRISMA_HANDOFF_STORAGE_KEY);
      if (saved) {
        return parseStudioProjectJson(saved);
      }
    }
  } catch {
    // Fallback cleanly to default preset
  }
  return defaultState;
}

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const label = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software Rasterizer/i.test(label);
  } catch {
    return false;
  }
}

export const PrismaStudioView: React.FC<PrismaStudioViewProps> = ({ standalone = false }) => {
  const initialProject = useMemo(() => loadInitialStudioState(), []);

  // Core Project State
  const [sceneTitle, setSceneTitle] = useState(initialProject.sceneTitle);
  const [nodes, setNodes] = useState<PrismaSceneNode[]>(initialProject.nodes);
  const [selectedId, setSelectedId] = useState<string>(initialProject.nodes[0]?.id || '');
  const [lightingMood, setLightingMood] = useState<PrismaLightingMood>(initialProject.lightingMood);
  const [aspectGuide, setAspectGuide] = useState<PrismaAspectGuide>(initialProject.aspectGuide);
  const [cameraFov, setCameraFov] = useState<number>(initialProject.cameraFov);
  const [postProcess, setPostProcess] = useState<PrismaPostProcessSettings>(
    initialProject.postProcess
  );
  const [cameraKeyframes, setCameraKeyframes] = useState<PrismaCameraKeyframe[]>(
    initialProject.cameraKeyframes
  );

  // History Undo/Redo Stacks
  const pastRef = useRef<PrismaSceneNode[][]>([]);
  const futureRef = useRef<PrismaSceneNode[][]>([]);
  const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });

  // Tool & UI State
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate' | 'scale'>('translate');
  const [snapEnabled, setSnapEnabled] = useState(false);
  const [navMode, setNavMode] = useState<'orbit' | 'fly'>('orbit');
  const [sculptMode, setSculptMode] = useState(false);
  const [sculptBrush, setSculptBrush] = useState<PrismaSculptBrush>('push');
  const [sculptRadius, setSculptRadius] = useState(0.55);
  const [sculptStrength, setSculptStrength] = useState(0.45);
  const [keyframeEasing, setKeyframeEasing] = useState<PrismaEasingType>('ease');

  // Panels & Drawers
  const [showOutliner, setShowOutliner] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [showTimeline, setShowTimeline] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'outliner' | 'inspector'>('none');
  const [openMenu, setOpenMenu] = useState<'none' | 'import' | 'export'>('none');

  // Timeline & Video Recording
  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [blenderModalOpen, setBlenderModalOpen] = useState(false);
  const [assetLibraryOpen, setAssetLibraryOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Three.js Refs
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const gizmoRef = useRef<TransformControls | null>(null);
  const floorRef = useRef<THREE.Mesh | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const starfieldRef = useRef<THREE.Points | null>(null);
  const worldLightsRef = useRef<{
    ambient: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.PointLight;
    softboxKey?: THREE.RectAreaLight;
    softboxFill?: THREE.RectAreaLight;
  } | null>(null);
  const isSoftwareGlRef = useRef(false);

  const registryRef = useRef<Map<string, NodeThreeEntry>>(new Map());
  const importedAssetMapRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const flyKeysRef = useRef<Set<string>>(new Set());

  // State mirrors for 60fps tick loop
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const playheadRef = useRef(playhead);
  playheadRef.current = playhead;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const sculptRef = useRef({
    enabled: sculptMode,
    brush: sculptBrush,
    radius: sculptRadius,
    strength: sculptStrength,
  });
  sculptRef.current = {
    enabled: sculptMode,
    brush: sculptBrush,
    radius: sculptRadius,
    strength: sculptStrength,
  };
  const navModeRef = useRef(navMode);
  navModeRef.current = navMode;
  const postProcessRef = useRef(postProcess);
  postProcessRef.current = postProcess;
  const physicsOffsetRef = useRef<Map<string, { yVel: number; yOff: number; angle: number }>>(
    new Map()
  );

  // File Import Input Refs
  const modelImportInputRef = useRef<HTMLInputElement | null>(null);
  const projectImportInputRef = useRef<HTMLInputElement | null>(null);
  const textureImportInputRef = useRef<HTMLInputElement | null>(null);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || null,
    [nodes, selectedId]
  );

  const flashNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = setTimeout(() => setStatusNotice(null), 2600);
    return () => clearTimeout(t);
  }, [statusNotice]);

  // History-aware node mutator
  const commitNodes = useCallback(
    (updater: (prev: PrismaSceneNode[]) => PrismaSceneNode[], recordHistory = true) => {
      setNodes((prev) => {
        const next = updater(prev);
        if (recordHistory && next !== prev) {
          pastRef.current = [...pastRef.current.slice(-34), prev];
          futureRef.current = [];
          setHistoryCounts({
            past: pastRef.current.length,
            future: 0,
          });
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (pastRef.current.length === 0) return;
    const previous = pastRef.current[pastRef.current.length - 1];
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [nodesRef.current, ...futureRef.current].slice(0, 35);
    setNodes(previous);
    setHistoryCounts({
      past: pastRef.current.length,
      future: futureRef.current.length,
    });
    if (!previous.some((n) => n.id === selectedIdRef.current)) {
      setSelectedId(previous[0]?.id || '');
    }
  }, []);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const next = futureRef.current[0];
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current, nodesRef.current].slice(-35);
    setNodes(next);
    setHistoryCounts({
      past: pastRef.current.length,
      future: futureRef.current.length,
    });
  }, []);

  // Build Project Snapshot & Save Handoff for Second-Site Tab
  const buildProjectPayload = useCallback(
    (): PrismaStudioProjectFile => ({
      version: 2,
      sceneTitle,
      lightingMood,
      aspectGuide,
      cameraFov,
      postProcess,
      cameraKeyframes,
      nodes: nodesRef.current,
    }),
    [aspectGuide, cameraFov, cameraKeyframes, lightingMood, postProcess, sceneTitle]
  );

  const saveHandoffSnapshot = useCallback(() => {
    try {
      const json = serializeStudioProject(buildProjectPayload());
      localStorage.setItem(PRISMA_HANDOFF_STORAGE_KEY, json);
    } catch {
      // Ignore storage quota if large uploaded texture was present
      try {
        const litePayload = {
          ...buildProjectPayload(),
          nodes: nodesRef.current.map((n) => ({
            ...n,
            textureDataUrl: undefined,
            sculptOffsets: undefined,
          })),
        };
        localStorage.setItem(PRISMA_HANDOFF_STORAGE_KEY, serializeStudioProject(litePayload));
      } catch {
        // ignore
      }
    }
  }, [buildProjectPayload]);

  // Move/rotate/scale node AND translate descendants when position shifts
  const applyNodePatchWithHierarchy = useCallback(
    (id: string, patch: Partial<PrismaSceneNode>, recordHistory = true) => {
      commitNodes((prev) => {
        const target = prev.find((n) => n.id === id);
        if (!target) return prev;
        const descendants = getNodeDescendants(prev, id);
        let dx = 0,
          dy = 0,
          dz = 0;
        let drx = 0,
          dry = 0,
          drz = 0;
        if (patch.position) {
          dx = patch.position[0] - target.position[0];
          dy = patch.position[1] - target.position[1];
          dz = patch.position[2] - target.position[2];
        }
        if (patch.rotation) {
          drx = patch.rotation[0] - target.rotation[0];
          dry = patch.rotation[1] - target.rotation[1];
          drz = patch.rotation[2] - target.rotation[2];
        }
        return prev.map((node) => {
          if (node.id === id) {
            return { ...node, ...patch };
          }
          if (descendants.has(node.id) && (dx || dy || dz || drx || dry || drz)) {
            return {
              ...node,
              position: [
                node.position[0] + dx,
                node.position[1] + dy,
                node.position[2] + dz,
              ],
              rotation: [
                node.rotation[0] + drx,
                node.rotation[1] + dry,
                node.rotation[2] + drz,
              ],
            };
          }
          return node;
        });
      }, recordHistory);
    },
    [commitNodes]
  );

  // Scene Outliner Actions
  const handleAddShape = (shape: PrismaPrimitiveShape) => {
    const newNode = createPrismaNode(shape, nodes.length + 1, {
      position: [(Math.random() - 0.5) * 1.4, shape === 'plane' ? 0.04 : 0.85, (Math.random() - 0.5) * 1.4],
    });
    commitNodes((prev) => [...prev, newNode]);
    setSelectedId(newNode.id);
    setPlayhead(0);
    setIsPlaying(false);
  };

  const handleAddCharacter = () => {
    const charNodes = createArticulatedCharacterNodes(nodes.length + 1);
    commitNodes((prev) => [...prev, ...charNodes]);
    setSelectedId(charNodes[0].id);
    flashNotice('Added articulated Humanoid Rig with walk animation');
  };

  const handleAddGroup = () => {
    const grp = createPrismaGroupNode(nodes.length + 1);
    commitNodes((prev) => [...prev, grp]);
    setSelectedId(grp.id);
  };

  const handleAddCamera = () => {
    const camNode = createPrismaCameraNode(nodes.length + 1);
    commitNodes((prev) => [...prev, camNode]);
    setSelectedId(camNode.id);
    flashNotice(`Added ${camNode.name}`);
  };

  const handleAddLight = (lightType: PrismaLightType) => {
    const lt = createPrismaLightNode(lightType, nodes.length + 1);
    commitNodes((prev) => [...prev, lt]);
    setSelectedId(lt.id);
    flashNotice(`Added ${lt.name}`);
  };

  const handleAddParticle = (effect: PrismaParticleEffect) => {
    const pt = createPrismaParticleNode(effect, nodes.length + 1);
    commitNodes((prev) => [...prev, pt]);
    setSelectedId(pt.id);
    flashNotice(`Spawned ${effect} particle emitter`);
  };

  const handleLoadPreset = (preset: PrismaPresetId) => {
    const nextNodes = getPrismaPresetNodes(preset);
    const titleMap: Record<PrismaPresetId, string> = {
      sport_racer: 'GT Sport Concept',
      mech_bot: 'Mecha Unit 01',
      orbital_core: 'Reactor Gyro',
      forest_cabin: 'Alpine Timber Cabin',
    };
    commitNodes(() => nextNodes);
    setSelectedId(nextNodes[0]?.id || '');
    setSceneTitle(titleMap[preset]);
    setPlayhead(0);
    setIsPlaying(false);
    physicsOffsetRef.current.clear();
  };

  const handleDuplicateNode = useCallback(
    (id: string) => {
      const source = nodesRef.current.find((n) => n.id === id);
      if (!source) return;
      const cloned: PrismaSceneNode = {
        ...source,
        id: `node_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${source.name}_Copy`,
        position: [source.position[0] + 0.85, source.position[1], source.position[2] + 0.45],
        modifiers: source.modifiers ? { ...source.modifiers } : { ...DEFAULT_PRISMA_MODIFIERS },
        keyframes: source.keyframes.map((k) => ({
          ...k,
          position: [k.position[0] + 0.85, k.position[1], k.position[2] + 0.45],
          rotation: [...k.rotation],
          scale: [...k.scale],
        })),
        sculptOffsets: source.sculptOffsets ? [...source.sculptOffsets] : undefined,
      };
      // Clone imported asset if applicable
      const importedSrc = importedAssetMapRef.current.get(source.id);
      if (importedSrc) {
        importedAssetMapRef.current.set(cloned.id, importedSrc.clone());
      }
      commitNodes((prev) => [...prev, cloned]);
      setSelectedId(cloned.id);
    },
    [commitNodes]
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      if (nodesRef.current.length <= 1) return;
      const descendants = getNodeDescendants(nodesRef.current, id);
      commitNodes((prev) => {
        const remaining = prev.filter((n) => n.id !== id && !descendants.has(n.id));
        if (remaining.length === 0) return prev;
        return remaining;
      });
      if (selectedIdRef.current === id || descendants.has(selectedIdRef.current)) {
        const fallback = nodesRef.current.find((n) => n.id !== id && !descendants.has(n.id));
        setSelectedId(fallback?.id || '');
      }
    },
    [commitNodes]
  );

  const handleBooleanMergeGroup = (parentId: string) => {
    const parent = nodes.find((n) => n.id === parentId);
    const descendants = getNodeDescendants(nodes, parentId);
    const childNodes = nodes.filter(
      (n) => descendants.has(n.id) && (n.kind === 'mesh' || !n.kind)
    );
    if (!parent || childNodes.length === 0) return;

    const entries: Array<{ node: PrismaSceneNode; geometry: THREE.BufferGeometry }> = [];
    for (const cn of childNodes) {
      entries.push({
        node: cn,
        geometry: buildModifiedGeometry(cn.shape, cn.modifiers, cn.sculptOffsets),
      });
    }
    const mergedGeo = buildMergedGeometryFromChildren(entries);
    entries.forEach((e) => e.geometry.dispose());
    if (!mergedGeo) return;

    const firstChild = childNodes[0];
    const mergedMesh = new THREE.Mesh(mergedGeo);
    const mergedId = `merged_${Date.now().toString(36)}`;
    importedAssetMapRef.current.set(mergedId, mergedMesh);

    const mergedNode = createPrismaNode('cube', nodes.length + 1, {
      id: mergedId,
      name: `${parent.name}_Merged`,
      kind: 'imported',
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: firstChild.color,
      metalness: firstChild.metalness,
      roughness: firstChild.roughness,
      clearcoat: firstChild.clearcoat,
    });

    commitNodes((prev) => [
      ...prev.filter((n) => n.id !== parentId && !descendants.has(n.id)),
      mergedNode,
    ]);
    setSelectedId(mergedId);
    flashNotice(`Merged ${childNodes.length} meshes into ${mergedNode.name}`);
  };

  // Global Studio Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (navModeRef.current === 'fly') {
        flyKeysRef.current.add(e.key.toLowerCase());
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedIdRef.current) handleDuplicateNode(selectedIdRef.current);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIdRef.current && nodesRef.current.length > 1) {
          handleDeleteNode(selectedIdRef.current);
        }
      } else if (navModeRef.current !== 'fly' && !sculptRef.current.enabled) {
        if (e.key.toLowerCase() === 'w') setGizmoMode('translate');
        if (e.key.toLowerCase() === 'e') setGizmoMode('rotate');
        if (e.key.toLowerCase() === 'r') setGizmoMode('scale');
        if (e.key.toLowerCase() === 'f' && selectedIdRef.current) {
          const entry = registryRef.current.get(selectedIdRef.current);
          const orbit = orbitRef.current;
          const cam = cameraRef.current;
          if (entry && orbit && cam) {
            const targetPos = new THREE.Vector3();
            entry.root.getWorldPosition(targetPos);
            const offset = cam.position.clone().sub(orbit.target);
            if (offset.length() > 9 || offset.length() < 1.5) {
              offset.normalize().multiplyScalar(4.8);
            }
            orbit.target.copy(targetPos);
            cam.position.copy(targetPos).add(offset);
            orbit.update();
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      flyKeysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleDeleteNode, handleDuplicateNode, handleRedo, handleUndo]);

  // ---------------------------------------------------------
  // 1. INITIALIZE THREE.JS RENDERER, SCENE, COMPOSER, LIGHTS
  // ---------------------------------------------------------
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const isSwGl = detectSoftwareGl(renderer);
    isSoftwareGlRef.current = isSwGl;
    renderer.shadowMap.enabled = !isSwGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (!isSwGl) {
      RectAreaLightUniformsLib.init();
    }

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    canvasRef.current = renderer.domElement;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090D16');
    sceneRef.current = scene;

    // Studio IBL reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(cameraFov, width / height, 0.1, 200);
    camera.position.set(5.4, 3.8, 6.2);
    cameraRef.current = camera;

    // EffectComposer + UnrealBloomPass (skipped on software WebGL)
    let composer: EffectComposer | null = null;
    if (!isSwGl) {
      composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        postProcessRef.current.bloomStrength,
        0.5,
        0.82
      );
      bloomPass.enabled = postProcessRef.current.bloom;
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
      composerRef.current = composer;
      bloomPassRef.current = bloomPass;
    }

    // Studio PBR Floor & Grid
    const floorPbr = getProceduralStudioFloorSet();
    const floorGeo = new THREE.PlaneGeometry(40, 40);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorPbr.map,
      roughnessMap: floorPbr.roughnessMap,
      bumpMap: floorPbr.bumpMap,
      bumpScale: 0.015,
      color: '#FFFFFF',
      roughness: 0.55,
      metalness: 0.2,
      envMapIntensity: 0.72,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = !isSwGl;
    scene.add(floor);
    floorRef.current = floor;

    const grid = new THREE.GridHelper(28, 28, 0x4f46e5, 0x1e293b);
    grid.position.y = 0.005;
    scene.add(grid);
    gridRef.current = grid;

    const stars = createStarfieldPoints();
    stars.visible = false;
    scene.add(stars);
    starfieldRef.current = stars;

    // 3-Point Studio Lighting + RectAreaLight Softboxes
    const ambient = new THREE.HemisphereLight('#E0E7FF', '#0F172A', 0.85);
    scene.add(ambient);
    const key = new THREE.DirectionalLight('#FFFFFF', 2.4);
    key.position.set(6, 10, 5);
    key.castShadow = !isSwGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    scene.add(key);
    const rim = new THREE.PointLight('#6366F1', 1.6, 24);
    rim.position.set(-5, 4, -5);
    scene.add(rim);

    let softboxKey: THREE.RectAreaLight | undefined;
    let softboxFill: THREE.RectAreaLight | undefined;
    if (!isSwGl) {
      softboxKey = new THREE.RectAreaLight('#F8FAFC', 3.4, 6.5, 4.0);
      softboxKey.position.set(5.5, 5.2, 4.5);
      softboxKey.lookAt(0, 1.0, 0);
      scene.add(softboxKey);

      softboxFill = new THREE.RectAreaLight('#818CF8', 2.2, 6.0, 3.6);
      softboxFill.position.set(-5.8, 3.6, -4.2);
      softboxFill.lookAt(0, 1.0, 0);
      scene.add(softboxFill);
    }

    worldLightsRef.current = { ambient, key, rim, softboxKey, softboxFill };

    // OrbitControls & TransformControls
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.target.set(0, 1.0, 0);
    orbit.update();
    orbitRef.current = orbit;

    const gizmo = new TransformControls(camera, renderer.domElement);
    gizmo.setSize(0.85);
    scene.add(gizmo.getHelper());
    gizmoRef.current = gizmo;

    gizmo.addEventListener('dragging-changed', (event) => {
      orbit.enabled = !event.value;
    });

    gizmo.addEventListener('objectChange', () => {
      const obj = gizmo.object;
      if (!obj) return;
      const nodeId = obj.userData.prismaId as string | undefined;
      if (!nodeId) return;
      const round3 = (n: number) => Math.round(n * 1000) / 1000;
      const pos: [number, number, number] = [
        round3(obj.position.x),
        round3(obj.position.y),
        round3(obj.position.z),
      ];
      const rot: [number, number, number] = [
        round3(THREE.MathUtils.radToDeg(obj.rotation.x)),
        round3(THREE.MathUtils.radToDeg(obj.rotation.y)),
        round3(THREE.MathUtils.radToDeg(obj.rotation.z)),
      ];
      const scl: [number, number, number] = [
        round3(Math.max(0.05, obj.scale.x)),
        round3(Math.max(0.05, obj.scale.y)),
        round3(Math.max(0.05, obj.scale.z)),
      ];
      applyNodePatchWithHierarchy(nodeId, { position: pos, rotation: rot, scale: scl }, false);
    });

    // Raycast Click Selection & Live Sculpting Brush
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownXY = { x: 0, y: 0 };
    let isSculptingStroke = false;
    let sculptBaseSnapshot: Float32Array | null = null;
    let sculptNodeId: string | null = null;

    const toNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const runSculptStroke = (clientX: number, clientY: number) => {
      if (!sculptNodeId) return;
      const entry = registryRef.current.get(sculptNodeId);
      const mesh = entry?.primaryMesh;
      if (!mesh) return;
      toNdc(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(mesh, false);
      if (hits.length === 0) return;

      const localPoint = hits[0].point.clone();
      mesh.worldToLocal(localPoint);

      const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const normAttr = mesh.geometry.attributes.normal as THREE.BufferAttribute;
      if (!posAttr || !normAttr) return;

      const mutated = applySculptBrushToPositions(
        posAttr.array as Float32Array,
        normAttr.array as Float32Array,
        [localPoint.x, localPoint.y, localPoint.z],
        sculptRef.current.brush,
        sculptRef.current.radius,
        sculptRef.current.strength
      );
      if (mutated) {
        posAttr.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
      if (!sculptRef.current.enabled) return;

      const curId = selectedIdRef.current;
      const entry = curId ? registryRef.current.get(curId) : undefined;
      if (!entry?.primaryMesh) return;

      toNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(entry.primaryMesh, false);
      if (hits.length > 0) {
        isSculptingStroke = true;
        sculptNodeId = curId;
        orbit.enabled = false;
        const posAttr = entry.primaryMesh.geometry.attributes.position as THREE.BufferAttribute;
        sculptBaseSnapshot = new Float32Array(posAttr.array as Float32Array);
        runSculptStroke(e.clientX, e.clientY);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isSculptingStroke) return;
      runSculptStroke(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isSculptingStroke && sculptNodeId) {
        const entry = registryRef.current.get(sculptNodeId);
        const mesh = entry?.primaryMesh;
        const node = nodesRef.current.find((n) => n.id === sculptNodeId);
        if (mesh && node && sculptBaseSnapshot) {
          const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
          const currentPos = posAttr.array as Float32Array;
          const prevOffsets = node.sculptOffsets;
          const nextOffsets = new Array<number>(currentPos.length);
          for (let i = 0; i < currentPos.length; i++) {
            const basePrev = prevOffsets && i < prevOffsets.length ? prevOffsets[i] : 0;
            nextOffsets[i] = basePrev + (currentPos[i] - sculptBaseSnapshot[i]);
          }
          const targetId = sculptNodeId;
          commitNodes((prev) =>
            prev.map((n) => (n.id === targetId ? { ...n, sculptOffsets: nextOffsets } : n))
          );
        }
        isSculptingStroke = false;
        sculptBaseSnapshot = null;
        sculptNodeId = null;
        orbit.enabled = true;
        return;
      }

      if (gizmo.dragging) return;
      const moved = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
      if (moved > 5) return;

      toNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const pickables: THREE.Object3D[] = [];
      registryRef.current.forEach((entry) => {
        if (entry.root.visible) pickables.push(entry.root);
      });
      const hits = raycaster.intersectObjects(pickables, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.prismaId) {
          obj = obj.parent;
        }
        if (obj?.userData.prismaId) {
          setSelectedId(obj.userData.prismaId as string);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp layout & drawer responsiveness
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
      composer?.setSize(rect.width, rect.height);
    });
    ro.observe(container);

    // 60FPS Render + Timeline + Physics + Particles Loop
    let rafId = 0;
    let lastTime = performance.now();
    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Fly WASD Navigation
      if (navModeRef.current === 'fly' && flyKeysRef.current.size > 0) {
        const speed = 5.5 * dt;
        camera.getWorldDirection(forward);
        right.crossVectors(forward, camera.up).normalize();
        const delta = new THREE.Vector3();
        if (flyKeysRef.current.has('w')) delta.addScaledVector(forward, speed);
        if (flyKeysRef.current.has('s')) delta.addScaledVector(forward, -speed);
        if (flyKeysRef.current.has('d')) delta.addScaledVector(right, speed);
        if (flyKeysRef.current.has('a')) delta.addScaledVector(right, -speed);
        if (flyKeysRef.current.has('e') || flyKeysRef.current.has(' ')) delta.y += speed;
        if (flyKeysRef.current.has('q')) delta.y -= speed;
        camera.position.add(delta);
        orbit.target.add(delta);
      }

      orbit.update();

      // Advance timeline
      let t = playheadRef.current;
      if (isPlayingRef.current) {
        t = (t + dt) % PRISMA_TIMELINE_DURATION;
        playheadRef.current = t;
        setPlayhead(t);
      }

      // Live Physics, Particle FX & Timeline Sampling
      const currentNodes = nodesRef.current;
      for (const node of currentNodes) {
        const entry = registryRef.current.get(node.id);
        if (!entry) continue;

        // Particle Emitter tick
        if (node.kind === 'particle' && node.particleConfig && entry.particleHandle) {
          updateParticleSystemHandle(entry.particleHandle, node.particleConfig, dt);
        }

        // Animated Timeline Keyframes OR Live Physics
        const hasKeyframes = node.keyframes && node.keyframes.length > 0;
        if (hasKeyframes && !gizmo.dragging && (isPlayingRef.current || t > 0.001)) {
          const sample = interpolatePrismaTransform(node, t);
          entry.root.position.set(sample.position[0], sample.position[1], sample.position[2]);
          entry.root.rotation.set(
            THREE.MathUtils.degToRad(sample.rotation[0]),
            THREE.MathUtils.degToRad(sample.rotation[1]),
            THREE.MathUtils.degToRad(sample.rotation[2])
          );
          entry.root.scale.set(
            Math.max(0.05, sample.scale[0]),
            Math.max(0.05, sample.scale[1]),
            Math.max(0.05, sample.scale[2])
          );
          if (sample.color && entry.primaryMesh) {
            const mat = entry.primaryMesh.material as THREE.MeshPhysicalMaterial;
            mat.color.set(sample.color);
          }
        } else if (node.physicsMode && node.physicsMode !== 'none' && !gizmo.dragging) {
          let state = physicsOffsetRef.current.get(node.id);
          if (!state) {
            state = { yVel: 0, yOff: 0, angle: 0 };
            physicsOffsetRef.current.set(node.id, state);
          }
          if (node.physicsMode === 'spin_orbit') {
            state.angle += dt * 1.4;
            entry.root.rotation.y = THREE.MathUtils.degToRad(node.rotation[1]) + state.angle;
          } else if (node.physicsMode === 'hover_float') {
            state.angle += dt * 2.2;
            entry.root.position.y = node.position[1] + Math.sin(state.angle) * 0.25;
          } else if (node.physicsMode === 'gravity_drop' || node.physicsMode === 'rigid_bounce') {
            state.yVel -= 9.8 * dt;
            state.yOff += state.yVel * dt;
            const minGround = -(node.position[1] - Math.max(0.25, node.scale[1] * 0.5));
            if (state.yOff < minGround) {
              state.yOff = minGround;
              state.yVel = node.physicsMode === 'rigid_bounce' ? Math.max(2.6, -state.yVel * 0.72) : 0;
            }
            entry.root.position.y = node.position[1] + state.yOff;
          }
        }
      }

      if (composer && postProcessRef.current.bloom) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      orbit.dispose();
      gizmo.dispose();
      registryRef.current.forEach((entry) => {
        entry.ownedTexture?.dispose();
        if (entry.videoEl) entry.videoEl.pause();
      });
      registryRef.current.clear();
      composer?.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------
  // 2. SYNC WORLD LIGHTING, POST-PROCESS, CAMERA & SNAP
  // ---------------------------------------------------------
  useEffect(() => {
    const scene = sceneRef.current;
    const lights = worldLightsRef.current;
    const floor = floorRef.current;
    const grid = gridRef.current;
    const stars = starfieldRef.current;
    if (!scene || !lights) return;

    if (stars) stars.visible = lightingMood === 'space';
    if (floor) floor.visible = lightingMood !== 'greenscreen';
    if (grid) grid.visible = lightingMood !== 'greenscreen';

    const aoBoost = postProcess.ao ? 0.65 : 1.05;
    if (lightingMood === 'studio') {
      scene.background = new THREE.Color('#090D16');
      lights.ambient.intensity = 0.85 * aoBoost;
      lights.key.color.set('#FFFFFF');
      lights.key.intensity = 2.4;
      lights.rim.color.set('#6366F1');
      lights.rim.intensity = 1.6;
      if (lights.softboxKey) {
        lights.softboxKey.color.set('#F8FAFC');
        lights.softboxKey.intensity = 3.4;
      }
      if (lights.softboxFill) {
        lights.softboxFill.color.set('#818CF8');
        lights.softboxFill.intensity = 2.2;
      }
    } else if (lightingMood === 'daylight') {
      scene.background = new THREE.Color('#93C5FD');
      lights.ambient.intensity = 1.15 * aoBoost;
      lights.key.color.set('#FFFBEB');
      lights.key.intensity = 3.0;
      lights.rim.color.set('#BAE6FD');
      lights.rim.intensity = 0.9;
      if (lights.softboxKey) {
        lights.softboxKey.color.set('#FFFBEB');
        lights.softboxKey.intensity = 2.6;
      }
      if (lights.softboxFill) {
        lights.softboxFill.color.set('#E0F2FE');
        lights.softboxFill.intensity = 1.5;
      }
    } else if (lightingMood === 'sunset') {
      scene.background = new THREE.Color('#3B1D2E');
      lights.ambient.intensity = 0.75 * aoBoost;
      lights.key.color.set('#FB923C');
      lights.key.intensity = 2.8;
      lights.rim.color.set('#EC4899');
      lights.rim.intensity = 1.8;
      if (lights.softboxKey) {
        lights.softboxKey.color.set('#FDBA74');
        lights.softboxKey.intensity = 3.2;
      }
      if (lights.softboxFill) {
        lights.softboxFill.color.set('#F472B6');
        lights.softboxFill.intensity = 2.1;
      }
    } else if (lightingMood === 'neon') {
      scene.background = new THREE.Color('#050814');
      lights.ambient.intensity = 0.55 * aoBoost;
      lights.key.color.set('#22D3EE');
      lights.key.intensity = 2.2;
      lights.rim.color.set('#EC4899');
      lights.rim.intensity = 2.8;
      if (lights.softboxKey) {
        lights.softboxKey.color.set('#22D3EE');
        lights.softboxKey.intensity = 3.8;
      }
      if (lights.softboxFill) {
        lights.softboxFill.color.set('#EC4899');
        lights.softboxFill.intensity = 3.2;
      }
    } else if (lightingMood === 'space') {
      scene.background = new THREE.Color('#02040A');
      lights.ambient.intensity = 0.45 * aoBoost;
      lights.key.color.set('#E0F2FE');
      lights.key.intensity = 2.7;
      lights.rim.color.set('#818CF8');
      lights.rim.intensity = 1.7;
      if (lights.softboxKey) {
        lights.softboxKey.color.set('#E0F2FE');
        lights.softboxKey.intensity = 2.8;
      }
      if (lights.softboxFill) {
        lights.softboxFill.color.set('#6366F1');
        lights.softboxFill.intensity = 1.8;
      }
    } else {
      // greenscreen chroma key
      scene.background = new THREE.Color('#00B140');
      lights.ambient.intensity = 1.15 * aoBoost;
      lights.key.color.set('#FFFFFF');
      lights.key.intensity = 2.3;
      lights.rim.color.set('#FFFFFF');
      lights.rim.intensity = 0.7;
      if (lights.softboxKey) lights.softboxKey.intensity = 1.4;
      if (lights.softboxFill) lights.softboxFill.intensity = 1.0;
    }

    if (bloomPassRef.current) {
      bloomPassRef.current.enabled = postProcess.bloom;
      bloomPassRef.current.strength = postProcess.bloomStrength;
    }
  }, [lightingMood, postProcess]);

  // Camera FOV sync
  useEffect(() => {
    const cam = cameraRef.current;
    if (!cam) return;
    cam.fov = cameraFov;
    cam.updateProjectionMatrix();
  }, [cameraFov]);

  // Gizmo mode & Snap & Sculpt Mode sync
  useEffect(() => {
    const gizmo = gizmoRef.current;
    if (!gizmo) return;
    gizmo.setMode(gizmoMode);
    gizmo.setTranslationSnap(snapEnabled ? 0.25 : null);
    gizmo.setRotationSnap(snapEnabled ? THREE.MathUtils.degToRad(15) : null);
    gizmo.setScaleSnap(snapEnabled ? 0.1 : null);
  }, [gizmoMode, snapEnabled]);

  // Timeline scrub sync (Objects + Camera Track)
  useEffect(() => {
    const cam = cameraRef.current;
    const orbit = orbitRef.current;
    if (cameraKeyframes.length > 0 && cam && orbit) {
      const camSample = interpolateCameraTrack(cameraKeyframes, playhead);
      if (camSample) {
        cam.position.set(...camSample.position);
        orbit.target.set(...camSample.target);
        if (Math.abs(cam.fov - camSample.fov) > 0.05) {
          cam.fov = camSample.fov;
          cam.updateProjectionMatrix();
        }
        orbit.update();
      }
    }
  }, [cameraKeyframes, playhead]);

  // ---------------------------------------------------------
  // 3. SYNC SCENE NODES TO THREE.JS REGISTRY
  // ---------------------------------------------------------
  useEffect(() => {
    const scene = sceneRef.current;
    const gizmo = gizmoRef.current;
    if (!scene) return;
    const isSwGl = isSoftwareGlRef.current;
    const nodeById = new Map(nodes.map((n) => [n.id, n]));

    // Helper: check if node and all ancestors are visible
    const isNodeTreeVisible = (node: PrismaSceneNode): boolean => {
      let cur: PrismaSceneNode | undefined = node;
      let guard = 0;
      while (cur && guard < 12) {
        if (cur.visible === false) return false;
        cur = cur.parentId ? nodeById.get(cur.parentId) : undefined;
        guard++;
      }
      return true;
    };

    const activeIds = new Set(nodes.map((n) => n.id));
    registryRef.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        if (gizmo?.object === entry.root) gizmo.detach();
        scene.remove(entry.root);
        entry.ownedTexture?.dispose();
        if (entry.videoEl) entry.videoEl.pause();
        registryRef.current.delete(id);
      }
    });

    for (const node of nodes) {
      let entry = registryRef.current.get(node.id);
      if (!entry) {
        const root = new THREE.Group();
        root.userData.prismaId = node.id;
        scene.add(root);
        entry = { root };
        registryRef.current.set(node.id, entry);
      }

      entry.root.visible = isNodeTreeVisible(node);
      if (!gizmo?.dragging) {
        entry.root.position.set(node.position[0], node.position[1], node.position[2]);
        entry.root.rotation.set(
          THREE.MathUtils.degToRad(node.rotation[0]),
          THREE.MathUtils.degToRad(node.rotation[1]),
          THREE.MathUtils.degToRad(node.rotation[2])
        );
        entry.root.scale.set(
          Math.max(0.05, node.scale[0]),
          Math.max(0.05, node.scale[1]),
          Math.max(0.05, node.scale[2])
        );
      }

      // A. LIGHT NODE
      if (node.kind === 'light' && node.lightConfig) {
        const cfg = node.lightConfig;
        // Rebuild marker + Three Light if lightType changed
        const expectedKey = `light_${cfg.lightType}`;
        if (entry.geomKey !== expectedKey) {
          entry.root.clear();
          const bulbGeo = new THREE.SphereGeometry(0.45, 16, 12);
          const bulbMat = new THREE.MeshBasicMaterial({ color: cfg.color });
          const bulb = new THREE.Mesh(bulbGeo, bulbMat);
          entry.root.add(bulb);
          entry.primaryMesh = bulb;

          let light: THREE.Light;
          if (cfg.lightType === 'spot') {
            const spot = new THREE.SpotLight(cfg.color, cfg.intensity * 6, 32, Math.PI / 4, 0.35);
            spot.castShadow = !isSwGl && cfg.castShadow;
            light = spot;
          } else if (cfg.lightType === 'directional') {
            const sun = new THREE.DirectionalLight(cfg.color, cfg.intensity);
            sun.castShadow = !isSwGl && cfg.castShadow;
            light = sun;
          } else if (cfg.lightType === 'area' && !isSwGl) {
            light = new THREE.RectAreaLight(cfg.color, cfg.intensity * 2.5, 2.2, 2.2);
          } else {
            const pt = new THREE.PointLight(cfg.color, cfg.intensity * 4, 28);
            pt.castShadow = !isSwGl && cfg.castShadow;
            light = pt;
          }
          entry.root.add(light);
          entry.lightObj = light;
          entry.geomKey = expectedKey;
        } else if (entry.lightObj) {
          entry.lightObj.color.set(cfg.color);
          entry.lightObj.intensity =
            cfg.lightType === 'spot'
              ? cfg.intensity * 6
              : cfg.lightType === 'point'
                ? cfg.intensity * 4
                : cfg.lightType === 'area'
                  ? cfg.intensity * 2.5
                  : cfg.intensity;
          entry.lightObj.castShadow = !isSwGl && cfg.castShadow;
          if (entry.primaryMesh) {
            (entry.primaryMesh.material as THREE.MeshBasicMaterial).color.set(cfg.color);
          }
        }
        continue;
      }

      // B. PARTICLE EMITTER NODE
      if (node.kind === 'particle' && node.particleConfig) {
        const fx = node.particleConfig;
        const expectedKey = `particle_${fx.effect}`;
        if (entry.geomKey !== expectedKey) {
          entry.root.clear();
          const gizGeo = new THREE.OctahedronGeometry(0.45, 0);
          const gizMat = new THREE.MeshBasicMaterial({
            color: fx.color,
            wireframe: true,
          });
          const gizMesh = new THREE.Mesh(gizGeo, gizMat);
          entry.root.add(gizMesh);
          entry.primaryMesh = gizMesh;

          const pHandle = createParticleSystemHandle(fx);
          entry.root.add(pHandle.points);
          entry.particleHandle = pHandle;
          entry.geomKey = expectedKey;
        }
        continue;
      }

      // C. EMPTY GROUP NODE
      if (node.kind === 'group') {
        if (entry.geomKey !== 'group_anchor') {
          entry.root.clear();
          const anchorGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
          const anchorMat = new THREE.MeshBasicMaterial({
            color: '#F59E0B',
            wireframe: true,
            transparent: true,
            opacity: 0.55,
          });
          const anchor = new THREE.Mesh(anchorGeo, anchorMat);
          entry.root.add(anchor);
          entry.primaryMesh = anchor;
          entry.geomKey = 'group_anchor';
        }
        continue;
      }

      // C2. CAMERA RIG NODE
      if (node.kind === 'camera') {
        if (entry.geomKey !== 'camera_rig') {
          entry.root.clear();
          const bodyGeo = new THREE.BoxGeometry(0.62, 0.42, 0.78);
          const bodyMat = new THREE.MeshStandardMaterial({
            color: '#0EA5E9',
            metalness: 0.65,
            roughness: 0.25,
          });
          const body = new THREE.Mesh(bodyGeo, bodyMat);
          const lensGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.34, 16);
          lensGeo.rotateX(Math.PI / 2);
          const lens = new THREE.Mesh(
            lensGeo,
            new THREE.MeshStandardMaterial({ color: '#0F172A', metalness: 0.85, roughness: 0.15 })
          );
          lens.position.set(0, 0, -0.48);
          const frustumGeo = new THREE.ConeGeometry(0.85, 1.4, 4, 1, true);
          frustumGeo.rotateX(Math.PI / 2);
          frustumGeo.rotateZ(Math.PI / 4);
          const frustum = new THREE.Mesh(
            frustumGeo,
            new THREE.MeshBasicMaterial({ color: '#38BDF8', wireframe: true, transparent: true, opacity: 0.55 })
          );
          frustum.position.set(0, 0, -1.25);
          entry.root.add(body);
          entry.root.add(lens);
          entry.root.add(frustum);
          entry.primaryMesh = body;
          entry.geomKey = 'camera_rig';
        }
        continue;
      }

      // D. IMPORTED 3D ASSET (.GLB / .OBJ / .STL / Merged)
      if (node.kind === 'imported') {
        if (entry.geomKey !== `imported_${node.id}`) {
          entry.root.clear();
          const assetObj = importedAssetMapRef.current.get(node.id);
          if (assetObj) {
            const clone = assetObj.clone();
            let foundMesh: THREE.Mesh | undefined;
            clone.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const m = child as THREE.Mesh;
                m.castShadow = !isSwGl;
                m.receiveShadow = !isSwGl;
                if (!foundMesh) foundMesh = m;
              }
            });
            entry.root.add(clone);
            entry.primaryMesh = foundMesh;
          }
          entry.geomKey = `imported_${node.id}`;
        }
        // Apply material tint overrides if user adjusted color/wireframe
        const mods = node.modifiers || DEFAULT_PRISMA_MODIFIERS;
        entry.root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && 'wireframe' in mat) {
              mat.wireframe = mods.wireframe;
            }
          }
        });
        continue;
      }

      // E. STANDARD / SCULPTED PRIMITIVE MESH + MODIFIERS
      const mods = { ...DEFAULT_PRISMA_MODIFIERS, ...(node.modifiers || {}) };
      const sculptKey = node.sculptOffsets ? node.sculptOffsets.length : 0;
      const expectedGeomKey = `${node.shape}_${mods.subdivisions}_${mods.smoothShading ? 1 : 0}_${sculptKey}_${Math.round(mods.twistDeg || 0)}_${Math.round((mods.taperAmount || 0) * 100)}`;

      if (!entry.primaryMesh || entry.geomKey !== expectedGeomKey) {
        const nextGeo = buildModifiedGeometry(node.shape, mods, node.sculptOffsets);
        if (!entry.primaryMesh) {
          entry.root.clear();
          const mat = new THREE.MeshPhysicalMaterial({
            color: node.color,
            metalness: node.metalness,
            roughness: node.roughness,
            clearcoat: node.clearcoat,
          });
          const mesh = new THREE.Mesh(nextGeo, mat);
          mesh.castShadow = !isSwGl;
          mesh.receiveShadow = !isSwGl;
          entry.root.add(mesh);
          entry.primaryMesh = mesh;
        } else {
          entry.primaryMesh.geometry.dispose();
          entry.primaryMesh.geometry = nextGeo;
        }
        entry.geomKey = expectedGeomKey;
      }

      // Material + Procedural / Uploaded Textures
      const mat = entry.primaryMesh.material as THREE.MeshPhysicalMaterial;
      mat.color.set(node.color);
      mat.metalness = node.metalness;
      mat.roughness = node.roughness;
      mat.clearcoat = node.clearcoat;
      mat.emissive.set(node.emissive);
      mat.emissiveIntensity = node.emissiveIntensity;
      mat.wireframe = mods.wireframe;
      mat.side = node.shape === 'plane' ? THREE.DoubleSide : THREE.FrontSide;
      if (node.metalness >= 0.7 && !node.textureKind) {
        mat.normalMap = getProceduralBrushedMetalNormalTexture();
        mat.normalScale.set(0.24, 0.24);
      } else {
        mat.normalMap = null;
      }

      const opacityVal = node.opacity ?? 1;
      const transmissionVal = node.transmission ?? 0;
      mat.transparent = opacityVal < 0.99 || transmissionVal > 0.05;
      mat.opacity = isSwGl && transmissionVal > 0.05 ? Math.min(opacityVal, 0.45) : opacityVal;
      mat.transmission = isSwGl ? 0 : transmissionVal;

      const desiredTexKey = node.textureDataUrl || node.textureKind || '';
      if (entry.textureUrlKey !== desiredTexKey) {
        entry.ownedTexture?.dispose();
        entry.ownedTexture = undefined;
        if (entry.videoEl) {
          entry.videoEl.pause();
          entry.videoEl = undefined;
        }
        if (node.textureKind === 'procedural_wood') {
          mat.map = getProceduralWoodTexture();
        } else if (node.textureKind === 'procedural_brick') {
          mat.map = getProceduralBrickTexture();
        } else if (node.textureDataUrl && node.textureKind === 'video') {
          const vid = document.createElement('video');
          vid.src = node.textureDataUrl;
          vid.loop = true;
          vid.muted = true;
          vid.playsInline = true;
          vid.play().catch(() => {});
          const vTex = new THREE.VideoTexture(vid);
          vTex.colorSpace = THREE.SRGBColorSpace;
          entry.videoEl = vid;
          entry.ownedTexture = vTex;
          mat.map = vTex;
        } else if (node.textureDataUrl) {
          const loader = new THREE.TextureLoader();
          const imgTex = loader.load(node.textureDataUrl);
          imgTex.colorSpace = THREE.SRGBColorSpace;
          entry.ownedTexture = imgTex;
          mat.map = imgTex;
        } else {
          mat.map = null;
        }
        mat.needsUpdate = true;
        entry.textureUrlKey = desiredTexKey;
      }

      // Mirror & Array Cloner Modifiers
      if (entry.cloneGroup) {
        entry.root.remove(entry.cloneGroup);
        entry.cloneGroup = undefined;
      }
      const needsMirror = mods.mirrorX || mods.mirrorY || mods.mirrorZ;
      const needsArray = mods.arrayType !== 'none' && mods.arrayCount > 1;
      if (needsMirror || needsArray) {
        const cloneGrp = new THREE.Group();
        const addClone = (px: number, py: number, pz: number, sx = 1, sy = 1, sz = 1, ry = 0) => {
          const m = new THREE.Mesh(entry!.primaryMesh!.geometry, mat);
          m.position.set(px, py, pz);
          m.scale.set(sx, sy, sz);
          m.rotation.y = ry;
          m.castShadow = !isSwGl;
          m.receiveShadow = !isSwGl;
          cloneGrp.add(m);
        };
        if (mods.mirrorX) addClone(-1.4, 0, 0, -1, 1, 1);
        if (mods.mirrorY) addClone(0, -1.4, 0, 1, -1, 1);
        if (mods.mirrorZ) addClone(0, 0, -1.4, 1, 1, -1);
        if (mods.arrayType === 'linear') {
          for (let i = 1; i < mods.arrayCount; i++) {
            addClone(i * mods.arraySpacing, 0, 0);
          }
        } else if (mods.arrayType === 'radial') {
          for (let i = 1; i < mods.arrayCount; i++) {
            const ang = (i / mods.arrayCount) * Math.PI * 2;
            const rad = mods.arraySpacing;
            addClone(Math.cos(ang) * rad - rad, 0, Math.sin(ang) * rad, 1, 1, 1, -ang);
          }
        }
        entry.root.add(cloneGrp);
        entry.cloneGroup = cloneGrp;
      }
    }

    // Attach / Detach TransformControls Gizmo
    if (gizmo) {
      const selNode = nodeById.get(selectedId);
      const selEntry = registryRef.current.get(selectedId);
      if (
        selNode &&
        selEntry &&
        !sculptMode &&
        !selNode.locked &&
        selEntry.root.visible
      ) {
        gizmo.attach(selEntry.root);
      } else {
        gizmo.detach();
      }
    }
  }, [nodes, selectedId, sculptMode]);

  // ---------------------------------------------------------
  // 4. IMPORT HANDLERS (.GLB/.GLTF/.OBJ/.STL, .JSON, TEXTURE)
  // ---------------------------------------------------------
  const registerImportedObject = useCallback(
    (obj: THREE.Object3D, displayName: string) => {
      // Auto-center and normalize scale to ~2m max dimension
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(0.001, size.x, size.y, size.z);
      const normScale = maxDim > 5 || maxDim < 0.3 ? 2.2 / maxDim : 1;
      obj.position.set(-center.x * normScale, -box.min.y * normScale, -center.z * normScale);
      obj.scale.multiplyScalar(normScale);

      const wrapper = new THREE.Group();
      wrapper.add(obj);

      const newNode = createPrismaNode('cube', nodesRef.current.length + 1, {
        name: displayName,
        kind: 'imported',
        position: [0, 0, 0],
        scale: [1, 1, 1],
      });
      importedAssetMapRef.current.set(newNode.id, wrapper);
      commitNodes((prev) => [...prev, newNode]);
      setSelectedId(newNode.id);
      flashNotice(`Imported ${displayName} into scene`);
    },
    [commitNodes, flashNotice]
  );

  const handleImportGlbBuffer = useCallback(
    (buffer: ArrayBuffer, item: FreeAssetItem) => {
      const loader = new GLTFLoader();
      loader.parse(
        buffer,
        '',
        (gltf) => registerImportedObject(gltf.scene, item.name),
        () => flashNotice(`Could not parse ${item.name} .GLB archive.`)
      );
    },
    [flashNotice, registerImportedObject]
  );

  const handleModelFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const buffer = await file.arrayBuffer();

    try {
      if (ext === 'glb' || ext === 'gltf') {
        const loader = new GLTFLoader();
        loader.parse(
          buffer,
          '',
          (gltf) => registerImportedObject(gltf.scene, baseName),
          () => {
            flashNotice('Could not parse GLB/GLTF file.');
          }
        );
      } else if (ext === 'obj') {
        const text = new TextDecoder().decode(buffer);
        const obj = new OBJLoader().parse(text);
        registerImportedObject(obj, baseName);
      } else if (ext === 'stl') {
        const geo = new STLLoader().parse(buffer);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.45, metalness: 0.35 })
        );
        registerImportedObject(mesh, baseName);
      } else {
        flashNotice('Unsupported 3D format. Use .glb, .gltf, .obj, or .stl.');
      }
    } catch {
      flashNotice('Failed to import 3D model.');
    }
    setOpenMenu('none');
  };

  const handleProjectFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const project = parseStudioProjectJson(text);
      setSceneTitle(project.sceneTitle);
      setLightingMood(project.lightingMood);
      setAspectGuide(project.aspectGuide);
      setCameraFov(project.cameraFov);
      setPostProcess(project.postProcess);
      setCameraKeyframes(project.cameraKeyframes);
      commitNodes(() => project.nodes);
      setSelectedId(project.nodes[0]?.id || '');
      flashNotice(`Loaded project "${project.sceneTitle}"`);
    } catch {
      flashNotice('Invalid Studio .JSON project file.');
    }
    setOpenMenu('none');
  };

  const handleQuickTextureImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedNode) return;
    const isVideo = file.type.startsWith('video/');
    if (isVideo) {
      applyNodePatchWithHierarchy(selectedNode.id, {
        textureDataUrl: URL.createObjectURL(file),
        textureKind: 'video',
      });
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          applyNodePatchWithHierarchy(selectedNode.id, {
            textureDataUrl: reader.result,
            textureKind: 'image',
          });
        }
      };
      reader.readAsDataURL(file);
    }
    setOpenMenu('none');
    flashNotice(`Applied ${isVideo ? 'video' : 'image'} texture to ${selectedNode.name}`);
  };

  // ---------------------------------------------------------
  // 5. EXPORT HANDLERS (.GLB, .OBJ, .JSON, .PNG, .WEBM, .PY)
  // ---------------------------------------------------------
  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const buildExportGroup = (): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = sceneTitle.replace(/[^a-zA-Z0-9_-]/g, '_') || 'NEXORA_3D';
    registryRef.current.forEach((entry) => {
      if (entry.root.visible) {
        grp.add(entry.root.clone());
      }
    });
    return grp;
  };

  const handleExportGlb = () => {
    setOpenMenu('none');
    const exporter = new GLTFExporter();
    exporter.parse(
      buildExportGroup(),
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result)], { type: 'application/json' });
        downloadBlob(blob, `${sceneTitle.replace(/\s+/g, '_')}.glb`);
        flashNotice('Exported .GLB 3D model');
      },
      () => flashNotice('GLB export failed'),
      { binary: true }
    );
  };

  const handleExportObj = () => {
    setOpenMenu('none');
    const objStr = new OBJExporter().parse(buildExportGroup());
    downloadBlob(
      new Blob([objStr], { type: 'text/plain' }),
      `${sceneTitle.replace(/\s+/g, '_')}.obj`
    );
    flashNotice('Exported .OBJ 3D mesh');
  };

  const handleExportJson = () => {
    setOpenMenu('none');
    const json = serializeStudioProject(buildProjectPayload());
    downloadBlob(
      new Blob([json], { type: 'application/json' }),
      `${sceneTitle.replace(/\s+/g, '_')}.nexora3d.json`
    );
    flashNotice('Saved .JSON Studio Project');
  };

  const handleExportPng = (transparentBg: boolean) => {
    setOpenMenu('none');
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    const prevBg = scene.background;
    const prevFloor = floorRef.current?.visible ?? true;
    const prevGrid = gridRef.current?.visible ?? true;
    const prevGizmoVisible = gizmoRef.current ? gizmoRef.current.getHelper().visible : true;

    if (gizmoRef.current) gizmoRef.current.getHelper().visible = false;
    if (transparentBg) {
      scene.background = null;
      if (floorRef.current) floorRef.current.visible = false;
      if (gridRef.current) gridRef.current.visible = false;
      renderer.setClearAlpha(0);
    }

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');

    // Restore
    scene.background = prevBg;
    if (floorRef.current) floorRef.current.visible = prevFloor;
    if (gridRef.current) gridRef.current.visible = prevGrid;
    if (gizmoRef.current) gizmoRef.current.getHelper().visible = prevGizmoVisible;
    renderer.setClearAlpha(1);

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${sceneTitle.replace(/\s+/g, '_')}${transparentBg ? '_transparent' : ''}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    flashNotice(transparentBg ? 'Saved transparent .PNG render' : 'Saved .PNG render');
  };

  const handleRecordWebm = () => {
    setOpenMenu('none');
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      flashNotice('Video recording is not supported in this browser.');
      return;
    }
    const stream = canvas.captureStream(30);
    const supportedMime =
      ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) =>
        MediaRecorder.isTypeSupported(m)
      ) || '';
    const recorder = supportedMime
      ? new MediaRecorder(stream, { mimeType: supportedMime })
      : new MediaRecorder(stream);
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setIsRecordingVideo(false);
      setIsPlaying(false);
      if (chunks.length === 0) {
        flashNotice('No animation frames recorded.');
        return;
      }
      const actualMime = recorder.mimeType || supportedMime || 'video/webm';
      const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: actualMime });
      downloadBlob(blob, `${sceneTitle.replace(/\s+/g, '_')}_animation.${ext}`);
      flashNotice(`Saved .${ext} animation video`);
    };

    setPlayhead(0);
    playheadRef.current = 0;
    setIsPlaying(true);
    setIsRecordingVideo(true);
    recorder.start(250);
    setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, PRISMA_TIMELINE_DURATION * 1000);
  };

  // Timeline Keyframes (Object & Camera)
  const handleAddObjectKeyframe = () => {
    if (!selectedNode) return;
    commitNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNode.id ? upsertPrismaKeyframe(n, playhead, keyframeEasing) : n
      )
    );
    flashNotice(`Keyframe set on ${selectedNode.name} @ ${playhead.toFixed(1)}s`);
  };

  const handleRemoveObjectKeyframe = () => {
    if (!selectedNode) return;
    commitNodes((prev) =>
      prev.map((n) => (n.id === selectedNode.id ? removePrismaKeyframe(n, playhead) : n))
    );
  };

  const handleAddCameraKeyframe = () => {
    const cam = cameraRef.current;
    const orbit = orbitRef.current;
    if (!cam || !orbit) return;
    const t = Math.round(playhead * 100) / 100;
    const kf: PrismaCameraKeyframe = {
      time: t,
      position: [
        Math.round(cam.position.x * 100) / 100,
        Math.round(cam.position.y * 100) / 100,
        Math.round(cam.position.z * 100) / 100,
      ],
      target: [
        Math.round(orbit.target.x * 100) / 100,
        Math.round(orbit.target.y * 100) / 100,
        Math.round(orbit.target.z * 100) / 100,
      ],
      fov: Math.round(cam.fov),
      easing: keyframeEasing,
    };
    setCameraKeyframes((prev) =>
      [...prev.filter((k) => Math.abs(k.time - t) > 0.05), kf].sort((a, b) => a.time - b.time)
    );
    flashNotice(`Camera keyframe recorded @ ${t.toFixed(1)}s`);
  };

  const handleApplyMotionPreset = (preset: PrismaMotionPreset) => {
    if (!selectedNode) return;
    const frames = buildMotionPresetKeyframes(selectedNode, preset);
    applyNodePatchWithHierarchy(selectedNode.id, {
      motionPreset: preset,
      keyframes: frames,
    });
    if (preset !== 'none') {
      setPlayhead(0);
      setIsPlaying(true);
      flashNotice(`Applied "${preset.replace('_', ' ')}" clip to ${selectedNode.name}`);
    }
  };

  const blenderPythonCode = useMemo(
    () => generateBlenderPythonFromScene(nodes, sceneTitle, lightingMood),
    [nodes, sceneTitle, lightingMood]
  );

  const standaloneUrl = '/?studio=prisma3d#handoff=nexora_prisma_handoff_v1';

  return (
    <div
      className={`flex flex-col ${
        standalone ? 'h-screen w-screen' : 'h-full w-full'
      } bg-slate-950 text-slate-100 overflow-hidden`}
    >
      {/* Hidden File Inputs */}
      <input
        ref={modelImportInputRef}
        type="file"
        accept=".glb,.gltf,.obj,.stl"
        onChange={handleModelFileImport}
        className="hidden"
      />
      <input
        ref={projectImportInputRef}
        type="file"
        accept=".json"
        onChange={handleProjectFileImport}
        className="hidden"
      />
      <input
        ref={textureImportInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleQuickTextureImport}
        className="hidden"
      />

      {/* TOP STUDIO TOOLBAR */}
      <header className="h-12 px-2.5 sm:px-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          {standalone && (
            <a
              href="/"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">NEXORA</span>
            </a>
          )}
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-[10px] font-black tracking-wider text-white shrink-0">
              3D PRO
            </span>
            <input
              type="text"
              value={sceneTitle}
              onChange={(e) => setSceneTitle(e.target.value)}
              aria-label="Scene Title"
              className="w-28 sm:w-44 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-100 focus:outline-none focus:border-indigo-500 truncate"
            />
          </div>

          <div className="hidden sm:flex items-center gap-1 pl-1 border-l border-slate-800">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyCounts.past === 0}
              title="Undo (Ctrl+Z)"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-slate-200 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyCounts.future === 0}
              title="Redo (Ctrl+Shift+Z)"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-slate-200 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSnapEnabled((s) => !s)}
              title="Snap to Grid & 15deg Angle"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                snapEnabled
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Magnet className="w-3.5 h-3.5" />
              Snap
            </button>
          </div>
        </div>

        {/* Right Actions: Free 3D Assets, Import, Export, Second-Site Direct Launch */}
        <div className="flex items-center gap-1.5 relative">
          <button
            type="button"
            onClick={() => {
              setOpenMenu('none');
              setAssetLibraryOpen(true);
            }}
            aria-label="Browse Free 3D Assets (Sketchfab and BlendSwap)"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-emerald-500/40 text-xs font-semibold text-emerald-300 cursor-pointer"
          >
            <Box className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Free 3D Assets</span>
          </button>

          {/* Import Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'import' ? 'none' : 'import'))}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden md:inline">Import</span>
            </button>
            {openMenu === 'import' && (
              <div className="absolute right-0 mt-1.5 w-60 py-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu('none');
                    setAssetLibraryOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-emerald-300 font-semibold cursor-pointer"
                >
                  Free 3D Library (Sketchfab · BlendSwap)
                </button>
                <div className="my-1 border-t border-slate-800" />
                <button
                  type="button"
                  onClick={() => modelImportInputRef.current?.click()}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Import .GLB / .GLTF / .OBJ / .STL
                </button>
                <button
                  type="button"
                  onClick={() => projectImportInputRef.current?.click()}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Open .JSON Studio Project
                </button>
                <button
                  type="button"
                  onClick={() => textureImportInputRef.current?.click()}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Wrap Image / Video Texture
                </button>
              </div>
            )}
          </div>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'export' ? 'none' : 'export'))}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden md:inline">Export</span>
            </button>
            {openMenu === 'export' && (
              <div className="absolute right-0 mt-1.5 w-56 py-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl z-50 text-xs">
                <button
                  type="button"
                  onClick={handleExportGlb}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Download .GLB (3D Scene)
                </button>
                <button
                  type="button"
                  onClick={handleExportObj}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Download .OBJ Mesh
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Save .JSON Studio Project
                </button>
                <div className="my-1 border-t border-slate-800" />
                <button
                  type="button"
                  onClick={() => handleExportPng(true)}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Render Transparent .PNG
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPng(false)}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  Render Studio .PNG
                </button>
                <button
                  type="button"
                  onClick={handleRecordWebm}
                  disabled={isRecordingVideo}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-amber-300 cursor-pointer"
                >
                  {isRecordingVideo ? 'Recording Animation...' : 'Record .WebM Video (6s)'}
                </button>
                <div className="my-1 border-t border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu('none');
                    setBlenderModalOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 text-indigo-300 cursor-pointer flex items-center gap-1.5"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Blender Python (.py)
                </button>
              </div>
            )}
          </div>

          {!standalone && (
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              onMouseDown={saveHandoffSnapshot}
              onClick={saveHandoffSnapshot}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-sm shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open in Full Studio (New Tab)</span>
              <span className="sm:hidden">Full Tab</span>
            </a>
          )}
        </div>
      </header>

      {/* MAIN STUDIO WORKSPACE */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* LEFT OUTLINER (Desktop fixed / Mobile drawer) */}
        {showOutliner && (
          <aside className="hidden lg:block w-64 shrink-0 h-full overflow-hidden">
            <PrismaOutlinerPanel
              nodes={nodes}
              selectedId={selectedId}
              onSelectNode={setSelectedId}
              onRenameNode={(id, name) => applyNodePatchWithHierarchy(id, { name })}
              onToggleVisibility={(id) => {
                const n = nodes.find((x) => x.id === id);
                if (n) applyNodePatchWithHierarchy(id, { visible: n.visible === false });
              }}
              onToggleLock={(id) => {
                const n = nodes.find((x) => x.id === id);
                if (n) applyNodePatchWithHierarchy(id, { locked: !n.locked });
              }}
              onDuplicateNode={handleDuplicateNode}
              onDeleteNode={handleDeleteNode}
              onSetParent={(id, parentId) => applyNodePatchWithHierarchy(id, { parentId })}
              onMergeGroup={handleBooleanMergeGroup}
              onAddShape={handleAddShape}
              onAddCharacter={handleAddCharacter}
              onAddGroup={handleAddGroup}
              onAddCamera={handleAddCamera}
              onAddLight={handleAddLight}
              onAddParticle={handleAddParticle}
              onLoadPreset={handleLoadPreset}
            />
          </aside>
        )}

        {/* CENTER 3D VIEWPORT + TIMELINE */}
        <div className="flex-1 min-w-0 flex flex-col h-full relative">
          {/* Viewport Floating Mode Strip (Opaque slate-900 — zero backdrop-blur over WebGL) */}
          <div className="px-2.5 py-1.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSculptMode(false);
                  setGizmoMode('translate');
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  !sculptMode && gizmoMode === 'translate'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                Move
              </button>
              <button
                type="button"
                onClick={() => {
                  setSculptMode(false);
                  setGizmoMode('rotate');
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  !sculptMode && gizmoMode === 'rotate'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                Rotate
              </button>
              <button
                type="button"
                onClick={() => {
                  setSculptMode(false);
                  setGizmoMode('scale');
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  !sculptMode && gizmoMode === 'scale'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Scale
              </button>

              <button
                type="button"
                onClick={() => setSculptMode((s) => !s)}
                className={`ml-1 flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  sculptMode
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                Sculpt
              </button>
            </div>

            {sculptMode && (
              <div className="flex items-center gap-2 bg-slate-950 px-2 py-1 rounded-lg border border-amber-500/40 text-[11px]">
                {(['push', 'pull', 'smooth', 'inflate', 'flatten'] as PrismaSculptBrush[]).map(
                  (b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSculptBrush(b)}
                      className={`px-1.5 py-0.5 rounded capitalize font-semibold cursor-pointer ${
                        sculptBrush === b ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      {b}
                    </button>
                  )
                )}
                <label className="hidden sm:flex items-center gap-1 text-slate-400">
                  Rad
                  <input
                    type="range"
                    min={0.2}
                    max={1.5}
                    step={0.05}
                    value={sculptRadius}
                    onChange={(e) => setSculptRadius(parseFloat(e.target.value))}
                    className="w-14 accent-amber-400"
                  />
                </label>
                <label className="hidden sm:flex items-center gap-1 text-slate-400">
                  Str
                  <input
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={sculptStrength}
                    onChange={(e) => setSculptStrength(parseFloat(e.target.value))}
                    className="w-14 accent-amber-400"
                  />
                </label>
              </div>
            )}

            {/* Panel Visibility Toggles */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 1024) {
                    setMobileDrawer((d) => (d === 'outliner' ? 'none' : 'outliner'));
                  } else {
                    setShowOutliner((v) => !v);
                  }
                }}
                title="Toggle Outliner Panel"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <PanelLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowTimeline((v) => !v)}
                title="Toggle Keyframe Timeline"
                className={`p-1.5 rounded cursor-pointer ${
                  showTimeline ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 1024) {
                    setMobileDrawer((d) => (d === 'inspector' ? 'none' : 'inspector'));
                  } else {
                    setShowInspector((v) => !v);
                  }
                }}
                title="Toggle Inspector Panel"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3D CANVAS CONTAINER */}
          <div className="flex-1 min-h-0 relative bg-slate-950 overflow-hidden">
            <div ref={mountRef} className="w-full h-full touch-none" />

            {/* Vignette Overlay */}
            {postProcess.vignette && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at center, transparent 55%, rgba(2,6,23,0.78) 100%)',
                }}
              />
            )}

            {/* Camera Aspect Ratio Viewfinder Frame */}
            {aspectGuide !== 'none' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div
                  className="border-2 border-amber-400/80 rounded-sm relative shadow-lg"
                  style={{
                    aspectRatio:
                      aspectGuide === '16:9' ? '16 / 9' : aspectGuide === '9:16' ? '9 / 16' : '1 / 1',
                    height: aspectGuide === '9:16' ? '85%' : 'auto',
                    width: aspectGuide === '9:16' ? 'auto' : 'min(82%, 720px)',
                    maxHeight: '85%',
                  }}
                >
                  <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-amber-500 text-[10px] font-bold text-slate-950">
                    CAM {aspectGuide}
                  </span>
                </div>
              </div>
            )}

            {/* Status Toast */}
            {statusNotice && (
              <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-slate-900 border border-indigo-500/60 text-xs font-semibold text-white shadow-xl">
                {statusNotice}
              </div>
            )}

            {/* Recording Badge */}
            {isRecordingVideo && (
              <div className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-rose-600 text-xs font-bold text-white flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5" />
                REC .WebM
              </div>
            )}

            {/* Viewport Footer Hint */}
            <div className="pointer-events-none absolute bottom-2 left-2.5 px-2 py-1 rounded bg-slate-900/90 border border-slate-800 text-[10px] text-slate-300">
              {sculptMode
                ? `Sculpt: ${sculptBrush} (Drag on selected mesh)`
                : navMode === 'fly'
                  ? 'Fly Mode: WASD + Q/E + Drag Look'
                  : 'Orbit: Drag • Zoom: Scroll • Gizmo: W/E/R'}
            </div>
          </div>

          {/* KEYFRAME TIMELINE DOCK */}
          {showTimeline && (
            <div className="h-36 sm:h-40 bg-slate-900 border-t border-slate-800 px-3 py-2 flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPlayhead(0);
                      playheadRef.current = 0;
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    title="Stop & Rewind"
                  >
                    <Square className="w-3 h-3" />
                  </button>
                  <span className="text-xs font-mono text-slate-200 px-1.5">
                    {playhead.toFixed(2)}s / {PRISMA_TIMELINE_DURATION.toFixed(0)}s
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    value={keyframeEasing}
                    onChange={(e) => setKeyframeEasing(e.target.value as PrismaEasingType)}
                    className="px-1.5 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] text-slate-200"
                    title="Keyframe Interpolation Easing"
                  >
                    <option value="ease">Ease-In/Out</option>
                    <option value="linear">Linear</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddObjectKeyframe}
                    disabled={!selectedNode}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Key Object
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveObjectKeyframe}
                    disabled={!selectedNode}
                    className="p-1 rounded-lg bg-slate-800 hover:bg-rose-600/40 text-slate-300 cursor-pointer"
                    title="Remove Object Keyframe at Playhead"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCameraKeyframe}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-[11px] font-semibold text-sky-200 cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    Key Cam
                  </button>
                  {cameraKeyframes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCameraKeyframes([])}
                      className="text-[10px] text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      Clear Cam
                    </button>
                  )}
                </div>
              </div>

              {/* Scrubber */}
              <input
                type="range"
                min={0}
                max={PRISMA_TIMELINE_DURATION}
                step={0.05}
                value={playhead}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setIsPlaying(false);
                  setPlayhead(val);
                  playheadRef.current = val;
                }}
                className="w-full accent-indigo-500 cursor-pointer"
              />

              {/* Multi-Track Keyframe Lanes */}
              <div className="space-y-1 text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="w-20 truncate text-slate-400 font-semibold">
                    {selectedNode?.name || 'Object'}
                  </span>
                  <div className="flex-1 h-4 rounded bg-slate-950 border border-slate-800 relative">
                    {(selectedNode?.keyframes || []).map((kf) => (
                      <button
                        key={kf.time}
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setPlayhead(kf.time);
                          playheadRef.current = kf.time;
                        }}
                        style={{ left: `${(kf.time / PRISMA_TIMELINE_DURATION) * 100}%` }}
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-emerald-400 hover:bg-white cursor-pointer"
                        title={`Keyframe @ ${kf.time.toFixed(2)}s (${kf.easing || 'ease'})`}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-20 truncate text-sky-400 font-semibold flex items-center gap-1">
                    <KeyRound className="w-2.5 h-2.5" />
                    Camera
                  </span>
                  <div className="flex-1 h-4 rounded bg-slate-950 border border-slate-800 relative">
                    {cameraKeyframes.map((kf) => (
                      <button
                        key={kf.time}
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setPlayhead(kf.time);
                          playheadRef.current = kf.time;
                        }}
                        style={{ left: `${(kf.time / PRISMA_TIMELINE_DURATION) * 100}%` }}
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-sky-400 hover:bg-white cursor-pointer"
                        title={`Cam @ ${kf.time.toFixed(2)}s (FOV ${kf.fov}°)`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT INSPECTOR PANEL (Desktop fixed) */}
        {showInspector && (
          <aside className="hidden lg:block w-72 shrink-0 h-full overflow-hidden">
            <PrismaInspectorPanels
              selectedNode={selectedNode}
              lightingMood={lightingMood}
              aspectGuide={aspectGuide}
              cameraFov={cameraFov}
              navMode={navMode}
              postProcess={postProcess}
              sculptMode={sculptMode}
              onPatchNode={(patch) => {
                if (selectedNode) applyNodePatchWithHierarchy(selectedNode.id, patch);
              }}
              onResetTransform={() => {
                if (selectedNode) {
                  applyNodePatchWithHierarchy(selectedNode.id, {
                    position: [0, 0.7, 0],
                    rotation: [0, 0, 0],
                    scale: [1, 1, 1],
                  });
                }
              }}
              onApplyMotionPreset={handleApplyMotionPreset}
              onChangeLightingMood={setLightingMood}
              onChangeAspectGuide={setAspectGuide}
              onChangeCameraFov={setCameraFov}
              onChangeNavMode={setNavMode}
              onChangePostProcess={(patch) => setPostProcess((prev) => ({ ...prev, ...patch }))}
              onResetCamera={() => {
                if (cameraRef.current && orbitRef.current) {
                  cameraRef.current.position.set(5.4, 3.8, 6.2);
                  orbitRef.current.target.set(0, 1.0, 0);
                  orbitRef.current.update();
                }
              }}
            />
          </aside>
        )}

        {/* MOBILE DRAWER OVERLAY */}
        {mobileDrawer !== 'none' && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="w-72 max-w-[85vw] h-full bg-slate-900 shadow-2xl border-r border-slate-700 flex flex-col">
              <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-200">
                  {mobileDrawer === 'outliner' ? 'Scene Outliner' : 'Properties'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawer('none')}
                  className="p-1 rounded bg-slate-800 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                {mobileDrawer === 'outliner' ? (
                  <PrismaOutlinerPanel
                    nodes={nodes}
                    selectedId={selectedId}
                    onSelectNode={setSelectedId}
                    onRenameNode={(id, name) => applyNodePatchWithHierarchy(id, { name })}
                    onToggleVisibility={(id) => {
                      const n = nodes.find((x) => x.id === id);
                      if (n) applyNodePatchWithHierarchy(id, { visible: n.visible === false });
                    }}
                    onToggleLock={(id) => {
                      const n = nodes.find((x) => x.id === id);
                      if (n) applyNodePatchWithHierarchy(id, { locked: !n.locked });
                    }}
                    onDuplicateNode={handleDuplicateNode}
                    onDeleteNode={handleDeleteNode}
                    onSetParent={(id, parentId) => applyNodePatchWithHierarchy(id, { parentId })}
                    onMergeGroup={handleBooleanMergeGroup}
                    onAddShape={handleAddShape}
                    onAddCharacter={handleAddCharacter}
                    onAddGroup={handleAddGroup}
                    onAddCamera={handleAddCamera}
                    onAddLight={handleAddLight}
                    onAddParticle={handleAddParticle}
                    onLoadPreset={handleLoadPreset}
                  />
                ) : (
                  <PrismaInspectorPanels
                    selectedNode={selectedNode}
                    lightingMood={lightingMood}
                    aspectGuide={aspectGuide}
                    cameraFov={cameraFov}
                    navMode={navMode}
                    postProcess={postProcess}
                    sculptMode={sculptMode}
                    onPatchNode={(patch) => {
                      if (selectedNode) applyNodePatchWithHierarchy(selectedNode.id, patch);
                    }}
                    onResetTransform={() => {
                      if (selectedNode) {
                        applyNodePatchWithHierarchy(selectedNode.id, {
                          position: [0, 0.7, 0],
                          rotation: [0, 0, 0],
                          scale: [1, 1, 1],
                        });
                      }
                    }}
                    onApplyMotionPreset={handleApplyMotionPreset}
                    onChangeLightingMood={setLightingMood}
                    onChangeAspectGuide={setAspectGuide}
                    onChangeCameraFov={setCameraFov}
                    onChangeNavMode={setNavMode}
                    onChangePostProcess={(patch) =>
                      setPostProcess((prev) => ({ ...prev, ...patch }))
                    }
                    onResetCamera={() => {
                      if (cameraRef.current && orbitRef.current) {
                        cameraRef.current.position.set(5.4, 3.8, 6.2);
                        orbitRef.current.target.set(0, 1.0, 0);
                        orbitRef.current.update();
                      }
                    }}
                  />
                )}
              </div>
            </div>
            <div
              className="flex-1 bg-slate-950/70"
              onClick={() => setMobileDrawer('none')}
            />
          </div>
        )}
      </div>

      {/* BLENDER PYTHON SCRIPT MODAL */}
      {blenderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Grid className="w-4 h-4 text-indigo-400" />
                Blender Python (.py) Scene Script
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(blenderPythonCode);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([blenderPythonCode], { type: 'text/x-python' }),
                      `${sceneTitle.replace(/\s+/g, '_')}.py`
                    )
                  }
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  .py
                </button>
                <button
                  type="button"
                  onClick={() => setBlenderModalOpen(false)}
                  className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-4 bg-slate-950 text-[11px] font-mono text-emerald-300 leading-relaxed">
              {blenderPythonCode}
            </pre>
          </div>
        </div>
      )}
      <FreeAssetLibraryModal
        open={assetLibraryOpen}
        onClose={() => setAssetLibraryOpen(false)}
        contextLabel="Blender / Prisma 3D"
        onImportGlb={handleImportGlbBuffer}
      />
    </div>
  );
};
