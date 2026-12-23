import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { registerCreditAndAdminRoutes } from '../../serverLedger';
import { app as serverApp } from '../../serverApp';
import {
  buildEngineExportZipBlob,
  buildUnityProjectFiles,
  buildUnreal5ProjectFiles,
} from './engineExportBuilders';
import { GAME_ENGINE_CATALOG } from './nexoraLogic';
import {
  DEFAULT_ELEVENLABS_VOICE_ID,
  ELEVENLABS_PRESET_VOICES,
  GAME_STUDIO_PRESETS,
  GEMINI_VOICE_CATALOG,
  TTS_STYLE_PRESETS,
  AI_MODEL_CATALOG,
  appendMessageToSession,
  buildSystemPrompt,
  calculateAudioStagePercent,
  cleanTextForTts,
  computeLipSyncAperture,
  createChatSession,
  deriveSessionTitle,
  enforceCharacterConsistency,
  extractGameMetadataFromHtml,
  extractPlayableGameHtml,
  extractStoryboardPayload,
  formatApiErrorMessage,
  formatDurationMMSS,
  getModelSpec,
  getStudioModelSpecs,
  groundHeightAt,
  inferBiomeFromText,
  inferMoodFromText,
  inferVideoFormatFromText,
  inferWeatherFromText,
  injectPreviewSafetyWrapper,
  interpolateActorTransform,
  MAX_CUSTOM_INSTRUCTIONS_LENGTH,
  normalizeCustomInstructions,
  normalizeStoryboardDurations,
  parseDialogueLines,
  repairGeneratedThreeJsHtml,
  resolveCameraTransform,
  resolveExportDimensions,
  resolveImageExportSize,
  resolveStudioDispatchProfile,
  resolveTimelineFrame,
  sanitizeGeneratedScenes,
  sanitizePhotoRemixRecipe,
  sanitizeSvgMarkup,
  validatePlayableGameHtml,
  validateVideoStoryboardQuality,
  getEngineSpec,
  inferEngineLanguageFromPath,
  extractMultiFileProject,
  validateStudioProjectOutput,
  sanitizeGithubRepoName,
  sanitizeDeployFilePath,
  buildGithubPagesUrl,
  buildShowcaseIndexHtml,
  inferAutoGameCamera,
  buildCssFilterString,
  reorderVideoScene,
  applySceneEditPatch,
  duplicateVideoScene,
  deleteVideoScene,
} from './nexoraLogic';
import {
  AI_IMAGE_PRO_COST_TENTHS,
  APP_GEN_COST_TENTHS,
  CHAT_COST_TENTHS,
  CREDIT_PACKS,
  IMAGE_GEN_COST_TENTHS,
  MAX_PURCHASE_CREDITS,
  MIN_PURCHASE_CREDITS,
  calculateCreditsPriceInr,
  clampPurchaseCredits,
  formatBanStatusLabel,
  formatCreditBalanceLabel,
  formatCredits,
  formatInrAmount,
  getToolCreditCostTenths,
  isAccountCurrentlyBanned,
  isUnlimitedCreditEmail,
  UNLIMITED_CREDIT_EMAILS,
} from './creditsConfig';
import {
  buildEngineWebPreviewHtml,
  extractEngineSceneBlueprint,
} from './enginePreviewBuilder';
import {
  isIncrementalTweakPrompt,
  normalizeMultilingualPrompt,
  parseUniversalPrompt,
  synthesizeUniversalProject,
} from './universalProjectEngine';
import {
  buildUnifiedHistory,
  filterUnifiedHistory,
} from './creationHistory';
import {
  assembleModularFilesToHtml,
  buildProjectZipBlob,
  groupFilesByFolder,
  splitHtmlIntoModularFiles,
} from './projectFileTree';
import {
  composeMusicBlueprint,
  sanitizeMusicBlueprint,
} from './musicDirector';
import {
  renderMusicStems,
  mixMusicStemsToWavBytes,
} from './musicSynthEngine';
import {
  computeKdpPaperbackDimensions,
  computeTargetBookStructure,
  inferBookGenreFromPrompt,
  synthesizeLocalBookManuscript,
} from './ebookBuilder';
import {
  buildBookDocxBytes,
  buildBookInteriorPdfBytes,
  buildEpubBytes,
  buildKdpCopySheetText,
} from './ebookExporters';
import {
  FREE_AI_TOOLS,
  getFreeAiToolsByCategory,
} from './freeAiTools';
import {
  evaluateSafeMathExpression,
  generateNexoraChatReply,
} from './nexoraChatbot';
import {
  applySculptBrushToPositions,
  buildMotionPresetKeyframes,
  createArticulatedCharacterNodes,
  createPrismaCameraNode,
  DEFAULT_POST_PROCESS,
  generateBlenderPythonFromScene,
  getNodeDescendants,
  getPrismaPresetNodes,
  interpolateCameraTrack,
  interpolatePrismaTransform,
  parseStudioProjectJson,
  serializeStudioProject,
  upsertPrismaKeyframe,
} from './prismaStudioLogic';
import { buildModifiedGeometry } from './prismaProAssets';
import {
  calculateAudioGainAtTime,
  createDefaultNleProject,
  exportCaptionsToSrt,
  getClipEffectiveDuration,
  NLE_FILTER_PRESETS,
  resolveVideoClipAtTime,
  splitAudioAtTime,
  splitClipAtTime,
  splitScriptIntoTimedCaptions,
} from './videoNleLogic';
import { buildFilterCss } from './nleMediaEngine';
import {
  BLENDSWAP_DAILY_LIMIT,
  BlendSwapDailyQuotaTracker,
  deriveAssetQueriesForState,
  deriveAssetSlotsForVideoStoryboard,
  filterFreeBlendSwapAssets,
  filterFreeSketchfabModels,
  isAllowedAssetDownloadUrl,
  scoreSketchfabCandidateForSlot,
} from './assetLibraryLogic';
import {
  extendLocalVideoStoryboard,
  synthesizeLocalVideoStoryboard,
} from './localVideoDirector';
import { extractDirectTypedCode } from './directCodeRunner';
import {
  computeAdminOverviewStats,
  isGuestAccountRecord,
  isVerifiedAdminEmail,
  mergeAdminPaymentRequests,
  mergeAdminUsers,
} from './adminSync';
import type {
  AccountCreditRecord,
  PaymentRequestRecord,
  VideoScene,
  VideoStoryboard,
} from '../types/nexora';

function makeMockScene(overrides: Partial<VideoScene> = {}): VideoScene {
  return {
    id: 's1',
    title: 'Scene 1',
    narration: 'Narration',
    subtitle: 'Subtitle',
    durationSeconds: 10,
    biome: 'forest',
    mood: 'daylight',
    cameraShot: 'establish-orbit',
    cameraMotion: 'zoom-in',
    transition: 'crossfade',
    background: {
      topColor: '#38BDF8',
      bottomColor: '#BAE6FD',
      accentColor: '#22D3EE',
      atmosphere: 'minimal',
    },
    actors: [],
    props: [],
    elements: [],
    ...overrides,
  };
}

test('deriveSessionTitle truncates long prompts cleanly', () => {
  assert.equal(deriveSessionTitle('   Hello   world  '), 'Hello world');
  const long = 'Explain quantum entanglement and Bell inequalities in simple Hinglish for beginners';
  const derived = deriveSessionTitle(long);
  assert.ok(derived.length <= 46);
  assert.ok(derived.endsWith('...'));
});

test('appendMessageToSession updates title on first user message', () => {
  const session = createChatSession();
  const updated = appendMessageToSession(session, {
    id: 'm1',
    role: 'user',
    content: 'Build a Python snake game',
    createdAt: 1000,
  });
  assert.equal(updated.title, 'Build a Python snake game');
  assert.equal(updated.messages.length, 1);

  const afterAssistant = appendMessageToSession(updated, {
    id: 'm2',
    role: 'assistant',
    content: 'Here is a Python snake game...',
    createdAt: 2000,
  });
  assert.equal(afterAssistant.title, 'Build a Python snake game');
  assert.equal(afterAssistant.messages.length, 2);
});

test('buildSystemPrompt adapts to Hindi and Hinglish languages', () => {
  const hinglish = buildSystemPrompt('Hinglish', 'Simple & Easy');
  assert.match(hinglish, /Hinglish/i);
  assert.match(hinglish, /simple/i);

  const hindi = buildSystemPrompt('Hindi', 'Friendly Tutor');
  assert.match(hindi, /Devanagari/i);
  assert.match(hindi, /mentor/i);
});

test('normalizeStoryboardDurations scales scenes to exact multi-minute target', () => {
  const rawScenes = Array.from({ length: 6 }, (_, i) =>
    makeMockScene({ id: `s${i + 1}`, title: `Scene ${i + 1}` })
  );

  const normalized180 = normalizeStoryboardDurations(rawScenes, 180);
  const sum = normalized180.reduce((acc, s) => acc + s.durationSeconds, 0);
  assert.equal(sum, 180);
  assert.equal(normalized180[0].durationSeconds, 30);
});

test('resolveTimelineFrame finds active scene and progress at arbitrary timestamps', () => {
  const storyboard: VideoStoryboard = {
    id: 'vid_1',
    title: 'City & Park Adventure',
    videoType: '3d_animation',
    style: 'Auto (AI Decides)',
    aspectRatio: '16:9',
    totalDurationSeconds: 120,
    createdAt: 1000,
    scenes: [
      makeMockScene({
        id: 's1',
        title: 'Sunny Park',
        biome: 'forest',
        durationSeconds: 40,
      }),
      makeMockScene({
        id: 's2',
        title: 'Downtown Race',
        biome: 'city',
        durationSeconds: 80,
      }),
    ],
  };

  const f1 = resolveTimelineFrame(storyboard, 20);
  assert.ok(f1);
  assert.equal(f1.sceneIndex, 0);
  assert.equal(f1.sceneProgress, 0.5);

  const f2 = resolveTimelineFrame(storyboard, 80);
  assert.ok(f2);
  assert.equal(f2.sceneIndex, 1);
  assert.equal(f2.sceneElapsed, 40);
  assert.equal(f2.sceneProgress, 0.5);
});

test('formatDurationMMSS formats timestamps with leading zeros', () => {
  assert.equal(formatDurationMMSS(0), '00:00');
  assert.equal(formatDurationMMSS(65), '01:05');
  assert.equal(formatDurationMMSS(300), '05:00');
});

test('sanitizeSvgMarkup strips scripts and inline event handlers', () => {
  const dirty = '<svg viewBox="0 0 100 100" onclick="alert(1)"><script>evil()</script><circle cx="50" cy="50" r="20"/></svg>';
  const clean = sanitizeSvgMarkup(dirty);
  assert.ok(!clean.includes('<script>'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(clean.includes('<circle'));
});

test('formatApiErrorMessage maps status codes and unwraps nested JSON cleanly', () => {
  assert.match(formatApiErrorMessage(403), /Settings > Secrets/);
  assert.match(formatApiErrorMessage(429), /quota/i);
  assert.equal(formatApiErrorMessage(500, 'Upstream failure'), 'Upstream failure');
  const nested503 = JSON.stringify({
    error: {
      message: JSON.stringify({
        error: { code: 503, message: 'This model is currently experiencing high demand.', status: 'UNAVAILABLE' },
      }),
      code: 503,
    },
  });
  assert.match(formatApiErrorMessage(503, nested503), /temporary high demand/i);
  assert.match(
    formatApiErrorMessage(403, 'ELEVENLABS_API_KEY is not configured. Add ELEVENLABS_API_KEY in Settings > Secrets.'),
    /ELEVENLABS_API_KEY/
  );
  assert.equal(
    formatApiErrorMessage(404),
    'Requested Gemini model was not found. Please check the server model configuration.'
  );
  assert.equal(
    formatApiErrorMessage(404, 'NOT_FOUND'),
    'Requested Gemini model was not found. Please check the server model configuration.'
  );
  assert.equal(
    formatApiErrorMessage(404, 'models/custom-model is not found'),
    'Model or endpoint unavailable: models/custom-model is not found'
  );
  assert.match(
    formatApiErrorMessage(404, 'The page could not be found NOT_FOUND bom1::r4fcw-1795609141650-691460d7c389'),
    /Backend API route \(\/api\/\*\) was not found on this host/
  );
  assert.match(
    formatApiErrorMessage(402, 'You have no credits remaining.'),
    /credits exhausted.*Google Gemini/i
  );
});

test('inferBiomeFromText chooses situational 3D biomes and avoids space unless requested', () => {
  assert.equal(inferBiomeFromText('A sports car racing down the city street'), 'city');
  assert.equal(inferBiomeFromText('A student solving algebra in school classroom'), 'classroom');
  assert.equal(inferBiomeFromText('A friendly dragon flying over an enchanted castle'), 'fantasy_kingdom');
  assert.equal(inferBiomeFromText('Pirates sailing across tropical ocean waves'), 'ocean');
  assert.equal(inferBiomeFromText('A happy dog playing in the park'), 'forest');
  assert.equal(inferBiomeFromText('Voyage across Mars and deep space cosmos'), 'space');
});

test('interpolateActorTransform moves actors smoothly between startPos and endPos grounded on terrain', () => {
  const actor = {
    id: 'a1',
    role: 'human' as const,
    color: '#2563EB',
    accentColor: '#F59E0B',
    action: 'idle' as const,
    startPos: [-4, 0] as [number, number],
    endPos: [4, 0] as [number, number],
    scale: 1,
  };
  const mid = interpolateActorTransform(actor, 0.5, 'city', 1.0);
  assert.equal(Math.round(mid.x * 100), 0);
  assert.equal(mid.y, groundHeightAt('city', 0, 0));
  assert.ok(Math.abs(mid.yaw - Math.PI / 2) < 0.01);
});

test('sanitizeGeneratedScenes repairs missing 3D actors/props, prevents accidental space default, and scales durations', () => {
  const repaired = sanitizeGeneratedScenes(
    [
      {
        title: 'Street Sprint',
        voiceover: 'A bright red car races through the city',
        biome: 'space', // Model mistakenly picked space for a car street topic!
        duration: 20,
        elements: [{ kind: 'game_controller' as never, x: 200, y: -10, scale: 5, color: 'bad', motion: 'weird' as never }],
      },
      { name: 'Park Celebration', narration: 'Friends celebrate in a sunny meadow' },
    ],
    120,
    'Car racing in downtown city'
  );
  assert.equal(repaired.length, 2);
  assert.equal(repaired[0].biome, 'city');
  assert.ok(repaired[0].actors.length >= 1);
  assert.ok(repaired[0].props.length >= 3);
  assert.equal(repaired[0].narration, 'A bright red car races through the city');
  assert.equal(repaired[1].biome, 'forest');
  assert.equal(repaired[0].durationSeconds + repaired[1].durationSeconds, 120);
});

test('extractStoryboardPayload handles nested wrappers, top-level arrays, and truncated JSON', () => {
  const wrapped = extractStoryboardPayload('Here is JSON:\n```json\n{"storyboard":{"title":"Game Quest","chapters":[{"title":"Start","narration":"Go!"}]}}\n```');
  assert.equal(wrapped.title, 'Game Quest');
  assert.equal(wrapped.scenes.length, 1);

  const arrOnly = extractStoryboardPayload('[{"title":"Scene A"},{"title":"Scene B"}]', 'Fallback');
  assert.equal(arrOnly.title, 'Fallback');
  assert.equal(arrOnly.scenes.length, 2);

  const truncated = extractStoryboardPayload('{"title":"CutOff","scenes":[{"title":"One","narration":"First"},{"title":"Two","narration":"Second"},{"title":"Three","narr', 'CutOff');
  assert.equal(truncated.scenes.length, 2);
});

test('calculateAudioStagePercent scales smoothly between 50 and 95 percent', () => {
  assert.equal(calculateAudioStagePercent(0, 4), 50);
  assert.equal(calculateAudioStagePercent(2, 4), 73);
  assert.equal(calculateAudioStagePercent(4, 4), 95);
});

test('inferVideoFormatFromText honors explicit choice and auto-infers appropriate video types', () => {
  assert.equal(inferVideoFormatFromText('How photosynthesis works', '3d_animation'), '3d_animation');
  assert.equal(inferVideoFormatFromText('Racing car', 'whiteboard_explainer'), 'whiteboard_explainer');
  assert.equal(inferVideoFormatFromText('Explain photosynthesis step by step for biology homework', 'auto'), 'whiteboard_explainer');
  assert.equal(inferVideoFormatFromText('Ancient Roman Empire documentary film', 'auto'), 'cinematic_story');
  assert.equal(inferVideoFormatFromText('Top 5 startup marketing facts for YouTube', 'auto'), '2d_motion');
  assert.equal(inferVideoFormatFromText('A dog chasing a ball in the park', 'auto'), '3d_animation');
});

test('sanitizeGeneratedScenes derives clean keyPoints when omitted by model', () => {
  const scenes = sanitizeGeneratedScenes(
    [
      {
        title: 'Solar Leaf Absorption',
        narration: 'Chlorophyll captures sunlight inside leaf cells. Water travels upward through the roots.',
      },
    ],
    30,
    'Photosynthesis explained',
    'Auto (AI Decides)'
  );
  assert.ok(Array.isArray(scenes[0].keyPoints));
  assert.equal(scenes[0].keyPoints?.length, 2);
});

test('getModelSpec resolves Gemini, ChatGPT, Claude, DeepSeek, and OpenRouter models cleanly', () => {
  assert.ok(AI_MODEL_CATALOG.length >= 10);
  assert.equal(getModelSpec('gpt-4o').provider, 'openai');
  assert.equal(getModelSpec('gpt-5-mini').provider, 'openai');
  assert.equal(getModelSpec('o3-mini').id, 'gpt-5-mini');
  assert.equal(getModelSpec('claude-sonnet-4-20250514').provider, 'anthropic');
  assert.equal(getModelSpec('deepseek-chat').provider, 'deepseek');
  assert.equal(getModelSpec('x-ai/grok-3-mini').provider, 'openrouter');
  assert.equal(getModelSpec('nexora-core-1').provider, 'nexora');
  assert.equal(getModelSpec('unknown-id').id, 'nexora-core-1');
});

test('resolveExportDimensions computes even dimensions for 16:9, 9:16, and 1:1 across resolutions', () => {
  assert.deepEqual(resolveExportDimensions('16:9', '1080p'), { width: 1920, height: 1080 });
  assert.deepEqual(resolveExportDimensions('9:16', '720p'), { width: 720, height: 1280 });
  assert.deepEqual(resolveExportDimensions('1:1', '720p'), { width: 720, height: 720 });
  assert.deepEqual(resolveExportDimensions('1:1', '540p'), { width: 640, height: 640 });
});

test('computeLipSyncAperture returns 0 when silent and oscillates dynamically while speaking', () => {
  assert.equal(computeLipSyncAperture(1.2, false, 'dynamic'), 0);
  const s1 = computeLipSyncAperture(0.15, true, 'dynamic');
  const s2 = computeLipSyncAperture(0.45, true, 'cinematic');
  assert.ok(s1 > 0 && s1 <= 1);
  assert.ok(s2 > 0 && s2 <= 1);
});

test('resolveCameraTransform computes distinct camera paths including first-person, dolly-in, and handheld', () => {
  const hero = { x: 2, y: 0, z: 1, yaw: Math.PI / 2 };
  const fpv = resolveCameraTransform('first-person', 0.5, 1.2, hero, 'dynamic', '16:9');
  assert.ok(fpv.lookX > hero.x + 5);
  assert.ok(fpv.camY > 1.5);

  const dollyStart = resolveCameraTransform('dolly-in', 0, 0, hero, 'dynamic', '16:9');
  const dollyEnd = resolveCameraTransform('dolly-in', 1, 5, hero, 'dynamic', '16:9');
  assert.ok(dollyEnd.camZ < dollyStart.camZ - 3);

  const handheld = resolveCameraTransform('handheld', 0.5, 2.3, hero, 'cinematic', '16:9');
  assert.ok(handheld.rollZ !== 0);
});

test('inferWeatherFromText detects rain, snow, embers, wind, and clear defaults', () => {
  assert.equal(inferWeatherFromText('Thunderstorm over dark avenue', 'city', 'stormy'), 'rain');
  assert.equal(inferWeatherFromText('Blizzard on snowy peak', 'mountain', 'dramatic'), 'snow');
  assert.equal(inferWeatherFromText('Dragon breathes fire over castle', 'fantasy_kingdom', 'dramatic'), 'embers');
  assert.equal(inferWeatherFromText('Strong wind across desert dunes', 'desert', 'golden_hour'), 'wind');
  assert.equal(inferWeatherFromText('Sunny walk in the park', 'forest', 'daylight'), 'clear');
});

test('enforceCharacterConsistency and validateVideoStoryboardQuality ensure consistent moving scenes', () => {
  const scenes = sanitizeGeneratedScenes(
    [
      {
        title: 'Part 1',
        narration: 'Hero walks through meadow.',
        actors: [{ role: 'human', action: 'walk', color: '#2563EB', accentColor: '#F59E0B', startPos: [0, 0], endPos: [0, 0] }],
      },
      {
        title: 'Part 2',
        narration: 'Hero runs down street.',
        actors: [{ role: 'human', action: 'run', color: '#EC4899', accentColor: '#10B981', startPos: [-5, 0], endPos: [5, 0] }],
      },
    ],
    40,
    'Adventure story'
  );

  const locked = enforceCharacterConsistency(scenes);
  assert.equal(locked[0].actors[0].color, locked[1].actors[0].color);
  assert.ok(
    Math.hypot(
      locked[0].actors[0].endPos[0] - locked[0].actors[0].startPos[0],
      locked[0].actors[0].endPos[1] - locked[0].actors[0].startPos[1]
    ) >= 2.0
  );

  const report = validateVideoStoryboardQuality({
    id: 'qc_test',
    title: 'QC Story',
    videoType: '3d_animation',
    style: 'Realistic 3D',
    aspectRatio: '16:9',
    totalDurationSeconds: 40,
    createdAt: Date.now(),
    scenes: locked,
  });
  assert.equal(report.passed, true);
  assert.equal(report.characterConsistent, true);
  assert.equal(report.movingSceneCount, 2);
});

test('sanitizeSvgMarkup recovers fenced XML SVG and injects viewBox if missing', () => {
  const fenced = '```svg\n<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#111"/></svg>\n```';
  const clean = sanitizeSvgMarkup(fenced, '16:9');
  assert.ok(clean.startsWith('<svg'));
  assert.ok(clean.includes('viewBox="0 0 1280 720"'));
  assert.ok(!clean.includes('<?xml'));
});

test('resolveImageExportSize returns exact dimensions for 1:1, 16:9, 9:16, and 4:3', () => {
  assert.deepEqual(resolveImageExportSize('1:1'), [1024, 1024]);
  assert.deepEqual(resolveImageExportSize('16:9'), [1280, 720]);
  assert.deepEqual(resolveImageExportSize('9:16'), [720, 1280]);
  assert.deepEqual(resolveImageExportSize('4:3'), [1024, 768]);
});

test('sanitizePhotoRemixRecipe clamps out-of-range values and falls back cleanly', () => {
  const recipe = sanitizePhotoRemixRecipe(
    {
      brightness: 99,
      contrast: 0.1,
      saturate: 5,
      tintTopColor: 'not-a-hex',
      blendMode: 'screen',
      particleEffect: 'rain',
    },
    'Neon rain cyberpunk portrait',
    'Cyberpunk Neon Minimal'
  );
  assert.equal(recipe.brightness, 1.45);
  assert.equal(recipe.contrast, 0.75);
  assert.equal(recipe.saturate, 2.2);
  assert.match(recipe.tintTopColor, /^#/);
  assert.equal(recipe.blendMode, 'screen');
  assert.equal(recipe.particleEffect, 'rain');
});

test('ELEVENLABS_PRESET_VOICES includes default Rachel and curated catalog', () => {
  assert.ok(ELEVENLABS_PRESET_VOICES.length >= 6);
  assert.ok(ELEVENLABS_PRESET_VOICES.some((v) => v.voice_id === DEFAULT_ELEVENLABS_VOICE_ID));
  assert.equal(GEMINI_VOICE_CATALOG.length, 5);
  assert.ok(TTS_STYLE_PRESETS.length >= 4);
});

test('cleanTextForTts strips markdown formatting and respects character limits', () => {
  const md = '# Breaking News\nHere is **bold** text with [a link](https://example.com) and ```js\nconsole.log(1);\n```';
  const cleaned = cleanTextForTts(md, 200);
  assert.ok(!cleaned.includes('**'));
  assert.ok(!cleaned.includes('https://example.com'));
  assert.ok(cleaned.includes('Breaking News'));
  assert.ok(cleaned.includes('bold text with a link'));
  assert.ok(cleaned.includes('Code block omitted.'));
  assert.ok(cleanTextForTts('a'.repeat(500), 120).length <= 120);
});

test('parseDialogueLines assigns alternating speakers and preserves explicit speaker prefixes', () => {
  const labeled = parseDialogueLines('Alex: Welcome back!\nSam: Glad to be here.\nAlex: Let us begin.', 'Alex', 'Sam');
  assert.equal(labeled.length, 3);
  assert.equal(labeled[0].speaker, 'Alex');
  assert.equal(labeled[0].text, 'Welcome back!');
  assert.equal(labeled[1].speaker, 'Sam');
  assert.equal(labeled[2].speaker, 'Alex');

  const unlabeled = parseDialogueLines('First line\nSecond line', 'Host', 'Guest');
  assert.equal(unlabeled.length, 2);
  assert.equal(unlabeled[0].speaker, 'Host');
  assert.equal(unlabeled[1].speaker, 'Guest');
});

test('GAME_STUDIO_PRESETS contains distinct ultra-realistic 3D and full-stack starter concepts with auto lighting', () => {
  assert.ok(GAME_STUDIO_PRESETS.length >= 4);
  for (const preset of GAME_STUDIO_PRESETS) {
    assert.ok(preset.title.length > 0);
    assert.ok(preset.prompt.length > 30);
    if (/express|sqlite|full-stack|beat maker/i.test(preset.prompt)) {
      assert.equal(preset.engine, 'webapp');
    } else {
      assert.equal(preset.engine, 'threejs');
      assert.equal(preset.creationKind, 'game');
      assert.match(preset.prompt, /ultra-realistic|sculpted|reflective/i);
    }
    assert.equal(preset.atmosphere, undefined);
  }
});

test('extractPlayableGameHtml unwraps fenced markdown and strips chatter before doctype', () => {
  const dirty = `Sure, here is your game:\n\`\`\`html\n<!DOCTYPE html>\n<html><head><title>Neon Racer</title><!-- SUMMARY: High-speed 3D night highway racer. --></head><body><script type="module">import * as THREE from 'three';</script></body></html>\n\`\`\`\nEnjoy playing!`;
  const clean = extractPlayableGameHtml(dirty);
  assert.ok(clean.startsWith('<!DOCTYPE html>'));
  assert.ok(clean.endsWith('</html>'));
  assert.ok(!clean.includes('Sure, here is your game'));
  assert.ok(!clean.includes('Enjoy playing'));

  const meta = extractGameMetadataFromHtml(clean, 'Fallback');
  assert.equal(meta.title, 'Neon Racer');
  assert.equal(meta.summary, 'High-speed 3D night highway racer.');
});

test('validatePlayableGameHtml checks Three.js, touch controls, delta time, and AABB collision signals', () => {
  const sampleHtml = `<!DOCTYPE html>
<html>
<head><title>Arena 3D</title></head>
<body>
<div id="joystick" style="touch-action:none"></div>
<script type="module">
import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';
const clock = new THREE.Clock();
const boxA = new THREE.Box3();
const boxB = new THREE.Box3();
document.getElementById('joystick').addEventListener('pointerdown', () => {});
function tick() {
  const dt = clock.getDelta();
  if (boxA.intersectsBox(boxB)) {}
  requestAnimationFrame(tick);
}
tick();
</script>
</body>
</html>`;
  const report = validatePlayableGameHtml(sampleHtml);
  assert.equal(report.validHtml, true);
  assert.equal(report.usesThreeJs, true);
  assert.equal(report.hasTouchControls, true);
  assert.equal(report.hasDeltaTime, true);
  assert.equal(report.hasCollisionLogic, true);
  assert.ok(report.lineCount >= 10);
});

test('injectPreviewSafetyWrapper handles empty HTML, strips broken AudioContext imports, and adds boot guard', () => {
  const emptyWrapped = injectPreviewSafetyWrapper('');
  assert.ok(emptyWrapped.includes('No Game Source Yet'));

  const brokenGame = `<!DOCTYPE html><html><body><script type="module">import * as THREE from 'three';import { AudioContext } from 'three/addons/audio/AudioContext.js';</script></body></html>`;
  const wrapped = injectPreviewSafetyWrapper(brokenGame);
  assert.ok(!wrapped.includes("three/addons/audio/AudioContext.js"));
  assert.ok(wrapped.includes('id="nx-boot-guard"'));
  assert.ok(wrapped.includes('Loading 3D Game Engine...'));
});

test('nexoraChatbot evaluates math expressions safely and answers natively with zero external calls', () => {
  assert.equal(evaluateSafeMathExpression('24 * 5 + 18 / 3'), 126);
  assert.equal(evaluateSafeMathExpression('sqrt(144) + 2^3'), 20);
  assert.equal(evaluateSafeMathExpression('10 / 0'), null);

  const mathReply = generateNexoraChatReply({
    messages: [{ id: '1', role: 'user', content: 'What is 15% of 400?', createdAt: 1 }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.ok(mathReply.includes('60'));

  const hinglishReply = generateNexoraChatReply({
    messages: [{ id: '2', role: 'user', content: 'Pythagoras 6 8 samjhao', createdAt: 2 }],
    language: 'Hinglish',
    responseStyle: 'Balanced',
  });
  assert.ok(hinglishReply.includes('10'));

  const identityReply = generateNexoraChatReply({
    messages: [{ id: '3', role: 'user', content: 'Do you use Google Gemini credits?', createdAt: 3 }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.ok(/zero|without calling|unlimited/i.test(identityReply));

  const combinedReply = generateNexoraChatReply({
    messages: [{ id: '4', role: 'user', content: 'What is 15% of 480 and who made you?', createdAt: 4 }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.ok(combinedReply.includes('72'));
  assert.ok(/NEXORA Core/i.test(combinedReply));
});

test('repairGeneratedThreeJsHtml fixes missing module type, PMREMGenerator arg, null appendChild, CanvasTexture colorSpace, and setSize', () => {
  const broken = `<!DOCTYPE html><html><head></head><body><canvas id="canvas"></canvas><script>
import * as THREE from 'three';
const renderer = new THREE.WebGLRenderer({ antialias: true });
const pmrem = new THREE.PMREMGenerator(new RoomEnvironment());
const tex = new THREE.CanvasTexture(cv, THREE.SRGBColorSpace);
document.querySelector('.mute-button').addEventListener('click', () => {});
document.getElementById('missing-box').appendChild(renderer.domElement);
</script></body></html>`;
  const fixed = repairGeneratedThreeJsHtml(broken);
  assert.ok(fixed.includes('<script type="module">'));
  assert.ok(fixed.includes('new THREE.PMREMGenerator(renderer)'));
  assert.ok(fixed.includes('t.colorSpace=THREE.SRGBColorSpace'));
  assert.ok(fixed.includes("document.querySelector('.mute-button')?.addEventListener("));
  assert.ok(fixed.includes('renderer.setSize(window.innerWidth, window.innerHeight)'));
  assert.ok(!fixed.includes('<canvas id="canvas"></canvas>'));
  assert.ok(fixed.includes("el.tagName !== 'CANVAS'"));
  assert.ok(fixed.includes('/* nx-layer-fix */'));
});

test('getEngineSpec and inferEngineLanguageFromPath resolve Unity, Roblox, Blender, and Three.js accurately', () => {
  assert.equal(getEngineSpec('unity').shortLabel, 'Unity C#');
  assert.equal(getEngineSpec('roblox').supportsWebPreview, true);
  assert.equal(getEngineSpec('blender').fileExt, 'py');
  assert.equal(getEngineSpec('blender').supportsWebPreview, true);
  assert.equal(getEngineSpec('threejs').supportsWebPreview, true);

  assert.equal(inferEngineLanguageFromPath('Assets/Scripts/Player.cs', 'unity'), 'csharp');
  assert.equal(inferEngineLanguageFromPath('ServerScriptService/Main.server.luau', 'roblox'), 'lua');
  assert.equal(inferEngineLanguageFromPath('scripts/render_scene.py', 'blender'), 'python');
  assert.equal(inferEngineLanguageFromPath('README.md', 'unity'), 'markdown');
});

test('extractMultiFileProject parses metadata comments, multi-file blocks, fences, and single-file fallback', () => {
  const multi = `<!-- TITLE: Cyber Drone Patrol -->
<!-- SUMMARY: Multi-script Unity patrol simulation. -->
<!-- SETUP: Drop into Assets/Scripts and attach DroneController to Drone prefab. -->
=== FILE: Assets/Scripts/DroneController.cs ===
\`\`\`csharp
using UnityEngine;
public class DroneController : MonoBehaviour {
  void Update() { transform.Translate(Vector3.forward * Time.deltaTime); }
}
\`\`\`
=== FILE: Assets/Scripts/HUDManager.cs ===
using UnityEngine;
public class HUDManager : MonoBehaviour {}`;

  const parsed = extractMultiFileProject(multi, 'unity', 'game', 'Fallback');
  assert.equal(parsed.title, 'Cyber Drone Patrol');
  assert.equal(parsed.summary, 'Multi-script Unity patrol simulation.');
  assert.match(parsed.setupGuide, /Assets\/Scripts/);
  assert.equal(parsed.files.length, 2);
  assert.equal(parsed.files[0].path, 'Assets/Scripts/DroneController.cs');
  assert.equal(parsed.files[0].language, 'csharp');
  assert.ok(!parsed.files[0].content.includes('```'));
  assert.equal(parsed.files[1].path, 'Assets/Scripts/HUDManager.cs');

  const blenderSingle = extractMultiFileProject(
    '```python\nimport bpy\nbpy.ops.mesh.primitive_cube_add()\nbpy.context.scene.frame_set(1)\n```',
    'blender',
    'video3d',
    'Blender Cutscene'
  );
  assert.equal(blenderSingle.files.length, 1);
  assert.equal(blenderSingle.files[0].path, 'scripts/render_3d_animation.py');
  assert.equal(blenderSingle.files[0].language, 'python');
});

test('validateStudioProjectOutput checks delta-time, collision, and touch signals for non-web engines', () => {
  const robloxFiles = [
    {
      path: 'StarterPlayer/StarterPlayerScripts/Controller.client.luau',
      language: 'lua',
      content: `--!strict
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
RunService.Heartbeat:Connect(function(dt)
  local hit = workspace:Raycast(Vector3.zero, Vector3.new(0, -10, 0))
  if UserInputService.TouchEnabled then print(dt, hit) end
end)`,
    },
  ];
  const report = validateStudioProjectOutput('roblox', '', robloxFiles);
  assert.equal(report.validHtml, true);
  assert.equal(report.usesThreeJs, false);
  assert.equal(report.hasTouchControls, true);
  assert.equal(report.hasDeltaTime, true);
  assert.equal(report.hasCollisionLogic, true);
  assert.equal(report.lineCount, 7);
});

test('GitHub deployment helpers sanitize repo names, reject path traversal, and escape showcase HTML', () => {
  assert.equal(sanitizeGithubRepoName('  My 3D Game!!..test  '), 'my-3d-game-test');
  assert.match(sanitizeGithubRepoName('!!!'), /^nexora-project-/);

  assert.equal(sanitizeDeployFilePath('../etc/passwd'), null);
  assert.equal(sanitizeDeployFilePath('.git/config'), null);
  assert.equal(sanitizeDeployFilePath('/Assets\\Scripts/Player.cs'), 'Assets/Scripts/Player.cs');

  assert.equal(buildGithubPagesUrl('octocat', 'cyber-game'), 'https://octocat.github.io/cyber-game/');
  assert.equal(buildGithubPagesUrl('octocat', 'octocat.github.io'), 'https://octocat.github.io/');

  const html = buildShowcaseIndexHtml({
    title: 'Knight <script>alert(1)</script>',
    summary: '3D Duel & "Arena"',
    engine: 'blender',
    creationKind: 'video3d',
    files: [{ path: 'scripts/main.py', language: 'python', content: 'print("<safe>")' }],
  });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Blender 3D (Python bpy)'));
  assert.ok(html.includes('&lt;safe&gt;'));
});

test('buildUnifiedHistory and filterUnifiedHistory aggregate, sort descending, and filter accurately', () => {
  const items = buildUnifiedHistory({
    games: [
      {
        id: 'g1',
        title: 'Drift Car Unity',
        summary: 'Unity car game',
        prompt: 'drift',
        cameraView: 'Chase Cam',
        difficulty: 'Balanced',
        html: '',
        turns: [],
        createdAt: 1000,
        updatedAt: 5000,
        engine: 'unity',
        creationKind: 'game',
        files: [{ path: 'Assets/Car.cs', language: 'csharp', content: 'class Car {}' }],
        quality: {
          validHtml: true,
          usesThreeJs: false,
          hasTouchControls: true,
          hasDeltaTime: true,
          hasCollisionLogic: true,
          lineCount: 120,
        },
      },
    ],
    videos: [
      {
        id: 'v1',
        title: 'Solar Cinema',
        videoType: '3d_animation',
        style: 'Realistic 3D',
        aspectRatio: '16:9',
        totalDurationSeconds: 60,
        createdAt: 3000,
        scenes: [makeMockScene({ id: 's1' })],
      },
    ],
    chats: [
      {
        id: 'c1',
        title: 'Python Help',
        createdAt: 2000,
        updatedAt: 2500,
        messages: [{ id: 'm1', role: 'user', content: 'Hi', createdAt: 2000 }],
      },
      {
        id: 'c_empty',
        title: 'Empty Chat',
        createdAt: 9000,
        updatedAt: 9000,
        messages: [],
      },
    ],
    published: [
      {
        id: 'p1',
        title: 'Live Drift Site',
        owner: 'user',
        repoName: 'drift-site',
        repoUrl: 'https://github.com/user/drift-site',
        pagesUrl: 'https://user.github.io/drift-site/',
        engine: 'unity',
        creationKind: 'game',
        deployedFiles: ['index.html', 'Assets/Car.cs'],
        createdAt: 8000,
      },
    ],
  });

  // Empty chat is excluded, remaining 4 sorted descending: p1 (8000), g1 (5000), v1 (3000), c1 (2500)
  assert.equal(items.length, 4);
  assert.deepEqual(
    items.map((i) => i.rawId),
    ['p1', 'g1', 'v1', 'c1']
  );

  assert.equal(filterUnifiedHistory(items, 'game', '').length, 1);
  assert.equal(filterUnifiedHistory(items, 'all', 'unity').length, 1);
  assert.equal(filterUnifiedHistory(items, 'all', 'github').length, 1);
  assert.equal(filterUnifiedHistory(items, 'video', 'nonexistent').length, 0);
});

test('inferAutoGameCamera selects optimal 3D perspective automatically without user settings', () => {
  assert.equal(inferAutoGameCamera('Ultra-realistic wet asphalt street racing supercar drift'), 'Chase Cam');
  assert.equal(inferAutoGameCamera('First-person rooftop parkour runner across skyscrapers'), 'First-Person');
  assert.equal(inferAutoGameCamera('Isometric city-builder strategy defense arena'), 'Isometric 3D');
  assert.equal(inferAutoGameCamera('Medieval colosseum knight sword survival adventure'), 'Third-Person');
});

test('buildCssFilterString formats bounded CSS filter values cleanly', () => {
  const filter = buildCssFilterString({
    brightness: 112,
    contrast: 125,
    saturate: 140,
    hueRotate: -12,
    sepia: 15,
    blur: 2,
  });
  assert.equal(filter, 'brightness(112%) contrast(125%) saturate(140%) hue-rotate(-12deg) sepia(15%) blur(2px)');
});

test('video storyboard editor helpers reorder, patch, duplicate, and delete scenes immutably', () => {
  const board: VideoStoryboard = {
    id: 'vb_edit',
    title: 'Editable Story',
    videoType: '3d_animation',
    style: 'Realistic 3D',
    aspectRatio: '16:9',
    totalDurationSeconds: 20,
    createdAt: 1000,
    scenes: [
      makeMockScene({
        id: 'sc_a',
        title: 'Opening',
        durationSeconds: 10,
        actors: [{ id: 'a1', role: 'human', color: '#2563EB', accentColor: '#F59E0B', action: 'walk', startPos: [-4, 0], endPos: [4, 0], scale: 1 }],
      }),
      makeMockScene({
        id: 'sc_b',
        title: 'Finale',
        durationSeconds: 10,
        actors: [{ id: 'a1', role: 'human', color: '#2563EB', accentColor: '#F59E0B', action: 'run', startPos: [-5, 1], endPos: [5, -1], scale: 1 }],
      }),
    ],
  };

  const reordered = reorderVideoScene(board.scenes, 0, 1);
  assert.deepEqual(reordered.map((s) => s.id), ['sc_b', 'sc_a']);

  const patched = applySceneEditPatch(board, 'sc_a', { title: 'Intro Updated', durationSeconds: 25, biome: 'city' });
  assert.equal(patched.totalDurationSeconds, 35);
  assert.equal(patched.scenes[0].title, 'Intro Updated');
  assert.equal(patched.scenes[0].biome, 'city');

  const duplicated = duplicateVideoScene(patched, 'sc_a');
  assert.equal(duplicated.scenes.length, 3);
  assert.equal(duplicated.totalDurationSeconds, 60);
  assert.match(duplicated.scenes[1].title, /\(Cut\)$/);

  const deleted = deleteVideoScene(duplicated, duplicated.scenes[1].id);
  assert.equal(deleted.scenes.length, 2);
  assert.equal(deleted.totalDurationSeconds, 35);
});

test('buildEngineWebPreviewHtml compiles live interactive 3D scenes for Roblox Luau and Blender Python builds', () => {
  const robloxFiles = [
    {
      path: 'ServerScriptService/NeonDrift.server.luau',
      language: 'lua',
      content: `local car = Instance.new("Part")
car.Name = "ApexCar"
car.Color = Color3.fromRGB(255, 64, 129)`,
    },
  ];
  const robloxBp = extractEngineSceneBlueprint({
    engine: 'roblox',
    creationKind: 'game',
    title: 'Roblox Neon Highway',
    prompt: 'midnight drift racing car',
    files: robloxFiles,
  });
  assert.equal(robloxBp.biome, 'city');
  assert.equal(robloxBp.heroType, 'car');
  assert.equal(robloxBp.primaryColor, '#ff4081');

  const robloxHtml = buildEngineWebPreviewHtml({
    engine: 'roblox',
    creationKind: 'game',
    title: 'Roblox Neon Highway',
    prompt: 'midnight drift racing car',
    files: robloxFiles,
  });
  const robloxReport = validatePlayableGameHtml(robloxHtml);
  assert.equal(robloxReport.validHtml, true);
  assert.equal(robloxReport.usesThreeJs, true);
  assert.equal(robloxReport.hasTouchControls, true);
  assert.equal(robloxReport.hasDeltaTime, true);
  assert.equal(robloxReport.hasCollisionLogic, true);
  assert.ok(!robloxHtml.includes('backdrop-filter'));

  const blenderVideoHtml = buildEngineWebPreviewHtml({
    engine: 'blender',
    creationKind: 'video3d',
    title: 'Blender Colosseum Cutscene',
    prompt: 'gladiator knight arena cutscene',
    files: [
      {
        path: 'scripts/render_3d_video.py',
        language: 'python',
        content: 'import bpy\nbpy.ops.mesh.primitive_cylinder_add()\nmat.diffuse_color = (0.85, 0.55, 0.12, 1.0)',
      },
    ],
  });
  const blenderReport = validatePlayableGameHtml(blenderVideoHtml);
  assert.equal(blenderReport.validHtml, true);
  assert.equal(blenderReport.usesThreeJs, true);
  assert.ok(blenderVideoHtml.includes('Blender Python · Live 3D View'));
  assert.ok(blenderVideoHtml.includes('Shot: Establishing Orbit'));
});

test('nexoraChatbot answers general questions & casual chat warmly without instructional menus', () => {
  const skyReply = generateNexoraChatReply({
    messages: [{ id: 'c1', role: 'user', content: 'Why is the sky blue?', createdAt: 1 }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.match(skyReply, /Rayleigh scattering/i);
  assert.ok(!skyReply.includes('Break Down or Summarize'));

  const greetingReply = generateNexoraChatReply({
    messages: [{ id: 'c2', role: 'user', content: 'Hey buddy how are you?', createdAt: 2 }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.ok(!greetingReply.includes('Solve Calculations'));
  assert.ok(!greetingReply.includes('Break Down'));

  const openQuestion = generateNexoraChatReply({
    messages: [{ id: 'c3', role: 'user', content: 'Tell me about samurai armor history', createdAt: 3 }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.ok(!openQuestion.includes('Break Down or Summarize'));
  assert.ok(!openQuestion.includes('Tell me the specific detail, numbers, or code'));
  assert.match(openQuestion, /samurai armor history/i);

  const blackHoleReply = generateNexoraChatReply({
    messages: [{ id: 'c4', role: 'user', content: 'How do black holes work?', createdAt: 4 }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.match(blackHoleReply, /event horizon/i);
});

test('prismaStudioLogic builds 3D presets, interpolates keyframes, and exports valid Blender Python bpy scripts', () => {
  const carNodes = getPrismaPresetNodes('sport_racer');
  assert.ok(carNodes.length >= 6);
  const chassis = carNodes[0];
  const poseMid = interpolatePrismaTransform(chassis, 1.5);
  assert.ok(poseMid.rotation[1] > 0 && poseMid.rotation[1] < 12);

  const withKf = upsertPrismaKeyframe(carNodes[1], 2.5);
  assert.equal(withKf.keyframes.length, 1);

  const bpyCode = generateBlenderPythonFromScene(carNodes, 'Test Sport Car', 'studio');
  assert.ok(bpyCode.includes('import bpy'));
  assert.ok(bpyCode.includes('Principled BSDF'));
  assert.ok(bpyCode.includes('keyframe_insert'));
});

test('videoNleLogic splits video & audio clips accurately, resolves playback time, and formats SRT captions', () => {
  const proj = createDefaultNleProject();
  assert.equal(proj.clips.length, 2);

  // Split first 5s clip at 2.2s
  const splitClips = splitClipAtTime(proj.clips, 'clip_init_1', 2.2);
  assert.equal(splitClips.length, 3);
  assert.equal(splitClips[0].trimEndSec, 2.2);
  assert.equal(splitClips[1].trimStartSec, 2.2);
  assert.equal(splitClips[1].trimEndSec, 5);

  // Resolve playback frame inside second split clip with 2x speed
  const fastClip = { ...splitClips[1], speed: 2 };
  const resolved = resolveVideoClipAtTime([splitClips[0], fastClip], 2.9);
  assert.ok(resolved);
  assert.equal(resolved.clipIndex, 1);
  // 2.9 - 2.2 = 0.7s elapsed * 2x = 1.4s + trimStart (2.2s) = 3.6s source time
  assert.ok(Math.abs(resolved.sourceTimeSec - 3.6) < 0.05);

  // Split audio track and check fade envelope gain
  const sampleAudio = {
    id: 'aud_1',
    name: 'Beat',
    kind: 'music' as const,
    audioUrl: 'blob:test',
    startSec: 1,
    trimStartSec: 0,
    durationSec: 6,
    sourceDurationSec: 6,
    volume: 1.0,
    fadeInSec: 1.0,
    fadeOutSec: 1.0,
    muted: false,
    waveform: [0.4, 0.8, 0.6, 0.9, 0.5, 0.7],
  };
  assert.equal(calculateAudioGainAtTime(sampleAudio, 0.5), 0);
  assert.ok(Math.abs(calculateAudioGainAtTime(sampleAudio, 1.5) - 0.5) < 0.01);
  assert.equal(calculateAudioGainAtTime(sampleAudio, 4.0), 1.0);
  assert.ok(Math.abs(calculateAudioGainAtTime(sampleAudio, 6.5) - 0.5) < 0.01);

  const splitAudio = splitAudioAtTime([sampleAudio], 'aud_1', 4.0);
  assert.equal(splitAudio.length, 2);
  assert.equal(splitAudio[0].durationSec, 3);
  assert.equal(splitAudio[1].startSec, 4);
  assert.equal(splitAudio[1].trimStartSec, 3);

  // Script -> timed captions + SRT export
  const cues = splitScriptIntoTimedCaptions('First quick scene Second dynamic cut Third epic outro', 0, 9, 3, 'karaoke');
  assert.equal(cues.length, 3);
  const srt = exportCaptionsToSrt(cues);
  assert.ok(srt.includes('00:00:00,000 --> 00:00:03,000'));
  assert.ok(srt.includes('First quick scene'));
});

test('prismaStudioLogic Pro supports sculpt brush deformation, character rigs, motion clips, camera tracks, hierarchy, and project JSON round-trip', () => {
  // 1. Sculpt brush vertex deformation
  const positions = new Float32Array([0, 0, 0, 0.2, 0, 0, 5, 5, 5]);
  const normals = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const hit = applySculptBrushToPositions(positions, normals, [0, 0, 0], 'push', 0.6, 0.8);
  assert.equal(hit, true);
  assert.ok(positions[1] > 0.01); // inside radius deformed along +Y normal
  assert.ok(positions[4] > 0.005); // second vertex inside radius deformed
  assert.equal(positions[7], 5); // outside radius untouched

  // 2. Articulated humanoid character & parent descendants
  const charNodes = createArticulatedCharacterNodes(1);
  assert.ok(charNodes.length >= 7);
  const rootId = charNodes[0].id;
  const descendants = getNodeDescendants(charNodes, rootId);
  assert.equal(descendants.size, charNodes.length - 1);

  // 3. Motion preset clips & linear easing color interpolation
  const turretFrames = buildMotionPresetKeyframes(charNodes[0], 'turntable');
  assert.equal(turretFrames.length, 3);
  const animatedNode = {
    ...charNodes[1],
    keyframes: [
      { time: 0, position: [0, 0, 0] as [number, number, number], rotation: [0, 0, 0] as [number, number, number], scale: [1, 1, 1] as [number, number, number], color: '#000000', easing: 'linear' as const },
      { time: 2, position: [4, 2, 0] as [number, number, number], rotation: [0, 180, 0] as [number, number, number], scale: [2, 2, 2] as [number, number, number], color: '#FFFFFF', easing: 'linear' as const },
    ],
  };
  const mid = interpolatePrismaTransform(animatedNode, 1.0);
  assert.ok(Math.abs(mid.position[0] - 2) < 0.01);
  assert.ok(Math.abs(mid.rotation[1] - 90) < 0.1);
  assert.equal(mid.color?.toLowerCase(), '#808080');

  // 4. Camera keyframe interpolation
  const camSample = interpolateCameraTrack(
    [
      { time: 0, position: [0, 2, 10], target: [0, 0, 0], fov: 40, easing: 'linear' },
      { time: 4, position: [8, 6, 10], target: [0, 2, 0], fov: 60, easing: 'linear' },
    ],
    2
  );
  assert.ok(camSample);
  assert.ok(Math.abs(camSample.position[0] - 4) < 0.01);
  assert.ok(Math.abs(camSample.fov - 50) < 0.01);

  // 5. Project JSON serialize/parse round-trip
  const raw = serializeStudioProject({
    version: 2,
    sceneTitle: 'Cyber Hero Scene',
    lightingMood: 'neon',
    aspectGuide: '16:9',
    cameraFov: 52,
    postProcess: DEFAULT_POST_PROCESS,
    cameraKeyframes: [],
    nodes: charNodes,
  });
  const parsed = parseStudioProjectJson(raw);
  assert.equal(parsed.sceneTitle, 'Cyber Hero Scene');
  assert.equal(parsed.lightingMood, 'neon');
  assert.equal(parsed.aspectGuide, '16:9');
  assert.equal(parsed.nodes.length, charNodes.length);
});

test('universalProjectEngine synthesizes complete untruncated 3D games, 2D Canvas games, Web Apps, and Blender bpy zero-credit builds', () => {
  // 1. 3D Racing build + incremental Update Build preservation
  const racingRes = synthesizeUniversalProject({
    prompt: 'Sunny coastal supercar street racing game with nitro',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(racingRes.engine, 'threejs');
  assert.equal(racingRes.projectState.category, 'racing');
  assert.ok(racingRes.html.startsWith('<!DOCTYPE html>'));
  assert.ok(racingRes.html.trim().endsWith('</html>'));
  assert.ok(!/TODO|rest of code here/i.test(racingRes.html));
  assert.equal(racingRes.quality.validHtml, true);
  assert.equal(racingRes.quality.usesThreeJs, true);
  assert.equal(racingRes.quality.hasTouchControls, true);
  assert.equal(racingRes.quality.hasCollisionLogic, true);

  // Incremental Update Build preserves category while adding weather & multiplier
  const updatedRacing = synthesizeUniversalProject(
    {
      prompt: 'Add rain reflections and combo multiplier',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    racingRes.projectState
  );
  assert.equal(updatedRacing.projectState.category, 'racing');
  assert.equal(updatedRacing.projectState.weather, 'rain');
  assert.equal(updatedRacing.projectState.hasComboMultiplier, true);
  assert.equal(updatedRacing.projectState.hasBoostTrail, true);

  // 2. HTML5 2D Canvas shooter
  const canvas2dRes = synthesizeUniversalProject({
    prompt: 'Arcade space laser shooter with drone waves',
    engine: 'canvas2d',
    creationKind: 'game2d',
    difficulty: 'Hardcore',
  });
  assert.equal(canvas2dRes.engine, 'canvas2d');
  assert.equal(canvas2dRes.projectState.category, 'shooter');
  assert.ok(canvas2dRes.html.includes('<canvas'));
  assert.equal(canvas2dRes.quality.validHtml, true);
  assert.equal(canvas2dRes.quality.hasTouchControls, true);

  // 3. Functional Web App (Scientific Calculator + Beat Sequencer + To-Do) — must bypass 3D canvas polling overlay
  const calcRes = synthesizeUniversalProject({
    prompt: 'Scientific calculator with history',
    engine: 'webapp',
    creationKind: 'webapp',
    difficulty: 'Balanced',
  });
  assert.equal(calcRes.engine, 'webapp');
  assert.equal(calcRes.projectState.category, 'calculator');
  assert.ok(calcRes.html.startsWith('<!DOCTYPE html>'));
  assert.ok(calcRes.html.trim().endsWith('</html>'));
  assert.equal(calcRes.quality.validHtml, true);
  const safeCalcHtml = injectPreviewSafetyWrapper(calcRes.html);
  assert.ok(!safeCalcHtml.includes('nx-boot-guard'), 'DOM Web Apps must not inject blocking 3D canvas polling guard');

  const beatRes = synthesizeUniversalProject({
    prompt: '16-step beat maker drum sequencer with BPM',
    engine: 'webapp',
    creationKind: 'webapp',
    difficulty: 'Balanced',
  });
  assert.equal(beatRes.projectState.category, 'beatmaker');
  assert.ok(beatRes.html.includes('AudioContext'));

  // 4. Blender Python (bpy) builds include both runnable Python script and matching Three.js visual preview HTML
  const blenderRes = synthesizeUniversalProject({
    prompt: 'Medieval knight duel arena in Blender',
    engine: 'blender',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(blenderRes.engine, 'blender');
  assert.ok(blenderRes.files[0].path.endsWith('.py'));
  assert.ok(blenderRes.files[0].content.includes('import bpy'));
  assert.ok(blenderRes.files[0].content.includes('keyframe_insert'));
  assert.ok(blenderRes.html.includes('THREE.WebGLRenderer'));
});

test('parseUniversalPrompt auto-detects web apps and 2D/3D game genres accurately', () => {
  const s1 = parseUniversalPrompt('Pomodoro focus timer with stopwatch', 'threejs', 'game', 'Balanced');
  assert.equal(s1.category, 'timer');
  assert.equal(s1.kind, 'webapp');
  assert.equal(s1.engine, 'webapp');

  const s2 = parseUniversalPrompt('Open world driving simulator', 'threejs', 'game', 'Relaxed');
  assert.equal(s2.category, 'racing');
  assert.equal(s2.kind, 'game');
  assert.equal(s2.engine, 'threejs');
});

test('fresh prompt intent overrides stale dashboard/webapp session and eliminates Interactive Web App Studio boilerplate', () => {
  // 1. User starts with a dashboard web app open
  const prevDashboard = synthesizeUniversalProject({
    prompt: 'Sales analytics dashboard',
    engine: 'webapp',
    creationKind: 'webapp',
    difficulty: 'Balanced',
  });
  assert.equal(prevDashboard.projectState.category, 'dashboard');
  assert.ok(!prevDashboard.html.includes('Total Output') && !prevDashboard.html.includes('Interactive Web App Studio'));

  // 2. Typing a totally new 3D game prompt even with creationKind="webapp" must switch cleanly to a 3D game
  assert.equal(
    isIncrementalTweakPrompt('Make an ultra-realistic 3D supercar highway racing game', prevDashboard.projectState),
    false
  );
  const carRes = synthesizeUniversalProject(
    {
      prompt: 'Make an ultra-realistic 3D supercar highway racing game',
      engine: 'webapp',
      creationKind: 'webapp',
      difficulty: 'Balanced',
    },
    prevDashboard.projectState
  );
  assert.equal(carRes.engine, 'threejs');
  assert.equal(carRes.creationKind, 'game');
  assert.equal(carRes.projectState.category, 'racing');
  assert.equal(carRes.projectState.subArchetype, 'supercar');
  // Must contain sculpted geometry + procedural bump maps + RoomEnvironment + software-WebGL pacing
  assert.ok(carRes.html.includes('ExtrudeGeometry'));
  assert.ok(carRes.html.includes('RoomEnvironment'));
  assert.ok(carRes.html.includes('bumpMap'));
  assert.ok(carRes.html.includes('afterDraw'));

  // 3. FPS tactical shooter renders FPS viewmodel & hover drones
  const fpsRes = synthesizeUniversalProject({
    prompt: '3D first person sci-fi drone shooter on Mars',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Hardcore',
  });
  assert.equal(fpsRes.projectState.subArchetype, 'fps_shooter');
  assert.equal(fpsRes.projectState.worldBiome, 'space');
  assert.ok(fpsRes.html.includes('fpsBlaster'));

  // 4. Custom arbitrary Web App requests generate bespoke workspaces seeded by prompt keywords
  const workoutApp = synthesizeUniversalProject({
    prompt: 'Workout and calorie logbook app',
    engine: 'webapp',
    creationKind: 'webapp',
    difficulty: 'Balanced',
  });
  assert.equal(workoutApp.engine, 'webapp');
  assert.equal(workoutApp.projectState.subArchetype, 'fitness');
  assert.ok(workoutApp.html.includes('Workout Sets, Calories & Activity Log'));

  const customRecipeApp = synthesizeUniversalProject({
    prompt: 'Personal book reading list tracker web app',
    engine: 'webapp',
    creationKind: 'webapp',
    difficulty: 'Balanced',
  });
  assert.equal(customRecipeApp.projectState.category, 'custom_app');
  assert.ok(!customRecipeApp.html.includes('Interactive Web App Studio'));
  assert.ok(!customRecipeApp.html.includes('Total Output'));
  assert.ok(customRecipeApp.html.includes('__nxStore'));

  // 5. Distinct 2D Canvas games generate specialized loops
  const snakeRes = synthesizeUniversalProject({
    prompt: 'Neon snake arcade game',
    engine: 'canvas2d',
    creationKind: 'game2d',
    difficulty: 'Balanced',
  });
  assert.equal(snakeRes.engine, 'canvas2d');
  assert.equal(snakeRes.projectState.subArchetype, 'snake');
  assert.ok(snakeRes.html.includes('snakeBody') && snakeRes.html.includes('snakeFood'));
});

test('GTA open-world and multilingual prompts route accurately without falling back to highway racer', () => {
  // 1. "gta 6" must build an open-world 3D city with enterable parked cars, police cruisers, wanted stars, and minimap
  const gtaRes = synthesizeUniversalProject({
    prompt: 'gta 6',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(gtaRes.projectState.category, 'sandbox');
  assert.equal(gtaRes.projectState.subArchetype, 'open_world_gta');
  assert.match(gtaRes.title, /GTA 6/i);
  assert.ok(gtaRes.html.includes('parkedCars'));
  assert.ok(gtaRes.html.includes('toggleVehicle'));
  assert.ok(gtaRes.html.includes('gta-minimap'));
  assert.ok(gtaRes.html.includes('wantedStars'));

  const safeGtaHtml = injectPreviewSafetyWrapper(gtaRes.html);
  assert.ok(safeGtaHtml.includes('id="gta-minimap"'));

  const desiRes = synthesizeUniversalProject({
    prompt: 'Desi Crime City open world action',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(desiRes.projectState.subArchetype, 'open_world_gta');
  assert.match(desiRes.title, /Desi Crime City/i);

  // 2. Multilingual prompts (Hindi, Hinglish, Spanish, French)
  const hindiRace = synthesizeUniversalProject({
    prompt: 'कार रेसिंग गेम बनाओ',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(hindiRace.projectState.category, 'racing');
  assert.equal(hindiRace.engine, 'threejs');
  assert.ok(hindiRace.title.includes('कार रेसिंग'));

  const hindiGta = synthesizeUniversalProject({
    prompt: 'चोर पुलिस शहर वाला गेम बनाओ',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(hindiGta.projectState.subArchetype, 'open_world_gta');

  assert.ok(normalizeMultilingualPrompt('Juego de disparos en el espacio').includes('shooter'));
  const spanishShooter = synthesizeUniversalProject({
    prompt: 'Juego de disparos en el espacio',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(spanishShooter.projectState.category, 'shooter');
  assert.equal(spanishShooter.projectState.worldBiome, 'space');

  const frenchCalc = synthesizeUniversalProject({
    prompt: 'Calculatrice scientifique',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(frenchCalc.engine, 'webapp');
  assert.equal(frenchCalc.projectState.category, 'calculator');
});

test('assetLibraryLogic strictly filters free Sketchfab/BlendSwap assets, enforces 5/day BlendSwap cap, and validates download URLs', () => {
  // 1. Sketchfab free-only filter
  const sfFiltered = filterFreeSketchfabModels([
    {
      uid: 'free_car_01',
      name: 'Free GT Sports Car',
      isDownloadable: true,
      isStore: false,
      price: 0,
      license: { slug: 'cc-by' },
      user: { displayName: 'CarArtist' },
      vertexCount: 14200,
      thumbnails: { images: [{ width: 480, url: 'https://media.sketchfab.com/car.jpg' }] },
      viewerUrl: 'https://sketchfab.com/3d-models/free-gt-car',
    },
    {
      uid: 'paid_car_02',
      name: 'Paid Store Supercar',
      isDownloadable: true,
      isStore: true,
      price: 19.99,
      license: { slug: 'store' },
    },
    {
      uid: 'nondl_03',
      name: 'View Only Mesh',
      isDownloadable: false,
      isStore: false,
    },
  ]);
  assert.equal(sfFiltered.length, 1);
  assert.equal(sfFiltered[0].id, 'free_car_01');
  assert.equal(sfFiltered[0].isFree, true);
  assert.equal(sfFiltered[0].author, 'CarArtist');

  // 2. BlendSwap 5-calls/day UTC quota cap
  const day1 = Date.UTC(2026, 11, 5, 10, 0, 0);
  const day2 = Date.UTC(2026, 11, 6, 0, 1, 0);
  const tracker = new BlendSwapDailyQuotaTracker(BLENDSWAP_DAILY_LIMIT, day1);
  assert.equal(tracker.getStatus(day1).remaining, 5);
  for (let i = 0; i < 5; i++) {
    const attempt = tracker.consume(day1);
    assert.equal(attempt.allowed, true);
    assert.equal(attempt.remaining, 4 - i);
  }
  const sixth = tracker.consume(day1);
  assert.equal(sixth.allowed, false);
  assert.equal(sixth.remaining, 0);

  // Next UTC day resets quota back to 5
  const nextDayAttempt = tracker.consume(day2);
  assert.equal(nextDayAttempt.allowed, true);
  assert.equal(nextDayAttempt.remaining, 4);

  // 3. BlendSwap free-only item filter
  const bsFiltered = filterFreeBlendSwapAssets({
    items: [
      { id: 'bs_1', title: 'Free Lowpoly Tree', isFree: true, glbUrl: 'https://cdn.blendswap.com/tree.glb' },
      { id: 'bs_2', title: 'Pro Paid Rig', isFree: false, price: 15, glbUrl: 'https://cdn.blendswap.com/rig.glb' },
    ],
  });
  assert.equal(bsFiltered.length, 1);
  assert.equal(bsFiltered[0].name, 'Free Lowpoly Tree');

  // 4. SSRF & CDN URL allowlist validation
  assert.equal(isAllowedAssetDownloadUrl('https://sketchfab-prod-media.s3.amazonaws.com/model.glb'), true);
  assert.equal(isAllowedAssetDownloadUrl('https://d35krx4ujq7y.cloudfront.net/asset.glb'), true);
  assert.equal(isAllowedAssetDownloadUrl('http://sketchfab.com/insecure.glb'), false);
  assert.equal(isAllowedAssetDownloadUrl('https://127.0.0.1/secret.glb'), false);
  assert.equal(isAllowedAssetDownloadUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isAllowedAssetDownloadUrl('https://localhost:3000/test.glb'), false);
  assert.equal(isAllowedAssetDownloadUrl('https://evil.example.com/payload.glb'), false);
});

test('synthesizeLocalVideoStoryboard creates zero-credit multi-scene 3D storyboards without paid APIs', () => {
  const board = synthesizeLocalVideoStoryboard({
    topic: 'Cyberpunk robot and drone chase through rainy neon city at midnight',
    durationSeconds: 120,
    videoType: '3d_animation',
    style: 'Cinematic 3D',
    aspectRatio: '16:9',
    language: 'English',
    cameraOverride: 'auto',
  });
  assert.ok(board.scenes.length >= 4);
  assert.equal(board.totalDurationSeconds, 120);
  assert.ok(board.scenes[0].actors.some((a) => a.role === 'robot' || a.role === 'drone'));
  assert.equal(board.scenes[0].mood, 'night_neon');
  assert.equal(board.scenes[0].weather, 'rain');
  assert.equal(board.qualityReport?.passed, true);

  const hindiBoard = synthesizeLocalVideoStoryboard({
    topic: 'Ek supercar raat mein rain city mein race kar rahi hai',
    durationSeconds: 60,
    videoType: '3d_animation',
    style: 'Realistic 3D',
    aspectRatio: '9:16',
    language: 'Hindi',
  });
  assert.equal(hindiBoard.totalDurationSeconds, 60);
  assert.ok(hindiBoard.scenes[0].actors.some((a) => a.role === 'car'));
});

test('extractDirectTypedCode & synthesizeUniversalProject preserve exact user-typed code verbatim', () => {
  const rawHtmlFragment = '<div id="exact-user-build">Only My Code</div><script>window.__ranExact = true;</script>';
  const directHtml = extractDirectTypedCode(rawHtmlFragment, 'webapp');
  assert.equal(directHtml.detected, true);
  assert.equal(directHtml.kind, 'html');
  assert.ok(directHtml.html.includes('id="exact-user-build"'));
  assert.ok(directHtml.html.includes('window.__ranExact = true;'));

  const project = synthesizeUniversalProject({
    prompt: rawHtmlFragment,
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.ok(project.html.includes('id="exact-user-build"'));
  assert.ok(project.html.includes('Only My Code'));
  assert.equal(project.quality.validHtml, true);

  const rawThreeJs = `const scene = new THREE.Scene();\nconst cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);\nconst r = new THREE.WebGLRenderer();`;
  const directThree = extractDirectTypedCode(rawThreeJs, 'threejs');
  assert.equal(directThree.detected, true);
  assert.equal(directThree.kind, 'javascript_threejs');
  assert.ok(directThree.html.includes('new THREE.PerspectiveCamera(60, 1, 0.1, 100)'));

  const rawBpy = `import bpy\nbpy.ops.mesh.primitive_cube_add(size=2)\nprint("MY_EXACT_BPY")`;
  const bpyProject = synthesizeUniversalProject({
    prompt: rawBpy,
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(bpyProject.engine, 'blender');
  assert.equal(bpyProject.files[0].content, rawBpy);
});

test('Prisma 3D Pro supports Camera Rig outliner nodes, Blender camera export, and Twist/Taper geometry modifiers', () => {
  const camNode = createPrismaCameraNode(5);
  assert.equal(camNode.kind, 'camera');
  assert.ok(camNode.name.startsWith('CameraRig'));

  const bpy = generateBlenderPythonFromScene([camNode], 'Camera Test', 'studio');
  assert.ok(bpy.includes('bpy.ops.object.camera_add('));
  assert.ok(bpy.includes(camNode.name));

  const baseGeo = buildModifiedGeometry('cube', { twistDeg: 0, taperAmount: 0 });
  const deformedGeo = buildModifiedGeometry('cube', { twistDeg: 90, taperAmount: 0.6 });
  const basePos = Array.from(baseGeo.attributes.position.array);
  const defPos = Array.from(deformedGeo.attributes.position.array);
  assert.notDeepEqual(defPos, basePos);
  baseGeo.dispose();
  deformedGeo.dispose();
});

test('CapCut / VN NLE Studio supports vhs & teal_orange filter presets and 4.0x playback speed', () => {
  assert.ok(NLE_FILTER_PRESETS.some((p) => p.id === 'vhs'));
  assert.ok(NLE_FILTER_PRESETS.some((p) => p.id === 'teal_orange'));

  const proj = createDefaultNleProject();
  const clip = {
    ...proj.clips[0],
    trimStartSec: 0,
    trimEndSec: 8,
    speed: 4,
    filterPreset: 'vhs' as const,
  };
  assert.equal(getClipEffectiveDuration(clip), 2);
  assert.ok(buildFilterCss(clip).includes('sepia(22%)'));
  assert.ok(buildFilterCss({ ...clip, filterPreset: 'teal_orange' }).includes('contrast(116%)'));
});

test('Distinct game prompts switch cleanly without sticky previous state and use 100% procedural PBR assets', () => {
  const gta = synthesizeUniversalProject({
    prompt: 'GTA 6 open world gangster city',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(gta.projectState.subArchetype, 'open_world_gta');
  assert.ok(gta.html.includes('createGlbSlotManager'));
  assert.ok(gta.html.includes('GLTFLoader'));
  assert.ok(gta.html.includes('NEXORA_INJECT_GLB_ASSETS'));
  assert.ok(gta.html.includes('buildArticulatedHumanoid'));
  assert.ok(gta.html.includes('pelvis'));

  // Passing a completely different short prompt while prevState is GTA must NOT stick to GTA!
  const minecraft = synthesizeUniversalProject(
    {
      prompt: 'Minecraft',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    gta.projectState
  );
  assert.equal(minecraft.projectState.subArchetype, 'voxel_sandbox');
  assert.ok(minecraft.html.includes('_voxelPlaceAtTarget'));
  assert.ok(minecraft.html.includes('Grass'));

  const granny = synthesizeUniversalProject(
    {
      prompt: 'Granny horror house escape',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    minecraft.projectState
  );
  assert.equal(granny.projectState.subArchetype, 'horror_survival');
  assert.ok(granny.html.includes('horrorFlashlight'));

  const parkour = synthesizeUniversalProject(
    {
      prompt: 'Rooftop parkour obby',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    granny.projectState
  );
  assert.equal(parkour.projectState.subArchetype, 'parkour');
  assert.ok(parkour.html.includes('getPlatformSupportY'));

  const tank = synthesizeUniversalProject(
    {
      prompt: 'Tank battle war game',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    parkour.projectState
  );
  assert.equal(tank.projectState.subArchetype, 'tank_war');
  assert.ok(tank.html.includes('makeBattleTank'));

  const maze = synthesizeUniversalProject(
    {
      prompt: '3D Maze Escape',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    tank.projectState
  );
  assert.equal(maze.projectState.subArchetype, 'maze_puzzle');
  assert.ok(maze.html.includes('exitPortal'));

  const cricket = synthesizeUniversalProject(
    {
      prompt: 'Cricket world cup game',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    maze.projectState
  );
  assert.equal(cricket.projectState.subArchetype, 'cricket');
  assert.ok(cricket.html.includes('SIXER') || cricket.html.includes('BOWL'));
});

test('deriveAssetQueriesForState & deriveAssetSlotsForVideoStoryboard map 3D prompts to free Sketchfab queries', () => {
  const gtaState = parseUniversalPrompt(
    'GTA lamborghini police chase',
    'threejs',
    'game',
    'Balanced'
  );
  const gtaSlots = deriveAssetQueriesForState(gtaState);
  assert.ok(gtaSlots.some((s) => s.slot === 'vehicle' && s.queries.some((q) => q.includes('lamborghini'))));
  assert.ok(gtaSlots.some((s) => s.slot === 'enemy'));

  const webappState = parseUniversalPrompt(
    'Scientific calculator web app',
    'webapp',
    'webapp',
    'Balanced'
  );
  assert.deepEqual(deriveAssetQueriesForState(webappState), []);

  const videoBoard = synthesizeLocalVideoStoryboard({
    topic: 'A dragon and medieval knight quest in an ancient castle',
    durationSeconds: 60,
    videoType: '3d_animation',
    style: 'Realistic 3D',
    aspectRatio: '16:9',
    language: 'English',
  });
  const videoSlots = deriveAssetSlotsForVideoStoryboard(
    'A dragon and medieval knight quest in an ancient castle',
    videoBoard.scenes
  );
  assert.ok(videoSlots.length >= 1);
  assert.ok(
    videoSlots.some((s) => s.queries.some((q) => q.includes('knight') || q.includes('dragon')))
  );
});

test('generateNexoraChatReply never emits filler echo phrases and answers real questions', () => {
  const queries = [
    'Who is Elon Musk and what is SpaceX?',
    'React hooks kya hote hain Hinglish me batao',
    'Samurai armor history in detail',
    'What is Python vs JavaScript?',
    'How does Sketchfab 3D auto-import work?',
    'Some totally obscure custom topic xyz987',
  ];
  for (const q of queries) {
    const reply = generateNexoraChatReply({
      messages: [{ id: 'u1', role: 'user', content: q, createdAt: Date.now() }],
      language: /kya|batao/i.test(q) ? 'Hinglish' : 'English',
      responseStyle: 'Balanced',
    });
    assert.equal(/bada hi interesting topic/i.test(reply), false, `Filler detected for "${q}": ${reply}`);
    assert.equal(/Great question about/i.test(reply), false, `Filler detected for "${q}": ${reply}`);
    assert.equal(/Interesting baat kahi aapne/i.test(reply), false, `Filler detected for "${q}": ${reply}`);
    assert.ok(reply.trim().length > 40);
  }
  const elonReply = generateNexoraChatReply({
    messages: [{ id: 'u2', role: 'user', content: 'Who is Elon Musk?', createdAt: Date.now() }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.ok(/SpaceX|Tesla/i.test(elonReply));
  const hooksReply = generateNexoraChatReply({
    messages: [{ id: 'u3', role: 'user', content: 'What are React hooks?', createdAt: Date.now() }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.ok(/useState|useEffect/i.test(hooksReply));
});

test('Prompt switching never sticks to GTA when asking for dragon, bike, spiderman, pirate boat, or cricket, while real tweaks stay incremental', () => {
  const gta = synthesizeUniversalProject({
    prompt: 'GTA 6 open world crime city',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(gta.projectState.subArchetype, 'open_world_gta');

  assert.equal(isIncrementalTweakPrompt('Add rain and neon fog', gta.projectState), true);
  assert.equal(isIncrementalTweakPrompt('Make it night', gta.projectState), true);
  assert.equal(isIncrementalTweakPrompt('Dragon knight survival forest', gta.projectState), false);
  assert.equal(isIncrementalTweakPrompt('Ducati bike racing', gta.projectState), false);
  assert.equal(isIncrementalTweakPrompt('Spiderman rooftop parkour', gta.projectState), false);
  assert.equal(isIncrementalTweakPrompt('Pirate ship sea battle', gta.projectState), false);

  const bikeProject = synthesizeUniversalProject(
    {
      prompt: 'Ducati superbike racing on wet neon highway',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    gta.projectState
  );
  assert.equal(bikeProject.projectState.subArchetype, 'supercar');
  assert.notEqual(bikeProject.projectState.subArchetype, 'open_world_gta');
  assert.ok(bikeProject.html.includes('GLTFLoader'));
  assert.ok(bikeProject.html.includes('DRACOLoader'));
  assert.ok(bikeProject.html.includes('camOrbitYaw'));
  assert.ok(bikeProject.html.includes('hitStopTimer'));
  assert.ok(bikeProject.html.includes('isBikeTheme'));

  const dragonProject = synthesizeUniversalProject(
    {
      prompt: 'Dragon knight sword survival quest',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    bikeProject.projectState
  );
  assert.equal(dragonProject.projectState.subArchetype, 'zombie_survival');
  assert.ok(dragonProject.html.includes('isDragonEnemy'));

  const boatState = parseUniversalPrompt('Pirate ship sea treasure adventure', 'threejs', 'game', 'Balanced');
  const boatSlots = deriveAssetQueriesForState(boatState);
  assert.ok(boatSlots.some((s) => s.queries.some((q) => /boat|ship/i.test(q))));

  const bikeSlots = deriveAssetQueriesForState(bikeProject.projectState);
  assert.ok(bikeSlots.some((s) => s.queries.some((q) => /motorcycle|ducati|sportbike/i.test(q))));

  const dragonSlots = deriveAssetQueriesForState(dragonProject.projectState);
  assert.ok(dragonSlots.some((s) => s.slot === 'enemy' && s.queries.some((q) => /dragon/i.test(q))));

  const lampCandidate = {
    id: 'lamp1',
    source: 'sketchfab' as const,
    name: 'street lamp',
    author: 'a',
    license: 'cc',
    thumbnailUrl: null,
    viewerUrl: null,
    vertexCount: 400,
    faceCount: 400,
    downloadable: true,
    isFree: true as const,
    tags: ['street', 'lowpoly'],
  };
  const characterCandidate = {
    ...lampCandidate,
    id: 'hero1',
    name: 'Male Action Character Low Poly',
    tags: ['character', 'male'],
  };
  assert.ok(scoreSketchfabCandidateForSlot(lampCandidate, 'male character low poly', 'hero') < -100);
  assert.ok(scoreSketchfabCandidateForSlot(characterCandidate, 'male character low poly', 'hero') > 50);
});

test('AAA Three.js generator outputs valid JS syntax, PBR textures, articulated skeleton rigs, vehicles, VFX, and HUD without backdrop-filter', () => {
  const prompts = [
    'GTA 6 open world crime city with police chase and sports cars',
    'Samurai sword fighter arena 3D with combo attacks',
    'FPS futuristic tactical sniper shooter arena',
    'Jurassic dinosaur forest survival adventure',
  ];

  for (const prompt of prompts) {
    const proj = synthesizeUniversalProject({
      prompt,
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    });
    const html = proj.html;

    // Zero backdrop-filter over WebGL canvas & zero TODO placeholders
    assert.equal(html.includes('backdrop-filter'), false, `backdrop-filter found for: ${prompt}`);
    assert.equal(/\/\/\s*TODO|rest of code here/i.test(html), false, `placeholder found for: ${prompt}`);

    // Required AAA subsystems
    for (const token of [
      'EffectComposer',
      'UnrealBloomPass',
      'OutputPass',
      'makePbrTextureSet',
      'heightCanvasToNormalCanvas',
      'normalMap',
      'roughnessMap',
      'buildArticulatedHumanoid',
      'updateHumanoidRig',
      'ambientPedestrians',
      'ambientTraffic',
      'frontSteerPivots',
      'doorPivot',
      'spawnExplosion',
      'spawnWorldPopup',
      'pause-screen',
      'hud-hp-ghost',
      'hud-armor-fill',
      'danger-vignette',
      'jump-btn',
      'sprint-btn',
      'aim-btn',
    ]) {
      assert.ok(html.includes(token), `Missing "${token}" for prompt: ${prompt}`);
    }

    // Extract inline module script and validate JS syntax parses cleanly
    const match = html.match(/<script type="module">([\s\S]*?)<\/script>/);
    assert.ok(match && match[1].length > 5000, `Missing module script for: ${prompt}`);
    const strippedBody = match[1].replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '');
    assert.doesNotThrow(() => {
      new Function(strippedBody);
    }, `JS syntax error in synthesized game for: ${prompt}`);
  }
});

test('Zero-settings auto-detection switches cleanly across 3D, 2D, and Web Apps with distinct tailored backgrounds', () => {
  const sequence = [
    { prompt: 'GTA 6 open world crime city', expectEngine: 'threejs', expectSub: 'open_world_gta' },
    { prompt: 'Weather forecast app', expectEngine: 'webapp', expectSub: 'weather' },
    { prompt: 'Tic tac toe game', expectEngine: 'webapp', expectSub: 'tic_tac_toe' },
    { prompt: 'Music player with playlist', expectEngine: 'webapp', expectSub: 'music_player' },
    { prompt: 'BMI and EMI loan calculator', expectEngine: 'webapp', expectSub: 'bmi_calc' },
    { prompt: 'Memory card match game', expectEngine: 'webapp', expectSub: 'memory_match' },
    { prompt: 'Analog world clock app', expectEngine: 'webapp', expectSub: 'clock_app' },
    { prompt: 'Typing speed WPM test', expectEngine: 'webapp', expectSub: 'typing_test' },
    { prompt: 'Color palette and gradient picker', expectEngine: 'webapp', expectSub: 'color_studio' },
    { prompt: 'Italian restaurant menu website', expectEngine: 'webapp', expectSub: 'portfolio_site' },
    { prompt: '2D supercar highway racing', expectEngine: 'canvas2d', expectSub: 'supercar' },
    { prompt: 'Pirate ship ocean battle 3D', expectEngine: 'threejs', expectSub: 'sandbox_world' },
  ];

  let prevState = null;
  const webAppBgs = new Set<string>();

  for (const step of sequence) {
    const res = synthesizeUniversalProject(
      { prompt: step.prompt, engine: 'auto', creationKind: 'auto', difficulty: 'Balanced' },
      prevState
    );
    assert.equal(res.engine, step.expectEngine, `Wrong engine for "${step.prompt}"`);
    assert.equal(res.projectState.subArchetype, step.expectSub, `Wrong subArchetype for "${step.prompt}"`);
    assert.equal(/TODO|rest of code here/i.test(res.html), false);
    assert.equal(res.html.includes('backdrop-filter'), false);

    if (res.engine === 'webapp') {
      const bgMatch = res.html.match(/--nx-body-bg:\s*([^;]+);/) || res.html.match(/body\s*\{[\s\S]*?background:\s*([^;]+);/);
      assert.ok(bgMatch && bgMatch[1], `Missing body background for "${step.prompt}"`);
      webAppBgs.add(bgMatch[1].trim());
      // Verify inline scripts parse cleanly
      const scripts = Array.from(res.html.matchAll(/<script>([\s\S]*?)<\/script>/g));
      assert.ok(scripts.length >= 1);
      for (const s of scripts) {
        assert.doesNotThrow(() => new Function(s[1]), `JS syntax error in webapp "${step.prompt}"`);
      }
    } else if (res.engine === 'canvas2d') {
      const scripts = Array.from(res.html.matchAll(/<script>([\s\S]*?)<\/script>/g));
      assert.ok(scripts.length >= 1);
      assert.doesNotThrow(() => new Function(scripts[0][1]), `JS syntax error in 2D "${step.prompt}"`);
    }

    prevState = res.projectState;
  }

  // Ensure apps don't all share the exact same flat background
  assert.ok(webAppBgs.size >= 6, `Expected at least 6 distinct web app backgrounds, got ${webAppBgs.size}`);

  // Distinct 2D backgrounds: racing asphalt vs space nebula vs neon grid
  const race2d = synthesizeUniversalProject({ prompt: '2D car racing', engine: 'auto', creationKind: 'auto' });
  const space2d = synthesizeUniversalProject({ prompt: '2D space alien shooter', engine: 'auto', creationKind: 'auto' });
  assert.notEqual(
    race2d.html.match(/"bgTop":"([^"]+)"/)?.[1],
    space2d.html.match(/"bgTop":"([^"]+)"/)?.[1]
  );

  // Distinct 3D biome sky/ground palettes: coastal pirate vs colosseum samurai vs GTA sunset
  const coastal3d = synthesizeUniversalProject({ prompt: 'Pirate ship coastal ocean 3D', engine: 'auto', creationKind: 'auto' });
  const samurai3d = synthesizeUniversalProject({ prompt: 'Samurai sword colosseum 3D', engine: 'auto', creationKind: 'auto' });
  const coastalSky = coastal3d.html.match(/"skyTop":"([^"]+)"/)?.[1];
  const samuraiSky = samurai3d.html.match(/"skyTop":"([^"]+)"/)?.[1];
  assert.ok(coastalSky && samuraiSky);
  assert.notEqual(coastalSky, samuraiSky);
});

test('3D generator prevents duck boxes, buried plaza shadows, duplicate JUMP buttons, overlapping toasts, and external GLB dependencies', () => {
  const gtaProj = synthesizeUniversalProject({
    prompt: 'GTA 6 open world vice city',
    engine: 'threejs',
    creationKind: 'game',
  });
  const html = gtaProj.html;

  // Articulated joints (pelvis, shoulderL, elbowL, kneeL) + radial contact shadow + flush center plaza
  assert.ok(html.includes('deltoid'));
  assert.ok(html.includes('elbowL'));
  assert.ok(html.includes('kneeL'));
  assert.ok(html.includes('contactShadowTex'));
  assert.ok(html.includes('centerPlaza.position.set(0, 0.015, 0)'));

  // Safe-area prompt-toast positioned cleanly above thumbstick & ergonomic bottom-right arc
  assert.ok(html.includes('bottom: calc(150px + env(safe-area-inset-bottom, 0px))'));
  assert.ok(html.includes('@media (max-width: 560px)'));
  assert.ok(html.includes('bottom: calc(134px + env(safe-area-inset-bottom, 0px))'));
  assert.ok(html.includes('aria-label="Toggle Sound"'));

  // Modular Sketchfab GLB loader + Draco + postMessage bridge + fixed -Z procedural car hood alignment
  assert.ok(html.includes('GLTFLoader'));
  assert.ok(html.includes('DRACOLoader'));
  assert.ok(html.includes('cGeo.rotateY(-Math.PI / 2)'));
  assert.ok(html.includes('NEXORA_REQUEST_GLB_ASSETS'));
  assert.equal(/sketchfab\.com/i.test(html), false);

  // Survival/parkour runner with JUMP primary action never renders two JUMP buttons in HTML
  const runnerProj = synthesizeUniversalProject({
    prompt: 'Parkour obstacle survival runner 3D',
    engine: 'threejs',
    creationKind: 'game',
  });
  const jumpButtons = runnerProj.html.match(/>JUMP<\/button>/g) || [];
  assert.equal(jumpButtons.length, 1, `Expected single JUMP button, found ${jumpButtons.length}`);
});

test('Multi-file folder architecture separates HTML, CSS, JS modules cleanly and re-assembles for Preview + ZIP export', async () => {
  // 1. Extension language mapping
  assert.equal(inferEngineLanguageFromPath('styles/main.css', 'threejs'), 'css');
  assert.equal(inferEngineLanguageFromPath('src/characterRig.js', 'threejs'), 'javascript');
  assert.equal(inferEngineLanguageFromPath('src/app.ts', 'webapp'), 'typescript');

  // 2. Three.js 3D project emits modular folders & ES modules
  const gta = synthesizeUniversalProject({
    prompt: 'GTA 6 open world vice city',
    engine: 'threejs',
    creationKind: 'game',
  });
  const gtaPaths = gta.files.map((f) => f.path);
  for (const expected of [
    'index.html',
    'styles/main.css',
    'src/config.js',
    'src/pbrTextures.js',
    'src/characterRig.js',
    'src/glbLoader.js',
    'src/audio.js',
    'src/vfx.js',
    'src/main.js',
    'package.json',
  ]) {
    assert.ok(gtaPaths.includes(expected), `Missing modular 3D file: ${expected}`);
  }

  // Every Three.js .js module parses cleanly when ES module syntax is stripped
  const stripModule = (code: string) =>
    code
      .replace(/^\s*import\s+(?:type\s+)?[\w*\s{},$]+\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
      .replace(/^\s*export\s+(?:default\s+)?(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '')
      .replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
  for (const f of gta.files.filter((x) => x.path.endsWith('.js'))) {
    assert.doesNotThrow(() => new Function(stripModule(f.content)), `Syntax error in ${f.path}`);
  }

  // Folder grouping creates '/', 'styles', and 'src' groups
  const groups = groupFilesByFolder(gta.files);
  const groupNames = groups.map((g) => g.folder);
  assert.ok(groupNames.includes('/'));
  assert.ok(groupNames.includes('styles'));
  assert.ok(groupNames.includes('src'));

  // 3. Editing CSS or JS re-assembles cleanly into runnable HTML
  const editedFiles = gta.files.map((f) =>
    f.path === 'styles/main.css'
      ? { ...f, content: `${f.content}\n/* live-edit-marker */` }
      : f
  );
  const reassembled = assembleModularFilesToHtml(editedFiles);
  assert.ok(reassembled.includes('/* live-edit-marker */'));
  assert.ok(reassembled.includes('makePbrTextureSet'));

  // 4. WebApp and Canvas 2D also produce separated folders & working JS logic
  const webProj = synthesizeUniversalProject({
    prompt: 'SaaS analytics dashboard website',
    engine: 'webapp',
    creationKind: 'webapp',
  });
  const webPaths = webProj.files.map((f) => f.path);
  assert.ok(webPaths.includes('index.html'));
  assert.ok(webPaths.includes('styles/main.css'));
  assert.ok(webPaths.some((p) => p.startsWith('src/') && p.endsWith('.js')));

  const game2d = synthesizeUniversalProject({
    prompt: '2D neon arcade space shooter',
    engine: 'canvas2d',
    creationKind: 'game2d',
  });
  const paths2d = game2d.files.map((f) => f.path);
  assert.ok(paths2d.includes('index.html'));
  assert.ok(paths2d.includes('styles/arcade.css'));
  assert.ok(paths2d.includes('src/game.js'));

  // 5. ZIP archive builder outputs valid PKZIP binary header (PK\x03\x04)
  const zipBlob = buildProjectZipBlob(gta.files);
  assert.ok(zipBlob.size > 10000);
  const headerBytes = new Uint8Array(await zipBlob.slice(0, 4).arrayBuffer());
  assert.deepEqual(Array.from(headerBytes), [0x50, 0x4b, 0x03, 0x04]);
});

test('3D world upgrade emits seamless fBm textures, volumetric cloud sky, distant mountains, stepped towers, and mobile HUD', () => {
  const forest = synthesizeUniversalProject({
    prompt: 'Survival forest cabin escape with zombie enemies 3D',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  const worldFile = forest.files.find((f) => f.path === 'src/world.js');
  const texFile = forest.files.find((f) => f.path === 'src/pbrTextures.js');
  const cssFile = forest.files.find((f) => f.path === 'styles/main.css');
  assert.ok(worldFile, 'Expected src/world.js module');
  assert.ok(texFile, 'Expected src/pbrTextures.js module');
  assert.ok(cssFile, 'Expected styles/main.css');

  assert.ok(worldFile.content.includes('groundHeightAt'));
  assert.ok(worldFile.content.includes('buildSteppedTower'));
  assert.ok(worldFile.content.includes('buildSculptedTree'));
  assert.ok(worldFile.content.includes('createWorldEnvironment'));
  assert.ok(texFile.content.includes('makeTileableNoise'));
  assert.ok(cssFile.content.includes('@media (max-width: 560px)'));
  assert.ok(!cssFile.content.includes('backdrop-filter'));

  // No duplicate JUMP buttons on survival runner
  const jumpMatches = forest.html.match(/>JUMP<\/button>/g) || [];
  assert.ok(jumpMatches.length <= 1, `Expected at most 1 JUMP button, found ${jumpMatches.length}`);
});

test('Full-stack Express + SQLite generator emits complete server/db/frontend architecture and injects preview API bridge', () => {
  const fsRes = synthesizeUniversalProject({
    prompt: 'Build a full-stack Express REST API and SQLite booking and inventory web app',
    engine: 'webapp',
    creationKind: 'webapp',
    difficulty: 'Balanced',
  });
  assert.equal(fsRes.engine, 'webapp');
  assert.equal(fsRes.projectState.isFullStack, true);
  assert.equal(fsRes.projectState.subArchetype, 'fullstack_app');

  const paths = fsRes.files.map((f) => f.path);
  for (const expected of [
    'index.html',
    'styles/main.css',
    'src/app.js',
    'server/app.js',
    'server/db.js',
    'db/schema.sql',
    'package.json',
    'README.md',
  ]) {
    assert.ok(paths.includes(expected), `Missing full-stack file: ${expected}`);
  }

  const pkgFile = fsRes.files.find((f) => f.path === 'package.json');
  assert.ok(pkgFile && pkgFile.content.includes('better-sqlite3') && pkgFile.content.includes('node server/app.js'));
  const schemaFile = fsRes.files.find((f) => f.path === 'db/schema.sql');
  assert.ok(schemaFile && /CREATE TABLE IF NOT EXISTS/i.test(schemaFile.content));
  const serverFile = fsRes.files.find((f) => f.path === 'server/app.js');
  assert.ok(serverFile && serverFile.content.includes('/api/health') && serverFile.content.includes('express'));

  // Preview HTML bundles the live /api/ SQLite bridge, while splitHtmlIntoModularFiles strips the preview shim cleanly
  assert.ok(fsRes.html.includes('id="nx-api-bridge"'));
  assert.ok(fsRes.html.includes('sqlite-preview'));
  assert.ok(fsRes.html.includes('theme-toggle'));
  assert.ok(fsRes.html.includes('mobile-filter-toggle'));
  assert.ok(fsRes.html.includes('skeleton-row'));
  assert.ok(fsRes.html.includes('toast-stack'));
  assert.equal(/\bonclick\s*=/i.test(fsRes.html), false);
  const splitBack = splitHtmlIntoModularFiles(fsRes.html, {
    engine: 'webapp',
    creationKind: 'webapp',
    title: fsRes.title,
  });
  const splitHtml = splitBack.find((f) => f.path === 'index.html')?.content || '';
  assert.ok(!splitHtml.includes('id="nx-api-bridge"'));

  // Also test public/index.html resolution in assembleModularFilesToHtml
  const publicAssembled = assembleModularFilesToHtml([
    { path: 'public/index.html', language: 'html', content: '<!DOCTYPE html><html><head><link rel="stylesheet" href="styles/app.css"></head><body><h1>Public</h1><script src="app.js"></script></body></html>' },
    { path: 'public/styles/app.css', language: 'css', content: 'body{color:#fff;}' },
    { path: 'public/app.js', language: 'javascript', content: 'console.log("ok");' },
    { path: 'db/schema.sql', language: 'sql', content: 'CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, title TEXT);' },
  ]);
  assert.ok(publicAssembled.includes('body{color:#fff;}'));
  assert.ok(publicAssembled.includes('console.log("ok");'));
  assert.ok(publicAssembled.includes('id="nx-api-bridge"'));
});

test('Photorealistic showcase website renders 3-zone navbar, light/dark theme toggle, mobile drawer, inline SVG artwork, and zero inline onclick', () => {
  const site = synthesizeUniversalProject({
    prompt: 'Create a fine dining restaurant website with tasting menu, chef showcase, and reservation drawer',
    engine: 'webapp',
    creationKind: 'webapp',
    difficulty: 'Balanced',
  });
  assert.equal(site.engine, 'webapp');
  assert.ok(site.html.includes('Outfit'));
  assert.ok(site.html.includes('Plus Jakarta Sans'));
  assert.ok(site.html.includes('tabular-nums'));
  assert.ok(site.html.includes('nav-toggle'));
  assert.ok(site.html.includes('mobile-drawer'));
  assert.ok(site.html.includes('theme-toggle-desktop'));
  assert.ok(site.html.includes('__nxToast'));
  assert.ok(site.html.includes('<svg'));
  assert.equal(/\bonclick\s*=/i.test(site.html), false);
  assert.ok(!/https?:\/\/images\.unsplash\.com/i.test(site.html));
});

test('Canvas 2D engine includes safe-area icon HUD, Pause overlay, Dash control, hit-stop, and popups without backdrop-filter', () => {
  const shooter2d = synthesizeUniversalProject({
    prompt: '2D neon arcade space shooter',
    engine: 'canvas2d',
    creationKind: 'game2d',
  });
  assert.ok(shooter2d.html.includes('pause-btn'));
  assert.ok(shooter2d.html.includes('dash-btn'));
  assert.ok(shooter2d.html.includes('hitStop'));
  assert.ok(shooter2d.html.includes('popups'));
  assert.ok(shooter2d.html.includes('env(safe-area-inset-'));
  assert.equal(shooter2d.html.includes('backdrop-filter'), false);
});

test('3D games use sculpted procedural geometry, winding S-curve roads, water shaders, particle fields, and distinct world maps', () => {
  // 1. Supercar racing uses S-curve roadCenterX + makeStreetCar rivals (zero 2-box rival) + shaders/particles
  const racing = synthesizeUniversalProject({
    prompt: 'Cyberpunk supercar highway racing with rain',
    engine: 'threejs',
    creationKind: 'game',
  });
  assert.ok(racing.html.includes('roadCenterX'));
  assert.ok(racing.html.includes('applyWaterWaveShader'));
  assert.ok(racing.html.includes('atmoPoints'));
  assert.ok(racing.html.includes('godRays'));
  assert.ok(racing.html.includes('makeStreetCar'));
  assert.equal(racing.html.includes('BoxGeometry(1.75, 0.54, 3.7)'), false);

  // 2. GTA layout variants + buildDistrictLandmark + curved gateway archways
  const gtaA = synthesizeUniversalProject({
    prompt: 'GTA 6 Coastal Harbor City open world',
    engine: 'threejs',
    creationKind: 'game',
  });
  const gtaB = synthesizeUniversalProject({
    prompt: 'Neon Monorail Vice Metro open world heist',
    engine: 'threejs',
    creationKind: 'game',
  });
  assert.ok(gtaA.html.includes('buildDistrictLandmark'));
  assert.ok(gtaA.html.includes('gtaLayoutStyle'));
  assert.notEqual(gtaA.html, gtaB.html);

  // 3. Dragon colosseum uses fluted circular arena & sculpted Lathe/Tube/Extrude dragon
  const dragon = synthesizeUniversalProject({
    prompt: 'Medieval knight dragon colosseum battle 3D',
    engine: 'threejs',
    creationKind: 'game',
  });
  assert.ok(dragon.html.includes('LatheGeometry'));
  assert.ok(dragon.html.includes('TubeGeometry'));
  assert.ok(dragon.html.includes('ExtrudeGeometry'));
  assert.ok(dragon.html.includes('isDragonEnemy'));
  assert.ok(dragon.html.includes('colosseum'));

  // 4. Survival forest spawns winding water stream + multi-trunk trees
  const forest = synthesizeUniversalProject({
    prompt: 'Wilderness forest zombie survival quest',
    engine: 'threejs',
    creationKind: 'game',
  });
  assert.ok(forest.html.includes('waterTimeUniform'));
  assert.ok(forest.html.includes('groundHeightAt'));
});

test('Website builder creates genuinely distinct themes, palettes, light/dark modes, and full-bleed layouts per domain', () => {
  const bistro = synthesizeUniversalProject({
    prompt: 'Saffron Bistro Michelin fine dining restaurant menu & reservation website',
    engine: 'webapp',
    creationKind: 'webapp',
  });
  const watch = synthesizeUniversalProject({
    prompt: 'Obsidian Titanium Luxury Watchmaker Boutique website',
    engine: 'webapp',
    creationKind: 'webapp',
  });
  const arch = synthesizeUniversalProject({
    prompt: 'Swiss Minimal Architecture & Interior Design Studio portfolio website',
    engine: 'webapp',
    creationKind: 'webapp',
  });
  const spa = synthesizeUniversalProject({
    prompt: 'Verbena Botanical Skincare & Organic Wellness Spa website',
    engine: 'webapp',
    creationKind: 'webapp',
  });
  const saas = synthesizeUniversalProject({
    prompt: 'Vortex Cloud AI Developer API SaaS Landing Page',
    engine: 'webapp',
    creationKind: 'webapp',
  });

  assert.ok(bistro.html.includes('site-editorial_culinary'));
  assert.ok(bistro.html.includes('data-theme="light"'));
  assert.ok(bistro.html.includes('Fraunces'));

  assert.ok(watch.html.includes('site-obsidian_luxe'));
  assert.ok(watch.html.includes('data-theme="dark"'));
  assert.ok(watch.html.includes('Cormorant Garamond'));

  assert.ok(arch.html.includes('site-swiss_brutalist'));
  assert.ok(arch.html.includes('data-theme="light"'));
  assert.ok(arch.html.includes('Syne'));

  assert.ok(spa.html.includes('site-botanical_organic'));
  assert.ok(spa.html.includes('data-theme="light"'));

  assert.ok(saas.html.includes('site-cyber_bento'));

  // No two distinct sites share the exact same hero body & initial background variable
  const getActiveBg = (html: string) => {
    const mode = html.match(/data-theme="(light|dark)"/)?.[1] || 'dark';
    const block =
      mode === 'light'
        ? html.split('html[data-theme="light"]')[1] || ''
        : html.split('html[data-theme="light"]')[0] || '';
    return block.match(/--nx-body-bg:\s*([^;]+);/)?.[1]?.trim();
  };
  const bgs = new Set([getActiveBg(bistro.html), getActiveBg(watch.html), getActiveBg(arch.html), getActiveBg(spa.html), getActiveBg(saas.html)].filter(Boolean));
  assert.ok(bgs.size >= 4, `Expected at least 4 distinct base backgrounds, got ${bgs.size}`);

  // All 5 use zero external raster image links, zero inline onclick, and zero legacy .shell card
  for (const res of [bistro, watch, arch, spa, saas]) {
    assert.equal(/\bonclick\s*=/i.test(res.html), false);
    assert.equal(res.html.includes('<div class="shell">'), false);
    assert.ok(res.html.includes('nav-toggle'));
    assert.ok(res.html.includes('theme-toggle-desktop'));
  }
});

test('connected AI models (Atomos, Muranyi 3.2, Muranyi Fast, GPT, Claude, Kimi, Fable 5) resolve with proper capabilities and studio dispatch routing', () => {
  const atomos = getModelSpec('atomos');
  assert.equal(atomos.id, 'atomos-flagship');
  assert.equal(atomos.provider, 'tesana');
  assert.match(atomos.tagline, /Tesana's flagship model/i);

  const muranyiBalanced = getModelSpec('muranyi-3.2');
  assert.equal(muranyiBalanced.provider, 'muranyi');
  assert.match(muranyiBalanced.tagline, /Balanced game generation/i);

  const muranyiFast = getModelSpec('muranyi-fast');
  assert.equal(muranyiFast.provider, 'muranyi');
  assert.match(muranyiFast.tagline, /Fast edits/i);

  const gpt = getModelSpec('gpt');
  assert.equal(gpt.id, 'gpt-4o');
  assert.equal(gpt.provider, 'openai');
  assert.match(gpt.tagline, /Language\/code generation/i);

  const claude = getModelSpec('claude');
  assert.equal(claude.id, 'claude-sonnet-4-20250514');
  assert.equal(claude.provider, 'anthropic');
  assert.match(claude.tagline, /AI coding/i);

  const kimi = getModelSpec('kimi');
  assert.equal(kimi.id, 'kimi-k2');
  assert.equal(kimi.provider, 'moonshot');

  const fable = getModelSpec('fable-5');
  assert.equal(fable.provider, 'fable');
  assert.match(fable.tagline, /AI reasoning/i);
  assert.match(fable.tagline, /Third-party technical breakdown/i);

  const studioModels = getStudioModelSpecs();
  assert.ok(studioModels.some((m) => m.id === 'muranyi-3.2'));
  assert.ok(studioModels.some((m) => m.id === 'muranyi-fast'));
  assert.ok(studioModels.some((m) => m.id === 'atomos-flagship'));
  assert.ok(studioModels.some((m) => m.id === 'kimi-k2'));
  assert.ok(studioModels.some((m) => m.id === 'fable-5'));

  const autoNew = resolveStudioDispatchProfile('auto', false);
  assert.equal(autoNew.model.id, 'muranyi-3.2');
  assert.equal(autoNew.speedMode, 'quality');

  const autoEdit = resolveStudioDispatchProfile('auto', true);
  assert.equal(autoEdit.model.id, 'muranyi-fast');
  assert.equal(autoEdit.speedMode, 'fast');

  const explicitFable = resolveStudioDispatchProfile('fable-5', true);
  assert.equal(explicitFable.model.id, 'fable-5');
  assert.equal(explicitFable.speedMode, 'quality');
});

test('Sketchfab auto-resolve rejects toy/blocky/pack models and showcase 3D websites embed nx-inline-3d without fullscreen takeover', () => {
  const toyCar = {
    id: 'toy1',
    source: 'sketchfab' as const,
    name: 'PSX Low Poly Car Blockbench Toy',
    author: 'toy',
    license: 'cc',
    thumbnailUrl: null,
    viewerUrl: null,
    vertexCount: 240,
    faceCount: 210,
    downloadable: true,
    isFree: true as const,
    tags: ['psx', 'blockbench', 'lowpoly', 'car'],
  };
  const realCar = {
    id: 'real1',
    source: 'sketchfab' as const,
    name: 'Lamborghini Aventador SVJ 3D PBR',
    author: 'studio',
    license: 'cc',
    thumbnailUrl: null,
    viewerUrl: null,
    vertexCount: 28000,
    faceCount: 24000,
    downloadable: true,
    isFree: true as const,
    tags: ['lamborghini', 'supercar', 'sports', 'pbr'],
  };
  const wheelOnly = {
    ...realCar,
    id: 'wheel1',
    name: 'Sports Car Wheel Rim Tire',
  };
  assert.ok(
    scoreSketchfabCandidateForSlot(realCar, 'lamborghini sports car 3d', 'vehicle') >
      scoreSketchfabCandidateForSlot(toyCar, 'lamborghini sports car 3d', 'vehicle') + 40
  );
  assert.ok(scoreSketchfabCandidateForSlot(wheelOnly, 'lamborghini sports car 3d', 'vehicle') < -100);

  // Showcase 3D storefront website supports Sketchfab queries + inline 3D stage without fixed fullscreen canvas CSS bug
  const showroomState = parseUniversalPrompt('Luxury supercar showroom e-commerce website', 'webapp', 'webapp', 'Balanced');
  const showroomSlots = deriveAssetQueriesForState(showroomState);
  assert.ok(showroomSlots.some((s) => s.slot === 'prop' || s.slot === 'vehicle'));

  const showroomProj = synthesizeUniversalProject({
    prompt: 'Luxury supercar showroom e-commerce website',
    engine: 'webapp',
    creationKind: 'webapp',
  });
  assert.ok(showroomProj.html.includes('nx-showcase-canvas'));
  assert.ok(showroomProj.html.includes('class="nx-inline-3d"'));
  assert.ok(showroomProj.html.includes('NEXORA_INJECT_GLB_ASSETS'));
  const wrappedShowroom = injectPreviewSafetyWrapper(showroomProj.html);
  assert.equal(wrappedShowroom.includes('id="nx-boot-guard"'), false);
  assert.ok(wrappedShowroom.includes('canvas:not(.gta-minimap):not(.nx-inline-3d)'));
});

test('game upgrade detection preserves genre, world biome, and title across English/Hinglish upgrades', () => {
  const initialRacing = parseUniversalPrompt(
    'Create a coastal Lamborghini supercar street racing game',
    'threejs',
    'game',
    'Balanced'
  );
  assert.equal(initialRacing.category, 'racing');
  assert.equal(initialRacing.worldBiome, 'coastal');

  assert.equal(isIncrementalTweakPrompt('game upgrade karo', initialRacing), true);
  assert.equal(isIncrementalTweakPrompt('isme rain aur nitro add karo', initialRacing), true);
  assert.equal(isIncrementalTweakPrompt('upgrade this game with better graphics and neon night', initialRacing), true);
  assert.equal(isIncrementalTweakPrompt('Make a new minecraft zombie game', initialRacing), false);

  const upgraded = synthesizeUniversalProject(
    {
      prompt: 'game upgrade karo with rain and turbo nitro',
      engine: 'threejs',
      creationKind: 'game',
      difficulty: 'Balanced',
    },
    initialRacing
  );
  assert.equal(upgraded.projectState.category, initialRacing.category);
  assert.equal(upgraded.projectState.subArchetype, initialRacing.subArchetype);
  assert.equal(upgraded.projectState.worldBiome, 'coastal');
  assert.equal(upgraded.projectState.weather, 'rain');
  assert.equal(upgraded.title, initialRacing.title);
});

test('credit pricing rules enforce 5 credits per app/upgrade, 10 credits per 100 chats, ₹2 per 10 credits, and 0 credits for editing & blender', () => {
  assert.equal(CREDIT_PACKS[0].credits, 10);
  assert.equal(CREDIT_PACKS[0].priceInr, 2);

  // 5 credits per app/game generation; video generation scales at 5 credits per 30s
  assert.equal(getToolCreditCostTenths('game'), APP_GEN_COST_TENTHS);
  assert.equal(getToolCreditCostTenths('video'), 50);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 30 }), 50);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 60 }), 100);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 120 }), 200);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 15 }), 25);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 10 }), 17);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 9 }), 15);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 8 }), 13);
  assert.equal(getToolCreditCostTenths('video', { durationSeconds: 5 }), 8);
  assert.equal(formatCredits(APP_GEN_COST_TENTHS), '5');

  // 10 credits = 100 chats -> 0.1 credit per chat (1 tenth)
  assert.equal(getToolCreditCostTenths('chat'), CHAT_COST_TENTHS);
  assert.equal(formatCredits(CHAT_COST_TENTHS), '0.1');
  assert.equal(Math.floor(100 / getToolCreditCostTenths('chat')), 100);

  // Editing Studio and Blender are strictly exempt (0 credits)
  assert.equal(getToolCreditCostTenths('editor'), 0);
  assert.equal(getToolCreditCostTenths('prisma3d'), 0);
  assert.equal(getToolCreditCostTenths('game', { engine: 'blender' }), 0);

  // Ban / suspension expiry checks
  const futureBan = Date.now() + 86_400_000;
  const expiredBan = Date.now() - 10_000;
  assert.equal(isAccountCurrentlyBanned(futureBan), true);
  assert.equal(isAccountCurrentlyBanned(-1), true);
  assert.equal(isAccountCurrentlyBanned(expiredBan), false);
  assert.equal(isAccountCurrentlyBanned(null), false);
  assert.match(formatBanStatusLabel(futureBan, 'Abuse'), /suspended until/i);
  assert.match(formatBanStatusLabel(-1), /permanently suspended/i);
});
test('custom credit purchase clamping and INR calculation handle min, custom, and max credits cleanly', () => {
  assert.equal(clampPurchaseCredits(0), MIN_PURCHASE_CREDITS);
  assert.equal(clampPurchaseCredits(-50), MIN_PURCHASE_CREDITS);
  assert.equal(clampPurchaseCredits(500), 500);
  assert.equal(clampPurchaseCredits(999999), MAX_PURCHASE_CREDITS);

  assert.equal(calculateCreditsPriceInr(10), 2);
  assert.equal(calculateCreditsPriceInr(25), 5);
  assert.equal(calculateCreditsPriceInr(500), 100);
  assert.equal(calculateCreditsPriceInr(10000), 2000);
  assert.equal(formatInrAmount(100), '100');
  assert.equal(formatInrAmount(2.2), '2.2');
});

test('formatApiErrorMessage preserves non-Gemini authorization and Vercel protection errors', () => {
  assert.equal(
    formatApiErrorMessage(401, 'Admin authentication required.'),
    'Admin authentication required.'
  );
  assert.equal(
    formatApiErrorMessage(403, 'Authorization unsuccessful for this account.'),
    'Authorization unsuccessful for this account.'
  );
  assert.match(
    formatApiErrorMessage(401, '<!doctype html><title>Authentication Required - Vercel</title>'),
    /Vercel Deployment Protection/i
  );
  assert.match(
    formatApiErrorMessage(403, 'PERMISSION_DENIED: API key not valid'),
    /Settings > Secrets/
  );
});

test('unlimited owner account rules recognize arryanprratap@gmail.com and format Unlimited labels cleanly', () => {
  assert.ok(UNLIMITED_CREDIT_EMAILS.includes('arryanprratap@gmail.com'));
  assert.equal(isUnlimitedCreditEmail('arryanprratap@gmail.com'), true);
  assert.equal(isUnlimitedCreditEmail('  ARRYANPRRATAP@GMAIL.COM  '), true);
  assert.equal(isUnlimitedCreditEmail('someone@gmail.com'), false);
  assert.equal(isUnlimitedCreditEmail(''), false);
  assert.equal(isUnlimitedCreditEmail(null), false);

  assert.equal(formatCreditBalanceLabel(150, true), 'Unlimited');
  assert.equal(formatCreditBalanceLabel(0, true), 'Unlimited');
  assert.equal(formatCreditBalanceLabel(150, false), '15');
  assert.equal(formatCreditBalanceLabel(149), '14.9');
});

test('Flow director produces multi-act progression, curved banking kinematics, and seamless scene extension', () => {
  const board = synthesizeLocalVideoStoryboard({
    topic: 'A neon sports car chases a glowing drone across rainy Tokyo streets',
    durationSeconds: 120,
    videoType: '3d_animation',
    style: 'Cinematic 3D',
    aspectRatio: '16:9',
    language: 'English',
  });

  assert.ok(board.scenes.length >= 4);
  assert.equal(board.qualityReport?.passed, true);
  assert.equal(board.qualityReport?.characterConsistent, true);

  // Consecutive scenes vary moods/cameraShots/props instead of repeating identical sets
  const shots = board.scenes.map((s) => s.cameraShot);
  assert.ok(new Set(shots).size >= 3);
  const narrations = board.scenes.map((s) => s.narration);
  assert.equal(new Set(narrations).size, narrations.length);

  // Curved S-arc interpolation produces tangent yaw + bank during mid-travel
  const hero = board.scenes[0].actors[0];
  const mid = interpolateActorTransform(hero, 0.5, board.scenes[0].biome, 4.0);
  const end = interpolateActorTransform(hero, 1.0, board.scenes[0].biome, 8.0);
  assert.ok(Number.isFinite(mid.yaw));
  assert.ok(typeof mid.bank === 'number');
  assert.ok(Math.hypot(end.x - hero.endPos[0], end.z - hero.endPos[1]) < 0.05);

  // Flow Extend Scene continues smoothly from ending coordinates and increments duration
  const extended = extendLocalVideoStoryboard(board, 15, 'Rocket boosters ignite into the tunnel');
  assert.equal(extended.scenes.length, board.scenes.length + 1);
  assert.equal(extended.totalDurationSeconds, board.totalDurationSeconds + 15);
  assert.equal(extended.scenes[extended.scenes.length - 1].actors[0].role, board.scenes[0].actors[0].role);
});

test('dance, party, and Roblox prompts get vibrant concert/cyber worlds and dance motion instead of generic village forest', () => {
  assert.equal(inferBiomeFromText('A dancing Roblox character'), 'indoor_studio');
  assert.equal(inferBiomeFromText('Roblox obby parkour world'), 'cyber_arena');
  assert.equal(inferMoodFromText('A dancing Roblox character', 'indoor_studio'), 'night_neon');

  const board = synthesizeLocalVideoStoryboard({
    topic: 'A dancing Roblox character',
    durationSeconds: 30,
    videoType: '3d_animation',
    style: 'Cinematic 3D',
    aspectRatio: '9:16',
    language: 'English',
  });
  assert.ok(board.scenes.length >= 2);
  assert.equal(board.scenes[0].biome, 'indoor_studio');
  assert.equal(board.scenes[0].mood, 'night_neon');
  assert.equal(board.scenes[0].actors[0].action, 'dance');

  const dragonBoard = synthesizeLocalVideoStoryboard({
    topic: 'Dragon Kingdom Quest',
    durationSeconds: 120,
    videoType: '3d_animation',
    style: 'Cinematic 3D',
    aspectRatio: '16:9',
    language: 'English',
  });
  assert.equal(dragonBoard.scenes[0].biome, 'fantasy_kingdom');
  assert.ok(dragonBoard.scenes[0].actors.some((a) => a.role === 'dragon'));
});

test('3D game synthesizer eliminates blocky sports balls, flat shooters, and boxy car splitters', () => {
  const soccer = synthesizeUniversalProject({
    prompt: 'Realistic 3D football soccer stadium match',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.ok(soccer.html.includes('SphereGeometry('));
  assert.ok(!soccer.html.includes('new THREE.IcosahedronGeometry(isCricket ? 0.26 : 0.45, 1)'));

  const shooter = synthesizeUniversalProject({
    prompt: 'First person sci-fi shooter mission',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.ok(shooter.html.includes('recvShape'));
  assert.ok(shooter.html.includes('opticFrame'));

  const gta = synthesizeUniversalProject({
    prompt: 'GTA open world street city chase',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.ok(gta.html.includes('splitterShape'));
  assert.ok(gta.html.includes('gtaCaseGeo'));
  assert.ok(!gta.html.includes('new THREE.BoxGeometry(1.76, 0.06, 0.32)'));
});

test('Cloud Auth grants unlimited credits and zero deductions for arryanprratap@gmail.com across login and snapshot restore', async () => {
  const app = express();
  app.use(express.json());
  registerCreditAndAdminRoutes(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    let authRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'arryanprratap@gmail.com',
        password: 'TestOwnerPass123!',
        displayName: 'Arryan',
      }),
    });
    if (authRes.status === 409) {
      authRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'arryanprratap@gmail.com',
          password: 'TestOwnerPass123!',
        }),
      });
    }
    assert.equal(authRes.status, 200);
    const regData = (await authRes.json()) as {
      user?: { uid: string; email: string };
      account?: { isUnlimited?: boolean };
      ledgerToken?: string;
    };
    assert.equal(regData.account?.isUnlimited, true);
    assert.ok(regData.ledgerToken);

    const consumeRes = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-nexora-ledger': regData.ledgerToken,
      },
      body: JSON.stringify({
        uid: regData.user?.uid,
        action: 'video',
        ledgerToken: regData.ledgerToken,
      }),
    });
    assert.equal(consumeRes.status, 200);
    const consumeData = (await consumeRes.json()) as {
      deductedTenths?: number;
      account?: { isUnlimited?: boolean };
    };
    assert.equal(consumeData.deductedTenths, 0);
    assert.equal(consumeData.account?.isUnlimited, true);

    const syncRes = await fetch(`${baseUrl}/api/account/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-nexora-ledger': regData.ledgerToken,
      },
      body: JSON.stringify({
        uid: regData.user?.uid,
        email: 'arryanprratap@gmail.com',
        displayName: 'Arryan',
        ledgerToken: regData.ledgerToken,
      }),
    });
    assert.equal(syncRes.status, 200);
    const syncData = (await syncRes.json()) as {
      account?: { isUnlimited?: boolean };
      ledgerToken?: string;
    };
    assert.equal(syncData.account?.isUnlimited, true);
    assert.ok(syncData.ledgerToken);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('inferVideoFormatFromText and synthesizeLocalVideoStoryboard support presentation_slideshow and shorts', () => {
  assert.equal(inferVideoFormatFromText('Create an investor pitch deck presentation slideshow', 'auto'), 'presentation_slideshow');
  assert.equal(inferVideoFormatFromText('Quarterly keynote slides on cloud growth', 'auto'), 'presentation_slideshow');
  assert.equal(inferVideoFormatFromText('Fast-paced YouTube Shorts reel about a neon robot chef', 'auto'), 'shorts');
  assert.equal(inferVideoFormatFromText('Viral TikTok clip in 9:16 vertical video', 'auto'), 'shorts');

  const slideDeck = synthesizeLocalVideoStoryboard({
    topic: 'AI cloud platform startup pitch presentation',
    durationSeconds: 60,
    videoType: 'presentation_slideshow',
    style: 'Educational 3D',
    aspectRatio: '16:9',
    language: 'English',
  });
  assert.equal(slideDeck.videoType, 'presentation_slideshow');
  assert.ok(slideDeck.scenes.length >= 5);
  assert.ok(slideDeck.scenes[0].title.startsWith('Slide 1'));
  assert.ok((slideDeck.scenes[0].keyPoints?.length ?? 0) >= 3);
  assert.equal(slideDeck.qualityReport?.passed, true);

  const shortsBoard = synthesizeLocalVideoStoryboard({
    topic: 'Robot chef speedrun taco reel',
    durationSeconds: 30,
    videoType: 'shorts',
    style: '3D Cartoon / Pixar',
    aspectRatio: '9:16',
    language: 'English',
  });
  assert.equal(shortsBoard.videoType, 'shorts');
  assert.equal(shortsBoard.aspectRatio, '9:16');
  assert.equal(shortsBoard.scenes.length, 4);
  assert.ok(shortsBoard.scenes[0].title.includes('HOOK'));
  assert.equal(shortsBoard.qualityReport?.passed, true);
});

test('POST /api/credits/consume deducts 5 credits for 30s video and 10 credits for 60s video', async () => {
  const app = express();
  app.use(express.json());
  registerCreditAndAdminRoutes(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const uid = `video_price_${Date.now()}`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `${uid}@example.com`,
        password: 'TestUserPass123!',
        displayName: 'VideoTester',
      }),
    });
    assert.equal(regRes.status, 200);
    const regData = (await regRes.json()) as {
      user: { uid: string };
      account: { creditTenths: number };
      ledgerToken: string;
    };
    assert.equal(regData.account.creditTenths, 150);

    // 30s video costs exact 5 credits (50 tenths) -> balance goes 150 -> 100
    const consume30Res = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: regData.user.uid,
        tool: 'video',
        durationSeconds: 30,
        ledgerToken: regData.ledgerToken,
      }),
    });
    assert.equal(consume30Res.status, 200);
    const consume30Data = (await consume30Res.json()) as {
      deductedTenths: number;
      account: { creditTenths: number };
      ledgerToken: string;
    };
    assert.equal(consume30Data.deductedTenths, 50);
    assert.equal(consume30Data.account.creditTenths, 100);

    // 60s video costs exact 10 credits (100 tenths) -> balance goes 100 -> 0
    const consume60Res = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: regData.user.uid,
        tool: 'video',
        durationSeconds: 60,
        ledgerToken: consume30Data.ledgerToken,
      }),
    });
    assert.equal(consume60Res.status, 200);
    const consume60Data = (await consume60Res.json()) as {
      deductedTenths: number;
      account: { creditTenths: number };
      ledgerToken: string;
    };
    assert.equal(consume60Data.deductedTenths, 100);
    assert.equal(consume60Data.account.creditTenths, 0);

    // Extra 30s video requires 5 credits (50 tenths) -> 402 Insufficient credits with 0 left
    const consumeExtraRes = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: regData.user.uid,
        tool: 'video',
        durationSeconds: 30,
        ledgerToken: consume60Data.ledgerToken,
      }),
    });
    assert.equal(consumeExtraRes.status, 402);
    const consumeExtraData = (await consumeExtraRes.json()) as { neededTenths: number };
    assert.equal(consumeExtraData.neededTenths, 50);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('sanitizeGeneratedScenes and local director preserve imagePrompt & imageUrl for Imagen Ken Burns playback', () => {
  const sanitized = sanitizeGeneratedScenes(
    [
      {
        id: 'shot_1',
        title: 'HOOK · Espresso Extraction',
        narration: 'Rich golden crema pours in dramatic close-up lighting.',
        imagePrompt: '9:16 macro studio photo of luxury espresso pulling golden crema, dark backdrop',
        imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
        durationSeconds: 8,
      },
    ],
    30,
    'Espresso commercial Short',
    'Cinematic 3D'
  );
  assert.equal(sanitized.length, 1);
  assert.equal(
    sanitized[0].imagePrompt,
    '9:16 macro studio photo of luxury espresso pulling golden crema, dark backdrop'
  );
  assert.equal(sanitized[0].imageUrl, 'data:image/png;base64,iVBORw0KGgo=');

  const deck = synthesizeLocalVideoStoryboard({
    topic: 'Renewable solar grid 2026 presentation',
    durationSeconds: 60,
    videoType: 'presentation_slideshow',
    style: 'Realistic 3D',
    aspectRatio: '16:9',
    language: 'English',
  });
  assert.ok(deck.scenes.every((s) => typeof s.imagePrompt === 'string' && s.imagePrompt.length > 20));
});

test('POST /api/video/scene-images resolves real Openverse photography, sends Bearer auth to gen.pollinations.ai?model=flux, and falls back offline to stick-figure-free editorial SVG', async () => {
  const server = http.createServer(serverApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const origGeminiKey = process.env.GEMINI_API_KEY;
  const origPollinationsKey = process.env.POLLINATIONS_API_KEY;
  const origFetch = globalThis.fetch;

  try {
    // 1. Offline / upstream blocked & no AI keys -> clean editorial SVG fallback (9:16) with no stick figures
    delete process.env.GEMINI_API_KEY;
    delete process.env.POLLINATIONS_API_KEY;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const noKeyRes = await origFetch(`${baseUrl}/api/video/scene-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aspectRatio: '9:16',
        style: 'Cinematic 3D',
        videoType: 'shorts',
        scenes: [
          { id: 'sc_ocean', title: 'Ocean Reef', prompt: 'Deep Pacific ocean reef and coral' },
          { id: 'sc_space', title: 'Orbit Launch', prompt: 'Rocket launch into deep space nebula' },
        ],
      }),
    });
    assert.equal(noKeyRes.status, 200);
    const noKeyData = (await noKeyRes.json()) as {
      images: Array<{ id: string; imageUrl: string; model: string }>;
      model: string;
    };
    assert.equal(noKeyData.images.length, 2);
    assert.equal(noKeyData.images[0].model, 'editorial-svg-fallback');
    assert.ok(noKeyData.images[0].imageUrl.startsWith('data:image/svg+xml;base64,'));
    const decodedSvg = Buffer.from(
      noKeyData.images[0].imageUrl.replace('data:image/svg+xml;base64,', ''),
      'base64'
    ).toString('utf8');
    assert.ok(decodedSvg.includes('viewBox="0 0 720 1280"'));
    assert.ok(!decodedSvg.includes('M-10,-84'));

    // 2. POLLINATIONS_API_KEY present + Pollinations returns 402 + Openverse photo resolves -> real JPEG photo
    process.env.POLLINATIONS_API_KEY = 'pk_test_123';
    const capturedPollinations: Array<{ url: string; auth: string | null }> = [];
    const fakeJpeg = Buffer.alloc(4200, 0xff);
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      if (urlStr.startsWith('https://gen.pollinations.ai/image/')) {
        const headers = new Headers(init?.headers);
        capturedPollinations.push({ url: urlStr, auth: headers.get('Authorization') });
        return new Response(JSON.stringify({ error: 'Payment required' }), { status: 402 });
      }
      if (urlStr.startsWith('https://api.openverse.org/v1/images/')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                url: 'https://cdn.example.org/photos/analytics-board.jpg',
                width: 1920,
                height: 1080,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr === 'https://cdn.example.org/photos/analytics-board.jpg') {
        return new Response(fakeJpeg, {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }
      return new Response('', { status: 404 });
    }) as typeof fetch;

    const photoFallbackRes = await origFetch(`${baseUrl}/api/video/scene-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aspectRatio: '16:9',
        style: 'Realistic 3D',
        videoType: 'presentation_slideshow',
        scenes: [
          { id: 'slide_1', title: 'Startup KPIs', prompt: 'AI climate analytics roadmap growth chart' },
        ],
      }),
    });
    assert.equal(photoFallbackRes.status, 200);
    const photoFallbackData = (await photoFallbackRes.json()) as {
      images: Array<{ id: string; imageUrl: string; model: string }>;
    };
    assert.equal(capturedPollinations.length, 1);
    assert.ok(capturedPollinations[0].url.startsWith('https://gen.pollinations.ai/image/'));
    assert.ok(capturedPollinations[0].url.includes('model=flux'));
    assert.equal(capturedPollinations[0].auth, 'Bearer pk_test_123');
    assert.equal(photoFallbackData.images[0].model, 'openverse-photo');
    assert.ok(photoFallbackData.images[0].imageUrl.startsWith('data:image/jpeg;base64,'));

    // 3. POLLINATIONS_API_KEY present + Pollinations returns 402 + all photo APIs fail -> clean editorial SVG fallback
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      if (urlStr.startsWith('https://gen.pollinations.ai/image/')) {
        return new Response(JSON.stringify({ error: 'Payment required' }), { status: 402 });
      }
      return new Response('', { status: 503 });
    }) as typeof fetch;

    const offline402Res = await origFetch(`${baseUrl}/api/video/scene-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aspectRatio: '16:9',
        style: 'Realistic 3D',
        videoType: 'presentation_slideshow',
        scenes: [
          { id: 'slide_2', title: 'Dance Stage', prompt: 'Dancer performing on neon concert stage' },
        ],
      }),
    });
    assert.equal(offline402Res.status, 200);
    const offline402Data = (await offline402Res.json()) as {
      images: Array<{ id: string; imageUrl: string; model: string }>;
    };
    assert.equal(offline402Data.images[0].model, 'editorial-svg-fallback');
    const offlineSvg = Buffer.from(
      offline402Data.images[0].imageUrl.replace('data:image/svg+xml;base64,', ''),
      'base64'
    ).toString('utf8');
    assert.ok(!offlineSvg.includes('M-10,-84'));

    // 4. POLLINATIONS_API_KEY valid image response -> returns data:image/png;base64 with model pollinations/flux
    const fakePng = Buffer.alloc(1500, 0x89);
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      return new Response(fakePng, {
        status: 200,
        headers: { 'Content-Type': 'image/png' },
      });
    }) as typeof fetch;

    const okFluxRes = await origFetch(`${baseUrl}/api/video/scene-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aspectRatio: '9:16',
        style: 'Cinematic 3D',
        videoType: 'shorts',
        scenes: [{ id: 'flux_1', title: 'Espresso', prompt: 'Luxury espresso crema shot' }],
      }),
    });
    assert.equal(okFluxRes.status, 200);
    const okFluxData = (await okFluxRes.json()) as {
      images: Array<{ id: string; imageUrl: string; model: string }>;
      model: string;
    };
    assert.equal(okFluxData.model, 'pollinations/flux');
    assert.ok(okFluxData.images[0].imageUrl.startsWith('data:image/png;base64,'));
  } finally {
    globalThis.fetch = origFetch;
    if (origGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origGeminiKey;
    if (origPollinationsKey === undefined) delete process.env.POLLINATIONS_API_KEY;
    else process.env.POLLINATIONS_API_KEY = origPollinationsKey;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('mergeAdminUsers, mergeAdminPaymentRequests, and computeAdminOverviewStats combine Cloud Firestore and server accounts cleanly', () => {
  assert.equal(isVerifiedAdminEmail('arryanprratap@gmail.com', true), true);
  assert.equal(isVerifiedAdminEmail('arryanprratap@gmail.com', false), false);
  assert.equal(isVerifiedAdminEmail('other@gmail.com', true), false);

  const serverUsers: AccountCreditRecord[] = [
    {
      uid: 'guest_abc123',
      email: 'guest@nexora.local',
      displayName: 'Guest Creator',
      creditTenths: 100,
      banUntil: null,
      totalChatsUsed: 2,
      totalAppsBuilt: 0,
      createdAt: 1000,
      updatedAt: 2000,
    },
    {
      uid: 'u_shared',
      email: 'u_shared@nexora.user',
      displayName: 'NEXORA Creator',
      creditTenths: 150,
      banUntil: null,
      totalChatsUsed: 1,
      totalAppsBuilt: 1,
      createdAt: 1000,
      updatedAt: 3000,
    },
  ];

  const cloudUsers: AccountCreditRecord[] = [
    {
      uid: 'u_shared',
      email: 'alice@example.com',
      displayName: 'Alice Verma',
      photoURL: 'https://example.com/alice.png',
      creditTenths: 450,
      isUnlimited: false,
      banUntil: null,
      totalChatsUsed: 5,
      totalAppsBuilt: 0,
      createdAt: 900,
      updatedAt: 5000,
    },
    {
      uid: 'u_cloud_only',
      email: 'bob@example.com',
      displayName: 'Bob Sharma',
      creditTenths: 200,
      banUntil: -1,
      banReason: 'Test ban',
      totalChatsUsed: 0,
      totalAppsBuilt: 0,
      createdAt: 1500,
      updatedAt: 4000,
    },
  ];

  const merged = mergeAdminUsers(serverUsers, cloudUsers);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].uid, 'u_shared');
  assert.equal(merged[0].email, 'alice@example.com');
  assert.equal(merged[0].displayName, 'Alice Verma');
  assert.equal(merged[0].creditTenths, 450);
  assert.equal(merged[0].totalChatsUsed, 5);
  assert.equal(merged[0].totalAppsBuilt, 1);

  assert.equal(isGuestAccountRecord(merged[2]), true);
  assert.equal(isGuestAccountRecord(merged[1]), false);

  const serverPayments: PaymentRequestRecord[] = [
    {
      id: 'pay_1',
      uid: 'u_shared',
      email: 'alice@example.com',
      displayName: 'Alice Verma',
      creditsAmount: 50,
      amountInr: 10,
      confirmationId: 'UTR111',
      status: 'pending',
      createdAt: 1000,
    },
  ];
  const cloudPayments: PaymentRequestRecord[] = [
    {
      id: 'pay_1',
      uid: 'u_shared',
      email: 'alice@example.com',
      displayName: 'Alice Verma',
      creditsAmount: 50,
      amountInr: 10,
      confirmationId: 'UTR111',
      status: 'approved',
      createdAt: 1000,
      resolvedAt: 2000,
    },
    {
      id: 'pay_2',
      uid: 'u_cloud_only',
      email: 'bob@example.com',
      displayName: 'Bob Sharma',
      creditsAmount: 10,
      amountInr: 2,
      confirmationId: '',
      status: 'pending',
      createdAt: 3000,
    },
  ];

  const mergedPayments = mergeAdminPaymentRequests(serverPayments, cloudPayments);
  assert.equal(mergedPayments.length, 2);
  assert.equal(mergedPayments[0].id, 'pay_2');
  assert.equal(mergedPayments[1].status, 'approved');

  const stats = computeAdminOverviewStats(merged, mergedPayments);
  assert.equal(stats.totalUsers, 3);
  assert.equal(stats.pendingPayments, 1);
  assert.equal(stats.bannedUsers, 1);
  assert.equal(stats.totalCreditsInSystem, 75);
});

test('Admin routes preserve userSeed/paymentSeed for Cloud Firestore users and reject unverified Firebase login', async () => {
  const origAdminPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = 'TestAdminPassword_123!';

  const app = express();
  app.use(express.json());
  registerCreditAndAdminRoutes(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const fbBad = await fetch(`${baseUrl}/api/admin/login-firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'bad.token.value' }),
    });
    assert.ok(fbBad.status === 401 || fbBad.status === 403);

    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: process.env.ADMIN_ID || 'Aryan', password: 'TestAdminPassword_123!' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };
    assert.ok(token);

    const cloudUid = `cloud_user_${Date.now()}`;
    const sendRes = await fetch(`${baseUrl}/api/admin/send-credits`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        uid: cloudUid,
        credits: 25,
        userSeed: {
          email: 'cloudtester@example.com',
          displayName: 'Cloud Tester',
          creditTenths: 150,
        },
      }),
    });
    assert.equal(sendRes.status, 200);
    const sendData = (await sendRes.json()) as { account: AccountCreditRecord };
    assert.equal(sendData.account.email, 'cloudtester@example.com');
    assert.equal(sendData.account.displayName, 'Cloud Tester');
    assert.equal(sendData.account.creditTenths, 400);

    const cloudPayId = `pay_cloud_${Date.now()}`;
    const resolveRes = await fetch(`${baseUrl}/api/admin/payments/${cloudPayId}/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: 'approve',
        paymentSeed: {
          uid: cloudUid,
          email: 'cloudtester@example.com',
          displayName: 'Cloud Tester',
          creditsAmount: 10,
          confirmationId: 'UTR999',
        },
      }),
    });
    assert.equal(resolveRes.status, 200);
    const resolveData = (await resolveRes.json()) as {
      request: PaymentRequestRecord;
      account: AccountCreditRecord;
    };
    assert.equal(resolveData.request.status, 'approved');
    assert.equal(resolveData.account.creditTenths, 500);
  } finally {
    if (origAdminPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = origAdminPassword;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('FREE_AI_TOOLS directly connects Google Vids, ZSky AI, Meta AI, and YT AI with zero external links', () => {
  const videoTools = getFreeAiToolsByCategory('video');
  const appTools = getFreeAiToolsByCategory('app');

  const vids = FREE_AI_TOOLS.find((t) => t.id === 'google_vids');
  const zsky = FREE_AI_TOOLS.find((t) => t.id === 'zsky_ai');
  const meta = FREE_AI_TOOLS.find((t) => t.id === 'meta_ai');
  const yt = FREE_AI_TOOLS.find((t) => t.id === 'yt_ai');

  assert.equal(vids?.studioModelId, 'google-vids');
  assert.equal(zsky?.studioModelId, 'zsky-ai');
  assert.equal(meta?.studioModelId, 'meta-ai');
  assert.equal(yt?.studioModelId, 'meta-ai');
  assert.ok(FREE_AI_TOOLS.every((t) => !('url' in t)));

  assert.ok(videoTools.some((t) => t.id === 'meta_ai'));
  assert.ok(videoTools.some((t) => t.id === 'yt_ai'));
  assert.ok(videoTools.some((t) => t.id === 'google_vids'));
  assert.ok(videoTools.some((t) => t.id === 'zsky_ai'));

  assert.ok(appTools.some((t) => t.id === 'google_vids'));
  assert.ok(appTools.some((t) => t.id === 'zsky_ai'));
  assert.ok(appTools.some((t) => t.id === 'meta_ai'));

  const videoStudioSrc = readFileSync(
    path.resolve(process.cwd(), 'src/components/VideoStudioView.tsx'),
    'utf8'
  );
  const gameStudioSrc = readFileSync(
    path.resolve(process.cwd(), 'src/components/GameStudioView.tsx'),
    'utf8'
  );
  assert.ok(!/href\s*=\s*["']https?:\/\//i.test(videoStudioSrc));
  assert.ok(!/target\s*=\s*["']_blank["']/i.test(videoStudioSrc));
  assert.ok(!/href\s*=\s*["']https?:\/\//i.test(gameStudioSrc));
  assert.ok(!/target\s*=\s*["']_blank["']/i.test(gameStudioSrc));
});

test('/api/video/veo directly runs Meta AI, YT AI, Google Vids, ZSky AI with real photography or stick-figure-free fallback scenes and zero external links', async () => {
  const origGeminiKey = process.env.GEMINI_API_KEY;
  const origPollinationsKey = process.env.POLLINATIONS_API_KEY;
  const origHfToken = process.env.HF_TOKEN;
  const origOpenRouterKey = process.env.OPENROUTER_API_KEY;
  const origTogetherKey = process.env.TOGETHER_API_KEY;
  const origOpenAiKey = process.env.OPENAI_API_KEY;
  const origFetch = globalThis.fetch;

  delete process.env.GEMINI_API_KEY;
  delete process.env.POLLINATIONS_API_KEY;
  delete process.env.HF_TOKEN;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.TOGETHER_API_KEY;
  delete process.env.OPENAI_API_KEY;

  const server = http.createServer(serverApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Offline / upstream empty -> YT AI 9:16 dance reel ("Dancer ki taiyaari") renders crisp stage artwork (zero blurry orb, zero stick figures)
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      return new Response('', { status: 503 });
    }) as typeof fetch;

    const ytRes = await origFetch(`${baseUrl}/api/video/veo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Dancer ki taiyaari',
        durationSeconds: 30,
        aspectRatio: '9:16',
        resolution: '720p',
        style: 'Cinematic 3D',
        videoSource: 'yt_ai',
      }),
    });
    assert.equal(ytRes.status, 200);
    const ytData = (await ytRes.json()) as {
      mode: string;
      provider: string;
      model: string;
      interactionId: string;
      aspectRatio: string;
      storyboard: {
        id: string;
        videoType?: string;
        totalDurationSeconds: number;
        scenes: Array<{ id: string; title: string; imageUrl?: string }>;
      };
      externalLaunch?: unknown;
    };
    assert.equal(ytData.mode, 'storyboard');
    assert.equal(ytData.provider, 'yt_ai');
    assert.equal(ytData.aspectRatio, '9:16');
    assert.ok(ytData.model.includes('YT AI'));
    assert.equal(ytData.externalLaunch, undefined);
    assert.ok(ytData.storyboard.scenes.length >= 2);
    for (const scene of ytData.storyboard.scenes) {
      const imgUrl = scene.imageUrl || '';
      assert.ok(imgUrl.startsWith('data:image/svg+xml;base64,'));
      const decodedSvg = Buffer.from(
        imgUrl.replace('data:image/svg+xml;base64,', ''),
        'base64'
      ).toString('utf8');
      assert.ok(decodedSvg.includes('<svg'));
      assert.ok(!decodedSvg.includes('M-10,-84'));
      assert.ok(decodedSvg.includes('<filter') && decodedSvg.includes('<path') && decodedSvg.includes('<polygon') && decodedSvg.includes('<rect'));
    }

    // 2. Openverse photography search online -> YT AI returns crisp real raster JPEG photos
    const fakePhoto = Buffer.alloc(4600, 0xde);
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      if (urlStr.startsWith('https://api.openverse.org/v1/images/')) {
        return new Response(
          JSON.stringify({
            results: [
              { url: 'https://cdn.example.org/dance-1.jpg', width: 1080, height: 1920 },
              { url: 'https://cdn.example.org/dance-2.jpg', width: 1080, height: 1920 },
              { url: 'https://cdn.example.org/dance-3.jpg', width: 1080, height: 1920 },
              { url: 'https://cdn.example.org/dance-4.jpg', width: 1080, height: 1920 },
              { url: 'https://cdn.example.org/dance-5.jpg', width: 1080, height: 1920 },
              { url: 'https://cdn.example.org/dance-6.jpg', width: 1080, height: 1920 },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr.startsWith('https://cdn.example.org/dance-')) {
        return new Response(fakePhoto, {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }
      return new Response('', { status: 404 });
    }) as typeof fetch;

    const ytPhotoRes = await origFetch(`${baseUrl}/api/video/veo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Dancer ki taiyaari',
        durationSeconds: 30,
        aspectRatio: '9:16',
        resolution: '720p',
        style: 'Cinematic 3D',
        videoSource: 'yt_ai',
      }),
    });
    assert.equal(ytPhotoRes.status, 200);
    const ytPhotoData = (await ytPhotoRes.json()) as {
      storyboard: { scenes: Array<{ imageUrl?: string }> };
    };
    assert.ok(
      ytPhotoData.storyboard.scenes.every((s) =>
        (s.imageUrl || '').startsWith('data:image/jpeg;base64,')
      )
    );

    // Revert to offline stub for Google Vids, ZSky AI, and Meta AI extension
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      return new Response('', { status: 503 });
    }) as typeof fetch;

    // 3. Google Vids direct presentation slideshow (16:9)
    const vidsRes = await origFetch(`${baseUrl}/api/video/veo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Quarterly AI climate growth metrics presentation deck',
        durationSeconds: 15,
        aspectRatio: '16:9',
        videoSource: 'google_vids',
      }),
    });
    assert.equal(vidsRes.status, 200);
    const vidsData = (await vidsRes.json()) as {
      provider: string;
      model: string;
      aspectRatio: string;
      storyboard: { videoType?: string; scenes: Array<{ imageUrl?: string }> };
    };
    assert.equal(vidsData.provider, 'google_vids');
    assert.equal(vidsData.aspectRatio, '16:9');
    assert.equal(vidsData.storyboard.videoType, 'presentation_slideshow');
    assert.ok(vidsData.model.includes('Google Vids'));
    assert.ok(vidsData.storyboard.scenes.every((s) => Boolean(s.imageUrl)));

    // 4. ZSky AI direct motion video (2d_motion)
    const zskyRes = await origFetch(`${baseUrl}/api/video/veo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Futuristic Tokyo skyline cyber sports car chase',
        durationSeconds: 15,
        aspectRatio: '16:9',
        videoSource: 'zsky_ai',
      }),
    });
    assert.equal(zskyRes.status, 200);
    const zskyData = (await zskyRes.json()) as {
      provider: string;
      model: string;
      storyboard: { videoType?: string; scenes: Array<{ imageUrl?: string }> };
    };
    assert.equal(zskyData.provider, 'zsky_ai');
    assert.equal(zskyData.storyboard.videoType, '2d_motion');
    assert.ok(zskyData.model.includes('ZSky AI'));

    // 5. Meta AI extension appends an additional scene cleanly
    const extRes = await origFetch(`${baseUrl}/api/video/veo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Orbit hero dancer shot with neon laser lights',
        durationSeconds: 15,
        aspectRatio: '9:16',
        videoSource: 'meta_ai',
        previousInteractionId: ytData.interactionId,
        previousStoryboard: ytData.storyboard,
      }),
    });
    assert.equal(extRes.status, 200);
    const extData = (await extRes.json()) as {
      storyboard: { scenes: Array<{ id: string; imageUrl?: string }> };
    };
    assert.equal(extData.storyboard.scenes.length, ytData.storyboard.scenes.length + 1);
    assert.ok(extData.storyboard.scenes[extData.storyboard.scenes.length - 1].imageUrl);
  } finally {
    globalThis.fetch = origFetch;
    if (origGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origGeminiKey;
    if (origPollinationsKey === undefined) delete process.env.POLLINATIONS_API_KEY;
    else process.env.POLLINATIONS_API_KEY = origPollinationsKey;
    if (origHfToken === undefined) delete process.env.HF_TOKEN;
    else process.env.HF_TOKEN = origHfToken;
    if (origOpenRouterKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouterKey;
    if (origTogetherKey === undefined) delete process.env.TOGETHER_API_KEY;
    else process.env.TOGETHER_API_KEY = origTogetherKey;
    if (origOpenAiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = origOpenAiKey;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('POST /api/admin/sync-users mirrors Cloud Firestore users into the server ledger overview', async () => {
  const origAdminPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = 'TestAdminPassword_456!';

  const app = express();
  app.use(express.json());
  registerCreditAndAdminRoutes(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: process.env.ADMIN_ID || 'Aryan', password: 'TestAdminPassword_456!' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };
    assert.ok(token);

    const syncUid = `cloud_sync_${Date.now()}`;
    const syncRes = await fetch(`${baseUrl}/api/admin/sync-users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        users: [
          {
            uid: syncUid,
            email: 'rohan@example.com',
            displayName: 'Rohan Patel',
            creditTenths: 320,
            isUnlimited: false,
            banUntil: null,
            totalChatsUsed: 4,
            totalAppsBuilt: 2,
            createdAt: 1000,
            updatedAt: Date.now(),
          },
        ],
      }),
    });
    assert.equal(syncRes.status, 200);
    const syncData = (await syncRes.json()) as { mergedCount: number };
    assert.equal(syncData.mergedCount, 1);

    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(overviewRes.status, 200);
    const overviewData = (await overviewRes.json()) as {
      users: Array<{ uid: string; email: string; displayName: string }>;
    };
    const syncedUser = overviewData.users.find((u) => u.uid === syncUid);
    assert.ok(syncedUser);
    assert.equal(syncedUser.email, 'rohan@example.com');
    assert.equal(syncedUser.displayName, 'Rohan Patel');
  } finally {
    if (origAdminPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = origAdminPassword;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Upgrade requests preserve core game, title, engine, rawPrompt tokens, and theme without replacing the whole game', () => {
  const initial = synthesizeUniversalProject({
    prompt: 'Lamborghini neon night highway police chase',
    engine: 'threejs',
    creationKind: 'game',
    difficulty: 'Balanced',
  });
  assert.equal(initial.projectState.subArchetype, 'supercar');
  assert.equal(initial.projectState.themeMode, 'neon_night');
  assert.equal(initial.engine, 'threejs');

  const upgradePrompts = [
    'upgrade',
    'upgrade graphics',
    'create a new level with rain',
    'add boss helicopter and database leaderboard',
    'add music player radio',
    'add 2d minimap radar',
  ];

  let currentState = initial.projectState;
  for (const upPrompt of upgradePrompts) {
    assert.equal(
      isIncrementalTweakPrompt(upPrompt, currentState),
      true,
      `Expected incremental upgrade for "${upPrompt}"`
    );
    const next = synthesizeUniversalProject(
      {
        prompt: upPrompt,
        engine: 'auto',
        creationKind: 'auto',
        difficulty: 'Balanced',
      },
      currentState,
      // Simulate stale/default director response trying to reset theme/colors/archetype
      {
        title: 'Horizon 3D World',
        subArchetype: 'sandbox_world',
        worldBiome: 'city',
        themeMode: 'daylight',
        weather: 'clear',
        primaryColor: '#2563eb',
        accentColor: '#06b6d4',
        playerSpeed: 20,
        enemyCount: 4,
        cameraView: 'Third-Person',
      }
    );
    assert.equal(next.title, initial.title, `Title drifted on "${upPrompt}"`);
    assert.equal(next.engine, 'threejs', `Engine drifted on "${upPrompt}"`);
    assert.equal(next.creationKind, 'game', `Mode drifted on "${upPrompt}"`);
    assert.equal(next.projectState.subArchetype, 'supercar', `SubArchetype drifted on "${upPrompt}"`);
    assert.equal(next.projectState.themeMode, 'neon_night', `Theme drifted on "${upPrompt}"`);
    assert.ok(
      (next.projectState.rawPrompt || '').toLowerCase().includes('lamborghini'),
      `Initial rawPrompt token lost on "${upPrompt}"`
    );
    currentState = next.projectState;
  }

  assert.equal(currentState.weather, 'rain');
  assert.ok(currentState.upgrades.length >= 6);
  assert.ok(currentState.hasBoostTrail);
  assert.ok(currentState.hasCameraShake);
  assert.ok(currentState.hasComboMultiplier);

  // Explicit brand-new game requests MUST still switch cleanly
  assert.equal(isIncrementalTweakPrompt('make a new game Minecraft', currentState), false);
  assert.equal(isIncrementalTweakPrompt('new game Dragon knight survival', currentState), false);
});

test('POST /api/game-director preserves previousState identity and visuals on upgrade prompts', async () => {
  const server = http.createServer(serverApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const prevState = {
    category: 'sandbox',
    subArchetype: 'open_world_gta',
    worldBiome: 'coastal',
    kind: 'game',
    engine: 'threejs',
    title: 'Neon Vice City',
    rawPrompt: 'GTA Vice City coastal chase',
    promptKeywords: ['gta', 'vice', 'coastal'],
    themeMode: 'neon_night',
    cameraView: 'Third-Person',
    difficulty: 'Balanced',
    weather: 'clear',
    primaryColor: '#dc2626',
    accentColor: '#f59e0b',
    playerSpeed: 26,
    enemyCount: 7,
    hasBoostTrail: true,
    hasCameraShake: true,
    hasComboMultiplier: true,
    upgrades: [],
    features: ['boost trail FX'],
    promptHistory: ['GTA Vice City coastal chase'],
  };

  try {
    const resp = await fetch(`${baseUrl}/api/game-director`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'upgrade graphics and add boss helicopter',
        cameraView: 'Auto',
        difficulty: 'Balanced',
        previousState: prevState,
      }),
    });
    assert.equal(resp.status, 200);
    const data = (await resp.json()) as Record<string, unknown>;
    assert.equal(data.title, 'Neon Vice City');
    assert.equal(data.subArchetype, 'open_world_gta');
    assert.equal(data.worldBiome, 'coastal');
    assert.equal(data.themeMode, 'neon_night');
    assert.equal(data.primaryColor, '#dc2626');
    assert.equal(data.accentColor, '#f59e0b');
    assert.equal(data.cameraView, 'Third-Person');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('NEXORA AI system prompt and local engine enforce Game Blueprint, 3-6 shot storyboards, and flaw self-correction', () => {
  const sys = buildSystemPrompt('English', 'Balanced');
  assert.match(sys, /Game Blueprint/i);
  assert.match(sys, /3–6 shots/i);
  assert.match(sys, /idle\/move\/sprint\/jump\/action/i);
  assert.match(sys, /ITERATION & SELF-CORRECTION/i);

  const gameChat = generateNexoraChatReply({
    messages: [{ id: 'u1', role: 'user', content: 'Build an open world 3D racing game', createdAt: Date.now() }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.match(gameChat, /Game Blueprint/i);
  assert.match(gameChat, /Camera Behavior/i);
  assert.match(gameChat, /World & Collision Rules/i);
  assert.match(gameChat, /Math\.exp/);

  const videoChat = generateNexoraChatReply({
    messages: [{ id: 'u2', role: 'user', content: 'Create a video about a neon samurai in rain', createdAt: Date.now() }],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.match(videoChat, /Shot 1/);
  assert.match(videoChat, /Shot 4/);

  const selfCorrect = generateNexoraChatReply({
    messages: [
      { id: 'u1', role: 'user', content: 'Make a 3D game', createdAt: Date.now() },
      { id: 'a1', role: 'assistant', content: 'Initial build', createdAt: Date.now() },
      { id: 'u2', role: 'user', content: 'The camera is stiff and output feels basic and repetitive', createdAt: Date.now() },
    ],
    language: 'English',
    responseStyle: 'Balanced',
  });
  assert.match(selfCorrect, /Stiff Camera/i);
  assert.match(selfCorrect, /Flat Pacing/i);

  // Even short 8s prompts never collapse into 1 static slide
  const shortClip = synthesizeLocalVideoStoryboard({
    topic: 'dancer ki taiyaari',
    durationSeconds: 8,
    videoType: '3d_animation',
    style: 'Cinematic 3D',
    aspectRatio: '9:16',
    language: 'Hinglish',
  });
  assert.ok(shortClip.scenes.length >= 3 && shortClip.scenes.length <= 6);
  const narrations = new Set(shortClip.scenes.map((s) => s.narration));
  assert.equal(narrations.size, shortClip.scenes.length);
  assert.ok(shortClip.scenes.every((s) => Boolean(s.imagePrompt && s.imagePrompt.includes('framing'))));
});

test('Custom Instructions normalize, inject into system prompt, and guide NEXORA AI replies', () => {
  assert.equal(normalizeCustomInstructions('   Keep it crisp   '), 'Keep it crisp');
  assert.equal(
    normalizeCustomInstructions('a'.repeat(MAX_CUSTOM_INSTRUCTIONS_LENGTH + 120)).length,
    MAX_CUSTOM_INSTRUCTIONS_LENGTH
  );

  const withoutCustom = buildSystemPrompt('English', 'Balanced');
  assert.ok(!withoutCustom.includes('USER CUSTOM INSTRUCTIONS'));

  const withCustom = buildSystemPrompt(
    'English',
    'Balanced',
    'Call me Captain and explain everything in concise Hinglish bullets.'
  );
  assert.match(withCustom, /USER CUSTOM INSTRUCTIONS/);
  assert.match(withCustom, /Call me Captain/);

  const customChatReply = generateNexoraChatReply({
    messages: [{ id: 'ci_1', role: 'user', content: 'How are you?', createdAt: Date.now() }],
    language: 'English',
    responseStyle: 'Balanced',
    customInstructions: 'Call me Captain and reply in Hinglish concise bullets.',
  });
  assert.match(customChatReply, /Captain/);
  assert.match(customChatReply, /yaar|badhiya|pooch/i);
});

test('AI Image Studio Pro charges 5 credits per generation and App Generator charges 5 credits per generation/upgrade', async () => {
  assert.equal(IMAGE_GEN_COST_TENTHS, 20);
  assert.equal(AI_IMAGE_PRO_COST_TENTHS, 50);
  assert.equal(getToolCreditCostTenths('image'), 20);
  assert.equal(getToolCreditCostTenths('image_pro'), 50);
  assert.equal(getToolCreditCostTenths('game'), 50);
  assert.equal(getToolCreditCostTenths('coding', { mode: 'Complete Website' }), 50);
  assert.equal(getToolCreditCostTenths('coding', { mode: 'Game Script' }), 50);
  assert.equal(getToolCreditCostTenths('coding', { mode: 'Generate Code' }), 1);

  const app = express();
  app.use(express.json());
  registerCreditAndAdminRoutes(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const uid = `u_pergen_${Date.now()}`;
    // 1. Starter balance is 15 credits (150 tenths)
    const syncRes = await fetch(`${baseUrl}/api/account/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, email: `${uid}@nexora.test`, displayName: 'PerGenTester' }),
    });
    const syncData = (await syncRes.json()) as { account: { creditTenths: number }; ledgerToken: string };
    assert.equal(syncData.account.creditTenths, 150);

    // 2. First AI Image Studio Pro generation deducts 5 credits (150 -> 100)
    const imgProRes = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, tool: 'image_pro', ledgerToken: syncData.ledgerToken }),
    });
    assert.equal(imgProRes.status, 200);
    const imgProData = (await imgProRes.json()) as { deductedTenths: number; account: { creditTenths: number }; ledgerToken: string };
    assert.equal(imgProData.deductedTenths, 50);
    assert.equal(imgProData.account.creditTenths, 100);

    // 3. Initial App build + follow-up Upgrade generation BOTH deduct 5 credits each (100 -> 50 -> 0)
    const appBuild1 = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, tool: 'game', ledgerToken: imgProData.ledgerToken }),
    });
    assert.equal(appBuild1.status, 200);
    const appData1 = (await appBuild1.json()) as { deductedTenths: number; account: { creditTenths: number }; ledgerToken: string };
    assert.equal(appData1.deductedTenths, 50);
    assert.equal(appData1.account.creditTenths, 50);

    const appUpgrade2 = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, tool: 'coding', mode: 'Complete Website', ledgerToken: appData1.ledgerToken }),
    });
    assert.equal(appUpgrade2.status, 200);
    const appData2 = (await appUpgrade2.json()) as { deductedTenths: number; account: { creditTenths: number }; ledgerToken: string };
    assert.equal(appData2.deductedTenths, 50);
    assert.equal(appData2.account.creditTenths, 0);

    // 4. Fourth 5-credit generation fails with 402 Insufficient Credits
    const blockedRes = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, tool: 'image_pro', ledgerToken: appData2.ledgerToken }),
    });
    assert.equal(blockedRes.status, 402);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('POST /api/image-pro validates empty prompts and returns generated artwork payload', async () => {
  const { app: serverApp } = await import('../../serverApp.ts');
  const server = http.createServer(serverApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const emptyRes = await fetch(`${baseUrl}/api/image-pro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const genRes = await fetch(`${baseUrl}/api/image-pro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Cyberpunk neon rooftop garden at twilight',
        style: 'Cyberpunk Neon',
        aspectRatio: '16:9',
        enhancePrompt: false,
        seed: 4242,
      }),
    });
    assert.equal(genRes.status, 200);
    const data = (await genRes.json()) as {
      title: string;
      imageUrl: string;
      refinedPrompt: string;
      aspectRatio: string;
      seed: number;
      providerLabel: string;
    };
    assert.ok(data.title.length > 0);
    assert.ok(data.imageUrl.startsWith('data:image/') || data.imageUrl.startsWith('https://'));
    assert.equal(data.aspectRatio, '16:9');
    assert.equal(data.seed, 4242);
    assert.ok(data.providerLabel.length > 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('ultra-realistic upgrade checks: Hinglish video photography prompts, 3D alloy rims/water shaders, Prisma studio presets, and 2D racing polish', async () => {
  const { getPrismaPresetNodes } = await import('./prismaStudioLogic.ts');

  // 1. Hinglish video prompt expands into rich photography cues without repetitive filler
  const board = synthesizeLocalVideoStoryboard({
    topic: 'Dancer ki taiyaari on stage',
    videoType: 'shorts',
    style: 'Realistic 3D',
    aspectRatio: '9:16',
    durationSeconds: 30,
    language: 'Hinglish',
  });
  assert.ok(board.scenes.length >= 3);
  assert.match(board.scenes[0].imagePrompt || '', /35mm anamorphic/i);
  assert.match(board.scenes[0].imagePrompt || '', /volumetric spotlights|rehearsal stage/i);

  // 2. 3D GTA/Racing synthesis contains sculpted brake calipers, Fresnel water crest shader & zebra crosswalks
  const game3d = synthesizeUniversalProject({
    prompt: 'ultra-realistic gta coastal city supercar driving',
    engine: 'threejs',
    creationKind: 'game',
    cameraView: 'Chase Cam',
    difficulty: 'Balanced',
  });
  assert.ok(game3d.html.includes('crestFoam') && game3d.html.includes('fresnelTerm'));
  assert.ok(game3d.html.includes('exhaustCore') && game3d.html.includes('caliper'));
  assert.ok(game3d.html.includes('zStripe'));

  // 3. Prisma presets include sculpted canopy, front splitter, and mech pauldrons
  const carNodes = getPrismaPresetNodes('sport_racer');
  assert.ok(carNodes.some((n) => n.id === 'car_splitter'));
  assert.equal(carNodes.find((n) => n.id === 'car_cabin')?.shape, 'sphere');
  const botNodes = getPrismaPresetNodes('mech_bot');
  assert.ok(botNodes.some((n) => n.id === 'bot_pauldron_l'));

  // 4. 2D Canvas racing game includes lit skyline windows & afterburner/headlight bloom
  const game2d = synthesizeUniversalProject({
    prompt: 'night city racing supercar drift',
    engine: 'canvas2d',
    creationKind: 'game',
    cameraView: 'Chase Cam',
    difficulty: 'Balanced',
  });
  assert.ok(game2d.html.includes('headGlow') && game2d.html.includes('flameGrad'));
});

test('AI Music Generator: credit cost, blueprint inference, stereo WAV stem mixer, and /api/music + credit deduction', async () => {
  // 1. Credit cost is 2.0 Cr (20 tenths)
  assert.equal(getToolCreditCostTenths('music'), 20);

  // 2. Prompt-aware genre inference & Hindi/Hinglish lyric adaptation
  const desiTrack = composeMusicBlueprint({
    prompt: 'Bollywood dholak dil romantic sunset groove',
    language: 'Hinglish',
    durationSeconds: 15,
  });
  assert.equal(desiTrack.genre, 'Desi Pop / Bollywood');
  assert.ok(desiTrack.lyrics.includes('Dil') || desiTrack.lyrics.includes('Ishq') || desiTrack.lyrics.includes('Verse'));
  assert.ok(desiTrack.sections.length >= 3);

  const synthTrack = composeMusicBlueprint({
    prompt: 'Neon midnight retro synthwave cyberpunk highway drive',
    durationSeconds: 15,
  });
  assert.equal(synthTrack.genre, 'Synthwave');
  assert.equal(synthTrack.drumPattern, 'synthwave');

  const sanitized = sanitizeMusicBlueprint(
    { title: '  Neon Drift  ', bpm: 999 },
    synthTrack
  );
  assert.equal(sanitized.title, 'Neon Drift');
  assert.equal(sanitized.bpm, 172);

  // 3. Multi-stem PCM synthesis & live mixer muting
  const stems = renderMusicStems(desiTrack);
  assert.ok(stems.numSamples > 44100 * 10);

  const fullMix = mixMusicStemsToWavBytes(stems, { drums: 1, bass: 1, chords: 1, melody: 1 });
  assert.equal(String.fromCharCode(...fullMix.wavBytes.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...fullMix.wavBytes.slice(8, 12)), 'WAVE');
  assert.equal(fullMix.waveformPeaks.length, 64);
  assert.ok(fullMix.waveformPeaks.some((p) => p > 0.05));

  const mutedDrumsMix = mixMusicStemsToWavBytes(stems, { drums: 0, bass: 1, chords: 1, melody: 1 });
  assert.notDeepEqual(fullMix.waveformPeaks, mutedDrumsMix.waveformPeaks);

  // 4. Server /api/music endpoint + credit consumption
  const server = http.createServer(serverApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const emptyRes = await fetch(`${baseUrl}/api/music`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const genRes = await fetch(`${baseUrl}/api/music`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Chill rainy night lo-fi hip hop study beats with Rhodes piano',
        genre: 'Lo-Fi Chill',
        durationSeconds: 15,
        instrumentalOnly: false,
      }),
    });
    assert.equal(genRes.status, 200);
    const body = (await genRes.json()) as {
      blueprint: { title: string; genre: string; bpm: number; sections: unknown[]; chordLabels: string[] };
    };
    assert.ok(body.blueprint.title.length > 0);
    assert.equal(body.blueprint.genre, 'Lo-Fi Chill');
    assert.ok(body.blueprint.bpm >= 58 && body.blueprint.bpm <= 172);
    assert.ok(body.blueprint.sections.length >= 2);
    assert.ok(body.blueprint.chordLabels.length >= 2);

    // 5. Credit deduction for 'music' consumes 20 tenths (15.0 -> 13.0 Cr)
    const uid = `u_music_${Date.now()}`;
    const syncRes = await fetch(`${baseUrl}/api/account/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, email: `${uid}@example.com`, displayName: 'Music Tester' }),
    });
    assert.equal(syncRes.status, 200);
    const syncData = (await syncRes.json()) as { account: { creditTenths: number }; ledgerToken: string };
    assert.equal(syncData.account.creditTenths, 150);

    const consumeRes = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, tool: 'music', ledgerToken: syncData.ledgerToken }),
    });
    assert.equal(consumeRes.status, 200);
    const consumeData = (await consumeRes.json()) as { account: { creditTenths: number }; deductedTenths: number };
    assert.equal(consumeData.deductedTenths, 20);
    assert.equal(consumeData.account.creditTenths, 130);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Kindle & Book Studio: targetPages math, deep prose without template loops, PDF page matching, EPUB/DOCX, /api/ebook, and credit deduction', async () => {
  // 1. Credit pricing is 3.0 Cr (30 tenths)
  assert.equal(getToolCreditCostTenths('ebook'), 30);

  // 2. Target page count -> word count -> auto chapter structure math (250-300 words/page)
  const plan50 = computeTargetBookStructure(50, '5x8');
  assert.equal(plan50.wordsPerPage, 250);
  assert.equal(plan50.targetWordCount, 12500);
  assert.equal(plan50.autoChapterCount, 10);

  const plan100 = computeTargetBookStructure(100, '6x9');
  assert.equal(plan100.wordsPerPage, 275);
  assert.equal(plan100.targetWordCount, 27500);
  assert.equal(plan100.autoChapterCount, 16);

  // 3. KDP Paperback dimensions & genre inference
  assert.equal(inferBookGenreFromPrompt('Cyberpunk detective thriller in Neo Tokyo'), 'Sci-Fi & Cyberpunk');
  const kdpDims = computeKdpPaperbackDimensions(25000, '6x9', 'cream', true);
  assert.ok(kdpDims.estimatedPageCount >= 90);
  assert.ok(kdpDims.spineWidthInches > 0.2);
  assert.ok(kdpDims.coverWrapWidthInches > 12.25);
  assert.equal(kdpDims.coverWrapHeightInches, 9.25);

  // 4. Fiction book generated for targetPages=50 uses literary title (not "Blueprint"), rich non-looping sections, and accurate PDF length
  const fictionBook = synthesizeLocalBookManuscript({
    prompt: 'Fast-paced cyberpunk detective thriller set in Neo-Mumbai 2094 where a memory archivist uncovers a corporate skyline conspiracy',
    genre: 'Sci-Fi & Cyberpunk',
    targetPages: 50,
    penName: 'A. R. Sterling',
    trimSize: '6x9',
    paperType: 'cream',
    language: 'English',
  });
  assert.equal(fictionBook.targetPages, 50);
  assert.ok(!fictionBook.kdp.title.includes('Blueprint'));
  assert.ok(!fictionBook.kdp.subtitle.includes('Cyberpunk Detective Cyberpunk'));
  assert.equal(fictionBook.chapters.length, 10);
  const totalFictionWords = fictionBook.chapters.reduce((s, c) => s + c.wordCount, 0);
  assert.ok(totalFictionWords >= 11500, `Expected >= 11,500 words for 50 pages, got ${totalFictionWords}`);
  // Never paste raw prompt verbatim inside chapter prose or emit repetitive Beat counters
  assert.ok(!fictionBook.chapters[0].content.includes('Fast-paced cyberpunk detective thriller set in Neo-Mumbai'));
  assert.ok(!fictionBook.chapters[0].content.includes('(Beat '));
  // Every chapter uses unique structured subsections with zero duplicate headings
  for (const ch of fictionBook.chapters) {
    const headings = ch.content.split('\n').filter((line) => line.startsWith('## '));
    assert.ok(headings.length >= 4);
    assert.equal(new Set(headings).size, headings.length, `Duplicate heading inside Chapter ${ch.number}`);
  }
  assert.notEqual(fictionBook.chapters[0].content, fictionBook.chapters[1].content);

  // Verify KDP metadata fields are completely populated
  assert.equal(fictionBook.kdp.keywords.length, 7);
  assert.ok(fictionBook.kdp.keywords.every((kw) => kw.length > 0 && kw.length <= 50));
  assert.equal(fictionBook.kdp.bisacCategories.length, 2);
  assert.ok(fictionBook.kdp.descriptionHtml.includes('<ul>'));
  assert.ok(fictionBook.kdp.seriesName.length > 0);

  // Verify EPUB 3 ZIP structure (PK header + uncompressed mimetype first)
  const epubBytes = buildEpubBytes(fictionBook);
  assert.equal(String.fromCharCode(epubBytes[0], epubBytes[1]), 'PK');
  const epubText = Buffer.from(epubBytes).toString('latin1');
  assert.ok(epubText.includes('mimetypeapplication/epub+zip'));
  assert.ok(epubText.includes('OEBPS/content.opf'));
  assert.ok(epubText.includes('OEBPS/chapter-1.xhtml'));

  // Verify Print Interior PDF binary header, EOF, and real multi-page pagination matching ~50 pages
  const pdfBytes = buildBookInteriorPdfBytes(fictionBook);
  const pdfStr = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(pdfStr.startsWith('%PDF-1.4'));
  assert.ok(pdfStr.includes('%%EOF'));
  const pdfCountMatch = pdfStr.match(/\/Type \/Pages \/Kids \[[^\]]+\] \/Count (\d+)/);
  assert.ok(pdfCountMatch);
  const renderedPdfPages = Number(pdfCountMatch[1]);
  assert.ok(renderedPdfPages >= 40 && renderedPdfPages <= 70, `Expected ~50 PDF pages, got ${renderedPdfPages}`);

  // Verify DOCX OpenXML archive
  const docxBytes = buildBookDocxBytes(fictionBook);
  assert.equal(String.fromCharCode(docxBytes[0], docxBytes[1]), 'PK');
  assert.ok(Buffer.from(docxBytes).toString('latin1').includes('word/document.xml'));

  // Verify KDP copy sheet includes everything except Pricing & AI disclosure
  const sheet = buildKdpCopySheetText(fictionBook);
  assert.ok(sheet.includes(fictionBook.kdp.title));
  assert.ok(sheet.includes('7 BACKEND SEARCH KEYWORDS'));
  assert.ok(sheet.includes('AI-Generated / AI-Assisted Content Declaration'));
  assert.ok(sheet.includes('Pricing & Royalties'));

  // 5. Server endpoints (/api/ebook with targetPages, /api/ebook/cover) + credit consumption
  const server = http.createServer(serverApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const emptyRes = await fetch(`${baseUrl}/api/ebook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '  ' }),
    });
    assert.equal(emptyRes.status, 400);

    const bookRes = await fetch(`${baseUrl}/api/ebook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Cyberpunk city mystery about lost timekeepers',
        genre: 'Sci-Fi & Cyberpunk',
        targetPages: 50,
        penName: 'N. K. Rao',
      }),
    });
    assert.equal(bookRes.status, 200);
    const bookData = (await bookRes.json()) as {
      book: {
        targetPages: number;
        chapters: Array<{ wordCount: number }>;
        kdp: { title: string; keywords: string[]; bisacCategories: string[]; estimatedPageCount: number };
      };
    };
    assert.equal(bookData.book.targetPages, 50);
    assert.ok(bookData.book.kdp.title.length > 0);
    assert.ok(bookData.book.chapters.length >= 6);
    assert.equal(bookData.book.kdp.keywords.length, 7);
    assert.equal(bookData.book.kdp.bisacCategories.length, 2);
    assert.ok(bookData.book.kdp.estimatedPageCount >= 40);

    const coverRes = await fetch(`${baseUrl}/api/ebook/cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Glowing neon clocktower over rainy skyline',
        title: 'Echoes of Neo Chronos',
        theme: 'Cyberpunk Neon',
        seed: 777,
      }),
    });
    assert.equal(coverRes.status, 200);
    const coverData = (await coverRes.json()) as { coverArtUrl: string };
    assert.ok(
      coverData.coverArtUrl.startsWith('data:image/') ||
        coverData.coverArtUrl.startsWith('https://')
    );

    const uid = `u_ebook_${Date.now()}`;
    const syncRes = await fetch(`${baseUrl}/api/account/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, email: `${uid}@example.com`, displayName: 'Book Author' }),
    });
    const syncData = (await syncRes.json()) as { account: { creditTenths: number }; ledgerToken: string };
    assert.equal(syncData.account.creditTenths, 150);

    const consumeRes = await fetch(`${baseUrl}/api/credits/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, tool: 'ebook', ledgerToken: syncData.ledgerToken }),
    });
    assert.equal(consumeRes.status, 200);
    const consumeData = (await consumeRes.json()) as { account: { creditTenths: number }; deductedTenths: number };
    assert.equal(consumeData.deductedTenths, 30);
    assert.equal(consumeData.account.creditTenths, 120);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Unity C# and Unreal Engine 5 C++/Python are first-class catalog engines with complete multi-file exports', () => {
  assert.ok(GAME_ENGINE_CATALOG.some((e) => e.id === 'unity'));
  assert.ok(GAME_ENGINE_CATALOG.some((e) => e.id === 'unreal'));
  assert.equal(getEngineSpec('unity').shortLabel, 'Unity C#');
  assert.equal(getEngineSpec('unreal').shortLabel, 'Unreal Engine 5');
  assert.equal(inferEngineLanguageFromPath('Source/NexoraGame/NexoraCharacter.cpp', 'unreal'), 'cpp');
  assert.equal(inferEngineLanguageFromPath('Config/DefaultEngine.ini', 'unreal'), 'text');

  const baseState = parseUniversalPrompt('Cyberpunk neon city racing game', 'threejs', 'game', 'Balanced');
  const unityFiles = buildUnityProjectFiles(baseState, 'Neon Apex');
  assert.ok(unityFiles.some((f) => f.path === 'Assets/Scripts/PlayerController.cs'));
  assert.ok(unityFiles.some((f) => f.path === 'Assets/Scripts/SmoothFollowCamera.cs'));
  assert.ok(unityFiles.some((f) => f.path === 'Assets/Editor/NexoraSceneBuilderEditor.cs'));
  assert.ok(unityFiles.some((f) => f.path === 'README_UNITY_SETUP.md'));
  const unityZip = buildEngineExportZipBlob('unity', baseState, 'Neon Apex');
  assert.ok(unityZip.size > 1000);

  const ue5Files = buildUnreal5ProjectFiles(baseState, 'Neon Apex');
  assert.ok(ue5Files.some((f) => f.path.endsWith('NexoraCharacter.h')));
  assert.ok(ue5Files.some((f) => f.path.endsWith('NexoraCharacter.cpp')));
  assert.ok(ue5Files.some((f) => f.path === 'Scripts/build_ue5_level.py'));
  assert.ok(ue5Files.some((f) => f.path === 'Config/DefaultEngine.ini'));
  assert.ok(ue5Files.some((f) => f.path === 'README_UNREAL5_SETUP.md'));
  const ue5Zip = buildEngineExportZipBlob('unreal', baseState, 'Neon Apex');
  assert.ok(ue5Zip.size > 1000);

  const unityQual = validateStudioProjectOutput('unity', '', unityFiles);
  const ue5Qual = validateStudioProjectOutput('unreal', '', ue5Files);
  assert.equal(unityQual.validHtml, true);
  assert.equal(unityQual.hasDeltaTime, true);
  assert.equal(unityQual.hasCollisionLogic, true);
  assert.equal(ue5Qual.validHtml, true);
  assert.equal(ue5Qual.hasDeltaTime, true);
  assert.equal(ue5Qual.hasCollisionLogic, true);

  const synthUe5 = synthesizeUniversalProject({
    prompt: 'Build an Unreal Engine 5 mountain knight combat game',
    engine: 'auto',
    creationKind: 'game',
  });
  assert.equal(synthUe5.engine, 'unreal');
  assert.ok(synthUe5.files.some((f) => f.path.endsWith('NexoraCharacter.cpp')));
  assert.ok(synthUe5.html.includes('renderer.compile'));

  const synthUnity = synthesizeUniversalProject({
    prompt: 'Create a Unity 3D racing game with smooth drift camera',
    engine: 'auto',
    creationKind: 'game',
  });
  assert.equal(synthUnity.engine, 'unity');
  assert.ok(synthUnity.files.some((f) => f.path === 'Assets/Scripts/PlayerController.cs'));
});

test('Three.js runtime enables shader pre-warm, adaptive DPR scaling, quality toggle, and mobile overscroll lock', () => {
  const proj = synthesizeUniversalProject({
    prompt: 'Open world coastal supercar racing',
    engine: 'threejs',
    creationKind: 'game',
  });
  assert.ok(proj.html.includes('overscroll-behavior: none'));
  assert.ok(proj.html.includes('id="quality-button"'));
  assert.ok(proj.html.includes('emaFrameMs'));
  assert.ok(proj.html.includes('renderer.compile(scene, camera)'));
});

test('Play Store PWA icons and Digital Asset Links template are present', () => {
  const requiredAssets = [
    'public/icon.svg',
    'public/favicon-32x32.png',
    'public/apple-touch-icon.png',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/.well-known/assetlinks.json',
  ];
  for (const assetPath of requiredAssets) {
    assert.equal(existsSync(path.resolve(process.cwd(), assetPath)), true, `Missing required asset: ${assetPath}`);
  }
  const assetlinks = JSON.parse(readFileSync(path.resolve(process.cwd(), 'public/.well-known/assetlinks.json'), 'utf8'));
  assert.equal(Array.isArray(assetlinks), true);
  assert.equal(assetlinks[0]?.target?.namespace, 'android_app');
});

test('Upgrading preserves existing game identity across English, Hinglish, and detailed prompts without replacing the whole game', () => {
  const baseRace = parseUniversalPrompt('Neon city supercar racing game', 'threejs', 'game', 'Balanced');
  assert.equal(baseRace.category, 'racing');
  assert.equal(baseRace.engine, 'threejs');
  assert.equal(baseRace.worldBiome, 'city');

  // Natural & detailed upgrade prompts must stay incremental
  const upgradePrompts = [
    'make graphics better with rain, police chase, and turbo drift smoke',
    'isme drift smoke aur police chase daal do aur night lighting mast karo',
    'red ferrari drift smoke exhaust flames wet asphalt puddles and minimap radar',
    'fix floating trees, smoother camera damping, boss wave, and shield power-up',
  ];
  for (const up of upgradePrompts) {
    assert.equal(
      isIncrementalTweakPrompt(up, baseRace),
      true,
      `Expected upgrade prompt to stay incremental: "${up}"`
    );
    const merged = parseUniversalPrompt(up, 'auto', 'auto', 'Balanced', baseRace);
    assert.equal(merged.category, 'racing', `Category wiped by: "${up}"`);
    assert.equal(merged.subArchetype, baseRace.subArchetype, `subArchetype wiped by: "${up}"`);
    assert.equal(merged.title, baseRace.title, `Title wiped by: "${up}"`);
    assert.equal(merged.engine, 'threejs', `Engine wiped by: "${up}"`);
    assert.equal(merged.upgrades.includes(up), true);
  }

  // Detail-scaled feature extraction injects concrete mechanics from long prompts
  const detailedUpgrade = parseUniversalPrompt(
    'add drift smoke, police chase, turbo nitro, shield power-up, minimap radar, and wet reflections',
    'auto',
    'auto',
    'Balanced',
    baseRace
  );
  assert.ok(detailedUpgrade.features.includes('drift smoke & skid FX'));
  assert.ok(detailedUpgrade.features.includes('police pursuit AI'));
  assert.ok(detailedUpgrade.features.includes('turbo nitro burst'));
  assert.ok(detailedUpgrade.features.includes('shield & power-ups'));
  assert.ok(detailedUpgrade.features.includes('live minimap radar'));
  assert.ok(detailedUpgrade.features.includes('enhanced PBR reflections'));

  // Explicit fresh-game commands must still reset cleanly
  assert.equal(isIncrementalTweakPrompt('new game from scratch: medieval knight arena', baseRace), false);
  assert.equal(isIncrementalTweakPrompt('naya game banao', baseRace), false);
  assert.equal(isIncrementalTweakPrompt('build a new website for my bakery', baseRace), false);
});

test('Detailed multi-sentence video prompts scale shot count and visual direction beyond short prompts', () => {
  const shortBoard = synthesizeLocalVideoStoryboard({
    topic: 'Supercar racing at night',
    durationSeconds: 60,
    videoType: 'cinematic_story',
    style: 'Realistic 3D',
    aspectRatio: '16:9',
    language: 'English',
  });
  const detailedBoard = synthesizeLocalVideoStoryboard({
    topic:
      'A sleek crimson supercar idles in a rain-soaked neon alley as steam rises from the vents. The driver shifts into first gear and launches onto the wet coastal highway under flickering streetlights. Police cruisers ignite sirens and surge into pursuit through curving tunnel shadows. Sparks erupt as the car drifts wide around a cliffside hairpin overlooking crashing ocean waves. A searchlight helicopter swoops low through the fog above the glowing bridge. Finally the supercar blasts past the golden sunrise crest leaving luminous tail light trails behind.',
    durationSeconds: 60,
    videoType: 'cinematic_story',
    style: 'Realistic 3D',
    aspectRatio: '16:9',
    language: 'English',
  });
  assert.ok(
    detailedBoard.scenes.length > shortBoard.scenes.length,
    `Expected detailed prompt (${detailedBoard.scenes.length} shots) > short prompt (${shortBoard.scenes.length} shots)`
  );
  assert.ok(detailedBoard.scenes.length >= 6);
  assert.ok(detailedBoard.scenes.some((sc) => sc.narration.toLowerCase().includes('police cruisers')));
  assert.ok(detailedBoard.scenes.some((sc) => sc.narration.toLowerCase().includes('helicopter')));
  assert.ok((detailedBoard.scenes[0].imagePrompt || '').includes('mm '));
  assert.ok((detailedBoard.scenes[0].imagePrompt || '').includes('Specific moment'));
});

test('Upgraded enginePreviewBuilder renders PBR bump maps, contact shadows, particles, sculpted rigs, and adaptive DPR', () => {
  const ue5Preview = buildEngineWebPreviewHtml({
    engine: 'unreal',
    creationKind: 'game',
    title: 'Mountain Knight Arena',
    prompt: 'Unreal Engine 5 mountain knight combat arena',
    cameraView: 'Third-Person',
    difficulty: 'Balanced',
  });
  assert.ok(ue5Preview.includes('bumpMap'));
  assert.ok(ue5Preview.includes('addContactShadow'));
  assert.ok(ue5Preview.includes('ambientParticles'));
  assert.ok(ue5Preview.includes('pauldronGeo'));
  assert.ok(ue5Preview.includes('emaFrameMs'));
  assert.ok(ue5Preview.includes('renderer.compile(scene, camera)'));

  const carPreview = buildEngineWebPreviewHtml({
    engine: 'unity',
    creationKind: 'game',
    title: 'Neon GT Apex',
    prompt: 'Unity neon city supercar racing game',
    cameraView: 'Chase Cam',
    difficulty: 'Balanced',
  });
  assert.ok(carPreview.includes('noseWedge'));
  assert.ok(carPreview.includes('exhaustGlow'));
  assert.ok(carPreview.includes('tailBar'));
});

test('custom game prompts match intended genre and switch cleanly without getting trapped in prior game', () => {
  const farmState = parseUniversalPrompt(
    'Indian village tractor farming game with crop fields and red barn',
    'threejs',
    'game',
    'Balanced'
  );
  assert.equal(farmState.category, 'sandbox');
  assert.equal(farmState.subArchetype, 'sandbox_world');
  assert.equal(farmState.worldBiome, 'forest');
  assert.notEqual(farmState.subArchetype, 'flight_sim');

  const hindiTractor = parseUniversalPrompt(
    'gaon mein tractor kheti game chalana hai',
    'threejs',
    'game',
    'Balanced'
  );
  assert.equal(hindiTractor.category, 'sandbox');
  assert.equal(hindiTractor.worldBiome, 'forest');
  assert.notEqual(hindiTractor.subArchetype, 'flight_sim');

  const pirateState = parseUniversalPrompt(
    'Pirate ship ocean cannon battle on tropical island',
    'threejs',
    'game',
    'Balanced'
  );
  assert.equal(pirateState.category, 'sandbox');
  assert.equal(pirateState.subArchetype, 'sandbox_world');
  assert.equal(pirateState.worldBiome, 'coastal');
  assert.notEqual(pirateState.subArchetype, 'flight_sim');

  const truckState = parseUniversalPrompt(
    'Truck offroad mountain driving',
    'threejs',
    'game',
    'Balanced'
  );
  assert.equal(truckState.category, 'racing');
  assert.notEqual(truckState.subArchetype, 'flight_sim');

  // Switching to a brand-new game WITHOUT "make a" while a racing game is open must start fresh
  const baseRace = parseUniversalPrompt('Neon city supercar racing game', 'threejs', 'game', 'Balanced');
  assert.equal(isIncrementalTweakPrompt('granny horror house escape 3d', baseRace), false);
  assert.equal(isIncrementalTweakPrompt('indian village tractor farming', baseRace), false);
  assert.equal(isIncrementalTweakPrompt('pirate ship ocean cannon battle with rain and fog', baseRace), false);

  // Genuine upgrades inside the open racing game still stay incremental
  assert.equal(
    isIncrementalTweakPrompt('make graphics better with rain, police chase, and turbo drift smoke', baseRace),
    true
  );
  assert.equal(
    isIncrementalTweakPrompt('isme drift smoke aur police chase daal do', baseRace),
    true
  );
});

test('free cinema mode costs 0 credits, motion engine omits debug keyPoints overlays, and Unity/UE5 exports include 12+/14+ complete nested files with Sketchfab manifests', () => {
  // 1. Free Cinema Mode is strictly 0 credits
  assert.equal(getToolCreditCostTenths('video', { mode: 'free_cinema', durationSeconds: 30 }), 0);
  assert.equal(getToolCreditCostTenths('video', { mode: 'free_cinema', durationSeconds: 120 }), 0);

  // 2. drawMotionCinemaOverlay in Motion2DEngine has no floating keyPoints debug box renderer and supports showSubtitles toggle
  const motionSrc = readFileSync(path.join(process.cwd(), 'src/utils/motion2DEngine.ts'), 'utf8');
  const cinemaFnStart = motionSrc.indexOf('private drawMotionCinemaOverlay');
  const cinemaFnEnd = motionSrc.indexOf('private drawPresentationSlideshow');
  const cinemaFnBody = cinemaFnStart >= 0 && cinemaFnEnd > cinemaFnStart ? motionSrc.slice(cinemaFnStart, cinemaFnEnd) : '';
  assert.ok(cinemaFnBody.length > 100);
  assert.equal(cinemaFnBody.includes('scene.keyPoints'), false);
  assert.equal(cinemaFnBody.includes('Camera:'), false);
  assert.equal(cinemaFnBody.includes('Audio/Pacing cue'), false);
  assert.ok(motionSrc.includes('showSubtitles'));

  // 3. Unity complete project package (>=12 nested files, zero // TODO, Sketchfab manifest)
  const gameState = parseUniversalPrompt(
    'Open world medieval castle knight sword survival in forest',
    'unity',
    'game',
    'Balanced'
  );
  const unityFiles = buildUnityProjectFiles(gameState, 'Castle Knight Quest');
  assert.ok(unityFiles.length >= 12, `Expected >=12 Unity files, got ${unityFiles.length}`);
  const unityPaths = unityFiles.map((f) => f.path);
  for (const required of [
    'Assets/Scripts/Core/InputReader.cs',
    'Assets/Scripts/PlayerController.cs',
    'Assets/Scripts/Player/PlayerCombat.cs',
    'Assets/Scripts/SmoothFollowCamera.cs',
    'Assets/Scripts/World/ProceduralMapGenerator.cs',
    'Assets/Scripts/AI/EnemyAIController.cs',
    'Assets/Scripts/UI/GameHUDController.cs',
    'Assets/Scripts/GameManager.cs',
    'Assets/Editor/NexoraSceneBuilderEditor.cs',
    'Assets/Editor/SketchfabSceneBuilder.cs',
    'Assets_Manifest.json',
    'ProjectSettings/ProjectVersion.txt',
    'Packages/manifest.json',
    'README.md',
    'README_UNITY_SETUP.md',
  ]) {
    assert.ok(unityPaths.includes(required), `Missing Unity file: ${required}`);
  }
  for (const f of unityFiles) {
    assert.equal(/\/\/\s*TODO\b/i.test(f.content), false, `Found TODO stub in ${f.path}`);
  }
  const unityManifest = JSON.parse(
    unityFiles.find((f) => f.path === 'Assets_Manifest.json')!.content
  ) as { assets: Array<{ slot: string; searchEndpoint: string; scaleFactor: number; collider: { type: string } }> };
  assert.ok(unityManifest.assets.length >= 4);
  assert.ok(unityManifest.assets[0].searchEndpoint.includes('api.sketchfab.com/v3/search'));
  assert.ok(unityManifest.assets[0].collider.type.length > 0);

  // 4. Unreal Engine 5 complete project package (>=14 nested files, zero // TODO, Sketchfab Python importer)
  const ueFiles = buildUnreal5ProjectFiles(gameState, 'Castle Knight Quest');
  assert.ok(ueFiles.length >= 14, `Expected >=14 UE5 files, got ${ueFiles.length}`);
  const uePaths = ueFiles.map((f) => f.path);
  assert.ok(uePaths.some((p) => p.endsWith('.uproject')));
  assert.ok(uePaths.some((p) => p.endsWith('Target.cs') && !p.endsWith('Editor.Target.cs')));
  assert.ok(uePaths.some((p) => p.endsWith('Editor.Target.cs')));
  const buildCsFile = ueFiles.find((f) => f.path.endsWith('.Build.cs'))!;
  assert.ok(buildCsFile.content.includes('ProceduralMeshComponent'));
  assert.ok(buildCsFile.content.includes('AIModule'));
  assert.ok(buildCsFile.content.includes('EnhancedInput'));
  assert.ok(uePaths.some((p) => p.endsWith('LevelGenerator.h')));
  assert.ok(uePaths.some((p) => p.endsWith('LevelGenerator.cpp')));
  assert.ok(uePaths.some((p) => p.endsWith('HUDWidget.h')));
  assert.ok(uePaths.includes('Content/Python/import_sketchfab_assets.py'));
  assert.ok(uePaths.includes('Assets_Manifest.json'));
  assert.ok(uePaths.includes('Scripts/build_ue5_level.py'));
  assert.ok(uePaths.includes('Config/DefaultEngine.ini'));
  for (const f of ueFiles) {
    assert.equal(/\/\/\s*TODO\b/i.test(f.content), false, `Found TODO stub in ${f.path}`);
  }

  // 5. Both Unity and UE5 exports include real NumPy & Pandas terrain analytics pipeline + requirements.txt
  assert.ok(unityPaths.includes('Scripts/nexora_terrain_analytics.py'));
  assert.ok(unityPaths.includes('requirements.txt'));
  assert.ok(uePaths.includes('Scripts/nexora_terrain_analytics.py'));
  assert.ok(uePaths.includes('requirements.txt'));
  const unityPy = unityFiles.find((f) => f.path === 'Scripts/nexora_terrain_analytics.py')!.content;
  assert.ok(unityPy.includes('import numpy as np'));
  assert.ok(unityPy.includes('import pandas as pd'));
  assert.ok(unityPy.includes('np.gradient'));
  assert.ok(unityPy.includes('pd.DataFrame'));
  assert.ok(unityPy.includes('np.linalg.eigh'));
  assert.ok(unityPy.includes('np.cov'));
  assert.ok(unityPy.includes('np.cross'));
  assert.ok(unityPy.includes('np.linalg.det'));
  assert.ok(unityPy.includes('laplacian'));
  assert.ok(unityPy.includes('integrate_1d'));
  assert.ok(unityPy.includes('shannonEntropyBits'));
  assert.ok(unityPy.includes('bayesianLootPosterior'));
  assert.ok(unityPy.includes('softmaxSpawnTiers'));
  const reqTxt = unityFiles.find((f) => f.path === 'requirements.txt')!.content;
  assert.ok(reqTxt.includes('numpy>='));
  assert.ok(reqTxt.includes('pandas>='));
  const ueSketchfabPy = ueFiles.find((f) => f.path === 'Content/Python/import_sketchfab_assets.py')!.content;
  assert.ok(ueSketchfabPy.includes('pd.DataFrame'));
  assert.ok(ueSketchfabPy.includes('np.mean'));
});

test('Luma Labs Ray-2 & Photon connect across video, keyframes, image-pro, pixel image, and book covers with SSRF-safe URL validation', async () => {
  const { app } = await import('../../serverApp.ts');
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const origFetch = globalThis.fetch;
  const origLumaKey = process.env.LUMAAI_API_KEY;
  const origLumaAltKey = process.env.LUMA_API_KEY;

  try {
    // 1. Without API key -> honest status & 503 on /api/luma/image
    delete process.env.LUMAAI_API_KEY;
    delete process.env.LUMA_API_KEY;

    const statusOffRes = await origFetch(`${baseUrl}/api/luma/status`);
    assert.equal(statusOffRes.status, 200);
    const statusOff = (await statusOffRes.json()) as {
      configured: boolean;
      envVar: string;
      videoModels: string[];
      imageModels: string[];
      connectedTools: string[];
    };
    assert.equal(statusOff.configured, false);
    assert.equal(statusOff.envVar, 'LUMAAI_API_KEY');
    assert.ok(statusOff.videoModels.includes('ray-2'));
    assert.ok(statusOff.imageModels.includes('photon-1'));
    assert.ok(statusOff.connectedTools.length >= 5);

    const providersRes = await origFetch(`${baseUrl}/api/providers`);
    const providersJson = (await providersRes.json()) as {
      providers: Array<{ id: string; configured: boolean; envVar: string }>;
    };
    const lumaProv = providersJson.providers.find((p) => p.id === 'luma');
    assert.ok(lumaProv, 'Expected luma entry in /api/providers');
    assert.equal(lumaProv.configured, false);
    assert.equal(lumaProv.envVar, 'LUMAAI_API_KEY');

    const imgNoKeyRes = await origFetch(`${baseUrl}/api/luma/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Misty alpine peaks' }),
    });
    assert.equal(imgNoKeyRes.status, 503);

    // 2. With key -> reject loopback/http SSRF URLs
    process.env.LUMAAI_API_KEY = 'luma_test_key_only';

    const statusOn = (await (await origFetch(`${baseUrl}/api/luma/status`)).json()) as {
      configured: boolean;
    };
    assert.equal(statusOn.configured, true);

    const ssrfImgRes = await origFetch(`${baseUrl}/api/luma/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Cyberpunk skyline',
        imageRefUrl: 'http://127.0.0.1:8080/internal.png',
      }),
    });
    assert.equal(ssrfImgRes.status, 400);

    const ssrfVidRes = await origFetch(`${baseUrl}/api/video/luma`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Camera dolly shot',
        startImageUrl: 'https://169.254.169.254/latest/meta-data/',
      }),
    });
    assert.equal(ssrfVidRes.status, 400);

    // 3. Mock Luma Photon + Ray-2 API responses -> confirm Photon powers /api/luma/image, /api/ebook/cover, /api/video/scene-images, and /api/video/luma sends concepts + frame0 image
    const fakeImgBytes = Buffer.alloc(1600, 0x42);
    const lumaRequests: Array<{ url: string; body: Record<string, unknown> | null }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      if (urlStr === 'https://api.lumalabs.ai/dream-machine/v1/generations/image') {
        lumaRequests.push({
          url: urlStr,
          body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
        });
        return new Response(
          JSON.stringify({
            id: 'luma_img_1',
            state: 'completed',
            assets: { image: 'https://storage.cdn-luma.com/test/photon_out.jpg' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr === 'https://api.lumalabs.ai/dream-machine/v1/generations') {
        lumaRequests.push({
          url: urlStr,
          body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
        });
        return new Response(
          JSON.stringify({ id: 'luma_vid_1', state: 'processing' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr.startsWith('https://api.lumalabs.ai/dream-machine/v1/generations/luma_vid_1')) {
        return new Response(
          JSON.stringify({
            id: 'luma_vid_1',
            state: 'completed',
            assets: { video: 'https://storage.cdn-luma.com/test/ray2.mp4' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr === 'https://storage.cdn-luma.com/test/photon_out.jpg') {
        return new Response(fakeImgBytes, {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }
      if (urlStr === 'https://storage.cdn-luma.com/test/ray2.mp4') {
        return new Response(Buffer.alloc(2048, 0x01), {
          status: 200,
          headers: { 'Content-Type': 'video/mp4' },
        });
      }
      return new Response('', { status: 404 });
    }) as typeof fetch;

    const lumaImgRes = await origFetch(`${baseUrl}/api/luma/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Golden hour mountain ridge', aspectRatio: '16:9' }),
    });
    assert.equal(lumaImgRes.status, 200);
    const lumaImgData = (await lumaImgRes.json()) as { imageUrl: string; model: string };
    assert.equal(lumaImgData.model, 'photon-1');
    assert.ok(lumaImgData.imageUrl.startsWith('data:image/jpeg;base64,'));

    const coverRes = await origFetch(`${baseUrl}/api/ebook/cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Ocean citadel', title: 'Tideborn', theme: 'Editorial Noir' }),
    });
    assert.equal(coverRes.status, 200);
    const coverData = (await coverRes.json()) as { coverArtUrl: string; providerLabel: string };
    assert.ok(coverData.providerLabel.includes('Luma Labs Photon-1'));
    assert.ok(coverData.coverArtUrl.startsWith('data:image/jpeg;base64,'));

    const sceneImgRes = await origFetch(`${baseUrl}/api/video/scene-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aspectRatio: '16:9',
        style: 'Photorealistic Cinema',
        videoType: 'cinema',
        scenes: [{ id: 's1', title: 'Intro', prompt: 'Desert storm caravan' }],
      }),
    });
    assert.equal(sceneImgRes.status, 200);
    const sceneImgData = (await sceneImgRes.json()) as {
      images: Array<{ id: string; imageUrl: string; model: string }>;
    };
    assert.equal(sceneImgData.images[0].model, 'luma/photon-flash-1');

    const vidRes = await origFetch(`${baseUrl}/api/video/luma`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Sports car hugging coastal highway',
        cameraOverride: 'dolly_zoom',
        startImageUrl: 'https://storage.cdn-luma.com/test/photon_out.jpg',
        durationSeconds: 5,
      }),
    });
    assert.equal(vidRes.status, 200);
    const vidReq = lumaRequests.find((r) => r.url === 'https://api.lumalabs.ai/dream-machine/v1/generations');
    assert.ok(vidReq?.body);
    assert.deepEqual(vidReq.body.concepts, [{ key: 'dolly_zoom' }]);
    assert.deepEqual(vidReq.body.keyframes, {
      frame0: { type: 'image', url: 'https://storage.cdn-luma.com/test/photon_out.jpg' },
    });
  } finally {
    globalThis.fetch = origFetch;
    if (origLumaKey === undefined) delete process.env.LUMAAI_API_KEY;
    else process.env.LUMAAI_API_KEY = origLumaKey;
    if (origLumaAltKey === undefined) delete process.env.LUMA_API_KEY;
    else process.env.LUMA_API_KEY = origLumaAltKey;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Hugging Face Gradio video proxy (LTX-2.5 / Wan 2.2) streams real MP4 via SSE, blocks non-HF SSRF hosts, and returns honest retryable GPU queue errors', async () => {
  const { app } = await import('../../serverApp.ts');
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;
  const origFetch = globalThis.fetch;

  try {
    // 1. Status endpoint returns default LTX-2.5 and Wan 2.2 preset
    const statusRes = await origFetch(`${baseUrl}/api/video/hf-gradio/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as {
      defaultSpace: string;
      presets: Array<{ id: string }>;
    };
    assert.equal(statusJson.defaultSpace, 'Lightricks/LTX-2.5');
    assert.ok(statusJson.presets.some((p) => p.id.includes('Wan2.2')));

    // 2. Reject non-HF/private URLs
    const badHostRes = await origFetch(`${baseUrl}/api/video/hf-gradio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Ocean waves', spaceUrl: 'https://evil.example.com/run' }),
    });
    assert.equal(badHostRes.status, 400);

    const loopbackRes = await origFetch(`${baseUrl}/api/video/hf-gradio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Ocean waves', spaceUrl: 'http://127.0.0.1:7860' }),
    });
    assert.equal(loopbackRes.status, 400);

    // 3. Mock Gradio 5 schema discovery + POST /gradio_api/call + GET SSE stream returning MP4
    const fakeMp4 = Buffer.alloc(2048, 0x11);
    let capturedCallBody: { data?: unknown[] } | null = null;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      if (urlStr === 'https://lightricks-ltx-2-5.hf.space/gradio_api/info') {
        return new Response(
          JSON.stringify({
            named_endpoints: {
              '/text_to_video': {
                parameters: [
                  { parameter_name: 'prompt', label: 'Prompt', type: { type: 'string' } },
                  { parameter_name: 'negative_prompt', label: 'Negative Prompt', type: { type: 'string' } },
                  { parameter_name: 'duration', label: 'Duration (seconds)', parameter_has_default: true, parameter_default: 2 },
                  { parameter_name: 'num_frames', label: 'Number of Frames', parameter_has_default: true, parameter_default: 33 },
                  { parameter_name: 'width', label: 'Width', parameter_has_default: true, parameter_default: 512 },
                  { parameter_name: 'height', label: 'Height', parameter_has_default: true, parameter_default: 320 },
                  { parameter_name: 'fps', label: 'FPS', parameter_has_default: true, parameter_default: 24 },
                ],
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr === 'https://lightricks-ltx-2-5.hf.space/gradio_api/call/text_to_video') {
        capturedCallBody = init?.body ? (JSON.parse(String(init.body)) as { data?: unknown[] }) : null;
        return new Response(JSON.stringify({ event_id: 'evt_test_42' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr === 'https://lightricks-ltx-2-5.hf.space/gradio_api/call/text_to_video/evt_test_42') {
        const sse = [
          'event: generating',
          'data: ["rendering"]',
          '',
          'event: complete',
          'data: [{"video":{"url":"https://lightricks-ltx-2-5.hf.space/gradio_api/file=/tmp/out.mp4"}}]',
          '',
        ].join('\n');
        return new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
      }
      if (urlStr === 'https://lightricks-ltx-2-5.hf.space/gradio_api/file=/tmp/out.mp4') {
        return new Response(fakeMp4, { status: 200, headers: { 'Content-Type': 'video/mp4' } });
      }
      return new Response('', { status: 404 });
    }) as typeof fetch;

    const okRes = await origFetch(`${baseUrl}/api/video/hf-gradio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Drone tracking shot over foggy pine forest at sunrise',
        spaceUrl: 'Lightricks/LTX-2.5',
        durationSeconds: 8,
        enhancePrompt: false,
      }),
    });
    assert.equal(okRes.status, 200);
    const okData = (await okRes.json()) as { videoBase64?: string; mimeType: string; space: string; durationSeconds: number };
    assert.equal(okData.mimeType, 'video/mp4');
    assert.equal(okData.space, 'Lightricks/LTX-2.5');
    assert.equal(okData.durationSeconds, 8);
    assert.ok(okData.videoBase64 && okData.videoBase64.length > 100);
    // Confirm Space's 2s / 33-frame defaults were overridden with 8s / 193 frames / 768x512
    const sentData = (capturedCallBody as { data?: unknown[] } | null)?.data;
    assert.ok(sentData);
    assert.equal(sentData[2], 8);
    assert.equal(sentData[3], 193);
    assert.equal(sentData[4], 768);
    assert.equal(sentData[5], 512);
    assert.equal(sentData[6], 24);

    // 4. Busy GPU queue (429) -> honest retryable error mentioning HF_TOKEN, no fake fallback
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.startsWith(baseUrl)) return origFetch(input, init);
      return new Response('You have exceeded your ZeroGPU runs limit', { status: 429 });
    }) as typeof fetch;

    const busyRes = await origFetch(`${baseUrl}/api/video/hf-gradio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Ocean storm at night',
        spaceUrl: 'Wan-AI/Wan2.2-T2V-A14B',
        enhancePrompt: false,
      }),
    });
    assert.equal(busyRes.status, 429);
    const busyJson = (await busyRes.json()) as { error: string; retryable: boolean };
    assert.equal(busyJson.retryable, true);
    assert.ok(busyJson.error.includes('GPU queue busy'));
    assert.ok(busyJson.error.includes('HF_TOKEN'));

    // 5. VideoStudioView wires generateRealVideo, clean <video controls autoPlay loop>, and Retry button
    const viewSrc = readFileSync(path.join(process.cwd(), 'src/components/VideoStudioView.tsx'), 'utf8');
    assert.ok(viewSrc.includes('generateRealVideo'));
    assert.ok(viewSrc.includes('nexora_hf_video_space_url'));
    assert.ok(viewSrc.includes('autoPlay'));
    assert.ok(viewSrc.includes('Retry'));
  } finally {
    globalThis.fetch = origFetch;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Python NumPy & Pandas runtime executes terrain analytics natively and powers CodingAssistantView Pyodide runner', async () => {
  const {
    PYTHON_NUMPY_PANDAS_STARTER,
    extractRunnablePythonCode,
    looksLikePythonCode,
  } = await import('./pyodideRunner.ts');

  assert.equal(looksLikePythonCode(PYTHON_NUMPY_PANDAS_STARTER), true);
  assert.equal(looksLikePythonCode('<!doctype html><html><body>Hi</body></html>'), false);
  assert.equal(
    extractRunnablePythonCode('Here is code:\n```python\nimport numpy as np\nprint(np.arange(3))\n```'),
    'import numpy as np\nprint(np.arange(3))'
  );

  const { app } = await import('../../serverApp.ts');
  const server = app.listen(0);
  try {
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const res = await fetch(`http://127.0.0.1:${port}/api/game/terrain-analytics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seed: 1337, biome: 'forest', gridSize: 33 }),
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      engine: string;
      numpyVersion?: string;
      pandasVersion?: string;
      linearAlgebra?: { basisDeterminant?: number };
      calculus?: { terrainVolumeIntegralM3?: number };
      probability?: { shannonEntropyBits?: number };
    };
    assert.equal(data.engine, 'python_numpy_pandas');
    assert.ok(data.numpyVersion && data.numpyVersion.length > 0);
    assert.ok(data.pandasVersion && data.pandasVersion.length > 0);
    assert.equal(data.linearAlgebra?.basisDeterminant, 1);
    assert.ok((data.calculus?.terrainVolumeIntegralM3 ?? 0) > 0);
    assert.ok((data.probability?.shannonEntropyBits ?? 0) > 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  const codingSrc = readFileSync(path.join(process.cwd(), 'src/components/CodingAssistantView.tsx'), 'utf8');
  assert.ok(codingSrc.includes('runPythonWithNumpyPandas'));
  assert.ok(codingSrc.includes('PYTHON_NUMPY_PANDAS_STARTER'));
});






