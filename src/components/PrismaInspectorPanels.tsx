import React, { useRef, useState } from 'react';
import {
  Camera,
  Flame,
  Image as ImageIcon,
  Lightbulb,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Upload,
  Video,
  Wrench,
} from 'lucide-react';
import {
  DEFAULT_PRISMA_MODIFIERS,
  PRISMA_MATERIAL_PRESETS,
  type PrismaAspectGuide,
  type PrismaLightingMood,
  type PrismaLightType,
  type PrismaModifiers,
  type PrismaMotionPreset,
  type PrismaParticleEffect,
  type PrismaPhysicsMode,
  type PrismaPostProcessSettings,
  type PrismaSceneNode,
} from '../utils/prismaStudioLogic';

interface PrismaInspectorPanelsProps {
  selectedNode: PrismaSceneNode | null;
  lightingMood: PrismaLightingMood;
  aspectGuide: PrismaAspectGuide;
  cameraFov: number;
  navMode: 'orbit' | 'fly';
  postProcess: PrismaPostProcessSettings;
  sculptMode: boolean;
  onPatchNode: (patch: Partial<PrismaSceneNode>) => void;
  onResetTransform: () => void;
  onApplyMotionPreset: (preset: PrismaMotionPreset) => void;
  onChangeLightingMood: (mood: PrismaLightingMood) => void;
  onChangeAspectGuide: (guide: PrismaAspectGuide) => void;
  onChangeCameraFov: (fov: number) => void;
  onChangeNavMode: (mode: 'orbit' | 'fly') => void;
  onChangePostProcess: (patch: Partial<PrismaPostProcessSettings>) => void;
  onResetCamera: () => void;
}

const LIGHTING_MOODS: Array<{ id: PrismaLightingMood; label: string }> = [
  { id: 'studio', label: 'Studio Dark' },
  { id: 'daylight', label: 'Daylight Sky' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'neon', label: 'Cyberpunk' },
  { id: 'space', label: 'Starfield' },
  { id: 'greenscreen', label: 'Chroma Green' },
];

const PHYSICS_MODES: Array<{ id: PrismaPhysicsMode; label: string }> = [
  { id: 'none', label: 'Static (Off)' },
  { id: 'gravity_drop', label: 'Gravity Drop' },
  { id: 'rigid_bounce', label: 'Rigid Bounce' },
  { id: 'spin_orbit', label: 'Spin Orbit' },
  { id: 'hover_float', label: 'Hover Float' },
];

const MOTION_PRESETS: Array<{ id: PrismaMotionPreset; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'turntable', label: 'Turntable 360' },
  { id: 'walk_cycle', label: 'Walk Cycle' },
  { id: 'wave_hello', label: 'Wave Hello' },
  { id: 'bounce_loop', label: 'Bounce Loop' },
  { id: 'hover_idle', label: 'Hover Idle' },
];

export const PrismaInspectorPanels: React.FC<PrismaInspectorPanelsProps> = ({
  selectedNode,
  lightingMood,
  aspectGuide,
  cameraFov,
  navMode,
  postProcess,
  sculptMode,
  onPatchNode,
  onResetTransform,
  onApplyMotionPreset,
  onChangeLightingMood,
  onChangeAspectGuide,
  onChangeCameraFov,
  onChangeNavMode,
  onChangePostProcess,
  onResetCamera,
}) => {
  const [tab, setTab] = useState<'transform' | 'material' | 'fx' | 'world'>('transform');
  const texInputRef = useRef<HTMLInputElement | null>(null);

  const modifiers: PrismaModifiers = {
    ...DEFAULT_PRISMA_MODIFIERS,
    ...(selectedNode?.modifiers || {}),
  };

  const updateModifiers = (patch: Partial<PrismaModifiers>) => {
    onPatchNode({ modifiers: { ...modifiers, ...patch } });
  };

  const updateVec = (
    key: 'position' | 'rotation' | 'scale',
    axis: 0 | 1 | 2,
    rawVal: string
  ) => {
    if (!selectedNode) return;
    const parsed = parseFloat(rawVal);
    if (!Number.isFinite(parsed)) return;
    const next: [number, number, number] = [...selectedNode[key]];
    next[axis] = key === 'scale' ? Math.max(0.05, parsed) : parsed;
    onPatchNode({ [key]: next });
  };

  const handleTextureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedNode) return;
    const isVideo = file.type.startsWith('video/');
    if (isVideo) {
      const objectUrl = URL.createObjectURL(file);
      onPatchNode({
        textureDataUrl: objectUrl,
        textureKind: 'video',
        materialPreset: 'custom',
      });
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onPatchNode({
            textureDataUrl: reader.result,
            textureKind: 'image',
            materialPreset: 'custom',
          });
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border-l border-slate-800 text-slate-100 select-none">
      {/* Inspector Tab Bar */}
      <div className="grid grid-cols-4 gap-1 p-2 border-b border-slate-800 shrink-0">
        {(
          [
            { id: 'transform', label: 'Model', icon: Wrench },
            { id: 'material', label: 'Shader', icon: Palette },
            { id: 'fx', label: 'Rig/FX', icon: Sparkles },
            { id: 'world', label: 'World', icon: Sun },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === 'transform' && (
          <>
            {!selectedNode ? (
              <p className="text-xs text-slate-400">Select an object in the scene or outliner.</p>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                    Transform
                  </span>
                  <button
                    type="button"
                    onClick={onResetTransform}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>

                {sculptMode && (
                  <div className="px-2.5 py-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-200">
                    Sculpt Mode active — drag directly over this mesh in the 3D viewport to deform vertices.
                  </div>
                )}

                {(['position', 'rotation', 'scale'] as const).map((prop) => (
                  <div key={prop} className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {prop === 'rotation' ? 'Rotation (deg)' : prop}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['X', 'Y', 'Z'] as const).map((axisLabel, idx) => (
                        <label
                          key={axisLabel}
                          className="flex items-center gap-1 px-1.5 py-1 rounded bg-slate-950 border border-slate-800 text-[11px]"
                        >
                          <span
                            className={`font-bold ${
                              idx === 0
                                ? 'text-rose-400'
                                : idx === 1
                                  ? 'text-emerald-400'
                                  : 'text-sky-400'
                            }`}
                          >
                            {axisLabel}
                          </span>
                          <input
                            type="number"
                            step={prop === 'rotation' ? 5 : 0.1}
                            value={Number(selectedNode[prop][idx].toFixed(2))}
                            onChange={(e) =>
                              updateVec(prop, idx as 0 | 1 | 2, e.target.value)
                            }
                            className="w-full bg-transparent text-slate-100 focus:outline-none text-right tabular-nums"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Blender Modifiers */}
                <div className="pt-3 border-t border-slate-800 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Blender Modifiers
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateModifiers({ smoothShading: !modifiers.smoothShading })}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        modifiers.smoothShading
                          ? 'bg-indigo-600/25 border-indigo-500/60 text-indigo-200'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {modifiers.smoothShading ? 'Shade: Smooth' : 'Shade: Flat'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateModifiers({ wireframe: !modifiers.wireframe })}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        modifiers.wireframe
                          ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-200'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      Wireframe {modifiers.wireframe ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Subdivide Surface</span>
                      <span className="font-mono text-indigo-300">Level {modifiers.subdivisions}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {[0, 1, 2].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => updateModifiers({ subdivisions: lvl })}
                          className={`py-1 rounded text-[11px] font-bold cursor-pointer ${
                            modifiers.subdivisions === lvl
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {lvl === 0 ? 'Base' : `${lvl}x Sub`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-400 mb-1">Mirror Axis</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['mirrorX', 'mirrorY', 'mirrorZ'] as const).map((mKey) => (
                        <button
                          key={mKey}
                          type="button"
                          onClick={() => updateModifiers({ [mKey]: !modifiers[mKey] })}
                          className={`py-1 rounded border text-[11px] font-bold cursor-pointer ${
                            modifiers[mKey]
                              ? 'bg-sky-600/30 border-sky-500 text-sky-200'
                              : 'bg-slate-800 border-slate-700 text-slate-400'
                          }`}
                        >
                          {mKey.replace('mirror', 'Mirror ')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] text-slate-400">Array Cloner</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['none', 'linear', 'radial'] as const).map((aType) => (
                        <button
                          key={aType}
                          type="button"
                          onClick={() => updateModifiers({ arrayType: aType })}
                          className={`py-1 rounded text-[10px] font-bold uppercase cursor-pointer ${
                            modifiers.arrayType === aType
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {aType}
                        </button>
                      ))}
                    </div>
                    {modifiers.arrayType !== 'none' && (
                      <div className="space-y-1.5 pt-1">
                        <label className="block text-[10px] text-slate-400">
                          Clones ({modifiers.arrayCount})
                          <input
                            type="range"
                            min={2}
                            max={10}
                            step={1}
                            value={modifiers.arrayCount}
                            onChange={(e) =>
                              updateModifiers({ arrayCount: parseInt(e.target.value, 10) })
                            }
                            className="w-full accent-indigo-500"
                          />
                        </label>
                        <label className="block text-[10px] text-slate-400">
                          Spacing ({modifiers.arraySpacing.toFixed(1)})
                          <input
                            type="range"
                            min={0.5}
                            max={5}
                            step={0.1}
                            value={modifiers.arraySpacing}
                            onChange={(e) =>
                              updateModifiers({ arraySpacing: parseFloat(e.target.value) })
                            }
                            className="w-full accent-indigo-500"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-1.5 border-t border-slate-800/80">
                    <label className="block text-[11px] text-slate-300">
                      <div className="flex justify-between mb-0.5">
                        <span className="text-slate-400">Twist Angle</span>
                        <span className="font-mono text-indigo-300">{Math.round(modifiers.twistDeg || 0)}°</span>
                      </div>
                      <input
                        type="range"
                        min={-360}
                        max={360}
                        step={5}
                        value={modifiers.twistDeg || 0}
                        onChange={(e) => updateModifiers({ twistDeg: parseFloat(e.target.value) })}
                        className="w-full accent-indigo-500"
                      />
                    </label>
                    <label className="block text-[11px] text-slate-300">
                      <div className="flex justify-between mb-0.5">
                        <span className="text-slate-400">Taper</span>
                        <span className="font-mono text-indigo-300">{(modifiers.taperAmount || 0).toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={-0.8}
                        max={1.2}
                        step={0.05}
                        value={modifiers.taperAmount || 0}
                        onChange={(e) => updateModifiers({ taperAmount: parseFloat(e.target.value) })}
                        className="w-full accent-indigo-500"
                      />
                    </label>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {tab === 'material' && (
          <>
            {!selectedNode ? (
              <p className="text-xs text-slate-400">Select a mesh to edit materials.</p>
            ) : (
              <>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Shader Presets
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PRISMA_MATERIAL_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onPatchNode({
                            color: preset.color,
                            metalness: preset.metalness,
                            roughness: preset.roughness,
                            clearcoat: preset.clearcoat,
                            emissive: preset.emissive,
                            emissiveIntensity: preset.emissiveIntensity,
                            transmission: preset.transmission,
                            opacity: preset.opacity,
                            textureKind: preset.textureKind,
                            textureDataUrl: undefined,
                            materialPreset: preset.id,
                          })
                        }
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          selectedNode.materialPreset === preset.id
                            ? 'bg-indigo-600/25 border-indigo-500 text-white'
                            : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/25"
                          style={{ backgroundColor: preset.color }}
                        />
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">Base Color</span>
                    <input
                      type="color"
                      value={selectedNode.color}
                      onChange={(e) =>
                        onPatchNode({ color: e.target.value, materialPreset: 'custom' })
                      }
                      className="w-9 h-7 rounded bg-transparent cursor-pointer"
                    />
                  </div>

                  {(
                    [
                      { key: 'metalness', label: 'Metalness', max: 1, step: 0.02 },
                      { key: 'roughness', label: 'Roughness', max: 1, step: 0.02 },
                      { key: 'clearcoat', label: 'Clearcoat', max: 1, step: 0.02 },
                      { key: 'transmission', label: 'Glass Transmission', max: 1, step: 0.02 },
                      { key: 'opacity', label: 'Opacity', max: 1, step: 0.02 },
                    ] as const
                  ).map((slider) => {
                    const val =
                      slider.key === 'transmission'
                        ? selectedNode.transmission ?? 0
                        : slider.key === 'opacity'
                          ? selectedNode.opacity ?? 1
                          : selectedNode[slider.key];
                    return (
                      <label key={slider.key} className="block text-[11px]">
                        <div className="flex justify-between text-slate-400 mb-0.5">
                          <span>{slider.label}</span>
                          <span className="font-mono text-slate-200">{val.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={slider.key === 'opacity' ? 0.05 : 0}
                          max={slider.max}
                          step={slider.step}
                          value={val}
                          onChange={(e) =>
                            onPatchNode({
                              [slider.key]: parseFloat(e.target.value),
                              materialPreset: 'custom',
                            })
                          }
                          className="w-full accent-indigo-500"
                        />
                      </label>
                    );
                  })}

                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-300">Emissive Glow</span>
                      <input
                        type="color"
                        value={selectedNode.emissive}
                        onChange={(e) => onPatchNode({ emissive: e.target.value })}
                        className="w-9 h-7 rounded bg-transparent cursor-pointer"
                      />
                    </div>
                    <label className="block text-[11px]">
                      <div className="flex justify-between text-slate-400 mb-0.5">
                        <span>Glow Intensity</span>
                        <span className="font-mono text-slate-200">
                          {selectedNode.emissiveIntensity.toFixed(1)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={4}
                        step={0.1}
                        value={selectedNode.emissiveIntensity}
                        onChange={(e) =>
                          onPatchNode({ emissiveIntensity: parseFloat(e.target.value) })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </label>
                  </div>

                  {/* Image & Video Texture Uploader */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Image & Video Texture
                    </div>
                    <input
                      ref={texInputRef}
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleTextureUpload}
                      className="hidden"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => texInputRef.current?.click()}
                        className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Wrap Photo / Video
                      </button>
                      {(selectedNode.textureDataUrl || selectedNode.textureKind) && (
                        <button
                          type="button"
                          onClick={() =>
                            onPatchNode({ textureDataUrl: undefined, textureKind: undefined })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/40 text-xs font-semibold text-slate-300 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    {selectedNode.textureKind && (
                      <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                        {selectedNode.textureKind === 'video' ? (
                          <Video className="w-3.5 h-3.5" />
                        ) : (
                          <ImageIcon className="w-3.5 h-3.5" />
                        )}
                        Active texture: {selectedNode.textureKind.replace('procedural_', '')}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {tab === 'fx' && (
          <>
            {!selectedNode ? (
              <p className="text-xs text-slate-400">Select an object, light, or particle emitter.</p>
            ) : (
              <div className="space-y-4">
                {selectedNode.kind === 'light' && selectedNode.lightConfig && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5" />
                      Light Settings
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(['point', 'spot', 'directional', 'area'] as PrismaLightType[]).map((lt) => (
                        <button
                          key={lt}
                          type="button"
                          onClick={() =>
                            onPatchNode({
                              lightConfig: { ...selectedNode.lightConfig!, lightType: lt },
                            })
                          }
                          className={`py-1 rounded text-[10px] font-bold uppercase cursor-pointer ${
                            selectedNode.lightConfig!.lightType === lt
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {lt === 'directional' ? 'Sun' : lt}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span>Light Color</span>
                      <input
                        type="color"
                        value={selectedNode.lightConfig.color}
                        onChange={(e) =>
                          onPatchNode({
                            color: e.target.value,
                            emissive: e.target.value,
                            lightConfig: { ...selectedNode.lightConfig!, color: e.target.value },
                          })
                        }
                        className="w-8 h-6 bg-transparent cursor-pointer"
                      />
                    </div>
                    <label className="block text-[11px]">
                      <div className="flex justify-between text-slate-300 mb-0.5">
                        <span>Intensity</span>
                        <span>{selectedNode.lightConfig.intensity.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={8}
                        step={0.2}
                        value={selectedNode.lightConfig.intensity}
                        onChange={(e) =>
                          onPatchNode({
                            lightConfig: {
                              ...selectedNode.lightConfig!,
                              intensity: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-amber-400"
                      />
                    </label>
                    <label className="flex items-center justify-between text-[11px] cursor-pointer">
                      <span>Real-time Shadows</span>
                      <input
                        type="checkbox"
                        checked={selectedNode.lightConfig.castShadow}
                        onChange={(e) =>
                          onPatchNode({
                            lightConfig: {
                              ...selectedNode.lightConfig!,
                              castShadow: e.target.checked,
                            },
                          })
                        }
                        className="accent-amber-400"
                      />
                    </label>
                  </div>
                )}

                {selectedNode.kind === 'particle' && selectedNode.particleConfig && (
                  <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/30 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-orange-300 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" />
                      Particle Emitter FX
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['fire', 'smoke', 'rain', 'snow', 'sparks', 'confetti'] as PrismaParticleEffect[]).map(
                        (fx) => (
                          <button
                            key={fx}
                            type="button"
                            onClick={() =>
                              onPatchNode({
                                particleConfig: { ...selectedNode.particleConfig!, effect: fx },
                              })
                            }
                            className={`py-1 rounded text-[10px] font-bold uppercase cursor-pointer ${
                              selectedNode.particleConfig!.effect === fx
                                ? 'bg-orange-500 text-white'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {fx}
                          </button>
                        )
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span>Particle Tint</span>
                      <input
                        type="color"
                        value={selectedNode.particleConfig.color}
                        onChange={(e) =>
                          onPatchNode({
                            color: e.target.value,
                            emissive: e.target.value,
                            particleConfig: {
                              ...selectedNode.particleConfig!,
                              color: e.target.value,
                            },
                          })
                        }
                        className="w-8 h-6 bg-transparent cursor-pointer"
                      />
                    </div>
                    <label className="block text-[11px]">
                      <div className="flex justify-between text-slate-300 mb-0.5">
                        <span>Emission Rate</span>
                        <span>{selectedNode.particleConfig.rate}/s</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={120}
                        step={5}
                        value={selectedNode.particleConfig.rate}
                        onChange={(e) =>
                          onPatchNode({
                            particleConfig: {
                              ...selectedNode.particleConfig!,
                              rate: parseInt(e.target.value, 10),
                            },
                          })
                        }
                        className="w-full accent-orange-400"
                      />
                    </label>
                  </div>
                )}

                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Motion & Animation Clips
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MOTION_PRESETS.map((mp) => (
                      <button
                        key={mp.id}
                        type="button"
                        onClick={() => onApplyMotionPreset(mp.id)}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          (selectedNode.motionPreset || 'none') === mp.id
                            ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {mp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Live Physics Preset
                  </div>
                  <div className="space-y-1">
                    {PHYSICS_MODES.map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => onPatchNode({ physicsMode: pm.id })}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          (selectedNode.physicsMode || 'none') === pm.id
                            ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'world' && (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Environment & Sky
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {LIGHTING_MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeLightingMood(m.id)}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      lightingMood === m.id
                        ? 'bg-indigo-600 text-white border-indigo-400'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Post-Processing
              </div>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span>Bloom / Glow</span>
                <input
                  type="checkbox"
                  checked={postProcess.bloom}
                  onChange={(e) => onChangePostProcess({ bloom: e.target.checked })}
                  className="accent-indigo-500"
                />
              </label>
              {postProcess.bloom && (
                <label className="block text-[11px]">
                  <div className="flex justify-between text-slate-400">
                    <span>Bloom Strength</span>
                    <span>{postProcess.bloomStrength.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1.8}
                    step={0.05}
                    value={postProcess.bloomStrength}
                    onChange={(e) =>
                      onChangePostProcess({ bloomStrength: parseFloat(e.target.value) })
                    }
                    className="w-full accent-indigo-500"
                  />
                </label>
              )}
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span>Ambient Occlusion Look</span>
                <input
                  type="checkbox"
                  checked={postProcess.ao}
                  onChange={(e) => onChangePostProcess({ ao: e.target.checked })}
                  className="accent-indigo-500"
                />
              </label>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span>Cinema Vignette</span>
                <input
                  type="checkbox"
                  checked={postProcess.vignette}
                  onChange={(e) => onChangePostProcess({ vignette: e.target.checked })}
                  className="accent-indigo-500"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-sky-400" />
                  Camera & Viewfinder
                </span>
                <button
                  type="button"
                  onClick={onResetCamera}
                  className="text-[10px] font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  Reset View
                </button>
              </div>
              <label className="block text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>Lens FOV</span>
                  <span>{cameraFov}°</span>
                </div>
                <input
                  type="range"
                  min={22}
                  max={90}
                  step={1}
                  value={cameraFov}
                  onChange={(e) => onChangeCameraFov(parseInt(e.target.value, 10))}
                  className="w-full accent-sky-500"
                />
              </label>
              <div>
                <div className="text-[11px] text-slate-400 mb-1">Aspect Ratio Frame</div>
                <div className="grid grid-cols-4 gap-1">
                  {(['none', '16:9', '9:16', '1:1'] as PrismaAspectGuide[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => onChangeAspectGuide(g)}
                      className={`py-1 rounded text-[10px] font-bold cursor-pointer ${
                        aspectGuide === g
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {g === 'none' ? 'Free' : g}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 mb-1">Viewport Navigation</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeNavMode('orbit')}
                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      navMode === 'orbit'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Orbit Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeNavMode('fly')}
                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      navMode === 'fly'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Fly (WASD)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
