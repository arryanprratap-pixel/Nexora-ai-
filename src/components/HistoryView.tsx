import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookMarked,
  Code2,
  Copy,
  Film,
  Gamepad2,
  Globe,
  History,
  Image as ImageIcon,
  MessageSquare,
  Music,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  deleteCloudHistoryItem,
  loadCloudHistoryItems,
  type CloudHistoryRecord,
} from '../firebase';
import {
  buildUnifiedHistory,
  deleteHistoryEntry,
  filterUnifiedHistory,
  loadAllHistoryStores,
  type HistoryCategory,
  type UnifiedHistoryItem,
} from '../utils/creationHistory';
import type {
  ChatSession,
  EditorLaunchPayload,
  GeneratedArtwork,
  GeneratedGameProject,
  PublishedGithubSite,
  SavedCodingProject,
  ToolId,
  VideoStoryboard,
} from '../types/nexora';

interface HistoryViewProps {
  sessions: ChatSession[];
  firebaseUser?: User | null;
  onSelectChatSession: (id: string) => void;
  onOpenGameProject: (projectId: string) => void;
  onOpenVideoStoryboard: (board: VideoStoryboard) => void;
  onEditInStudio?: (payload: Omit<EditorLaunchPayload, 'nonce'>) => void;
  onSwitchTool: (tool: ToolId) => void;
  onDeleteChatSession: (id: string) => void;
}

const FILTER_TABS: Array<{ id: HistoryCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'game', label: '3D Games & Scripts' },
  { id: 'video', label: '3D Videos' },
  { id: 'published', label: 'GitHub Sites' },
  { id: 'chat', label: 'AI Chats' },
  { id: 'image', label: 'Images' },
  { id: 'music', label: 'Music' },
  { id: 'ebook', label: 'Books & KDP' },
  { id: 'coding', label: 'Code' },
  { id: 'tts', label: 'Voice' },
];

function getCategoryIcon(cat: Exclude<HistoryCategory, 'all'>) {
  switch (cat) {
    case 'game':
      return Gamepad2;
    case 'video':
      return Film;
    case 'published':
      return Globe;
    case 'image':
      return ImageIcon;
    case 'music':
      return Music;
    case 'ebook':
      return BookMarked;
    case 'coding':
      return Code2;
    case 'tts':
      return Volume2;
    case 'chat':
    default:
      return MessageSquare;
  }
}

function formatHistoryDate(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return 'Recent';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return 'Recent';
  }
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  firebaseUser,
  onSelectChatSession,
  onOpenGameProject,
  onOpenVideoStoryboard,
  onEditInStudio,
  onSwitchTool,
  onDeleteChatSession,
}) => {
  const [category, setCategory] = useState<HistoryCategory>('all');
  const [query, setQuery] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cloudItems, setCloudItems] = useState<CloudHistoryRecord[]>([]);

  useEffect(() => {
    const onFocus = () => setRefreshTick((t) => t + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  useEffect(() => {
    if (!firebaseUser?.emailVerified) {
      setCloudItems([]);
      return;
    }
    loadCloudHistoryItems(firebaseUser)
      .then(setCloudItems)
      .catch(() => {});
  }, [firebaseUser, refreshTick]);

  const allItems = useMemo(() => {
    const stores = loadAllHistoryStores();
    const localItems = buildUnifiedHistory({
      ...stores,
      chats: sessions,
    });
    const seen = new Set(localItems.map((item) => item.rawId));
    const extras: UnifiedHistoryItem[] = cloudItems
      .filter((c) => !seen.has(c.id))
      .map((c) => ({
        id: `cloud_${c.category}_${c.id}`,
        rawId: c.id,
        category: c.category,
        title: c.title,
        subtitle: `${c.subtitle} · Cloud Synced`,
        timestamp: c.updatedAtMs || c.createdAtMs,
        searchableText: `${c.title} ${c.subtitle} ${c.prompt || ''} ${c.summary || ''}`.toLowerCase(),
        payload: {
          id: c.id,
          title: c.title,
          summary: c.summary || c.subtitle,
          prompt: c.prompt || '',
          createdAt: c.createdAtMs,
          updatedAt: c.updatedAtMs,
        } as unknown as UnifiedHistoryItem['payload'],
      }));
    return [...localItems, ...extras].sort((a, b) => b.timestamp - a.timestamp);
  }, [sessions, cloudItems, refreshTick]);

  const filteredItems = useMemo(
    () => filterUnifiedHistory(allItems, category, query),
    [allItems, category, query]
  );

  const counts = useMemo(() => {
    const map: Record<HistoryCategory, number> = {
      all: allItems.length,
      game: 0,
      video: 0,
      published: 0,
      chat: 0,
      image: 0,
      music: 0,
      ebook: 0,
      coding: 0,
      tts: 0,
    };
    for (const item of allItems) {
      map[item.category] = (map[item.category] || 0) + 1;
    }
    return map;
  }, [allItems]);

  const handleOpenItem = (item: UnifiedHistoryItem) => {
    switch (item.category) {
      case 'game': {
        const game = item.payload as GeneratedGameProject;
        onOpenGameProject(game.id);
        break;
      }
      case 'video': {
        const board = item.payload as VideoStoryboard;
        onOpenVideoStoryboard(board);
        break;
      }
      case 'chat': {
        onSelectChatSession(item.rawId);
        onSwitchTool('chat');
        break;
      }
      case 'published': {
        const pub = item.payload as PublishedGithubSite;
        if (pub.sourceProjectId) {
          onOpenGameProject(pub.sourceProjectId);
        } else {
          onSwitchTool('game');
        }
        break;
      }
      case 'image':
        onSwitchTool('image');
        break;
      case 'music':
        onSwitchTool('music');
        break;
      case 'ebook':
        onSwitchTool('ebook');
        break;
      case 'coding':
        onSwitchTool('coding');
        break;
      case 'tts':
        onSwitchTool('tts');
        break;
    }
  };

  const handleCopyItem = async (item: UnifiedHistoryItem) => {
    let textToCopy = '';
    if (item.category === 'game') {
      const g = item.payload as GeneratedGameProject;
      textToCopy =
        g.html ||
        g.files?.map((f) => `// === ${f.path} ===\n${f.content}`).join('\n\n') ||
        '';
    } else if (item.category === 'coding') {
      textToCopy = (item.payload as SavedCodingProject).result || '';
    } else if (item.category === 'published') {
      textToCopy = (item.payload as PublishedGithubSite).pagesUrl || '';
    } else if (item.category === 'video') {
      const v = item.payload as VideoStoryboard;
      textToCopy = `${v.title}\n` + v.scenes.map((s) => `- ${s.title}: ${s.narration}`).join('\n');
    } else if (item.category === 'chat') {
      const c = item.payload as ChatSession;
      textToCopy = c.messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n\n');
    }

    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1600);
  };

  const handleDelete = (item: UnifiedHistoryItem) => {
    if (item.category === 'chat') {
      onDeleteChatSession(item.rawId);
    } else {
      deleteHistoryEntry(item.category, item.rawId);
    }
    if (firebaseUser?.emailVerified) {
      void deleteCloudHistoryItem(firebaseUser, item.rawId);
    }
    setRefreshTick((t) => t + 1);
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Clean Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
              <History className="h-5 w-5 text-indigo-500 dark:text-cyan-400" />
              <span>Creation History</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {allItems.length} total creations · {counts.game} 3D builds · {counts.video} videos · {counts.published} published sites
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games, scripts, chats..."
              aria-label="Search creation history"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#101726] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter creations by type"
          className="flex flex-wrap items-center gap-1.5"
        >
          {FILTER_TABS.map((tab) => {
            const active = category === tab.id;
            const count = counts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                  active
                    ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-cyan-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#101726] dark:text-slate-400 dark:hover:bg-slate-800/70'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* List / Empty States */}
        {allItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/50 p-10 text-center dark:border-slate-800 dark:bg-[#101726]/40">
            <History className="mx-auto h-9 w-9 text-slate-400 dark:text-slate-600" />
            <h2 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
              Your creation history is empty
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Games, Unity/Roblox/Blender scripts, 3D videos, artworks, chats, and GitHub published websites will appear here automatically.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onSwitchTool('game')}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Open 3D Game & Scene Studio
              </button>
              <button
                type="button"
                onClick={() => onSwitchTool('video')}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                Open AI Video Studio
              </button>
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#101726]">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No creations match your filter or search query.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setQuery('');
              }}
              className="mt-3 rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:text-cyan-400 dark:hover:bg-slate-800"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#101726]">
            {filteredItems.map((item) => {
              const Icon = getCategoryIcon(item.category);
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:gap-3 dark:hover:bg-slate-900/50"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-cyan-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.subtitle} · {formatHistoryDate(item.timestamp)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 pl-12 sm:pl-0">
                    {item.externalUrl && (
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                      >
                        <span>Visit Site</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Open
                    </button>
                    {onEditInStudio &&
                      (item.category === 'video' ||
                        item.category === 'game' ||
                        item.category === 'coding' ||
                        (item.category === 'image' && Boolean((item.payload as GeneratedArtwork).imageUrl))) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (item.category === 'video') {
                              onEditInStudio({
                                mode: 'video',
                                storyboard: item.payload as VideoStoryboard,
                              });
                            } else if (item.category === 'game') {
                              const g = item.payload as GeneratedGameProject;
                              onEditInStudio({
                                mode: 'code',
                                title: g.title,
                                engine: g.engine || 'threejs',
                                code: g.html || g.files?.[0]?.content || '',
                              });
                            } else if (item.category === 'coding') {
                              const c = item.payload as SavedCodingProject;
                              onEditInStudio({
                                mode: 'code',
                                title: c.title,
                                code: c.result,
                              });
                            } else if (item.category === 'image') {
                              const img = item.payload as GeneratedArtwork;
                              onEditInStudio({
                                mode: 'photo',
                                title: img.title,
                                imageUrl: img.imageUrl,
                              });
                            }
                          }}
                          className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-500/20 dark:text-cyan-300 whitespace-nowrap"
                        >
                          Edit
                        </button>
                      )}
                    {(item.category === 'game' ||
                      item.category === 'coding' ||
                      item.category === 'published' ||
                      item.category === 'video' ||
                      item.category === 'chat') && (
                      <button
                        type="button"
                        onClick={() => handleCopyItem(item)}
                        aria-label={`Copy ${item.title}`}
                        title="Copy"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {isCopied && <span className="sr-only">Copied</span>}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      aria-label={`Delete ${item.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
