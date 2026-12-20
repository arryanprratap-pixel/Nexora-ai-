import { resolveTimelineFrame } from './nexoraLogic';
import type {
  VideoAnimationIntensity,
  VideoAspectRatio,
  VideoCameraOverride,
  VideoFilmGrade,
  VideoFormatType,
  VideoScene,
  VideoStoryboard,
  VideoVisualStyle,
} from '../types/nexora';

export interface CinemaRenderOptions {
  cameraOverride: VideoCameraOverride;
  animationIntensity: VideoAnimationIntensity;
  visualStyle: VideoVisualStyle;
  aspectRatio: VideoAspectRatio;
  filmGrade: VideoFilmGrade;
  cinemaBars: boolean;
  isSpeaking: boolean;
  showSubtitles?: boolean;
}

export interface AutoGlbAssetPayload {
  slot: 'hero' | 'enemy' | 'vehicle' | 'prop';
  role?: string;
  name?: string;
  buffer: ArrayBuffer;
}

export interface VideoEngineController {
  resize: () => void;
  prepareExportSize?: (width: number, height: number) => void;
  restoreExportSize?: () => void;
  setRenderOptions?: (opts: Partial<CinemaRenderOptions>) => void;
  setCustomGlbProp?: (buffer: ArrayBuffer | null, label?: string) => void;
  setAutoGlbAssets?: (assets: AutoGlbAssetPayload[]) => void;
  syncTimeline: (storyboard: VideoStoryboard, currentTime: number, playing: boolean) => void;
  captureCompositeFrame: (
    exportCtx: CanvasRenderingContext2D,
    width: number,
    height: number,
    storyboard: VideoStoryboard,
    timeSeconds: number
  ) => void;
  dispose: () => void;
}

type Mode2D = Exclude<VideoFormatType, 'auto' | '3d_animation'>;

interface CachedSceneImage {
  url: string;
  img: HTMLImageElement;
  loaded: boolean;
  failed: boolean;
}

function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCosine(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
}

export class Motion2DEngine implements VideoEngineController {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private mode: Mode2D;
  private storyboard: VideoStoryboard | null = null;
  private currentTime = 0;
  private isPlaying = false;
  private frameId = 0;
  private lastClockMs = 0;
  private disposed = false;
  private onTimeAdvance?: (nextTime: number, finished: boolean) => void;
  private imageCache = new Map<string, CachedSceneImage>();
  private filmGrainPattern: CanvasPattern | null = null;
  private renderOptions: CinemaRenderOptions = {
    cameraOverride: 'auto',
    animationIntensity: 'dynamic',
    visualStyle: 'Auto (AI Decides)',
    aspectRatio: '16:9',
    filmGrade: 'auto',
    cinemaBars: false,
    isSpeaking: false,
    showSubtitles: true,
  };

  constructor(
    container: HTMLElement,
    mode: Mode2D,
    onTimeAdvance?: (nextTime: number, finished: boolean) => void
  ) {
    this.container = container;
    this.mode = mode;
    this.onTimeAdvance = onTimeAdvance;

    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.canvas.style.borderRadius = '0.75rem';
    this.canvas.setAttribute('data-testid', 'video-studio-canvas');

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable.');
    this.ctx = ctx;

    this.container.innerHTML = '';
    this.container.appendChild(this.canvas);
    this.resize();
  }

  public setRenderOptions(opts: Partial<CinemaRenderOptions>) {
    this.renderOptions = { ...this.renderOptions, ...opts };
    if (!this.isPlaying && this.storyboard && !this.disposed) {
      this.renderAt(this.storyboard, this.currentTime);
    }
  }

  public setMode(mode: Mode2D) {
    if (this.mode === mode) return;
    this.mode = mode;
    if (!this.isPlaying && this.storyboard) {
      this.renderAt(this.storyboard, this.currentTime);
    }
  }

  public resize() {
    if (this.disposed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, this.container.clientWidth || 960);
    const h = Math.max(180, this.container.clientHeight || 540);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    if (this.storyboard && !this.isPlaying) {
      this.renderAt(this.storyboard, this.currentTime);
    }
  }

  public syncTimeline(storyboard: VideoStoryboard, currentTime: number, playing: boolean) {
    if (this.disposed) return;
    this.preloadStoryboardImages(storyboard);

    const wasPlaying = this.isPlaying;
    const storyboardChanged = this.storyboard?.id !== storyboard.id;
    const jumped = Math.abs(currentTime - this.currentTime) >= 0.35;

    this.storyboard = storyboard;
    this.isPlaying = playing;

    if (!playing || !wasPlaying || storyboardChanged || jumped) {
      this.currentTime = currentTime;
      this.renderAt(storyboard, currentTime);
    }

    if (playing && !wasPlaying) {
      cancelAnimationFrame(this.frameId);
      this.lastClockMs = performance.now();
      this.frameId = requestAnimationFrame(this.tick);
    } else if (!playing && wasPlaying) {
      cancelAnimationFrame(this.frameId);
    }
  }

  public captureCompositeFrame(
    exportCtx: CanvasRenderingContext2D,
    width: number,
    height: number,
    storyboard: VideoStoryboard,
    timeSeconds: number
  ) {
    this.preloadStoryboardImages(storyboard);
    this.drawSceneToContext(exportCtx, width, height, storyboard, timeSeconds, true);
  }

  private preloadStoryboardImages(storyboard: VideoStoryboard) {
    for (const scene of storyboard.scenes || []) {
      const url = scene.imageUrl?.trim();
      if (!url) continue;
      const existing = this.imageCache.get(url);
      if (existing) continue;

      const img = new Image();
      if (!/^data:/i.test(url)) {
        img.crossOrigin = 'anonymous';
      }
      const entry: CachedSceneImage = { url, img, loaded: false, failed: false };
      this.imageCache.set(url, entry);
      img.onload = () => {
        entry.loaded = true;
        entry.failed = false;
        if (!this.disposed && !this.isPlaying && this.storyboard) {
          this.renderAt(this.storyboard, this.currentTime);
        }
      };
      img.onerror = () => {
        entry.failed = true;
      };
      img.src = url;
    }
  }

  private getLoadedSceneImage(scene: VideoScene | undefined): HTMLImageElement | null {
    const url = scene?.imageUrl?.trim();
    if (!url) return null;
    const entry = this.imageCache.get(url);
    if (entry && entry.loaded && !entry.failed && entry.img.naturalWidth > 0) {
      return entry.img;
    }
    return null;
  }

  private tick = (now: number) => {
    if (this.disposed || !this.isPlaying || !this.storyboard) return;
    const dt = Math.min(0.1, Math.max(0.005, (now - this.lastClockMs) / 1000));
    this.lastClockMs = now;

    let nextTime = this.currentTime + dt;
    let finished = false;
    if (nextTime >= this.storyboard.totalDurationSeconds) {
      nextTime = this.storyboard.totalDurationSeconds;
      this.isPlaying = false;
      finished = true;
    }
    this.currentTime = nextTime;
    this.renderAt(this.storyboard, nextTime);
    this.onTimeAdvance?.(nextTime, finished);

    if (!finished && this.isPlaying) {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private renderAt(storyboard: VideoStoryboard, timeSeconds: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;
    this.ctx.save();
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawSceneToContext(this.ctx, w, h, storyboard, timeSeconds, false);
    this.ctx.restore();
  }

  private drawCoverImageWithKenBurns(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    w: number,
    h: number,
    scene: VideoScene,
    sceneIndex: number,
    sceneProgress: number,
    alpha = 1
  ) {
    const natW = Math.max(1, img.naturalWidth);
    const natH = Math.max(1, img.naturalHeight);
    const coverScale = Math.max(w / natW, h / natH);
    const baseW = natW * coverScale;
    const baseH = natH * coverScale;

    const motionPool: Array<VideoScene['cameraMotion']> = [
      'zoom-in',
      'pan-right',
      'zoom-out',
      'pan-left',
      'orbit',
    ];
    const motion =
      this.renderOptions.cameraOverride === 'dolly-in'
        ? 'zoom-in'
        : this.renderOptions.cameraOverride === 'tracking'
          ? 'pan-right'
          : scene.cameraMotion || motionPool[sceneIndex % motionPool.length];

    const intensityBoost =
      this.renderOptions.animationIntensity === 'subtle'
        ? 0.6
        : this.renderOptions.animationIntensity === 'cinematic'
          ? 1.25
          : 1.0;

    // Smooth cinematic cubic-bezier ease + gentle organic handheld micro-shake
    const t = easeInOutCosine(sceneProgress);
    const cubicT = t * t * (3 - 2 * t);
    let zoom = 1.08;
    let panX = 0;
    let panY = 0;
    let microAngle = 0;

    if (motion === 'zoom-in') {
      zoom = 1.03 + 0.145 * intensityBoost * cubicT;
      panY = -0.018 * h * cubicT;
    } else if (motion === 'zoom-out') {
      zoom = 1.03 + 0.145 * intensityBoost * (1 - cubicT);
      panY = 0.014 * h * (1 - cubicT);
    } else if (motion === 'pan-left') {
      zoom = 1.13;
      panX = (0.05 - 0.1 * cubicT) * w * intensityBoost;
    } else if (motion === 'pan-right') {
      zoom = 1.13;
      panX = (-0.05 + 0.1 * cubicT) * w * intensityBoost;
    } else {
      zoom = 1.11 + 0.06 * Math.sin(cubicT * Math.PI);
      panX = Math.sin(cubicT * Math.PI * 1.2) * w * 0.032 * intensityBoost;
      panY = Math.cos(cubicT * Math.PI) * h * 0.022 * intensityBoost;
    }

    // Subtle handheld lens drift (feels like a real gimbal camera rather than a rigid slide)
    const phase = sceneIndex * 3.17 + sceneProgress * 6.283185;
    panX += Math.sin(phase * 1.3) * w * 0.0028 * intensityBoost;
    panY += Math.cos(phase * 1.7) * h * 0.0026 * intensityBoost;
    microAngle = Math.sin(phase * 0.9) * 0.0032 * intensityBoost;

    const drawW = baseW * zoom;
    const drawH = baseH * zoom;
    const maxOffsetX = Math.max(0, (drawW - w) * 0.45);
    const maxOffsetY = Math.max(0, (drawH - h) * 0.45);
    const clampedPanX = Math.max(-maxOffsetX, Math.min(maxOffsetX, panX));
    const clampedPanY = Math.max(-maxOffsetY, Math.min(maxOffsetY, panY));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(w / 2 + clampedPanX, h / 2 + clampedPanY);
    ctx.rotate(microAngle);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

    // Subtle 2.5D depth parallax highlight sheen across foreground plane
    const sheenShift = (cubicT - 0.5) * w * 0.7;
    const lightLeak = ctx.createRadialGradient(
      sheenShift,
      -h * 0.22,
      w * 0.04,
      sheenShift,
      -h * 0.1,
      w * 0.58
    );
    lightLeak.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
    lightLeak.addColorStop(0.5, 'rgba(56, 189, 248, 0.03)');
    lightLeak.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lightLeak;
    ctx.fillRect(-w * 0.75, -h * 0.75, w * 1.5, h * 1.5);
    ctx.restore();
  }

  private drawAtmosphericBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: VideoScene,
    sceneIndex: number,
    sceneProgress: number,
    storyboard: VideoStoryboard
  ) {
    // Sleek dark cinema studio canvas first
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#050812');
    baseGrad.addColorStop(0.55, '#0B1222');
    baseGrad.addColorStop(1, '#111827');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    const prevScene = sceneIndex > 0 ? storyboard.scenes[sceneIndex - 1] : undefined;
    const prevImg = this.getLoadedSceneImage(prevScene);
    const currImg = this.getLoadedSceneImage(scene);
    const fadeWindow = 0.2;

    if (currImg) {
      if (prevImg && sceneProgress < fadeWindow) {
        const blend = easeOutCubic(sceneProgress / fadeWindow);
        this.drawCoverImageWithKenBurns(ctx, prevImg, w, h, prevScene!, sceneIndex - 1, 1, 1);
        this.drawCoverImageWithKenBurns(ctx, currImg, w, h, scene, sceneIndex, sceneProgress, blend);
      } else {
        this.drawCoverImageWithKenBurns(ctx, currImg, w, h, scene, sceneIndex, sceneProgress, 1);
      }
      return true;
    }

    // Reuse any already-loaded sibling scene photo so playback never stalls on an empty frame
    const fallbackScene = storyboard.scenes.find((s) => Boolean(this.getLoadedSceneImage(s)));
    const fallbackImg = this.getLoadedSceneImage(fallbackScene);
    if (fallbackImg) {
      this.drawCoverImageWithKenBurns(ctx, fallbackImg, w, h, scene, sceneIndex, sceneProgress, 0.92);
      return true;
    }

    // Sleek cinema studio stage & volumetric floor reflection fallback when offline / loading
    const accent = scene.background?.accentColor || '#38BDF8';
    ctx.save();
    const horizonY = h * 0.66;
    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    floorGrad.addColorStop(0, '#070C1A');
    floorGrad.addColorStop(1, '#03050B');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Perspective studio floor lines converging to vanishing point
    ctx.strokeStyle = `${accent}24`;
    ctx.lineWidth = 1;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * (w * 0.045), horizonY);
      ctx.lineTo(w * 0.5 + i * (w * 0.24), h);
      ctx.stroke();
    }
    for (let r = 1; r <= 4; r++) {
      const ry = horizonY + Math.pow(r / 4, 1.55) * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(w, ry);
      ctx.stroke();
    }

    // Twin overhead volumetric spotlight cones + floor pool highlight
    const beamLeft = ctx.createLinearGradient(w * 0.18, 0, w * 0.56, horizonY + 35);
    beamLeft.addColorStop(0, `${accent}36`);
    beamLeft.addColorStop(0.7, `${accent}12`);
    beamLeft.addColorStop(1, 'rgba(5, 8, 18, 0)');
    ctx.fillStyle = beamLeft;
    ctx.beginPath();
    ctx.moveTo(w * 0.16, 0);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(w * 0.68, horizonY + 36);
    ctx.lineTo(w * 0.24, horizonY + 36);
    ctx.closePath();
    ctx.fill();

    const poolGlow = ctx.createRadialGradient(w * 0.5, horizonY + 24, 6, w * 0.5, horizonY + 24, w * 0.36);
    poolGlow.addColorStop(0, `${accent}38`);
    poolGlow.addColorStop(1, 'rgba(5, 8, 18, 0)');
    ctx.fillStyle = poolGlow;
    ctx.fillRect(0, horizonY - 20, w, h - horizonY + 20);
    ctx.restore();
    return false;
  }

  private getOrCreateFilmGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.filmGrainPattern) return this.filmGrainPattern;
    if (typeof document === 'undefined') return null;
    const tile = document.createElement('canvas');
    tile.width = 96;
    tile.height = 96;
    const gctx = tile.getContext('2d');
    if (!gctx) return null;
    const imgData = gctx.createImageData(96, 96);
    const data = imgData.data;
    let seed = 1337;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 18;
    }
    gctx.putImageData(imgData, 0, 0);
    this.filmGrainPattern = ctx.createPattern(tile, 'repeat');
    return this.filmGrainPattern;
  }

  private drawAtmosphericParticles(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: VideoScene,
    timeSeconds: number
  ) {
    if (this.mode === 'presentation_slideshow') return;
    const accent = scene.background?.accentColor || '#38BDF8';
    const isNight = scene.mood === 'night_neon' || scene.biome === 'cyber_arena' || scene.biome === 'space';
    const isWarm = scene.mood === 'golden_hour' || scene.biome === 'desert';
    const particleColor = isWarm ? 'rgba(253, 186, 116, 0.55)' : isNight ? 'rgba(103, 232, 249, 0.5)' : 'rgba(248, 250, 252, 0.42)';

    ctx.save();
    // Subtle kinetic bokeh & ember dust depth
    const count = 16;
    for (let i = 0; i < count; i++) {
      const seedA = ((i * 73 + 19) % 100) / 100;
      const seedB = ((i * 41 + 7) % 100) / 100;
      const speed = 0.04 + (i % 4) * 0.018;
      const px = ((seedA + timeSeconds * speed * (i % 2 === 0 ? 1 : -0.6)) % 1.14 + 1.14) % 1.14 - 0.07;
      const py = ((seedB - timeSeconds * (0.025 + (i % 3) * 0.015)) % 1.14 + 1.14) % 1.14 - 0.07;
      const x = px * w;
      const y = py * h;
      const radius = 1.4 + (i % 5) * 1.4;
      const alpha = 0.16 + 0.14 * Math.sin(timeSeconds * 1.9 + i);

      ctx.globalAlpha = Math.max(0.05, alpha);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.2);
      glow.addColorStop(0, particleColor);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle anamorphic optical streak accent
    const flareY = h * (0.24 + 0.04 * Math.sin(timeSeconds * 0.65));
    const flareGrad = ctx.createLinearGradient(0, flareY, w, flareY);
    flareGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    flareGrad.addColorStop(0.5, `${accent}18`);
    flareGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = flareGrad;
    ctx.fillRect(0, flareY - 1.5, w, 3);
    ctx.restore();
  }

  private drawSceneToContext(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    storyboard: VideoStoryboard,
    timeSeconds: number,
    burnOverlays: boolean
  ) {
    const frame = resolveTimelineFrame(storyboard, timeSeconds);
    if (!frame) return;
    const { scene, sceneIndex, sceneProgress } = frame;
    const totalScenes = storyboard.scenes.length;

    const hasImage = this.drawAtmosphericBackdrop(
      ctx,
      w,
      h,
      scene,
      sceneIndex,
      sceneProgress,
      storyboard
    );

    this.drawAtmosphericParticles(ctx, w, h, scene, timeSeconds);

    if (this.mode === 'presentation_slideshow') {
      this.drawPresentationSlideshow(
        ctx,
        w,
        h,
        scene,
        sceneIndex,
        totalScenes,
        sceneProgress,
        timeSeconds,
        storyboard,
        hasImage
      );
    } else if (this.mode === 'shorts') {
      this.drawVerticalShorts(
        ctx,
        w,
        h,
        scene,
        sceneIndex,
        totalScenes,
        sceneProgress,
        storyboard,
        hasImage
      );
    } else {
      this.drawMotionCinemaOverlay(
        ctx,
        w,
        h,
        scene,
        sceneIndex,
        totalScenes,
        sceneProgress,
        hasImage
      );
    }

    // Film grade optical polish, subtle sensor grain & vignette
    const grade = this.renderOptions.filmGrade;
    if (grade !== 'clean' && this.mode !== 'presentation_slideshow') {
      ctx.save();
      if (grade === 'noir') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.fillRect(0, 0, w, h);
      } else if (grade === 'kodak_gold') {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
        ctx.fillRect(0, 0, w, h);
      } else if (grade === 'neon_cyber') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
        ctx.fillRect(0, 0, w, h);
      }
      const grain = this.getOrCreateFilmGrainPattern(ctx);
      if (grain) {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.78);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(3, 6, 14, 0.38)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (
      (this.renderOptions.cinemaBars || storyboard.cinemaBars) &&
      this.mode !== 'presentation_slideshow' &&
      this.mode !== 'shorts'
    ) {
      const barH = Math.max(18, Math.round(h * 0.08));
      ctx.fillStyle = '#04060A';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
    }

    if (
      burnOverlays &&
      this.mode !== 'shorts' &&
      this.renderOptions.showSubtitles !== false
    ) {
      ctx.save();
      const subText = (scene.subtitle || scene.narration || '').trim();
      if (subText) {
        const fontSize = Math.max(13, Math.min(24, Math.round(w * 0.019)));
        ctx.font = `600 ${fontSize}px "DM Sans", sans-serif`;
        ctx.textAlign = 'center';
        const maxLineWidth = w * 0.82;
        const words = subText.split(/\s+/);
        const lines: string[] = [];
        let current = '';
        for (const word of words) {
          const next = current ? `${current} ${word}` : word;
          if (ctx.measureText(next).width > maxLineWidth && current) {
            lines.push(current);
            current = word;
          } else {
            current = next;
          }
        }
        if (current) lines.push(current);
        const clippedLines = lines.slice(0, 2);
        const lineH = Math.round(fontSize * 1.35);
        const yBottom =
          this.mode === 'presentation_slideshow'
            ? h - 22
            : this.renderOptions.cinemaBars || storyboard.cinemaBars
              ? h - Math.max(30, Math.round(h * 0.115))
              : h - 28;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 2;
        ctx.fillStyle = '#F8FAFC';
        clippedLines.forEach((line, idx) => {
          const y = yBottom - (clippedLines.length - 1 - idx) * lineH;
          ctx.fillText(line, w / 2, y);
        });
      }
      ctx.restore();
    }
  }

  private drawMotionCinemaOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: VideoScene,
    _sceneIndex: number,
    _totalScenes: number,
    _sceneProgress: number,
    hasImage: boolean
  ) {
    // 100% clean cinema frame — zero debug boxes or "Camera/Audio cue" cards!
    // Only apply a subtle bottom scrim when movie subtitles are enabled for legibility.
    if (this.renderOptions.showSubtitles !== false) {
      const scrimBottom = ctx.createLinearGradient(0, h * 0.72, 0, h);
      scrimBottom.addColorStop(0, 'rgba(4, 7, 15, 0)');
      scrimBottom.addColorStop(1, 'rgba(4, 7, 15, 0.62)');
      ctx.fillStyle = scrimBottom;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    }

    if (!hasImage) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.86)';
      ctx.font = `600 ${Math.max(16, Math.round(w * 0.022))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(scene.title, w / 2, h * 0.5);
      ctx.restore();
    }
  }

  private drawPresentationSlideshow(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: VideoScene,
    sceneIndex: number,
    totalScenes: number,
    sceneProgress: number,
    elapsed: number,
    storyboard: VideoStoryboard,
    hasImage: boolean
  ) {
    const padX = Math.max(20, Math.round(w * 0.045));
    const padTop = Math.max(20, Math.round(h * 0.055));
    const isPortrait = h > w * 1.05;
    const accent = scene.background?.accentColor || '#38BDF8';
    const enter = easeOutCubic(Math.min(1, sceneProgress / 0.16));

    // Left-to-right gradient scrim so slide text stays crystal crisp over high-detail Imagen photography
    const scrim = isPortrait
      ? ctx.createLinearGradient(0, 0, 0, h)
      : ctx.createLinearGradient(0, 0, w, 0);
    if (isPortrait) {
      scrim.addColorStop(0, 'rgba(6, 10, 22, 0.88)');
      scrim.addColorStop(0.55, 'rgba(6, 10, 22, 0.72)');
      scrim.addColorStop(1, 'rgba(6, 10, 22, 0.86)');
    } else {
      scrim.addColorStop(0, 'rgba(6, 10, 22, 0.90)');
      scrim.addColorStop(0.52, 'rgba(6, 10, 22, 0.72)');
      scrim.addColorStop(1, hasImage ? 'rgba(6, 10, 22, 0.20)' : 'rgba(6, 10, 22, 0.65)');
    }
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    // Outer subtle bezel
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // 1. Top Deck Header Bar
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.2;
    const pillW = Math.min(132, w * 0.3);
    ctx.beginPath();
    ctx.roundRect(padX, padTop, pillW, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `SLIDE ${String(sceneIndex + 1).padStart(2, '0')} / ${String(Math.max(1, totalScenes)).padStart(2, '0')}`,
      padX + pillW / 2,
      padTop + 15.5
    );

    const dotStep = 14;
    const dotsTotal = Math.max(1, totalScenes);
    const dotsStartX = w - padX - (dotsTotal - 1) * dotStep;

    if (w >= 520) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 12px "DM Sans", sans-serif';
      const maxDeckW = Math.max(60, dotsStartX - (padX + pillW + 28));
      let deckLabel = storyboard.title;
      while (deckLabel.length > 8 && ctx.measureText(deckLabel).width > maxDeckW) {
        deckLabel = `${deckLabel.slice(0, -4).trimEnd()}...`;
      }
      ctx.fillText(deckLabel, padX + pillW + 14, padTop + 16);
    }

    for (let i = 0; i < dotsTotal; i++) {
      const dx = dotsStartX + i * dotStep;
      const dy = padTop + 12;
      ctx.fillStyle =
        i === sceneIndex
          ? accent
          : i < sceneIndex
            ? 'rgba(56, 189, 248, 0.45)'
            : 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.arc(dx, dy, i === sceneIndex ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Slide Title + Accent Divider Bar
    const slideShiftX = (1 - enter) * 24;
    const titleY = padTop + 54;
    const titleSize = isPortrait
      ? Math.max(18, Math.round(w * 0.05))
      : Math.max(20, Math.round(w * 0.028));

    ctx.save();
    ctx.globalAlpha = Math.max(0.25, enter);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    const maxTitleW = (isPortrait ? w : w * 0.62) - padX * 2;
    let slideHeading = scene.title;
    while (slideHeading.length > 10 && ctx.measureText(slideHeading).width > maxTitleW) {
      slideHeading = `${slideHeading.slice(0, -4).trimEnd()}...`;
    }
    ctx.fillText(slideHeading, padX + slideShiftX, titleY);

    const barGrad = ctx.createLinearGradient(padX, 0, padX + 140, 0);
    barGrad.addColorStop(0, accent);
    barGrad.addColorStop(1, '#818CF8');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(padX + slideShiftX, titleY + 11, Math.min(w * 0.25, 140) * enter, 4, 2);
    ctx.fill();
    ctx.restore();

    // 3. Left Glass Keynote Bullet Cards (Right side keeps Imagen visual framed!)
    const contentTop = titleY + 30;
    const contentBottomPad = isPortrait ? 28 : 48;
    const availH = Math.max(140, h - contentTop - contentBottomPad);
    const leftX = padX;
    const leftW = isPortrait ? w - padX * 2 : Math.round((w - padX * 2) * 0.54);

    const rawPoints =
      scene.keyPoints && scene.keyPoints.length > 0
        ? scene.keyPoints
        : [scene.narration.slice(0, 50), 'Key insight & action plan', 'Measured milestone progress'];
    const bullets = rawPoints.slice(0, 3);
    const activeBullet = Math.min(bullets.length - 1, Math.floor(sceneProgress * bullets.length));
    const cardGap = isPortrait ? 8 : 12;
    const cardH = Math.min(isPortrait ? 50 : 64, Math.max(38, Math.floor((availH - cardGap * 2) / 3)));

    bullets.forEach((point, idx) => {
      const reveal = Math.max(
        idx === 0 ? 0.68 : 0.48,
        easeOutCubic((sceneProgress + 0.14 - idx * 0.14) / 0.28)
      );
      const isFocused = idx === activeBullet;
      const cy = contentTop + idx * (cardH + cardGap);
      const cx = leftX + (1 - reveal) * 16;

      ctx.save();
      ctx.globalAlpha = reveal;
      ctx.fillStyle = isFocused ? 'rgba(15, 23, 42, 0.86)' : 'rgba(9, 13, 24, 0.72)';
      ctx.strokeStyle = isFocused ? accent : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = isFocused ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(cx, cy, leftW, cardH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFocused ? accent : 'rgba(56, 189, 248, 0.2)';
      ctx.beginPath();
      ctx.arc(cx + 24, cy + cardH / 2, isPortrait ? 11 : 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isFocused ? '#061124' : '#38BDF8';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`0${idx + 1}`, cx + 24, cy + cardH / 2 + 4);

      ctx.textAlign = 'left';
      ctx.fillStyle = isFocused ? '#FFFFFF' : '#E2E8F0';
      ctx.font = `${isFocused ? 600 : 500} ${isPortrait ? 12 : Math.max(12, Math.round(w * 0.0138))}px "DM Sans", sans-serif`;
      const maxBulletW = Math.max(80, leftW - 60);
      let label = point;
      while (label.length > 8 && ctx.measureText(label).width > maxBulletW) {
        label = `${label.slice(0, -4).trimEnd()}...`;
      }
      ctx.fillText(label, cx + 46, cy + cardH / 2 + 4.5);
      ctx.restore();
    });

    // Subtle speaking equalizer badge in bottom-right corner
    if (this.renderOptions.isSpeaking || this.isPlaying) {
      ctx.save();
      for (let eq = 0; eq < 4; eq++) {
        const eh = 6 + Math.abs(Math.sin(elapsed * 8 + eq * 1.1)) * 12;
        ctx.fillStyle = accent;
        ctx.fillRect(w - padX - 24 + eq * 5, h - 32 - eh / 2, 3, eh);
      }
      ctx.restore();
    }
  }

  private drawVerticalShorts(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: VideoScene,
    sceneIndex: number,
    totalScenes: number,
    sceneProgress: number,
    storyboard: VideoStoryboard,
    hasImage = true
  ) {
    // Clean top & bottom scrims over photorealistic 9:16 scene image
    const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.24);
    topScrim.addColorStop(0, 'rgba(4, 6, 14, 0.72)');
    topScrim.addColorStop(1, 'rgba(4, 6, 14, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, w, h * 0.24);

    const botScrim = ctx.createLinearGradient(0, h * 0.62, 0, h);
    botScrim.addColorStop(0, 'rgba(4, 6, 14, 0)');
    botScrim.addColorStop(1, 'rgba(4, 6, 14, 0.84)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    // 1. Top Segmented Reels / Stories Progress Bar
    const padX = Math.max(14, Math.round(w * 0.04));
    const barTop = 14;
    const segCount = Math.max(1, totalScenes);
    const gap = 5;
    const segW = (w - padX * 2 - gap * (segCount - 1)) / segCount;

    for (let i = 0; i < segCount; i++) {
      const sx = padX + i * (segW + gap);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.roundRect(sx, barTop, segW, 4, 2);
      ctx.fill();

      const fillRatio = i < sceneIndex ? 1 : i === sceneIndex ? sceneProgress : 0;
      if (fillRatio > 0) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(sx, barTop, Math.max(4, segW * fillRatio), 4, 2);
        ctx.fill();
      }
    }

    // 2. Top Hook Callout Badge
    const hookText = (scene.keyPoints?.[0] || scene.title || storyboard.title).slice(0, 32);
    ctx.save();
    ctx.font = `800 ${Math.max(11, Math.round(w * 0.032))}px "Plus Jakarta Sans", sans-serif`;
    const hookMaxTextW = Math.max(80, w - padX * 2 - 28);
    const hookW = Math.min(w - padX * 2, ctx.measureText(hookText.toUpperCase()).width + 32);
    const hookX = (w - hookW) / 2;
    const hookY = 30;
    const pillGrad = ctx.createLinearGradient(hookX, hookY, hookX + hookW, hookY);
    pillGrad.addColorStop(0, '#EC4899');
    pillGrad.addColorStop(1, '#06B6D4');
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.strokeStyle = pillGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(hookX, hookY, hookW, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(hookText.toUpperCase(), w / 2, hookY + 19.5, hookMaxTextW);
    ctx.restore();

    if (!hasImage) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `800 ${Math.max(18, Math.round(w * 0.068))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(scene.title.slice(0, 28), w / 2, h * 0.48, w - padX * 2);
      ctx.restore();
    }

    // 3. Lower-Third Kinetic Word-Highlighted Captions (viral short-form style)
    const rawCaption = (scene.subtitle || scene.narration || scene.title).trim();
    const words = rawCaption.split(/\s+/).filter(Boolean);
    if (words.length > 0) {
      const chunkSize = 3;
      const chunks: string[][] = [];
      for (let i = 0; i < words.length; i += chunkSize) {
        chunks.push(words.slice(i, i + chunkSize));
      }
      const chunkIdx = Math.min(chunks.length - 1, Math.floor(sceneProgress * chunks.length));
      const activeChunk = chunks[chunkIdx];
      const chunkSpan = 1 / Math.max(1, chunks.length);
      const localProgress = Math.max(0, Math.min(1, (sceneProgress - chunkIdx * chunkSpan) / chunkSpan));
      const activeWordIdx = Math.min(activeChunk.length - 1, Math.floor(localProgress * activeChunk.length));

      let capFontSize = Math.max(15, Math.min(34, Math.round(w * 0.056)));
      const maxBoxW = Math.max(120, w - padX * 2 - 24);
      const spacedWords = activeChunk.map((word) => word.toUpperCase());

      ctx.save();
      ctx.font = `900 ${capFontSize}px "Plus Jakarta Sans", sans-serif`;
      let widths = spacedWords.map((wd, i) =>
        ctx.measureText(i < spacedWords.length - 1 ? `${wd} ` : wd).width
      );
      let totalLineW = widths.reduce((sum, item) => sum + item, 0);
      if (totalLineW > maxBoxW) {
        const scale = Math.max(0.55, maxBoxW / totalLineW);
        capFontSize = Math.max(12, Math.floor(capFontSize * scale));
        ctx.font = `900 ${capFontSize}px "Plus Jakarta Sans", sans-serif`;
        widths = spacedWords.map((wd, i) =>
          ctx.measureText(i < spacedWords.length - 1 ? `${wd} ` : wd).width
        );
        totalLineW = widths.reduce((sum, item) => sum + item, 0);
      }

      let cursorX = Math.max(padX + 12, (w - totalLineW) / 2);
      const captionY = h * 0.84;
      const bgW = Math.min(w - padX * 2, totalLineW + 28);
      const bgX = Math.max(padX, (w - bgW) / 2);

      ctx.fillStyle = 'rgba(4, 6, 14, 0.68)';
      ctx.beginPath();
      ctx.roundRect(
        bgX,
        captionY - capFontSize - 6,
        bgW,
        capFontSize + 18,
        12
      );
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.lineJoin = 'round';
      spacedWords.forEach((wd, wi) => {
        const isHot = wi === activeWordIdx;
        ctx.lineWidth = Math.max(3, Math.round(capFontSize * 0.2));
        ctx.strokeStyle = '#030712';
        ctx.strokeText(wd, cursorX, captionY);
        ctx.fillStyle = isHot ? '#FACC15' : '#FFFFFF';
        ctx.fillText(wd, cursorX, captionY);
        cursorX += widths[wi];
      });
      ctx.restore();
    }
  }

  public dispose() {
    this.disposed = true;
    this.isPlaying = false;
    cancelAnimationFrame(this.frameId);
    this.imageCache.clear();
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
