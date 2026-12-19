import type { StudioScriptFile, UniversalProjectState } from '../types/nexora';
import { assembleModularFilesToHtml, ensureModularProjectFiles } from './projectFileTree';
import {
  buildAudioModuleJs,
  buildCharacterRigModuleJs,
  buildGlbLoaderModuleJs,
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
      overscroll-behavior: none;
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
      position: fixed;
      top: calc(12px + env(safe-area-inset-top, 0px));
      left: calc(14px + env(safe-area-inset-left, 0px));
      right: calc(14px + env(safe-area-inset-right, 0px));
      z-index: 20;
      display: none; align-items: flex-start; justify-content: space-between; pointer-events: none;
    }
    body[data-state="playing"] .hud-top { display: flex; }
    .hud-cluster {
      display: flex; gap: 14px; align-items: center; flex-wrap: wrap;
      background: rgba(9, 13, 24, 0.78); border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 12px; padding: 7px 12px; pointer-events: auto;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }
    .metric { display: flex; flex-direction: column; }
    .metric-kicker {
      font-size: 9px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: #94a3b8;
    }
    .metric-val {
      font-size: 19px; font-weight: 800; line-height: 1.05;
      font-variant-numeric: tabular-nums; color: #ffffff;
      transition: transform 0.15s ease, color 0.15s ease;
    }
    .metric-val.wanted-pulse { color: #facc15; animation: nxWantedPulse 0.7s infinite alternate; }
    @keyframes nxWantedPulse {
      from { transform: scale(1); text-shadow: 0 0 6px rgba(250, 204, 21, 0.45); }
      to { transform: scale(1.06); text-shadow: 0 0 14px rgba(239, 68, 68, 0.85); }
    }
    .hp-bar-wrap {
      position: relative; width: 108px; height: 8px; border-radius: 99px;
      background: rgba(255, 255, 255, 0.15); overflow: hidden; margin-top: 4px;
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
      width: 108px; height: 4px; border-radius: 99px;
      background: rgba(255, 255, 255, 0.12); overflow: hidden; margin-top: 3px;
    }
    .armor-bar-fill {
      width: 100%; height: 100%; background: linear-gradient(90deg, #38bdf8, #60a5fa);
      transition: width 0.18s ease;
    }
    .hud-actions { display: flex; gap: 6px; pointer-events: auto; align-items: center; }
    .icon-btn {
      width: 36px; height: 36px; border-radius: 10px; cursor: pointer; padding: 0;
      background: rgba(9, 13, 24, 0.82); border: 1px solid rgba(255, 255, 255, 0.18);
      color: #f8fafc; display: grid; place-items: center;
      transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
    }
    .icon-btn svg { width: 16px; height: 16px; display: block; pointer-events: none; }
    .icon-btn:hover { background: rgba(30, 41, 59, 0.96); transform: translateY(-1px); }
    .icon-btn[data-active="true"] { border-color: ${state.accentColor}; color: ${state.accentColor}; }
    .gta-minimap {
      position: fixed;
      top: calc(56px + env(safe-area-inset-top, 0px));
      right: calc(14px + env(safe-area-inset-right, 0px));
      left: auto; bottom: auto; width: 92px; height: 92px; z-index: 20;
      border-radius: 14px; border: 2px solid rgba(255, 255, 255, 0.34);
      background: rgba(15, 23, 42, 0.9); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
      display: none; pointer-events: none;
    }
    body[data-state="playing"].is-gta .gta-minimap,
    body[data-state="playing"].is-maze .gta-minimap { display: block; }
    .voxel-palette {
      position: fixed; bottom: calc(24px + env(safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); z-index: 23;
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
      position: fixed; bottom: calc(150px + env(safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); z-index: 23;
      max-width: calc(100vw - 32px); white-space: normal; text-align: center;
      padding: 6px 14px; border-radius: 99px; font-size: 11px; font-weight: 700;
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
      position: fixed; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%);
      width: calc(100vw - 32px); max-width: 680px; text-align: center;
      font-size: 11px; line-height: 1.45; color: rgba(226, 232, 240, 0.9);
      text-shadow: 0 2px 8px rgba(0,0,0,0.6); pointer-events: none;
    }
    .banner-flash {
      position: fixed; top: calc(74px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%);
      z-index: 21; font-size: 17px; font-weight: 900; letter-spacing: 0.08em;
      color: ${state.accentColor}; text-shadow: 0 4px 16px rgba(0,0,0,0.75);
      pointer-events: none; opacity: 0; transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .touch-controls {
      position: fixed; inset: 0; z-index: 22; pointer-events: none; display: none;
    }
    body[data-state="playing"] .touch-controls { display: block; }
    #thumbstick-zone {
      position: fixed;
      left: calc(16px + env(safe-area-inset-left, 0px));
      bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      width: 108px; height: 108px;
      border-radius: 50%; background: rgba(15, 23, 42, 0.5);
      border: 2px solid rgba(255, 255, 255, 0.28); pointer-events: auto;
    }
    #thumbstick-knob {
      position: absolute; left: 50%; top: 50%; width: 42px; height: 42px;
      margin-left: -21px; margin-top: -21px; border-radius: 50%;
      background: rgba(255, 255, 255, 0.92); box-shadow: 0 4px 12px rgba(0,0,0,0.45);
    }
    .action-pad {
      position: fixed;
      right: calc(16px + env(safe-area-inset-right, 0px));
      bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      width: 174px; height: 124px; pointer-events: none;
    }
    .action-button {
      position: absolute; right: 0; bottom: 0;
      width: 62px; height: 62px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.34);
      background: ${state.primaryColor}; color: #fff; font-weight: 800; font-size: 11px;
      letter-spacing: 0.04em; cursor: pointer; box-shadow: 0 8px 20px rgba(0,0,0,0.45);
      pointer-events: auto; display: grid; place-items: center;
    }
    .action-button.secondary {
      width: 48px; height: 48px; border-radius: 50%; font-size: 10px;
      background: rgba(15, 23, 42, 0.86); border: 1.5px solid rgba(255,255,255,0.28);
      color: #f8fafc; font-weight: 800; cursor: pointer; pointer-events: auto;
    }
    #secondary-btn { right: 70px; bottom: 4px; }
    #jump-btn { right: 4px; bottom: 70px; }
    #aim-btn { right: 62px; bottom: 60px; }
    #sprint-btn { right: 126px; bottom: 4px; }
    .action-button.active-toggle {
      background: ${state.accentColor}; color: #090d18; border-color: #ffffff;
    }
    @media (max-width: 560px) {
      .hud-top {
        top: calc(10px + env(safe-area-inset-top, 0px));
        left: calc(10px + env(safe-area-inset-left, 0px));
        right: calc(10px + env(safe-area-inset-right, 0px));
        gap: 10px;
        flex-wrap: nowrap;
      }
      .hud-cluster {
        flex: 0 1 auto;
        min-width: 0;
        gap: 4px 10px;
        padding: 6px 9px;
        border-radius: 10px;
        max-width: calc(100vw - 178px);
      }
      .hud-cluster .metric:last-child { flex-basis: 100%; }
      .metric-kicker { font-size: 8px; }
      .metric-val { font-size: 14px; }
      .hp-bar-wrap, .armor-bar-wrap { width: 100%; max-width: 148px; }
      .hud-actions { gap: 4px; flex-shrink: 0; }
      .icon-btn { width: 32px; height: 32px; border-radius: 8px; }
      .icon-btn svg { width: 15px; height: 15px; }
      .gta-minimap {
        top: calc(50px + env(safe-area-inset-top, 0px));
        right: calc(10px + env(safe-area-inset-right, 0px));
        width: 70px; height: 70px; border-radius: 10px;
      }
      .prompt-toast {
        bottom: calc(134px + env(safe-area-inset-bottom, 0px));
        left: 50%; transform: translateX(-50%);
        max-width: calc(100vw - 28px); text-align: center; font-size: 10.5px; padding: 5px 11px;
      }
      .banner-flash {
        top: calc(102px + env(safe-area-inset-top, 0px));
        font-size: 13px; max-width: calc(100vw - 168px); text-align: center;
      }
      #thumbstick-zone {
        left: calc(12px + env(safe-area-inset-left, 0px));
        bottom: calc(14px + env(safe-area-inset-bottom, 0px));
        width: 92px; height: 92px;
      }
      #thumbstick-knob { width: 36px; height: 36px; margin-left: -18px; margin-top: -18px; }
      .action-pad {
        right: calc(12px + env(safe-area-inset-right, 0px));
        bottom: calc(14px + env(safe-area-inset-bottom, 0px));
        width: 158px; height: 112px;
      }
      .action-button { width: 54px; height: 54px; font-size: 10px; }
      .action-button.secondary { width: 44px; height: 44px; font-size: 9px; }
      #secondary-btn { right: 62px; bottom: 2px; }
      #jump-btn { right: 2px; bottom: 62px; }
      #aim-btn { right: 54px; bottom: 54px; }
      #sprint-btn { right: 112px; bottom: 2px; }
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
      <button type="button" class="icon-btn" id="quality-button" title="Graphics Quality (Auto / Ultra / Smooth)" aria-label="Cycle graphics quality" style="width:auto;padding:0 9px;font-size:10px;font-weight:700;letter-spacing:0.04em;">AUTO</button>
      <button type="button" class="icon-btn" id="daynight-button" title="Toggle Day/Night [T]" aria-label="Toggle Day/Night">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      </button>
      <button type="button" class="icon-btn" id="mute-button" title="Toggle Sound [M]" aria-label="Toggle Sound">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
      </button>
      <button type="button" class="icon-btn" id="pause-button" title="Pause [P / Esc]" aria-label="Pause Game">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
      </button>
      <button type="button" class="icon-btn" id="restart-button" title="Restart [R]" aria-label="Restart Run">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
      </button>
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
import { createGlbSlotManager } from './glbLoader.js';

    const promptLower = String(CFG.rawPrompt || CFG.title || '').toLowerCase();
    const isGtaCity = CFG.subArchetype === 'open_world_gta';
    const isVoxel = CFG.subArchetype === 'voxel_sandbox';
    const isHorror = CFG.subArchetype === 'horror_survival';
    const isParkour = CFG.subArchetype === 'parkour';
    const isMaze = CFG.subArchetype === 'maze_puzzle';
    const isFlight = CFG.subArchetype === 'flight_sim' || CFG.subArchetype === 'space_shooter';
    const isTank = CFG.subArchetype === 'tank_war';
    const isCricket = CFG.subArchetype === 'cricket';
    const isBikeTheme = /\\b(bike|motorcycle|motorbike|superbike|ducati|harley|ktm|scooter)\\b/.test(promptLower) && !/\\b(car|lamborghini|ferrari)\\b/.test(promptLower);
    const isBoatTheme = /\\b(boat|ship|pirate|yacht|jetski|jet ?ski)\\b/.test(promptLower);
    const isHeroSuitTheme = /\\b(spider|superhero|iron\\s?man|batman|superman|acrobat|parkour)\\b/.test(promptLower) || isParkour;
    const isKnightTheme = CFG.category === 'fighting' || /\\b(knight|samurai|ninja|sword|warrior|gladiator|paladin)\\b/.test(promptLower);
    const isDragonEnemy = /\\b(dragon|wyvern|dinosaur|t-?rex|trex|raptor|dino)\\b/.test(promptLower);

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
        CFG.palette.isDark ? 0.44 : 0.24,
        0.58,
        0.78
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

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
    const glbSlots = createGlbSlotManager({
      isSoftwareGl,
      onSlotLoaded: (slot, meta) => {
        if (meta && meta.name) {
          const toast = document.getElementById('banner-flash');
          if (toast) {
            toast.textContent = '3D READY · ' + String(meta.name).slice(0, 24).toUpperCase();
            toast.style.opacity = '1';
            clearTimeout(window.__nxGlbToastTimer);
            window.__nxGlbToastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 1800);
          }
        }
      },
    });

    const {
      mapSeed,
      makeRng,
      seededRand,
      roadCenterX,
      groundHeightAt,
      skyDome,
      sunDisc,
      mountainMat,
      renderSkyTexture,
      buildContouredGround,
      buildDistrictLandmark,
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
    const worldRng = makeRng(31);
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
      CFG.category === 'racing' ? 'stone' : (CFG.worldBiome === 'city' || CFG.worldBiome === 'colosseum' || isMaze || isHorror) ? 'stone' : 'foliage',
      CFG.palette.groundA,
      CFG.palette.groundB,
      CFG.worldBiome === 'stadium' ? 1 : 22,
      CFG.worldBiome === 'stadium' ? 1 : 24,
      CFG.weather === 'rain' || CFG.palette.isDark
    );
    const facadePbr = makePbrTextureSet('concrete_facade', CFG.palette.isDark ? '#1e293b' : '#475569', '#94a3b8', 2, 3);
    const stonePbr = makePbrTextureSet('stone', CFG.worldBiome === 'desert' ? '#b45309' : '#64748b', '#475569', 3, 3);
    const barkPbr = makePbrTextureSet('bark', '#5c3a21', '#3b2313', 1, 2);
    const sidewalkPbr = makePbrTextureSet('sidewalk', '#64748b', '#475569', 3, 3);

    function createGroundTextures() {
      if (CFG.worldBiome !== 'stadium' && CFG.worldBiome !== 'cyber_grid' && CFG.worldBiome !== 'colosseum' && !isMaze && !isHorror) {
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

      if (CFG.worldBiome === 'stadium') {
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
      const repX = CFG.worldBiome === 'stadium' ? 1 : 22;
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
    const gtaLayoutStyle = mapSeed % 3;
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
      // Crisp zebra crosswalk strips at central avenues
      const zebraMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72, metalness: 0.06 });
      const stripeGeo = new THREE.PlaneGeometry(0.95, 2.8);
      [-18, 18].forEach((ix) => {
        [-18, 18].forEach((iz) => {
          for (let s = -2; s <= 2; s++) {
            const zStripe = new THREE.Mesh(stripeGeo, zebraMat);
            zStripe.rotation.x = -Math.PI / 2;
            zStripe.position.set(ix + s * 1.9, 0.032, iz - 6.6);
            scene.add(zStripe);
          }
        });
      });
      if (gtaLayoutStyle === 0) {
        const ringRoad = new THREE.Mesh(new THREE.RingGeometry(15, 25, 42), aveMat);
        ringRoad.rotation.x = -Math.PI / 2;
        ringRoad.position.set(0, 0.03, 0);
        scene.add(ringRoad);
      }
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
      roadTex.repeat.set(1, 32);

      // True S-Curve Winding 3D Highway Ribbon + Continuous TubeGeometry Guardrails + Checkered Gantries
      const roadSegs = 96;
      const zMin = -280, zMax = 200;
      const roadPos = [];
      const roadUvs = [];
      const roadIdx = [];
      const halfW = 12.2;
      const railL = [];
      const railR = [];
      for (let i = 0; i <= roadSegs; i++) {
        const t = i / roadSegs;
        const z = zMax - t * (zMax - zMin);
        const cx = roadCenterX(z);
        const cxNext = roadCenterX(z - 1.5);
        const ang = Math.atan2(cxNext - cx, -1.5);
        const nx = Math.cos(ang);
        const nz = -Math.sin(ang);
        roadPos.push(cx - nx * halfW, 0.04, z - nz * halfW);
        roadPos.push(cx + nx * halfW, 0.04, z + nz * halfW);
        roadUvs.push(0, t, 1, t);
        if (i % 2 === 0) {
          railL.push(new THREE.Vector3(cx - nx * (halfW + 0.55), 0.72, z - nz * (halfW + 0.55)));
          railR.push(new THREE.Vector3(cx + nx * (halfW + 0.55), 0.72, z + nz * (halfW + 0.55)));
        }
        if (i < roadSegs) {
          const b = i * 2;
          roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
      roadGeo.setIndex(roadIdx);
      roadGeo.computeVertexNormals();
      const roadMesh = new THREE.Mesh(
        roadGeo,
        new THREE.MeshStandardMaterial({
          map: roadTex,
          normalMap: asphaltPbr.normalMap,
          roughnessMap: asphaltPbr.roughnessMap,
          roughness: CFG.weather === 'rain' ? 0.18 : 0.62,
          metalness: CFG.weather === 'rain' ? 0.38 : 0.14,
        })
      );
      roadMesh.receiveShadow = !isSoftwareGl;
      scene.add(roadMesh);

      const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.25 });
      const lCurve = new THREE.CatmullRomCurve3(railL);
      const rCurve = new THREE.CatmullRomCurve3(railR);
      scene.add(
        new THREE.Mesh(new THREE.TubeGeometry(lCurve, 64, 0.16, 6, false), railMat),
        new THREE.Mesh(new THREE.TubeGeometry(rCurve, 64, 0.16, 6, false), railMat)
      );
      const gantryMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.78, roughness: 0.3 });
      const gantryGlow = new THREE.MeshBasicMaterial({ color: CFG.accentColor });
      [-220, -140, -56, 95].forEach((gz) => {
        const gGrp = new THREE.Group();
        const cx = roadCenterX(gz);
        const cxN = roadCenterX(gz - 2);
        gGrp.position.set(cx, 0, gz);
        gGrp.rotation.y = Math.atan2(-(cxN - cx), 2);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(halfW + 0.6, 0.34, 8, 28, Math.PI), gantryMat);
        arch.position.y = 1.2;
        const glowArch = new THREE.Mesh(new THREE.TorusGeometry(halfW + 0.35, 0.14, 6, 28, Math.PI), gantryGlow);
        glowArch.position.y = 1.2;
        gGrp.add(arch, glowArch);
        scene.add(gGrp);
      });
    }

    let waterOcean = null, waterPbr = null;
    const waterTimeUniform = { value: 0 };
    function applyWaterWaveShader(mat) {
      if (isSoftwareGl) return;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWaterTime = waterTimeUniform;
        shader.vertexShader = 'uniform float uWaterTime;\\nvarying float vWaveHeight;\\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\\nfloat w1 = sin(position.x * 0.22 + uWaterTime * 2.1) * cos(position.y * 0.19 - uWaterTime * 1.6);\\nfloat w2 = sin((position.x + position.y) * 0.45 - uWaterTime * 2.8) * 0.4;\\nfloat wh = (w1 + w2) * 0.22;\\ntransformed.z += wh;\\nvWaveHeight = wh;'
        );
        shader.fragmentShader = 'varying float vWaveHeight;\\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          'float crestFoam = smoothstep(0.16, 0.30, vWaveHeight);\\nfloat fresnelTerm = pow(1.0 - max(0.0, abs(vNormal.z)), 2.5);\\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.78, 0.94, 1.0), crestFoam * 0.38 + fresnelTerm * 0.22);\\n#include <dithering_fragment>'
        );
      };
    }

    if (CFG.worldBiome === 'coastal' || isBoatTheme || (isGtaCity && gtaLayoutStyle === 1)) {
      waterPbr = makePbrTextureSet('water', '#0284c7', '#38bdf8', 12, 12, true);
      const waterMat = new THREE.MeshPhysicalMaterial({
        map: waterPbr.map,
        normalMap: waterPbr.normalMap,
        roughnessMap: waterPbr.roughnessMap,
        color: '#0284c7',
        roughness: 0.12,
        metalness: 0.22,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.9,
      });
      applyWaterWaveShader(waterMat);
      waterOcean = new THREE.Mesh(
        isBoatTheme ? new THREE.PlaneGeometry(240, 240, 36, 36) : new THREE.RingGeometry(24, 150, 48, 8),
        waterMat
      );
      waterOcean.rotation.x = -Math.PI / 2;
      waterOcean.position.y = isGtaCity ? -0.18 : 0.05;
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
        new THREE.TorusGeometry(0.32, 0.13, 14, 24),
        new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.88, metalness: 0.08 })
      );
      tire.rotation.y = Math.PI / 2;
      const barrelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.2, metalness: 0.94 });
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.245, 0.245, 0.18, 16, 1, true),
        barrelMat
      );
      rim.rotation.z = Math.PI / 2;
      // 5-Spoke Sculpted Alloy Spokes
      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.045), barrelMat);
        spoke.rotation.y = Math.PI / 2;
        spoke.rotation.x = (s / 5) * Math.PI * 2;
        wg.add(spoke);
      }
      // Perforated Brake Rotor Disc + Sport Red Caliper
      const rotor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.35, metalness: 0.88 })
      );
      rotor.rotation.z = Math.PI / 2;
      const caliper = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.11, 0.09),
        new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.3, metalness: 0.65 })
      );
      caliper.position.set(0, 0.12, -0.11);
      const centerCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.22, 12),
        new THREE.MeshStandardMaterial({ color: CFG.accentColor, roughness: 0.28, metalness: 0.86 })
      );
      centerCap.rotation.z = Math.PI / 2;
      wg.add(tire, rim, rotor, caliper, centerCap);
      return wg;
    }

    function makeStreetCar(bodyColor, isCop = false, enableSirenLights = false) {
      const cg = new THREE.Group();
      const chassisGroup = new THREE.Group();
      cg.add(chassisGroup);
      const wheels = [];
      const frontSteerPivots = [];
      const side = new THREE.Shape();
      side.moveTo(-2.1, 0.22);
      side.lineTo(-2.06, 0.52);
      side.quadraticCurveTo(-1.45, 0.72, -0.74, 0.76);
      side.quadraticCurveTo(-0.22, 1.24, 0.42, 1.22);
      side.quadraticCurveTo(1.22, 1.15, 1.94, 0.82);
      side.lineTo(2.08, 0.44);
      side.lineTo(1.9, 0.22);
      side.closePath();
      const cGeo = new THREE.ExtrudeGeometry(side, { depth: 1.68, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.08, bevelSegments: 3 });
      cGeo.center();
      // Align -X (low front hood) strictly toward -Z forward direction
      cGeo.rotateY(-Math.PI / 2);
      const paintMat = new THREE.MeshPhysicalMaterial({ color: bodyColor, metalness: 0.74, roughness: 0.19, clearcoat: 1.0, clearcoatRoughness: 0.08 });
      const carbonMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.82, roughness: 0.34 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.94, roughness: 0.14 });
      const body = new THREE.Mesh(cGeo, paintMat);
      body.position.y = 0.66;
      body.castShadow = !isSoftwareGl;
      const splitterShape = new THREE.Shape();
      splitterShape.moveTo(-0.88, -0.18); splitterShape.lineTo(0.88, -0.18);
      splitterShape.quadraticCurveTo(0.82, 0.12, 0.62, 0.16);
      splitterShape.lineTo(-0.62, 0.16);
      splitterShape.quadraticCurveTo(-0.82, 0.12, -0.88, -0.18);
      const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 2 });
      splitterGeo.rotateX(Math.PI / 2);
      const frontSplitter = new THREE.Mesh(splitterGeo, carbonMat);
      frontSplitter.position.set(0, 0.27, -2.06);
      const grilleShape = new THREE.Shape();
      grilleShape.moveTo(-0.56, -0.09); grilleShape.lineTo(0.56, -0.09);
      grilleShape.lineTo(0.46, 0.09); grilleShape.lineTo(-0.46, 0.09);
      grilleShape.closePath();
      const grilleGeo = new THREE.ExtrudeGeometry(grilleShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
      const frontGrille = new THREE.Mesh(grilleGeo, carbonMat);
      frontGrille.position.set(0, 0.42, -2.14);
      const grilleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.96, 8), chromeMat);
      grilleBar.rotation.z = Math.PI / 2;
      grilleBar.position.set(0, 0.42, -2.14);
      chassisGroup.add(body, frontSplitter, frontGrille, grilleBar);

      const canopyGeo = new THREE.SphereGeometry(0.74, 20, 14);
      canopyGeo.scale(1.0, 0.54, 1.5);
      const canopy = new THREE.Mesh(
        canopyGeo,
        new THREE.MeshPhysicalMaterial({ color: '#0b1322', metalness: 0.2, roughness: 0.06, clearcoat: 1.0, transparent: true, opacity: 0.52 })
      );
      canopy.position.set(0, 1.0, 0.08);
      chassisGroup.add(canopy);

      // Sculpted wheel-arch fender flares, side mirrors & aero diffuser
      [[-0.9, -1.26], [0.9, -1.26], [-0.9, 1.26], [0.9, 1.26]].forEach(([fx, fz]) => {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 8, 16, Math.PI), carbonMat);
        arch.rotation.y = Math.PI / 2;
        arch.position.set(fx, 0.42, fz);
        chassisGroup.add(arch);
      });
      [-0.96, 0.96].forEach((mx) => {
        const mirror = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.1, 4, 8), paintMat);
        mirror.rotation.z = Math.PI / 2;
        mirror.position.set(mx, 0.88, -0.52);
        chassisGroup.add(mirror);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 2.2), carbonMat);
        skirt.position.set(mx * 0.95, 0.25, 0);
        chassisGroup.add(skirt);
      });
      // Rear Aero Diffuser Fins + Twin Glowing Exhaust Tips
      for (let df = -2; df <= 2; df++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.26), carbonMat);
        fin.position.set(df * 0.22, 0.24, 2.02);
        chassisGroup.add(fin);
      }
      [-0.42, 0.42].forEach((ex) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.3, 2.08);
        const exhaustCore = new THREE.Mesh(
          new THREE.CircleGeometry(0.048, 10),
          new THREE.MeshBasicMaterial({ color: '#fb923c' })
        );
        exhaustCore.position.set(ex, 0.3, 2.195);
        chassisGroup.add(pipe, exhaustCore);
      });
      // Twin Cabin Bucket Seats visible behind the clearcoat canopy
      [-0.32, 0.32].forEach((sx) => {
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.1), carbonMat);
        seatBack.position.set(sx, 0.88, 0.15);
        seatBack.rotation.x = -0.18;
        chassisGroup.add(seatBack);
      });
      const spoilerProfile = new THREE.Shape();
      spoilerProfile.moveTo(0, 0); spoilerProfile.lineTo(0.32, 0.03); spoilerProfile.lineTo(0.28, 0.09); spoilerProfile.lineTo(0, 0.05); spoilerProfile.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(spoilerProfile, { depth: 1.88, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
      wingGeo.center(); wingGeo.rotateY(Math.PI / 2);
      const wing = new THREE.Mesh(wingGeo, carbonMat);
      wing.position.set(0, 1.18, 1.85);
      chassisGroup.add(wing);

      const steeringWheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.025, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.6 })
      );
      steeringWheel.position.set(-0.32, 0.86, -0.45);
      steeringWheel.rotation.x = 0.45;
      chassisGroup.add(steeringWheel);

      // Sculpted Curved Driver Door
      const doorPivot = new THREE.Group();
      doorPivot.position.set(-0.9, 0.58, -0.56);
      const doorShape = new THREE.Shape();
      doorShape.moveTo(0, -0.18); doorShape.lineTo(1.02, -0.18); doorShape.quadraticCurveTo(1.06, 0.2, 0.94, 0.22); doorShape.lineTo(0.06, 0.22); doorShape.closePath();
      const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
      doorGeo.rotateY(-Math.PI / 2);
      const doorMesh = new THREE.Mesh(doorGeo, paintMat);
      doorPivot.add(doorMesh);
      chassisGroup.add(doorPivot);

      const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
      [-0.62, 0.62].forEach((lx) => {
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.065, 0.115, 16), headMat);
        halo.position.set(lx, 0.56, -2.11);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), headMat);
        bulb.position.set(lx, 0.56, -2.09);
        chassisGroup.add(halo, bulb);
      });
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 1.42, 4, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      tail.rotation.z = Math.PI / 2;
      tail.position.set(0, 0.68, 2.08);
      chassisGroup.add(tail);

      if (!isSoftwareGl) {
        const headPoolMat = new THREE.MeshBasicMaterial({ color: '#fef9c3', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false });
        const headPool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5.2), headPoolMat);
        headPool.rotation.x = -Math.PI / 2;
        headPool.position.set(0, 0.04, -4.8);
        const tailPoolMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
        const tailPool = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.2), tailPoolMat);
        tailPool.rotation.x = -Math.PI / 2;
        tailPool.position.set(0, 0.04, 3.2);
        chassisGroup.add(headPool, tailPool);
      }

      let sirenA = null, sirenB = null, sirenLight = null;
      if (isCop) {
        const doorStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.95, 0.34, 12), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }));
        doorStripe.scale.set(1.02, 1, 0.72);
        doorStripe.position.set(0, 0.62, 0.05);
        sirenA = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 6, 10), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        sirenA.rotation.z = Math.PI / 2;
        sirenA.position.set(-0.26, 1.38, 0.08);
        sirenA.userData.keepOnGlbSwap = true;
        sirenB = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 6, 10), new THREE.MeshBasicMaterial({ color: '#3b82f6' }));
        sirenB.rotation.z = Math.PI / 2;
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
      const armorMat = new THREE.MeshPhysicalMaterial({ color: hullColor, metalness: 0.68, roughness: 0.38, clearcoat: 0.25 });
      const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.78, roughness: 0.48 });

      // Sculpted Sloped Glacis Armor Hull (ExtrudeGeometry)
      const hullProf = new THREE.Shape();
      hullProf.moveTo(-1.72, 0); hullProf.lineTo(1.66, 0); hullProf.lineTo(1.82, 0.36); hullProf.lineTo(1.32, 0.66);
      hullProf.lineTo(-1.35, 0.66); hullProf.lineTo(-1.82, 0.42); hullProf.closePath();
      const hullGeo = new THREE.ExtrudeGeometry(hullProf, { depth: 1.88, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
      hullGeo.center(); hullGeo.rotateY(-Math.PI / 2);
      const hull = new THREE.Mesh(hullGeo, armorMat);
      hull.position.set(0, 0.68, 0);
      hull.castShadow = !isSoftwareGl;
      tg.add(hull);

      // Twin Armored Tread Assemblies with 5 Multi-Bogie Road Wheels per Side
      [-1.08, 1.08].forEach((tx) => {
        const beltShape = new THREE.Shape();
        beltShape.moveTo(-1.62, -0.32); beltShape.lineTo(1.62, -0.32);
        beltShape.quadraticCurveTo(1.94, 0, 1.62, 0.32); beltShape.lineTo(-1.62, 0.32);
        beltShape.quadraticCurveTo(-1.94, 0, -1.62, -0.32);
        const beltGeo = new THREE.ExtrudeGeometry(beltShape, { depth: 0.48, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04 });
        beltGeo.center(); beltGeo.rotateY(Math.PI / 2);
        const track = new THREE.Mesh(beltGeo, darkMat);
        track.position.set(tx, 0.36, 0);
        track.castShadow = !isSoftwareGl;
        tg.add(track);
        for (let r = -2; r <= 2; r++) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.52, 12), armorMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(tx, 0.32, r * 0.72);
          tg.add(wheel);
        }
      });

      const turret = new THREE.Group();
      turret.position.set(0, 1.24, -0.05);
      const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.94, 0.52, 12), armorMat);
      const hatch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), darkMat);
      hatch.position.set(0.2, 0.24, 0.12);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 2.38, 12), darkMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, -1.38);
      const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 12), armorMat);
      bore.rotation.x = Math.PI / 2;
      bore.position.set(0, 0.04, -1.15);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12), new THREE.MeshBasicMaterial({ color: CFG.accentColor }));
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, -2.56);
      turret.add(cupola, hatch, barrel, bore, muzzle);
      tg.add(turret);
      return { group: tg, turret };
    }

    // Build Sculpted Composite / Articulated 3D Hero Assembly
    const heroParts = {
      leftArm: null, rightArm: null, leftLeg: null, rightLeg: null,
      wheels: [], frontSteerPivots: [], chassisGroup: null, headlightCones: [],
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
      return disc;
    }

    function addHeadlightCones(parentGroup, yOff = 0.56, zFront = -2.14) {
      const beamMat = new THREE.MeshBasicMaterial({
        color: '#fef3c7', transparent: true, opacity: CFG.palette.isDark ? 0.22 : 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      [-0.62, 0.62].forEach((lx) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 7.2, 16, 1, true), beamMat);
        cone.rotation.x = Math.PI / 2;
        cone.position.set(lx, yOff - 0.14, zFront - 3.6);
        cone.userData.keepOnGlbSwap = true;
        parentGroup.add(cone);
        heroParts.headlightCones.push(cone);
      });
    }

    function buildHeroModel() {
      const g = new THREE.Group();
      const shadowDisc = makeContactShadowDisc(CFG.category === 'racing' || isTank ? 2.1 : 1.05);
      shadowDisc.userData.keepOnGlbSwap = true;
      g.add(shadowDisc);
      g.userData.shadowDisc = shadowDisc;

      if (isTank) {
        const tank = makeBattleTank(CFG.primaryColor || '#15803d');
        g.add(tank.group);
        heroParts.turret = tank.turret;
        heroParts.chassisGroup = tank.group;
      } else if (isBoatTheme) {
        const hullMat = new THREE.MeshPhysicalMaterial({ color: CFG.primaryColor || '#92400e', roughness: 0.32, metalness: 0.24, clearcoat: 0.72 });
        const woodMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.68 });
        const trimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.42, side: THREE.DoubleSide });
        const chassis = new THREE.Group();
        const hullShape = new THREE.Shape();
        hullShape.moveTo(0, -2.4);
        hullShape.quadraticCurveTo(1.05, -1.0, 0.96, 0.6);
        hullShape.quadraticCurveTo(0.84, 1.85, 0.62, 2.2);
        hullShape.lineTo(-0.62, 2.2);
        hullShape.quadraticCurveTo(-0.84, 1.85, -0.96, 0.6);
        hullShape.quadraticCurveTo(-1.05, -1.0, 0, -2.4);
        const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.12, bevelSegments: 3 });
        hullGeo.rotateX(Math.PI / 2);
        const hull = new THREE.Mesh(hullGeo, hullMat);
        hull.position.y = 0.78;
        hull.castShadow = !isSoftwareGl;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 3.4, 10), woodMat);
        mast.position.set(0, 2.28, -0.2);
        const mainSail = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.2, 12, 1, true, -0.7, 1.4), trimMat);
        mainSail.rotation.y = Math.PI;
        mainSail.position.set(0, 2.52, -0.25);
        chassis.add(hull, mast, mainSail);
        g.add(chassis);
        heroParts.chassisGroup = chassis;
      } else if (isBikeTheme) {
        const paintMat = new THREE.MeshPhysicalMaterial({ color: CFG.primaryColor || '#dc2626', metalness: 0.76, roughness: 0.16, clearcoat: 1.0 });
        const darkMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.82, roughness: 0.32 });
        const fPivot = new THREE.Group(); fPivot.position.set(0, 0.4, -1.15);
        const fWheel = makeWheel(); fWheel.scale.set(0.68, 0.92, 0.92); fPivot.add(fWheel);
        const rWheel = makeWheel(); rWheel.scale.set(0.78, 0.92, 0.92); rWheel.position.set(0, 0.4, 1.05);
        heroParts.wheels.push(fWheel, rWheel);
        heroParts.frontSteerPivots.push(fPivot);
        const chassis = new THREE.Group();
        const frameCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.45, 0.95),
          new THREE.Vector3(0, 0.92, 0.1),
          new THREE.Vector3(0, 1.02, -0.75),
        ]);
        const frameTube = new THREE.Mesh(new THREE.TubeGeometry(frameCurve, 12, 0.1, 8, false), darkMat);
        const tankGeo = new THREE.LatheGeometry([
          new THREE.Vector2(0.01, -0.65),
          new THREE.Vector2(0.24, -0.22),
          new THREE.Vector2(0.28, 0.25),
          new THREE.Vector2(0.14, 0.68),
        ], 14);
        tankGeo.rotateX(Math.PI / 2);
        const fairing = new THREE.Mesh(tankGeo, paintMat);
        fairing.position.set(0, 0.98, -0.35);
        [-0.08, 0.08].forEach((fx) => {
          const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 1.08, 8), darkMat);
          fork.position.set(fx, 0.85, -0.96); fork.rotation.x = 0.38;
          chassis.add(fork);
        });
        const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.72, 10), new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.15 }));
        exhaust.rotation.x = Math.PI / 2 - 0.18;
        exhaust.position.set(0.18, 0.46, 0.72);
        const riderBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.62, 6, 10), paintMat);
        riderBody.position.set(0, 1.38, 0.18); riderBody.rotation.x = -0.52;
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), new THREE.MeshPhysicalMaterial({ color: '#f8fafc', clearcoat: 1 }));
        helmet.position.set(0, 1.78, -0.15);
        chassis.add(frameTube, fairing, exhaust, riderBody, helmet);
        addHeadlightCones(chassis, 0.92, -1.05);
        g.add(fPivot, rWheel, chassis);
        heroParts.chassisGroup = chassis;
      } else if (CFG.category === 'racing' || CFG.subArchetype === 'supercar' || CFG.subArchetype === 'open_world_drive') {
        const supercar = makeStreetCar(CFG.primaryColor || '#2563eb', false, false);
        addHeadlightCones(supercar.chassisGroup, 0.56, -2.14);
        g.add(supercar.group);
        heroParts.chassisGroup = supercar.chassisGroup;
        heroParts.wheels.push(...supercar.wheels);
        heroParts.frontSteerPivots.push(...supercar.frontSteerPivots);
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
    const heroIsVehicle = CFG.category === 'racing' || CFG.subArchetype === 'supercar' || CFG.subArchetype === 'open_world_drive' || isTank || isBikeTheme || isBoatTheme || isFlight;
    glbSlots.registerTarget('hero', {
      rootGroup: hero,
      isVehicle: heroIsVehicle,
      targetLength: isFlight ? 4.8 : isTank ? 4.2 : isBikeTheme ? 2.35 : heroIsVehicle ? 4.45 : 1.5,
      targetHeight: isFlight ? 1.85 : isTank ? 2.0 : isBikeTheme ? 1.35 : heroIsVehicle ? 1.52 : 2.05,
      targetWidth: isFlight ? 4.6 : heroIsVehicle ? 2.15 : 1.5,
      onSwap: ({ wheels }) => {
        heroParts.wheels = Array.isArray(wheels) ? wheels : [];
        heroParts.rig = null;
        heroParts.anim = null;
        heroParts.chassisGroup = null;
      },
    });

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
      const gunMetal = new THREE.MeshPhysicalMaterial({ color: '#1e293b', metalness: 0.88, roughness: 0.24, clearcoat: 0.65 });
      const gunTrim = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.85, roughness: 0.28 });
      const recvShape = new THREE.Shape();
      recvShape.moveTo(-0.24, -0.05); recvShape.lineTo(0.28, -0.04);
      recvShape.lineTo(0.32, 0.03); recvShape.lineTo(0.12, 0.06);
      recvShape.lineTo(-0.18, 0.06); recvShape.lineTo(-0.26, 0.01); recvShape.closePath();
      const recvGeo = new THREE.ExtrudeGeometry(recvShape, { depth: 0.068, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 2 });
      recvGeo.center();
      recvGeo.rotateY(Math.PI / 2);
      const body = new THREE.Mesh(recvGeo, gunMetal);
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.34, 12), gunTrim);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(0, 0.015, -0.32);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.026, 0.52, 12),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.94, roughness: 0.16 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.015, -0.39);
      const opticFrame = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 16, Math.PI * 1.4), gunMetal);
      opticFrame.rotation.z = -Math.PI * 0.2;
      opticFrame.position.set(0, 0.088, -0.04);
      const energyCore = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.014, 0.24, 4, 8),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      energyCore.rotation.x = Math.PI / 2;
      energyCore.position.set(0, 0.045, -0.14);
      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.009, 8, 16),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      muzzleRing.position.set(0, 0.015, -0.64);
      fpsBlaster.add(body, shroud, barrel, opticFrame, energyCore, muzzleRing);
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
      // Carve seeded solvable 9x9 grid labyrinth / haunted manor halls around (0,0)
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
        const [dx, dz] = dirs[Math.floor(worldRng() * dirs.length)];
        const nx = cx + dx, nz = cz + dz;
        if (dx === 1) vWalls[cz][cx + 1] = false;
        if (dx === -1) vWalls[cz][cx] = false;
        if (dz === 1) hWalls[cz + 1][cx] = false;
        if (dz === -1) hWalls[cz][cx] = false;
        visited[nz][nx] = true;
        stack.push([nx, nz]);
      }
      vWalls[4][4] = false; hWalls[4][4] = false; vWalls[2][5] = false; hWalls[6][3] = false;

      const wallMat = new THREE.MeshStandardMaterial({
        map: stonePbr.map, normalMap: stonePbr.normalMap, roughnessMap: stonePbr.roughnessMap,
        color: isHorror ? '#44332a' : '#64748b', roughness: 0.86, metalness: 0.1
      });
      const trimWallMat = new THREE.MeshStandardMaterial({ color: isHorror ? '#1c1917' : CFG.accentColor, roughness: 0.55, metalness: 0.3 });
      const wallH = isHorror ? 4.0 : 3.4;
      const halfSpan = (gridN * cellSz) / 2;
      let segIdx = 0;

      function addWallSeg(wx, wz, sx, sz) {
        segIdx++;
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, wallH, sz), wallMat);
        m.position.set(wx, wallH / 2, wz);
        m.castShadow = !isSoftwareGl;
        m.receiveShadow = !isSoftwareGl;
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.18, 0.34, sz + 0.18), trimWallMat);
        plinth.position.set(wx, 0.17, wz);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.18, 0.22, sz + 0.18), trimWallMat);
        cap.position.set(wx, wallH + 0.08, wz);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, wallH + 0.28, 10), trimWallMat);
        pillar.position.set(wx + sx * 0.44, wallH / 2, wz + sz * 0.44);
        const pillarCap = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.44, 0.22, 10), trimWallMat);
        pillarCap.position.set(wx + sx * 0.44, wallH + 0.12, wz + sz * 0.44);
        scene.add(m, plinth, cap, pillar, pillarCap);
        if (segIdx % 7 === 0) {
          const sconce = new THREE.Group();
          sconce.position.set(wx, wallH * 0.62, wz + (sz > sx ? 0 : 0.42));
          const torchBowl = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), trimWallMat);
          torchBowl.rotation.x = Math.PI;
          const flame = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.16, 0),
            new THREE.MeshBasicMaterial({ color: isHorror ? '#fb923c' : CFG.accentColor })
          );
          flame.position.y = 0.24;
          sconce.add(torchBowl, flame);
          if (!isSoftwareGl && segIdx % 14 === 0) {
            const pLight = new THREE.PointLight(isHorror ? '#f97316' : CFG.accentColor, 2.2, 11);
            pLight.position.y = 0.3;
            sconce.add(pLight);
          }
          scene.add(sconce);
        }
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

      const exX = -halfSpan + (gridN - 0.5) * cellSz;
      const exZ = -halfSpan + 0.5 * cellSz;
      exitPortal = new THREE.Group();
      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.2, 12, 28),
        new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#10b981', emissiveIntensity: 1.1, metalness: 0.5 })
      );
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.1, 10, 22),
        new THREE.MeshBasicMaterial({ color: '#a7f3d0' })
      );
      const portalCore = new THREE.Mesh(
        new THREE.CircleGeometry(1.02, 24),
        new THREE.MeshBasicMaterial({ color: '#059669', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      exitPortal.add(outerRing, innerRing, portalCore);
      exitPortal.position.set(exX, 1.85, exZ);
      scene.add(exitPortal);
    } else if (isParkour) {
      // Sculpted Chamfered Hexagonal Sky-Islands + Thruster Cones + Landmark Skyline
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
        const rad = Math.max(c.w, c.d) * 0.56;
        const hex = new THREE.Mesh(
          new THREE.CylinderGeometry(rad, rad * 0.84, 0.92, 6),
          new THREE.MeshPhysicalMaterial({ color: c.goal ? '#facc15' : platCols[idx % platCols.length], roughness: 0.3, metalness: 0.35, clearcoat: 0.65 })
        );
        hex.position.set(c.x, c.y - 0.46, c.z);
        hex.receiveShadow = !isSoftwareGl;
        hex.castShadow = !isSoftwareGl;
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(rad * 0.94, 0.085, 6, 6),
          new THREE.MeshBasicMaterial({ color: c.goal ? '#fef08a' : CFG.accentColor })
        );
        rim.rotation.x = Math.PI / 2;
        rim.rotation.z = Math.PI / 6;
        rim.position.set(c.x, c.y - 0.04, c.z);
        const thruster = new THREE.Mesh(
          new THREE.ConeGeometry(rad * 0.46, 1.35, 6),
          new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.82, roughness: 0.3 })
        );
        thruster.rotation.x = Math.PI;
        thruster.position.set(c.x, c.y - 1.5, c.z);
        scene.add(hex, rim, thruster);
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
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const bx = side * (18 + (i % 4) * 6);
        const bz = -i * 5.2;
        const bh = 14 + worldRng() * 14;
        const lm = buildDistrictLandmark({
          bx, bz, width: 6.2, height: bh, depth: 6.2, style: i % 4,
          wallMat: bldgMat, podiumMat: stoneMat, trimMat: stoneMat, beaconColor: platCols[i % platCols.length], isSoftwareGl
        });
        lm.group.position.y = -8;
        scene.add(lm.group);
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
          if (gtaLayoutStyle === 1 && bx >= 68) continue;
          bIdx++;
          const plaza = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 14.8, 0.24, 16), curbMat);
          plaza.position.set(bx, 0.12, bz);
          plaza.receiveShadow = !isSoftwareGl;
          scene.add(plaza);

          const h = 11 + worldRng() * 20;
          const w = 11.2 + worldRng() * 3.8;
          const tint = ['#38bdf8', '#f472b6', '#fbbf24', '#a78bfa', '#34d399'][Math.floor(worldRng() * 5)];
          const lmStyle = (bIdx + gtaLayoutStyle) % 4;
          const builtTower = buildDistrictLandmark({
            bx, bz, width: w, height: h, depth: w, style: lmStyle,
            wallMat: bldgMat, podiumMat: curbMat, trimMat: stoneMat, beaconColor: tint, isSoftwareGl
          });
          scene.add(builtTower.group);
          cityColliders.push({ minX: bx - w / 2 - 1.1, maxX: bx + w / 2 + 1.1, minZ: bz - w / 2 - 1.1, maxZ: bz + w / 2 + 1.1 });

          if (bIdx % 2 === 0) {
            const fanHub = new THREE.Group();
            fanHub.position.set(bx, builtTower.topY + 0.35, bz);
            const airfoil = new THREE.Shape();
            airfoil.moveTo(-1.7, -0.14); airfoil.quadraticCurveTo(0, 0.24, 1.7, -0.1); airfoil.lineTo(1.7, 0.1); airfoil.quadraticCurveTo(0, -0.22, -1.7, 0.14); airfoil.closePath();
            const rotorGeo = new THREE.ExtrudeGeometry(airfoil, { depth: 0.08, bevelEnabled: false });
            rotorGeo.center(); rotorGeo.rotateX(Math.PI / 2);
            const b1 = new THREE.Mesh(rotorGeo, stoneMat);
            const b2 = b1.clone(); b2.rotation.y = Math.PI / 2;
            const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.36, 12), lampPostMat);
            fanHub.add(b1, b2, hubCap);
            scene.add(fanHub);
            spinProps.push({ mesh: fanHub, speed: 2.2 + (bIdx % 3) * 0.6 });
          }

          const px = bx + 9.4, pz = bz + 9.4;
          const treeGrp = buildSculptedTree({
            x: px, z: pz, scale: 0.9 + worldRng() * 0.24,
            variant: (isDesiStyle || gtaLayoutStyle === 1) ? 'palm' : 'oak',
            barkMat, leafMat, isSoftwareGl
          });
          scene.add(treeGrp);
          swayFoliage.push({ mesh: treeGrp, phase: bIdx * 0.7 });

          if (bIdx % 2 === 1) {
            scene.add(buildStreetLamp({ x: bx - 10.6, z: bz - 9.5, yaw: 0, postMat: lampPostMat, bulbMat: lampBulbMat }));
          }
        }
      }

      if (gtaLayoutStyle === 0) {
        // Style 0: Grand Roundabout Animated Fountain & Obelisk Monument
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.4, 0.65, 28), stoneMat);
        basin.position.set(0, 0.32, 0);
        const fountainWaterMat = new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.86 });
        applyWaterWaveShader(fountainWaterMat);
        const fPool = new THREE.Mesh(new THREE.CircleGeometry(6.3, 28), fountainWaterMat);
        fPool.rotation.x = -Math.PI / 2; fPool.position.set(0, 0.68, 0);
        const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.45, 7.5, 4), stoneMat);
        obelisk.position.set(0, 4.1, 0);
        const apexRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 8, 22), new THREE.MeshBasicMaterial({ color: CFG.accentColor }));
        apexRing.position.set(0, 8.2, 0);
        scene.add(basin, fPool, obelisk, apexRing);
        spinProps.push({ mesh: apexRing, speed: 1.5 });
        cityColliders.push({ minX: -6.8, maxX: 6.8, minZ: -6.8, maxZ: 6.8 });
      } else if (gtaLayoutStyle === 1) {
        // Style 1: Waterfront Coastal Boardwalk Pier & Glowing Lighthouse
        const woodDeckMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.76 });
        for (let pz = -72; pz <= 72; pz += 12) {
          const pierDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.45, 8), woodDeckMat);
          pierDeck.scale.set(1.2, 1, 1.4);
          pierDeck.position.set(74, 0.36, pz);
          scene.add(pierDeck);
          [-5, 5].forEach((ox) => {
            const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 2.2, 8), barkMat);
            piling.position.set(74 + ox, -0.5, pz);
            scene.add(piling);
          });
        }
        const lhBody = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.5, 16, 16), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }));
        lhBody.position.set(82, 8, 0);
        const lhBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 12), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
        lhBeacon.position.set(82, 16.8, 0);
        scene.add(lhBody, lhBeacon);
      } else {
        // Style 2: Elevated Curved Neon Monorail Skybridge Viaduct
        [-36, 36].forEach((vz) => {
          const railPts = [
            new THREE.Vector3(-82, 7.6, vz - 6),
            new THREE.Vector3(-28, 8.8, vz + 4),
            new THREE.Vector3(28, 8.8, vz - 4),
            new THREE.Vector3(82, 7.6, vz + 6),
          ];
          const railCurve = new THREE.CatmullRomCurve3(railPts);
          const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 44, 0.75, 10, false), curbMat);
          const glowRail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 44, 0.18, 6, false), new THREE.MeshBasicMaterial({ color: CFG.accentColor }));
          glowRail.position.y = 0.65;
          scene.add(railMesh, glowRail);
          [-54, 0, 54].forEach((px) => {
            const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.1, 8.5, 12), stoneMat);
            pier.position.set(px, 4.25, vz);
            scene.add(pier);
          });
        });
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

      const centerPlaza = new THREE.Mesh(new THREE.CircleGeometry(14.5, 36), curbMat);
      centerPlaza.rotation.x = -Math.PI / 2;
      centerPlaza.position.set(0, 0.015, 0);
      centerPlaza.receiveShadow = !isSoftwareGl;
      scene.add(centerPlaza);

      // Sculpted Cylindrical Archway Sliding Garage Gate
      const gateFrameMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.38 });
      const gateColL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.2, 12), gateFrameMat);
      gateColL.position.set(-3.1, 2.1, -25.2);
      const gateColR = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.2, 12), gateFrameMat);
      gateColR.position.set(3.1, 2.1, -25.2);
      const gateArch = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.36, 8, 22, Math.PI), gateFrameMat);
      gateArch.position.set(0, 3.4, -25.2);
      const gateNeon = new THREE.Mesh(
        new THREE.TorusGeometry(2.92, 0.09, 6, 22, Math.PI),
        new THREE.MeshBasicMaterial({ color: CFG.accentColor })
      );
      gateNeon.position.set(0, 3.4, -24.84);

      const gateDoor = new THREE.Group();
      gateDoor.position.set(0, 1.85, -25.2);
      const shutterPanel = new THREE.Mesh(
        new THREE.CylinderGeometry(2.75, 2.75, 3.5, 16, 1, false, -0.5, 1.0),
        new THREE.MeshStandardMaterial({
          map: facadePbr.map, normalMap: facadePbr.normalMap, roughnessMap: facadePbr.roughnessMap,
          color: '#1e293b', metalness: 0.72, roughness: 0.34
        })
      );
      shutterPanel.scale.set(1.0, 1.0, 0.12);
      gateDoor.add(shutterPanel);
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
        const carObj = {
          name: sp.name, mesh: built.group, chassisGroup: built.chassisGroup,
          wheels: built.wheels, frontSteerPivots: built.frontSteerPivots,
          steeringWheel: built.steeringWheel, doorPivot: built.doorPivot,
          speed: 0, yaw: sp.yaw, initX: sp.x, initZ: sp.z, initYaw: sp.yaw,
          steerAngle: 0, pitchAngle: 0, rollAngle: 0, doorOpen: 0, doorTimer: 0,
          isGlbReplaced: false
        };
        parkedCars.push(carObj);
        glbSlots.registerTarget('vehicle', {
          rootGroup: built.group,
          isVehicle: true,
          targetLength: 4.45,
          targetHeight: 1.52,
          targetWidth: 2.1,
          onSwap: ({ wheels, meta }) => {
            carObj.isGlbReplaced = true;
            carObj.wheels = Array.isArray(wheels) ? wheels : [];
            carObj.frontSteerPivots = [];
            carObj.steeringWheel = null;
            carObj.doorPivot = null;
            carObj.chassisGroup = null;
            if (meta && meta.name) carObj.name = String(meta.name).slice(0, 24);
          },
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
        const trafficObj = {
          mesh: tc.group, wheels: tc.wheels, chassisGroup: tc.chassisGroup,
          ave, dir, speed: 10 + (i % 2) * 3
        };
        ambientTraffic.push(trafficObj);
        glbSlots.registerTarget('vehicle', {
          rootGroup: tc.group,
          isVehicle: true,
          targetLength: 4.35,
          targetHeight: 1.5,
          targetWidth: 2.05,
          onSwap: ({ wheels }) => {
            trafficObj.wheels = Array.isArray(wheels) ? wheels : [];
          },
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
      for (let tier = 0; tier < 3; tier++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(32 + tier * 3.2, 1.15, 6, 36),
          new THREE.MeshStandardMaterial({ color: tier % 2 === 0 ? '#334155' : CFG.primaryColor, roughness: 0.65 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 1.4 + tier * 2.1, 0);
        scene.add(ring);
      }
    } else {
      const podiumMat = new THREE.MeshStandardMaterial({
        map: sidewalkPbr.map, normalMap: sidewalkPbr.normalMap, roughnessMap: sidewalkPbr.roughnessMap,
        color: '#94a3b8', roughness: 0.86, envMapIntensity: 0.25
      });
      if (CFG.category === 'racing') {
        // 240-Periodic Curved Highway Scenery along roadCenterX(z) across both wrap slices
        for (let s = 0; s < 22; s++) {
          const zBase = -120 + (s / 22) * 240;
          const side = s % 2 === 0 ? 1 : -1;
          const lat = 17.5 + (s % 4) * 5.2;
          [-240, 0].forEach((zOff) => {
            const zPos = zBase + zOff;
            const px = roadCenterX(zPos) + side * lat;
            if (CFG.worldBiome === 'city' || CFG.worldBiome === 'cyber_grid') {
              const lm = buildDistrictLandmark({
                bx: px, bz: zPos, width: 6.4, height: 14 + (s % 4) * 5, depth: 6.4, style: s % 4,
                wallMat: bldgMat, podiumMat, trimMat: stoneMat, beaconColor: CFG.accentColor, isSoftwareGl
              });
              scene.add(lm.group);
            } else if (CFG.worldBiome === 'desert') {
              const mesa = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 4.4, 5.5 + (s % 3) * 2.4, 9), stoneMat);
              mesa.position.set(px, groundHeightAt(px, zPos) + 2.6, zPos);
              scene.add(mesa);
              if (s % 5 === 0 && zOff === 0) {
                const arch = new THREE.Mesh(new THREE.TorusGeometry(15.5, 1.5, 8, 22, Math.PI), stoneMat);
                arch.position.set(roadCenterX(zPos), 0, zPos);
                scene.add(arch);
              }
            } else {
              const treeGrp = buildSculptedTree({
                x: px, z: zPos, scale: 0.95 + (s % 3) * 0.22, variant: CFG.worldBiome === 'coastal' ? 'palm' : (s % 2 === 0 ? 'pine' : 'oak'),
                barkMat, leafMat, isSoftwareGl
              });
              scene.add(treeGrp);
              swayFoliage.push({ mesh: treeGrp, phase: s * 0.6 });
            }
          });
        }
      } else if (CFG.worldBiome === 'colosseum' || isKnightTheme) {
        // Circular Fluted-Column Amphitheater + Overhead Arches + Fire Braziers
        const colR = 26;
        const arenaWallMat = new THREE.MeshStandardMaterial({
          map: stonePbr.map, normalMap: stonePbr.normalMap, roughnessMap: stonePbr.roughnessMap,
          color: '#d6c3a5', roughness: 0.78
        });
        const tierRing = new THREE.Mesh(new THREE.TorusGeometry(colR + 2.8, 2.6, 8, 36), arenaWallMat);
        tierRing.rotation.x = Math.PI / 2; tierRing.position.y = 1.4;
        const outerWall = new THREE.Mesh(
          new THREE.CylinderGeometry(colR + 5.2, colR + 5.6, 5.2, 36, 1, true),
          new THREE.MeshStandardMaterial({ map: stonePbr.map, normalMap: stonePbr.normalMap, color: '#bfa684', roughness: 0.85, side: THREE.DoubleSide })
        );
        outerWall.position.y = 2.6;
        scene.add(tierRing, outerWall);
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2;
          const nextAng = ((i + 1) / 16) * Math.PI * 2;
          const cx = Math.cos(ang) * colR, cz = Math.sin(ang) * colR;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, 7.6, 12), arenaWallMat);
          col.position.set(cx, 3.8, cz);
          col.castShadow = !isSoftwareGl;
          scene.add(col);
          cityColliders.push({ minX: cx - 0.9, maxX: cx + 0.9, minZ: cz - 0.9, maxZ: cz + 0.9 });
          if (i % 2 === 0) {
            const mx = Math.cos((ang + nextAng) * 0.5) * colR;
            const mz = Math.sin((ang + nextAng) * 0.5) * colR;
            const arch = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.55, 8, 16, Math.PI), arenaWallMat);
            arch.position.set(mx, 7.4, mz);
            arch.rotation.y = -(ang + nextAng) * 0.5 + Math.PI / 2;
            scene.add(arch);
          }
          if (i % 3 === 0) {
            const bx = Math.cos(ang) * (colR - 4), bz = Math.sin(ang) * (colR - 4);
            const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.35, 1.2, 10), stoneMat);
            bowl.position.set(bx, 0.6, bz);
            const fire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 8), new THREE.MeshBasicMaterial({ color: '#fb923c' }));
            fire.position.set(bx, 1.45, bz);
            scene.add(bowl, fire);
          }
        }
      } else if (CFG.worldBiome === 'space' || CFG.worldBiome === 'cyber_grid') {
        // Orbital Ring Station + Glowing Crystal Spires + Warp Gate Archway
        const ringMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.85, roughness: 0.25 });
        const orbitalHalo = new THREE.Mesh(new THREE.TorusGeometry(34, 1.4, 10, 48), ringMat);
        orbitalHalo.rotation.x = Math.PI * 0.42;
        orbitalHalo.rotation.z = 0.24;
        orbitalHalo.position.set(0, 14, -22);
        const crystalMat = new THREE.MeshPhysicalMaterial({
          color: CFG.accentColor, emissive: CFG.accentColor, emissiveIntensity: 0.75,
          roughness: 0.14, metalness: 0.25, clearcoat: 1.0
        });
        scene.add(orbitalHalo);
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + worldRng() * 0.2;
          const r = 16 + worldRng() * 20;
          const px = Math.cos(ang) * r, pz = Math.sin(ang) * r;
          const h = 3.2 + worldRng() * 6.5;
          const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1 + worldRng() * 0.9, h, 6), crystalMat);
          spire.position.set(px, groundHeightAt(px, pz) + h * 0.45, pz);
          spire.rotation.set((worldRng() - 0.5) * 0.3, worldRng() * Math.PI, (worldRng() - 0.5) * 0.3);
          scene.add(spire);
          cityColliders.push({ minX: px - 1.2, maxX: px + 1.2, minZ: pz - 1.2, maxZ: pz + 1.2 });
        }
      } else if (CFG.worldBiome === 'coastal' || isBoatTheme) {
        // Scattered Sandbar Islands + Palms + Coastal Lighthouse
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2 + worldRng() * 0.35;
          const r = 22 + worldRng() * 24;
          const ix = Math.cos(ang) * r, iz = Math.sin(ang) * r;
          const iRad = 3.8 + worldRng() * 3.5;
          const sand = new THREE.Mesh(new THREE.CylinderGeometry(iRad * 0.82, iRad, 1.2, 14), stoneMat);
          sand.position.set(ix, 0.2, iz);
          scene.add(sand);
          const palm = buildSculptedTree({ x: ix, z: iz, scale: 1.05, variant: 'palm', barkMat, leafMat, isSoftwareGl });
          palm.position.y = 0.65;
          scene.add(palm);
          swayFoliage.push({ mesh: palm, phase: i });
        }
      } else if (CFG.worldBiome === 'desert') {
        // Canyon Mesas + Sandstone Arches + Sculpted Bunkers
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + worldRng() * 0.28;
          const r = 15 + worldRng() * 26;
          const px = Math.cos(ang) * r, pz = Math.sin(ang) * r;
          const h = 3.5 + worldRng() * 7.5;
          const mesa = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 4.2, h, 9), stoneMat);
          mesa.position.set(px, groundHeightAt(px, pz) + h * 0.45, pz);
          mesa.castShadow = !isSoftwareGl;
          scene.add(mesa);
          cityColliders.push({ minX: px - 2.6, maxX: px + 2.6, minZ: pz - 2.6, maxZ: pz + 2.6 });
          if (i % 6 === 0) {
            const arch = new THREE.Mesh(new THREE.TorusGeometry(6.5, 1.15, 8, 18, Math.PI), stoneMat);
            arch.position.set(px * 0.72, groundHeightAt(px * 0.72, pz * 0.72), pz * 0.72);
            arch.rotation.y = ang;
            scene.add(arch);
          }
          if (isTank && i % 4 === 0) {
            const dome = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), stoneMat);
            dome.position.set(px * 0.62, groundHeightAt(px * 0.62, pz * 0.62), pz * 0.62);
            scene.add(dome);
          }
        }
      } else if (CFG.worldBiome === 'city') {
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2;
          const r = 16 + (i % 3) * 11 + worldRng() * 4;
          const px = Math.cos(ang) * r, pz = Math.sin(ang) * r;
          const h = 11 + worldRng() * 18;
          const w = 5.6 + worldRng() * 2.8;
          const builtTower = buildDistrictLandmark({
            bx: px, bz: pz, width: w, height: h, depth: w, style: i % 4,
            wallMat: bldgMat, podiumMat, trimMat: stoneMat, beaconColor: CFG.accentColor, isSoftwareGl
          });
          scene.add(builtTower.group);
          cityColliders.push({ minX: px - w / 2 - 0.9, maxX: px + w / 2 + 0.9, minZ: pz - w / 2 - 0.9, maxZ: pz + w / 2 + 0.9 });
        }
      } else {
        // Organic Forest Groves + Winding Stream with Wave Shader + Stone Ruin Archways
        const streamPts = [];
        for (let s = -45; s <= 45; s += 9) streamPts.push(new THREE.Vector3(Math.sin(s * 0.08) * 10 - 12, 0.06, s));
        const streamCurve = new THREE.CatmullRomCurve3(streamPts);
        const streamMat = new THREE.MeshPhysicalMaterial({ color: '#0284c7', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 });
        applyWaterWaveShader(streamMat);
        const streamRibbon = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 32, 2.2, 6, false), streamMat);
        streamRibbon.scale.set(1.3, 0.08, 1);
        scene.add(streamRibbon);
        const ruinArch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.62, 8, 18, Math.PI), stoneMat);
        ruinArch.position.set(10, 0, -14);
        ruinArch.rotation.y = 0.45;
        scene.add(ruinArch);
        for (let i = 0; i < 34; i++) {
          const ang = (i / 34) * Math.PI * 2 + worldRng() * 0.35;
          const r = 10 + worldRng() * 34;
          const px = Math.cos(ang) * r, pz = Math.sin(ang) * r;
          const treeGrp = buildSculptedTree({
            x: px, z: pz, scale: 0.85 + worldRng() * 0.45, variant: i % 2 === 0 ? 'oak' : 'pine',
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
        isClearFn: (x, z) => (CFG.category === 'racing' && Math.abs(x - roadCenterX(z)) < 15.0),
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
        const scaleMat = new THREE.MeshPhysicalMaterial({ color: '#991b1b', roughness: 0.36, metalness: 0.28, clearcoat: 0.45 });
        const bellyMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.55 });
        const bodyGeo = new THREE.LatheGeometry([
          new THREE.Vector2(0.05, -1.1),
          new THREE.Vector2(0.45, -0.45),
          new THREE.Vector2(0.62, 0.25),
          new THREE.Vector2(0.42, 0.95),
          new THREE.Vector2(0.24, 1.35),
        ], 14);
        bodyGeo.rotateX(Math.PI / 2.5);
        const body = new THREE.Mesh(bodyGeo, scaleMat);
        body.position.set(0, 1.45, 0);
        const neckCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 1.75, 0.35),
          new THREE.Vector3(0, 2.25, 0.72),
          new THREE.Vector3(0, 2.52, 1.02),
        ]);
        const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 10, 0.26, 8, false), scaleMat);
        const headProfile = new THREE.Shape();
        headProfile.moveTo(0, -0.14); headProfile.lineTo(0.85, -0.06); headProfile.lineTo(0.92, 0.16); headProfile.lineTo(0.25, 0.34); headProfile.lineTo(-0.18, 0.28); headProfile.closePath();
        const headGeo = new THREE.ExtrudeGeometry(headProfile, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05 });
        headGeo.center(); headGeo.rotateY(-Math.PI / 2);
        const snout = new THREE.Mesh(headGeo, scaleMat);
        snout.position.set(0, 2.56, 1.15);
        const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 8), bellyMat);
        jaw.rotation.x = Math.PI / 2;
        jaw.position.set(0, 2.34, 1.16);
        [-0.18, 0.18].forEach((hx) => {
          const hornCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(hx, 2.74, 0.92),
            new THREE.Vector3(hx * 1.45, 3.05, 0.66),
            new THREE.Vector3(hx * 1.2, 3.3, 0.48),
          ]);
          const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 8, 0.06, 6, false), bellyMat);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: '#fde047' }));
          eye.position.set(hx, 2.64, 1.38);
          eg.add(horn, eye);
        });
        const tailCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 1.12, -0.7),
          new THREE.Vector3(0, 0.92, -1.45),
          new THREE.Vector3(0, 1.18, -2.15),
        ]);
        const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.16, 7, false), scaleMat);
        let wingL = null, wingR = null;
        if (/dragon|wyvern/.test(promptLower)) {
          const wingShape = new THREE.Shape();
          wingShape.moveTo(0, 0); wingShape.quadraticCurveTo(1.1, 0.7, 2.15, 0.35);
          wingShape.quadraticCurveTo(1.5, -0.35, 1.15, -0.55); wingShape.quadraticCurveTo(0.55, -0.22, 0, -0.45); wingShape.closePath();
          const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: false });
          wingGeo.rotateX(-Math.PI / 2);
          wingR = new THREE.Mesh(wingGeo, scaleMat);
          wingR.position.set(0.38, 1.98, 0.1); wingR.rotation.z = 0.25;
          wingL = wingR.clone(); wingL.scale.x = -1; wingL.position.x = -0.38; wingL.rotation.z = -0.25;
          eg.add(wingL, wingR);
        }
        eg.add(body, neck, snout, jaw, tail);
        return { mesh: eg, rig: null, anim: null, dragonParts: { wingL, wingR, tail, jaw } };
      } else if (CFG.category === 'racing') {
        const rivalColor = ['#ef4444', '#f59e0b', '#a855f7', '#06b6d4'][idx % 4];
        const rival = makeStreetCar(rivalColor, false, false);
        rival.group.userData.wheels = rival.wheels;
        rival.group.userData.chassisGroup = rival.chassisGroup;
        return { mesh: rival.group, rig: null, anim: null, dragonParts: null };
      } else if (CFG.category === 'shooter' || CFG.worldBiome === 'space' || CFG.worldBiome === 'cyber_grid' || isFlight) {
        const eg = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.55, 1),
          new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.88, roughness: 0.2 })
        );
        core.position.y = 1.35;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        eye.position.set(0, 1.35, 0.48);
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
      const ez = isGtaCity ? cz[1] : CFG.category === 'racing' ? -28 - i * 18 : (CFG.worldBiome === 'colosseum' || isDragonEnemy) ? -14 - (i % 3) * 4 : -16 - (i % 4) * 7;
      const laneOff = (i % 2 === 0 ? -1 : 1) * (4.5 + (i % 3) * 2);
      const ex = isGtaCity ? cz[0] : CFG.category === 'racing' ? roadCenterX(ez) + laneOff : (CFG.worldBiome === 'colosseum' || isDragonEnemy) ? (i === 0 ? 0 : (i % 2 === 0 ? -1 : 1) * (5 + i * 2.5)) : (i % 2 === 0 ? -1 : 1) * (10 + i * 3);
      m.position.set(ex, isFlight ? 6 + (i % 3) * 3 : groundHeightAt(ex, ez), ez);
      scene.add(m);
      const enemyEntry = {
        mesh: m, rig: builtE.rig, anim: builtE.anim, dragonParts: builtE.dragonParts,
        speed: isGtaCity ? 7.5 + (i % 3) * 2.2 : isHorror ? 4.4 + i : 5.5 + Math.random() * 5.0,
        vx: (Math.random() - 0.5) * 3.2, laneOffset: laneOff, policy: i % 3, koTimer: 0
      };
      enemies.push(enemyEntry);
      const enemyIsVehicle = isGtaCity || isTank || CFG.category === 'racing' || isFlight;
      glbSlots.registerTarget('enemy', {
        rootGroup: m,
        isVehicle: enemyIsVehicle,
        targetLength: isDragonEnemy ? 3.8 : isTank ? 4.1 : enemyIsVehicle ? 4.4 : 1.55,
        targetHeight: isDragonEnemy ? 3.1 : isTank ? 2.0 : enemyIsVehicle ? 1.52 : 2.1,
        targetWidth: isDragonEnemy ? 2.8 : enemyIsVehicle ? 2.15 : 1.55,
        onSwap: ({ wheels }) => {
          enemyEntry.rig = null;
          enemyEntry.anim = null;
          enemyEntry.dragonParts = null;
          if (m.userData) {
            m.userData.wheels = Array.isArray(wheels) ? wheels : [];
          }
        },
      });
    }

    let sportsBall = null;
    const ballVel = new THREE.Vector3();
    if (CFG.category === 'sports') {
      const ballCv = document.createElement('canvas');
      ballCv.width = 256; ballCv.height = 128;
      const bctx = ballCv.getContext('2d');
      if (isCricket) {
        bctx.fillStyle = '#991b1b';
        bctx.fillRect(0, 0, 256, 128);
        const rg = bctx.createLinearGradient(0, 0, 0, 128);
        rg.addColorStop(0, 'rgba(255,255,255,0.18)'); rg.addColorStop(0.5, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.28)');
        bctx.fillStyle = rg; bctx.fillRect(0, 0, 256, 128);
        bctx.strokeStyle = '#f8fafc'; bctx.lineWidth = 2.5;
        bctx.setLineDash([5, 3]);
        bctx.beginPath(); bctx.moveTo(0, 61); bctx.lineTo(256, 61); bctx.moveTo(0, 67); bctx.lineTo(256, 67); bctx.stroke();
      } else if (CFG.subArchetype === 'basketball') {
        bctx.fillStyle = '#ea580c';
        bctx.fillRect(0, 0, 256, 128);
        for (let i = 0; i < 420; i++) {
          bctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)';
          bctx.fillRect((i * 37) % 256, (i * 53) % 128, 2, 2);
        }
        bctx.strokeStyle = '#18181b'; bctx.lineWidth = 4;
        bctx.beginPath();
        bctx.moveTo(0, 64); bctx.lineTo(256, 64);
        bctx.moveTo(64, 0); bctx.lineTo(64, 128);
        bctx.moveTo(192, 0); bctx.lineTo(192, 128);
        bctx.bezierCurveTo(192, 32, 128, 32, 128, 64);
        bctx.stroke();
      } else {
        bctx.fillStyle = '#f8fafc';
        bctx.fillRect(0, 0, 256, 128);
        bctx.fillStyle = '#18181b';
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 8; col++) {
            if ((row + col) % 2 === 0) {
              bctx.beginPath();
              const cx = col * 32 + 16, cy = row * 32 + 16;
              for (let k = 0; k < 5; k++) {
                const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
                const px = cx + Math.cos(a) * 10, py = cy + Math.sin(a) * 10;
                if (k === 0) bctx.moveTo(px, py); else bctx.lineTo(px, py);
              }
              bctx.closePath(); bctx.fill();
            }
          }
        }
      }
      const ballTex = new THREE.CanvasTexture(ballCv);
      ballTex.colorSpace = THREE.SRGBColorSpace;
      sportsBall = new THREE.Mesh(
        new THREE.SphereGeometry(isCricket ? 0.26 : 0.45, 24, 18),
        new THREE.MeshPhysicalMaterial({ map: ballTex, roughness: isCricket ? 0.28 : 0.42, metalness: 0.08, clearcoat: isCricket ? 0.72 : 0.18 })
      );
      sportsBall.castShadow = !isSoftwareGl;
      sportsBall.position.set(0, isCricket ? 0.3 : 0.45, isCricket ? -18 : -3);
      scene.add(sportsBall);
    }

    const gemMat = new THREE.MeshPhysicalMaterial({
      color: isGtaCity ? '#22c55e' : isHorror || isMaze ? '#facc15' : CFG.accentColor,
      emissive: isGtaCity ? '#16a34a' : isHorror || isMaze ? '#eab308' : CFG.accentColor,
      emissiveIntensity: 0.82, roughness: 0.2, metalness: 0.42, clearcoat: 1,
    });
    const gemTrimMat = new THREE.MeshStandardMaterial({ color: '#fde047', metalness: 0.88, roughness: 0.22 });
    const cashShape = new THREE.Shape();
    cashShape.moveTo(-0.42, -0.24); cashShape.lineTo(0.42, -0.24);
    cashShape.lineTo(0.42, 0.24); cashShape.lineTo(-0.42, 0.24); cashShape.closePath();
    const gtaCaseGeo = new THREE.ExtrudeGeometry(cashShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
    gtaCaseGeo.center();
    const standardGemGeo = new THREE.OctahedronGeometry(0.52, 0);
    const keyRingGeo = new THREE.TorusGeometry(0.32, 0.095, 10, 20);
    const cashAvenues = [-54, -18, 18, 54];
    const pickupTotal = isParkour || isFlight ? 0 : isHorror ? 5 : isMaze ? 4 : isGtaCity ? 10 : 8;
    const keySpots = [[-16, -16], [16, -16], [-16, 16], [16, 16], [0, -18]];
    for (let i = 0; i < pickupTotal; i++) {
      const g = new THREE.Group();
      if (isGtaCity) {
        const bundle = new THREE.Mesh(gtaCaseGeo, gemMat);
        const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 12), gemTrimMat);
        strap.scale.set(0.75, 1.0, 1.0);
        g.add(bundle, strap);
      } else if (isHorror || isMaze) {
        const bow = new THREE.Mesh(keyRingGeo, gemMat);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 8), gemTrimMat);
        stem.position.y = -0.42;
        const teeth = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 6), gemTrimMat);
        teeth.rotation.z = Math.PI / 2;
        teeth.position.set(0.11, -0.58, 0);
        g.add(bow, stem, teeth);
      } else {
        const prism = new THREE.Mesh(standardGemGeo, gemMat);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.04, 8, 20), gemTrimMat);
        halo.rotation.x = Math.PI / 2;
        g.add(prism, halo);
      }
      const gz = isGtaCity ? -54 + ((i * 27) % 108) : (isHorror || isMaze) ? keySpots[i % keySpots.length][1] : -14 - i * 11;
      const gx = isGtaCity ? cashAvenues[i % 4] + (i % 2 === 0 ? 2 : -2) : (isHorror || isMaze) ? keySpots[i % keySpots.length][0] : CFG.category === 'racing' ? roadCenterX(gz) + ((i % 3 - 1) * 4.8) : (Math.random() - 0.5) * 14;
      g.position.set(gx, isVoxel ? voxelSize + 1.0 : groundHeightAt(gx, gz) + 1.0, gz);
      scene.add(g);
      pickups.push(g);
    }

    const isEmbersBiome = isDragonEnemy || CFG.worldBiome === 'colosseum' || CFG.worldBiome === 'desert';
    const isFireflyBiome = isHorror || CFG.worldBiome === 'forest';
    const atmoCount = isSoftwareGl ? 90 : 220;
    const atmoPos = new Float32Array(atmoCount * 3);
    const atmoSeed = new Float32Array(atmoCount);
    for (let i = 0; i < atmoCount; i++) {
      atmoPos[i * 3] = (worldRng() - 0.5) * 48;
      atmoPos[i * 3 + 1] = 0.6 + worldRng() * 14;
      atmoPos[i * 3 + 2] = (worldRng() - 0.5) * 48;
      atmoSeed[i] = worldRng() * Math.PI * 2;
    }
    const atmoTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = 32; cv.height = 32;
      const c = cv.getContext('2d');
      const rg = c.createRadialGradient(16, 16, 1, 16, 16, 15);
      rg.addColorStop(0, 'rgba(255,255,255,1)');
      rg.addColorStop(0.4, 'rgba(255,255,255,0.65)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg; c.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(cv);
    })();
    const atmoGeo = new THREE.BufferGeometry();
    atmoGeo.setAttribute('position', new THREE.BufferAttribute(atmoPos, 3));
    const atmoColor = CFG.weather === 'rain' ? '#bae6fd' : CFG.weather === 'snow' ? '#f8fafc' : isEmbersBiome ? '#fb923c' : isFireflyBiome ? '#bef264' : CFG.accentColor;
    const atmoPoints = new THREE.Points(
      atmoGeo,
      new THREE.PointsMaterial({
        map: atmoTex, color: atmoColor,
        size: CFG.weather === 'rain' ? 0.28 : isEmbersBiome || isFireflyBiome ? 0.36 : 0.26,
        transparent: true, opacity: CFG.weather === 'rain' || CFG.weather === 'snow' ? 0.78 : 0.62,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    scene.add(atmoPoints);

    const godRays = [];
    if (!isHorror && CFG.worldBiome !== 'space' && !isSoftwareGl) {
      const rayMat = new THREE.MeshBasicMaterial({
        color: CFG.palette.sunColor, transparent: true, opacity: CFG.palette.isDark ? 0.0 : 0.06,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      [[-18, -24], [14, -34], [2, -16]].forEach(([gx, gz]) => {
        const ray = new THREE.Mesh(new THREE.ConeGeometry(8.5, 42, 16, 1, true), rayMat);
        ray.position.set(gx, 18, gz);
        ray.rotation.z = -0.34;
        ray.rotation.x = 0.18;
        scene.add(ray);
        godRays.push(ray);
      });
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

    // Input State, Right-Half Touch-Drag Camera Orbit & Action Controls
    const keys = {};
    const joy = { x: 0, y: 0, active: false };
    let touchSprint = false, isAiming = false, dayCycleOffset = 0, dayShiftTarget = 0, nightModeManual = CFG.palette.isDark;
    let camOrbitYaw = 0, camOrbitPitch = 0.06, orbitDrag = null;
    let dashTimer = 0, dashCooldown = 0, hitStopTimer = 0;

    const SVG_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    const SVG_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
    const SVG_VOL_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    const SVG_VOL_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';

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
      if (dnEl) {
        dnEl.innerHTML = nightModeManual ? SVG_MOON : SVG_SUN;
        dnEl.setAttribute('data-active', nightModeManual ? 'true' : 'false');
        dnEl.setAttribute('aria-label', nightModeManual ? 'Switch to Daylight' : 'Switch to Night');
      }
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

    function triggerDash() {
      if (document.body.dataset.state !== 'playing' || dashCooldown > 0) return;
      dashTimer = 0.26;
      dashCooldown = 0.72;
      boostTimer = Math.max(boostTimer, 0.35);
      spawnSparks(hero.position.x, hero.position.y + 0.8, hero.position.z, 10);
      playTone(620, 0.14, 'triangle', 0.07, 290);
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
        if (k === 'k') { e.preventDefault(); triggerDash(); }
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
      } else if (e.pointerType !== 'mouse' || e.clientX >= window.innerWidth * 0.42) {
        orbitDrag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
      } else if (e.button === 0 && (CFG.category === 'shooter' || isGtaCity)) {
        triggerPrimaryAction();
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (orbitDrag && e.pointerId === orbitDrag.id) {
        const dx = e.clientX - orbitDrag.lastX;
        const dy = e.clientY - orbitDrag.lastY;
        if (Math.hypot(e.clientX - orbitDrag.startX, e.clientY - orbitDrag.startY) > 6) {
          orbitDrag.moved = true;
        }
        camOrbitYaw -= dx * 0.0065;
        camOrbitPitch = THREE.MathUtils.clamp(camOrbitPitch + dy * 0.0045, -0.32, 0.58);
        orbitDrag.lastX = e.clientX;
        orbitDrag.lastY = e.clientY;
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) { isAiming = false; document.body.classList.remove('is-aiming'); }
      if (orbitDrag && e.pointerId === orbitDrag.id) {
        if (!orbitDrag.moved && e.button === 0 && (CFG.category === 'shooter' || isGtaCity)) {
          triggerPrimaryAction();
        }
        orbitDrag = null;
      }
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
    stickZone?.addEventListener('pointerdown', (e) => { joy.active = true; joy.pointerId = e.pointerId; updateStick(e.clientX, e.clientY); });
    window.addEventListener('pointermove', (e) => { if (joy.active && (joy.pointerId === undefined || e.pointerId === joy.pointerId)) updateStick(e.clientX, e.clientY); });
    window.addEventListener('pointerup', (e) => {
      if (joy.active && (joy.pointerId === undefined || e.pointerId === joy.pointerId)) {
        joy.active = false; joy.pointerId = undefined; joy.x = 0; joy.y = 0;
        if (stickKnob) stickKnob.style.transform = 'translate(0,0)';
      }
    });

    let score = 0, bestScore = 0, combo = 1, goals = 0, hp = 100, ghostHp = 100, armor = 100;
    let vy = 0, boostTimer = 0, shakeTrauma = 0, shotAngle = 0, walkPhase = 0, meleeSwing = 0;
    let activeCar = null, wantedStars = 0, gtaClock = 0, collectedKeys = 0, flareTimer = 0, heartbeatTimer = 0, parkourStage = 1, ringsCleared = 0;
    let exhaustAccum = 0, hitVignetteTimer = 0, raceLaneX = 0;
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
        hero.visible = false;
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
      if (btn) {
        btn.innerHTML = muted ? SVG_VOL_OFF : SVG_VOL_ON;
        btn.setAttribute('data-active', muted ? 'true' : 'false');
        btn.setAttribute('aria-label', muted ? 'Unmute Sound' : 'Mute Sound');
      }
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
            hitStopTimer = 0.048;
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
      raceLaneX = 0;
      checkpointPos.set(0, 0, 0);
      activeCar = null;
      hero.visible = !(CFG.cameraView === 'First-Person' && CFG.category === 'shooter' && !isTank);
      hero.scale.setScalar(1);
      hero.position.set(CFG.category === 'racing' ? roadCenterX(0) : 0, isFlight ? 7.5 : isVoxel ? voxelSize : groundHeightAt(0, 0), 0);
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
        const ez = isGtaCity ? cz[1] : CFG.category === 'racing' ? -28 - idx * 18 : -16 - (idx % 4) * 7;
        const ex = isGtaCity ? cz[0] : CFG.category === 'racing' ? roadCenterX(ez) + ((idx % 2 === 0 ? -1 : 1) * 5.2) : (idx % 2 === 0 ? -1 : 1) * (10 + idx * 3);
        e.mesh.position.set(ex, isFlight ? 6 + (idx % 3) * 3 : groundHeightAt(ex, ez), ez);
      });
      pickups.forEach((p, idx) => {
        p.visible = true;
        const pz = isGtaCity ? -54 + ((idx * 27) % 108) : (isHorror || isMaze) ? keySpots[idx % keySpots.length][1] : -14 - idx * 11;
        const px = isGtaCity ? [-54, -18, 18, 54][idx % 4] + 2 : (isHorror || isMaze) ? keySpots[idx % keySpots.length][0] : CFG.category === 'racing' ? roadCenterX(pz) + ((idx % 3 - 1) * 5.0) : (Math.random() - 0.5) * 14;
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
      else triggerDash();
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

    // Adaptive DPR & Graphics Quality controller for stutter-free Android Play Store & desktop 60 FPS
    const qualityModes = ['auto', 'ultra', 'smooth'];
    let qualityIdx = 0;
    const baseMaxDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    let currentDpr = isSoftwareGl ? 1 : Math.min(baseMaxDpr, 1.5);
    let emaFrameMs = 16.6;
    let lastPerfMs = performance.now();
    let dprAdjustCooldown = 0;
    const applyDpr = (dprVal) => {
      const next = Math.max(0.85, Math.min(2.0, Number(dprVal.toFixed(2))));
      if (Math.abs(next - currentDpr) < 0.08) return;
      currentDpr = next;
      renderer.setPixelRatio(next);
      if (composer && typeof composer.setPixelRatio === 'function') composer.setPixelRatio(next);
    };
    const qualityBtn = document.getElementById('quality-button');
    if (qualityBtn) {
      qualityBtn.addEventListener('click', () => {
        qualityIdx = (qualityIdx + 1) % qualityModes.length;
        const qMode = qualityModes[qualityIdx];
        qualityBtn.textContent = qMode === 'smooth' ? '60FPS' : qMode.toUpperCase();
        if (!isSoftwareGl) {
          if (qMode === 'ultra') applyDpr(baseMaxDpr);
          else if (qMode === 'smooth') applyDpr(1.0);
        }
      });
    }

    function tick() {
      const nowMs = performance.now();
      const rawFrameMs = Math.max(4, Math.min(100, nowMs - lastPerfMs));
      lastPerfMs = nowMs;
      const dt = Math.min(0.05, Math.max(0.008, clock.getDelta()));
      if (!isSoftwareGl && qualityModes[qualityIdx] === 'auto') {
        emaFrameMs = emaFrameMs * 0.92 + rawFrameMs * 0.08;
        dprAdjustCooldown = Math.max(0, dprAdjustCooldown - dt);
        if (dprAdjustCooldown <= 0) {
          if (emaFrameMs > 23 && currentDpr > 0.9) {
            applyDpr(currentDpr - 0.15);
            dprAdjustCooldown = 1.4;
          } else if (emaFrameMs < 14.2 && currentDpr < baseMaxDpr) {
            applyDpr(currentDpr + 0.12);
            dprAdjustCooldown = 2.0;
          }
        }
      }
      const st = document.body.dataset.state;
      if (hitStopTimer > 0) {
        hitStopTimer = Math.max(0, hitStopTimer - dt);
        updatePoolsAndPopups(dt * 0.25);
        if (shakeTrauma > 0) {
          const mag = shakeTrauma * shakeTrauma * 0.45;
          camera.position.addScaledVector(shakeDir, (Math.random() - 0.5) * mag);
        }
        renderFrame();
        if (isSoftwareGl) afterDraw(tick); else animId = requestAnimationFrame(tick);
        return;
      }

      if (st !== 'paused') {
        updatePoolsAndPopups(dt);
        glbSlots.update(dt);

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
          for (const hc of heroParts.headlightCones) hc.material.opacity = THREE.MathUtils.lerp(0.0, 0.24, nightMix);
          for (const ray of godRays) {
            ray.material.opacity = (1 - nightMix) * 0.055;
            ray.position.z = hero.position.z - 22;
          }
        }
        waterTimeUniform.value = gtaClock;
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

        const atmoArr = atmoPoints.geometry.attributes.position.array;
        for (let i = 0; i < atmoCount; i++) {
          const i3 = i * 3;
          if (CFG.weather === 'rain' || CFG.weather === 'snow') {
            atmoArr[i3 + 1] -= (CFG.weather === 'rain' ? 24 : 5) * dt;
            if (atmoArr[i3 + 1] < 0) atmoArr[i3 + 1] = 15;
          } else if (isEmbersBiome) {
            atmoArr[i3 + 1] += 2.2 * dt;
            atmoArr[i3] += Math.sin(gtaClock * 2.2 + atmoSeed[i]) * 0.5 * dt;
            if (atmoArr[i3 + 1] > 14) atmoArr[i3 + 1] = 0.4;
          } else {
            atmoArr[i3 + 1] += Math.sin(gtaClock * 1.6 + atmoSeed[i]) * 0.4 * dt;
            atmoArr[i3] += Math.cos(gtaClock * 1.2 + atmoSeed[i]) * 0.45 * dt;
          }
        }
        atmoPoints.geometry.attributes.position.needsUpdate = true;
        atmoPoints.position.set(hero.position.x, 0, hero.position.z);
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
        if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - dt);
        if (dashTimer > 0) {
          dashTimer = Math.max(0, dashTimer - dt);
          if (Math.random() < dt * 26) spawnSparks(hero.position.x, hero.position.y + 0.7, hero.position.z, 2);
        }
        const speedBoost = (boostTimer > 0 ? 1.55 : 1) * (dashTimer > 0 ? 1.45 : sprinting ? 1.32 : 1);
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
          const fwdSpeed = CFG.playerSpeed * speedBoost * 1.22;
          hero.position.z -= fwdSpeed * dt;
          if (hero.position.z < -120) {
            hero.position.z += 240;
            camera.position.z += 240;
            camLookTarget.z += 240;
            for (const p of pickups) p.position.z += 240;
            for (const e of enemies) e.mesh.position.z += 240;
          }
          raceLaneX = Math.max(-9.6, Math.min(9.6, raceLaneX + moveX * CFG.playerSpeed * dt));
          const cx = roadCenterX(hero.position.z);
          const cxAhead = roadCenterX(hero.position.z - 2.0);
          const roadYaw = Math.atan2(-(cxAhead - cx), 2.0);
          hero.position.x = cx + raceLaneX;
          hero.rotation.y = THREE.MathUtils.lerp(hero.rotation.y, roadYaw - moveX * 0.14, 1 - Math.exp(-10 * dt));
          for (const fp of heroParts.frontSteerPivots) fp.rotation.y = THREE.MathUtils.lerp(fp.rotation.y, -moveX * 0.36, 1 - Math.exp(-12 * dt));
          if (heroParts.chassisGroup) {
            heroParts.chassisGroup.rotation.z = THREE.MathUtils.lerp(heroParts.chassisGroup.rotation.z, -moveX * 0.13, 1 - Math.exp(-10 * dt));
            heroParts.chassisGroup.rotation.x = THREE.MathUtils.lerp(heroParts.chassisGroup.rotation.x, boostTimer > 0 ? -0.05 : 0.015 * Math.sin(gtaClock * 18), 1 - Math.exp(-10 * dt));
          }
          for (const w of heroParts.wheels) w.rotation.x -= dt * CFG.playerSpeed * 0.9 * speedBoost;
          exhaustAccum += dt * (boostTimer > 0 ? 18 : 7);
          if (exhaustAccum >= 1) {
            exhaustAccum = 0;
            spawnExhaust(hero.position.x + Math.sin(hero.rotation.y) * 2.0, 0.32, hero.position.z + Math.cos(hero.rotation.y) * 2.0, boostTimer > 0 ? '#38bdf8' : '#cbd5e1', boostTimer > 0 ? 1.25 : 0.7);
          }
          currentHeroSpeed = fwdSpeed;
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
              isDashing: dashTimer > 0,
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
          if (CFG.category === 'racing' && p.position.z > hero.position.z + 14) {
            const nz = hero.position.z - 85 - Math.random() * 35;
            p.position.set(roadCenterX(nz) + (Math.random() - 0.5) * 14, 1.1, nz);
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
              const pz = isGtaCity ? (Math.random() - 0.5) * 120 : CFG.category === 'racing' ? hero.position.z - 88 - Math.random() * 30 : (Math.random() - 0.5) * 32;
              const px = isGtaCity ? [-54, -18, 18, 54][Math.floor(Math.random() * 4)] : CFG.category === 'racing' ? roadCenterX(pz) + (Math.random() - 0.5) * 14 : (Math.random() - 0.5) * 16;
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
            eSpeedNow = e.speed * 1.4;
            e.mesh.position.z -= eSpeedNow * dt;
            e.laneOffset = (e.laneOffset ?? (e.mesh.position.x - roadCenterX(e.mesh.position.z))) + e.vx * 0.45 * dt;
            e.laneOffset = Math.max(-8.8, Math.min(8.8, e.laneOffset));
            if (Math.abs(e.laneOffset) > 8.6) e.vx *= -1;
            const rcx = roadCenterX(e.mesh.position.z);
            const rcxN = roadCenterX(e.mesh.position.z - 2);
            e.mesh.position.x = rcx + e.laneOffset;
            e.mesh.rotation.y = Math.atan2(-(rcxN - rcx), 2);
            for (const w of (e.mesh.userData.wheels || [])) w.rotation.x -= eSpeedNow * dt * 0.8;
            if (e.mesh.position.z > hero.position.z + 18 || e.mesh.position.z < hero.position.z - 135) {
              const nz = hero.position.z - 75 - Math.random() * 42;
              e.laneOffset = (Math.random() - 0.5) * 14;
              e.mesh.position.set(roadCenterX(nz) + e.laneOffset, 0, nz);
            }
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
              hitStopTimer = 0.042;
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
              hitStopTimer = 0.05;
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
              hitStopTimer = 0.055;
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
          const followYaw = activeCar.yaw + camOrbitYaw;
          camTarget.set(
            hero.position.x + Math.sin(followYaw) * distBack,
            hero.position.y + 3.8 + camOrbitPitch * 4.5,
            hero.position.z + Math.cos(followYaw) * distBack
          );
          desiredLook.set(hero.position.x - Math.sin(followYaw) * 3.0, hero.position.y + 1.35, hero.position.z - Math.cos(followYaw) * 3.0);
        } else if (CFG.category === 'racing') {
          const followYaw = hero.rotation.y + camOrbitYaw;
          const distBack = 9.2;
          camTarget.set(
            hero.position.x + Math.sin(followYaw) * distBack,
            hero.position.y + 3.9 + camOrbitPitch * 4.2,
            hero.position.z + Math.cos(followYaw) * distBack
          );
          desiredLook.set(hero.position.x - Math.sin(followYaw) * 4.5, hero.position.y + 1.35, hero.position.z - Math.cos(followYaw) * 4.5);
        } else {
          const aimScale = isAiming ? 0.78 : 1.0;
          const camOffsetY = isFps ? 1.85 + headBob : CFG.cameraView === 'Isometric 3D' ? 11.5 : (isParkour ? 5.2 : 4.2 + headBob) + camOrbitPitch * 4.8;
          const camRadiusZ = isFps ? -0.35 : (CFG.cameraView === 'Isometric 3D' ? 9.5 : isParkour ? 9.2 : 8.2) * aimScale;
          const ox = isFps ? 0 : Math.sin(camOrbitYaw) * camRadiusZ;
          const oz = isFps ? -0.35 : Math.cos(camOrbitYaw) * camRadiusZ;
          camTarget.set(hero.position.x * (isFps ? 1 : 0.92) + ox, hero.position.y + camOffsetY, hero.position.z + oz);
          const lookZ = isFps ? hero.position.z - Math.cos(camOrbitYaw) * 14 : hero.position.z - Math.cos(camOrbitYaw) * 4;
          const lookX = isFps ? hero.position.x - Math.sin(camOrbitYaw) * 14 : hero.position.x - Math.sin(camOrbitYaw) * 2.5;
          desiredLook.set(lookX, hero.position.y + (isFps ? 1.65 : 1.18), lookZ);
        }

        camera.position.lerp(camTarget, 1 - Math.exp(-8.5 * dt));
        camLookTarget.lerp(desiredLook, 1 - Math.exp(-11 * dt));
        camera.lookAt(camLookTarget);

        const targetFov = isAiming ? 48 : (boostTimer > 0 || dashTimer > 0 || sprinting || speedNorm > 1.05) ? 71 : 60 + speedNorm * 4;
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

    window.addEventListener('message', (ev) => {
      const msg = ev && ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'NEXORA_INJECT_GLB_ASSETS' && msg.assets) {
        glbSlots.injectPayloadMap(msg.assets);
      } else if (msg.type === 'NEXORA_INJECT_GLB_SLOT' && msg.slot && msg.buffer) {
        glbSlots.injectSlotBuffer(msg.slot, msg.buffer, msg.meta || {});
      }
    });
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'NEXORA_REQUEST_GLB_ASSETS' }, '*');
      }
    } catch {}

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {}
    }
    syncHud();
    tick();`.replace(/^ {4}/gm, '');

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
    { path: 'src/glbLoader.js', language: 'javascript', content: buildGlbLoaderModuleJs() },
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

