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
  VideoWeatherType,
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
  if (
    /(night|neon|cyber|midnight|dark|rain|city\s*night|raat|dance|dancing|party|club|dj|concert|roblox)/i.test(lower) ||
    biome === 'cyber_arena' ||
    biome === 'indoor_studio'
  ) {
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

/**
 * Generates an act-specific set of props so consecutive scenes look like genuinely
 * different film sets and camera locations rather than repeating the same static prop layout.
 */
function buildPropsForAct(biome: VideoBiome, actIdx: number, lower: string): VideoPropSpec[] {
  const shift = actIdx % 3;
  switch (biome) {
    case 'city':
    case 'cyber_arena': {
      const accent = actIdx % 2 === 0 ? '#38BDF8' : '#EC4899';
      if (shift === 0) {
        return [
          { kind: 'building', x: -9, z: -7.8, scale: 1.45, color: '#1E293B' },
          { kind: 'building', x: -1.2, z: -9.5, scale: 1.9, color: '#0F172A' },
          { kind: 'building', x: 8.5, z: -7.5, scale: 1.55, color: '#334155' },
          { kind: 'streetlamp', x: -5.5, z: -3.2, scale: 1.05, color: '#FDE047' },
          { kind: 'streetlamp', x: 5.5, z: -3.2, scale: 1.05, color: accent },
        ];
      }
      if (shift === 1) {
        return [
          { kind: 'building', x: -10.5, z: -6.5, scale: 1.7, color: '#0F172A' },
          { kind: 'portal', x: 0, z: -7.2, scale: 1.45, color: accent },
          { kind: 'building', x: 10.2, z: -6.8, scale: 1.65, color: '#1E1B4B' },
          { kind: 'streetlamp', x: -6.8, z: 3.4, scale: 1.0, color: accent },
          { kind: 'streetlamp', x: 6.8, z: 3.4, scale: 1.0, color: '#FDE047' },
        ];
      }
      return [
        { kind: 'stage', x: 0, z: -1.5, scale: 1.4, color: '#0F172A' },
        { kind: 'building', x: -8.2, z: -8.8, scale: 1.85, color: '#312E81' },
        { kind: 'building', x: 8.2, z: -8.8, scale: 1.75, color: '#1E293B' },
        { kind: 'streetlamp', x: -4.2, z: -3.8, scale: 1.0, color: '#22D3EE' },
        { kind: 'streetlamp', x: 4.2, z: -3.8, scale: 1.0, color: '#A855F7' },
      ];
    }
    case 'fantasy_kingdom': {
      if (shift === 0) {
        return [
          { kind: 'house', x: -7.2, z: -6.5, scale: 1.25, color: '#7C3AED' },
          { kind: 'tree', x: 6.8, z: -4.8, scale: 1.25, color: '#10B981' },
          { kind: 'fountain', x: 0.5, z: -4.2, scale: 1.0, color: '#94A3B8' },
          { kind: 'flower', x: -3.2, z: 3.4, scale: 1.15, color: '#EC4899' },
        ];
      }
      if (shift === 1) {
        return [
          { kind: 'portal', x: 0, z: -6.4, scale: 1.45, color: '#A855F7' },
          { kind: 'rock', x: -6.5, z: -4.0, scale: 1.35, color: '#475569' },
          { kind: 'pine', x: 7.2, z: -5.4, scale: 1.3, color: '#059669' },
          { kind: 'chest', x: 2.5, z: 2.6, scale: 1.0, color: '#F59E0B' },
        ];
      }
      return [
        { kind: 'mountain', x: -8.5, z: -11, scale: 1.8, color: '#4338CA' },
        { kind: 'portal', x: 3.2, z: -6.0, scale: 1.35, color: '#38BDF8' },
        { kind: 'house', x: -6.2, z: -5.2, scale: 1.15, color: '#6D28D9' },
        { kind: 'chest', x: -1.8, z: 2.8, scale: 0.95, color: '#FBBF24' },
      ];
    }
    case 'ocean': {
      if (shift === 0) {
        return [
          { kind: 'boat', x: -5.8, z: -5.8, scale: 1.25, color: '#EA580C' },
          { kind: 'tree', x: 4.5, z: -3.2, scale: 1.15, color: '#16A34A' },
          { kind: 'rock', x: 7.0, z: -6.5, scale: 1.4, color: '#64748B' },
          { kind: 'chest', x: 1.8, z: 2.4, scale: 0.95, color: '#F59E0B' },
        ];
      }
      return [
        { kind: 'boat', x: 5.5, z: -5.2, scale: 1.3, color: '#DC2626' },
        { kind: 'rock', x: -6.5, z: -4.8, scale: 1.5, color: '#475569' },
        { kind: 'tree', x: -2.2, z: -3.0, scale: 1.05, color: '#22C55E' },
        { kind: 'chest', x: -1.5, z: 2.2, scale: 1.0, color: '#FBBF24' },
      ];
    }
    case 'classroom':
      return shift === 0
        ? [
            { kind: 'desk', x: -4.2, z: -2.0, scale: 1.05, color: '#B45309' },
            { kind: 'desk', x: 0, z: -2.0, scale: 1.05, color: '#B45309' },
            { kind: 'desk', x: 4.2, z: -2.0, scale: 1.05, color: '#B45309' },
            { kind: 'bookshelf', x: -8.0, z: -5.5, scale: 1.2, color: '#78350F' },
          ]
        : [
            { kind: 'stage', x: 0, z: -0.6, scale: 1.05, color: '#1E293B' },
            { kind: 'desk', x: -5.5, z: -3.6, scale: 1.0, color: '#92400E' },
            { kind: 'bookshelf', x: 7.5, z: -5.6, scale: 1.2, color: '#78350F' },
            { kind: 'streetlamp', x: -4.8, z: -3.2, scale: 0.9, color: '#38BDF8' },
          ];
    case 'indoor_studio':
      return shift === 0
        ? [
            { kind: 'stage', x: 0, z: -1.4, scale: 1.25, color: '#0F172A' },
            { kind: 'streetlamp', x: -5.6, z: -3.6, scale: 1.0, color: '#EC4899' },
            { kind: 'streetlamp', x: 5.6, z: -3.6, scale: 1.0, color: '#22D3EE' },
            { kind: 'portal', x: 0, z: -7.0, scale: 1.25, color: '#A855F7' },
          ]
        : [
            { kind: 'stage', x: 0, z: -1.0, scale: 1.35, color: '#1E1B4B' },
            { kind: 'building', x: -8.5, z: -7.5, scale: 1.35, color: '#0F172A' },
            { kind: 'building', x: 8.5, z: -7.5, scale: 1.35, color: '#1E1B4B' },
            { kind: 'streetlamp', x: -4.5, z: 2.8, scale: 0.95, color: '#38BDF8' },
          ];
    case 'mountain':
    case 'desert':
      return shift === 0
        ? [
            { kind: 'mountain', x: -8.5, z: -11, scale: 1.8, color: '#64748B' },
            { kind: 'mountain', x: 8.5, z: -11, scale: 2.0, color: '#475569' },
            { kind: 'rock', x: -4.2, z: -3.5, scale: 1.15, color: '#94A3B8' },
            { kind: 'pine', x: 5.5, z: -4.2, scale: 1.2, color: '#15803D' },
          ]
        : [
            { kind: 'mountain', x: 0, z: -12.5, scale: 2.1, color: '#475569' },
            { kind: 'house', x: -6.5, z: -5.5, scale: 1.05, color: '#92400E' },
            { kind: 'pine', x: 6.2, z: -4.5, scale: 1.25, color: '#166534' },
            { kind: 'rock', x: 2.5, z: 3.0, scale: 1.0, color: '#64748B' },
          ];
    case 'space':
      return shift === 0
        ? [
            { kind: 'portal', x: 0, z: -7.2, scale: 1.45, color: '#38BDF8' },
            { kind: 'rock', x: -7.2, z: -5.2, scale: 1.35, color: '#475569' },
            { kind: 'rock', x: 7.2, z: -4.5, scale: 1.25, color: '#64748B' },
          ]
        : [
            { kind: 'stage', x: 0, z: -1.0, scale: 1.3, color: '#1E293B' },
            { kind: 'portal', x: -4.5, z: -6.5, scale: 1.25, color: '#A855F7' },
            { kind: 'rock', x: 6.8, z: -5.0, scale: 1.5, color: '#334155' },
          ];
    default: {
      if (/\b(football|soccer|goal|match)\b/.test(lower)) {
        return [
          { kind: 'goalpost', x: 7.2, z: 0, scale: 1.15, color: '#F8FAFC' },
          { kind: 'ball', x: actIdx % 2 === 0 ? 1.0 : 4.2, z: 0.4, scale: 1.0, color: '#F8FAFC' },
          { kind: 'tree', x: -7.5, z: -5.2, scale: 1.2, color: '#16A34A' },
          { kind: 'tree', x: 6.0, z: -6.4, scale: 1.15, color: '#22C55E' },
        ];
      }
      return shift === 0
        ? [
            { kind: 'house', x: -7, z: -6, scale: 1.15, color: '#EA580C' },
            { kind: 'tree', x: 6, z: -5, scale: 1.25, color: '#16A34A' },
            { kind: 'fountain', x: 0, z: -4.5, scale: 1.0, color: '#94A3B8' },
            { kind: 'flower', x: -3, z: 3.4, scale: 1.1, color: '#EC4899' },
          ]
        : [
            { kind: 'pine', x: -6.5, z: -5.2, scale: 1.25, color: '#15803D' },
            { kind: 'tree', x: 5.2, z: -5.5, scale: 1.3, color: '#22C55E' },
            { kind: 'rock', x: -1.8, z: -3.8, scale: 1.0, color: '#64748B' },
            { kind: 'flower', x: 3.8, z: 3.2, scale: 1.1, color: '#F59E0B' },
          ];
    }
  }
}

const CAMERA_SEQUENCE: VideoCameraShot[] = [
  'establish-orbit',
  'tracking',
  'low-angle',
  'dolly-in',
  'zoom-sweep',
  'aerial-flyover',
];

function buildActArcProgression(
  primaryBiome: VideoBiome,
  baseMood: VideoMood,
  baseWeather: VideoWeatherType,
  sceneCount: number,
  lower: string
): Array<{ biome: VideoBiome; mood: VideoMood; weather: VideoWeatherType }> {
  const acts: Array<{ biome: VideoBiome; mood: VideoMood; weather: VideoWeatherType }> = [];
  for (let i = 0; i < sceneCount; i++) {
    let biome = primaryBiome;
    let mood = baseMood;
    let weather = baseWeather;

    // Evolve lighting & weather realistically across the film arc
    if (sceneCount >= 4) {
      if (i === 0) {
        mood = baseMood === 'stormy' ? 'golden_hour' : baseMood;
      } else if (i === 1) {
        // Peak chase / transition act
        if (primaryBiome === 'forest' && /(city|chase|street|car)/i.test(lower)) {
          biome = 'city';
        }
      } else if (i === sceneCount - 2) {
        // Climax dramatic beat
        mood = baseMood === 'daylight' ? 'golden_hour' : baseMood;
        if (baseWeather === 'clear' && (biome === 'city' || biome === 'cyber_arena')) {
          weather = 'rain';
        }
      } else if (i === sceneCount - 1) {
        // Grand finale glow
        mood = biome === 'cyber_arena' || biome === 'space' ? 'night_neon' : 'golden_hour';
        if (biome === 'fantasy_kingdom') weather = 'embers';
      }
    }
    acts.push({ biome, mood, weather });
  }
  return acts;
}

function buildPresentationSlides(
  topic: string,
  count: number,
  language: AppLanguage
): Array<{ title: string; narration: string; subtitle: string; keyPoints: string[] }> {
  const clean = topic.trim();
  const shortSubject =
    clean
      .replace(/^(create|make|generate|build|a|an|the|presentation|slideshow|slides|pitch\s*deck)\s+/i, '')
      .split(/\s+/)
      .slice(0, 7)
      .join(' ') || 'Strategic Overview';
  const clauses = clean
    .split(/[.!?;\n,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 4);
  const isHindi = language === 'Hindi' || language === 'Hinglish';

  const deckBlueprints = [
    {
      title: `Slide 1: ${shortSubject}`,
      narration: isHindi
        ? `Namaste — aaj ke presentation mein hum ${shortSubject} ke mukhya pehlu aur vision ko samjhenge.`
        : `Welcome to this visual deck exploring ${shortSubject}, key opportunities, and our core strategy.`,
      keyPoints: [
        clauses[0]?.slice(0, 44) || `Core focus: ${shortSubject.slice(0, 30)}`,
        isHindi ? 'Clear problem aur market opportunity' : 'Clear vision & measurable goals',
        isHindi ? 'Data-driven blueprint aur growth' : 'Data-backed roadmap & outcomes',
      ],
    },
    {
      title: 'Slide 2: Core Insights & Data',
      narration: isHindi
        ? `${shortSubject} ke mukhya trends, numbers aur woh drivers dekhein jo tezi se growth laa rahe hain.`
        : `Looking at ${shortSubject} drivers and metrics, clear patterns highlight where momentum is accelerating.`,
      keyPoints: [
        clauses[1]?.slice(0, 44) || '3.2x faster execution velocity',
        isHindi ? 'High engagement aur steady growth' : 'Rising adoption across key segments',
        isHindi ? 'Smart efficiency aur cost optimization' : 'Measurable KPI lift quarter-over-quarter',
      ],
    },
    {
      title: 'Slide 3: Architecture & Workflow',
      narration: isHindi
        ? `${shortSubject} ka step-by-step workflow complex kaam ko aasan, fast aur scalable bana deta hai.`
        : `This streamlined three-stage workflow turns ${shortSubject} challenges into repeatable execution.`,
      keyPoints: [
        clauses[2]?.slice(0, 44) || 'Stage 1: Automated discovery & setup',
        'Stage 2: Real-time intelligent execution',
        'Stage 3: Continuous quality & tracking',
      ],
    },
    {
      title: 'Slide 4: Impact & Performance',
      narration: isHindi
        ? `Real-world results dikhate hain ki ${shortSubject} me sahi execution se trust aur speed dono badhte hain.`
        : `Real-world deployment proves stronger reliability, faster turnaround, and sustained audience impact.`,
      keyPoints: [
        '98% operational reliability score',
        '60% reduction in manual effort',
        clauses[3]?.slice(0, 44) || 'Verified scale across teams',
      ],
    },
    {
      title: 'Slide 5: Strategic Roadmap',
      narration: isHindi
        ? `Agle charan mein hum ${shortSubject} ko naye features ke saath next level par le jaayenge.`
        : `Over the next quarters, Phase II expands automation, partner integrations, and global reach.`,
      keyPoints: [
        'Q1–Q2: Core launch & early scale',
        'Q3: Deep analytics & ecosystem',
        'Q4: Enterprise & global rollout',
      ],
    },
    {
      title: 'Slide 6: Key Takeaways & Next Steps',
      narration: isHindi
        ? `Toh doston, yeh tha ${shortSubject} ka poora summary — ab milkar agle step par kaam shuru karte hain.`
        : `To wrap up ${shortSubject}: clear focus, proven momentum, and an actionable plan ready for launch.`,
      keyPoints: [
        'Clear problem-solution alignment',
        'Proven metrics & scalable engine',
        'Ready for immediate action today',
      ],
    },
  ];

  return Array.from({ length: count }, (_, idx) => {
    const bp = deckBlueprints[idx % deckBlueprints.length];
    return {
      title: bp.title,
      narration: bp.narration,
      subtitle: bp.narration.length > 82 ? `${bp.narration.slice(0, 79).trimEnd()}...` : bp.narration,
      keyPoints: bp.keyPoints,
    };
  });
}

function buildShortsBeats(
  topic: string,
  count: number,
  language: AppLanguage
): Array<{ title: string; narration: string; subtitle: string; keyPoints: string[] }> {
  const clean = topic.trim();
  const shortSubject =
    clean
      .replace(/^(create|make|generate|a|an|the|youtube|yt|short|shorts|reel|reels|tiktok)\s+/i, '')
      .split(/\s+/)
      .slice(0, 7)
      .join(' ') || 'this wild moment';
  const isHindi = language === 'Hindi' || language === 'Hinglish';

  const shortsBlueprints = [
    {
      title: 'HOOK · Wait For This!',
      narration: isHindi
        ? `Ruko zara! Dekho ${shortSubject} kaise ekdum full speed par aata hai!`
        : `Stop scrolling! Watch what happens when ${shortSubject} kicks into full overdrive right now.`,
      keyPoints: ['01 · SCROLL-STOP HOOK', shortSubject.slice(0, 28)],
    },
    {
      title: 'TWIST · The Secret Move',
      narration: isHindi
        ? `Asli twist yahin chhupa hai — ${shortSubject} ek pal me poora scene palat deta hai!`
        : `Here is the hidden twist inside ${shortSubject} — everything shifts in a single second!`,
      keyPoints: ['02 · BIG REVEAL', 'Watch the speed shift'],
    },
    {
      title: 'CLIMAX · Peak Energy',
      narration: isHindi
        ? `Ab dekho full power — roshni, speed aur action ek saath peak par pahunch gaya!`
        : `Peak intensity hits right here — lights, motion, and unstoppable energy colliding live!`,
      keyPoints: ['03 · PEAK MOMENT', 'Maximum impact'],
    },
    {
      title: 'PAYOFF · Clean Finish',
      narration: isHindi
        ? `Yeh toh bas shuruat thi — batao agle scene me kya upgrade dekhna hai!`
        : `Now that is a clean finish! Tell us what wild twist to direct next.`,
      keyPoints: ['04 · FINAL PAYOFF', 'Crisp closing beat'],
    },
  ];

  return Array.from({ length: count }, (_, idx) => {
    const bp = shortsBlueprints[idx % shortsBlueprints.length];
    return {
      title: bp.title,
      narration: bp.narration,
      subtitle: bp.narration.length > 78 ? `${bp.narration.slice(0, 75).trimEnd()}...` : bp.narration,
      keyPoints: bp.keyPoints,
    };
  });
}

function extractPromptDetailBeats(topic: string): {
  clauses: string[];
  wordCount: number;
  detailTier: 'concise' | 'standard' | 'detailed';
  lensNotes: string[];
} {
  const clean = topic.trim();
  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  const rawClauses = clean
    .split(/(?:[.!?;\n]+|,\s*(?:then|and\s+then|next|after\s+that|suddenly|finally|while|as\s+the)\s+)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);
  const clauses = rawClauses.length > 0 ? rawClauses : [clean];
  const detailTier: 'concise' | 'standard' | 'detailed' =
    wordCount >= 32 || clauses.length >= 4 ? 'detailed' : wordCount >= 14 || clauses.length >= 2 ? 'standard' : 'concise';
  const lensNotes = [
    '24mm wide anamorphic establish, sweeping parallax',
    '35mm dynamic gimbal tracking, natural depth compression',
    '50mm low-angle push-in, sculpted rim lighting',
    '85mm shallow-DOF hero close-up, crisp micro-textures',
    '28mm aerial drone crane sweep, volumetric atmosphere',
    '40mm side-pan motion blur, glowing specular highlights',
    '70mm over-the-shoulder reveal, layered foreground bokeh',
    '24mm sunset horizon pullback, long dramatic shadows',
    '50mm orbit arc freeze-frame, floating atmospheric particles',
    '35mm golden epilogue glide, reflective wet surfaces',
  ];
  return { clauses, wordCount, detailTier, lensNotes };
}

function buildCinematicBeats(
  topic: string,
  count: number,
  primaryBiome: VideoBiome,
  language: AppLanguage,
  clauses?: string[]
): Array<{ title: string; narration: string; subtitle: string; keyPoint: string }> {
  const clean = topic.trim();
  const sentences =
    clauses && clauses.length > 0
      ? clauses
      : clean
          .split(/[.!?;\n]+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 5);

  const shortSubject =
    clean
      .replace(/^(create|make|generate|a|an|the|explain)\s+/i, '')
      .split(/\s+/)
      .slice(0, 8)
      .join(' ') || 'the journey';

  const isHindi = language === 'Hindi' || language === 'Hinglish';

  const actBlueprints = [
    {
      title: 'Wide Horizon Establish',
      narration: isHindi
        ? `Kahani ki shuruat hoti hai — ${shortSubject} ek shandaar drishya mein jeevant ho uthta hai.`
        : `Sweeping wide across the horizon as ${shortSubject} steps into motion under dramatic light.`,
      keyPoint: 'Wide orbit · Opening establish',
    },
    {
      title: 'Tracking Momentum',
      narration: isHindi
        ? `Raftar tez hoti hai jab ${shortSubject} aage badhta hai aur camera saath track karta hai.`
        : `Momentum surges forward through the world as the camera locks into a fluid tracking push on ${shortSubject}.`,
      keyPoint: 'Tracking pan · Rising pace',
    },
    {
      title: 'Low-Angle Tension',
      narration: isHindi
        ? `Mausam aur roshni badalti hai — ab ${shortSubject} ke har kadam par romanch dikhta hai.`
        : `Atmosphere deepens and shadows stretch as a low-angle push brings ${shortSubject} into sharp focus.`,
      keyPoint: 'Low-angle dolly · Dramatic tension',
    },
    {
      title: 'Detail Close-Up Beat',
      narration: isHindi
        ? `Har chhota detail ubhar kar aata hai — textures, reflections, aur tez energy poora mahaul badal deti hai.`
        : `A razor-sharp close-up lingers on intricate surface detail, dynamic reflections, and focused energy.`,
      keyPoint: '85mm close-up · Visual craft',
    },
    {
      title: 'Climax Breakthrough',
      narration: isHindi
        ? `Sabse bada mod — tez movement aur roshan energy ke beech poora scene chamak uthta hai.`
        : `At peak velocity, light trails and dynamic motion converge in a high-energy climax sequence.`,
      keyPoint: 'Dolly-in · Peak climax beat',
    },
    {
      title: 'Escalation Sequence',
      narration: isHindi
        ? `Kahani aur gehri hoti hai — naye angles aur dramatic shadows action ko agle level par le jaate hain.`
        : `The sequence escalates with swept camera angles, layered atmospheric depth, and accelerating pace.`,
      keyPoint: 'Dynamic orbit · Escalation',
    },
    {
      title: 'Golden Crane Finale',
      narration: isHindi
        ? `Oonchai se aakhiri drishya — sunahri roshni mein ${shortSubject} ka poora safar dikhta hai.`
        : `Rising into a sweeping aerial crane shot, golden light bathes the landscape as the finale unfolds.`,
      keyPoint: 'Aerial flyover · Resolution',
    },
    {
      title: 'Epilogue Sweep',
      narration: isHindi
        ? `Safar poora hota hai, aur ek yaadgar nazara screen par chhod jaata hai.`
        : `A serene horizon sweep closes the sequence with lingering reflections and glowing atmosphere.`,
      keyPoint: 'Zoom sweep · Closing epilogue',
    },
  ];

  return Array.from({ length: count }, (_, idx) => {
    const bp = actBlueprints[idx % actBlueprints.length];
    const uniqueSentence =
      sentences.length > 1 && sentences[idx]
        ? sentences[idx]
        : idx === 0 && sentences.length === 1 && sentences[0].length > 35
          ? sentences[0]
          : undefined;
    const derivedShortLabel = uniqueSentence
      ? uniqueSentence.split(/\s+/).slice(0, 4).join(' ').replace(/[,:;]+$/, '')
      : '';
    const title = `Shot ${idx + 1} · ${derivedShortLabel && derivedShortLabel.length >= 4 && sentences.length > 1 ? derivedShortLabel : bp.title}`;
    const narration = uniqueSentence || bp.narration;
    return {
      title,
      narration,
      subtitle: narration.length > 88 ? `${narration.slice(0, 85).trimEnd()}...` : narration,
      keyPoint:
        uniqueSentence && uniqueSentence.length <= 52
          ? uniqueSentence
          : `${bp.keyPoint} · ${primaryBiome.replace('_', ' ')}`,
    };
  });
}

export function synthesizeLocalVideoStoryboard(
  params: LocalVideoDirectorParams
): VideoStoryboard {
  const rawTopic = params.topic.trim() || 'A cinematic 3D adventure across living worlds';
  const rawLower = rawTopic.toLowerCase();
  const normalized = normalizeMultilingualPrompt(rawTopic);
  const lower = `${rawTopic} ${normalized}`.toLowerCase();

  const isSlideshow = params.videoType === 'presentation_slideshow';
  const isShorts = params.videoType === 'shorts';

  const rawBiome = inferBiomeFromText(rawLower, params.style);
  const primaryBiome = isSlideshow
    ? 'indoor_studio'
    : rawBiome !== 'forest' || /\b(forest|park|meadow|jungle|garden|village|woods|nature|trees)\b/.test(rawLower)
      ? rawBiome
      : inferBiomeFromText(lower, params.style);
  const baseMood = isSlideshow
    ? 'cozy'
    : inferMoodFromTopic(rawLower, params.style, primaryBiome);
  const baseWeather = isSlideshow ? 'clear' : inferWeatherFromText(rawLower, primaryBiome, baseMood);
  const actorTemplates = inferActorsFromTopic(rawLower);

  const detailMeta = extractPromptDetailBeats(rawTopic);
  const baseSceneCount = isSlideshow
    ? params.durationSeconds >= 120
      ? 6
      : 5
    : isShorts
      ? detailMeta.detailTier === 'detailed'
        ? 6
        : 4
      : params.durationSeconds >= 180
        ? 6
        : params.durationSeconds >= 90
          ? 5
          : 4;
  // Scale shots dynamically when the user explains a richer, multi-sentence / multi-clause story
  const detailBonus =
    detailMeta.detailTier === 'detailed'
      ? Math.max(2, detailMeta.clauses.length - baseSceneCount)
      : detailMeta.detailTier === 'standard'
        ? 1
        : 0;
  const sceneCount = Math.max(3, Math.min(10, baseSceneCount + detailBonus));

  const slideBeats = isSlideshow
    ? buildPresentationSlides(rawTopic, sceneCount, params.language)
    : null;
  const shortsBeats = isShorts
    ? buildShortsBeats(rawTopic, sceneCount, params.language)
    : null;
  const beats =
    slideBeats ||
    shortsBeats ||
    buildCinematicBeats(rawTopic, sceneCount, primaryBiome, params.language, detailMeta.clauses).map((b) => ({
      title: b.title,
      narration: b.narration,
      subtitle: b.subtitle,
      keyPoints: [b.keyPoint],
    }));

  const actArcs = isSlideshow
    ? Array.from({ length: sceneCount }, () => ({
        biome: 'indoor_studio' as VideoBiome,
        mood: 'cozy' as VideoMood,
        weather: 'clear' as VideoWeatherType,
      }))
    : buildActArcProgression(primaryBiome, baseMood, baseWeather, sceneCount, lower);

  // Curved multi-directional cinematic blocking trajectories across acts (never repetitive X ping-pong)
  const sceneMotionPlans: Array<{ start: [number, number]; end: [number, number] }> = [
    { start: [-8.2, 2.4], end: [6.8, -1.6] },
    { start: [-5.5, -4.2], end: [7.6, 2.8] },
    { start: [7.2, 3.2], end: [-6.4, -2.1] },
    { start: [-9.0, 0.4], end: [8.6, 0.2] },
    { start: [4.8, -4.6], end: [-5.6, 3.6] },
    { start: [-6.0, 2.2], end: [5.5, -2.4] },
  ];

  const expandVisualTopicForPrompt = (topicText: string): string => {
    const clean = String(topicText || '').trim();
    const lc = clean.toLowerCase();
    const cues: string[] = [];
    if (/\b(dancer|dance|naach|nach|taiyaari|taiyari|rehearsal|choreo|hip hop|party)\b/.test(lc)) {
      cues.push(
        'dynamic dancer mid-motion on a moody concert rehearsal stage, sweat sheen, theatrical volumetric spotlights, floating stage haze, crisp footwork reflections on glossy wood floor'
      );
    }
    if (/\b(car|gaadi|gadi|supercar|racing|drift|gt|ferrari|lambo)\b/.test(lc)) {
      cues.push(
        'sleek aerodynamic metallic supercar with glowing LED headlights reflecting on rain-slicked neon city asphalt, brake disc heat shimmer, shallow motion blur'
      );
    }
    if (/\b(shehar|city|mumbai|delhi|cyber|street|bazaar)\b/.test(lc)) {
      cues.push('rain-slicked metropolis boulevard at twilight with neon signage bokeh and glowing skyscrapers');
    }
    if (/\b(pahad|mountain|snow|barf|himalaya)\b/.test(lc)) {
      cues.push('majestic snow-dusted alpine peaks bathed in golden sunrise mist and atmospheric clouds');
    }
    if (/\b(samundar|ocean|sea|beach|underwater|paani)\b/.test(lc)) {
      cues.push('deep turquoise ocean swells with sunlit caustic rays and sea spray mist');
    }
    if (/\b(chai|coffee|cafe|kitchen|food|khana)\b/.test(lc)) {
      cues.push('steaming artisanal chai poured in warm tungsten cafe lighting, macro steam wisps, shallow depth of field');
    }
    if (/\b(khiladi|player|cricket|football|stadium|training|gym|fitness|workout)\b/.test(lc)) {
      cues.push('athletic champion training under dramatic stadium floodlights with dust particles and sharp rim light');
    }
    if (cues.length > 0) {
      return `${clean} (${cues.join('; ')})`;
    }
    return clean;
  };

  const expandedSubject = expandVisualTopicForPrompt(rawTopic);

  const scenesRaw: VideoScene[] = beats.map((beat, idx) => {
    const plan = sceneMotionPlans[idx % sceneMotionPlans.length];
    const arc = actArcs[idx];
    const shot: VideoCameraShot =
      params.cameraOverride && params.cameraOverride !== 'auto'
        ? params.cameraOverride
        : CAMERA_SEQUENCE[idx % CAMERA_SEQUENCE.length];

    const wantsDance = /\b(dance|dancing|dancer|naach|nach|taiyaari|taiyari|party|disco|club|concert|dj|hip hop|tiktok)\b/.test(lower);
    const actors: VideoActorSpec[] = actorTemplates.map((t, aIdx) => {
      const action = isSlideshow
        ? aIdx === 0
          ? 'talk'
          : 'wave'
        : t.role === 'car'
          ? 'drive'
          : t.role === 'drone' || t.role === 'bird' || t.role === 'dragon' || t.role === 'rocket'
            ? 'fly'
            : wantsDance && (t.role === 'human' || t.role === 'robot' || t.role === 'student')
              ? 'dance'
              : t.role === 'wizard' && idx === sceneCount - 2
                ? 'cast-spell'
                : idx === 1 || idx === 3
                  ? 'run'
                  : idx === sceneCount - 1 && t.role !== 'robot'
                    ? 'wave'
                    : 'walk';

      const offsetZ = (aIdx - 0.5) * 2.1;
      const offsetX = aIdx * -1.1;
      return {
        id: `actor_${t.role}_${aIdx}`,
        role: t.role,
        color: t.color,
        accentColor: t.accent,
        action,
        expression:
          idx === sceneCount - 1
            ? 'happy'
            : idx === sceneCount - 2
              ? 'excited'
              : 'focused',
        startPos: [plan.start[0] + offsetX, plan.start[1] + offsetZ],
        endPos: [plan.end[0] + offsetX * 0.5, plan.end[1] + offsetZ],
        scale: t.role === 'car' || t.role === 'dragon' ? 1.12 : 1.04,
      };
    });

    const isNight = arc.mood === 'night_neon' || arc.biome === 'space' || arc.biome === 'cyber_arena';
    const isGolden = arc.mood === 'golden_hour';

    return {
      id: `local_sc_${idx + 1}`,
      title: beat.title,
      narration: beat.narration,
      subtitle: beat.subtitle,
      keyPoints: beat.keyPoints,
      durationSeconds: 10,
      biome: arc.biome,
      mood: arc.mood,
      weather: arc.weather,
      cameraShot: shot,
      cameraMotion: isSlideshow ? 'pan-right' : idx % 2 === 0 ? 'orbit' : 'zoom-in',
      transition: isSlideshow ? 'wipe' : idx === sceneCount - 2 ? 'zoom' : 'crossfade',
      background: {
        topColor: isSlideshow ? '#090F1E' : isNight ? '#070B18' : isGolden ? '#312E81' : '#0284C7',
        bottomColor: isSlideshow ? '#0F172A' : isNight ? '#1E1B4B' : isGolden ? '#FDBA74' : '#BAE6FD',
        accentColor: actorTemplates[0]?.accent || '#38BDF8',
        atmosphere:
          isSlideshow
            ? 'minimal'
            : arc.biome === 'space' || isNight
              ? 'stars'
              : isGolden
                ? 'bokeh'
                : 'minimal',
      },
      actors,
      props: buildPropsForAct(arc.biome, idx, lower),
      elements: [],
      imagePrompt: `Ultra-realistic 35mm anamorphic cinema still, ${detailMeta.lensNotes[idx % detailMeta.lensNotes.length]}, ${shot.replace(/-/g, ' ')} framing, ${isSlideshow ? 'editorial studio composition' : idx % 2 === 0 ? 'sweeping orbit tracking shot' : 'dramatic shallow-DOF dolly-in'}: ${expandedSubject}. Specific moment (${idx + 1}/${sceneCount}): ${beat.title} — ${beat.narration}. Environment: ${arc.biome.replace('_', ' ')} setting, ${arc.mood.replace('_', ' ')} volumetric rim lighting, ${arc.weather} atmosphere, rich surface micro-textures, natural skin/metal specular highlights, optical bokeh depth, physically plausible shadows, zero embedded text or watermark.`,
    };
  });

  const normalizedScenes = normalizeStoryboardDurations(
    enforceCharacterConsistency(scenesRaw),
    params.durationSeconds
  );
  const titleWords = rawTopic.split(/\s+/).slice(0, 6).join(' ');
  const draft: VideoStoryboard = {
    id: `vid_local_${Date.now()}`,
    title: titleWords.length > 4 ? titleWords : 'NEXORA Flow Cinema',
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

/**
 * Flow-style Scene Extension: generates a seamless continuation act matching the
 * existing protagonist, ending coordinates, and cinematic momentum.
 */
export function extendLocalVideoStoryboard(
  existing: VideoStoryboard,
  extensionSeconds = 15,
  continuationPrompt = ''
): VideoStoryboard {
  const scenes = existing.scenes || [];
  const lastScene = scenes[scenes.length - 1];
  if (!lastScene) {
    return existing;
  }

  const nextIndex = scenes.length + 1;
  const cleanCont = continuationPrompt.trim();
  const nextShotPool: VideoCameraShot[] = [
    'aerial-flyover',
    'low-angle-push',
    'zoom-sweep',
    'tracking',
  ];
  const nextShot = nextShotPool[nextIndex % nextShotPool.length];
  const nextMood: VideoMood =
    lastScene.mood === 'daylight'
      ? 'golden_hour'
      : lastScene.mood === 'golden_hour'
        ? 'night_neon'
        : lastScene.mood;

  const continuedActors: VideoActorSpec[] = (lastScene.actors || []).map((a, idx) => {
    const startX = Math.max(-9, Math.min(9, a.endPos?.[0] ?? -4));
    const startZ = Math.max(-6, Math.min(6, a.endPos?.[1] ?? 0));
    const endX = startX > 0 ? -Math.min(8, startX + 2) : Math.min(8, Math.abs(startX) + 3);
    const endZ = startZ > 0 ? -2.2 + idx * 1.4 : 2.2 + idx * 1.4;
    return {
      ...a,
      startPos: [startX, startZ],
      endPos: [endX, endZ],
      expression: 'excited',
    };
  });

  const narration =
    cleanCont ||
    `Continuing the sequence into Act ${nextIndex} as shifting evening light reveals a brand-new horizon ahead.`;

  const extendedScene: VideoScene = {
    id: `ext_sc_${Date.now()}_${nextIndex}`,
    title: `Act ${nextIndex}: Flow Extension`,
    narration,
    subtitle: narration.length > 82 ? `${narration.slice(0, 79).trimEnd()}...` : narration,
    keyPoints: [`Extended scene · ${nextMood.replace('_', ' ')}`],
    durationSeconds: Math.max(8, Math.min(30, Math.round(extensionSeconds))),
    biome: lastScene.biome,
    mood: nextMood,
    weather: lastScene.weather || 'clear',
    cameraShot: nextShot,
    cameraMotion: 'orbit',
    transition: 'crossfade',
    background: {
      ...lastScene.background,
      topColor: nextMood === 'night_neon' ? '#070B18' : '#312E81',
      bottomColor: nextMood === 'night_neon' ? '#1E1B4B' : '#FDBA74',
    },
    actors: continuedActors,
    props: buildPropsForAct(lastScene.biome, nextIndex, cleanCont.toLowerCase()),
    elements: lastScene.elements || [],
  };

  const nextScenes = enforceCharacterConsistency([...scenes, extendedScene]);
  const updated: VideoStoryboard = {
    ...existing,
    totalDurationSeconds: nextScenes.reduce((s, sc) => s + sc.durationSeconds, 0),
    scenes: nextScenes,
  };
  return {
    ...updated,
    qualityReport: validateVideoStoryboardQuality(updated),
  };
}
