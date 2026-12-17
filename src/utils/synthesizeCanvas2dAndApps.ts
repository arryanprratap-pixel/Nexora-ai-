import { assembleModularFilesToHtml } from './projectFileTree';
import type { StudioScriptFile, UniversalProjectState } from '../types/nexora';

interface Canvas2dPalette {
  bgTop: string;
  bgBottom: string;
  floorTop: string;
  floorBottom: string;
  isDark: boolean;
}

function getCanvas2dPalette(state: UniversalProjectState): Canvas2dPalette {
  const biome = state.worldBiome || 'city';
  const sub = state.subArchetype || 'shooter_2d';

  if (biome === 'space' || sub === 'space_shooter') {
    return {
      bgTop: '#030712',
      bgBottom: '#1e1b4b',
      floorTop: '#0f172a',
      floorBottom: '#020617',
      isDark: true,
    };
  }
  if (state.category === 'racing') {
    return {
      bgTop: state.themeMode === 'neon_night' || state.themeMode === 'cyber' ? '#090d1f' : '#1e3a8a',
      bgBottom: state.themeMode === 'neon_night' || state.themeMode === 'cyber' ? '#311042' : '#fb923c',
      floorTop: '#1f2937',
      floorBottom: '#111827',
      isDark: true,
    };
  }
  if (sub === 'snake' || sub === 'brick_breaker' || sub === 'pong') {
    return {
      bgTop: '#050816',
      bgBottom: '#111c3a',
      floorTop: '#0b1120',
      floorBottom: '#020617',
      isDark: true,
    };
  }
  if (biome === 'stadium' || state.category === 'sports') {
    return {
      bgTop: '#0f172a',
      bgBottom: '#1e3a5f',
      floorTop: '#15803d',
      floorBottom: '#166534',
      isDark: true,
    };
  }
  if (state.themeMode === 'sunset') {
    return {
      bgTop: '#1e3a8a',
      bgBottom: '#fb923c',
      floorTop: '#3f6212',
      floorBottom: '#365314',
      isDark: false,
    };
  }
  if (state.themeMode === 'neon_night' || state.themeMode === 'cyber' || state.themeMode === 'studio_dark') {
    return {
      bgTop: '#060a17',
      bgBottom: '#172554',
      floorTop: '#0f172a',
      floorBottom: '#020617',
      isDark: true,
    };
  }
  return {
    bgTop: '#0284c7',
    bgBottom: '#bae6fd',
    floorTop: '#22c55e',
    floorBottom: '#15803d',
    isDark: false,
  };
}

export function synthesizeCompleteCanvas2dHtml(state: UniversalProjectState): string {
  const pal = getCanvas2dPalette(state);
  const safeTitle = state.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const subArchetype = state.subArchetype || 'shooter_2d';
  const worldBiome = state.worldBiome || 'city';

  const cfgJson = JSON.stringify({
    title: state.title,
    category: state.category,
    subArchetype,
    worldBiome,
    difficulty: state.difficulty,
    primaryColor: state.primaryColor,
    accentColor: state.accentColor,
    playerSpeed: state.playerSpeed,
    enemyCount: state.enemyCount,
    hasBoostTrail: state.hasBoostTrail,
    hasCameraShake: state.hasCameraShake,
    hasComboMultiplier: state.hasComboMultiplier,
    weather: state.weather,
    isDark: pal.isDark,
    bgTop: pal.bgTop,
    bgBottom: pal.bgBottom,
    floorTop: pal.floorTop,
    floorBottom: pal.floorBottom,
  });

  const actionLabel =
    subArchetype === 'flappy'
      ? 'FLAP'
      : subArchetype === 'snake'
        ? 'BOOST'
        : subArchetype === 'brick_breaker' || subArchetype === 'pong'
          ? 'LAUNCH'
          : state.category === 'shooter'
            ? 'FIRE'
            : state.category === 'fighting'
              ? 'STRIKE'
              : state.category === 'racing'
                ? 'NITRO'
                : 'JUMP';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${safeTitle}</title>
  <!-- SUMMARY: Playable 2D Canvas ${subArchetype} game with custom vector graphics, AABB physics, audio SFX, and touch controls -->
  <style>
    * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
      background: ${pal.bgTop}; font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: #f8fafc; touch-action: none;
    }
    canvas { display: block; width: 100%; height: 100%; position: fixed; inset: 0; z-index: 0; }
    .hud {
      position: fixed;
      top: calc(12px + env(safe-area-inset-top, 0px));
      left: calc(14px + env(safe-area-inset-left, 0px));
      right: calc(14px + env(safe-area-inset-right, 0px));
      z-index: 20;
      display: none; align-items: flex-start; justify-content: space-between; gap: 10px; pointer-events: none;
    }
    body[data-state="playing"] .hud,
    body[data-state="paused"] .hud { display: flex; }
    .hud-box {
      display: flex; gap: 14px; align-items: center;
      background: rgba(9, 13, 24, 0.86); border: 1px solid rgba(255,255,255,0.16);
      border-radius: 12px; padding: 8px 13px; pointer-events: auto;
    }
    .hud-tools { display: flex; gap: 7px; pointer-events: auto; }
    .kicker { font-size: 10px; font-weight: 700; letter-spacing: .08em; color: #94a3b8; text-transform: uppercase; }
    .val { font-size: 19px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .icon-btn {
      width: 40px; height: 40px; border-radius: 10px; cursor: pointer;
      background: rgba(9, 13, 24, 0.86); border: 1px solid rgba(255,255,255,0.22);
      color: #f8fafc; display: inline-flex; align-items: center; justify-content: center; padding: 0;
      transition: transform 0.14s ease, border-color 0.15s ease;
    }
    .icon-btn:hover { border-color: ${state.primaryColor}; }
    .icon-btn:active { transform: scale(0.95); }
    .overlay {
      position: fixed; inset: 0; z-index: 30;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 24px; text-align: center;
      background: linear-gradient(180deg, rgba(6,10,20,0.48), rgba(6,10,20,0.9));
    }
    body[data-state="playing"] #start-screen,
    body[data-state="paused"] #start-screen,
    body[data-state="gameover"] #start-screen { display: none; }
    #pause-screen, #gameover-screen { display: none; }
    body[data-state="paused"] #pause-screen { display: flex; }
    body[data-state="gameover"] #gameover-screen { display: flex; }
    h1 { margin: 8px 0; font-size: clamp(1.9rem, 5vw, 3.1rem); font-weight: 800; }
    p { margin: 0 0 22px; color: #cbd5e1; max-width: 440px; font-size: 14px; line-height: 1.5; }
    .cta {
      border: 0; border-radius: 14px; padding: 14px 32px; cursor: pointer;
      background: ${state.primaryColor}; color: #fff; font-size: 15px; font-weight: 800;
      min-height: 48px;
    }
    .touch-ui { position: fixed; inset: 0; z-index: 22; pointer-events: none; display: none; }
    body[data-state="playing"] .touch-ui { display: block; }
    .thumbstick {
      position: fixed;
      left: calc(16px + env(safe-area-inset-left, 0px));
      bottom: calc(16px + env(safe-area-inset-bottom, 0px));
      width: 108px; height: 108px; border-radius: 50%;
      background: rgba(15, 23, 42, 0.58); border: 2px solid rgba(255,255,255,0.26); pointer-events: auto;
    }
    .thumb-knob {
      position: absolute; left: 50%; top: 50%; width: 42px; height: 42px; margin: -21px 0 0 -21px;
      border-radius: 50%; background: #fff;
    }
    .action-pad {
      position: fixed;
      right: calc(16px + env(safe-area-inset-right, 0px));
      bottom: calc(16px + env(safe-area-inset-bottom, 0px));
      width: 150px; height: 108px; pointer-events: none;
    }
    .action-button {
      position: absolute; right: 0; bottom: 4px; width: 68px; height: 68px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,0.34); background: ${state.primaryColor};
      color: #fff; font-weight: 800; font-size: 12px; pointer-events: auto; cursor: pointer;
    }
    .dash-button {
      position: absolute; left: 6px; bottom: 10px; width: 52px; height: 52px; border-radius: 50%;
      border: 1.5px solid rgba(255,255,255,0.28); background: rgba(15, 23, 42, 0.86);
      color: #f8fafc; font-weight: 800; font-size: 11px; pointer-events: auto; cursor: pointer;
    }
    .action-button:active, .dash-button:active { transform: scale(0.94); }
  </style>
</head>
<body data-state="title">
  <canvas id="game-canvas"></canvas>
  <div class="hud">
    <div class="hud-box">
      <div><div class="kicker">Score</div><div class="val" id="score-el">0</div></div>
      <div><div class="kicker">${subArchetype === 'snake' ? 'Length' : subArchetype === 'brick_breaker' ? 'Lives' : 'Health'}</div><div class="val" id="hp-el">100</div></div>
      <div><div class="kicker">Combo</div><div class="val" id="combo-el">1x</div></div>
    </div>
    <div class="hud-tools">
      <button type="button" class="icon-btn" id="mute-btn" aria-label="Toggle Sound" title="Toggle Sound">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
      </button>
      <button type="button" class="icon-btn" id="pause-btn" aria-label="Pause Game" title="Pause Game">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
      </button>
      <button type="button" class="icon-btn" id="rst-btn" aria-label="Restart Run" title="Restart Run">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
      </button>
    </div>
  </div>

  <div id="start-screen" class="overlay">
    <div class="kicker" style="color:${state.accentColor};">${subArchetype.replace(/_/g, ' ')} · 2D ENGINE</div>
    <h1>${safeTitle}</h1>
    <p>WASD or Arrow keys to steer, Space to ${actionLabel.toLowerCase()}, Shift to dash, P to pause, or use touch controls on mobile.</p>
    <button type="button" id="start-btn" class="cta" data-start="true">Play Game</button>
  </div>

  <div id="pause-screen" class="overlay">
    <div class="kicker" style="color:${state.accentColor};">PAUSED</div>
    <h1>Run Paused</h1>
    <p>Take a breather. Resume right where you left off or start fresh.</p>
    <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;">
      <button type="button" id="resume-btn" class="cta">Resume</button>
      <button type="button" id="pause-rst-btn" class="cta" style="background:rgba(15,23,42,0.88);border:1px solid rgba(255,255,255,0.22);">Restart</button>
    </div>
  </div>

  <div id="gameover-screen" class="overlay">
    <div class="kicker" style="color:${state.accentColor};">GAME OVER</div>
    <h1>Score: <span id="final-score">0</span></h1>
    <p>Best Score: <span id="best-score">0</span></p>
    <button type="button" id="retry-btn" class="cta">Play Again</button>
  </div>

  <div class="touch-ui">
    <div id="stick" class="thumbstick"><div id="knob" class="thumb-knob"></div></div>
    <div class="action-pad">
      <button type="button" id="dash-btn" class="dash-button" aria-label="Dash">DASH</button>
      <button type="button" id="act-btn" class="action-button" aria-label="${actionLabel}">${actionLabel}</button>
    </div>
  </div>

  <script>
    const CFG = ${cfgJson};
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let actx = null;
    let muted = false;

    function beep(freq, dur, type = 'triangle') {
      if (muted || !AudioCtx) return;
      try {
        if (!actx) actx = new AudioCtx();
        if (actx.state === 'suspended') actx.resume();
        const o = actx.createOscillator();
        const g = actx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(0.08, actx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
        o.connect(g); g.connect(actx.destination);
        o.start(); o.stop(actx.currentTime + dur);
      } catch {}
    }

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    const keys = {};
    const stick = { x: 0, y: 0, active: false };
    let snakeDir = { x: 1, y: 0 }, nextSnakeDir = { x: 1, y: 0 };

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === 'w' || k === 'arrowup') { if (snakeDir.y === 0) nextSnakeDir = { x: 0, y: -1 }; }
      if (k === 's' || k === 'arrowdown') { if (snakeDir.y === 0) nextSnakeDir = { x: 0, y: 1 }; }
      if (k === 'a' || k === 'arrowleft') { if (snakeDir.x === 0) nextSnakeDir = { x: -1, y: 0 }; }
      if (k === 'd' || k === 'arrowright') { if (snakeDir.x === 0) nextSnakeDir = { x: 1, y: 0 }; }
      if (document.body.dataset.state === 'title' && (k === 'enter' || k === ' ')) {
        e.preventDefault(); startGame();
      } else if (k === 'p' || k === 'escape') {
        togglePause();
      } else if (document.body.dataset.state === 'playing' && k === ' ') {
        e.preventDefault(); fireAction();
      } else if (document.body.dataset.state === 'playing' && (k === 'shift' || k === 'k')) {
        e.preventDefault(); triggerDash();
      }
    });
    window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

    const stickEl = document.getElementById('stick');
    const knobEl = document.getElementById('knob');
    function moveStick(cx, cy) {
      const r = stickEl.getBoundingClientRect();
      let dx = cx - (r.left + r.width / 2);
      let dy = cy - (r.top + r.height / 2);
      const max = r.width * 0.38;
      const d = Math.hypot(dx, dy);
      if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
      stick.x = dx / max; stick.y = dy / max;
      knobEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      if (Math.abs(stick.x) > Math.abs(stick.y) && Math.abs(stick.x) > 0.35) {
        const nx = stick.x > 0 ? 1 : -1;
        if (snakeDir.x === 0) nextSnakeDir = { x: nx, y: 0 };
      } else if (Math.abs(stick.y) > 0.35) {
        const ny = stick.y > 0 ? 1 : -1;
        if (snakeDir.y === 0) nextSnakeDir = { x: 0, y: ny };
      }
    }
    stickEl.addEventListener('pointerdown', (e) => { stick.active = true; moveStick(e.clientX, e.clientY); });
    window.addEventListener('pointermove', (e) => { if (stick.active) moveStick(e.clientX, e.clientY); });
    window.addEventListener('pointerup', () => {
      stick.active = false; stick.x = 0; stick.y = 0;
      knobEl.style.transform = 'translate(0,0)';
    });

    const stars = Array.from({ length: 65 }, (_, i) => ({
      x: (i * 137) % Math.max(800, window.innerWidth),
      y: (i * 89) % Math.max(500, window.innerHeight * 0.72),
      r: 1 + (i % 3) * 0.7,
      spd: 22 + (i % 4) * 16,
    }));
    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i * 220) % Math.max(900, window.innerWidth),
      y: 70 + (i % 4) * 48,
      w: 84 + (i % 3) * 32,
      spd: 18 + (i % 3) * 9,
    }));
    const skyline = Array.from({ length: 16 }, (_, i) => ({
      w: 44 + (i % 4) * 22,
      h: 55 + ((i * 37) % 95),
    }));
    let roadOffset = 0;

    const player = { x: 140, y: 200, w: 46, h: 32, vy: 0 };
    let score = 0, bestScore = 0, hp = 100, combo = 1, boost = 0, dashCd = 0, shake = 0, hitStop = 0;
    const hazards = [];
    const coins = [];
    const shots = [];
    const sparks = [];
    const popups = [];

    const CELL = 24;
    let snakeBody = [];
    let snakeFood = { x: 10, y: 10 };
    let snakeTick = 0;
    let pipes = [];
    let paddle = { x: 200, w: 120, h: 16 };
    let ball = { x: 250, y: 300, vx: 260, vy: -320, r: 9 };
    let bricks = [];

    function drawSceneBackdrop(dt) {
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, CFG.bgTop); grad.addColorStop(1, CFG.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (CFG.worldBiome === 'space' || CFG.subArchetype === 'space_shooter') {
        const px = canvas.width * 0.78, py = canvas.height * 0.28;
        const glow = ctx.createRadialGradient(px, py, 14, px, py, 110);
        glow.addColorStop(0, CFG.accentColor + '55');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(px, py, 110, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#312e81';
        ctx.beginPath(); ctx.arc(px, py, 44, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(165, 243, 252, 0.35)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(px, py, 74, 16, -0.24, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        for (const s of stars) {
          s.x -= s.spd * dt; if (s.x < 0) s.x = canvas.width;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }

      if (CFG.category === 'racing') {
        const horizonY = Math.max(96, canvas.height * 0.24);
        // Atmospheric twilight/sunrise horizon glow above track
        const skyGlow = ctx.createLinearGradient(0, 0, 0, horizonY);
        skyGlow.addColorStop(0, 'rgba(2, 6, 23, 0.2)');
        skyGlow.addColorStop(1, CFG.accentColor + '33');
        ctx.fillStyle = skyGlow;
        ctx.fillRect(0, 0, canvas.width, horizonY);

        let sx = -(roadOffset * 0.25) % 140;
        for (let i = 0; sx < canvas.width + 120; i++) {
          const b = skyline[i % skyline.length];
          const bx = sx;
          const by = horizonY - b.h;
          const bw = b.w - 6;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.fillRect(bx, by, bw, b.h);
          // Warm/cool skyscraper interior window panes
          for (let wy = by + 6; wy < horizonY - 6; wy += 9) {
            for (let wx = bx + 4; wx < bx + bw - 6; wx += 7) {
              if (((i * 13 + wy + wx) % 5) === 0) {
                ctx.fillStyle = ((wx + wy) % 2 === 0) ? 'rgba(253, 224, 71, 0.55)' : 'rgba(56, 189, 248, 0.45)';
                ctx.fillRect(wx, wy, 4, 5);
              }
            }
          }
          sx += b.w;
        }
        const roadGrad = ctx.createLinearGradient(0, horizonY, 0, canvas.height);
        roadGrad.addColorStop(0, CFG.floorTop); roadGrad.addColorStop(0.55, CFG.floorBottom); roadGrad.addColorStop(1, '#0b1120');
        ctx.fillStyle = roadGrad;
        ctx.fillRect(0, horizonY, canvas.width, canvas.height - horizonY);
        // Glossy wet asphalt horizon reflection sheen
        ctx.fillStyle = CFG.accentColor + '18';
        ctx.fillRect(0, horizonY + 8, canvas.width, 18);
        // Alternating red/white rumble kerbs along track shoulders
        roadOffset = (roadOffset + (boost > 0 ? 520 : 320) * dt) % 100;
        for (let kx = -roadOffset; kx < canvas.width + 40; kx += 40) {
          ctx.fillStyle = (Math.floor((kx + roadOffset) / 40) % 2 === 0) ? '#ef4444' : '#f8fafc';
          ctx.fillRect(kx, horizonY, 22, 8);
          ctx.fillRect(kx, canvas.height - 14, 22, 14);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        const lanes = 3;
        for (let l = 1; l < lanes; l++) {
          const ly = horizonY + ((canvas.height - horizonY) / lanes) * l;
          for (let dx = -roadOffset; dx < canvas.width; dx += 100) {
            ctx.fillRect(dx, ly - 3, 52, 6);
          }
        }
        return;
      }

      if (CFG.subArchetype === 'snake' || CFG.subArchetype === 'brick_breaker' || CFG.subArchetype === 'pong') {
        const spot = ctx.createRadialGradient(canvas.width * 0.5, canvas.height * 0.45, 20, canvas.width * 0.5, canvas.height * 0.45, canvas.width * 0.65);
        spot.addColorStop(0, CFG.primaryColor + '2b');
        spot.addColorStop(1, 'rgba(2, 6, 23, 0)');
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (let x = 0; x < canvas.width; x += 48) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += 48) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
        }
        return;
      }

      if (CFG.worldBiome === 'stadium' || CFG.category === 'sports') {
        const pitchY = canvas.height * 0.28;
        ctx.fillStyle = CFG.floorTop;
        ctx.fillRect(0, pitchY, canvas.width, canvas.height - pitchY);
        ctx.fillStyle = CFG.floorBottom;
        for (let x = 0; x < canvas.width; x += 90) {
          ctx.fillRect(x, pitchY, 45, canvas.height - pitchY);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(24, pitchY + 14, canvas.width - 48, canvas.height - pitchY - 28);
        return;
      }

      // Daylight / Sunset outdoor sky with drifting clouds & rolling hills
      if (CFG.isDark) {
        ctx.fillStyle = 'rgba(255,255,255,0.52)';
        for (const s of stars) {
          s.x -= s.spd * dt; if (s.x < 0) s.x = canvas.width;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        for (const cl of clouds) {
          cl.x -= cl.spd * dt; if (cl.x + cl.w < 0) cl.x = canvas.width + 40;
          ctx.beginPath(); ctx.roundRect(cl.x, cl.y, cl.w, 26, 13); ctx.fill();
          ctx.beginPath(); ctx.arc(cl.x + cl.w * 0.35, cl.y, 18, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = CFG.isDark ? 'rgba(30, 41, 59, 0.7)' : 'rgba(14, 116, 144, 0.22)';
      for (let hx = 0; hx < canvas.width + 180; hx += 180) {
        ctx.beginPath();
        ctx.arc(hx, canvas.height - 76, 115, Math.PI, 0);
        ctx.fill();
      }
    }

    function endRun() {
      bestScore = Math.max(bestScore, Math.round(score));
      document.getElementById('final-score').textContent = String(Math.round(score));
      document.getElementById('best-score').textContent = String(bestScore);
      document.body.dataset.state = 'gameover';
      beep(140, 0.25, 'sawtooth');
    }

    function spawnWorld() {
      score = 0; hp = CFG.subArchetype === 'brick_breaker' ? 3 : 100; combo = 1; boost = 0; dashCd = 0; hitStop = 0;
      hazards.length = 0; coins.length = 0; shots.length = 0; sparks.length = 0; popups.length = 0; pipes = []; bricks = [];

      if (CFG.subArchetype === 'snake') {
        const cols = Math.max(12, Math.floor(canvas.width / CELL));
        const rows = Math.max(10, Math.floor((canvas.height - 80) / CELL));
        const cx = Math.floor(cols / 2), cy = Math.floor(rows / 2);
        snakeBody = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }, { x: cx - 3, y: cy }];
        snakeDir = { x: 1, y: 0 }; nextSnakeDir = { x: 1, y: 0 };
        snakeFood = { x: Math.min(cols - 2, cx + 4), y: cy };
        hp = snakeBody.length;
        return;
      }

      if (CFG.subArchetype === 'flappy') {
        player.x = canvas.width * 0.24; player.y = canvas.height * 0.45; player.vy = 0;
        for (let i = 0; i < 4; i++) {
          pipes.push({ x: canvas.width + i * 280, gapY: 130 + Math.random() * Math.max(120, canvas.height - 320), passed: false });
        }
        return;
      }

      if (CFG.subArchetype === 'brick_breaker' || CFG.subArchetype === 'pong') {
        paddle.x = canvas.width / 2 - paddle.w / 2;
        ball.x = canvas.width / 2; ball.y = canvas.height - 130;
        ball.vx = 250 * (Math.random() > 0.5 ? 1 : -1); ball.vy = -340;
        const cols = Math.max(5, Math.min(10, Math.floor((canvas.width - 80) / 84)));
        const bw = (canvas.width - 80) / cols - 8;
        const colors = ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#a855f7'];
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < cols; c++) {
            bricks.push({ x: 40 + c * (bw + 8), y: 84 + r * 30, w: bw, h: 20, color: colors[r % colors.length], alive: true });
          }
        }
        return;
      }

      player.x = canvas.width * 0.22;
      player.y = CFG.category === 'platformer' || CFG.category === 'runner'
        ? canvas.height - 130
        : CFG.category === 'racing'
          ? canvas.height * 0.62
          : canvas.height * 0.5;
      player.vy = 0;
      const minY = CFG.category === 'racing' ? Math.max(115, canvas.height * 0.28) : 90;
      for (let i = 0; i < CFG.enemyCount; i++) {
        hazards.push({
          x: canvas.width + i * 200,
          y: minY + Math.random() * Math.max(100, canvas.height - minY - 90),
          w: 44, h: 32,
          vx: -(180 + Math.random() * 140),
          vy: CFG.category === 'racing' ? 0 : (Math.random() - 0.5) * 85
        });
      }
      for (let i = 0; i < 6; i++) {
        coins.push({
          x: canvas.width * 0.45 + i * 160,
          y: minY + Math.random() * Math.max(100, canvas.height - minY - 90),
          w: 24, h: 24
        });
      }
    }

    function aabb(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function addBurst(x, y, col, n = 8) {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 190;
        sparks.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0.4, color: col });
      }
    }

    function addPopup(x, y, text, color) {
      popups.push({ x, y, text, color: color || '#ffffff', life: 0.72, maxLife: 0.72 });
      if (popups.length > 24) popups.shift();
    }

    function triggerDash() {
      if (document.body.dataset.state !== 'playing' || dashCd > 0) return;
      boost = 0.55;
      dashCd = 1.1;
      addBurst(player.x + player.w * 0.2, player.y + player.h * 0.5, CFG.accentColor, 10);
      addPopup(player.x + player.w * 0.5, player.y - 10, 'DASH!', CFG.accentColor);
      beep(660, 0.11, 'sine');
    }

    function togglePause() {
      const st = document.body.dataset.state;
      if (st === 'playing') document.body.dataset.state = 'paused';
      else if (st === 'paused') document.body.dataset.state = 'playing';
    }

    function fireAction() {
      if (document.body.dataset.state !== 'playing') return;
      if (CFG.subArchetype === 'flappy') {
        player.vy = -420;
        addBurst(player.x, player.y + 18, CFG.accentColor, 5);
        beep(520, 0.1, 'triangle');
      } else if (CFG.subArchetype === 'snake') {
        triggerDash();
      } else if (CFG.category === 'platformer' || CFG.category === 'runner') {
        if (player.y >= canvas.height - 135) { player.vy = -580; addBurst(player.x + 18, player.y + 30, '#e2e8f0', 5); beep(460, 0.14); }
      } else if (CFG.category === 'racing') {
        triggerDash();
      } else {
        shots.push({ x: player.x + player.w, y: player.y + player.h / 2 - 4, w: 20, h: 6, vx: 660 });
        beep(740, 0.09, 'square');
      }
    }

    function startGame() {
      spawnWorld();
      document.body.dataset.state = 'playing';
      document.activeElement?.blur?.();
      beep(580, 0.16);
    }

    const svgSoundOn = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    const svgSoundOff = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

    document.getElementById('start-btn').addEventListener('click', startGame);
    document.getElementById('retry-btn').addEventListener('click', startGame);
    document.getElementById('rst-btn').addEventListener('click', startGame);
    document.getElementById('pause-btn').addEventListener('click', togglePause);
    document.getElementById('resume-btn').addEventListener('click', togglePause);
    document.getElementById('pause-rst-btn').addEventListener('click', startGame);
    document.getElementById('mute-btn').addEventListener('click', (e) => {
      muted = !muted;
      e.currentTarget.innerHTML = muted ? svgSoundOff : svgSoundOn;
      e.currentTarget.setAttribute('aria-label', muted ? 'Unmute Sound' : 'Mute Sound');
    });
    document.getElementById('act-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); fireAction(); });
    document.getElementById('dash-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); triggerDash(); });
    if (new URLSearchParams(window.location.search).get('autostart') === '1') startGame();

    function drawStarfighter(x, y, w, h, col, accent) {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      // Thruster plasma flame cone
      const flameLen = w * (boost > 0 ? 0.58 : 0.34);
      const flameGrad = ctx.createLinearGradient(-w * 0.24, 0, -w * 0.24 - flameLen, 0);
      flameGrad.addColorStop(0, '#ffffff');
      flameGrad.addColorStop(0.45, accent);
      flameGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.22, -h * 0.16);
      ctx.lineTo(-w * 0.22 - flameLen, 0);
      ctx.lineTo(-w * 0.22, h * 0.16);
      ctx.closePath();
      ctx.fill();

      // Shaded metallic fuselage + wing bevels
      const hullGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      hullGrad.addColorStop(0, '#f8fafc');
      hullGrad.addColorStop(0.35, col);
      hullGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(w * 0.56, 0);
      ctx.lineTo(-w * 0.35, -h * 0.52);
      ctx.lineTo(-w * 0.16, 0);
      ctx.lineTo(-w * 0.35, h * 0.52);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Glass cockpit canopy with specular glint
      const canopyGrad = ctx.createLinearGradient(0, -h * 0.16, w * 0.2, h * 0.16);
      canopyGrad.addColorStop(0, '#e0f2fe');
      canopyGrad.addColorStop(1, accent);
      ctx.fillStyle = canopyGrad;
      ctx.beginPath();
      ctx.ellipse(w * 0.1, 0, w * 0.2, h * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawRaceCar(x, y, w, h, col, accent) {
      ctx.save();
      // Underglow shadow & headlight projection beam
      ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
      ctx.beginPath(); ctx.roundRect(x - 2, y + 3, w + 4, h, 9); ctx.fill();

      const headGlow = ctx.createLinearGradient(x + w, y, x + w + 46, y);
      headGlow.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
      headGlow.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = headGlow;
      ctx.fillRect(x + w - 2, y + 2, 46, h - 4);

      // Wheels peeking out of wheel arches
      ctx.fillStyle = '#09090b';
      ctx.fillRect(x + 5, y - 3, 11, 4);
      ctx.fillRect(x + w - 16, y - 3, 11, 4);
      ctx.fillRect(x + 5, y + h - 1, 11, 4);
      ctx.fillRect(x + w - 16, y + h - 1, 11, 4);

      // Metallic glossy supercar body gradient + racing stripe
      const carGrad = ctx.createLinearGradient(x, y, x, y + h);
      carGrad.addColorStop(0, '#f8fafc');
      carGrad.addColorStop(0.22, col);
      carGrad.addColorStop(0.82, col);
      carGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = carGrad;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();

      // Rear carbon aero wing + tinted windshield canopy
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 2, y + 2, 4, h - 4);
      const glassGrad = ctx.createLinearGradient(x + w * 0.25, y + 4, x + w * 0.67, y + h - 4);
      glassGrad.addColorStop(0, '#38bdf8');
      glassGrad.addColorStop(0.4, '#0f172a');
      glassGrad.addColorStop(1, '#020617');
      ctx.fillStyle = glassGrad;
      ctx.beginPath(); ctx.roundRect(x + w * 0.28, y + 4, w * 0.4, h - 8, 5); ctx.fill();

      // Headlights + Taillights
      ctx.fillStyle = accent;
      ctx.fillRect(x + w - 5, y + 3, 4, 6);
      ctx.fillRect(x + w - 5, y + h - 9, 4, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 1, y + 4, 3, 6);
      ctx.fillRect(x + 1, y + h - 10, 3, 6);
      ctx.restore();
    }

    let last = performance.now();
    function loop(now) {
      requestAnimationFrame(loop);
      const dtRaw = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (hitStop > 0) {
        hitStop = Math.max(0, hitStop - dtRaw);
      }
      const dt = hitStop > 0 ? dtRaw * 0.06 : dtRaw;
      if (dashCd > 0) dashCd = Math.max(0, dashCd - dtRaw);

      drawSceneBackdrop(document.body.dataset.state === 'paused' ? 0 : dt);

      if (document.body.dataset.state !== 'playing') return;

      const mx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0) + stick.x;
      const my = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0) + stick.y;

      if (CFG.subArchetype === 'snake') {
        const cols = Math.max(12, Math.floor(canvas.width / CELL));
        const rows = Math.max(10, Math.floor((canvas.height - 80) / CELL));
        const stepMs = boost > 0 ? 0.065 : 0.115;
        if (boost > 0) boost -= dt;
        snakeTick += dt;
        if (snakeTick >= stepMs) {
          snakeTick = 0;
          snakeDir = nextSnakeDir;
          const head = {
            x: (snakeBody[0].x + snakeDir.x + cols) % cols,
            y: (snakeBody[0].y + snakeDir.y + rows) % rows
          };
          if (snakeBody.some((s) => s.x === head.x && s.y === head.y)) { endRun(); return; }
          snakeBody.unshift(head);
          if (head.x === snakeFood.x && head.y === snakeFood.y) {
            score += 50 * combo;
            combo = Math.min(8, combo + 1);
            addBurst(snakeFood.x * CELL + CELL / 2, 72 + snakeFood.y * CELL + CELL / 2, CFG.accentColor, 10);
            snakeFood = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
            beep(880, 0.12, 'sine');
          } else {
            snakeBody.pop();
          }
          hp = snakeBody.length;
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) ctx.strokeRect(x * CELL, 72 + y * CELL, CELL, CELL);
        ctx.fillStyle = CFG.accentColor;
        ctx.beginPath(); ctx.arc(snakeFood.x * CELL + CELL / 2, 72 + snakeFood.y * CELL + CELL / 2, CELL * 0.42, 0, Math.PI * 2); ctx.fill();
        snakeBody.forEach((seg, idx) => {
          ctx.fillStyle = idx === 0 ? '#ffffff' : CFG.primaryColor;
          ctx.beginPath(); ctx.roundRect(seg.x * CELL + 2, 72 + seg.y * CELL + 2, CELL - 4, CELL - 4, 6); ctx.fill();
        });
      } else if (CFG.subArchetype === 'flappy') {
        player.vy += 1100 * dt;
        player.y += player.vy * dt;
        score += dt * 12;
        if (player.y < 60 || player.y > canvas.height - 60) { endRun(); return; }
        for (const p of pipes) {
          p.x -= 210 * dt;
          if (p.x < -70) { p.x = canvas.width + 140; p.gapY = 130 + Math.random() * Math.max(120, canvas.height - 320); p.passed = false; }
          if (!p.passed && p.x + 56 < player.x) { p.passed = true; score += 50; combo = Math.min(8, combo + 1); beep(780, 0.12); }
          const gap = 165;
          ctx.fillStyle = '#10b981';
          ctx.fillRect(p.x, 0, 56, p.gapY - gap / 2);
          ctx.fillRect(p.x, p.gapY + gap / 2, 56, canvas.height);
          if (player.x + player.w > p.x && player.x < p.x + 56 && (player.y < p.gapY - gap / 2 || player.y + player.h > p.gapY + gap / 2)) {
            endRun(); return;
          }
        }
        drawStarfighter(player.x, player.y, player.w, player.h, CFG.primaryColor, CFG.accentColor);
      } else if (CFG.subArchetype === 'brick_breaker' || CFG.subArchetype === 'pong') {
        paddle.x = Math.max(12, Math.min(canvas.width - paddle.w - 12, paddle.x + mx * 520 * dt));
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.x < ball.r || ball.x > canvas.width - ball.r) { ball.vx *= -1; beep(420, 0.06); }
        if (ball.y < 68 + ball.r) { ball.vy *= -1; beep(420, 0.06); }
        if (ball.y + ball.r >= canvas.height - 52 && ball.x >= paddle.x && ball.x <= paddle.x + paddle.w && ball.vy > 0) {
          ball.vy = -Math.abs(ball.vy);
          ball.vx = ((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)) * 340;
          beep(620, 0.08);
        }
        if (ball.y > canvas.height) {
          hp--;
          if (hp <= 0) { endRun(); return; }
          ball.x = canvas.width / 2; ball.y = canvas.height - 130; ball.vy = -330;
        }
        let aliveCount = 0;
        for (const br of bricks) {
          if (!br.alive) continue;
          aliveCount++;
          ctx.fillStyle = br.color;
          ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 5); ctx.fill();
          if (ball.x + ball.r > br.x && ball.x - ball.r < br.x + br.w && ball.y + ball.r > br.y && ball.y - ball.r < br.y + br.h) {
            br.alive = false; ball.vy *= -1; score += 40 * combo;
            addBurst(br.x + br.w / 2, br.y + br.h / 2, br.color, 6);
            beep(780, 0.09);
          }
        }
        if (aliveCount === 0) { spawnWorld(); }
        ctx.fillStyle = CFG.primaryColor;
        ctx.beginPath(); ctx.roundRect(paddle.x, canvas.height - 52, paddle.w, paddle.h, 8); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
      } else {
        if (CFG.category !== 'racing' && CFG.worldBiome !== 'space' && CFG.worldBiome !== 'stadium') {
          ctx.fillStyle = CFG.floorTop;
          ctx.fillRect(0, canvas.height - 86, canvas.width, 86);
        }
        const spd = (CFG.playerSpeed * 24) * (boost > 0 ? 1.55 : 1);
        if (boost > 0) boost -= dt;

        player.x = Math.max(16, Math.min(canvas.width - player.w - 16, player.x + mx * spd * dt));
        if (CFG.category === 'platformer' || CFG.category === 'runner') {
          player.vy += 1400 * dt; player.y += player.vy * dt;
          if (player.y > canvas.height - 130) { player.y = canvas.height - 130; player.vy = 0; }
        } else {
          const minY = CFG.category === 'racing' ? Math.max(106, canvas.height * 0.25) : 68;
          player.y = Math.max(minY, Math.min(canvas.height - 58, player.y + my * spd * dt));
        }
        score += dt * 15 * combo;

        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i]; s.x += s.vx * dt;
          ctx.fillStyle = CFG.accentColor;
          ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 3); ctx.fill();
          if (s.x > canvas.width) shots.splice(i, 1);
        }

        for (const c of coins) {
          c.x -= 160 * dt;
          if (c.x < -30) {
            const minY = CFG.category === 'racing' ? Math.max(115, canvas.height * 0.28) : 85;
            c.x = canvas.width + 40; c.y = minY + Math.random() * Math.max(100, canvas.height - minY - 90);
          }
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.w / 2, 0, Math.PI * 2); ctx.fill();
          if (aabb(player, c)) {
            const pts = 50 * combo;
            score += pts;
            if (CFG.hasComboMultiplier) combo = Math.min(8, combo + 1);
            addBurst(c.x, c.y, '#fbbf24', 6);
            addPopup(c.x + c.w * 0.5, c.y - 6, '+' + pts, '#fde047');
            c.x = canvas.width + 80;
            beep(880, 0.14, 'sine');
          }
        }

        for (const h of hazards) {
          h.x += h.vx * dt; h.y += h.vy * dt;
          const minY = CFG.category === 'racing' ? Math.max(115, canvas.height * 0.28) : 70;
          if (h.y < minY || h.y > canvas.height - 90) h.vy *= -1;
          if (h.x < -50) { h.x = canvas.width + 50; h.y = minY + Math.random() * Math.max(100, canvas.height - minY - 90); }
          if (CFG.category === 'racing') drawRaceCar(h.x, h.y, h.w, h.h, '#ef4444', '#fde047');
          else drawStarfighter(h.x, h.y, h.w, h.h, '#f97316', '#fde047');

          for (let si = shots.length - 1; si >= 0; si--) {
            if (aabb(shots[si], h)) {
              const pts = 80 * combo;
              score += pts;
              hitStop = 0.036;
              addBurst(h.x + h.w / 2, h.y + h.h / 2, '#f97316', 10);
              addPopup(h.x + h.w * 0.5, h.y - 6, '+' + pts, '#38bdf8');
              h.x = canvas.width + 120; shots.splice(si, 1);
              beep(320, 0.15, 'sawtooth');
            }
          }

          if (aabb(player, h)) {
            const dmg = CFG.difficulty === 'Hardcore' ? 35 : 22;
            hp -= dmg;
            combo = 1;
            hitStop = 0.05;
            if (CFG.hasCameraShake) shake = 0.25;
            addBurst(player.x, player.y, '#ef4444', 10);
            addPopup(player.x + player.w * 0.5, player.y - 10, '-' + dmg, '#f87171');
            h.x = canvas.width + 140;
            beep(140, 0.22, 'sawtooth');
            if (hp <= 0) { hp = 0; endRun(); return; }
          }
        }

        ctx.save();
        if (shake > 0) { shake -= dt; ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10); }
        if (CFG.category === 'racing') drawRaceCar(player.x, player.y, player.w, player.h, CFG.primaryColor, CFG.accentColor);
        else drawStarfighter(player.x, player.y, player.w, player.h, CFG.primaryColor, CFG.accentColor);
        ctx.restore();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        if (sp.life <= 0) sparks.splice(i, 1);
        else { ctx.fillStyle = sp.color; ctx.fillRect(sp.x, sp.y, 4, 4); }
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        const pp = popups[i];
        pp.life -= dtRaw;
        pp.y -= 42 * dtRaw;
        if (pp.life <= 0) { popups.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
        ctx.font = '800 15px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
        ctx.restore();
      }

      document.getElementById('score-el').textContent = String(Math.round(score));
      document.getElementById('hp-el').textContent = String(Math.max(0, hp));
      document.getElementById('combo-el').textContent = combo + 'x';
    }
    requestAnimationFrame(loop);
  </script>
</body>
</html>`;
}

interface WebAppVisualTheme {
  bodyBg: string;
  cardBg: string;
  inputBg: string;
  btnBg: string;
  border: string;
  text: string;
  muted: string;
  patternCss: string;
}

function getWebAppVisualTheme(state: UniversalProjectState): WebAppVisualTheme {
  const sub = state.subArchetype || state.category;
  const forceLight = state.themeMode === 'studio_light' || state.themeMode === 'daylight';
  const forceDark = state.themeMode === 'studio_dark' || state.themeMode === 'neon_night' || state.themeMode === 'cyber';

  if (sub === 'weather') {
    if (forceDark || state.weather === 'rain') {
      return {
        bodyBg: 'linear-gradient(155deg, #0c192c 0%, #1e3a5f 55%, #0f172a 100%)',
        cardBg: '#10233c',
        inputBg: '#0b182b',
        btnBg: '#1b3557',
        border: '#2b4d78',
        text: '#f0f9ff',
        muted: '#93c5fd',
        patternCss: '',
      };
    }
    return {
      bodyBg: 'linear-gradient(155deg, #0284c7 0%, #38bdf8 48%, #e0f2fe 100%)',
      cardBg: '#f8fdff',
      inputBg: '#e0f2fe',
      btnBg: '#bae6fd',
      border: '#7dd3fc',
      text: '#0c4a6e',
      muted: '#0369a1',
      patternCss: '',
    };
  }

  if (sub === 'beatmaker' || sub === 'piano' || sub === 'music_player') {
    if (forceLight) {
      return {
        bodyBg: 'linear-gradient(145deg, #f3e8ff 0%, #ede9fe 52%, #fae8ff 100%)',
        cardBg: '#ffffff',
        inputBg: '#f5f3ff',
        btnBg: '#ede9fe',
        border: '#ddd6fe',
        text: '#2e1065',
        muted: '#6d28d9',
        patternCss: '',
      };
    }
    return {
      bodyBg: 'radial-gradient(circle at 22% 14%, #4c1d95 0%, #170a2e 52%, #060312 100%)',
      cardBg: '#160d2d',
      inputBg: '#0d071d',
      btnBg: '#251547',
      border: '#3b216f',
      text: '#faf5ff',
      muted: '#c4b5fd',
      patternCss: '',
    };
  }

  if (sub === 'drawing' || sub === 'photo_editor') {
    return {
      bodyBg: forceLight
        ? 'linear-gradient(150deg, #f4f4f5 0%, #e4e4e7 100%)'
        : 'radial-gradient(circle at 50% 0%, #1f2937 0%, #090c12 85%)',
      cardBg: forceLight ? '#ffffff' : '#141923',
      inputBg: forceLight ? '#f4f4f5' : '#0b0e14',
      btnBg: forceLight ? '#e4e4e7' : '#1f2937',
      border: forceLight ? '#d4d4d8' : '#2b3444',
      text: forceLight ? '#18181b' : '#f8fafc',
      muted: forceLight ? '#52525b' : '#94a3b8',
      patternCss: forceLight
        ? 'background-image: radial-gradient(rgba(24,24,27,0.08) 1px, transparent 1px); background-size: 20px 20px;'
        : 'background-image: radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px); background-size: 20px 20px;',
    };
  }

  if (sub === 'fitness') {
    return {
      bodyBg: forceLight
        ? 'linear-gradient(150deg, #dcfce7 0%, #ecfdf5 55%, #f8fafc 100%)'
        : 'linear-gradient(145deg, #052e16 0%, #0b241f 55%, #07110e 100%)',
      cardBg: forceLight ? '#ffffff' : '#0f2620',
      inputBg: forceLight ? '#ecfdf5' : '#071713',
      btnBg: forceLight ? '#d1fae5' : '#163b32',
      border: forceLight ? '#86efac' : '#1e4d41',
      text: forceLight ? '#052e16' : '#ecfdf5',
      muted: forceLight ? '#15803d' : '#6ee7b7',
      patternCss: '',
    };
  }

  if (sub === 'notes') {
    if (forceDark) {
      return {
        bodyBg: 'linear-gradient(160deg, #1c1917 0%, #292524 100%)',
        cardBg: '#231f1d',
        inputBg: '#171412',
        btnBg: '#36302d',
        border: '#44403c',
        text: '#fef3c7',
        muted: '#d6d3d1',
        patternCss: '',
      };
    }
    return {
      bodyBg: 'linear-gradient(180deg, #fef3c7 0%, #fffbeb 48%, #f5f5f4 100%)',
      cardBg: '#fffdf7',
      inputBg: '#fef9e7',
      btnBg: '#fde68a',
      border: '#e5d5b5',
      text: '#292524',
      muted: '#78716c',
      patternCss: '',
    };
  }

  if (sub === 'timer' || sub === 'clock_app') {
    return {
      bodyBg: forceLight
        ? 'linear-gradient(155deg, #ccfbf1 0%, #ecfeff 60%, #f8fafc 100%)'
        : 'radial-gradient(circle at 50% 10%, #134e4a 0%, #071f22 60%, #041014 100%)',
      cardBg: forceLight ? '#ffffff' : '#0b272b',
      inputBg: forceLight ? '#f0fdfa' : '#06181b',
      btnBg: forceLight ? '#ccfbf1' : '#113a40',
      border: forceLight ? '#99f6e4' : '#155e63',
      text: forceLight ? '#134e4a' : '#ecfeff',
      muted: forceLight ? '#0f766e' : '#5eead4',
      patternCss: '',
    };
  }

  if (sub === 'quiz' || sub === 'typing_test') {
    return {
      bodyBg: forceLight
        ? 'linear-gradient(140deg, #e0e7ff 0%, #eef2ff 55%, #f8fafc 100%)'
        : 'linear-gradient(135deg, #1e1b4b 0%, #1e3a8a 52%, #0f172a 100%)',
      cardBg: forceLight ? '#ffffff' : '#121a3a',
      inputBg: forceLight ? '#eef2ff' : '#0b1026',
      btnBg: forceLight ? '#e0e7ff' : '#1e2b5c',
      border: forceLight ? '#c7d2fe' : '#31448a',
      text: forceLight ? '#1e1b4b' : '#f8fafc',
      muted: forceLight ? '#4338ca' : '#a5b4fc',
      patternCss: '',
    };
  }

  if (sub === 'tic_tac_toe' || sub === 'memory_match') {
    return {
      bodyBg: forceLight
        ? 'linear-gradient(145deg, #fae8ff 0%, #e0f2fe 100%)'
        : 'radial-gradient(circle at 50% 20%, #311042 0%, #0f172a 58%, #020617 100%)',
      cardBg: forceLight ? '#ffffff' : '#13162b',
      inputBg: forceLight ? '#f3e8ff' : '#0b0d1b',
      btnBg: forceLight ? '#e9d5ff' : '#1f2345',
      border: forceLight ? '#d8b4fe' : '#3730a3',
      text: forceLight ? '#3b0764' : '#f8fafc',
      muted: forceLight ? '#7e22ce' : '#c084fc',
      patternCss: '',
    };
  }

  if (sub === 'calculator' || sub === 'bmi_calc' || sub === 'converter') {
    return {
      bodyBg: forceDark
        ? 'linear-gradient(160deg, #090d16 0%, #172554 100%)'
        : 'linear-gradient(155deg, #dbeafe 0%, #eff6ff 55%, #f1f5f9 100%)',
      cardBg: forceDark ? '#111827' : '#ffffff',
      inputBg: forceDark ? '#0b101d' : '#f1f5f9',
      btnBg: forceDark ? '#1e293b' : '#e2e8f0',
      border: forceDark ? '#273549' : '#cbd5e1',
      text: forceDark ? '#f8fafc' : '#0f172a',
      muted: forceDark ? '#94a3b8' : '#475569',
      patternCss: forceDark
        ? 'background-image: linear-gradient(rgba(56,189,248,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.05) 1px, transparent 1px); background-size: 26px 26px;'
        : 'background-image: linear-gradient(rgba(37,99,235,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.06) 1px, transparent 1px); background-size: 26px 26px;',
    };
  }

  if (sub === 'color_studio' || sub === 'password_gen') {
    return {
      bodyBg: forceLight
        ? 'linear-gradient(135deg, #fdf4ff 0%, #f0f9ff 100%)'
        : 'linear-gradient(135deg, #0f172a 0%, #24123b 52%, #090d16 100%)',
      cardBg: forceLight ? '#ffffff' : '#151226',
      inputBg: forceLight ? '#f8fafc' : '#0c0a17',
      btnBg: forceLight ? '#f1f5f9' : '#241e40',
      border: forceLight ? '#e2e8f0' : '#3a3063',
      text: forceLight ? '#0f172a' : '#f8fafc',
      muted: forceLight ? '#64748b' : '#a78bfa',
      patternCss: '',
    };
  }

  if (sub === 'portfolio_site') {
    const rawP = state.rawPrompt || '';
    const isFood = /\b(restaurant|cafe|coffee|bakery|food|pizza|kitchen|menu|bistro|dining)\b/i.test(rawP);
    const isLuxe = /\b(luxury|watch|jewelry|fragrance|couture|boutique|fashion|sneaker|supercar)\b/i.test(rawP);
    const isArchitect = /\b(architect|brutalist|editorial|gallery|real estate|minimal|design|agency)\b/i.test(rawP);
    const isBotanical = /\b(botanical|spa|wellness|organic|yoga|tea|skincare|plant|floral)\b/i.test(rawP);
    if (isFood) {
      return forceDark
        ? { bodyBg: '#16110e', cardBg: '#221915', inputBg: '#1a1310', btnBg: '#32241d', border: '#473329', text: '#faf3e6', muted: '#d6bfa9', patternCss: '' }
        : { bodyBg: '#faf6ef', cardBg: '#fffdf9', inputBg: '#f4ede2', btnBg: '#efe5d6', border: '#e2d5c1', text: '#241a13', muted: '#785f4b', patternCss: '' };
    }
    if (isLuxe) {
      return forceLight
        ? { bodyBg: '#f6f3ed', cardBg: '#ffffff', inputBg: '#efebe2', btnBg: '#e5dfd3', border: '#d6ccb8', text: '#161412', muted: '#6b6254', patternCss: '' }
        : { bodyBg: '#09090b', cardBg: '#121216', inputBg: '#18181d', btnBg: '#1f1f27', border: '#322b1b', text: '#faf8f2', muted: '#c2a764', patternCss: '' };
    }
    if (isArchitect) {
      return forceDark
        ? { bodyBg: '#111111', cardBg: '#181818', inputBg: '#141414', btnBg: '#242424', border: '#333333', text: '#f4f2ec', muted: '#a3a3a3', patternCss: '' }
        : { bodyBg: '#f4f1ea', cardBg: '#fcfaf5', inputBg: '#ebe6dc', btnBg: '#e5dfd3', border: '#18181b', text: '#141414', muted: '#52525b', patternCss: '' };
    }
    if (isBotanical) {
      return forceDark
        ? { bodyBg: '#0b1712', cardBg: '#11221b', inputBg: '#0d1a14', btnBg: '#173025', border: '#244738', text: '#edf5ee', muted: '#9cc7a9', patternCss: '' }
        : { bodyBg: '#f1f6f0', cardBg: '#ffffff', inputBg: '#e6efe5', btnBg: '#d8e7d6', border: '#c4d9c2', text: '#14291d', muted: '#466a54', patternCss: '' };
    }
    return {
      bodyBg: forceLight
        ? 'linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #f1f5f9 100%)'
        : `radial-gradient(circle at 18% 12%, ${state.primaryColor}28 0%, #090d1a 55%, #04070e 100%)`,
      cardBg: forceLight ? '#ffffff' : '#101627',
      inputBg: forceLight ? '#f1f5f9' : '#0a0f1c',
      btnBg: forceLight ? '#e2e8f0' : '#1b243d',
      border: forceLight ? '#cbd5e1' : '#263455',
      text: forceLight ? '#0f172a' : '#f8fafc',
      muted: forceLight ? '#475569' : '#94a3b8',
      patternCss: '',
    };
  }

  if (sub === 'dashboard') {
    return {
      bodyBg: forceDark
        ? 'linear-gradient(160deg, #090d16 0%, #111827 100%)'
        : 'linear-gradient(160deg, #eff6ff 0%, #f8fafc 55%, #f1f5f9 100%)',
      cardBg: forceDark ? '#111827' : '#ffffff',
      inputBg: forceDark ? '#090d16' : '#f8fafc',
      btnBg: forceDark ? '#1e293b' : '#f1f5f9',
      border: forceDark ? '#1f2937' : '#dbeafe',
      text: forceDark ? '#f8fafc' : '#0f172a',
      muted: forceDark ? '#94a3b8' : '#475569',
      patternCss: '',
    };
  }

  // todo / kanban / custom_app
  return {
    bodyBg: forceDark
      ? 'linear-gradient(155deg, #0b1120 0%, #131c31 100%)'
      : 'linear-gradient(150deg, #ecfeff 0%, #f0fdf4 52%, #f8fafc 100%)',
    cardBg: forceDark ? '#111827' : '#ffffff',
    inputBg: forceDark ? '#090d16' : '#f8fafc',
    btnBg: forceDark ? '#1e293b' : '#f1f5f9',
    border: forceDark ? '#1f2937' : '#d1fae5',
    text: forceDark ? '#f8fafc' : '#0f172a',
    muted: forceDark ? '#94a3b8' : '#475569',
    patternCss: '',
  };
}

export function synthesizeCompleteWebAppHtml(state: UniversalProjectState): string {
  const safeTitle = state.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sub = state.subArchetype || state.category;
  const theme = getWebAppVisualTheme(state);
  const defaultMode = /^#(fff|f[0-9a-f]|e[0-9a-f]|d[0-9a-f])/i.test(theme.cardBg) ? 'light' : 'dark';
  const darkVars = defaultMode === 'dark'
    ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted }
    : { bodyBg: 'radial-gradient(circle at 20% 0%, #172554 0%, #0b1120 55%, #060913 100%)', card: '#111827', input: '#0b1220', btn: '#1e293b', border: '#273549', text: '#f8fafc', muted: '#94a3b8' };
  const lightVars = defaultMode === 'light'
    ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted }
    : { bodyBg: 'linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #e2e8f0 100%)', card: '#ffffff', input: '#f1f5f9', btn: '#e2e8f0', border: '#cbd5e1', text: '#0f172a', muted: '#475569' };
  const bg = 'var(--nx-input)';
  const card = 'var(--nx-card)';
  const border = 'var(--nx-border)';
  const text = 'var(--nx-text)';
  const muted = 'var(--nx-muted)';

  const baseHead = `<!DOCTYPE html>
<html lang="en" data-theme="${defaultMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <!-- SUMMARY: Interactive ${sub} web app with light/dark theme tokens, mobile navigation, and persistent state -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@500;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    :root, html[data-theme="dark"] {
      --accent: ${state.primaryColor};
      --accent2: ${state.accentColor};
      --nx-body-bg: ${darkVars.bodyBg};
      --nx-card: ${darkVars.card};
      --nx-input: ${darkVars.input};
      --nx-btn: ${darkVars.btn};
      --nx-border: ${darkVars.border};
      --nx-text: ${darkVars.text};
      --nx-muted: ${darkVars.muted};
    }
    html[data-theme="light"] {
      --nx-body-bg: ${lightVars.bodyBg};
      --nx-card: ${lightVars.card};
      --nx-input: ${lightVars.input};
      --nx-btn: ${lightVars.btn};
      --nx-border: ${lightVars.border};
      --nx-text: ${lightVars.text};
      --nx-muted: ${lightVars.muted};
    }
    html, body { overflow-x: hidden; max-width: 100%; }
    body {
      margin: 0; min-height: 100vh; font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      background: var(--nx-body-bg); color: var(--nx-text); padding: 14px; display: flex; flex-direction: column; align-items: center;
      font-variant-numeric: tabular-nums; ${theme.patternCss}
      transition: background-color 0.18s ease, color 0.18s ease;
    }
    h1, h2, h3 { font-family: 'Outfit', 'Plus Jakarta Sans', sans-serif; text-wrap: balance; }
    .shell {
      width: 100%; max-width: 960px; min-width: 0; background: var(--nx-card); border: 1px solid var(--nx-border);
      border-radius: 18px; padding: 18px; box-shadow: 0 20px 45px rgba(0,0,0,0.16);
      overflow-x: hidden;
    }
    .hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
    h1 { margin: 0; font-size: clamp(1.1rem, 4vw, 1.48rem); font-weight: 800; letter-spacing: -0.02em; }
    .sub { font-size: 0.82rem; color: var(--nx-muted); }
    .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .btn {
      border: 1px solid var(--nx-border); background: var(--nx-btn); color: var(--nx-text);
      padding: 8px 16px; border-radius: 10px; font-weight: 600; font-size: 13px; cursor: pointer;
      white-space: nowrap; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      transition: transform 0.14s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.14s ease, border-color 0.15s ease;
    }
    .btn:hover { border-color: ${state.primaryColor}; }
    .btn:active { transform: scale(0.97); }
    .btn:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid ${state.primaryColor}; outline-offset: 2px; }
    .btn.primary { background: ${state.primaryColor}; color: #fff; border-color: transparent; }
    input, select, textarea {
      background: var(--nx-input); color: var(--nx-text); border: 1px solid var(--nx-border);
      border-radius: 10px; padding: 9px 12px; font-size: 14px; font-family: inherit;
      min-width: 0; max-width: 100%; transition: border-color 0.15s ease;
    }
    input:focus, select:focus, textarea:focus { outline: none; border-color: ${state.primaryColor}; }
    .nx-toast-stack {
      position: fixed; right: 16px; bottom: 16px; z-index: 90;
      display: flex; flex-direction: column; gap: 8px; pointer-events: none; max-width: calc(100vw - 32px);
    }
    .nx-toast {
      background: var(--nx-card); color: var(--nx-text); border: 1px solid var(--nx-border);
      border-radius: 10px; padding: 10px 14px; font-size: 13px; font-weight: 600;
      box-shadow: 0 10px 28px rgba(0,0,0,0.22);
      transform: translateY(8px); opacity: 0;
      transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.18s ease;
    }
    .nx-toast.show { transform: translateY(0); opacity: 1; }
    @media (max-width: 768px) {
      body { padding: 10px; }
      .shell { padding: 14px; border-radius: 14px; }
      .btn, input, select, textarea, a.btn { min-height: 44px; }
    }
  </style>
  <script>
    (function(){
      var mem = {};
      window.__nxStore = {
        get: function(k, fallback) {
          try { var v = window.localStorage.getItem(k); return v !== null ? v : (mem[k] !== undefined ? mem[k] : fallback); }
          catch (e) { return mem[k] !== undefined ? mem[k] : fallback; }
        },
        set: function(k, v) {
          mem[k] = String(v);
          try { window.localStorage.setItem(k, String(v)); } catch (e) {}
        },
        del: function(k) {
          delete mem[k];
          try { window.localStorage.removeItem(k); } catch (e) {}
        }
      };
      var savedTheme = window.__nxStore.get('nx_theme_mode', '');
      if (savedTheme === 'light' || savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', savedTheme);
      }
      window.__nxToggleTheme = function() {
        var cur = document.documentElement.getAttribute('data-theme') || '${defaultMode}';
        var next = cur === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        window.__nxStore.set('nx_theme_mode', next);
        return next;
      };
      window.__nxToast = function(msg) {
        var stack = document.getElementById('nx-toast-stack');
        if (!stack) {
          stack = document.createElement('div');
          stack.id = 'nx-toast-stack';
          stack.className = 'nx-toast-stack';
          stack.setAttribute('aria-live', 'polite');
          document.body.appendChild(stack);
        }
        var el = document.createElement('div');
        el.className = 'nx-toast';
        el.textContent = msg;
        stack.appendChild(el);
        requestAnimationFrame(function(){ el.classList.add('show'); });
        setTimeout(function(){
          el.classList.remove('show');
          setTimeout(function(){ el.remove(); }, 200);
        }, 2400);
      };
    })();
  </script>
</head>`;

  if (sub === 'tic_tac_toe') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:480px;text-align:center;">
    <div class="hdr">
      <div style="text-align:left;"><h1>${safeTitle}</h1><div class="sub">Smart AI & Local 2-Player Strategy</div></div>
      <select id="ttt-mode"><option value="ai">Vs Smart AI</option><option value="2p">2 Players</option></select>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;">
      <div style="padding:10px;border-radius:10px;background:${bg};border:1px solid ${border};"><div class="sub">Player X</div><strong id="sx" style="font-size:1.3rem;">0</strong></div>
      <div style="padding:10px;border-radius:10px;background:${bg};border:1px solid ${border};"><div class="sub">Draws</div><strong id="sd" style="font-size:1.3rem;">0</strong></div>
      <div style="padding:10px;border-radius:10px;background:${bg};border:1px solid ${border};"><div class="sub">Player O</div><strong id="so" style="font-size:1.3rem;">0</strong></div>
    </div>
    <div id="ttt-status" style="font-weight:700;margin-bottom:12px;color:${state.accentColor};">Player X's Turn</div>
    <div id="ttt-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:320px;margin:0 auto 16px;"></div>
    <button type="button" id="ttt-reset" class="btn primary">New Round</button>
  </div>
  <script>
    let board = Array(9).fill(''), turn = 'X', over = false;
    let scores = JSON.parse(__nxStore.get('nx_ttt_scores', '{"X":0,"O":0,"D":0}'));
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const grid = document.getElementById('ttt-grid');
    const st = document.getElementById('ttt-status');
    const modeEl = document.getElementById('ttt-mode');
    function checkWin(b) {
      for (const w of wins) if (b[w[0]] && b[w[0]] === b[w[1]] && b[w[1]] === b[w[2]]) return w;
      return null;
    }
    function syncScores() {
      document.getElementById('sx').textContent = scores.X;
      document.getElementById('sd').textContent = scores.D;
      document.getElementById('so').textContent = scores.O;
      __nxStore.set('nx_ttt_scores', JSON.stringify(scores));
    }
    function aiPick() {
      const empty = board.map((v, i) => v ? -1 : i).filter(i => i >= 0);
      if (!empty.length || over) return;
      for (const mark of ['O', 'X']) {
        for (const i of empty) {
          const copy = board.slice(); copy[i] = mark;
          if (checkWin(copy)) return makeMove(i);
        }
      }
      if (!board[4]) return makeMove(4);
      makeMove(empty[Math.floor(Math.random() * empty.length)]);
    }
    function makeMove(i) {
      if (over || board[i]) return;
      board[i] = turn;
      const winLine = checkWin(board);
      if (winLine) {
        over = true; scores[turn]++; syncScores();
        st.textContent = 'Player ' + turn + ' Wins!';
        render(winLine); return;
      }
      if (board.every(Boolean)) {
        over = true; scores.D++; syncScores();
        st.textContent = 'Draw Match!';
        render(); return;
      }
      turn = turn === 'X' ? 'O' : 'X';
      st.textContent = "Player " + turn + "'s Turn";
      render();
      if (!over && modeEl.value === 'ai' && turn === 'O') setTimeout(aiPick, 260);
    }
    function render(winLine = null) {
      grid.innerHTML = '';
      board.forEach((v, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn';
        const isWin = winLine && winLine.includes(i);
        b.style.cssText = 'height:88px;font-size:2.1rem;font-weight:800;border-radius:14px;' +
          (isWin ? 'background:${state.primaryColor};color:#fff;' : 'background:${bg};color:' + (v === 'X' ? '${state.accentColor}' : '#f472b6') + ';');
        b.textContent = v;
        b.addEventListener('click', () => makeMove(i));
        grid.appendChild(b);
      });
    }
    document.getElementById('ttt-reset').addEventListener('click', () => {
      board = Array(9).fill(''); turn = 'X'; over = false; st.textContent = "Player X's Turn"; render();
    });
    modeEl.addEventListener('change', () => { board = Array(9).fill(''); turn = 'X'; over = false; render(); });
    syncScores(); render();
  </script>
</body>
</html>`;
  }

  if (sub === 'memory_match') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:540px;text-align:center;">
    <div class="hdr">
      <div style="text-align:left;"><h1>${safeTitle}</h1><div class="sub">4x4 Memory Card Flip Challenge</div></div>
      <div style="display:flex;gap:8px;align-items:center;">
        <span id="mm-moves" class="sub" style="font-weight:700;">Moves: 0</span>
        <button type="button" id="mm-rst" class="btn primary">Shuffle</button>
      </div>
    </div>
    <div id="mm-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;"></div>
    <div id="mm-msg" class="sub" style="margin-top:14px;font-weight:700;">Match all 8 pairs!</div>
  </div>
  <script>
    const icons = ['🚀','⚡','🎮','💎','🔥','🌟','🎵','🦊'];
    let deck = [], flipped = [], matched = new Set(), moves = 0, lock = false;
    const grid = document.getElementById('mm-grid');
    function init() {
      deck = icons.concat(icons).sort(() => Math.random() - 0.5);
      flipped = []; matched = new Set(); moves = 0; lock = false;
      document.getElementById('mm-moves').textContent = 'Moves: 0';
      document.getElementById('mm-msg').textContent = 'Match all 8 pairs!';
      render();
    }
    function render() {
      grid.innerHTML = '';
      deck.forEach((sym, i) => {
        const up = flipped.includes(i) || matched.has(i);
        const c = document.createElement('button');
        c.type = 'button'; c.className = 'btn';
        c.style.cssText = 'height:78px;font-size:1.8rem;border-radius:12px;background:' + (matched.has(i) ? '${state.primaryColor}' : up ? 'var(--nx-btn)' : '${bg}') + ';';
        c.textContent = up ? sym : '?';
        c.addEventListener('click', () => {
          if (lock || up) return;
          flipped.push(i); render();
          if (flipped.length === 2) {
            moves++; document.getElementById('mm-moves').textContent = 'Moves: ' + moves;
            const [a, b] = flipped;
            if (deck[a] === deck[b]) {
              matched.add(a); matched.add(b); flipped = []; render();
              if (matched.size === deck.length) document.getElementById('mm-msg').textContent = 'Cleared in ' + moves + ' moves!';
            } else {
              lock = true; setTimeout(() => { flipped = []; lock = false; render(); }, 650);
            }
          }
        });
        grid.appendChild(c);
      });
    }
    document.getElementById('mm-rst').addEventListener('click', init);
    init();
  </script>
</body>
</html>`;
  }

  if (sub === 'bmi_calc') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:560px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">BMI Health, EMI Loan & Tip Calculator</div></div>
      <select id="calc-tab"><option value="bmi">BMI Health</option><option value="emi">Loan / EMI</option><option value="tip">Bill & Tip</option></select>
    </div>
    <div id="calc-body"></div>
  </div>
  <script>
    const body = document.getElementById('calc-body');
    const tabEl = document.getElementById('calc-tab');
    function render() {
      const m = tabEl.value;
      if (m === 'bmi') {
        body.innerHTML = '<div style="display:grid;gap:10px;"><label>Weight (kg) <input id="w" type="number" value="68" style="width:100%;margin-top:4px;"></label><label>Height (cm) <input id="h" type="number" value="172" style="width:100%;margin-top:4px;"></label><div id="res" style="padding:16px;border-radius:12px;background:${bg};border:1px solid ${border};text-align:center;"></div></div>';
        const calc = () => {
          const w = Number(document.getElementById('w').value) || 1;
          const hm = (Number(document.getElementById('h').value) || 100) / 100;
          const bmi = w / (hm * hm);
          const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy Normal' : bmi < 30 ? 'Overweight' : 'Obese';
          document.getElementById('res').innerHTML = '<div class="sub">Your BMI</div><div style="font-size:2.2rem;font-weight:800;color:${state.primaryColor};">' + bmi.toFixed(1) + '</div><strong>' + cat + '</strong>';
        };
        ['w','h'].forEach(id => document.getElementById(id).addEventListener('input', calc)); calc();
      } else if (m === 'emi') {
        body.innerHTML = '<div style="display:grid;gap:10px;"><label>Principal Amount <input id="p" type="number" value="50000" style="width:100%;margin-top:4px;"></label><label>Annual Rate (%) <input id="r" type="number" step="0.1" value="8.5" style="width:100%;margin-top:4px;"></label><label>Months <input id="n" type="number" value="36" style="width:100%;margin-top:4px;"></label><div id="res" style="padding:16px;border-radius:12px;background:${bg};border:1px solid ${border};text-align:center;"></div></div>';
        const calc = () => {
          const P = Number(document.getElementById('p').value) || 0;
          const mr = (Number(document.getElementById('r').value) || 0) / 1200;
          const N = Math.max(1, Number(document.getElementById('n').value) || 1);
          const emi = mr > 0 ? (P * mr * Math.pow(1 + mr, N)) / (Math.pow(1 + mr, N) - 1) : P / N;
          document.getElementById('res').innerHTML = '<div class="sub">Monthly Payment</div><div style="font-size:2rem;font-weight:800;color:${state.primaryColor};">' + emi.toFixed(2) + '</div><div class="sub">Total: ' + (emi * N).toFixed(2) + '</div>';
        };
        ['p','r','n'].forEach(id => document.getElementById(id).addEventListener('input', calc)); calc();
      } else {
        body.innerHTML = '<div style="display:grid;gap:10px;"><label>Bill Amount <input id="bill" type="number" value="120" style="width:100%;margin-top:4px;"></label><label>Tip % <input id="tip" type="number" value="15" style="width:100%;margin-top:4px;"></label><label>Split People <input id="ppl" type="number" min="1" value="2" style="width:100%;margin-top:4px;"></label><div id="res" style="padding:16px;border-radius:12px;background:${bg};border:1px solid ${border};text-align:center;"></div></div>';
        const calc = () => {
          const b = Number(document.getElementById('bill').value) || 0;
          const t = b * ((Number(document.getElementById('tip').value) || 0) / 100);
          const ppl = Math.max(1, Number(document.getElementById('ppl').value) || 1);
          document.getElementById('res').innerHTML = '<div class="sub">Per Person</div><div style="font-size:2rem;font-weight:800;color:${state.primaryColor};">' + ((b + t) / ppl).toFixed(2) + '</div><div class="sub">Tip: ' + t.toFixed(2) + ' · Total: ' + (b + t).toFixed(2) + '</div>';
        };
        ['bill','tip','ppl'].forEach(id => document.getElementById(id).addEventListener('input', calc)); calc();
      }
    }
    tabEl.addEventListener('change', render); render();
  </script>
</body>
</html>`;
  }

  if (sub === 'music_player') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:620px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Procedural Synth Audio Player & Spectrum Visualizer</div></div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" id="mp-prev" class="btn">Prev</button>
        <button type="button" id="mp-play" class="btn primary">Play</button>
        <button type="button" id="mp-next" class="btn">Next</button>
      </div>
    </div>
    <div style="padding:14px;border-radius:14px;background:${bg};border:1px solid ${border};margin-bottom:14px;">
      <div id="mp-title" style="font-weight:800;font-size:1.1rem;">Midnight Synthwave</div>
      <div id="mp-meta" class="sub">110 BPM · Electronic Ambient</div>
      <canvas id="mp-vis" width="560" height="120" style="width:100%;height:110px;margin-top:10px;border-radius:10px;"></canvas>
    </div>
    <div id="mp-list" style="display:flex;flex-direction:column;gap:8px;"></div>
  </div>
  <script>
    const tracks = [
      { title: 'Midnight Synthwave', genre: 'Electronic · 110 BPM', notes: [220, 261.6, 329.6, 392, 329.6, 261.6], ms: 260, wave: 'sawtooth' },
      { title: 'Cyber Horizon Drift', genre: 'Ambient Bass · 124 BPM', notes: [146.8, 220, 293.6, 349.2, 293.6, 220], ms: 210, wave: 'triangle' },
      { title: 'Emerald Lo-Fi Rain', genre: 'Chill Lo-Fi · 88 BPM', notes: [261.6, 329.6, 392, 493.8, 392, 329.6], ms: 340, wave: 'sine' },
      { title: 'Arcade Starlight', genre: 'Chiptune · 138 BPM', notes: [329.6, 392, 523.2, 659.2, 523.2, 392], ms: 175, wave: 'square' }
    ];
    let cur = 0, playing = false, step = 0, iv = null, actx = null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const vis = document.getElementById('mp-vis'), vctx = vis.getContext('2d');
    const bars = Array(24).fill(8);
    function tone(freq, wave) {
      if (!AudioCtx) return;
      if (!actx) actx = new AudioCtx();
      if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = wave; o.frequency.value = freq;
      g.gain.setValueAtTime(0.11, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.25);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.26);
    }
    function drawVis() {
      requestAnimationFrame(drawVis);
      vctx.clearRect(0, 0, vis.width, vis.height);
      bars.forEach((h, i) => {
        bars[i] = playing ? Math.max(8, h * 0.88 + Math.random() * 24) : Math.max(6, h * 0.9);
        vctx.fillStyle = i % 2 === 0 ? '${state.primaryColor}' : '${state.accentColor}';
        vctx.fillRect(i * 23 + 4, vis.height - bars[i], 15, bars[i]);
      });
    }
    function renderList() {
      const tr = tracks[cur];
      document.getElementById('mp-title').textContent = tr.title;
      document.getElementById('mp-meta').textContent = tr.genre;
      document.getElementById('mp-list').innerHTML = tracks.map((t, i) => '<button type="button" class="btn tr-btn" data-i="' + i + '" style="text-align:left;display:flex;justify-content:space-between;' + (i === cur ? 'border-color:${state.accentColor};' : '') + '"><span>' + (i + 1) + '. ' + t.title + '</span><span class="sub">' + t.genre + '</span></button>').join('');
      document.querySelectorAll('.tr-btn').forEach(b => b.addEventListener('click', () => { cur = Number(b.dataset.i); startTrack(true); }));
    }
    function startTrack(autoPlay) {
      clearInterval(iv);
      if (autoPlay) playing = true;
      document.getElementById('mp-play').textContent = playing ? 'Pause' : 'Play';
      renderList();
      if (playing) {
        const tr = tracks[cur];
        iv = setInterval(() => {
          tone(tr.notes[step % tr.notes.length], tr.wave);
          bars[(step * 3) % bars.length] = 95;
          step++;
        }, tr.ms);
      }
    }
    document.getElementById('mp-play').addEventListener('click', () => { playing = !playing; startTrack(playing); });
    document.getElementById('mp-prev').addEventListener('click', () => { cur = (cur - 1 + tracks.length) % tracks.length; startTrack(playing); });
    document.getElementById('mp-next').addEventListener('click', () => { cur = (cur + 1) % tracks.length; startTrack(playing); });
    renderList(); drawVis();
  </script>
</body>
</html>`;
  }

  if (sub === 'clock_app') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:600px;text-align:center;">
    <div class="hdr">
      <div style="text-align:left;"><h1>${safeTitle}</h1><div class="sub">Live Analog & World Clock</div></div>
      <div id="clk-date" class="sub" style="font-weight:700;"></div>
    </div>
    <canvas id="clk-face" width="220" height="220" style="margin:6px auto;display:block;"></canvas>
    <div id="clk-dig" style="font-size:2.6rem;font-weight:800;font-variant-numeric:tabular-nums;margin-bottom:14px;">00:00:00</div>
    <div id="clk-zones" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;"></div>
  </div>
  <script>
    const c = document.getElementById('clk-face'), ctx = c.getContext('2d');
    const zones = [['New York', 'America/New_York'], ['London', 'Europe/London'], ['Mumbai', 'Asia/Kolkata'], ['Tokyo', 'Asia/Tokyo']];
    function tick() {
      const now = new Date();
      document.getElementById('clk-dig').textContent = now.toLocaleTimeString();
      document.getElementById('clk-date').textContent = now.toDateString();
      document.getElementById('clk-zones').innerHTML = zones.map(([n, tz]) => '<div style="padding:10px;border-radius:10px;background:${bg};border:1px solid ${border};"><div class="sub">' + n + '</div><strong>' + now.toLocaleTimeString([], { timeZone: tz, hour: '2-digit', minute: '2-digit' }) + '</strong></div>').join('');
      ctx.clearRect(0, 0, 220, 220);
      ctx.save(); ctx.translate(110, 110);
      ctx.fillStyle = '${theme.inputBg}'; ctx.strokeStyle = '${state.primaryColor}'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const s = now.getSeconds(), m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
      const hand = (ang, len, w, col) => {
        ctx.save(); ctx.rotate(ang); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -len); ctx.stroke(); ctx.restore();
      };
      hand((h / 12) * Math.PI * 2, 52, 5, '${theme.text}');
      hand((m / 60) * Math.PI * 2, 74, 3.5, '${theme.text}');
      hand((s / 60) * Math.PI * 2, 84, 2, '${state.accentColor}');
      ctx.restore();
    }
    setInterval(tick, 1000); tick();
  </script>
</body>
</html>`;
  }

  if (sub === 'typing_test') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:680px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Real-Time WPM & Accuracy Speed Test</div></div>
      <div style="display:flex;gap:12px;font-weight:800;">
        <span id="wpm">0 WPM</span>
        <span id="acc" style="color:${state.accentColor};">100%</span>
        <button type="button" id="tt-new" class="btn primary">New Text</button>
      </div>
    </div>
    <div id="tt-target" style="padding:16px;border-radius:12px;background:${bg};border:1px solid ${border};font-size:1.1rem;line-height:1.7;margin-bottom:12px;"></div>
    <textarea id="tt-in" rows="3" style="width:100%;" placeholder="Start typing the text above..."></textarea>
  </div>
  <script>
    const samples = [
      'Speed and accuracy improve every day when you keep your hands relaxed on the home row.',
      'Building interactive 3D games and responsive web apps in the browser feels instantaneous.',
      'Clean typography and calm negative space make every digital product easier to explore.'
    ];
    let target = samples[0], startTs = 0;
    const targetEl = document.getElementById('tt-target'), inEl = document.getElementById('tt-in');
    function resetText() {
      target = samples[Math.floor(Math.random() * samples.length)];
      inEl.value = ''; startTs = 0;
      document.getElementById('wpm').textContent = '0 WPM';
      document.getElementById('acc').textContent = '100%';
      render('');
    }
    function render(typed) {
      let html = '', ok = 0;
      for (let i = 0; i < target.length; i++) {
        const ch = target[i];
        if (i < typed.length) {
          const good = typed[i] === ch; if (good) ok++;
          html += '<span style="color:' + (good ? '#10b981' : '#ef4444') + ';font-weight:700;">' + ch + '</span>';
        } else {
          html += '<span style="opacity:0.7;">' + ch + '</span>';
        }
      }
      targetEl.innerHTML = html;
      if (typed.length > 0 && startTs > 0) {
        const mins = Math.max(0.02, (Date.now() - startTs) / 60000);
        document.getElementById('wpm').textContent = Math.round((typed.length / 5) / mins) + ' WPM';
        document.getElementById('acc').textContent = Math.round((ok / typed.length) * 100) + '%';
      }
    }
    inEl.addEventListener('input', () => {
      if (!startTs && inEl.value.length > 0) startTs = Date.now();
      render(inEl.value);
    });
    document.getElementById('tt-new').addEventListener('click', resetText);
    resetText();
  </script>
</body>
</html>`;
  }

  if (sub === 'color_studio') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:700px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Interactive 5-Swatch Palette & CSS Gradient Lab</div></div>
      <div style="display:flex;gap:8px;">
        <button type="button" id="pal-gen" class="btn primary">Generate Palette</button>
        <button type="button" id="pal-cp" class="btn">Copy CSS</button>
      </div>
    </div>
    <div id="grad-prev" style="height:88px;border-radius:14px;border:1px solid ${border};margin-bottom:14px;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,0.4);">Live Gradient Preview</div>
    <div id="swatches" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;"></div>
  </div>
  <script>
    let cols = ['#2563eb', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
    function randHex() { return '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); }
    function render() {
      document.getElementById('grad-prev').style.background = 'linear-gradient(135deg, ' + cols[0] + ', ' + cols[1] + ', ' + cols[4] + ')';
      document.getElementById('swatches').innerHTML = cols.map((c, i) => '<button type="button" class="btn sw" data-i="' + i + '" style="padding:0;overflow:hidden;border-radius:12px;"><div style="height:84px;background:' + c + ';"></div><div style="padding:8px;font-family:monospace;font-weight:700;">' + c.toUpperCase() + '</div></button>').join('');
      document.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => {
        navigator.clipboard?.writeText(cols[Number(b.dataset.i)]);
        b.lastChild.textContent = 'COPIED';
      }));
    }
    document.getElementById('pal-gen').addEventListener('click', () => { cols = cols.map(() => randHex()); render(); });
    document.getElementById('pal-cp').addEventListener('click', (e) => {
      navigator.clipboard?.writeText('linear-gradient(135deg, ' + cols.join(', ') + ')');
      e.target.textContent = 'Copied!'; setTimeout(() => { e.target.textContent = 'Copy CSS'; }, 1200);
    });
    render();
  </script>
</body>
</html>`;
  }

  if (sub === 'portfolio_site') {
    const rawP = state.rawPrompt || '';
    const isFood = /\b(restaurant|cafe|coffee|bakery|food|pizza|kitchen|menu|bistro|dining)\b/i.test(rawP);
    const isCarSite = !isFood && /\b(car|supercar|hypercar|automotive|vehicle|garage|motor|lamborghini|ferrari|porsche|bmw|showroom)\b/i.test(rawP);
    const isLuxe = !isFood && /\b(luxury|watch|jewelry|fragrance|couture|boutique|fashion|sneaker|supercar)\b/i.test(rawP);
    const isArchitect = !isFood && !isLuxe && /\b(architect|brutalist|editorial|gallery|real estate|minimal|design|agency)\b/i.test(rawP);
    const isBotanical = !isFood && !isLuxe && !isArchitect && /\b(botanical|spa|wellness|organic|yoga|tea|skincare|plant|floral)\b/i.test(rawP);
    const isShop = isLuxe || /\b(e-?commerce|store|shop|product|gear)\b/i.test(rawP);

    const siteVariant = isFood
      ? 'editorial_culinary'
      : isLuxe
        ? 'obsidian_luxe'
        : isArchitect
          ? 'swiss_brutalist'
          : isBotanical
            ? 'botanical_organic'
            : 'cyber_bento';

    const displayFont = isFood || isBotanical
      ? `'Fraunces', Georgia, serif`
      : isLuxe
        ? `'Cormorant Garamond', Georgia, serif`
        : isArchitect
          ? `'Syne', sans-serif`
          : `'Outfit', 'Plus Jakarta Sans', sans-serif`;
    const cardRadius = isArchitect ? '4px' : isBotanical ? '22px' : isLuxe ? '8px' : '16px';
    const domainTag = isFood
      ? 'WOOD-FIRED KITCHEN & ROASTERY'
      : isCarSite
        ? 'EXOTIC AUTOMOTIVE GALLERY & ATELIER'
        : isLuxe
          ? 'ATELIER HOROLOGY & OBJECTS'
          : isArchitect
            ? 'SPATIAL ARCHITECTURE / MONOGRAPH'
            : isBotanical
              ? 'BOTANICAL APOTHECARY & SANCTUARY'
              : 'DIGITAL PRODUCT ARCHITECTURE';
    const heroHeadline = isFood
      ? `${safeTitle} — Seasonal Fire & Craft`
      : isCarSite
        ? `${safeTitle} · Sculpted Aerodynamics`
        : isLuxe
          ? `${safeTitle} · Precision in Form`
          : isArchitect
            ? `${safeTitle}: Built Structures`
            : isBotanical
              ? `${safeTitle} — Pure Botanical Ritual`
              : safeTitle;
    const heroBody = isFood
      ? 'Seasonal wood-fired plates, fermented sourdough crusts, and single-origin espresso prepared daily in an intimate open dining room.'
      : isCarSite
        ? 'Carbon-monocoque hypercars, active aero chassis packages, and numbered coachbuilt commissions presented in an interactive 3D showroom.'
        : isLuxe
          ? 'Brushed Grade-5 titanium, domed sapphire crystal, and hand-finished mechanisms crafted in numbered small runs.'
          : isArchitect
            ? 'Monolithic concrete, timber daylight atriums, and modular adaptive reuse studios designed with Swiss structural discipline.'
            : isBotanical
              ? 'Cold-pressed botanical distillations, mineral clay treatments, and serene breathwork suites framed by living greenery.'
              : 'High-contrast modular systems, spatial frontend interfaces, and resilient full-stack engineering crafted for velocity.';

    const itemsJson = JSON.stringify(
      isFood
        ? [
            { id: 1, name: 'Charred Saffron Focaccia', tag: 'Starters', price: 14, desc: 'Wood-fired rosemary dough, whipped ricotta, preserved lemon oil.' },
            { id: 2, name: 'Black Truffle Margherita', tag: 'Mains', price: 24, desc: '72-hour fermented crust, buffalo mozzarella, roasted forest fungi.' },
            { id: 3, name: 'Cardamom Citrus Cold Brew', tag: 'Drinks', price: 7, desc: 'Single-origin Ethiopian roast steeped 18 hours over blood orange ice.' },
            { id: 4, name: 'Burnt Basque Tart', tag: 'Dessert', price: 12, desc: 'Caramelized vanilla bean custard with flaky sea-salt honeycomb.' },
          ]
        : isCarSite
          ? [
              { id: 1, name: 'V12 Stradale Monocoque', tag: 'Hypercar', price: 485000, desc: 'Naturally aspirated V12 powerplant, forged carbon aero splitter, and ceramic brakes.' },
              { id: 2, name: 'Apex GT3 Track Spec', tag: 'Track', price: 325000, desc: 'Lightweight titanium exhaust, telemetry cockpit, and center-lock magnesium wheels.' },
              { id: 3, name: 'Corsa Spider Open-Top', tag: 'Grand Tourer', price: 298000, desc: 'Hand-stitched Alcantara cabin with active rear steering and carbon diffuser.' },
              { id: 4, name: 'Atelier Carbon Trim Kit', tag: 'Bespoke', price: 18500, desc: 'Factory-calibrated dry carbon wing, forged calipers, and numbered plaque.' },
            ]
          : isLuxe
            ? [
                { id: 1, name: 'Chrono Titanium 40mm', tag: 'Timepieces', price: 1290, desc: 'Grade-5 brushed titanium case with sapphire exhibition caseback.' },
                { id: 2, name: 'Noir Onyx Signet', tag: 'Jewelry', price: 340, desc: 'Hand-beveled 925 sterling silver set with matte cut onyx.' },
                { id: 3, name: 'Monolith Leather Weekender', tag: 'Carry', price: 680, desc: 'Full-grain Italian vegetable-tanned leather with brass hardware.' },
                { id: 4, name: 'Ambre Fumée Extrait 50ml', tag: 'Scent', price: 215, desc: 'Small-batch aged resin, smoked cedarwood, and dry Sicilian bergamot.' },
              ]
            : isArchitect
              ? [
                  { id: 1, name: '01 · Zurich Pavilion Grid', tag: 'Civic', price: 2026, desc: 'Exposed board-formed concrete cantilever overlooking terraced lawns.' },
                  { id: 2, name: '02 · Basalt Loft Adaptive', tag: 'Housing', price: 2026, desc: 'Double-height acoustic timber core inserted into a 1920s foundry.' },
                  { id: 3, name: '03 · Daylight Modular Wing', tag: 'Cultural', price: 2026, desc: 'Clerestory sawtooth roof lighting calibrated for sculpture galleries.' },
                  { id: 4, name: '04 · Alpine Thermal Bath', tag: 'Hospitality', price: 2026, desc: 'Quarried quartzite pools framing mist-covered pine ridges.' },
                ]
              : isBotanical
                ? [
                    { id: 1, name: 'Hinoki Cedar Elixir', tag: 'Apothecary', price: 48, desc: 'Steam-distilled cypress essence infused with wild camellia seed oil.' },
                    { id: 2, name: 'Thermal Stone Ritual (90m)', tag: 'Treatments', price: 145, desc: 'Warm river basalt therapy paired with cold-pressed vetiver balm.' },
                    { id: 3, name: 'Matcha Ceremonial Tin', tag: 'Botanicals', price: 36, desc: 'First-harvest Uji shade-grown leaves stone-milled to micro-fine velvet.' },
                    { id: 4, name: 'Linen & Sage Reed Diffuser', tag: 'Sanctuary', price: 54, desc: 'Slow-release ceramic vessel blending white sage and crushed fig leaf.' },
                  ]
                : isShop
                  ? [
                      { id: 1, name: 'Aero Studio Acoustics', tag: 'Audio', price: 189, desc: 'Planar magnetic wireless headphones with 42-hour battery & spatial DAC.' },
                      { id: 2, name: 'Chrono Titanium 40mm', tag: 'Wearables', price: 249, desc: 'Grade-5 brushed titanium case with sapphire crystal and luminous dial.' },
                      { id: 3, name: 'Ballistic Transit Pack', tag: 'Carry', price: 125, desc: 'Weatherproof 22L cordura pack with suspended 16-inch sleeve.' },
                      { id: 4, name: 'Anodized Desk Dock', tag: 'Workspace', price: 79, desc: 'CNC aluminum magnetic charging stand with woven USB-C.' },
                    ]
                  : [
                      { id: 1, name: 'Spatial Commerce Engine', tag: 'WebGL', price: 2026, desc: 'Real-time 3D configurator delivering sub-second interactive conversion.' },
                      { id: 2, name: 'Modular Design Tokens', tag: 'Systems', price: 2026, desc: 'Multi-brand accessible token architecture with live contrast telemetry.' },
                      { id: 3, name: 'Editorial Motion Core', tag: 'Frontend', price: 2026, desc: 'Fluid layout choreography engineered for responsive mobile fidelity.' },
                      { id: 4, name: 'Edge Telemetry Suite', tag: 'Product', price: 2026, desc: 'Live streaming instrumentation built for distributed engineering teams.' },
                    ]
    );

    const heroSvgArtwork = isFood
      ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Culinary artisan composition">
          <rect width="420" height="240" fill="#2b1810"/>
          <circle cx="210" cy="120" r="96" fill="#3f2317"/>
          <circle cx="210" cy="120" r="76" fill="#faf6ef" stroke="#c2410c" stroke-width="4"/>
          <circle cx="210" cy="120" r="56" fill="#f59e0b" opacity="0.22"/>
          <circle cx="192" cy="108" r="18" fill="#c2410c"/>
          <circle cx="228" cy="126" r="14" fill="#15803d"/>
          <circle cx="204" cy="140" r="11" fill="#eab308"/>
          <path d="M96 64 C96 112, 96 144, 96 184" stroke="#d6bfa9" stroke-width="4" stroke-linecap="round"/>
          <path d="M324 64 L324 184" stroke="#d6bfa9" stroke-width="4" stroke-linecap="round"/>
        </svg>`
      : isLuxe
        ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Precision timepiece geometry">
            <rect width="420" height="240" fill="#09090b"/>
            <rect x="176" y="10" width="68" height="220" rx="10" fill="#18181f" stroke="#d4af37" stroke-opacity="0.4"/>
            <circle cx="210" cy="120" r="76" fill="#121216" stroke="#d4af37" stroke-width="3.5"/>
            <circle cx="210" cy="120" r="64" fill="none" stroke="#d4af37" stroke-opacity="0.35" stroke-dasharray="3 7" stroke-width="2"/>
            <line x1="210" y1="120" x2="210" y2="74" stroke="#faf8f2" stroke-width="3.2" stroke-linecap="round"/>
            <line x1="210" y1="120" x2="248" y2="132" stroke="#d4af37" stroke-width="2.4" stroke-linecap="round"/>
            <circle cx="210" cy="120" r="5" fill="#d4af37"/>
          </svg>`
        : isArchitect
          ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Architectural elevation diagram">
              <rect width="420" height="240" fill="#141414"/>
              <path d="M40 190 H380 M60 60 H240 V190 H60 Z M200 95 H355 V190 H200 Z" stroke="#f4f1ea" stroke-width="2" fill="none"/>
              <rect x="85" y="88" width="90" height="72" fill="#e11d48" fill-opacity="0.88"/>
              <line x1="40" y1="38" x2="380" y2="38" stroke="#52525b" stroke-dasharray="4 4"/>
              <circle cx="322" cy="64" r="14" stroke="#e11d48" stroke-width="2" fill="none"/>
            </svg>`
          : isBotanical
            ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Botanical leaf emblem">
                <rect width="420" height="240" fill="#11221b"/>
                <circle cx="210" cy="120" r="82" fill="#173025" stroke="#84cc16" stroke-opacity="0.45" stroke-width="2"/>
                <path d="M210 185 C155 150, 148 86, 210 48 C272 86, 265 150, 210 185 Z" fill="#15803d" opacity="0.86"/>
                <path d="M210 56 V185 M210 112 L180 90 M210 138 L242 114" stroke="#edf5ee" stroke-width="2.5" stroke-linecap="round"/>
              </svg>`
            : `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Featured showcase artwork">
                <defs>
                  <linearGradient id="heroG" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="${state.primaryColor}" stop-opacity="0.92"/>
                    <stop offset="100%" stop-color="${state.accentColor}" stop-opacity="0.78"/>
                  </linearGradient>
                </defs>
                <rect width="420" height="240" fill="#090d1a"/>
                <circle cx="320" cy="65" r="78" fill="url(#heroG)" opacity="0.28"/>
                <rect x="44" y="42" width="204" height="154" rx="14" fill="#121a31" stroke="${state.primaryColor}" stroke-opacity="0.55"/>
                <rect x="66" y="68" width="118" height="12" rx="6" fill="#e2e8f0" opacity="0.9"/>
                <rect x="66" y="92" width="152" height="8" rx="4" fill="#64748b"/>
                <rect x="66" y="140" width="88" height="32" rx="8" fill="url(#heroG)"/>
                <circle cx="315" cy="130" r="52" fill="#121a31" stroke="${state.accentColor}" stroke-width="2.5"/>
                <path d="M292 132L308 146L340 110" stroke="${state.accentColor}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
              </svg>`;

    const isShowcase3d =
      !isFood &&
      (isLuxe ||
        isArchitect ||
        isShop ||
        /\b(3d|sketchfab|model|car|supercar|automotive|watch|product|showcase|studio|shoe|sneaker|helmet|furniture|camera|drone|bike|motorcycle|hardware|gadget|sculpture|interior)\b/i.test(rawP));

    const showcaseImportMap = isShowcase3d
      ? `<script type="importmap">
  {
    "imports": {
      "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
      "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
    }
  }
  </script>`
      : '';
    const siteHead = showcaseImportMap
      ? baseHead.replace(/<\/head>/i, `  ${showcaseImportMap}\n</head>`)
      : baseHead;

    const heroVisualPanel = isShowcase3d
      ? `<div id="nx-hero-stage" style="display:flex;flex-direction:column;gap:10px;">
          <div style="position:relative;width:100%;height:clamp(250px,36vw,340px);overflow:hidden;border-radius:${cardRadius};background:radial-gradient(circle at 50% 35%, ${state.primaryColor}22 0%, #090d1a 75%);border:1px solid ${border};">
            <canvas id="nx-showcase-canvas" class="nx-inline-3d" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span id="nx-3d-credit" class="sub" style="font-size:12px;">Interactive 3D Stage · Drag to orbit</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="nx-3d-spin" class="btn" style="padding:6px 12px;font-size:12px;">Auto-Spin: On</button>
              <button type="button" id="nx-3d-env" class="btn" style="padding:6px 12px;font-size:12px;">Studio Light</button>
            </div>
          </div>
        </div>`
      : heroSvgArtwork;

    const showcaseThreeModule = isShowcase3d
      ? `<script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

    const canvasEl = document.getElementById('nx-showcase-canvas');
    const creditEl = document.getElementById('nx-3d-credit');
    const spinBtn = document.getElementById('nx-3d-spin');
    const envBtn = document.getElementById('nx-3d-env');
    if (canvasEl) {
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch {}
      if (renderer) {
        const w = Math.max(260, canvasEl.clientWidth || 440);
        const h = Math.max(220, canvasEl.clientHeight || 320);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
        roomEnv.dispose();
        pmrem.dispose();

        const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 80);
        camera.position.set(2.9, 1.85, 3.3);
        const controls = new OrbitControls(camera, canvasEl);
        controls.enableDamping = true;
        controls.enablePan = false;
        controls.minDistance = 2.1;
        controls.maxDistance = 8.0;
        controls.target.set(0, 0.65, 0);
        controls.autoRotate = true;
        controls.autoRotateSpeed = 1.35;

        const keyLight = new THREE.DirectionalLight('#fff8eb', 2.4);
        keyLight.position.set(4.5, 6.5, 4.2);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        const rimLight = new THREE.DirectionalLight('${state.accentColor}', 1.15);
        rimLight.position.set(-4.2, 3.2, -3.5);
        const hemiLight = new THREE.HemisphereLight('#dbeafe', '#0f172a', 0.72);
        scene.add(keyLight, rimLight, hemiLight);

        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(1.78, 1.92, 0.08, 48),
          new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.72, roughness: 0.28 })
        );
        pedestal.position.y = -0.04;
        pedestal.receiveShadow = true;
        scene.add(pedestal);

        const stageRoot = new THREE.Group();
        scene.add(stageRoot);

        const fallbackGroup = new THREE.Group();
        const heroAccentMat = new THREE.MeshPhysicalMaterial({
          color: '${state.primaryColor}',
          metalness: 0.82,
          roughness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08
        });
        const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.86, roughness: 0.28 });
        const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0f172a', metalness: 0.15, roughness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.62 });

        if (${isCarSite ? 'true' : 'false'}) {
          const prof = new THREE.Shape();
          prof.moveTo(-1.45, 0.14); prof.lineTo(-1.42, 0.36);
          prof.quadraticCurveTo(-0.98, 0.5, -0.5, 0.52);
          prof.quadraticCurveTo(-0.14, 0.86, 0.3, 0.84);
          prof.quadraticCurveTo(0.84, 0.78, 1.32, 0.56);
          prof.lineTo(1.42, 0.3); prof.lineTo(1.3, 0.14); prof.closePath();
          const bGeo = new THREE.ExtrudeGeometry(prof, { depth: 1.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
          bGeo.center(); bGeo.rotateY(-Math.PI / 2);
          const bodyMesh = new THREE.Mesh(bGeo, heroAccentMat);
          bodyMesh.position.y = 0.48; bodyMesh.castShadow = true;
          const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 14), glassMat);
          cabin.scale.set(1.0, 0.52, 1.55); cabin.position.set(0, 0.7, 0.06);
          fallbackGroup.add(bodyMesh, cabin);
          [[-0.62, -0.84], [0.62, -0.84], [-0.62, 0.84], [0.62, 0.84]].forEach(([wx, wz]) => {
            const tire = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.09, 10, 20), darkMetalMat);
            tire.rotation.y = Math.PI / 2; tire.position.set(wx, 0.27, wz); tire.castShadow = true;
            fallbackGroup.add(tire);
          });
        } else if (${isLuxe ? 'true' : 'false'}) {
          const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.085, 20, 48), new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.92, roughness: 0.16 }));
          bezel.position.y = 1.05; bezel.castShadow = true;
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.14, 36), darkMetalMat);
          dial.rotation.x = Math.PI / 2; dial.position.y = 1.05;
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.05, 0.12), darkMetalMat);
          strap.position.y = 1.05; strap.castShadow = true;
          fallbackGroup.add(strap, dial, bezel);
        } else if (${isArchitect ? 'true' : 'false'}) {
          const slab1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 1.3), darkMetalMat);
          slab1.position.set(0, 0.92, 0); slab1.castShadow = true;
          const core = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.84, 0.85), new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.68 }));
          core.position.set(-0.22, 0.42, 0); core.castShadow = true;
          const volume = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.95), heroAccentMat);
          volume.position.set(0.36, 1.26, -0.05); volume.castShadow = true;
          fallbackGroup.add(slab1, core, volume);
        } else {
          const ring = new THREE.Mesh(new THREE.TorusKnotGeometry(0.55, 0.17, 128, 24), heroAccentMat);
          ring.position.y = 0.95; ring.castShadow = true;
          fallbackGroup.add(ring);
        }
        stageRoot.add(fallbackGroup);

        const draco = new DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
        const loader = new GLTFLoader();
        loader.setDRACOLoader(draco);
        let activeGlbGroup = null;
        let activeMixer = null;

        async function mountShowcaseGlb(buffer, meta = {}) {
          if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) return;
          try {
            const gltf = await new Promise((resolve, reject) => loader.parse(buffer.slice(0), '', resolve, reject));
            if (activeGlbGroup) { stageRoot.remove(activeGlbGroup); activeGlbGroup = null; }
            activeMixer = null;
            fallbackGroup.visible = false;
            const holder = new THREE.Group();
            const model = gltf.scene;
            holder.add(model);
            holder.updateMatrixWorld(true);
            const rawBox = new THREE.Box3().setFromObject(model);
            const rawSize = new THREE.Vector3();
            rawBox.getSize(rawSize);
            if (rawSize.lengthSq() > 1e-6) {
              if (${isCarSite ? 'true' : 'false'} && rawSize.x > rawSize.z * 1.18) {
                model.rotation.y += Math.PI / 2;
                holder.updateMatrixWorld(true);
              }
              const box2 = new THREE.Box3().setFromObject(model);
              const size2 = new THREE.Vector3();
              box2.getSize(size2);
              const s = 2.65 / Math.max(0.05, Math.max(size2.x, size2.y, size2.z));
              model.scale.multiplyScalar(s);
              holder.updateMatrixWorld(true);
              const box3 = new THREE.Box3().setFromObject(model);
              const ctr = new THREE.Vector3();
              box3.getCenter(ctr);
              model.position.set(-ctr.x, -box3.min.y, -ctr.z);
              controls.target.set(0, Math.min(1.1, Math.max(0.45, (box3.max.y - box3.min.y) * 0.45)), 0);
            }
            model.traverse((obj) => {
              if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                for (const m of mats) {
                  if (!m) continue;
                  if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
                  if ('envMapIntensity' in m) m.envMapIntensity = Math.max(1.0, m.envMapIntensity || 1);
                  m.needsUpdate = true;
                }
              }
            });
            if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
              activeMixer = new THREE.AnimationMixer(model);
              activeMixer.clipAction(gltf.animations[0]).play();
            }
            activeGlbGroup = holder;
            stageRoot.add(holder);
            if (creditEl && meta.name) {
              creditEl.textContent = meta.author
                ? '3D Model · ' + meta.name + ' by ' + meta.author
                : '3D Model · ' + meta.name;
            }
          } catch {}
        }

        window.addEventListener('message', (ev) => {
          const msg = ev && ev.data;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'NEXORA_INJECT_GLB_ASSETS' && msg.assets) {
            const pick = msg.assets.prop || msg.assets.vehicle || msg.assets.hero;
            if (pick && pick.buffer instanceof ArrayBuffer) mountShowcaseGlb(pick.buffer, pick.meta || {});
          } else if (msg.type === 'NEXORA_INJECT_GLB_SLOT' && msg.buffer instanceof ArrayBuffer) {
            mountShowcaseGlb(msg.buffer, msg.meta || {});
          }
        });
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'NEXORA_REQUEST_GLB_ASSETS' }, '*');
          }
        } catch {}

        spinBtn?.addEventListener('click', () => {
          controls.autoRotate = !controls.autoRotate;
          spinBtn.textContent = controls.autoRotate ? 'Auto-Spin: On' : 'Auto-Spin: Off';
        });
        let warmStudio = true;
        envBtn?.addEventListener('click', () => {
          warmStudio = !warmStudio;
          keyLight.color.set(warmStudio ? '#fff8eb' : '#93c5fd');
          keyLight.intensity = warmStudio ? 2.4 : 1.75;
          rimLight.intensity = warmStudio ? 1.15 : 2.1;
          envBtn.textContent = warmStudio ? 'Studio Light' : 'Noir Rim';
        });

        const resizeStage = () => {
          const nw = canvasEl.clientWidth || 320;
          const nh = canvasEl.clientHeight || 280;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh, false);
        };
        window.addEventListener('resize', resizeStage);

        const clock = new THREE.Clock();
        const renderStage = () => {
          const dt = Math.min(0.05, clock.getDelta());
          if (activeMixer) activeMixer.update(dt);
          controls.update();
          renderer.render(scene, camera);
          requestAnimationFrame(renderStage);
        };
        renderStage();
      }
    }
  </script>`
      : '';

    return `${siteHead}
<body class="fullbleed-site site-${siteVariant}">
  <style>
    body.fullbleed-site {
      padding: 0;
      display: block;
    }
    body.fullbleed-site h1, body.fullbleed-site h2, body.fullbleed-site h3 {
      font-family: ${displayFont};
    }
    body.fullbleed-site .btn, body.fullbleed-site input, body.fullbleed-site article, body.fullbleed-site form, body.fullbleed-site .hero-art-box {
      border-radius: ${cardRadius};
    }
    .site-topbar {
      position: sticky; top: 0; z-index: 40;
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
      padding: 14px clamp(16px, 4vw, 48px); border-bottom: 1px solid ${border}; background: ${card};
      width: 100%; min-width: 0;
    }
    .site-brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.04rem; font-family: ${displayFont}; letter-spacing: -0.01em; min-width: 0; flex: 1 1 auto; }
    .site-brand svg { flex-shrink: 0; }
    .site-brand span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .site-nav { display: flex; gap: 24px; font-size: 13.5px; font-weight: 600; color: ${muted}; flex-shrink: 0; }
    .site-nav a { color: inherit; text-decoration: none; white-space: nowrap; flex-shrink: 0; border-bottom: 1px solid transparent; padding: 4px 0; transition: color 0.15s ease, border-color 0.15s ease; }
    .site-nav a:hover { color: ${text}; border-bottom-color: ${state.primaryColor}; }
    .site-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .mobile-menu-btn { display: none; padding: 8px 10px; }
    .mobile-drawer {
      padding: 12px 18px 16px; border-bottom: 1px solid ${border}; background: ${card};
      display: flex; flex-direction: column; gap: 8px;
    }
    .mobile-drawer[hidden] { display: none; }
    .mobile-drawer a {
      color: ${text}; text-decoration: none; font-weight: 600; font-size: 14px;
      padding: 10px 12px; border-radius: ${cardRadius}; border: 1px solid ${border}; min-height: 44px; display: flex; align-items: center;
    }
    .site-hero-band {
      width: 100%; border-bottom: 1px solid ${border};
      background: ${isArchitect ? 'transparent' : `radial-gradient(circle at 82% 20%, ${state.primaryColor}22 0%, transparent 56%)`};
    }
    .site-hero {
      max-width: 1200px; margin: 0 auto;
      display: grid; grid-template-columns: ${isLuxe || isArchitect || isShowcase3d ? 'minmax(0, 1.15fr) minmax(0, 0.95fr)' : 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))'};
      gap: clamp(20px, 4vw, 44px); align-items: center; padding: clamp(28px, 5vw, 62px) clamp(16px, 4vw, 48px);
    }
    .site-main { max-width: 1200px; margin: 0 auto; padding: clamp(24px, 4vw, 48px) clamp(16px, 4vw, 48px); min-width: 0; }
    .site-grid {
      display: grid;
      grid-template-columns: ${isArchitect ? 'repeat(auto-fit, minmax(min(250px, 100%), 1fr))' : 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))'};
      gap: ${isArchitect ? '0px' : '18px'};
      margin-bottom: 32px;
      ${isArchitect ? `border-top: 1px solid ${border}; border-left: 1px solid ${border};` : ''}
    }
    .site-card {
      padding: 20px; background: ${card};
      border: 1px solid ${border};
      ${isArchitect ? 'border-top: none; border-left: none; border-radius: 0 !important;' : `border-radius: ${cardRadius};`}
      display: flex; flex-direction: column; justify-content: space-between; gap: 14px;
    }
    .site-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr)); gap: 12px; }
    @media (max-width: 768px) {
      .site-topbar { padding: 12px 14px; gap: 8px; }
      .site-brand { font-size: 0.92rem; gap: 8px; }
      #bag-toggle { padding: 8px 10px; font-size: 12px; }
      .site-hero { grid-template-columns: 1fr; padding: 24px 16px; gap: 20px; }
      .site-main { padding: 20px 16px; }
      .site-nav { display: none; }
      #theme-toggle-desktop { display: none; }
      .mobile-menu-btn { display: inline-flex; }
    }
  </style>

  <header class="site-topbar">
    <div class="site-brand">
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="${isArchitect ? '3' : '9'}" fill="${state.primaryColor}"/>
        <path d="M9 21L16 9L23 21H9Z" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="16" cy="17" r="2.2" fill="${state.accentColor}"/>
      </svg>
      <span>${safeTitle}</span>
    </div>
    <nav class="site-nav" aria-label="Primary navigation">
      <a href="#catalog">${isFood ? 'Tasting Menu' : isShop ? 'Collection' : isArchitect ? 'Monographs' : isBotanical ? 'Rituals' : 'Selected Work'}</a>
      <a href="#catalog">Curated Index</a>
      <a href="#inquiry">${isFood ? 'Reservations' : isShop ? 'Private Client' : isBotanical ? 'Book Suite' : 'Inquire'}</a>
    </nav>
    <div class="site-actions">
      <button type="button" id="theme-toggle-desktop" class="btn" aria-label="Toggle Light or Dark Theme" title="Toggle Theme">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      </button>
      <button type="button" id="bag-toggle" class="btn primary">${isShop || isFood || isBotanical ? 'Order Bag (0)' : 'Saved Briefs (0)'}</button>
      <button type="button" id="nav-toggle" class="btn mobile-menu-btn" aria-label="Open Menu" aria-expanded="false">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
    </div>
  </header>

  <div id="mobile-drawer" class="mobile-drawer" hidden>
    <a href="#catalog" class="drawer-link">${isFood ? 'Browse Menu' : isShop ? 'Explore Collection' : 'Selected Index'}</a>
    <a href="#inquiry" class="drawer-link">${isFood ? 'Reserve Table' : isShop ? 'Concierge' : 'Start Conversation'}</a>
    <button type="button" id="theme-toggle-mobile" class="btn">Switch Light / Dark Theme</button>
  </div>

  <div class="site-hero-band">
    <section class="site-hero">
      <div>
        <div class="mono" style="font-size:0.75rem;font-weight:700;letter-spacing:.12em;color:${state.accentColor};">${domainTag}</div>
        <h1 style="font-size:clamp(2rem,4.8vw,3.35rem);line-height:1.06;margin:12px 0 16px;">${heroHeadline}</h1>
        <p class="sub" style="font-size:1rem;line-height:1.65;margin:0 0 24px;max-width:540px;">${heroBody}</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <a href="#catalog" class="btn primary" style="text-decoration:none;padding:11px 22px;">${isFood ? 'View Menu' : isShop ? 'Shop Collection' : isBotanical ? 'Explore Rituals' : 'View Index'}</a>
          <a href="#inquiry" class="btn" style="text-decoration:none;padding:11px 22px;">${isFood ? 'Book a Table' : 'Request Consultation'}</a>
        </div>
      </div>
      <div class="hero-art-box" style="padding:14px;background:${card};border:1px solid ${border};">
        ${heroVisualPanel}
      </div>
    </section>
  </div>

  <main id="catalog" class="site-main">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px;">
      <div id="cat-tabs" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
      <input id="site-search" type="search" placeholder="Search ${isFood ? 'dishes' : isShop ? 'pieces' : 'entries'}..." style="min-width:0;flex:1 1 200px;max-width:300px;padding:9px 14px;font-size:13px;" />
    </div>
    <div id="site-grid" class="site-grid"></div>

    <div id="bag-panel" style="display:none;margin-bottom:28px;padding:18px;border-radius:${cardRadius};background:${card};border:1px solid ${state.primaryColor};">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <strong>${isShop || isFood || isBotanical ? 'Your Active Order' : 'Saved Briefs'}</strong>
        <button type="button" id="bag-clear" class="btn">Clear All</button>
      </div>
      <div id="bag-items" style="display:grid;gap:8px;"></div>
      <div id="bag-total" class="mono" style="margin-top:12px;font-weight:700;text-align:right;color:${state.accentColor};"></div>
    </div>

    <form id="inquiry" style="padding:24px;background:${card};border:1px solid ${border};display:grid;gap:14px;">
      <div>
        <strong style="font-size:1.15rem;font-family:${displayFont};">${isFood ? 'Reserve a Table' : isShop ? 'Private Concierge & Orders' : 'Commission or Studio Inquiry'}</strong>
        <div class="sub" style="margin-top:4px;">Instant confirmation stored locally in your browser session.</div>
      </div>
      <div class="site-form-grid">
        <input id="cf-name" type="text" placeholder="Full name" required />
        <input id="cf-email" type="email" placeholder="you@example.com" required />
        <input id="cf-note" type="text" placeholder="${isFood ? 'Guests & preferred seating time' : 'Brief scope or piece reference'}" />
      </div>
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <button type="submit" class="btn primary">Submit Request</button>
        <span id="cf-msg" class="sub" style="font-weight:600;color:${state.accentColor};"></span>
      </div>
    </form>
  </main>

  ${showcaseThreeModule}
  <script>
    const catalog = ${itemsJson};
    const isCommerce = ${isShop || isFood || isBotanical ? 'true' : 'false'};
    const tags = ['All', ...Array.from(new Set(catalog.map(x => x.tag)))];
    let activeTag = 'All';
    let bag = JSON.parse(__nxStore.get('nx_site_bag', '[]'));

    const tabsEl = document.getElementById('cat-tabs');
    const gridEl = document.getElementById('site-grid');
    const searchEl = document.getElementById('site-search');
    const bagPanel = document.getElementById('bag-panel');
    const mobileDrawer = document.getElementById('mobile-drawer');
    const navToggle = document.getElementById('nav-toggle');

    function handleThemeSwitch() {
      const next = window.__nxToggleTheme();
      window.__nxToast('Switched to ' + next + ' theme');
    }
    document.getElementById('theme-toggle-desktop')?.addEventListener('click', handleThemeSwitch);
    document.getElementById('theme-toggle-mobile')?.addEventListener('click', () => {
      handleThemeSwitch();
      if (mobileDrawer) mobileDrawer.hidden = true;
      navToggle?.setAttribute('aria-expanded', 'false');
    });
    navToggle?.addEventListener('click', () => {
      const opening = mobileDrawer.hidden;
      mobileDrawer.hidden = !opening;
      navToggle.setAttribute('aria-expanded', String(opening));
    });
    document.querySelectorAll('.drawer-link').forEach(link => link.addEventListener('click', () => {
      if (mobileDrawer) mobileDrawer.hidden = true;
      navToggle?.setAttribute('aria-expanded', 'false');
    }));

    function syncBagUI() {
      const totalQty = bag.reduce((s, b) => s + b.qty, 0);
      const totalCost = bag.reduce((s, b) => s + b.qty * b.price, 0);
      document.getElementById('bag-toggle').textContent = (isCommerce ? 'Order Bag (' : 'Saved Briefs (') + totalQty + ')';
      const itemsEl = document.getElementById('bag-items');
      itemsEl.innerHTML = bag.length === 0
        ? '<div class="sub">Nothing added yet. Pick any item above.</div>'
        : bag.map(b => '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid ${border};"><span><strong>' + b.name + '</strong> <span class="sub">× ' + b.qty + '</span></span><div style="display:flex;gap:6px;align-items:center;"><button type="button" class="btn qbtn" data-id="' + b.id + '" data-d="-1">-</button><button type="button" class="btn qbtn" data-id="' + b.id + '" data-d="1">+</button></div></div>').join('');
      document.getElementById('bag-total').textContent = isCommerce && bag.length > 0 ? 'Subtotal: $' + totalCost.toFixed(2) : '';
      itemsEl.querySelectorAll('.qbtn').forEach(btn => btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id), d = Number(btn.dataset.d);
        bag = bag.map(x => x.id === id ? { ...x, qty: x.qty + d } : x).filter(x => x.qty > 0);
        __nxStore.set('nx_site_bag', JSON.stringify(bag)); syncBagUI();
      }));
    }

    function renderCatalog() {
      tabsEl.innerHTML = tags.map(t => '<button type="button" class="btn ' + (t === activeTag ? 'primary' : '') + ' tbtn" data-t="' + t + '">' + t + '</button>').join('');
      tabsEl.querySelectorAll('.tbtn').forEach(b => b.addEventListener('click', () => { activeTag = b.dataset.t; renderCatalog(); }));
      const q = (searchEl.value || '').toLowerCase();
      const shown = catalog.filter(it => (activeTag === 'All' || it.tag === activeTag) && (!q || it.name.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q)));
      gridEl.innerHTML = shown.map((it) =>
        '<article class="site-card">' +
          '<div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid ${border};">' +
              '<span class="mono" style="font-size:12px;color:${state.accentColor};font-weight:700;letter-spacing:.06em;text-transform:uppercase;">' + it.tag + '</span>' +
              '<span class="mono" style="font-weight:800;font-size:1.05rem;">' + (isCommerce ? '$' + it.price : it.price) + '</span>' +
            '</div>' +
            '<h3 style="margin:0 0 8px;font-size:1.14rem;">' + it.name + '</h3>' +
            '<p class="sub" style="margin:0;line-height:1.58;">' + it.desc + '</p>' +
          '</div>' +
          '<button type="button" class="btn add-item" data-id="' + it.id + '">' + (isCommerce ? 'Add to Order' : 'Save to Brief') + '</button>' +
        '</article>'
      ).join('');
      gridEl.querySelectorAll('.add-item').forEach(b => b.addEventListener('click', () => {
        const id = Number(b.dataset.id);
        const item = catalog.find(x => x.id === id);
        if (!item) return;
        const ex = bag.find(x => x.id === id);
        if (ex) ex.qty += 1; else bag.push({ id: item.id, name: item.name, price: item.price, qty: 1 });
        __nxStore.set('nx_site_bag', JSON.stringify(bag)); syncBagUI();
        window.__nxToast('Added ' + item.name);
        b.textContent = 'Added!';
        setTimeout(() => { b.textContent = isCommerce ? 'Add to Order' : 'Save to Brief'; }, 800);
      }));
    }

    document.getElementById('bag-toggle').addEventListener('click', () => {
      bagPanel.style.display = bagPanel.style.display === 'none' ? 'block' : 'none';
    });
    document.getElementById('bag-clear').addEventListener('click', () => {
      bag = []; __nxStore.set('nx_site_bag', '[]'); syncBagUI();
      window.__nxToast('Cleared selection');
    });
    searchEl.addEventListener('input', renderCatalog);
    document.getElementById('inquiry').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('cf-name').value.trim();
      const ref = String(Date.now()).slice(-5);
      document.getElementById('cf-msg').textContent = 'Confirmed for ' + name + ' — reference #' + ref;
      window.__nxToast('Request #' + ref + ' confirmed');
      e.target.reset();
    });
    renderCatalog(); syncBagUI();
  </script>
</body>
</html>`;
  }

  if (state.category === 'calculator') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:520px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Scientific & History Calculator</div></div>
      <button type="button" id="clear-hist" class="btn">Clear History</button>
    </div>
    <div style="background:${bg};border:1px solid ${border};border-radius:14px;padding:16px;text-align:right;margin-bottom:14px;">
      <div id="expr" style="font-size:13px;color:${muted};min-height:18px;"></div>
      <div id="disp" style="font-size:2.1rem;font-weight:800;font-variant-numeric:tabular-nums;overflow-x:auto;">0</div>
    </div>
    <div id="pad" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;"></div>
    <div style="margin-top:16px;border-top:1px solid ${border};padding-top:12px;">
      <div class="sub" style="margin-bottom:6px;font-weight:700;">History</div>
      <div id="hist" style="max-height:140px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;font-size:13px;"></div>
    </div>
  </div>
  <script>
    const disp = document.getElementById('disp');
    const exprEl = document.getElementById('expr');
    const histEl = document.getElementById('hist');
    const pad = document.getElementById('pad');
    let current = '0';
    let history = JSON.parse(__nxStore.get('nx_calc_hist', '[]'));
    const keys = ['sin','cos','sqrt','C','7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+'];
    function renderHist() {
      histEl.innerHTML = history.slice(0, 12).map((h) => '<div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:8px;background:${bg};"><span>' + h.q + '</span><strong>' + h.a + '</strong></div>').join('') || '<div style="color:${muted}">No calculations yet</div>';
    }
    function evalSafe(str) {
      const cleaned = str.replace(/sin\\(/g,'Math.sin(').replace(/cos\\(/g,'Math.cos(').replace(/sqrt\\(/g,'Math.sqrt(');
      if (!/^[0-9+\\-*/().\\sMathsincoqr]+$/.test(cleaned)) throw new Error('Invalid');
      return Function('"use strict";return (' + cleaned + ')')();
    }
    function press(k) {
      if (k === 'C') { current = '0'; exprEl.textContent = ''; }
      else if (k === '=') {
        try {
          const res = Number(evalSafe(current).toFixed(8));
          exprEl.textContent = current + ' =';
          history.unshift({ q: current, a: res });
          __nxStore.set('nx_calc_hist', JSON.stringify(history.slice(0, 20)));
          current = String(res);
          renderHist();
        } catch { current = 'Error'; }
      } else if (k === 'sin' || k === 'cos' || k === 'sqrt') {
        current = (current === '0' ? '' : current) + k + '(';
      } else {
        current = current === '0' && k !== '.' ? k : current + k;
      }
      disp.textContent = current;
    }
    keys.forEach((k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = k === '=' ? 'btn primary' : 'btn';
      b.style.padding = '14px 8px'; b.style.fontSize = '15px'; b.textContent = k;
      b.addEventListener('click', () => press(k));
      pad.appendChild(b);
    });
    document.getElementById('clear-hist').addEventListener('click', () => {
      history = []; __nxStore.del('nx_calc_hist'); renderHist();
    });
    renderHist();
  </script>
</body>
</html>`;
  }

  if (sub === 'piano') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:740px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Interactive Web Audio Synthesizer Keyboard</div></div>
      <select id="wave"><option value="triangle">Warm Electric</option><option value="sine">Soft Grand</option><option value="sawtooth">Lead Synth</option><option value="square">Chiptune</option></select>
    </div>
    <div id="keys" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:18px 0;"></div>
    <div id="note-log" class="sub" style="text-align:center;">Tap keys or press A S D F G H J K on your keyboard</div>
  </div>
  <script>
    const notes = [
      { n: 'C4', f: 261.63, k: 'a' }, { n: 'D4', f: 293.66, k: 's' },
      { n: 'E4', f: 329.63, k: 'd' }, { n: 'F4', f: 349.23, k: 'f' },
      { n: 'G4', f: 392.00, k: 'g' }, { n: 'A4', f: 440.00, k: 'h' },
      { n: 'B4', f: 493.88, k: 'j' }, { n: 'C5', f: 523.25, k: 'k' }
    ];
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let actx = null;
    function playNote(note) {
      if (!AudioCtx) return;
      if (!actx) actx = new AudioCtx();
      if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = document.getElementById('wave').value;
      o.frequency.value = note.f;
      g.gain.setValueAtTime(0.18, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.55);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.56);
      document.getElementById('note-log').textContent = 'Playing: ' + note.n + ' (' + Math.round(note.f) + ' Hz)';
    }
    const keysEl = document.getElementById('keys');
    notes.forEach((note) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn';
      b.style.cssText = 'width:68px;height:160px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:14px;font-weight:800;';
      b.innerHTML = '<span>' + note.n + '</span><small style="opacity:.6">' + note.k.toUpperCase() + '</small>';
      b.addEventListener('pointerdown', () => { playNote(note); b.style.background = '${state.primaryColor}'; b.style.color = '#fff'; });
      b.addEventListener('pointerup', () => { b.style.background = ''; b.style.color = ''; });
      keysEl.appendChild(b);
    });
    window.addEventListener('keydown', (e) => {
      const hit = notes.find((x) => x.k === e.key.toLowerCase());
      if (hit) playNote(hit);
    });
  </script>
</body>
</html>`;
  }

  if (state.category === 'beatmaker') {
    return `${baseHead}
<body>
  <div class="shell">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">16-Step Web Audio Drum & Synth Sequencer</div></div>
      <div style="display:flex;gap:8px;align-items:center;">
        <label style="font-size:12px;">BPM <input id="bpm" type="number" min="60" max="180" value="116" style="width:72px;" /></label>
        <button type="button" id="play-btn" class="btn primary">Play Beat</button>
        <button type="button" id="clr-btn" class="btn">Clear</button>
      </div>
    </div>
    <div id="grid" style="display:flex;flex-direction:column;gap:8px;overflow-x:auto;"></div>
  </div>
  <script>
    const tracks = [
      { name: 'Kick', freq: 58, type: 'sine', pattern: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
      { name: 'Snare', freq: 210, type: 'triangle', pattern: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      { name: 'Hi-Hat', freq: 920, type: 'square', pattern: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,1] },
      { name: 'Bass', freq: 110, type: 'sawtooth', pattern: [1,0,0,1,0,0,1,0,1,0,0,1,0,1,0,0] }
    ];
    const saved = __nxStore.get('nx_beat_grid', '');
    if (saved) {
      try { const p = JSON.parse(saved); tracks.forEach((t, i) => { if (Array.isArray(p[i])) t.pattern = p[i]; }); } catch {}
    }
    const grid = document.getElementById('grid');
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let actx = null; let playing = false; let step = 0; let timer = null;
    function triggerNote(t) {
      if (!AudioCtx) return;
      if (!actx) actx = new AudioCtx();
      if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(); const g = actx.createGain();
      o.type = t.type; o.frequency.setValueAtTime(t.freq, actx.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, t.freq * 0.45), actx.currentTime + 0.14);
      g.gain.setValueAtTime(0.14, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.16);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.17);
    }
    function render() {
      grid.innerHTML = '';
      tracks.forEach((tr) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:72px repeat(16,minmax(26px,1fr));gap:4px;align-items:center;';
        const lbl = document.createElement('div'); lbl.textContent = tr.name; lbl.style.fontWeight = '700'; lbl.style.fontSize = '12px';
        row.appendChild(lbl);
        tr.pattern.forEach((on, si) => {
          const cell = document.createElement('button');
          cell.type = 'button';
          const isCur = playing && si === step;
          cell.style.cssText = 'height:34px;border-radius:6px;border:1px solid ' + (isCur ? '${state.accentColor}' : '${border}') + ';cursor:pointer;background:' + (on ? '${state.primaryColor}' : '${bg}') + ';opacity:' + (isCur ? '1' : '0.88');
          cell.addEventListener('click', () => {
            tr.pattern[si] = tr.pattern[si] ? 0 : 1;
            __nxStore.set('nx_beat_grid', JSON.stringify(tracks.map(x => x.pattern)));
            render();
          });
          row.appendChild(cell);
        });
        grid.appendChild(row);
      });
    }
    function tick() {
      tracks.forEach((tr) => { if (tr.pattern[step]) triggerNote(tr); });
      render();
      step = (step + 1) % 16;
    }
    document.getElementById('play-btn').addEventListener('click', (e) => {
      playing = !playing;
      e.target.textContent = playing ? 'Stop' : 'Play Beat';
      clearInterval(timer);
      if (playing) {
        const ms = (60 / Math.max(60, Number(document.getElementById('bpm').value) || 116) / 4) * 1000;
        tick(); timer = setInterval(tick, ms);
      } else { step = 0; render(); }
    });
    document.getElementById('clr-btn').addEventListener('click', () => {
      tracks.forEach(t => t.pattern.fill(0));
      __nxStore.set('nx_beat_grid', JSON.stringify(tracks.map(x => x.pattern)));
      render();
    });
    render();
  </script>
</body>
</html>`;
  }

  if (state.category === 'drawing' || state.category === 'photo_editor') {
    return `${baseHead}
<body>
  <div class="shell">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Interactive Canvas Studio with PNG Export</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input id="col" type="color" value="${state.primaryColor}" style="padding:2px;width:44px;height:36px;" />
        <label style="font-size:12px;">Size <input id="sz" type="range" min="2" max="36" value="8" /></label>
        <button type="button" id="sym-btn" class="btn">Mirror OFF</button>
        <button type="button" id="undo-btn" class="btn">Undo</button>
        <button type="button" id="clr-btn" class="btn">Clear</button>
        <button type="button" id="dl-btn" class="btn primary">Download PNG</button>
      </div>
    </div>
    <canvas id="art" width="840" height="460" style="width:100%;height:auto;border-radius:12px;border:1px solid ${border};background:#0f172a;touch-action:none;cursor:crosshair;"></canvas>
  </div>
  <script>
    const c = document.getElementById('art');
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, c.width, c.height);
    let drawing = false, mirror = false, lastX = 0, lastY = 0;
    const stack = [c.toDataURL()];
    function getPos(e) {
      const r = c.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
    }
    c.addEventListener('pointerdown', (e) => { drawing = true; const p = getPos(e); lastX = p.x; lastY = p.y; });
    c.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = getPos(e);
      ctx.strokeStyle = document.getElementById('col').value;
      ctx.lineWidth = Number(document.getElementById('sz').value);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lastX, lastY); ctx.lineTo(p.x, p.y); ctx.stroke();
      if (mirror) {
        ctx.beginPath(); ctx.moveTo(c.width - lastX, lastY); ctx.lineTo(c.width - p.x, p.y); ctx.stroke();
      }
      lastX = p.x; lastY = p.y;
    });
    window.addEventListener('pointerup', () => {
      if (!drawing) return; drawing = false;
      stack.push(c.toDataURL()); if (stack.length > 25) stack.shift();
    });
    document.getElementById('sym-btn').addEventListener('click', (e) => {
      mirror = !mirror; e.target.textContent = mirror ? 'Mirror ON' : 'Mirror OFF';
    });
    document.getElementById('undo-btn').addEventListener('click', () => {
      if (stack.length <= 1) return; stack.pop();
      const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0); img.src = stack[stack.length - 1];
    });
    document.getElementById('clr-btn').addEventListener('click', () => {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, c.width, c.height); stack.push(c.toDataURL());
    });
    document.getElementById('dl-btn').addEventListener('click', () => {
      const a = document.createElement('a'); a.download = 'studio-artwork.png'; a.href = c.toDataURL(); a.click();
    });
  </script>
</body>
</html>`;
  }

  if (state.category === 'timer') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:520px;text-align:center;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Focus Timer & Lap Stopwatch</div></div>
      <select id="mode"><option value="1500">Focus 25m</option><option value="300">Break 5m</option><option value="60">Sprint 1m</option></select>
    </div>
    <div id="clock" style="font-size:4rem;font-weight:800;font-variant-numeric:tabular-nums;margin:20px 0;">25:00</div>
    <div style="display:flex;gap:10px;justify-content:center;margin-bottom:18px;">
      <button type="button" id="toggle-btn" class="btn primary">Start</button>
      <button type="button" id="reset-btn" class="btn">Reset</button>
    </div>
    <div id="log" style="text-align:left;font-size:13px;color:${muted};"></div>
  </div>
  <script>
    let rem = 1500, running = false, iv = null;
    const clockEl = document.getElementById('clock');
    const modeEl = document.getElementById('mode');
    function fmt(s) { return String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0'); }
    function draw() { clockEl.textContent = fmt(rem); }
    modeEl.addEventListener('change', () => { running = false; clearInterval(iv); rem = Number(modeEl.value); document.getElementById('toggle-btn').textContent = 'Start'; draw(); });
    document.getElementById('toggle-btn').addEventListener('click', (e) => {
      running = !running; e.target.textContent = running ? 'Pause' : 'Start';
      clearInterval(iv);
      if (running) iv = setInterval(() => {
        if (rem > 0) { rem--; draw(); }
        else { clearInterval(iv); running = false; e.target.textContent = 'Start'; document.getElementById('log').innerHTML += '<div>Completed session at ' + new Date().toLocaleTimeString() + '</div>'; }
      }, 1000);
    });
    document.getElementById('reset-btn').addEventListener('click', () => {
      running = false; clearInterval(iv); rem = Number(modeEl.value); document.getElementById('toggle-btn').textContent = 'Start'; draw();
    });
    draw();
  </script>
</body>
</html>`;
  }

  if (state.category === 'quiz') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:620px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Interactive Knowledge Challenge</div></div>
      <div style="font-weight:700;">Score: <span id="q-score">0</span></div>
    </div>
    <div id="q-box"></div>
  </div>
  <script>
    const bank = [
      { q: 'Which Web API synthesizes real-time sound effects without MP3 files?', opts: ['Web Audio API', 'LocalStorage API', 'History API', 'Beacon API'], ans: 0 },
      { q: 'What guarantees smooth frame-rate independent movement in game loops?', opts: ['CSS transitions', 'Delta time (dt)', 'Static sleeps', 'Table layouts'], ans: 1 },
      { q: 'Which Three.js helper verifies box-to-box collisions?', opts: ['THREE.Box3', 'THREE.Color', 'THREE.FogExp2', 'THREE.GridHelper'], ans: 0 },
      { q: 'Where does localStorage persist user data?', opts: ['Remote FTP', 'In the browser client', 'DNS server', 'GPU buffer'], ans: 1 }
    ];
    let idx = 0, score = 0;
    const box = document.getElementById('q-box');
    function showQ() {
      if (idx >= bank.length) {
        __nxStore.set('nx_quiz_best', String(Math.max(score, Number(__nxStore.get('nx_quiz_best', '0')))));
        box.innerHTML = '<h2>Finished! Score: ' + score + ' / ' + bank.length + '</h2><button type="button" id="redo" class="btn primary">Play Again</button>';
        document.getElementById('redo').addEventListener('click', () => { idx = 0; score = 0; document.getElementById('q-score').textContent = '0'; showQ(); });
        return;
      }
      const item = bank[idx];
      box.innerHTML = '<h3 style="margin-top:0;">' + (idx + 1) + '. ' + item.q + '</h3><div style="display:grid;gap:8px;">' +
        item.opts.map((o, i) => '<button type="button" class="btn opt" data-i="' + i + '" style="text-align:left;">' + o + '</button>').join('') + '</div>';
      box.querySelectorAll('.opt').forEach((btn) => btn.addEventListener('click', () => {
        if (Number(btn.dataset.i) === item.ans) score++;
        document.getElementById('q-score').textContent = String(score);
        idx++; showQ();
      }));
    }
    showQ();
  </script>
</body>
</html>`;
  }

  if (state.category === 'notes') {
    return `${baseHead}
<body>
  <div class="shell">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Markdown Notes & Journal Editor (Auto-Saved)</div></div>
      <div style="display:flex;gap:8px;">
        <span id="wc" class="sub" style="align-self:center;">0 words</span>
        <button type="button" id="dl-md" class="btn primary">Export .md</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;">
      <textarea id="note-src" rows="13" style="width:100%;resize:vertical;font-family:monospace;" placeholder="# Start writing your notes..."></textarea>
      <div id="note-prev" style="padding:14px;border-radius:12px;background:${bg};border:1px solid ${border};overflow-y:auto;line-height:1.6;"></div>
    </div>
  </div>
  <script>
    const src = document.getElementById('note-src');
    const prev = document.getElementById('note-prev');
    const wc = document.getElementById('wc');
    src.value = __nxStore.get('nx_notes_md', '# ${safeTitle}\\n\\n- Write Markdown on the left\\n- Live formatted preview on the right\\n- **Auto-saved** locally');
    function render() {
      const val = src.value;
      __nxStore.set('nx_notes_md', val);
      wc.textContent = (val.trim() ? val.trim().split(/\\s+/).length : 0) + ' words';
      const esc = val.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      prev.innerHTML = esc
        .replace(/^### (.+)$/gm, '<h3>$1</h3>')
        .replace(/^## (.+)$/gm, '<h2>$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 style="margin-top:0">$1</h1>')
        .replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>')
        .replace(/^- (.+)$/gm, '<li>$1</li>')
        .replace(/\\n/g, '<br/>');
    }
    src.addEventListener('input', render);
    document.getElementById('dl-md').addEventListener('click', () => {
      const a = document.createElement('a'); a.download = 'notes.md';
      a.href = URL.createObjectURL(new Blob([src.value], { type: 'text/markdown' })); a.click();
    });
    render();
  </script>
</body>
</html>`;
  }

  if (state.category === 'converter') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:560px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Real-Time Unit & Temperature Converter</div></div>
    </div>
    <div style="display:grid;gap:12px;">
      <select id="kind">
        <option value="len">Length (Meters / Km / Miles / Feet)</option>
        <option value="wt">Weight (Kg / Grams / Pounds / Ounces)</option>
        <option value="temp">Temperature (Celsius / Fahrenheit / Kelvin)</option>
      </select>
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;">
        <input id="val" type="number" value="100" />
        <span style="font-weight:800;">→</span>
        <div id="out" style="padding:10px 14px;border-radius:10px;background:${bg};border:1px solid ${border};font-weight:800;">0</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <select id="from"></select>
        <select id="to"></select>
      </div>
    </div>
  </div>
  <script>
    const tables = {
      len: { Meters: 1, Kilometers: 1000, Miles: 1609.34, Feet: 0.3048, Inches: 0.0254 },
      wt: { Kilograms: 1, Grams: 0.001, Pounds: 0.453592, Ounces: 0.0283495 },
      temp: { Celsius: 1, Fahrenheit: 2, Kelvin: 3 }
    };
    const kindEl = document.getElementById('kind'), fromEl = document.getElementById('from'), toEl = document.getElementById('to'), valEl = document.getElementById('val'), outEl = document.getElementById('out');
    function fillUnits() {
      const u = Object.keys(tables[kindEl.value]);
      fromEl.innerHTML = u.map(x => '<option>' + x + '</option>').join('');
      toEl.innerHTML = u.map((x, i) => '<option' + (i === 1 ? ' selected' : '') + '>' + x + '</option>').join('');
      calc();
    }
    function calc() {
      const k = kindEl.value, v = Number(valEl.value) || 0, f = fromEl.value, t = toEl.value;
      if (k === 'temp') {
        let c = f === 'Celsius' ? v : f === 'Fahrenheit' ? (v - 32) * 5 / 9 : v - 273.15;
        let res = t === 'Celsius' ? c : t === 'Fahrenheit' ? c * 9 / 5 + 32 : c + 273.15;
        outEl.textContent = res.toFixed(2) + ' ' + t;
      } else {
        const res = (v * tables[k][f]) / tables[k][t];
        outEl.textContent = Number(res.toFixed(4)) + ' ' + t;
      }
    }
    kindEl.addEventListener('change', fillUnits);
    [fromEl, toEl, valEl].forEach(el => el.addEventListener('input', calc));
    fillUnits();
  </script>
</body>
</html>`;
  }

  if (state.category === 'password_gen') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:560px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Secure Password & Key Generator</div></div>
      <button type="button" id="gen" class="btn primary">Regenerate</button>
    </div>
    <div id="pw-box" style="padding:14px;border-radius:12px;background:${bg};border:1px solid ${border};font-family:monospace;font-size:1.15rem;font-weight:700;word-break:break-all;margin-bottom:12px;"></div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:14px;">
      <label style="font-size:13px;">Length <input id="len" type="range" min="8" max="32" value="16" /></label>
      <label style="font-size:13px;"><input id="sym" type="checkbox" checked /> Symbols</label>
      <button type="button" id="cp" class="btn">Copy Password</button>
    </div>
  </div>
  <script>
    function makePw() {
      const len = Number(document.getElementById('len').value);
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789' + (document.getElementById('sym').checked ? '!@#$%^&*_-+=' : '');
      let out = '';
      for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
      document.getElementById('pw-box').textContent = out;
    }
    document.getElementById('gen').addEventListener('click', makePw);
    document.getElementById('len').addEventListener('input', makePw);
    document.getElementById('sym').addEventListener('change', makePw);
    document.getElementById('cp').addEventListener('click', (e) => {
      navigator.clipboard?.writeText(document.getElementById('pw-box').textContent || '');
      e.target.textContent = 'Copied!'; setTimeout(() => { e.target.textContent = 'Copy Password'; }, 1200);
    });
    makePw();
  </script>
</body>
</html>`;
  }

  if (sub === 'fitness') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:720px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Workout Sets, Calories & Activity Log</div></div>
      <div id="fit-sum" style="font-weight:800;color:${state.primaryColor};">0 kcal</div>
    </div>
    <form id="fit-form" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
      <input id="ex" type="text" placeholder="Exercise (e.g. Push-ups, Running)" style="flex:1 1 170px;" required />
      <input id="mins" type="number" placeholder="Min" min="1" value="25" style="width:74px;" required />
      <input id="kcal" type="number" placeholder="kcal" min="5" value="180" style="width:82px;" required />
      <button type="submit" class="btn primary">+ Log</button>
    </form>
    <div id="fit-list" style="display:flex;flex-direction:column;gap:8px;"></div>
  </div>
  <script>
    let logs = JSON.parse(__nxStore.get('nx_fit_logs', '[{"id":1,"ex":"Morning Cardio Run","mins":30,"kcal":290},{"id":2,"ex":"Strength Training","mins":40,"kcal":320}]'));
    function render() {
      const tot = logs.reduce((s, x) => s + x.kcal, 0);
      const totM = logs.reduce((s, x) => s + x.mins, 0);
      document.getElementById('fit-sum').textContent = tot + ' kcal · ' + totM + ' min';
      const el = document.getElementById('fit-list');
      el.innerHTML = logs.map(l => '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:10px;background:${bg};border:1px solid ${border};"><div><strong>' + l.ex + '</strong><div class="sub">' + l.mins + ' mins · ' + l.kcal + ' kcal</div></div><button type="button" class="btn del" data-id="' + l.id + '">Remove</button></div>').join('');
      el.querySelectorAll('.del').forEach(b => b.addEventListener('click', () => {
        logs = logs.filter(x => x.id !== Number(b.dataset.id));
        __nxStore.set('nx_fit_logs', JSON.stringify(logs)); render();
      }));
    }
    document.getElementById('fit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      logs.unshift({ id: Date.now(), ex: document.getElementById('ex').value.trim(), mins: Number(document.getElementById('mins').value) || 20, kcal: Number(document.getElementById('kcal').value) || 150 });
      document.getElementById('ex').value = '';
      __nxStore.set('nx_fit_logs', JSON.stringify(logs)); render();
    });
    render();
  </script>
</body>
</html>`;
  }

  if (sub === 'weather') {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:680px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">City Forecast & Temperature Switcher</div></div>
      <div style="display:flex;gap:8px;">
        <input id="city-in" type="text" placeholder="Enter city..." value="Tokyo" style="width:150px;" />
        <button type="button" id="unit-btn" class="btn">°C / °F</button>
      </div>
    </div>
    <div id="w-main" style="padding:20px;border-radius:14px;background:${bg};border:1px solid ${border};display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"></div>
    <div id="w-days" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;"></div>
  </div>
  <script>
    let useF = false;
    function fmt(c) { return useF ? Math.round(c * 9 / 5 + 32) + '°F' : Math.round(c) + '°C'; }
    function render() {
      const city = (document.getElementById('city-in').value || 'Tokyo').trim();
      const seed = city.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
      const baseC = 14 + (seed % 18);
      const conds = ['Sunny', 'Partly Cloudy', 'Clear Breeze', 'Light Rain'];
      document.getElementById('w-main').innerHTML = '<div><div class="sub">' + city + '</div><div style="font-size:2.4rem;font-weight:800;">' + fmt(baseC) + '</div></div><div style="text-align:right;"><strong>' + conds[seed % 4] + '</strong><div class="sub">Humidity ' + (42 + (seed % 35)) + '%</div></div>';
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
      document.getElementById('w-days').innerHTML = days.map((d, i) => '<div style="padding:12px;border-radius:10px;background:${bg};border:1px solid ${border};text-align:center;"><div class="sub">' + d + '</div><div style="font-size:1.15rem;font-weight:800;margin-top:4px;">' + fmt(baseC + ((i % 3) - 1) * 2) + '</div></div>').join('');
    }
    document.getElementById('city-in').addEventListener('input', render);
    document.getElementById('unit-btn').addEventListener('click', () => { useF = !useF; render(); });
    render();
  </script>
</body>
</html>`;
  }

  if (state.category === 'dashboard') {
    return `${baseHead}
<body>
  <div class="shell">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Interactive Analytics & Data Tracker</div></div>
      <div style="display:flex;gap:8px;">
        <button type="button" id="add-metric" class="btn primary">+ Log Metric</button>
      </div>
    </div>
    <div id="kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:18px;"></div>
    <canvas id="chart" width="840" height="240" style="width:100%;height:auto;background:${bg};border:1px solid ${border};border-radius:12px;"></canvas>
  </div>
  <script>
    let data = JSON.parse(__nxStore.get('nx_dash_pts', '[42,58,51,74,69,88,95]'));
    const kpis = document.getElementById('kpis');
    const c = document.getElementById('chart');
    const ctx = c.getContext('2d');
    function render() {
      const total = data.reduce((a,b) => a+b, 0);
      const avg = Math.round(total / data.length);
      const peak = Math.max(...data);
      kpis.innerHTML = [['Total Value', total], ['Average', avg], ['Peak', peak]].map(([k,v]) => '<div style="padding:14px;border-radius:12px;background:${bg};border:1px solid ${border};"><div class="sub">' + k + '</div><div style="font-size:1.6rem;font-weight:800;margin-top:4px;">' + v + '</div></div>').join('');
      ctx.clearRect(0,0,c.width,c.height);
      const pad = 28, bw = (c.width - pad * 2) / data.length - 12, max = Math.max(100, peak);
      data.forEach((v, i) => {
        const h = (v / max) * (c.height - pad * 2);
        const x = pad + i * ((c.width - pad * 2) / data.length);
        ctx.fillStyle = '${state.primaryColor}';
        ctx.fillRect(x, c.height - pad - h, bw, h);
      });
    }
    document.getElementById('add-metric').addEventListener('click', () => {
      data.push(Math.round(45 + Math.random() * 60));
      if (data.length > 12) data.shift();
      __nxStore.set('nx_dash_pts', JSON.stringify(data)); render();
    });
    render();
  </script>
</body>
</html>`;
  }

  const topicWord = (state.promptKeywords?.[0] || 'item').replace(/[^a-z0-9]/gi, '');
  const capWord = topicWord.charAt(0).toUpperCase() + topicWord.slice(1);
  const storeKey = `nx_app_${topicWord.toLowerCase() || 'items'}`;
  const defaultSeed = JSON.stringify([
    { id: 1, text: `${capWord} entry #1`, status: 'Active', done: false },
    { id: 2, text: `${capWord} review item`, status: 'Planned', done: false },
  ]);

  return `${baseHead}
<body>
  <div class="shell" style="max-width:720px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Interactive ${capWord} Manager · Auto-Saved Workspace</div></div>
      <div id="stats" style="font-size:13px;font-weight:700;color:${state.accentColor};"></div>
    </div>
    <form id="app-form" style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
      <input id="app-input" type="text" placeholder="Add new ${topicWord}..." style="flex:1 1 180px;" required />
      <select id="app-status"><option value="Active">Active</option><option value="Priority">Priority</option><option value="Planned">Planned</option></select>
      <button type="submit" class="btn primary">+ Add ${capWord}</button>
    </form>
    <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;justify-content:space-between;">
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn fbtn" data-f="all">All</button>
        <button type="button" class="btn fbtn" data-f="active">Active</button>
        <button type="button" class="btn fbtn" data-f="done">Completed</button>
      </div>
      <input id="search-in" type="search" placeholder="Filter..." style="padding:6px 10px;font-size:12px;" />
    </div>
    <div id="list" style="display:flex;flex-direction:column;gap:8px;"></div>
  </div>
  <script>
    let items = JSON.parse(__nxStore.get('${storeKey}', ${JSON.stringify(defaultSeed)}));
    let filter = 'all';
    const listEl = document.getElementById('list');
    const statsEl = document.getElementById('stats');
    const searchEl = document.getElementById('search-in');
    function save() { __nxStore.set('${storeKey}', JSON.stringify(items)); }
    function render() {
      const q = (searchEl.value || '').toLowerCase();
      const shown = items.filter((it) => {
        const matchF = filter === 'all' ? true : filter === 'done' ? it.done : !it.done;
        return matchF && (!q || it.text.toLowerCase().includes(q));
      });
      const doneCount = items.filter((it) => it.done).length;
      statsEl.textContent = doneCount + ' / ' + items.length + ' Completed';
      listEl.innerHTML = '';
      if (shown.length === 0) {
        listEl.innerHTML = '<div class="sub" style="padding:18px;text-align:center;">No entries matching filter yet.</div>';
        return;
      }
      shown.forEach((it) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:${bg};border:1px solid ${border};';
        const left = document.createElement('label');
        left.style.cssText = 'display:flex;align-items:center;gap:10px;cursor:pointer;flex:1;';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = it.done;
        cb.addEventListener('change', () => { it.done = cb.checked; save(); render(); });
        const span = document.createElement('span');
        span.textContent = it.text + ' · ' + (it.status || 'Active');
        if (it.done) { span.style.textDecoration = 'line-through'; span.style.opacity = '0.55'; }
        left.appendChild(cb); left.appendChild(span);
        const del = document.createElement('button');
        del.type = 'button'; del.className = 'btn'; del.textContent = 'Delete';
        del.addEventListener('click', () => { items = items.filter((x) => x.id !== it.id); save(); render(); });
        row.appendChild(left); row.appendChild(del);
        listEl.appendChild(row);
      });
    }
    document.getElementById('app-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('app-input');
      const val = inp.value.trim();
      if (!val) return;
      items.unshift({ id: Date.now(), text: val, status: document.getElementById('app-status').value, done: false });
      inp.value = ''; save(); render();
    });
    document.querySelectorAll('.fbtn').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; render(); }));
    searchEl.addEventListener('input', render);
    render();
  </script>
</body>
</html>`;
}

interface FullStackDomainSpec {
  tableName: string;
  endpoint: string;
  entityLabel: string;
  pluralLabel: string;
  primaryFieldLabel: string;
  categoryFieldLabel: string;
  valueFieldLabel: string;
  valuePrefix: string;
  statuses: string[];
  categories: string[];
  seedRows: Array<{
    title: string;
    category: string;
    owner: string;
    amount: number;
    status: string;
    notes: string;
  }>;
}

function resolveFullStackDomain(prompt: string): FullStackDomainSpec {
  const lower = (prompt || '').toLowerCase();
  if (/\b(book(?:ing)?|reserv(?:e|ation)|hotel|table|appointment|salon|clinic|doctor)\b/.test(lower)) {
    return {
      tableName: 'bookings',
      endpoint: 'bookings',
      entityLabel: 'Booking',
      pluralLabel: 'Bookings',
      primaryFieldLabel: 'Guest & Service',
      categoryFieldLabel: 'Package',
      valueFieldLabel: 'Deposit ($)',
      valuePrefix: '$',
      statuses: ['Confirmed', 'Pending', 'Completed'],
      categories: ['VIP Suite', 'Chef Table', 'Consultation', 'Standard'],
      seedRows: [
        { title: 'Aria Patel · Evening Tasting', category: 'Chef Table', owner: 'Table 04', amount: 185, status: 'Confirmed', notes: 'Corner booth near terrace' },
        { id: undefined as never, title: 'Marcus Vance · Strategy Review', category: 'Consultation', owner: 'Room 2B', amount: 140, status: 'Pending', notes: 'Needs projector setup' },
        { title: 'Elena Rostova · Weekend Stay', category: 'VIP Suite', owner: 'Suite 401', amount: 520, status: 'Confirmed', notes: 'Early check-in requested' },
        { title: 'Liam Chen · Acoustic Lounge', category: 'Standard', owner: 'Table 11', amount: 95, status: 'Completed', notes: 'Settled at counter' },
      ].map(({ title, category, owner, amount, status, notes }) => ({ title, category, owner, amount, status, notes })),
    };
  }
  if (/\b(crm|lead|client|customer|sales|pipeline|deal)\b/.test(lower)) {
    return {
      tableName: 'leads',
      endpoint: 'leads',
      entityLabel: 'Deal',
      pluralLabel: 'CRM Pipeline',
      primaryFieldLabel: 'Account & Contact',
      categoryFieldLabel: 'Stage',
      valueFieldLabel: 'Deal Value ($)',
      valuePrefix: '$',
      statuses: ['Qualified', 'Proposal', 'Closed'],
      categories: ['Enterprise', 'Growth', 'Starter', 'Partner'],
      seedRows: [
        { title: 'Northstar Logistics · Cloud Migration', category: 'Enterprise', owner: 'S. Kapoor', amount: 24500, status: 'Proposal', notes: 'Security sign-off next Tuesday' },
        { title: 'KiteWorks Studio · Annual License', category: 'Growth', owner: 'R. Alvarez', amount: 8400, status: 'Qualified', notes: '120 active seats' },
        { title: 'Solstice Health · API Integration', category: 'Enterprise', owner: 'M. Lin', amount: 31200, status: 'Closed', notes: 'Onboarding kickoff scheduled' },
        { title: 'Brightleaf Retail · POS Sync', category: 'Starter', owner: 'J. Okafor', amount: 4200, status: 'Qualified', notes: 'Trial database provisioned' },
      ],
    };
  }
  if (/\b(inventory|warehouse|stock|product|store|ecommerce|e-commerce|shop|order|catalog)\b/.test(lower)) {
    return {
      tableName: 'products',
      endpoint: 'products',
      entityLabel: 'Item',
      pluralLabel: 'Inventory & Orders',
      primaryFieldLabel: 'Product SKU / Title',
      categoryFieldLabel: 'Category',
      valueFieldLabel: 'Unit Price ($)',
      valuePrefix: '$',
      statuses: ['In Stock', 'Low Stock', 'Dispatched'],
      categories: ['Hardware', 'Audio', 'Accessories', 'Apparel'],
      seedRows: [
        { title: 'Aero Studio Monitor Pair', category: 'Audio', owner: 'SKU-4012', amount: 349, status: 'In Stock', notes: '48 units in Bay A2' },
        { title: 'Titanium Chrono Smart Edition', category: 'Hardware', owner: 'SKU-8821', amount: 279, status: 'Low Stock', notes: '6 units left — reorder queued' },
        { title: 'Ballistic Transit Backpack', category: 'Accessories', owner: 'SKU-2190', amount: 118, status: 'In Stock', notes: 'Charcoal matte batch' },
        { title: 'Mechanical Tactile Keyset', category: 'Hardware', owner: 'SKU-5504', amount: 155, status: 'Dispatched', notes: 'Batch #19 shipped to hub' },
      ],
    };
  }
  if (/\b(ticket|issue|bug|support|helpdesk|incident)\b/.test(lower)) {
    return {
      tableName: 'tickets',
      endpoint: 'tickets',
      entityLabel: 'Ticket',
      pluralLabel: 'Support Queue',
      primaryFieldLabel: 'Incident Subject',
      categoryFieldLabel: 'Priority',
      valueFieldLabel: 'SLA Score',
      valuePrefix: '',
      statuses: ['Open', 'In Progress', 'Resolved'],
      categories: ['Critical', 'High', 'Normal', 'Billing'],
      seedRows: [
        { title: 'OAuth callback latency spike on EU edge', category: 'Critical', owner: 'DevOps', amount: 98, status: 'In Progress', notes: 'Investigating connection pool' },
        { title: 'CSV export UTF-8 BOM formatting', category: 'Normal', owner: 'Frontend', amount: 92, status: 'Open', notes: 'Affects Excel Windows import' },
        { title: 'Invoice PDF webhook retry timeout', category: 'High', owner: 'Billing', amount: 96, status: 'Resolved', notes: 'Patched idempotency key check' },
        { title: 'Mobile viewport filter drawer overlap', category: 'Normal', owner: 'Design', amount: 94, status: 'Open', notes: 'Fix verified at 390px' },
      ],
    };
  }
  return {
    tableName: 'records',
    endpoint: 'records',
    entityLabel: 'Record',
    pluralLabel: 'Database Workspace',
    primaryFieldLabel: 'Entry Title',
    categoryFieldLabel: 'Category',
    valueFieldLabel: 'Metric Value',
    valuePrefix: '',
    statuses: ['Active', 'Review', 'Completed'],
    categories: ['Operations', 'Engineering', 'Finance', 'Design'],
    seedRows: [
      { title: 'Core API Telemetry Pipeline', category: 'Engineering', owner: 'N. Sharma', amount: 420, status: 'Active', notes: 'SQLite WAL mode enabled' },
      { title: 'Q4 Revenue Reconciliation', category: 'Finance', owner: 'A. Mercer', amount: 890, status: 'Completed', notes: 'Verified against ledger' },
      { title: 'Design Token Audit v2.4', category: 'Design', owner: 'L. Wu', amount: 310, status: 'Review', notes: 'Contrast ratios checked' },
      { title: 'Automated Backup Schedule', category: 'Operations', owner: 'D. Brooks', amount: 640, status: 'Active', notes: 'Daily 02:00 UTC snapshot' },
    ],
  };
}

export function synthesizeCompleteFullStackProject(state: UniversalProjectState): {
  html: string;
  files: StudioScriptFile[];
} {
  const safeTitle = state.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const domain = resolveFullStackDomain(state.rawPrompt || state.title);
  const theme = getWebAppVisualTheme(state);
  const slug = (state.title || 'nexora-fullstack')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'nexora-fullstack';

  const escSql = (v: string) => v.replace(/'/g, "''");
  const seedInserts = domain.seedRows
    .map(
      (r) =>
        `  ('${escSql(r.title)}', '${escSql(r.category)}', '${escSql(r.owner)}', ${r.amount}, '${escSql(r.status)}', '${escSql(r.notes)}')`
    )
    .join(',\n');

  const schemaSql = `-- SQLite Schema & Initial Seed Data for ${safeTitle}
CREATE TABLE IF NOT EXISTS ${domain.tableName} (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '${domain.categories[0]}',
  owner TEXT NOT NULL DEFAULT 'Team',
  amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT '${domain.statuses[0]}',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (date('now'))
);

INSERT INTO ${domain.tableName} (title, category, owner, amount, status, notes)
SELECT * FROM (VALUES
${seedInserts}
)
WHERE NOT EXISTS (SELECT 1 FROM ${domain.tableName});
`;

  // Also provide direct flat INSERT INTO right below for clean standalone/preview SQL initialization
  const cleanSchemaSql = `-- SQLite Schema & Seed Data for ${safeTitle}
CREATE TABLE IF NOT EXISTS ${domain.tableName} (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '${domain.categories[0]}',
  owner TEXT NOT NULL DEFAULT 'Team',
  amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT '${domain.statuses[0]}',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (date('now'))
);

INSERT INTO ${domain.tableName} (title, category, owner, amount, status, notes) VALUES
${seedInserts};
`;

  const serverDbJs = `const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dbFilePath = process.env.SQLITE_PATH || path.join(__dirname, '..', 'db', 'app.sqlite');
const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');

const db = new Database(dbFilePath);
db.pragma('journal_mode = WAL');

function initDatabase() {
  const existing = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?")
    .get('${domain.tableName}');

  if (!existing && fs.existsSync(schemaPath)) {
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    db.exec(schemaSql);
    return;
  }

  db.exec(\`CREATE TABLE IF NOT EXISTS ${domain.tableName} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '${domain.categories[0]}',
    owner TEXT NOT NULL DEFAULT 'Team',
    amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT '${domain.statuses[0]}',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (date('now'))
  );\`);
}

initDatabase();

module.exports = { db, initDatabase };
`;

  const serverAppJs = `const path = require('path');
const express = require('express');
const cors = require('cors');
const { db } = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const TABLE = '${domain.tableName}';

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, engine: 'sqlite', table: TABLE });
});

app.get('/api/stats', (_req, res, next) => {
  try {
    const rows = db.prepare(\`SELECT status, amount FROM \${TABLE}\`).all();
    const byStatus = {};
    let aggregateValue = 0;
    for (const row of rows) {
      const key = row.status || 'Active';
      byStatus[key] = (byStatus[key] || 0) + 1;
      aggregateValue += Number(row.amount || 0);
    }
    res.json({
      totalCount: rows.length,
      aggregateValue: Math.round(aggregateValue * 100) / 100,
      byStatus,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/${domain.endpoint}', (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const status = String(req.query.status || '').trim();
    const category = String(req.query.category || '').trim();

    const clauses = [];
    const params = [];
    if (status && status.toLowerCase() !== 'all') {
      clauses.push('LOWER(status) = ?');
      params.push(status.toLowerCase());
    }
    if (category && category.toLowerCase() !== 'all') {
      clauses.push('LOWER(category) = ?');
      params.push(category.toLowerCase());
    }
    if (q) {
      clauses.push('(LOWER(title) LIKE ? OR LOWER(owner) LIKE ? OR LOWER(notes) LIKE ?)');
      const like = \`%\${q}%\`;
      params.push(like, like, like);
    }

    const whereSql = clauses.length > 0 ? \`WHERE \${clauses.join(' AND ')}\` : '';
    const items = db
      .prepare(\`SELECT * FROM \${TABLE} \${whereSql} ORDER BY id DESC\`)
      .all(...params);
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

app.get('/api/${domain.endpoint}/:id', (req, res, next) => {
  try {
    const row = db.prepare(\`SELECT * FROM \${TABLE} WHERE id = ?\`).get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: '${domain.entityLabel} not found' });
    res.json(row);
  } catch (err) {
    next(err);
  }
});

app.post('/api/${domain.endpoint}', (req, res, next) => {
  try {
    const {
      title = '',
      category = '${domain.categories[0]}',
      owner = 'Team',
      amount = 0,
      status = '${domain.statuses[0]}',
      notes = '',
    } = req.body || {};

    if (!String(title).trim()) {
      return res.status(400).json({ error: 'Title is required' });
    }

    const info = db
      .prepare(
        \`INSERT INTO \${TABLE} (title, category, owner, amount, status, notes) VALUES (?, ?, ?, ?, ?, ?)\`
      )
      .run(
        String(title).trim(),
        String(category).trim(),
        String(owner).trim() || 'Team',
        Number(amount) || 0,
        String(status).trim(),
        String(notes).trim()
      );

    const created = db.prepare(\`SELECT * FROM \${TABLE} WHERE id = ?\`).get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.put('/api/${domain.endpoint}/:id', (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare(\`SELECT * FROM \${TABLE} WHERE id = ?\`).get(id);
    if (!existing) return res.status(404).json({ error: '${domain.entityLabel} not found' });

    const nextRow = {
      title: req.body?.title !== undefined ? String(req.body.title).trim() : existing.title,
      category: req.body?.category !== undefined ? String(req.body.category).trim() : existing.category,
      owner: req.body?.owner !== undefined ? String(req.body.owner).trim() : existing.owner,
      amount: req.body?.amount !== undefined ? Number(req.body.amount) || 0 : existing.amount,
      status: req.body?.status !== undefined ? String(req.body.status).trim() : existing.status,
      notes: req.body?.notes !== undefined ? String(req.body.notes).trim() : existing.notes,
    };

    db.prepare(
      \`UPDATE \${TABLE} SET title = ?, category = ?, owner = ?, amount = ?, status = ?, notes = ? WHERE id = ?\`
    ).run(nextRow.title, nextRow.category, nextRow.owner, nextRow.amount, nextRow.status, nextRow.notes, id);

    const updated = db.prepare(\`SELECT * FROM \${TABLE} WHERE id = ?\`).get(id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.patch('/api/${domain.endpoint}/:id', (req, res, next) => {
  req.method = 'PUT';
  app.handle(req, res, next);
});

app.delete('/api/${domain.endpoint}/:id', (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const info = db.prepare(\`DELETE FROM \${TABLE} WHERE id = ?\`).run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: '${domain.entityLabel} not found' });
    }
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal Express API error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(\`${safeTitle} API listening on http://localhost:\${PORT}\`);
  });
}

module.exports = app;
`;

  const defaultMode = /^#(fff|f[0-9a-f]|e[0-9a-f]|d[0-9a-f])/i.test(theme.cardBg) ? 'light' : 'dark';
  const fsDark = defaultMode === 'dark'
    ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted }
    : { bodyBg: 'radial-gradient(circle at 20% 0%, #172554 0%, #0b1120 55%, #060913 100%)', card: '#111827', input: '#0b1220', btn: '#1e293b', border: '#273549', text: '#f8fafc', muted: '#94a3b8' };
  const fsLight = defaultMode === 'light'
    ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted }
    : { bodyBg: 'linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #e2e8f0 100%)', card: '#ffffff', input: '#f1f5f9', btn: '#e2e8f0', border: '#cbd5e1', text: '#0f172a', muted: '#475569' };
  const fsHeadingFont = /\b(food|restaurant|bakery|hospitality|clinic)\b/i.test(state.rawPrompt || '')
    ? `'Fraunces', 'Outfit', sans-serif`
    : /\b(architect|inventory|warehouse|logistics|ledger)\b/i.test(state.rawPrompt || '')
      ? `'Syne', 'Outfit', sans-serif`
      : `'Outfit', 'Plus Jakarta Sans', sans-serif`;

  const indexHtml = `<!DOCTYPE html>
<html lang="en" data-theme="${defaultMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <!-- SUMMARY: Full-stack Express API and SQLite CRUD workspace with live analytics, light/dark themes, and mobile drawer -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@500;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="styles/main.css" />
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand-group">
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="${state.primaryColor}"/>
          <path d="M9 11H23M9 16H19M9 21H15" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="22" cy="21" r="2.6" fill="${state.accentColor}"/>
        </svg>
        <div>
          <h1>${safeTitle}</h1>
          <div class="subtitle">${domain.pluralLabel} · Express REST API &amp; SQLite</div>
        </div>
      </div>

      <div class="topbar-actions">
        <span id="api-endpoint-tag" class="mono endpoint-chip">/api/${domain.endpoint}</span>
        <button type="button" id="theme-toggle" class="btn icon-action" aria-label="Toggle Light or Dark Theme" title="Toggle Theme">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        </button>
        <button type="button" id="mobile-filter-toggle" class="btn mobile-only-btn" aria-expanded="false">Filters</button>
        <button type="button" id="open-create-btn" class="btn primary">+ New ${domain.entityLabel}</button>
      </div>
    </header>

    <section class="kpi-grid" aria-label="Database summary metrics">
      <article class="kpi-card">
        <div class="kpi-label">Total ${domain.pluralLabel}</div>
        <div id="kpi-total" class="kpi-value mono">0</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Aggregate ${domain.valueFieldLabel}</div>
        <div id="kpi-sum" class="kpi-value mono">0</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${domain.statuses[0]}</div>
        <div id="kpi-primary-status" class="kpi-value mono" style="color:${state.accentColor};">0</div>
      </article>
    </section>

    <section class="analytics-card">
      <div class="section-head">
        <h2>Distribution Overview</h2>
        <span class="subtitle">Live SQLite Breakdown</span>
      </div>
      <canvas id="db-chart" width="840" height="170"></canvas>
    </section>

    <section id="create-drawer" class="form-card" hidden>
      <div class="section-head">
        <h2 id="form-heading">Create ${domain.entityLabel}</h2>
        <button type="button" id="cancel-form-btn" class="btn">Close</button>
      </div>
      <form id="record-form" class="record-form">
        <input id="rec-id" type="hidden" />
        <label>
          <span>${domain.primaryFieldLabel}</span>
          <input id="rec-title" type="text" placeholder="Enter ${domain.entityLabel.toLowerCase()} name..." required />
        </label>
        <label>
          <span>${domain.categoryFieldLabel}</span>
          <select id="rec-category">
            ${domain.categories.map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </label>
        <label>
          <span>Owner / Ref</span>
          <input id="rec-owner" type="text" placeholder="Assignee or reference code" value="Team" />
        </label>
        <label>
          <span>${domain.valueFieldLabel}</span>
          <input id="rec-amount" type="number" step="0.01" min="0" value="120" />
        </label>
        <label>
          <span>Status</span>
          <select id="rec-status">
            ${domain.statuses.map((s) => `<option value="${s}">${s}</option>`).join('')}
          </select>
        </label>
        <label class="full-span">
          <span>Notes</span>
          <input id="rec-notes" type="text" placeholder="Optional details persisted to SQLite..." />
        </label>
        <div class="form-footer full-span">
          <button type="submit" class="btn primary" id="save-record-btn">Save to Database</button>
          <span id="form-feedback" class="subtitle"></span>
        </div>
      </form>
    </section>

    <section class="table-card">
      <div id="toolbar-wrap" class="toolbar">
        <div id="status-tabs" class="tab-group">
          <button type="button" class="btn tab-btn active" data-status="all">All</button>
          ${domain.statuses.map((s) => `<button type="button" class="btn tab-btn" data-status="${s}">${s}</button>`).join('')}
        </div>
        <input id="search-input" type="search" placeholder="Search ${domain.pluralLabel.toLowerCase()}..." />
      </div>

      <div id="records-list" class="records-list">
        <div class="skeleton-row"><div class="skeleton-line wide"></div><div class="skeleton-line short"></div></div>
        <div class="skeleton-row"><div class="skeleton-line wide"></div><div class="skeleton-line short"></div></div>
        <div class="skeleton-row"><div class="skeleton-line wide"></div><div class="skeleton-line short"></div></div>
      </div>
    </section>
  </div>

  <div id="toast-stack" class="toast-stack" aria-live="polite"></div>
  <script src="src/app.js"></script>
</body>
</html>
`;

  const stylesCss = `* { box-sizing: border-box; }
:root, html[data-theme="dark"] {
  --nx-body-bg: ${fsDark.bodyBg};
  --nx-card: ${fsDark.card};
  --nx-input: ${fsDark.input};
  --nx-btn: ${fsDark.btn};
  --nx-border: ${fsDark.border};
  --nx-text: ${fsDark.text};
  --nx-muted: ${fsDark.muted};
}
html[data-theme="light"] {
  --nx-body-bg: ${fsLight.bodyBg};
  --nx-card: ${fsLight.card};
  --nx-input: ${fsLight.input};
  --nx-btn: ${fsLight.btn};
  --nx-border: ${fsLight.border};
  --nx-text: ${fsLight.text};
  --nx-muted: ${fsLight.muted};
}
html, body {
  overflow-x: hidden;
  max-width: 100%;
}
body {
  margin: 0;
  min-height: 100vh;
  font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
  background: var(--nx-body-bg);
  color: var(--nx-text);
  padding: 16px;
  font-variant-numeric: tabular-nums;
  ${theme.patternCss}
  transition: background-color 0.18s ease, color 0.18s ease;
}
h1, h2 {
  font-family: ${fsHeadingFont};
  text-wrap: balance;
}
.mono {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.app-shell {
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  display: grid;
  gap: 16px;
}
.topbar, .kpi-card, .analytics-card, .form-card, .table-card {
  background: var(--nx-card);
  border: 1px solid var(--nx-border);
  border-radius: 16px;
  padding: 16px 18px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.14);
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.brand-group {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
h1 {
  margin: 0;
  font-size: clamp(1.1rem, 3.2vw, 1.44rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}
h2 {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 700;
}
.subtitle {
  font-size: 0.8rem;
  color: var(--nx-muted);
}
.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.endpoint-chip {
  font-size: 0.75rem;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--nx-input);
  border: 1px solid var(--nx-border);
  color: ${state.accentColor};
}
.btn {
  border: 1px solid var(--nx-border);
  background: var(--nx-btn);
  color: var(--nx-text);
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: transform 0.14s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.15s ease;
}
.btn:hover { border-color: ${state.primaryColor}; }
.btn:active { transform: scale(0.97); }
.btn:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid ${state.primaryColor}; outline-offset: 2px; }
.btn.primary {
  background: ${state.primaryColor};
  border-color: transparent;
  color: #ffffff;
}
.btn.active {
  background: ${state.primaryColor};
  border-color: transparent;
  color: #ffffff;
}
.icon-action { padding: 8px 10px; }
.mobile-only-btn { display: none; }
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}
.kpi-label {
  font-size: 0.78rem;
  color: var(--nx-muted);
  font-weight: 600;
}
.kpi-value {
  margin-top: 6px;
  font-size: 1.75rem;
  font-weight: 800;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
#db-chart {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 10px;
  background: var(--nx-input);
  border: 1px solid var(--nx-border);
}
.record-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}
.record-form label {
  display: grid;
  gap: 5px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--nx-muted);
}
.full-span { grid-column: 1 / -1; }
.form-footer {
  display: flex;
  align-items: center;
  gap: 12px;
}
input, select {
  background: var(--nx-input);
  color: var(--nx-text);
  border: 1px solid var(--nx-border);
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 13.5px;
  font-family: inherit;
  min-width: 0;
  max-width: 100%;
}
input:focus, select:focus {
  outline: none;
  border-color: ${state.primaryColor};
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.tab-group {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.records-list {
  display: grid;
  gap: 10px;
}
.record-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--nx-input);
  border: 1px solid var(--nx-border);
}
.record-main {
  min-width: 190px;
  flex: 1;
}
.record-title {
  font-weight: 700;
  font-size: 0.94rem;
}
.record-meta {
  margin-top: 4px;
  font-size: 0.78rem;
  color: var(--nx-muted);
}
.record-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.record-status {
  font-size: 12px;
  font-weight: 700;
  color: ${state.accentColor};
  padding-right: 4px;
}
@keyframes nxShimmer {
  0%, 100% { opacity: 0.42; }
  50% { opacity: 0.85; }
}
.skeleton-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px;
  border-radius: 12px;
  background: var(--nx-input);
  border: 1px solid var(--nx-border);
  animation: nxShimmer 1.2s ease-in-out infinite;
}
.skeleton-line {
  height: 14px;
  border-radius: 6px;
  background: var(--nx-border);
}
.skeleton-line.wide { width: 58%; }
.skeleton-line.short { width: 22%; }
.toast-stack {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 90;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
  max-width: calc(100vw - 32px);
}
.toast {
  background: var(--nx-card);
  color: var(--nx-text);
  border: 1px solid var(--nx-border);
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.25);
  transform: translateY(8px);
  opacity: 0;
  transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.18s ease;
}
.toast.show { transform: translateY(0); opacity: 1; }
.toast.error { border-color: #f87171; }
@media (max-width: 768px) {
  body { padding: 10px; }
  .topbar, .kpi-card, .analytics-card, .form-card, .table-card { padding: 12px 14px; border-radius: 14px; }
  .endpoint-chip { display: none; }
  .mobile-only-btn { display: inline-flex; }
  .toolbar.is-collapsed { display: none; }
  .btn, input, select { min-height: 44px; }
  #search-input { width: 100%; }
}
`;

  const clientAppJs = `const API_BASE = '/api/${domain.endpoint}';
const VALUE_PREFIX = ${JSON.stringify(domain.valuePrefix)};
const STATUSES = ${JSON.stringify(domain.statuses)};

let currentStatus = 'all';
let recordsCache = [];
let lastStatsByStatus = {};

const listEl = document.getElementById('records-list');
const searchEl = document.getElementById('search-input');
const drawerEl = document.getElementById('create-drawer');
const formEl = document.getElementById('record-form');
const feedbackEl = document.getElementById('form-feedback');
const toolbarEl = document.getElementById('toolbar-wrap');
const filterToggleBtn = document.getElementById('mobile-filter-toggle');

try {
  const savedTheme = window.localStorage.getItem('nx_fs_theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', savedTheme);
  }
} catch {}

if (window.innerWidth <= 768 && toolbarEl) {
  toolbarEl.classList.add('is-collapsed');
}

function showToast(message, isError = false) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = message;
  stack.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 200);
  }, 2500);
}

function renderSkeletons() {
  if (!listEl) return;
  listEl.innerHTML =
    '<div class="skeleton-row"><div class="skeleton-line wide"></div><div class="skeleton-line short"></div></div>' +
    '<div class="skeleton-row"><div class="skeleton-line wide"></div><div class="skeleton-line short"></div></div>' +
    '<div class="skeleton-row"><div class="skeleton-line wide"></div><div class="skeleton-line short"></div></div>';
}

function getCssVar(name, fallback) {
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

function drawChart(byStatus) {
  lastStatsByStatus = byStatus || {};
  const canvas = document.getElementById('db-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const entries = STATUSES.map((label) => [label, Number((lastStatsByStatus && lastStatsByStatus[label]) || 0)]);
  const maxVal = Math.max(1, ...entries.map((e) => e[1]));
  const padX = 48;
  const padY = 26;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;
  const colW = plotW / entries.length;
  const labelColor = getCssVar('--nx-text', ${JSON.stringify(theme.text)});
  const mutedColor = getCssVar('--nx-muted', ${JSON.stringify(theme.muted)});

  entries.forEach(([label, count], idx) => {
    const barW = Math.min(92, colW * 0.48);
    const barH = Math.max(6, (count / maxVal) * (plotH - 18));
    const x = padX + idx * colW + (colW - barW) / 2;
    const y = h - padY - barH;

    ctx.fillStyle = idx % 2 === 0 ? ${JSON.stringify(state.primaryColor)} : ${JSON.stringify(state.accentColor)};
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, barW, barH, [6, 6, 0, 0]);
    } else {
      ctx.rect(x, y, barW, barH);
    }
    ctx.fill();

    ctx.fillStyle = labelColor;
    ctx.font = '700 13px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(count), x + barW / 2, y - 6);

    ctx.fillStyle = mutedColor;
    ctx.font = '600 12px Plus Jakarta Sans, sans-serif';
    ctx.fillText(label, x + barW / 2, h - 8);
  });
}

async function refreshData() {
  try {
    const q = encodeURIComponent((searchEl?.value || '').trim());
    const st = encodeURIComponent(currentStatus);
    const [listRes, statsRes] = await Promise.all([
      fetch(API_BASE + '?q=' + q + '&status=' + st),
      fetch('/api/stats'),
    ]);
    if (!listRes.ok || !statsRes.ok) throw new Error('Request failed');
    const listJson = await listRes.json();
    const statsJson = await statsRes.json();

    recordsCache = Array.isArray(listJson) ? listJson : (Array.isArray(listJson.items) ? listJson.items : []);
    document.getElementById('kpi-total').textContent = String(statsJson.totalCount ?? recordsCache.length);
    document.getElementById('kpi-sum').textContent =
      VALUE_PREFIX + Number(statsJson.aggregateValue ?? 0).toLocaleString();
    document.getElementById('kpi-primary-status').textContent = String(
      (statsJson.byStatus && statsJson.byStatus[STATUSES[0]]) || 0
    );
    drawChart(statsJson.byStatus || {});
    renderList();
  } catch (err) {
    showToast('Unable to load records right now.', true);
    renderList();
  }
}

function renderList() {
  if (!listEl) return;
  if (recordsCache.length === 0) {
    listEl.innerHTML = '<div class="subtitle" style="padding:20px;text-align:center;">No records matched your filter. Add a new ${domain.entityLabel.toLowerCase()} above.</div>';
    return;
  }

  listEl.innerHTML = '';
  recordsCache.forEach((row) => {
    const itemEl = document.createElement('article');
    itemEl.className = 'record-row';

    const main = document.createElement('div');
    main.className = 'record-main';
    const title = document.createElement('div');
    title.className = 'record-title';
    title.textContent = row.title;
    const meta = document.createElement('div');
    meta.className = 'record-meta';
    meta.textContent =
      (row.category || '') +
      ' · ' +
      (row.owner || 'Team') +
      ' · ' +
      VALUE_PREFIX +
      Number(row.amount || 0).toLocaleString() +
      (row.notes ? ' · ' + row.notes : '');
    main.appendChild(title);
    main.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'record-actions';

    const statusLabel = document.createElement('span');
    statusLabel.className = 'record-status';
    statusLabel.textContent = row.status || STATUSES[0];

    const cycleBtn = document.createElement('button');
    cycleBtn.type = 'button';
    cycleBtn.className = 'btn';
    cycleBtn.textContent = 'Advance';
    cycleBtn.addEventListener('click', async () => {
      const idx = STATUSES.indexOf(row.status);
      const nextStatus = STATUSES[(idx + 1) % STATUSES.length];
      await fetch(API_BASE + '/' + row.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast('Updated status to ' + nextStatus);
      await refreshData();
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => {
      document.getElementById('form-heading').textContent = 'Edit ${domain.entityLabel} #' + row.id;
      document.getElementById('rec-id').value = String(row.id);
      document.getElementById('rec-title').value = row.title || '';
      document.getElementById('rec-category').value = row.category || '${domain.categories[0]}';
      document.getElementById('rec-owner').value = row.owner || 'Team';
      document.getElementById('rec-amount').value = String(row.amount ?? 0);
      document.getElementById('rec-status').value = row.status || STATUSES[0];
      document.getElementById('rec-notes').value = row.notes || '';
      drawerEl.hidden = false;
      document.getElementById('rec-title').focus();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      await fetch(API_BASE + '/' + row.id, { method: 'DELETE' });
      showToast('Removed ${domain.entityLabel.toLowerCase()}');
      await refreshData();
    });

    actions.appendChild(statusLabel);
    actions.appendChild(cycleBtn);
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    itemEl.appendChild(main);
    itemEl.appendChild(actions);
    listEl.appendChild(itemEl);
  });
}

document.getElementById('theme-toggle')?.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme') || '${defaultMode}';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { window.localStorage.setItem('nx_fs_theme', next); } catch {}
  drawChart(lastStatsByStatus);
  showToast('Switched to ' + next + ' theme');
});

filterToggleBtn?.addEventListener('click', () => {
  if (!toolbarEl) return;
  const collapsed = toolbarEl.classList.toggle('is-collapsed');
  filterToggleBtn.setAttribute('aria-expanded', String(!collapsed));
});

document.getElementById('open-create-btn')?.addEventListener('click', () => {
  formEl?.reset();
  document.getElementById('rec-id').value = '';
  document.getElementById('form-heading').textContent = 'Create ${domain.entityLabel}';
  if (feedbackEl) feedbackEl.textContent = '';
  drawerEl.hidden = !drawerEl.hidden;
});

document.getElementById('cancel-form-btn')?.addEventListener('click', () => {
  drawerEl.hidden = true;
});

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentStatus = btn.dataset.status || 'all';
    renderSkeletons();
    void refreshData();
  });
});

searchEl?.addEventListener('input', () => {
  void refreshData();
});

formEl?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('rec-id').value.trim();
  const payload = {
    title: document.getElementById('rec-title').value.trim(),
    category: document.getElementById('rec-category').value,
    owner: document.getElementById('rec-owner').value.trim() || 'Team',
    amount: Number(document.getElementById('rec-amount').value) || 0,
    status: document.getElementById('rec-status').value,
    notes: document.getElementById('rec-notes').value.trim(),
  };
  if (!payload.title) {
    showToast('Please enter a ${domain.primaryFieldLabel.toLowerCase()}.', true);
    return;
  }

  const url = id ? API_BASE + '/' + id : API_BASE;
  const method = id ? 'PUT' : 'POST';
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    formEl.reset();
    document.getElementById('rec-id').value = '';
    drawerEl.hidden = true;
    showToast(id ? '${domain.entityLabel} updated' : '${domain.entityLabel} created');
    await refreshData();
  } else {
    if (feedbackEl) feedbackEl.textContent = 'Unable to save record.';
    showToast('Unable to save record.', true);
  }
});

renderSkeletons();
void refreshData();
`;

  const pkgJson = JSON.stringify(
    {
      name: slug,
      version: '1.0.0',
      private: true,
      description: `${safeTitle} — Full-Stack Express REST API & SQLite Web Application`,
      scripts: {
        start: 'node server/app.js',
      },
      dependencies: {
        'better-sqlite3': '^11.0.0',
        cors: '^2.8.5',
        express: '^4.21.0',
      },
    },
    null,
    2
  );

  const readmeMd = `# ${safeTitle}

Full-stack Express + SQLite web application generated by NEXORA AI Studio.

## Project Structure
- \`index.html\`, \`styles/main.css\`, \`src/app.js\` — Responsive client UI using \`fetch('/api/${domain.endpoint}')\`
- \`server/app.js\` — Express REST server (\`GET\`, \`POST\`, \`PUT\`, \`DELETE /api/${domain.endpoint}\`, \`/api/stats\`, \`/api/health\`)
- \`server/db.js\` — \`better-sqlite3\` initialization & WAL setup
- \`db/schema.sql\` — SQLite DDL & domain seed rows

## Run Locally
\`\`\`bash
npm install
npm start
\`\`\`
Open \`http://localhost:3000\`.
`;

  // Use cleanSchemaSql (explicit VALUES) in db/schema.sql while server/db.js initializes once when table doesn't exist
  void schemaSql;
  const files: StudioScriptFile[] = [
    { path: 'index.html', language: 'html', content: indexHtml.trim() },
    { path: 'styles/main.css', language: 'css', content: stylesCss.trim() },
    { path: 'src/app.js', language: 'javascript', content: clientAppJs.trim() },
    { path: 'server/app.js', language: 'javascript', content: serverAppJs.trim() },
    { path: 'server/db.js', language: 'javascript', content: serverDbJs.trim() },
    { path: 'db/schema.sql', language: 'sql', content: cleanSchemaSql.trim() },
    { path: 'package.json', language: 'json', content: pkgJson },
    { path: 'README.md', language: 'markdown', content: readmeMd.trim() },
  ];

  const html = assembleModularFilesToHtml(files);
  return { html, files };
}

