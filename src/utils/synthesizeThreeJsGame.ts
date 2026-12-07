import type { StudioScriptFile, UniversalProjectState } from '../types/nexora';
import { assembleModularFilesToHtml, ensureModularProjectFiles } from './projectFileTree';
import {
  buildAudioModuleJs,
  buildCharacterRigModuleJs,
  buildPbrTextureModuleJs,
  buildVfxModuleJs,
  buildWorldEnvironmentModuleJs,
} from './threeJsAaaModules';

interface ThemePalette {
  skyTop: string;
  skyBottom: string;
  fog: string;
  groundA: string;
  groundB: string;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  isDark: boolean;
}

function getThemePalette(state: UniversalProjectState): ThemePalette {
  const biome = state.worldBiome || 'city';
  if (state.subArchetype === 'horror_survival') {
    return {
      skyTop: '#03040a',
      skyBottom: '#0b1020',
      fog: '#070a14',
      groundA: '#231c18',
      groundB: '#181310',
      sunColor: '#94a3b8',
      sunIntensity: 0.45,
      hemiSky: '#334155',
      hemiGround: '#09090b',
      hemiIntensity: 0.42,
      isDark: true,
    };
  }
  if (biome === 'space') {
    return {
      skyTop: '#020617',
      skyBottom: '#0f172a',
      fog: '#090f24',
      groundA: '#1e1b4b',
      groundB: '#312e81',
      sunColor: '#bae6fd',
      sunIntensity: 1.9,
      hemiSky: '#67e8f9',
      hemiGround: '#1e1b4b',
      hemiIntensity: 1.1,
      isDark: true,
    };
  }
  if (biome === 'desert') {
    return {
      skyTop: '#0284c7',
      skyBottom: '#fde68a',
      fog: '#f5d08a',
      groundA: '#d97706',
      groundB: '#b45309',
      sunColor: '#fff7ed',
      sunIntensity: 2.6,
      hemiSky: '#fef3c7',
      hemiGround: '#78350f',
      hemiIntensity: 1.15,
      isDark: false,
    };
  }
  if (biome === 'snow_peak') {
    return {
      skyTop: '#1d4ed8',
      skyBottom: '#e0f2fe',
      fog: '#cfe8fa',
      groundA: '#e2e8f0',
      groundB: '#cbd5e1',
      sunColor: '#ffffff',
      sunIntensity: 2.4,
      hemiSky: '#e0f2fe',
      hemiGround: '#475569',
      hemiIntensity: 1.25,
      isDark: false,
    };
  }
  if (biome === 'coastal' && state.themeMode !== 'neon_night' && state.themeMode !== 'cyber' && state.themeMode !== 'studio_dark') {
    return {
      skyTop: '#0369a1',
      skyBottom: '#a5f3fc',
      fog: '#bae6fd',
      groundA: '#e7c68b',
      groundB: '#d6ae6e',
      sunColor: '#fffbeb',
      sunIntensity: 2.55,
      hemiSky: '#cffafe',
      hemiGround: '#0e7490',
      hemiIntensity: 1.25,
      isDark: false,
    };
  }
  if (biome === 'colosseum' && state.themeMode !== 'neon_night' && state.themeMode !== 'cyber' && state.themeMode !== 'studio_dark') {
    return {
      skyTop: '#1e40af',
      skyBottom: '#fed7aa',
      fog: '#f5d0a9',
      groundA: '#c29b61',
      groundB: '#a67f48',
      sunColor: '#ffedd5',
      sunIntensity: 2.45,
      hemiSky: '#fde68a',
      hemiGround: '#78350f',
      hemiIntensity: 1.15,
      isDark: false,
    };
  }
  if (biome === 'forest' && state.themeMode !== 'neon_night' && state.themeMode !== 'cyber' && state.themeMode !== 'studio_dark') {
    return {
      skyTop: '#0284c7',
      skyBottom: '#d9f99d',
      fog: '#bbf7d0',
      groundA: '#2d5a27',
      groundB: '#3b7333',
      sunColor: '#fef9c3',
      sunIntensity: 2.35,
      hemiSky: '#dcfce7',
      hemiGround: '#14532d',
      hemiIntensity: 1.2,
      isDark: false,
    };
  }
  if (state.subArchetype === 'open_world_gta' && state.themeMode === 'sunset') {
    return {
      skyTop: '#311042',
      skyBottom: '#fb7185',
      fog: '#e879a8',
      groundA: '#1e293b',
      groundB: '#334155',
      sunColor: '#fda4af',
      sunIntensity: 2.25,
      hemiSky: '#fbcfe8',
      hemiGround: '#1e1b4b',
      hemiIntensity: 1.05,
      isDark: false,
    };
  }
  switch (state.themeMode) {
    case 'neon_night':
    case 'cyber':
      return {
        skyTop: '#050816',
        skyBottom: '#1e1b4b',
        fog: '#111633',
        groundA: '#0f172a',
        groundB: '#1e293b',
        sunColor: '#a5f3fc',
        sunIntensity: 1.65,
        hemiSky: '#67e8f9',
        hemiGround: '#1e1b4b',
        hemiIntensity: 1.15,
        isDark: true,
      };
    case 'sunset':
      return {
        skyTop: '#1e3a8a',
        skyBottom: '#fb923c',
        fog: '#ea8d5b',
        groundA: biome === 'stadium' ? '#2e6f33' : state.category === 'racing' ? '#232b38' : '#3f6212',
        groundB: biome === 'stadium' ? '#36803b' : state.category === 'racing' ? '#2f3a4a' : '#4d7c0f',
        sunColor: '#fdba74',
        sunIntensity: 2.4,
        hemiSky: '#fde68a',
        hemiGround: '#451a03',
        hemiIntensity: 1.05,
        isDark: false,
      };
    case 'studio_dark':
      return {
        skyTop: '#0b1120',
        skyBottom: '#1e293b',
        fog: '#172033',
        groundA: '#1e293b',
        groundB: '#283548',
        sunColor: '#f8fafc',
        sunIntensity: 2.1,
        hemiSky: '#93c5fd',
        hemiGround: '#0f172a',
        hemiIntensity: 1.1,
        isDark: true,
      };
    case 'emerald':
      return {
        skyTop: '#0284c7',
        skyBottom: '#bae6fd',
        fog: '#93d5eb',
        groundA: '#2f6f36',
        groundB: '#3d8543',
        sunColor: '#fffbeb',
        sunIntensity: 2.45,
        hemiSky: '#e0f2fe',
        hemiGround: '#14532d',
        hemiIntensity: 1.15,
        isDark: false,
      };
    case 'studio_light':
    case 'daylight':
    default:
      return {
        skyTop: '#2563eb',
        skyBottom: '#dbeafe',
        fog: '#bfdcf7',
        groundA:
          biome === 'stadium'
            ? '#2d7a36'
            : biome === 'coastal'
              ? '#eab308'
              : state.category === 'racing'
                ? '#27303f'
                : '#3d7a3c',
        groundB:
          biome === 'stadium'
            ? '#388e3c'
            : biome === 'coastal'
              ? '#ca8a04'
              : state.category === 'racing'
                ? '#323e52'
                : '#4a8f48',
        sunColor: '#fff7ed',
        sunIntensity: 2.5,
        hemiSky: '#e0f2fe',
        hemiGround: '#334155',
        hemiIntensity: 1.2,
        isDark: false,
      };
  }
}

export function synthesizeCompleteThreeJsProject(
  state: UniversalProjectState
): { html: string; files: StudioScriptFile[] } {
  const palette = getThemePalette(state);
  const safeTitle = state.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const subArchetype = state.subArchetype || 'supercar';
  const worldBiome = state.worldBiome || 'city';

  const isGtaCity = subArchetype === 'open_world_gta';
  const isVoxel = subArchetype === 'voxel_sandbox';
  const isHorror = subArchetype === 'horror_survival';
  const isParkour = subArchetype === 'parkour';
  const isMaze = subArchetype === 'maze_puzzle';
  const isFlight = subArchetype === 'flight_sim' || subArchetype === 'space_shooter';
  const isTank = subArchetype === 'tank_war';

  const rawPromptLower = (state.rawPrompt || '').toLowerCase();
  const safeCategoryLabel =
    state.kind === 'video3d'
      ? '3D CINEMATIC SCENE'
      : isGtaCity
        ? 'OPEN-WORLD 3D CITY'
        : isVoxel
          ? 'VOXEL BLOCK CRAFT 3D'
          : isHorror
            ? 'HORROR ESCAPE 3D'
            : isParkour
              ? 'ROOFTOP PARKOUR 3D'
              : isMaze
                ? '3D LABYRINTH ESCAPE'
                : isTank
                  ? 'HEAVY TANK WARFARE 3D'
                  : isFlight
                    ? 'AERIAL FLIGHT & SPACE 3D'
                    : subArchetype === 'zombie_survival'
                      ? /\bdragon|wyvern\b/.test(rawPromptLower)
                        ? 'DRAGON SURVIVAL 3D'
                        : /\bdinosaur|trex|t-?rex|dino\b/.test(rawPromptLower)
                          ? 'DINO SURVIVAL 3D'
                          : /\bknight|monster|fantasy\b/.test(rawPromptLower)
                            ? 'FANTASY SURVIVAL 3D'
                            : 'ZOMBIE SURVIVAL 3D'
                      : `${subArchetype.replace(/_/g, ' ').toUpperCase()} 3D`;

  const configJson = JSON.stringify({
    title: state.title,
    rawPrompt: state.rawPrompt,
    promptKeywords: state.promptKeywords || [],
    category: state.category,
    subArchetype,
    worldBiome,
    kind: state.kind,
    themeMode: state.themeMode,
    cameraView: state.cameraView,
    difficulty: state.difficulty,
    weather: state.weather,
    primaryColor: state.primaryColor,
    accentColor: state.accentColor,
    playerSpeed: state.playerSpeed,
    enemyCount: state.enemyCount,
    hasBoostTrail: state.hasBoostTrail,
    hasCameraShake: state.hasCameraShake,
    hasComboMultiplier: state.hasComboMultiplier,
    palette,
  });

  const actionLabel = isGtaCity
    ? 'FIRE'
    : isVoxel
      ? 'PLACE'
      : isHorror
        ? 'FLARE'
        : isParkour
          ? 'JUMP'
          : isTank
            ? 'CANNON'
            : isFlight
              ? 'LASER'
              : state.category === 'racing'
                ? 'BOOST'
                : state.category === 'shooter'
                  ? 'FIRE'
                  : state.category === 'fighting'
                    ? 'STRIKE'
                    : state.category === 'sports'
                      ? subArchetype === 'cricket'
                        ? 'HIT'
                        : 'KICK'
                      : 'JUMP';

  const secondaryLabel = isGtaCity
    ? 'CAR'
    : isVoxel
      ? 'MINE'
      : isHorror
        ? 'SPRINT'
        : isFlight
          ? 'BOOST'
          : 'DASH';

  const summaryFeatures = state.upgrades.length
    ? `Upgrades: ${state.upgrades.join(', ')}`
    : `${subArchetype.replace(/_/g, ' ')} · ${worldBiome} · Sculpted PBR 3D`;

  const scoreLabel = isGtaCity
    ? '$ CASH'
    : isVoxel
      ? 'BLOCKS'
      : isHorror
        ? 'SCORE'
        : isParkour
          ? 'STAGE'
          : isFlight
            ? 'RINGS'
            : state.category === 'sports'
              ? subArchetype === 'cricket'
                ? 'RUNS'
                : 'GOALS'
              : state.kind === 'video3d'
                ? 'SHOT'
                : 'SCORE';

  const statLabel = isGtaCity
    ? 'WANTED'
    : isHorror
      ? 'KEYS'
      : isMaze
        ? 'RUNES'
        : isVoxel
          ? 'MINED'
          : isFlight
            ? 'ALT M'
            : isParkour
              ? 'CHKP'
              : state.category === 'racing'
                ? 'KM/H'
                : state.category === 'sports'
                  ? subArchetype === 'cricket'
                    ? 'WICKETS'
                    : 'GOALS'
                  : state.hasComboMultiplier
                    ? 'COMBO'
                    : 'WAVE';

  const statInit = isGtaCity
    ? '☆☆☆☆☆'
    : isHorror
      ? '0/5'
      : isMaze
        ? '0/4'
        : isVoxel || isFlight || isParkour || state.category === 'racing' || state.category === 'sports'
          ? '0'
          : '1x';

  const cssContent = `* { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
      background: ${palette.skyTop};
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      color: #f8fafc;
      touch-action: none;
    }
    canvas:not(.gta-minimap) { position: fixed; inset: 0; display: block; width: 100%; height: 100%; z-index: 0; }
    .danger-vignette {
      position: fixed; inset: 0; z-index: 12; pointer-events: none; opacity: 0;
      background: radial-gradient(circle at 50% 50%, rgba(220,38,38,0) 52%, rgba(220,38,38,0.58) 100%);
      transition: opacity 0.16s ease;
    }
    .world-popups { position: fixed; inset: 0; z-index: 19; pointer-events: none; overflow: hidden; }
    .world-popup {
      position: absolute; left: 0; top: 0; display: none;
      font-size: 14px; font-weight: 900; letter-spacing: 0.02em;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.85);
      will-change: transform, opacity;
    }
    .hud-top {
      position: fixed; top: 14px; left: 16px; right: 16px; z-index: 20;
      display: none; align-items: flex-start; justify-content: space-between; pointer-events: none;
    }
    body[data-state="playing"] .hud-top { display: flex; }
    .hud-cluster {
      display: flex; gap: 16px; align-items: baseline; flex-wrap: wrap;
      background: rgba(9, 13, 24, 0.82); border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 12px; padding: 8px 14px; pointer-events: auto;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }
    .metric { display: flex; flex-direction: column; }
    .metric-kicker {
      font-size: 10px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: #94a3b8;
    }
    .metric-val {
      font-size: 21px; font-weight: 800; line-height: 1.05;
      font-variant-numeric: tabular-nums; color: #ffffff;
      transition: transform 0.15s ease, color 0.15s ease;
    }
    .metric-val.wanted-pulse { color: #facc15; animation: nxWantedPulse 0.7s infinite alternate; }
    @keyframes nxWantedPulse {
      from { transform: scale(1); text-shadow: 0 0 6px rgba(250, 204, 21, 0.45); }
      to { transform: scale(1.06); text-shadow: 0 0 14px rgba(239, 68, 68, 0.85); }
    }
    .hp-bar-wrap {
      position: relative; width: 112px; height: 9px; border-radius: 99px;
      background: rgba(255, 255, 255, 0.15); overflow: hidden; margin-top: 5px;
    }
    .hp-ghost-fill {
      position: absolute; inset: 0 auto 0 0; width: 100%; height: 100%;
      background: rgba(251, 191, 36, 0.82); transition: width 0.55s ease;
    }
    .hp-bar-fill {
      position: relative; width: 100%; height: 100%;
      background: linear-gradient(90deg, #10b981, #34d399);
      transition: width 0.14s ease;
    }
    .armor-bar-wrap {
      width: 112px; height: 4px; border-radius: 99px;
      background: rgba(255, 255, 255, 0.12); overflow: hidden; margin-top: 3px;
    }
    .armor-bar-fill {
      width: 100%; height: 100%; background: linear-gradient(90deg, #38bdf8, #60a5fa);
      transition: width 0.18s ease;
    }
    .hud-actions { display: flex; gap: 7px; pointer-events: auto; }
    .icon-btn {
      width: 36px; height: 36px; border-radius: 10px; cursor: pointer;
      background: rgba(9, 13, 24, 0.84); border: 1px solid rgba(255, 255, 255, 0.18);
      color: #f8fafc; font-weight: 700; font-size: 11px;
      display: grid; place-items: center;
    }
    .icon-btn:hover { background: rgba(30, 41, 59, 0.96); }
    .gta-minimap {
      position: fixed; top: 74px; right: 16px; left: auto; bottom: auto; width: 92px; height: 92px; z-index: 20;
      border-radius: 14px; border: 2px solid rgba(255, 255, 255, 0.34);
      background: rgba(15, 23, 42, 0.92); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
      display: none; pointer-events: none;
    }
    body[data-state="playing"].is-gta .gta-minimap,
    body[data-state="playing"].is-maze .gta-minimap { display: block; }
    .voxel-palette {
      position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 23;
      display: none; gap: 8px; padding: 6px 10px; border-radius: 14px;
      background: rgba(9, 13, 24, 0.85); border: 1px solid rgba(255, 255, 255, 0.22);
    }
    body[data-state="playing"].is-voxel .voxel-palette { display: flex; }
    .vslot {
      border: 2px solid transparent; border-radius: 8px; padding: 5px 10px;
      font-size: 11px; font-weight: 800; color: #fff; cursor: pointer;
      background: rgba(30, 41, 59, 0.9);
    }
    .vslot.active { border-color: #fde047; background: rgba(51, 65, 85, 0.98); }
    .prompt-toast {
      position: fixed; bottom: 196px; left: 50%; transform: translateX(-50%); z-index: 23;
      max-width: calc(100vw - 32px); white-space: normal; text-align: center;
      padding: 6px 14px; border-radius: 99px; font-size: 12px; font-weight: 700;
      background: rgba(9, 13, 24, 0.9); border: 1px solid rgba(255, 255, 255, 0.22);
      color: #fde047; opacity: 0; pointer-events: none; transition: opacity 0.18s ease;
    }
    .crosshair {
      position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
      width: 22px; height: 22px; pointer-events: none; z-index: 15; display: none;
      transition: transform 0.12s ease;
    }
    body[data-state="playing"].is-shooter .crosshair { display: block; }
    body.is-aiming .crosshair { transform: translate(-50%, -50%) scale(0.72); }
    .crosshair::before, .crosshair::after {
      content: ''; position: absolute; background: rgba(255, 255, 255, 0.92);
      box-shadow: 0 0 6px ${state.accentColor};
    }
    .crosshair::before { left: 10px; top: 2px; width: 2px; height: 18px; }
    .crosshair::after { top: 10px; left: 2px; width: 18px; height: 2px; }
    .overlay-screen {
      position: fixed; inset: 0; z-index: 30;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 24px; text-align: center;
      background: radial-gradient(circle at 50% 48%, rgba(6, 10, 20, 0.84) 0%, rgba(6, 10, 20, 0.72) 56%, rgba(6, 10, 20, 0.90) 100%);
      transition: opacity 0.22s ease;
    }
    body[data-state="playing"] #start-screen,
    body[data-state="paused"] #start-screen,
    body[data-state="gameover"] #start-screen { display: none; }
    #pause-screen, #gameover-screen { display: none; }
    body[data-state="paused"] #pause-screen { display: flex; }
    body[data-state="gameover"] #gameover-screen { display: flex; }
    .pause-actions { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
    .secondary-cta {
      border: 1px solid rgba(255,255,255,0.24); border-radius: 14px; padding: 13px 22px; cursor: pointer;
      background: rgba(15, 23, 42, 0.88); color: #f8fafc; font-size: 14px; font-weight: 700;
    }
    .secondary-cta:hover { background: rgba(30, 41, 59, 0.96); }
    .title-kicker {
      font-size: 11px; font-weight: 700; letter-spacing: 0.14em;
      color: ${state.accentColor}; margin-bottom: 10px; text-transform: uppercase;
    }
    .title-h1 {
      margin: 0; font-size: clamp(2rem, 5vw, 3.6rem); font-weight: 800;
      line-height: 1.05; letter-spacing: -0.02em; color: #ffffff;
      text-shadow: 0 6px 24px rgba(0, 0, 0, 0.65); max-width: 16ch;
    }
    .title-sub {
      margin: 12px 0 24px; max-width: 470px; font-size: 14px; line-height: 1.5; color: #e2e8f0;
      text-shadow: 0 2px 10px rgba(0,0,0,0.55);
    }
    .primary-cta {
      border: 0; border-radius: 14px; padding: 14px 32px; cursor: pointer;
      background: ${state.primaryColor}; color: #ffffff; font-size: 15px; font-weight: 800;
      letter-spacing: 0.02em; box-shadow: 0 12px 28px rgba(0, 0, 0, 0.4);
      transition: transform 0.14s ease, filter 0.14s ease;
    }
    .primary-cta:hover { transform: translateY(-2px); filter: brightness(1.08); }
    .controls-hint {
      position: fixed; bottom: 14px; left: 50%; transform: translateX(-50%);
      width: calc(100vw - 32px); max-width: 680px; text-align: center;
      font-size: 11px; line-height: 1.45; color: rgba(226, 232, 240, 0.9);
      text-shadow: 0 2px 8px rgba(0,0,0,0.6); pointer-events: none;
    }
    .banner-flash {
      position: fixed; top: 84px; left: 50%; transform: translateX(-50%);
      z-index: 21; font-size: 18px; font-weight: 900; letter-spacing: 0.08em;
      color: ${state.accentColor}; text-shadow: 0 4px 16px rgba(0,0,0,0.75);
      pointer-events: none; opacity: 0; transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .touch-controls {
      position: fixed; inset: 0; z-index: 22; pointer-events: none; display: none;
    }
    body[data-state="playing"] .touch-controls { display: block; }
    #thumbstick-zone {
      position: fixed; left: 18px; bottom: 18px; width: 108px; height: 108px;
      border-radius: 50%; background: rgba(15, 23, 42, 0.5);
      border: 2px solid rgba(255, 255, 255, 0.28); pointer-events: auto;
    }
    #thumbstick-knob {
      position: absolute; left: 50%; top: 50%; width: 42px; height: 42px;
      margin-left: -21px; margin-top: -21px; border-radius: 50%;
      background: rgba(255, 255, 255, 0.92); box-shadow: 0 4px 12px rgba(0,0,0,0.45);
    }
    .action-pad {
      position: fixed; right: 16px; bottom: 18px; display: grid;
      grid-template-columns: repeat(3, auto); gap: 8px; align-items: end; pointer-events: auto;
    }
    .action-button {
      min-width: 64px; height: 64px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.34);
      background: ${state.primaryColor}; color: #fff; font-weight: 800; font-size: 11px;
      letter-spacing: 0.04em; cursor: pointer; box-shadow: 0 8px 20px rgba(0,0,0,0.45);
      grid-column: 3; grid-row: 2;
    }
    .action-button.secondary {
      min-width: 48px; height: 48px; border-radius: 50%; font-size: 10px;
      background: rgba(15, 23, 42, 0.86); border: 1.5px solid rgba(255,255,255,0.28);
      color: #f8fafc; font-weight: 800; cursor: pointer;
    }
    #secondary-btn { grid-column: 2; grid-row: 2; }
    #jump-btn { grid-column: 3; grid-row: 1; }
    #sprint-btn { grid-column: 1; grid-row: 2; }
    #aim-btn { grid-column: 2; grid-row: 1; }
    .action-button.active-toggle {
      background: ${state.accentColor}; color: #090d18; border-color: #ffffff;
    }
    @media (max-width: 560px) {
      .hud-top { top: 10px; left: 10px; right: 10px; gap: 6px; }
      .hud-cluster { gap: 10px; padding: 6px 10px; border-radius: 10px; max-width: calc(100vw - 148px); }
      .metric-kicker { font-size: 9px; }
      .metric-val { font-size: 16px; }
      .hp-bar-wrap, .armor-bar-wrap { width: 82px; }
      .hud-actions { gap: 5px; }
      .icon-btn { width: 30px; height: 30px; font-size: 9px; border-radius: 8px; }
      .gta-minimap { top: 48px; right: 10px; width: 70px; height: 70px; border-radius: 10px; }
      .prompt-toast {
        top: 68px; bottom: auto; left: 10px; transform: none;
        max-width: calc(100vw - 96px); text-align: left; font-size: 11px; padding: 5px 10px;
      }
      .banner-flash { top: 106px; font-size: 15px; }
      #thumbstick-zone { left: 12px; bottom: 14px; width: 92px; height: 92px; }
      #thumbstick-knob { width: 36px; height: 36px; margin-left: -18px; margin-top: -18px; }
      .action-pad { right: 12px; bottom: 14px; gap: 6px; }
      .action-button { min-width: 56px; height: 56px; font-size: 10px; }
      .action-button.secondary { min-width: 44px; height: 44px; font-size: 9px; }
    }`.replace(/^ {4}/gm, '');

  const indexHtmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${safeTitle}</title>
  <!-- SUMMARY: Ultra-realistic zero-credit ${safeTitle} (${summaryFeatures}) -->
  <link rel="stylesheet" href="styles/main.css" />
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
      }
    }
  </script>
</head>
<body data-state="title" class="${state.category === 'shooter' && !isTank ? 'is-shooter' : ''} ${isGtaCity ? 'is-gta' : ''} ${isMaze ? 'is-maze' : ''} ${isVoxel ? 'is-voxel' : ''}">
  <div id="danger-vignette" class="danger-vignette" aria-hidden="true"></div>
  <div id="world-popups" class="world-popups" aria-hidden="true"></div>

  <div class="hud-top">
    <div class="hud-cluster">
      <div class="metric">
        <span class="metric-kicker">${scoreLabel}</span>
        <span class="metric-val" id="hud-score">0</span>
      </div>
      <div class="metric">
        <span class="metric-kicker" id="hud-stat-label">${statLabel}</span>
        <span class="metric-val" id="hud-stat-val">${statInit}</span>
      </div>
      <div class="metric">
        <span class="metric-kicker">${isGtaCity ? 'HEALTH & ARMOR' : 'INTEGRITY'}</span>
        <div class="hp-bar-wrap">
          <div class="hp-ghost-fill" id="hud-hp-ghost"></div>
          <div class="hp-bar-fill" id="hud-hp-fill"></div>
        </div>
        <div class="armor-bar-wrap"><div class="armor-bar-fill" id="hud-armor-fill"></div></div>
      </div>
    </div>
    <div class="hud-actions">
      <button type="button" class="icon-btn" id="daynight-button" title="Toggle Day/Night [T]">SUN</button>
      <button type="button" class="icon-btn" id="mute-button" title="Mute Sound [M]">SFX</button>
      <button type="button" class="icon-btn" id="pause-button" title="Pause [P / Esc]">||</button>
      <button type="button" class="icon-btn" id="restart-button" title="Restart [R]">RST</button>
    </div>
  </div>

  <canvas id="gta-minimap" class="gta-minimap" width="92" height="92" aria-label="Radar minimap"></canvas>
  ${
    isVoxel
      ? `<div class="voxel-palette" id="voxel-palette">
      <button type="button" class="vslot active" data-btype="grass">1 Grass</button>
      <button type="button" class="vslot" data-btype="stone">2 Stone</button>
      <button type="button" class="vslot" data-btype="wood">3 Wood</button>
      <button type="button" class="vslot" data-btype="glow">4 Glow</button>
    </div>`
      : ''
  }
  <div id="prompt-toast" class="prompt-toast"></div>
  <div id="banner-flash" class="banner-flash"></div>
  <div class="crosshair" aria-hidden="true"></div>

  <div id="start-screen" class="overlay-screen">
    <div class="title-kicker">${safeCategoryLabel} · ${worldBiome.toUpperCase()} WORLD</div>
    <h1 class="title-h1">${safeTitle}</h1>
    <p class="title-sub">${
      state.kind === 'video3d'
        ? 'Ultra-realistic 3D showcase with sculpted PBR models, atmospheric lighting, and dynamic camera choreography.'
        : isGtaCity
          ? 'Explore the living 3D open-world city with articulated animations, enter parked cars (F / CAR), evade police sirens, and collect cash stacks.'
          : isVoxel
            ? 'Explore a textured 3D voxel world. Build with PLACE (Space), break blocks with MINE (E), jump ledges (Q/JUMP), and switch block materials.'
            : isHorror
              ? 'Use your 3D flashlight beam to search dark haunted halls for 5 Golden Keys while evading the patrolling Stalker, then escape through the portal.'
              : isParkour
                ? 'Leap across floating skyline platforms and rooftops, hit glowing checkpoints, dodge sweeping hazard beams, and reach the summit crown!'
                : isMaze
                  ? 'Navigate the 3D stone labyrinth using your minimap radar, collect 4 glowing runes, dodge the sentinel, and unlock the portal.'
                  : isTank
                    ? 'Command an armored 3D battle tank across desert dunes, steer around bunkers, and fire explosive cannon shells at enemy tanks.'
                    : isFlight
                      ? 'Pilot in full 3D altitude flight! Climb/dive with W/S, steer through glowing sky rings, and fire lasers at aerial drones.'
                      : state.category === 'sports'
                        ? subArchetype === 'cricket'
                          ? 'Step up to the pitch, position your batsman, and press Space (HIT) to smash incoming deliveries past fielders!'
                          : 'Dribble with WASD / Arrow keys or thumbstick and press Space (KICK) to fire the ball past defenders into the 3D goal.'
                        : state.category === 'shooter'
                          ? 'Move with WASD / Arrows, hold Shift to sprint, aim & press Space (or tap FIRE) to blast patrolling drones and enemies.'
                          : 'WASD / Arrow keys to steer & move, Space to trigger actions, Shift to sprint, or use the virtual controls on mobile.'
    }</p>
    <button type="button" id="start-btn" class="primary-cta" data-start="true">
      ${state.kind === 'video3d' ? 'Watch 3D Scene' : 'Play Now'}
    </button>
    <div class="controls-hint">${
      isGtaCity
        ? 'WASD Move/Drive · Shift Sprint · F Enter/Exit Car · Space Fire/Nitro · Esc Pause'
        : isVoxel
          ? 'WASD Move · Space Place · E Mine · Q/Jump · 1-4 Block Type · Esc Pause'
          : isHorror
            ? 'WASD Move · Space Flare · Shift Sprint · Esc Pause · R Restart'
            : `WASD Move · Shift Sprint · Space ${actionLabel} · T Day/Night · Esc Pause`
    }</div>
  </div>

  <div id="pause-screen" class="overlay-screen">
    <div class="title-kicker">GAME PAUSED</div>
    <h1 class="title-h1">${safeTitle}</h1>
    <p class="title-sub">WASD / Arrows Move · Shift Sprint · Space ${actionLabel} · ${isGtaCity ? 'F Car · ' : ''}T Time Shift · M Mute · R Restart</p>
    <div class="pause-actions">
      <button type="button" id="resume-btn" class="primary-cta">Resume</button>
      <button type="button" id="pause-daynight-btn" class="secondary-cta">Shift Day / Night</button>
      <button type="button" id="pause-restart-btn" class="secondary-cta">Restart Run</button>
    </div>
  </div>

  <div id="gameover-screen" class="overlay-screen">
    <div class="title-kicker">${isGtaCity ? 'WASTED' : isHorror ? 'CAUGHT IN THE DARK' : 'RUN COMPLETE'}</div>
    <h1 class="title-h1">${isGtaCity ? 'Cash Stashed: $' : 'Final Score: '}<span id="final-score">0</span></h1>
    <p class="title-sub">Best run: <span id="best-score">0</span> pts</p>
    <button type="button" id="play-again-btn" class="primary-cta">Play Again</button>
  </div>

  <div class="touch-controls">
    <div id="thumbstick-zone" class="thumbstick"><div id="thumbstick-knob"></div></div>
    <div class="action-pad">
      <button type="button" id="sprint-btn" class="action-button secondary">RUN</button>
      <button type="button" id="aim-btn" class="action-button secondary">${state.category === 'shooter' || isGtaCity ? 'AIM' : 'RLD'}</button>
      ${actionLabel !== 'JUMP' ? '<button type="button" id="jump-btn" class="action-button secondary">JUMP</button>' : ''}
      <button type="button" id="secondary-btn" class="action-button secondary">${secondaryLabel}</button>
      <button type="button" id="action-button" class="action-button">${actionLabel}</button>
    </div>
  </div>

  <script>
    (function () {
      var s = document.getElementById('start-btn');
      if (s) s.addEventListener('click', function () { document.body.dataset.state = 'playing'; });
    })();
  </script>
  <script type="module" src="src/main.js"></script>
</body>
</html>`;

  const mainJsContent = `import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CFG } from './config.js';
import { createPbrTextureLibrary } from './pbrTextures.js';
import { createCharacterRigEngine } from './characterRig.js';
import { createAudioEngine } from './audio.js';
import { createVfxEngine } from './vfx.js';
import { createWorldEnvironment } from './world.js';

    const promptLower = String(CFG.rawPrompt || CFG.title || '').toLowerCase();
    const isGtaCity = CFG.subArchetype === 'open_world_gta';
    const isVoxel = CFG.subArchetype === 'voxel_sandbox';
    const isHorror = CFG.subArchetype === 'horror_survival';
    const isParkour = CFG.subArchetype === 'parkour';
    const isMaze = CFG.subArchetype === 'maze_puzzle';
    const isFlight = CFG.subArchetype === 'flight_sim' || CFG.subArchetype === 'space_shooter';
    const isTank = CFG.subArchetype === 'tank_war';
    const isCricket = CFG.subArchetype === 'cricket';
    const isBikeTheme = /\b(bike|motorcycle|motorbike|superbike|ducati|harley|ktm|scooter)\b/.test(promptLower) && !/\b(car|lamborghini|ferrari)\b/.test(promptLower);
    const isBoatTheme = /\b(boat|ship|pirate|yacht|jetski|jet ?ski)\b/.test(promptLower);
    const isHeroSuitTheme = /\b(spider|superhero|iron\s?man|batman|superman|acrobat|parkour)\b/.test(promptLower) || isParkour;
    const isKnightTheme = CFG.category === 'fighting' || /\b(knight|samurai|ninja|sword|warrior|gladiator|paladin)\b/.test(promptLower);
    const isDragonEnemy = /\b(dragon|wyvern|dinosaur|t-?rex|trex|raptor|dino)\b/.test(promptLower);

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const label = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(label);
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isHorror ? 0.95 : 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CFG.palette.skyBottom);
    scene.fog = new THREE.FogExp2(
      CFG.palette.fog,
      isHorror ? 0.036 : CFG.weather === 'mist' ? 0.018 : CFG.worldBiome === 'space' ? 0.005 : 0.0085
    );

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 480);
    camera.position.set(0, 5.8, 11.5);
    scene.add(camera);

    let composer = null, bloomPass = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        CFG.palette.isDark ? 0.38 : 0.2,
        0.42,
        0.92
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    // GLTF + Draco (JS fallback safe for srcDoc opaque origins) + Meshopt Auto-Asset Stream Loader
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    dracoLoader.setDecoderConfig({ type: 'js' });
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    const activeMixers = [];

    const { maxAniso, heightCanvasToNormalCanvas, makePbrTextureSet } = createPbrTextureLibrary(renderer, isSoftwareGl);
    const { createAnimState, buildArticulatedHumanoid, updateHumanoidRig } = createCharacterRigEngine({
      makePbrTextureSet,
      isSoftwareGl,
    });
    const { playTone, playNoiseBurst, sfx, toggleMuted } = createAudioEngine();
    const {
      spawnExhaust,
      spawnShellCasing,
      spawnExplosion,
      triggerMuzzleFlash,
      spawnWorldPopup,
      updatePoolsAndPopups,
    } = createVfxEngine({
      scene,
      camera,
      sfx,
      onExplosionSparks: (x, y, z, count) => spawnSparks(x, y, z, count),
    });

    const {
      groundHeightAt,
      skyDome,
      sunDisc,
      mountainMat,
      renderSkyTexture,
      buildContouredGround,
      buildSteppedTower,
      buildSculptedTree,
      buildStreetLamp,
      scatterInstancedNature,
    } = createWorldEnvironment({
      scene,
      CFG,
      isSoftwareGl,
      isGtaCity,
      isParkour,
      isVoxel,
      isHorror,
      isMaze,
      isFlight,
      isBoatTheme,
      makePbrTextureSet,
      maxAniso,
    });
    const skyDomeMat = skyDome.material;

    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(360 * 3);
    for (let i = 0; i < 360; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.48;
      const r = 210 + Math.random() * 45;
      starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starFieldMat = new THREE.PointsMaterial({
      color: '#e2e8f0', size: 1.25, fog: false, transparent: true,
      opacity: (CFG.worldBiome === 'space' || CFG.palette.isDark) ? 0.95 : 0.0
    });
    scene.add(new THREE.Points(starGeo, starFieldMat));
    if (CFG.worldBiome === 'space') {
      const planetGrp = new THREE.Group();
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(18, 28, 20),
        new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.72, metalness: 0.1 })
      );
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(24, 34, 40),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', side: THREE.DoubleSide, transparent: true, opacity: 0.62, roughness: 0.5 })
      );
      ring.rotation.x = Math.PI * 0.42;
      planetGrp.add(planet, ring);
      planetGrp.position.set(-48, 42, -110);
      scene.add(planetGrp);
    }

    // 3-Point Warm/Cool Lighting Rig
    const hemi = new THREE.HemisphereLight(CFG.palette.hemiSky, CFG.palette.hemiGround, CFG.palette.hemiIntensity);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(CFG.palette.sunColor, CFG.palette.sunIntensity);
    sun.position.set(28, 46, 22);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    sun.shadow.camera.left = -48; sun.shadow.camera.right = 48;
    sun.shadow.camera.top = 48; sun.shadow.camera.bottom = -48;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight(CFG.accentColor, isHorror ? 0.25 : 0.65);
    rimLight.position.set(-22, 14, -24);
    scene.add(rimLight);

    // High-Res 512x512 Seamless Procedural Albedo + Sobel Normal + Roughness + Bump PBR Textures
    const baseTerrainPbr = makePbrTextureSet(
      CFG.category === 'racing' ? 'asphalt' : (CFG.worldBiome === 'city' || CFG.worldBiome === 'colosseum' || isMaze || isHorror) ? 'stone' : 'foliage',
      CFG.palette.groundA,
      CFG.palette.groundB,
      CFG.category === 'racing' || CFG.worldBiome === 'stadium' ? 1 : 22,
      CFG.worldBiome === 'stadium' ? 1 : 24,
      CFG.weather === 'rain' || CFG.palette.isDark
    );
    const facadePbr = makePbrTextureSet('concrete_facade', CFG.palette.isDark ? '#1e293b' : '#475569', '#94a3b8', 2, 3);
    const stonePbr = makePbrTextureSet('stone', CFG.worldBiome === 'desert' ? '#b45309' : '#64748b', '#475569', 3, 3);
    const barkPbr = makePbrTextureSet('bark', '#5c3a21', '#3b2313', 1, 2);
    const sidewalkPbr = makePbrTextureSet('sidewalk', '#64748b', '#475569', 3, 3);

    function createGroundTextures() {
      if (CFG.category !== 'racing' && CFG.worldBiome !== 'stadium' && CFG.worldBiome !== 'cyber_grid' && CFG.worldBiome !== 'colosseum' && !isMaze && !isHorror) {
        return {
          map: baseTerrainPbr.map,
          bump: baseTerrainPbr.bumpMap,
          normal: baseTerrainPbr.normalMap,
          rough: baseTerrainPbr.roughnessMap
        };
      }
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = CFG.palette.groundA;
      ctx.fillRect(0, 0, 512, 512);

      if (CFG.category === 'racing') {
        ctx.fillStyle = '#171f2e';
        ctx.fillRect(108, 0, 296, 512);
        for (let i = 0; i < 1600; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(112 + Math.random() * 288, Math.random() * 512, 2, 2);
        }
        for (let y = 0; y < 512; y += 32) {
          ctx.fillStyle = (y / 32) % 2 === 0 ? '#ef4444' : '#f8fafc';
          ctx.fillRect(102, y, 10, 32);
          ctx.fillRect(400, y, 10, 32);
        }
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(116, 0, 4, 512);
        ctx.fillRect(392, 0, 4, 512);
        ctx.fillStyle = CFG.accentColor;
        for (let y = 0; y < 512; y += 64) {
          ctx.fillRect(204, y, 5, 34);
          ctx.fillRect(303, y, 5, 34);
        }
      } else if (CFG.worldBiome === 'stadium') {
        for (let y = 0; y < 512; y += 64) {
          ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
          ctx.fillRect(0, y, 512, 64);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 4;
        ctx.strokeRect(24, 24, 464, 464);
        ctx.beginPath(); ctx.arc(256, 256, 68, 0, Math.PI * 2); ctx.stroke();
      } else if (CFG.worldBiome === 'cyber_grid' || CFG.worldBiome === 'colosseum' || isMaze || isHorror) {
        ctx.strokeStyle = isHorror ? 'rgba(255,255,255,0.05)' : CFG.worldBiome === 'cyber_grid' ? CFG.accentColor : 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 2;
        for (let k = 0; k <= 512; k += 64) {
          ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 512); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(512, k); ctx.stroke();
        }
      }

      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = maxAniso;
      const repX = CFG.category === 'racing' || CFG.worldBiome === 'stadium' ? 1 : 22;
      const repY = CFG.worldBiome === 'stadium' ? 1 : 24;
      map.repeat.set(repX, repY);
      return {
        map,
        bump: baseTerrainPbr.bumpMap,
        normal: baseTerrainPbr.normalMap,
        rough: baseTerrainPbr.roughnessMap
      };
    }

    const { map: groundTex, bump: groundBump, normal: groundNormal, rough: groundRough } = createGroundTextures();
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      normalMap: groundNormal,
      roughnessMap: groundRough,
      bumpMap: groundBump,
      bumpScale: 0.08,
      color: 0xffffff,
      roughness: CFG.weather === 'rain' ? 0.34 : CFG.worldBiome === 'snow_peak' ? 0.55 : 0.92,
      metalness: CFG.weather === 'rain' ? 0.24 : 0.04,
      envMapIntensity: CFG.weather === 'rain' ? 0.52 : 0.2,
    });
    const groundW = CFG.worldBiome === 'stadium' ? 74 : 280;
    const ground = buildContouredGround(groundMat, groundW);
    scene.add(ground);

    let roadTex = null;
    const asphaltPbr = makePbrTextureSet('asphalt', '#1f2937', '#111827', 1, 14, CFG.weather === 'rain' || isGtaCity);
    if (isGtaCity) {
      const ac = document.createElement('canvas');
      ac.width = 256; ac.height = 256;
      const actx = ac.getContext('2d');
      actx.fillStyle = '#1f2937';
      actx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        actx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.14)';
        actx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
      actx.fillStyle = '#e2e8f0';
      actx.fillRect(8, 0, 4, 256);
      actx.fillRect(244, 0, 4, 256);
      actx.fillStyle = '#facc15';
      for (let y = 0; y < 256; y += 44) actx.fillRect(125, y, 6, 24);
      const aveTex = new THREE.CanvasTexture(ac);
      aveTex.colorSpace = THREE.SRGBColorSpace;
      aveTex.wrapS = aveTex.wrapT = THREE.RepeatWrapping;
      aveTex.anisotropy = maxAniso;
      aveTex.repeat.set(1, 14);
      const aveMat = new THREE.MeshStandardMaterial({
        map: aveTex,
        normalMap: asphaltPbr.normalMap,
        roughnessMap: asphaltPbr.roughnessMap,
        roughness: CFG.weather === 'rain' ? 0.24 : 0.72,
        metalness: 0.14
      });
      const avenues = [-54, -18, 18, 54];
      avenues.forEach((pos) => {
        const ns = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 188), aveMat);
        ns.rotation.x = -Math.PI / 2;
        ns.position.set(pos, 0.02, 0);
        ns.receiveShadow = !isSoftwareGl;
        const ew = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 188), aveMat);
        ew.rotation.x = -Math.PI / 2;
        ew.rotation.z = Math.PI / 2;
        ew.position.set(0, 0.025, pos);
        ew.receiveShadow = !isSoftwareGl;
        scene.add(ns, ew);
      });
    } else if (CFG.category === 'racing') {
      const rc = document.createElement('canvas');
      rc.width = 512; rc.height = 512;
      const rctx = rc.getContext('2d');
      rctx.fillStyle = '#182030';
      rctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2400; i++) {
        rctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
        rctx.fillRect(16 + Math.random() * 480, Math.random() * 512, 2, 2);
      }
      for (let y = 0; y < 512; y += 32) {
        rctx.fillStyle = (y / 32) % 2 === 0 ? '#ef4444' : '#f8fafc';
        rctx.fillRect(0, y, 16, 32);
        rctx.fillRect(496, y, 16, 32);
      }
      rctx.fillStyle = '#e2e8f0';
      rctx.fillRect(22, 0, 5, 512);
      rctx.fillRect(485, 0, 5, 512);
      rctx.fillStyle = CFG.themeMode === 'daylight' ? '#f8fafc' : CFG.accentColor;
      for (let y = 0; y < 512; y += 64) {
        rctx.fillRect(172, y, 7, 34);
        rctx.fillRect(333, y, 7, 34);
      }
      roadTex = new THREE.CanvasTexture(rc);
      roadTex.colorSpace = THREE.SRGBColorSpace;
      roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
      roadTex.anisotropy = maxAniso;
      roadTex.repeat.set(1, 22);
      const roadMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(25, 260),
        new THREE.MeshStandardMaterial({
          map: roadTex,
          normalMap: asphaltPbr.normalMap,
          roughnessMap: asphaltPbr.roughnessMap,
          roughness: CFG.weather === 'rain' ? 0.18 : 0.62,
          metalness: CFG.weather === 'rain' ? 0.38 : 0.14,
        })
      );
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.position.y = 0.018;
      roadMesh.receiveShadow = !isSoftwareGl;
      scene.add(roadMesh);
    }

    let waterOcean = null, waterPbr = null;
    if (CFG.worldBiome === 'coastal' || isBoatTheme) {
      waterPbr = makePbrTextureSet('water', '#0284c7', '#38bdf8', 12, 12, true);
      const waterMat = new THREE.MeshPhysicalMaterial({
        map: waterPbr.map,
        normalMap: waterPbr.normalMap,
        roughnessMap: waterPbr.roughnessMap,
        color: '#0284c7',
        roughness: 0.14,
        metalness: 0.18,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.88,
      });
      waterOcean = new THREE.Mesh(
        isBoatTheme ? new THREE.PlaneGeometry(240, 240, 12, 12) : new THREE.RingGeometry(24, 150, 48),
        waterMat
      );
      waterOcean.rotation.x = -Math.PI / 2;
      waterOcean.position.y = 0.05;
      scene.add(waterOcean);
    }

    const windowTex = facadePbr.map;
    const swayFoliage = [];
    const spinProps = [];
    const slidingGates = [];
    const ambientPedestrians = [];
    const ambientTraffic = [];

    function makeWheel() {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.13, 12, 22),
        new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.9, metalness: 0.05 })
      );
      tire.rotation.y = Math.PI / 2;
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.2, 14),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.22, metalness: 0.92 })
      );
      rim.rotation.z = Math.PI / 2;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: CFG.accentColor, roughness: 0.35, metalness: 0.8 })
      );
      disc.rotation.z = Math.PI / 2;
      wg.add(tire, rim, disc);
      return wg;
    }

    function makeStreetCar(bodyColor, isCop = false, enableSirenLights = false) {
      const cg = new THREE.Group();
      const chassisGroup = new THREE.Group();
      cg.add(chassisGroup);
      const wheels = [];
      const frontSteerPivots = [];
      const side = new THREE.Shape();
      side.moveTo(-2.05, 0.22);
      side.lineTo(-2.0, 0.56);
      side.quadraticCurveTo(-1.35, 0.72, -0.72, 0.76);
      side.quadraticCurveTo(-0.2, 1.24, 0.45, 1.22);
      side.quadraticCurveTo(1.2, 1.15, 1.9, 0.8);
      side.lineTo(2.04, 0.44);
      side.lineTo(1.88, 0.22);
      side.closePath();
      const cGeo = new THREE.ExtrudeGeometry(side, { depth: 1.66, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 2 });
      cGeo.center();
      cGeo.rotateY(Math.PI / 2);
      const paintMat = new THREE.MeshPhysicalMaterial({ color: bodyColor, metalness: 0.72, roughness: 0.2, clearcoat: 1.0 });
      const body = new THREE.Mesh(cGeo, paintMat);
      body.position.y = 0.66;
      body.castShadow = !isSoftwareGl;
      chassisGroup.add(body);

      const canopyGeo = new THREE.SphereGeometry(0.72, 16, 12);
      canopyGeo.scale(1.0, 0.54, 1.48);
      const canopy = new THREE.Mesh(
        canopyGeo,
        new THREE.MeshPhysicalMaterial({ color: '#0f172a', metalness: 0.2, roughness: 0.08, clearcoat: 1.0, transparent: true, opacity: 0.48 })
      );
      canopy.position.set(0, 1.0, 0.08);
      chassisGroup.add(canopy);

      // Steering Wheel + Openable Driver Door
      const steeringWheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.025, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.6 })
      );
      steeringWheel.position.set(-0.32, 0.86, -0.45);
      steeringWheel.rotation.x = 0.45;
      chassisGroup.add(steeringWheel);

      const doorPivot = new THREE.Group();
      doorPivot.position.set(-0.88, 0.58, -0.58);
      const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.02), paintMat);
      doorMesh.position.set(0, 0, 0.51);
      doorPivot.add(doorMesh);
      chassisGroup.add(doorPivot);

      const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
      [-0.6, 0.6].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.1), headMat);
        hl.position.set(lx, 0.54, -2.06);
        chassisGroup.add(hl);
      });
      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.08), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      tail.position.set(0, 0.68, 2.06);
      chassisGroup.add(tail);

      let sirenA = null, sirenB = null, sirenLight = null;
      if (isCop) {
        const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.36, 1.4), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }));
        doorStripe.position.set(0, 0.62, 0.05);
        sirenA = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        sirenA.position.set(-0.26, 1.38, 0.08);
        sirenA.userData.keepOnGlbSwap = true;
        sirenB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: '#3b82f6' }));
        sirenB.position.set(0.26, 1.38, 0.08);
        sirenB.userData.keepOnGlbSwap = true;
        chassisGroup.add(doorStripe, sirenA, sirenB);
        if (enableSirenLights) {
          sirenLight = new THREE.PointLight('#ef4444', 0, 14);
          sirenLight.position.set(0, 1.75, 0.08);
          sirenLight.userData.keepOnGlbSwap = true;
          chassisGroup.add(sirenLight);
        }
      }

      [[-0.94, 0.4, -1.26, true], [0.94, 0.4, -1.26, true], [-0.94, 0.4, 1.26, false], [0.94, 0.4, 1.26, false]].forEach(([wx, wy, wz, isFront]) => {
        const pivot = new THREE.Group();
        pivot.position.set(wx, wy, wz);
        const w = makeWheel();
        pivot.add(w);
        cg.add(pivot);
        wheels.push(w);
        if (isFront) frontSteerPivots.push(pivot);
      });
      return { group: cg, chassisGroup, wheels, frontSteerPivots, steeringWheel, doorPivot, sirenA, sirenB, sirenLight };
    }

    function makeBattleTank(hullColor) {
      const tg = new THREE.Group();
      const armorMat = new THREE.MeshStandardMaterial({ color: hullColor, metalness: 0.65, roughness: 0.42 });
      const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.55 });
      [-1.08, 1.08].forEach((tx) => {
        const track = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 3.6), darkMat);
        track.position.set(tx, 0.35, 0);
        track.castShadow = !isSoftwareGl;
        tg.add(track);
      });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 3.35), armorMat);
      hull.position.set(0, 0.72, 0);
      hull.castShadow = !isSoftwareGl;
      tg.add(hull);

      const turret = new THREE.Group();
      turret.position.set(0, 1.24, -0.05);
      const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.84, 0.5, 8), armorMat);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.3, 10), darkMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, -1.35);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 10), new THREE.MeshBasicMaterial({ color: CFG.accentColor }));
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, -2.5);
      turret.add(cupola, barrel, muzzle);
      tg.add(turret);
      return { group: tg, turret };
    }

    // Build Sculpted Composite / Articulated 3D Hero Assembly
    const heroParts = {
      leftArm: null, rightArm: null, leftLeg: null, rightLeg: null,
      wheels: [], frontSteerPivots: [], chassisGroup: null,
      weapon: null, flame: null, turret: null, rig: null, anim: null
    };
    const contactShadowTex = (() => {
      const sc = document.createElement('canvas');
      sc.width = 128; sc.height = 128;
      const sctx = sc.getContext('2d');
      const rg = sctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      rg.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
      rg.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = rg;
      sctx.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(sc);
    })();
    function makeContactShadowDisc(radius = 1.25) {
      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 2, radius * 2),
        new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.9, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.032;
      disc.userData.keepOnGlbSwap = true;
      return disc;
    }

    function buildHeroModel() {
      const g = new THREE.Group();
      const shadowDisc = makeContactShadowDisc(CFG.category === 'racing' || isTank ? 2.1 : 1.05);
      g.add(shadowDisc);
      g.userData.shadowDisc = shadowDisc;

      if (isTank) {
        const tank = makeBattleTank(CFG.primaryColor || '#15803d');
        g.add(tank.group);
        heroParts.turret = tank.turret;
        heroParts.chassisGroup = tank.group;
      } else if (isBoatTheme) {
        const hullMat = new THREE.MeshPhysicalMaterial({ color: CFG.primaryColor || '#92400e', roughness: 0.35, metalness: 0.2, clearcoat: 0.6 });
        const trimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
        const chassis = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.ConeGeometry(1.05, 4.4, 6), hullMat);
        hull.rotation.x = Math.PI / 2;
        hull.scale.set(1.1, 1.0, 0.52);
        hull.position.y = 0.55;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 3.1), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.7 }));
        deck.position.set(0, 0.78, 0.15);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), trimMat);
        mast.position.set(0, 2.25, -0.2);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 0.08), trimMat);
        sail.position.set(0, 2.35, -0.1);
        chassis.add(hull, deck, mast, sail);
        g.add(chassis);
        heroParts.chassisGroup = chassis;
      } else if (isBikeTheme) {
        const paintMat = new THREE.MeshPhysicalMaterial({ color: CFG.primaryColor || '#dc2626', metalness: 0.72, roughness: 0.18, clearcoat: 1.0 });
        const darkMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.78, roughness: 0.35 });
        const fPivot = new THREE.Group(); fPivot.position.set(0, 0.4, -1.15);
        const fWheel = makeWheel(); fWheel.scale.set(0.7, 0.92, 0.92); fPivot.add(fWheel);
        const rWheel = makeWheel(); rWheel.scale.set(0.75, 0.92, 0.92); rWheel.position.set(0, 0.4, 1.05);
        heroParts.wheels.push(fWheel, rWheel);
        heroParts.frontSteerPivots.push(fPivot);
        const chassis = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 2.05), darkMat);
        frame.position.set(0, 0.72, -0.05);
        const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 1.15), paintMat);
        fairing.position.set(0, 0.94, -0.45);
        fairing.rotation.x = 0.25;
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), darkMat);
        fork.position.set(0, 0.85, -0.96); fork.rotation.x = 0.38;
        const riderBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.62, 6, 10), paintMat);
        riderBody.position.set(0, 1.38, 0.18); riderBody.rotation.x = -0.52;
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), new THREE.MeshPhysicalMaterial({ color: '#f8fafc', clearcoat: 1 }));
        helmet.position.set(0, 1.78, -0.15);
        chassis.add(frame, fairing, fork, riderBody, helmet);
        g.add(fPivot, rWheel, chassis);
        heroParts.chassisGroup = chassis;
      } else if (CFG.category === 'racing' || CFG.subArchetype === 'supercar' || CFG.subArchetype === 'open_world_drive') {
        const side = new THREE.Shape();
        side.moveTo(-2.15, 0.22);
        side.lineTo(-2.12, 0.56);
        side.quadraticCurveTo(-1.45, 0.72, -0.78, 0.76);
        side.quadraticCurveTo(-0.22, 1.24, 0.45, 1.22);
        side.quadraticCurveTo(1.25, 1.15, 1.98, 0.82);
        side.lineTo(2.12, 0.45);
        side.lineTo(1.95, 0.22);
        side.closePath();

        const chassisGeo = new THREE.ExtrudeGeometry(side, {
          depth: 1.72, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 3,
        });
        chassisGeo.center();
        chassisGeo.rotateY(Math.PI / 2);

        const chassisGroup = new THREE.Group();
        const paintMat = new THREE.MeshPhysicalMaterial({
          color: CFG.primaryColor, metalness: 0.75, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.08,
        });
        const chassis = new THREE.Mesh(chassisGeo, paintMat);
        chassis.position.y = 0.68;
        chassis.castShadow = !isSoftwareGl;
        chassisGroup.add(chassis);

        const canopyGeo = new THREE.SphereGeometry(0.76, 20, 14);
        canopyGeo.scale(1.02, 0.55, 1.55);
        const canopy = new THREE.Mesh(canopyGeo, new THREE.MeshPhysicalMaterial({
          color: '#0b1322', metalness: 0.15, roughness: 0.06, clearcoat: 1.0,
        }));
        canopy.position.set(0, 1.02, 0.1);
        chassisGroup.add(canopy);

        const carbonMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.82, roughness: 0.34 });
        const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.07, 0.42), carbonMat);
        splitter.position.set(0, 0.26, -2.06);
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.08, 0.38), carbonMat);
        wing.position.set(0, 1.28, 1.92);
        wing.rotation.x = 0.14;
        [-0.58, 0.58].forEach((sx) => {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.18), carbonMat);
          strut.position.set(sx, 1.08, 1.88);
          chassisGroup.add(strut);
        });
        chassisGroup.add(splitter, wing);

        const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
        [-0.64, 0.64].forEach((lx) => {
          const hl = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.16, 4, 8), headMat);
          hl.rotation.z = Math.PI / 2;
          hl.position.set(lx, 0.56, -2.14);
          chassisGroup.add(hl);
        });
        const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.09, 0.08), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        tailBar.position.set(0, 0.72, 2.15);
        chassisGroup.add(tailBar);
        g.add(chassisGroup);
        heroParts.chassisGroup = chassisGroup;

        [[-0.96, 0.42, -1.32, true], [0.96, 0.42, -1.32, true], [-0.96, 0.42, 1.32, false], [0.96, 0.42, 1.32, false]].forEach(([wx, wy, wz, isFront]) => {
          const pivot = new THREE.Group();
          pivot.position.set(wx, wy, wz);
          const w = makeWheel();
          pivot.add(w);
          g.add(pivot);
          heroParts.wheels.push(w);
          if (isFront) heroParts.frontSteerPivots.push(pivot);
        });
      } else if (isFlight) {
        const fusePts = [
          new THREE.Vector2(0.01, -2.3),
          new THREE.Vector2(0.32, -1.2),
          new THREE.Vector2(0.48, 0.2),
          new THREE.Vector2(0.36, 1.7),
          new THREE.Vector2(0.24, 2.0),
        ];
        const fuseGeo = new THREE.LatheGeometry(fusePts, 18);
        fuseGeo.rotateX(Math.PI / 2);
        const hullMat = new THREE.MeshPhysicalMaterial({ color: CFG.primaryColor, metalness: 0.85, roughness: 0.2, clearcoat: 0.9 });
        const fuse = new THREE.Mesh(fuseGeo, hullMat);
        fuse.position.y = 1.4;
        g.add(fuse);

        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, -0.6);
        wingShape.lineTo(2.35, 1.15);
        wingShape.lineTo(2.35, 1.55);
        wingShape.lineTo(0, 1.2);
        wingShape.closePath();
        const rWingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
        rWingGeo.rotateX(Math.PI / 2);
        const wingMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.78, roughness: 0.28 });
        const rWing = new THREE.Mesh(rWingGeo, wingMat);
        rWing.position.set(0, 1.38, 0);
        const lWing = rWing.clone();
        lWing.scale.x = -1;
        g.add(rWing, lWing);

        const canopy = new THREE.Mesh(
          new THREE.SphereGeometry(0.38, 16, 12),
          new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', metalness: 0.2, roughness: 0.08, clearcoat: 1 })
        );
        canopy.scale.set(0.85, 0.65, 2.1);
        canopy.position.set(0, 1.72, -0.45);
        g.add(canopy);

        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.26, 1.2, 12),
          new THREE.MeshBasicMaterial({ color: CFG.accentColor, transparent: true, opacity: 0.85 })
        );
        flame.rotation.x = Math.PI / 2;
        flame.position.set(0, 1.4, 2.55);
        g.add(flame);
        heroParts.flame = flame;
      } else {
        const humanoid = buildArticulatedHumanoid({
          primaryColor: isHeroSuitTheme ? '#dc2626' : isKnightTheme ? '#94a3b8' : CFG.primaryColor,
          accentColor: CFG.accentColor,
          pantsColor: isGtaCity ? '#1e293b' : isHeroSuitTheme ? '#1d4ed8' : isKnightTheme ? '#334155' : '#0f172a',
          isVoxel,
          isArmor: isKnightTheme,
          isHeroSuit: isHeroSuitTheme,
          emissiveAccent: isHeroSuitTheme || isKnightTheme,
          style: isKnightTheme ? 'knight' : isHeroSuitTheme ? 'hero_suit' : isGtaCity ? 'gta_hero' : CFG.category === 'sports' ? 'sports' : 'survival',
          weapon: isKnightTheme ? 'sword' : isCricket ? 'bat' : (CFG.category === 'shooter' || isGtaCity) ? 'rifle' : isHorror ? 'torch' : 'none',
        });
        g.add(humanoid.root);
        heroParts.rig = humanoid.rig;
        heroParts.anim = humanoid.anim;
        heroParts.leftArm = humanoid.rig.upperArmL;
        heroParts.rightArm = humanoid.rig.upperArmR;
        heroParts.leftLeg = humanoid.rig.thighL;
        heroParts.rightLeg = humanoid.rig.thighR;
        heroParts.weapon = humanoid.rig.weaponPivot || humanoid.rig.upperArmR;
      }
      return g;
    }

    const hero = buildHeroModel();
    if (isFlight) hero.position.set(0, 7.5, 0);
    scene.add(hero);

    // Horror Flashlight SpotLight
    let horrorFlashlight = null;
    if (isHorror) {
      horrorFlashlight = new THREE.SpotLight('#fef3c7', 5.2, 34, Math.PI / 5.2, 0.48, 1.3);
      horrorFlashlight.position.set(0, 1.65, 0);
      horrorFlashlight.castShadow = !isSoftwareGl;
      const target = new THREE.Object3D();
      target.position.set(0, 1.1, -10);
      hero.add(target);
      horrorFlashlight.target = target;
      hero.add(horrorFlashlight);
    }

    let fpsBlaster = null;
    if (CFG.cameraView === 'First-Person' && CFG.category === 'shooter' && !isTank) {
      fpsBlaster = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.11, 0.56),
        new THREE.MeshPhysicalMaterial({ color: '#1e293b', metalness: 0.88, roughness: 0.22, clearcoat: 0.7 })
      );
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, 0.46, 12),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.92, roughness: 0.18 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, -0.34);
      const glowStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.025, 0.38),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      glowStrip.position.set(0, 0.068, -0.08);
      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.01, 8, 16),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      muzzleRing.position.set(0, 0.02, -0.57);
      fpsBlaster.add(body, barrel, glowStrip, muzzleRing);
      fpsBlaster.position.set(0.28, -0.24, -0.66);
      camera.add(fpsBlaster);
      hero.visible = false;
    }

    const foliagePbr = makePbrTextureSet('foliage', CFG.worldBiome === 'snow_peak' ? '#cbd5e1' : '#166534', '#22c55e', 2, 2);
    const bldgMat = new THREE.MeshStandardMaterial({
      map: facadePbr.map, normalMap: facadePbr.normalMap, roughnessMap: facadePbr.roughnessMap,
      color: 0xffffff, roughness: 0.38, metalness: 0.42
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stonePbr.map, normalMap: stonePbr.normalMap, roughnessMap: stonePbr.roughnessMap,
      color: CFG.worldBiome === 'desert' ? '#d97706' : '#64748b', roughness: 0.88, metalness: 0.06, envMapIntensity: 0.28
    });
    const barkMat = new THREE.MeshStandardMaterial({
      map: barkPbr.map, normalMap: barkPbr.normalMap, roughnessMap: barkPbr.roughnessMap,
      color: 0xffffff, roughness: 0.94, envMapIntensity: 0.18
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: foliagePbr.map, normalMap: foliagePbr.normalMap, roughnessMap: foliagePbr.roughnessMap,
      color: CFG.worldBiome === 'snow_peak' ? '#e2e8f0' : 0xffffff, roughness: 0.82, envMapIntensity: 0.24
    });

    const cityColliders = [];
    const parkedCars = [];
    const platforms = [];
    const hazardBars = [];
    const checkpointPads = [];
    const flightRings = [];
    const voxelBlocks = new Map();
    const voxelSize = 1.6;
    let voxelCursor = null;
    let voxelMats = {};
    let selectedBlockType = 'grass';
    let blocksBuilt = 0, blocksMined = 0;
    let exitPortal = null;

    if (isVoxel) {
      function makeVoxelTex(baseHex, speckHex, gridHex) {
        const cv = document.createElement('canvas');
        cv.width = 64; cv.height = 64;
        const c = cv.getContext('2d');
        c.fillStyle = baseHex; c.fillRect(0, 0, 64, 64);
        for (let y = 0; y < 64; y += 8) {
          for (let x = 0; x < 64; x += 8) {
            if ((x + y) % 16 === 0) { c.fillStyle = speckHex; c.fillRect(x, y, 8, 8); }
          }
        }
        c.strokeStyle = gridHex; c.lineWidth = 2; c.strokeRect(1, 1, 62, 62);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.magFilter = THREE.NearestFilter;
        return tex;
      }
      voxelMats = {
        grass: new THREE.MeshStandardMaterial({ map: makeVoxelTex('#22c55e', '#16a34a', '#14532d'), roughness: 0.82 }),
        stone: new THREE.MeshStandardMaterial({ map: makeVoxelTex('#64748b', '#475569', '#334155'), roughness: 0.88 }),
        wood: new THREE.MeshStandardMaterial({ map: makeVoxelTex('#92400e', '#78350f', '#451a03'), roughness: 0.78 }),
        leaves: new THREE.MeshStandardMaterial({ map: makeVoxelTex('#15803d', '#166534', '#052e16'), roughness: 0.8 }),
        glow: new THREE.MeshStandardMaterial({ map: makeVoxelTex('#38bdf8', '#0ea5e9', '#bae6fd'), emissive: '#0ea5e9', emissiveIntensity: 0.85, roughness: 0.25 }),
      };
      const blockGeo = new THREE.BoxGeometry(voxelSize, voxelSize, voxelSize);
      function placeVoxelBlock(gx, gy, gz, btype) {
        const key = gx + ',' + gy + ',' + gz;
        if (voxelBlocks.has(key) || gy < 0 || gy > 10) return false;
        const mat = voxelMats[btype] || voxelMats.grass;
        const mesh = new THREE.Mesh(blockGeo, mat);
        mesh.position.set(gx * voxelSize, gy * voxelSize + voxelSize * 0.5, gz * voxelSize);
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = !isSoftwareGl;
        scene.add(mesh);
        voxelBlocks.set(key, { mesh, gx, gy, gz, btype });
        return true;
      }
      function removeVoxelBlock(gx, gy, gz) {
        const key = gx + ',' + gy + ',' + gz;
        const entry = voxelBlocks.get(key);
        if (!entry) return false;
        scene.remove(entry.mesh);
        voxelBlocks.delete(key);
        return true;
      }
      // Build walkable terrain chunks & voxel trees
      for (let gx = -9; gx <= 9; gx++) {
        for (let gz = -9; gz <= 9; gz++) {
          const dist = Math.hypot(gx, gz);
          const hills = dist > 4 && Math.abs(Math.sin(gx * 0.55) + Math.cos(gz * 0.55)) > 1.05 ? 1 : 0;
          for (let gy = 0; gy <= hills; gy++) {
            placeVoxelBlock(gx, gy, gz, gy === 0 && hills > 0 ? 'stone' : 'grass');
          }
        }
      }
      [[-5, -5], [6, -4], [-6, 5], [5, 6]].forEach(([tx, tz]) => {
        for (let h = 1; h <= 3; h++) placeVoxelBlock(tx, h, tz, 'wood');
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            placeVoxelBlock(tx + dx, 4, tz + dz, 'leaves');
          }
        }
        placeVoxelBlock(tx, 5, tz, 'leaves');
      });
      voxelCursor = new THREE.Mesh(
        new THREE.BoxGeometry(voxelSize + 0.08, voxelSize + 0.08, voxelSize + 0.08),
        new THREE.MeshBasicMaterial({ color: '#fde047', wireframe: true })
      );
      scene.add(voxelCursor);
      hero.position.set(0, voxelSize, 0);

      window._voxelPlaceAtTarget = () => {
        const yaw = hero.rotation.y;
        const tx = Math.round((hero.position.x - Math.sin(yaw) * 2.2) / voxelSize);
        const tz = Math.round((hero.position.z - Math.cos(yaw) * 2.2) / voxelSize);
        let topY = 0;
        for (let y = 0; y <= 9; y++) {
          if (voxelBlocks.has(tx + ',' + y + ',' + tz)) topY = y + 1;
        }
        if (placeVoxelBlock(tx, topY, tz, selectedBlockType)) {
          blocksBuilt++; score += 10;
          playTone(520, 0.1, 'triangle', 0.08);
          spawnSparks(tx * voxelSize, topY * voxelSize + 0.8, tz * voxelSize, 6);
        }
      };
      window._voxelMineAtTarget = () => {
        const yaw = hero.rotation.y;
        const tx = Math.round((hero.position.x - Math.sin(yaw) * 2.2) / voxelSize);
        const tz = Math.round((hero.position.z - Math.cos(yaw) * 2.2) / voxelSize);
        for (let y = 9; y >= 1; y--) {
          if (removeVoxelBlock(tx, y, tz)) {
            blocksMined++; score += 15;
            playTone(210, 0.12, 'square', 0.09);
            spawnSparks(tx * voxelSize, y * voxelSize + 0.8, tz * voxelSize, 8);
            return;
          }
        }
      };
      document.querySelectorAll('#voxel-palette .vslot').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedBlockType = btn.getAttribute('data-btype') || 'grass';
          document.querySelectorAll('#voxel-palette .vslot').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
        });
      });
    } else if (isHorror || isMaze) {
      // Carve guaranteed solvable 9x9 grid labyrinth / haunted manor halls around (0,0)
      const gridN = 9, cellSz = 5.4;
      const visited = Array.from({ length: gridN }, () => Array(gridN).fill(false));
      const hWalls = Array.from({ length: gridN + 1 }, () => Array(gridN).fill(true));
      const vWalls = Array.from({ length: gridN }, () => Array(gridN + 1).fill(true));
      const stack = [[4, 4]];
      visited[4][4] = true;
      while (stack.length > 0) {
        const [cx, cz] = stack[stack.length - 1];
        const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dz]) => {
          const nx = cx + dx, nz = cz + dz;
          return nx >= 0 && nx < gridN && nz >= 0 && nz < gridN && !visited[nz][nx];
        });
        if (dirs.length === 0) { stack.pop(); continue; }
        const [dx, dz] = dirs[Math.floor(Math.random() * dirs.length)];
        const nx = cx + dx, nz = cz + dz;
        if (dx === 1) vWalls[cz][cx + 1] = false;
        if (dx === -1) vWalls[cz][cx] = false;
        if (dz === 1) hWalls[cz + 1][cx] = false;
        if (dz === -1) hWalls[cz][cx] = false;
        visited[nz][nx] = true;
        stack.push([nx, nz]);
      }
      // Open a couple extra loops for fluid horror chasing
      vWalls[4][4] = false; hWalls[4][4] = false; vWalls[2][5] = false; hWalls[6][3] = false;

      const wallMat = new THREE.MeshStandardMaterial({
        color: isHorror ? '#3f2e26' : '#475569',
        roughness: 0.88,
        metalness: 0.08,
      });
      const trimWallMat = new THREE.MeshStandardMaterial({ color: isHorror ? '#1c1917' : CFG.accentColor, roughness: 0.65 });
      const wallH = isHorror ? 3.8 : 3.2;
      const halfSpan = (gridN * cellSz) / 2;

      function addWallSeg(wx, wz, sx, sz) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, wallH, sz), wallMat);
        m.position.set(wx, wallH / 2, wz);
        m.castShadow = !isSoftwareGl;
        m.receiveShadow = !isSoftwareGl;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.06, 0.22, sz + 0.06), trimWallMat);
        cap.position.set(wx, wallH + 0.1, wz);
        scene.add(m, cap);
        cityColliders.push({ minX: wx - sx / 2 - 0.55, maxX: wx + sx / 2 + 0.55, minZ: wz - sz / 2 - 0.55, maxZ: wz + sz / 2 + 0.55 });
      }
      for (let gz = 0; gz <= gridN; gz++) {
        for (let gx = 0; gx < gridN; gx++) {
          if (hWalls[gz][gx]) addWallSeg(-halfSpan + (gx + 0.5) * cellSz, -halfSpan + gz * cellSz, cellSz + 0.4, 0.58);
        }
      }
      for (let gz = 0; gz < gridN; gz++) {
        for (let gx = 0; gx <= gridN; gx++) {
          if (vWalls[gz][gx]) addWallSeg(-halfSpan + gx * cellSz, -halfSpan + (gz + 0.5) * cellSz, 0.58, cellSz + 0.4);
        }
      }

      // Luminous Exit Portal at far corner
      const exX = -halfSpan + (gridN - 0.5) * cellSz;
      const exZ = -halfSpan + 0.5 * cellSz;
      exitPortal = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.22, 12, 24),
        new THREE.MeshBasicMaterial({ color: '#10b981' })
      );
      exitPortal.position.set(exX, 1.8, exZ);
      scene.add(exitPortal);
    } else if (isParkour) {
      // Elevated 3D Skyline / Obby Platform Course
      const platCols = [CFG.primaryColor, '#f59e0b', '#10b981', '#06b6d4', '#ec4899'];
      const course = [
        { x: 0, y: 0, z: 0, w: 6.5, d: 6.5, chkp: true },
        { x: 0, y: 1.0, z: -8.5, w: 4.4, d: 4.4 },
        { x: 3.4, y: 2.2, z: -15.5, w: 4.0, d: 4.0 },
        { x: -1.5, y: 3.4, z: -22.5, w: 4.5, d: 4.5, chkp: true },
        { x: -4.2, y: 4.5, z: -30.0, w: 4.2, d: 5.5, hazard: true },
        { x: 1.5, y: 5.8, z: -38.0, w: 4.2, d: 4.2 },
        { x: 4.8, y: 7.0, z: -45.5, w: 4.8, d: 4.8, chkp: true },
        { x: 0, y: 8.2, z: -53.5, w: 4.0, d: 6.2, hazard: true },
        { x: -3.2, y: 9.6, z: -61.5, w: 4.2, d: 4.2 },
        { x: 0, y: 11.0, z: -70.0, w: 7.0, d: 7.0, goal: true },
      ];
      course.forEach((c, idx) => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(c.w, 0.9, c.d),
          new THREE.MeshStandardMaterial({ color: c.goal ? '#facc15' : platCols[idx % platCols.length], roughness: 0.35, metalness: 0.25 })
        );
        mesh.position.set(c.x, c.y - 0.45, c.z);
        mesh.receiveShadow = !isSoftwareGl;
        mesh.castShadow = !isSoftwareGl;
        scene.add(mesh);
        platforms.push({ minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2, topY: c.y, goal: Boolean(c.goal) });

        if (c.chkp) {
          const pad = new THREE.Mesh(
            new THREE.CylinderGeometry(1.1, 1.2, 0.14, 18),
            new THREE.MeshBasicMaterial({ color: '#22c55e' })
          );
          pad.position.set(c.x, c.y + 0.08, c.z);
          scene.add(pad);
          checkpointPads.push({ x: c.x, y: c.y, z: c.z, stage: idx + 1 });
        }
        if (c.hazard) {
          const bar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.18, c.w * 1.15, 10),
            new THREE.MeshBasicMaterial({ color: '#ef4444' })
          );
          bar.rotation.z = Math.PI / 2;
          bar.position.set(c.x, c.y + 0.75, c.z);
          scene.add(bar);
          hazardBars.push({ mesh: bar, baseZ: c.z, phase: idx * 1.4 });
        }
      });
      // Distant skyline buildings far below platforms
      for (let i = 0; i < 20; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const bx = side * (16 + (i % 4) * 5);
        const bz = -i * 4.5;
        const bh = 12 + (i % 5) * 4;
        const tw = new THREE.Mesh(new THREE.BoxGeometry(5, bh, 5), bldgMat);
        tw.position.set(bx, -7.2 + bh / 2, bz);
        scene.add(tw);
      }
    } else if (isFlight) {
      // 10 Giant Sky / Space Checkpoint Torus Rings
      for (let i = 0; i < 10; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(3.8, 0.28, 12, 28),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? CFG.accentColor : '#facc15' })
        );
        ring.position.set(Math.sin(i * 1.1) * 18, 6 + (i % 4) * 3.5, -24 - i * 24);
        scene.add(ring);
        flightRings.push(ring);
      }
      for (let i = 0; i < 24; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2 + (i % 3), 1), stoneMat);
        rock.position.set(side * (26 + (i % 5) * 6), (i % 4) * 3, -i * 12);
        scene.add(rock);
      }
    } else if (isGtaCity) {
      const curbMat = new THREE.MeshStandardMaterial({
        map: sidewalkPbr.map, normalMap: sidewalkPbr.normalMap, roughnessMap: sidewalkPbr.roughnessMap,
        color: '#94a3b8', roughness: 0.86, envMapIntensity: 0.25
      });
      const lampPostMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.35 });
      const lampBulbMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
      const blockCenters = [-72, -36, 0, 36, 72];
      let bIdx = 0;
      const isDesiStyle = /desi|india|mumbai|auto/i.test(CFG.title);
      for (const bx of blockCenters) {
        for (const bz of blockCenters) {
          if (bx === 0 && bz === 0) continue;
          bIdx++;
          const plaza = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.24, 22.5), curbMat);
          plaza.position.set(bx, 0.12, bz);
          plaza.receiveShadow = !isSoftwareGl;
          scene.add(plaza);

          const h = 12 + (bIdx % 5) * 4.8;
          const w = 11.5 + (bIdx % 3) * 2.2;
          const tint = ['#38bdf8', '#f472b6', '#fbbf24', '#a78bfa', '#34d399'][bIdx % 5];
          const builtTower = buildSteppedTower({
            bx, bz, width: w, height: h, depth: w,
            wallMat: bldgMat, podiumMat: curbMat, trimMat: stoneMat, beaconColor: tint, isSoftwareGl
          });
          scene.add(builtTower.group);
          cityColliders.push({ minX: bx - w / 2 - 1.1, maxX: bx + w / 2 + 1.1, minZ: bz - w / 2 - 1.1, maxZ: bz + w / 2 + 1.1 });

          if (bIdx % 2 === 0) {
            const fanHub = new THREE.Group();
            fanHub.position.set(bx, builtTower.topY + 0.35, bz);
            const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.45), stoneMat);
            const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 3.2), stoneMat);
            fanHub.add(b1, b2);
            scene.add(fanHub);
            spinProps.push({ mesh: fanHub, speed: 2.2 + (bIdx % 3) * 0.6 });
          }

          const px = bx + 9.4, pz = bz + 9.4;
          const treeGrp = buildSculptedTree({
            x: px, z: pz, scale: 0.92, variant: isDesiStyle ? 'palm' : 'oak',
            barkMat, leafMat, isSoftwareGl
          });
          scene.add(treeGrp);
          swayFoliage.push({ mesh: treeGrp, phase: bIdx * 0.7 });

          if (bIdx % 2 === 1) {
            scene.add(buildStreetLamp({ x: bx - 10.6, z: bz - 9.5, yaw: 0, postMat: lampPostMat, bulbMat: lampBulbMat }));
          }
        }
      }

      scatterInstancedNature({
        grassCount: isSoftwareGl ? 60 : 180,
        rockCount: isSoftwareGl ? 18 : 42,
        minR: 78,
        maxR: 122,
        isClearFn: (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 78,
        grassMat: leafMat,
        rockMat: stoneMat,
      });

      // Central urban paved plaza flush at ground height with crisp architectural paver tiles
      const centerPlaza = new THREE.Mesh(
        new THREE.PlaneGeometry(22, 22),
        curbMat
      );
      centerPlaza.rotation.x = -Math.PI / 2;
      centerPlaza.position.set(0, 0.015, 0);
      centerPlaza.receiveShadow = !isSoftwareGl;
      scene.add(centerPlaza);

      // Automatic Sliding Garage Door near central block tower
      const gateFrameMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.42 });
      const gateColL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.1, 0.85), gateFrameMat);
      gateColL.position.set(-3.1, 2.05, -25.2);
      const gateColR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.1, 0.85), gateFrameMat);
      gateColR.position.set(3.1, 2.05, -25.2);
      const gateArch = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.55, 1.0), gateFrameMat);
      gateArch.position.set(0, 4.1, -25.2);
      const gateNeon = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.14, 0.14),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      gateNeon.position.set(0, 4.12, -24.66);

      const gateDoor = new THREE.Group();
      gateDoor.position.set(0, 1.85, -25.2);
      const shutterPanel = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 3.6, 0.24),
        new THREE.MeshStandardMaterial({
          map: facadePbr.map, normalMap: facadePbr.normalMap, roughnessMap: facadePbr.roughnessMap,
          color: '#1e293b', metalness: 0.72, roughness: 0.34
        })
      );
      gateDoor.add(shutterPanel);
      for (let slatY = -1.35; slatY <= 1.35; slatY += 0.45) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(5.4, 0.08, 0.3),
          new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.78, roughness: 0.28 })
        );
        rib.position.y = slatY;
        gateDoor.add(rib);
      }
      scene.add(gateColL, gateColR, gateArch, gateNeon, gateDoor);
      slidingGates.push({ mesh: gateDoor, baseY: 1.85, triggerPos: new THREE.Vector3(0, 0, -25.2), openFrac: 0 });

      const carSpawns = [
        { name: 'Neon GT', color: CFG.primaryColor || '#2563eb', x: 4.2, z: -3.5, yaw: 0 },
        { name: 'Crimson Muscle', color: '#ef4444', x: -15.5, z: 13.5, yaw: Math.PI },
        { name: isDesiStyle ? 'Street Taxi' : 'Amber Coupe', color: '#f59e0b', x: 18.0, z: 14.5, yaw: Math.PI * 0.5 },
        { name: 'Emerald Turbo', color: '#10b981', x: -18.0, z: -14.5, yaw: -Math.PI * 0.5 },
      ];
      carSpawns.forEach((sp) => {
        const built = makeStreetCar(sp.color, false);
        built.group.position.set(sp.x, groundHeightAt(sp.x, sp.z), sp.z);
        built.group.rotation.y = sp.yaw;
        scene.add(built.group);
        parkedCars.push({
          name: sp.name, mesh: built.group, chassisGroup: built.chassisGroup,
          wheels: built.wheels, frontSteerPivots: built.frontSteerPivots,
          steeringWheel: built.steeringWheel, doorPivot: built.doorPivot,
          speed: 0, yaw: sp.yaw, initX: sp.x, initZ: sp.z, initYaw: sp.yaw,
          steerAngle: 0, pitchAngle: 0, rollAngle: 0, doorOpen: 0, doorTimer: 0,
          isGlbReplaced: false
        });
      });

      const pedColors = ['#38bdf8', '#f472b6', '#fbbf24', '#a78bfa', '#34d399', '#fb7185'];
      for (let i = 0; i < 6; i++) {
        const ped = buildArticulatedHumanoid({
          style: 'civilian',
          primaryColor: pedColors[i % pedColors.length],
          pantsColor: '#1e293b',
          scale: 0.94
        });
        const laneX = [-25, -11, 11, 25, -47, 47][i % 6];
        const laneZ = (i % 2 === 0 ? -1 : 1) * (10 + i * 7);
        ped.root.position.set(laneX, groundHeightAt(laneX, laneZ), laneZ);
        scene.add(ped.root);
        ambientPedestrians.push({
          root: ped.root, rig: ped.rig, anim: ped.anim,
          dir: i % 2 === 0 ? 1 : -1, axis: i % 3 === 0 ? 'x' : 'z',
          speed: 2.2 + (i % 3) * 0.5, deadTimer: 0
        });
      }
      const trafficColors = ['#60a5fa', '#f97316', '#cbd5e1', '#14b8a6'];
      for (let i = 0; i < 4; i++) {
        const tc = makeStreetCar(trafficColors[i % trafficColors.length], false);
        const ave = [-54, -18, 18, 54][i % 4];
        const dir = i % 2 === 0 ? 1 : -1;
        tc.group.position.set(ave + dir * 2.4, 0, -60 + i * 36);
        tc.group.rotation.y = dir > 0 ? Math.PI : 0;
        scene.add(tc.group);
        ambientTraffic.push({
          mesh: tc.group, wheels: tc.wheels, chassisGroup: tc.chassisGroup,
          ave, dir, speed: 10 + (i % 2) * 3
        });
      }
    } else if (CFG.worldBiome === 'stadium') {
      function buildGoal(zPos) {
        const gg = new THREE.Group();
        if (isCricket) {
          const stumpMat = new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.45 });
          [-0.4, 0, 0.4].forEach((sx) => {
            const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 8), stumpMat);
            stump.position.set(sx, 0.58, 0);
            gg.add(stump);
          });
        } else if (CFG.subArchetype === 'basketball') {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.2, 10), stoneMat);
          pole.position.set(0, 2.1, zPos < 0 ? -0.6 : 0.6);
          const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 0.14), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }));
          board.position.set(0, 3.6, 0);
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 18), new THREE.MeshBasicMaterial({ color: '#ea580c' }));
          hoop.rotation.x = Math.PI / 2;
          hoop.position.set(0, 3.05, zPos < 0 ? 0.65 : -0.65);
          gg.add(pole, board, hoop);
        } else {
          const postMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.5, roughness: 0.25 });
          [-4.2, 4.2].forEach((px) => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 12), postMat);
            post.position.set(px, 1.6, 0);
            gg.add(post);
          });
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 8.6, 12), postMat);
          bar.rotation.z = Math.PI / 2; bar.position.set(0, 3.2, 0);
          const net = new THREE.Mesh(
            new THREE.BoxGeometry(8.3, 3.1, 1.8),
            new THREE.MeshStandardMaterial({ color: '#e2e8f0', wireframe: true, transparent: true, opacity: 0.45 })
          );
          net.position.set(0, 1.55, zPos < 0 ? -0.9 : 0.9);
          gg.add(bar, net);
        }
        gg.position.set(0, 0, zPos);
        scene.add(gg);
      }
      buildGoal(-28);
      buildGoal(28);
      [[-24, -24], [24, -24], [-24, 24], [24, 24]].forEach(([tx, tz]) => {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 16, 10), stoneMat);
        mast.position.set(tx, 8, tz);
        const lampHead = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.6), new THREE.MeshBasicMaterial({ color: '#fef9c3' }));
        lampHead.position.set(tx, 16.2, tz);
        lampHead.lookAt(0, 0, 0);
        scene.add(mast, lampHead);
      });
    } else {
      const podiumMat = new THREE.MeshStandardMaterial({
        map: sidewalkPbr.map, normalMap: sidewalkPbr.normalMap, roughnessMap: sidewalkPbr.roughnessMap,
        color: '#94a3b8', roughness: 0.86, envMapIntensity: 0.25
      });
      for (let i = 0; i < 36; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const dist = 16 + (i % 5) * 6.5;
        const z = -96 + (i / 36) * 192;
        const px = side * dist;
        if (CFG.worldBiome === 'city' || CFG.worldBiome === 'cyber_grid') {
          const h = 10 + (i % 5) * 4.8;
          const w = 5.4 + (i % 3) * 1.6;
          const builtTower = buildSteppedTower({
            bx: px, bz: z, width: w, height: h, depth: w,
            wallMat: bldgMat, podiumMat, trimMat: stoneMat, beaconColor: CFG.accentColor, isSoftwareGl
          });
          scene.add(builtTower.group);
          cityColliders.push({ minX: px - w / 2 - 0.9, maxX: px + w / 2 + 0.9, minZ: z - w / 2 - 0.9, maxZ: z + w / 2 + 0.9 });
        } else if (CFG.worldBiome === 'desert' || CFG.worldBiome === 'space' || CFG.worldBiome === 'colosseum') {
          const rad = 1.6 + (i % 3) * 0.9;
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), stoneMat);
          rock.scale.set(1.2, 1.4 + (i % 3) * 0.5, 1.0);
          rock.position.set(px, groundHeightAt(px, z) + rad * 0.55, z);
          rock.castShadow = !isSoftwareGl;
          scene.add(rock);
          if (isTank && i % 4 === 0) {
            const bx = side * 10, bz = z * 0.6;
            const bunker = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.0, 2.8), stoneMat);
            bunker.position.set(bx, groundHeightAt(bx, bz) + 1.0, bz);
            scene.add(bunker);
            cityColliders.push({ minX: bx - 2.4, maxX: bx + 2.4, minZ: bz - 2.0, maxZ: bz + 2.0 });
          }
        } else {
          const treeVariant = CFG.worldBiome === 'coastal' ? 'palm' : i % 3 === 0 ? 'oak' : 'pine';
          const treeGrp = buildSculptedTree({
            x: px, z, scale: 0.9 + (i % 3) * 0.22, variant: treeVariant,
            barkMat, leafMat, isSoftwareGl
          });
          scene.add(treeGrp);
          swayFoliage.push({ mesh: treeGrp, phase: i * 0.5 });
        }
      }
      scatterInstancedNature({
        grassCount: isSoftwareGl ? 120 : 380,
        rockCount: isSoftwareGl ? 32 : 84,
        minR: 9,
        maxR: 96,
        isClearFn: (x, z) => (CFG.category === 'racing' && Math.abs(x) < 14.5),
        grassMat: leafMat,
        rockMat: stoneMat,
      });
    }

    function buildEnemyModel(idx) {
      if (isGtaCity) {
        const cop = makeStreetCar('#111827', true, idx < 2);
        cop.group.userData.sirenA = cop.sirenA;
        cop.group.userData.sirenB = cop.sirenB;
        cop.group.userData.sirenLight = cop.sirenLight;
        cop.group.userData.wheels = cop.wheels;
        cop.group.userData.chassisGroup = cop.chassisGroup;
        cop.group.userData.frontSteerPivots = cop.frontSteerPivots;
        return { mesh: cop.group, rig: null, anim: null, dragonParts: null };
      }
      if (isTank) {
        return { mesh: makeBattleTank(['#dc2626', '#991b1b', '#b45309'][idx % 3]).group, rig: null, anim: null, dragonParts: null };
      }
      if (isDragonEnemy) {
        const eg = new THREE.Group();
        const scaleMat = new THREE.MeshPhysicalMaterial({ color: '#991b1b', roughness: 0.42, metalness: 0.25, clearcoat: 0.35 });
        const bellyMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 });
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.35, 6, 10), scaleMat);
        body.rotation.x = Math.PI / 2.6;
        body.position.set(0, 1.45, 0);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.1, 8), scaleMat);
        neck.position.set(0, 2.15, 0.65); neck.rotation.x = 0.45;
        const snout = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.78), scaleMat);
        snout.position.set(0, 2.52, 1.05);
        const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.65), bellyMat);
        jaw.position.set(0, 2.26, 1.02);
        [-0.16, 0.16].forEach((hx) => {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 6), bellyMat);
          horn.position.set(hx, 2.8, 0.85); horn.rotation.x = -0.45;
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: '#fde047' }));
          eye.position.set(hx, 2.6, 1.32);
          eg.add(horn, eye);
        });
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 8), scaleMat);
        tail.rotation.x = -Math.PI / 2.2;
        tail.position.set(0, 1.1, -1.25);
        let wingL = null, wingR = null;
        if (/dragon|wyvern/.test(promptLower)) {
          wingL = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.95), scaleMat);
          wingL.position.set(-1.1, 1.95, 0.05); wingL.rotation.z = -0.32;
          wingR = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.95), scaleMat);
          wingR.position.set(1.1, 1.95, 0.05); wingR.rotation.z = 0.32;
          eg.add(wingL, wingR);
        }
        eg.add(body, neck, snout, jaw, tail);
        return { mesh: eg, rig: null, anim: null, dragonParts: { wingL, wingR, tail, jaw } };
      } else if (CFG.category === 'racing') {
        const eg = new THREE.Group();
        const rivalColor = ['#ef4444', '#f59e0b', '#a855f7', '#06b6d4'][idx % 4];
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.54, 3.7),
          new THREE.MeshPhysicalMaterial({ color: rivalColor, metalness: 0.7, roughness: 0.22, clearcoat: 1 })
        );
        body.position.y = 0.52;
        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(1.32, 0.42, 1.7),
          new THREE.MeshPhysicalMaterial({ color: '#0f172a', roughness: 0.08, metalness: 0.2, clearcoat: 1 })
        );
        cabin.position.set(0, 0.94, -0.1);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.08), new THREE.MeshBasicMaterial({ color: '#fb7185' }));
        tail.position.set(0, 0.62, 1.86);
        eg.add(body, cabin, tail);
        const wheels = [];
        [[-0.9, 0.35, -1.15], [0.9, 0.35, -1.15], [-0.9, 0.35, 1.15], [0.9, 0.35, 1.15]].forEach(([wx, wy, wz]) => {
          const w = makeWheel(); w.scale.setScalar(0.85); w.position.set(wx, wy, wz); eg.add(w); wheels.push(w);
        });
        eg.userData.wheels = wheels;
        return { mesh: eg, rig: null, anim: null, dragonParts: null };
      } else if (CFG.category === 'shooter' || CFG.worldBiome === 'space' || CFG.worldBiome === 'cyber_grid' || isFlight) {
        const eg = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 16, 12),
          new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.85, roughness: 0.22 })
        );
        core.position.y = 1.35;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        eye.position.set(0, 1.35, 0.46);
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.86, 0.06, 8, 22),
          new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#f97316', emissiveIntensity: 1.2, metalness: 0.6 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 1.35;
        eg.add(core, eye, halo);
        eg.userData.halo = halo;
        return { mesh: eg, rig: null, anim: null, dragonParts: null };
      } else {
        const enemyColor = isHorror ? '#991b1b' : isVoxel ? '#16a34a' : CFG.category === 'survival' ? '#4d7c0f' : '#dc2626';
        const npc = buildArticulatedHumanoid({
          primaryColor: enemyColor,
          accentColor: isKnightTheme ? '#f97316' : '#ef4444',
          pantsColor: '#1e293b',
          isVoxel,
          isZombie: !isKnightTheme && CFG.category !== 'sports',
          isArmor: isKnightTheme,
          style: isKnightTheme ? 'knight' : CFG.category === 'sports' ? 'sports' : 'survival',
          weapon: isKnightTheme ? 'sword' : 'none',
          eyeColor: isHorror ? '#ef4444' : '#fde047',
          scale: isHorror ? 1.22 : 1.0
        });
        return { mesh: npc.root, rig: npc.rig, anim: npc.anim, dragonParts: null };
      }
    }

    const enemies = [];
    const pickups = [];
    const bullets = [];
    const weatherParticles = [];
    const sparks = [];

    const enemyTotal = isHorror ? 2 : isMaze ? 2 : isParkour ? 0 : isGtaCity ? Math.max(4, CFG.enemyCount) : CFG.enemyCount;
    for (let i = 0; i < enemyTotal; i++) {
      const builtE = buildEnemyModel(i);
      const m = builtE.mesh;
      const copZones = [[-18, -54], [54, -18], [-54, 18], [18, 54], [54, 54], [-54, -54]];
      const cz = copZones[i % copZones.length];
      const ex = isGtaCity ? cz[0] : (i % 2 === 0 ? -1 : 1) * (10 + i * 3);
      const ez = isGtaCity ? cz[1] : CFG.category === 'racing' ? -28 - i * 18 : -16 - (i % 4) * 7;
      m.position.set(ex, isFlight ? 6 + (i % 3) * 3 : groundHeightAt(ex, ez), ez);
      scene.add(m);
      enemies.push({
        mesh: m, rig: builtE.rig, anim: builtE.anim, dragonParts: builtE.dragonParts,
        speed: isGtaCity ? 7.5 + (i % 3) * 2.2 : isHorror ? 4.4 + i : 5.5 + Math.random() * 5.0,
        vx: (Math.random() - 0.5) * 3.2, policy: i % 3, koTimer: 0
      });
    }

    let sportsBall = null;
    const ballVel = new THREE.Vector3();
    if (CFG.category === 'sports') {
      sportsBall = new THREE.Mesh(
        new THREE.IcosahedronGeometry(isCricket ? 0.26 : 0.45, 1),
        new THREE.MeshStandardMaterial({ color: isCricket ? '#dc2626' : CFG.subArchetype === 'basketball' ? '#ea580c' : '#f8fafc', roughness: 0.32, metalness: 0.15, flatShading: true })
      );
      sportsBall.position.set(0, isCricket ? 0.3 : 0.45, isCricket ? -18 : -3);
      scene.add(sportsBall);
    }

    const gemGeo = isGtaCity
      ? new THREE.BoxGeometry(0.95, 0.42, 0.62)
      : isHorror || isMaze
        ? new THREE.TorusGeometry(0.35, 0.11, 8, 16)
        : new THREE.OctahedronGeometry(0.55, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: isGtaCity ? '#22c55e' : isHorror || isMaze ? '#facc15' : CFG.accentColor,
      emissive: isGtaCity ? '#16a34a' : isHorror || isMaze ? '#eab308' : CFG.accentColor,
      emissiveIntensity: 1.0, roughness: 0.18, metalness: 0.35, clearcoat: 1,
    });
    const cashAvenues = [-54, -18, 18, 54];
    const pickupTotal = isParkour || isFlight ? 0 : isHorror ? 5 : isMaze ? 4 : isGtaCity ? 10 : 8;
    const keySpots = [[-16, -16], [16, -16], [-16, 16], [16, 16], [0, -18]];
    for (let i = 0; i < pickupTotal; i++) {
      const g = new THREE.Mesh(gemGeo, gemMat);
      const gx = isGtaCity ? cashAvenues[i % 4] + (i % 2 === 0 ? 2 : -2) : (isHorror || isMaze) ? keySpots[i % keySpots.length][0] : (Math.random() - 0.5) * 14;
      const gz = isGtaCity ? -54 + ((i * 27) % 108) : (isHorror || isMaze) ? keySpots[i % keySpots.length][1] : -14 - i * 11;
      g.position.set(gx, isVoxel ? voxelSize + 1.0 : groundHeightAt(gx, gz) + 1.0, gz);
      scene.add(g);
      pickups.push(g);
    }

    if (CFG.weather === 'rain' || CFG.weather === 'snow') {
      const dropGeo = new THREE.BoxGeometry(0.05, CFG.weather === 'rain' ? 0.65 : 0.14, 0.05);
      const dropMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65 });
      for (let i = 0; i < 90; i++) {
        const d = new THREE.Mesh(dropGeo, dropMat);
        d.position.set((Math.random() - 0.5) * 36, Math.random() * 18, (Math.random() - 0.5) * 36);
        scene.add(d);
        weatherParticles.push(d);
      }
    }

    const sparkGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const sparkMat = new THREE.MeshBasicMaterial({ color: CFG.accentColor });
    for (let i = 0; i < 24; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.visible = false;
      scene.add(sp);
      sparks.push({ mesh: sp, vx: 0, vy: 0, vz: 0, life: 0 });
    }
    function spawnSparks(x, y, z, count = 8) {
      let n = 0;
      for (const sp of sparks) {
        if (sp.life <= 0) {
          sp.mesh.position.set(x, y, z);
          sp.mesh.visible = true;
          sp.vx = (Math.random() - 0.5) * 11;
          sp.vy = 3 + Math.random() * 6;
          sp.vz = (Math.random() - 0.5) * 11;
          sp.life = 0.45;
          if (++n >= count) break;
        }
      }
    }

    // Automatic Free Sketchfab GLB Slot Replacement (normalized via Box3, Draco + Meshopt + multi-copy safe)
    const replacedSlots = new Set();
    let _nexoraParentAcked = false;
    function mountGlbIntoContainer(container, sceneRoot, animations, targetSize, matchLongestHoriz = false) {
      sceneRoot.position.set(0, 0, 0);
      sceneRoot.rotation.set(0, 0, 0);
      sceneRoot.scale.set(1, 1, 1);
      sceneRoot.updateMatrixWorld(true);

      // Remove stray ground/shadow backdrop quads or helper cameras embedded inside Sketchfab exports
      let meshCount = 0;
      sceneRoot.traverse((n) => { if (n.isMesh) meshCount++; });
      if (meshCount > 1) {
        const prune = [];
        sceneRoot.traverse((n) => {
          if (!n.isMesh) return;
          const nm = (n.name || '').toLowerCase();
          if (/^(plane|ground|floor|shadow|backdrop|grid|stage|skybox|env)/.test(nm)) {
            prune.push(n);
            return;
          }
          const nb = new THREE.Box3().setFromObject(n);
          const ns = new THREE.Vector3();
          nb.getSize(ns);
          if (ns.y < 0.04 && Math.max(ns.x, ns.z) > 1.8) {
            prune.push(n);
          }
        });
        if (prune.length < meshCount) {
          prune.forEach((n) => { if (n.parent) n.parent.remove(n); });
          sceneRoot.updateMatrixWorld(true);
        }
      }

      let box = new THREE.Box3().setFromObject(sceneRoot);
      let size = new THREE.Vector3();
      let center = new THREE.Vector3();
      box.getSize(size);
      if (!isFinite(size.x) || !isFinite(size.y) || !isFinite(size.z) || Math.max(size.x, size.y, size.z) < 1e-4) {
        return null;
      }

      if (matchLongestHoriz && size.x > size.z * 1.35) {
        sceneRoot.rotation.y = Math.PI / 2;
        sceneRoot.updateMatrixWorld(true);
        box = new THREE.Box3().setFromObject(sceneRoot);
        box.getSize(size);
      }
      box.getCenter(center);

      const refDim = matchLongestHoriz ? Math.max(size.x, size.z) : size.y;
      const sc = targetSize / Math.max(0.05, refDim);
      sceneRoot.scale.multiplyScalar(sc);
      sceneRoot.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);
      sceneRoot.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = !isSoftwareGl;
          node.receiveShadow = !isSoftwareGl;
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => {
            if (!m) return;
            if ('envMapIntensity' in m) m.envMapIntensity = 1.25;
            if (typeof m.metalness === 'number' && m.metalness > 0.85 && !m.map && m.color && m.color.getHex() < 0x161616) {
              m.roughness = Math.max(0.35, m.roughness || 0.4);
              m.color.setHex(0x475569);
            }
            m.needsUpdate = true;
          });
        }
      });

      const toRemove = container.children.filter((ch) => !ch.userData?.keepOnGlbSwap);
      toRemove.forEach((ch) => container.remove(ch));
      container.add(sceneRoot);
      container.userData.hasGlb = true;

      if (animations && animations.length > 0) {
        const mixer = new THREE.AnimationMixer(sceneRoot);
        mixer.clipAction(animations[0]).play();
        activeMixers.push(mixer);
      }
      return sceneRoot;
    }

    function applyAutoGlbSlot(slot, buffer, label) {
      if (!buffer || !(buffer instanceof ArrayBuffer) || buffer.byteLength < 64) return;
      gltfLoader.parse(
        buffer,
        '',
        (gltf) => {
          try {
            const hasClips = Array.isArray(gltf.animations) && gltf.animations.length > 0;
            if (slot === 'hero') {
              const isVeh = CFG.category === 'racing' || isTank || isFlight || isBikeTheme || isBoatTheme;
              // Never replace an articulated walking humanoid hero with an un-animated static T-pose GLB
              if (!isVeh && !hasClips) {
                try { window.parent?.postMessage({ type: 'NEXORA_GLB_RESULT', slot, ok: true, name: 'Articulated Rig' }, '*'); } catch {}
                return;
              }
              mountGlbIntoContainer(hero, gltf.scene, gltf.animations, isVeh ? 4.2 : 2.05, isVeh);
              replacedSlots.add('hero');
              flashBanner('SKETCHFAB 3D: ' + String(label || 'HERO').slice(0, 20).toUpperCase());
            } else if (slot === 'vehicle' && parkedCars.length > 0) {
              for (let i = 0; i < Math.min(3, parkedCars.length); i++) {
                const copy = i === 0 ? gltf.scene : gltf.scene.clone(true);
                mountGlbIntoContainer(parkedCars[i].mesh, copy, i === 0 ? gltf.animations : [], 4.2, true);
                parkedCars[i].isGlbReplaced = true;
              }
              replacedSlots.add('vehicle');
              flashBanner('SKETCHFAB VEHICLE: ' + String(label || 'CAR').slice(0, 18).toUpperCase());
            } else if (slot === 'enemy' && enemies.length > 0) {
              const isVeh = isGtaCity || CFG.category === 'racing' || isTank;
              if (!isVeh && !hasClips) {
                try { window.parent?.postMessage({ type: 'NEXORA_GLB_RESULT', slot, ok: true, name: 'Articulated NPCs' }, '*'); } catch {}
                return;
              }
              for (let i = 0; i < Math.min(3, enemies.length); i++) {
                const copy = i === 0 ? gltf.scene : gltf.scene.clone(true);
                mountGlbIntoContainer(enemies[i].mesh, copy, i === 0 ? gltf.animations : [], isVeh ? 4.0 : 2.05, isVeh);
              }
              replacedSlots.add('enemy');
            } else if (slot === 'prop' && !replacedSlots.has('prop')) {
              const holder = new THREE.Group();
              mountGlbIntoContainer(holder, gltf.scene, gltf.animations, 4.5, false);
              holder.position.set(11, 0, -14);
              scene.add(holder);
              replacedSlots.add('prop');
            }
            try { window.parent?.postMessage({ type: 'NEXORA_GLB_RESULT', slot, ok: true, name: label }, '*'); } catch {}
          } catch (mountErr) {
            try { window.parent?.postMessage({ type: 'NEXORA_GLB_RESULT', slot, ok: false, error: String(mountErr) }, '*'); } catch {}
          }
        },
        (parseErr) => {
          try { window.parent?.postMessage({ type: 'NEXORA_GLB_RESULT', slot, ok: false, error: String(parseErr) }, '*'); } catch {}
        }
      );
    }

    window.addEventListener('message', (ev) => {
      if (!ev.data) return;
      if (ev.data.type === 'NEXORA_ASSETS_ACK') {
        _nexoraParentAcked = true;
      } else if (ev.data.type === 'NEXORA_LOAD_GLB' && ev.data.buffer) {
        _nexoraParentAcked = true;
        applyAutoGlbSlot(ev.data.slot, ev.data.buffer, ev.data.name);
      }
    });

    // Input State & Camera Look/Aim/Sprint Controls
    const keys = {};
    const joy = { x: 0, y: 0, active: false };
    let touchSprint = false, isAiming = false, dayCycleOffset = 0, dayShiftTarget = 0, nightModeManual = CFG.palette.isDark;

    function togglePause() {
      const st = document.body.dataset.state;
      if (st === 'playing') {
        document.body.dataset.state = 'paused';
        sfx.updateEngine(0, false, false);
      } else if (st === 'paused') {
        document.body.dataset.state = 'playing';
      }
    }

    const _dayBgCol = new THREE.Color(CFG.palette.skyBottom);
    const _nightBgCol = new THREE.Color('#071024');
    const _dayFogCol = new THREE.Color(CFG.palette.fog);
    const _nightFogCol = new THREE.Color('#0b1630');
    const _daySunCol = new THREE.Color(CFG.palette.sunColor);
    const _nightSunCol = new THREE.Color('#60a5fa');
    const _dayHemiCol = new THREE.Color(CFG.palette.hemiSky);
    const _nightHemiCol = new THREE.Color('#1e293b');
    const _daySkyTint = new THREE.Color('#ffffff');
    const _nightSkyTint = new THREE.Color('#091229');

    const _dayMountCol = new THREE.Color(CFG.palette.isDark ? '#1e293b' : CFG.worldBiome === 'desert' ? '#92400e' : '#3b4e63');
    const _nightMountCol = new THREE.Color('#0c1528');

    function toggleDayNight() {
      nightModeManual = !nightModeManual;
      dayShiftTarget = nightModeManual ? Math.PI : 0;
      const dnEl = document.getElementById('daynight-button');
      if (dnEl) dnEl.textContent = nightModeManual ? 'NGT' : 'SUN';
      renderSkyTexture(
        nightModeManual ? '#050816' : CFG.palette.skyTop,
        nightModeManual ? '#111b36' : CFG.palette.skyBottom,
        nightModeManual ? '#0b1630' : CFG.palette.fog,
        nightModeManual ? '#93c5fd' : CFG.palette.sunColor,
        nightModeManual
      );
      flashBanner(nightModeManual ? 'NIGHT MODE' : 'DAYLIGHT MODE');
      playTone(nightModeManual ? 320 : 620, 0.16, 'sine', 0.06);
    }

    function triggerJump() {
      if (document.body.dataset.state !== 'playing') return;
      if (isGtaCity && activeCar) return;
      if (heroParts.anim) heroParts.anim.jumpAntic = 1.0;
      const floorY = isParkour ? getPlatformSupportY(hero.position.x, hero.position.z, hero.position.y) : isVoxel ? getVoxelGroundHeight(hero.position.x, hero.position.z) : groundHeightAt(hero.position.x, hero.position.z);
      if (hero.position.y <= floorY + 0.18) {
        vy = isParkour ? 12.8 : 11.4;
        playTone(430, 0.14, 'triangle', 0.08);
      }
    }

    function triggerReload() {
      if (document.body.dataset.state !== 'playing') return;
      if (heroParts.anim) heroParts.anim.reloadTimer = 0.65;
      sfx.reload();
      flashBanner('RELOADED');
    }

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (document.body.dataset.state === 'title' && (k === 'enter' || k === ' ')) {
        e.preventDefault(); startGame();
      } else if (k === 'escape' || k === 'p') {
        if (document.body.dataset.state === 'playing' || document.body.dataset.state === 'paused') {
          e.preventDefault(); togglePause();
        }
      } else if (document.body.dataset.state === 'playing') {
        if (k === ' ') { e.preventDefault(); triggerPrimaryAction(); }
        if (k === 'j') { e.preventDefault(); triggerJump(); }
        if (isGtaCity && (k === 'f' || k === 'e')) { e.preventDefault(); toggleVehicle(); }
        if (isVoxel && k === 'e') { e.preventDefault(); window._voxelMineAtTarget?.(); }
        if (isVoxel && k === 'q') { e.preventDefault(); triggerJump(); }
        if (isVoxel && ['1', '2', '3', '4'].includes(k)) {
          const btns = document.querySelectorAll('#voxel-palette .vslot');
          btns[Number(k) - 1]?.click();
        }
        if (k === 'c') {
          isAiming = !isAiming;
          document.body.classList.toggle('is-aiming', isAiming);
        }
        if (k === 'g') triggerReload();
        if (k === 't') toggleDayNight();
        if (k === 'm') toggleMute();
        if (k === 'r') resetAndStart();
      }
    });
    window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    window.addEventListener('contextmenu', (e) => { if (document.body.dataset.state === 'playing') e.preventDefault(); });
    renderer.domElement.addEventListener('pointerdown', (e) => {
      if (document.body.dataset.state !== 'playing') return;
      if (e.button === 2) {
        isAiming = true; document.body.classList.add('is-aiming');
      } else if (e.button === 0 && (CFG.category === 'shooter' || isGtaCity)) {
        triggerPrimaryAction();
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) { isAiming = false; document.body.classList.remove('is-aiming'); }
    });

    const stickZone = document.getElementById('thumbstick-zone');
    const stickKnob = document.getElementById('thumbstick-knob');
    function updateStick(clientX, clientY) {
      const rect = stickZone.getBoundingClientRect();
      const maxR = rect.width * 0.38;
      let dx = clientX - (rect.left + rect.width / 2);
      let dy = clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joy.x = dx / maxR; joy.y = dy / maxR;
      stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    stickZone?.addEventListener('pointerdown', (e) => { joy.active = true; updateStick(e.clientX, e.clientY); });
    window.addEventListener('pointermove', (e) => { if (joy.active) updateStick(e.clientX, e.clientY); });
    window.addEventListener('pointerup', () => {
      joy.active = false; joy.x = 0; joy.y = 0;
      if (stickKnob) stickKnob.style.transform = 'translate(0,0)';
    });

    let score = 0, bestScore = 0, combo = 1, goals = 0, hp = 100, ghostHp = 100, armor = 100;
    let vy = 0, boostTimer = 0, shakeTrauma = 0, shotAngle = 0, walkPhase = 0, meleeSwing = 0;
    let activeCar = null, wantedStars = 0, gtaClock = 0, collectedKeys = 0, flareTimer = 0, heartbeatTimer = 0, parkourStage = 1, ringsCleared = 0;
    let exhaustAccum = 0, hitVignetteTimer = 0;
    const shakeDir = new THREE.Vector3(1, 0.5, 0);
    const checkpointPos = new THREE.Vector3(0, 0, 0);

    const scoreEl = document.getElementById('hud-score');
    const statEl = document.getElementById('hud-stat-val');
    const hpFillEl = document.getElementById('hud-hp-fill');
    const hpGhostEl = document.getElementById('hud-hp-ghost');
    const armorFillEl = document.getElementById('hud-armor-fill');
    const vignetteEl = document.getElementById('danger-vignette');
    const bannerEl = document.getElementById('banner-flash');
    const toastEl = document.getElementById('prompt-toast');
    const minimapEl = document.getElementById('gta-minimap');
    const minimapCtx = minimapEl ? minimapEl.getContext('2d') : null;

    function resolveCityCollisions(pos, radius) {
      if (cityColliders.length === 0) return;
      for (const box of cityColliders) {
        const cx = Math.max(box.minX, Math.min(pos.x, box.maxX));
        const cz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
        const dx = pos.x - cx, dz = pos.z - cz;
        if (dx * dx + dz * dz < radius * radius) {
          const penX = Math.min(Math.abs(pos.x - box.minX), Math.abs(box.maxX - pos.x));
          const penZ = Math.min(Math.abs(pos.z - box.minZ), Math.abs(box.maxZ - pos.z));
          if (penX < penZ) {
            pos.x = pos.x < (box.minX + box.maxX) / 2 ? box.minX - radius : box.maxX + radius;
          } else {
            pos.z = pos.z < (box.minZ + box.maxZ) / 2 ? box.minZ - radius : box.maxZ + radius;
          }
        }
      }
    }

    function getVoxelGroundHeight(px, pz) {
      if (!isVoxel) return 0;
      const gx = Math.round(px / voxelSize);
      const gz = Math.round(pz / voxelSize);
      for (let y = 9; y >= 0; y--) {
        if (voxelBlocks.has(gx + ',' + y + ',' + gz)) {
          return (y + 1) * voxelSize;
        }
      }
      return 0;
    }

    function getPlatformSupportY(px, pz, curY) {
      if (!isParkour) return 0;
      let highest = -99;
      for (const p of platforms) {
        if (px >= p.minX - 0.38 && px <= p.maxX + 0.38 && pz >= p.minZ - 0.38 && pz <= p.maxZ + 0.38) {
          if (curY >= p.topY - 0.6 && p.topY > highest) {
            highest = p.topY;
          }
        }
      }
      return highest;
    }

    function drawGtaMinimap() {
      if ((!isGtaCity && !isMaze) || !minimapCtx) return;
      const ctx = minimapCtx;
      const w = 92, h = 92;
      const span = isMaze ? 54 : 184;
      const half = span / 2;
      const scale = w / span;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      if (isGtaCity) {
        ctx.fillStyle = '#475569';
        [-54, -18, 18, 54].forEach((p) => {
          const mp = (p + half) * scale;
          ctx.fillRect(mp - 3, 0, 6, h);
          ctx.fillRect(0, mp - 3, w, 6);
        });
        ctx.fillStyle = '#fde047';
        for (const c of parkedCars) {
          if (c === activeCar) continue;
          ctx.fillRect((c.mesh.position.x + half) * scale - 2.5, (c.mesh.position.z + half) * scale - 2.5, 5, 5);
        }
      } else if (exitPortal) {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc((exitPortal.position.x + half) * scale, (exitPortal.position.z + half) * scale, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#4ade80';
      for (const p of pickups) {
        if (!p.visible) continue;
        ctx.fillRect((p.position.x + half) * scale - 2, (p.position.z + half) * scale - 2, 4, 4);
      }
      ctx.fillStyle = Math.floor(gtaClock * 5) % 2 === 0 ? '#ef4444' : '#3b82f6';
      for (const e of enemies) {
        ctx.beginPath();
        ctx.arc((e.mesh.position.x + half) * scale, (e.mesh.position.z + half) * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc((hero.position.x + half) * scale, (hero.position.z + half) * scale, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    function flashBanner(msg) {
      if (!bannerEl || document.body.dataset.state !== 'playing') return;
      bannerEl.textContent = msg;
      bannerEl.style.opacity = '1';
      setTimeout(() => { bannerEl.style.opacity = '0'; }, 1100);
    }

    function toggleVehicle() {
      if (!isGtaCity) return;
      if (activeCar) {
        const exitYaw = activeCar.yaw;
        activeCar.doorTimer = 0.75;
        hero.position.set(
          activeCar.mesh.position.x - Math.cos(exitYaw) * 2.35,
          0,
          activeCar.mesh.position.z + Math.sin(exitYaw) * 2.35
        );
        hero.scale.setScalar(1);
        activeCar.speed = 0;
        activeCar = null;
        hero.visible = true;
        sfx.updateEngine(0, false, false);
        playTone(220, 0.14, 'triangle', 0.08);
        flashBanner('ON FOOT');
        return;
      }
      let best = null, bestD = 7.2;
      for (const c of parkedCars) {
        const d = hero.position.distanceTo(c.mesh.position);
        if (d < bestD) { best = c; bestD = d; }
      }
      if (best) {
        activeCar = best;
        best.doorTimer = 0.75;
        hero.visible = !best.isGlbReplaced;
        wantedStars = Math.max(wantedStars, 1);
        playTone(480, 0.2, 'sawtooth', 0.09);
        flashBanner('DRIVING ' + best.name.toUpperCase());
      } else {
        flashBanner('WALK NEAR A CAR');
      }
    }

    function syncHud() {
      if (scoreEl) scoreEl.textContent = String(Math.round(isVoxel ? blocksBuilt : isParkour ? parkourStage : isFlight ? ringsCleared : score));
      if (statEl) {
        if (isGtaCity) {
          statEl.textContent = '★'.repeat(wantedStars) + '☆'.repeat(5 - wantedStars);
          statEl.classList.toggle('wanted-pulse', wantedStars > 0);
        } else if (isHorror) {
          statEl.textContent = collectedKeys + '/5';
        } else if (isMaze) {
          statEl.textContent = collectedKeys + '/4';
        } else if (isVoxel) {
          statEl.textContent = String(blocksMined);
        } else if (isFlight) {
          statEl.textContent = String(Math.round(hero.position.y * 12));
        } else if (isParkour) {
          statEl.textContent = String(parkourStage);
        } else {
          statEl.textContent = CFG.category === 'racing'
            ? String(Math.round((CFG.playerSpeed + (boostTimer > 0 ? 14 : 0)) * 9))
            : CFG.category === 'sports'
              ? String(goals)
              : (combo + 'x');
        }
      }
      const clampedHp = Math.max(0, Math.min(100, hp));
      if (hpFillEl) {
        hpFillEl.style.width = clampedHp + '%';
        hpFillEl.style.background = hp > 35 ? 'linear-gradient(90deg, #10b981, #34d399)' : '#ef4444';
      }
      if (hpGhostEl) {
        hpGhostEl.style.width = Math.max(clampedHp, Math.min(100, ghostHp)) + '%';
      }
      if (armorFillEl) {
        armorFillEl.style.width = Math.max(0, Math.min(100, armor)) + '%';
      }
      if (vignetteEl) {
        const lowHpOp = hp < 35 ? (35 - hp) / 35 * 0.65 : 0;
        vignetteEl.style.opacity = String(Math.max(lowHpOp, hitVignetteTimer > 0 ? 0.55 : 0));
      }
    }

    function toggleMute() {
      const muted = toggleMuted();
      const btn = document.getElementById('mute-button');
      if (btn) btn.textContent = muted ? 'OFF' : 'SFX';
    }

    function triggerPrimaryAction() {
      if (document.body.dataset.state !== 'playing') return;
      if (isVoxel) {
        window._voxelPlaceAtTarget?.();
        return;
      }
      if (isHorror) {
        flareTimer = 1.6;
        playTone(640, 0.18, 'sine', 0.09);
        flashBanner('FLASHLIGHT FLARE');
        return;
      }
      if (isGtaCity && activeCar) {
        boostTimer = 1.4;
        playTone(340, 0.18, 'sawtooth', 0.09);
        spawnExhaust(activeCar.mesh.position.x, 0.35, activeCar.mesh.position.z, '#f97316', 1.4);
        return;
      }
      if (CFG.category === 'racing') {
        boostTimer = 1.35;
        playTone(520, 0.22, 'sawtooth', 0.08);
      } else if (CFG.category === 'sports' && sportsBall) {
        const dx = sportsBall.position.x - hero.position.x;
        const dz = sportsBall.position.z - hero.position.z;
        if (Math.hypot(dx, dz) < 3.6) {
          ballVel.set(dx * 5.2, isCricket ? 8.2 : 6.2, -26);
          if (heroParts.anim) { heroParts.anim.meleeTimer = 0.34; heroParts.anim.meleeCombo++; }
          if (isCricket) meleeSwing = 0.28;
          spawnSparks(sportsBall.position.x, 0.6, sportsBall.position.z, 10);
          playTone(320, 0.16, 'triangle', 0.1);
        } else {
          triggerJump();
        }
      } else if (CFG.category === 'shooter' || isGtaCity || isFlight) {
        const yaw = hero.rotation.y;
        const muzzleX = hero.position.x - Math.sin(yaw) * 1.15;
        const muzzleY = hero.position.y + 1.35;
        const muzzleZ = hero.position.z - Math.cos(yaw) * 1.15;
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(isTank ? 0.18 : 0.06, isTank ? 0.18 : 0.06, isTank ? 1.25 : 1.35, 8),
          new THREE.MeshBasicMaterial({ color: isTank ? '#f97316' : '#fef08a' })
        );
        b.rotation.x = Math.PI / 2;
        b.position.set(muzzleX, muzzleY, muzzleZ);
        b.rotation.y = yaw;
        scene.add(b);
        bullets.push({ mesh: b, vx: -Math.sin(yaw) * (isTank ? 44 : 42), vz: -Math.cos(yaw) * (isTank ? 44 : 42), life: 1.6, isRocket: isTank });
        if (heroParts.anim) heroParts.anim.recoil = 1.0;
        if (fpsBlaster) fpsBlaster.position.z = -0.45;
        triggerMuzzleFlash(muzzleX, muzzleY, muzzleZ, yaw);
        if (CFG.hasCameraShake) {
          shakeTrauma = Math.max(shakeTrauma, isTank ? 0.48 : 0.18);
          shakeDir.set(Math.sin(yaw), 0.3, Math.cos(yaw));
        }
        sfx.gunshot(isTank);
      } else if (CFG.category === 'fighting') {
        meleeSwing = 0.32;
        if (heroParts.anim) {
          heroParts.anim.meleeTimer = 0.34;
          heroParts.anim.meleeCombo = (heroParts.anim.meleeCombo + 1) % 2;
        }
        playTone(460, 0.14, 'sawtooth', 0.09);
        for (const e of enemies) {
          if (hero.position.distanceTo(e.mesh.position) < 3.8 && e.koTimer <= 0) {
            const pts = 90 * combo;
            score += pts;
            combo = Math.min(8, combo + 1);
            spawnExplosion(e.mesh.position.x, 0.8, e.mesh.position.z, CFG.accentColor, 3.6);
            spawnWorldPopup(e.mesh.position.x, 1.4, e.mesh.position.z, '+' + pts, '#fde047');
            e.koTimer = 0.85;
            if (e.anim) e.anim.hitTimer = 0.35;
          }
        }
      } else {
        triggerJump();
      }
    }

    function resetAndStart() {
      score = 0; combo = 1; goals = 0; hp = 100; ghostHp = 100; armor = 100;
      vy = 0; boostTimer = 0; shakeTrauma = 0; wantedStars = 0;
      collectedKeys = 0; flareTimer = 0; parkourStage = 1; ringsCleared = 0;
      hitVignetteTimer = 0;
      checkpointPos.set(0, 0, 0);
      activeCar = null;
      hero.visible = !(CFG.cameraView === 'First-Person' && CFG.category === 'shooter' && !isTank);
      hero.scale.setScalar(1);
      hero.position.set(0, isFlight ? 7.5 : isVoxel ? voxelSize : groundHeightAt(0, 0), 0);
      hero.rotation.set(0, 0, 0);
      if (heroParts.anim) heroParts.anim = createAnimState();
      parkedCars.forEach((c) => {
        c.mesh.position.set(c.initX, groundHeightAt(c.initX, c.initZ), c.initZ);
        c.mesh.rotation.set(0, c.initYaw, 0);
        c.yaw = c.initYaw; c.speed = 0; c.doorOpen = 0; c.doorTimer = 0;
      });
      if (sportsBall) { sportsBall.position.set(0, isCricket ? 0.3 : 0.45, isCricket ? -18 : -3); ballVel.set(0, 0, 0); }
      const copZones = [[-18, -54], [54, -18], [-54, 18], [18, 54], [54, 54], [-54, -54]];
      enemies.forEach((e, idx) => {
        const cz = copZones[idx % copZones.length];
        e.koTimer = 0;
        const ex = isGtaCity ? cz[0] : (idx % 2 === 0 ? -1 : 1) * (10 + idx * 3);
        const ez = isGtaCity ? cz[1] : CFG.category === 'racing' ? -28 - idx * 18 : -16 - (idx % 4) * 7;
        e.mesh.position.set(ex, isFlight ? 6 + (idx % 3) * 3 : groundHeightAt(ex, ez), ez);
      });
      pickups.forEach((p, idx) => {
        p.visible = true;
        const px = isGtaCity ? [-54, -18, 18, 54][idx % 4] + 2 : (isHorror || isMaze) ? keySpots[idx % keySpots.length][0] : (Math.random() - 0.5) * 14;
        const pz = isGtaCity ? -54 + ((idx * 27) % 108) : (isHorror || isMaze) ? keySpots[idx % keySpots.length][1] : -14 - idx * 11;
        p.position.set(px, isVoxel ? voxelSize + 1.0 : groundHeightAt(px, pz) + 1.0, pz);
      });
      bullets.forEach((b) => scene.remove(b.mesh));
      bullets.length = 0;
      syncHud();
      startGame();
    }

    function startGame() {
      document.body.dataset.state = 'playing';
      document.activeElement?.blur?.();
      playTone(587, 0.18, 'triangle', 0.08);
    }

    document.getElementById('start-btn')?.addEventListener('click', startGame);
    document.getElementById('resume-btn')?.addEventListener('click', togglePause);
    document.getElementById('pause-button')?.addEventListener('click', (e) => { e.currentTarget.blur(); togglePause(); });
    document.getElementById('daynight-button')?.addEventListener('click', (e) => { e.currentTarget.blur(); toggleDayNight(); });
    document.getElementById('pause-daynight-btn')?.addEventListener('click', toggleDayNight);
    document.getElementById('pause-restart-btn')?.addEventListener('click', resetAndStart);
    document.getElementById('play-again-btn')?.addEventListener('click', resetAndStart);
    document.getElementById('mute-button')?.addEventListener('click', (e) => { e.currentTarget.blur(); toggleMute(); });
    document.getElementById('restart-button')?.addEventListener('click', (e) => { e.currentTarget.blur(); resetAndStart(); });
    document.getElementById('action-button')?.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerPrimaryAction(); });
    document.getElementById('jump-btn')?.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerJump(); });
    document.getElementById('sprint-btn')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchSprint = !touchSprint;
      e.currentTarget.classList.toggle('active-toggle', touchSprint);
    });
    document.getElementById('aim-btn')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (CFG.category === 'shooter' || isGtaCity) {
        isAiming = !isAiming;
        document.body.classList.toggle('is-aiming', isAiming);
        e.currentTarget.classList.toggle('active-toggle', isAiming);
      } else {
        triggerReload();
      }
    });
    document.getElementById('secondary-btn')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (isGtaCity) toggleVehicle();
      else if (isVoxel) window._voxelMineAtTarget?.();
      else { boostTimer = 1.0; playTone(620, 0.14); }
    });

    if (new URLSearchParams(window.location.search).get('autostart') === '1') startGame();

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (composer) composer.setSize(window.innerWidth, window.innerHeight);
      if (bloomPass) bloomPass.resolution.set(window.innerWidth, window.innerHeight);
    });

    const heroBox = new THREE.Box3();
    const otherBox = new THREE.Box3();
    const camTarget = new THREE.Vector3();
    const clock = new THREE.Clock();
    let animId = 0;

    function afterDraw(cb) {
      const gl = renderer.getContext();
      if (!gl || typeof gl.fenceSync !== 'function') {
        animId = setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          animId = setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          animId = setTimeout(cb, 80);
        }
      };
      animId = setTimeout(poll, 5);
    }

    const camLookTarget = new THREE.Vector3(0, 1.1, 0);
    const desiredLook = new THREE.Vector3(0, 1.1, 0);

    function renderFrame() {
      if (composer && !isSoftwareGl) composer.render();
      else renderer.render(scene, camera);
    }

    function tick() {
      const dt = Math.min(0.05, Math.max(0.008, clock.getDelta()));
      const st = document.body.dataset.state;
      for (const mx of activeMixers) mx.update(dt);

      if (st !== 'paused') {
        updatePoolsAndPopups(dt);

        // Gentle Day-Night Transition & Water / Foliage / Prop Ambient Life
        dayCycleOffset = THREE.MathUtils.lerp(dayCycleOffset, dayShiftTarget, 1 - Math.exp(-5.2 * dt));
        if (!isHorror && CFG.worldBiome !== 'space') {
          const nightMix = Math.max(0, Math.min(1, dayCycleOffset / Math.PI));
          sun.intensity = THREE.MathUtils.lerp(CFG.palette.sunIntensity, 0.45, nightMix);
          hemi.intensity = THREE.MathUtils.lerp(CFG.palette.hemiIntensity, 0.42, nightMix);
          sunDisc.position.y = THREE.MathUtils.lerp(72, 16, nightMix);
          skyDomeMat.color.copy(_daySkyTint).lerp(_nightSkyTint, nightMix);
          scene.background.copy(_dayBgCol).lerp(_nightBgCol, nightMix);
          if (scene.fog) scene.fog.color.copy(_dayFogCol).lerp(_nightFogCol, nightMix);
          if (mountainMat) mountainMat.color.copy(_dayMountCol).lerp(_nightMountCol, nightMix);
          sun.color.copy(_daySunCol).lerp(_nightSunCol, nightMix);
          hemi.color.copy(_dayHemiCol).lerp(_nightHemiCol, nightMix);
          starFieldMat.opacity = CFG.palette.isDark ? 0.95 : nightMix * 0.95;
        }
        if (waterPbr) {
          waterPbr.map.offset.x += dt * 0.04;
          waterPbr.map.offset.y += dt * 0.028;
          waterPbr.normalMap.offset.x -= dt * 0.05;
          waterPbr.normalMap.offset.y += dt * 0.032;
        }
        for (const sf of swayFoliage) {
          sf.mesh.rotation.z = Math.sin(gtaClock * 1.8 + sf.phase) * 0.045;
          sf.mesh.rotation.x = Math.cos(gtaClock * 1.4 + sf.phase) * 0.025;
        }
        for (const sp of spinProps) sp.mesh.rotation.y += dt * sp.speed;
      }

      for (const d of weatherParticles) {
        if (st === 'paused') break;
        d.position.y -= (CFG.weather === 'rain' ? 24 : 5) * dt;
        if (d.position.y < 0) d.position.y = 18;
      }
      for (const sp of sparks) {
        if (st === 'paused') break;
        if (sp.life > 0) {
          sp.life -= dt;
          sp.vy -= 18 * dt;
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.z += sp.vz * dt;
          if (sp.life <= 0 || sp.mesh.position.y < 0) sp.mesh.visible = false;
        }
      }
      if (fpsBlaster) {
        fpsBlaster.position.z = THREE.MathUtils.lerp(fpsBlaster.position.z, -0.66, 1 - Math.exp(-14 * dt));
      }

      if (st === 'title' || CFG.kind === 'video3d') {
        gtaClock += dt;
        shotAngle += dt * 0.42;
        const r = CFG.kind === 'video3d' ? 9.8 : 11.2;
        camera.position.set(
          hero.position.x + Math.sin(shotAngle) * r,
          hero.position.y + 4.3 + Math.sin(shotAngle * 0.55) * 0.75,
          hero.position.z + Math.cos(shotAngle) * r
        );
        camLookTarget.set(hero.position.x, hero.position.y + 1.15, hero.position.z);
        camera.lookAt(camLookTarget);
        if (heroParts.rig && heroParts.anim) {
          updateHumanoidRig(heroParts.rig, heroParts.anim, dt, { speed: 0, maxSpeed: CFG.playerSpeed, grounded: true });
        }
        hero.rotation.y += dt * 0.28;
        for (const w of heroParts.wheels) w.rotation.x -= dt * 6;
        if (CFG.kind === 'video3d' && st === 'playing') { score += dt * 10; syncHud(); }
        renderFrame();
        if (isSoftwareGl) afterDraw(tick); else animId = requestAnimationFrame(tick);
        return;
      }

      if (st === 'paused') {
        renderFrame();
        if (isSoftwareGl) afterDraw(tick); else animId = requestAnimationFrame(tick);
        return;
      }

      if (st === 'playing') {
        gtaClock += dt;
        ghostHp = THREE.MathUtils.lerp(ghostHp, hp, 1 - Math.exp(-2.8 * dt));
        if (hitVignetteTimer > 0) hitVignetteTimer -= dt;

        const moveX = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0) + joy.x;
        const moveZ = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0) + joy.y;
        const sprinting = Boolean(keys['shift'] || touchSprint);
        const speedBoost = (boostTimer > 0 ? 1.55 : 1) * (sprinting ? 1.32 : 1);
        if (boostTimer > 0) boostTimer -= dt;
        if (flareTimer > 0) flareTimer -= dt;

        if (isHorror && horrorFlashlight) {
          horrorFlashlight.intensity = flareTimer > 0 ? 11.5 : 5.2;
        }

        // Openable car doors + suspension animation across parked cars
        for (const c of parkedCars) {
          if (c.doorTimer > 0) c.doorTimer -= dt;
          if (c.doorPivot) {
            const targetDoor = c.doorTimer > 0 ? -1.12 : 0;
            c.doorOpen = THREE.MathUtils.lerp(c.doorOpen, targetDoor, 1 - Math.exp(-10 * dt));
            c.doorPivot.rotation.y = c.doorOpen;
          }
        }

        // Automatic sliding doors
        for (const sg of slidingGates) {
          const dist = hero.position.distanceTo(sg.triggerPos);
          sg.openFrac = THREE.MathUtils.lerp(sg.openFrac, dist < 9.5 ? 1 : 0, 1 - Math.exp(-6 * dt));
          sg.mesh.position.y = sg.baseY + sg.openFrac * 3.4;
        }

        // Living City Ambient Pedestrians & Traffic
        for (const ped of ambientPedestrians) {
          if (ped.deadTimer > 0) {
            ped.deadTimer -= dt;
            updateHumanoidRig(ped.rig, ped.anim, dt, { isDead: true });
            if (ped.deadTimer <= 0) {
              ped.anim.deadTimer = 0;
              ped.root.position.set((Math.random() - 0.5) * 44, 0, (Math.random() - 0.5) * 44);
            }
            continue;
          }
          if (ped.axis === 'z') {
            ped.root.position.z += ped.dir * ped.speed * dt;
            if (Math.abs(ped.root.position.z) > 68) ped.dir *= -1;
            ped.root.rotation.y = ped.dir > 0 ? Math.PI : 0;
          } else {
            ped.root.position.x += ped.dir * ped.speed * dt;
            if (Math.abs(ped.root.position.x) > 68) ped.dir *= -1;
            ped.root.rotation.y = ped.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
          }
          ped.root.position.y = groundHeightAt(ped.root.position.x, ped.root.position.z);
          updateHumanoidRig(ped.rig, ped.anim, dt, { speed: ped.speed, maxSpeed: 6, grounded: true });
        }
        for (const tc of ambientTraffic) {
          tc.mesh.position.z += tc.dir * tc.speed * dt;
          if (tc.mesh.position.z > 88) tc.mesh.position.z = -88;
          if (tc.mesh.position.z < -88) tc.mesh.position.z = 88;
          tc.mesh.position.y = groundHeightAt(tc.mesh.position.x, tc.mesh.position.z);
          for (const w of tc.wheels) w.rotation.x -= tc.speed * dt * 0.75;
        }

        let currentHeroSpeed = 0;
        if (isGtaCity && activeCar) {
          const throttle = -moveZ;
          const prevSpd = activeCar.speed;
          const maxSpd = 34 * speedBoost;
          if (Math.abs(throttle) > 0.05) {
            activeCar.speed = THREE.MathUtils.clamp(activeCar.speed + throttle * 48 * dt, -15, maxSpd);
          } else {
            activeCar.speed *= Math.exp(-3.4 * dt);
          }
          const accel = (activeCar.speed - prevSpd) / Math.max(0.01, dt);
          const steerFactor = Math.abs(activeCar.speed) > 0.8 ? Math.sign(activeCar.speed) : 0.45;
          activeCar.yaw -= moveX * 2.4 * steerFactor * dt;
          activeCar.mesh.position.x = Math.max(-88, Math.min(88, activeCar.mesh.position.x - Math.sin(activeCar.yaw) * activeCar.speed * dt));
          activeCar.mesh.position.z = Math.max(-88, Math.min(88, activeCar.mesh.position.z - Math.cos(activeCar.yaw) * activeCar.speed * dt));
          resolveCityCollisions(activeCar.mesh.position, 2.0);
          activeCar.mesh.position.y = groundHeightAt(activeCar.mesh.position.x, activeCar.mesh.position.z);
          activeCar.mesh.rotation.y = activeCar.yaw;

          // Front steering angle, spinning wheels, steering wheel rotation, suspension pitch & roll
          activeCar.steerAngle = THREE.MathUtils.lerp(activeCar.steerAngle, -moveX * 0.42, 1 - Math.exp(-12 * dt));
          for (const fp of (activeCar.frontSteerPivots || [])) fp.rotation.y = activeCar.steerAngle;
          if (activeCar.steeringWheel) activeCar.steeringWheel.rotation.z = activeCar.steerAngle * 2.2;
          for (const w of activeCar.wheels) w.rotation.x -= activeCar.speed * dt * 0.85;
          if (activeCar.chassisGroup) {
            const tgtPitch = THREE.MathUtils.clamp(-accel * 0.0028, -0.09, 0.09);
            const tgtRoll = THREE.MathUtils.clamp(moveX * Math.min(1, Math.abs(activeCar.speed) / 20) * 0.09, -0.1, 0.1);
            activeCar.pitchAngle = THREE.MathUtils.lerp(activeCar.pitchAngle, tgtPitch, 1 - Math.exp(-9 * dt));
            activeCar.rollAngle = THREE.MathUtils.lerp(activeCar.rollAngle, tgtRoll, 1 - Math.exp(-9 * dt));
            activeCar.chassisGroup.rotation.x = activeCar.pitchAngle;
            activeCar.chassisGroup.rotation.z = activeCar.rollAngle;
          }
          if (Math.abs(moveX) > 0.65 && Math.abs(activeCar.speed) > 16 && Math.random() < dt * 8) {
            sfx.tireScreech();
          }
          exhaustAccum += dt * (Math.abs(activeCar.speed) > 4 ? 14 : 4);
          if (exhaustAccum >= 1) {
            exhaustAccum = 0;
            spawnExhaust(
              activeCar.mesh.position.x + Math.sin(activeCar.yaw) * 2.0,
              0.32,
              activeCar.mesh.position.z + Math.cos(activeCar.yaw) * 2.0,
              boostTimer > 0 ? '#f97316' : '#cbd5e1',
              boostTimer > 0 ? 1.2 : 0.75
            );
          }
          sfx.updateEngine(Math.abs(activeCar.speed) / 28, true, boostTimer > 0);
          currentHeroSpeed = Math.abs(activeCar.speed);

          hero.position.copy(activeCar.mesh.position);
          hero.rotation.y = activeCar.yaw;
          if (heroParts.rig && heroParts.anim) {
            hero.scale.setScalar(0.82);
            updateHumanoidRig(heroParts.rig, heroParts.anim, dt, { isDriving: true, steerInput: moveX });
          }
          score += dt * 4;
        } else if (CFG.category === 'racing') {
          sfx.updateEngine(0.85, true, boostTimer > 0);
          hero.position.x = Math.max(-10.5, Math.min(10.5, hero.position.x + moveX * CFG.playerSpeed * dt));
          hero.rotation.y = THREE.MathUtils.lerp(hero.rotation.y, -moveX * 0.09, 1 - Math.exp(-10 * dt));
          for (const fp of heroParts.frontSteerPivots) fp.rotation.y = THREE.MathUtils.lerp(fp.rotation.y, -moveX * 0.36, 1 - Math.exp(-12 * dt));
          if (heroParts.chassisGroup) {
            heroParts.chassisGroup.rotation.z = THREE.MathUtils.lerp(heroParts.chassisGroup.rotation.z, -moveX * 0.13, 1 - Math.exp(-10 * dt));
            heroParts.chassisGroup.rotation.x = THREE.MathUtils.lerp(heroParts.chassisGroup.rotation.x, boostTimer > 0 ? -0.05 : 0.015 * Math.sin(gtaClock * 18), 1 - Math.exp(-10 * dt));
          }
          groundTex.offset.y -= dt * (CFG.playerSpeed * 0.14 * speedBoost);
          groundBump.offset.y = groundTex.offset.y;
          if (roadTex) roadTex.offset.y -= dt * (CFG.playerSpeed * 0.48 * speedBoost);
          for (const w of heroParts.wheels) w.rotation.x -= dt * CFG.playerSpeed * 0.9 * speedBoost;
          exhaustAccum += dt * (boostTimer > 0 ? 18 : 7);
          if (exhaustAccum >= 1) {
            exhaustAccum = 0;
            spawnExhaust(hero.position.x, 0.32, hero.position.z + 2.0, boostTimer > 0 ? '#38bdf8' : '#cbd5e1', boostTimer > 0 ? 1.25 : 0.7);
          }
          currentHeroSpeed = CFG.playerSpeed * speedBoost;
          score += dt * 24 * speedBoost * combo;
        } else if (isFlight) {
          hero.position.x = Math.max(-28, Math.min(28, hero.position.x + moveX * CFG.playerSpeed * 0.9 * dt));
          hero.position.y = Math.max(2.5, Math.min(24, hero.position.y - moveZ * 14 * dt));
          hero.position.z -= CFG.playerSpeed * 0.72 * speedBoost * dt;
          if (hero.position.z < -265) hero.position.z = 5;
          hero.rotation.z = THREE.MathUtils.lerp(hero.rotation.z, -moveX * 0.55, 1 - Math.exp(-8 * dt));
          hero.rotation.x = THREE.MathUtils.lerp(hero.rotation.x, -moveZ * 0.35, 1 - Math.exp(-8 * dt));
          if (heroParts.flame) heroParts.flame.scale.y = 0.9 + Math.random() * 0.55;
          for (const rg of flightRings) {
            rg.rotation.z += dt * 1.4;
            if (hero.position.distanceTo(rg.position) < 4.4) {
              ringsCleared++; score += 150;
              flashBanner('RING +150');
              spawnWorldPopup(rg.position.x, rg.position.y, rg.position.z, '+150 RING', '#facc15');
              spawnSparks(rg.position.x, rg.position.y, rg.position.z, 12);
              playTone(740, 0.16, 'sine', 0.09);
              rg.position.z -= 240;
            }
          }
          currentHeroSpeed = CFG.playerSpeed * speedBoost;
          score += dt * 10;
        } else {
          sfx.updateEngine(0, false, false);
          const inputMag = Math.min(1, Math.hypot(moveX, moveZ));
          const moving = inputMag > 0.08;
          const bound = isGtaCity ? 88 : isParkour ? 18 : 24;
          const effSpeed = (isHorror && flareTimer > 0 ? CFG.playerSpeed * 1.15 : CFG.playerSpeed) * speedBoost;
          currentHeroSpeed = moving ? effSpeed * inputMag : 0;
          hero.position.x = Math.max(-bound, Math.min(bound, hero.position.x + moveX * effSpeed * dt));
          hero.position.z = Math.max(isParkour ? -82 : -bound, Math.min(bound, hero.position.z + moveZ * effSpeed * dt));
          resolveCityCollisions(hero.position, isTank ? 1.85 : 0.85);
          if (moving) {
            const targetYaw = Math.atan2(-moveX, -moveZ);
            let diff = targetYaw - hero.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            hero.rotation.y += diff * (1 - Math.exp(-14 * dt));
            walkPhase += dt * (sprinting ? 14 : 10);
          }
          const floorYNow = isParkour ? getPlatformSupportY(hero.position.x, hero.position.z, hero.position.y) : isVoxel ? getVoxelGroundHeight(hero.position.x, hero.position.z) : groundHeightAt(hero.position.x, hero.position.z);
          const grounded = hero.position.y <= floorYNow + 0.15;
          if (heroParts.rig && heroParts.anim) {
            updateHumanoidRig(heroParts.rig, heroParts.anim, dt, {
              speed: currentHeroSpeed,
              maxSpeed: CFG.playerSpeed * 1.2,
              grounded,
              vy,
              isAiming: isAiming || CFG.category === 'shooter',
              onFootstep: (sn) => sfx.footstep(sn)
            });
          } else if (meleeSwing > 0 && heroParts.weapon) {
            meleeSwing -= dt;
            heroParts.weapon.rotation.x = -1.6;
          }
          if (voxelCursor) {
            const yaw = hero.rotation.y;
            const tx = Math.round((hero.position.x - Math.sin(yaw) * 2.2) / voxelSize);
            const tz = Math.round((hero.position.z - Math.cos(yaw) * 2.2) / voxelSize);
            let ty = 0;
            for (let y = 0; y <= 9; y++) if (voxelBlocks.has(tx + ',' + y + ',' + tz)) ty = y + 1;
            voxelCursor.position.set(tx * voxelSize, ty * voxelSize + voxelSize * 0.5, tz * voxelSize);
          }
          score += dt * (isGtaCity ? 2 : isVoxel ? 1 : 6);
        }

        // Parkour vertical platform support & hazards
        if (isParkour) {
          const supY = getPlatformSupportY(hero.position.x, hero.position.z, hero.position.y);
          vy -= 28 * dt;
          hero.position.y += vy * dt;
          if (supY > -50 && hero.position.y <= supY && vy <= 0) {
            hero.position.y = supY;
            vy = 0;
          }
          if (hero.position.y < -6.2) {
            hp = Math.max(0, hp - 20); hitVignetteTimer = 0.28;
            hero.position.copy(checkpointPos);
            vy = 0;
            flashBanner('RESPAWNED AT CHECKPOINT');
            playTone(170, 0.2, 'sawtooth', 0.08);
          }
          for (const cp of checkpointPads) {
            if (Math.hypot(hero.position.x - cp.x, hero.position.z - cp.z) < 2.2 && Math.abs(hero.position.y - cp.y) < 1.2) {
              if (cp.stage > parkourStage) {
                parkourStage = cp.stage;
                checkpointPos.set(cp.x, cp.y, cp.z);
                score += 120;
                flashBanner('CHECKPOINT STAGE ' + cp.stage);
                spawnWorldPopup(cp.x, cp.y + 1, cp.z, '+120 CHECKPOINT', '#22c55e');
                playTone(680, 0.16, 'triangle', 0.09);
              }
            }
          }
          for (const p of platforms) {
            if (p.goal && hero.position.x >= p.minX && hero.position.x <= p.maxX && hero.position.z >= p.minZ && hero.position.z <= p.maxZ && Math.abs(hero.position.y - p.topY) < 1.2) {
              parkourStage += 1; score += 500;
              flashBanner('SUMMIT REACHED! +500');
              spawnExplosion(hero.position.x, hero.position.y + 0.5, hero.position.z, '#facc15', 6);
              playTone(880, 0.28, 'triangle', 0.11);
              hero.position.set(0, 0, 0); checkpointPos.set(0, 0, 0);
            }
          }
          for (const hb of hazardBars) {
            hb.mesh.position.z = hb.baseZ + Math.sin(gtaClock * 2.5 + hb.phase) * 2.0;
            if (Math.abs(hero.position.z - hb.mesh.position.z) < 0.7 && Math.abs(hero.position.y - hb.mesh.position.y) < 0.9 && Math.abs(hero.position.x - hb.mesh.position.x) < 2.4) {
              hp -= 15; hitVignetteTimer = 0.28; hero.position.copy(checkpointPos); vy = 0;
              playTone(150, 0.2, 'sawtooth', 0.09);
            }
          }
        } else if (!isFlight) {
          const groundY = isVoxel ? getVoxelGroundHeight(hero.position.x, hero.position.z) : groundHeightAt(hero.position.x, hero.position.z);
          if (vy !== 0 || Math.abs(hero.position.y - groundY) > 0.02) {
            if (hero.position.y > groundY || vy > 0) {
              vy -= 28 * dt;
              hero.position.y += vy * dt;
              if (hero.position.y <= groundY) { hero.position.y = groundY; vy = 0; }
            } else {
              hero.position.y = groundY;
              vy = 0;
            }
          }
        }

        if ((isHorror || isMaze) && exitPortal) {
          exitPortal.rotation.z += dt * 2.2;
          const neededKeys = isHorror ? 5 : 4;
          if (hero.position.distanceTo(exitPortal.position) < 2.4) {
            if (collectedKeys >= neededKeys) {
              score += 1000;
              flashBanner('ESCAPED! +1000');
              spawnExplosion(exitPortal.position.x, 1.5, exitPortal.position.z, '#10b981', 6);
              playTone(920, 0.28, 'triangle', 0.12);
              collectedKeys = 0;
              pickups.forEach((p) => { p.visible = true; });
              hero.position.set(0, 0, 0);
            } else if (toastEl) {
              toastEl.textContent = 'FIND ALL ' + neededKeys + ' KEYS FIRST (' + collectedKeys + '/' + neededKeys + ')';
              toastEl.style.opacity = '1';
            }
          } else if (toastEl && isHorror) {
            toastEl.style.opacity = '0';
          }
        }

        if (isGtaCity && toastEl) {
          if (activeCar) {
            toastEl.textContent = 'DRIVING ' + activeCar.name.toUpperCase() + ' · F / CAR TO EXIT';
            toastEl.style.opacity = '1';
          } else {
            const nearCar = parkedCars.find((c) => hero.position.distanceTo(c.mesh.position) < 4.6);
            if (nearCar) {
              toastEl.textContent = 'PRESS F OR TAP CAR TO DRIVE ' + nearCar.name.toUpperCase();
              toastEl.style.opacity = '1';
            } else {
              toastEl.style.opacity = '0';
            }
          }
        }

        if (sportsBall) {
          if (isCricket && ballVel.lengthSq() < 1) {
            ballVel.set((Math.random() - 0.5) * 1.4, 0, 15.5);
          }
          if (hero.position.distanceTo(sportsBall.position) < 1.35 && ballVel.lengthSq() < 25) {
            ballVel.x = (sportsBall.position.x - hero.position.x) * 8;
            ballVel.z = (sportsBall.position.z - hero.position.z) * 8;
          }
          ballVel.y -= 18 * dt;
          sportsBall.position.addScaledVector(ballVel, dt);
          sportsBall.rotation.x += ballVel.z * dt * 0.4;
          const bRad = isCricket ? 0.26 : 0.45;
          if (sportsBall.position.y < bRad) {
            sportsBall.position.y = bRad;
            ballVel.y *= -0.48;
            ballVel.x *= 0.94; ballVel.z *= 0.94;
          }
          if (sportsBall.position.z < -27.2 && Math.abs(sportsBall.position.x) < 4.5) {
            goals++; score += isCricket ? 6 : 250; combo = Math.min(8, combo + 1);
            flashBanner(isCricket ? 'SIXER! +6 RUNS' : 'GOAL! +250');
            spawnExplosion(sportsBall.position.x, 1.2, -27.5, '#22c55e', 5.0);
            playTone(880, 0.25, 'triangle', 0.12);
            sportsBall.position.set(0, bRad, isCricket ? -18 : -2); ballVel.set(0, 0, 0);
          } else if (Math.abs(sportsBall.position.x) > 30 || Math.abs(sportsBall.position.z) > 32) {
            sportsBall.position.set(0, bRad, isCricket ? -18 : -2); ballVel.set(0, 0, 0);
          }
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.mesh.position.x += b.vx * dt;
          b.mesh.position.z += b.vz * dt;
          if (b.isRocket && Math.random() < dt * 28) {
            spawnExhaust(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, '#94a3b8', 0.7);
          }
          b.life -= dt;
          if (b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); }
        }

        heroBox.setFromObject(activeCar ? activeCar.mesh : hero);
        for (const p of pickups) {
          if (!p.visible) continue;
          p.rotation.y += dt * 2.5;
          if (CFG.category === 'racing') {
            p.position.z += CFG.playerSpeed * speedBoost * dt;
            if (p.position.z > 10) p.position.set((Math.random() - 0.5) * 14, 1.1, -78 - Math.random() * 25);
          }
          otherBox.setFromObject(p);
          if (heroBox.intersectsBox(otherBox)) {
            const gain = isGtaCity ? 500 : 80 * combo;
            score += gain;
            spawnWorldPopup(p.position.x, p.position.y + 0.5, p.position.z, isGtaCity ? '+$' + gain : '+' + gain, '#4ade80');
            if (isHorror || isMaze) {
              collectedKeys++;
              p.visible = false;
              flashBanner('KEY FOUND (' + collectedKeys + '/' + (isHorror ? 5 : 4) + ')');
            } else {
              const px = isGtaCity ? [-54, -18, 18, 54][Math.floor(Math.random() * 4)] : (Math.random() - 0.5) * 16;
              const pz = isGtaCity ? (Math.random() - 0.5) * 120 : CFG.category === 'racing' ? -82 : (Math.random() - 0.5) * 32;
              p.position.set(px, isVoxel ? voxelSize + 1.0 : groundHeightAt(px, pz) + 1.05, pz);
            }
            if (CFG.hasComboMultiplier) combo = Math.min(8, combo + 1);
            hp = Math.min(100, hp + 10);
            spawnSparks(p.position.x, p.position.y, p.position.z, 8);
            playTone(880, 0.16, 'sine', 0.08);
          }
        }

        if (isGtaCity) sfx.updateSiren(wantedStars > 0, dt);

        let closestEnemyDist = 99;
        for (const e of enemies) {
          if (e.koTimer > 0) {
            e.koTimer -= dt;
            if (e.rig && e.anim) updateHumanoidRig(e.rig, e.anim, dt, { isDead: true });
            if (e.koTimer <= 0) {
              if (e.anim) e.anim.deadTimer = 0;
              const rx = isGtaCity ? [-54, 54][Math.floor(Math.random() * 2)] : (Math.random() - 0.5) * 24;
              const rz = isGtaCity ? [-54, 54][Math.floor(Math.random() * 2)] : -45 - Math.random() * 25;
              e.mesh.position.set(rx, isFlight ? 7 : groundHeightAt(rx, rz), rz);
            }
            continue;
          }

          let eSpeedNow = 0;
          if (CFG.category === 'racing') {
            eSpeedNow = CFG.playerSpeed * speedBoost + e.speed;
            e.mesh.position.z += eSpeedNow * dt;
            e.mesh.position.x = Math.max(-10, Math.min(10, e.mesh.position.x + e.vx * dt));
            for (const w of (e.mesh.userData.wheels || [])) w.rotation.x += e.speed * dt * 0.8;
            if (e.mesh.position.z > 12) e.mesh.position.set((Math.random() - 0.5) * 16, 0, -78 - Math.random() * 35);
          } else {
            const dx = hero.position.x - e.mesh.position.x;
            const dz = hero.position.z - e.mesh.position.z;
            const dist = Math.max(0.01, Math.hypot(dx, dz));
            if (dist < closestEnemyDist) closestEnemyDist = dist;
            if (isGtaCity) {
              const sA = e.mesh.userData.sirenA, sB = e.mesh.userData.sirenB, sLight = e.mesh.userData.sirenLight;
              const flash = Math.floor(gtaClock * 8) % 2 === 0;
              if (sA && sB) {
                sA.visible = wantedStars > 0 ? flash : false;
                sB.visible = wantedStars > 0 ? !flash : false;
              }
              if (sLight) {
                sLight.intensity = wantedStars > 0 ? 4.5 : 0;
                sLight.color.setHex(flash ? 0xef4444 : 0x3b82f6);
              }
              const chaseMult = wantedStars > 0 ? (0.72 + wantedStars * 0.14) : 0.35;
              eSpeedNow = e.speed * chaseMult;
              e.mesh.position.x += (dx / dist) * eSpeedNow * dt;
              e.mesh.position.z += (dz / dist) * eSpeedNow * dt;
              resolveCityCollisions(e.mesh.position, 1.8);
              e.mesh.position.y = groundHeightAt(e.mesh.position.x, e.mesh.position.z);
              e.mesh.rotation.y = Math.atan2(-dx, -dz);
              for (const w of (e.mesh.userData.wheels || [])) w.rotation.x -= eSpeedNow * dt * 0.85;
            } else if (isHorror && flareTimer > 0 && dist < 12) {
              eSpeedNow = e.speed * 0.9;
              e.mesh.position.x -= (dx / dist) * eSpeedNow * dt;
              e.mesh.position.z -= (dz / dist) * eSpeedNow * dt;
              resolveCityCollisions(e.mesh.position, 0.85);
              e.mesh.position.y = groundHeightAt(e.mesh.position.x, e.mesh.position.z);
            } else {
              const mult = isHorror || isMaze ? 0.62 : e.policy === 1 ? 0.52 : 0.55;
              eSpeedNow = e.speed * mult;
              e.mesh.position.x += (dx / dist) * eSpeedNow * dt;
              e.mesh.position.z += (dz / dist) * eSpeedNow * dt;
              resolveCityCollisions(e.mesh.position, isTank ? 1.85 : 0.85);
              if (!isFlight) e.mesh.position.y = groundHeightAt(e.mesh.position.x, e.mesh.position.z);
              e.mesh.rotation.y = Math.atan2(-dx, -dz);
            }
          }

          if (e.rig && e.anim) {
            updateHumanoidRig(e.rig, e.anim, dt, {
              speed: eSpeedNow,
              maxSpeed: 9,
              grounded: true,
              isZombieArmReach: !isKnightTheme && CFG.category !== 'sports'
            });
          } else if (e.dragonParts) {
            const dp = e.dragonParts;
            if (dp.wingL) dp.wingL.rotation.z = -0.3 + Math.sin(gtaClock * 8) * 0.45;
            if (dp.wingR) dp.wingR.rotation.z = 0.3 - Math.sin(gtaClock * 8) * 0.45;
            if (dp.tail) dp.tail.rotation.y = Math.sin(gtaClock * 5) * 0.32;
            if (dp.jaw) dp.jaw.rotation.x = Math.max(0, Math.sin(gtaClock * 4)) * 0.25;
          } else if (e.mesh.userData.halo) {
            e.mesh.userData.halo.rotation.z += dt * 4;
          }

          otherBox.setFromObject(e.mesh);
          for (let bi = bullets.length - 1; bi >= 0; bi--) {
            if (otherBox.distanceToPoint(bullets[bi].mesh.position) < (isGtaCity || isTank ? 2.1 : 1.3)) {
              const pts = isGtaCity ? 200 : isTank ? 180 : 85 * combo;
              score += pts;
              if (isGtaCity) wantedStars = Math.min(5, wantedStars + 1);
              spawnExplosion(e.mesh.position.x, 1.0, e.mesh.position.z, '#fb923c', isTank || isGtaCity ? 6.0 : 4.2);
              spawnWorldPopup(e.mesh.position.x, 1.6, e.mesh.position.z, isGtaCity ? '+$' + pts : '+' + pts, '#fde047');
              if (e.rig && e.anim) {
                e.koTimer = 0.75;
              } else {
                e.mesh.position.set(isGtaCity ? [-54, 54][bi % 2] : (Math.random() - 0.5) * 24, isFlight ? 7 : 0, isGtaCity ? [-54, 54][(bi + 1) % 2] : -45 - Math.random() * 25);
              }
              scene.remove(bullets[bi].mesh);
              bullets.splice(bi, 1);
              break;
            }
          }

          if (e.koTimer <= 0 && heroBox.intersectsBox(otherBox)) {
            if (isGtaCity && activeCar && Math.abs(activeCar.speed) > 10) {
              score += 250; wantedStars = Math.min(5, wantedStars + 1);
              flashBanner('TAKEDOWN! +$250');
              spawnExplosion(e.mesh.position.x, 0.9, e.mesh.position.z, '#fb923c', 5.5);
              spawnWorldPopup(e.mesh.position.x, 1.8, e.mesh.position.z, '+$250 TAKEDOWN', '#4ade80');
              e.mesh.position.set(Math.random() > 0.5 ? -54 : 54, 0, Math.random() > 0.5 ? -54 : 54);
            } else {
              const dmg = CFG.difficulty === 'Hardcore' ? 32 : 20;
              if (armor > 0) {
                const absorbed = Math.min(armor, dmg * 0.65);
                armor -= absorbed;
                hp -= (dmg - absorbed);
              } else {
                hp -= dmg;
              }
              hitVignetteTimer = 0.35;
              if (heroParts.anim) heroParts.anim.hitTimer = 0.35;
              combo = 1;
              if (CFG.hasCameraShake) {
                shakeTrauma = 0.82;
                shakeDir.set(hero.position.x - e.mesh.position.x, 0.4, hero.position.z - e.mesh.position.z).normalize();
              }
              spawnSparks(hero.position.x, 1.0, hero.position.z, 10);
              spawnWorldPopup(hero.position.x, 1.8, hero.position.z, '-' + Math.round(dmg), '#ef4444');
              e.mesh.position.set(isGtaCity ? 54 : (Math.random() - 0.5) * 20, isFlight ? 7 : 0, isGtaCity ? -54 : -26 - Math.random() * 20);
              playTone(140, 0.24, 'sawtooth', 0.11);
              if (hp <= 0) {
                hp = 0;
                sfx.updateEngine(0, false, false);
                bestScore = Math.max(bestScore, Math.round(score));
                document.getElementById('final-score').textContent = String(Math.round(score));
                document.getElementById('best-score').textContent = String(bestScore);
                document.body.dataset.state = 'gameover';
              }
            }
          }
        }

        if (isHorror && closestEnemyDist < 12) {
          heartbeatTimer -= dt;
          if (heartbeatTimer <= 0) {
            playTone(72, 0.14, 'sine', 0.11);
            heartbeatTimer = Math.max(0.28, closestEnemyDist * 0.09);
          }
        }

        // Spring-Damped Cinematic Follow Camera + Dynamic FOV + Head-Bob + Directional Shake
        const isFps = CFG.cameraView === 'First-Person' && !activeCar && !isParkour && !isVoxel && !isTank;
        const speedNorm = Math.min(1.4, currentHeroSpeed / Math.max(1, CFG.playerSpeed));
        const headBob = (!activeCar && currentHeroSpeed > 1) ? Math.sin(walkPhase * 2) * (isFps ? 0.055 : 0.03) : 0;

        if (isGtaCity && activeCar) {
          const distBack = 9.4 + Math.min(2.2, Math.abs(activeCar.speed) * 0.06);
          camTarget.set(
            hero.position.x + Math.sin(activeCar.yaw) * distBack,
            hero.position.y + 4.2,
            hero.position.z + Math.cos(activeCar.yaw) * distBack
          );
          desiredLook.set(hero.position.x - Math.sin(activeCar.yaw) * 3.0, hero.position.y + 1.35, hero.position.z - Math.cos(activeCar.yaw) * 3.0);
        } else {
          const aimScale = isAiming ? 0.78 : 1.0;
          const camOffsetY = isFps ? 1.85 + headBob : CFG.cameraView === 'Isometric 3D' ? 11.5 : isParkour ? 5.2 : 4.2 + headBob;
          const camOffsetZ = isFps ? -0.35 : (CFG.cameraView === 'Isometric 3D' ? 9.5 : isParkour ? 9.2 : 8.2) * aimScale;
          camTarget.set(hero.position.x * 0.88, hero.position.y + camOffsetY, hero.position.z + camOffsetZ);
          const lookZ = isFps ? hero.position.z - 14 : hero.position.z - 4;
          desiredLook.set(hero.position.x, hero.position.y + (isFps ? 1.65 : 1.18), lookZ);
        }

        camera.position.lerp(camTarget, 1 - Math.exp(-8.5 * dt));
        camLookTarget.lerp(desiredLook, 1 - Math.exp(-11 * dt));
        camera.lookAt(camLookTarget);

        const targetFov = isAiming ? 48 : (boostTimer > 0 || sprinting || speedNorm > 1.05) ? 71 : 60 + speedNorm * 4;
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-6 * dt));
        camera.updateProjectionMatrix();

        if (shakeTrauma > 0) {
          shakeTrauma = Math.max(0, shakeTrauma - dt * 1.9);
          const mag = shakeTrauma * shakeTrauma * 0.55;
          camera.position.addScaledVector(shakeDir, (Math.random() - 0.35) * mag);
          camera.position.y += (Math.random() - 0.5) * mag * 0.6;
        }
        drawGtaMinimap();
        syncHud();
      }

      renderFrame();
      if (isSoftwareGl) afterDraw(tick); else animId = requestAnimationFrame(tick);
    }

    syncHud();
    tick();
    const notifyParentReady = () => {
      try { window.parent?.postMessage({ type: 'NEXORA_GAME_READY' }, '*'); } catch {}
    };
    notifyParentReady();
    const readyPing = setInterval(() => {
      if (_nexoraParentAcked) { clearInterval(readyPing); return; }
      notifyParentReady();
    }, 450);
    setTimeout(() => clearInterval(readyPing), 12000);`.replace(/^ {4}/gm, '');

  const rawFiles: StudioScriptFile[] = [
    { path: 'index.html', language: 'html', content: indexHtmlContent },
    { path: 'styles/main.css', language: 'css', content: cssContent },
    {
      path: 'src/config.js',
      language: 'javascript',
      content: `export const CFG = ${configJson};\n`,
    },
    { path: 'src/pbrTextures.js', language: 'javascript', content: buildPbrTextureModuleJs() },
    { path: 'src/characterRig.js', language: 'javascript', content: buildCharacterRigModuleJs() },
    { path: 'src/audio.js', language: 'javascript', content: buildAudioModuleJs() },
    { path: 'src/vfx.js', language: 'javascript', content: buildVfxModuleJs() },
    { path: 'src/world.js', language: 'javascript', content: buildWorldEnvironmentModuleJs() },
    { path: 'src/main.js', language: 'javascript', content: mainJsContent },
  ];

  return ensureModularProjectFiles(
    assembleModularFilesToHtml(rawFiles),
    rawFiles,
    'threejs',
    state.kind === 'video3d' ? 'video3d' : 'game',
    state.title
  );
}

export function synthesizeCompleteThreeJsHtml(state: UniversalProjectState): string {
  return synthesizeCompleteThreeJsProject(state).html;
}

