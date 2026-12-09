import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Download,
  ExternalLink,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchAssetLibraryStatus,
  fetchFreeAssetGlbBuffer,
  searchFreeBlendSwapAssets,
  searchFreeSketchfabAssets,
  type AssetLibraryStatus,
} from '../utils/apiClient';
import type { FreeAssetItem, FreeAssetSource } from '../utils/assetLibraryLogic';
import type { StudioAssetSlotKey } from '../types/nexora';

export interface FreeAssetLibraryModalProps {
  open: boolean;
  onClose: () => void;
  onImportGlb: (buffer: ArrayBuffer, item: FreeAssetItem, targetSlot?: StudioAssetSlotKey) => void;
  contextLabel?: string;
  targetSlot?: StudioAssetSlotKey;
  onTargetSlotChange?: (slot: StudioAssetSlotKey) => void;
  initialQuery?: string;
}

const SLOT_OPTIONS: Array<{ key: StudioAssetSlotKey; label: string; sampleQuery: string }> = [
  { key: 'vehicle', label: 'Vehicle / Car', sampleQuery: 'sports car' },
  { key: 'hero', label: 'Hero / Player', sampleQuery: 'cyberpunk character' },
  { key: 'enemy', label: 'Enemy / Rival', sampleQuery: 'police car' },
  { key: 'prop', label: 'Showcase / Prop', sampleQuery: 'luxury watch' },
];

const QUICK_SEARCH_CHIPS = [
  'Sports Car',
  'Sci-Fi Robot',
  'Medieval House',
  'Space Fighter',
  'Treehouse',
  'Dragon',
];

export const FreeAssetLibraryModal: React.FC<FreeAssetLibraryModalProps> = ({
  open,
  onClose,
  onImportGlb,
  contextLabel = '3D Scene',
  targetSlot,
  onTargetSlotChange,
  initialQuery,
}) => {
  const [source, setSource] = useState<FreeAssetSource>('sketchfab');
  const [query, setQuery] = useState(initialQuery || 'sports car');
  const [items, setItems] = useState<FreeAssetItem[]>([]);
  const [status, setStatus] = useState<AssetLibraryStatus | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const refreshStatus = useCallback(() => {
    fetchAssetLibraryStatus()
      .then(setStatus)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    refreshStatus();
    setErrorMsg(null);
    if (initialQuery && initialQuery.trim()) {
      setQuery(initialQuery.trim());
    }
  }, [open, refreshStatus, initialQuery]);

  const handleSearch = async (customQuery?: string, overrideSource?: FreeAssetSource) => {
    const activeSource = overrideSource ?? source;
    const q = (customQuery ?? query).trim();
    if (!q) return;

    setIsSearching(true);
    setErrorMsg(null);
    setHasSearched(true);

    try {
      if (activeSource === 'sketchfab') {
        const res = await searchFreeSketchfabAssets(q);
        setItems(res.items);
      } else {
        const res = await searchFreeBlendSwapAssets(q);
        setItems(res.items);
        if (res.quota) {
          setStatus((prev) =>
            prev
              ? { ...prev, blendswapQuota: res.quota }
              : {
                  sketchfabConfigured: false,
                  blendswapConfigured: true,
                  blendswapQuota: res.quota,
                }
          );
        }
      }
    } catch (err) {
      setItems([]);
      setErrorMsg(err instanceof Error ? err.message : 'Asset search failed.');
      refreshStatus();
    } finally {
      setIsSearching(false);
    }
  };

  const handleImportClick = async (item: FreeAssetItem) => {
    setImportingId(item.id);
    setErrorMsg(null);
    try {
      const buffer = await fetchFreeAssetGlbBuffer(item);
      onImportGlb(buffer, item, targetSlot);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not download and parse this 3D .GLB asset.'
      );
    } finally {
      setImportingId(null);
    }
  };

  const handleLocalGlbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const buffer = await file.arrayBuffer();
      const customItem: FreeAssetItem = {
        id: `local_${Date.now()}`,
        source: 'sketchfab',
        name: file.name.replace(/\.(glb|gltf)$/i, ''),
        author: 'Local Upload',
        thumbnailUrl: '',
        viewerUrl: '',
        license: 'Local GLB',
        vertexCount: 0,
        faceCount: 0,
        downloadable: true,
        isFree: true,
        tags: [],
      };
      onImportGlb(buffer, customItem, targetSlot);
      onClose();
    } catch {
      setErrorMsg('Could not read the selected .GLB file.');
    } finally {
      e.target.value = '';
    }
  };

  if (!open) return null;

  const remainingBlendSwap = status?.blendswapQuota?.remaining ?? 5;
  const limitBlendSwap = status?.blendswapQuota?.limit ?? 5;
  const isSourceConfigured =
    source === 'sketchfab'
      ? status?.sketchfabConfigured !== false
      : status?.blendswapConfigured !== false;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="free-asset-library-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400">
              <Box className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 id="free-asset-library-title" className="truncate text-sm font-bold text-white">
                Free 3D Asset Library · {contextLabel}
              </h2>
              <p className="truncate text-[11px] text-slate-400">
                Verified free downloadable models only — paid store assets are automatically filtered out
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Free 3D Asset Library"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Source Selector & Search */}
        <div className="space-y-3 border-b border-slate-800 bg-slate-950/40 px-4 py-3">
          {targetSlot && onTargetSlotChange && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Target 3D Slot">
                <span className="text-[11px] font-medium text-slate-400 mr-1">Replace slot:</span>
                {SLOT_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      onTargetSlotChange(opt.key);
                      setQuery(opt.sampleQuery);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      targetSlot === opt.key
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                        : 'border border-slate-700 bg-slate-800/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-indigo-500 cursor-pointer whitespace-nowrap">
                <Download className="h-3 w-3" />
                <span>Upload .GLB</span>
                <input type="file" accept=".glb" onChange={handleLocalGlbUpload} className="hidden" />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="3D Asset Source" className="flex items-center gap-1.5">
              <button
                type="button"
                role="tab"
                aria-selected={source === 'sketchfab'}
                onClick={() => {
                  setSource('sketchfab');
                  setErrorMsg(null);
                  setItems([]);
                  setHasSearched(false);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  source === 'sketchfab'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Sketchfab (Free Only)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={source === 'blendswap'}
                onClick={() => {
                  setSource('blendswap');
                  setErrorMsg(null);
                  setItems([]);
                  setHasSearched(false);
                }}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  source === 'blendswap'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>BlendSwap MCP</span>
                <span className="rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-mono text-amber-300">
                  {remainingBlendSwap}/{limitBlendSwap} free today
                </span>
              </button>
            </div>

            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Free CC Only · Zero Paid Assets
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search free 3D models"
                placeholder={
                  source === 'sketchfab'
                    ? 'Search free Sketchfab .GLB models (e.g. cyber car, knight, tree)...'
                    : 'Search BlendSwap free models (uses 1 of 5 daily calls)...'
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !query.trim() || (source === 'blendswap' && remainingBlendSwap <= 0)}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-45 cursor-pointer"
            >
              {isSearching ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Search Free</span>
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setQuery(chip);
                  handleSearch(chip);
                }}
                disabled={isSearching || (source === 'blendswap' && remainingBlendSwap <= 0)}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-indigo-500 hover:text-white disabled:opacity-40 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {status && !isSourceConfigured && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              {source === 'sketchfab'
                ? 'SKETCHFAB_API_TOKEN is not set on the server yet. Add SKETCHFAB_API_TOKEN in AI Studio Settings > Secrets to search and import free Sketchfab models.'
                : 'BLENDSWAP_API_KEY is not set on the server yet. Add BLENDSWAP_API_KEY in AI Studio Settings > Secrets (capped at 5 free requests per day).'}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {!hasSearched && !errorMsg && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 py-10 text-center">
              <Box className="h-8 w-8 text-indigo-400 mb-2" />
              <p className="text-sm font-semibold text-slate-200">
                Search Free 3D Models for your {contextLabel}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Pick a starter tag or type any object name above to load real free .GLB meshes directly into Three.js.
              </p>
            </div>
          )}

          {hasSearched && !isSearching && items.length === 0 && !errorMsg && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
              No free downloadable models matched "{query}". Try another search term.
            </div>
          )}

          {items.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {items.map((item) => {
                const isImporting = importingId === item.id;
                return (
                  <div
                    key={`${item.source}_${item.id}`}
                    className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70"
                  >
                    <div className="relative h-32 w-full bg-slate-900">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-600">
                          <Box className="h-8 w-8" />
                        </div>
                      )}
                      <span className="absolute left-2 top-2 rounded-md bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        FREE · {item.license}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3 gap-2">
                      <div>
                        <h3 className="truncate text-xs font-bold text-slate-100" title={item.name}>
                          {item.name}
                        </h3>
                        <p className="truncate text-[11px] text-slate-400">
                          by {item.author}
                          {item.vertexCount > 0 ? ` · ${Math.round(item.vertexCount / 100) / 10}k verts` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleImportClick(item)}
                          disabled={
                            isImporting ||
                            (item.source === 'blendswap' && !item.downloadUrl)
                          }
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500 disabled:opacity-45 cursor-pointer"
                        >
                          {isImporting ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Loading GLB...</span>
                            </>
                          ) : (
                            <>
                              <Download className="h-3.5 w-3.5" />
                              <span>Import 3D</span>
                            </>
                          )}
                        </button>
                        {item.viewerUrl && (
                          <a
                            href={item.viewerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${item.name} page`}
                            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
