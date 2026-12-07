import type { UniversalProjectState, VideoScene } from '../types/nexora';

export const BLENDSWAP_DAILY_LIMIT = 5;

export type FreeAssetSource = 'sketchfab' | 'blendswap';

export type AssetSlotKey = 'hero' | 'enemy' | 'vehicle' | 'prop';

export interface AssetSlotQuery {
  slot: AssetSlotKey;
  queries: string[];
}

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

function dedupeQueries(list: Array<string | null | undefined>, max = 3): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const clean = sanitizeSearchQuery(item).toLowerCase();
    if (!clean || clean.length < 2 || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

function extractPromptAssetHints(rawPrompt: string): Partial<Record<AssetSlotKey, string[]>> {
  const lower = (rawPrompt || '').toLowerCase();
  const hints: Partial<Record<AssetSlotKey, string[]>> = {};

  const bikeMatch = /\b(motorcycle|motorbike|superbike|ducati|harley|ktm|kawasaki|yamaha|bike)\b/.exec(lower);
  const carMatch = /\b(lamborghini|ferrari|bugatti|porsche|mustang|bmw|audi|supra|gt-?r|mclaren|thar|scorpio|truck)\b/.exec(lower);
  if (bikeMatch && !/car|lamborghini|ferrari/.test(lower)) {
    hints.hero = ['motorcycle low poly', 'sport bike 3d'];
    hints.vehicle = ['motorcycle low poly', 'motorbike 3d'];
  } else if (carMatch) {
    hints.vehicle = [`${carMatch[1]} low poly`, `${carMatch[1]} 3d`, 'sports car low poly'];
  } else if (/\b(police car|cop car)\b/.test(lower)) {
    hints.enemy = ['police car low poly'];
  }

  if (/\b(boat|ship|pirate|yacht|jet ?ski)\b/.test(lower)) {
    hints.hero = ['pirate ship low poly', 'boat low poly'];
  } else if (/\b(train|locomotive|metro)\b/.test(lower)) {
    hints.hero = ['train locomotive low poly', 'train 3d'];
  }

  if (/\b(dragon|wyvern)\b/.test(lower)) {
    hints.enemy = ['dragon low poly', 'fantasy dragon'];
  } else if (/\b(dinosaur|t-?rex|trex|raptor|dino)\b/.test(lower)) {
    hints.enemy = ['dinosaur low poly', 't-rex low poly'];
  } else if (/\b(zombie|undead|ghoul)\b/.test(lower)) {
    hints.enemy = ['zombie low poly', 'zombie character'];
  } else if (/\b(granny|ghost|demon|slender|clown|horror monster)\b/.test(lower)) {
    hints.enemy = ['horror monster low poly', 'creepy creature'];
  } else if (/\b(goblin|orc|troll|skeleton)\b/.test(lower)) {
    hints.enemy = ['skeleton warrior low poly', 'fantasy monster'];
  }

  if (/\b(spider-?man|spiderman|iron\s?man|batman|superman|superhero)\b/.test(lower)) {
    hints.hero = ['superhero character low poly', 'parkour character'];
  } else if (/\b(astronaut|spaceman|space marine)\b/.test(lower)) {
    hints.hero = ['astronaut low poly'];
  } else if (/\b(knight|samurai|ninja|paladin)\b/.test(lower)) {
    hints.hero = ['knight warrior low poly', 'samurai character'];
  } else if (/\b(robot|mech|cyborg|android|transformer|gundam)\b/.test(lower)) {
    hints.hero = ['sci fi robot low poly', 'mech robot'];
  } else if (/\b(steve|creeper|minecraft|voxel)\b/.test(lower)) {
    hints.hero = ['voxel character', 'blocky character'];
  } else if (/\b(soldier|commando|marine|sniper|pubg|bgmi|free\s*fire)\b/.test(lower)) {
    hints.hero = ['soldier character low poly'];
  } else if (/\b(cat|dog|wolf|lion|horse|tiger)\b/.test(lower)) {
    const animal = /\b(cat|dog|wolf|lion|horse|tiger)\b/.exec(lower)?.[1] || 'wolf';
    hints.hero = [`${animal} low poly`, `stylized ${animal}`];
  }

  if (/\b(helicopter|chopper|apache)\b/.test(lower)) {
    hints.hero = ['helicopter low poly', 'chopper 3d'];
  } else if (/\b(fighter jet|f-?16|f-?22|jet|plane|airplane)\b/.test(lower)) {
    hints.hero = ['fighter jet low poly', 'airplane low poly'];
  } else if (/\b(spaceship|starfighter|x-wing|ufo|rocket)\b/.test(lower)) {
    hints.hero = ['spaceship low poly', 'starfighter 3d'];
  } else if (/\b(tank|panzer|abrams)\b/.test(lower)) {
    hints.hero = ['battle tank low poly', 'military tank'];
    hints.enemy = ['enemy tank low poly', 'armored tank'];
  }

  if (/\b(rifle|ak-?47|blaster|pistol|gun|shotgun)\b/.test(lower)) {
    hints.prop = ['sci fi rifle low poly', 'assault rifle low poly'];
  } else if (/\b(treasure chest|golden key|trophy|cup)\b/.test(lower)) {
    hints.prop = ['treasure chest low poly', 'golden key'];
  }

  return hints;
}

export function scoreSketchfabCandidateForSlot(
  item: FreeAssetItem,
  query: string,
  slot?: AssetSlotKey
): number {
  const nameLower = (item.name || '').toLowerCase();
  const textLower = `${nameLower} ${(item.tags || []).join(' ').toLowerCase()}`;
  const qLower = (query || '').toLowerCase();

  // Multi-object packs/scenes break single-entity Box3 normalization and scaling
  if (/\b(pack|collection|bundle|kit|set of|assets|diorama|environment|cityscape|street scene)\b/.test(nameLower) && !/\b(pack|collection)\b/.test(qLower)) {
    return -600;
  }

  // Reject furniture/architecture/lighting props on hero/vehicle/enemy slots unless explicitly requested
  if (slot && slot !== 'prop') {
    const propNoise = nameLower.match(
      /\b(lamp|street\s*lamp|streetlight|lantern|bench|chair|table|sofa|building|house|skyscraper|room|floor|road|pavement|sidewalk|sign|traffic light|tree|bush|rock|barrel|crate|trash|bin|pole|hydrant|fence|wheel|tire|rim)\b/
    );
    if (propNoise && !qLower.includes(propNoise[1])) {
      return -1000;
    }
  }

  let score = 0;
  const qTokens = qLower
    .split(/[^a-z0-9-]+/)
    .filter((t) => t.length >= 3 && !['low', 'poly', 'lowpoly', '3d', 'free', 'model', 'asset'].includes(t));
  for (const tok of qTokens) {
    if (nameLower.includes(tok)) score += 45;
    else if (textLower.includes(tok)) score += 20;
  }

  const expectsVehicleHero = /\b(car|supercar|lamborghini|ferrari|porsche|bike|motorcycle|ducati|boat|ship|tank|jet|plane|spaceship|helicopter)\b/.test(qLower);
  if (slot === 'hero' && !expectsVehicleHero) {
    if (/\b(character|human|man|woman|person|player|hero|knight|samurai|ninja|soldier|astronaut|robot|mech|parkour|runner|survivor|gangster|male|female|guy|rig|stylized|warrior)\b/.test(textLower)) {
      score += 40;
    }
    if (/\b(lamp|chair|table|building|gun|rifle|pistol|sword|blade|helmet only)\b/.test(nameLower)) {
      score -= 120;
    }
  } else if (slot === 'vehicle' || (slot === 'hero' && expectsVehicleHero)) {
    if (/\b(car|supercar|lamborghini|ferrari|porsche|sedan|coupe|vehicle|auto|bike|motorcycle|motorbike|ducati|boat|ship|tank|jet|airplane|spaceship|helicopter)\b/.test(textLower)) {
      score += 45;
    }
  } else if (slot === 'enemy') {
    if (/\b(car|police|cop|dragon|monster|zombie|dinosaur|rex|skeleton|knight|warrior|drone|robot|ufo|alien|tank)\b/.test(textLower)) {
      score += 40;
    }
  }

  if (item.vertexCount > 150 && item.vertexCount <= 55_000) score += 20;
  else if (item.vertexCount > 80_000) score -= 25;

  return score;
}

export function deriveAssetQueriesForState(state: UniversalProjectState): AssetSlotQuery[] {
  if (state.engine !== 'threejs' && state.engine !== 'blender') {
    return [];
  }
  const hints = extractPromptAssetHints(state.rawPrompt || '');
  const slots: AssetSlotQuery[] = [];
  const pushSlot = (slot: AssetSlotKey, defaults: string[]) => {
    const custom = state.customAssetQueries?.[slot]?.trim();
    const queries = dedupeQueries(
      [...(custom ? [custom] : []), ...(hints[slot] || []), ...defaults],
      3
    );
    if (queries.length > 0) slots.push({ slot, queries });
  };

  switch (state.subArchetype) {
    case 'open_world_gta':
      pushSlot('vehicle', ['sports car low poly', 'supercar 3d']);
      pushSlot('enemy', ['police car low poly', 'sedan car low poly']);
      pushSlot('hero', ['male character low poly', 'gangster character 3d', 'soldier character low poly']);
      break;
    case 'supercar':
    case 'open_world_drive':
      pushSlot('hero', hints.hero || hints.vehicle || ['sports car low poly', 'supercar']);
      pushSlot('enemy', ['race car low poly', 'sedan car low poly']);
      break;
    case 'tank_war':
      pushSlot('hero', ['battle tank low poly', 'military tank']);
      pushSlot('enemy', ['armored tank low poly', 'military vehicle']);
      break;
    case 'horror_survival':
      pushSlot('enemy', ['horror monster low poly', 'creepy creature']);
      pushSlot('prop', ['vintage key low poly', 'lantern low poly']);
      break;
    case 'voxel_sandbox':
      pushSlot('hero', ['voxel character', 'blocky character']);
      pushSlot('prop', ['voxel tree', 'treasure chest low poly']);
      break;
    case 'parkour':
      pushSlot('hero', ['parkour character low poly', 'runner character']);
      pushSlot('prop', ['checkpoint flag low poly', 'trophy cup']);
      break;
    case 'maze_puzzle':
      pushSlot('hero', ['explorer character low poly', 'knight character']);
      pushSlot('prop', ['glowing crystal low poly', 'treasure chest']);
      break;
    case 'cricket':
      pushSlot('prop', ['cricket bat ball', 'sports trophy']);
      break;
    case 'soccer':
      pushSlot('prop', ['soccer ball', 'football ball']);
      pushSlot('hero', ['soccer player low poly']);
      break;
    case 'basketball':
      pushSlot('prop', ['basketball', 'basketball hoop']);
      break;
    case 'knight_duel':
      pushSlot('hero', ['medieval knight low poly', 'warrior character']);
      pushSlot('enemy', ['dark knight low poly', 'skeleton warrior']);
      break;
    case 'zombie_survival':
      pushSlot('hero', ['survivor character low poly', 'soldier character']);
      pushSlot('enemy', ['zombie low poly', 'mutant monster']);
      break;
    case 'fps_shooter':
      pushSlot('enemy', ['sci fi drone low poly', 'combat robot low poly']);
      pushSlot('prop', ['sci fi blaster low poly', 'ammo crate']);
      break;
    case 'space_shooter':
      pushSlot('hero', ['spaceship low poly', 'starfighter']);
      pushSlot('enemy', ['alien spaceship low poly', 'ufo low poly']);
      break;
    case 'flight_sim':
      pushSlot('hero', ['fighter jet low poly', 'airplane low poly']);
      pushSlot('prop', ['floating ring checkpoint', 'island rock']);
      break;
    default:
      pushSlot('hero', ['stylized character low poly', 'adventure hero']);
      pushSlot('enemy', ['stylized robot low poly', 'drone low poly']);
      break;
  }

  return slots.slice(0, 3);
}

function mapVideoRoleToQuery(role?: string): string[] {
  switch ((role || '').toLowerCase()) {
    case 'dragon':
      return ['dragon low poly', 'fantasy dragon'];
    case 'car':
      return ['sports car low poly', 'supercar'];
    case 'spaceship':
      return ['spaceship low poly', 'space shuttle'];
    case 'robot':
      return ['robot character low poly', 'mech bot'];
    case 'wizard':
      return ['wizard character low poly', 'mage character'];
    case 'knight':
      return ['medieval knight low poly'];
    case 'soldier':
      return ['soldier character low poly'];
    case 'drone':
      return ['sci fi drone low poly'];
    case 'monster':
      return ['fantasy monster low poly'];
    case 'cat':
      return ['cat low poly', 'stylized cat'];
    case 'dog':
      return ['dog low poly', 'stylized dog'];
    case 'bird':
      return ['bird low poly', 'eagle low poly'];
    case 'boat':
      return ['wooden boat low poly', 'ship low poly'];
    case 'train':
      return ['locomotive train low poly'];
    default:
      return ['stylized character low poly', 'adventure hero'];
  }
}

export function deriveAssetSlotsForVideoStoryboard(
  topic: string,
  scenes: VideoScene[]
): AssetSlotQuery[] {
  const hints = extractPromptAssetHints(topic || '');
  const primaryScene = scenes[0];
  const actors = primaryScene?.actors || [];
  const slots: AssetSlotQuery[] = [];

  const leadActor = actors[0];
  const leadQueries = dedupeQueries(
    [
      ...(hints.hero || []),
      ...(hints.vehicle || []),
      ...(leadActor ? mapVideoRoleToQuery(leadActor.role) : []),
    ],
    3
  );
  if (leadQueries.length > 0) {
    slots.push({ slot: 'hero', queries: leadQueries });
  }

  const secondaryActor = actors[1];
  if (secondaryActor || hints.enemy) {
    const secQueries = dedupeQueries(
      [
        ...(hints.enemy || []),
        ...(secondaryActor ? mapVideoRoleToQuery(secondaryActor.role) : []),
      ],
      3
    );
    if (secQueries.length > 0) {
      slots.push({ slot: 'enemy', queries: secQueries });
    }
  }

  const leadProp = primaryScene?.props?.[0];
  const propMap: Record<string, string[]> = {
    castle: ['medieval castle low poly'],
    tower: ['tower low poly'],
    pyramid: ['egyptian pyramid low poly'],
    ship: ['pirate ship low poly', 'wooden boat'],
    planet: ['stylized planet 3d'],
    chest: ['treasure chest low poly'],
    portal: ['magic portal low poly'],
    monument: ['ancient statue low poly'],
  };
  const propQueries = dedupeQueries(
    [
      ...(hints.prop || []),
      ...(leadProp && propMap[leadProp.kind] ? propMap[leadProp.kind] : []),
    ],
    2
  );
  if (propQueries.length > 0) {
    slots.push({ slot: 'prop', queries: propQueries });
  }

  return slots.slice(0, 3);
}

