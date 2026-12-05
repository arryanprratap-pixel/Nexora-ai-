import {
  getActiveCaptionsAtTime,
  getActiveOverlaysAtTime,
  resolveVideoClipAtTime,
  STUDIO_BEAT_PRESETS,
  type NleAspectRatio,
  type NleCaption,
  type NleClip,
  type NleProject,
  type StudioBeatPresetId,
} from './videoNleLogic';

export function getNleCanvasDimensions(aspectRatio: NleAspectRatio): { width: number; height: number } {
  if (aspectRatio === '9:16') return { width: 720, height: 1280 };
  if (aspectRatio === '1:1') return { width: 720, height: 720 };
  return { width: 1280, height: 720 };
}

export function buildFilterCss(clip: NleClip): string {
  const { brightness, contrast, saturate, blur } = clip.adjustments;
  let extra = '';
  if (clip.filterPreset === 'vintage') extra = ' sepia(28%)';
  if (clip.filterPreset === 'noir') extra = ' grayscale(100%)';
  if (clip.filterPreset === 'neon') extra = ' hue-rotate(-8deg)';
  if (clip.filterPreset === 'vhs') extra = ' sepia(22%) hue-rotate(-14deg)';
  if (clip.filterPreset === 'teal_orange') extra = ' hue-rotate(-10deg) contrast(116%)';
  return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) blur(${blur}px)${extra}`;
}

export function extractWaveformFromSamples(samples: Float32Array, bins = 48): number[] {
  if (!samples.length || bins <= 0) return Array.from({ length: Math.max(1, bins) }, () => 0.35);
  const step = Math.max(1, Math.floor(samples.length / bins));
  const out: number[] = [];
  let maxPeak = 0.001;
  for (let i = 0; i < bins; i++) {
    const start = i * step;
    const end = Math.min(samples.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(samples[j]);
      if (v > peak) peak = v;
    }
    if (peak > maxPeak) maxPeak = peak;
    out.push(peak);
  }
  return out.map((p) => Number(Math.max(0.12, Math.min(1, p / maxPeak)).toFixed(2)));
}

function encodeMonoWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const dataLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function synthesizeStudioAudioTrack(beatId: StudioBeatPresetId): {
  audioUrl: string;
  durationSec: number;
  waveform: number[];
  name: string;
} {
  const preset = STUDIO_BEAT_PRESETS.find((b) => b.id === beatId) || STUDIO_BEAT_PRESETS[0];
  const sampleRate = 22050;
  const totalSamples = Math.floor(preset.durationSec * sampleRate);
  const samples = new Float32Array(totalSamples);
  const beatDur = 60 / preset.bpm;

  const chords: Record<StudioBeatPresetId, number[][]> = {
    'lofi-chill': [
      [220, 261.63, 329.63, 392],
      [174.61, 220, 261.63, 349.23],
      [196, 246.94, 293.66, 392],
      [164.81, 196, 246.94, 329.63],
    ],
    'cyber-pulse': [
      [110, 220, 329.63],
      [130.81, 261.63, 392],
      [98, 196, 293.66],
      [123.47, 246.94, 369.99],
    ],
    'cinema-strings': [
      [146.83, 220, 293.66, 440],
      [116.54, 174.61, 233.08, 349.23],
      [130.81, 196, 261.63, 392],
      [110, 164.81, 220, 329.63],
    ],
    'pop-intro': [
      [261.63, 329.63, 392],
      [196, 246.94, 392],
      [220, 261.63, 329.63],
      [174.61, 220, 349.23],
    ],
  };

  const progression = chords[beatId] || chords['lofi-chill'];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / (beatDur * 2)) % progression.length;
    const chord = progression[barIdx];
    const beatPhase = (t % beatDur) / beatDur;

    // Harmonic pad/chord layer
    let pad = 0;
    for (let c = 0; c < chord.length; c++) {
      const freq = chord[c];
      const wave =
        beatId === 'cyber-pulse'
          ? Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(4 * Math.PI * freq * t)
          : Math.sin(2 * Math.PI * freq * t);
      pad += wave / chord.length;
    }

    // Kick + pulse envelope
    let kick = 0;
    if (beatId !== 'cinema-strings') {
      const kickEnv = Math.exp(-beatPhase * 12);
      const kickFreq = 52 + 85 * Math.exp(-beatPhase * 22);
      kick = Math.sin(2 * Math.PI * kickFreq * t) * kickEnv * 0.55;
    }

    // Crisp hi-hat offbeat
    let hat = 0;
    if (beatId === 'lofi-chill' || beatId === 'pop-intro' || beatId === 'cyber-pulse') {
      const halfPhase = ((t + beatDur * 0.5) % beatDur) / beatDur;
      if (halfPhase < 0.08) {
        const pseudoNoise = Math.sin(i * 12.9898) * 43758.5453;
        const frac = pseudoNoise - Math.floor(pseudoNoise);
        hat = (frac * 2 - 1) * Math.exp(-halfPhase * 40) * 0.16;
      }
    }

    // Master envelope
    const fadeIn = Math.min(1, t / 0.25);
    const fadeOut = Math.min(1, (preset.durationSec - t) / 0.4);
    samples[i] = (pad * 0.32 + kick + hat) * fadeIn * fadeOut;
  }

  const blob = encodeMonoWavBlob(samples, sampleRate);
  const audioUrl = URL.createObjectURL(blob);
  const waveform = extractWaveformFromSamples(samples, 48);

  return {
    audioUrl,
    durationSec: preset.durationSec,
    waveform,
    name: preset.name,
  };
}

function drawProceduralClipVisual(
  ctx: CanvasRenderingContext2D,
  clip: NleClip,
  width: number,
  height: number,
  sourceTimeSec: number
): void {
  const theme = clip.sampleTheme || 'neon-city';
  const t = sourceTimeSec;

  const palettes: Record<NonNullable<NleClip['sampleTheme']>, [string, string, string]> = {
    'neon-city': ['#081126', '#1E3A8A', '#06B6D4'],
    'sunset-ridge': ['#1E1B4B', '#C2410C', '#FBBF24'],
    'cyber-pulse': ['#090D16', '#581C87', '#EC4899'],
    'studio-minimal': ['#0F172A', '#1E293B', '#38BDF8'],
  };
  const [c1, c2, accent] = palettes[theme];

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, c1);
  sky.addColorStop(0.65, c2);
  sky.addColorStop(1, '#060911');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Subtle moving atmospheric glow orb
  const orbX = width * (0.5 + 0.18 * Math.sin(t * 0.7));
  const orbY = height * (0.42 + 0.05 * Math.cos(t * 0.9));
  const orbR = Math.min(width, height) * 0.34;
  const glow = ctx.createRadialGradient(orbX, orbY, orbR * 0.06, orbX, orbY, orbR);
  glow.addColorStop(0, accent);
  glow.addColorStop(0.45, `${accent}55`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
  ctx.fill();

  if (theme === 'neon-city' || theme === 'cyber-pulse') {
    // Parallax horizon perspective grid + silhouette towers
    const horizon = height * 0.62;
    ctx.strokeStyle = `${accent}44`;
    ctx.lineWidth = 1.5;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(width / 2 + i * 24, horizon);
      ctx.lineTo(width / 2 + i * 165, height);
      ctx.stroke();
    }
    const scroll = (t * 48) % 44;
    for (let y = horizon + scroll; y < height; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Skyline towers
    ctx.fillStyle = '#090F1E';
    const barCount = 12;
    const bw = width / barCount;
    for (let b = 0; b < barCount; b++) {
      const h = height * (0.14 + ((b * 37) % 19) * 0.011);
      const bx = ((b * bw - t * 18) % (width + bw) + (width + bw)) % (width + bw) - bw;
      ctx.fillRect(bx, horizon - h, bw * 0.78, h);
    }
  } else if (theme === 'sunset-ridge') {
    // Layered parallax mountain silhouettes
    const drawLayer = (offsetY: number, speed: number, color: string, amp: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 40) {
        const y =
          height * offsetY -
          Math.abs(Math.sin((x + t * speed) * 0.0055)) * amp -
          Math.cos((x - t * speed * 0.4) * 0.011) * (amp * 0.35);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
    };
    drawLayer(0.68, 22, '#312E81', 90);
    drawLayer(0.78, 42, '#1E1B4B', 65);
  } else {
    // Clean kinetic rings for studio-minimal
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = 2;
    for (let r = 1; r <= 4; r++) {
      const radius = ((r * 65 + t * 38) % (Math.min(width, height) * 0.48)) + 20;
      ctx.beginPath();
      ctx.arc(width / 2, height * 0.48, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawClipLayer(
  ctx: CanvasRenderingContext2D,
  clip: NleClip,
  width: number,
  height: number,
  sourceTimeSec: number,
  videoElements: Map<string, HTMLVideoElement>,
  imageElements: Map<string, HTMLImageElement>,
  extraScale = 1
): void {
  ctx.save();
  ctx.filter = buildFilterCss(clip);
  ctx.translate(width / 2, height / 2);
  ctx.scale((clip.flipH ? -1 : 1) * clip.scale * extraScale, clip.scale * extraScale);
  ctx.translate(-width / 2, -height / 2);

  if (clip.sourceType === 'video' && clip.mediaUrl) {
    const videoEl = videoElements.get(clip.id);
    if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      const scale = Math.max(width / videoEl.videoWidth, height / videoEl.videoHeight);
      const dw = videoEl.videoWidth * scale;
      const dh = videoEl.videoHeight * scale;
      ctx.drawImage(videoEl, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
      return;
    }
  }

  if (clip.sourceType === 'image' && clip.mediaUrl) {
    const imgEl = imageElements.get(clip.id);
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      // Gentle Ken Burns slow zoom on static photos
      const kbScale = 1 + (sourceTimeSec % 10) * 0.012;
      const scale = Math.max(width / imgEl.naturalWidth, height / imgEl.naturalHeight) * kbScale;
      const dw = imgEl.naturalWidth * scale;
      const dh = imgEl.naturalHeight * scale;
      ctx.drawImage(imgEl, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
      return;
    }
  }

  drawProceduralClipVisual(ctx, clip, width, height, sourceTimeSec);
  ctx.restore();
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  caption: NleCaption,
  width: number,
  height: number,
  timeSec: number
): void {
  const words = caption.text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const scaleFactor = Math.min(width, height) / 720;
  const fontSize = Math.round(caption.fontSize * Math.max(0.75, scaleFactor));
  ctx.save();
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const anchorY =
    caption.position === 'top'
      ? height * 0.14
      : caption.position === 'center'
        ? height * 0.5
        : height * 0.84;

  const capProgress = Math.max(
    0,
    Math.min(1, (timeSec - caption.startSec) / Math.max(0.1, caption.endSec - caption.startSec))
  );
  const popScale = capProgress < 0.08 ? 0.88 + (capProgress / 0.08) * 0.14 : 1;
  ctx.translate(width / 2, anchorY);
  ctx.scale(popScale, popScale);

  const line = words.join(' ');
  const textWidth = Math.min(width * 0.88, ctx.measureText(line).width);
  const boxPadX = 22;
  const boxPadY = 12;

  if (caption.style === 'capcut-pop' || caption.style === 'classic-clean') {
    ctx.fillStyle = caption.style === 'capcut-pop' ? 'rgba(9, 13, 22, 0.82)' : 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.roundRect(-textWidth / 2 - boxPadX, -fontSize / 2 - boxPadY, textWidth + boxPadX * 2, fontSize + boxPadY * 2, 14);
    ctx.fill();
  }

  if (caption.style === 'karaoke') {
    const activeWordIdx = Math.min(words.length - 1, Math.floor(capProgress * words.length));
    const spaceW = ctx.measureText(' ').width;
    const widths = words.map((w) => ctx.measureText(w).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * (words.length - 1);
    let cursorX = -totalW / 2;

    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-totalW / 2 - 20, -fontSize / 2 - 12, totalW + 40, fontSize + 24, 14);
    ctx.fill();

    ctx.textAlign = 'left';
    for (let i = 0; i < words.length; i++) {
      ctx.lineWidth = Math.max(4, fontSize * 0.14);
      ctx.strokeStyle = '#090D16';
      ctx.strokeText(words[i], cursorX, 0);
      ctx.fillStyle = i === activeWordIdx ? caption.highlightColor || '#FDE047' : '#F8FAFC';
      ctx.fillText(words[i], cursorX, 0);
      cursorX += widths[i] + spaceW;
    }
    ctx.restore();
    return;
  }

  if (caption.style === 'neon-glow') {
    ctx.shadowColor = caption.highlightColor || '#38BDF8';
    ctx.shadowBlur = 18;
  }

  ctx.lineWidth = Math.max(4, fontSize * 0.16);
  ctx.strokeStyle = '#070A12';
  ctx.strokeText(line, 0, 0, width * 0.88);
  ctx.fillStyle =
    caption.style === 'yellow-bold'
      ? '#FACC15'
      : caption.style === 'capcut-pop'
        ? '#FFFFFF'
        : caption.highlightColor || '#FFFFFF';
  ctx.fillText(line, 0, 0, width * 0.88);
  ctx.restore();
}

export function renderNleCompositeFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: NleProject,
  timeSec: number,
  videoElements: Map<string, HTMLVideoElement>,
  imageElements: Map<string, HTMLImageElement>
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, width, height);

  const resolved = resolveVideoClipAtTime(project.clips, timeSec);
  if (!resolved) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Add a video, photo, or sample clip to begin editing', width / 2, height / 2);
    return;
  }

  const { clip, prevClip, transitionProgress, sourceTimeSec } = resolved;

  if (prevClip && transitionProgress < 1 && clip.transitionIn !== 'none') {
    const tType = clip.transitionIn;
    if (tType === 'crossfade') {
      drawClipLayer(ctx, prevClip, width, height, prevClip.trimEndSec - 0.1, videoElements, imageElements);
      ctx.save();
      ctx.globalAlpha = transitionProgress;
      drawClipLayer(ctx, clip, width, height, sourceTimeSec, videoElements, imageElements);
      ctx.restore();
    } else if (tType === 'wipe-left') {
      drawClipLayer(ctx, prevClip, width, height, prevClip.trimEndSec - 0.1, videoElements, imageElements);
      ctx.save();
      ctx.beginPath();
      ctx.rect(width * (1 - transitionProgress), 0, width * transitionProgress, height);
      ctx.clip();
      drawClipLayer(ctx, clip, width, height, sourceTimeSec, videoElements, imageElements);
      ctx.restore();
    } else if (tType === 'zoom-in') {
      const zoom = 1.32 - 0.32 * transitionProgress;
      drawClipLayer(ctx, clip, width, height, sourceTimeSec, videoElements, imageElements, zoom);
    } else if (tType === 'flash') {
      drawClipLayer(ctx, clip, width, height, sourceTimeSec, videoElements, imageElements);
      const flashAlpha = Math.max(0, 1 - transitionProgress * 1.45);
      if (flashAlpha > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flashAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
    }
  } else {
    drawClipLayer(ctx, clip, width, height, sourceTimeSec, videoElements, imageElements);
  }

  // Track T2: Overlays & Stickers
  const activeOverlays = getActiveOverlaysAtTime(project.overlays, timeSec);
  for (const ov of activeOverlays) {
    ctx.save();
    const ox = (ov.xPercent / 100) * width;
    const oy = (ov.yPercent / 100) * height;
    const baseSize = ov.kind === 'sticker' ? 54 : 34;
    const sz = Math.round(baseSize * ov.scale * (Math.min(width, height) / 720));
    ctx.font = `800 ${sz}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (ov.kind === 'text') {
      ctx.lineWidth = Math.max(3, sz * 0.14);
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(ov.content, ox, oy);
      ctx.fillStyle = ov.color || '#FFFFFF';
      ctx.fillText(ov.content, ox, oy);
    } else if (ov.content === 'LIVE' || ov.content === 'SUBSCRIBE') {
      const w = ctx.measureText(ov.content).width + 28;
      ctx.fillStyle = ov.content === 'LIVE' ? '#DC2626' : '#0284C7';
      ctx.beginPath();
      ctx.roundRect(ox - w / 2, oy - sz * 0.65, w, sz * 1.3, 10);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(sz * 0.65)}px system-ui, sans-serif`;
      ctx.fillText(ov.content, ox, oy);
    } else {
      ctx.fillText(ov.content, ox, oy);
    }
    ctx.restore();
  }

  // Track T1: Closed Captions (CC)
  const activeCaptions = getActiveCaptionsAtTime(project.captions, timeSec);
  for (const cap of activeCaptions) {
    drawCaption(ctx, cap, width, height, timeSec);
  }
}
