import type { VideoBiome, VideoMood, VideoScene, VideoStoryboard, VideoWeatherType } from '../types/nexora';

type MusicGenre =
  | 'dance_edm'
  | 'cyber_synthwave'
  | 'epic_orchestral'
  | 'cosmic_ambient'
  | 'tropical_groove'
  | 'cozy_acoustic';

interface GenreMusicProfile {
  genre: MusicGenre;
  bpm: number;
  chords: number[][];
  bassRoots: number[];
  leadScale: number[];
  padWave: OscillatorType;
  leadWave: OscillatorType;
  cutoffHz: number;
  padGain: number;
  hasDrums: boolean;
  kickGain: number;
  hatGain: number;
  bassGain: number;
}

function hashTitleSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function detectMusicGenre(scene: VideoScene, promptHint = ''): MusicGenre {
  const combined = `${promptHint} ${scene.title} ${scene.narration} ${(scene.keyPoints || []).join(' ')}`.toLowerCase();
  const hasDanceActor = (scene.actors || []).some((a) => a.action === 'dance');

  if (
    hasDanceActor ||
    /\b(dance|dancing|party|dj|club|roblox|disco|hip hop|rap|concert|beat|tiktok|festival)\b/.test(combined)
  ) {
    return 'dance_edm';
  }
  if (scene.biome === 'cyber_arena' || scene.biome === 'city' || scene.mood === 'night_neon') {
    return 'cyber_synthwave';
  }
  if (scene.biome === 'space' || /\b(cosmos|black hole|galaxy|universe|planet|starlight|astronaut)\b/.test(combined)) {
    return 'cosmic_ambient';
  }
  if (
    scene.biome === 'fantasy_kingdom' ||
    scene.mood === 'dramatic' ||
    scene.mood === 'stormy' ||
    /\b(dragon|castle|wizard|epic|battle|sword|hero|kingdom)\b/.test(combined)
  ) {
    return 'epic_orchestral';
  }
  if (scene.biome === 'ocean' || /\b(pirate|beach|tropical|island|ocean|treasure)\b/.test(combined)) {
    return 'tropical_groove';
  }
  return 'cozy_acoustic';
}

function getGenreMusicProfile(
  scene: VideoScene,
  promptHint: string,
  transposeSemis: number
): GenreMusicProfile {
  const genre = detectMusicGenre(scene, promptHint);
  const ratio = Math.pow(2, transposeSemis / 12);
  const scaleArr = (arr: number[]) => arr.map((f) => Number((f * ratio).toFixed(2)));

  switch (genre) {
    case 'dance_edm':
      return {
        genre,
        bpm: 122,
        chords: [
          scaleArr([220.0, 261.63, 329.63, 392.0]),  // Am7
          scaleArr([174.61, 220.0, 261.63, 349.23]), // Fmaj7
          scaleArr([130.81, 196.0, 261.63, 329.63]), // C
          scaleArr([196.0, 246.94, 293.66, 392.0]),  // G
        ],
        bassRoots: scaleArr([55.0, 43.65, 65.41, 49.0]),
        leadScale: scaleArr([440.0, 523.25, 587.33, 659.25, 783.99, 880.0]),
        padWave: 'sawtooth',
        leadWave: 'triangle',
        cutoffHz: 1450,
        padGain: 0.042,
        hasDrums: true,
        kickGain: 0.24,
        hatGain: 0.045,
        bassGain: 0.11,
      };
    case 'cyber_synthwave':
      return {
        genre,
        bpm: 112,
        chords: [
          scaleArr([130.81, 196.0, 233.08, 311.13]), // Cm7
          scaleArr([103.83, 155.56, 207.65, 261.63]), // Abmaj7
          scaleArr([116.54, 174.61, 233.08, 293.66]), // Bb
          scaleArr([98.0, 146.83, 196.0, 233.08]),   // Gm7
        ],
        bassRoots: scaleArr([65.41, 51.91, 58.27, 49.0]),
        leadScale: scaleArr([392.0, 466.16, 523.25, 622.25, 783.99]),
        padWave: 'sawtooth',
        leadWave: 'sawtooth',
        cutoffHz: 960,
        padGain: 0.045,
        hasDrums: true,
        kickGain: 0.2,
        hatGain: 0.036,
        bassGain: 0.1,
      };
    case 'epic_orchestral':
      return {
        genre,
        bpm: 92,
        chords: [
          scaleArr([146.83, 220.0, 261.63, 329.63]), // Dm9
          scaleArr([116.54, 174.61, 220.0, 293.66]), // Bbmaj7
          scaleArr([130.81, 196.0, 261.63, 329.63]), // C
          scaleArr([110.0, 164.81, 220.0, 277.18]),  // A
        ],
        bassRoots: scaleArr([73.42, 58.27, 65.41, 55.0]),
        leadScale: scaleArr([293.66, 349.23, 440.0, 523.25, 587.33]),
        padWave: 'sawtooth',
        leadWave: 'sine',
        cutoffHz: 780,
        padGain: 0.055,
        hasDrums: true,
        kickGain: 0.18,
        hatGain: 0.015,
        bassGain: 0.09,
      };
    case 'cosmic_ambient':
      return {
        genre,
        bpm: 74,
        chords: [
          scaleArr([110.0, 164.81, 246.94, 329.63]), // Am9
          scaleArr([87.31, 130.81, 196.0, 293.66]),  // Fmaj13
          scaleArr([98.0, 146.83, 220.0, 293.66]),   // Gsus4
          scaleArr([130.81, 196.0, 293.66, 392.0]),  // Csus2
        ],
        bassRoots: scaleArr([55.0, 43.65, 49.0, 65.41]),
        leadScale: scaleArr([440.0, 493.88, 659.25, 783.99, 987.77]),
        padWave: 'sine',
        leadWave: 'sine',
        cutoffHz: 1150,
        padGain: 0.06,
        hasDrums: false,
        kickGain: 0,
        hatGain: 0,
        bassGain: 0.075,
      };
    case 'tropical_groove':
      return {
        genre,
        bpm: 104,
        chords: [
          scaleArr([174.61, 220.0, 261.63, 329.63]), // Fmaj7
          scaleArr([196.0, 246.94, 293.66, 369.99]), // G6
          scaleArr([164.81, 196.0, 246.94, 293.66]), // Em7
          scaleArr([146.83, 220.0, 261.63, 329.63]), // Dm9
        ],
        bassRoots: scaleArr([87.31, 98.0, 82.41, 73.42]),
        leadScale: scaleArr([523.25, 587.33, 659.25, 783.99, 880.0]),
        padWave: 'triangle',
        leadWave: 'sine',
        cutoffHz: 1350,
        padGain: 0.048,
        hasDrums: true,
        kickGain: 0.14,
        hatGain: 0.028,
        bassGain: 0.08,
      };
    case 'cozy_acoustic':
    default:
      return {
        genre,
        bpm: 88,
        chords: [
          scaleArr([164.81, 207.65, 246.94, 311.13]), // Emaj7
          scaleArr([138.59, 164.81, 207.65, 246.94]), // C#m7
          scaleArr([110.0, 164.81, 207.65, 246.94]),  // Amaj7
          scaleArr([123.47, 185.0, 220.0, 293.66]),   // B7sus
        ],
        bassRoots: scaleArr([82.41, 69.3, 55.0, 61.74]),
        leadScale: scaleArr([329.63, 415.3, 493.88, 554.37, 659.25]),
        padWave: 'triangle',
        leadWave: 'sine',
        cutoffHz: 980,
        padGain: 0.05,
        hasDrums: true,
        kickGain: 0.11,
        hatGain: 0.018,
        bassGain: 0.065,
      };
  }
}

function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.04) * 1.8));
  }
  return buffer;
}

function getAmbientFilterSpec(
  biome: VideoBiome,
  weather: VideoWeatherType = 'clear'
): { freq: number; q: number; gain: number; type: BiquadFilterType } {
  if (weather === 'rain') {
    return { type: 'bandpass', freq: 1450, q: 0.65, gain: 0.07 };
  }
  if (biome === 'ocean') {
    return { type: 'lowpass', freq: 520, q: 0.8, gain: 0.08 };
  }
  if (weather === 'wind' || biome === 'mountain' || biome === 'desert') {
    return { type: 'bandpass', freq: 440, q: 1.4, gain: 0.05 };
  }
  if (biome === 'city') {
    return { type: 'lowpass', freq: 260, q: 0.7, gain: 0.04 };
  }
  if (biome === 'classroom' || biome === 'indoor_studio') {
    return { type: 'lowpass', freq: 210, q: 0.5, gain: 0.015 };
  }
  return { type: 'bandpass', freq: 720, q: 0.9, gain: 0.032 };
}

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private stepTimer: number | null = null;
  private beatStep = 0;
  private activeScene: VideoScene | null = null;
  private promptHint = '';
  private transposeSemis = 0;
  private running = false;
  private lastCueSceneId = '';

  public unlock() {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public startLive(scene: VideoScene, promptHint = '') {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;

    this.activeScene = scene;
    if (promptHint) {
      this.promptHint = promptHint;
      this.transposeSemis = (hashTitleSeed(promptHint) % 7) - 3;
    }

    if (this.running) {
      this.updateScene(scene);
      return;
    }
    this.running = true;
    this.beatStep = 0;
    this.lastCueSceneId = scene.id;

    // Continuous ambient environmental bed
    const noiseBuf = createNoiseBuffer(this.ctx, 2.5);
    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    const ambGain = this.ctx.createGain();
    const spec = getAmbientFilterSpec(scene.biome, scene.weather);
    filter.type = spec.type;
    filter.frequency.value = spec.freq;
    filter.Q.value = spec.q;
    ambGain.gain.value = spec.gain;

    src.connect(filter);
    filter.connect(ambGain);
    ambGain.connect(this.masterGain!);
    src.start();

    this.ambientSource = src;
    this.ambientFilter = filter;
    this.ambientGain = ambGain;

    const scheduleStep = () => {
      if (!this.running || !this.ctx || !this.masterGain || !this.activeScene) return;
      const cfg = getGenreMusicProfile(this.activeScene, this.promptHint, this.transposeSemis);
      const eighthSec = 60 / cfg.bpm / 2;
      const stepInBar = this.beatStep % 8;
      const barIdx = Math.floor(this.beatStep / 8) % cfg.chords.length;

      this.playMusicBeatStep(
        this.ctx,
        this.masterGain,
        cfg,
        barIdx,
        stepInBar,
        this.beatStep,
        this.ctx.currentTime,
        eighthSec
      );
      this.beatStep += 1;
      this.stepTimer = window.setTimeout(scheduleStep, Math.round(eighthSec * 1000));
    };

    scheduleStep();
  }

  public updateScene(scene: VideoScene) {
    this.activeScene = scene;
    if (!this.running || !this.ctx || !this.masterGain) return;

    if (this.ambientFilter && this.ambientGain) {
      const spec = getAmbientFilterSpec(scene.biome, scene.weather);
      const now = this.ctx.currentTime;
      this.ambientFilter.type = spec.type;
      this.ambientFilter.frequency.setTargetAtTime(spec.freq, now, 0.25);
      this.ambientGain.gain.setTargetAtTime(spec.gain, now, 0.25);
    }

    if (this.lastCueSceneId !== scene.id) {
      this.lastCueSceneId = scene.id;
      this.playActionCue(this.ctx, this.masterGain, scene, this.ctx.currentTime);
    }
  }

  public stopLive() {
    this.running = false;
    if (this.stepTimer !== null) {
      clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    try {
      this.ambientSource?.stop();
    } catch {
      // ignore if already stopped
    }
    this.ambientSource?.disconnect();
    this.ambientFilter?.disconnect();
    this.ambientGain?.disconnect();
    this.ambientSource = null;
    this.ambientFilter = null;
    this.ambientGain = null;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public dispose() {
    this.stopLive();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }

  private playMusicBeatStep(
    ctx: AudioContext,
    dest: AudioNode,
    cfg: GenreMusicProfile,
    barIdx: number,
    stepInBar: number,
    globalStep: number,
    startAt: number,
    eighthSec: number
  ) {
    const chord = cfg.chords[barIdx];
    const bassFreq = cfg.bassRoots[barIdx];

    // 1. Pad chord on bar downbeat (step 0)
    if (stepInBar === 0) {
      const padDur = eighthSec * 7.8;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cfg.cutoffHz, startAt);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(cfg.padGain, startAt + Math.min(0.28, padDur * 0.2));
      env.gain.exponentialRampToValueAtTime(0.0006, startAt + padDur);
      filter.connect(env);
      env.connect(dest);

      for (const freq of chord) {
        const osc = ctx.createOscillator();
        osc.type = cfg.padWave;
        osc.frequency.setValueAtTime(freq, startAt);
        osc.connect(filter);
        osc.start(startAt);
        osc.stop(startAt + padDur + 0.04);
      }
    }

    // 2. Rhythmic Drums (kick + closed hi-hat) when genre uses groove
    if (cfg.hasDrums) {
      const isKick =
        cfg.genre === 'dance_edm'
          ? stepInBar % 2 === 0 // 4-on-the-floor EDM kick
          : stepInBar === 0 || stepInBar === 4 || (cfg.genre === 'cyber_synthwave' && stepInBar === 6);

      if (isKick && cfg.kickGain > 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(cfg.genre === 'epic_orchestral' ? 92 : 138, startAt);
        kick.frequency.exponentialRampToValueAtTime(38, startAt + 0.13);
        kGain.gain.setValueAtTime(cfg.kickGain, startAt);
        kGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.22);
        kick.connect(kGain);
        kGain.connect(dest);
        kick.start(startAt);
        kick.stop(startAt + 0.24);
      }

      const isHat = cfg.genre === 'dance_edm' ? stepInBar % 2 === 1 : stepInBar % 2 === 1;
      if (isHat && cfg.hatGain > 0) {
        const hatOsc = ctx.createOscillator();
        const hFilter = ctx.createBiquadFilter();
        const hGain = ctx.createGain();
        hatOsc.type = 'square';
        hatOsc.frequency.setValueAtTime(6400 + (stepInBar % 3) * 900, startAt);
        hFilter.type = 'highpass';
        hFilter.frequency.setValueAtTime(5200, startAt);
        hGain.gain.setValueAtTime(cfg.hatGain, startAt);
        hGain.gain.exponentialRampToValueAtTime(0.0008, startAt + 0.055);
        hatOsc.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(dest);
        hatOsc.start(startAt);
        hatOsc.stop(startAt + 0.06);
      }
    }

    // 3. Driving Bassline pulse
    const isBassStep =
      cfg.genre === 'dance_edm' || cfg.genre === 'cyber_synthwave'
        ? stepInBar % 2 === 1 || stepInBar === 0
        : stepInBar === 0 || stepInBar === 4;
    if (isBassStep) {
      const bassOsc = ctx.createOscillator();
      const bFilt = ctx.createBiquadFilter();
      const bEnv = ctx.createGain();
      bassOsc.type = cfg.genre === 'cosmic_ambient' ? 'sine' : 'sawtooth';
      const octShift = cfg.genre === 'dance_edm' && stepInBar % 2 === 1 ? 2 : 1;
      bassOsc.frequency.setValueAtTime(bassFreq * octShift, startAt);
      bFilt.type = 'lowpass';
      bFilt.frequency.setValueAtTime(420, startAt);
      bEnv.gain.setValueAtTime(cfg.bassGain, startAt);
      bEnv.gain.exponentialRampToValueAtTime(0.0008, startAt + eighthSec * 0.9);
      bassOsc.connect(bFilt);
      bFilt.connect(bEnv);
      bEnv.connect(dest);
      bassOsc.start(startAt);
      bassOsc.stop(startAt + eighthSec * 0.95);
    }

    // 4. Melodic Lead / Pluck pattern seeded dynamically
    const leadTrigger =
      cfg.genre === 'dance_edm'
        ? stepInBar === 0 || stepInBar === 2 || stepInBar === 3 || stepInBar === 6
        : cfg.genre === 'tropical_groove'
          ? stepInBar === 0 || stepInBar === 3 || stepInBar === 5 || stepInBar === 7
          : stepInBar === 0 || stepInBar === 4;

    if (leadTrigger) {
      const note =
        cfg.leadScale[(globalStep * 3 + Math.abs(this.transposeSemis)) % cfg.leadScale.length];
      const leadOsc = ctx.createOscillator();
      const lEnv = ctx.createGain();
      leadOsc.type = cfg.leadWave;
      leadOsc.frequency.setValueAtTime(note, startAt);
      lEnv.gain.setValueAtTime(0.0001, startAt);
      lEnv.gain.linearRampToValueAtTime(cfg.padGain * 0.72, startAt + 0.02);
      lEnv.gain.exponentialRampToValueAtTime(0.0006, startAt + eighthSec * 1.45);
      leadOsc.connect(lEnv);
      lEnv.connect(dest);
      leadOsc.start(startAt);
      leadOsc.stop(startAt + eighthSec * 1.5);
    }
  }

  private playActionCue(
    ctx: AudioContext,
    dest: AudioNode,
    scene: VideoScene,
    startAt: number
  ) {
    const noiseBuf = createNoiseBuffer(ctx, 0.55);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, startAt);
    bp.frequency.exponentialRampToValueAtTime(1400, startAt + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, startAt);
    g.gain.linearRampToValueAtTime(0.055, startAt + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0008, startAt + 0.52);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(startAt);
    src.stop(startAt + 0.54);

    const hasMagicOrFly = (scene.actors || []).some(
      (a) => a.action === 'cast-spell' || a.action === 'jump'
    );
    if (hasMagicOrFly || scene.biome === 'fantasy_kingdom') {
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const t0 = startAt + 0.12 + idx * 0.08;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(0.03, t0 + 0.04);
        env.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.42);
        osc.connect(env);
        env.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      });
    }
  }

  public scheduleExportSoundtrack(
    ctx: AudioContext,
    dest: AudioNode,
    storyboard: VideoStoryboard,
    exportDurationSec: number
  ) {
    const startBase = ctx.currentTime;
    const totalStoryboardSec = Math.max(1, storyboard.totalDurationSeconds);
    const timeScale = exportDurationSec / totalStoryboardSec;
    const hint = `${storyboard.title} ${storyboard.style}`;
    const semis = (hashTitleSeed(hint) % 7) - 3;

    const firstScene = storyboard.scenes[0];
    if (firstScene) {
      const noiseBuf = createNoiseBuffer(ctx, 2.5);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const spec = getAmbientFilterSpec(firstScene.biome, firstScene.weather);
      const filter = ctx.createBiquadFilter();
      filter.type = spec.type;
      filter.frequency.value = spec.freq;
      const ambGain = ctx.createGain();
      ambGain.gain.value = spec.gain;
      src.connect(filter);
      filter.connect(ambGain);
      ambGain.connect(dest);
      src.start(startBase);
      src.stop(startBase + exportDurationSec + 0.1);
    }

    let cursor = 0;
    let step = 0;
    for (const sc of storyboard.scenes) {
      const scaledDur = Math.max(1.5, sc.durationSeconds * timeScale);
      const cfg = getGenreMusicProfile(sc, hint, semis);
      const eighthSec = 60 / cfg.bpm / 2;
      const sceneStart = startBase + cursor;

      this.playActionCue(ctx, dest, sc, sceneStart);

      let local = 0;
      while (local < scaledDur) {
        const barIdx = Math.floor(step / 8) % cfg.chords.length;
        const stepInBar = step % 8;
        this.transposeSemis = semis;
        this.playMusicBeatStep(
          ctx,
          dest,
          cfg,
          barIdx,
          stepInBar,
          step,
          sceneStart + local,
          eighthSec
        );
        local += eighthSec;
        step += 1;
      }

      cursor += scaledDur;
    }
  }
}
