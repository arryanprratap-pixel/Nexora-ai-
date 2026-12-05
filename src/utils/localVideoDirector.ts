import {
  enforceCharacterConsistency,
  inferBiomeFromText,
  inferWeatherFromText,
  normalizeStoryboardDurations,
  validateVideoStoryboardQuality,
} from './nexoraLogic';
import { normalizeMultilingualPrompt } from './universalProjectEngine';
import type {
  AppLanguage,
  VideoActorRole,
  VideoActorSpec,
  VideoAspectRatio,
  VideoBiome,
  VideoCameraOverride,
  VideoCameraShot,
  VideoFormatType,
  VideoMood,
  VideoPropSpec,
  VideoScene,
  VideoStoryboard,
  VideoVisualStyle,
} from '../types/nexora';

export interface LocalVideoDirectorParams {
  topic: string;
  durationSeconds: number;
  videoType: Exclude<VideoFormatType, 'auto'>;
  style: VideoVisualStyle;
  aspectRatio: VideoAspectRatio;
  language: AppLanguage;
  cameraOverride?: VideoCameraOverride;
}

function inferMoodFromTopic(lower: string, style: VideoVisualStyle, biome: VideoBiome): VideoMood {
  if (/(night|neon|cyber|midnight|dark|rain|city\s*night|raat)/i.test(lower) || biome === 'cyber_arena') {
    return 'night_neon';
  }
  if (/(sunset|golden|dusk|evening|desert|shaam)/i.test(lower)) return 'golden_hour';
  if (/(storm|thunder|lightning|horror|toofan)/i.test(lower)) return 'stormy';
  if (/(cozy|warm|classroom|cafe|room|story)/i.test(lower) || style === 'Storybook 3D') return 'cozy';
  if (biome === 'space' || style === 'Cinematic 3D') return 'dramatic';
  return 'daylight';
}

function inferActorsFromTopic(lower: string): Array<{ role: VideoActorRole; color: string; accent: string }> {
  const found: Array<{ role: VideoActorRole; color: string; accent: string }> = [];
  const pushUnique = (role: VideoActorRole, color: string, accent: string) => {
    if (!found.some((a) => a.role === role)) {
      found.push({ role, color, accent });
    }
  };

  if (/(car|supercar|race|racing|ferrari|lambo|truck|gt|drift|gta|gaadi)/i.test(lower)) {
    pushUnique('car', '#EF4444', '#38BDF8');
  }
  if (/(dragon|wyvern|beast|monster)/i.test(lower)) {
    pushUnique('dragon', '#DC2626', '#FBBF24');
  }
  if (/(wizard|mage|magic|spell|sorcerer)/i.test(lower)) {
    pushUnique('wizard', '#7C3AED', '#F59E0B');
  }
  if (/(robot|mech|android|cyborg|ai\b)/i.test(lower)) {
    pushUnique('robot', '#0EA5E9', '#22D3EE');
  }
  if (/(drone|quadcopter|uav|scout)/i.test(lower)) {
    pushUnique('drone', '#38BDF8', '#F59E0B');
  }
  if (/(rocket|spaceship|astronaut|mars|orbit|shuttle)/i.test(lower)) {
    pushUnique('rocket', '#F8FAFC', '#EF4444');
  }
  if (/(dog|pup|puppy|wolf|hound)/i.test(lower)) {
    pushUnique('dog', '#D97706', '#FEF3C7');
  }
  if (/(cat|kitten|lion|tiger|panther)/i.test(lower)) {
    pushUnique('cat', '#F59E0B', '#FEF3C7');
  }
  if (/(bird|eagle|hawk|seagull|owl)/i.test(lower)) {
    pushUnique('bird', '#38BDF8', '#FDE047');
  }
  if (/(student|school|classroom|teacher|learn|homework)/i.test(lower)) {
    pushUnique('student', '#2563EB', '#F59E0B');
  }
  if (
    found.length === 0 ||
    /(hero|detective|explorer|boy|girl|knight|police|player|man|woman|human)/i.test(lower)
  ) {
    pushUnique('human', '#2563EB', '#F59E0B');
  }
  if (found.length === 1 && found[0].role === 'human') {
    if (/(city|street|chase|highway)/i.test(lower)) {
      pushUnique('car', '#EF4444', '#38BDF8');
    } else {
      pushUnique('drone', '#06B6D4', '#F59E0B');
    }
  }
  return found.slice(0, 3);
}

function buildPropsForBiome(biome: VideoBiome): VideoPropSpec[] {
  switch (biome) {
    case 'city':
    case 'cyber_arena':
      return [
        { kind: 'building', x: -8.5, z: -7.5, scale: 1.4, color: '#1E293B' },
        { kind: 'building', x: 0, z: -9.5, scale: 1.8, color: '#0F172A' },
        { kind: 'building', x: 8.5, z: -7.5, scale: 1.5, color: '#334155' },
        { kind: 'streetlamp', x: -5, z: -3.5, scale: 1.0, color: '#FDE047' },
        { kind: 'streetlamp', x: 5, z: -3.5, scale: 1.0, color: '#38BDF8' },
      ];
    case 'fantasy_kingdom':
      return [
        { kind: 'house', x: -7.2, z: -6.5, scale: 1.25, color: '#7C3AED' },
        { kind: 'portal', x: 0, z: -6.2, scale: 1.35, color: '#A855F7' },
        { kind: 'tree', x: 7.4, z: -4.8, scale: 1.2, color: '#10B981' },
        { kind: 'chest', x: -2.2, z: 3.1, scale: 0.95, color: '#F59E0B' },
      ];
    case 'ocean':
      return [
        { kind: 'boat', x: -6, z: -5.5, scale: 1.2, color: '#EA580C' },
        { kind: 'rock', x: 6.5, z: -6.0, scale: 1.4, color: '#64748B' },
        { kind: 'chest', x: 2.2, z: 2.8, scale: 0.9, color: '#F59E0B' },
      ];
    case 'classroom':
    case 'indoor_studio':
      return [
        { kind: 'desk', x: -4.2, z: -1.8, scale: 1.1, color: '#B45309' },
        { kind: 'desk', x: 4.2, z: -1.8, scale: 1.1, color: '#B45309' },
        { kind: 'bookshelf', x: -8.0, z: -5.5, scale: 1.2, color: '#78350F' },
      ];
    case 'mountain':
    case 'desert':
      return [
        { kind: 'mountain', x: -8, z: -10, scale: 1.7, color: '#64748B' },
        { kind: 'mountain', x: 8, z: -10, scale: 1.9, color: '#475569' },
        { kind: 'rock', x: -4, z: -3.5, scale: 1.1, color: '#94A3B8' },
      ];
    case 'space':
      return [
        { kind: 'portal', x: 0, z: -7.2, scale: 1.45, color: '#38BDF8' },
        { kind: 'rock', x: -7, z: -5.2, scale: 1.3, color: '#475569' },
        { kind: 'rock', x: 7, z: -4.5, scale: 1.2, color: '#64748B' },
      ];
    default:
      return [
        { kind: 'house', x: -7, z: -6, scale: 1.15, color: '#EA580C' },
        { kind: 'tree', x: 6, z: -5, scale: 1.25, color: '#16A34A' },
        { kind: 'fountain', x: 0, z: -4.5, scale: 1.0, color: '#94A3B8' },
        { kind: 'flower', x: -3, z: 3.4, scale: 1.1, color: '#EC4899' },
      ];
  }
}

const CAMERA_SEQUENCE: VideoCameraShot[] = [
  'establish-orbit',
  'tracking',
  'dolly-in',
  'low-angle',
  'aerial',
  'dialogue-pan',
];

function splitTopicIntoBeats(topic: string, count: number): string[] {
  const clean = topic.trim();
  const sentences = clean
    .split(/[.!?;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
  if (sentences.length >= count) {
    return sentences.slice(0, count);
  }
  const shortTitle = clean.length > 68 ? `${clean.slice(0, 65)}...` : clean;
  const templates = [
    `Opening establishing shot: ${shortTitle} comes alive across a rich 3D world.`,
    `Action builds as characters move forward through ${shortTitle}.`,
    `A dramatic close-up reveals dynamic motion and shifting lighting.`,
    `High-speed tracking shot captures the climax of ${shortTitle}.`,
    `Aerial flyover wraps up the journey with a cinematic finale.`,
  ];
  return Array.from({ length: count }, (_, idx) => sentences[idx] || templates[idx % templates.length]);
}

export function synthesizeLocalVideoStoryboard(
  params: LocalVideoDirectorParams
): VideoStoryboard {
  const rawTopic = params.topic.trim() || 'A cinematic 3D adventure across living worlds';
  const normalized = normalizeMultilingualPrompt(rawTopic);
  const lower = `${rawTopic} ${normalized}`.toLowerCase();

  const primaryBiome = inferBiomeFromText(lower, params.style);
  const mood = inferMoodFromTopic(lower, params.style, primaryBiome);
  const weather = inferWeatherFromText(lower, primaryBiome, mood);
  const actorTemplates = inferActorsFromTopic(lower);

  const sceneCount = params.durationSeconds >= 180 ? 6 : params.durationSeconds >= 90 ? 5 : 4;
  const beats = splitTopicIntoBeats(rawTopic, sceneCount);

  const sceneMotionPlans: Array<{ start: [number, number]; end: [number, number] }> = [
    { start: [-7.5, 1.5], end: [6.5, 0.8] },
    { start: [6.5, 2.0], end: [-6.5, -0.5] },
    { start: [-6.0, -1.8], end: [6.2, 2.2] },
    { start: [-8.0, 0.0], end: [8.0, 0.0] },
    { start: [5.5, -2.5], end: [-5.5, 2.5] },
    { start: [-5.0, 1.2], end: [5.0, -1.2] },
  ];

  const scenesRaw: VideoScene[] = beats.map((beatText, idx) => {
    const plan = sceneMotionPlans[idx % sceneMotionPlans.length];
    const shot: VideoCameraShot =
      params.cameraOverride && params.cameraOverride !== 'auto'
        ? params.cameraOverride
        : CAMERA_SEQUENCE[idx % CAMERA_SEQUENCE.length];

    const actors: VideoActorSpec[] = actorTemplates.map((t, aIdx) => {
      const action =
        t.role === 'car'
          ? 'drive'
          : t.role === 'drone' || t.role === 'bird' || t.role === 'dragon' || t.role === 'rocket'
            ? 'fly'
            : idx % 2 === 1
              ? 'run'
              : 'walk';

      const offsetZ = (aIdx - 0.5) * 1.9;
      return {
        id: `actor_${t.role}_${aIdx}`,
        role: t.role,
        color: t.color,
        accentColor: t.accent,
        action,
        expression: idx === sceneCount - 1 ? 'happy' : idx === 2 ? 'excited' : 'focused',
        startPos: [plan.start[0], plan.start[1] + offsetZ],
        endPos: [plan.end[0], plan.end[1] + offsetZ],
        scale: t.role === 'car' || t.role === 'dragon' ? 1.08 : 1.02,
      };
    });

    return {
      id: `local_sc_${idx + 1}`,
      title: `Scene ${idx + 1}: ${
        idx === 0
          ? 'Establishing World'
          : idx === sceneCount - 1
            ? 'Cinematic Finale'
            : `Chapter ${idx + 1}`
      }`,
      narration: beatText,
      subtitle: beatText.length > 86 ? `${beatText.slice(0, 83)}...` : beatText,
      keyPoints: [beatText.slice(0, 56)],
      durationSeconds: 10,
      biome: primaryBiome,
      mood,
      weather,
      cameraShot: shot,
      cameraMotion: idx % 2 === 0 ? 'orbit' : 'zoom-in',
      transition: 'crossfade',
      background: {
        topColor: mood === 'night_neon' ? '#0F172A' : '#0284C7',
        bottomColor: mood === 'night_neon' ? '#1E1B4B' : '#BAE6FD',
        accentColor: actorTemplates[0]?.accent || '#38BDF8',
        atmosphere: primaryBiome === 'space' ? 'stars' : 'minimal',
      },
      actors,
      props: buildPropsForBiome(primaryBiome),
      elements: [],
    };
  });

  const normalizedScenes = normalizeStoryboardDurations(
    enforceCharacterConsistency(scenesRaw),
    params.durationSeconds
  );
  const titleWords = rawTopic.split(/\s+/).slice(0, 6).join(' ');
  const draft: VideoStoryboard = {
    id: `vid_local_${Date.now()}`,
    title: titleWords.length > 4 ? titleWords : 'NEXORA 3D Cinema Movie',
    videoType: params.videoType,
    style: params.style,
    aspectRatio: params.aspectRatio,
    totalDurationSeconds: normalizedScenes.reduce((s, sc) => s + sc.durationSeconds, 0),
    createdAt: Date.now(),
    scenes: normalizedScenes,
  };

  return {
    ...draft,
    qualityReport: validateVideoStoryboardQuality(draft),
  };
}
