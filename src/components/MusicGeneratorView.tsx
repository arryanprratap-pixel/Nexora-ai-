import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Disc3,
  Download,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { generateMusicTrack } from '../utils/apiClient';
import { saveMusicToHistory } from '../utils/creationHistory';
import { formatCredits, MUSIC_GEN_COST_TENTHS } from '../utils/creditsConfig';
import {
  MUSIC_GENRES,
  MUSIC_KEYS,
  MUSIC_MOODS,
} from '../utils/musicDirector';
import {
  mixMusicStemsToBlobUrl,
  renderMusicStems,
  type RenderedMusicStems,
} from '../utils/musicSynthEngine';
import type {
  AppLanguage,
  GeneratedMusicTrack,
  MusicBlueprint,
  MusicGenre,
  MusicMood,
  MusicStemGains,
} from '../types/nexora';

const MUSIC_STORAGE_KEY = 'nexora_music_v1';

const QUICK_VIBES: Array<{
  id: string;
  label: string;
  prompt: string;
  genre: MusicGenre | 'Auto';
  mood: MusicMood | 'Auto';
  instrumentalOnly: boolean;
}> = [
  {
    id: 'lofi',
    label: 'Lo-Fi Monsoon Study',
    prompt: 'Warm rainy night lo-fi beat with dusty electric piano chords and mellow vinyl chill groove for late night focus',
    genre: 'Lo-Fi Chill',
    mood: 'Melancholic',
    instrumentalOnly: true,
  },
  {
    id: 'desi',
    label: 'Desi Pop Groove',
    prompt: 'Upbeat Bollywood Hinglish romantic celebration track with sitar plucks, dholak rhythm, and soaring chorus',
    genre: 'Desi Pop / Bollywood',
    mood: 'Romantic',
    instrumentalOnly: false,
  },
  {
    id: 'synthwave',
    label: 'Neon Night Drive',
    prompt: 'Retro 80s synthwave highway night drive with pulsing analog bass, gated snare, and glowing lead synth',
    genre: 'Synthwave',
    mood: 'Energetic',
    instrumentalOnly: true,
  },
  {
    id: 'epic',
    label: 'Epic Boss Battle',
    prompt: 'Heroic cinematic orchestral score with deep timpani drums, dramatic strings, and bold brass harmonies',
    genre: 'Cinematic Orchestral',
    mood: 'Heroic',
    instrumentalOnly: true,
  },
  {
    id: 'acoustic',
    label: 'Acoustic Sunset',
    prompt: 'Warm indie acoustic fingerpicked guitar song under golden sunset skies with gentle organic percussion',
    genre: 'Acoustic Indie',
    mood: 'Peaceful',
    instrumentalOnly: false,
  },
];

const DURATION_OPTIONS: Array<{ seconds: 15 | 30 | 60; label: string }> = [
  { seconds: 15, label: '15s Loop' },
  { seconds: 30, label: '30s Track' },
  { seconds: 60, label: '60s Extended' },
];

const STEM_CHANNELS: Array<{ key: keyof MusicStemGains; label: string }> = [
  { key: 'drums', label: 'Drums' },
  { key: 'bass', label: 'Bass' },
  { key: 'chords', label: 'Chords' },
  { key: 'melody', label: 'Melody' },
];

const DEFAULT_GAINS: MusicStemGains = {
  drums: 1,
  bass: 1,
  chords: 1,
  melody: 1,
};

function loadSavedTracks(): GeneratedMusicTrack[] {
  try {
    const raw = localStorage.getItem(MUSIC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GeneratedMusicTrack[]).slice(0, 12) : [];
  } catch {
    return [];
  }
}

function persistTracks(items: GeneratedMusicTrack[]): void {
  try {
    const compact = items.slice(0, 12).map((t) => ({
      ...t,
      audioUrl: undefined,
    }));
    localStorage.setItem(MUSIC_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota limits
  }
}

function formatClockTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface MusicGeneratorViewProps {
  language?: AppLanguage;
  isUnlimited?: boolean;
}

export const MusicGeneratorView: React.FC<MusicGeneratorViewProps> = ({
  language = 'English',
  isUnlimited = false,
}) => {
  const [prompt, setPrompt] = useState(QUICK_VIBES[0].prompt);
  const [genre, setGenre] = useState<MusicGenre | 'Auto'>('Auto');
  const [mood, setMood] = useState<MusicMood | 'Auto'>('Auto');
  const [durationSeconds, setDurationSeconds] = useState<15 | 30 | 60>(30);
  const [autoBpm, setAutoBpm] = useState(true);
  const [manualBpm, setManualBpm] = useState(110);
  const [musicalKey, setMusicalKey] = useState<string>('Auto');
  const [instrumentalOnly, setInstrumentalOnly] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tracks, setTracks] = useState<GeneratedMusicTrack[]>(loadSavedTracks);
  const [activeTrack, setActiveTrack] = useState<GeneratedMusicTrack | null>(
    () => loadSavedTracks()[0] || null
  );
  const [activeUrl, setActiveUrl] = useState<string>('');
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>(() =>
    Array.from({ length: 64 }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin(i * 0.31)))
  );

  const [stemGains, setStemGains] = useState<MusicStemGains>(DEFAULT_GAINS);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [detailTab, setDetailTab] = useState<'arrangement' | 'lyrics'>('arrangement');
  const [copiedLyrics, setCopiedLyrics] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stemsCacheRef = useRef<Map<string, RenderedMusicStems>>(new Map());
  const objectUrlRef = useRef<string>('');

  const costLabel = useMemo(
    () => (isUnlimited ? 'Unlimited' : `${formatCredits(MUSIC_GEN_COST_TENTHS)} Cr`),
    [isUnlimited]
  );

  const assignActiveBlobUrl = (nextUrl: string) => {
    if (objectUrlRef.current && objectUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = nextUrl;
    setActiveUrl(nextUrl);
  };

  // Lazily render stems if a saved track from localStorage is opened after reload
  const ensureTrackAudio = (
    blueprint: MusicBlueprint,
    gains: MusicStemGains,
    autoPlay = false,
    seekTime = 0
  ) => {
    let stems = stemsCacheRef.current.get(blueprint.id);
    if (!stems) {
      stems = renderMusicStems(blueprint);
      stemsCacheRef.current.set(blueprint.id, stems);
      if (stemsCacheRef.current.size > 6) {
        const firstKey = stemsCacheRef.current.keys().next().value;
        if (firstKey) stemsCacheRef.current.delete(firstKey);
      }
    }
    const { blobUrl, waveformPeaks: peaks } = mixMusicStemsToBlobUrl(stems, gains);
    setWaveformPeaks(peaks);
    setTotalDuration(stems.durationActual);
    assignActiveBlobUrl(blobUrl);

    setTimeout(() => {
      const el = audioRef.current;
      if (!el) return;
      if (seekTime > 0 && Number.isFinite(seekTime)) {
        try {
          el.currentTime = Math.min(seekTime, stems!.durationActual);
        } catch {
          // Ignore seek before metadata ready
        }
      }
      if (autoPlay) {
        el.play().catch(() => {});
      }
    }, 60);

    return stems.durationActual;
  };

  useEffect(() => {
    if (activeTrack && !activeUrl) {
      ensureTrackAudio(activeTrack, stemGains, false, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || isGenerating) return;

    setIsGenerating(true);
    setError(null);

    try {
      const res = await generateMusicTrack({
        prompt: cleanPrompt,
        genre,
        mood,
        bpm: autoBpm ? 'Auto' : manualBpm,
        musicalKey,
        durationSeconds,
        instrumentalOnly,
        language,
      });

      const bp = res.blueprint;
      const freshGains: MusicStemGains = { ...DEFAULT_GAINS };
      setStemGains(freshGains);

      const stems = renderMusicStems(bp);
      stemsCacheRef.current.set(bp.id, stems);

      const trackRecord: GeneratedMusicTrack = {
        ...bp,
        mimeType: 'audio/wav',
        durationActual: stems.durationActual,
      };

      setActiveTrack(trackRecord);
      setTracks((prev) => {
        const next = [trackRecord, ...prev.filter((t) => t.id !== trackRecord.id)].slice(0, 12);
        persistTracks(next);
        return next;
      });
      saveMusicToHistory(trackRecord);

      ensureTrackAudio(trackRecord, freshGains, true, 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate music track.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStemGainChange = (stem: keyof MusicStemGains, val: number) => {
    const nextGains: MusicStemGains = {
      ...stemGains,
      [stem]: Math.max(0, Math.min(1.2, val)),
    };
    setStemGains(nextGains);
    if (!activeTrack) return;
    const resumeTime = audioRef.current?.currentTime || 0;
    const wasPlaying = isPlaying;
    ensureTrackAudio(activeTrack, nextGains, wasPlaying, resumeTime);
  };

  const handleResetMixer = () => {
    setStemGains(DEFAULT_GAINS);
    if (!activeTrack) return;
    const resumeTime = audioRef.current?.currentTime || 0;
    ensureTrackAudio(activeTrack, DEFAULT_GAINS, isPlaying, resumeTime);
  };

  const handleSelectTrack = (track: GeneratedMusicTrack) => {
    setActiveTrack(track);
    setCurrentTime(0);
    ensureTrackAudio(track, stemGains, true, 0);
  };

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el || !activeTrack) return;
    if (!activeUrl) {
      ensureTrackAudio(activeTrack, stemGains, true, 0);
      return;
    }
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleWaveformSeek = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !totalDuration) return;
    const nextTime = Math.max(0, Math.min(totalDuration, ratio * totalDuration));
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleDownloadWav = () => {
    if (!activeTrack) return;
    let url = activeUrl;
    if (!url) {
      ensureTrackAudio(activeTrack, stemGains, false, 0);
      url = objectUrlRef.current;
    }
    if (!url) return;
    const slug = (activeTrack.title || 'nexora-track')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'nexora-track';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-${activeTrack.bpm}bpm.wav`;
    a.click();
  };

  const handleCopyLyrics = async () => {
    if (!activeTrack?.lyrics) return;
    await navigator.clipboard.writeText(activeTrack.lyrics);
    setCopiedLyrics(true);
    setTimeout(() => setCopiedLyrics(false), 1600);
  };

  const progressRatio = totalDuration > 0 ? Math.min(1, currentTime / totalDuration) : 0;

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Clean Single-Level Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              AI Music Generator
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Compose multi-section stereo tracks with editable drums, bass, chords, melody stems, and custom lyrics.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{isUnlimited ? 'Unlimited credits' : `${formatCredits(MUSIC_GEN_COST_TENTHS)} Credits per track`}</span>
            <span aria-hidden="true">·</span>
            <span>44.1 kHz Stereo WAV</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Composer Controls */}
          <form
            onSubmit={handleGenerate}
            className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-7"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="music-prompt-input"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Describe Your Song or Beat
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {costLabel}
                </span>
              </div>
              <textarea
                id="music-prompt-input"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe genre, instruments, mood, tempo, or Hinglish/English song vibe..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />

              {/* Quick Starters */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {QUICK_VIBES.map((vibe) => (
                  <button
                    key={vibe.id}
                    type="button"
                    onClick={() => {
                      setPrompt(vibe.prompt);
                      setGenre(vibe.genre);
                      setMood(vibe.mood);
                      setInstrumentalOnly(vibe.instrumentalOnly);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-500/40 hover:text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-cyan-300 whitespace-nowrap"
                  >
                    {vibe.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Genre + Mood */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="music-genre-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Genre Style
                </label>
                <select
                  id="music-genre-select"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value as MusicGenre | 'Auto')}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Auto">Auto (Match Prompt)</option>
                  {MUSIC_GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="music-mood-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Emotional Tone
                </label>
                <select
                  id="music-mood-select"
                  value={mood}
                  onChange={(e) => setMood(e.target.value as MusicMood | 'Auto')}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Auto">Auto (Match Prompt)</option>
                  {MUSIC_MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Duration + Arrangement Type */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Track Length
                </span>
                <div
                  role="group"
                  aria-label="Track Length"
                  className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.seconds}
                      type="button"
                      aria-pressed={durationSeconds === opt.seconds}
                      onClick={() => setDurationSeconds(opt.seconds)}
                      className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        durationSeconds === opt.seconds
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Composition Mode
                </span>
                <div
                  role="group"
                  aria-label="Composition Mode"
                  className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    aria-pressed={!instrumentalOnly}
                    onClick={() => setInstrumentalOnly(false)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      !instrumentalOnly
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    Song + Lyrics
                  </button>
                  <button
                    type="button"
                    aria-pressed={instrumentalOnly}
                    onClick={() => setInstrumentalOnly(true)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      instrumentalOnly
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    Instrumental
                  </button>
                </div>
              </div>
            </div>

            {/* Tempo BPM + Musical Key */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="music-bpm-slider" className="font-medium text-slate-700 dark:text-slate-300">
                    Tempo (BPM)
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-indigo-600 dark:text-cyan-400 tabular-nums">
                      {autoBpm ? 'Auto' : `${manualBpm} BPM`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAutoBpm((v) => !v)}
                      className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 whitespace-nowrap"
                    >
                      {autoBpm ? 'Set Manual' : 'Use Auto'}
                    </button>
                  </div>
                </div>
                <input
                  id="music-bpm-slider"
                  type="range"
                  min={60}
                  max={170}
                  step={2}
                  disabled={autoBpm}
                  value={manualBpm}
                  onChange={(e) => setManualBpm(Number(e.target.value))}
                  className="mt-2 w-full accent-indigo-600 disabled:opacity-40"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                <label
                  htmlFor="music-key-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Musical Key
                </label>
                <select
                  id="music-key-select"
                  value={musicalKey}
                  onChange={(e) => setMusicalKey(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Auto">Auto Scale</option>
                  {MUSIC_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!prompt.trim() || isGenerating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-5 py-3 text-sm font-medium text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-45 whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Composing Multi-Track Studio Master...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Music · {costLabel}</span>
                </>
              )}
            </button>
          </form>

          {/* Right Mastering Deck & Stem Mixer */}
          <div className="min-w-0 space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <Disc3 className={`h-4 w-4 shrink-0 text-cyan-500 ${isPlaying ? 'animate-spin' : ''}`} />
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {activeTrack ? activeTrack.title : 'Mastering Deck'}
                  </h2>
                </div>
                {activeTrack && (
                  <button
                    type="button"
                    onClick={handleDownloadWav}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download WAV</span>
                  </button>
                )}
              </div>

              {activeTrack ? (
                <div className="mt-4 space-y-4">
                  {/* Unboxed Track Metadata */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-semibold text-indigo-600 dark:text-cyan-300">
                      {activeTrack.genre}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTrack.mood}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTrack.bpm} BPM</span>
                    <span aria-hidden="true">·</span>
                    <span>Key {activeTrack.musicalKey}</span>
                  </div>

                  {/* Interactive Waveform Scrub Deck */}
                  <div className="rounded-xl border border-slate-200 bg-slate-950 p-3.5 dark:border-slate-800">
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label="Track playback position"
                      aria-valuemin={0}
                      aria-valuemax={Math.round(totalDuration || activeTrack.durationSeconds)}
                      aria-valuenow={Math.round(currentTime)}
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
                        handleWaveformSeek(ratio);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight') handleWaveformSeek(Math.min(1, progressRatio + 0.08));
                        if (e.key === 'ArrowLeft') handleWaveformSeek(Math.max(0, progressRatio - 0.08));
                      }}
                      className="flex h-20 cursor-pointer items-end gap-[2px] select-none"
                    >
                      {waveformPeaks.map((peak, i) => {
                        const barRatio = i / Math.max(1, waveformPeaks.length - 1);
                        const played = barRatio <= progressRatio;
                        const hPct = Math.max(12, Math.round(peak * 100));
                        return (
                          <div
                            key={i}
                            style={{ height: `${hPct}%` }}
                            className={`flex-1 rounded-t-sm transition-colors ${
                              played ? 'bg-cyan-400' : 'bg-slate-700 hover:bg-slate-600'
                            }`}
                          />
                        );
                      })}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        aria-label={isPlaying ? 'Pause track' : 'Play track'}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 whitespace-nowrap"
                      >
                        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{isPlaying ? 'Pause' : 'Play'}</span>
                      </button>

                      <span className="font-mono text-xs text-slate-300 tabular-nums">
                        {formatClockTime(currentTime)} / {formatClockTime(totalDuration || activeTrack.durationSeconds)}
                      </span>
                    </div>
                  </div>

                  <audio
                    ref={audioRef}
                    src={activeUrl || undefined}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => {
                      setIsPlaying(false);
                      setCurrentTime(0);
                    }}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d > 0) setTotalDuration(d);
                    }}
                    onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                    className="sr-only"
                  />

                  {/* 4-Stem Interactive Studio Mixer */}
                  <div className="space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <Sliders className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" />
                        <span>4-Stem Studio Mixer</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleResetMixer}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-cyan-300 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {STEM_CHANNELS.map(({ key, label }) => {
                        const val = stemGains[key];
                        const muted = val <= 0.01;
                        return (
                          <div
                            key={key}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/70"
                          >
                            <div className="flex items-center justify-between gap-1 text-xs">
                              <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
                              <button
                                type="button"
                                onClick={() => handleStemGainChange(key, muted ? 1 : 0)}
                                aria-label={muted ? `Unmute ${label}` : `Mute ${label}`}
                                className="rounded p-0.5 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-cyan-300"
                              >
                                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                            <input
                              type="range"
                              aria-label={`${label} stem level`}
                              min={0}
                              max={1.2}
                              step={0.05}
                              value={val}
                              onChange={(e) => handleStemGainChange(key, Number(e.target.value))}
                              className="mt-1.5 w-full accent-indigo-600"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Arrangement & Lyrics Tabs */}
                  <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        role="tablist"
                        aria-label="Track details"
                        className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={detailTab === 'arrangement'}
                          onClick={() => setDetailTab('arrangement')}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                            detailTab === 'arrangement'
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Arrangement
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={detailTab === 'lyrics'}
                          onClick={() => setDetailTab('lyrics')}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                            detailTab === 'lyrics'
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Lyrics & Notes
                        </button>
                      </div>

                      {detailTab === 'lyrics' && (
                        <button
                          type="button"
                          onClick={handleCopyLyrics}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-cyan-300 whitespace-nowrap"
                        >
                          {copiedLyrics ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedLyrics ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                    </div>

                    {detailTab === 'arrangement' ? (
                      <div className="mt-3 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                          {activeTrack.sections.map((sec, idx) => (
                            <span
                              key={`${sec.name}_${idx}`}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                            >
                              {sec.name} · {sec.bars}b
                            </span>
                          ))}
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">
                          Chords: <span className="font-mono font-medium text-slate-900 dark:text-slate-200">{activeTrack.chordLabels.join(' · ')}</span>
                        </p>
                        <p className="leading-relaxed text-slate-500 dark:text-slate-400">
                          {activeTrack.productionNotes}
                        </p>
                      </div>
                    ) : (
                      <pre className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                        {activeTrack.lyrics}
                      </pre>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[240px] flex-col items-center justify-center text-center">
                  <Music className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                  <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Ready to compose your first track
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                    Pick a starter vibe or describe your song on the left, then click Generate Music.
                  </p>
                </div>
              )}
            </div>

            {/* Session Track Library */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                Generated Tracks ({tracks.length})
              </h2>
              {tracks.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Tracks created in this studio appear here for replay, stem remixing, or WAV export.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {tracks.map((trk) => (
                    <li
                      key={trk.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                        activeTrack?.id === trk.id
                          ? 'border-indigo-500/60 bg-indigo-500/10'
                          : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectTrack(trk)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600/15 text-indigo-600 dark:text-cyan-300">
                          <Play className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {trk.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {trk.genre} · {trk.bpm} BPM · {trk.durationSeconds}s
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTracks((prev) => {
                            const next = prev.filter((item) => item.id !== trk.id);
                            persistTracks(next);
                            return next;
                          });
                          if (activeTrack?.id === trk.id) {
                            setActiveTrack(null);
                            setIsPlaying(false);
                          }
                        }}
                        aria-label={`Delete ${trk.title}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-500 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
