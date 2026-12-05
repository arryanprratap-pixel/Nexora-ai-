export type NleAspectRatio = '16:9' | '9:16' | '1:1';

export type NleFilterPreset =
  | 'normal'
  | 'vivid'
  | 'cinema'
  | 'vintage'
  | 'neon'
  | 'noir'
  | 'vhs'
  | 'teal_orange';

export type NleTransitionType =
  | 'none'
  | 'crossfade'
  | 'wipe-left'
  | 'zoom-in'
  | 'flash';

export type NleCaptionStyle =
  | 'capcut-pop'
  | 'yellow-bold'
  | 'classic-clean'
  | 'neon-glow'
  | 'karaoke';

export type NleClipSourceType = 'sample' | 'video' | 'image';

export interface NleClipAdjustments {
  brightness: number; // 50..150
  contrast: number; // 50..150
  saturate: number; // 0..200
  blur: number; // 0..10
}

export interface NleClip {
  id: string;
  name: string;
  sourceType: NleClipSourceType;
  mediaUrl?: string;
  sampleTheme?: 'neon-city' | 'sunset-ridge' | 'cyber-pulse' | 'studio-minimal';
  durationSec: number; // full timeline base duration before speed scaling
  trimStartSec: number; // source offset start
  trimEndSec: number; // source offset end (duration = (trimEnd - trimStart) / speed)
  sourceDurationSec: number;
  speed: number; // 0.25 .. 3.0
  volume: number; // 0 .. 2.0 (video clip audio)
  muted: boolean;
  flipH: boolean;
  scale: number; // 0.5 .. 2.0
  filterPreset: NleFilterPreset;
  adjustments: NleClipAdjustments;
  transitionIn: NleTransitionType;
  accentColor: string;
}

export interface NleAudioTrack {
  id: string;
  name: string;
  kind: 'music' | 'voiceover' | 'sfx';
  beatId?: StudioBeatPresetId;
  audioUrl: string;
  startSec: number; // position on main timeline
  trimStartSec: number;
  durationSec: number; // active duration on timeline
  sourceDurationSec: number;
  volume: number; // 0 .. 2.0
  fadeInSec: number; // 0 .. 2.5
  fadeOutSec: number; // 0 .. 2.5
  muted: boolean;
  waveform: number[];
}

export interface NleCaption {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
  style: NleCaptionStyle;
  position: 'bottom' | 'center' | 'top';
  fontSize: number; // 24..64 relative to 720p height
  highlightColor: string;
}

export interface NleOverlay {
  id: string;
  kind: 'text' | 'sticker';
  content: string;
  startSec: number;
  endSec: number;
  xPercent: number; // 10..90
  yPercent: number; // 10..90
  scale: number; // 0.5..2.5
  color: string;
}

export interface NleProject {
  id: string;
  title: string;
  aspectRatio: NleAspectRatio;
  clips: NleClip[];
  audioTracks: NleAudioTrack[];
  captions: NleCaption[];
  overlays: NleOverlay[];
}

export type StudioBeatPresetId =
  | 'lofi-chill'
  | 'cyber-pulse'
  | 'cinema-strings'
  | 'pop-intro';

export interface StudioBeatPreset {
  id: StudioBeatPresetId;
  name: string;
  category: string;
  bpm: number;
  durationSec: number;
}

export const STUDIO_BEAT_PRESETS: StudioBeatPreset[] = [
  { id: 'lofi-chill', name: 'Lo-Fi Chill Beat', category: 'Vlog · Aesthetic', bpm: 86, durationSec: 12 },
  { id: 'cyber-pulse', name: 'Cyber Pulse Bass', category: 'Gaming · Edits', bpm: 124, durationSec: 10 },
  { id: 'cinema-strings', name: 'Cinema Strings', category: 'Trailer · Travel', bpm: 78, durationSec: 12 },
  { id: 'pop-intro', name: 'Upbeat Pop Intro', category: 'Reels · Shorts', bpm: 112, durationSec: 10 },
];

export const NLE_FILTER_PRESETS: Array<{
  id: NleFilterPreset;
  label: string;
  adjustments: NleClipAdjustments;
}> = [
  { id: 'normal', label: 'Normal', adjustments: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } },
  { id: 'vivid', label: 'Vivid Pop', adjustments: { brightness: 106, contrast: 115, saturate: 145, blur: 0 } },
  { id: 'cinema', label: 'Cinema', adjustments: { brightness: 96, contrast: 124, saturate: 88, blur: 0 } },
  { id: 'vintage', label: 'Warm Film', adjustments: { brightness: 104, contrast: 95, saturate: 82, blur: 0 } },
  { id: 'neon', label: 'Cyber Neon', adjustments: { brightness: 102, contrast: 128, saturate: 165, blur: 0 } },
  { id: 'noir', label: 'B&W Noir', adjustments: { brightness: 98, contrast: 135, saturate: 0, blur: 0 } },
  { id: 'vhs', label: 'VHS Retro', adjustments: { brightness: 105, contrast: 112, saturate: 118, blur: 0.4 } },
  { id: 'teal_orange', label: 'Teal & Orange', adjustments: { brightness: 102, contrast: 120, saturate: 132, blur: 0 } },
];

export const NLE_CAPTION_PRESETS: Array<{
  id: NleCaptionStyle;
  label: string;
  highlightColor: string;
}> = [
  { id: 'capcut-pop', label: 'CapCut Pop', highlightColor: '#22D3EE' },
  { id: 'yellow-bold', label: 'Yellow Bold', highlightColor: '#FACC15' },
  { id: 'classic-clean', label: 'Classic Clean', highlightColor: '#FFFFFF' },
  { id: 'neon-glow', label: 'Neon Glow', highlightColor: '#38BDF8' },
  { id: 'karaoke', label: 'Karaoke Word', highlightColor: '#FDE047' },
];

export const STICKER_PALETTE = ['🔥', '⚡', '⭐', '🎬', '🎧', '💥', 'LIVE', 'SUBSCRIBE'];

export function getClipEffectiveDuration(clip: NleClip): number {
  const span = Math.max(0.2, clip.trimEndSec - clip.trimStartSec);
  const spd = Math.max(0.25, Math.min(4, clip.speed || 1));
  return Number((span / spd).toFixed(3));
}

export function getTotalProjectDuration(project: NleProject): number {
  const videoTotal = project.clips.reduce((acc, clip) => acc + getClipEffectiveDuration(clip), 0);
  const captionMax = project.captions.reduce((acc, cap) => Math.max(acc, cap.endSec), 0);
  const overlayMax = project.overlays.reduce((acc, ov) => Math.max(acc, ov.endSec), 0);
  const audioMax = project.audioTracks.reduce((acc, tr) => Math.max(acc, tr.startSec + tr.durationSec), 0);
  return Math.max(videoTotal, captionMax, overlayMax, audioMax, 0.5);
}

export interface ResolvedVideoClipFrame {
  clip: NleClip;
  clipIndex: number;
  timelineStartSec: number;
  timelineEndSec: number;
  localElapsedSec: number;
  sourceTimeSec: number;
  progress: number;
  prevClip?: NleClip;
  transitionProgress: number; // 0..1 inside transition window, 1 when complete
}

export function resolveVideoClipAtTime(
  clips: NleClip[],
  timeSec: number
): ResolvedVideoClipFrame | null {
  if (!clips.length) return null;
  const clamped = Math.max(0, timeSec);
  let cursor = 0;

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const effDur = getClipEffectiveDuration(clip);
    const end = cursor + effDur;
    const isLast = i === clips.length - 1;

    if (clamped < end || isLast) {
      const localElapsedSec = Math.min(effDur, Math.max(0, clamped - cursor));
      const spd = Math.max(0.25, Math.min(4, clip.speed || 1));
      const sourceTimeSec = Math.min(clip.trimEndSec, clip.trimStartSec + localElapsedSec * spd);
      const progress = effDur > 0 ? Math.min(1, Math.max(0, localElapsedSec / effDur)) : 0;

      const transWindow = clip.transitionIn !== 'none' && i > 0 ? Math.min(0.65, effDur * 0.4) : 0;
      const transitionProgress =
        transWindow > 0 ? Math.min(1, Math.max(0, localElapsedSec / transWindow)) : 1;

      return {
        clip,
        clipIndex: i,
        timelineStartSec: cursor,
        timelineEndSec: end,
        localElapsedSec,
        sourceTimeSec,
        progress,
        prevClip: i > 0 ? clips[i - 1] : undefined,
        transitionProgress,
      };
    }

    cursor = end;
  }

  return null;
}

export function splitClipAtTime(
  clips: NleClip[],
  clipId: string,
  timelineSplitSec: number
): NleClip[] {
  const index = clips.findIndex((c) => c.id === clipId);
  if (index < 0) return clips;

  let start = 0;
  for (let i = 0; i < index; i++) {
    start += getClipEffectiveDuration(clips[i]);
  }
  const target = clips[index];
  const effDur = getClipEffectiveDuration(target);
  const localSplit = timelineSplitSec - start;

  // Need at least 0.25s on each side to avoid zero-length clips
  if (localSplit <= 0.25 || effDur - localSplit <= 0.25) {
    return clips;
  }

  const spd = Math.max(0.25, Math.min(4, target.speed || 1));
  const sourceSplit = Number((target.trimStartSec + localSplit * spd).toFixed(3));

  const leftClip: NleClip = {
    ...target,
    trimEndSec: sourceSplit,
    durationSec: Number((sourceSplit - target.trimStartSec).toFixed(3)),
  };

  const rightClip: NleClip = {
    ...target,
    id: `${target.id}_cut_${Math.random().toString(36).slice(2, 6)}`,
    name: target.name.endsWith('Part 2') ? target.name : `${target.name} · Split`,
    trimStartSec: sourceSplit,
    durationSec: Number((target.trimEndSec - sourceSplit).toFixed(3)),
    transitionIn: 'none',
  };

  const next = [...clips];
  next.splice(index, 1, leftClip, rightClip);
  return next;
}

export function splitAudioAtTime(
  tracks: NleAudioTrack[],
  trackId: string,
  timelineSplitSec: number
): NleAudioTrack[] {
  const index = tracks.findIndex((t) => t.id === trackId);
  if (index < 0) return tracks;

  const target = tracks[index];
  const localSplit = timelineSplitSec - target.startSec;
  if (localSplit <= 0.25 || target.durationSec - localSplit <= 0.25) {
    return tracks;
  }

  const ratio = localSplit / target.durationSec;
  const splitWaveIdx = Math.max(1, Math.min(target.waveform.length - 1, Math.round(target.waveform.length * ratio)));

  const leftTrack: NleAudioTrack = {
    ...target,
    durationSec: Number(localSplit.toFixed(3)),
    fadeOutSec: Math.min(target.fadeOutSec, localSplit * 0.4),
    waveform: target.waveform.slice(0, splitWaveIdx),
  };

  const rightDur = Number((target.durationSec - localSplit).toFixed(3));
  const rightTrack: NleAudioTrack = {
    ...target,
    id: `${target.id}_cut_${Math.random().toString(36).slice(2, 6)}`,
    name: `${target.name} · Split`,
    startSec: Number(timelineSplitSec.toFixed(3)),
    trimStartSec: Number((target.trimStartSec + localSplit).toFixed(3)),
    durationSec: rightDur,
    fadeInSec: Math.min(target.fadeInSec, rightDur * 0.4),
    waveform: target.waveform.slice(splitWaveIdx),
  };

  const next = [...tracks];
  next.splice(index, 1, leftTrack, rightTrack);
  return next;
}

export function reorderClip(clips: NleClip[], fromIdx: number, toIdx: number): NleClip[] {
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= clips.length || toIdx >= clips.length || fromIdx === toIdx) {
    return clips;
  }
  const next = [...clips];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function getActiveCaptionsAtTime(captions: NleCaption[], timeSec: number): NleCaption[] {
  return captions.filter((c) => timeSec >= c.startSec && timeSec <= c.endSec);
}

export function getActiveOverlaysAtTime(overlays: NleOverlay[], timeSec: number): NleOverlay[] {
  return overlays.filter((o) => timeSec >= o.startSec && timeSec <= o.endSec);
}

export function calculateAudioGainAtTime(track: NleAudioTrack, timeSec: number): number {
  if (track.muted || timeSec < track.startSec || timeSec > track.startSec + track.durationSec) {
    return 0;
  }
  const rel = timeSec - track.startSec;
  const remaining = track.durationSec - rel;
  let env = 1;
  if (track.fadeInSec > 0.05 && rel < track.fadeInSec) {
    env = Math.min(env, Math.max(0, rel / track.fadeInSec));
  }
  if (track.fadeOutSec > 0.05 && remaining < track.fadeOutSec) {
    env = Math.min(env, Math.max(0, remaining / track.fadeOutSec));
  }
  return Math.max(0, Math.min(2, track.volume * env));
}

export function splitScriptIntoTimedCaptions(
  scriptText: string,
  startSec = 0,
  totalDurationSec = 10,
  maxWordsPerLine = 5,
  style: NleCaptionStyle = 'capcut-pop'
): NleCaption[] {
  const words = scriptText
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  if (!words.length) return [];

  const chunks: string[] = [];
  const safeMax = Math.max(2, Math.min(10, Math.round(maxWordsPerLine)));
  for (let i = 0; i < words.length; i += safeMax) {
    chunks.push(words.slice(i, i + safeMax).join(' '));
  }

  const safeDuration = Math.max(chunks.length * 0.6, totalDurationSec);
  const perChunk = safeDuration / chunks.length;
  const preset = NLE_CAPTION_PRESETS.find((p) => p.id === style) || NLE_CAPTION_PRESETS[0];

  return chunks.map((text, idx) => ({
    id: `cap_split_${Date.now().toString(36)}_${idx}`,
    text,
    startSec: Number((startSec + idx * perChunk).toFixed(2)),
    endSec: Number((startSec + (idx + 1) * perChunk).toFixed(2)),
    style,
    position: 'bottom',
    fontSize: 38,
    highlightColor: preset.highlightColor,
  }));
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000) % 1000;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function exportCaptionsToSrt(captions: NleCaption[]): string {
  const sorted = [...captions].sort((a, b) => a.startSec - b.startSec);
  return sorted
    .map(
      (cap, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(cap.startSec)} --> ${formatSrtTimestamp(cap.endSec)}\n${cap.text.trim()}`
    )
    .join('\n\n');
}

export function createSampleClip(
  theme: 'neon-city' | 'sunset-ridge' | 'cyber-pulse' | 'studio-minimal',
  index = 1
): NleClip {
  const labels: Record<NonNullable<NleClip['sampleTheme']>, { name: string; accent: string }> = {
    'neon-city': { name: `Neon Skyline Clip ${index}`, accent: '#22D3EE' },
    'sunset-ridge': { name: `Golden Ridge Clip ${index}`, accent: '#F59E0B' },
    'cyber-pulse': { name: `Cyber Pulse Clip ${index}`, accent: '#A855F7' },
    'studio-minimal': { name: `Clean Intro Clip ${index}`, accent: '#38BDF8' },
  };
  const info = labels[theme];
  return {
    id: `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: info.name,
    sourceType: 'sample',
    sampleTheme: theme,
    durationSec: 5,
    trimStartSec: 0,
    trimEndSec: 5,
    sourceDurationSec: 8,
    speed: 1,
    volume: 1,
    muted: false,
    flipH: false,
    scale: 1,
    filterPreset: 'normal',
    adjustments: { brightness: 100, contrast: 100, saturate: 100, blur: 0 },
    transitionIn: index > 1 ? 'crossfade' : 'none',
    accentColor: info.accent,
  };
}

export function createDefaultNleProject(): NleProject {
  return {
    id: `nle_${Date.now().toString(36)}`,
    title: 'CapCut / VN Studio Cut',
    aspectRatio: '16:9',
    clips: [
      {
        ...createSampleClip('neon-city', 1),
        id: 'clip_init_1',
        name: 'Opening Skyline Shot',
        transitionIn: 'none',
      },
      {
        ...createSampleClip('sunset-ridge', 2),
        id: 'clip_init_2',
        name: 'Golden Horizon Cut',
        transitionIn: 'crossfade',
      },
    ],
    audioTracks: [],
    captions: [
      {
        id: 'cap_init_1',
        text: 'Welcome to NEXORA Editing Studio',
        startSec: 0.4,
        endSec: 4.4,
        style: 'capcut-pop',
        position: 'bottom',
        fontSize: 38,
        highlightColor: '#22D3EE',
      },
      {
        id: 'cap_init_2',
        text: 'Edit clips, audio & AI captions fast',
        startSec: 5.2,
        endSec: 9.4,
        style: 'karaoke',
        position: 'bottom',
        fontSize: 38,
        highlightColor: '#FDE047',
      },
    ],
    overlays: [
      {
        id: 'ov_init_1',
        kind: 'text',
        content: 'STUDIO CUT',
        startSec: 0.3,
        endSec: 3.5,
        xPercent: 50,
        yPercent: 16,
        scale: 1,
        color: '#FFFFFF',
      },
    ],
  };
}
