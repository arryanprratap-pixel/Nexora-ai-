import { keyLabelToRootMidi, midiToFrequency } from './musicDirector';
import type {
  MusicBlueprint,
  MusicDrumPattern,
  MusicLeadVoice,
  MusicStemGains,
} from '../types/nexora';

export interface RenderedMusicStems {
  sampleRate: number;
  numSamples: number;
  durationActual: number;
  drumsL: Float32Array;
  drumsR: Float32Array;
  bassL: Float32Array;
  bassR: Float32Array;
  chordsL: Float32Array;
  chordsR: Float32Array;
  melodyL: Float32Array;
  melodyR: Float32Array;
}

const SAMPLE_RATE = 44100;

function softClip(x: number): number {
  return Math.tanh(x * 0.92);
}

function addKick(bufL: Float32Array, bufR: Float32Array, startIdx: number, amp = 0.85, pitchStart = 148, pitchEnd = 45, decaySec = 0.24) {
  const len = Math.floor(SAMPLE_RATE * decaySec);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= bufL.length) break;
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t / (decaySec * 0.34));
    const freq = pitchEnd + (pitchStart - pitchEnd) * Math.exp(-t / 0.032);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const click = t < 0.008 ? Math.sin((t / 0.008) * Math.PI) * 0.35 : 0;
    const s = (Math.sin(phase) * env + click) * amp;
    bufL[idx] += s;
    bufR[idx] += s;
  }
}

function addSnare(bufL: Float32Array, bufR: Float32Array, startIdx: number, amp = 0.5, tight = false) {
  const dur = tight ? 0.14 : 0.21;
  const len = Math.floor(SAMPLE_RATE * dur);
  let noiseState = (startIdx * 1664525 + 1013904223) >>> 0;
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= bufL.length) break;
    const t = i / SAMPLE_RATE;
    noiseState = (1664525 * noiseState + 1013904223) >>> 0;
    const white = ((noiseState & 0xffff) / 32768) - 1;
    phase += (2 * Math.PI * (185 * Math.exp(-t * 14))) / SAMPLE_RATE;
    const body = Math.sin(phase) * Math.exp(-t / 0.045) * 0.55;
    const snap = white * Math.exp(-t / (tight ? 0.048 : 0.085)) * 0.65;
    const s = (body + snap) * amp;
    bufL[idx] += s * 0.96;
    bufR[idx] += s * 1.04;
  }
}

function addHiHat(bufL: Float32Array, bufR: Float32Array, startIdx: number, amp = 0.2, open = false) {
  const dur = open ? 0.18 : 0.05;
  const len = Math.floor(SAMPLE_RATE * dur);
  let s1 = (startIdx * 1103515245 + 12345) >>> 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= bufL.length) break;
    const t = i / SAMPLE_RATE;
    s1 = (1103515245 * s1 + 12345) >>> 0;
    const raw = ((s1 & 0xffff) / 32768) - 1;
    const hp = raw - prev * 0.85;
    prev = raw;
    const metallic = hp * Math.sin(2 * Math.PI * 6400 * t) * 0.45 + hp * 0.55;
    const env = Math.exp(-t / (open ? 0.055 : 0.015));
    const v = metallic * env * amp;
    bufL[idx] += v * 0.85;
    bufR[idx] += v * 1.15;
  }
}

function addDholakTap(bufL: Float32Array, bufR: Float32Array, startIdx: number, amp = 0.55, high = false) {
  const dur = high ? 0.14 : 0.24;
  const len = Math.floor(SAMPLE_RATE * dur);
  let phase = 0;
  const f0 = high ? 420 : 122;
  const f1 = high ? 280 : 76;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= bufL.length) break;
    const t = i / SAMPLE_RATE;
    const freq = f1 + (f0 - f1) * Math.exp(-t / 0.025);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const tone = Math.sin(phase) + 0.35 * Math.sin(phase * 1.98);
    const env = Math.exp(-t / (high ? 0.04 : 0.09));
    const s = tone * env * amp * 0.65;
    bufL[idx] += s * (high ? 1.12 : 0.94);
    bufR[idx] += s * (high ? 0.88 : 1.06);
  }
}

function triggerDrumsForStep(
  pattern: MusicDrumPattern,
  step16: number,
  samplePos: number,
  stepSamples: number,
  energy: number,
  drumsL: Float32Array,
  drumsR: Float32Array
) {
  if (pattern === 'ambient') return;
  const swingShift = (pattern === 'boom_bap' || pattern === 'desi_dholak') && step16 % 2 === 1
    ? Math.floor(stepSamples * 0.16)
    : 0;
  const idx = samplePos + swingShift;
  const e = 0.55 + energy * 0.45;

  if (pattern === 'four_on_floor') {
    if (step16 % 4 === 0) addKick(drumsL, drumsR, idx, 0.9 * e);
    if (step16 === 4 || step16 === 12) addSnare(drumsL, drumsR, idx, 0.48 * e, true);
    if (step16 % 4 === 2) addHiHat(drumsL, drumsR, idx, 0.24 * e, true);
    else if (step16 % 2 === 1) addHiHat(drumsL, drumsR, idx, 0.13 * e, false);
    return;
  }

  if (pattern === 'synthwave') {
    if (step16 === 0 || step16 === 8) addKick(drumsL, drumsR, idx, 0.85 * e, 160, 48, 0.22);
    if (step16 === 4 || step16 === 12) addSnare(drumsL, drumsR, idx, 0.58 * e, false);
    if (step16 % 2 === 0) addHiHat(drumsL, drumsR, idx, 0.15 * e, false);
    return;
  }

  if (pattern === 'trap_808') {
    if (step16 === 0 || step16 === 6 || step16 === 10) addKick(drumsL, drumsR, idx, 0.92 * e, 155, 42, 0.34);
    if (step16 === 8) addSnare(drumsL, drumsR, idx, 0.62 * e, true);
    addHiHat(drumsL, drumsR, idx, (step16 % 2 === 0 ? 0.22 : 0.14) * e, false);
    if (step16 === 14 || step16 === 15) {
      addHiHat(drumsL, drumsR, idx + Math.floor(stepSamples * 0.5), 0.14 * e, false);
    }
    return;
  }

  if (pattern === 'desi_dholak') {
    if (step16 === 0 || step16 === 6 || step16 === 10) addKick(drumsL, drumsR, idx, 0.72 * e, 130, 50, 0.2);
    if (step16 === 0 || step16 === 7 || step16 === 10) addDholakTap(drumsL, drumsR, idx, 0.5 * e, false);
    if (step16 === 4 || step16 === 12 || step16 === 14) addDholakTap(drumsL, drumsR, idx, 0.44 * e, true);
    if (step16 % 2 === 0) addHiHat(drumsL, drumsR, idx, 0.12 * e, false);
    return;
  }

  if (pattern === 'orchestral') {
    if (step16 === 0 || step16 === 12) addKick(drumsL, drumsR, idx, 0.78 * e, 92, 54, 0.38);
    if (step16 === 4 || step16 === 8) addSnare(drumsL, drumsR, idx, 0.22 * e, true);
    return;
  }

  if (pattern === 'acoustic') {
    if (step16 === 0 || step16 === 10) addKick(drumsL, drumsR, idx, 0.55 * e, 115, 52, 0.18);
    if (step16 === 4 || step16 === 12) addSnare(drumsL, drumsR, idx, 0.26 * e, true);
    if (step16 % 2 === 0) addHiHat(drumsL, drumsR, idx, 0.1 * e, false);
    return;
  }

  // boom_bap (Lo-Fi default)
  if (step16 === 0 || step16 === 7 || step16 === 10) addKick(drumsL, drumsR, idx, 0.78 * e, 128, 48, 0.22);
  if (step16 === 4 || step16 === 12) addSnare(drumsL, drumsR, idx, 0.42 * e, true);
  if (step16 % 2 === 0) addHiHat(drumsL, drumsR, idx, 0.13 * e, step16 === 14);
}

function addPolyNote(
  bufL: Float32Array,
  bufR: Float32Array,
  startIdx: number,
  freq: number,
  durSec: number,
  amp: number,
  pan: number,
  voice: MusicLeadVoice | 'pad' | 'bass',
  lfoPhaseOffset = 0
) {
  const totalLen = Math.floor(SAMPLE_RATE * durSec);
  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  const attackSec = voice === 'strings' || voice === 'pad' ? Math.min(0.24, durSec * 0.28) : 0.012;
  const attackSamples = Math.max(1, Math.floor(attackSec * SAMPLE_RATE));

  for (let i = 0; i < totalLen; i++) {
    const idx = startIdx + i;
    if (idx >= bufL.length) break;
    const t = i / SAMPLE_RATE;
    const atk = i < attackSamples ? i / attackSamples : 1;
    let dec = 1;
    let sample = 0;

    if (voice === 'bass') {
      dec = Math.exp(-t / Math.max(0.18, durSec * 0.62));
      const w = 2 * Math.PI * freq * t;
      sample = Math.sin(w) * 0.74 + Math.sin(w * 2) * 0.22 + Math.sin(w * 3) * 0.08;
    } else if (voice === 'pad') {
      dec = Math.exp(-t / Math.max(0.6, durSec * 0.88));
      const detune = Math.sin(2 * Math.PI * 0.35 * t + lfoPhaseOffset) * 0.003;
      const w1 = 2 * Math.PI * freq * (1 - detune) * t;
      const w2 = 2 * Math.PI * freq * (1 + detune) * t;
      sample = (Math.sin(w1) + Math.sin(w2) + 0.26 * Math.sin(w1 * 2)) * 0.45;
    } else if (voice === 'piano') {
      dec = Math.exp(-t / Math.max(0.22, durSec * 0.56));
      const w = 2 * Math.PI * freq * t;
      const bright = Math.exp(-t / 0.14);
      sample = Math.sin(w) * 0.65 + Math.sin(w * 2) * (0.28 * bright + 0.08) + Math.sin(w * 3) * (0.14 * bright);
    } else if (voice === 'sitar') {
      dec = Math.exp(-t / Math.max(0.16, durSec * 0.48));
      const bend = 1 + 0.018 * Math.exp(-t / 0.045) * Math.sin(t * 24);
      const w = 2 * Math.PI * freq * bend * t;
      const buzz = Math.exp(-t / 0.24);
      sample = Math.sin(w) * 0.5 + Math.sin(w * 2) * 0.3 * buzz + Math.sin(w * 3) * 0.22 * buzz + Math.sin(w * 5) * 0.1 * buzz;
    } else if (voice === 'pluck') {
      dec = Math.exp(-t / Math.max(0.14, durSec * 0.44));
      const w = 2 * Math.PI * freq * t;
      const snap = Math.exp(-t / 0.08);
      sample = Math.sin(w) * 0.6 + Math.sin(w * 2) * 0.28 * snap + Math.sin(w * 4) * 0.12 * snap;
    } else if (voice === 'bells') {
      dec = Math.exp(-t / Math.max(0.26, durSec * 0.68));
      const w = 2 * Math.PI * freq * t;
      sample = Math.sin(w) * 0.62 + Math.sin(w * 2.0) * 0.24 + Math.sin(w * 3.01) * 0.14;
    } else if (voice === 'strings') {
      dec = Math.exp(-t / Math.max(0.45, durSec * 0.85));
      const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * t);
      const w = 2 * Math.PI * freq * vib * t;
      sample = Math.sin(w) * 0.56 + Math.sin(w * 2) * 0.26 + Math.sin(w * 3) * 0.12;
    } else {
      // synth lead
      dec = Math.exp(-t / Math.max(0.2, durSec * 0.64));
      const w = 2 * Math.PI * freq * t;
      const lfo = Math.sin(2 * Math.PI * 4.5 * t) * 0.0025;
      sample = (Math.sin(w * (1 + lfo)) * 0.5 + Math.sin(w * 2) * 0.28 + Math.sin(w * 3) * 0.14);
    }

    const tailFade = i > totalLen - 300 ? Math.max(0, (totalLen - i) / 300) : 1;
    const out = sample * atk * dec * tailFade * amp;
    bufL[idx] += out * panL;
    bufR[idx] += out * panR;
  }
}

export function renderMusicStems(blueprint: MusicBlueprint): RenderedMusicStems {
  const bpm = Math.max(58, Math.min(172, blueprint.bpm || 100));
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;
  const stepSec = beatSec / 4; // 16th note
  const stepSamples = Math.floor(stepSec * SAMPLE_RATE);

  // Target total bars matching durationSeconds smoothly
  const targetBars = Math.max(4, Math.round(blueprint.durationSeconds / barSec));
  const sectionQueue: Array<{ name: string; energy: number; layers: Set<string> }> = [];
  for (const sec of blueprint.sections) {
    const count = Math.max(1, sec.bars);
    for (let b = 0; b < count; b++) {
      sectionQueue.push({
        name: sec.name,
        energy: sec.energy,
        layers: new Set(sec.layers),
      });
    }
  }
  while (sectionQueue.length < targetBars) {
    const cloneIdx = Math.min(sectionQueue.length - 1, Math.floor(sectionQueue.length / 2));
    sectionQueue.splice(cloneIdx, 0, sectionQueue[cloneIdx] || {
      name: 'Chorus',
      energy: 0.9,
      layers: new Set(['drums', 'bass', 'chords', 'melody']),
    });
  }
  if (sectionQueue.length > targetBars) {
    sectionQueue.length = targetBars;
  }

  const totalBars = sectionQueue.length;
  const reverbTailSamples = Math.floor(1.4 * SAMPLE_RATE);
  const numSamples = Math.floor(totalBars * barSec * SAMPLE_RATE) + reverbTailSamples;

  const drumsL = new Float32Array(numSamples);
  const drumsR = new Float32Array(numSamples);
  const bassL = new Float32Array(numSamples);
  const bassR = new Float32Array(numSamples);
  const chordsL = new Float32Array(numSamples);
  const chordsR = new Float32Array(numSamples);
  const melodyL = new Float32Array(numSamples);
  const melodyR = new Float32Array(numSamples);

  const rootMidi = keyLabelToRootMidi(blueprint.musicalKey);
  const chords = blueprint.chords.length > 0 ? blueprint.chords : [[0, 3, 7, 10]];
  const motif = blueprint.motifOffsets.length > 0 ? blueprint.motifOffsets : [12, 14, 15, 19];
  const bassOffsets = blueprint.bassRootOffsets.length > 0 ? blueprint.bassRootOffsets : [0];

  for (let bar = 0; bar < totalBars; bar++) {
    const sec = sectionQueue[bar];
    const barStart = Math.floor(bar * barSec * SAMPLE_RATE);
    const chordIdx = bar % chords.length;
    const chordNotes = chords[chordIdx];
    const bassSemitone = bassOffsets[chordIdx % bassOffsets.length];
    const energy = sec.energy;

    // 1. Chords / Harmony Stem
    if (sec.layers.has('chords')) {
      const voice: MusicLeadVoice | 'pad' =
        blueprint.drumPattern === 'acoustic'
          ? 'pluck'
          : blueprint.drumPattern === 'boom_bap'
            ? 'piano'
            : 'pad';

      chordNotes.forEach((semi, voiceIdx) => {
        const freq = midiToFrequency(rootMidi + semi);
        const strumOffset = voice === 'pluck' ? Math.floor(voiceIdx * 0.032 * SAMPLE_RATE) : 0;
        const pan = ((voiceIdx % 2 === 0 ? -1 : 1) * (0.2 + voiceIdx * 0.12));
        addPolyNote(
          chordsL,
          chordsR,
          barStart + strumOffset,
          freq,
          barSec * 0.96,
          (0.15 + energy * 0.08) / Math.sqrt(chordNotes.length),
          pan,
          voice,
          voiceIdx * 1.3
        );
      });

      // Add warm shimmer arpeggio accent on high-energy sections
      if (energy >= 0.72 && (blueprint.drumPattern === 'synthwave' || blueprint.drumPattern === 'four_on_floor' || blueprint.drumPattern === 'acoustic')) {
        for (let beat = 0; beat < 4; beat++) {
          const arpNote = chordNotes[beat % chordNotes.length] + 12;
          const arpPos = barStart + Math.floor((beat + 0.5) * beatSec * SAMPLE_RATE);
          addPolyNote(chordsL, chordsR, arpPos, midiToFrequency(rootMidi + arpNote), beatSec * 0.55, 0.075 * energy, beat % 2 === 0 ? -0.35 : 0.35, 'pluck');
        }
      }
    }

    // 2. Bass Stem
    if (sec.layers.has('bass')) {
      const bassMidi = rootMidi - 24 + bassSemitone;
      const bassFreq = midiToFrequency(bassMidi);
      const isEighths = blueprint.drumPattern === 'synthwave' || blueprint.drumPattern === 'four_on_floor';
      if (isEighths) {
        for (let eig = 0; eig < 8; eig++) {
          const stepPos = barStart + Math.floor(eig * (beatSec * 0.5) * SAMPLE_RATE);
          const octaveJump = eig % 2 === 1 && blueprint.drumPattern === 'synthwave' ? 2 : 1;
          addPolyNote(
            bassL,
            bassR,
            stepPos,
            bassFreq * octaveJump,
            beatSec * 0.44,
            0.24 * (0.65 + energy * 0.35),
            0,
            'bass'
          );
        }
      } else {
        addPolyNote(bassL, bassR, barStart, bassFreq, beatSec * 1.85, 0.28 * (0.65 + energy * 0.35), 0, 'bass');
        addPolyNote(
          bassL,
          bassR,
          barStart + Math.floor(beatSec * 2.5 * SAMPLE_RATE),
          midiToFrequency(bassMidi + 7),
          beatSec * 1.35,
          0.22 * (0.65 + energy * 0.35),
          0,
          'bass'
        );
      }
    }

    // 3. Drums & Percussion Stem (16 steps per bar)
    if (sec.layers.has('drums')) {
      for (let s = 0; s < 16; s++) {
        triggerDrumsForStep(
          blueprint.drumPattern,
          s,
          barStart + s * stepSamples,
          stepSamples,
          energy,
          drumsL,
          drumsR
        );
      }
    }

    // 4. Lead / Melody Stem
    if (sec.layers.has('melody')) {
      const stepSequence =
        sec.name === 'Intro' || sec.name === 'Outro'
          ? [0, 8]
          : sec.name === 'Chorus'
            ? [0, 3, 6, 8, 10, 12, 14]
            : [0, 4, 7, 10, 12];
      const octaveLift = sec.name === 'Chorus' ? 12 : 0;

      stepSequence.forEach((step16, mIdx) => {
        const notePos = barStart + step16 * stepSamples;
        const semi = motif[(bar * 3 + mIdx) % motif.length] + octaveLift;
        const freq = midiToFrequency(rootMidi + Math.min(28, semi));
        const noteDur = stepSec * (sec.name === 'Chorus' ? 2.4 : 3.2);
        const pan = mIdx % 2 === 0 ? -0.22 : 0.22;
        addPolyNote(
          melodyL,
          melodyR,
          notePos,
          freq,
          noteDur,
          0.2 * (0.6 + energy * 0.4),
          pan,
          blueprint.leadVoice
        );
      });
    }
  }

  return {
    sampleRate: SAMPLE_RATE,
    numSamples,
    durationActual: numSamples / SAMPLE_RATE,
    drumsL,
    drumsR,
    bassL,
    bassR,
    chordsL,
    chordsR,
    melodyL,
    melodyR,
  };
}

export function encodeStereoWavBytes(
  left: Float32Array,
  right: Float32Array,
  sampleRate = SAMPLE_RATE
): Uint8Array {
  const numSamples = left.length;
  const dataBytes = numSamples * 4; // 16-bit * 2 channels
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 2, true); // Stereo
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let pos = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(pos, Math.round(l * 32767), true);
    view.setInt16(pos + 2, Math.round(r * 32767), true);
    pos += 4;
  }

  return new Uint8Array(buffer);
}

export function mixMusicStemsToWavBytes(
  stems: RenderedMusicStems,
  gains: MusicStemGains = { drums: 1, bass: 1, chords: 1, melody: 1 }
): { wavBytes: Uint8Array; waveformPeaks: number[] } {
  const n = stems.numSamples;
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  const dGain = Math.max(0, Math.min(1.3, gains.drums));
  const bGain = Math.max(0, Math.min(1.3, gains.bass));
  const cGain = Math.max(0, Math.min(1.3, gains.chords));
  const mGain = Math.max(0, Math.min(1.3, gains.melody));

  // Cross-channel ambient delay tap (~170ms & ~260ms) for studio width
  const tapL = Math.floor(stems.sampleRate * 0.168);
  const tapR = Math.floor(stems.sampleRate * 0.258);

  const fadeOutSamples = Math.floor(stems.sampleRate * 1.1);
  const fadeStart = Math.max(0, n - fadeOutSamples);

  for (let i = 0; i < n; i++) {
    const rawL =
      stems.drumsL[i] * dGain +
      stems.bassL[i] * bGain +
      stems.chordsL[i] * cGain +
      stems.melodyL[i] * mGain;
    const rawR =
      stems.drumsR[i] * dGain +
      stems.bassR[i] * bGain +
      stems.chordsR[i] * cGain +
      stems.melodyR[i] * mGain;

    const wetL = i >= tapL
      ? (stems.chordsR[i - tapL] * cGain + stems.melodyR[i - tapL] * mGain) * 0.24
      : 0;
    const wetR = i >= tapR
      ? (stems.chordsL[i - tapR] * cGain + stems.melodyL[i - tapR] * mGain) * 0.22
      : 0;

    const env = i > fadeStart ? Math.max(0, (n - i) / fadeOutSamples) : 1;
    outL[i] = softClip((rawL + wetL) * env);
    outR[i] = softClip((rawR + wetR) * env);
  }

  // Extract 64 normalized waveform peaks for visual scrubbing / deck display
  const bucketCount = 64;
  const bucketSize = Math.max(1, Math.floor(n / bucketCount));
  const waveformPeaks: number[] = [];
  for (let b = 0; b < bucketCount; b++) {
    const start = b * bucketSize;
    const end = Math.min(n, start + bucketSize);
    let peak = 0;
    for (let j = start; j < end; j += 16) {
      const val = Math.max(Math.abs(outL[j]), Math.abs(outR[j]));
      if (val > peak) peak = val;
    }
    waveformPeaks.push(Math.min(1, Number(peak.toFixed(3))));
  }

  return {
    wavBytes: encodeStereoWavBytes(outL, outR, stems.sampleRate),
    waveformPeaks,
  };
}

export function mixMusicStemsToBlobUrl(
  stems: RenderedMusicStems,
  gains: MusicStemGains
): { blobUrl: string; waveformPeaks: number[] } {
  const { wavBytes, waveformPeaks } = mixMusicStemsToWavBytes(stems, gains);
  const copy = new Uint8Array(wavBytes.length);
  copy.set(wavBytes);
  const blob = new Blob([copy.buffer], { type: 'audio/wav' });
  return {
    blobUrl: URL.createObjectURL(blob),
    waveformPeaks,
  };
}
