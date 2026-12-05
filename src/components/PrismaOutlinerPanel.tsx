import React, { useState } from 'react';
import {
  Box,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Flame,
  FolderTree,
  Layers,
  Lightbulb,
  Lock,
  Merge,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Unlock,
  UserPlus,
  Video,
} from 'lucide-react';
import {
  PRISMA_PRESETS,
  PRISMA_SHAPE_CATALOG,
  type PrismaLightType,
  type PrismaParticleEffect,
  type PrismaPresetId,
  type PrismaPrimitiveShape,
  type PrismaSceneNode,
} from '../utils/prismaStudioLogic';

interface PrismaOutlinerPanelProps {
  nodes: PrismaSceneNode[];
  selectedId: string;
  onSelectNode: (id: string) => void;
  onRenameNode: (id: string, name: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onDuplicateNode: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onSetParent: (id: string, parentId: string | null) => void;
  onMergeGroup: (parentId: string) => void;
  onAddShape: (shape: PrismaPrimitiveShape) => void;
  onAddCharacter: () => void;
  onAddGroup: () => void;
  onAddCamera: () => void;
  onAddLight: (lightType: PrismaLightType) => void;
  onAddParticle: (effect: PrismaParticleEffect) => void;
  onLoadPreset: (preset: PrismaPresetId) => void;
}

const LIGHT_TYPES: Array<{ id: PrismaLightType; label: string }> = [
  { id: 'point', label: 'Point' },
  { id: 'spot', label: 'Spot' },
  { id: 'directional', label: 'Sun' },
  { id: 'area', label: 'Area' },
];

const PARTICLE_TYPES: Array<{ id: PrismaParticleEffect; label: string }> = [
  { id: 'fire', label: 'Fire' },
  { id: 'smoke', label: 'Smoke' },
  { id: 'rain', label: 'Rain' },
  { id: 'snow', label: 'Snow' },
  { id: 'sparks', label: 'Sparks' },
  { id: 'confetti', label: 'Confetti' },
];

export const PrismaOutlinerPanel: React.FC<PrismaOutlinerPanelProps> = ({
  nodes,
  selectedId,
  onSelectNode,
  onRenameNode,
  onToggleVisibility,
  onToggleLock,
  onDuplicateNode,
  onDeleteNode,
  onSetParent,
  onMergeGroup,
  onAddShape,
  onAddCharacter,
  onAddGroup,
  onAddCamera,
  onAddLight,
  onAddParticle,
  onLoadPreset,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [addSection, setAddSection] = useState<'mesh' | 'char_fx' | 'kits'>('mesh');

  const selectedNode = nodes.find((n) => n.id === selectedId) || null;
  const selectedHasChildren = selectedNode
    ? nodes.some((n) => n.parentId === selectedNode.id)
    : false;

  const query = searchQuery.trim().toLowerCase();

  // Build ordered hierarchical list with depth
  const orderedTree: Array<{ node: PrismaSceneNode; depth: number }> = [];
  if (query) {
    nodes
      .filter((n) => n.name.toLowerCase().includes(query) || n.shape.toLowerCase().includes(query))
      .forEach((n) => orderedTree.push({ node: n, depth: 0 }));
  } else {
    const visited = new Set<string>();
    const nodeIds = new Set(nodes.map((n) => n.id));
    const pushRecursive = (node: PrismaSceneNode, depth: number) => {
      if (visited.has(node.id)) return;
      visited.add(node.id);
      orderedTree.push({ node, depth: Math.min(depth, 4) });
      nodes
        .filter((child) => child.parentId === node.id)
        .forEach((child) => pushRecursive(child, depth + 1));
    };
    nodes
      .filter((n) => !n.parentId || !nodeIds.has(n.parentId))
      .forEach((root) => pushRecursive(root, 0));
    nodes.forEach((n) => {
      if (!visited.has(n.id)) pushRecursive(n, 0);
    });
  }

  const commitRename = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) onRenameNode(id, trimmed);
    setEditingId(null);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800 text-slate-100 select-none">
      {/* Add Studio Elements Tabs */}
      <div className="p-2.5 border-b border-slate-800 space-y-2 shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-indigo-400" />
            Add To Scene
          </span>
          <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px]">
            {(['mesh', 'char_fx', 'kits'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setAddSection(tab)}
                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                  addSection === tab
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'mesh' ? 'Mesh' : tab === 'char_fx' ? 'Rig & FX' : 'Kits'}
              </button>
            ))}
          </div>
        </div>

        {addSection === 'mesh' && (
          <div className="grid grid-cols-3 gap-1">
            {PRISMA_SHAPE_CATALOG.map((item) => (
              <button
                key={item.shape}
                type="button"
                onClick={() => onAddShape(item.shape)}
                className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-indigo-600/30 border border-slate-700/80 hover:border-indigo-500/60 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <Box className="w-3 h-3 text-indigo-400 shrink-0" />
                {item.label}
              </button>
            ))}
          </div>
        )}

        {addSection === 'char_fx' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onAddCharacter}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/40 text-[11px] font-semibold text-indigo-200 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-indigo-300" />
                Humanoid Rig
              </button>
              <button
                type="button"
                onClick={onAddGroup}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
              >
                <FolderTree className="w-3.5 h-3.5 text-amber-400" />
                Empty Group
              </button>
            </div>
            <button
              type="button"
              onClick={onAddCamera}
              className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-[11px] font-semibold text-sky-200 cursor-pointer"
            >
              <Video className="w-3.5 h-3.5 text-sky-300" />
              + Camera Rig
            </button>
            <div>
              <p className="text-[10px] font-semibold text-slate-400 mb-1 flex items-center gap-1">
                <Lightbulb className="w-3 h-3 text-amber-400" />
                Studio Lights
              </p>
              <div className="grid grid-cols-4 gap-1">
                {LIGHT_TYPES.map((lt) => (
                  <button
                    key={lt.id}
                    type="button"
                    onClick={() => onAddLight(lt.id)}
                    className="px-1.5 py-1 rounded bg-slate-800/80 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-500/50 text-[10px] font-semibold text-amber-200 cursor-pointer"
                  >
                    {lt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-slate-400 mb-1 flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-400" />
                Particle Emitters
              </p>
              <div className="grid grid-cols-3 gap-1">
                {PARTICLE_TYPES.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => onAddParticle(pt.id)}
                    className="px-1.5 py-1 rounded bg-slate-800/80 hover:bg-orange-500/20 border border-slate-700 hover:border-orange-500/50 text-[10px] font-semibold text-orange-200 cursor-pointer"
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {addSection === 'kits' && (
          <div className="space-y-1">
            {PRISMA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLoadPreset(preset.id)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-indigo-600/25 border border-slate-700/80 hover:border-indigo-500/50 text-left cursor-pointer"
              >
                <div>
                  <div className="text-[11px] font-semibold text-slate-100">{preset.label}</div>
                  <div className="text-[10px] text-slate-400">{preset.description}</div>
                </div>
                <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Outliner Search & Hierarchy */}
      <div className="p-2.5 flex-1 min-h-0 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            Outliner ({nodes.length})
          </span>
          {selectedNode && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Duplicate Selected (Ctrl+D)"
                onClick={() => onDuplicateNode(selectedNode.id)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Delete Selected"
                onClick={() => onDeleteNode(selectedNode.id)}
                disabled={nodes.length <= 1}
                className="p-1 rounded bg-slate-800 hover:bg-rose-600/40 text-slate-300 hover:text-rose-200 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter objects, lights..."
            className="w-full pl-7 pr-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
          {orderedTree.map(({ node, depth }) => {
            const isSelected = node.id === selectedId;
            const isVisible = node.visible !== false;
            const isLocked = Boolean(node.locked);
            const hasParent = Boolean(node.parentId);

            return (
              <div
                key={node.id}
                onClick={() => onSelectNode(node.id)}
                onDoubleClick={() => {
                  setEditingId(node.id);
                  setDraftName(node.name);
                }}
                style={{ paddingLeft: `${8 + depth * 12}px` }}
                className={`group flex items-center justify-between pr-1.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-600/25 border border-indigo-500/60 text-white'
                    : 'border border-transparent text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {hasParent && depth > 0 && (
                    <ChevronRight className="w-3 h-3 text-slate-500 shrink-0" />
                  )}
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                    style={{
                      backgroundColor:
                        node.kind === 'light'
                          ? node.lightConfig?.color || '#FEF08A'
                          : node.kind === 'particle'
                            ? node.particleConfig?.color || '#F97316'
                            : node.kind === 'camera'
                              ? '#38BDF8'
                              : node.kind === 'group'
                                ? '#F59E0B'
                                : node.color,
                    }}
                  />
                  {editingId === node.id ? (
                    <input
                      autoFocus
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={() => commitRename(node.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(node.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full px-1 py-0.5 rounded bg-slate-950 border border-indigo-500 text-xs text-white focus:outline-none"
                    />
                  ) : (
                    <span
                      className={`truncate font-medium ${!isVisible ? 'opacity-45 line-through' : ''}`}
                      title="Double-click to rename"
                    >
                      {node.name}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    title={isVisible ? 'Hide object' : 'Show object'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVisibility(node.id);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                  >
                    {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-500" />}
                  </button>
                  <button
                    type="button"
                    title={isLocked ? 'Unlock selection' : 'Lock transform'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLock(node.id);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-amber-300 cursor-pointer"
                  >
                    {isLocked ? (
                      <Lock className="w-3 h-3 text-amber-400" />
                    ) : (
                      <Unlock className="w-3 h-3 opacity-50 group-hover:opacity-100" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Parenting & Boolean Merge Footer */}
        {selectedNode && (
          <div className="pt-2 border-t border-slate-800 space-y-1.5 shrink-0">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Parent Hierarchy
              <select
                value={selectedNode.parentId || ''}
                onChange={(e) => onSetParent(selectedNode.id, e.target.value || null)}
                className="mt-1 w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="">None (World Root)</option>
                {nodes
                  .filter((candidate) => candidate.id !== selectedNode.id)
                  .map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.name}
                    </option>
                  ))}
              </select>
            </label>
            {selectedHasChildren && (
              <button
                type="button"
                onClick={() => onMergeGroup(selectedNode.id)}
                className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 cursor-pointer"
              >
                <Merge className="w-3.5 h-3.5" />
                Boolean Merge Children
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
