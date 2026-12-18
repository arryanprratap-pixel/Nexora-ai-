import type {
  AppLanguage,
  MusicBlueprint,
  MusicDrumPattern,
  MusicGenre,
  MusicLeadVoice,
  MusicMood,
  MusicScale,
  MusicSectionPlan,
} from '../types/nexora';

export const MUSIC_GENRES: MusicGenre[] = [
  'Lo-Fi Chill',
  'Desi Pop / Bollywood',
  'Synthwave',
  'Cinematic Orchestral',
  'Trap / Hip-Hop',
  'EDM / House',
  'Acoustic Indie',
  'Ambient Meditation',
];

export const MUSIC_MOODS: MusicMood[] = [
  'Uplifting',
  'Melancholic',
  'Energetic',
  'Romantic',
  'Dark & Suspense',
  'Peaceful',
  'Heroic',
];

export const MUSIC_KEYS: string[] = [
  'Am',
  'C',
  'Dm',
  'Em',
  'F',
  'G',
  'Fm',
  'D',
  'Bm',
  'Cm',
];

interface GenreProfile {
  defaultMood: MusicMood;
  bpm: number;
  key: string;
  scale: MusicScale;
  drumPattern: MusicDrumPattern;
  leadVoice: MusicLeadVoice;
  chords: number[][];
  chordLabels: string[];
  motifOffsets: number[];
  bassRootOffsets: number[];
  palette: [string, string];
  productionNotes: string;
}

const GENRE_PROFILES: Record<MusicGenre, GenreProfile> = {
  'Lo-Fi Chill': {
    defaultMood: 'Melancholic',
    bpm: 82,
    key: 'Dm',
    scale: 'dorian',
    drumPattern: 'boom_bap',
    leadVoice: 'piano',
    chords: [
      [0, 3, 7, 10],
      [5, 9, 12, 16],
      [-2, 2, 5, 9],
      [7, 10, 14, 17],
    ],
    chordLabels: ['Dm7', 'G9', 'Cmaj7', 'Am7'],
    motifOffsets: [12, 14, 15, 19, 17, 14, 12, 10],
    bassRootOffsets: [0, 5, -2, 7],
    palette: ['#6366F1', '#22D3EE'],
    productionNotes: 'Warm dusty Rhodes seventh voicings layered over swung boom-bap groove and mellow low-pass sub bass.',
  },
  'Desi Pop / Bollywood': {
    defaultMood: 'Romantic',
    bpm: 106,
    key: 'Em',
    scale: 'harmonicMinor',
    drumPattern: 'desi_dholak',
    leadVoice: 'sitar',
    chords: [
      [0, 3, 7, 12],
      [-4, 0, 3, 7],
      [-2, 2, 5, 10],
      [-5, -1, 2, 7],
    ],
    chordLabels: ['Em', 'Cmaj7', 'D6', 'Bm7'],
    motifOffsets: [12, 15, 14, 12, 11, 12, 15, 19],
    bassRootOffsets: [0, -4, -2, -5],
    palette: ['#F59E0B', '#EC4899'],
    productionNotes: 'Syncopated dholak/tabla transient rhythm paired with expressive sitar-pluck phrases and lush chord swells.',
  },
  Synthwave: {
    defaultMood: 'Energetic',
    bpm: 118,
    key: 'Am',
    scale: 'minor',
    drumPattern: 'synthwave',
    leadVoice: 'synth',
    chords: [
      [0, 3, 7, 12],
      [-4, 0, 3, 8],
      [-5, -1, 2, 7],
      [-2, 2, 5, 10],
    ],
    chordLabels: ['Am', 'Fmaj7', 'G', 'Em7'],
    motifOffsets: [12, 19, 15, 14, 12, 15, 19, 24],
    bassRootOffsets: [0, -4, -5, -2],
    palette: ['#8B5CF6', '#06B6D4'],
    productionNotes: 'Driving 8th-note analog bass pulse, gated retro snare punch, and wide detuned polysynth arpeggio lead.',
  },
  'Cinematic Orchestral': {
    defaultMood: 'Heroic',
    bpm: 94,
    key: 'Cm',
    scale: 'minor',
    drumPattern: 'orchestral',
    leadVoice: 'strings',
    chords: [
      [0, 3, 7, 12],
      [-4, 0, 3, 7],
      [-2, 2, 5, 7],
      [7, 11, 14, 19],
    ],
    chordLabels: ['Cm', 'Ab', 'Bb', 'G'],
    motifOffsets: [12, 14, 15, 19, 20, 19, 15, 14],
    bassRootOffsets: [0, -4, -2, -5],
    palette: ['#D97706', '#3B82F6'],
    productionNotes: 'Wide orchestral string bed, deep timpani impacts, and dramatic rising brass-bell harmonic cadence.',
  },
  'Trap / Hip-Hop': {
    defaultMood: 'Dark & Suspense',
    bpm: 136,
    key: 'Fm',
    scale: 'harmonicMinor',
    drumPattern: 'trap_808',
    leadVoice: 'bells',
    chords: [
      [0, 3, 7],
      [1, 4, 8],
      [-4, 0, 3],
      [-5, -1, 2],
    ],
    chordLabels: ['Fm', 'F#', 'Db', 'C7'],
    motifOffsets: [12, 13, 19, 16, 15, 13, 12, 7],
    bassRootOffsets: [0, 1, -4, -5],
    palette: ['#EF4444', '#6366F1'],
    productionNotes: 'Hard sub-808 bassline with crisp double-time hi-hat rolls and haunting minor bell counter-melody.',
  },
  'EDM / House': {
    defaultMood: 'Uplifting',
    bpm: 126,
    key: 'G',
    scale: 'major',
    drumPattern: 'four_on_floor',
    leadVoice: 'synth',
    chords: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [-5, -1, 2, 7],
      [-7, -3, 0, 4],
    ],
    chordLabels: ['Gmaj7', 'Em', 'D', 'C'],
    motifOffsets: [12, 16, 19, 23, 19, 16, 14, 12],
    bassRootOffsets: [0, -3, -5, -7],
    palette: ['#06B6D4', '#10B981'],
    productionNotes: 'Sidechain-pumped progressive house chords on a tight four-on-the-floor club kick and bright festival lead.',
  },
  'Acoustic Indie': {
    defaultMood: 'Peaceful',
    bpm: 98,
    key: 'C',
    scale: 'major',
    drumPattern: 'acoustic',
    leadVoice: 'pluck',
    chords: [
      [0, 4, 7, 12],
      [7, 11, 14, 19],
      [9, 12, 16, 19],
      [5, 9, 12, 17],
    ],
    chordLabels: ['C', 'G', 'Am7', 'Fmaj7'],
    motifOffsets: [12, 16, 14, 12, 9, 12, 14, 16],
    bassRootOffsets: [0, -5, -3, -7],
    palette: ['#10B981', '#F59E0B'],
    productionNotes: 'Intimate fingerpicked acoustic chords, warm woody bass, and brushed organic percussion.',
  },
  'Ambient Meditation': {
    defaultMood: 'Peaceful',
    bpm: 66,
    key: 'F',
    scale: 'pentatonic',
    drumPattern: 'ambient',
    leadVoice: 'bells',
    chords: [
      [0, 4, 7, 14],
      [-3, 0, 4, 12],
      [-5, -1, 2, 12],
      [0, 7, 12, 16],
    ],
    chordLabels: ['Fadd9', 'Dm7', 'Csus2', 'Fmaj7'],
    motifOffsets: [12, 16, 19, 21, 19, 14, 12, 9],
    bassRootOffsets: [0, -3, -5, 0],
    palette: ['#14B8A6', '#6366F1'],
    productionNotes: 'Spacious evolving harmonic drone, soft resonant chimes, and deep calming sub-harmonic breath.',
  },
};

const KEY_TO_MIDI: Record<string, number> = {
  C: 60,
  Cm: 60,
  'C#': 61,
  D: 62,
  Dm: 62,
  Eb: 63,
  E: 64,
  Em: 64,
  F: 53,
  Fm: 53,
  'F#': 54,
  'F#m': 54,
  G: 55,
  Gm: 55,
  Ab: 56,
  A: 57,
  Am: 57,
  Bb: 58,
  B: 59,
  Bm: 59,
};

export function keyLabelToRootMidi(musicalKey: string): number {
  const clean = (musicalKey || 'Am').trim();
  return KEY_TO_MIDI[clean] ?? 57;
}

export function midiToFrequency(midiNote: number): number {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

export function inferGenreFromPrompt(prompt: string): MusicGenre {
  const p = (prompt || '').toLowerCase();
  if (/bollywood|desi|hindi|hinglish|punjabi|dholak|tabla|sitar|bhangra|garba|ishq|dil|pyaar|yaari/.test(p)) {
    return 'Desi Pop / Bollywood';
  }
  if (/synthwave|cyber|retro|80s|neon|vaporwave|night drive|arcade|outrun/.test(p)) {
    return 'Synthwave';
  }
  if (/trap|hip.?hop|rap|808|drill|phonk|beat|freestyle/.test(p)) {
    return 'Trap / Hip-Hop';
  }
  if (/edm|house|techno|trance|club|festival|rave|dubstep|dj/.test(p)) {
    return 'EDM / House';
  }
  if (/orchestr|cinematic|epic|trailer|boss|battle|symphony|movie|hero|war/.test(p)) {
    return 'Cinematic Orchestral';
  }
  if (/acoustic|guitar|indie|folk|unplugged|campfire|singer/.test(p)) {
    return 'Acoustic Indie';
  }
  if (/meditat|ambient|sleep|yoga|spa|zen|space|drone|calm|heal/.test(p)) {
    return 'Ambient Meditation';
  }
  return 'Lo-Fi Chill';
}

export function inferMoodFromPrompt(prompt: string, fallback: MusicMood): MusicMood {
  const p = (prompt || '').toLowerCase();
  if (/sad|lonely|rain|barish|heartbreak|tears|dard|tanha|melanchol/.test(p)) return 'Melancholic';
  if (/romantic|love|ishq|pyaar|dil|date|sunset/.test(p)) return 'Romantic';
  if (/dark|horror|suspense|villain|shadow|ghost|trap|phonk/.test(p)) return 'Dark & Suspense';
  if (/epic|hero|victory|boss|battle|war|anthem|stadium/.test(p)) return 'Heroic';
  if (/party|dance|club|hype|fast|energetic|workout|gym|drift/.test(p)) return 'Energetic';
  if (/calm|peace|sleep|study|relax|meditat|chill/.test(p)) return 'Peaceful';
  if (/happy|joy|morning|summer|uplift|bright|hope/.test(p)) return 'Uplifting';
  return fallback;
}

export function buildSectionsForDuration(durationSeconds: number, genre: MusicGenre): MusicSectionPlan[] {
  const isAmbient = genre === 'Ambient Meditation';
  if (durationSeconds <= 18) {
    return [
      { name: 'Intro', bars: 2, energy: 0.48, layers: ['chords', 'melody'] },
      { name: 'Chorus', bars: 4, energy: 0.94, layers: isAmbient ? ['bass', 'chords', 'melody'] : ['drums', 'bass', 'chords', 'melody'] },
      { name: 'Outro', bars: 2, energy: 0.42, layers: ['chords', 'melody'] },
    ];
  }
  if (durationSeconds <= 38) {
    return [
      { name: 'Intro', bars: 2, energy: 0.45, layers: ['chords', 'melody'] },
      { name: 'Verse', bars: 4, energy: 0.72, layers: isAmbient ? ['bass', 'chords', 'melody'] : ['drums', 'bass', 'chords'] },
      { name: 'Chorus', bars: 6, energy: 0.96, layers: isAmbient ? ['bass', 'chords', 'melody'] : ['drums', 'bass', 'chords', 'melody'] },
      { name: 'Outro', bars: 2, energy: 0.4, layers: ['chords', 'melody'] },
    ];
  }
  return [
    { name: 'Intro', bars: 3, energy: 0.42, layers: ['chords', 'melody'] },
    { name: 'Verse', bars: 6, energy: 0.72, layers: isAmbient ? ['bass', 'chords', 'melody'] : ['drums', 'bass', 'chords', 'melody'] },
    { name: 'Chorus', bars: 8, energy: 0.98, layers: isAmbient ? ['bass', 'chords', 'melody'] : ['drums', 'bass', 'chords', 'melody'] },
    { name: 'Bridge', bars: 5, energy: 0.65, layers: ['bass', 'chords', 'melody'] },
    { name: 'Chorus', bars: 6, energy: 1.0, layers: isAmbient ? ['bass', 'chords', 'melody'] : ['drums', 'bass', 'chords', 'melody'] },
    { name: 'Outro', bars: 3, energy: 0.36, layers: ['chords', 'melody'] },
  ];
}

function buildCreativeLyrics(
  prompt: string,
  title: string,
  genre: MusicGenre,
  mood: MusicMood,
  language: AppLanguage,
  instrumentalOnly: boolean
): string {
  if (instrumentalOnly) {
    return `Instrumental Score · ${genre} (${mood})\nArrangement built dynamically from: "${prompt.slice(0, 120)}"`;
  }
  const hasHindiCue =
    language === 'Hindi' ||
    language === 'Hinglish' ||
    /hindi|hinglish|dil|pyaar|yaad|raat|barish|sapne|safar|desi/.test(prompt.toLowerCase());

  if (hasHindiCue) {
    return [
      `[Verse 1]`,
      `Raat ke sheher mein chamakti roshni,`,
      `${title} ki dhun mein behti kahani.`,
      `Dhadkan ke saath chale har ek kadam,`,
      `Khwaabon ke aasmaan mein khula mausam.`,
      ``,
      `[Chorus]`,
      `Chalti rahe yeh lehar, rukna nahi abhi,`,
      `Dil ki awaaz bole, saath hai zindagi.`,
      `Taal pe ghoome saara jahaan aaj raat,`,
      `Har pal naya sur, har pal nayi baat.`,
      ``,
      `[Outro]`,
      `Halki si goonj mein simti yeh shaam...`,
    ].join('\n');
  }

  return [
    `[Verse 1]`,
    `Midnight echoes drifting across the open skyline,`,
    `Every rhythm tracing the pulse of ${title}.`,
    `Static fades away as the baseline starts to breathe,`,
    `Golden chords rising underneath the city eaves.`,
    ``,
    `[Chorus]`,
    `Turn the frequency up, let the melody carry through,`,
    `Every bar unfolding in shades of silver and blue.`,
    `Hold the tempo steady till the morning breaks the dark,`,
    `A ${mood.toLowerCase()} horizon lit by a single spark.`,
    ``,
    `[Outro]`,
    `Warm sustain fading softly into quiet air...`,
  ].join('\n');
}

function buildTrackTitle(prompt: string, genre: MusicGenre, mood: MusicMood): string {
  const cleaned = (prompt || '')
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return `${mood} ${genre.split(' ')[0]} Session`;
  }
  const stop = new Set([
    'a', 'an', 'the', 'with', 'for', 'and', 'of', 'to', 'in', 'on', 'make', 'create', 'generate',
    'music', 'song', 'track', 'beat', 'melody', 'banao', 'ek', 'ka', 'ki', 'ke', 'wala',
  ]);
  const words = cleaned
    .split(' ')
    .filter((w) => w.length > 1 && !stop.has(w.toLowerCase()))
    .slice(0, 4);
  if (words.length === 0) {
    return `${mood} ${genre.split(' ')[0]} Session`;
  }
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function composeMusicBlueprint(params: {
  prompt: string;
  genre?: MusicGenre | 'Auto';
  mood?: MusicMood | 'Auto';
  bpm?: number | 'Auto';
  musicalKey?: string | 'Auto';
  durationSeconds?: number;
  instrumentalOnly?: boolean;
  language?: AppLanguage;
}): MusicBlueprint {
  const cleanPrompt = (params.prompt || '').trim() || 'Atmospheric studio groove';
  const genre: MusicGenre =
    params.genre && params.genre !== 'Auto' && GENRE_PROFILES[params.genre]
      ? params.genre
      : inferGenreFromPrompt(cleanPrompt);
  const profile = GENRE_PROFILES[genre];
  const mood: MusicMood =
    params.mood && params.mood !== 'Auto'
      ? params.mood
      : inferMoodFromPrompt(cleanPrompt, profile.defaultMood);

  // Subtle deterministic hash from prompt so two different prompts in the same genre feel distinct
  let hash = 0;
  for (let i = 0; i < cleanPrompt.length; i++) {
    hash = ((hash << 5) - hash + cleanPrompt.charCodeAt(i)) | 0;
  }
  const seed = Math.abs(hash);

  const requestedBpm =
    typeof params.bpm === 'number' && Number.isFinite(params.bpm)
      ? Math.max(58, Math.min(172, Math.round(params.bpm)))
      : Math.max(58, Math.min(172, profile.bpm + ((seed % 11) - 5)));

  const musicalKey =
    params.musicalKey && params.musicalKey !== 'Auto' && KEY_TO_MIDI[params.musicalKey]
      ? params.musicalKey
      : profile.key;

  const durationSeconds =
    typeof params.durationSeconds === 'number' && Number.isFinite(params.durationSeconds)
      ? Math.max(12, Math.min(90, Math.round(params.durationSeconds)))
      : 30;

  const instrumentalOnly = Boolean(params.instrumentalOnly);
  const title = buildTrackTitle(cleanPrompt, genre, mood);

  // Rotate motif slightly based on prompt hash for distinct melodic contour
  const rotate = seed % profile.motifOffsets.length;
  const motifOffsets = [
    ...profile.motifOffsets.slice(rotate),
    ...profile.motifOffsets.slice(0, rotate),
  ];

  const leadVoice: MusicLeadVoice = /piano|keys|rhodes/i.test(cleanPrompt)
    ? 'piano'
    : /sitar|flute|bansuri|desi/i.test(cleanPrompt)
      ? 'sitar'
      : /guitar|acoustic|ukulele/i.test(cleanPrompt)
        ? 'pluck'
        : /bell|chime|music box/i.test(cleanPrompt)
          ? 'bells'
          : /string|violin|cello|orchestr/i.test(cleanPrompt)
            ? 'strings'
            : profile.leadVoice;

  return {
    id: `mus_${Date.now()}_${(seed % 9000 + 1000).toString(36)}`,
    title,
    prompt: cleanPrompt,
    genre,
    mood,
    bpm: requestedBpm,
    musicalKey,
    scale: profile.scale,
    chords: profile.chords,
    chordLabels: profile.chordLabels,
    motifOffsets,
    bassRootOffsets: profile.bassRootOffsets,
    drumPattern: profile.drumPattern,
    leadVoice,
    sections: buildSectionsForDuration(durationSeconds, genre),
    durationSeconds,
    instrumentalOnly,
    lyrics: buildCreativeLyrics(
      cleanPrompt,
      title,
      genre,
      mood,
      params.language || 'English',
      instrumentalOnly
    ),
    productionNotes: profile.productionNotes,
    palette: profile.palette,
    modelLabel: 'NEXORA Music Studio DSP',
    createdAt: Date.now(),
  };
}

export function sanitizeMusicBlueprint(
  partial: Partial<MusicBlueprint>,
  fallback: MusicBlueprint
): MusicBlueprint {
  const genre =
    partial.genre && GENRE_PROFILES[partial.genre] ? partial.genre : fallback.genre;
  const mood =
    partial.mood && MUSIC_MOODS.includes(partial.mood) ? partial.mood : fallback.mood;
  const bpm =
    typeof partial.bpm === 'number' && Number.isFinite(partial.bpm)
      ? Math.max(58, Math.min(172, Math.round(partial.bpm)))
      : fallback.bpm;
  const musicalKey =
    typeof partial.musicalKey === 'string' && KEY_TO_MIDI[partial.musicalKey.trim()]
      ? partial.musicalKey.trim()
      : fallback.musicalKey;
  const chordLabels =
    Array.isArray(partial.chordLabels) && partial.chordLabels.length >= 2
      ? partial.chordLabels.slice(0, 6).map((c) => String(c).trim()).filter(Boolean)
      : fallback.chordLabels;

  return {
    ...fallback,
    title:
      typeof partial.title === 'string' && partial.title.trim()
        ? partial.title.trim().slice(0, 64)
        : fallback.title,
    genre,
    mood,
    bpm,
    musicalKey,
    chordLabels: chordLabels.length >= 2 ? chordLabels : fallback.chordLabels,
    lyrics:
      typeof partial.lyrics === 'string' && partial.lyrics.trim() && !fallback.instrumentalOnly
        ? partial.lyrics.trim()
        : fallback.lyrics,
    productionNotes:
      typeof partial.productionNotes === 'string' && partial.productionNotes.trim()
        ? partial.productionNotes.trim()
        : fallback.productionNotes,
    modelLabel:
      typeof partial.modelLabel === 'string' && partial.modelLabel.trim()
        ? partial.modelLabel.trim()
        : fallback.modelLabel,
  };
}
