export const BLENDSWAP_DAILY_LIMIT = 5;

export type FreeAssetSource = 'sketchfab' | 'blendswap';

export interface FreeAssetItem {
  id: string;
  source: FreeAssetSource;
  name: string;
  author: string;
  license: string;
  thumbnailUrl: string | null;
  viewerUrl: string | null;
  downloadUrl?: string | null;
  vertexCount: number;
  faceCount: number;
  downloadable: boolean;
  isFree: true;
  tags: string[];
}

export function getUtcDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function sanitizeSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 100);
}

export function isValidAssetUid(uid: unknown): uid is string {
  return typeof uid === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(uid);
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '::1' ||
    host === '::'
  ) {
    return true;
  }

  // IPv4 literal check
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }

  return false;
}

const ALLOWED_DOWNLOAD_HOST_SUFFIXES = [
  'sketchfab.com',
  'cloudfront.net',
  'amazonaws.com',
  'storage.googleapis.com',
  'blendswap.com',
];

export function isAllowedAssetDownloadUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrLocalHostname(host)) return false;
    return ALLOWED_DOWNLOAD_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export function sanitizeHttpsUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isPrivateOrLocalHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function filterFreeSketchfabModels(rawResults: unknown[]): FreeAssetItem[] {
  if (!Array.isArray(rawResults)) return [];
  const clean: FreeAssetItem[] = [];

  for (const entry of rawResults) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;

    const uid = typeof item.uid === 'string' ? item.uid.trim() : '';
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!uid || !name || !isValidAssetUid(uid)) continue;

    // Strictly enforce downloadable and zero-cost/non-store models only
    if (item.isDownloadable !== true) continue;
    if (item.isStore === true || item.store === true || item.isPaid === true) continue;
    if (typeof item.price === 'number' && item.price > 0) continue;
    if (typeof item.priceCents === 'number' && item.priceCents > 0) continue;

    const licenseObj =
      item.license && typeof item.license === 'object'
        ? (item.license as Record<string, unknown>)
        : null;
    const licenseSlug =
      typeof item.license === 'string'
        ? item.license
        : typeof licenseObj?.slug === 'string'
          ? licenseObj.slug
          : typeof licenseObj?.label === 'string'
            ? licenseObj.label
            : 'CC-Attribution';

    if (/store|paid|commercial-only/i.test(licenseSlug)) continue;

    // Pick crisp ~400px-720px HTTPS thumbnail
    let thumbnailUrl: string | null = null;
    const thumbs =
      item.thumbnails && typeof item.thumbnails === 'object'
        ? (item.thumbnails as { images?: Array<Record<string, unknown>> }).images
        : undefined;
    if (Array.isArray(thumbs) && thumbs.length > 0) {
      const sorted = [...thumbs]
        .filter((t) => typeof t?.url === 'string')
        .sort((a, b) => Math.abs(Number(a.width || 0) - 480) - Math.abs(Number(b.width || 0) - 480));
      for (const candidate of sorted) {
        const safe = sanitizeHttpsUrl(candidate.url);
        if (safe) {
          thumbnailUrl = safe;
          break;
        }
      }
    }

    const userObj =
      item.user && typeof item.user === 'object'
        ? (item.user as Record<string, unknown>)
        : null;
    const author =
      typeof userObj?.displayName === 'string'
        ? userObj.displayName
        : typeof userObj?.username === 'string'
          ? userObj.username
          : 'Sketchfab Creator';

    const tagsRaw = Array.isArray(item.tags) ? item.tags : [];
    const tags = tagsRaw
      .map((t) =>
        typeof t === 'string'
          ? t
          : t && typeof t === 'object' && typeof (t as Record<string, unknown>).name === 'string'
            ? String((t as Record<string, unknown>).name)
            : ''
      )
      .filter(Boolean)
      .slice(0, 6);

    clean.push({
      id: uid,
      source: 'sketchfab',
      name,
      author,
      license: String(licenseSlug || 'Free CC'),
      thumbnailUrl,
      viewerUrl: sanitizeHttpsUrl(item.viewerUrl),
      vertexCount: Number(item.vertexCount) || 0,
      faceCount: Number(item.faceCount) || 0,
      downloadable: true,
      isFree: true,
      tags,
    });
  }

  return clean;
}

export function filterFreeBlendSwapAssets(rawPayload: unknown): FreeAssetItem[] {
  let list: unknown[] = [];
  if (Array.isArray(rawPayload)) {
    list = rawPayload;
  } else if (rawPayload && typeof rawPayload === 'object') {
    const obj = rawPayload as Record<string, unknown>;
    if (Array.isArray(obj.items)) list = obj.items;
    else if (Array.isArray(obj.models)) list = obj.models;
    else if (Array.isArray(obj.results)) list = obj.results;
    else if (Array.isArray(obj.blends)) list = obj.blends;
    else if (Array.isArray(obj.content)) {
      // MCP text content payload fallback
      for (const part of obj.content) {
        if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
          try {
            const parsed = JSON.parse(String((part as Record<string, unknown>).text));
            list.push(...(Array.isArray(parsed) ? parsed : parsed?.items || parsed?.results || parsed?.models || []));
          } catch {
            // ignore non-JSON text
          }
        }
      }
    }
  }

  const out: FreeAssetItem[] = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    if (item.isPaid === true || item.paid === true || item.isPro === true) continue;
    if (typeof item.price === 'number' && item.price > 0) continue;
    if (item.isFree === false) continue;

    const rawId = item.id ?? item.uid ?? item.slug ?? `bs_${i + 1}`;
    const id = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `bs_${i + 1}`;
    const name = String(item.title || item.name || '').trim();
    if (!name) continue;

    const dlCandidate = item.glbUrl || item.gltfUrl || item.downloadUrl || item.url;
    const safeDl = typeof dlCandidate === 'string' && isAllowedAssetDownloadUrl(dlCandidate)
      ? dlCandidate
      : null;

    out.push({
      id,
      source: 'blendswap',
      name,
      author: String(item.author || item.creator || 'BlendSwap Artist'),
      license: String(item.license || 'CC-0 / CC-BY'),
      thumbnailUrl: sanitizeHttpsUrl(item.thumbnail || item.thumbnailUrl || item.image),
      viewerUrl: sanitizeHttpsUrl(item.pageUrl || item.viewerUrl || item.url),
      downloadUrl: safeDl,
      vertexCount: Number(item.vertexCount) || 0,
      faceCount: Number(item.faceCount) || 0,
      downloadable: Boolean(safeDl),
      isFree: true,
      tags: Array.isArray(item.tags) ? item.tags.map(String).slice(0, 6) : [],
    });
  }
  return out;
}

export class BlendSwapDailyQuotaTracker {
  private dateKey: string;
  private used: number;
  private readonly limit: number;

  constructor(limit: number = BLENDSWAP_DAILY_LIMIT, nowMs: number = Date.now()) {
    this.limit = Math.max(1, limit);
    this.dateKey = getUtcDateKey(nowMs);
    this.used = 0;
  }

  private rollIfNewDay(nowMs: number = Date.now()) {
    const today = getUtcDateKey(nowMs);
    if (today !== this.dateKey) {
      this.dateKey = today;
      this.used = 0;
    }
  }

  public getStatus(nowMs: number = Date.now()): {
    dateKey: string;
    used: number;
    remaining: number;
    limit: number;
  } {
    this.rollIfNewDay(nowMs);
    return {
      dateKey: this.dateKey,
      used: this.used,
      remaining: Math.max(0, this.limit - this.used),
      limit: this.limit,
    };
  }

  public consume(nowMs: number = Date.now()): {
    allowed: boolean;
    dateKey: string;
    used: number;
    remaining: number;
    limit: number;
  } {
    this.rollIfNewDay(nowMs);
    if (this.used >= this.limit) {
      return {
        allowed: false,
        dateKey: this.dateKey,
        used: this.used,
        remaining: 0,
        limit: this.limit,
      };
    }
    this.used += 1;
    return {
      allowed: true,
      dateKey: this.dateKey,
      used: this.used,
      remaining: Math.max(0, this.limit - this.used),
      limit: this.limit,
    };
  }
}
