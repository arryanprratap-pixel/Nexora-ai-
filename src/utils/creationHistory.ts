import type {
  ChatSession,
  GameTargetEngine,
  GeneratedArtwork,
  GeneratedBookProject,
  GeneratedGameProject,
  GeneratedMusicTrack,
  PublishedGithubSite,
  SavedCodingProject,
  StudioCreationMode,
  TtsClipRecord,
  VideoStoryboard,
} from '../types/nexora';

export const STORAGE_KEYS = {
  chats: 'nexora_sessions_v1',
  games: 'nexora_games_v1',
  videos: 'nexora_videos_v1',
  images: 'nexora_images_v1',
  music: 'nexora_music_v1',
  ebooks: 'nexora_ebooks_v1',
  coding: 'nexora_coding_v1',
  tts: 'nexora_tts_v1',
  published: 'nexora_published_sites_v1',
} as const;

export type HistoryCategory =
  | 'all'
  | 'game'
  | 'video'
  | 'chat'
  | 'image'
  | 'music'
  | 'ebook'
  | 'coding'
  | 'tts'
  | 'published';

export interface UnifiedHistoryItem {
  id: string;
  category: Exclude<HistoryCategory, 'all'>;
  title: string;
  subtitle: string;
  timestamp: number;
  engineLabel?: string;
  externalUrl?: string;
  rawId: string;
  payload:
    | GeneratedGameProject
    | VideoStoryboard
    | ChatSession
    | GeneratedArtwork
    | GeneratedMusicTrack
    | GeneratedBookProject
    | SavedCodingProject
    | TtsClipRecord
    | PublishedGithubSite;
}

export interface HistoryRawStores {
  chats?: ChatSession[];
  games?: GeneratedGameProject[];
  videos?: VideoStoryboard[];
  images?: GeneratedArtwork[];
  music?: GeneratedMusicTrack[];
  ebooks?: GeneratedBookProject[];
  coding?: SavedCodingProject[];
  tts?: TtsClipRecord[];
  published?: PublishedGithubSite[];
}

function formatEngineTag(engine?: GameTargetEngine, kind?: StudioCreationMode): string {
  const modeLabel =
    kind === 'video3d'
      ? '3D Video'
      : kind === 'webapp'
        ? 'Web App'
        : kind === 'game2d'
          ? '2D Game'
          : '3D Game';
  switch (engine) {
    case 'canvas2d':
      return `HTML5 2D · ${modeLabel}`;
    case 'webapp':
      return `Web App · ${modeLabel}`;
    case 'unity':
      return `Unity C# · ${modeLabel}`;
    case 'unreal':
      return `Unreal Engine 5 · ${modeLabel}`;
    case 'roblox':
      return `Roblox Luau · ${modeLabel}`;
    case 'blender':
      return `Blender Python · ${modeLabel}`;
    case 'threejs':
    default:
      return `Three.js Web · ${modeLabel}`;
  }
}

export function buildUnifiedHistory(stores: HistoryRawStores): UnifiedHistoryItem[] {
  const items: UnifiedHistoryItem[] = [];

  for (const g of stores.games || []) {
    if (!g || !g.id) continue;
    const fileCount = g.files?.length || 1;
    const engineTag = formatEngineTag(g.engine, g.creationKind);
    items.push({
      id: `hist_game_${g.id}`,
      rawId: g.id,
      category: 'game',
      title: g.title || 'Untitled 3D Project',
      subtitle: `${engineTag} · ${fileCount} ${fileCount === 1 ? 'file' : 'files'} · ${g.quality?.lineCount || 0} lines`,
      timestamp: g.updatedAt || g.createdAt || 0,
      engineLabel: g.engine || 'threejs',
      payload: g,
    });
  }

  for (const v of stores.videos || []) {
    if (!v || !v.id) continue;
    items.push({
      id: `hist_vid_${v.id}`,
      rawId: v.id,
      category: 'video',
      title: v.title || '3D Cinema Video',
      subtitle: `${v.style || '3D Cinema'} · ${v.scenes?.length || 0} scenes · ${v.aspectRatio || '16:9'}`,
      timestamp: v.createdAt || 0,
      payload: v,
    });
  }

  for (const c of stores.chats || []) {
    if (!c || !c.id || !Array.isArray(c.messages) || c.messages.length === 0) continue;
    items.push({
      id: `hist_chat_${c.id}`,
      rawId: c.id,
      category: 'chat',
      title: c.title || 'AI Conversation',
      subtitle: `${c.messages.length} messages`,
      timestamp: c.updatedAt || c.createdAt || 0,
      payload: c,
    });
  }

  for (const img of stores.images || []) {
    if (!img || !img.id) continue;
    items.push({
      id: `hist_img_${img.id}`,
      rawId: img.id,
      category: 'image',
      title: img.title || 'AI Artwork',
      subtitle: `${img.style || 'Illustration'} · ${img.aspectRatio || '1:1'}`,
      timestamp: img.createdAt || 0,
      payload: img,
    });
  }

  for (const code of stores.coding || []) {
    if (!code || !code.id) continue;
    items.push({
      id: `hist_code_${code.id}`,
      rawId: code.id,
      category: 'coding',
      title: code.title || `${code.language} Snippet`,
      subtitle: `${code.language} · ${code.mode}`,
      timestamp: code.createdAt || 0,
      payload: code,
    });
  }

  for (const m of stores.music || []) {
    if (!m || !m.id) continue;
    items.push({
      id: `hist_mus_${m.id}`,
      rawId: m.id,
      category: 'music',
      title: m.title || 'AI Music Track',
      subtitle: `${m.genre} · ${m.bpm} BPM · ${m.durationSeconds}s`,
      timestamp: m.createdAt || 0,
      payload: m,
    });
  }

  for (const b of stores.ebooks || []) {
    if (!b || !b.id) continue;
    items.push({
      id: `hist_ebook_${b.id}`,
      rawId: b.id,
      category: 'ebook',
      title: b.kdp?.title || 'Kindle Book',
      subtitle: `${b.genre} · ${b.chapters?.length || 0} chapters · KDP ${b.kdp?.trimSize || '6x9'}`,
      timestamp: b.updatedAt || b.createdAt || 0,
      payload: b,
    });
  }

  for (const t of stores.tts || []) {
    if (!t || !t.id) continue;
    items.push({
      id: `hist_tts_${t.id}`,
      rawId: t.id,
      category: 'tts',
      title: t.title || 'Voice Audio',
      subtitle: `${t.voiceLabel} · ${t.style}`,
      timestamp: t.createdAt || 0,
      payload: t,
    });
  }

  for (const pub of stores.published || []) {
    if (!pub || !pub.id) continue;
    items.push({
      id: `hist_pub_${pub.id}`,
      rawId: pub.id,
      category: 'published',
      title: pub.title || pub.repoName,
      subtitle: `${pub.owner}/${pub.repoName} · GitHub Pages`,
      timestamp: pub.createdAt || 0,
      externalUrl: pub.pagesUrl,
      payload: pub,
    });
  }

  return items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

export function filterUnifiedHistory(
  items: UnifiedHistoryItem[],
  category: HistoryCategory,
  searchQuery: string
): UnifiedHistoryItem[] {
  const q = (searchQuery || '').trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      (item.engineLabel || '').toLowerCase().includes(q)
    );
  });
}

function safeReadArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function safeWriteArray<T>(key: string, items: T[], maxItems = 15): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, maxItems)));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function loadAllHistoryStores(): HistoryRawStores {
  return {
    chats: safeReadArray<ChatSession>(STORAGE_KEYS.chats),
    games: safeReadArray<GeneratedGameProject>(STORAGE_KEYS.games),
    videos: safeReadArray<VideoStoryboard>(STORAGE_KEYS.videos),
    images: safeReadArray<GeneratedArtwork>(STORAGE_KEYS.images),
    music: safeReadArray<GeneratedMusicTrack>(STORAGE_KEYS.music),
    ebooks: safeReadArray<GeneratedBookProject>(STORAGE_KEYS.ebooks),
    coding: safeReadArray<SavedCodingProject>(STORAGE_KEYS.coding),
    tts: safeReadArray<TtsClipRecord>(STORAGE_KEYS.tts),
    published: safeReadArray<PublishedGithubSite>(STORAGE_KEYS.published),
  };
}

export function saveMusicToHistory(track: GeneratedMusicTrack): void {
  const compact: GeneratedMusicTrack = {
    ...track,
    audioUrl: undefined,
  };
  const existing = safeReadArray<GeneratedMusicTrack>(STORAGE_KEYS.music).filter(
    (m) => m.id !== track.id
  );
  safeWriteArray(STORAGE_KEYS.music, [compact, ...existing], 12);
}

export function saveEbookToHistory(book: GeneratedBookProject): void {
  const compact: GeneratedBookProject = {
    ...book,
    renderedPaperbackWrapDataUrl:
      book.renderedPaperbackWrapDataUrl && book.renderedPaperbackWrapDataUrl.length > 200000
        ? undefined
        : book.renderedPaperbackWrapDataUrl,
    renderedEbookCoverDataUrl:
      book.renderedEbookCoverDataUrl && book.renderedEbookCoverDataUrl.length > 200000
        ? undefined
        : book.renderedEbookCoverDataUrl,
  };
  const existing = safeReadArray<GeneratedBookProject>(STORAGE_KEYS.ebooks).filter(
    (b) => b.id !== book.id
  );
  safeWriteArray(STORAGE_KEYS.ebooks, [compact, ...existing], 10);
}

export function saveVideoToHistory(board: VideoStoryboard): void {
  const existing = safeReadArray<VideoStoryboard>(STORAGE_KEYS.videos).filter(
    (b) => b.id !== board.id
  );
  safeWriteArray(STORAGE_KEYS.videos, [board, ...existing], 12);
}

export function saveImageToHistory(artwork: GeneratedArtwork): void {
  const compact: GeneratedArtwork = {
    ...artwork,
    // Strip multi-megabyte data URLs if huge to protect localStorage quota
    imageUrl:
      artwork.imageUrl && artwork.imageUrl.length > 180000 ? undefined : artwork.imageUrl,
  };
  const existing = safeReadArray<GeneratedArtwork>(STORAGE_KEYS.images).filter(
    (a) => a.id !== artwork.id
  );
  safeWriteArray(STORAGE_KEYS.images, [compact, ...existing], 12);
}

export function saveCodingToHistory(project: SavedCodingProject): void {
  const existing = safeReadArray<SavedCodingProject>(STORAGE_KEYS.coding).filter(
    (c) => c.id !== project.id
  );
  safeWriteArray(STORAGE_KEYS.coding, [project, ...existing], 16);
}

export function saveTtsToHistory(clip: TtsClipRecord): void {
  // Store lightweight transcript/voice metadata cleanly (avoid huge base64 WAV strings in localStorage)
  const compact: TtsClipRecord = {
    ...clip,
    audioUrl: clip.audioUrl && clip.audioUrl.length > 90000 ? '' : clip.audioUrl,
  };
  const existing = safeReadArray<TtsClipRecord>(STORAGE_KEYS.tts).filter(
    (c) => c.id !== clip.id
  );
  safeWriteArray(STORAGE_KEYS.tts, [compact, ...existing], 16);
}

export function savePublishedSiteToHistory(site: PublishedGithubSite): void {
  const existing = safeReadArray<PublishedGithubSite>(STORAGE_KEYS.published).filter(
    (p) => p.id !== site.id && p.pagesUrl !== site.pagesUrl
  );
  safeWriteArray(STORAGE_KEYS.published, [site, ...existing], 20);
}

export function deleteHistoryEntry(category: Exclude<HistoryCategory, 'all'>, rawId: string): void {
  const keyMap: Record<Exclude<HistoryCategory, 'all'>, string> = {
    chat: STORAGE_KEYS.chats,
    game: STORAGE_KEYS.games,
    video: STORAGE_KEYS.videos,
    image: STORAGE_KEYS.images,
    music: STORAGE_KEYS.music,
    ebook: STORAGE_KEYS.ebooks,
    coding: STORAGE_KEYS.coding,
    tts: STORAGE_KEYS.tts,
    published: STORAGE_KEYS.published,
  };
  const key = keyMap[category];
  if (!key) return;
  const current = safeReadArray<{ id?: string }>(key);
  const filtered = current.filter((entry) => entry?.id !== rawId);
  safeWriteArray(key, filtered, 30);
}
