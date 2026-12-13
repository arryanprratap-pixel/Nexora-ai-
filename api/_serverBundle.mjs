// serverApp.ts
import "dotenv/config";
import crypto2 from "node:crypto";
import express from "express";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

// src/utils/nexoraLogic.ts
var AI_MODEL_CATALOG = [
  {
    id: "nexora-core-1",
    label: "NEXORA Core (Native)",
    provider: "nexora",
    providerName: "NEXORA Engine",
    tagline: "Unlimited \xB7 0 External AI Credits",
    specialty: "Built-in zero-credit knowledge & synthesis",
    supportsVision: false,
    recommendedFor: ["chat"]
  },
  {
    id: "atomos-flagship",
    label: "Atomos",
    provider: "tesana",
    providerName: "Tesana",
    tagline: "Tesana's flagship model",
    specialty: "High-depth flagship synthesis, architecture & world design",
    supportsVision: true,
    recommendedFor: ["chat", "game", "coding", "reasoning"]
  },
  {
    id: "muranyi-3.2",
    label: "Muranyi 3.2",
    provider: "muranyi",
    providerName: "Muranyi",
    tagline: "Balanced game generation",
    specialty: "Balanced 3D/2D game mechanics, physics & multi-file web apps",
    supportsVision: true,
    recommendedFor: ["game", "chat"]
  },
  {
    id: "muranyi-fast",
    label: "Muranyi Fast",
    provider: "muranyi",
    providerName: "Muranyi",
    tagline: "Fast edits",
    specialty: "Low-latency incremental tweaks, theme switches & rapid patches",
    supportsVision: false,
    recommendedFor: ["fast_edits", "game", "coding"]
  },
  {
    id: "gpt-4o",
    label: "GPT-4o",
    provider: "openai",
    providerName: "OpenAI ChatGPT",
    tagline: "Language/code generation",
    specialty: "Versatile language, API & full-stack code generation",
    supportsVision: true,
    recommendedFor: ["chat", "coding", "game"]
  },
  {
    id: "gpt-5-mini",
    label: "GPT-5 Mini",
    provider: "openai",
    providerName: "OpenAI ChatGPT",
    tagline: "Language/code generation \xB7 Fast STEM",
    specialty: "Fast language, scripting & structured reasoning",
    supportsVision: true,
    recommendedFor: ["chat", "coding", "reasoning"]
  },
  {
    id: "gpt-4o-mini",
    label: "GPT-4o Mini",
    provider: "openai",
    providerName: "OpenAI ChatGPT",
    tagline: "Fast everyday GPT",
    specialty: "Lightweight conversational language & quick snippets",
    supportsVision: true,
    recommendedFor: ["chat", "fast_edits"]
  },
  {
    id: "claude-sonnet-4-20250514",
    label: "Claude Sonnet 4",
    provider: "anthropic",
    providerName: "Anthropic Claude",
    tagline: "AI coding",
    specialty: "Precision AI coding, refactoring & clean multi-file systems",
    supportsVision: true,
    recommendedFor: ["coding", "game", "chat"]
  },
  {
    id: "claude-3-5-haiku-latest",
    label: "Claude 3.5 Haiku",
    provider: "anthropic",
    providerName: "Anthropic Claude",
    tagline: "Fast AI coding & chat",
    specialty: "Instant code reviews & fast conversational responses",
    supportsVision: true,
    recommendedFor: ["coding", "fast_edits", "chat"]
  },
  {
    id: "kimi-k2",
    label: "Kimi",
    provider: "moonshot",
    providerName: "Moonshot Kimi",
    tagline: "Long-context code & synthesis",
    specialty: "Extended-context synthesis, multi-file analysis & bilingual chat",
    supportsVision: false,
    recommendedFor: ["chat", "coding", "reasoning"]
  },
  {
    id: "fable-5",
    label: "Fable 5",
    provider: "fable",
    providerName: "Fable",
    tagline: "AI reasoning \xB7 Third-party technical breakdown",
    specialty: "Structured multi-step AI reasoning & technical decomposition",
    supportsVision: false,
    recommendedFor: ["reasoning", "coding", "chat"]
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    provider: "gemini",
    providerName: "Google Gemini",
    tagline: "Fast multimodal reasoning",
    specialty: "Multimodal vision, audio, and general generation",
    supportsVision: true,
    recommendedFor: ["chat", "game", "coding"]
  },
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash Lite",
    provider: "gemini",
    providerName: "Google Gemini",
    tagline: "Ultra-low latency responses",
    specialty: "High-throughput instant edits and low-latency completions",
    supportsVision: true,
    recommendedFor: ["fast_edits", "chat"]
  },
  {
    id: "deepseek-chat",
    label: "DeepSeek V3",
    provider: "deepseek",
    providerName: "DeepSeek",
    tagline: "High-efficiency general & code AI",
    supportsVision: false,
    recommendedFor: ["coding", "chat"]
  },
  {
    id: "deepseek-reasoner",
    label: "DeepSeek R1",
    provider: "deepseek",
    providerName: "DeepSeek",
    tagline: "Deep step-by-step reasoning",
    supportsVision: false,
    recommendedFor: ["reasoning", "coding"]
  },
  {
    id: "x-ai/grok-3-mini",
    label: "xAI Grok 3 Mini",
    provider: "openrouter",
    providerName: "OpenRouter Hub",
    tagline: "Grok via OpenRouter",
    supportsVision: false,
    recommendedFor: ["chat"]
  },
  {
    id: "meta-llama/llama-3.3-70b-instruct",
    label: "Meta Llama 3.3 70B",
    provider: "openrouter",
    providerName: "OpenRouter Hub",
    tagline: "Open-weights Llama via OpenRouter",
    supportsVision: false,
    recommendedFor: ["chat"]
  },
  {
    id: "mistralai/mistral-large-2411",
    label: "Mistral Large",
    provider: "openrouter",
    providerName: "OpenRouter Hub",
    tagline: "Mistral flagship via OpenRouter",
    supportsVision: false,
    recommendedFor: ["chat"]
  },
  {
    id: "qwen/qwen-2.5-72b-instruct",
    label: "Qwen 2.5 72B",
    provider: "openrouter",
    providerName: "OpenRouter Hub",
    tagline: "Alibaba Qwen via OpenRouter",
    supportsVision: false,
    recommendedFor: ["chat", "coding"]
  }
];
var MODEL_ALIASES = {
  "o3-mini": "gpt-5-mini",
  "o4-mini": "gpt-5-mini",
  atomos: "atomos-flagship",
  "tesana-atomos": "atomos-flagship",
  "muranyi-3": "muranyi-3.2",
  muranyi: "muranyi-3.2",
  "muranyi-edit": "muranyi-fast",
  gpt: "gpt-4o",
  claude: "claude-sonnet-4-20250514",
  kimi: "kimi-k2",
  "moonshotai/kimi-k2": "kimi-k2",
  fable: "fable-5",
  "fable-5-reasoning": "fable-5"
};
function getModelSpec(modelId) {
  const key = (modelId || "").trim().toLowerCase();
  const resolvedId = modelId && MODEL_ALIASES[modelId] || key && MODEL_ALIASES[key] || modelId;
  return AI_MODEL_CATALOG.find((m) => m.id === resolvedId) || AI_MODEL_CATALOG[0];
}
function normalizeStoryboardDurations(scenes, targetTotalSeconds) {
  if (scenes.length === 0) return [];
  const safeTarget = Math.max(10, targetTotalSeconds);
  const rawTotal = scenes.reduce(
    (sum, s) => sum + (Number.isFinite(s.durationSeconds) && s.durationSeconds > 0 ? s.durationSeconds : 10),
    0
  );
  const factor = safeTarget / rawTotal;
  let accumulated = 0;
  return scenes.map((scene, index) => {
    const base = Number.isFinite(scene.durationSeconds) && scene.durationSeconds > 0 ? scene.durationSeconds : 10;
    if (index === scenes.length - 1) {
      const remaining = Math.max(3, Math.round(safeTarget - accumulated));
      return { ...scene, durationSeconds: remaining };
    }
    const scaled = Math.max(3, Math.round(base * factor));
    accumulated += scaled;
    return { ...scene, durationSeconds: scaled };
  });
}
function inferVideoFormatFromText(topic, requestedType) {
  if (requestedType === "3d_animation" || requestedType === "2d_motion" || requestedType === "whiteboard_explainer" || requestedType === "cinematic_story" || requestedType === "presentation_slideshow" || requestedType === "shorts") {
    return requestedType;
  }
  const lower = (topic || "").toLowerCase();
  if (/\b(presentation|slideshow|slide\s*deck|pitch\s*deck|keynote|powerpoint|ppt|slides|quarterly\s*review|investor\s*deck|deck)\b/.test(
    lower
  )) {
    return "presentation_slideshow";
  }
  if (/\b(youtube\s*shorts?|yt\s*shorts?|shorts|reels?|tiktok|vertical\s*video|9:16|viral\s*clip)\b/.test(
    lower
  )) {
    return "shorts";
  }
  if (/\b(explain|tutorial|how|why|photosynthesis|math|maths|algebra|geometry|physics|chemistry|biology|homework|diagram|lesson|study|step by step)\b/.test(
    lower
  )) {
    return "whiteboard_explainer";
  }
  if (/\b(documentary|history|biography|ancient|empire|war|epic|cinematic|film|mystery|legend)\b/.test(
    lower
  )) {
    return "cinematic_story";
  }
  if (/\b(2d|motion graphics|infographic|marketing|startup|app|software|coding|youtube|facts|top 5|listicle)\b/.test(
    lower
  )) {
    return "2d_motion";
  }
  return "3d_animation";
}
function inferBiomeFromText(text, style) {
  const lower = (text || "").toLowerCase();
  if (style === "Space & Cosmos") return "space";
  if (/\b(space|planet|solar system|astronaut|galaxy|cosmos|nebula|moon|mars|rocket|universe|orbit)\b/.test(lower)) {
    return "space";
  }
  if (/\b(dance|dancing|party|club|dj|disco|concert|stage|hip hop|rap|music video|tiktok|reels|singing)\b/.test(lower)) {
    return "indoor_studio";
  }
  if (/\b(cyber|cyberpunk|neon|robot|arena|gaming|esports|mech|futuristic|hologram|virtual|arcade|roblox|obby|minecraft|parkour)\b/.test(lower)) {
    return "cyber_arena";
  }
  if (/\b(dragon|castle|magic|wizard|kingdom|knight|sword|fantasy|fairy|dungeon|portal|spell|enchanted)\b/.test(lower)) {
    return "fantasy_kingdom";
  }
  if (/\b(city|street|road|car|racing|traffic|urban|building|skyscraper|vlog|downtown|bus|highway|taxi|police|chase)\b/.test(lower)) {
    return "city";
  }
  if (/\b(school|class|classroom|homework|study|math|maths|physics|chemistry|teacher|student|exam|board|desk|lecture|book)\b/.test(lower)) {
    return "classroom";
  }
  if (/\b(studio|office|coding|programming|python|javascript|ai|youtube|podcast|room|kitchen|living room)\b/.test(lower)) {
    return "indoor_studio";
  }
  if (/\b(ocean|sea|beach|island|boat|ship|water|river|lake|pirate|fish|swim|wave|surf)\b/.test(lower)) {
    return "ocean";
  }
  if (/\b(desert|sand|dune|camel|pyramid|oasis|canyon|safari)\b/.test(lower)) {
    return "desert";
  }
  if (/\b(mountain|snow|hill|climb|alps|everest|winter|peak|valley)\b/.test(lower)) {
    return "mountain";
  }
  if (/\b(forest|park|meadow|jungle|garden|village|woods|nature|trees)\b/.test(lower)) {
    return "forest";
  }
  return "forest";
}
function inferWeatherFromText(text, biome, mood) {
  const lower = (text || "").toLowerCase();
  if (/\b(rain|rainy|storm|thunder|monsoon|drizzle|downpour)\b/.test(lower) || mood === "stormy") {
    return "rain";
  }
  if (/\b(snow|snowing|blizzard|winter|frost|icy|glacier)\b/.test(lower) || biome === "mountain") {
    return "snow";
  }
  if (/\b(fire|flame|volcano|lava|campfire|dragon|battle|spark|embers)\b/.test(lower) || biome === "fantasy_kingdom") {
    return "embers";
  }
  if (/\b(wind|breeze|gale|sail|sandstorm|desert)\b/.test(lower) || biome === "desert" || biome === "ocean") {
    return "wind";
  }
  return "clear";
}
function enforceCharacterConsistency(scenes) {
  if (scenes.length <= 1) return scenes;
  const leadRoleMap = /* @__PURE__ */ new Map();
  return scenes.map((scene) => {
    const updatedActors = (scene.actors || []).map((actor, idx) => {
      if (idx === 0) {
        const existing = leadRoleMap.get(actor.role);
        if (existing) {
          return {
            ...actor,
            id: existing.id,
            color: existing.color,
            accentColor: existing.accentColor,
            scale: existing.scale
          };
        }
        leadRoleMap.set(actor.role, {
          id: actor.id,
          color: actor.color,
          accentColor: actor.accentColor,
          scale: actor.scale
        });
      }
      return actor;
    });
    return { ...scene, actors: updatedActors };
  });
}
function validateVideoStoryboardQuality(storyboard) {
  const warnings = [];
  const totalScenes = storyboard.scenes.length;
  let movingSceneCount = 0;
  let minTravelDistance = Number.POSITIVE_INFINITY;
  const seenLeadColors = /* @__PURE__ */ new Map();
  let characterConsistent = true;
  for (const scene of storyboard.scenes) {
    const lead = scene.actors?.[0];
    if (lead) {
      const prevColor = seenLeadColors.get(lead.role);
      if (prevColor && prevColor !== lead.color) {
        characterConsistent = false;
        warnings.push(`Lead ${lead.role} changed color in ${scene.title}`);
      } else {
        seenLeadColors.set(lead.role, lead.color);
      }
    }
    let maxDistInScene = 0;
    for (const actor of scene.actors || []) {
      const d = Math.hypot(
        (actor.endPos?.[0] ?? 0) - (actor.startPos?.[0] ?? 0),
        (actor.endPos?.[1] ?? 0) - (actor.startPos?.[1] ?? 0)
      );
      if (d > maxDistInScene) maxDistInScene = d;
    }
    if (maxDistInScene >= 1.5 || (scene.actors?.some((a) => a.action !== "idle") ?? false)) {
      movingSceneCount += 1;
    } else {
      warnings.push(`Scene "${scene.title}" lacks actor motion`);
    }
    if (maxDistInScene < minTravelDistance) {
      minTravelDistance = maxDistInScene;
    }
    if (!scene.narration?.trim()) {
      warnings.push(`Scene "${scene.title}" has empty narration`);
    }
  }
  if (!Number.isFinite(minTravelDistance)) minTravelDistance = 0;
  return {
    passed: totalScenes > 0 && movingSceneCount === totalScenes && characterConsistent,
    movingSceneCount,
    totalScenes,
    characterConsistent,
    minTravelDistance: Math.round(minTravelDistance * 100) / 100,
    warnings
  };
}
function validatePlayableGameHtml(html) {
  const source = (html || "").trim();
  const lower = source.toLowerCase();
  const validHtml = (lower.includes("<html") || lower.includes("<!doctype html")) && lower.includes("</html>") && (lower.includes("<script") || lower.includes("<body"));
  const usesThreeJs = /three(?:\.min|\.module)?\.js|from\s+['"]three['"]|new\s+THREE\./i.test(source);
  const hasTouchControls = /touchstart|pointerdown|joystick|thumbstick|touch-action/i.test(source);
  const hasDeltaTime = /getDelta|requestAnimationFrame|performance\.now|setInterval/i.test(source);
  const hasCollisionLogic = /Box3|intersectsBox|collide|collision|aabb|distanceTo|Math\.hypot/i.test(source);
  const lineCount = source ? source.split("\n").length : 0;
  return {
    validHtml,
    usesThreeJs,
    hasTouchControls,
    hasDeltaTime,
    hasCollisionLogic,
    lineCount
  };
}
var GAME_ENGINE_CATALOG = [
  {
    id: "threejs",
    label: "Three.js 3D (WebGL)",
    shortLabel: "Three.js 3D",
    language: "HTML5 / Three.js",
    fileExt: "html",
    supportsWebPreview: true
  },
  {
    id: "canvas2d",
    label: "HTML5 2D Canvas",
    shortLabel: "HTML5 2D Canvas",
    language: "HTML5 / 2D Canvas",
    fileExt: "html",
    supportsWebPreview: true
  },
  {
    id: "webapp",
    label: "Full Web App (HTML/CSS/JS)",
    shortLabel: "Full Web App",
    language: "HTML5 / CSS / JS",
    fileExt: "html",
    supportsWebPreview: true
  },
  {
    id: "blender",
    label: "Blender 3D (Python bpy)",
    shortLabel: "Blender Python (bpy)",
    language: "Python (bpy)",
    fileExt: "py",
    supportsWebPreview: true
  }
];
var LEGACY_ENGINE_SPECS = [
  {
    id: "unity",
    label: "Unity Engine (C#)",
    shortLabel: "Unity C#",
    language: "C#",
    fileExt: "cs",
    supportsWebPreview: true
  },
  {
    id: "roblox",
    label: "Roblox Studio (Luau)",
    shortLabel: "Roblox Luau",
    language: "Luau",
    fileExt: "luau",
    supportsWebPreview: true
  }
];
function getEngineSpec(engine) {
  return GAME_ENGINE_CATALOG.find((e) => e.id === engine) || LEGACY_ENGINE_SPECS.find((e) => e.id === engine) || GAME_ENGINE_CATALOG[0];
}
function inferEngineLanguageFromPath(filePath, engine) {
  const lower = (filePath || "").toLowerCase();
  if (lower.endsWith(".cs")) return "csharp";
  if (lower.endsWith(".luau") || lower.endsWith(".lua")) return "lua";
  if (lower.endsWith(".py")) return "python";
  if (lower.endsWith(".css")) return "css";
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".jsx")) return "javascript";
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return "typescript";
  if (lower.endsWith(".sql")) return "sql";
  if (lower.endsWith(".md")) return "markdown";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".env") || lower.endsWith(".env.example")) return "text";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (engine === "unity") return "csharp";
  if (engine === "roblox") return "lua";
  if (engine === "blender") return "python";
  return "html";
}
function extractMultiFileProject(rawText, engine, creationKind, fallbackTitle = "NEXORA 3D Project") {
  let text = (rawText || "").trim();
  const titleMatch = text.match(/<!--\s*TITLE:\s*([\s\S]{1,100}?)\s*-->/i);
  const summaryMatch = text.match(/<!--\s*SUMMARY:\s*([\s\S]{1,320}?)\s*-->/i);
  const setupMatch = text.match(/<!--\s*SETUP:\s*([\s\S]{1,800}?)\s*-->/i);
  const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim() || fallbackTitle;
  const engineSpec = getEngineSpec(engine);
  const summary = summaryMatch?.[1]?.replace(/\s+/g, " ").trim() || `Generated complete ${engineSpec.shortLabel} ${creationKind === "video3d" ? "3D animation/video" : creationKind === "webapp" ? "web app" : "game"} scripts.`;
  const setupGuide = setupMatch?.[1]?.replace(/\s+/g, " ").trim() || "";
  text = text.replace(/<!--\s*(?:TITLE|SUMMARY|SETUP):[\s\S]*?-->/gi, "").trim();
  const fileHeaderRegex = /^===\s*FILE:\s*([^\n=]+?)\s*===\s*$/gm;
  const matches = [...text.matchAll(fileHeaderRegex)];
  const files = [];
  if (matches.length > 0) {
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const rawPath = (m[1] || "").trim().replace(/^['"`]|['"`]$/g, "");
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index ?? text.length : text.length;
      let content = text.slice(start, end).trim();
      content = content.replace(/^```[a-zA-Z0-9_-]*\s*/i, "").replace(/\s*```$/i, "").trim();
      if (!rawPath || !content) continue;
      files.push({
        path: rawPath,
        language: inferEngineLanguageFromPath(rawPath, engine),
        content
      });
    }
  }
  if (files.length === 0 && text.length > 20) {
    const cleanedSingle = text.replace(/^```[a-zA-Z0-9_-]*\s*/i, "").replace(/\s*```$/i, "").trim();
    const defaultPath = engine === "unity" ? creationKind === "video3d" ? "Assets/Scripts/CinematicDirector.cs" : "Assets/Scripts/GameController.cs" : engine === "roblox" ? creationKind === "video3d" ? "StarterPlayer/StarterPlayerScripts/CutsceneDirector.client.luau" : "ServerScriptService/GameManager.server.luau" : engine === "blender" ? creationKind === "video3d" ? "scripts/render_3d_animation.py" : "scripts/scene_builder.py" : "index.html";
    if (cleanedSingle.length > 20) {
      files.push({
        path: defaultPath,
        language: inferEngineLanguageFromPath(defaultPath, engine),
        content: cleanedSingle
      });
    }
  }
  return { title, summary, setupGuide, files };
}
function sanitizeGithubRepoName(rawName) {
  const cleaned = (rawName || "").toLowerCase().trim().replace(/[^a-z0-9._-]+/g, "-").replace(/\.{2,}/g, "-").replace(/-{2,}/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  if (!cleaned || !/[a-z0-9]/.test(cleaned)) {
    return `nexora-project-${Date.now().toString(36)}`;
  }
  return cleaned;
}
function sanitizeDeployFilePath(rawPath) {
  const normalized = (rawPath || "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!normalized || normalized.includes("..") || normalized.startsWith(".git/")) {
    return null;
  }
  const safeSegments = normalized.split("/").map((seg) => seg.trim()).filter((seg) => Boolean(seg && seg !== "." && seg !== ".."));
  if (safeSegments.length === 0) return null;
  return safeSegments.join("/");
}
function buildGithubPagesUrl(owner, repoName) {
  const safeOwner = (owner || "").trim();
  const safeRepo = sanitizeGithubRepoName(repoName);
  if (safeOwner && safeRepo === `${safeOwner.toLowerCase()}.github.io`) {
    return `https://${safeOwner}.github.io/`;
  }
  return `https://${safeOwner}.github.io/${safeRepo}/`;
}
function escapeHtmlBasic(str) {
  return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function buildShowcaseIndexHtml(params) {
  const spec = getEngineSpec(params.engine);
  const titleSafe = escapeHtmlBasic(params.title || "NEXORA 3D Project");
  const summarySafe = escapeHtmlBasic(params.summary || "");
  const setupSafe = escapeHtmlBasic(
    params.setupGuide || `Open the scripts below inside ${spec.label} to run and customize your ${params.creationKind === "video3d" ? "3D animation" : "3D game"}.`
  );
  const fileCards = params.files.map(
    (f, idx) => `<section class="card">
  <div class="card-head">
    <strong>${escapeHtmlBasic(f.path)}</strong>
    <button type="button" class="copy-btn" data-copy-idx="${idx}">Copy</button>
  </div>
  <pre><code id="code-${idx}">${escapeHtmlBasic(f.content)}</code></pre>
</section>`
  ).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${titleSafe}</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #090d16; color: #e2e8f0; line-height: 1.55; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 36px 20px 64px; }
    .meta { font-size: 13px; color: #38bdf8; margin-bottom: 6px; }
    h1 { margin: 0 0 10px; font-size: 28px; color: #ffffff; }
    .summary { color: #94a3b8; margin: 0 0 20px; }
    .setup { background: #101726; border: 1px solid #1e293b; border-radius: 12px; padding: 14px 16px; margin-bottom: 24px; font-size: 14px; color: #cbd5e1; }
    .card { background: #0d1321; border: 1px solid #1e293b; border-radius: 12px; overflow: hidden; margin-bottom: 18px; }
    .card-head { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-bottom: 1px solid #1e293b; background: #101726; font-size: 13px; }
    button { background: #2563eb; color: #fff; border: 0; border-radius: 8px; padding: 5px 12px; font-size: 12px; font-weight: 600; cursor: pointer; }
    button:hover { background: #1d4ed8; }
    pre { margin: 0; padding: 14px; overflow-x: auto; font-size: 12.5px; color: #e2e8f0; }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="meta">${escapeHtmlBasic(spec.label)} \xB7 ${params.creationKind === "video3d" ? "3D Video / Animation" : "3D Game"}</div>
    <h1>${titleSafe}</h1>
    <p class="summary">${summarySafe}</p>
    <div class="setup"><strong>Run Guide:</strong> ${setupSafe}</div>
    ${fileCards}
  </main>
  <script>
    document.querySelectorAll('.copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = btn.getAttribute('data-copy-idx');
        var el = document.getElementById('code-' + idx);
        if (!el || !navigator.clipboard) return;
        navigator.clipboard.writeText(el.textContent || '');
      });
    });
  </script>
</body>
</html>`;
}
function inferAutoGameCamera(prompt) {
  const lower = (prompt || "").toLowerCase();
  if (/\b(car|racing|race|drift|truck|bike|motorcycle|highway|rally|plane|jet|flight|spaceship|starship|boat|speedboat)\b/.test(
    lower
  )) {
    return "Chase Cam";
  }
  if (/\b(first[- ]?person|fps|cockpit|rooftop|parkour|mirror|horror|maze|shooter|sniper|vr)\b/.test(
    lower
  )) {
    return "First-Person";
  }
  if (/\b(isometric|top[- ]?down|strategy|tower[- ]?defense|city[- ]?builder|tycoon|rts|tactics|chess|board|diablo)\b/.test(
    lower
  )) {
    return "Isometric 3D";
  }
  return "Third-Person";
}
var DEFAULT_IMAGE_EDIT_ADJUSTMENTS = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hueRotate: 0,
  sepia: 0,
  blur: 0,
  vignette: 0,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  caption: "",
  captionPosition: "bottom"
};
var PHOTO_EDIT_PRESETS = [
  { id: "original", label: "Original", patch: { ...DEFAULT_IMAGE_EDIT_ADJUSTMENTS } },
  {
    id: "cinema",
    label: "Cinema Teal",
    patch: { brightness: 104, contrast: 122, saturate: 118, hueRotate: -8, sepia: 8, vignette: 35, blur: 0 }
  },
  {
    id: "vivid",
    label: "Vivid HDR",
    patch: { brightness: 108, contrast: 118, saturate: 148, hueRotate: 4, sepia: 0, vignette: 18, blur: 0 }
  },
  {
    id: "noir",
    label: "Noir B&W",
    patch: { brightness: 102, contrast: 138, saturate: 0, hueRotate: 0, sepia: 12, vignette: 52, blur: 0 }
  },
  {
    id: "vintage",
    label: "Warm Film",
    patch: { brightness: 104, contrast: 110, saturate: 90, hueRotate: 8, sepia: 46, vignette: 36, blur: 0 }
  },
  {
    id: "cyber",
    label: "Cyber Glow",
    patch: { brightness: 106, contrast: 126, saturate: 165, hueRotate: -22, sepia: 0, vignette: 42, blur: 0 }
  }
];

// src/utils/projectFileTree.ts
function cleanScriptIndent(code) {
  const lines = code.replace(/\r\n/g, "\n").split("\n");
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length === 0) return "";
  const indents = lines.filter((l) => l.trim().length > 0).map((l) => l.match(/^(\s*)/)?.[1].length ?? 0);
  const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((l) => l.length >= minIndent ? l.slice(minIndent) : l).join("\n");
}
function makePackageJson(title, engine, creationKind) {
  const slug = sanitizeGithubRepoName(title || "nexora-project");
  const pkg = {
    name: slug,
    version: "1.0.0",
    private: true,
    description: `${title || "Interactive Build"} (${engine} \xB7 ${creationKind})`,
    scripts: {
      start: "npx serve ."
    }
  };
  if (engine === "threejs") {
    pkg.dependencies = {
      three: "^0.160.0"
    };
  }
  return {
    path: "package.json",
    language: "json",
    content: JSON.stringify(pkg, null, 2)
  };
}
function splitHtmlIntoModularFiles(html, options) {
  const source = (html || "").trim();
  if (!source) return [];
  if (options.explicitFiles && options.explicitFiles.length > 1) {
    const hasPkg = options.explicitFiles.some((f) => f.path === "package.json");
    return hasPkg ? options.explicitFiles : [...options.explicitFiles, makePackageJson(options.title, options.engine, options.creationKind)];
  }
  const cssPath = options.engine === "canvas2d" ? "styles/arcade.css" : "styles/main.css";
  const cssBlocks = [];
  let workingHtml = source.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, inner) => {
    const cleaned = cleanScriptIndent(inner || "");
    if (cleaned) cssBlocks.push(cleaned);
    return cssBlocks.length === 1 ? `<link rel="stylesheet" href="${cssPath}" />` : "";
  });
  const files = [];
  const extractedScripts = [];
  let inlineCounter = 0;
  workingHtml = workingHtml.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (fullMatch, attrs, inner) => {
      const trimmedAttrs = (attrs || "").trim();
      if (/\bsrc\s*=/i.test(trimmedAttrs)) {
        return fullMatch;
      }
      if (/type\s*=\s*['"]importmap['"]/i.test(trimmedAttrs)) {
        return fullMatch;
      }
      if (/id\s*=\s*['"]nx-(storage-shim|boot-guard|api-bridge)['"]/i.test(trimmedAttrs)) {
        return "";
      }
      const trimmedBody = cleanScriptIndent(inner || "");
      if (!trimmedBody) return "";
      const isModule = /\btype\s*=\s*['"]module['"]/i.test(trimmedAttrs);
      if (!isModule && trimmedBody.length < 180 && /start-btn/.test(trimmedBody)) {
        return fullMatch;
      }
      inlineCounter += 1;
      let targetPath = "";
      if (options.engine === "threejs") {
        targetPath = isModule ? "src/main.js" : inlineCounter === 1 ? "src/boot.js" : `src/script-${inlineCounter}.js`;
      } else if (options.engine === "canvas2d") {
        targetPath = inlineCounter === 1 ? "src/game.js" : `src/module-${inlineCounter}.js`;
      } else {
        targetPath = inlineCounter === 1 ? "src/app.js" : `src/module-${inlineCounter}.js`;
      }
      while (extractedScripts.some((s) => s.path === targetPath)) {
        inlineCounter += 1;
        targetPath = `src/module-${inlineCounter}.js`;
      }
      extractedScripts.push({ path: targetPath, isModule, content: trimmedBody });
      return isModule ? `<script type="module" src="${targetPath}"></script>` : `<script src="${targetPath}"></script>`;
    }
  );
  files.push({
    path: "index.html",
    language: "html",
    content: workingHtml.replace(/\n{3,}/g, "\n\n").trim()
  });
  if (cssBlocks.length > 0) {
    files.push({
      path: cssPath,
      language: "css",
      content: cssBlocks.join("\n\n")
    });
  }
  for (const s of extractedScripts) {
    const cfgMatch = s.content.match(/^(?:const|let)\s+CFG\s*=\s*(\{[\s\S]*?\});/m);
    if (s.isModule && cfgMatch && cfgMatch[1].startsWith("{") && !extractedScripts.some((o) => o.path === "src/config.js")) {
      try {
        JSON.parse(cfgMatch[1]);
        files.push({
          path: "src/config.js",
          language: "javascript",
          content: `export const CFG = ${cfgMatch[1]};`
        });
        const updatedMain = s.content.replace(
          cfgMatch[0],
          `import { CFG } from './config.js';`
        );
        files.push({
          path: s.path,
          language: inferEngineLanguageFromPath(s.path, options.engine),
          content: updatedMain
        });
        continue;
      } catch {
      }
    }
    files.push({
      path: s.path,
      language: inferEngineLanguageFromPath(s.path, options.engine),
      content: s.content
    });
  }
  files.push(makePackageJson(options.title, options.engine, options.creationKind));
  return files;
}
function buildFullStackPreviewApiBridgeScript(fileMap) {
  const sqlEntries = Array.from(fileMap.entries()).filter(([p]) => p.toLowerCase().endsWith(".sql"));
  const serverEntries = Array.from(fileMap.entries()).filter(
    ([p]) => /^server\/|^backend\/|^api\//i.test(p)
  );
  if (sqlEntries.length === 0 && serverEntries.length === 0) return "";
  const schemaSql = sqlEntries.map(([, c]) => c).join("\n\n");
  const serverCode = serverEntries.map(([, c]) => c).join("\n");
  const routeHints = [];
  const routeRx = /app\.(?:get|post|put|patch|delete)\s*\(\s*['"`]\/api\/([a-z0-9_-]+)/gi;
  let rm;
  while ((rm = routeRx.exec(serverCode)) !== null) {
    if (rm[1] && rm[1] !== "health" && rm[1] !== "stats" && !routeHints.includes(rm[1])) {
      routeHints.push(rm[1]);
    }
  }
  const clientCode = Array.from(fileMap.entries()).filter(([p]) => /\.(html|js)$/i.test(p) && !/^server\/|^backend\//i.test(p)).map(([, c]) => c).join("\n");
  const wrapListResponse = /\b(?:res|data|json|listJson|payload|body)\s*\.\s*(?:items|rows)\b/.test(clientCode) && !/\b(?:res|data|json|listJson|payload|body)\s*\.\s*map\s*\(|Array\.isArray\s*\(/.test(clientCode);
  const safePayload = JSON.stringify({ schemaSql, routeHints, wrapListResponse }).replace(/<\/script/gi, "<\\/script");
  return `<script id="nx-api-bridge">
(function(){
  if (window.__nxApiBridgeReady) return;
  window.__nxApiBridgeReady = true;
  var cfg = ${safePayload};
  var memStorage = {};
  function readStore(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return memStorage[key] || null; }
  }
  function writeStore(key, val) {
    memStorage[key] = val;
    try { window.localStorage.setItem(key, val); } catch (e) {}
  }

  function splitSqlTuple(tupleStr) {
    var vals = [];
    var cur = '';
    var inStr = false;
    for (var i = 0; i < tupleStr.length; i++) {
      var ch = tupleStr[i];
      if (inStr) {
        if (ch === "'" && tupleStr[i + 1] === "'") { cur += "'"; i++; continue; }
        if (ch === "'") { inStr = false; continue; }
        cur += ch;
      } else {
        if (ch === "'") { inStr = true; continue; }
        if (ch === ',') { vals.push(cur.trim()); cur = ''; continue; }
        cur += ch;
      }
    }
    vals.push(cur.trim());
    return vals.map(function(v) {
      if (v === '' || /^null$/i.test(v)) return null;
      if (/^true$/i.test(v)) return true;
      if (/^false$/i.test(v)) return false;
      if (/^-?d+(?:.d+)?$/.test(v)) return Number(v);
      return v;
    });
  }

  function parseSeedDatabase(sql) {
    var tables = {};
    if (!sql) return tables;
    var createRx = /CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?["'\`]?([a-zA-Z0-9_]+)["'\`]?\\s*\\(([\\s\\S]*?)\\)\\s*;/gi;
    var cm;
    while ((cm = createRx.exec(sql)) !== null) {
      var tName = cm[1];
      if (!tables[tName]) tables[tName] = { cols: [], rows: [], nextId: 1 };
      var body = cm[2] || '';
      body.split(/\\n|,\\s*(?=[a-zA-Z0-9_"'\`]+\\s+)/).forEach(function(line) {
        var clean = line.trim().replace(/,$/, '');
        if (!clean || /^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)\\b/i.test(clean)) return;
        var colM = clean.match(/^["'\`]?([a-zA-Z0-9_]+)["'\`]?\\s+/);
        if (colM && tables[tName].cols.indexOf(colM[1]) === -1) {
          tables[tName].cols.push(colM[1]);
        }
      });
    }

    var insertRx = /INSERT\\s+(?:OR\\s+IGNORE\\s+)?INTO\\s+["'\`]?([a-zA-Z0-9_]+)["'\`]?\\s*(?:\\(([^)]+)\\))?\\s*VALUES\\s*([\\s\\S]*?)\\s*;/gi;
    var im;
    while ((im = insertRx.exec(sql)) !== null) {
      var tbl = im[1];
      if (!tables[tbl]) tables[tbl] = { cols: [], rows: [], nextId: 1 };
      var cols = im[2]
        ? im[2].split(',').map(function(c) { return c.trim().replace(/["'\`]/g, ''); })
        : tables[tbl].cols.slice();
      var valuesBlock = im[3] || '';
      var i = 0;
      while (i < valuesBlock.length) {
        if (valuesBlock[i] === '(') {
          var depth = 1, start = i + 1, inQ = false;
          i++;
          while (i < valuesBlock.length && depth > 0) {
            if (inQ) {
              if (valuesBlock[i] === "'" && valuesBlock[i + 1] === "'") { i += 2; continue; }
              if (valuesBlock[i] === "'") inQ = false;
            } else {
              if (valuesBlock[i] === "'") inQ = true;
              else if (valuesBlock[i] === '(') depth++;
              else if (valuesBlock[i] === ')') depth--;
            }
            i++;
          }
          var tupleRaw = valuesBlock.slice(start, i - 1);
          var parsedVals = splitSqlTuple(tupleRaw);
          var rowObj = {};
          for (var cIdx = 0; cIdx < cols.length; cIdx++) {
            rowObj[cols[cIdx]] = parsedVals[cIdx] !== undefined ? parsedVals[cIdx] : null;
          }
          if (rowObj.id === undefined || rowObj.id === null) {
            rowObj.id = tables[tbl].nextId++;
          } else if (typeof rowObj.id === 'number' && rowObj.id >= tables[tbl].nextId) {
            tables[tbl].nextId = rowObj.id + 1;
          }
          tables[tbl].rows.push(rowObj);
        } else {
          i++;
        }
      }
    }
    return tables;
  }

  var storeKey = 'nx_sql_db_' + (function(s){
    var h = 2166136261;
    for (var k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  })(cfg.schemaSql || (cfg.routeHints || []).join(','));

  var dbState = null;
  var savedRaw = readStore(storeKey);
  if (savedRaw) {
    try {
      var parsedSaved = JSON.parse(savedRaw);
      if (parsedSaved && typeof parsedSaved === 'object') dbState = parsedSaved;
    } catch (e) {}
  }
  if (!dbState) {
    dbState = parseSeedDatabase(cfg.schemaSql);
    if (Object.keys(dbState).length === 0) {
      var defaultTbl = (cfg.routeHints && cfg.routeHints[0]) || 'items';
      dbState[defaultTbl] = { cols: ['id', 'title', 'status', 'created_at'], rows: [], nextId: 1 };
    }
    writeStore(storeKey, JSON.stringify(dbState));
  }

  function findTable(resource) {
    var keys = Object.keys(dbState);
    if (dbState[resource]) return resource;
    var singular = resource.replace(/ies$/, 'y').replace(/s$/, '');
    var plural = resource + 's';
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === singular || k === plural || k.toLowerCase() === resource.toLowerCase()) return k;
    }
    return keys[0] || resource;
  }

  function jsonResp(data, status) {
    return Promise.resolve(new Response(JSON.stringify(data), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json' }
    }));
  }

  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function(input, init) {
    var urlStr = typeof input === 'string' ? input : (input && input.url) || '';
    var apiPath = '';
    try {
      var u = new URL(urlStr, 'http://localhost:3000');
      if (u.pathname && u.pathname.indexOf('/api/') === 0) apiPath = u.pathname + u.search;
    } catch (e) {
      if (urlStr.indexOf('/api/') === 0) apiPath = urlStr;
    }
    if (!apiPath) {
      return origFetch ? origFetch(input, init) : Promise.reject(new Error('Fetch unavailable'));
    }

    var qIdx = apiPath.indexOf('?');
    var pathname = qIdx >= 0 ? apiPath.slice(0, qIdx) : apiPath;
    var search = qIdx >= 0 ? apiPath.slice(qIdx + 1) : '';
    var params = new URLSearchParams(search);
    var method = ((init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET').toUpperCase();
    var bodyData = {};
    if (init && typeof init.body === 'string' && init.body.trim()) {
      try { bodyData = JSON.parse(init.body); } catch (e) { return jsonResp({ error: 'Invalid JSON body' }, 400); }
    }

    if (pathname === '/api/health') {
      return jsonResp({ ok: true, mode: 'sqlite-preview', tables: Object.keys(dbState) }, 200);
    }

    var segs = pathname.replace(/^\\/api\\//, '').split('/').filter(Boolean);
    var resource = segs[0] || 'items';
    var itemId = segs[1] !== undefined ? decodeURIComponent(segs[1]) : null;

    if (resource === 'stats') {
      var primaryKey = Object.keys(dbState)[0];
      var rows = primaryKey ? dbState[primaryKey].rows : [];
      var byStatus = {};
      var numericSum = 0;
      rows.forEach(function(r) {
        var st = String(r.status || r.category || 'Active');
        byStatus[st] = (byStatus[st] || 0) + 1;
        var val = Number(r.total ?? r.amount ?? r.price ?? r.quantity ?? r.stock ?? 0);
        if (Number.isFinite(val)) numericSum += val;
      });
      return jsonResp({ totalCount: rows.length, aggregateValue: Math.round(numericSum * 100) / 100, byStatus: byStatus }, 200);
    }

    var tblName = findTable(resource);
    if (!dbState[tblName]) dbState[tblName] = { cols: ['id', 'title', 'status'], rows: [], nextId: 1 };
    var tbl = dbState[tblName];

    if (method === 'GET' && !itemId) {
      var q = (params.get('q') || '').trim().toLowerCase();
      var statusFilter = (params.get('status') || '').trim().toLowerCase();
      var catFilter = (params.get('category') || '').trim().toLowerCase();
      var list = tbl.rows.filter(function(r) {
        if (statusFilter && statusFilter !== 'all' && String(r.status || '').toLowerCase() !== statusFilter) return false;
        if (catFilter && catFilter !== 'all' && String(r.category || '').toLowerCase() !== catFilter) return false;
        if (q) {
          var hay = Object.values(r).map(function(v){ return String(v || '').toLowerCase(); }).join(' ');
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
      return jsonResp(cfg.wrapListResponse ? { items: list, data: list, total: list.length } : list, 200);
    }

    if (method === 'GET' && itemId) {
      var found = tbl.rows.find(function(r) { return String(r.id) === String(itemId); });
      if (!found) return jsonResp({ error: 'Record not found' }, 404);
      return jsonResp(found, 200);
    }

    if (method === 'POST') {
      var created = Object.assign({}, bodyData, {
        id: tbl.nextId++,
        created_at: bodyData.created_at || new Date().toISOString().slice(0, 10)
      });
      tbl.rows.unshift(created);
      writeStore(storeKey, JSON.stringify(dbState));
      return jsonResp(created, 201);
    }

    if ((method === 'PUT' || method === 'PATCH') && itemId) {
      var idx = tbl.rows.findIndex(function(r) { return String(r.id) === String(itemId); });
      if (idx === -1) return jsonResp({ error: 'Record not found' }, 404);
      tbl.rows[idx] = Object.assign({}, tbl.rows[idx], bodyData, { id: tbl.rows[idx].id });
      writeStore(storeKey, JSON.stringify(dbState));
      return jsonResp(tbl.rows[idx], 200);
    }

    if (method === 'DELETE' && itemId) {
      var before = tbl.rows.length;
      tbl.rows = tbl.rows.filter(function(r) { return String(r.id) !== String(itemId); });
      if (tbl.rows.length === before) return jsonResp({ error: 'Record not found' }, 404);
      writeStore(storeKey, JSON.stringify(dbState));
      return jsonResp({ ok: true, id: itemId }, 200);
    }

    return jsonResp({ error: 'Route not implemented in preview' }, 404);
  };
})();
</script>`;
}
function assembleModularFilesToHtml(files) {
  if (!Array.isArray(files) || files.length === 0) return "";
  const fileMap = /* @__PURE__ */ new Map();
  for (const f of files) {
    if (!f || typeof f.path !== "string" || typeof f.content !== "string") continue;
    const norm = f.path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
    fileMap.set(norm, f.content);
  }
  const indexHtml = fileMap.get("index.html") || fileMap.get("public/index.html") || Array.from(fileMap.entries()).find(([p]) => p.endsWith(".html"))?.[1] || "";
  if (!indexHtml) return "";
  const resolveAssetContent = (rawRef) => {
    const clean = rawRef.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
    const candidates = [clean, `public/${clean}`, clean.replace(/^public\//, "")];
    for (const c of candidates) {
      const content = fileMap.get(c);
      if (content !== void 0) return { path: c, content };
    }
    return null;
  };
  let assembled = indexHtml;
  assembled = assembled.replace(
    /<link\b([^>]*\brel\s*=\s*['"]stylesheet['"][^>]*)>/gi,
    (fullTag, attrs) => {
      const hrefMatch = attrs.match(/\bhref\s*=\s*['"]([^'"]+)['"]/i);
      if (!hrefMatch) return fullTag;
      const rawHref = hrefMatch[1].replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
      if (/^https?:\/\//i.test(rawHref)) return fullTag;
      const resolved = resolveAssetContent(rawHref);
      if (!resolved) return fullTag;
      return `<style>
${resolved.content}
</style>`;
    }
  );
  const resolveRelativeImport = (baseDir, spec) => {
    const clean = spec.replace(/\\/g, "/");
    const parts = (baseDir ? baseDir.split("/") : []).filter(Boolean);
    for (const seg of clean.split("/")) {
      if (!seg || seg === ".") continue;
      if (seg === "..") parts.pop();
      else parts.push(seg);
    }
    return parts.join("/");
  };
  const inlineModuleTree = (entryPath) => {
    const visited = /* @__PURE__ */ new Set();
    const externalImports = [];
    const seenExternal = /* @__PURE__ */ new Set();
    const chunks = [];
    const visit = (filePath) => {
      const norm = filePath.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
      if (visited.has(norm)) return;
      visited.add(norm);
      const src = fileMap.get(norm);
      if (src === void 0) return;
      const lastSlash = norm.lastIndexOf("/");
      const dir = lastSlash >= 0 ? norm.slice(0, lastSlash) : "";
      const processed = src.replace(
        /^\s*import\s+(?:type\s+)?[\w*\s{},$]+\s+from\s+['"]([^'"]+)['"];?\s*$/gm,
        (fullLine, moduleId) => {
          if (moduleId.startsWith("./") || moduleId.startsWith("../")) {
            const depPath = resolveRelativeImport(dir, moduleId);
            visit(depPath);
            return "";
          }
          const normalizedExt = fullLine.trim();
          if (!seenExternal.has(normalizedExt)) {
            seenExternal.add(normalizedExt);
            externalImports.push(normalizedExt);
          }
          return "";
        }
      );
      const withoutExports = processed.replace(/^\s*export\s+(?:default\s+)?(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, "").replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, "").trim();
      if (withoutExports) {
        chunks.push(withoutExports);
      }
    };
    visit(entryPath);
    return [...externalImports, "", ...chunks].join("\n").trim();
  };
  assembled = assembled.replace(
    /<script\b([^>]*)\bsrc\s*=\s*['"]([^'"]+)['"]([^>]*)>\s*<\/script>/gi,
    (fullTag, preAttrs, rawSrc, postAttrs) => {
      const normSrc = rawSrc.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
      if (/^https?:\/\//i.test(normSrc)) return fullTag;
      const resolved = resolveAssetContent(normSrc);
      if (!resolved) return fullTag;
      const combinedAttrs = `${preAttrs} ${postAttrs}`;
      const isModule = /\btype\s*=\s*['"]module['"]/i.test(combinedAttrs);
      if (isModule) {
        const bundled = inlineModuleTree(resolved.path);
        return `<script type="module">
${bundled}
</script>`;
      }
      return `<script>
${resolved.content}
</script>`;
    }
  );
  for (const [path2, content] of fileMap.entries()) {
    if (path2.endsWith(".css") && !assembled.includes(content.slice(0, Math.min(40, content.length)))) {
      const styleTag = `<style>
${content}
</style>`;
      if (/<\/head>/i.test(assembled)) {
        assembled = assembled.replace(/<\/head>/i, `${styleTag}
</head>`);
      }
    }
  }
  const apiBridge = buildFullStackPreviewApiBridgeScript(fileMap);
  if (apiBridge && !assembled.includes('id="nx-api-bridge"')) {
    if (/<head[^>]*>/i.test(assembled)) {
      assembled = assembled.replace(/<head([^>]*)>/i, `<head$1>
${apiBridge}`);
    } else if (/<body[^>]*>/i.test(assembled)) {
      assembled = assembled.replace(/<body([^>]*)>/i, `<body$1>
${apiBridge}`);
    } else {
      assembled = `${apiBridge}
${assembled}`;
    }
  }
  return assembled;
}
function ensureModularProjectFiles(html, files, engine, creationKind, title) {
  const validFiles = Array.isArray(files) ? files.filter((f) => f && typeof f.path === "string" && typeof f.content === "string") : [];
  if (engine === "unity" || engine === "roblox" || engine === "blender") {
    return { html, files: validFiles };
  }
  const nonJsonCount = validFiles.filter((f) => f.path !== "package.json").length;
  if (nonJsonCount >= 2) {
    const normalized = validFiles.map((f) => ({
      ...f,
      language: f.language || inferEngineLanguageFromPath(f.path, engine)
    }));
    const hasPkg = normalized.some((f) => f.path === "package.json");
    const finalFiles = hasPkg ? normalized : [...normalized, makePackageJson(title, engine, creationKind)];
    const assembled = assembleModularFilesToHtml(finalFiles);
    return {
      html: assembled || html,
      files: finalFiles
    };
  }
  const sourceHtml = html || validFiles.find((f) => f.path.endsWith(".html"))?.content || "";
  const split = splitHtmlIntoModularFiles(sourceHtml, {
    engine,
    creationKind,
    title
  });
  return {
    html: sourceHtml,
    files: split.length > 0 ? split : validFiles
  };
}
var CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

// src/utils/threeJsAaaModules.ts
function dedentModuleBody(code, spaces = 4) {
  const rx = new RegExp(`^ {1,${spaces}}`, "gm");
  return code.replace(rx, "").trim();
}
function buildPbrTextureLibraryJs() {
  return `
    // === AAA PROCEDURAL 512x512 SEAMLESS PBR TEXTURE SUITE (fBm Albedo + Sobel Normal + Roughness + Bump) ===
    const maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    const pbrTexCache = new Map();

    function hexToRgbTuple(hex) {
      const clean = String(hex || '#64748b').replace('#', '');
      const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
      const n = parseInt(full, 16) || 0;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function makeTileableNoise(seedBase) {
      function hash2(ix, iy, period) {
        const wx = ((ix % period) + period) % period;
        const wy = ((iy % period) + period) % period;
        let h = (wx * 374761393 + wy * 668265263 + seedBase * 1442695041) | 0;
        h = ((h ^ (h >> 13)) * 1274126177) | 0;
        return ((h ^ (h >> 16)) >>> 0) / 4294967295;
      }
      function smoothValue(u, v, period) {
        const x = u * period;
        const y = v * period;
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const n00 = hash2(ix, iy, period);
        const n10 = hash2(ix + 1, iy, period);
        const n01 = hash2(ix, iy + 1, period);
        const n11 = hash2(ix + 1, iy + 1, period);
        const nx0 = n00 + (n10 - n00) * sx;
        const nx1 = n01 + (n11 - n01) * sx;
        return nx0 + (nx1 - nx0) * sy;
      }
      return function fbm(u, v, basePeriod = 6, octaves = 4) {
        let sum = 0, amp = 0.5, norm = 0, p = basePeriod;
        for (let o = 0; o < octaves; o++) {
          sum += smoothValue(u, v, p) * amp;
          norm += amp;
          amp *= 0.5;
          p *= 2;
        }
        return sum / (norm || 1);
      };
    }

    function heightCanvasToNormalCanvas(hCanvas, strength = 2.2) {
      const w = hCanvas.width, h = hCanvas.height;
      const hCtx = hCanvas.getContext('2d', { willReadFrequently: true });
      const src = hCtx.getImageData(0, 0, w, h).data;
      const nCanvas = document.createElement('canvas');
      nCanvas.width = w; nCanvas.height = h;
      const nCtx = nCanvas.getContext('2d');
      const out = nCtx.createImageData(w, h);
      const dst = out.data;
      for (let y = 0; y < h; y++) {
        const ym = (y - 1 + h) % h, yp = (y + 1) % h;
        for (let x = 0; x < w; x++) {
          const xm = (x - 1 + w) % w, xp = (x + 1) % w;
          const l = src[(y * w + xm) * 4] / 255;
          const r = src[(y * w + xp) * 4] / 255;
          const u = src[(ym * w + x) * 4] / 255;
          const d = src[(yp * w + x) * 4] / 255;
          let nx = (l - r) * strength;
          let ny = (u - d) * strength;
          let nz = 1.0;
          const len = Math.hypot(nx, ny, nz) || 1;
          nx /= len; ny /= len; nz /= len;
          const idx = (y * w + x) * 4;
          dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
          dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
          dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
          dst[idx + 3] = 255;
        }
      }
      nCtx.putImageData(out, 0, 0);
      return nCanvas;
    }

    function makePbrTextureSet(kind, baseHex, accentHex, repX = 1, repY = 1, isWet = false) {
      const cacheKey = kind + '|' + baseHex + '|' + accentHex + '|' + repX + '|' + repY + '|' + (isWet ? '1' : '0');
      if (pbrTexCache.has(cacheKey)) return pbrTexCache.get(cacheKey);
      const sz = isSoftwareGl ? 256 : 512;
      const albedoCv = document.createElement('canvas');
      const heightCv = document.createElement('canvas');
      const roughCv = document.createElement('canvas');
      albedoCv.width = heightCv.width = roughCv.width = sz;
      albedoCv.height = heightCv.height = roughCv.height = sz;

      const actx = albedoCv.getContext('2d', { willReadFrequently: true });
      const hctx = heightCv.getContext('2d', { willReadFrequently: true });
      const rctx = roughCv.getContext('2d', { willReadFrequently: true });

      let seed = 1337;
      for (let i = 0; i < kind.length; i++) seed = (seed * 31 + kind.charCodeAt(i)) & 0xfffffff;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const fbm = makeTileableNoise(seed);
      const baseRgb = hexToRgbTuple(baseHex);
      const accRgb = hexToRgbTuple(accentHex);

      actx.fillStyle = baseHex;
      actx.fillRect(0, 0, sz, sz);
      hctx.fillStyle = '#808080';
      hctx.fillRect(0, 0, sz, sz);
      rctx.fillStyle = isWet ? '#585858' : '#c8c8c8';
      rctx.fillRect(0, 0, sz, sz);

      if (kind === 'asphalt') {
        const aImg = actx.getImageData(0, 0, sz, sz);
        const hImg = hctx.getImageData(0, 0, sz, sz);
        const rImg = rctx.getImageData(0, 0, sz, sz);
        const ad = aImg.data, hd = hImg.data, rd = rImg.data;
        for (let y = 0; y < sz; y++) {
          const v = y / sz;
          for (let x = 0; x < sz; x++) {
            const u = x / sz;
            const macro = fbm(u, v, 5, 3);
            const micro = fbm(u, v, 36, 2);
            const grit = (micro - 0.5) * 26 + (macro - 0.5) * 14;
            const puddle = isWet ? Math.max(0, 1 - Math.abs(macro - 0.5) * 5.2) : 0;
            const idx = (y * sz + x) * 4;
            const darkFactor = 1 - puddle * 0.28;
            ad[idx] = Math.max(8, Math.min(255, Math.round((baseRgb[0] + grit) * darkFactor)));
            ad[idx + 1] = Math.max(8, Math.min(255, Math.round((baseRgb[1] + grit) * darkFactor)));
            ad[idx + 2] = Math.max(10, Math.min(255, Math.round((baseRgb[2] + grit + 2) * darkFactor)));
            ad[idx + 3] = 255;
            const hv = Math.max(0, Math.min(255, Math.round(126 + (micro - 0.5) * 52 * (1 - puddle * 0.8))));
            hd[idx] = hd[idx + 1] = hd[idx + 2] = hv; hd[idx + 3] = 255;
            const rv = Math.max(18, Math.min(245, Math.round((210 - puddle * 172) + (micro - 0.5) * 24)));
            rd[idx] = rd[idx + 1] = rd[idx + 2] = rv; rd[idx + 3] = 255;
          }
        }
        actx.putImageData(aImg, 0, 0);
        hctx.putImageData(hImg, 0, 0);
        rctx.putImageData(rImg, 0, 0);
      } else if (kind === 'foliage' || kind === 'stone' || kind === 'bark' || kind === 'sidewalk') {
        const aImg = actx.getImageData(0, 0, sz, sz);
        const hImg = hctx.getImageData(0, 0, sz, sz);
        const rImg = rctx.getImageData(0, 0, sz, sz);
        const ad = aImg.data, hd = hImg.data, rd = rImg.data;
        for (let y = 0; y < sz; y++) {
          const v = y / sz;
          for (let x = 0; x < sz; x++) {
            const u = x / sz;
            const nLow = fbm(u, v, 4, 3);
            const nMid = fbm(u, v, 14, 3);
            const nHigh = kind === 'bark' ? fbm(u * 2.8, v * 0.35, 10, 3) : fbm(u, v, 32, 2);
            let mix = nLow * 0.55 + nMid * 0.32 + nHigh * 0.13;
            if (kind === 'stone') {
              const strata = Math.sin((v * 5 + nLow * 1.4) * Math.PI * 2) * 0.12;
              mix = Math.max(0, Math.min(1, mix + strata));
            } else if (kind === 'bark') {
              const ridge = Math.sin((u * 14 + nLow * 1.8) * Math.PI * 2) * 0.5 + 0.5;
              mix = Math.max(0, Math.min(1, ridge * 0.65 + nHigh * 0.35));
            } else if (kind === 'sidewalk') {
              mix = 0.25 + nHigh * 0.38;
            }
            const idx = (y * sz + x) * 4;
            ad[idx] = Math.max(0, Math.min(255, Math.round(baseRgb[0] * (1 - mix * 0.55) + accRgb[0] * (mix * 0.55) + (nHigh - 0.5) * 16)));
            ad[idx + 1] = Math.max(0, Math.min(255, Math.round(baseRgb[1] * (1 - mix * 0.55) + accRgb[1] * (mix * 0.55) + (nHigh - 0.5) * 18)));
            ad[idx + 2] = Math.max(0, Math.min(255, Math.round(baseRgb[2] * (1 - mix * 0.55) + accRgb[2] * (mix * 0.55) + (nHigh - 0.5) * 14)));
            ad[idx + 3] = 255;

            const hv = Math.max(0, Math.min(255, Math.round(88 + mix * 84 + (nHigh - 0.5) * 28)));
            hd[idx] = hd[idx + 1] = hd[idx + 2] = hv; hd[idx + 3] = 255;
            const baseR = kind === 'foliage' ? 218 : kind === 'sidewalk' ? 210 : 200;
            const rv = Math.max(115, Math.min(248, Math.round(baseR - mix * 24 + (nHigh - 0.5) * 20)));
            rd[idx] = rd[idx + 1] = rd[idx + 2] = rv; rd[idx + 3] = 255;
          }
        }
        actx.putImageData(aImg, 0, 0);
        hctx.putImageData(hImg, 0, 0);
        rctx.putImageData(rImg, 0, 0);

        if (kind === 'foliage') {
          const bladeCount = isSoftwareGl ? 320 : 950;
          actx.lineCap = 'round';
          for (let i = 0; i < bladeCount; i++) {
            const bx = rand() * sz, by = rand() * sz;
            const bh = 4 + rand() * 8;
            const lean = (rand() - 0.5) * 4.5;
            actx.strokeStyle = rand() > 0.45 ? 'rgba(255,255,255,0.09)' : 'rgba(12,35,14,0.14)';
            actx.lineWidth = 1.1;
            actx.beginPath();
            actx.moveTo(bx, by);
            actx.quadraticCurveTo(bx + lean * 0.5, by - bh * 0.5, bx + lean, by - bh);
            actx.stroke();
          }
        } else if (kind === 'sidewalk') {
          const step = Math.round(sz / 4);
          actx.strokeStyle = 'rgba(15,23,42,0.28)';
          actx.lineWidth = 2;
          hctx.strokeStyle = '#404040';
          hctx.lineWidth = 3;
          for (let p = 0; p <= sz; p += step) {
            actx.beginPath(); actx.moveTo(p, 0); actx.lineTo(p, sz); actx.stroke();
            actx.beginPath(); actx.moveTo(0, p); actx.lineTo(sz, p); actx.stroke();
            hctx.beginPath(); hctx.moveTo(p, 0); hctx.lineTo(p, sz); hctx.stroke();
            hctx.beginPath(); hctx.moveTo(0, p); hctx.lineTo(sz, p); hctx.stroke();
          }
        }
      } else if (kind === 'concrete_facade' || kind === 'brick') {
        const cols = kind === 'brick' ? 8 : 6;
        const rows = kind === 'brick' ? 14 : 10;
        const stepX = Math.round(sz / cols);
        const stepY = Math.round(sz / rows);
        actx.fillStyle = kind === 'concrete_facade' ? baseHex : '#334155';
        actx.fillRect(0, 0, sz, sz);
        rctx.fillStyle = kind === 'concrete_facade' ? '#b8b8b8' : '#d8d8d8';
        rctx.fillRect(0, 0, sz, sz);
        for (let r = 0; r < rows; r++) {
          const y = r * stepY;
          for (let c = 0; c < cols; c++) {
            const x = c * stepX + (kind === 'brick' && r % 2 ? stepX * 0.5 : 0);
            if (kind === 'concrete_facade') {
              const frameX = Math.max(3, Math.round(stepX * 0.14));
              const frameY = Math.max(4, Math.round(stepY * 0.22));
              const gx = x + frameX, gy = y + frameY;
              const gw = stepX - frameX * 2, gh = stepY - frameY * 1.4;
              const paneTone = rand();
              const gGrad = actx.createLinearGradient(gx, gy, gx, gy + gh);
              if (paneTone > 0.84) {
                gGrad.addColorStop(0, '#64748b');
                gGrad.addColorStop(0.55, '#94a3b8');
                gGrad.addColorStop(1, '#cbd5e1');
              } else if (paneTone > 0.72) {
                gGrad.addColorStop(0, '#3b4252');
                gGrad.addColorStop(1, '#78684e');
              } else {
                gGrad.addColorStop(0, '#0f172a');
                gGrad.addColorStop(0.5, '#1e293b');
                gGrad.addColorStop(1, '#334155');
              }
              actx.fillStyle = gGrad;
              actx.fillRect(gx, gy, gw, gh);
              // Subtle vertical window mullion
              actx.fillStyle = 'rgba(15,23,42,0.55)';
              actx.fillRect(gx + Math.round(gw * 0.5) - 1, gy, 2, gh);
              hctx.fillStyle = '#4c4c4c';
              hctx.fillRect(gx, gy, gw, gh);
              rctx.fillStyle = '#202020';
              rctx.fillRect(gx, gy, gw, gh);
            } else {
              const shade = rand();
              actx.fillStyle = shade > 0.65 ? accentHex : shade > 0.3 ? baseHex : 'rgba(15,23,42,0.45)';
              actx.fillRect((x + 2) % sz, y + 2, stepX - 4, stepY - 4);
              hctx.fillStyle = '#a8a8a8';
              hctx.fillRect((x + 2) % sz, y + 2, stepX - 4, stepY - 4);
            }
          }
          // Architectural horizontal spandrel shadow line
          actx.fillStyle = 'rgba(0,0,0,0.22)';
          actx.fillRect(0, y, sz, 2);
          hctx.fillStyle = '#9e9e9e';
          hctx.fillRect(0, y, sz, 3);
        }
      } else if (kind === 'fabric') {
        const step = Math.max(4, Math.round(sz / 64));
        for (let y = 0; y < sz; y += step) {
          for (let x = 0; x < sz; x += step) {
            const diag = ((x + y) / step) % 2 === 0;
            actx.fillStyle = diag ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
            actx.fillRect(x, y, step, step);
            hctx.fillStyle = diag ? '#969696' : '#6a6a6a';
            hctx.fillRect(x, y, step, step);
          }
        }
        rctx.fillStyle = '#dcdcdc';
        rctx.fillRect(0, 0, sz, sz);
      } else if (kind === 'skin') {
        for (let i = 0; i < 800; i++) {
          const x = rand() * sz, y = rand() * sz, r = 1 + rand() * 2.5;
          actx.fillStyle = rand() > 0.5 ? 'rgba(255,225,200,0.04)' : 'rgba(140,80,50,0.035)';
          actx.fillRect(x, y, r, r);
          hctx.fillStyle = rand() > 0.5 ? '#868686' : '#7a7a7a';
          hctx.fillRect(x, y, r, r);
        }
        rctx.fillStyle = '#a4a4a4';
        rctx.fillRect(0, 0, sz, sz);
      } else if (kind === 'water') {
        rctx.fillStyle = '#181818';
        rctx.fillRect(0, 0, sz, sz);
        const hImg = hctx.getImageData(0, 0, sz, sz);
        const hd = hImg.data;
        for (let y = 0; y < sz; y++) {
          const v = y / sz;
          for (let x = 0; x < sz; x++) {
            const u = x / sz;
            const wv = Math.sin(u * Math.PI * 8 + v * Math.PI * 4) * 0.35 + fbm(u, v, 8, 3) * 0.65;
            const hv = Math.max(0, Math.min(255, Math.round(90 + wv * 115)));
            const idx = (y * sz + x) * 4;
            hd[idx] = hd[idx + 1] = hd[idx + 2] = hv; hd[idx + 3] = 255;
          }
        }
        hctx.putImageData(hImg, 0, 0);
      }

      const normalCv = heightCanvasToNormalCanvas(heightCv, kind === 'water' ? 1.8 : kind === 'foliage' ? 1.4 : 2.1);
      const map = new THREE.CanvasTexture(albedoCv);
      map.colorSpace = THREE.SRGBColorSpace;
      const normalMap = new THREE.CanvasTexture(normalCv);
      const roughnessMap = new THREE.CanvasTexture(roughCv);
      const bumpMap = new THREE.CanvasTexture(heightCv);

      [map, normalMap, roughnessMap, bumpMap].forEach((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(repX, repY);
        t.anisotropy = maxAniso;
      });
      const pack = { map, normalMap, roughnessMap, bumpMap };
      pbrTexCache.set(cacheKey, pack);
      return pack;
    }
  `;
}
function buildPbrTextureModuleJs() {
  const body = dedentModuleBody(buildPbrTextureLibraryJs(), 4).split("\n").map((line) => line ? `  ${line}` : "").join("\n");
  return `import * as THREE from 'three';

export function createPbrTextureLibrary(renderer, isSoftwareGl) {
${body}
  return { maxAniso, heightCanvasToNormalCanvas, makePbrTextureSet };
}
`;
}
function buildWorldEnvironmentModuleJs() {
  return `import * as THREE from 'three';

export function createWorldEnvironment({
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
}) {
  const mapSeed = (() => {
    const s = String(CFG.title || '') + '|' + String(CFG.rawPrompt || '');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  })();

  function makeRng(salt = 1) {
    let s = (mapSeed ^ (salt * 2654435761)) >>> 0 || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  const seededRand = makeRng(7);

  const racePhase = ((mapSeed % 100) / 100) * Math.PI * 2;
  const raceAmp = 10 + (mapSeed % 9);
  const raceFreq = (mapSeed % 2) + 1;
  function roadCenterX(z) {
    if (CFG.category !== 'racing' || isGtaCity || isParkour || isVoxel) return 0;
    const t = (z / 240) * Math.PI * 2;
    return Math.sin(t * raceFreq + racePhase) * raceAmp + Math.cos(t * 2 - racePhase) * 4.5;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
    return t * t * (3 - 2 * t);
  }

  // Smooth contoured terrain heightmap (keeps plazas/roads/track/stadium flat while surrounding worlds flow into realistic hills)
  function groundHeightAt(x, z) {
    if (isParkour) return -7.2;
    if (isVoxel || isBoatTheme || CFG.worldBiome === 'stadium') return 0;
    const dist = Math.hypot(x, z);
    const wave =
      Math.sin(x * 0.038 + racePhase * 0.4) * Math.cos(z * 0.036) * 2.4 +
      Math.sin(x * 0.082 + z * 0.065) * 1.15 +
      Math.cos(z * 0.022 - x * 0.019) * 3.1;

    if (isGtaCity) {
      const innerFlat = smoothstep(76, 102, Math.max(Math.abs(x), Math.abs(z)));
      return innerFlat * (4.0 + Math.abs(wave) * 1.9);
    }
    if (CFG.category === 'racing') {
      const rx = roadCenterX(z);
      const roadMargin = smoothstep(14.5, 30, Math.abs(x - rx));
      return roadMargin * (2.2 + Math.abs(wave) * 1.6);
    }
    if (isMaze || isHorror) {
      const manorMargin = smoothstep(26, 46, Math.max(Math.abs(x), Math.abs(z)));
      return manorMargin * (1.8 + Math.abs(wave) * 1.3);
    }
    // Natural open survival / fantasy / desert / coastal / space worlds
    const centerClear = smoothstep(12, 34, dist);
    const outerRidge = smoothstep(66, 118, dist) * 11.5;
    return Math.max(0, centerClear * (1.6 + wave * 0.72) + outerRidge);
  }

  // Equirectangular Sky Dome with Rayleigh Horizon Gradient, Sun Halo, & Volumetric Layered Clouds
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = isSoftwareGl ? 512 : 1024;
  skyCanvas.height = isSoftwareGl ? 256 : 512;
  const sctx = skyCanvas.getContext('2d');
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;

  function renderSkyTexture(skyTop, skyBottom, fogHex, sunColor, isNight) {
    const w = skyCanvas.width, h = skyCanvas.height;
    const grad = sctx.createLinearGradient(0, 0, 0, h * 0.62);
    grad.addColorStop(0, skyTop);
    grad.addColorStop(0.68, skyBottom);
    grad.addColorStop(1, fogHex);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, w, h);
    sctx.fillStyle = fogHex;
    sctx.fillRect(0, h * 0.6, w, h * 0.4);

    // Solar atmospheric scatter glow near sun azimuth
    const sunX = w * 0.68, sunY = h * 0.34;
    const halo = sctx.createRadialGradient(sunX, sunY, w * 0.01, sunX, sunY, w * 0.24);
    halo.addColorStop(0, isNight ? 'rgba(226,232,240,0.42)' : 'rgba(255,244,214,0.55)');
    halo.addColorStop(0.35, isNight ? 'rgba(148,163,184,0.14)' : 'rgba(253,224,71,0.18)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = halo;
    sctx.fillRect(0, 0, w, h * 0.7);

    // Multi-layered volumetric-style cloud banks
    if (CFG.worldBiome !== 'space') {
      let cSeed = 9187;
      const cRand = () => { cSeed = (cSeed * 1664525 + 1013904223) >>> 0; return cSeed / 4294967296; };
      const cloudCount = isNight ? 18 : 34;
      for (let i = 0; i < cloudCount; i++) {
        const cx = cRand() * w;
        const cy = h * (0.14 + cRand() * 0.32);
        const rx = w * (0.045 + cRand() * 0.085);
        const ry = h * (0.018 + cRand() * 0.026);
        for (let p = 0; p < 5; p++) {
          const px = cx + (cRand() - 0.5) * rx * 1.1;
          const py = cy + (cRand() - 0.5) * ry * 0.8;
          const pr = rx * (0.42 + cRand() * 0.36);
          const cg = sctx.createRadialGradient(px, py - pr * 0.14, pr * 0.08, px, py, pr);
          if (isNight) {
            cg.addColorStop(0, 'rgba(100,116,139,0.22)');
            cg.addColorStop(1, 'rgba(30,41,59,0)');
          } else {
            cg.addColorStop(0, 'rgba(255,255,255,0.44)');
            cg.addColorStop(0.55, 'rgba(241,245,249,0.18)');
            cg.addColorStop(1, 'rgba(255,255,255,0)');
          }
          sctx.fillStyle = cg;
          sctx.beginPath();
          sctx.ellipse(px, py, pr, pr * 0.42, 0, 0, Math.PI * 2);
          sctx.fill();
        }
      }
    }
    skyTex.needsUpdate = true;
  }

  renderSkyTexture(CFG.palette.skyTop, CFG.palette.skyBottom, CFG.palette.fog, CFG.palette.sunColor, CFG.palette.isDark);

  const skyDomeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false, color: 0xffffff });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 18), skyDomeMat);
  scene.add(skyDome);

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(12, 24),
    new THREE.MeshBasicMaterial({ color: CFG.palette.sunColor, fog: false })
  );
  sunDisc.position.set(78, 92, -165);
  sunDisc.lookAt(0, 0, 0);
  scene.add(sunDisc);

  // Distant Mountain Ridge Horizon Perimeter (prevents floating square world edges)
  let mountainMat = null;
  if (!isParkour && CFG.worldBiome !== 'space' && CFG.worldBiome !== 'stadium') {
    const ridgeRadius = 158;
    const segs = 72;
    const ridgeGeo = new THREE.BufferGeometry();
    const verts = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const peakH = 14 + Math.abs(Math.sin(a * 5.0) * 14 + Math.cos(a * 11.0) * 7.5);
      const r = ridgeRadius + Math.sin(a * 7.0) * 12;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      verts.push(cx, -4, cz);
      verts.push(cx * 0.96, peakH, cz * 0.96);
    }
    for (let i = 0; i < segs; i++) {
      const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
      indices.push(b0, t0, b1, t0, t1, b1);
    }
    ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    ridgeGeo.setIndex(indices);
    ridgeGeo.computeVertexNormals();
    mountainMat = new THREE.MeshStandardMaterial({
      color: CFG.palette.isDark ? '#1e293b' : CFG.worldBiome === 'desert' ? '#92400e' : '#3b4e63',
      roughness: 0.96,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const ridgeMesh = new THREE.Mesh(ridgeGeo, mountainMat);
    scene.add(ridgeMesh);
  }

  function buildContouredGround(groundMat, groundW) {
    const segs = isParkour || isVoxel || isBoatTheme || CFG.worldBiome === 'stadium' ? 8 : (isSoftwareGl ? 34 : 58);
    const geo = new THREE.PlaneGeometry(groundW, groundW, segs, segs);
    geo.rotateX(-Math.PI / 2);
    if (!isParkour && !isVoxel && !isBoatTheme && CFG.worldBiome !== 'stadium') {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        pos.setY(i, groundHeightAt(vx, vz));
      }
      geo.computeVertexNormals();
    }
    const ground = new THREE.Mesh(geo, groundMat);
    if (isParkour) ground.position.y = -7.2;
    ground.receiveShadow = !isSoftwareGl;
    return ground;
  }

  function buildDistrictLandmark({ bx, bz, width, height, depth, wallMat, podiumMat, trimMat, beaconColor, variant = 0, isSoftwareGl: soft }) {
    const grp = new THREE.Group();
    const baseY = groundHeightAt(bx, bz);
    grp.position.set(bx, baseY, bz);

    const style = variant % 4;
    const accentGlowMat = new THREE.MeshStandardMaterial({
      color: beaconColor || '#38bdf8',
      emissive: beaconColor || '#38bdf8',
      emissiveIntensity: 0.95,
      metalness: 0.6,
      roughness: 0.25,
    });

    if (style === 0) {
      // Cylindrical Glass Skyscraper with Colonnade Podium & Helipad Ring
      const rad = Math.min(width, depth) * 0.48;
      const podH = Math.min(4.0, height * 0.24);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.18, rad * 1.24, podH, 20), podiumMat);
      pod.position.y = podH * 0.5;
      pod.castShadow = !soft; pod.receiveShadow = !soft;
      grp.add(pod);

      for (let c = 0; c < 8; c++) {
        const ang = (c / 8) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, podH + 0.3, 10), trimMat);
        col.position.set(Math.cos(ang) * rad * 1.14, podH * 0.5, Math.sin(ang) * rad * 1.14);
        grp.add(col);
      }

      const shaftH = height - podH;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.86, rad * 1.0, shaftH, 24), wallMat);
      shaft.position.y = podH + shaftH * 0.5;
      shaft.castShadow = !soft; shaft.receiveShadow = !soft;
      grp.add(shaft);

      const bandCount = 3;
      for (let b = 1; b <= bandCount; b++) {
        const frac = b / (bandCount + 1);
        const rAt = rad * (1.0 - frac * 0.14) + 0.12;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rAt, 0.14, 8, 28), trimMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = podH + shaftH * frac;
        grp.add(ring);
      }

      const crownH = Math.max(2.2, height * 0.15);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.62, rad * 0.84, crownH, 20), wallMat);
      crown.position.y = height + crownH * 0.5;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.68, 0.14, 8, 24), accentGlowMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = height + crownH + 0.12;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 3.4, 10), accentGlowMat);
      spire.position.y = height + crownH + 1.7;
      grp.add(crown, halo, spire);
      return { group: grp, topY: baseY + height + crownH + 0.3 };
    }

    if (style === 1) {
      // Chamfered Octagonal Art-Deco Setback Tower with Illuminated Fin Ribs
      const rad = Math.min(width, depth) * 0.54;
      const tiers = [
        { rBot: rad * 1.15, rTop: rad * 1.08, h: height * 0.28, mat: podiumMat },
        { rBot: rad * 0.96, rTop: rad * 0.92, h: height * 0.44, mat: wallMat },
        { rBot: rad * 0.74, rTop: rad * 0.68, h: height * 0.28, mat: wallMat },
      ];
      let curY = 0;
      tiers.forEach((t, ti) => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 8), t.mat);
        mesh.rotation.y = Math.PI / 8;
        mesh.position.y = curY + t.h * 0.5;
        mesh.castShadow = !soft; mesh.receiveShadow = !soft;
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(t.rTop + 0.16, t.rTop + 0.16, 0.28, 8), ti === 2 ? accentGlowMat : trimMat);
        collar.rotation.y = Math.PI / 8;
        collar.position.y = curY + t.h;
        grp.add(mesh, collar);
        curY += t.h;
      });
      for (let f = 0; f < 4; f++) {
        const a = (f / 4) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, height * 0.72, 6), trimMat);
        fin.position.set(Math.cos(a) * rad * 0.96, height * 0.44, Math.sin(a) * rad * 0.96);
        grp.add(fin);
      }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.48, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), trimMat);
      dome.position.y = curY;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 3.2, 8), accentGlowMat);
      mast.position.y = curY + rad * 0.45 + 1.4;
      grp.add(dome, mast);
      return { group: grp, topY: baseY + curY + 0.5 };
    }

    if (style === 2) {
      // Cantilevered Modern Terrace Tower with Diagonal Struts & Skybridge
      const podH = Math.min(3.8, height * 0.25);
      const baseShape = new THREE.Shape();
      const hw = width * 0.48, hd = depth * 0.48, r = Math.min(1.6, hw * 0.28);
      baseShape.moveTo(-hw + r, -hd);
      baseShape.lineTo(hw - r, -hd); baseShape.quadraticCurveTo(hw, -hd, hw, -hd + r);
      baseShape.lineTo(hw, hd - r); baseShape.quadraticCurveTo(hw, hd, hw - r, hd);
      baseShape.lineTo(-hw + r, hd); baseShape.quadraticCurveTo(-hw, hd, -hw, hd - r);
      baseShape.lineTo(-hw, -hd + r); baseShape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

      const podGeo = new THREE.ExtrudeGeometry(baseShape, { depth: podH, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.18, bevelSegments: 2 });
      podGeo.rotateX(-Math.PI / 2);
      const podium = new THREE.Mesh(podGeo, podiumMat);
      podium.castShadow = !soft; podium.receiveShadow = !soft;
      grp.add(podium);

      const midH = height * 0.46;
      const coreGeo = new THREE.CylinderGeometry(width * 0.34, width * 0.38, midH, 12);
      const core = new THREE.Mesh(coreGeo, wallMat);
      core.position.set(-width * 0.1, podH + midH * 0.5, 0);
      core.castShadow = !soft;
      grp.add(core);

      const topH = height * 0.32;
      const topGeo = new THREE.ExtrudeGeometry(baseShape, { depth: topH, bevelEnabled: true, bevelThickness: 0.24, bevelSize: 0.2, bevelSegments: 2 });
      topGeo.rotateX(-Math.PI / 2);
      const topDeck = new THREE.Mesh(topGeo, wallMat);
      topDeck.scale.set(0.84, 1, 0.78);
      topDeck.position.set(width * 0.12, podH + midH, 0);
      topDeck.castShadow = !soft;
      grp.add(topDeck);

      [-depth * 0.26, depth * 0.26].forEach((sz) => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, midH * 1.12, 8), trimMat);
        strut.position.set(width * 0.24, podH + midH * 0.5, sz);
        strut.rotation.z = -0.32;
        grp.add(strut);
      });
      const neonRim = new THREE.Mesh(new THREE.TorusGeometry(width * 0.4, 0.12, 8, 24), accentGlowMat);
      neonRim.rotation.x = Math.PI / 2;
      neonRim.position.set(width * 0.12, podH + midH + topH + 0.18, 0);
      grp.add(neonRim);
      return { group: grp, topY: baseY + podH + midH + topH + 0.35 };
    }

    // Style 3: Low-Rise Pitched Pavilion / Market Hall with Curved Awning & Arched Colonnade
    const hallH = Math.max(5.5, height * 0.52);
    const hallShape = new THREE.Shape();
    const hw = width * 0.5, hd = depth * 0.5, cr = 1.4;
    hallShape.moveTo(-hw + cr, -hd);
    hallShape.lineTo(hw - cr, -hd); hallShape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
    hallShape.lineTo(hw, hd - cr); hallShape.quadraticCurveTo(hw, hd, hw - cr, hd);
    hallShape.lineTo(-hw + cr, hd); hallShape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
    hallShape.lineTo(-hw, -hd + cr); hallShape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
    const hallGeo = new THREE.ExtrudeGeometry(hallShape, { depth: hallH, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.18, bevelSegments: 2 });
    hallGeo.rotateX(-Math.PI / 2);
    const hall = new THREE.Mesh(hallGeo, wallMat);
    hall.castShadow = !soft; hall.receiveShadow = !soft;
    grp.add(hall);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(width, depth) * 0.78, Math.max(2.6, hallH * 0.42), 4), podiumMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = hallH + Math.max(2.6, hallH * 0.42) * 0.5;
    roof.castShadow = !soft;
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(width * 0.46, 0.14, 8, 20), accentGlowMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = hallH + 0.12;
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.36, width * 0.42, 0.25, 16, 1, false, 0, Math.PI), accentGlowMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(0, 3.1, depth * 0.5 + 0.45);
    grp.add(roof, trimRing, canopy);
    return { group: grp, topY: baseY + hallH + 1.8 };
  }

  function makeOrganicFoliageGeo(radius, seedOffset = 0) {
    const geo = new THREE.IcosahedronGeometry(radius, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n =
        1.0 +
        0.18 * Math.sin(vx * 3.1 + seedOffset) * Math.cos(vz * 2.9 - seedOffset) +
        0.11 * Math.cos(vy * 4.2 + vx * 2.1);
      pos.setXYZ(i, vx * n, vy * (0.86 + (n - 1) * 0.6), vz * n);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function buildSculptedTree({ x, z, scale = 1, variant = 'pine', barkMat, leafMat, isSoftwareGl: soft }) {
    const grp = new THREE.Group();
    grp.position.set(x, groundHeightAt(x, z) - 0.08, z);
    grp.scale.setScalar(scale);

    if (variant === 'palm') {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.45, 2.3, 0.18),
        new THREE.Vector3(0.72, 4.5, 0.25)
      );
      const trunkGeo = new THREE.TubeGeometry(curve, 12, 0.19, 8, false);
      const trunk = new THREE.Mesh(trunkGeo, barkMat);
      trunk.castShadow = !soft;
      grp.add(trunk);

      const frondShape = new THREE.Shape();
      frondShape.moveTo(0, 0);
      frondShape.quadraticCurveTo(0.32, 0.9, 0.08, 2.4);
      frondShape.quadraticCurveTo(-0.24, 0.9, 0, 0);
      const frondGeo = new THREE.ExtrudeGeometry(frondShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });

      for (let f = 0; f < 8; f++) {
        const ang = (f / 8) * Math.PI * 2;
        const frond = new THREE.Mesh(frondGeo, leafMat);
        frond.position.set(0.72, 4.42, 0.25);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = ang;
        frond.rotation.x = 1.05 + (f % 2) * 0.22;
        frond.castShadow = !soft;
        grp.add(frond);
      }
      return grp;
    }

    // Curved Multi-Segment Organic Trunk & Flared Root Base
    const trunkCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(variant === 'oak' ? 0.18 : 0.06, 1.55, -0.08),
      new THREE.Vector3(variant === 'oak' ? -0.06 : 0.02, 3.1, 0.05)
    );
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.22, 8, false), barkMat);
    trunk.castShadow = !soft;
    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.44, 0.85, 8), barkMat);
    rootFlare.position.y = 0.42;
    grp.add(trunk, rootFlare);

    const b1Curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.05, 2.1, 0),
      new THREE.Vector3(0.52, 2.65, 0.2),
      new THREE.Vector3(0.95, 3.05, 0.35)
    );
    const b1 = new THREE.Mesh(new THREE.TubeGeometry(b1Curve, 6, 0.09, 6, false), barkMat);
    const b2Curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.04, 2.25, 0),
      new THREE.Vector3(-0.5, 2.75, -0.22),
      new THREE.Vector3(-0.88, 3.15, -0.32)
    );
    const b2 = new THREE.Mesh(new THREE.TubeGeometry(b2Curve, 6, 0.085, 6, false), barkMat);
    grp.add(b1, b2);

    const clusters = variant === 'oak'
      ? [[0, 3.85, 0, 1.65], [-0.95, 3.3, 0.55, 1.18], [0.95, 3.4, -0.45, 1.22], [0.15, 4.75, 0.22, 1.1], [-0.45, 4.1, -0.65, 1.0]]
      : [[0, 2.75, 0, 1.68], [0, 3.85, 0, 1.32], [0, 4.85, 0, 0.92]];
    clusters.forEach(([cx, cy, cz, rad], ci) => {
      let geo;
      if (variant === 'oak') {
        geo = makeOrganicFoliageGeo(rad, ci * 1.7 + x * 0.1);
      } else {
        const coneH = rad * 1.45;
        geo = new THREE.ConeGeometry(rad, coneH, 12, 3);
        const pos = geo.attributes.position;
        for (let vi = 0; vi < pos.count; vi++) {
          const px = pos.getX(vi), py = pos.getY(vi), pz = pos.getZ(vi);
          const ang = Math.atan2(pz, px);
          const droop = py < 0 ? -0.14 * Math.abs(Math.sin(ang * 6 + ci)) : 0;
          const flute = 1.0 + 0.16 * Math.sin(ang * 6 + py * 2.0 + ci);
          pos.setXYZ(vi, px * flute, py + droop, pz * flute);
        }
        geo.computeVertexNormals();
      }
      const canopy = new THREE.Mesh(geo, leafMat);
      canopy.position.set(cx, cy, cz);
      canopy.castShadow = !soft;
      canopy.receiveShadow = !soft;
      grp.add(canopy);
    });
    return grp;
  }

  function buildStreetLamp({ x, z, yaw = 0, postMat, bulbMat }) {
    const grp = new THREE.Group();
    grp.position.set(x, groundHeightAt(x, z), z);
    grp.rotation.y = yaw;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.65, 10), postMat);
    base.position.y = 0.325;
    const neckCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.5, 0),
      new THREE.Vector3(0.02, 4.6, 0),
      new THREE.Vector3(1.15, 4.9, 0)
    );
    const pole = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.068, 8, false), postMat);
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.16, 12), postMat);
    cowl.position.set(1.15, 4.86, 0);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), bulbMat);
    lantern.scale.set(1.1, 0.68, 1.1);
    lantern.position.set(1.15, 4.74, 0);
    grp.add(base, pole, cowl, lantern);
    return grp;
  }

  function scatterInstancedNature({ grassCount, rockCount, maxR, minR = 8, isClearFn, grassMat, rockMat }) {
    if (isParkour || isVoxel || isBoatTheme || CFG.worldBiome === 'stadium') return;
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let nSeed = 4242;
    const nRand = () => { nSeed = (nSeed * 1664525 + 1013904223) >>> 0; return nSeed / 4294967296; };

    if (grassCount > 0 && grassMat && CFG.worldBiome !== 'desert' && CFG.worldBiome !== 'space') {
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.07, 0);
      bladeShape.quadraticCurveTo(-0.04, 0.42, 0.05, 0.78);
      bladeShape.quadraticCurveTo(0.06, 0.38, 0.07, 0);
      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.015, bevelEnabled: false });
      const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
      grassInst.receiveShadow = !isSoftwareGl;
      let placed = 0;
      for (let i = 0; i < grassCount * 3 && placed < grassCount; i++) {
        const ang = nRand() * Math.PI * 2;
        const rad = minR + Math.sqrt(nRand()) * (maxR - minR);
        const gx = Math.cos(ang) * rad;
        const gz = Math.sin(ang) * rad;
        if (isClearFn && isClearFn(gx, gz)) continue;
        const gy = groundHeightAt(gx, gz);
        dummy.position.set(gx, gy - 0.03, gz);
        dummy.rotation.set((nRand() - 0.5) * 0.24, nRand() * Math.PI * 2, (nRand() - 0.5) * 0.24);
        const s = 0.8 + nRand() * 1.1;
        dummy.scale.set(s, s * (0.85 + nRand() * 0.65), s);
        dummy.updateMatrix();
        grassInst.setMatrixAt(placed, dummy.matrix);
        tint.setHSL(0.28 + (nRand() - 0.5) * 0.07, 0.52, 0.42 + nRand() * 0.2);
        grassInst.setColorAt(placed, tint);
        placed++;
      }
      grassInst.count = placed;
      grassInst.instanceMatrix.needsUpdate = true;
      if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
      grassInst.computeBoundingSphere();
      scene.add(grassInst);
    }

    if (rockCount > 0 && rockMat) {
      const rockGeo = new THREE.IcosahedronGeometry(0.68, 2);
      const rPos = rockGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
        const n = 0.82 + 0.34 * Math.abs(Math.sin(vx * 3.4 + vz * 2.8) * Math.cos(vy * 3.1));
        rPos.setXYZ(i, vx * n, vy * (0.78 + (n - 0.8) * 0.5), vz * n);
      }
      rockGeo.computeVertexNormals();
      const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
      rockInst.castShadow = !isSoftwareGl;
      rockInst.receiveShadow = !isSoftwareGl;
      let placed = 0;
      for (let i = 0; i < rockCount * 3 && placed < rockCount; i++) {
        const ang = nRand() * Math.PI * 2;
        const rad = minR + Math.sqrt(nRand()) * (maxR - minR);
        const rx = Math.cos(ang) * rad;
        const rz = Math.sin(ang) * rad;
        if (isClearFn && isClearFn(rx, rz)) continue;
        const ry = groundHeightAt(rx, rz);
        const sx = 0.72 + nRand() * 1.5;
        const sy = 0.48 + nRand() * 0.88;
        const sz = 0.72 + nRand() * 1.5;
        dummy.position.set(rx, ry + sy * 0.2, rz);
        dummy.rotation.set(nRand() * 0.5, nRand() * Math.PI * 2, nRand() * 0.5);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        rockInst.setMatrixAt(placed, dummy.matrix);
        tint.setScalar(0.78 + nRand() * 0.38);
        rockInst.setColorAt(placed, tint);
        placed++;
      }
      rockInst.count = placed;
      rockInst.instanceMatrix.needsUpdate = true;
      if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
      rockInst.computeBoundingSphere();
      scene.add(rockInst);
    }
  }

  return {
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
    buildSteppedTower: buildDistrictLandmark,
    buildSculptedTree,
    buildStreetLamp,
    scatterInstancedNature,
  };
}
`;
}
function buildArticulatedRigEngineJs() {
  return `
    // === HIERARCHICAL ARTICULATED HUMANOID SKELETON & PROCEDURAL BLENDED ANIMATION ENGINE ===
    function createAnimState() {
      return {
        wIdle: 1, wWalk: 0, wRun: 0, wDash: 0, wAir: 0, wAim: 0, wDrive: 0,
        walkPhase: Math.random() * Math.PI * 2,
        idlePhase: Math.random() * Math.PI * 2,
        jumpAntic: 0,
        landingComp: 0,
        recoil: 0,
        reloadTimer: 0,
        meleeTimer: 0,
        meleeCombo: 0,
        hitTimer: 0,
        deadTimer: 0,
        deadDir: Math.random() > 0.5 ? 1 : -1,
        doorOpen: 0,
        prevGrounded: true,
        steerVisual: 0,
        strideSoundStep: 0
      };
    }

    function buildArticulatedHumanoid(opts = {}) {
      const root = new THREE.Group();
      const scale = opts.scale || 1;
      root.scale.setScalar(scale);

      const skinTex = makePbrTextureSet('skin', opts.skinColor || '#eab676', '#d49a5d', 1, 1);
      const fabricTex = makePbrTextureSet('fabric', opts.primaryColor || '#2563eb', opts.accentColor || '#1e40af', 2, 2);
      const pantsTex = makePbrTextureSet('fabric', opts.pantsColor || '#1e293b', '#0f172a', 2, 2);

      const skinMat = new THREE.MeshStandardMaterial({
        map: skinTex.map, normalMap: skinTex.normalMap, roughnessMap: skinTex.roughnessMap,
        roughness: 0.62, metalness: 0.04
      });
      const primaryMat = new THREE.MeshPhysicalMaterial({
        map: opts.isArmor ? undefined : fabricTex.map,
        normalMap: fabricTex.normalMap,
        roughnessMap: fabricTex.roughnessMap,
        color: opts.isArmor ? (opts.primaryColor || '#94a3b8') : '#ffffff',
        metalness: opts.isArmor ? 0.82 : 0.16,
        roughness: opts.isArmor ? 0.28 : 0.56,
        clearcoat: opts.isArmor || opts.isHeroSuit ? 0.5 : 0.08
      });
      const pantsMat = new THREE.MeshStandardMaterial({
        map: pantsTex.map, normalMap: pantsTex.normalMap, roughnessMap: pantsTex.roughnessMap,
        roughness: 0.74, metalness: 0.06
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: opts.accentColor || '#facc15',
        emissive: opts.emissiveAccent ? (opts.accentColor || '#facc15') : '#000000',
        emissiveIntensity: opts.emissiveAccent ? 0.65 : 0.25,
        roughness: 0.32, metalness: 0.45
      });
      const bootMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.18 });

      // Hierarchical Skeleton: Hips -> Spine -> Chest -> Neck -> Head + Connected Shoulders/Arms; Hips -> Thigh -> Calf -> Foot
      const hips = new THREE.Group();
      hips.position.y = 0.92;
      root.add(hips);

      const pelvisGeo = opts.isVoxel
        ? new THREE.BoxGeometry(0.5, 0.2, 0.3)
        : new THREE.CylinderGeometry(0.21, 0.19, 0.2, 12);
      const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
      if (!opts.isVoxel) pelvisMesh.scale.set(1.18, 1.0, 0.82);
      pelvisMesh.castShadow = !isSoftwareGl;
      hips.add(pelvisMesh);

      const beltMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.52, 0.07, 0.32) : new THREE.CylinderGeometry(0.215, 0.215, 0.07, 12),
        bootMat
      );
      if (!opts.isVoxel) beltMesh.scale.set(1.18, 1.0, 0.84);
      beltMesh.position.y = 0.09;
      hips.add(beltMesh);

      const spine = new THREE.Group();
      spine.position.y = 0.12;
      hips.add(spine);

      const waistMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.5, 0.24, 0.3) : new THREE.CylinderGeometry(0.23, 0.19, 0.26, 12),
        primaryMat
      );
      if (!opts.isVoxel) waistMesh.scale.set(1.14, 1.0, 0.78);
      waistMesh.position.y = 0.12;
      waistMesh.castShadow = !isSoftwareGl;
      spine.add(waistMesh);

      const chest = new THREE.Group();
      chest.position.y = 0.24;
      spine.add(chest);

      const torsoPts = [
        new THREE.Vector2(0.18, 0.0),
        new THREE.Vector2(0.21, 0.14),
        new THREE.Vector2(0.27, 0.34),
        new THREE.Vector2(0.26, 0.44),
        new THREE.Vector2(0.15, 0.48)
      ];
      const chestMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.6, 0.44, 0.34) : new THREE.LatheGeometry(torsoPts, 14),
        primaryMat
      );
      if (!opts.isVoxel) chestMesh.scale.set(1.16, 1.0, 0.74);
      else chestMesh.position.y = 0.22;
      chestMesh.castShadow = !isSoftwareGl;
      chest.add(chestMesh);

      // Character style accessories attached to chest
      if (opts.style === 'gta_hero') {
        const lapel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.1, 0.42, 10),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.56 })
        );
        lapel.scale.set(1.0, 1.0, 0.72);
        lapel.position.set(0, 0.22, -0.05);
        chest.add(lapel);
      } else if (opts.style === 'knight') {
        const capeShape = new THREE.Shape();
        capeShape.moveTo(-0.22, 0.38); capeShape.lineTo(0.22, 0.38);
        capeShape.quadraticCurveTo(0.32, -0.1, 0.38, -0.56);
        capeShape.lineTo(-0.38, -0.56); capeShape.quadraticCurveTo(-0.32, -0.1, -0.22, 0.38);
        const cape = new THREE.Mesh(
          new THREE.ExtrudeGeometry(capeShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 }),
          new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.78 })
        );
        cape.position.set(0, 0.02, 0.2);
        cape.rotation.x = 0.16;
        const pauldron = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 8, 16, Math.PI * 1.4), accentMat);
        pauldron.rotation.x = Math.PI / 2;
        pauldron.position.set(0, 0.4, 0);
        chest.add(cape, pauldron);
      } else if (opts.style === 'hero_suit') {
        const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: '#0f172a' }));
        emblem.scale.set(1.05, 1.25, 0.28);
        emblem.position.set(0, 0.26, -0.21);
        chest.add(emblem);
      } else if (opts.style === 'survival') {
        const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.24, 6, 10), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 }));
        pack.scale.set(1.1, 1.0, 0.72);
        pack.position.set(0, 0.22, 0.22);
        chest.add(pack);
      }

      const neck = new THREE.Group();
      neck.position.y = 0.44;
      chest.add(neck);

      const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.14, 10), skinMat);
      neckMesh.position.y = 0.06;
      neck.add(neckMesh);

      const head = new THREE.Group();
      head.position.y = 0.24;
      neck.add(head);

      const headMat = (opts.style === 'gta_hero' || opts.style === 'survival' || opts.style === 'sports' || opts.style === 'civilian' || opts.isVoxel) ? skinMat : primaryMat;
      const headMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.42, 0.44, 0.42) : new THREE.SphereGeometry(0.205, 16, 14),
        opts.isZombie ? primaryMat : headMat
      );
      if (!opts.isVoxel) headMesh.scale.set(0.92, 1.08, 0.98);
      headMesh.castShadow = !isSoftwareGl;
      head.add(headMesh);

      if (opts.style === 'gta_hero' || opts.style === 'survival' || opts.style === 'civilian') {
        const hair = new THREE.Mesh(
          new THREE.SphereGeometry(0.218, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
          new THREE.MeshStandardMaterial({ color: opts.hairColor || '#1c1917', roughness: 0.82 })
        );
        hair.scale.set(0.94, 1.06, 1.02);
        hair.position.set(0, 0.03, 0.015);
        head.add(hair);
        if (opts.style === 'gta_hero') {
          if (opts.isVoxel) {
            const shades = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.065, 0.08), new THREE.MeshStandardMaterial({ color: '#09090b', metalness: 0.9, roughness: 0.1 }));
            shades.position.set(0, 0.02, -0.19);
            head.add(shades);
          } else {
            const shadeMat = new THREE.MeshPhysicalMaterial({ color: '#09090b', metalness: 0.92, roughness: 0.08, clearcoat: 1.0 });
            const lensShape = new THREE.Shape();
            lensShape.moveTo(-0.072, 0.028); lensShape.lineTo(0.068, 0.028);
            lensShape.quadraticCurveTo(0.072, -0.028, 0.015, -0.036);
            lensShape.quadraticCurveTo(-0.058, -0.034, -0.072, 0.028);
            const lensGeo = new THREE.ExtrudeGeometry(lensShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
            lensGeo.center();
            [-0.078, 0.078].forEach((lx) => {
              const lens = new THREE.Mesh(lensGeo, shadeMat);
              lens.position.set(lx, 0.024, -0.195);
              lens.rotation.y = lx < 0 ? 0.18 : -0.18;
              head.add(lens);
            });
            const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6), accentMat);
            bridge.rotation.z = Math.PI / 2;
            bridge.position.set(0, 0.04, -0.205);
            head.add(bridge);
          }
        } else {
          const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
          [-0.065, 0.065].forEach((ex) => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
            eye.position.set(ex, 0.02, -0.195);
            head.add(eye);
          });
        }
      } else if (opts.style === 'knight') {
        const crestShape = new THREE.Shape();
        crestShape.moveTo(-0.18, 0);
        crestShape.quadraticCurveTo(-0.04, 0.24, 0.18, 0.16);
        crestShape.quadraticCurveTo(0.14, 0.02, 0.08, -0.04);
        crestShape.lineTo(-0.14, -0.02); crestShape.closePath();
        const crestGeo = new THREE.ExtrudeGeometry(crestShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
        crestGeo.center();
        crestGeo.rotateY(Math.PI / 2);
        const crest = new THREE.Mesh(crestGeo, new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 }));
        crest.position.set(0, 0.26, 0.02);
        const slit = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 8, 14, Math.PI * 0.72), accentMat);
        slit.rotation.x = Math.PI / 2;
        slit.rotation.z = Math.PI * 0.14;
        slit.position.set(0, 0.02, -0.08);
        head.add(crest, slit);
      } else if (opts.style === 'hero_suit') {
        const eyeShape = new THREE.Shape();
        eyeShape.moveTo(-0.048, -0.018); eyeShape.quadraticCurveTo(0, 0.032, 0.052, 0.018);
        eyeShape.quadraticCurveTo(0.024, -0.026, -0.048, -0.018);
        const eyeGeo = new THREE.ExtrudeGeometry(eyeShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006 });
        eyeGeo.center();
        [-0.078, 0.078].forEach((ex) => {
          const eye = new THREE.Mesh(eyeGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
          eye.position.set(ex, 0.03, -0.192);
          eye.rotation.y = ex < 0 ? 0.2 : -0.2;
          eye.rotation.z = ex < 0 ? -0.18 : 0.18;
          head.add(eye);
        });
      } else if (opts.style === 'sports') {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), primaryMat);
        cap.position.set(0, 0.04, 0);
        const brimShape = new THREE.Shape();
        brimShape.absarc(0, 0, 0.18, 0, Math.PI, false);
        brimShape.closePath();
        const brimGeo = new THREE.ExtrudeGeometry(brimShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008 });
        brimGeo.rotateX(Math.PI / 2 + 0.12);
        const brim = new THREE.Mesh(brimGeo, primaryMat);
        brim.position.set(0, 0.06, -0.16);
        head.add(cap, brim);
      } else if (opts.isZombie) {
        const zEyeMat = new THREE.MeshBasicMaterial({ color: opts.eyeColor || '#fde047' });
        [-0.072, 0.072].forEach((ex) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), zEyeMat);
          eye.scale.set(1.15, 0.72, 0.65);
          eye.position.set(ex, 0.03, -0.19);
          head.add(eye);
        });
      }

      // Connected Deltoid Shoulders + Articulated Arms (Shoulder -> UpperArm -> Forearm -> Hand)
      const armMat = (opts.style === 'gta_hero' || opts.isArmor || opts.isHeroSuit || opts.isZombie) ? primaryMat : skinMat;
      function makeArm(side) {
        const upperArm = new THREE.Group();
        upperArm.position.set(side * 0.34, 0.39, 0);
        if (!opts.isVoxel) {
          const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), armMat);
          deltoid.castShadow = !isSoftwareGl;
          upperArm.add(deltoid);
        }
        const uGeo = opts.isVoxel ? new THREE.BoxGeometry(0.18, 0.34, 0.18) : new THREE.CylinderGeometry(0.082, 0.068, 0.34, 10);
        const uMesh = new THREE.Mesh(uGeo, armMat);
        uMesh.position.y = -0.17;
        uMesh.castShadow = !isSoftwareGl;
        upperArm.add(uMesh);

        const forearm = new THREE.Group();
        forearm.position.y = -0.34;
        upperArm.add(forearm);
        const fGeo = opts.isVoxel ? new THREE.BoxGeometry(0.16, 0.32, 0.16) : new THREE.CylinderGeometry(0.066, 0.052, 0.31, 10);
        const fMesh = new THREE.Mesh(fGeo, opts.style === 'gta_hero' ? skinMat : armMat);
        fMesh.position.y = -0.15;
        fMesh.castShadow = !isSoftwareGl;
        forearm.add(fMesh);

        const hand = new THREE.Group();
        hand.position.y = -0.31;
        forearm.add(hand);
        const hMesh = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), opts.isArmor ? primaryMat : skinMat);
        hand.add(hMesh);
        return { upperArm, forearm, hand };
      }

      const armL = makeArm(-1);
      const armR = makeArm(1);
      chest.add(armL.upperArm, armR.upperArm);

      // Attach Weapons / Props to HandR / HandL
      let weaponPivot = null;
      let muzzleTip = null;
      if (opts.weapon === 'sword') {
        weaponPivot = new THREE.Group();
        const bladeShape = new THREE.Shape();
        bladeShape.moveTo(-0.045, 0); bladeShape.lineTo(0.045, 0);
        bladeShape.lineTo(0.032, 0.92); bladeShape.lineTo(0, 1.15); bladeShape.lineTo(-0.032, 0.92);
        const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008 });
        const blade = new THREE.Mesh(
          bladeGeo,
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: opts.accentColor || '#38bdf8', emissiveIntensity: 0.45, metalness: 0.92, roughness: 0.14 })
        );
        blade.rotation.x = -Math.PI / 2;
        blade.position.set(0, 0.02, -0.06);
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 8), new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.85, roughness: 0.22 }));
        guard.rotation.z = Math.PI / 2;
        guard.position.set(0, 0, -0.07);
        weaponPivot.add(blade, guard);
        armR.hand.add(weaponPivot);
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.07, 16), primaryMat);
        shield.rotation.x = Math.PI / 2;
        shield.position.set(-0.1, 0.05, -0.14);
        armL.forearm.add(shield);
      } else if (opts.weapon === 'bat') {
        weaponPivot = new THREE.Group();
        const batPts = [new THREE.Vector2(0.022, 0), new THREE.Vector2(0.03, 0.45), new THREE.Vector2(0.055, 1.02), new THREE.Vector2(0.015, 1.06)];
        const bat = new THREE.Mesh(new THREE.LatheGeometry(batPts, 10), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.52 }));
        bat.rotation.x = -Math.PI / 2.2;
        bat.position.set(0, -0.02, -0.06);
        weaponPivot.add(bat);
        armR.hand.add(weaponPivot);
      } else if (opts.weapon === 'rifle') {
        weaponPivot = new THREE.Group();
        const gunMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.86, roughness: 0.24 });
        const receiver = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.44, 4, 8), gunMat);
        receiver.rotation.x = Math.PI / 2;
        receiver.position.set(0, 0.02, -0.22);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.42, 10), gunMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.04, -0.56);
        const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), new THREE.MeshStandardMaterial({ color: opts.accentColor || '#38bdf8', emissive: opts.accentColor || '#38bdf8', emissiveIntensity: 0.6 }));
        optic.rotation.x = Math.PI / 2;
        optic.position.set(0, 0.085, -0.22);
        muzzleTip = new THREE.Object3D();
        muzzleTip.position.set(0, 0.04, -0.78);
        const muzzleFlash = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14, 0),
          new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.92 })
        );
        muzzleFlash.scale.set(1.0, 1.0, 2.2);
        muzzleFlash.visible = false;
        muzzleTip.add(muzzleFlash);
        muzzleTip.userData.flashMesh = muzzleFlash;
        weaponPivot.add(receiver, barrel, optic, muzzleTip);
        armR.hand.add(weaponPivot);
      } else if (opts.weapon === 'torch') {
        weaponPivot = new THREE.Group();
        const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.4, 10), bootMat);
        torch.rotation.x = Math.PI / 2;
        torch.position.set(0, 0.02, -0.24);
        weaponPivot.add(torch);
        armR.hand.add(weaponPivot);
      }

      // Articulated Tapered Legs (Hip -> Thigh -> Calf -> Sculpted Sneaker/Boot)
      function makeLeg(side) {
        const thigh = new THREE.Group();
        thigh.position.set(side * 0.145, -0.02, 0);
        const tGeo = opts.isVoxel ? new THREE.BoxGeometry(0.22, 0.44, 0.22) : new THREE.CylinderGeometry(0.112, 0.088, 0.44, 10);
        const tMesh = new THREE.Mesh(tGeo, pantsMat);
        tMesh.position.y = -0.22;
        tMesh.castShadow = !isSoftwareGl;
        thigh.add(tMesh);

        const calf = new THREE.Group();
        calf.position.y = -0.44;
        thigh.add(calf);
        const cGeo = opts.isVoxel ? new THREE.BoxGeometry(0.2, 0.42, 0.2) : new THREE.CylinderGeometry(0.086, 0.068, 0.42, 10);
        const cMesh = new THREE.Mesh(cGeo, pantsMat);
        cMesh.position.y = -0.21;
        cMesh.castShadow = !isSoftwareGl;
        calf.add(cMesh);

        const foot = new THREE.Group();
        foot.position.y = -0.42;
        calf.add(foot);
        const fMesh = new THREE.Mesh(
          opts.isVoxel ? new THREE.BoxGeometry(0.2, 0.1, 0.3) : new THREE.CapsuleGeometry(0.075, 0.16, 4, 8),
          bootMat
        );
        if (!opts.isVoxel) {
          fMesh.rotation.x = Math.PI / 2;
          fMesh.scale.set(1.05, 1.0, 0.72);
        }
        fMesh.position.set(0, -0.035, -0.065);
        fMesh.castShadow = !isSoftwareGl;
        foot.add(fMesh);
        return { thigh, calf, foot };
      }

      const legL = makeLeg(-1);
      const legR = makeLeg(1);
      hips.add(legL.thigh, legR.thigh);

      return {
        root,
        rig: {
          pelvis: hips, hips, spine, chest, neck, head,
          shoulderL: armL.upperArm, shoulderR: armR.upperArm,
          elbowL: armL.forearm, elbowR: armR.forearm,
          upperArmL: armL.upperArm, forearmL: armL.forearm, handL: armL.hand,
          upperArmR: armR.upperArm, forearmR: armR.forearm, handR: armR.hand,
          thighL: legL.thigh, kneeL: legL.calf, calfL: legL.calf, footL: legL.foot,
          thighR: legR.thigh, kneeR: legR.calf, calfR: legR.calf, footR: legR.foot,
          weaponPivot, muzzleTip,
          primaryMat
        },
        anim: createAnimState()
      };
    }

    function updateHumanoidRig(rig, anim, dt, state) {
      if (!rig || !anim) return;
      const speed = state.speed || 0;
      const maxSpeed = Math.max(1, state.maxSpeed || 12);
      const speedNorm = Math.min(1.35, speed / maxSpeed);
      const grounded = state.grounded !== false;
      const isAiming = Boolean(state.isAiming);
      const isDriving = Boolean(state.isDriving);
      const isDashing = Boolean(state.isDashing);
      const isDead = Boolean(state.isDead);
      const blendRate = 1 - Math.exp(-12 * dt);

      // Smooth state weight transitions (never snapping)
      const tgtDrive = isDriving ? 1 : 0;
      const tgtDash = isDashing && !isDriving ? 1 : 0;
      const tgtAir = !grounded && !isDriving ? 1 : 0;
      const tgtRun = grounded && !isDriving && !isDashing && speedNorm > 0.58 ? 1 : 0;
      const tgtWalk = grounded && !isDriving && !isDashing && speedNorm > 0.08 && speedNorm <= 0.58 ? 1 : 0;
      const tgtIdle = grounded && !isDriving && !isDashing && speedNorm <= 0.08 ? 1 : 0;
      const tgtAim = isAiming && !isDriving ? 1 : 0;

      anim.wDrive = THREE.MathUtils.lerp(anim.wDrive, tgtDrive, blendRate);
      anim.wDash = THREE.MathUtils.lerp(anim.wDash || 0, tgtDash, blendRate);
      anim.wAir = THREE.MathUtils.lerp(anim.wAir, tgtAir, blendRate);
      anim.wRun = THREE.MathUtils.lerp(anim.wRun, tgtRun, blendRate);
      anim.wWalk = THREE.MathUtils.lerp(anim.wWalk, tgtWalk, blendRate);
      anim.wIdle = THREE.MathUtils.lerp(anim.wIdle, tgtIdle, blendRate);
      anim.wAim = THREE.MathUtils.lerp(anim.wAim, tgtAim, blendRate);

      // Landing impact detection
      if (grounded && !anim.prevGrounded && (state.vy || 0) < -4) {
        anim.landingComp = 1.0;
      }
      anim.prevGrounded = grounded;
      anim.jumpAntic = Math.max(0, anim.jumpAntic - dt * 6);
      anim.landingComp = Math.max(0, anim.landingComp - dt * 5.2);
      anim.recoil = Math.max(0, anim.recoil - dt * 9.5);
      anim.reloadTimer = Math.max(0, anim.reloadTimer - dt);
      anim.meleeTimer = Math.max(0, anim.meleeTimer - dt);
      anim.hitTimer = Math.max(0, anim.hitTimer - dt);

      if (isDead) {
        anim.deadTimer = Math.min(1, anim.deadTimer + dt * 3.6);
        const k = anim.deadTimer * anim.deadTimer;
        rig.hips.position.y = THREE.MathUtils.lerp(0.92, 0.22, k);
        rig.hips.rotation.x = THREE.MathUtils.lerp(rig.hips.rotation.x, -1.45, blendRate);
        rig.hips.rotation.z = THREE.MathUtils.lerp(rig.hips.rotation.z, anim.deadDir * 0.45, blendRate);
        rig.thighL.rotation.x = THREE.MathUtils.lerp(rig.thighL.rotation.x, 0.35, blendRate);
        rig.thighR.rotation.x = THREE.MathUtils.lerp(rig.thighR.rotation.x, -0.25, blendRate);
        rig.calfL.rotation.x = THREE.MathUtils.lerp(rig.calfL.rotation.x, 0.45, blendRate);
        rig.upperArmL.rotation.z = THREE.MathUtils.lerp(rig.upperArmL.rotation.z, -1.1, blendRate);
        rig.upperArmR.rotation.z = THREE.MathUtils.lerp(rig.upperArmR.rotation.z, 1.05, blendRate);
        return;
      } else {
        anim.deadTimer = 0;
      }

      // Clocks
      anim.idlePhase += dt * 2.2;
      const strideFreq = (1.6 + speedNorm * 1.1) * (anim.wRun * 1.25 + anim.wWalk * 0.9 + 0.2);
      if (speed > 0.4 && grounded && !isDriving) {
        anim.walkPhase += dt * strideFreq * 5.2;
        const stepIdx = Math.floor(anim.walkPhase / Math.PI);
        if (stepIdx !== anim.strideSoundStep) {
          anim.strideSoundStep = stepIdx;
          if (state.onFootstep) state.onFootstep(speedNorm);
        }
      }

      const locoWeight = Math.min(1, anim.wWalk + anim.wRun);
      const amp = 0.48 * anim.wWalk + 0.92 * anim.wRun;
      const sL = Math.sin(anim.walkPhase);
      const sR = Math.sin(anim.walkPhase + Math.PI);

      // Base Idle Breathing + Weight Shift + Head Look
      const breath = Math.sin(anim.idlePhase) * 0.035 * anim.wIdle;
      const weightShift = Math.sin(anim.idlePhase * 0.55) * 0.04 * anim.wIdle;
      const headScanYaw = Math.sin(anim.idlePhase * 0.42) * 0.22 * anim.wIdle;

      // Jump anticipation & landing crouch compression
      const crouchAmt = anim.jumpAntic * 0.22 + anim.landingComp * 0.2;
      const runBounce = Math.abs(Math.sin(anim.walkPhase)) * (0.045 * anim.wWalk + 0.1 * anim.wRun);

      // Hips Y & tilt
      const targetHipY = isDriving ? 0.52 : (0.92 - crouchAmt + runBounce + breath * 0.35);
      rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, targetHipY, blendRate);
      rig.hips.position.x = THREE.MathUtils.lerp(rig.hips.position.x, weightShift, blendRate);
      rig.hips.rotation.y = THREE.MathUtils.lerp(rig.hips.rotation.y, Math.cos(anim.walkPhase) * 0.08 * locoWeight, blendRate);
      rig.hips.rotation.z = THREE.MathUtils.lerp(rig.hips.rotation.z, Math.sin(anim.walkPhase) * 0.045 * locoWeight + weightShift * 0.4, blendRate);
      rig.hips.rotation.x = THREE.MathUtils.lerp(rig.hips.rotation.x, 0, blendRate);

      // Spine & Chest pitch (sprint/dash lean + aim turn + hit flinch + breathing)
      const hitFlinch = anim.hitTimer > 0 ? Math.sin(anim.hitTimer * 28) * 0.35 : 0;
      const sprintLean = -(0.08 * anim.wWalk + 0.24 * anim.wRun + 0.42 * (anim.wDash || 0)) - crouchAmt * 0.55 + hitFlinch;
      rig.spine.rotation.x = THREE.MathUtils.lerp(rig.spine.rotation.x, sprintLean * 0.6, blendRate);
      rig.chest.rotation.x = THREE.MathUtils.lerp(rig.chest.rotation.x, sprintLean * 0.4 - breath, blendRate);
      rig.chest.scale.y = 1 + breath * 0.45;
      rig.chest.rotation.y = THREE.MathUtils.lerp(
        rig.chest.rotation.y,
        (anim.wAim * (state.aimChestYaw || 0)) - Math.cos(anim.walkPhase) * 0.11 * locoWeight,
        blendRate
      );
      rig.neck.rotation.y = THREE.MathUtils.lerp(rig.neck.rotation.y, headScanYaw * 0.5, blendRate);
      rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, headScanYaw * 0.65, blendRate);
      rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, anim.wAir * ((state.vy || 0) > 0 ? -0.18 : 0.22) + hitFlinch * 0.6, blendRate);

      // Legs: Locomotion + Air Jump/Apex/Fall + Landing Crouch + Seated Driving
      const thighSwingL = sL * amp;
      const thighSwingR = sR * amp;
      const kneeFlexL = Math.max(0, Math.sin(anim.walkPhase + 0.85)) * (0.55 * anim.wWalk + 1.05 * anim.wRun);
      const kneeFlexR = Math.max(0, Math.sin(anim.walkPhase + Math.PI + 0.85)) * (0.55 * anim.wWalk + 1.05 * anim.wRun);

      const vyNow = state.vy || 0;
      const isJumpApex = !grounded && Math.abs(vyNow) < 2.8;
      const airThighL = isJumpApex ? 0.82 : vyNow > 0 ? 0.68 : 0.25;
      const airThighR = isJumpApex ? 0.56 : vyNow > 0 ? -0.25 : 0.42;
      const airCalfL = isJumpApex ? 1.15 : vyNow > 0 ? 0.95 : 0.55;
      const airCalfR = isJumpApex ? 0.95 : vyNow > 0 ? 0.45 : 0.65;

      const crouchLeg = crouchAmt * 2.1;
      const tgtThighL = anim.wDrive * 1.38 + (1 - anim.wDrive) * (thighSwingL * locoWeight + anim.wAir * airThighL + crouchLeg);
      const tgtThighR = anim.wDrive * 1.38 + (1 - anim.wDrive) * (thighSwingR * locoWeight + anim.wAir * airThighR + crouchLeg);
      const tgtCalfL = anim.wDrive * -1.35 + (1 - anim.wDrive) * (-kneeFlexL * locoWeight - anim.wAir * airCalfL - crouchLeg * 1.4);
      const tgtCalfR = anim.wDrive * -1.35 + (1 - anim.wDrive) * (-kneeFlexR * locoWeight - anim.wAir * airCalfR - crouchLeg * 1.4);

      rig.thighL.rotation.x = THREE.MathUtils.lerp(rig.thighL.rotation.x, tgtThighL, blendRate);
      rig.thighR.rotation.x = THREE.MathUtils.lerp(rig.thighR.rotation.x, tgtThighR, blendRate);
      rig.calfL.rotation.x = THREE.MathUtils.lerp(rig.calfL.rotation.x, tgtCalfL, blendRate);
      rig.calfR.rotation.x = THREE.MathUtils.lerp(rig.calfR.rotation.x, tgtCalfR, blendRate);
      rig.footL.rotation.x = THREE.MathUtils.lerp(rig.footL.rotation.x, -sL * 0.28 * locoWeight, blendRate);
      rig.footR.rotation.x = THREE.MathUtils.lerp(rig.footR.rotation.x, -sR * 0.28 * locoWeight, blendRate);

      // Arms: Idle subtle drape, Opposing Walk/Run swing, Dash Sweep, Aiming + Recoil, Reload, Melee Combo, Seated Driving wheel grip
      const armSwingL = -sL * amp * 0.88;
      const armSwingR = -sR * amp * 0.88;
      const elbowLocomotionL = 0.25 + Math.max(0, armSwingL) * 0.55;
      const elbowLocomotionR = 0.25 + Math.max(0, armSwingR) * 0.55;

      const steerHandTilt = (state.steerInput || 0) * 0.28;
      const dashSweep = (anim.wDash || 0) * -0.95;
      let tgtArmLX = anim.wDrive * (1.05 + steerHandTilt) + (1 - anim.wDrive) * (armSwingL * locoWeight + dashSweep + anim.wAir * 0.72 + anim.wAim * 0.88);
      let tgtArmRX = anim.wDrive * (1.05 - steerHandTilt) + (1 - anim.wDrive) * (armSwingR * locoWeight + dashSweep + anim.wAir * 0.72 + anim.wAim * (1.42 + anim.recoil * 0.42));
      let tgtForeL = anim.wDrive * 0.55 + (1 - anim.wDrive) * (elbowLocomotionL * locoWeight + anim.wAim * 0.55);
      let tgtForeR = anim.wDrive * 0.55 + (1 - anim.wDrive) * (elbowLocomotionR * locoWeight + anim.wAim * (0.28 + anim.recoil * 0.35));
      let tgtArmLZ = anim.wIdle * -0.07 + anim.wDrive * 0.26;
      let tgtArmRZ = anim.wIdle * 0.07 + anim.wDrive * -0.26;

      if (anim.reloadTimer > 0) {
        const rp = Math.sin((1 - anim.reloadTimer / 0.65) * Math.PI);
        tgtArmRX = 1.05 + rp * 0.25;
        tgtArmLX = 1.2 + rp * 0.55;
        tgtForeL = 0.95 + rp * 0.45;
        tgtArmLZ = 0.35;
      }

      if (anim.meleeTimer > 0) {
        const mp = 1 - anim.meleeTimer / 0.34;
        const swingCurve = mp < 0.35 ? -mp / 0.35 * 0.9 : Math.sin(((mp - 0.35) / 0.65) * Math.PI) * 2.15;
        if (anim.meleeCombo % 2 === 0) {
          tgtArmRX = 1.1 + swingCurve;
          tgtArmRZ = -0.35;
        } else {
          tgtArmLX = 1.1 + swingCurve;
          tgtArmRX = 0.85;
          rig.chest.rotation.y += swingCurve * 0.28;
        }
      }

      if (state.isZombieArmReach && anim.wDrive < 0.1) {
        tgtArmLX = 1.18 + Math.sin(anim.walkPhase) * 0.16;
        tgtArmRX = 1.18 - Math.sin(anim.walkPhase) * 0.16;
      }

      rig.upperArmL.rotation.x = THREE.MathUtils.lerp(rig.upperArmL.rotation.x, tgtArmLX, blendRate);
      rig.upperArmR.rotation.x = THREE.MathUtils.lerp(rig.upperArmR.rotation.x, tgtArmRX, blendRate);
      rig.upperArmL.rotation.z = THREE.MathUtils.lerp(rig.upperArmL.rotation.z, tgtArmLZ, blendRate);
      rig.upperArmR.rotation.z = THREE.MathUtils.lerp(rig.upperArmR.rotation.z, tgtArmRZ, blendRate);
      rig.forearmL.rotation.x = THREE.MathUtils.lerp(rig.forearmL.rotation.x, tgtForeL, blendRate);
      rig.forearmR.rotation.x = THREE.MathUtils.lerp(rig.forearmR.rotation.x, tgtForeR, blendRate);

      if (rig.muzzleTip?.userData?.flashMesh) {
        rig.muzzleTip.userData.flashMesh.visible = anim.recoil > 0.45;
        rig.muzzleTip.userData.flashMesh.rotation.z += dt * 35;
      }
    }
  `;
}
function buildCharacterRigModuleJs() {
  const body = dedentModuleBody(buildArticulatedRigEngineJs(), 4).split("\n").map((line) => line ? `  ${line}` : "").join("\n");
  return `import * as THREE from 'three';

export function createCharacterRigEngine({ makePbrTextureSet, isSoftwareGl }) {
${body}
  return { createAnimState, buildArticulatedHumanoid, updateHumanoidRig };
}
`;
}
function buildAudioCoreJs() {
  return `
    // === RICH SYNTHESIZED WEB AUDIO ENGINE ===
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let audioCtx = null;
    let isMuted = false;
    let engineOsc = null, engineGain = null, sirenTimer = 0;

    function ensureAudioCtx() {
      if (isMuted || !AudioCtx) return null;
      try {
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        return audioCtx;
      } catch { return null; }
    }

    function playTone(freq, dur, type = 'triangle', gainVal = 0.08, endFreq = null) {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      try {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq || freq * 0.5), ctx.currentTime + dur);
        g.gain.setValueAtTime(gainVal, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + dur);
      } catch {}
    }

    function playNoiseBurst(dur, gainVal = 0.07, highpassHz = 450) {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      try {
        const len = Math.max(256, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = highpassHz;
        const g = ctx.createGain();
        g.gain.setValueAtTime(gainVal, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        src.connect(filt); filt.connect(g); g.connect(ctx.destination);
        src.start();
      } catch {}
    }

    const sfx = {
      footstep(speedNorm) {
        playTone(95 + Math.random() * 35, 0.055, 'sine', 0.032 + speedNorm * 0.018, 45);
      },
      gunshot(heavy = false) {
        playNoiseBurst(heavy ? 0.24 : 0.1, heavy ? 0.14 : 0.09, heavy ? 280 : 1100);
        playTone(heavy ? 140 : 420, heavy ? 0.22 : 0.09, heavy ? 'sawtooth' : 'square', heavy ? 0.1 : 0.06, 48);
      },
      explosion() {
        playNoiseBurst(0.45, 0.16, 180);
        playTone(110, 0.42, 'sawtooth', 0.12, 32);
      },
      reload() {
        playTone(540, 0.07, 'triangle', 0.05, 760);
        setTimeout(() => playTone(760, 0.09, 'triangle', 0.06, 980), 110);
      },
      tireScreech() {
        playNoiseBurst(0.14, 0.045, 2200);
      },
      updateEngine(speedNorm, active, boost) {
        if (isMuted || !active) {
          if (engineGain && audioCtx) engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.06);
          return;
        }
        const ctx = ensureAudioCtx();
        if (!ctx) return;
        try {
          if (!engineOsc) {
            engineOsc = ctx.createOscillator();
            engineGain = ctx.createGain();
            engineOsc.type = 'sawtooth';
            engineGain.gain.value = 0.0001;
            const lpf = ctx.createBiquadFilter();
            lpf.type = 'lowpass';
            lpf.frequency.value = 260;
            engineOsc.connect(lpf); lpf.connect(engineGain); engineGain.connect(ctx.destination);
            engineOsc.start();
          }
          const freq = 52 + Math.min(1.5, speedNorm) * 95 + (boost ? 42 : 0);
          engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.08);
          engineGain.gain.setTargetAtTime(0.025 + Math.min(1, speedNorm) * 0.025, ctx.currentTime, 0.08);
        } catch {}
      },
      updateSiren(active, dt) {
        if (!active || isMuted) return;
        sirenTimer -= dt;
        if (sirenTimer <= 0) {
          sirenTimer = 0.42;
          playTone(Math.floor(performance.now() / 420) % 2 === 0 ? 780 : 620, 0.36, 'sine', 0.025, 690);
        }
      }
    };
  `;
}
function buildVfxCoreJs(onSparksExpr = "spawnSparks") {
  return `
    // === POOLED VFX (MUZZLE FLASH, CASINGS, TRACERS, EXHAUST, SHOCKWAVES, WORLD POPUPS) ===
    const exhaustPool = [];
    const casingPool = [];
    const shockwavePool = [];
    const exhaustGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const exhaustMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.48, depthWrite: false });
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(exhaustGeo, exhaustMat.clone());
      m.visible = false;
      scene.add(m);
      exhaustPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5 });
    }
    const casingGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.09, 6);
    const casingMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.25 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(casingGeo, casingMat);
      m.visible = false;
      scene.add(m);
      casingPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0 });
    }
    const ringGeo = new THREE.RingGeometry(0.35, 0.65, 24);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#fb923c', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      shockwavePool.push({ mesh: m, life: 0, maxLife: 0.45, maxScale: 5.5 });
    }
    const muzzleFlashLight = new THREE.PointLight('#fde047', 0, 9);
    scene.add(muzzleFlashLight);
    let muzzleLightTimer = 0;

    function spawnExhaust(x, y, z, colorHex = '#cbd5e1', scaleMul = 1) {
      for (const p of exhaustPool) {
        if (p.life <= 0) {
          p.mesh.position.set(x, y, z);
          p.mesh.scale.setScalar(0.55 * scaleMul);
          p.mesh.material.color.set(colorHex);
          p.mesh.material.opacity = 0.55;
          p.mesh.visible = true;
          p.vx = (Math.random() - 0.5) * 1.4;
          p.vy = 1.2 + Math.random() * 1.4;
          p.vz = (Math.random() - 0.5) * 1.4;
          p.life = p.maxLife = 0.45 + Math.random() * 0.2;
          return;
        }
      }
    }

    function spawnShellCasing(x, y, z, yaw) {
      for (const c of casingPool) {
        if (c.life <= 0) {
          c.mesh.position.set(x, y, z);
          c.mesh.visible = true;
          const sideX = Math.cos(yaw), sideZ = -Math.sin(yaw);
          c.vx = sideX * (2.6 + Math.random() * 1.4);
          c.vy = 2.8 + Math.random() * 1.5;
          c.vz = sideZ * (2.6 + Math.random() * 1.4);
          c.life = 0.9;
          return;
        }
      }
    }

    function spawnExplosion(x, y, z, colorHex = '#fb923c', maxScale = 5.5) {
      ${onSparksExpr}(x, y + 0.4, z, 16);
      sfx.explosion();
      muzzleFlashLight.color.set(colorHex);
      muzzleFlashLight.position.set(x, y + 1.2, z);
      muzzleFlashLight.intensity = 6.5;
      muzzleLightTimer = 0.14;
      for (const r of shockwavePool) {
        if (r.life <= 0) {
          r.mesh.position.set(x, Math.max(0.08, y), z);
          r.mesh.scale.setScalar(0.4);
          r.mesh.material.color.set(colorHex);
          r.mesh.material.opacity = 0.95;
          r.mesh.visible = true;
          r.life = r.maxLife = 0.42;
          r.maxScale = maxScale;
          return;
        }
      }
    }

    function triggerMuzzleFlash(x, y, z, yaw) {
      muzzleFlashLight.color.set('#fef08a');
      muzzleFlashLight.position.set(x, y, z);
      muzzleFlashLight.intensity = 5.0;
      muzzleLightTimer = 0.07;
      spawnShellCasing(x, y, z, yaw);
    }

    // Pooled World-Projected Floating Damage / Cash Popups (guarded v.z in [-1, 1])
    const popupLayer = document.getElementById('world-popups');
    const popupPool = [];
    const _projVec = new THREE.Vector3();
    if (popupLayer) {
      for (let i = 0; i < 14; i++) {
        const el = document.createElement('div');
        el.className = 'world-popup';
        popupLayer.appendChild(el);
        popupPool.push({ el, pos: new THREE.Vector3(), vy: 1.8, life: 0, maxLife: 0.9 });
      }
    }
    function spawnWorldPopup(x, y, z, text, color = '#fde047') {
      for (const p of popupPool) {
        if (p.life <= 0) {
          p.pos.set(x, y + 1.4, z);
          p.el.textContent = text;
          p.el.style.color = color;
          p.el.style.display = 'block';
          p.el.style.opacity = '1';
          p.life = p.maxLife = 0.85;
          return;
        }
      }
    }
    function updatePoolsAndPopups(dt) {
      if (muzzleLightTimer > 0) {
        muzzleLightTimer -= dt;
        if (muzzleLightTimer <= 0) muzzleFlashLight.intensity = 0;
      }
      for (const p of exhaustPool) {
        if (p.life > 0) {
          p.life -= dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scale.addScalar(dt * 1.8);
          p.mesh.material.opacity = Math.max(0, (p.life / p.maxLife) * 0.5);
          if (p.life <= 0) p.mesh.visible = false;
        }
      }
      for (const c of casingPool) {
        if (c.life > 0) {
          c.life -= dt;
          c.vy -= 18 * dt;
          c.mesh.position.x += c.vx * dt;
          c.mesh.position.y += c.vy * dt;
          c.mesh.position.z += c.vz * dt;
          c.mesh.rotation.x += dt * 18;
          c.mesh.rotation.z += dt * 14;
          if (c.mesh.position.y < 0.04) { c.mesh.position.y = 0.04; c.vy *= -0.45; c.vx *= 0.65; c.vz *= 0.65; }
          if (c.life <= 0) c.mesh.visible = false;
        }
      }
      for (const r of shockwavePool) {
        if (r.life > 0) {
          r.life -= dt;
          const t = 1 - r.life / r.maxLife;
          r.mesh.scale.setScalar(0.4 + t * r.maxScale);
          r.mesh.material.opacity = Math.max(0, (1 - t) * 0.9);
          if (r.life <= 0) r.mesh.visible = false;
        }
      }
      for (const p of popupPool) {
        if (p.life > 0) {
          p.life -= dt;
          p.pos.y += p.vy * dt;
          _projVec.copy(p.pos).project(camera);
          if (_projVec.z >= -1 && _projVec.z <= 1) {
            const sx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
            const sy = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
            p.el.style.transform = 'translate(-50%, -50%) translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)';
            p.el.style.opacity = String(Math.max(0, p.life / p.maxLife));
            p.el.style.display = 'block';
          } else {
            p.el.style.display = 'none';
          }
          if (p.life <= 0) p.el.style.display = 'none';
        }
      }
    }
  `;
}
function buildAudioModuleJs() {
  const body = dedentModuleBody(buildAudioCoreJs(), 4).split("\n").map((line) => line ? `  ${line}` : "").join("\n");
  return `export function createAudioEngine() {
${body}
  return {
    playTone,
    playNoiseBurst,
    sfx,
    getMuted: () => isMuted,
    setMuted: (val) => {
      isMuted = Boolean(val);
      if (isMuted) sfx.updateEngine(0, false, false);
      return isMuted;
    },
    toggleMuted: () => {
      isMuted = !isMuted;
      if (isMuted) sfx.updateEngine(0, false, false);
      return isMuted;
    },
  };
}
`;
}
function buildVfxModuleJs() {
  const body = dedentModuleBody(buildVfxCoreJs("emitSparks"), 4).split("\n").map((line) => line ? `  ${line}` : "").join("\n");
  return `import * as THREE from 'three';

export function createVfxEngine({ scene, camera, sfx, onExplosionSparks }) {
  const emitSparks = typeof onExplosionSparks === 'function' ? onExplosionSparks : () => {};
${body}
  return {
    spawnExhaust,
    spawnShellCasing,
    spawnExplosion,
    triggerMuzzleFlash,
    spawnWorldPopup,
    updatePoolsAndPopups,
  };
}
`;
}
function buildGlbLoaderModuleJs() {
  return `import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneSkinnedObject } from 'three/addons/utils/SkeletonUtils.js';

export function createGlbSlotManager({ isSoftwareGl = false, onSlotLoaded } = {}) {
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  const slotTargets = new Map();
  const parsedCache = new Map();
  const mixers = [];

  function parseGlbBuffer(buffer) {
    return new Promise((resolve, reject) => {
      if (!buffer || !(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) {
        reject(new Error('Invalid GLB buffer'));
        return;
      }
      loader.parse(
        buffer.slice(0),
        '',
        (gltf) => resolve(gltf),
        (err) => reject(err || new Error('GLB parse failed'))
      );
    });
  }

  function hoistKeptNodes(node, targetRoot) {
    if (!node || !node.children) return;
    const toHoist = [];
    node.traverse((child) => {
      if (child !== targetRoot && child.userData && child.userData.keepOnGlbSwap) {
        toHoist.push(child);
      }
    });
    for (const child of toHoist) {
      if (child.parent && child.parent !== targetRoot) {
        targetRoot.updateMatrixWorld(true);
        child.updateMatrixWorld(true);
        targetRoot.attach(child);
      }
    }
  }

  function normalizeAndBuildInstance(gltf, opts) {
    const cloned = cloneSkinnedObject(gltf.scene);
    const alignWrapper = new THREE.Group();
    alignWrapper.name = 'nx-glb-align';
    alignWrapper.add(cloned);
    alignWrapper.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(cloned);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    if (!Number.isFinite(rawSize.x + rawSize.y + rawSize.z) || rawSize.lengthSq() < 1e-6) {
      return null;
    }

    // Ensure vehicles align length-wise along Z (never driving sideways along X),
    // and ensure characters face -Z matching forward steering atan2(-dx, -dz).
    if (opts.isVehicle) {
      if (rawSize.x > rawSize.z * 1.18) {
        cloned.rotation.y += Math.PI / 2;
      }
      if (typeof opts.yawOffset === 'number' && opts.yawOffset !== 0) {
        cloned.rotation.y += opts.yawOffset;
      }
    } else {
      cloned.rotation.y += typeof opts.yawOffset === 'number' ? opts.yawOffset : Math.PI;
    }
    alignWrapper.updateMatrixWorld(true);

    const orientedBox = new THREE.Box3().setFromObject(alignWrapper);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    orientedBox.getSize(size);
    orientedBox.getCenter(center);

    const tgtLength = opts.targetLength || (opts.isVehicle ? 4.4 : 1.6);
    const tgtHeight = opts.targetHeight || (opts.isVehicle ? 1.55 : 2.05);
    const tgtWidth = opts.targetWidth || (opts.isVehicle ? 2.1 : 1.5);

    const scaleZ = tgtLength / Math.max(0.05, size.z);
    const scaleY = tgtHeight / Math.max(0.05, size.y);
    const scaleX = tgtWidth / Math.max(0.05, size.x);
    const uniformScale = opts.isVehicle
      ? Math.min(scaleZ, scaleY * 1.15, scaleX * 1.2)
      : Math.min(scaleY, scaleX * 1.25, scaleZ * 1.25);

    const holder = new THREE.Group();
    holder.name = 'nx-glb-mounted';
    cloned.scale.multiplyScalar(uniformScale);
    alignWrapper.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(alignWrapper);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    alignWrapper.position.set(
      -scaledCenter.x,
      -scaledBox.min.y + (opts.yOffset || 0),
      -scaledCenter.z
    );
    holder.add(alignWrapper);

    const detectedWheels = [];
    holder.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = !isSoftwareGl;
        obj.receiveShadow = !isSoftwareGl;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          if ('envMapIntensity' in m && typeof m.envMapIntensity === 'number') {
            m.envMapIntensity = Math.max(0.85, m.envMapIntensity);
          }
          m.needsUpdate = true;
        }
        if (opts.isVehicle && obj.position && obj.position.lengthSq() > 0.04 && /wheel|tire|tyre|rim/i.test(obj.name || '')) {
          detectedWheels.push(obj);
        }
      }
    });

    let mixer = null;
    if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      const preferred = gltf.animations.find((c) => /idle|walk|run|drive|fly|action/i.test(c.name || '')) || gltf.animations[0];
      if (preferred) {
        mixer.clipAction(preferred).play();
      }
      mixers.push(mixer);
    }

    return { holder, detectedWheels, mixer };
  }

  function applyParsedToTarget(target, parsed) {
    if (!target || !target.rootGroup || !parsed || !parsed.gltf) return;
    hoistKeptNodes(target.rootGroup, target.rootGroup);
    if (target.mountedHolder) {
      target.rootGroup.remove(target.mountedHolder);
      target.mountedHolder = null;
    }
    for (const child of target.rootGroup.children) {
      if (child.userData && child.userData.keepOnGlbSwap) {
        child.visible = true;
      } else {
        child.visible = false;
      }
    }
    const built = normalizeAndBuildInstance(parsed.gltf, target);
    if (!built) return;
    built.holder.userData.isGlbHolder = true;
    target.mountedHolder = built.holder;
    target.rootGroup.add(built.holder);
    if (typeof target.onSwap === 'function') {
      target.onSwap({
        holder: built.holder,
        wheels: built.detectedWheels,
        mixer: built.mixer,
        meta: parsed.meta,
      });
    }
  }

  function registerTarget(slot, config) {
    if (!slotTargets.has(slot)) slotTargets.set(slot, []);
    const target = {
      slot,
      rootGroup: config.rootGroup,
      targetLength: config.targetLength,
      targetHeight: config.targetHeight,
      targetWidth: config.targetWidth,
      isVehicle: Boolean(config.isVehicle),
      yawOffset: config.yawOffset,
      yOffset: config.yOffset || 0,
      onSwap: config.onSwap,
      mountedHolder: null,
    };
    slotTargets.get(slot).push(target);
    const cached = parsedCache.get(slot);
    if (cached) {
      applyParsedToTarget(target, cached);
    }
    return target;
  }

  async function injectSlotBuffer(slot, buffer, meta = {}) {
    try {
      const gltf = await parseGlbBuffer(buffer);
      const record = { gltf, meta };
      parsedCache.set(slot, record);
      const list = slotTargets.get(slot) || [];
      for (const target of list) {
        applyParsedToTarget(target, record);
      }
      if (typeof onSlotLoaded === 'function') {
        onSlotLoaded(slot, meta);
      }
      return true;
    } catch {
      return false;
    }
  }

  async function injectPayloadMap(assetsMap) {
    if (!assetsMap || typeof assetsMap !== 'object') return;
    const entries = Object.entries(assetsMap);
    for (const [slot, entry] of entries) {
      if (entry && entry.buffer instanceof ArrayBuffer) {
        await injectSlotBuffer(slot, entry.buffer, entry.meta || {});
      }
    }
  }

  function update(dt) {
    for (const mixer of mixers) {
      mixer.update(dt);
    }
  }

  return {
    registerTarget,
    injectSlotBuffer,
    injectPayloadMap,
    update,
    hasSlot: (slot) => parsedCache.has(slot),
  };
}
`;
}

// src/utils/synthesizeThreeJsGame.ts
function getThemePalette(state) {
  const biome = state.worldBiome || "city";
  if (state.subArchetype === "horror_survival") {
    return {
      skyTop: "#03040a",
      skyBottom: "#0b1020",
      fog: "#070a14",
      groundA: "#231c18",
      groundB: "#181310",
      sunColor: "#94a3b8",
      sunIntensity: 0.45,
      hemiSky: "#334155",
      hemiGround: "#09090b",
      hemiIntensity: 0.42,
      isDark: true
    };
  }
  if (biome === "space") {
    return {
      skyTop: "#020617",
      skyBottom: "#0f172a",
      fog: "#090f24",
      groundA: "#1e1b4b",
      groundB: "#312e81",
      sunColor: "#bae6fd",
      sunIntensity: 1.9,
      hemiSky: "#67e8f9",
      hemiGround: "#1e1b4b",
      hemiIntensity: 1.1,
      isDark: true
    };
  }
  if (biome === "desert") {
    return {
      skyTop: "#0284c7",
      skyBottom: "#fde68a",
      fog: "#f5d08a",
      groundA: "#d97706",
      groundB: "#b45309",
      sunColor: "#fff7ed",
      sunIntensity: 2.6,
      hemiSky: "#fef3c7",
      hemiGround: "#78350f",
      hemiIntensity: 1.15,
      isDark: false
    };
  }
  if (biome === "snow_peak") {
    return {
      skyTop: "#1d4ed8",
      skyBottom: "#e0f2fe",
      fog: "#cfe8fa",
      groundA: "#e2e8f0",
      groundB: "#cbd5e1",
      sunColor: "#ffffff",
      sunIntensity: 2.4,
      hemiSky: "#e0f2fe",
      hemiGround: "#475569",
      hemiIntensity: 1.25,
      isDark: false
    };
  }
  if (biome === "coastal" && state.themeMode !== "neon_night" && state.themeMode !== "cyber" && state.themeMode !== "studio_dark") {
    return {
      skyTop: "#0369a1",
      skyBottom: "#a5f3fc",
      fog: "#bae6fd",
      groundA: "#e7c68b",
      groundB: "#d6ae6e",
      sunColor: "#fffbeb",
      sunIntensity: 2.55,
      hemiSky: "#cffafe",
      hemiGround: "#0e7490",
      hemiIntensity: 1.25,
      isDark: false
    };
  }
  if (biome === "colosseum" && state.themeMode !== "neon_night" && state.themeMode !== "cyber" && state.themeMode !== "studio_dark") {
    return {
      skyTop: "#1e40af",
      skyBottom: "#fed7aa",
      fog: "#f5d0a9",
      groundA: "#c29b61",
      groundB: "#a67f48",
      sunColor: "#ffedd5",
      sunIntensity: 2.45,
      hemiSky: "#fde68a",
      hemiGround: "#78350f",
      hemiIntensity: 1.15,
      isDark: false
    };
  }
  if (biome === "forest" && state.themeMode !== "neon_night" && state.themeMode !== "cyber" && state.themeMode !== "studio_dark") {
    return {
      skyTop: "#0284c7",
      skyBottom: "#d9f99d",
      fog: "#bbf7d0",
      groundA: "#2d5a27",
      groundB: "#3b7333",
      sunColor: "#fef9c3",
      sunIntensity: 2.35,
      hemiSky: "#dcfce7",
      hemiGround: "#14532d",
      hemiIntensity: 1.2,
      isDark: false
    };
  }
  if (state.subArchetype === "open_world_gta" && state.themeMode === "sunset") {
    return {
      skyTop: "#311042",
      skyBottom: "#fb7185",
      fog: "#e879a8",
      groundA: "#1e293b",
      groundB: "#334155",
      sunColor: "#fda4af",
      sunIntensity: 2.25,
      hemiSky: "#fbcfe8",
      hemiGround: "#1e1b4b",
      hemiIntensity: 1.05,
      isDark: false
    };
  }
  switch (state.themeMode) {
    case "neon_night":
    case "cyber":
      return {
        skyTop: "#050816",
        skyBottom: "#1e1b4b",
        fog: "#111633",
        groundA: "#0f172a",
        groundB: "#1e293b",
        sunColor: "#a5f3fc",
        sunIntensity: 1.65,
        hemiSky: "#67e8f9",
        hemiGround: "#1e1b4b",
        hemiIntensity: 1.15,
        isDark: true
      };
    case "sunset":
      return {
        skyTop: "#1e3a8a",
        skyBottom: "#fb923c",
        fog: "#ea8d5b",
        groundA: biome === "stadium" ? "#2e6f33" : state.category === "racing" ? "#232b38" : "#3f6212",
        groundB: biome === "stadium" ? "#36803b" : state.category === "racing" ? "#2f3a4a" : "#4d7c0f",
        sunColor: "#fdba74",
        sunIntensity: 2.4,
        hemiSky: "#fde68a",
        hemiGround: "#451a03",
        hemiIntensity: 1.05,
        isDark: false
      };
    case "studio_dark":
      return {
        skyTop: "#0b1120",
        skyBottom: "#1e293b",
        fog: "#172033",
        groundA: "#1e293b",
        groundB: "#283548",
        sunColor: "#f8fafc",
        sunIntensity: 2.1,
        hemiSky: "#93c5fd",
        hemiGround: "#0f172a",
        hemiIntensity: 1.1,
        isDark: true
      };
    case "emerald":
      return {
        skyTop: "#0284c7",
        skyBottom: "#bae6fd",
        fog: "#93d5eb",
        groundA: "#2f6f36",
        groundB: "#3d8543",
        sunColor: "#fffbeb",
        sunIntensity: 2.45,
        hemiSky: "#e0f2fe",
        hemiGround: "#14532d",
        hemiIntensity: 1.15,
        isDark: false
      };
    case "studio_light":
    case "daylight":
    default:
      return {
        skyTop: "#2563eb",
        skyBottom: "#dbeafe",
        fog: "#bfdcf7",
        groundA: biome === "stadium" ? "#2d7a36" : biome === "coastal" ? "#eab308" : state.category === "racing" ? "#27303f" : "#3d7a3c",
        groundB: biome === "stadium" ? "#388e3c" : biome === "coastal" ? "#ca8a04" : state.category === "racing" ? "#323e52" : "#4a8f48",
        sunColor: "#fff7ed",
        sunIntensity: 2.5,
        hemiSky: "#e0f2fe",
        hemiGround: "#334155",
        hemiIntensity: 1.2,
        isDark: false
      };
  }
}
function synthesizeCompleteThreeJsProject(state) {
  const palette = getThemePalette(state);
  const safeTitle = state.title.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const subArchetype = state.subArchetype || "supercar";
  const worldBiome = state.worldBiome || "city";
  const isGtaCity = subArchetype === "open_world_gta";
  const isVoxel = subArchetype === "voxel_sandbox";
  const isHorror = subArchetype === "horror_survival";
  const isParkour = subArchetype === "parkour";
  const isMaze = subArchetype === "maze_puzzle";
  const isFlight = subArchetype === "flight_sim" || subArchetype === "space_shooter";
  const isTank = subArchetype === "tank_war";
  const rawPromptLower = (state.rawPrompt || "").toLowerCase();
  const safeCategoryLabel = state.kind === "video3d" ? "3D CINEMATIC SCENE" : isGtaCity ? "OPEN-WORLD 3D CITY" : isVoxel ? "VOXEL BLOCK CRAFT 3D" : isHorror ? "HORROR ESCAPE 3D" : isParkour ? "ROOFTOP PARKOUR 3D" : isMaze ? "3D LABYRINTH ESCAPE" : isTank ? "HEAVY TANK WARFARE 3D" : isFlight ? "AERIAL FLIGHT & SPACE 3D" : subArchetype === "zombie_survival" ? /\bdragon|wyvern\b/.test(rawPromptLower) ? "DRAGON SURVIVAL 3D" : /\bdinosaur|trex|t-?rex|dino\b/.test(rawPromptLower) ? "DINO SURVIVAL 3D" : /\bknight|monster|fantasy\b/.test(rawPromptLower) ? "FANTASY SURVIVAL 3D" : "ZOMBIE SURVIVAL 3D" : `${subArchetype.replace(/_/g, " ").toUpperCase()} 3D`;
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
    palette
  });
  const actionLabel = isGtaCity ? "FIRE" : isVoxel ? "PLACE" : isHorror ? "FLARE" : isParkour ? "JUMP" : isTank ? "CANNON" : isFlight ? "LASER" : state.category === "racing" ? "BOOST" : state.category === "shooter" ? "FIRE" : state.category === "fighting" ? "STRIKE" : state.category === "sports" ? subArchetype === "cricket" ? "HIT" : "KICK" : "JUMP";
  const secondaryLabel = isGtaCity ? "CAR" : isVoxel ? "MINE" : isHorror ? "SPRINT" : isFlight ? "BOOST" : "DASH";
  const summaryFeatures = state.upgrades.length ? `Upgrades: ${state.upgrades.join(", ")}` : `${subArchetype.replace(/_/g, " ")} \xB7 ${worldBiome} \xB7 Sculpted PBR 3D`;
  const scoreLabel = isGtaCity ? "$ CASH" : isVoxel ? "BLOCKS" : isHorror ? "SCORE" : isParkour ? "STAGE" : isFlight ? "RINGS" : state.category === "sports" ? subArchetype === "cricket" ? "RUNS" : "GOALS" : state.kind === "video3d" ? "SHOT" : "SCORE";
  const statLabel = isGtaCity ? "WANTED" : isHorror ? "KEYS" : isMaze ? "RUNES" : isVoxel ? "MINED" : isFlight ? "ALT M" : isParkour ? "CHKP" : state.category === "racing" ? "KM/H" : state.category === "sports" ? subArchetype === "cricket" ? "WICKETS" : "GOALS" : state.hasComboMultiplier ? "COMBO" : "WAVE";
  const statInit = isGtaCity ? "\u2606\u2606\u2606\u2606\u2606" : isHorror ? "0/5" : isMaze ? "0/4" : isVoxel || isFlight || isParkour || state.category === "racing" || state.category === "sports" ? "0" : "1x";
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
    }`.replace(/^ {4}/gm, "");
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
<body data-state="title" class="${state.category === "shooter" && !isTank ? "is-shooter" : ""} ${isGtaCity ? "is-gta" : ""} ${isMaze ? "is-maze" : ""} ${isVoxel ? "is-voxel" : ""}">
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
        <span class="metric-kicker">${isGtaCity ? "HEALTH & ARMOR" : "INTEGRITY"}</span>
        <div class="hp-bar-wrap">
          <div class="hp-ghost-fill" id="hud-hp-ghost"></div>
          <div class="hp-bar-fill" id="hud-hp-fill"></div>
        </div>
        <div class="armor-bar-wrap"><div class="armor-bar-fill" id="hud-armor-fill"></div></div>
      </div>
    </div>
    <div class="hud-actions">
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
  ${isVoxel ? `<div class="voxel-palette" id="voxel-palette">
      <button type="button" class="vslot active" data-btype="grass">1 Grass</button>
      <button type="button" class="vslot" data-btype="stone">2 Stone</button>
      <button type="button" class="vslot" data-btype="wood">3 Wood</button>
      <button type="button" class="vslot" data-btype="glow">4 Glow</button>
    </div>` : ""}
  <div id="prompt-toast" class="prompt-toast"></div>
  <div id="banner-flash" class="banner-flash"></div>
  <div class="crosshair" aria-hidden="true"></div>

  <div id="start-screen" class="overlay-screen">
    <div class="title-kicker">${safeCategoryLabel} \xB7 ${worldBiome.toUpperCase()} WORLD</div>
    <h1 class="title-h1">${safeTitle}</h1>
    <p class="title-sub">${state.kind === "video3d" ? "Ultra-realistic 3D showcase with sculpted PBR models, atmospheric lighting, and dynamic camera choreography." : isGtaCity ? "Explore the living 3D open-world city with articulated animations, enter parked cars (F / CAR), evade police sirens, and collect cash stacks." : isVoxel ? "Explore a textured 3D voxel world. Build with PLACE (Space), break blocks with MINE (E), jump ledges (Q/JUMP), and switch block materials." : isHorror ? "Use your 3D flashlight beam to search dark haunted halls for 5 Golden Keys while evading the patrolling Stalker, then escape through the portal." : isParkour ? "Leap across floating skyline platforms and rooftops, hit glowing checkpoints, dodge sweeping hazard beams, and reach the summit crown!" : isMaze ? "Navigate the 3D stone labyrinth using your minimap radar, collect 4 glowing runes, dodge the sentinel, and unlock the portal." : isTank ? "Command an armored 3D battle tank across desert dunes, steer around bunkers, and fire explosive cannon shells at enemy tanks." : isFlight ? "Pilot in full 3D altitude flight! Climb/dive with W/S, steer through glowing sky rings, and fire lasers at aerial drones." : state.category === "sports" ? subArchetype === "cricket" ? "Step up to the pitch, position your batsman, and press Space (HIT) to smash incoming deliveries past fielders!" : "Dribble with WASD / Arrow keys or thumbstick and press Space (KICK) to fire the ball past defenders into the 3D goal." : state.category === "shooter" ? "Move with WASD / Arrows, hold Shift to sprint, aim & press Space (or tap FIRE) to blast patrolling drones and enemies." : "WASD / Arrow keys to steer & move, Space to trigger actions, Shift to sprint, or use the virtual controls on mobile."}</p>
    <button type="button" id="start-btn" class="primary-cta" data-start="true">
      ${state.kind === "video3d" ? "Watch 3D Scene" : "Play Now"}
    </button>
    <div class="controls-hint">${isGtaCity ? "WASD Move/Drive \xB7 Shift Sprint \xB7 F Enter/Exit Car \xB7 Space Fire/Nitro \xB7 Esc Pause" : isVoxel ? "WASD Move \xB7 Space Place \xB7 E Mine \xB7 Q/Jump \xB7 1-4 Block Type \xB7 Esc Pause" : isHorror ? "WASD Move \xB7 Space Flare \xB7 Shift Sprint \xB7 Esc Pause \xB7 R Restart" : `WASD Move \xB7 Shift Sprint \xB7 Space ${actionLabel} \xB7 T Day/Night \xB7 Esc Pause`}</div>
  </div>

  <div id="pause-screen" class="overlay-screen">
    <div class="title-kicker">GAME PAUSED</div>
    <h1 class="title-h1">${safeTitle}</h1>
    <p class="title-sub">WASD / Arrows Move \xB7 Shift Sprint \xB7 Space ${actionLabel} \xB7 ${isGtaCity ? "F Car \xB7 " : ""}T Time Shift \xB7 M Mute \xB7 R Restart</p>
    <div class="pause-actions">
      <button type="button" id="resume-btn" class="primary-cta">Resume</button>
      <button type="button" id="pause-daynight-btn" class="secondary-cta">Shift Day / Night</button>
      <button type="button" id="pause-restart-btn" class="secondary-cta">Restart Run</button>
    </div>
  </div>

  <div id="gameover-screen" class="overlay-screen">
    <div class="title-kicker">${isGtaCity ? "WASTED" : isHorror ? "CAUGHT IN THE DARK" : "RUN COMPLETE"}</div>
    <h1 class="title-h1">${isGtaCity ? "Cash Stashed: $" : "Final Score: "}<span id="final-score">0</span></h1>
    <p class="title-sub">Best run: <span id="best-score">0</span> pts</p>
    <button type="button" id="play-again-btn" class="primary-cta">Play Again</button>
  </div>

  <div class="touch-controls">
    <div id="thumbstick-zone" class="thumbstick"><div id="thumbstick-knob"></div></div>
    <div class="action-pad">
      <button type="button" id="sprint-btn" class="action-button secondary">RUN</button>
      <button type="button" id="aim-btn" class="action-button secondary">${state.category === "shooter" || isGtaCity ? "AIM" : "RLD"}</button>
      ${actionLabel !== "JUMP" ? '<button type="button" id="jump-btn" class="action-button secondary">JUMP</button>' : ""}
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
            toast.textContent = '3D READY \xB7 ' + String(meta.name).slice(0, 24).toUpperCase();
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
        shader.vertexShader = 'uniform float uWaterTime;\\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\\nfloat w1 = sin(position.x * 0.22 + uWaterTime * 2.1) * cos(position.y * 0.19 - uWaterTime * 1.6);\\nfloat w2 = sin((position.x + position.y) * 0.45 - uWaterTime * 2.8) * 0.4;\\ntransformed.z += (w1 + w2) * 0.22;'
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
      });
      [-0.42, 0.42].forEach((ex) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.3, 2.08);
        chassisGroup.add(pipe);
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
          statEl.textContent = '\u2605'.repeat(wantedStars) + '\u2606'.repeat(5 - wantedStars);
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

    function tick() {
      const dt = Math.min(0.05, Math.max(0.008, clock.getDelta()));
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
            toastEl.textContent = 'DRIVING ' + activeCar.name.toUpperCase() + ' \xB7 F / CAR TO EXIT';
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

    syncHud();
    tick();`.replace(/^ {4}/gm, "");
  const rawFiles = [
    { path: "index.html", language: "html", content: indexHtmlContent },
    { path: "styles/main.css", language: "css", content: cssContent },
    {
      path: "src/config.js",
      language: "javascript",
      content: `export const CFG = ${configJson};
`
    },
    { path: "src/pbrTextures.js", language: "javascript", content: buildPbrTextureModuleJs() },
    { path: "src/characterRig.js", language: "javascript", content: buildCharacterRigModuleJs() },
    { path: "src/glbLoader.js", language: "javascript", content: buildGlbLoaderModuleJs() },
    { path: "src/audio.js", language: "javascript", content: buildAudioModuleJs() },
    { path: "src/vfx.js", language: "javascript", content: buildVfxModuleJs() },
    { path: "src/world.js", language: "javascript", content: buildWorldEnvironmentModuleJs() },
    { path: "src/main.js", language: "javascript", content: mainJsContent }
  ];
  return ensureModularProjectFiles(
    assembleModularFilesToHtml(rawFiles),
    rawFiles,
    "threejs",
    state.kind === "video3d" ? "video3d" : "game",
    state.title
  );
}

// src/utils/synthesizeCanvas2dAndApps.ts
function getCanvas2dPalette(state) {
  const biome = state.worldBiome || "city";
  const sub = state.subArchetype || "shooter_2d";
  if (biome === "space" || sub === "space_shooter") {
    return {
      bgTop: "#030712",
      bgBottom: "#1e1b4b",
      floorTop: "#0f172a",
      floorBottom: "#020617",
      isDark: true
    };
  }
  if (state.category === "racing") {
    return {
      bgTop: state.themeMode === "neon_night" || state.themeMode === "cyber" ? "#090d1f" : "#1e3a8a",
      bgBottom: state.themeMode === "neon_night" || state.themeMode === "cyber" ? "#311042" : "#fb923c",
      floorTop: "#1f2937",
      floorBottom: "#111827",
      isDark: true
    };
  }
  if (sub === "snake" || sub === "brick_breaker" || sub === "pong") {
    return {
      bgTop: "#050816",
      bgBottom: "#111c3a",
      floorTop: "#0b1120",
      floorBottom: "#020617",
      isDark: true
    };
  }
  if (biome === "stadium" || state.category === "sports") {
    return {
      bgTop: "#0f172a",
      bgBottom: "#1e3a5f",
      floorTop: "#15803d",
      floorBottom: "#166534",
      isDark: true
    };
  }
  if (state.themeMode === "sunset") {
    return {
      bgTop: "#1e3a8a",
      bgBottom: "#fb923c",
      floorTop: "#3f6212",
      floorBottom: "#365314",
      isDark: false
    };
  }
  if (state.themeMode === "neon_night" || state.themeMode === "cyber" || state.themeMode === "studio_dark") {
    return {
      bgTop: "#060a17",
      bgBottom: "#172554",
      floorTop: "#0f172a",
      floorBottom: "#020617",
      isDark: true
    };
  }
  return {
    bgTop: "#0284c7",
    bgBottom: "#bae6fd",
    floorTop: "#22c55e",
    floorBottom: "#15803d",
    isDark: false
  };
}
function synthesizeCompleteCanvas2dHtml(state) {
  const pal = getCanvas2dPalette(state);
  const safeTitle = state.title.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const subArchetype = state.subArchetype || "shooter_2d";
  const worldBiome = state.worldBiome || "city";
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
    floorBottom: pal.floorBottom
  });
  const actionLabel = subArchetype === "flappy" ? "FLAP" : subArchetype === "snake" ? "BOOST" : subArchetype === "brick_breaker" || subArchetype === "pong" ? "LAUNCH" : state.category === "shooter" ? "FIRE" : state.category === "fighting" ? "STRIKE" : state.category === "racing" ? "NITRO" : "JUMP";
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
      <div><div class="kicker">${subArchetype === "snake" ? "Length" : subArchetype === "brick_breaker" ? "Lives" : "Health"}</div><div class="val" id="hp-el">100</div></div>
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
    <div class="kicker" style="color:${state.accentColor};">${subArchetype.replace(/_/g, " ")} \xB7 2D ENGINE</div>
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
        let sx = -(roadOffset * 0.25) % 140;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        for (let i = 0; sx < canvas.width + 120; i++) {
          const b = skyline[i % skyline.length];
          ctx.fillRect(sx, horizonY - b.h, b.w - 6, b.h);
          sx += b.w;
        }
        const roadGrad = ctx.createLinearGradient(0, horizonY, 0, canvas.height);
        roadGrad.addColorStop(0, CFG.floorTop); roadGrad.addColorStop(1, CFG.floorBottom);
        ctx.fillStyle = roadGrad;
        ctx.fillRect(0, horizonY, canvas.width, canvas.height - horizonY);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(0, horizonY, canvas.width, 8);
        ctx.fillRect(0, canvas.height - 16, canvas.width, 16);
        roadOffset = (roadOffset + (boost > 0 ? 520 : 320) * dt) % 100;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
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
      ctx.save(); ctx.translate(x + w / 2, y + h / 2);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(w * 0.55, 0);
      ctx.lineTo(-w * 0.35, -h * 0.5);
      ctx.lineTo(-w * 0.18, 0);
      ctx.lineTo(-w * 0.35, h * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.ellipse(w * 0.08, 0, w * 0.18, h * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawRaceCar(x, y, w, h, col, accent) {
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(x + w * 0.25, y + 4, w * 0.42, h - 8, 5); ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(x + w - 5, y + 4, 4, 6);
      ctx.fillRect(x + w - 5, y + h - 10, 4, 6);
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
function getWebAppVisualTheme(state) {
  const sub = state.subArchetype || state.category;
  const forceLight = state.themeMode === "studio_light" || state.themeMode === "daylight";
  const forceDark = state.themeMode === "studio_dark" || state.themeMode === "neon_night" || state.themeMode === "cyber";
  if (sub === "weather") {
    if (forceDark || state.weather === "rain") {
      return {
        bodyBg: "linear-gradient(155deg, #0c192c 0%, #1e3a5f 55%, #0f172a 100%)",
        cardBg: "#10233c",
        inputBg: "#0b182b",
        btnBg: "#1b3557",
        border: "#2b4d78",
        text: "#f0f9ff",
        muted: "#93c5fd",
        patternCss: ""
      };
    }
    return {
      bodyBg: "linear-gradient(155deg, #0284c7 0%, #38bdf8 48%, #e0f2fe 100%)",
      cardBg: "#f8fdff",
      inputBg: "#e0f2fe",
      btnBg: "#bae6fd",
      border: "#7dd3fc",
      text: "#0c4a6e",
      muted: "#0369a1",
      patternCss: ""
    };
  }
  if (sub === "beatmaker" || sub === "piano" || sub === "music_player") {
    if (forceLight) {
      return {
        bodyBg: "linear-gradient(145deg, #f3e8ff 0%, #ede9fe 52%, #fae8ff 100%)",
        cardBg: "#ffffff",
        inputBg: "#f5f3ff",
        btnBg: "#ede9fe",
        border: "#ddd6fe",
        text: "#2e1065",
        muted: "#6d28d9",
        patternCss: ""
      };
    }
    return {
      bodyBg: "radial-gradient(circle at 22% 14%, #4c1d95 0%, #170a2e 52%, #060312 100%)",
      cardBg: "#160d2d",
      inputBg: "#0d071d",
      btnBg: "#251547",
      border: "#3b216f",
      text: "#faf5ff",
      muted: "#c4b5fd",
      patternCss: ""
    };
  }
  if (sub === "drawing" || sub === "photo_editor") {
    return {
      bodyBg: forceLight ? "linear-gradient(150deg, #f4f4f5 0%, #e4e4e7 100%)" : "radial-gradient(circle at 50% 0%, #1f2937 0%, #090c12 85%)",
      cardBg: forceLight ? "#ffffff" : "#141923",
      inputBg: forceLight ? "#f4f4f5" : "#0b0e14",
      btnBg: forceLight ? "#e4e4e7" : "#1f2937",
      border: forceLight ? "#d4d4d8" : "#2b3444",
      text: forceLight ? "#18181b" : "#f8fafc",
      muted: forceLight ? "#52525b" : "#94a3b8",
      patternCss: forceLight ? "background-image: radial-gradient(rgba(24,24,27,0.08) 1px, transparent 1px); background-size: 20px 20px;" : "background-image: radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px); background-size: 20px 20px;"
    };
  }
  if (sub === "fitness") {
    return {
      bodyBg: forceLight ? "linear-gradient(150deg, #dcfce7 0%, #ecfdf5 55%, #f8fafc 100%)" : "linear-gradient(145deg, #052e16 0%, #0b241f 55%, #07110e 100%)",
      cardBg: forceLight ? "#ffffff" : "#0f2620",
      inputBg: forceLight ? "#ecfdf5" : "#071713",
      btnBg: forceLight ? "#d1fae5" : "#163b32",
      border: forceLight ? "#86efac" : "#1e4d41",
      text: forceLight ? "#052e16" : "#ecfdf5",
      muted: forceLight ? "#15803d" : "#6ee7b7",
      patternCss: ""
    };
  }
  if (sub === "notes") {
    if (forceDark) {
      return {
        bodyBg: "linear-gradient(160deg, #1c1917 0%, #292524 100%)",
        cardBg: "#231f1d",
        inputBg: "#171412",
        btnBg: "#36302d",
        border: "#44403c",
        text: "#fef3c7",
        muted: "#d6d3d1",
        patternCss: ""
      };
    }
    return {
      bodyBg: "linear-gradient(180deg, #fef3c7 0%, #fffbeb 48%, #f5f5f4 100%)",
      cardBg: "#fffdf7",
      inputBg: "#fef9e7",
      btnBg: "#fde68a",
      border: "#e5d5b5",
      text: "#292524",
      muted: "#78716c",
      patternCss: ""
    };
  }
  if (sub === "timer" || sub === "clock_app") {
    return {
      bodyBg: forceLight ? "linear-gradient(155deg, #ccfbf1 0%, #ecfeff 60%, #f8fafc 100%)" : "radial-gradient(circle at 50% 10%, #134e4a 0%, #071f22 60%, #041014 100%)",
      cardBg: forceLight ? "#ffffff" : "#0b272b",
      inputBg: forceLight ? "#f0fdfa" : "#06181b",
      btnBg: forceLight ? "#ccfbf1" : "#113a40",
      border: forceLight ? "#99f6e4" : "#155e63",
      text: forceLight ? "#134e4a" : "#ecfeff",
      muted: forceLight ? "#0f766e" : "#5eead4",
      patternCss: ""
    };
  }
  if (sub === "quiz" || sub === "typing_test") {
    return {
      bodyBg: forceLight ? "linear-gradient(140deg, #e0e7ff 0%, #eef2ff 55%, #f8fafc 100%)" : "linear-gradient(135deg, #1e1b4b 0%, #1e3a8a 52%, #0f172a 100%)",
      cardBg: forceLight ? "#ffffff" : "#121a3a",
      inputBg: forceLight ? "#eef2ff" : "#0b1026",
      btnBg: forceLight ? "#e0e7ff" : "#1e2b5c",
      border: forceLight ? "#c7d2fe" : "#31448a",
      text: forceLight ? "#1e1b4b" : "#f8fafc",
      muted: forceLight ? "#4338ca" : "#a5b4fc",
      patternCss: ""
    };
  }
  if (sub === "tic_tac_toe" || sub === "memory_match") {
    return {
      bodyBg: forceLight ? "linear-gradient(145deg, #fae8ff 0%, #e0f2fe 100%)" : "radial-gradient(circle at 50% 20%, #311042 0%, #0f172a 58%, #020617 100%)",
      cardBg: forceLight ? "#ffffff" : "#13162b",
      inputBg: forceLight ? "#f3e8ff" : "#0b0d1b",
      btnBg: forceLight ? "#e9d5ff" : "#1f2345",
      border: forceLight ? "#d8b4fe" : "#3730a3",
      text: forceLight ? "#3b0764" : "#f8fafc",
      muted: forceLight ? "#7e22ce" : "#c084fc",
      patternCss: ""
    };
  }
  if (sub === "calculator" || sub === "bmi_calc" || sub === "converter") {
    return {
      bodyBg: forceDark ? "linear-gradient(160deg, #090d16 0%, #172554 100%)" : "linear-gradient(155deg, #dbeafe 0%, #eff6ff 55%, #f1f5f9 100%)",
      cardBg: forceDark ? "#111827" : "#ffffff",
      inputBg: forceDark ? "#0b101d" : "#f1f5f9",
      btnBg: forceDark ? "#1e293b" : "#e2e8f0",
      border: forceDark ? "#273549" : "#cbd5e1",
      text: forceDark ? "#f8fafc" : "#0f172a",
      muted: forceDark ? "#94a3b8" : "#475569",
      patternCss: forceDark ? "background-image: linear-gradient(rgba(56,189,248,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.05) 1px, transparent 1px); background-size: 26px 26px;" : "background-image: linear-gradient(rgba(37,99,235,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.06) 1px, transparent 1px); background-size: 26px 26px;"
    };
  }
  if (sub === "color_studio" || sub === "password_gen") {
    return {
      bodyBg: forceLight ? "linear-gradient(135deg, #fdf4ff 0%, #f0f9ff 100%)" : "linear-gradient(135deg, #0f172a 0%, #24123b 52%, #090d16 100%)",
      cardBg: forceLight ? "#ffffff" : "#151226",
      inputBg: forceLight ? "#f8fafc" : "#0c0a17",
      btnBg: forceLight ? "#f1f5f9" : "#241e40",
      border: forceLight ? "#e2e8f0" : "#3a3063",
      text: forceLight ? "#0f172a" : "#f8fafc",
      muted: forceLight ? "#64748b" : "#a78bfa",
      patternCss: ""
    };
  }
  if (sub === "portfolio_site") {
    const rawP = state.rawPrompt || "";
    const isFood = /\b(restaurant|cafe|coffee|bakery|food|pizza|kitchen|menu|bistro|dining)\b/i.test(rawP);
    const isLuxe = /\b(luxury|watch|jewelry|fragrance|couture|boutique|fashion|sneaker|supercar)\b/i.test(rawP);
    const isArchitect = /\b(architect|brutalist|editorial|gallery|real estate|minimal|design|agency)\b/i.test(rawP);
    const isBotanical = /\b(botanical|spa|wellness|organic|yoga|tea|skincare|plant|floral)\b/i.test(rawP);
    if (isFood) {
      return forceDark ? { bodyBg: "#16110e", cardBg: "#221915", inputBg: "#1a1310", btnBg: "#32241d", border: "#473329", text: "#faf3e6", muted: "#d6bfa9", patternCss: "" } : { bodyBg: "#faf6ef", cardBg: "#fffdf9", inputBg: "#f4ede2", btnBg: "#efe5d6", border: "#e2d5c1", text: "#241a13", muted: "#785f4b", patternCss: "" };
    }
    if (isLuxe) {
      return forceLight ? { bodyBg: "#f6f3ed", cardBg: "#ffffff", inputBg: "#efebe2", btnBg: "#e5dfd3", border: "#d6ccb8", text: "#161412", muted: "#6b6254", patternCss: "" } : { bodyBg: "#09090b", cardBg: "#121216", inputBg: "#18181d", btnBg: "#1f1f27", border: "#322b1b", text: "#faf8f2", muted: "#c2a764", patternCss: "" };
    }
    if (isArchitect) {
      return forceDark ? { bodyBg: "#111111", cardBg: "#181818", inputBg: "#141414", btnBg: "#242424", border: "#333333", text: "#f4f2ec", muted: "#a3a3a3", patternCss: "" } : { bodyBg: "#f4f1ea", cardBg: "#fcfaf5", inputBg: "#ebe6dc", btnBg: "#e5dfd3", border: "#18181b", text: "#141414", muted: "#52525b", patternCss: "" };
    }
    if (isBotanical) {
      return forceDark ? { bodyBg: "#0b1712", cardBg: "#11221b", inputBg: "#0d1a14", btnBg: "#173025", border: "#244738", text: "#edf5ee", muted: "#9cc7a9", patternCss: "" } : { bodyBg: "#f1f6f0", cardBg: "#ffffff", inputBg: "#e6efe5", btnBg: "#d8e7d6", border: "#c4d9c2", text: "#14291d", muted: "#466a54", patternCss: "" };
    }
    return {
      bodyBg: forceLight ? "linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #f1f5f9 100%)" : `radial-gradient(circle at 18% 12%, ${state.primaryColor}28 0%, #090d1a 55%, #04070e 100%)`,
      cardBg: forceLight ? "#ffffff" : "#101627",
      inputBg: forceLight ? "#f1f5f9" : "#0a0f1c",
      btnBg: forceLight ? "#e2e8f0" : "#1b243d",
      border: forceLight ? "#cbd5e1" : "#263455",
      text: forceLight ? "#0f172a" : "#f8fafc",
      muted: forceLight ? "#475569" : "#94a3b8",
      patternCss: ""
    };
  }
  if (sub === "dashboard") {
    return {
      bodyBg: forceDark ? "linear-gradient(160deg, #090d16 0%, #111827 100%)" : "linear-gradient(160deg, #eff6ff 0%, #f8fafc 55%, #f1f5f9 100%)",
      cardBg: forceDark ? "#111827" : "#ffffff",
      inputBg: forceDark ? "#090d16" : "#f8fafc",
      btnBg: forceDark ? "#1e293b" : "#f1f5f9",
      border: forceDark ? "#1f2937" : "#dbeafe",
      text: forceDark ? "#f8fafc" : "#0f172a",
      muted: forceDark ? "#94a3b8" : "#475569",
      patternCss: ""
    };
  }
  return {
    bodyBg: forceDark ? "linear-gradient(155deg, #0b1120 0%, #131c31 100%)" : "linear-gradient(150deg, #ecfeff 0%, #f0fdf4 52%, #f8fafc 100%)",
    cardBg: forceDark ? "#111827" : "#ffffff",
    inputBg: forceDark ? "#090d16" : "#f8fafc",
    btnBg: forceDark ? "#1e293b" : "#f1f5f9",
    border: forceDark ? "#1f2937" : "#d1fae5",
    text: forceDark ? "#f8fafc" : "#0f172a",
    muted: forceDark ? "#94a3b8" : "#475569",
    patternCss: ""
  };
}
function synthesizeCompleteWebAppHtml(state) {
  const safeTitle = state.title.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sub = state.subArchetype || state.category;
  const theme = getWebAppVisualTheme(state);
  const defaultMode = /^#(fff|f[0-9a-f]|e[0-9a-f]|d[0-9a-f])/i.test(theme.cardBg) ? "light" : "dark";
  const darkVars = defaultMode === "dark" ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted } : { bodyBg: "radial-gradient(circle at 20% 0%, #172554 0%, #0b1120 55%, #060913 100%)", card: "#111827", input: "#0b1220", btn: "#1e293b", border: "#273549", text: "#f8fafc", muted: "#94a3b8" };
  const lightVars = defaultMode === "light" ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted } : { bodyBg: "linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #e2e8f0 100%)", card: "#ffffff", input: "#f1f5f9", btn: "#e2e8f0", border: "#cbd5e1", text: "#0f172a", muted: "#475569" };
  const bg = "var(--nx-input)";
  const card = "var(--nx-card)";
  const border = "var(--nx-border)";
  const text = "var(--nx-text)";
  const muted = "var(--nx-muted)";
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
  if (sub === "tic_tac_toe") {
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
  if (sub === "memory_match") {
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
    const icons = ['\u{1F680}','\u26A1','\u{1F3AE}','\u{1F48E}','\u{1F525}','\u{1F31F}','\u{1F3B5}','\u{1F98A}'];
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
  if (sub === "bmi_calc") {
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
          document.getElementById('res').innerHTML = '<div class="sub">Per Person</div><div style="font-size:2rem;font-weight:800;color:${state.primaryColor};">' + ((b + t) / ppl).toFixed(2) + '</div><div class="sub">Tip: ' + t.toFixed(2) + ' \xB7 Total: ' + (b + t).toFixed(2) + '</div>';
        };
        ['bill','tip','ppl'].forEach(id => document.getElementById(id).addEventListener('input', calc)); calc();
      }
    }
    tabEl.addEventListener('change', render); render();
  </script>
</body>
</html>`;
  }
  if (sub === "music_player") {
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
      <div id="mp-meta" class="sub">110 BPM \xB7 Electronic Ambient</div>
      <canvas id="mp-vis" width="560" height="120" style="width:100%;height:110px;margin-top:10px;border-radius:10px;"></canvas>
    </div>
    <div id="mp-list" style="display:flex;flex-direction:column;gap:8px;"></div>
  </div>
  <script>
    const tracks = [
      { title: 'Midnight Synthwave', genre: 'Electronic \xB7 110 BPM', notes: [220, 261.6, 329.6, 392, 329.6, 261.6], ms: 260, wave: 'sawtooth' },
      { title: 'Cyber Horizon Drift', genre: 'Ambient Bass \xB7 124 BPM', notes: [146.8, 220, 293.6, 349.2, 293.6, 220], ms: 210, wave: 'triangle' },
      { title: 'Emerald Lo-Fi Rain', genre: 'Chill Lo-Fi \xB7 88 BPM', notes: [261.6, 329.6, 392, 493.8, 392, 329.6], ms: 340, wave: 'sine' },
      { title: 'Arcade Starlight', genre: 'Chiptune \xB7 138 BPM', notes: [329.6, 392, 523.2, 659.2, 523.2, 392], ms: 175, wave: 'square' }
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
  if (sub === "clock_app") {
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
  if (sub === "typing_test") {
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
  if (sub === "color_studio") {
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
  if (sub === "portfolio_site") {
    const rawP = state.rawPrompt || "";
    const isFood = /\b(restaurant|cafe|coffee|bakery|food|pizza|kitchen|menu|bistro|dining)\b/i.test(rawP);
    const isCarSite = !isFood && /\b(car|supercar|hypercar|automotive|vehicle|garage|motor|lamborghini|ferrari|porsche|bmw|showroom)\b/i.test(rawP);
    const isLuxe = !isFood && /\b(luxury|watch|jewelry|fragrance|couture|boutique|fashion|sneaker|supercar)\b/i.test(rawP);
    const isArchitect = !isFood && !isLuxe && /\b(architect|brutalist|editorial|gallery|real estate|minimal|design|agency)\b/i.test(rawP);
    const isBotanical = !isFood && !isLuxe && !isArchitect && /\b(botanical|spa|wellness|organic|yoga|tea|skincare|plant|floral)\b/i.test(rawP);
    const isShop = isLuxe || /\b(e-?commerce|store|shop|product|gear)\b/i.test(rawP);
    const siteVariant = isFood ? "editorial_culinary" : isLuxe ? "obsidian_luxe" : isArchitect ? "swiss_brutalist" : isBotanical ? "botanical_organic" : "cyber_bento";
    const displayFont = isFood || isBotanical ? `'Fraunces', Georgia, serif` : isLuxe ? `'Cormorant Garamond', Georgia, serif` : isArchitect ? `'Syne', sans-serif` : `'Outfit', 'Plus Jakarta Sans', sans-serif`;
    const cardRadius = isArchitect ? "4px" : isBotanical ? "22px" : isLuxe ? "8px" : "16px";
    const domainTag = isFood ? "WOOD-FIRED KITCHEN & ROASTERY" : isCarSite ? "EXOTIC AUTOMOTIVE GALLERY & ATELIER" : isLuxe ? "ATELIER HOROLOGY & OBJECTS" : isArchitect ? "SPATIAL ARCHITECTURE / MONOGRAPH" : isBotanical ? "BOTANICAL APOTHECARY & SANCTUARY" : "DIGITAL PRODUCT ARCHITECTURE";
    const heroHeadline = isFood ? `${safeTitle} \u2014 Seasonal Fire & Craft` : isCarSite ? `${safeTitle} \xB7 Sculpted Aerodynamics` : isLuxe ? `${safeTitle} \xB7 Precision in Form` : isArchitect ? `${safeTitle}: Built Structures` : isBotanical ? `${safeTitle} \u2014 Pure Botanical Ritual` : safeTitle;
    const heroBody = isFood ? "Seasonal wood-fired plates, fermented sourdough crusts, and single-origin espresso prepared daily in an intimate open dining room." : isCarSite ? "Carbon-monocoque hypercars, active aero chassis packages, and numbered coachbuilt commissions presented in an interactive 3D showroom." : isLuxe ? "Brushed Grade-5 titanium, domed sapphire crystal, and hand-finished mechanisms crafted in numbered small runs." : isArchitect ? "Monolithic concrete, timber daylight atriums, and modular adaptive reuse studios designed with Swiss structural discipline." : isBotanical ? "Cold-pressed botanical distillations, mineral clay treatments, and serene breathwork suites framed by living greenery." : "High-contrast modular systems, spatial frontend interfaces, and resilient full-stack engineering crafted for velocity.";
    const itemsJson = JSON.stringify(
      isFood ? [
        { id: 1, name: "Charred Saffron Focaccia", tag: "Starters", price: 14, desc: "Wood-fired rosemary dough, whipped ricotta, preserved lemon oil." },
        { id: 2, name: "Black Truffle Margherita", tag: "Mains", price: 24, desc: "72-hour fermented crust, buffalo mozzarella, roasted forest fungi." },
        { id: 3, name: "Cardamom Citrus Cold Brew", tag: "Drinks", price: 7, desc: "Single-origin Ethiopian roast steeped 18 hours over blood orange ice." },
        { id: 4, name: "Burnt Basque Tart", tag: "Dessert", price: 12, desc: "Caramelized vanilla bean custard with flaky sea-salt honeycomb." }
      ] : isCarSite ? [
        { id: 1, name: "V12 Stradale Monocoque", tag: "Hypercar", price: 485e3, desc: "Naturally aspirated V12 powerplant, forged carbon aero splitter, and ceramic brakes." },
        { id: 2, name: "Apex GT3 Track Spec", tag: "Track", price: 325e3, desc: "Lightweight titanium exhaust, telemetry cockpit, and center-lock magnesium wheels." },
        { id: 3, name: "Corsa Spider Open-Top", tag: "Grand Tourer", price: 298e3, desc: "Hand-stitched Alcantara cabin with active rear steering and carbon diffuser." },
        { id: 4, name: "Atelier Carbon Trim Kit", tag: "Bespoke", price: 18500, desc: "Factory-calibrated dry carbon wing, forged calipers, and numbered plaque." }
      ] : isLuxe ? [
        { id: 1, name: "Chrono Titanium 40mm", tag: "Timepieces", price: 1290, desc: "Grade-5 brushed titanium case with sapphire exhibition caseback." },
        { id: 2, name: "Noir Onyx Signet", tag: "Jewelry", price: 340, desc: "Hand-beveled 925 sterling silver set with matte cut onyx." },
        { id: 3, name: "Monolith Leather Weekender", tag: "Carry", price: 680, desc: "Full-grain Italian vegetable-tanned leather with brass hardware." },
        { id: 4, name: "Ambre Fum\xE9e Extrait 50ml", tag: "Scent", price: 215, desc: "Small-batch aged resin, smoked cedarwood, and dry Sicilian bergamot." }
      ] : isArchitect ? [
        { id: 1, name: "01 \xB7 Zurich Pavilion Grid", tag: "Civic", price: 2026, desc: "Exposed board-formed concrete cantilever overlooking terraced lawns." },
        { id: 2, name: "02 \xB7 Basalt Loft Adaptive", tag: "Housing", price: 2026, desc: "Double-height acoustic timber core inserted into a 1920s foundry." },
        { id: 3, name: "03 \xB7 Daylight Modular Wing", tag: "Cultural", price: 2026, desc: "Clerestory sawtooth roof lighting calibrated for sculpture galleries." },
        { id: 4, name: "04 \xB7 Alpine Thermal Bath", tag: "Hospitality", price: 2026, desc: "Quarried quartzite pools framing mist-covered pine ridges." }
      ] : isBotanical ? [
        { id: 1, name: "Hinoki Cedar Elixir", tag: "Apothecary", price: 48, desc: "Steam-distilled cypress essence infused with wild camellia seed oil." },
        { id: 2, name: "Thermal Stone Ritual (90m)", tag: "Treatments", price: 145, desc: "Warm river basalt therapy paired with cold-pressed vetiver balm." },
        { id: 3, name: "Matcha Ceremonial Tin", tag: "Botanicals", price: 36, desc: "First-harvest Uji shade-grown leaves stone-milled to micro-fine velvet." },
        { id: 4, name: "Linen & Sage Reed Diffuser", tag: "Sanctuary", price: 54, desc: "Slow-release ceramic vessel blending white sage and crushed fig leaf." }
      ] : isShop ? [
        { id: 1, name: "Aero Studio Acoustics", tag: "Audio", price: 189, desc: "Planar magnetic wireless headphones with 42-hour battery & spatial DAC." },
        { id: 2, name: "Chrono Titanium 40mm", tag: "Wearables", price: 249, desc: "Grade-5 brushed titanium case with sapphire crystal and luminous dial." },
        { id: 3, name: "Ballistic Transit Pack", tag: "Carry", price: 125, desc: "Weatherproof 22L cordura pack with suspended 16-inch sleeve." },
        { id: 4, name: "Anodized Desk Dock", tag: "Workspace", price: 79, desc: "CNC aluminum magnetic charging stand with woven USB-C." }
      ] : [
        { id: 1, name: "Spatial Commerce Engine", tag: "WebGL", price: 2026, desc: "Real-time 3D configurator delivering sub-second interactive conversion." },
        { id: 2, name: "Modular Design Tokens", tag: "Systems", price: 2026, desc: "Multi-brand accessible token architecture with live contrast telemetry." },
        { id: 3, name: "Editorial Motion Core", tag: "Frontend", price: 2026, desc: "Fluid layout choreography engineered for responsive mobile fidelity." },
        { id: 4, name: "Edge Telemetry Suite", tag: "Product", price: 2026, desc: "Live streaming instrumentation built for distributed engineering teams." }
      ]
    );
    const heroSvgArtwork = isFood ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Culinary artisan composition">
          <rect width="420" height="240" fill="#2b1810"/>
          <circle cx="210" cy="120" r="96" fill="#3f2317"/>
          <circle cx="210" cy="120" r="76" fill="#faf6ef" stroke="#c2410c" stroke-width="4"/>
          <circle cx="210" cy="120" r="56" fill="#f59e0b" opacity="0.22"/>
          <circle cx="192" cy="108" r="18" fill="#c2410c"/>
          <circle cx="228" cy="126" r="14" fill="#15803d"/>
          <circle cx="204" cy="140" r="11" fill="#eab308"/>
          <path d="M96 64 C96 112, 96 144, 96 184" stroke="#d6bfa9" stroke-width="4" stroke-linecap="round"/>
          <path d="M324 64 L324 184" stroke="#d6bfa9" stroke-width="4" stroke-linecap="round"/>
        </svg>` : isLuxe ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Precision timepiece geometry">
            <rect width="420" height="240" fill="#09090b"/>
            <rect x="176" y="10" width="68" height="220" rx="10" fill="#18181f" stroke="#d4af37" stroke-opacity="0.4"/>
            <circle cx="210" cy="120" r="76" fill="#121216" stroke="#d4af37" stroke-width="3.5"/>
            <circle cx="210" cy="120" r="64" fill="none" stroke="#d4af37" stroke-opacity="0.35" stroke-dasharray="3 7" stroke-width="2"/>
            <line x1="210" y1="120" x2="210" y2="74" stroke="#faf8f2" stroke-width="3.2" stroke-linecap="round"/>
            <line x1="210" y1="120" x2="248" y2="132" stroke="#d4af37" stroke-width="2.4" stroke-linecap="round"/>
            <circle cx="210" cy="120" r="5" fill="#d4af37"/>
          </svg>` : isArchitect ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Architectural elevation diagram">
              <rect width="420" height="240" fill="#141414"/>
              <path d="M40 190 H380 M60 60 H240 V190 H60 Z M200 95 H355 V190 H200 Z" stroke="#f4f1ea" stroke-width="2" fill="none"/>
              <rect x="85" y="88" width="90" height="72" fill="#e11d48" fill-opacity="0.88"/>
              <line x1="40" y1="38" x2="380" y2="38" stroke="#52525b" stroke-dasharray="4 4"/>
              <circle cx="322" cy="64" r="14" stroke="#e11d48" stroke-width="2" fill="none"/>
            </svg>` : isBotanical ? `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Botanical leaf emblem">
                <rect width="420" height="240" fill="#11221b"/>
                <circle cx="210" cy="120" r="82" fill="#173025" stroke="#84cc16" stroke-opacity="0.45" stroke-width="2"/>
                <path d="M210 185 C155 150, 148 86, 210 48 C272 86, 265 150, 210 185 Z" fill="#15803d" opacity="0.86"/>
                <path d="M210 56 V185 M210 112 L180 90 M210 138 L242 114" stroke="#edf5ee" stroke-width="2.5" stroke-linecap="round"/>
              </svg>` : `<svg viewBox="0 0 420 240" width="100%" style="display:block;border-radius:${cardRadius};" role="img" aria-label="Featured showcase artwork">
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
    const isShowcase3d = !isFood && (isLuxe || isArchitect || isShop || /\b(3d|sketchfab|model|car|supercar|automotive|watch|product|showcase|studio|shoe|sneaker|helmet|furniture|camera|drone|bike|motorcycle|hardware|gadget|sculpture|interior)\b/i.test(rawP));
    const showcaseImportMap = isShowcase3d ? `<script type="importmap">
  {
    "imports": {
      "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
      "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
    }
  }
  </script>` : "";
    const siteHead = showcaseImportMap ? baseHead.replace(/<\/head>/i, `  ${showcaseImportMap}
</head>`) : baseHead;
    const heroVisualPanel = isShowcase3d ? `<div id="nx-hero-stage" style="display:flex;flex-direction:column;gap:10px;">
          <div style="position:relative;width:100%;height:clamp(250px,36vw,340px);overflow:hidden;border-radius:${cardRadius};background:radial-gradient(circle at 50% 35%, ${state.primaryColor}22 0%, #090d1a 75%);border:1px solid ${border};">
            <canvas id="nx-showcase-canvas" class="nx-inline-3d" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span id="nx-3d-credit" class="sub" style="font-size:12px;">Interactive 3D Stage \xB7 Drag to orbit</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="nx-3d-spin" class="btn" style="padding:6px 12px;font-size:12px;">Auto-Spin: On</button>
              <button type="button" id="nx-3d-env" class="btn" style="padding:6px 12px;font-size:12px;">Studio Light</button>
            </div>
          </div>
        </div>` : heroSvgArtwork;
    const showcaseThreeModule = isShowcase3d ? `<script type="module">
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

        if (${isCarSite ? "true" : "false"}) {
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
        } else if (${isLuxe ? "true" : "false"}) {
          const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.085, 20, 48), new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.92, roughness: 0.16 }));
          bezel.position.y = 1.05; bezel.castShadow = true;
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.14, 36), darkMetalMat);
          dial.rotation.x = Math.PI / 2; dial.position.y = 1.05;
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.05, 0.12), darkMetalMat);
          strap.position.y = 1.05; strap.castShadow = true;
          fallbackGroup.add(strap, dial, bezel);
        } else if (${isArchitect ? "true" : "false"}) {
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
              if (${isCarSite ? "true" : "false"} && rawSize.x > rawSize.z * 1.18) {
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
                ? '3D Model \xB7 ' + meta.name + ' by ' + meta.author
                : '3D Model \xB7 ' + meta.name;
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
  </script>` : "";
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
      background: ${isArchitect ? "transparent" : `radial-gradient(circle at 82% 20%, ${state.primaryColor}22 0%, transparent 56%)`};
    }
    .site-hero {
      max-width: 1200px; margin: 0 auto;
      display: grid; grid-template-columns: ${isLuxe || isArchitect || isShowcase3d ? "minmax(0, 1.15fr) minmax(0, 0.95fr)" : "repeat(auto-fit, minmax(min(280px, 100%), 1fr))"};
      gap: clamp(20px, 4vw, 44px); align-items: center; padding: clamp(28px, 5vw, 62px) clamp(16px, 4vw, 48px);
    }
    .site-main { max-width: 1200px; margin: 0 auto; padding: clamp(24px, 4vw, 48px) clamp(16px, 4vw, 48px); min-width: 0; }
    .site-grid {
      display: grid;
      grid-template-columns: ${isArchitect ? "repeat(auto-fit, minmax(min(250px, 100%), 1fr))" : "repeat(auto-fit, minmax(min(240px, 100%), 1fr))"};
      gap: ${isArchitect ? "0px" : "18px"};
      margin-bottom: 32px;
      ${isArchitect ? `border-top: 1px solid ${border}; border-left: 1px solid ${border};` : ""}
    }
    .site-card {
      padding: 20px; background: ${card};
      border: 1px solid ${border};
      ${isArchitect ? "border-top: none; border-left: none; border-radius: 0 !important;" : `border-radius: ${cardRadius};`}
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
        <rect width="32" height="32" rx="${isArchitect ? "3" : "9"}" fill="${state.primaryColor}"/>
        <path d="M9 21L16 9L23 21H9Z" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="16" cy="17" r="2.2" fill="${state.accentColor}"/>
      </svg>
      <span>${safeTitle}</span>
    </div>
    <nav class="site-nav" aria-label="Primary navigation">
      <a href="#catalog">${isFood ? "Tasting Menu" : isShop ? "Collection" : isArchitect ? "Monographs" : isBotanical ? "Rituals" : "Selected Work"}</a>
      <a href="#catalog">Curated Index</a>
      <a href="#inquiry">${isFood ? "Reservations" : isShop ? "Private Client" : isBotanical ? "Book Suite" : "Inquire"}</a>
    </nav>
    <div class="site-actions">
      <button type="button" id="theme-toggle-desktop" class="btn" aria-label="Toggle Light or Dark Theme" title="Toggle Theme">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      </button>
      <button type="button" id="bag-toggle" class="btn primary">${isShop || isFood || isBotanical ? "Order Bag (0)" : "Saved Briefs (0)"}</button>
      <button type="button" id="nav-toggle" class="btn mobile-menu-btn" aria-label="Open Menu" aria-expanded="false">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
    </div>
  </header>

  <div id="mobile-drawer" class="mobile-drawer" hidden>
    <a href="#catalog" class="drawer-link">${isFood ? "Browse Menu" : isShop ? "Explore Collection" : "Selected Index"}</a>
    <a href="#inquiry" class="drawer-link">${isFood ? "Reserve Table" : isShop ? "Concierge" : "Start Conversation"}</a>
    <button type="button" id="theme-toggle-mobile" class="btn">Switch Light / Dark Theme</button>
  </div>

  <div class="site-hero-band">
    <section class="site-hero">
      <div>
        <div class="mono" style="font-size:0.75rem;font-weight:700;letter-spacing:.12em;color:${state.accentColor};">${domainTag}</div>
        <h1 style="font-size:clamp(2rem,4.8vw,3.35rem);line-height:1.06;margin:12px 0 16px;">${heroHeadline}</h1>
        <p class="sub" style="font-size:1rem;line-height:1.65;margin:0 0 24px;max-width:540px;">${heroBody}</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <a href="#catalog" class="btn primary" style="text-decoration:none;padding:11px 22px;">${isFood ? "View Menu" : isShop ? "Shop Collection" : isBotanical ? "Explore Rituals" : "View Index"}</a>
          <a href="#inquiry" class="btn" style="text-decoration:none;padding:11px 22px;">${isFood ? "Book a Table" : "Request Consultation"}</a>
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
      <input id="site-search" type="search" placeholder="Search ${isFood ? "dishes" : isShop ? "pieces" : "entries"}..." style="min-width:0;flex:1 1 200px;max-width:300px;padding:9px 14px;font-size:13px;" />
    </div>
    <div id="site-grid" class="site-grid"></div>

    <div id="bag-panel" style="display:none;margin-bottom:28px;padding:18px;border-radius:${cardRadius};background:${card};border:1px solid ${state.primaryColor};">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <strong>${isShop || isFood || isBotanical ? "Your Active Order" : "Saved Briefs"}</strong>
        <button type="button" id="bag-clear" class="btn">Clear All</button>
      </div>
      <div id="bag-items" style="display:grid;gap:8px;"></div>
      <div id="bag-total" class="mono" style="margin-top:12px;font-weight:700;text-align:right;color:${state.accentColor};"></div>
    </div>

    <form id="inquiry" style="padding:24px;background:${card};border:1px solid ${border};display:grid;gap:14px;">
      <div>
        <strong style="font-size:1.15rem;font-family:${displayFont};">${isFood ? "Reserve a Table" : isShop ? "Private Concierge & Orders" : "Commission or Studio Inquiry"}</strong>
        <div class="sub" style="margin-top:4px;">Instant confirmation stored locally in your browser session.</div>
      </div>
      <div class="site-form-grid">
        <input id="cf-name" type="text" placeholder="Full name" required />
        <input id="cf-email" type="email" placeholder="you@example.com" required />
        <input id="cf-note" type="text" placeholder="${isFood ? "Guests & preferred seating time" : "Brief scope or piece reference"}" />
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
    const isCommerce = ${isShop || isFood || isBotanical ? "true" : "false"};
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
        : bag.map(b => '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid ${border};"><span><strong>' + b.name + '</strong> <span class="sub">\xD7 ' + b.qty + '</span></span><div style="display:flex;gap:6px;align-items:center;"><button type="button" class="btn qbtn" data-id="' + b.id + '" data-d="-1">-</button><button type="button" class="btn qbtn" data-id="' + b.id + '" data-d="1">+</button></div></div>').join('');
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
      document.getElementById('cf-msg').textContent = 'Confirmed for ' + name + ' \u2014 reference #' + ref;
      window.__nxToast('Request #' + ref + ' confirmed');
      e.target.reset();
    });
    renderCatalog(); syncBagUI();
  </script>
</body>
</html>`;
  }
  if (state.category === "calculator") {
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
  if (sub === "piano") {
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
  if (state.category === "beatmaker") {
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
  if (state.category === "drawing" || state.category === "photo_editor") {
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
  if (state.category === "timer") {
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
  if (state.category === "quiz") {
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
  if (state.category === "notes") {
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
  if (state.category === "converter") {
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
        <span style="font-weight:800;">\u2192</span>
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
  if (state.category === "password_gen") {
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
  if (sub === "fitness") {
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
      document.getElementById('fit-sum').textContent = tot + ' kcal \xB7 ' + totM + ' min';
      const el = document.getElementById('fit-list');
      el.innerHTML = logs.map(l => '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:10px;background:${bg};border:1px solid ${border};"><div><strong>' + l.ex + '</strong><div class="sub">' + l.mins + ' mins \xB7 ' + l.kcal + ' kcal</div></div><button type="button" class="btn del" data-id="' + l.id + '">Remove</button></div>').join('');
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
  if (sub === "weather") {
    return `${baseHead}
<body>
  <div class="shell" style="max-width:680px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">City Forecast & Temperature Switcher</div></div>
      <div style="display:flex;gap:8px;">
        <input id="city-in" type="text" placeholder="Enter city..." value="Tokyo" style="width:150px;" />
        <button type="button" id="unit-btn" class="btn">\xB0C / \xB0F</button>
      </div>
    </div>
    <div id="w-main" style="padding:20px;border-radius:14px;background:${bg};border:1px solid ${border};display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"></div>
    <div id="w-days" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;"></div>
  </div>
  <script>
    let useF = false;
    function fmt(c) { return useF ? Math.round(c * 9 / 5 + 32) + '\xB0F' : Math.round(c) + '\xB0C'; }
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
  if (state.category === "dashboard") {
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
  const topicWord = (state.promptKeywords?.[0] || "item").replace(/[^a-z0-9]/gi, "");
  const capWord = topicWord.charAt(0).toUpperCase() + topicWord.slice(1);
  const storeKey = `nx_app_${topicWord.toLowerCase() || "items"}`;
  const defaultSeed = JSON.stringify([
    { id: 1, text: `${capWord} entry #1`, status: "Active", done: false },
    { id: 2, text: `${capWord} review item`, status: "Planned", done: false }
  ]);
  return `${baseHead}
<body>
  <div class="shell" style="max-width:720px;">
    <div class="hdr">
      <div><h1>${safeTitle}</h1><div class="sub">Interactive ${capWord} Manager \xB7 Auto-Saved Workspace</div></div>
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
        span.textContent = it.text + ' \xB7 ' + (it.status || 'Active');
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
function resolveFullStackDomain(prompt) {
  const lower = (prompt || "").toLowerCase();
  if (/\b(book(?:ing)?|reserv(?:e|ation)|hotel|table|appointment|salon|clinic|doctor)\b/.test(lower)) {
    return {
      tableName: "bookings",
      endpoint: "bookings",
      entityLabel: "Booking",
      pluralLabel: "Bookings",
      primaryFieldLabel: "Guest & Service",
      categoryFieldLabel: "Package",
      valueFieldLabel: "Deposit ($)",
      valuePrefix: "$",
      statuses: ["Confirmed", "Pending", "Completed"],
      categories: ["VIP Suite", "Chef Table", "Consultation", "Standard"],
      seedRows: [
        { title: "Aria Patel \xB7 Evening Tasting", category: "Chef Table", owner: "Table 04", amount: 185, status: "Confirmed", notes: "Corner booth near terrace" },
        { id: void 0, title: "Marcus Vance \xB7 Strategy Review", category: "Consultation", owner: "Room 2B", amount: 140, status: "Pending", notes: "Needs projector setup" },
        { title: "Elena Rostova \xB7 Weekend Stay", category: "VIP Suite", owner: "Suite 401", amount: 520, status: "Confirmed", notes: "Early check-in requested" },
        { title: "Liam Chen \xB7 Acoustic Lounge", category: "Standard", owner: "Table 11", amount: 95, status: "Completed", notes: "Settled at counter" }
      ].map(({ title, category, owner, amount, status, notes }) => ({ title, category, owner, amount, status, notes }))
    };
  }
  if (/\b(crm|lead|client|customer|sales|pipeline|deal)\b/.test(lower)) {
    return {
      tableName: "leads",
      endpoint: "leads",
      entityLabel: "Deal",
      pluralLabel: "CRM Pipeline",
      primaryFieldLabel: "Account & Contact",
      categoryFieldLabel: "Stage",
      valueFieldLabel: "Deal Value ($)",
      valuePrefix: "$",
      statuses: ["Qualified", "Proposal", "Closed"],
      categories: ["Enterprise", "Growth", "Starter", "Partner"],
      seedRows: [
        { title: "Northstar Logistics \xB7 Cloud Migration", category: "Enterprise", owner: "S. Kapoor", amount: 24500, status: "Proposal", notes: "Security sign-off next Tuesday" },
        { title: "KiteWorks Studio \xB7 Annual License", category: "Growth", owner: "R. Alvarez", amount: 8400, status: "Qualified", notes: "120 active seats" },
        { title: "Solstice Health \xB7 API Integration", category: "Enterprise", owner: "M. Lin", amount: 31200, status: "Closed", notes: "Onboarding kickoff scheduled" },
        { title: "Brightleaf Retail \xB7 POS Sync", category: "Starter", owner: "J. Okafor", amount: 4200, status: "Qualified", notes: "Trial database provisioned" }
      ]
    };
  }
  if (/\b(inventory|warehouse|stock|product|store|ecommerce|e-commerce|shop|order|catalog)\b/.test(lower)) {
    return {
      tableName: "products",
      endpoint: "products",
      entityLabel: "Item",
      pluralLabel: "Inventory & Orders",
      primaryFieldLabel: "Product SKU / Title",
      categoryFieldLabel: "Category",
      valueFieldLabel: "Unit Price ($)",
      valuePrefix: "$",
      statuses: ["In Stock", "Low Stock", "Dispatched"],
      categories: ["Hardware", "Audio", "Accessories", "Apparel"],
      seedRows: [
        { title: "Aero Studio Monitor Pair", category: "Audio", owner: "SKU-4012", amount: 349, status: "In Stock", notes: "48 units in Bay A2" },
        { title: "Titanium Chrono Smart Edition", category: "Hardware", owner: "SKU-8821", amount: 279, status: "Low Stock", notes: "6 units left \u2014 reorder queued" },
        { title: "Ballistic Transit Backpack", category: "Accessories", owner: "SKU-2190", amount: 118, status: "In Stock", notes: "Charcoal matte batch" },
        { title: "Mechanical Tactile Keyset", category: "Hardware", owner: "SKU-5504", amount: 155, status: "Dispatched", notes: "Batch #19 shipped to hub" }
      ]
    };
  }
  if (/\b(ticket|issue|bug|support|helpdesk|incident)\b/.test(lower)) {
    return {
      tableName: "tickets",
      endpoint: "tickets",
      entityLabel: "Ticket",
      pluralLabel: "Support Queue",
      primaryFieldLabel: "Incident Subject",
      categoryFieldLabel: "Priority",
      valueFieldLabel: "SLA Score",
      valuePrefix: "",
      statuses: ["Open", "In Progress", "Resolved"],
      categories: ["Critical", "High", "Normal", "Billing"],
      seedRows: [
        { title: "OAuth callback latency spike on EU edge", category: "Critical", owner: "DevOps", amount: 98, status: "In Progress", notes: "Investigating connection pool" },
        { title: "CSV export UTF-8 BOM formatting", category: "Normal", owner: "Frontend", amount: 92, status: "Open", notes: "Affects Excel Windows import" },
        { title: "Invoice PDF webhook retry timeout", category: "High", owner: "Billing", amount: 96, status: "Resolved", notes: "Patched idempotency key check" },
        { title: "Mobile viewport filter drawer overlap", category: "Normal", owner: "Design", amount: 94, status: "Open", notes: "Fix verified at 390px" }
      ]
    };
  }
  return {
    tableName: "records",
    endpoint: "records",
    entityLabel: "Record",
    pluralLabel: "Database Workspace",
    primaryFieldLabel: "Entry Title",
    categoryFieldLabel: "Category",
    valueFieldLabel: "Metric Value",
    valuePrefix: "",
    statuses: ["Active", "Review", "Completed"],
    categories: ["Operations", "Engineering", "Finance", "Design"],
    seedRows: [
      { title: "Core API Telemetry Pipeline", category: "Engineering", owner: "N. Sharma", amount: 420, status: "Active", notes: "SQLite WAL mode enabled" },
      { title: "Q4 Revenue Reconciliation", category: "Finance", owner: "A. Mercer", amount: 890, status: "Completed", notes: "Verified against ledger" },
      { title: "Design Token Audit v2.4", category: "Design", owner: "L. Wu", amount: 310, status: "Review", notes: "Contrast ratios checked" },
      { title: "Automated Backup Schedule", category: "Operations", owner: "D. Brooks", amount: 640, status: "Active", notes: "Daily 02:00 UTC snapshot" }
    ]
  };
}
function synthesizeCompleteFullStackProject(state) {
  const safeTitle = state.title.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const domain = resolveFullStackDomain(state.rawPrompt || state.title);
  const theme = getWebAppVisualTheme(state);
  const slug = (state.title || "nexora-fullstack").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nexora-fullstack";
  const escSql = (v) => v.replace(/'/g, "''");
  const seedInserts = domain.seedRows.map(
    (r) => `  ('${escSql(r.title)}', '${escSql(r.category)}', '${escSql(r.owner)}', ${r.amount}, '${escSql(r.status)}', '${escSql(r.notes)}')`
  ).join(",\n");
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
  const defaultMode = /^#(fff|f[0-9a-f]|e[0-9a-f]|d[0-9a-f])/i.test(theme.cardBg) ? "light" : "dark";
  const fsDark = defaultMode === "dark" ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted } : { bodyBg: "radial-gradient(circle at 20% 0%, #172554 0%, #0b1120 55%, #060913 100%)", card: "#111827", input: "#0b1220", btn: "#1e293b", border: "#273549", text: "#f8fafc", muted: "#94a3b8" };
  const fsLight = defaultMode === "light" ? { bodyBg: theme.bodyBg, card: theme.cardBg, input: theme.inputBg, btn: theme.btnBg, border: theme.border, text: theme.text, muted: theme.muted } : { bodyBg: "linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #e2e8f0 100%)", card: "#ffffff", input: "#f1f5f9", btn: "#e2e8f0", border: "#cbd5e1", text: "#0f172a", muted: "#475569" };
  const fsHeadingFont = /\b(food|restaurant|bakery|hospitality|clinic)\b/i.test(state.rawPrompt || "") ? `'Fraunces', 'Outfit', sans-serif` : /\b(architect|inventory|warehouse|logistics|ledger)\b/i.test(state.rawPrompt || "") ? `'Syne', 'Outfit', sans-serif` : `'Outfit', 'Plus Jakarta Sans', sans-serif`;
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
          <div class="subtitle">${domain.pluralLabel} \xB7 Express REST API &amp; SQLite</div>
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
            ${domain.categories.map((c) => `<option value="${c}">${c}</option>`).join("")}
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
            ${domain.statuses.map((s) => `<option value="${s}">${s}</option>`).join("")}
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
          ${domain.statuses.map((s) => `<button type="button" class="btn tab-btn" data-status="${s}">${s}</button>`).join("")}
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
      ' \xB7 ' +
      (row.owner || 'Team') +
      ' \xB7 ' +
      VALUE_PREFIX +
      Number(row.amount || 0).toLocaleString() +
      (row.notes ? ' \xB7 ' + row.notes : '');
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
      version: "1.0.0",
      private: true,
      description: `${safeTitle} \u2014 Full-Stack Express REST API & SQLite Web Application`,
      scripts: {
        start: "node server/app.js"
      },
      dependencies: {
        "better-sqlite3": "^11.0.0",
        cors: "^2.8.5",
        express: "^4.21.0"
      }
    },
    null,
    2
  );
  const readmeMd = `# ${safeTitle}

Full-stack Express + SQLite web application generated by NEXORA AI Studio.

## Project Structure
- \`index.html\`, \`styles/main.css\`, \`src/app.js\` \u2014 Responsive client UI using \`fetch('/api/${domain.endpoint}')\`
- \`server/app.js\` \u2014 Express REST server (\`GET\`, \`POST\`, \`PUT\`, \`DELETE /api/${domain.endpoint}\`, \`/api/stats\`, \`/api/health\`)
- \`server/db.js\` \u2014 \`better-sqlite3\` initialization & WAL setup
- \`db/schema.sql\` \u2014 SQLite DDL & domain seed rows

## Run Locally
\`\`\`bash
npm install
npm start
\`\`\`
Open \`http://localhost:3000\`.
`;
  void schemaSql;
  const files = [
    { path: "index.html", language: "html", content: indexHtml.trim() },
    { path: "styles/main.css", language: "css", content: stylesCss.trim() },
    { path: "src/app.js", language: "javascript", content: clientAppJs.trim() },
    { path: "server/app.js", language: "javascript", content: serverAppJs.trim() },
    { path: "server/db.js", language: "javascript", content: serverDbJs.trim() },
    { path: "db/schema.sql", language: "sql", content: cleanSchemaSql.trim() },
    { path: "package.json", language: "json", content: pkgJson },
    { path: "README.md", language: "markdown", content: readmeMd.trim() }
  ];
  const html = assembleModularFilesToHtml(files);
  return { html, files };
}

// src/utils/enginePreviewBuilder.ts
function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return "#" + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function colorSaturationAndLuma(hex) {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return { sat: 0, luma: 0.5 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = max === 0 ? 0 : (max - min) / max;
  return { sat, luma };
}
function extractColorsFromEngineScripts(files) {
  const combined = files.map((f) => f.content).join("\n");
  const found = [];
  for (const m of combined.matchAll(/Color3\.fromRGB\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/gi)) {
    found.push(rgbToHex(Number(m[1]), Number(m[2]), Number(m[3])));
  }
  for (const m of combined.matchAll(/\(\s*(0?\.\d+|1(?:\.0+)?)\s*,\s*(0?\.\d+|1(?:\.0+)?)\s*,\s*(0?\.\d+|1(?:\.0+)?)(?:\s*,\s*(?:0?\.\d+|1(?:\.0+)?))?\s*\)/g)) {
    found.push(rgbToHex(Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255));
  }
  for (const m of combined.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
    found.push(`#${m[1].toLowerCase()}`);
  }
  const unique = Array.from(new Set(found)).filter((hex) => {
    const { luma } = colorSaturationAndLuma(hex);
    return luma > 0.08 && luma < 0.94;
  });
  unique.sort((a, b) => colorSaturationAndLuma(b).sat - colorSaturationAndLuma(a).sat);
  return unique.slice(0, 6);
}
function extractNamedEntitiesFromScripts(files) {
  const combined = files.map((f) => f.content).join("\n");
  const names = /* @__PURE__ */ new Set();
  for (const m of combined.matchAll(/(?:\.Name|\.name|GameObject)\s*(?:=|\()\s*['"]([A-Za-z0-9 _-]{2,28})['"]/g)) {
    const clean = m[1].trim();
    if (!/^(Camera|Light|Sun|World|Main|Script|LocalScript|Player)$/i.test(clean)) {
      names.add(clean);
    }
  }
  const vocab = [
    ["car|vehicle|chassis|wheel", "Vehicle"],
    ["sword|blade|shield|gladiator|knight", "Champion"],
    ["coin|gem|crystal|orb|ring|token", "Collectible"],
    ["tower|skyscraper|building|pillar|column", "Structure"],
    ["tree|palm|pine|foliage|forest", "Foliage"],
    ["bridge|ramp|platform|obby|checkpoint", "Platform"],
    ["drone|turret|sentinel|enemy|guard", "Sentinel"],
    ["water|ocean|lake|river|pool", "Water"]
  ];
  for (const [pattern, label] of vocab) {
    if (new RegExp(`\\b(${pattern})\\b`, "i").test(combined)) {
      names.add(label);
    }
  }
  return Array.from(names).slice(0, 8);
}
function extractEngineSceneBlueprint(params) {
  const files = params.files || [];
  const combinedText = [
    params.title || "",
    params.prompt || "",
    params.summary || "",
    files.map((f) => f.content).join("\n").slice(0, 1e4)
  ].join(" ").toLowerCase();
  let biome = "forest";
  if (/\b(space|starship|planet|nebula|orbit|asteroid|galaxy|rocket|mars|moon)\b/.test(combinedText)) {
    biome = "space";
  } else if (/\b(parkour|obby|rooftop|skyscraper|checkpoint|vault|jump pad|obstacle course)\b/.test(combinedText)) {
    biome = "parkour";
  } else if (/\b(colosseum|gladiator|knight|arena|castle|sword|dungeon|medieval|medieval|combat|duel)\b/.test(combinedText)) {
    biome = "arena";
  } else if (/\b(car|racing|drift|highway|cyber|neon|city|street|traffic|urban|metropolis)\b/.test(combinedText)) {
    biome = "city";
  } else if (/\b(ocean|island|pirate|beach|cove|boat|sea|coastal|tropical|lagoon)\b/.test(combinedText)) {
    biome = "ocean";
  } else if (/\b(desert|sand|dune|canyon|pyramid|oasis)\b/.test(combinedText)) {
    biome = "desert";
  } else if (/\b(mountain|snow|alpine|peak|glacier|ice|winter)\b/.test(combinedText)) {
    biome = "mountain";
  }
  let heroType = "explorer";
  if (/\b(car|racing|drift|truck|buggy|kart|bike|vehicle|highway)\b/.test(combinedText)) {
    heroType = "car";
  } else if (/\b(knight|gladiator|warrior|samurai|paladin|sword|shield)\b/.test(combinedText)) {
    heroType = "knight";
  } else if (biome === "space" || /\b(astronaut|cosmonaut|spaceman|sci-fi suit)\b/.test(combinedText)) {
    heroType = "astronaut";
  }
  const scriptColors = extractColorsFromEngineScripts(files);
  const themeDefaults = {
    city: {
      primary: "#e11d48",
      secondary: "#1e293b",
      accent: "#22d3ee",
      skyTop: "#070b1a",
      skyHorizon: "#1e1b4b",
      fog: "#141736",
      ground: "#181f2c",
      props: ["tower", "arch", "crystal", "ramp"]
    },
    arena: {
      primary: "#d97706",
      secondary: "#475569",
      accent: "#f59e0b",
      skyTop: "#1e3a5f",
      skyHorizon: "#f59e0b",
      fog: "#9a6b42",
      ground: "#b48a5a",
      props: ["pillar", "arch", "crystal", "rock"]
    },
    parkour: {
      primary: "#38bdf8",
      secondary: "#0f172a",
      accent: "#a855f7",
      skyTop: "#0b1124",
      skyHorizon: "#312e81",
      fog: "#1e2246",
      ground: "#1e293b",
      props: ["tower", "ramp", "arch", "crystal"]
    },
    ocean: {
      primary: "#f97316",
      secondary: "#0284c7",
      accent: "#10b981",
      skyTop: "#0284c7",
      skyHorizon: "#bae6fd",
      fog: "#7dd3fc",
      ground: "#e2c286",
      props: ["tree", "rock", "crystal", "arch"]
    },
    desert: {
      primary: "#ea580c",
      secondary: "#92400e",
      accent: "#fbbf24",
      skyTop: "#0369a1",
      skyHorizon: "#fdba74",
      fog: "#e5a96d",
      ground: "#d99b52",
      props: ["rock", "pillar", "arch", "crystal"]
    },
    mountain: {
      primary: "#ef4444",
      secondary: "#334155",
      accent: "#38bdf8",
      skyTop: "#1d4ed8",
      skyHorizon: "#e0f2fe",
      fog: "#cbd5e1",
      ground: "#94a3b8",
      props: ["tree", "rock", "pillar", "crystal"]
    },
    space: {
      primary: "#38bdf8",
      secondary: "#475569",
      accent: "#c084fc",
      skyTop: "#030611",
      skyHorizon: "#1e1b4b",
      fog: "#090d1f",
      ground: "#1e2436",
      props: ["rock", "arch", "crystal", "tower"]
    },
    forest: {
      primary: "#2563eb",
      secondary: "#15803d",
      accent: "#fbbf24",
      skyTop: "#0284c7",
      skyHorizon: "#bae6fd",
      fog: "#9dd6ec",
      ground: "#3f7d3a",
      props: ["tree", "rock", "crystal", "arch"]
    }
  };
  const theme = themeDefaults[biome];
  const cameraView = params.cameraView && params.cameraView !== "Auto" ? params.cameraView : inferAutoGameCamera(params.prompt || params.title || "");
  const engineBadge = params.engine === "roblox" ? "Roblox Luau \xB7 Live 3D View" : params.engine === "blender" ? "Blender Python \xB7 Live 3D View" : params.engine === "unity" ? "Unity C# \xB7 Live 3D View" : "Three.js Web \xB7 Live 3D View";
  return {
    title: (params.title || "NEXORA 3D Build").slice(0, 64),
    engine: params.engine,
    engineBadge,
    creationKind: params.creationKind === "video3d" ? "video3d" : "game",
    biome,
    heroType,
    cameraView,
    difficulty: params.difficulty || "Balanced",
    primaryColor: scriptColors[0] || theme.primary,
    secondaryColor: scriptColors[1] || theme.secondary,
    accentColor: scriptColors[2] || theme.accent,
    skyTop: theme.skyTop,
    skyHorizon: theme.skyHorizon,
    fogColor: theme.fog,
    groundColor: theme.ground,
    propKinds: theme.props,
    detectedEntities: extractNamedEntitiesFromScripts(files)
  };
}
function escapeHtmlSafe(text) {
  return (text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function buildEngineWebPreviewHtml(params) {
  const bp = extractEngineSceneBlueprint(params);
  const safeJsonConfig = JSON.stringify(bp).replace(/</g, "\\u003c");
  const safeTitle = escapeHtmlSafe(bp.title);
  const isVideoMode = bp.creationKind === "video3d";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${safeTitle}</title>
  <script type="importmap">
  {
    "imports": {
      "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
      "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
    }
  }
  </script>
  <style>
    * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #070b14; font-family: system-ui, -apple-system, sans-serif; color: #f8fafc; }
    canvas { display: block; position: fixed; inset: 0; width: 100%; height: 100%; touch-action: none; }
    .hud-top { position: fixed; top: 12px; left: 12px; right: 12px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; z-index: 20; pointer-events: none; }
    .hud-card { pointer-events: auto; background: rgba(9, 13, 24, 0.86); border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 12px; padding: 8px 12px; }
    .badge { font-size: 11px; font-weight: 600; color: #38bdf8; letter-spacing: 0.02em; }
    .title { font-size: 13px; font-weight: 700; color: #ffffff; margin-top: 2px; }
    .stats { display: flex; align-items: center; gap: 14px; font-size: 12px; font-variant-numeric: tabular-nums; }
    .btn { pointer-events: auto; cursor: pointer; border: 1px solid rgba(148, 163, 184, 0.3); background: rgba(15, 23, 42, 0.92); color: #f8fafc; border-radius: 10px; padding: 7px 12px; font-size: 12px; font-weight: 600; }
    .btn:hover { background: rgba(30, 41, 59, 0.95); }
    .btn-primary { background: linear-gradient(135deg, #2563eb, #06b6d4); border-color: transparent; }
    .controls-bar { position: fixed; bottom: 16px; left: 16px; right: 16px; display: flex; align-items: flex-end; justify-content: space-between; z-index: 20; pointer-events: none; }
    .thumbstick { pointer-events: auto; width: 112px; height: 112px; border-radius: 50%; background: rgba(15, 23, 42, 0.65); border: 2px solid rgba(56, 189, 248, 0.45); position: relative; touch-action: none; }
    .thumb-knob { width: 44px; height: 44px; border-radius: 50%; background: rgba(56, 189, 248, 0.92); position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); pointer-events: none; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45); }
    .action-cluster { pointer-events: auto; display: flex; gap: 10px; align-items: center; }
    .action-btn { width: 72px; height: 72px; border-radius: 50%; border: 2px solid rgba(34, 211, 238, 0.65); background: rgba(14, 116, 144, 0.85); color: #ffffff; font-size: 12px; font-weight: 700; cursor: pointer; touch-action: none; }
    .action-btn:active { transform: scale(0.95); }
    .cinema-dock { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; background: rgba(9, 13, 24, 0.88); border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 14px; padding: 8px 14px; z-index: 20; }
    .hint { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); background: rgba(9, 13, 24, 0.78); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: 10px; padding: 6px 12px; font-size: 11px; color: #cbd5e1; z-index: 19; pointer-events: none; white-space: nowrap; }
    @media (max-width: 720px) { .hint { display: none; } }
  </style>
</head>
<body>
  <div class="hud-top">
    <div class="hud-card">
      <div class="badge">${escapeHtmlSafe(bp.engineBadge)} \xB7 Auto ${escapeHtmlSafe(bp.cameraView)}</div>
      <div class="title">${safeTitle}</div>
    </div>
    <div class="hud-card stats">
      ${isVideoMode ? '<span id="hud-shot">Shot: Establishing Orbit</span><span id="hud-time">00:00</span>' : '<span>Score: <strong id="hud-score">0</strong></span><span>Speed: <strong id="hud-speed">0</strong></span>'}
      <button type="button" id="mute-button" class="btn">Sound Off</button>
    </div>
  </div>

  ${isVideoMode ? `<div class="cinema-dock">
          <button type="button" id="vid-toggle" class="btn btn-primary">Pause</button>
          <button type="button" id="vid-cam" class="btn">Next Camera</button>
          <button type="button" id="vid-reset" class="btn">Restart</button>
        </div>` : `<div class="hint">WASD / Arrows: Move \xB7 Space: ${bp.heroType === "car" ? "Turbo Boost" : "Jump / Action"} \xB7 Drag: Look</div>
        <div class="controls-bar">
          <div id="thumbstick" class="thumbstick" aria-label="Virtual movement joystick">
            <div id="thumb-knob" class="thumb-knob"></div>
          </div>
          <div class="action-cluster">
            <button type="button" id="action-button" class="action-btn">${bp.heroType === "car" ? "BOOST" : "JUMP"}</button>
          </div>
        </div>`}

  <script type="module">
    import * as THREE from 'three';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const CFG = ${safeJsonConfig};
    const IS_VIDEO = CFG.creationKind === 'video3d';

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(CFG.fogColor, CFG.biome === 'space' ? 0.008 : 0.013);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Procedural multi-stop sky dome with sunlit cloud banks & distant mountain horizon
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 512;
    skyCanvas.height = 256;
    const sCtx = skyCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createLinearGradient(0, 0, 0, 175);
      grad.addColorStop(0, CFG.skyTop);
      grad.addColorStop(0.65, CFG.skyHorizon);
      grad.addColorStop(1, CFG.fogColor);
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 512, 256);
      if (CFG.biome !== 'space') {
        for (let i = 0; i < 20; i++) {
          const cx = ((i * 83) % 512);
          const cy = 44 + ((i * 37) % 82);
          const rx = 28 + (i % 4) * 14;
          const cg = sCtx.createRadialGradient(cx, cy - 3, 2, cx, cy, rx);
          cg.addColorStop(0, 'rgba(255,255,255,0.42)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          sCtx.fillStyle = cg;
          sCtx.beginPath();
          sCtx.ellipse(cx, cy, rx, rx * 0.4, 0, 0, Math.PI * 2);
          sCtx.fill();
        }
      }
    }
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(260, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    scene.add(skyDome);

    if (CFG.biome !== 'space') {
      const rGeo = new THREE.BufferGeometry();
      const verts = [], idx = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const r = 132 + Math.sin(a * 6) * 8;
        const h = 10 + Math.abs(Math.sin(a * 5) * 11 + Math.cos(a * 9) * 5);
        verts.push(Math.cos(a) * r, -2, Math.sin(a) * r, Math.cos(a) * r * 0.96, h, Math.sin(a) * r * 0.96);
      }
      for (let i = 0; i < 48; i++) {
        const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
        idx.push(b0, t0, b1, t0, t1, b1);
      }
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      rGeo.setIndex(idx);
      rGeo.computeVertexNormals();
      scene.add(new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ color: CFG.fogColor, roughness: 0.95, side: THREE.DoubleSide })));
    }

    // Three-point warm/cool studio & outdoor lighting
    const hemiLight = new THREE.HemisphereLight(CFG.skyHorizon, CFG.groundColor, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff4df', 2.35);
    keyLight.position.set(22, 34, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -45;
      keyLight.shadow.camera.right = 45;
      keyLight.shadow.camera.top = 45;
      keyLight.shadow.camera.bottom = -45;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(CFG.accentColor, 1.0);
    rimLight.position.set(-18, 12, -24);
    scene.add(rimLight);

    // Procedural organic ground CanvasTexture (clean asphalt/grid for city/parkour, natural speckles for outdoor)
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = 512;
    tileCanvas.height = 512;
    const gCtx = tileCanvas.getContext('2d');
    if (gCtx) {
      gCtx.fillStyle = CFG.groundColor;
      gCtx.fillRect(0, 0, 512, 512);
      if (CFG.biome === 'city' || CFG.biome === 'parkour') {
        gCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        gCtx.lineWidth = 3;
        for (let i = 0; i <= 512; i += 64) {
          gCtx.beginPath(); gCtx.moveTo(i, 0); gCtx.lineTo(i, 512); gCtx.stroke();
          gCtx.beginPath(); gCtx.moveTo(0, i); gCtx.lineTo(512, i); gCtx.stroke();
        }
        gCtx.fillStyle = CFG.accentColor;
        gCtx.globalAlpha = 0.22;
        gCtx.fillRect(250, 0, 12, 512);
      } else {
        for (let i = 0; i < 1600; i++) {
          const sx = (i * 73) % 512;
          const sy = (i * 139) % 512;
          gCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.065)';
          gCtx.fillRect(sx, sy, 2, 4);
        }
      }
    }
    const groundTex = new THREE.CanvasTexture(tileCanvas);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    groundTex.wrapS = THREE.RepeatWrapping;
    groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(22, 22);
    groundTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: CFG.biome === 'ocean' ? 0.32 : 0.9,
      metalness: CFG.biome === 'city' ? 0.12 : 0.03,
      envMapIntensity: 0.22,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 24, 24), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    if (CFG.biome === 'ocean') {
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: '#0ea5e9',
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.86,
      });
      const ocean = new THREE.Mesh(new THREE.RingGeometry(24, 150, 48), waterMat);
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.y = 0.03;
      scene.add(ocean);
    }

    // Build sculpted multi-part hero group (6-10 PBR components, grounded pivot at y=0)
    function createHeroGroup() {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: CFG.primaryColor,
        roughness: 0.22,
        metalness: CFG.heroType === 'car' || CFG.heroType === 'knight' ? 0.72 : 0.18,
        clearcoat: CFG.heroType === 'car' ? 0.92 : 0.35,
      });
      const trimMat = new THREE.MeshStandardMaterial({ color: CFG.secondaryColor, roughness: 0.55, metalness: 0.35 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: CFG.accentColor,
        emissive: CFG.accentColor,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });

      if (CFG.heroType === 'car') {
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 3.6), bodyMat);
        chassis.position.y = 0.52;
        chassis.castShadow = true;
        group.add(chassis);

        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(1.38, 0.48, 1.75),
          new THREE.MeshPhysicalMaterial({ color: '#0f172a', roughness: 0.08, metalness: 0.2, clearcoat: 1.0 })
        );
        cabin.position.set(0, 0.96, -0.15);
        cabin.castShadow = true;
        group.add(cabin);

        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.38), trimMat);
        spoiler.position.set(0, 1.02, 1.62);
        group.add(spoiler);

        const headL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), glowMat);
        headL.position.set(-0.54, 0.56, -1.8);
        const headR = headL.clone();
        headR.position.x = 0.54;
        group.add(headL, headR);

        const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85, metalness: 0.15 });
        [
          [-0.92, 0.36, -1.1],
          [0.92, 0.36, -1.1],
          [-0.92, 0.36, 1.1],
          [0.92, 0.36, 1.1],
        ].forEach(([wx, wy, wz]) => {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(wx, wy, wz);
          w.castShadow = true;
          group.add(w);
        });
      } else {
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.72, 8, 16), bodyMat);
        torso.position.y = 1.25;
        torso.castShadow = true;
        group.add(torso);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), trimMat);
        head.position.y = 2.02;
        head.castShadow = true;
        group.add(head);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.24), glowMat);
        visor.position.set(0, 2.04, -0.24);
        group.add(visor);

        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.32), trimMat);
        pack.position.set(0, 1.32, 0.42);
        group.add(pack);

        const legGeo = new THREE.CapsuleGeometry(0.15, 0.55, 6, 12);
        const leftLeg = new THREE.Mesh(legGeo, trimMat);
        leftLeg.position.set(-0.22, 0.48, 0);
        leftLeg.name = 'leftLeg';
        const rightLeg = new THREE.Mesh(legGeo, trimMat);
        rightLeg.position.set(0.22, 0.48, 0);
        rightLeg.name = 'rightLeg';
        group.add(leftLeg, rightLeg);

        const armGeo = new THREE.CapsuleGeometry(0.12, 0.5, 6, 12);
        const leftArm = new THREE.Mesh(armGeo, bodyMat);
        leftArm.position.set(-0.58, 1.35, 0);
        leftArm.name = 'leftArm';
        const rightArm = new THREE.Mesh(armGeo, bodyMat);
        rightArm.position.set(0.58, 1.35, 0);
        rightArm.name = 'rightArm';
        group.add(leftArm, rightArm);

        if (CFG.heroType === 'knight') {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.14), glowMat);
          blade.position.set(0.68, 1.45, -0.45);
          blade.rotation.x = Math.PI / 4;
          group.add(blade);
        }
      }
      return group;
    }

    const hero = createHeroGroup();
    scene.add(hero);

    // Sculpted environmental obstacles/landmarks & glowing collectibles
    const obstacles = [];
    const pickups = [];
    const obstacleMat = new THREE.MeshStandardMaterial({ color: CFG.secondaryColor, roughness: 0.48, metalness: 0.35 });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: CFG.accentColor,
      emissive: CFG.accentColor,
      emissiveIntensity: 0.75,
      roughness: 0.15,
      metalness: 0.3,
      clearcoat: 1.0,
    });

    function createLandmarkProp(idx, x, z) {
      const g = new THREE.Group();
      const kind = CFG.propKinds[idx % CFG.propKinds.length];
      if (kind === 'tree') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.38, 2.4, 12),
          new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.88 })
        );
        trunk.position.y = 1.2;
        const crown = new THREE.Mesh(
          new THREE.ConeGeometry(1.55, 3.1, 14),
          new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.72 })
        );
        crown.position.y = 3.2;
        crown.castShadow = true;
        g.add(trunk, crown);
      } else if (kind === 'arch') {
        const leftP = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 3.8, 12), obstacleMat);
        leftP.position.set(-1.6, 1.9, 0);
        const rightP = leftP.clone();
        rightP.position.x = 1.6;
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.55, 0.75), crystalMat);
        topBeam.position.set(0, 3.9, 0);
        g.add(leftP, rightP, topBeam);
      } else if (kind === 'tower') {
        const h = 4 + (idx % 4) * 2.2;
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 2.6), obstacleMat);
        base.position.y = h / 2;
        base.castShadow = true;
        const band = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.28, 2.72), crystalMat);
        band.position.y = h - 0.6;
        g.add(base, band);
      } else if (kind === 'ramp') {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 5.2), obstacleMat);
        deck.position.y = 0.8;
        deck.rotation.x = -0.22;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.14, 5.25), crystalMat);
        trim.position.y = 1.02;
        trim.rotation.x = -0.22;
        g.add(deck, trim);
      } else {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 3.4, 14), obstacleMat);
        p.position.y = 1.7;
        p.castShadow = true;
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), crystalMat);
        cap.position.y = 4.0;
        g.add(p, cap);
      }
      g.position.set(x, 0, z);
      scene.add(g);
      return { mesh: g, box: new THREE.Box3(), isPassable: kind === 'arch' || kind === 'ramp' };
    }

    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const radius = 12 + (i % 3) * 9;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      obstacles.push(createLandmarkProp(i, x, z));
    }

    const pickupGeo = new THREE.OctahedronGeometry(0.55, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.25;
      const r = 8 + (i % 2) * 8;
      const m = new THREE.Mesh(pickupGeo, crystalMat);
      m.position.set(Math.cos(a) * r, 1.35, Math.sin(a) * r);
      scene.add(m);
      pickups.push({ mesh: m, baseY: 1.35, phase: i * 0.7, active: true, respawn: 0 });
    }

    // Instanced subtle ground markers / pebbles for depth
    const pebbleCount = 60;
    const pebbleInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: CFG.accentColor, roughness: 0.5 }),
      pebbleCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pebbleCount; i++) {
      const a = i * 2.39996;
      const r = 6 + (i / pebbleCount) * 42;
      dummy.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
      dummy.scale.setScalar(0.6 + (i % 5) * 0.22);
      dummy.updateMatrix();
      pebbleInst.setMatrixAt(i, dummy.matrix);
    }
    pebbleInst.computeBoundingSphere();
    scene.add(pebbleInst);

    // Procedural Web Audio SFX (zero external files)
    let audioCtx = null;
    let soundEnabled = false;
    const muteBtn = document.getElementById('mute-button');
    function playTone(freq, dur, type = 'triangle') {
      if (!soundEnabled) return;
      try {
        if (!audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          audioCtx = new AC();
        }
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + dur);
      } catch {}
    }
    muteBtn?.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      muteBtn.textContent = soundEnabled ? 'Sound On' : 'Sound Off';
      if (soundEnabled) playTone(520, 0.12);
    });

    // Camera setup respecting auto perspective (positioned cleanly outside hero before Frame 1)
    const camera = new THREE.PerspectiveCamera(
      CFG.cameraView === 'First-Person' ? 72 : 56,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    if (IS_VIDEO) {
      hero.position.set(10.5, 0, 0);
      camera.position.set(15.2, 5.2, 9.8);
      camera.lookAt(10.5, 1.3, 0);
    } else if (CFG.cameraView === 'First-Person') {
      hero.visible = false;
      camera.position.set(0, 1.85, 0);
      camera.lookAt(0, 1.5, -8);
    } else if (CFG.cameraView === 'Isometric 3D') {
      camera.position.set(12, 13, 12);
      camera.lookAt(0, 1.0, 0);
    } else {
      const startDist = CFG.cameraView === 'Chase Cam' ? 7.8 : 6.4;
      camera.position.set(0, 3.5, startDist);
      camera.lookAt(0, 1.25, 0);
    }

    const inputState = { forward: 0, strafe: 0, jump: false, yaw: 0, pitch: 0.28 };
    const keys = new Set();
    window.addEventListener('keydown', (e) => {
      keys.add(e.code);
      if (e.code === 'Space') {
        inputState.jump = true;
      }
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));

    // Touch thumbstick & drag orbit look
    const stick = document.getElementById('thumbstick');
    const knob = document.getElementById('thumb-knob');
    const actionBtn = document.getElementById('action-button');
    let stickPid = null;
    let joyX = 0;
    let joyY = 0;
    if (stick && knob) {
      stick.addEventListener('pointerdown', (e) => {
        stickPid = e.pointerId;
        stick.setPointerCapture?.(e.pointerId);
      });
      stick.addEventListener('pointermove', (e) => {
        if (stickPid !== e.pointerId) return;
        const rect = stick.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const maxR = rect.width * 0.36;
        const dist = Math.hypot(dx, dy) || 1;
        const clamped = Math.min(dist, maxR);
        joyX = (dx / dist) * (clamped / maxR);
        joyY = (dy / dist) * (clamped / maxR);
        knob.style.transform = \`translate(calc(-50% + \${joyX * maxR}px), calc(-50% + \${joyY * maxR}px))\`;
      });
      const resetStick = () => {
        stickPid = null;
        joyX = 0;
        joyY = 0;
        knob.style.transform = 'translate(-50%, -50%)';
      };
      stick.addEventListener('pointerup', resetStick);
      stick.addEventListener('pointercancel', resetStick);
    }
    actionBtn?.addEventListener('pointerdown', () => {
      inputState.jump = true;
    });

    let dragLook = false;
    let prevPtrX = 0;
    let prevPtrY = 0;
    renderer.domElement.addEventListener('pointerdown', (e) => {
      dragLook = true;
      prevPtrX = e.clientX;
      prevPtrY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragLook) return;
      inputState.yaw -= (e.clientX - prevPtrX) * 0.0055;
      inputState.pitch = THREE.MathUtils.clamp(inputState.pitch + (e.clientY - prevPtrY) * 0.004, 0.05, 1.05);
      prevPtrX = e.clientX;
      prevPtrY = e.clientY;
    });
    window.addEventListener('pointerup', () => { dragLook = false; });

    // Cinema video mode controls
    let vidPaused = false;
    let vidShotIndex = 0;
    const SHOTS = ['Establishing Orbit', 'Low-Angle Tracking', 'Aerial Flyover', 'Hero Showcase'];
    document.getElementById('vid-toggle')?.addEventListener('click', (e) => {
      vidPaused = !vidPaused;
      e.currentTarget.textContent = vidPaused ? 'Play' : 'Pause';
    });
    document.getElementById('vid-cam')?.addEventListener('click', () => {
      vidShotIndex = (vidShotIndex + 1) % SHOTS.length;
    });
    document.getElementById('vid-reset')?.addEventListener('click', () => {
      simTime = 0;
      vidShotIndex = 0;
      vidPaused = false;
      const tgl = document.getElementById('vid-toggle');
      if (tgl) tgl.textContent = 'Pause';
    });

    // Reusable math helpers (zero per-frame GC)
    const _heroBox = new THREE.Box3();
    const _camGoal = new THREE.Vector3();
    const _lookGoal = new THREE.Vector3();
    const _moveVec = new THREE.Vector3();

    const scoreEl = document.getElementById('hud-score');
    const speedEl = document.getElementById('hud-speed');
    const shotEl = document.getElementById('hud-shot');
    const timeEl = document.getElementById('hud-time');

    const clock = new THREE.Clock();
    let score = 0;
    let simTime = 0;
    let velY = 0;
    let speed = 0;
    let heroYaw = 0;
    const maxSpeed = CFG.difficulty === 'Hardcore' ? 18 : CFG.difficulty === 'Relaxed' ? 11 : 14;

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    function afterDraw(cb) {
      try {
        const gl = renderer.getContext();
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            setTimeout(cb, 80);
          }
        };
        setTimeout(poll, 5);
      } catch {
        setTimeout(cb, 80);
      }
    }

    function stepSimulation(dt) {
      if (IS_VIDEO) {
        if (!vidPaused) simTime += dt;
        const r = 10.5;
        const angle = simTime * 0.42;
        hero.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
        hero.rotation.y = -angle;

        const shot = Math.floor(simTime / 6 + vidShotIndex) % SHOTS.length;
        if (shotEl) shotEl.textContent = 'Shot: ' + SHOTS[shot];
        if (timeEl) {
          const m = String(Math.floor(simTime / 60)).padStart(2, '0');
          const s = String(Math.floor(simTime % 60)).padStart(2, '0');
          timeEl.textContent = m + ':' + s;
        }

        if (shot === 0) {
          _camGoal.set(hero.position.x + Math.cos(angle + 1.1) * 11, 5.2, hero.position.z + Math.sin(angle + 1.1) * 11);
        } else if (shot === 1) {
          _camGoal.set(hero.position.x - Math.sin(angle) * 6.5, 1.8, hero.position.z + Math.cos(angle) * 6.5);
        } else if (shot === 2) {
          _camGoal.set(hero.position.x * 0.4, 15.5, hero.position.z * 0.4 + 14);
        } else {
          _camGoal.set(hero.position.x + 5.2, 3.0, hero.position.z + 5.2);
        }
        _lookGoal.set(hero.position.x, 1.3, hero.position.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 4.5, dt);
        camera.lookAt(_lookGoal);
        return;
      }

      const fwdKey = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const strKey = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const fwd = THREE.MathUtils.clamp(fwdKey - joyY, -1, 1);
      const str = THREE.MathUtils.clamp(strKey + joyX, -1, 1);

      if (Math.abs(fwd) > 0.05 || Math.abs(str) > 0.05) {
        const targetYaw = inputState.yaw + Math.atan2(-str, -fwd);
        heroYaw = Math.atan2(Math.sin(targetYaw), Math.cos(targetYaw));
        hero.rotation.y = heroYaw;
        speed = THREE.MathUtils.damp(speed, maxSpeed * Math.min(1, Math.hypot(fwd, str)), 6, dt);
      } else {
        speed = THREE.MathUtils.damp(speed, 0, 7, dt);
      }

      if (inputState.jump && hero.position.y <= 0.02) {
        velY = CFG.heroType === 'car' ? 6.5 : 8.8;
        if (CFG.heroType === 'car') speed = Math.min(maxSpeed * 1.45, speed + 7);
        playTone(420, 0.16);
      }
      inputState.jump = false;

      velY -= 21 * dt;
      hero.position.y += velY * dt;
      if (hero.position.y < 0) {
        hero.position.y = 0;
        velY = 0;
      }

      _moveVec.set(-Math.sin(heroYaw), 0, -Math.cos(heroYaw)).multiplyScalar(speed * dt);
      const prevX = hero.position.x;
      const prevZ = hero.position.z;
      hero.position.x = THREE.MathUtils.clamp(hero.position.x + _moveVec.x, -48, 48);
      hero.position.z = THREE.MathUtils.clamp(hero.position.z + _moveVec.z, -48, 48);

      // Walk/stride animation on humanoid limbs
      const stride = performance.now() * 0.01;
      const legL = hero.getObjectByName('leftLeg');
      const legR = hero.getObjectByName('rightLeg');
      const armL = hero.getObjectByName('leftArm');
      const armR = hero.getObjectByName('rightArm');
      if (legL && legR) {
        const amp = Math.min(0.65, speed * 0.05);
        legL.rotation.x = Math.sin(stride) * amp;
        legR.rotation.x = -Math.sin(stride) * amp;
        if (armL && armR) {
          armL.rotation.x = -Math.sin(stride) * amp * 0.8;
          armR.rotation.x = Math.sin(stride) * amp * 0.8;
        }
      }

      // AABB obstacle collision
      _heroBox.setFromObject(hero);
      for (const ob of obstacles) {
        if (ob.isPassable) continue;
        ob.box.setFromObject(ob.mesh);
        if (_heroBox.intersectsBox(ob.box)) {
          hero.position.x = prevX;
          hero.position.z = prevZ;
          speed *= 0.25;
          playTone(160, 0.14, 'sawtooth');
          break;
        }
      }

      // AABB collectible pickups
      for (const pk of pickups) {
        if (!pk.active) {
          pk.respawn -= dt;
          if (pk.respawn <= 0) {
            pk.active = true;
            pk.mesh.visible = true;
          }
          continue;
        }
        pk.mesh.rotation.y += dt * 2.2;
        pk.mesh.position.y = pk.baseY + Math.sin(performance.now() * 0.003 + pk.phase) * 0.28;
        if (hero.position.distanceTo(pk.mesh.position) < 2.2) {
          pk.active = false;
          pk.mesh.visible = false;
          pk.respawn = 5.5;
          score += 100;
          if (scoreEl) scoreEl.textContent = String(score);
          playTone(680, 0.18, 'sine');
        }
      }

      if (speedEl) speedEl.textContent = String(Math.round(speed * 6));

      // Auto perspective camera follow
      const camYaw = inputState.yaw;
      if (CFG.cameraView === 'First-Person') {
        _camGoal.set(hero.position.x, hero.position.y + 1.85, hero.position.z);
        _lookGoal.set(hero.position.x - Math.sin(camYaw) * 8, hero.position.y + 1.5, hero.position.z - Math.cos(camYaw) * 8);
      } else if (CFG.cameraView === 'Isometric 3D') {
        _camGoal.set(hero.position.x + 12, hero.position.y + 13, hero.position.z + 12);
        _lookGoal.set(hero.position.x, hero.position.y + 1.0, hero.position.z);
      } else {
        const dist = CFG.cameraView === 'Chase Cam' ? 7.8 : 6.4;
        _camGoal.set(
          hero.position.x + Math.sin(camYaw) * dist,
          hero.position.y + 2.6 + inputState.pitch * 3.2,
          hero.position.z + Math.cos(camYaw) * dist
        );
        _lookGoal.set(hero.position.x, hero.position.y + 1.25, hero.position.z);
      }
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 8, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 8, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 8, dt);
      camera.lookAt(_lookGoal);
    }

    function tick() {
      const dt = Math.min(clock.getDelta(), 0.05);
      stepSimulation(dt);
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();
  </script>
</body>
</html>`;
}

// src/utils/directCodeRunner.ts
function extractDirectTypedCode(rawInput, preferredEngine = "threejs") {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) {
    return { detected: false, kind: "none", html: "", files: [], title: "" };
  }
  const fenceMatch = /^```(?:html|htm|js|javascript|python|py|lua|luau|cs|csharp)?\s*\n([\s\S]*?)\n?```$/i.exec(
    trimmed
  );
  const code = (fenceMatch ? fenceMatch[1] : trimmed).trim();
  if (/^\s*(?:<!doctype\s+html|<html[\s>])/i.test(code) || /<(?:script|canvas|style|body|div|svg|button|h[1-6])[\s>]/i.test(code) && /<\/(?:script|html|body|div|svg|button|h[1-6])>/i.test(code)) {
    const isFullDoc = /<!doctype\s+html|<html[\s>]/i.test(code);
    const fullHtml = isFullDoc ? code : `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Custom Typed Build</title>
</head>
<body style="margin:0;background:#090d16;color:#f8fafc;font-family:system-ui,sans-serif;">
${code}
</body>
</html>`;
    const titleMatch = /<title>([^<]{1,64})<\/title>/i.exec(fullHtml);
    return {
      detected: true,
      kind: "html",
      html: fullHtml,
      files: [{ path: "index.html", language: "html", content: fullHtml }],
      title: titleMatch?.[1]?.trim() || "Custom Typed Build"
    };
  }
  if (/(?:THREE\.Scene|THREE\.WebGLRenderer|new\s+THREE\.|document\.createElement\(['"]canvas['"]\)|getContext\(['"](?:2d|webgl2?)['"]\)|import\s+\*\s+as\s+THREE)/.test(
    code
  ) && code.split("\n").length >= 3) {
    const usesEsImport = /^\s*import\s+/m.test(code);
    const wrappedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Custom 3D Script</title>
  <style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#090d16;}</style>
  ${usesEsImport ? `<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.170.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.170.0/examples/jsm/"}}</script>` : `<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>`}
</head>
<body>
<script${usesEsImport ? ' type="module"' : ""}>
${code}
</script>
</body>
</html>`;
    return {
      detected: true,
      kind: "javascript_threejs",
      html: wrappedHtml,
      files: [{ path: "index.html", language: "html", content: wrappedHtml }],
      title: "Custom Typed 3D Script"
    };
  }
  if (/(?:\bimport\s+bpy\b|\bbpy\.ops\.|\bbpy\.context\.)/.test(code)) {
    return {
      detected: true,
      kind: "python_bpy",
      html: "",
      files: [{ path: "scripts/custom_scene.py", language: "python", content: code }],
      title: "Custom Blender Python Script"
    };
  }
  if (/(?:game:GetService\(|Instance\.new\(|RunService\.(?:Heartbeat|RenderStepped))/.test(code)) {
    return {
      detected: true,
      kind: "lua_roblox",
      html: "",
      files: [
        {
          path: "StarterPlayer/StarterPlayerScripts/CustomScript.client.luau",
          language: "lua",
          content: code
        }
      ],
      title: "Custom Roblox Luau Script"
    };
  }
  if (/(?:\busing\s+UnityEngine\b|\bMonoBehaviour\b)/.test(code)) {
    return {
      detected: true,
      kind: "csharp_unity",
      html: "",
      files: [
        {
          path: "Assets/Scripts/CustomController.cs",
          language: inferEngineLanguageFromPath("Assets/Scripts/CustomController.cs", preferredEngine),
          content: code
        }
      ],
      title: "Custom Unity C# Script"
    };
  }
  return { detected: false, kind: "none", html: "", files: [], title: "" };
}

// src/utils/universalProjectEngine.ts
var WEB_APP_KEYWORDS = [
  {
    category: "custom_app",
    subArchetype: "fullstack_app",
    rx: /\b(full[- ]?stack|fullstack|express(?:\s*api)?|sqlite|sql\s*database|database|backend|rest\s*api|crud|api\s*server|booking\s*system|inventory\s*system|crm\s*system|admin\s*panel)\b/i,
    title: "Full-Stack Express & SQLite Studio"
  },
  {
    category: "puzzle",
    subArchetype: "tic_tac_toe",
    rx: /\b(tic[- ]?tac[- ]?toe|noughts and crosses|x and o|zero kata)\b/i,
    title: "Neon Tic-Tac-Toe Arena"
  },
  {
    category: "quiz",
    subArchetype: "memory_match",
    rx: /\b(memory game|memory match|card match|matching cards|flip cards|flash ?cards?)\b/i,
    title: "Memory Card Match Studio"
  },
  {
    category: "quiz",
    subArchetype: "typing_test",
    rx: /\b(typing test|typing speed|wpm test|speed typing|typing game)\b/i,
    title: "Velocity WPM Typing Lab"
  },
  {
    category: "calculator",
    subArchetype: "bmi_calc",
    rx: /\b(bmi|body mass|loan calc|emi calc|age calc|tip calc|gst calc|discount calc)\b/i,
    title: "Smart BMI & Finance Calculator"
  },
  {
    category: "calculator",
    subArchetype: "calculator",
    rx: /\b(calculator|scientific calc|math calc|arithmetic|percentage calc)\b/i,
    title: "Pro Scientific Calculator"
  },
  {
    category: "beatmaker",
    subArchetype: "music_player",
    rx: /\b(music player|mp3 player|audio player|spotify|playlist|song player)\b/i,
    title: "NEXORA Wave Music Player"
  },
  {
    category: "beatmaker",
    subArchetype: "piano",
    rx: /\b(piano|keyboard synth|synthesizer|melody pad|chord pad)\b/i,
    title: "NEXORA Web Piano & Synth"
  },
  {
    category: "beatmaker",
    subArchetype: "beatmaker",
    rx: /\b(beat ?maker|drum ?machine|sequencer|music maker|audio studio|looper|beat studio|midi|dj)\b/i,
    title: "NEXORA Beat Sequencer Studio"
  },
  {
    category: "drawing",
    subArchetype: "drawing",
    rx: /\b(drawing|sketch ?pad|paint app|whiteboard|pixel art|canvas studio|doodle|brush)\b/i,
    title: "Creative Canvas & Sketch Studio"
  },
  {
    category: "photo_editor",
    subArchetype: "photo_editor",
    rx: /\b(photo ?editor|image editor|filter studio|color grad(?:ing|er)|retouch)\b/i,
    title: "Studio Photo Filter Lab"
  },
  {
    category: "password_gen",
    subArchetype: "color_studio",
    rx: /\b(color picker|color palette|palette generator|gradient generator|hex color)\b/i,
    title: "Chroma Color & Gradient Studio"
  },
  {
    category: "timer",
    subArchetype: "clock_app",
    rx: /\b(world clock|digital clock|analog clock|clock app|alarm clock)\b/i,
    title: "World Clock & Precision Alarm"
  },
  {
    category: "timer",
    subArchetype: "timer",
    rx: /\b(timer|pomodoro|stopwatch|countdown|interval clock|alarm)\b/i,
    title: "Focus Pomodoro & Stopwatch"
  },
  {
    category: "quiz",
    subArchetype: "quiz",
    rx: /\b(quiz|trivia|exam prep|mcq|test app|study game)\b/i,
    title: "Interactive Knowledge Quiz"
  },
  {
    category: "notes",
    subArchetype: "notes",
    rx: /\b(notes? app|markdown|journal|diary|notebook|memo pad|writing app|rich text)\b/i,
    title: "Markdown Notes & Journal"
  },
  {
    category: "converter",
    subArchetype: "converter",
    rx: /\b(converter|unit convert|currency|temperature|weight|length|exchange rate)\b/i,
    title: "Universal Unit & Currency Converter"
  },
  {
    category: "password_gen",
    subArchetype: "password_gen",
    rx: /\b(password|keygen|passphrase|qr|hash)\b/i,
    title: "Password & Security Studio"
  },
  {
    category: "dashboard",
    subArchetype: "weather",
    rx: /\b(weather|forecast|climate|temperature tracker)\b/i,
    title: "Weather & Forecast Workspace"
  },
  {
    category: "dashboard",
    subArchetype: "fitness",
    rx: /\b(workout|fitness|calorie|gym|step counter|health log|exercise|diet)\b/i,
    title: "Fitness & Workout Logbook"
  },
  {
    category: "todo",
    subArchetype: "kanban",
    rx: /\b(kanban|sprint board|project board|workflow)\b/i,
    title: "Kanban Project Board"
  },
  {
    category: "custom_app",
    subArchetype: "portfolio_site",
    rx: /\b(portfolio|landing page|restaurant|cafe|e-?commerce|online store|shop website|agency website|blog website|resume website|company website|web ?site)\b/i,
    title: "Interactive Showcase Website"
  },
  {
    category: "dashboard",
    subArchetype: "dashboard",
    rx: /\b(dashboard|analytics|metrics|finance|budget|expense|sales|income tracker)\b/i,
    title: "Analytics & Budget Tracker"
  },
  {
    category: "todo",
    subArchetype: "todo",
    rx: /\b(to-?do|todo|task list|checklist|planner|productivity|reminder|habit|shopping list|grocery|calendar)\b/i,
    title: "Productivity Task Hub"
  }
];
var MULTILINGUAL_LEXICON = [
  // Hindi / Hinglish / Urdu
  [/(?:जीटीए|\bgta\b|चोर\s*पुलिस|गैंगस्टर|माफिया|गुंडा|\bcrime city\b|\bdesi crime\b|\bgunda\b|\bchor\s*police\b|\bshahar\b|\bshehar\b|\bsheher\b)/i, " open_world_gta gangster crime city sandbox game "],
  [/(?:गाड़ी|कार|रेसिंग|बाइक|मोटरसाइकिल|ट्रक|\bgaadi\b|\bgadi\b|\bauto\s*rickshaw\b|\btez\s*daud\b|\bchala(?:na|o|ne)\b)/i, " supercar racing car highway game "],
  [/(?:टैंक|तोप|गोला|\btank\b|\bartillery\b)/i, " tank_war armored tank warfare game "],
  [/(?:माइनक्राफ्ट|ब्लॉक|ब्लाक|\bminecraft\b|\bvoxel\b)/i, " voxel_sandbox minecraft block builder game "],
  [/(?:बंदूक|गोली|शूटर|लड़ाई|तलवार|जंग|फौजी|\bbandook\b|\bgoli\b|\bgoliyan\b|\bladai\b|\btalwar\b|\byudh\b|\bkushti\b)/i, " shooter gun combat fighting game "],
  [/(?:ग्रैनी|भूत|चुड़ैल|डरावना|खौफ|\bbhoot\b|\bchudail\b|\bdarawna\b|\bgranny\b)/i, " horror_survival haunted escape game "],
  [/(?:ज़ॉम्बी|राक्षस|जंगल|बचाव|डायनासोर|ड्रैगन|\brakshas\b|\bjungle\b|\bzinda\b|\bsher\b|\bdragon\b|\bdino)/i, " zombie survival monster forest game "],
  [/(?:क्रिकेट|बैट|बॉल|विकेट|\bcricket\b|\bipl\b)/i, " cricket sports stadium game "],
  [/(?:फुटबॉल|बास्केटबॉल|मैच|गोल|\bmaidan\b|\bkhel\b)/i, " soccer football sports stadium game "],
  [/(?:नाव|जहाज|समुंदर|पानी|\bnaav\b|\bsamundar\b|\bpirate\b)/i, " boat ship coastal simulator game "],
  [/(?:हवाई\s*जहाज|विमान|रॉकेट|अंतरिक्ष|असमान|\bhawai\s*jahaz\b|\bviman\b|\bantariksh\b)/i, " flight plane space jet simulator game "],
  [/(?:सांप|\bsaanp\b|\bsaap\b)/i, " snake 2d arcade game "],
  [/(?:उड़ने|चिड़िया|पक्षी|udna|chidiya)/i, " flappy bird 2d game "],
  [/(?:कैलकुलेटर|हिसाब|जोड़|hisab|ganit)/i, " calculator web app "],
  [/(?:पियानो|संगीत|गाना|डीजे|sangeet|gaana|baja)/i, " piano beatmaker music web app "],
  [/(?:नोट्स|डायरी|लिखना|likhna|khata)/i, " notes journal markdown web app "],
  [/(?:घड़ी|टाइमर|समय|alram|ghadi|samay)/i, " timer pomodoro stopwatch web app "],
  [/(?:मौसम|बारिश|तापमान|mausam|tapman)/i, " weather forecast web app "],
  [/(?:जिम|कसरत|व्यायाम|फिटनेस|kasrat|vyayam)/i, " workout fitness calorie tracker web app "],
  [/(?:चित्र|पेंटिंग|ड्राइंग|tasveer|chitra)/i, " drawing canvas sketch web app "],
  [/(?:गेम|खेल|बनाओ|बनाएं|banavo|banao|khelo)/i, " playable game "],
  [/(?:ऐप|एप्प|वेबसाइट)/i, " web app "],
  [/(?:रात|अंधेरा|नियॉन|raat|andhera)/i, " neon night "],
  [/(?:दिन|धूप|धुप|dhoop)/i, " daylight sunny "],
  [/(?:बारिश|बरसात|barsaat)/i, " rain weather "],
  // Spanish & Portuguese
  [/(?:ciudad\s*abierta|crimen|pandilla|ladron|mafia|mundo\s*abierto)/i, " open_world_gta crime city sandbox game "],
  [/(?:coche|carro|auto|carreras|carrera|moto|conducir|corrida)/i, " car racing supercar game "],
  [/(?:disparos|pistola|tiroteo|guerra|armas|lucha|pelea|espada|luta|tiro)/i, " shooter combat fighting game "],
  [/(?:zombis|zumbis|supervivencia|bosque|monstruo|terror|floresta)/i, " zombie survival horror game "],
  [/(?:futbol|futebol|baloncesto|partido|deporte)/i, " soccer football sports game "],
  [/(?:avion|nave|espacio|espaco|cohete|volar)/i, " flight plane space shooter game "],
  [/(?:serpiente|cobra)/i, " snake 2d game "],
  [/(?:calculadora)/i, " calculator web app "],
  [/(?:notas|diario)/i, " notes markdown web app "],
  [/(?:temporizador|reloj|relogio)/i, " timer stopwatch web app "],
  [/(?:clima|tiempo|tempo)/i, " weather forecast web app "],
  [/(?:musica|bateria|piano|cancion)/i, " beatmaker piano music web app "],
  [/(?:dibujo|dibujar|pintar|desenho)/i, " drawing paint web app "],
  [/(?:juego|jugar|jogo)/i, " playable game "],
  [/(?:aplicacion|aplicativo)/i, " web app "],
  // French / German / Indonesian / Turkish / Arabic romanized
  [/(?:voiture|course|bagnole|rennwagen|rennspiel|balap\s*mobil|araba\s*yarisi)/i, " car racing supercar game "],
  [/(?:ville\s*ouverte|kota\s*terbuka|suc\s*sehri)/i, " open_world_gta crime city sandbox game "],
  [/(?:tir|guerre|epee|kampf|schiessen|tembak|perang|savas)/i, " shooter combat fighting game "],
  [/(?:calculatrice|rechner|kalkulator|hesap\s*makinesi)/i, " calculator web app "],
  [/(?:meteo|wetter|cuaca|hava\s*durumu)/i, " weather forecast web app "],
  [/(?:jeu|spiel|permainan|oyun)/i, " playable game "]
];
function normalizeMultilingualPrompt(prompt) {
  const raw = (prompt || "").trim();
  if (!raw) return "";
  let semanticTail = "";
  for (const [rx, tokens] of MULTILINGUAL_LEXICON) {
    if (rx.test(raw)) {
      semanticTail += tokens;
    }
  }
  return `${raw} ${semanticTail}`.toLowerCase().replace(/\s+/g, " ").trim();
}
var GAME_KEYWORDS = [
  {
    category: "puzzle",
    subArchetype: "snake",
    rx: /\b(snake|serpent|slither|worm)\b/i,
    title: "Neon Venom Snake"
  },
  {
    category: "runner",
    subArchetype: "flappy",
    rx: /\b(flappy|flap|bird fly|jetpack fly)\b/i,
    title: "Sky Wing Flappy Rush"
  },
  {
    category: "puzzle",
    subArchetype: "brick_breaker",
    rx: /\b(brick ?breaker|breakout|arkanoid|pong|paddle ball)\b/i,
    title: "Hyper Brick Breaker"
  },
  {
    category: "sandbox",
    subArchetype: "open_world_gta",
    rx: /\b(open_world_gta|gta(?:\s*[vvi0-9]+)?|grand\s*theft(?:\s*auto)?|vice\s*city|san\s*andreas|crime\s*city|desi\s*crime|gangster|mafia|free\s*roam\s*city|city\s*sandbox|chor\s*police|open[- ]?world\s*(?:city|action|crime|game))\b/i,
    title: "Neon Vice Open World"
  },
  {
    category: "sandbox",
    subArchetype: "voxel_sandbox",
    rx: /\b(voxel_sandbox|minecraft|voxel|block\s*craft|block\s*builder|craft\s*world|cube\s*world|mine\s*and\s*build|block\s*world)\b/i,
    title: "Voxel Craft 3D World"
  },
  {
    category: "racing",
    subArchetype: "supercar",
    rx: /\b(rac(?:e|ing)|drift|car|supercar|formula|f1|kart|rally|highway|traffic|motorcycle|motorbike|superbike|bike|ducati|harley|ktm|driving|open[- ]world driv|lamborghini|ferrari|bugatti|porsche|supra|mustang|bmw|thar)\b/i,
    title: "Apex Supercar Circuit"
  },
  {
    category: "shooter",
    subArchetype: "tank_war",
    rx: /\b(tank_war|tank|panzer|artillery|armored\s*war|world\s*of\s*tanks|battle\s*tank)\b/i,
    title: "Iron Vanguard Tank War"
  },
  {
    category: "shooter",
    subArchetype: "fps_shooter",
    rx: /\b(fps|first[- ]?person shoot|sniper|call of duty|valorant|counter[- ]?strike|free\s*fire|pubg|bgmi|halo|doom)\b/i,
    title: "Vanguard FPS Tactical Strike"
  },
  {
    category: "shooter",
    subArchetype: "space_shooter",
    rx: /\b(space invader|starfighter|galaga|space shoot|alien shoot|galaxy shoot|star wars|spaceship)\b/i,
    title: "Starfighter Orbital Strike"
  },
  {
    category: "shooter",
    subArchetype: "shooter_2d",
    rx: /\b(shoot(?:er|ing)?|tps|gun|blaster|laser|battle royale|combat|turret|warfare)\b/i,
    title: "Vanguard Combat Strike"
  },
  {
    category: "survival",
    subArchetype: "horror_survival",
    rx: /\b(horror_survival|horror|granny|fnaf|backrooms|slender|haunted|ghost|nightmare|scary|escape\s*house|monster\s*house)\b/i,
    title: "Midnight Manor Escape"
  },
  {
    category: "survival",
    subArchetype: "zombie_survival",
    rx: /\b(zombie|undead|apocalypse|monster|dinosaur|t-?rex|trex|raptor|dragon|wyvern|surviv(?:al|e)|island|forest|craft|horde|wilderness)\b/i,
    title: "Dawn Horizon Survival"
  },
  {
    category: "runner",
    subArchetype: "parkour",
    rx: /\b(endless runner|runner|parkour|subway(?:\s*surfer)?|temple(?:\s*run)?|rooftop|vault|dash|sprint|obstacle|obby|spider[- ]?man|spiderman|web[- ]?swing)\b/i,
    title: "Skyline Vault Parkour"
  },
  {
    category: "fighting",
    subArchetype: "knight_duel",
    rx: /\b(fight(?:ing|er)?|duel|brawl|arena|gladiator|knight|sword|samurai|ninja|martial|boxing|karate|superhero|batman|iron\s?man|superman|avengers|hero|wwe)\b/i,
    title: "Titan Arena Combat"
  },
  {
    category: "sports",
    subArchetype: "cricket",
    rx: /\b(cricket|ipl|batting|wicket)\b/i,
    title: "Pro Stadium Cricket"
  },
  {
    category: "sports",
    subArchetype: "soccer",
    rx: /\b(soccer|football|fifa|goal|penalty|world cup|premier league)\b/i,
    title: "Pro Stadium Football"
  },
  {
    category: "sports",
    subArchetype: "basketball",
    rx: /\b(sport|basketball|nba|dunk|tennis|golf|hockey|baseball|bowling)\b/i,
    title: "Champions Stadium Pro"
  },
  {
    category: "simulator",
    subArchetype: "flight_sim",
    rx: /\b(simulat(?:or|ion)|flight|pilot|plane|jet|airplane|helicopter|chopper|rocket|tycoon|farm|truck|train|locomotive|boat|ship|pirate)\b/i,
    title: "Aero Flight & World Sim"
  },
  {
    category: "platformer",
    subArchetype: "platformer_2d",
    rx: /\b(platformer|side[- ]?scroller|jump|mario|ledge|coin collect|sonic)\b/i,
    title: "Horizon Jump Obby"
  },
  {
    category: "puzzle",
    subArchetype: "maze_puzzle",
    rx: /\b(puzzle|maze|labyrinth|match|tile|logic|memory|tetris|sudoku|sokoban|riddle|chess)\b/i,
    title: "Prism Labyrinth 3D"
  },
  {
    category: "sandbox",
    subArchetype: "sandbox_world",
    rx: /\b(sandbox|open[- ]world|explore|builder|world|playground|free roam|roblox)\b/i,
    title: "Infinite Horizon Sandbox"
  }
];
var APP_CATEGORIES = /* @__PURE__ */ new Set([
  "calculator",
  "todo",
  "drawing",
  "beatmaker",
  "photo_editor",
  "dashboard",
  "timer",
  "quiz",
  "notes",
  "converter",
  "password_gen",
  "custom_app"
]);
function isWebAppCategory(cat) {
  return APP_CATEGORIES.has(cat);
}
var STOP_WORDS = /* @__PURE__ */ new Set([
  "make",
  "build",
  "create",
  "generate",
  "design",
  "write",
  "develop",
  "app",
  "webapp",
  "website",
  "game",
  "play",
  "playable",
  "ultra",
  "realistic",
  "real",
  "threejs",
  "three",
  "canvas",
  "html",
  "html5",
  "with",
  "that",
  "this",
  "from",
  "into",
  "for",
  "and",
  "the",
  "a",
  "an",
  "please",
  "want",
  "like",
  "studio",
  "pro",
  "mode",
  "using"
]);
function extractPromptKeywords(prompt) {
  const words = (prompt || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 6);
}
function deriveNiceTitle(prompt, fallback) {
  const cleaned = prompt.replace(
    /^(?:(?:please|can you|i want to|make me|build me|build|create|make|generate|design|an?|the|with|ultra[- ]?realistic|3d|2d|web\s?app)\s+)+/i,
    ""
  ).replace(/\b(please|right now|for me)\b/gi, "").replace(/(?:बनाओ|बनाएं|banavo|banao)\s*$/iu, "").replace(/[^\p{L}\p{M}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  const words = cleaned.split(" ").filter(Boolean).slice(0, 5);
  while (words.length > 2 && /^(in|on|at|with|for|of|by|to|from|and|the|a|an)$/i.test(words[words.length - 1])) {
    words.pop();
  }
  if (words.length === 0) return fallback;
  if (words.length === 1 && words[0].length < 3) return fallback;
  const result = words.map((w) => {
    if (/^(gta|fps|tps|ai|vr|ar|f1|nba|fifa|rpg|3d|2d)$/i.test(w)) return w.toUpperCase();
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(" ");
  if (/^GTA(?:\s+[0-9]+)?$/i.test(result)) {
    return `${result} Open-World City`;
  }
  return result;
}
function detectColorPreference(lower, prevPrimary, prevAccent) {
  if (/\b(red|crimson|ferrari|scarlet|flame|spider)\b/.test(lower)) {
    return { primaryColor: "#dc2626", accentColor: "#f59e0b" };
  }
  if (/\b(gold|golden|royal|amber|luxury|watch|jewelry|fragrance|couture)\b/.test(lower)) {
    return { primaryColor: "#b45309", accentColor: "#eab308" };
  }
  if (/\b(emerald|green|forest|nature|jade|zombie|football|soccer|botanical|spa|wellness|organic|yoga|tea)\b/.test(lower)) {
    return { primaryColor: "#15803d", accentColor: "#84cc16" };
  }
  if (/\b(purple|violet|magenta|synthwave|cyber|music|audio|studio)\b/.test(lower)) {
    return { primaryColor: "#7c3aed", accentColor: "#22d3ee" };
  }
  if (/\b(orange|sunset|tangerine|desert|mars|basketball|restaurant|cafe|coffee|bakery|bistro|pizza|food|kitchen|dining)\b/.test(lower)) {
    return { primaryColor: "#c2410c", accentColor: "#f59e0b" };
  }
  if (/\b(architect|brutalist|editorial|gallery|real estate|minimal|portfolio|agency)\b/.test(lower)) {
    return { primaryColor: "#e11d48", accentColor: "#fb7185" };
  }
  if (/\b(cyan|blue|cobalt|ice|ocean)\b/.test(lower)) {
    return { primaryColor: "#0284c7", accentColor: "#38bdf8" };
  }
  return {
    primaryColor: prevPrimary || "#2563eb",
    accentColor: prevAccent || "#06b6d4"
  };
}
function detectThemeMode(lower, isApp, category, subArchetype, prevTheme) {
  if (/\b(light theme|light mode|white ui|clean light|paper|minimal|swiss|bakery|cafe|bistro|spa|wellness|yoga|organic)\b/.test(lower)) {
    return "studio_light";
  }
  if (/\b(dark mode|dark theme|obsidian|studio dark|luxury|watch|fragrance)\b/.test(lower)) {
    return "studio_dark";
  }
  if (/\b(neon|night|midnight|dark cyberpunk|cyberpunk|cyber|horror|zombie|space|galaxy|mars|synthwave|sci-?fi|futuristic)\b/.test(lower)) {
    return /\b(cyber|space|galaxy|sci-?fi|futuristic|fps|shooter)\b/.test(lower) ? "cyber" : "neon_night";
  }
  if (/\b(sunset|golden hour|dusk|evening|desert|canyon|vice\s*city|miami|samurai|gladiator|colosseum)\b/.test(lower)) {
    return "sunset";
  }
  if (/\b(daylight|sunny|bright|outdoor|beach|island|tropical|stadium|soccer|football|park|cricket)\b/.test(lower)) {
    return "daylight";
  }
  if (/\b(emerald|forest|jungle|dino|dragon|survival|minecraft|voxel)\b/.test(lower)) {
    return "emerald";
  }
  if (prevTheme) return prevTheme;
  if (isApp) {
    if (subArchetype === "beatmaker" || subArchetype === "piano" || subArchetype === "music_player" || subArchetype === "drawing" || subArchetype === "photo_editor" || subArchetype === "timer" || subArchetype === "clock_app" || subArchetype === "quiz" || subArchetype === "typing_test" || subArchetype === "tic_tac_toe" || subArchetype === "memory_match" || subArchetype === "color_studio" || subArchetype === "fitness") {
      return "studio_dark";
    }
    if (subArchetype === "portfolio_site") {
      if (/\b(tech|saas|cyber|gaming|audio|fintech|store|shop|sneaker|boutique)\b/.test(lower)) {
        return "studio_dark";
      }
      return "studio_light";
    }
    return "studio_light";
  }
  if (subArchetype === "open_world_gta" || subArchetype === "knight_duel") return "sunset";
  if (subArchetype === "fps_shooter" || subArchetype === "space_shooter" || subArchetype === "shooter_2d") return "cyber";
  if (subArchetype === "zombie_survival" || subArchetype === "horror_survival") return "neon_night";
  if (subArchetype === "tank_war") return "sunset";
  if (category === "survival" || subArchetype === "voxel_sandbox") return "emerald";
  return "daylight";
}
function detectWorldBiome(lower, category, subArchetype) {
  if (/\b(space|mars|moon|galaxy|orbit|planet|cosmos|starship|alien)\b/.test(lower) || subArchetype === "space_shooter") {
    return "space";
  }
  if (/\b(snow|winter|ice|arctic|glacier|blizzard|mountain peak|ski)\b/.test(lower)) {
    return "snow_peak";
  }
  if (/\b(beach|island|ocean|sea|coast|coastal|tropical|water|boat|pirate|ship|vice\s*city|miami)\b/.test(lower)) {
    return "coastal";
  }
  if (/\b(desert|sand|dune|canyon|egypt|pyramid|army|military)\b/.test(lower) || subArchetype === "tank_war") {
    return "desert";
  }
  if (/\b(stadium|pitch|field|soccer|football|basketball|court|match|cricket)\b/.test(lower) || category === "sports") {
    return "stadium";
  }
  if (/\b(colosseum|arena|gladiator|dojo|knight|medieval|castle|samurai|ninja)\b/.test(lower) || category === "fighting") {
    return "colosseum";
  }
  if (/\b(forest|jungle|woods|park|nature|trees|dino|dinosaur|dragon)\b/.test(lower)) {
    return "forest";
  }
  if (/\b(cyber|neon grid|matrix|synthwave|tron|sci-?fi|futuristic|fps|sniper|valorant|halo)\b/.test(lower)) {
    return "cyber_grid";
  }
  if (/\b(zombie|survival|minecraft|voxel)\b/.test(lower) || category === "survival" || subArchetype === "voxel_sandbox") {
    return "forest";
  }
  if (/\b(city|street|highway|town|rooftop|urban|traffic|subway)\b/.test(lower) || category === "racing" || category === "runner") {
    return "city";
  }
  return "city";
}
function isIncrementalTweakPrompt(prompt, prevState) {
  if (!prevState) return false;
  const raw = (prompt || "").trim();
  const lower = normalizeMultilingualPrompt(raw);
  if (!lower) return true;
  if (/\b(new game|another game|different game|start over|reset game|from scratch|naya game|dusra game|new app|another app|different app|new website|instead of this)\b/i.test(
    lower
  ) || /\b(make a new|build a new|create a new)\b/i.test(lower)) {
    return false;
  }
  const matchedApp = WEB_APP_KEYWORDS.find((k) => k.rx.test(lower));
  const matchedGame = GAME_KEYWORDS.find((k) => k.rx.test(lower));
  const prevWasApp = isWebAppCategory(prevState.category);
  const explicitUpgradeIntent = /\b(upgrade|update|improve|enhance|modify|tweak|patch|fix|polish|badhao|sudhar|udgrade|upgarde|better graphics|more realistic|realistic|graphics|add|include|enable|switch|change|make it|increase|reduce|more|less|apply|set|turn on|toggle|isme|iss game|this game|current game|yeh game|ye game|dal do|laga do|jodo)\b/i.test(
    lower
  );
  if (explicitUpgradeIntent) {
    if (matchedApp && !prevWasApp && !/\b(hud|scoreboard|timer|shop|garage|dashboard)\b/.test(lower)) {
      return false;
    }
    if (matchedGame && prevWasApp) {
      return false;
    }
    return true;
  }
  if (matchedApp && (matchedApp.category !== prevState.category || matchedApp.subArchetype !== prevState.subArchetype)) {
    return false;
  }
  if (matchedGame && (matchedGame.category !== prevState.category || matchedGame.subArchetype !== prevState.subArchetype)) {
    return false;
  }
  const subjectTokenMatch = lower.match(
    /\b(dragon|dinosaur|trex|t-rex|bike|motorcycle|ducati|pirate|ship|boat|train|spiderman|spider-man|batman|ironman|cricket|football|soccer|zombie|granny|minecraft|gta|tank|helicopter|lamborghini|ferrari|knight|samurai|ninja|calculator|weather|piano|beatmaker|music|fitness|workout|timer|pomodoro|clock|quiz|notes|converter|password|portfolio|restaurant|tic|memory|typing|palette|kanban|fullstack|full-stack|express|sqlite|database|backend)\b/
  );
  if (subjectTokenMatch && !(prevState.rawPrompt || "").toLowerCase().includes(subjectTokenMatch[1])) {
    return false;
  }
  const words = raw.toLowerCase().split(/\s+/);
  const modifierOnlyRx = /\b(rain|snow|mist|fog|night|sunset|daylight|dark mode|light mode|faster|turbo|speed|shake|combo|multiplier|boost|trail|particle|neon|crimson|emerald|purple|gold|more rival|hardcore|camera|first-person|third-person|isometric)\b/;
  if (words.length <= 8 && modifierOnlyRx.test(lower) && !matchedApp && !matchedGame) {
    return true;
  }
  return false;
}
function parseUniversalPrompt(prompt, engine, mode, difficulty, prevState) {
  const text = (prompt || "").trim();
  const lower = normalizeMultilingualPrompt(text);
  const incremental = isIncrementalTweakPrompt(text, prevState);
  const matchedApp = WEB_APP_KEYWORDS.find((k) => k.rx.test(lower));
  const matchedGame = GAME_KEYWORDS.find((k) => k.rx.test(lower));
  const explicitNewAppIntent = /\b(web ?app|website|site|landing page|dashboard|tracker|manager|planner|tool|utility|calculator|converter|journal|notes app|portfolio|store|shop|crm|kanban|calendar|form|resume|blog|menu|clock|alarm|player|picker|generator)\b/i.test(
    lower
  ) && !matchedGame;
  const explicitNewGameIntent = Boolean(matchedGame) || /\b(game|3d game|2d game|arcade|playable|boss fight|parkour|obby|level|enemy|enemies|monsters|bullets|weapons|race car)\b/i.test(
    lower
  );
  let category;
  let subArchetype;
  let fallbackTitle;
  if (incremental && prevState) {
    category = prevState.category;
    subArchetype = prevState.subArchetype || (isWebAppCategory(prevState.category) ? "custom_app" : "supercar");
    fallbackTitle = prevState.title;
  } else if (matchedApp && (matchedApp.subArchetype === "tic_tac_toe" || matchedApp.subArchetype === "memory_match" || matchedApp.subArchetype === "typing_test") && !/\b3d\b/.test(lower)) {
    category = matchedApp.category;
    subArchetype = matchedApp.subArchetype;
    fallbackTitle = matchedApp.title;
  } else if (matchedGame && !matchedApp) {
    category = matchedGame.category;
    subArchetype = matchedGame.subArchetype;
    fallbackTitle = matchedGame.title;
  } else if (matchedApp && !matchedGame) {
    category = matchedApp.category;
    subArchetype = matchedApp.subArchetype;
    fallbackTitle = matchedApp.title;
  } else if (matchedGame && matchedApp) {
    if (mode === "webapp" || engine === "webapp" || /\b(app|website|tool|board|tracker)\b/.test(lower)) {
      category = matchedApp.category;
      subArchetype = matchedApp.subArchetype;
      fallbackTitle = matchedApp.title;
    } else {
      category = matchedGame.category;
      subArchetype = matchedGame.subArchetype;
      fallbackTitle = matchedGame.title;
    }
  } else if (explicitNewGameIntent) {
    category = /\b(fly|plane|jet)\b/.test(lower) ? "simulator" : /\b(sword|fight|hero|monster)\b/.test(lower) ? "fighting" : /\b(2d|arcade)\b/.test(lower) ? "shooter" : "sandbox";
    subArchetype = category === "simulator" ? "flight_sim" : category === "fighting" ? "knight_duel" : category === "shooter" ? "shooter_2d" : "sandbox_world";
    fallbackTitle = deriveNiceTitle(text, "NEXORA Interactive Adventure");
  } else if (mode === "webapp" || engine === "webapp" || explicitNewAppIntent) {
    category = "custom_app";
    subArchetype = /\b(website|site|landing|portfolio|agency|shop|store|cafe|restaurant|blog|resume)\b/.test(lower) ? "portfolio_site" : "custom_app";
    fallbackTitle = deriveNiceTitle(text, "Custom Interactive Workspace");
  } else {
    category = mode === "game2d" || engine === "canvas2d" ? "shooter" : "sandbox";
    subArchetype = mode === "game2d" || engine === "canvas2d" ? "shooter_2d" : "sandbox_world";
    fallbackTitle = deriveNiceTitle(text, "Horizon 3D World");
  }
  const asksFullStack = !matchedGame && (subArchetype === "fullstack_app" || /\b(full[- ]?stack|fullstack|express(?:\s*api)?|sqlite|database|backend|rest\s*api|crud|api\s*server)\b/i.test(
    lower
  ));
  if (asksFullStack) {
    category = "custom_app";
    subArchetype = "fullstack_app";
  }
  const isApp = isWebAppCategory(category) || subArchetype === "tic_tac_toe" || asksFullStack;
  const asks2D = !isApp && (/\b(2d|top-?down|side[- ]?scroller|pixel)\b/.test(lower) || subArchetype === "snake" || subArchetype === "flappy" || subArchetype === "brick_breaker" || subArchetype === "pong");
  const asksBlender = !isApp && /\b(blender|bpy|python 3d)\b/.test(lower);
  const asksVideo3D = !isApp && /\b(3d video|cutscene|animated movie|animated video|cinematic film)\b/.test(lower);
  let resolvedKind;
  if (isApp) {
    resolvedKind = "webapp";
  } else if ((mode === "video3d" || asksVideo3D) && !explicitNewGameIntent && !/\b(playable|2d|web ?app)\b/.test(lower)) {
    resolvedKind = "video3d";
  } else if ((mode === "game2d" || engine === "canvas2d" || asks2D) && !/\b3d\b/.test(lower)) {
    resolvedKind = "game2d";
  } else {
    resolvedKind = "game";
  }
  if (resolvedKind !== "game2d" && subArchetype !== "tic_tac_toe") {
    if (subArchetype === "shooter_2d") {
      subArchetype = /\b(space|alien|galaxy|star)\b/.test(lower) ? "space_shooter" : "fps_shooter";
    } else if (subArchetype === "platformer_2d") {
      subArchetype = "parkour";
    }
  }
  let resolvedEngine;
  if (isApp) {
    resolvedEngine = "webapp";
  } else if (resolvedKind === "game2d") {
    resolvedEngine = "canvas2d";
  } else if (engine === "blender" || asksBlender) {
    resolvedEngine = "blender";
  } else {
    resolvedEngine = "threejs";
  }
  const isFreshTopic = !incremental;
  const title = isFreshTopic ? text.length >= 3 ? deriveNiceTitle(text, fallbackTitle) : fallbackTitle : prevState?.title || fallbackTitle;
  const themeMode = detectThemeMode(
    lower,
    isApp,
    category,
    subArchetype,
    incremental ? prevState?.themeMode : void 0
  );
  const colors = detectColorPreference(
    lower,
    incremental ? prevState?.primaryColor : void 0,
    incremental ? prevState?.accentColor : void 0
  );
  const explicitBiomeMentioned = /\b(space|galaxy|mars|moon|asteroid|snow|winter|ice|arctic|glacier|beach|island|ocean|sea|coast|desert|sand|dune|stadium|pitch|colosseum|arena|dojo|forest|jungle|woods|cyber|neon grid|matrix|city|street|highway|urban)\b/.test(
    lower
  );
  const worldBiome = incremental && prevState?.worldBiome && !explicitBiomeMentioned ? prevState.worldBiome : detectWorldBiome(lower, category, subArchetype);
  let weather = incremental ? prevState?.weather || "clear" : "clear";
  if (/\b(rain|storm|wet|puddle|drizzle)\b/.test(lower)) weather = "rain";
  else if (/\b(snow|blizzard|winter|frost)\b/.test(lower)) weather = "snow";
  else if (/\b(mist|fog|volumetric|haze|atmospheric)\b/.test(lower)) weather = "mist";
  else if (/\b(clear sky|no rain|sunny)\b/.test(lower)) weather = "clear";
  const baseSpeed = difficulty === "Hardcore" ? 28 : difficulty === "Relaxed" ? 18 : 23;
  const speedBoost = /\b(faster|speed|turbo|hyper|extreme|nitro)\b/.test(lower) ? 5 : 0;
  const playerSpeed = incremental && prevState ? Math.min(40, Math.max(14, prevState.playerSpeed + speedBoost)) : baseSpeed + speedBoost;
  const baseEnemies = difficulty === "Hardcore" ? 9 : difficulty === "Relaxed" ? 4 : 6;
  const extraEnemies = /\b(more enem|more rival|traffic|swarm|horde|wave|boss)\b/.test(lower) ? 3 : 0;
  const enemyCount = incremental && prevState ? Math.min(18, prevState.enemyCount + extraEnemies) : baseEnemies + extraEnemies;
  const hasBoostTrail = incremental && Boolean(prevState?.hasBoostTrail) || /\b(boost|trail|nitro|spark|flame|glow|particle)\b/.test(lower) || category === "racing" || subArchetype === "space_shooter" || subArchetype === "flight_sim";
  const hasCameraShake = incremental && Boolean(prevState?.hasCameraShake) || /\b(shake|impact|recoil|explosion|cinematic)\b/.test(lower);
  const hasComboMultiplier = incremental && Boolean(prevState?.hasComboMultiplier) || /\b(combo|multiplier|streak|rival|score)\b/.test(lower);
  const cameraView = incremental && prevState?.cameraView && !/\b(first[- ]?person|fps|chase|isometric|third[- ]?person)\b/.test(lower) ? prevState.cameraView : subArchetype === "open_world_gta" || subArchetype === "voxel_sandbox" || subArchetype === "tank_war" ? "Third-Person" : subArchetype === "parkour" && !/\b(first[- ]?person|fps)\b/.test(lower) ? "Third-Person" : inferAutoGameCamera(lower || category);
  const upgradesSet = new Set(incremental ? prevState?.upgrades || [] : []);
  if (incremental && prevState && text) {
    upgradesSet.add(text);
  }
  const featuresSet = new Set(incremental ? prevState?.features || [] : []);
  if (weather !== "clear") featuresSet.add(`${weather} weather`);
  if (hasBoostTrail) featuresSet.add("boost trail FX");
  if (hasCameraShake) featuresSet.add("camera shake");
  if (hasComboMultiplier) featuresSet.add("combo multiplier");
  if (resolvedKind === "video3d") featuresSet.add("cinematic orbit cut");
  const promptKeywords = extractPromptKeywords(text);
  return {
    category,
    subArchetype,
    worldBiome,
    kind: resolvedKind,
    engine: resolvedEngine,
    title,
    rawPrompt: text || prevState?.rawPrompt || title,
    promptKeywords: promptKeywords.length > 0 ? promptKeywords : prevState?.promptKeywords || [],
    themeMode: subArchetype === "horror_survival" && !/\b(daylight|sunny|bright)\b/.test(lower) ? "neon_night" : themeMode,
    cameraView,
    difficulty,
    weather,
    primaryColor: colors.primaryColor,
    accentColor: colors.accentColor,
    playerSpeed,
    enemyCount,
    hasBoostTrail,
    hasCameraShake,
    hasComboMultiplier,
    upgrades: Array.from(upgradesSet),
    features: Array.from(featuresSet),
    promptHistory: incremental && prevState ? [...prevState.promptHistory, text].filter(Boolean) : [text].filter(Boolean),
    ...asksFullStack || incremental && prevState?.isFullStack ? { isFullStack: true } : {}
  };
}
function hexToRgbFloatTuple(hex) {
  const clean = (hex || "#2563eb").replace("#", "");
  if (clean.length !== 6) return "(0.15, 0.39, 0.92, 1.0)";
  const r = (parseInt(clean.slice(0, 2), 16) / 255).toFixed(3);
  const g = (parseInt(clean.slice(2, 4), 16) / 255).toFixed(3);
  const b = (parseInt(clean.slice(4, 6), 16) / 255).toFixed(3);
  return `(${r}, ${g}, ${b}, 1.0)`;
}
function synthesizeCompleteBlenderPython(state) {
  const safeTitle = state.title.replace(/["\\]/g, "");
  const primaryTuple = hexToRgbFloatTuple(state.primaryColor);
  const accentTuple = hexToRgbFloatTuple(state.accentColor);
  const isNight = state.themeMode === "neon_night" || state.themeMode === "cyber" || state.themeMode === "studio_dark";
  const skyColor = isNight ? "(0.02, 0.04, 0.10)" : "(0.48, 0.72, 0.94)";
  const sunEnergy = isNight ? "1.8" : "4.5";
  const isRacing = state.category === "racing";
  return `# NEXORA Zero-Credit Studio \u2014 Complete Blender Python (bpy) Scene Script
# Title: ${safeTitle}
# Category: ${state.category} (${state.subArchetype || "3d"}) | Biome: ${state.worldBiome || "city"} | Theme: ${state.themeMode}
# Run inside Blender -> Scripting workspace -> Run Script

import bpy
import math
from mathutils import Vector


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for datablock in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for item in list(datablock):
            if item.users == 0:
                datablock.remove(item)


def make_pbr_material(name, base_color, metallic=0.25, roughness=0.35, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = base_color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Emission Color" in bsdf.inputs and emission is not None:
            bsdf.inputs["Emission Color"].default_value = emission
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def setup_world_and_lighting():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if hasattr(bpy.types, 'ShaderNodeEeveeSpecular') else 'BLENDER_EEVEE'
    scene.frame_start = 1
    scene.frame_end = 240
    scene.render.fps = 30

    world = scene.world or bpy.data.worlds.new("NEXORA_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (*${skyColor}, 1.0)
        bg.inputs[1].default_value = 1.15

    sun_data = bpy.data.lights.new(name="Sun_Key", type='SUN')
    sun_data.energy = ${sunEnergy}
    sun_obj = bpy.data.objects.new(name="Sun_Key", object_data=sun_data)
    scene.collection.objects.link(sun_obj)
    sun_obj.location = (16.0, -18.0, 26.0)
    sun_obj.rotation_euler = (math.radians(48), math.radians(15), math.radians(32))

    rim_data = bpy.data.lights.new(name="Rim_Accent", type='AREA')
    rim_data.energy = 850.0
    rim_data.color = ${accentTuple}[:3]
    rim_obj = bpy.data.objects.new(name="Rim_Accent", object_data=rim_data)
    scene.collection.objects.link(rim_obj)
    rim_obj.location = (-8.0, 10.0, 7.0)
    rim_obj.rotation_euler = (math.radians(65), 0.0, math.radians(-135))


def build_environment(mats):
    bpy.ops.mesh.primitive_plane_add(size=140.0, location=(0.0, 0.0, 0.0))
    ground = bpy.context.active_object
    ground.name = "Ground_Arena"
    ground.data.materials.append(mats["ground"])

    for i in range(12):
        angle = (i / 12.0) * math.tau
        radius = 24.0
        px = math.cos(angle) * radius
        py = math.sin(angle) * radius
        height = 4.5 + (i % 3) * 2.2
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(px, py, height * 0.5))
        pillar = bpy.context.active_object
        pillar.name = f"Landmark_Pillar_{i:02d}"
        pillar.scale = (1.6, 1.6, height)
        bpy.ops.object.modifier_add(type='BEVEL')
        pillar.modifiers["Bevel"].width = 0.08
        pillar.data.materials.append(mats["pillar"])

    for i in range(6):
        ring_y = -18.0 + i * 7.5
        bpy.ops.mesh.primitive_torus_add(
            major_radius=1.1,
            minor_radius=0.14,
            location=(math.sin(i * 0.9) * 4.5, ring_y, 1.8)
        )
        ring = bpy.context.active_object
        ring.name = f"Energy_Ring_{i:02d}"
        ring.rotation_euler = (math.radians(90), 0.0, 0.0)
        ring.data.materials.append(mats["accent"])
        ring.rotation_euler.z = 0.0
        ring.keyframe_insert(data_path="rotation_euler", frame=1)
        ring.rotation_euler.z = math.tau * 2.0
        ring.keyframe_insert(data_path="rotation_euler", frame=240)


def build_hero_assembly(mats):
    hero_root = bpy.data.objects.new("Hero_Root", None)
    bpy.context.scene.collection.objects.link(hero_root)

    if ${isRacing ? "True" : "False"}:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.62))
        chassis = bpy.context.active_object
        chassis.name = "Car_Chassis"
        chassis.scale = (2.1, 4.4, 0.68)
        bpy.ops.object.modifier_add(type='BEVEL')
        chassis.modifiers["Bevel"].width = 0.12
        chassis.modifiers["Bevel"].segments = 3
        chassis.data.materials.append(mats["primary"])
        chassis.parent = hero_root

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.25, 1.18))
        cabin = bpy.context.active_object
        cabin.name = "Car_Cabin"
        cabin.scale = (1.62, 2.0, 0.52)
        bpy.ops.object.modifier_add(type='BEVEL')
        cabin.modifiers["Bevel"].width = 0.1
        cabin.data.materials.append(mats["glass"])
        cabin.parent = hero_root

        for wx, wy in [(-1.05, 1.35), (1.05, 1.35), (-1.05, -1.35), (1.05, -1.35)]:
            bpy.ops.mesh.primitive_cylinder_add(radius=0.42, depth=0.32, location=(wx, wy, 0.42))
            wheel = bpy.context.active_object
            wheel.name = f"Wheel_{wx}_{wy}"
            wheel.rotation_euler = (0.0, math.radians(90), 0.0)
            wheel.data.materials.append(mats["tire"])
            wheel.parent = hero_root
    else:
        bpy.ops.mesh.primitive_cylinder_add(radius=0.55, depth=1.35, location=(0.0, 0.0, 1.15))
        torso = bpy.context.active_object
        torso.name = "Hero_Torso"
        torso.data.materials.append(mats["primary"])
        torso.parent = hero_root

        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, location=(0.0, 0.0, 2.18))
        head = bpy.context.active_object
        head.name = "Hero_Head"
        head.data.materials.append(mats["accent"])
        head.parent = hero_root

    for f, x, y, rz in [
        (1, 0.0, -14.0, 0.0),
        (60, 2.4, -4.0, -0.18),
        (120, 0.0, 6.0, 0.0),
        (180, -2.4, 15.0, 0.18),
        (240, 0.0, 24.0, 0.0),
    ]:
        hero_root.location = Vector((x, y, 0.0))
        hero_root.rotation_euler = (0.0, 0.0, rz)
        hero_root.keyframe_insert(data_path="location", frame=f)
        hero_root.keyframe_insert(data_path="rotation_euler", frame=f)

    return hero_root


def setup_tracking_camera(hero_root):
    cam_data = bpy.data.cameras.new("Studio_Camera")
    cam_data.lens = 35.0
    cam_obj = bpy.data.objects.new("Studio_Camera", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    constraint = cam_obj.constraints.new(type='TRACK_TO')
    constraint.target = hero_root
    constraint.track_axis = 'TRACK_NEGATIVE_Z'
    constraint.up_axis = 'UP_Y'

    for f, cx, cy, cz in [
        (1, -6.5, -23.0, 4.5),
        (120, 6.0, -3.0, 5.2),
        (240, 0.0, 14.0, 4.0),
    ]:
        cam_obj.location = Vector((cx, cy, cz))
        cam_obj.keyframe_insert(data_path="location", frame=f)


def main():
    clear_scene()
    mats = {
        "primary": make_pbr_material("Hero_Primary", ${primaryTuple}, metallic=0.82, roughness=0.22),
        "accent": make_pbr_material("Neon_Accent", ${accentTuple}, metallic=0.35, roughness=0.2, emission=${accentTuple}, emission_strength=3.2),
        "ground": make_pbr_material("Arena_Ground", (0.12, 0.16, 0.22, 1.0), metallic=0.1, roughness=0.65),
        "pillar": make_pbr_material("Architecture_Stone", (0.28, 0.32, 0.38, 1.0), metallic=0.15, roughness=0.5),
        "glass": make_pbr_material("Tinted_Glass", (0.06, 0.10, 0.18, 1.0), metallic=0.1, roughness=0.08),
        "tire": make_pbr_material("Rubber_Tire", (0.05, 0.05, 0.06, 1.0), metallic=0.05, roughness=0.85),
    }
    setup_world_and_lighting()
    build_environment(mats)
    hero = build_hero_assembly(mats)
    setup_tracking_camera(hero)
    print(f"NEXORA Blender scene '${safeTitle}' ready for rendering.")


if __name__ == "__main__":
    main()
`;
}
function synthesizeUniversalProject(params, previousState, directorOverride) {
  const effectiveEngine = params.engine || "auto";
  const effectiveMode = params.creationKind || "auto";
  const effectiveDifficulty = params.difficulty || "Balanced";
  const direct = extractDirectTypedCode(
    params.prompt,
    effectiveEngine === "auto" ? "threejs" : effectiveEngine
  );
  if (direct.detected) {
    if (direct.kind === "html" || direct.kind === "javascript_threejs") {
      const hasThree = /THREE\.|three(?:\.min|\.module)?\.js|from\s+['"]three['"]|new\s+THREE\./i.test(
        direct.html
      );
      const hasCanvas2d = /getContext\(['"]2d['"]\)/i.test(direct.html) && !hasThree;
      const derivedEngine2 = params.engine === "webapp" && !hasThree && !/<canvas\b/i.test(direct.html) ? "webapp" : hasCanvas2d ? "canvas2d" : hasThree || /<canvas\b/i.test(direct.html) ? "threejs" : "webapp";
      const derivedKind = derivedEngine2 === "webapp" ? "webapp" : derivedEngine2 === "canvas2d" ? "game2d" : "game";
      const state2 = parseUniversalPrompt(
        direct.title,
        derivedEngine2,
        derivedKind,
        effectiveDifficulty,
        null
      );
      state2.title = direct.title;
      const modularDirect = ensureModularProjectFiles(
        direct.html,
        direct.files,
        derivedEngine2,
        derivedKind,
        direct.title
      );
      return {
        title: direct.title,
        summary: `Running your exact typed code ("${direct.title}") verbatim \u2014 zero modifications applied.`,
        html: modularDirect.html,
        files: modularDirect.files,
        setupGuide: "Your exact typed source code is active in Preview and Code.",
        engine: derivedEngine2,
        creationKind: derivedKind,
        projectState: state2,
        quality: validatePlayableGameHtml(modularDirect.html)
      };
    }
    const derivedEngine = direct.kind === "python_bpy" ? "blender" : direct.kind === "lua_roblox" ? "roblox" : "unity";
    const previewHtml = buildEngineWebPreviewHtml({
      engine: derivedEngine,
      creationKind: "game",
      title: direct.title,
      prompt: params.prompt,
      summary: `Exact user script (${derivedEngine})`,
      difficulty: params.difficulty,
      files: direct.files
    });
    const state = parseUniversalPrompt(
      direct.title,
      derivedEngine,
      "game",
      effectiveDifficulty,
      null
    );
    state.title = direct.title;
    return {
      title: direct.title,
      summary: `Preserved your exact ${derivedEngine.toUpperCase()} script verbatim.`,
      html: previewHtml,
      files: direct.files,
      setupGuide: "Your exact typed script is ready in the Code tab.",
      engine: derivedEngine,
      creationKind: "game",
      projectState: state,
      quality: validatePlayableGameHtml(previewHtml)
    };
  }
  const projectState = parseUniversalPrompt(
    params.prompt,
    effectiveEngine,
    effectiveMode,
    effectiveDifficulty,
    previousState
  );
  const incrementalUpgrade = isIncrementalTweakPrompt(params.prompt, previousState);
  if (directorOverride) {
    if (!incrementalUpgrade) {
      if (directorOverride.title) projectState.title = directorOverride.title;
      if (directorOverride.category) projectState.category = directorOverride.category;
      if (directorOverride.subArchetype) projectState.subArchetype = directorOverride.subArchetype;
      if (directorOverride.worldBiome) projectState.worldBiome = directorOverride.worldBiome;
    }
    if (directorOverride.themeMode) projectState.themeMode = directorOverride.themeMode;
    if (directorOverride.weather) projectState.weather = directorOverride.weather;
    if (directorOverride.primaryColor) projectState.primaryColor = directorOverride.primaryColor;
    if (directorOverride.accentColor) projectState.accentColor = directorOverride.accentColor;
    if (typeof directorOverride.playerSpeed === "number") {
      projectState.playerSpeed = Math.min(40, Math.max(12, directorOverride.playerSpeed));
    }
    if (typeof directorOverride.enemyCount === "number") {
      projectState.enemyCount = Math.min(16, Math.max(2, directorOverride.enemyCount));
    }
    if (directorOverride.cameraView) projectState.cameraView = directorOverride.cameraView;
    if (directorOverride.customAssetQueries) {
      projectState.customAssetQueries = directorOverride.customAssetQueries;
    }
    if (directorOverride.aiDirectedSummary) {
      projectState.aiDirectedSummary = directorOverride.aiDirectedSummary;
    }
  }
  if (params.cameraView && params.cameraView !== "Auto" && incrementalUpgrade) {
    projectState.cameraView = params.cameraView;
  }
  const featureTail = projectState.features.length > 0 ? ` with ${projectState.features.join(", ")}` : "";
  if (projectState.kind === "webapp" || projectState.engine === "webapp") {
    const isFullStack = Boolean(projectState.isFullStack || projectState.subArchetype === "fullstack_app");
    if (isFullStack) {
      const fullStack = synthesizeCompleteFullStackProject(projectState);
      const modular2 = ensureModularProjectFiles(
        fullStack.html,
        fullStack.files,
        "webapp",
        "webapp",
        projectState.title
      );
      const quality3 = validatePlayableGameHtml(modular2.html);
      return {
        title: projectState.title,
        summary: projectState.aiDirectedSummary || `Built full-stack Express + SQLite application "${projectState.title}" (${projectState.themeMode.replace("_", " ")} theme) with REST CRUD API routes (server/app.js), SQLite schema & seed data (db/schema.sql), and live preview.`,
        html: modular2.html,
        files: modular2.files,
        setupGuide: "Test CRUD endpoints live in Preview, inspect server/app.js & db/schema.sql in Code, or Download .zip and run `npm install && npm start`.",
        engine: "webapp",
        creationKind: "webapp",
        projectState,
        quality: quality3
      };
    }
    const rawHtml = synthesizeCompleteWebAppHtml(projectState);
    const modular = ensureModularProjectFiles(
      rawHtml,
      void 0,
      "webapp",
      "webapp",
      projectState.title
    );
    const quality2 = validatePlayableGameHtml(modular.html);
    return {
      title: projectState.title,
      summary: projectState.aiDirectedSummary || `Built "${projectState.title}" interactive ${projectState.subArchetype?.replace("_", " ") || projectState.category.replace("_", " ")} web app (${projectState.themeMode.replace("_", " ")} theme${featureTail}) across modular HTML, CSS, and JS files.`,
      html: modular.html,
      files: modular.files,
      setupGuide: "Open directly in any browser, edit styles/main.css or src/app.js in Code, or deploy to GitHub Pages.",
      engine: "webapp",
      creationKind: "webapp",
      projectState,
      quality: quality2
    };
  }
  if (projectState.engine === "canvas2d" || projectState.kind === "game2d") {
    const rawHtml = synthesizeCompleteCanvas2dHtml(projectState);
    const modular = ensureModularProjectFiles(
      rawHtml,
      void 0,
      "canvas2d",
      "game2d",
      projectState.title
    );
    const quality2 = validatePlayableGameHtml(modular.html);
    return {
      title: projectState.title,
      summary: projectState.aiDirectedSummary || `Built playable 2D Canvas game "${projectState.title}" (${projectState.subArchetype || projectState.category} \xB7 ${projectState.difficulty}${featureTail}) with modular HTML/CSS/JS, custom sprites, collision physics, Web Audio SFX, and touch controls.`,
      html: modular.html,
      files: modular.files,
      setupGuide: "Play immediately in Preview, inspect src/game.js & styles/arcade.css, or export as a ZIP project.",
      engine: "canvas2d",
      creationKind: "game2d",
      projectState,
      quality: quality2
    };
  }
  if (projectState.engine === "blender") {
    const bpyScript = synthesizeCompleteBlenderPython(projectState);
    const threePreview = synthesizeCompleteThreeJsProject(projectState);
    const filePath = projectState.kind === "video3d" ? "scripts/render_3d_animation.py" : "scripts/scene_builder.py";
    const files = [
      { path: filePath, language: "python", content: bpyScript },
      { path: "preview/web_viewer.html", language: "html", content: threePreview.html }
    ];
    const previewQuality = validatePlayableGameHtml(threePreview.html);
    return {
      title: projectState.title,
      summary: projectState.aiDirectedSummary || `Generated full Blender Python (bpy) ${projectState.category} scene script plus sculpted 3D live Three.js preview (${projectState.worldBiome || "city"} \xB7 ${projectState.themeMode.replace("_", " ")}${featureTail}).`,
      html: threePreview.html,
      files,
      setupGuide: "Paste scripts/scene_builder.py into Blender -> Scripting -> Run Script, or explore the matching 3D scene live in Preview.",
      engine: "blender",
      creationKind: projectState.kind === "video3d" ? "video3d" : "game",
      projectState,
      quality: {
        ...previewQuality,
        lineCount: bpyScript.split("\n").length
      }
    };
  }
  const threeProject = synthesizeCompleteThreeJsProject(projectState);
  const quality = validatePlayableGameHtml(threeProject.html);
  return {
    title: projectState.title,
    summary: projectState.aiDirectedSummary || `Built "${projectState.title}" ultra-realistic 3D ${projectState.kind === "video3d" ? "cinematic animation" : (projectState.subArchetype || projectState.category).replace("_", " ")} (${projectState.cameraView} \xB7 ${projectState.worldBiome || "city"}${featureTail}) organized cleanly across src/ modules, styles/main.css, and index.html.`,
    html: threeProject.html,
    files: threeProject.files,
    setupGuide: "Play live in Preview, inspect & edit separated src/*.js and styles/main.css files in Code, or export as ZIP / GitHub.",
    engine: "threejs",
    creationKind: projectState.kind === "video3d" ? "video3d" : "game",
    projectState,
    quality
  };
}

// src/utils/assetLibraryLogic.ts
var BLENDSWAP_DAILY_LIMIT = 5;
function getUtcDateKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function sanitizeSearchQuery(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\r\n\t]+/g, " ").trim().slice(0, 100);
}
function isValidAssetUid(uid) {
  return typeof uid === "string" && /^[a-zA-Z0-9_-]{4,80}$/.test(uid);
}
function isPrivateOrLocalHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host === "::1" || host === "::") {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}
var ALLOWED_DOWNLOAD_HOST_SUFFIXES = [
  "sketchfab.com",
  "cloudfront.net",
  "amazonaws.com",
  "storage.googleapis.com",
  "blendswap.com"
];
function isAllowedAssetDownloadUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrLocalHostname(host)) return false;
    return ALLOWED_DOWNLOAD_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}
function sanitizeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (isPrivateOrLocalHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
function filterFreeSketchfabModels(rawResults) {
  if (!Array.isArray(rawResults)) return [];
  const clean = [];
  for (const entry of rawResults) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry;
    const uid = typeof item.uid === "string" ? item.uid.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!uid || !name || !isValidAssetUid(uid)) continue;
    if (item.isDownloadable !== true) continue;
    if (item.isStore === true || item.store === true || item.isPaid === true) continue;
    if (typeof item.price === "number" && item.price > 0) continue;
    if (typeof item.priceCents === "number" && item.priceCents > 0) continue;
    const licenseObj = item.license && typeof item.license === "object" ? item.license : null;
    const licenseSlug = typeof item.license === "string" ? item.license : typeof licenseObj?.slug === "string" ? licenseObj.slug : typeof licenseObj?.label === "string" ? licenseObj.label : "CC-Attribution";
    if (/store|paid|commercial-only/i.test(licenseSlug)) continue;
    let thumbnailUrl = null;
    const thumbs = item.thumbnails && typeof item.thumbnails === "object" ? item.thumbnails.images : void 0;
    if (Array.isArray(thumbs) && thumbs.length > 0) {
      const sorted = [...thumbs].filter((t) => typeof t?.url === "string").sort((a, b) => Math.abs(Number(a.width || 0) - 480) - Math.abs(Number(b.width || 0) - 480));
      for (const candidate of sorted) {
        const safe = sanitizeHttpsUrl(candidate.url);
        if (safe) {
          thumbnailUrl = safe;
          break;
        }
      }
    }
    const userObj = item.user && typeof item.user === "object" ? item.user : null;
    const author = typeof userObj?.displayName === "string" ? userObj.displayName : typeof userObj?.username === "string" ? userObj.username : "Sketchfab Creator";
    const tagsRaw = Array.isArray(item.tags) ? item.tags : [];
    const tags = tagsRaw.map(
      (t) => typeof t === "string" ? t : t && typeof t === "object" && typeof t.name === "string" ? String(t.name) : ""
    ).filter(Boolean).slice(0, 6);
    clean.push({
      id: uid,
      source: "sketchfab",
      name,
      author,
      license: String(licenseSlug || "Free CC"),
      thumbnailUrl,
      viewerUrl: sanitizeHttpsUrl(item.viewerUrl),
      vertexCount: Number(item.vertexCount) || 0,
      faceCount: Number(item.faceCount) || 0,
      downloadable: true,
      isFree: true,
      tags
    });
  }
  return clean;
}
function filterFreeBlendSwapAssets(rawPayload) {
  let list = [];
  if (Array.isArray(rawPayload)) {
    list = rawPayload;
  } else if (rawPayload && typeof rawPayload === "object") {
    const obj = rawPayload;
    if (Array.isArray(obj.items)) list = obj.items;
    else if (Array.isArray(obj.models)) list = obj.models;
    else if (Array.isArray(obj.results)) list = obj.results;
    else if (Array.isArray(obj.blends)) list = obj.blends;
    else if (Array.isArray(obj.content)) {
      for (const part of obj.content) {
        if (part && typeof part === "object" && typeof part.text === "string") {
          try {
            const parsed = JSON.parse(String(part.text));
            list.push(...Array.isArray(parsed) ? parsed : parsed?.items || parsed?.results || parsed?.models || []);
          } catch {
          }
        }
      }
    }
  }
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!entry || typeof entry !== "object") continue;
    const item = entry;
    if (item.isPaid === true || item.paid === true || item.isPro === true) continue;
    if (typeof item.price === "number" && item.price > 0) continue;
    if (item.isFree === false) continue;
    const rawId = item.id ?? item.uid ?? item.slug ?? `bs_${i + 1}`;
    const id = String(rawId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || `bs_${i + 1}`;
    const name = String(item.title || item.name || "").trim();
    if (!name) continue;
    const dlCandidate = item.glbUrl || item.gltfUrl || item.downloadUrl || item.url;
    const safeDl = typeof dlCandidate === "string" && isAllowedAssetDownloadUrl(dlCandidate) ? dlCandidate : null;
    out.push({
      id,
      source: "blendswap",
      name,
      author: String(item.author || item.creator || "BlendSwap Artist"),
      license: String(item.license || "CC-0 / CC-BY"),
      thumbnailUrl: sanitizeHttpsUrl(item.thumbnail || item.thumbnailUrl || item.image),
      viewerUrl: sanitizeHttpsUrl(item.pageUrl || item.viewerUrl || item.url),
      downloadUrl: safeDl,
      vertexCount: Number(item.vertexCount) || 0,
      faceCount: Number(item.faceCount) || 0,
      downloadable: Boolean(safeDl),
      isFree: true,
      tags: Array.isArray(item.tags) ? item.tags.map(String).slice(0, 6) : []
    });
  }
  return out;
}
var BlendSwapDailyQuotaTracker = class {
  constructor(limit = BLENDSWAP_DAILY_LIMIT, nowMs = Date.now()) {
    this.limit = Math.max(1, limit);
    this.dateKey = getUtcDateKey(nowMs);
    this.used = 0;
  }
  rollIfNewDay(nowMs = Date.now()) {
    const today = getUtcDateKey(nowMs);
    if (today !== this.dateKey) {
      this.dateKey = today;
      this.used = 0;
    }
  }
  getStatus(nowMs = Date.now()) {
    this.rollIfNewDay(nowMs);
    return {
      dateKey: this.dateKey,
      used: this.used,
      remaining: Math.max(0, this.limit - this.used),
      limit: this.limit
    };
  }
  consume(nowMs = Date.now()) {
    this.rollIfNewDay(nowMs);
    if (this.used >= this.limit) {
      return {
        allowed: false,
        dateKey: this.dateKey,
        used: this.used,
        remaining: 0,
        limit: this.limit
      };
    }
    this.used += 1;
    return {
      allowed: true,
      dateKey: this.dateKey,
      used: this.used,
      remaining: Math.max(0, this.limit - this.used),
      limit: this.limit
    };
  }
};
function scoreSketchfabCandidateForSlot(item, query, slot) {
  const nameLower = (item.name || "").toLowerCase();
  const textLower = `${nameLower} ${(item.tags || []).join(" ").toLowerCase()}`;
  const qLower = (query || "").toLowerCase();
  if (/\b(pack|collection|bundle|kit|set of|assets|diorama|environment|cityscape|street scene|showroom|garage|interior only|dashboard|steering wheel|cockpit|wheel only|blueprint|wireframe|damaged|wrecked|ruined)\b/.test(
    nameLower
  ) && !/\b(pack|collection|diorama|garage|cockpit|wheel)\b/.test(qLower)) {
    return -600;
  }
  if (slot && slot !== "prop") {
    const propNoise = nameLower.match(
      /\b(lamp|street\s*lamp|streetlight|lantern|bench|chair|table|sofa|building|house|skyscraper|room|floor|road|pavement|sidewalk|sign|traffic light|tree|bush|rock|barrel|crate|trash|bin|pole|hydrant|fence|wheel|tire|rim|door|bumper|engine|seat)\b/
    );
    if (propNoise && !qLower.includes(propNoise[1])) {
      return -1e3;
    }
  }
  let score = 0;
  const qTokens = qLower.split(/[^a-z0-9-]+/).filter((t) => t.length >= 3 && !["low", "poly", "lowpoly", "3d", "free", "model", "asset"].includes(t));
  for (const tok of qTokens) {
    if (nameLower.includes(tok)) score += 45;
    else if (textLower.includes(tok)) score += 20;
  }
  const wantsRetroOrVoxel = /\b(voxel|minecraft|psx|ps1|retro|blocky|pixel|cartoon|chibi|toy|low\s*-?poly)\b/.test(qLower);
  if (!wantsRetroOrVoxel && /\b(psx|ps1|blockbench|pixel-art|pixel art|voxel|8-bit|8bit|boxy)\b/.test(textLower)) {
    score -= 220;
  } else if (!wantsRetroOrVoxel && /\b(cartoon|chibi|toy|low\s*-?poly|lowpoly|miniature|cute)\b/.test(textLower)) {
    score -= 48;
  }
  const expectsVehicleHero = /\b(car|supercar|lamborghini|ferrari|porsche|mustang|bmw|mclaren|corvette|bike|motorcycle|motorbike|sportbike|ducati|boat|ship|tank|jet|plane|airplane|spaceship|helicopter)\b/.test(
    qLower
  );
  if (slot === "hero" && !expectsVehicleHero) {
    if (/\b(character|human|man|woman|person|player|hero|knight|samurai|ninja|soldier|astronaut|robot|mech|parkour|runner|survivor|gangster|male|female|guy|rig|stylized|warrior)\b/.test(textLower)) {
      score += 45;
    }
    if (/\b(lamp|chair|table|building|gun|rifle|pistol|sword|blade|helmet only|bust)\b/.test(nameLower)) {
      score -= 140;
    }
  } else if (slot === "vehicle" || slot === "hero" && expectsVehicleHero) {
    if (/\b(car|supercar|hypercar|lamborghini|ferrari|porsche|mustang|sedan|coupe|vehicle|auto|bike|motorcycle|motorbike|sportbike|ducati|boat|ship|tank|jet|airplane|spaceship|helicopter)\b/.test(textLower)) {
      score += 50;
    }
    if (/\b(realistic|pbr|gt|turbo|sport|racing|concept)\b/.test(textLower)) {
      score += 18;
    }
  } else if (slot === "enemy") {
    if (/\b(car|police|cop|cruiser|dragon|monster|zombie|dinosaur|rex|skeleton|knight|warrior|drone|robot|ufo|alien|tank)\b/.test(textLower)) {
      score += 45;
    }
  }
  if (item.vertexCount >= 2200 && item.vertexCount <= 75e3) score += 45;
  else if (item.vertexCount >= 700 && item.vertexCount < 2200) score += 18;
  else if (item.vertexCount > 0 && item.vertexCount < 450 && !wantsRetroOrVoxel) score -= 45;
  else if (item.vertexCount > 9e4) score -= 35;
  return score;
}

// serverLedger.ts
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// src/utils/creditsConfig.ts
var STARTER_CREDIT_TENTHS = 150;
var CHAT_COST_TENTHS = 1;
var APP_GEN_COST_TENTHS = 50;
var IMAGE_GEN_COST_TENTHS = 20;
var VIDEO_BASE_DURATION_SECONDS = 30;
var VIDEO_GEN_COST_TENTHS = 150;
var MIN_PURCHASE_CREDITS = 10;
var MAX_PURCHASE_CREDITS = 1e4;
function clampPurchaseCredits(rawCredits) {
  if (!Number.isFinite(rawCredits)) return MIN_PURCHASE_CREDITS;
  return Math.max(MIN_PURCHASE_CREDITS, Math.min(MAX_PURCHASE_CREDITS, Math.round(rawCredits)));
}
function calculateCreditsPriceInr(credits) {
  const safeCredits = clampPurchaseCredits(credits);
  return Math.max(2, Number((safeCredits * 2 / 10).toFixed(2)));
}
var EXEMPT_TOOLS = /* @__PURE__ */ new Set(["editor", "prisma3d", "history", "admin"]);
function getToolCreditCostTenths(tool, options) {
  if (EXEMPT_TOOLS.has(tool)) {
    return 0;
  }
  if (tool === "game") {
    if (options?.engine === "blender") {
      return 0;
    }
    return APP_GEN_COST_TENTHS;
  }
  if (tool === "video") {
    const rawDuration = options?.durationSeconds;
    const durationSeconds = typeof rawDuration === "number" && Number.isFinite(rawDuration) ? Math.max(4, Math.min(600, Math.round(rawDuration))) : VIDEO_BASE_DURATION_SECONDS;
    return Math.max(
      1,
      Math.round(durationSeconds * VIDEO_GEN_COST_TENTHS / VIDEO_BASE_DURATION_SECONDS)
    );
  }
  if (tool === "image") {
    return IMAGE_GEN_COST_TENTHS;
  }
  return CHAT_COST_TENTHS;
}
var UNLIMITED_CREDIT_EMAILS = ["arryanprratap@gmail.com"];
function isUnlimitedCreditEmail(email) {
  if (typeof email !== "string") return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return UNLIMITED_CREDIT_EMAILS.includes(normalized);
}
function formatCredits(creditTenths) {
  const safe = Math.max(0, Math.round(Number(creditTenths) || 0));
  if (safe % 10 === 0) {
    return String(safe / 10);
  }
  return (safe / 10).toFixed(1);
}
function isAccountCurrentlyBanned(banUntil, nowMs = Date.now()) {
  if (banUntil === -1) return true;
  if (typeof banUntil === "number" && banUntil > nowMs) return true;
  return false;
}
function formatBanStatusLabel(banUntil, banReason, nowMs = Date.now()) {
  if (banUntil === -1) {
    return banReason ? `Account permanently suspended (${banReason}).` : "Account permanently suspended by Admin.";
  }
  if (typeof banUntil === "number" && banUntil > nowMs) {
    const formatted = new Date(banUntil).toLocaleString(void 0, {
      dateStyle: "medium",
      timeStyle: "short"
    });
    return banReason ? `Account suspended until ${formatted} (${banReason}).` : `Account suspended until ${formatted}.`;
  }
  return "";
}

// serverLedger.ts
function loadFirebaseConfig() {
  const candidates = [
    path.resolve(process.cwd(), "firebase-applet-config.json"),
    ...typeof __dirname === "string" ? [path.resolve(__dirname, "firebase-applet-config.json")] : []
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, "utf8"));
        return parsed || {};
      }
    } catch {
    }
  }
  return {
    apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || "",
    projectId: process.env.FIREBASE_PROJECT_ID || "practical-galaxy-ppp0d",
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || "(default)"
  };
}
var FIREBASE_CONFIG = loadFirebaseConfig();
function resolveStoreDir() {
  const cwd = process.cwd();
  if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    try {
      fs.accessSync(cwd, fs.constants.W_OK);
      return cwd;
    } catch {
    }
  }
  return os.tmpdir();
}
var STORE_DIR = resolveStoreDir();
var STORE_PATH = (process.env.NEXORA_STORE_PATH || "").trim() || path.join(STORE_DIR, ".nexora-store.json");
var TEMP_STORE_PATH = `${STORE_PATH}.tmp`;
var DEFAULT_ADMIN_ID = "Aryan";
var DEFAULT_ADMIN_SCRYPT_SALT = "nexora_admin_salt_v1";
var DEFAULT_ADMIN_SCRYPT_HEX = "eaaa591d0f7733209614c1c1621ee470661d40ec298f223bb7863c23663d7da5a6cb7f62f43243df9194b398cd8d62f94af4a448fbc79ed78e2cc82dec93dc0e";
var ADMIN_TOKEN_SECRET = (process.env.ADMIN_TOKEN_SECRET || "").trim() || crypto.createHash("sha256").update(
  `nexora_server_hmac_v2:${(process.env.ADMIN_PASSWORD || "").trim() || DEFAULT_ADMIN_SCRYPT_HEX}:${FIREBASE_CONFIG.projectId || "practical-galaxy-ppp0d"}`
).digest("hex");
var ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1e3;
var RECEIPT_TTL_MS = 5 * 60 * 1e3;
var refundedReceiptIds = /* @__PURE__ */ new Set();
function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { accounts: {}, paymentRequests: [], localAuth: {} };
    }
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return {
      accounts: parsed.accounts && typeof parsed.accounts === "object" ? parsed.accounts : {},
      paymentRequests: Array.isArray(parsed.paymentRequests) ? parsed.paymentRequests : [],
      localAuth: parsed.localAuth && typeof parsed.localAuth === "object" ? parsed.localAuth : {}
    };
  } catch {
    return { accounts: {}, paymentRequests: [], localAuth: {} };
  }
}
var ledger = loadStore();
function persistStore() {
  try {
    fs.writeFileSync(TEMP_STORE_PATH, JSON.stringify(ledger, null, 2), "utf8");
    fs.renameSync(TEMP_STORE_PATH, STORE_PATH);
  } catch {
  }
}
function sanitizeUid(raw) {
  if (typeof raw !== "string") return "";
  const clean = raw.trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(clean)) return "";
  return clean;
}
function normalizeEmail(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase().slice(0, 160);
}
function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
function verifyAdminCredentials(id, password) {
  const expectedId = (process.env.ADMIN_ID || "").trim() || DEFAULT_ADMIN_ID;
  if (!timingSafeEqualStr(id.trim(), expectedId)) {
    return false;
  }
  const envPassword = (process.env.ADMIN_PASSWORD || "").trim();
  if (envPassword) {
    return timingSafeEqualStr(password, envPassword);
  }
  const derived = crypto.scryptSync(password, DEFAULT_ADMIN_SCRYPT_SALT, 64).toString("hex");
  return timingSafeEqualStr(derived, DEFAULT_ADMIN_SCRYPT_HEX);
}
function signHmacPayload(data) {
  const payload = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", ADMIN_TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyHmacPayload(token) {
  const parts = (token || "").split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", ADMIN_TOKEN_SECRET).update(payload).digest("base64url");
  if (!timingSafeEqualStr(sig, expectedSig)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}
function signAdminToken(adminId) {
  return signHmacPayload({
    sub: adminId,
    role: "admin",
    exp: Date.now() + ADMIN_TOKEN_TTL_MS
  });
}
function verifyAdminToken(token) {
  const parsed = verifyHmacPayload(token);
  if (!parsed || parsed.role !== "admin" || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
    return { valid: false };
  }
  return { valid: true, adminId: parsed.sub || DEFAULT_ADMIN_ID };
}
function signLedgerSnapshot(account) {
  return signHmacPayload({
    typ: "ledger_v1",
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    creditTenths: account.creditTenths,
    isUnlimited: Boolean(account.isUnlimited),
    banUntil: account.banUntil ?? null,
    banReason: account.banReason || "",
    totalChatsUsed: account.totalChatsUsed || 0,
    totalAppsBuilt: account.totalAppsBuilt || 0,
    updatedAt: account.updatedAt || Date.now()
  });
}
function tryRestoreAccountFromSnapshot(snapshotToken, expectedUid) {
  if (!snapshotToken || !expectedUid) return null;
  const parsed = verifyHmacPayload(snapshotToken.trim());
  if (!parsed || parsed.typ !== "ledger_v1" || parsed.uid !== expectedUid) {
    return null;
  }
  const existing = ledger.accounts[expectedUid];
  const snapUpdated = typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0;
  if (existing && existing.updatedAt >= snapUpdated) {
    return existing;
  }
  const restoredEmail = typeof parsed.email === "string" && parsed.email.trim() || existing?.email || (expectedUid.startsWith("guest_") ? "guest@nexora.local" : `${expectedUid.slice(0, 16)}@nexora.user`);
  const restored = {
    uid: expectedUid,
    email: restoredEmail,
    displayName: typeof parsed.displayName === "string" && parsed.displayName.trim() || existing?.displayName || (expectedUid.startsWith("guest_") ? "Guest Creator" : "NEXORA Creator"),
    ...existing?.photoURL ? { photoURL: existing.photoURL } : {},
    creditTenths: Math.max(0, Math.round(Number(parsed.creditTenths) || 0)),
    ...parsed.isUnlimited || !expectedUid.startsWith("guest_") && isUnlimitedCreditEmail(restoredEmail) && existing?.isUnlimited ? { isUnlimited: true } : {},
    banUntil: parsed.banUntil ?? null,
    ...parsed.banReason ? { banReason: parsed.banReason } : {},
    totalChatsUsed: Math.max(0, Math.round(Number(parsed.totalChatsUsed) || 0)),
    totalAppsBuilt: Math.max(0, Math.round(Number(parsed.totalAppsBuilt) || 0)),
    createdAt: existing?.createdAt || snapUpdated || Date.now(),
    updatedAt: snapUpdated || Date.now()
  };
  ledger.accounts[expectedUid] = restored;
  persistStore();
  return restored;
}
function signConsumeReceipt(params) {
  return signHmacPayload({
    typ: "consume_receipt_v1",
    id: crypto.randomBytes(8).toString("hex"),
    uid: params.uid,
    costTenths: params.costTenths,
    tool: params.tool,
    exp: Date.now() + RECEIPT_TTL_MS
  });
}
function requireAdminAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  const check = verifyAdminToken(token);
  if (!check.valid) {
    res.status(401).json({ error: "Admin authentication required." });
    return;
  }
  next();
}
var cachedCerts = null;
async function getFirebasePublicCerts() {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.certs;
  }
  try {
    const resp = await fetch(
      "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com",
      { signal: AbortSignal.timeout(4500) }
    );
    if (!resp.ok) return null;
    const certs = await resp.json();
    const cc = resp.headers.get("cache-control") || "";
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1e3 : 3600 * 1e3;
    cachedCerts = { certs, expiresAt: Date.now() + Math.min(ttlMs, 6 * 3600 * 1e3) };
    return certs;
  } catch {
    return null;
  }
}
async function verifyFirebaseIdTokenIfProvided(idToken, expectedUid) {
  if (!idToken || !idToken.trim()) {
    return { ok: true, verifiedByAuthority: false };
  }
  const token = idToken.trim();
  const segments = token.split(".");
  if (segments.length !== 3) {
    return { ok: false };
  }
  try {
    const header = JSON.parse(Buffer.from(segments[0], "base64url").toString("utf8"));
    const payload = JSON.parse(Buffer.from(segments[1], "base64url").toString("utf8"));
    const projectId = FIREBASE_CONFIG.projectId || "practical-galaxy-ppp0d";
    const uidInToken = payload.sub || payload.user_id || "";
    const nowSec = Math.floor(Date.now() / 1e3);
    if (uidInToken !== expectedUid || payload.aud && payload.aud !== projectId || payload.iss && !payload.iss.endsWith(projectId) || typeof payload.exp === "number" && payload.exp < nowSec - 60) {
      return { ok: false };
    }
    if (header.alg === "RS256" && header.kid) {
      const certs = await getFirebasePublicCerts();
      const pem = certs?.[header.kid];
      if (pem) {
        const verifier = crypto.createVerify("RSA-SHA256");
        verifier.update(`${segments[0]}.${segments[1]}`);
        const validSig = verifier.verify(pem, Buffer.from(segments[2], "base64url"));
        if (!validSig) {
          return { ok: false };
        }
        return {
          ok: true,
          verifiedByAuthority: true,
          emailVerified: Boolean(payload.email_verified),
          email: payload.email,
          displayName: payload.name,
          photoURL: payload.picture
        };
      }
    }
    const apiKey = FIREBASE_CONFIG.apiKey;
    if (apiKey) {
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken: token }),
          signal: AbortSignal.timeout(4500)
        }
      );
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        const user = data.users?.[0];
        if (!user || user.localId !== expectedUid) {
          return { ok: false };
        }
        return {
          ok: true,
          verifiedByAuthority: true,
          emailVerified: Boolean(user.emailVerified ?? payload.email_verified),
          email: user.email || payload.email,
          displayName: user.displayName || payload.name,
          photoURL: user.photoUrl || payload.picture
        };
      }
    }
    return {
      ok: true,
      verifiedByAuthority: false,
      emailVerified: Boolean(payload.email_verified),
      email: payload.email,
      displayName: payload.name,
      photoURL: payload.picture
    };
  } catch {
    return { ok: true, verifiedByAuthority: false, emailVerified: false };
  }
}
function parseFirestoreTimestampMs(v) {
  if (!v) return 0;
  if (typeof v.timestampValue === "string") {
    const ms = Date.parse(v.timestampValue);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof v.integerValue === "string") {
    const n = Number(v.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}
function parseFirestoreInt(v) {
  if (!v) return void 0;
  if (typeof v.integerValue === "string") {
    const n = Number(v.integerValue);
    return Number.isFinite(n) ? Math.round(n) : void 0;
  }
  if (typeof v.doubleValue === "number" && Number.isFinite(v.doubleValue)) {
    return Math.round(v.doubleValue);
  }
  return void 0;
}
async function fetchFirestoreUserDocWithIdToken(uid, idToken) {
  if (!uid || !idToken) return null;
  const projectId = FIREBASE_CONFIG.projectId || "practical-galaxy-ppp0d";
  const dbId = FIREBASE_CONFIG.firestoreDatabaseId || "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(uid)}`;
  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(4e3)
    });
    if (!resp.ok) return null;
    const docJson = await resp.json().catch(() => null);
    const fields = docJson?.fields;
    if (!fields) return null;
    const creditTenths = parseFirestoreInt(fields.creditTenths);
    const banUntilRaw = fields.banUntil ? fields.banUntil.nullValue !== void 0 ? null : parseFirestoreInt(fields.banUntil) : void 0;
    const banReason = fields.banReason?.stringValue;
    const isUnlimited = typeof fields.isUnlimited?.booleanValue === "boolean" ? fields.isUnlimited.booleanValue : void 0;
    const totalChatsUsed = parseFirestoreInt(fields.totalChatsUsed);
    const totalAppsBuilt = parseFirestoreInt(fields.totalAppsBuilt);
    const updatedAt = parseFirestoreTimestampMs(fields.updatedAt);
    return {
      uid,
      ...fields.email?.stringValue ? { email: fields.email.stringValue } : {},
      ...fields.displayName?.stringValue ? { displayName: fields.displayName.stringValue } : {},
      ...fields.photoURL?.stringValue ? { photoURL: fields.photoURL.stringValue } : {},
      ...typeof creditTenths === "number" ? { creditTenths } : {},
      ...typeof isUnlimited === "boolean" ? { isUnlimited } : {},
      ...banUntilRaw !== void 0 ? { banUntil: banUntilRaw } : {},
      ...banReason ? { banReason } : {},
      ...typeof totalChatsUsed === "number" ? { totalChatsUsed } : {},
      ...typeof totalAppsBuilt === "number" ? { totalAppsBuilt } : {},
      ...updatedAt > 0 ? { updatedAt } : {}
    };
  } catch {
    return null;
  }
}
function getOrSeedAccountForAdmin(uid, rawSeed) {
  const seedEmail = typeof rawSeed?.email === "string" ? rawSeed.email.trim().slice(0, 160) : void 0;
  const seedName = typeof rawSeed?.displayName === "string" ? rawSeed.displayName.trim().slice(0, 100) : void 0;
  const seedPhoto = typeof rawSeed?.photoURL === "string" ? rawSeed.photoURL.trim().slice(0, 512) : void 0;
  const existedBefore = Boolean(ledger.accounts[uid]);
  const account = getOrCreateAccount(uid, {
    email: seedEmail,
    displayName: seedName,
    photoURL: seedPhoto
  });
  if (!existedBefore && rawSeed) {
    if (typeof rawSeed.creditTenths === "number" && Number.isFinite(rawSeed.creditTenths)) {
      account.creditTenths = Math.max(0, Math.round(rawSeed.creditTenths));
    }
    if (typeof rawSeed.isUnlimited === "boolean") {
      account.isUnlimited = rawSeed.isUnlimited;
    }
    if (rawSeed.banUntil === -1 || rawSeed.banUntil === null || typeof rawSeed.banUntil === "number") {
      account.banUntil = rawSeed.banUntil;
    }
    if (typeof rawSeed.banReason === "string" && rawSeed.banReason.trim()) {
      account.banReason = rawSeed.banReason.trim().slice(0, 240);
    }
    if (typeof rawSeed.totalChatsUsed === "number" && Number.isFinite(rawSeed.totalChatsUsed)) {
      account.totalChatsUsed = Math.max(0, Math.round(rawSeed.totalChatsUsed));
    }
    if (typeof rawSeed.totalAppsBuilt === "number" && Number.isFinite(rawSeed.totalAppsBuilt)) {
      account.totalAppsBuilt = Math.max(0, Math.round(rawSeed.totalAppsBuilt));
    }
    persistStore();
  }
  return account;
}
function hasTrustedUnlimitedStatus(uid, email, verifiedUnlimited) {
  if (uid.startsWith("guest_")) return false;
  if (verifiedUnlimited) return true;
  const norm = normalizeEmail(email);
  if (!norm || !isUnlimitedCreditEmail(norm)) return false;
  const localMatch = ledger.localAuth?.[norm];
  if (localMatch && localMatch.uid === uid) return true;
  const expectedLocalUid = `nx_${crypto.createHash("sha256").update(norm).digest("hex").slice(0, 20)}`;
  if (uid === expectedLocalUid && ledger.accounts[uid]?.email?.toLowerCase() === norm) {
    return true;
  }
  return Boolean(ledger.accounts[uid]?.isUnlimited);
}
function getOrCreateAccount(uid, meta, snapshotToken, options) {
  if (snapshotToken) {
    tryRestoreAccountFromSnapshot(snapshotToken, uid);
  }
  const now = Date.now();
  const existing = ledger.accounts[uid];
  if (existing) {
    let changed = false;
    if (meta?.email && meta.email.trim() && meta.email !== existing.email) {
      existing.email = meta.email.trim().slice(0, 160);
      changed = true;
    }
    if (meta?.displayName && meta.displayName.trim() && meta.displayName !== existing.displayName) {
      existing.displayName = meta.displayName.trim().slice(0, 100);
      changed = true;
    }
    if (meta?.photoURL && meta.photoURL.trim() && meta.photoURL !== existing.photoURL) {
      existing.photoURL = meta.photoURL.trim().slice(0, 512);
      changed = true;
    }
    if (hasTrustedUnlimitedStatus(uid, existing.email, options?.verifiedUnlimited) && !existing.isUnlimited) {
      existing.isUnlimited = true;
      changed = true;
    }
    if (typeof existing.banUntil === "number" && existing.banUntil > 0 && existing.banUntil <= now) {
      existing.banUntil = null;
      existing.banReason = void 0;
      changed = true;
    }
    if (changed) {
      existing.updatedAt = now;
      persistStore();
    }
    return existing;
  }
  const resolvedEmail = (meta?.email || "").trim().slice(0, 160) || (uid.startsWith("guest_") ? "guest@nexora.local" : `${uid.slice(0, 16)}@nexora.user`);
  const grantUnlimited = hasTrustedUnlimitedStatus(
    uid,
    resolvedEmail,
    options?.verifiedUnlimited
  );
  const created = {
    uid,
    email: resolvedEmail,
    displayName: (meta?.displayName || "").trim().slice(0, 100) || (uid.startsWith("guest_") ? "Guest Creator" : "NEXORA Creator"),
    ...meta?.photoURL ? { photoURL: meta.photoURL.trim().slice(0, 512) } : {},
    creditTenths: STARTER_CREDIT_TENTHS,
    ...grantUnlimited ? { isUnlimited: true } : {},
    banUntil: null,
    totalChatsUsed: 0,
    totalAppsBuilt: 0,
    createdAt: now,
    updatedAt: now
  };
  ledger.accounts[uid] = created;
  persistStore();
  return created;
}
function registerCreditAndAdminRoutes(app2) {
  app2.post("/api/auth/register", (req, res) => {
    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const displayName = typeof body.displayName === "string" && body.displayName.trim() ? body.displayName.trim().slice(0, 100) : email.split("@")[0] || "Creator";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters." });
      return;
    }
    ledger.localAuth = ledger.localAuth || {};
    if (ledger.localAuth[email]) {
      res.status(409).json({ error: "An account with this email already exists. Switch to Sign In." });
      return;
    }
    const uid = `nx_${crypto.createHash("sha256").update(email).digest("hex").slice(0, 20)}`;
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    ledger.localAuth[email] = {
      uid,
      email,
      displayName,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: Date.now()
    };
    const snapshotHeader = typeof req.headers["x-nexora-ledger"] === "string" ? req.headers["x-nexora-ledger"] : void 0;
    const account = getOrCreateAccount(
      uid,
      { email, displayName },
      snapshotHeader,
      { verifiedUnlimited: isUnlimitedCreditEmail(email) }
    );
    const guestUid = sanitizeUid(body.guestUidToMerge);
    if (guestUid && guestUid !== uid && guestUid.startsWith("guest_") && ledger.accounts[guestUid]) {
      const guest = ledger.accounts[guestUid];
      if (isAccountCurrentlyBanned(guest.banUntil)) {
        account.banUntil = guest.banUntil;
        account.banReason = guest.banReason;
      }
      for (const pr of ledger.paymentRequests) {
        if (pr.uid === guestUid) {
          pr.uid = uid;
          pr.email = account.email;
          pr.displayName = account.displayName;
        }
      }
    }
    persistStore();
    res.json({
      ok: true,
      user: { uid, email, displayName },
      account,
      ledgerToken: signLedgerSnapshot(account)
    });
  });
  app2.post("/api/auth/login", (req, res) => {
    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }
    const authRec = ledger.localAuth?.[email];
    if (!authRec) {
      res.status(401).json({ error: "No NEXORA account found for this email. Use Sign Up or Sign In with Google/Firebase." });
      return;
    }
    const derived = crypto.scryptSync(password, authRec.passwordSalt, 64).toString("hex");
    if (!timingSafeEqualStr(derived, authRec.passwordHash)) {
      res.status(401).json({ error: "Incorrect email or password." });
      return;
    }
    const snapshotHeader = typeof req.headers["x-nexora-ledger"] === "string" ? req.headers["x-nexora-ledger"] : void 0;
    const account = getOrCreateAccount(
      authRec.uid,
      { email: authRec.email, displayName: authRec.displayName },
      snapshotHeader,
      { verifiedUnlimited: isUnlimitedCreditEmail(authRec.email) }
    );
    persistStore();
    res.json({
      ok: true,
      user: {
        uid: authRec.uid,
        email: authRec.email,
        displayName: authRec.displayName
      },
      account,
      ledgerToken: signLedgerSnapshot(account)
    });
  });
  app2.post("/api/account/sync", async (req, res) => {
    try {
      const body = req.body || {};
      const uid = sanitizeUid(body.uid);
      if (!uid) {
        res.status(400).json({ error: "Valid uid is required." });
        return;
      }
      const idToken = typeof body.idToken === "string" ? body.idToken : void 0;
      const verified = await verifyFirebaseIdTokenIfProvided(idToken, uid);
      if (!verified.ok) {
        res.status(401).json({ error: "Firebase session token expired. Please sign in again." });
        return;
      }
      const snapshotToken = (typeof body.ledgerToken === "string" ? body.ledgerToken : void 0) || (typeof req.headers["x-nexora-ledger"] === "string" ? req.headers["x-nexora-ledger"] : void 0);
      const verifiedUnlimited = Boolean(
        verified.verifiedByAuthority && verified.emailVerified && isUnlimitedCreditEmail(verified.email) || verified.emailVerified && isUnlimitedCreditEmail(verified.email) && verified.email?.toLowerCase() === normalizeEmail(body.email) || !uid.startsWith("guest_") && isUnlimitedCreditEmail(normalizeEmail(body.email)) && ledger.localAuth?.[normalizeEmail(body.email)]?.uid === uid
      );
      const existedBeforeSync = Boolean(ledger.accounts[uid]);
      const account = getOrCreateAccount(
        uid,
        {
          email: verified.email || (typeof body.email === "string" ? body.email : void 0),
          displayName: verified.displayName || (typeof body.displayName === "string" ? body.displayName : void 0),
          photoURL: verified.photoURL || (typeof body.photoURL === "string" ? body.photoURL : void 0)
        },
        snapshotToken,
        { verifiedUnlimited }
      );
      if (idToken && verified.verifiedByAuthority && verified.emailVerified) {
        const fsDoc = await fetchFirestoreUserDocWithIdToken(uid, idToken);
        if (fsDoc) {
          let fsApplied = false;
          const fsUpdatedAt = fsDoc.updatedAt || 0;
          const shouldTakeFirestoreLedger = !existedBeforeSync || fsUpdatedAt > account.updatedAt;
          if (shouldTakeFirestoreLedger) {
            if (typeof fsDoc.creditTenths === "number") {
              account.creditTenths = Math.max(0, Math.round(fsDoc.creditTenths));
              fsApplied = true;
            }
            if (typeof fsDoc.isUnlimited === "boolean") {
              account.isUnlimited = fsDoc.isUnlimited || verifiedUnlimited;
              fsApplied = true;
            }
            if (fsDoc.banUntil !== void 0) {
              account.banUntil = fsDoc.banUntil;
              account.banReason = fsDoc.banUntil != null ? fsDoc.banReason : void 0;
              fsApplied = true;
            }
          } else {
            if (isAccountCurrentlyBanned(fsDoc.banUntil) && !isAccountCurrentlyBanned(account.banUntil)) {
              account.banUntil = fsDoc.banUntil ?? null;
              account.banReason = fsDoc.banReason;
              fsApplied = true;
            }
            if (fsDoc.isUnlimited && !account.isUnlimited) {
              account.isUnlimited = true;
              fsApplied = true;
            }
          }
          if (typeof fsDoc.totalChatsUsed === "number") {
            account.totalChatsUsed = Math.max(account.totalChatsUsed, fsDoc.totalChatsUsed);
          }
          if (typeof fsDoc.totalAppsBuilt === "number") {
            account.totalAppsBuilt = Math.max(account.totalAppsBuilt, fsDoc.totalAppsBuilt);
          }
          if (fsApplied) {
            account.updatedAt = Math.max(account.updatedAt, fsUpdatedAt || Date.now());
            persistStore();
          }
        }
      }
      const guestUid = sanitizeUid(body.guestUidToMerge);
      if (guestUid && guestUid !== uid && guestUid.startsWith("guest_") && ledger.accounts[guestUid]) {
        const guest = ledger.accounts[guestUid];
        if (isAccountCurrentlyBanned(guest.banUntil)) {
          account.banUntil = guest.banUntil;
          account.banReason = guest.banReason;
        }
        for (const pr of ledger.paymentRequests) {
          if (pr.uid === guestUid) {
            pr.uid = uid;
            pr.email = account.email;
            pr.displayName = account.displayName;
          }
        }
        account.updatedAt = Date.now();
        persistStore();
      }
      const userPayments = ledger.paymentRequests.filter((p) => p.uid === uid).sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
      res.json({
        account,
        ledgerToken: signLedgerSnapshot(account),
        isBanned: isAccountCurrentlyBanned(account.banUntil),
        banMessage: formatBanStatusLabel(account.banUntil, account.banReason),
        paymentRequests: userPayments
      });
    } catch {
      res.status(500).json({ error: "Could not sync account status." });
    }
  });
  app2.get("/api/account/status", (req, res) => {
    const uid = sanitizeUid(req.query.uid);
    if (!uid) {
      res.status(400).json({ error: "Valid uid query parameter is required." });
      return;
    }
    const snapshotToken = typeof req.headers["x-nexora-ledger"] === "string" ? req.headers["x-nexora-ledger"] : void 0;
    const account = getOrCreateAccount(uid, void 0, snapshotToken);
    const userPayments = ledger.paymentRequests.filter((p) => p.uid === uid).sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
    res.json({
      account,
      ledgerToken: signLedgerSnapshot(account),
      isBanned: isAccountCurrentlyBanned(account.banUntil),
      banMessage: formatBanStatusLabel(account.banUntil, account.banReason),
      paymentRequests: userPayments
    });
  });
  app2.post("/api/credits/consume", (req, res) => {
    const body = req.body || {};
    const uid = sanitizeUid(body.uid);
    if (!uid) {
      res.status(400).json({ error: "Valid uid is required." });
      return;
    }
    const tool = typeof body.tool === "string" ? body.tool : "chat";
    const engine = typeof body.engine === "string" ? body.engine : void 0;
    const durationSeconds = typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds) ? body.durationSeconds : void 0;
    const snapshotToken = (typeof body.ledgerToken === "string" ? body.ledgerToken : void 0) || (typeof req.headers["x-nexora-ledger"] === "string" ? req.headers["x-nexora-ledger"] : void 0);
    const account = getOrCreateAccount(
      uid,
      {
        email: typeof body.email === "string" ? body.email : void 0,
        displayName: typeof body.displayName === "string" ? body.displayName : void 0
      },
      snapshotToken
    );
    if (isAccountCurrentlyBanned(account.banUntil)) {
      res.status(403).json({
        error: formatBanStatusLabel(account.banUntil, account.banReason),
        isBanned: true,
        banUntil: account.banUntil,
        account,
        ledgerToken: signLedgerSnapshot(account)
      });
      return;
    }
    const costTenths = getToolCreditCostTenths(tool, { engine, durationSeconds });
    if (account.isUnlimited) {
      if (costTenths > 0) {
        if (tool === "game") {
          account.totalAppsBuilt += 1;
        } else {
          account.totalChatsUsed += 1;
        }
        account.updatedAt = Date.now();
        persistStore();
      }
      res.json({
        ok: true,
        deductedTenths: 0,
        isUnlimited: true,
        account,
        ledgerToken: signLedgerSnapshot(account)
      });
      return;
    }
    if (costTenths === 0) {
      res.json({
        ok: true,
        deductedTenths: 0,
        account,
        ledgerToken: signLedgerSnapshot(account)
      });
      return;
    }
    if (account.creditTenths < costTenths) {
      res.status(402).json({
        error: `Insufficient credits (${formatCredits(account.creditTenths)} left, need ${formatCredits(costTenths)}). Purchase 10 credits for \u20B92 to continue.`,
        insufficientCredits: true,
        neededTenths: costTenths,
        account,
        ledgerToken: signLedgerSnapshot(account)
      });
      return;
    }
    account.creditTenths -= costTenths;
    if (tool === "game") {
      account.totalAppsBuilt += 1;
    } else {
      account.totalChatsUsed += 1;
    }
    account.updatedAt = Date.now();
    persistStore();
    res.json({
      ok: true,
      deductedTenths: costTenths,
      consumeReceipt: signConsumeReceipt({ uid: account.uid, costTenths, tool }),
      account,
      ledgerToken: signLedgerSnapshot(account)
    });
  });
  app2.post("/api/credits/refund", (req, res) => {
    const body = req.body || {};
    const receiptToken = typeof body.receipt === "string" ? body.receipt.trim() : "";
    const parsed = verifyHmacPayload(receiptToken);
    if (!parsed || parsed.typ !== "consume_receipt_v1" || !parsed.id || !parsed.uid || typeof parsed.costTenths !== "number" || parsed.costTenths <= 0 || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      res.status(400).json({ error: "Invalid or expired credit refund receipt." });
      return;
    }
    if (refundedReceiptIds.has(parsed.id)) {
      res.status(409).json({ error: "Credit refund already processed." });
      return;
    }
    refundedReceiptIds.add(parsed.id);
    if (refundedReceiptIds.size > 2e3) {
      const first = refundedReceiptIds.values().next().value;
      if (first) refundedReceiptIds.delete(first);
    }
    const snapshotToken = (typeof body.ledgerToken === "string" ? body.ledgerToken : void 0) || (typeof req.headers["x-nexora-ledger"] === "string" ? req.headers["x-nexora-ledger"] : void 0);
    const account = getOrCreateAccount(parsed.uid, void 0, snapshotToken);
    account.creditTenths += Math.round(parsed.costTenths);
    if (parsed.tool === "game" && account.totalAppsBuilt > 0) {
      account.totalAppsBuilt -= 1;
    } else if (parsed.tool !== "game" && account.totalChatsUsed > 0) {
      account.totalChatsUsed -= 1;
    }
    account.updatedAt = Date.now();
    persistStore();
    res.json({
      ok: true,
      refundedTenths: parsed.costTenths,
      account,
      ledgerToken: signLedgerSnapshot(account)
    });
  });
  app2.post("/api/payments/submit", (req, res) => {
    const body = req.body || {};
    const uid = sanitizeUid(body.uid);
    if (!uid) {
      res.status(400).json({ error: "Valid uid is required to submit payment." });
      return;
    }
    const rawCredits = Number(body.creditsAmount);
    if (!Number.isFinite(rawCredits) || rawCredits < MIN_PURCHASE_CREDITS || rawCredits > MAX_PURCHASE_CREDITS) {
      res.status(400).json({
        error: `Select between ${MIN_PURCHASE_CREDITS} and ${MAX_PURCHASE_CREDITS.toLocaleString()} credits (10 credits = \u20B92).`
      });
      return;
    }
    const creditsAmount = clampPurchaseCredits(rawCredits);
    const authoritativeAmountInr = calculateCreditsPriceInr(creditsAmount);
    const snapshotToken = (typeof body.ledgerToken === "string" ? body.ledgerToken : void 0) || (typeof req.headers["x-nexora-ledger"] === "string" ? req.headers["x-nexora-ledger"] : void 0);
    const account = getOrCreateAccount(
      uid,
      {
        email: typeof body.email === "string" ? body.email : void 0,
        displayName: typeof body.displayName === "string" ? body.displayName : void 0
      },
      snapshotToken
    );
    const confirmationId = typeof body.confirmationId === "string" ? body.confirmationId.trim().slice(0, 120) : "";
    const requestRecord = {
      id: `pay_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      creditsAmount,
      amountInr: authoritativeAmountInr,
      confirmationId,
      status: "pending",
      createdAt: Date.now()
    };
    ledger.paymentRequests.unshift(requestRecord);
    if (ledger.paymentRequests.length > 500) {
      ledger.paymentRequests.length = 500;
    }
    persistStore();
    res.json({
      ok: true,
      request: requestRecord,
      message: "Credit will be sent in 24 hours after payment verification."
    });
  });
  app2.post("/api/admin/login", (req, res) => {
    const body = req.body || {};
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!id || !password || !verifyAdminCredentials(id, password)) {
      res.status(401).json({ error: "Invalid Admin ID or Password." });
      return;
    }
    const token = signAdminToken(id);
    res.json({
      ok: true,
      adminId: id,
      token,
      expiresInMs: ADMIN_TOKEN_TTL_MS
    });
  });
  app2.post("/api/admin/login-firebase", async (req, res) => {
    const body = req.body || {};
    const idToken = typeof body.idToken === "string" ? body.idToken.trim() : "";
    if (!idToken) {
      res.status(400).json({ error: "Firebase ID token is required." });
      return;
    }
    const segments = idToken.split(".");
    if (segments.length !== 3) {
      res.status(401).json({ error: "Invalid Firebase session token." });
      return;
    }
    let expectedUid = "";
    try {
      const payload = JSON.parse(Buffer.from(segments[1], "base64url").toString("utf8"));
      expectedUid = payload.sub || payload.user_id || "";
    } catch {
      res.status(401).json({ error: "Malformed Firebase session token." });
      return;
    }
    if (!expectedUid) {
      res.status(401).json({ error: "Missing user ID in Firebase token." });
      return;
    }
    const verified = await verifyFirebaseIdTokenIfProvided(idToken, expectedUid);
    if (!verified.ok || !verified.verifiedByAuthority || !verified.emailVerified || !isUnlimitedCreditEmail(verified.email)) {
      res.status(403).json({
        error: "Only the verified Admin Google account (arryanprratap@gmail.com) can unlock Admin Console."
      });
      return;
    }
    const adminId = verified.email || "Admin";
    const token = signAdminToken(adminId);
    res.json({
      ok: true,
      adminId,
      token,
      expiresInMs: ADMIN_TOKEN_TTL_MS
    });
  });
  app2.get("/api/admin/overview", requireAdminAuth, (_req, res) => {
    const now = Date.now();
    const users = Object.values(ledger.accounts).sort((a, b) => b.updatedAt - a.updatedAt);
    const pendingPayments = ledger.paymentRequests.filter((p) => p.status === "pending");
    const bannedCount = users.filter((u) => isAccountCurrentlyBanned(u.banUntil, now)).length;
    const totalCreditsTenths = users.reduce((sum, u) => sum + Math.max(0, u.creditTenths), 0);
    res.json({
      users,
      paymentRequests: ledger.paymentRequests,
      stats: {
        totalUsers: users.length,
        pendingPayments: pendingPayments.length,
        bannedUsers: bannedCount,
        totalCreditsInSystem: Number((totalCreditsTenths / 10).toFixed(1))
      }
    });
  });
  app2.post("/api/admin/send-credits", requireAdminAuth, (req, res) => {
    const body = req.body || {};
    const uid = sanitizeUid(body.uid);
    const credits = Number(body.credits);
    if (!uid) {
      res.status(400).json({ error: "Valid target user uid is required." });
      return;
    }
    if (!Number.isFinite(credits) || credits <= 0 || credits > 1e5) {
      res.status(400).json({ error: "Enter a valid positive credit amount." });
      return;
    }
    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    const addTenths = Math.round(credits * 10);
    account.creditTenths += addTenths;
    account.updatedAt = Date.now();
    persistStore();
    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account),
      addedCredits: credits
    });
  });
  app2.post("/api/admin/deduct-credits", requireAdminAuth, (req, res) => {
    const body = req.body || {};
    const uid = sanitizeUid(body.uid);
    const credits = Number(body.credits);
    if (!uid) {
      res.status(400).json({ error: "Valid target user uid is required." });
      return;
    }
    if (!Number.isFinite(credits) || credits <= 0 || credits > 1e5) {
      res.status(400).json({ error: "Enter a valid positive credit amount to deduct." });
      return;
    }
    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    const deductTenths = Math.round(credits * 10);
    if (deductTenths <= 0) {
      res.status(400).json({ error: "Credit deduction amount must be at least 0.1 credits." });
      return;
    }
    const actualDeductedTenths = Math.min(Math.max(0, account.creditTenths), deductTenths);
    account.creditTenths = Math.max(0, account.creditTenths - deductTenths);
    account.updatedAt = Date.now();
    persistStore();
    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account),
      deductedCredits: Number((actualDeductedTenths / 10).toFixed(1))
    });
  });
  app2.post("/api/admin/payments/:id/resolve", requireAdminAuth, (req, res) => {
    const reqId = (req.params.id || "").trim();
    const body = req.body || {};
    const action = body.action === "approve" || body.action === "reject" ? body.action : null;
    if (!action) {
      res.status(400).json({ error: "Action must be approve or reject." });
      return;
    }
    let record = ledger.paymentRequests.find((p) => p.id === reqId);
    if (!record && body.paymentSeed && sanitizeUid(body.paymentSeed.uid)) {
      const seedUid = sanitizeUid(body.paymentSeed.uid);
      const seededCredits = clampPurchaseCredits(Number(body.paymentSeed.creditsAmount || MIN_PURCHASE_CREDITS));
      record = {
        id: reqId,
        uid: seedUid,
        email: typeof body.paymentSeed.email === "string" && body.paymentSeed.email.trim() ? body.paymentSeed.email.trim().slice(0, 160) : `${seedUid}@nexora.user`,
        displayName: typeof body.paymentSeed.displayName === "string" && body.paymentSeed.displayName.trim() ? body.paymentSeed.displayName.trim().slice(0, 100) : "Creator",
        creditsAmount: seededCredits,
        amountInr: calculateCreditsPriceInr(seededCredits),
        confirmationId: typeof body.paymentSeed.confirmationId === "string" ? body.paymentSeed.confirmationId.trim().slice(0, 120) : "",
        status: "pending",
        createdAt: typeof body.paymentSeed.createdAt === "number" && Number.isFinite(body.paymentSeed.createdAt) ? body.paymentSeed.createdAt : Date.now()
      };
      ledger.paymentRequests.unshift(record);
    }
    if (!record) {
      res.status(404).json({ error: "Payment request not found." });
      return;
    }
    if (record.status !== "pending") {
      res.status(400).json({ error: `Payment request already ${record.status}.` });
      return;
    }
    record.status = action === "approve" ? "approved" : "rejected";
    record.resolvedAt = Date.now();
    if (typeof body.adminNote === "string" && body.adminNote.trim()) {
      record.adminNote = body.adminNote.trim().slice(0, 200);
    }
    let updatedAccount = null;
    if (action === "approve") {
      const overrideVal = Number(body.creditsOverride);
      const grantCredits = Number.isFinite(overrideVal) && overrideVal > 0 && overrideVal <= 1e5 ? overrideVal : record.creditsAmount;
      updatedAccount = getOrSeedAccountForAdmin(record.uid, {
        ...body.userSeed || {},
        email: body.userSeed?.email || record.email,
        displayName: body.userSeed?.displayName || record.displayName
      });
      updatedAccount.creditTenths += Math.round(grantCredits * 10);
      updatedAccount.updatedAt = Date.now();
    }
    persistStore();
    res.json({
      ok: true,
      request: record,
      account: updatedAccount,
      ...updatedAccount ? { ledgerToken: signLedgerSnapshot(updatedAccount) } : {}
    });
  });
  app2.post("/api/admin/users/:uid/ban", requireAdminAuth, (req, res) => {
    const uid = sanitizeUid(req.params.uid);
    if (!uid) {
      res.status(400).json({ error: "Valid uid is required." });
      return;
    }
    const body = req.body || {};
    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    if (body.unban === true) {
      account.banUntil = null;
      account.banReason = void 0;
    } else if (body.permanent === true) {
      account.banUntil = -1;
      account.banReason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 200) : "Suspended by Admin";
    } else {
      const untilMs = Number(body.banUntil);
      if (!Number.isFinite(untilMs) || untilMs <= Date.now()) {
        res.status(400).json({
          error: "Please choose a future date/time for suspension or select Permanent Ban."
        });
        return;
      }
      account.banUntil = untilMs;
      account.banReason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 200) : "Suspended by Admin";
    }
    account.updatedAt = Date.now();
    persistStore();
    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account),
      isBanned: isAccountCurrentlyBanned(account.banUntil),
      banMessage: formatBanStatusLabel(account.banUntil, account.banReason)
    });
  });
  app2.post("/api/admin/users/:uid/unlimited", requireAdminAuth, (req, res) => {
    const uid = sanitizeUid(req.params.uid);
    if (!uid) {
      res.status(400).json({ error: "Valid uid is required." });
      return;
    }
    const body = req.body || {};
    const account = getOrSeedAccountForAdmin(uid, body.userSeed);
    account.isUnlimited = body.isUnlimited !== false;
    account.updatedAt = Date.now();
    persistStore();
    res.json({
      ok: true,
      account,
      ledgerToken: signLedgerSnapshot(account)
    });
  });
}

// src/utils/nexoraChatbot.ts
function tokenizeMath(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = "";
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === ".") dots++;
        if (dots > 1) return null;
        num += expr[i++];
      }
      if (num === ".") return null;
      tokens.push(num);
      continue;
    }
    if ("+-*/^()%".includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let word = "";
      while (i < expr.length && /[a-zA-Z]/.test(expr[i])) {
        word += expr[i++];
      }
      tokens.push(word.toLowerCase());
      continue;
    }
    return null;
  }
  return tokens;
}
function evaluateSafeMathExpression(rawInput) {
  const cleaned = rawInput.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,/g, "").trim();
  if (!cleaned || cleaned.length > 140) return null;
  const tokens = tokenizeMath(cleaned);
  if (!tokens || tokens.length === 0) return null;
  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];
  const parsePrimary = () => {
    const t = peek();
    if (!t) return null;
    if (t === "+" || t === "-") {
      consume();
      const val = parsePrimary();
      if (val === null) return null;
      return t === "-" ? -val : val;
    }
    if (t === "(") {
      consume();
      const inner = parseAddSub();
      if (inner === null || consume() !== ")") return null;
      return inner;
    }
    if (/^(?:\d+\.?\d*|\.\d+)$/.test(t)) {
      consume();
      const val = Number(t);
      if (peek() === "%") {
        consume();
        return val / 100;
      }
      return Number.isFinite(val) ? val : null;
    }
    if (t === "pi") {
      consume();
      return Math.PI;
    }
    if (t === "e") {
      consume();
      return Math.E;
    }
    const funcs = {
      sqrt: Math.sqrt,
      abs: Math.abs,
      sin: (d) => Math.sin(d * Math.PI / 180),
      cos: (d) => Math.cos(d * Math.PI / 180),
      tan: (d) => Math.tan(d * Math.PI / 180),
      log: Math.log10,
      ln: Math.log,
      round: Math.round,
      floor: Math.floor,
      ceil: Math.ceil
    };
    if (funcs[t]) {
      consume();
      if (consume() !== "(") return null;
      const arg = parseAddSub();
      if (arg === null || consume() !== ")") return null;
      const out = funcs[t](arg);
      return Number.isFinite(out) ? out : null;
    }
    return null;
  };
  const parsePow = () => {
    const left = parsePrimary();
    if (left === null) return null;
    if (peek() === "^") {
      consume();
      const right = parsePow();
      if (right === null) return null;
      const out = Math.pow(left, right);
      return Number.isFinite(out) ? out : null;
    }
    return left;
  };
  const parseMulDiv = () => {
    let left = parsePow();
    if (left === null) return null;
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parsePow();
      if (right === null) return null;
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) return null;
        left /= right;
      } else {
        if (right === 0) return null;
        left %= right;
      }
      if (!Number.isFinite(left)) return null;
    }
    return left;
  };
  const parseAddSub = () => {
    let left = parseMulDiv();
    if (left === null) return null;
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseMulDiv();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
      if (!Number.isFinite(left)) return null;
    }
    return left;
  };
  const result = parseAddSub();
  if (result === null || pos !== tokens.length) return null;
  return Math.round(result * 1e10) / 1e10;
}
function trySolveMathQuestion(text, lang) {
  const pctMatch = text.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const ans = Math.round(pct / 100 * base * 1e6) / 1e6;
    if (lang === "Hinglish") {
      return `Bilkul! \`${pct}%\` of \`${base}\` = **${ans}**

- Formula: \`(${pct} / 100) \xD7 ${base} = ${ans}\``;
    }
    return `Here you go \u2014 \`${pct}%\` of \`${base}\` is **${ans}**!

- Quick math: \`${pct / 100} \xD7 ${base} = ${ans}\``;
  }
  const unitMatch = text.match(
    /(-?\d+(?:\.\d+)?)\s*(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|cm|m|meters?|feet|ft|inches?|in)\s+(?:to|in|into)\s+(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|cm|m|meters?|feet|ft|inches?|in)/i
  );
  if (unitMatch) {
    const val = Number(unitMatch[1]);
    const from = unitMatch[2].toLowerCase();
    const to = unitMatch[3].toLowerCase();
    let converted = null;
    if (from.startsWith("km") && to.startsWith("mi")) converted = val * 0.621371;
    else if (from.startsWith("mi") && to.startsWith("km")) converted = val * 1.60934;
    else if (from.startsWith("kg") && (to.startsWith("lb") || to.startsWith("pound"))) converted = val * 2.20462;
    else if ((from.startsWith("lb") || from.startsWith("pound")) && to.startsWith("kg")) converted = val / 2.20462;
    else if (from.startsWith("c") && !from.startsWith("cm") && to.startsWith("f") && !to.startsWith("ft") && !to.startsWith("feet")) converted = val * 9 / 5 + 32;
    else if (from.startsWith("f") && !from.startsWith("ft") && !from.startsWith("feet") && to.startsWith("c") && !to.startsWith("cm")) converted = (val - 32) * 5 / 9;
    else if (from === "cm" && (to === "m" || to.startsWith("meter"))) converted = val / 100;
    else if ((from === "m" || from.startsWith("meter")) && to === "cm") converted = val * 100;
    else if ((from === "ft" || from === "feet") && (to === "m" || to.startsWith("meter"))) converted = val * 0.3048;
    else if ((from === "m" || from.startsWith("meter")) && (to === "ft" || to === "feet")) converted = val / 0.3048;
    else if ((from === "in" || from.startsWith("inch")) && to === "cm") converted = val * 2.54;
    else if (from === "cm" && (to === "in" || to.startsWith("inch"))) converted = val / 2.54;
    if (converted !== null) {
      const rounded = Math.round(converted * 1e4) / 1e4;
      return `${val} ${unitMatch[2]} equals **${rounded} ${unitMatch[3]}**.`;
    }
  }
  const linearMatch = text.match(/(-?\d+(?:\.\d+)?)?\s*x\s*([+-]\s*\d+(?:\.\d+)?)?\s*=\s*(-?\d+(?:\.\d+)?)/i);
  if (linearMatch && !/x\^2/i.test(text)) {
    const aStr = (linearMatch[1] || "1").replace(/\s+/g, "");
    const a = aStr === "-" ? -1 : aStr === "+" ? 1 : Number(aStr);
    const b = linearMatch[2] ? Number(linearMatch[2].replace(/\s+/g, "")) : 0;
    const c = Number(linearMatch[3]);
    if (a !== 0 && Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) {
      const x = Math.round((c - b) / a * 1e6) / 1e6;
      return `**x = ${x}**

Here's how that works out:
1. \`${a}x ${b >= 0 ? "+" : "-"} ${Math.abs(b)} = ${c}\`
2. \`${a}x = ${c - b}\`
3. \`x = ${x}\``;
    }
  }
  if (/pythagor/i.test(text)) {
    const nums = text.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
    if (nums.length >= 2) {
      const a = nums[0];
      const b = nums[1];
      const c = Math.round(Math.hypot(a, b) * 1e4) / 1e4;
      return lang === "Hinglish" ? `Sides **${a}** aur **${b}** ke liye hypotenuse **${c}** hoga!

- \`c\xB2 = ${a}\xB2 + ${b}\xB2 = ${a * a} + ${b * b} = ${a * a + b * b}\`
- \`c = \u221A${a * a + b * b} = ${c}\`` : `For sides **${a}** and **${b}**, the hypotenuse is **${c}**!

- \`c\xB2 = ${a}\xB2 + ${b}\xB2 = ${a * a + b * b}\`
- \`c = \u221A${a * a + b * b} = ${c}\``;
    }
    if (lang === "Hinglish") {
      return `Bilkul easy hai! Right-angled triangle me sabse lambi side (**c**) ka square baaki dono sides (**a** aur **b**) ke squares ke sum ke barabar hota hai:

\`a\xB2 + b\xB2 = c\xB2\`

Jaise agar **a = 3** aur **b = 4** hai, toh \`3\xB2 + 4\xB2 = 9 + 16 = 25\`, aur \`\u221A25 = 5\`!`;
    }
    return `In any right-angled triangle, the square of the longest side (the hypotenuse **c**) equals the sum of the squares of the other two sides (**a** and **b**):

\`a\xB2 + b\xB2 = c\xB2\`

For example, with a 3-4-5 triangle: \`3\xB2 + 4\xB2 = 9 + 16 = 25\`, and \`\u221A25 = 5\`.`;
  }
  const strippedPrefix = text.replace(/^(?:what is|calculate|solve|compute|eval(?:uate)?|find|what's|whats)\s+/i, "").replace(/\?+$/, "").trim();
  const directVal = evaluateSafeMathExpression(strippedPrefix);
  if (directVal !== null && /[+\-*/^%()]|sqrt|sin|cos|tan|log|ln/i.test(strippedPrefix)) {
    return `\`${strippedPrefix}\` = **${directVal}**`;
  }
  return null;
}
function analyzeCodeSnippet(code, label = "Your Code") {
  const lines = code.split("\n");
  let parens = 0;
  let braces = 0;
  let brackets = 0;
  for (const ch of code) {
    if (ch === "(") parens++;
    else if (ch === ")") parens--;
    else if (ch === "{") braces++;
    else if (ch === "}") braces--;
    else if (ch === "[") brackets++;
    else if (ch === "]") brackets--;
  }
  const issues = [];
  if (parens !== 0) issues.push(`Unbalanced parentheses \`()\` (off by ${parens > 0 ? `+${parens}` : parens}).`);
  if (braces !== 0) issues.push(`Unbalanced curly braces \`{}\` (off by ${braces > 0 ? `+${braces}` : braces}).`);
  if (brackets !== 0) issues.push(`Unbalanced square brackets \`[]\` (off by ${brackets > 0 ? `+${brackets}` : brackets}).`);
  if (/\bvar\s+/.test(code)) issues.push("Has `var` \u2014 switching to `const` or `let` avoids accidental scoping bugs.");
  if (/innerHTML\s*=/.test(code)) issues.push("Sets `innerHTML` directly \u2014 `textContent` is safer for dynamic text.");
  if (/==(?!=)/.test(code)) issues.push("Uses `==` \u2014 `===` avoids surprise type coercion.");
  const funcs = Array.from(code.matchAll(/(?:function\s+([A-Za-z0-9_$]+)|const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\()/g)).map((m) => m[1] || m[2]).filter(Boolean).slice(0, 8);
  return [
    `I looked over **${label}** (${lines.length} lines):`,
    funcs.length ? `- Functions found: ${funcs.map((f) => `\`${f}()\``).join(", ")}` : null,
    issues.length ? `
**Things worth fixing:**
${issues.map((i) => `- ${i}`).join("\n")}` : `
Brackets \`() {} []\` balance cleanly and I didn't spot any syntax or scoping pitfalls!`
  ].filter(Boolean).join("\n");
}
function summarizePlainText(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => s.length > 12);
  const top = sentences.slice(0, Math.min(4, Math.max(1, sentences.length)));
  if (top.length === 0) {
    return clean.slice(0, 220);
  }
  return `Here are the key takeaways:
${top.map((s) => `- ${s}`).join("\n")}`;
}
function tryGenerateCodeResponse(q) {
  if (!/\b(write|build|create|make|generate|show|give)\b.*\b(code|html|css|javascript|typescript|react|python|sql|script|function|website|counter|luau|roblox|blender|bpy|c#)\b/i.test(q) && !/\b(python code|html code|react component|sql query|javascript function|lua script|blender python)\b/i.test(q)) {
    return null;
  }
  if (/blender|bpy/i.test(q)) {
    return `Here is a clean **Blender Python (\`bpy\`)** script that builds a lit hero mesh with a smooth metallic material:

\`\`\`python
import bpy

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1.2, location=(0, 0, 1.2))
hero = bpy.context.active_object
hero.name = "HeroSphere"
bpy.ops.object.shade_smooth()

mat = bpy.data.materials.new(name="CobaltMetallic")
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.14, 0.45, 0.95, 1.0)
bsdf.inputs["Metallic"].default_value = 0.7
bsdf.inputs["Roughness"].default_value = 0.22
hero.data.materials.append(mat)
\`\`\`

I can expand this with keyframe animation or camera tracking anytime you'd like!`;
  }
  if (/roblox|luau/i.test(q)) {
    return `Here is a crisp **Roblox Luau** script with smooth delta-time movement:

\`\`\`lua
local RunService = game:GetService("RunService")
local part = script.Parent
local speed = 4
local t = 0

RunService.Heartbeat:Connect(function(dt)
	t += dt
	part.CFrame = part.CFrame * CFrame.Angles(0, dt * speed, 0)
	part.Position = Vector3.new(part.Position.X, 4 + math.sin(t * 2) * 0.6, part.Position.Z)
end)
\`\`\`

Happy to customize this for leaderstats, doors, cars, or NPC AI!`;
  }
  if (/python/i.test(q)) {
    return `Here is a clean **Python** example for you:

\`\`\`python
def rank_items(items: list[str]) -> list[dict]:
    seen = set()
    results = []
    for index, raw in enumerate(items, start=1):
        cleaned = " ".join(raw.split())
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            results.append({"rank": index, "label": cleaned, "length": len(cleaned)})
    return results

if __name__ == "__main__":
    print(rank_items(["NEXORA", "3D World", "nexora", "Studio"]))
\`\`\`

Want me to adapt it for CSV files, FastAPI, or a specific game loop?`;
  }
  if (/sql/i.test(q)) {
    return `Here is a clean parameterized **SQL** query:

\`\`\`sql
SELECT
  id,
  title,
  category,
  created_at
FROM projects
WHERE status = 'active'
ORDER BY created_at DESC
LIMIT 25;
\`\`\`

Let me know your exact tables if you want a \`JOIN\` or grouping added!`;
  }
  if (/react|component|tsx|typescript/i.test(q)) {
    return `Here is a clean **React + TypeScript** component:

\`\`\`tsx
import React, { useState } from 'react';

export function InteractiveCard({ title }: { title: string }) {
  const [count, setCount] = useState(0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Count: <span className="font-mono font-semibold">{count}</span>
      </p>
      <button
        type="button"
        onClick={() => setCount((c) => c + 1)}
        className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
      >
        Increment
      </button>
    </div>
  );
}
\`\`\`

Just say what extra props or styles you'd like!`;
  }
  return `Here is a self-contained **HTML/CSS/JS** snippet ready to run:

\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Interactive Counter</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
    .card { width: min(92vw, 380px); padding: 24px; border-radius: 16px; background: #1e293b; border: 1px solid #334155; }
    button { margin-top: 12px; padding: 10px 18px; border: 0; border-radius: 10px; background: #06b6d4; color: #082f49; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Interactive Counter</h2>
    <p id="status">Count: 0</p>
    <button id="btn" type="button">Tap Me</button>
  </div>
  <script>
    let count = 0;
    const status = document.getElementById('status');
    document.getElementById('btn').addEventListener('click', () => {
      count += 1;
      status.textContent = 'Count: ' + count;
    });
  </script>
</body>
</html>
\`\`\``;
}
var KNOWLEDGE_TOPICS = [
  // Science & Space
  {
    keywords: ["sky", "blue", "rayleigh", "scattering", "atmosphere", "sunset", "red"],
    match: /why is the sky blue|sky blue|rayleigh/i,
    english: `The sky looks blue because of **Rayleigh scattering**!

Sunlight looks white, but it's actually a rainbow of colors with different wavelengths:
- **Blue & violet light** travel in short, choppy waves, so when sunlight hits nitrogen and oxygen molecules in Earth's atmosphere, blue light scatters in every direction across the sky.
- At **sunset**, sunlight travels through way more atmosphere, scattering the blue away before it reaches your eyes \u2014 leaving gorgeous reds, oranges, and pinks behind.`,
    hinglish: `Aasman neela **Rayleigh scattering** ki wajah se dikhta hai!

Sunlight safed lagti hai par usme saare colors hote hain. **Blue light** ke waves chhote hote hain, isliye jab dhoop hawa ke molecules se takraati hai toh blue color poore aasman me sabse zyada fail jaata hai. Sunset ke time light zyada door se aati hai, isliye blue fail kar khatam ho jaata hai aur humein **orange-red** aasman dikhta hai!`
  },
  {
    keywords: ["black hole", "event horizon", "singularity", "hawking"],
    match: /black hole|event horizon|singularity/i,
    english: `A **black hole** is a region in space where gravity is so unbelievably strong that nothing \u2014 not even light \u2014 can escape once it crosses the **event horizon** (the point of no return).

- They usually form when a massive star runs out of fuel and collapses inward under its own gravity.
- Near a black hole, **time slows down** compared to people far away (Einstein's relativity!).
- At the center of our Milky Way sits a supermassive black hole called **Sagittarius A*** \u2014 about 4 million times the mass of our Sun.`,
    hinglish: `**Black hole** space ki aisi jagah hai jahan gravity itni zyada hoti hai ki wahan se **light bhi wapas bahar nahi nikal sakti**!

- Jab koi bahut bada tara (star) apna fuel khatam karke apne hi weight se andar pichak jaata hai, tab black hole banta hai.
- Iske border ko **Event Horizon** kehte hain \u2014 uske paas time bhi slow chalne lagta hai!`
  },
  {
    keywords: ["quantum", "superposition", "qubit", "entanglement"],
    match: /quantum|superposition|qubit|entanglement/i,
    english: `Think of a normal coin resting on a table: it's either **Heads** or **Tails**.

Now imagine spinning that coin:
- While it's **spinning**, it isn't strictly Heads or Tails yet \u2014 it's in a smooth blend of both possibilities at the same time. That's **quantum superposition**!
- The instant you press your hand down to look, it snaps into one final result.

In quantum computing, a normal computer bit is \`0\` or \`1\`, while a **qubit** uses superposition to explore huge numbers of combinations simultaneously.`,
    hinglish: `Ek normal coin table par ya toh **Heads** hota hai ya **Tails**. Jab aap us coin ko **spin** kar dete ho, jab tak woh ghum raha hai tab tak woh dono possibilities ke mix me hota hai \u2014 isi ko **Quantum Superposition** kehte hain! Haath rakhkar check karte hi woh ek final answer par ruk jaata hai.`
  },
  {
    keywords: ["photosynthesis", "chlorophyll", "plant", "plants", "leaves", "oxygen"],
    match: /photosynthesis|chlorophyll|how do plants make food/i,
    english: `**Photosynthesis** is how green plants cook their own food using sunlight, water, and carbon dioxide:

\`6 CO\u2082 + 6 H\u2082O + Sunlight \u2192 C\u2086H\u2081\u2082O\u2086 (Glucose) + 6 O\u2082\`

1. Roots drink up water from the soil.
2. Tiny pores in leaves (\`stomata\`) breathe in carbon dioxide (\`CO\u2082\`).
3. **Chlorophyll** (what makes leaves green) turns that sunlight energy into sugar to help the plant grow \u2014 and releases fresh **oxygen** for us to breathe!`,
    hinglish: `**Photosynthesis** woh process hai jisse hare paudhe dhoop, paani aur \`CO\u2082\` se apna khana (glucose) banate hain:

\`6 CO\u2082 + 6 H\u2082O + Sunlight \u2192 Glucose + Oxygen (O\u2082)\`

Jaden paani leti hain, patte \`CO\u2082\` lete hain, aur green **chlorophyll** dhoop ki energy se glucose banakar humein fresh **oxygen** deta hai!`
  },
  {
    keywords: ["newton", "gravity", "motion", "inertia", "force", "laws of motion"],
    match: /newton|gravity|laws? of motion|inertia/i,
    english: `Here are **Newton's Three Laws of Motion** in plain English:

1. **Inertia:** Something sitting still stays still, and something moving keeps moving in a straight line unless a force pushes or pulls it *(like your body lurching forward when a car brakes)*.
2. **\`F = m \xD7 a\`:** Heavier things take more force to speed up *(an empty shopping cart vs. a packed one)*.
3. **Action & Reaction:** Every push creates an equal push back in the opposite direction *(a rocket blasting gas downward shoots the rocket upward)*.`,
    hinglish: `**Newton ke 3 Laws** bilkul simple bhasha me:
1. **Inertia:** Koi cheez tab tak nahi hilti ya rukti jab tak uspe force na lage (bus ke achanak brake maarne par aage jhukna).
2. **\`F = m \xD7 a\`:** Jitna bhaari object, utna zyada force lagana padega.
3. **Action-Reaction:** Har action ka barabar aur ulta reaction hota hai (rocket neeche gas chhodta hai aur upar udta hai).`
  },
  {
    keywords: ["solar system", "planets", "sun", "mars", "jupiter", "saturn", "earth", "moon", "mercury", "venus"],
    match: /solar system|planets|how many planets|milky way|mars|jupiter|saturn/i,
    english: `Our **Solar System** orbits the Sun and has **8 official planets** (in order from the Sun):

1. **Mercury** \u2014 smallest & closest, extreme hot/cold swings
2. **Venus** \u2014 hottest planet (thick greenhouse atmosphere!)
3. **Earth** \u2014 our home, liquid water & life
4. **Mars** \u2014 the Red Planet, home to Olympus Mons (largest volcano in the solar system)
5. **Jupiter** \u2014 giant gas planet with the Great Red Spot storm
6. **Saturn** \u2014 famous for its bright icy ring system
7. **Uranus** \u2014 spins completely sideways like a rolling ball
8. **Neptune** \u2014 deep icy blue with supersonic winds`
  },
  {
    keywords: ["dna", "genetics", "gene", "genes", "chromosome"],
    match: /\bdna\b|genetics|chromosom/i,
    english: `**DNA** (*Deoxyribonucleic Acid*) is the instruction manual inside almost every living cell!

- It looks like a twisted ladder (**double helix**) made from four chemical "letters": **A, T, C, and G** (A always pairs with T, C always pairs with G).
- Those letters spell out **genes**, which tell your body how to build proteins \u2014 shaping everything from your eye color to how your cells repair themselves.`
  },
  {
    keywords: ["human brain", "brain", "neurons", "memory", "neuroscience"],
    match: /human brain|how does the brain|neurons|memory work/i,
    english: `Your **brain** weighs around 1.4 kg (~3 lbs) yet contains roughly **86 billion neurons** firing tiny electrical and chemical signals!

- **Prefrontal cortex** handles planning, decisions, and personality.
- **Hippocampus** turns short-term experiences into long-term memories (especially during deep sleep!).
- **Amygdala** handles fast emotional reactions like fear and excitement.
Fun fact: even though it's only ~2% of your body weight, your brain uses about **20% of your daily energy**!`
  },
  {
    keywords: ["electricity", "voltage", "current", "battery", "circuit", "ohm"],
    match: /electricity|voltage|electric current|how do batteries|ohm/i,
    english: `Think of **electricity** like water flowing through a pipe:

- **Voltage (Volts)** is the water pressure pushing electrons forward.
- **Current (Amps)** is how much flow is actually moving past a point each second.
- **Resistance (Ohms)** is a narrow pinch in the pipe slowing the flow down.

And a **battery** uses a chemical reaction inside two separated sides (anode & cathode) so electrons want to travel through your device's circuit to reach the other side!`
  },
  {
    keywords: ["rain", "water cycle", "clouds", "thunder", "lightning", "weather"],
    match: /how does rain|water cycle|why does it rain|lightning|clouds/i,
    english: `Rain happens through Earth's **Water Cycle**:

1. **Evaporation:** The Sun warms oceans, rivers, and soil, turning liquid water into invisible vapor that rises.
2. **Condensation:** High up in the cold sky, that vapor cools around tiny dust specks and forms **clouds**.
3. **Precipitation:** When water droplets bump together and get too heavy to float in the air currents, gravity pulls them down as **rain** (or snow when freezing)!`
  },
  {
    keywords: ["evolution", "darwin", "natural selection", "dinosaurs"],
    match: /evolution|natural selection|darwin|dinosaurs/i,
    english: `**Evolution by natural selection** means living populations gradually adapt over many generations:

- Individuals naturally have slight differences (say, thicker fur or faster legs).
- Traits that help survive and have offspring in a given environment get passed down more often.
- Over thousands or millions of years, tiny advantages add up into completely new species! And fun fact: **birds** are literally living theropod dinosaurs!`
  },
  // Tech, AI, Coding & 3D Game Creation
  {
    keywords: ["ai", "artificial intelligence", "machine learning", "neural network", "llm", "chatgpt"],
    match: /how does ai work|artificial intelligence|machine learning|neural network/i,
    english: `Modern **Artificial Intelligence** works by spotting mathematical patterns in massive amounts of examples rather than following rigid human-written \`if/else\` rules!

- In **Machine Learning**, a **neural network** adjusts millions (or billions) of tiny number weights every time it makes a guess and checks how close it was.
- **Language Models** break text into small pieces called **tokens** and predict the most helpful next piece in context \u2014 which lets them answer questions, write code, summarize, and translate.`
  },
  {
    keywords: ["internet", "wifi", "http", "dns", "ip address", "website"],
    match: /how does the internet|what is dns|ip address|how wifi works/i,
    english: `Here's what happens in a split second when you open a website:

1. **DNS** acts like the internet's phonebook \u2014 turning a name like \`example.com\` into an **IP address** (like \`93.184.216.34\`).
2. Your request gets chopped into tiny digital **packets** that travel over Wi-Fi, fiber-optic undersea cables, and routers to the server.
3. The server sends back HTML, CSS, JavaScript, and images, and your browser assembles the page on your screen!`
  },
  {
    keywords: ["cpu", "gpu", "ram", "processor", "graphics card"],
    match: /\bcpu\b|\bgpu\b|\bram\b|graphics card|processor/i,
    english: `Quick difference between the three main parts of a computer:

- **CPU (Processor):** Like a super-smart head chef \u2014 handles complex step-by-step logic and runs your OS & apps fast.
- **GPU (Graphics Card):** Like thousands of line cooks working in parallel \u2014 renders millions of 3D pixels, shaders, and AI matrix math at the same time!
- **RAM (Memory):** Your kitchen countertop \u2014 super-fast temporary workspace for apps currently open (cleared when you shut down).`
  },
  {
    keywords: ["blender", "prisma", "3d modeling", "rigging", "pbr", "mesh", "shader", "gltf", "glb"],
    match: /blender|prisma 3d|pbr material|gltf|\.glb|3d modeling/i,
    english: `In **3D modeling (like Blender or Prisma 3D)**, everything starts from three core layers:

1. **Mesh Geometry:** Vertices (points), edges (lines), and faces/triangles sculpted or combined from primitives like cubes, spheres, cylinders, and extrusions.
2. **PBR Materials:** Realistic shading controlled by **Base Color**, **Metallic** (0 for plastic/wood, 1 for chrome/gold), **Roughness** (0 mirror-glossy to 1 matte), plus Clearcoat or Emissive glow.
3. **Keyframes & Rigging:** Recording position, rotation, and scale at different timestamps so objects smoothly animate \u2014 then exporting as **.GLB** or **Blender Python**!`
  },
  {
    keywords: ["roblox", "unity", "unreal", "game dev", "game engine", "threejs", "three.js"],
    match: /roblox studio|unity engine|game engine|how games are made|three\.?js/i,
    english: `Every 3D game engine (**Three.js, Unity, Unreal, Roblox Studio**) runs the same heartbeat **Game Loop** 60 times a second:

1. **Input:** Read keyboard, mouse, controller, or mobile touch joystick.
2. **Update (\`deltaTime\`):** Move characters, check AABB/raycast collisions, run physics & enemy AI using elapsed frame time so speed stays identical on every device.
3. **Render:** Project 3D meshes, PBR materials, lights, and shadows onto the screen camera!`
  },
  // History & World
  {
    keywords: ["world war", "ww1", "ww2", "history", "roman empire", "egypt", "pyramids"],
    match: /world war|ww1|ww2|pyramids|ancient egypt|roman empire/i,
    english: `Here's a quick, clear snapshot across ancient & modern history:

- **Ancient Egypt & Pyramids:** Built over 4,500 years ago (the Great Pyramid of Giza around 2560 BC) using ~2.3 million limestone blocks as monumental tombs for pharaohs like Khufu.
- **Roman Empire:** Grew from a republic into a powerhouse spanning Europe, North Africa, and the Middle East \u2014 giving us roads, aqueducts, legal systems, and concrete architecture.
- **World War II (1939\u20131945):** The largest global conflict in history, between the Allies and Axis powers, reshaping modern borders, founding the United Nations, and sparking the Space & Computer ages.

Ask me about any specific era, empire, or event if you want to zoom in!`
  },
  {
    keywords: ["moon landing", "apollo 11", "neil armstrong", "nasa", "isro", "chandrayaan", "spacecraft"],
    match: /moon landing|apollo 11|neil armstrong|isro|chandrayaan|space race/i,
    english: `Humans first walked on the Moon on **July 20, 1969** during NASA's **Apollo 11** mission \u2014 **Neil Armstrong** and **Buzz Aldrin** landed in the Eagle module while **Michael Collins** orbited above!

More recently, India's **ISRO Chandrayaan-3** (2023) made history as the first mission ever to soft-land near the **Moon's south pole**, where shadowed craters hold water ice crucial for future lunar bases.`
  },
  {
    keywords: ["india", "capital", "delhi", "taj mahal", "cricket", "earth population", "continents", "oceans"],
    match: /capital of india|taj mahal|continents|oceans|tallest mountain|everest/i,
    english: `Here are the quick facts:

- **7 Continents:** Asia, Africa, North America, South America, Antarctica, Europe, Australia (Oceania).
- **5 Oceans:** Pacific (largest!), Atlantic, Indian, Southern, Arctic.
- **Tallest Mountain:** **Mount Everest** (8,848.86 m / 29,031.7 ft) in the Himalayas; **Mauna Kea** is actually taller (~10,210 m) if measured from its ocean-floor base!
- **India:** Capital is **New Delhi**; the **Taj Mahal** in Agra was commissioned in 1632 by Emperor Shah Jahan.`
  },
  // Health, Food, Daily Life, Fitness & Sports
  {
    keywords: ["sleep", "insomnia", "tired", "rest", "dream", "dreams", "rem"],
    match: /why do we sleep|how much sleep|sleep better|dreams|rem sleep/i,
    english: `We spend about a third of our lives asleep because the brain uses sleep as its **overnight maintenance shift**:

- **Deep Sleep** repairs muscles, releases growth hormones, and clears metabolic waste out of brain tissue.
- **REM Sleep** (when most vivid dreams happen) sorts emotions and locks in new memories and skills you learned that day.
- For better sleep tonight: keep your room cool and dark, avoid heavy caffeine 8+ hours before bed, and dim bright phone screens ~30 minutes before sleeping.`
  },
  {
    keywords: ["workout", "gym", "muscle", "protein", "fitness", "weight loss", "lose weight", "cardio"],
    match: /build muscle|workout|lose weight|fat loss|protein|fitness/i,
    english: `Getting fitter really comes down to consistency across three basics:

1. **Movement / Training:** Mix **strength training** 3\u20134 days a week (squats, push-ups, rows, presses \u2014 slowly adding reps or weight) with brisk walking or cardio you enjoy.
2. **Nutrition:** Hit solid protein (~1.4\u20131.8g per kg of target body weight), prioritize whole foods/veggies/hydration, and keep calories slightly under maintenance for fat loss or slightly above for muscle gain.
3. **Recovery:** Aim for **7\u20139 hours of sleep** \u2014 muscles actually rebuild while you rest, not inside the gym!`
  },
  {
    keywords: ["pasta", "recipe", "cook", "cooking", "biryani", "pizza", "chai", "tea", "coffee", "food"],
    match: /recipe|how to make.*(pasta|chai|tea|coffee|pizza|biryani|omelette|pancake)|cook/i,
    english: `Here is a foolproof 15-minute **Garlic Butter & Herb Pasta** (or **Masala Chai** below!):

**Quick Garlic Pasta:**
1. Boil pasta in well-salted water until al dente; save **half a cup of pasta water** before draining.
2. Saut\xE9 sliced garlic + chili flakes in 2 tbsp olive oil/butter for 60 seconds (don't brown!).
3. Toss in the pasta, saved starchy water, grated parmesan, black pepper, and fresh basil/parsley \u2014 stir fast so it turns silky!

*(And if you wanted **Masala Chai**: simmer crushed ginger + 2 green cardamom pods + milk + water + black tea leaves + sugar for 4\u20135 minutes until rich caramel-tan and strain hot!)*`,
    hinglish: `Bilkul! **15-minute Creamy Garlic Pasta** ya **Kadak Masala Chai** dono easy hain:

- **Garlic Pasta:** Pasta ko namak wale paani me boil karke half-cup paani bacha lo. Pan me butter + garlic + chili flakes 1 min bhoono, fir pasta + bacha hua paani + cheese + black pepper daalkar mix kar do!
- **Kadak Masala Chai:** Paani me adrak aur elaichi koot kar ubaalo, fir chai patti + cheeni daal kar 2 min pakao, fir doodh daalkar 2\u20133 ubaal aane do aur chhaan kar piyo!`
  },
  {
    keywords: ["cricket", "football", "soccer", "messi", "ronaldo", "virat", "kohli", "chess", "sports"],
    match: /cricket|football|soccer|offside|chess rules|ipl|world cup/i,
    english: `Sports breakdown right here:

- **Cricket:** Two teams of 11 trade innings scoring **runs** (1s/2s/3s running, **4** if the ball hits the boundary after bouncing, **6** if it clears it on the full) while 10 wickets end an innings.
- **Football (Soccer):** 90 minutes across two halves; **Offside** simply means an attacker can't be closer to the opponent's goal line than the ball AND the second-last defender when the ball is played to them.
- **Chess:** Protect your **King**, control the center four squares early, develop knights and bishops before bringing the Queen out too fast, and castle early for king safety!`
  },
  {
    keywords: ["study", "focus", "procrastinate", "procrastination", "exam", "exams", "pomodoro", "learn faster"],
    match: /study|focus|procrastinat|memorize|pomodoro|exam/i,
    english: `The fastest way to study without burning out is **Active Recall + Pomodoro**:

1. **25/5 Rhythm:** Study focused for 25 minutes (phone in another room), then take a real 5-minute stretch break.
2. **Test Yourself Early:** Instead of re-reading notes 4 times, read a page, close it, and write or speak everything you remember \u2014 gaps stick out immediately!
3. **Feynman Trick:** Try explaining the topic as simply as you would to a 10-year-old friend. Wherever you get stuck is the exact spot to review.`
  },
  // Jokes, Riddles & Fun
  {
    keywords: ["joke", "funny", "laugh", "humor", "comedy"],
    match: /tell me a joke|make me laugh|funny joke|joke sunao/i,
    english: `Haha, okay here's a good one for you:

Why don't scientists trust atoms anymore?
**Because they make up everything!** \u{1F604}

*(Bonus one: A programmer's partner says "Go to the store and get a gallon of milk. If they have eggs, get a dozen." The programmer comes home with 12 gallons of milk \u2014 "They had eggs.")*`,
    hinglish: `Haha suno ek mast joke:

Teacher: "Batao Taj Mahal kahan hai?"
Student: "Sir, jahan kal tha wahin hoga, itna bhaari building kaun utha kar le jayega!" \u{1F604}`
  },
  {
    keywords: ["riddle", "puzzle", "brain teaser"],
    match: /riddle|puzzle|brain teaser/i,
    english: `Here's a fun riddle for you:

**I speak without a mouth and hear without ears. I have no body, yet I come alive with wind. What am I?**

*(Think for a second...)*
**Answer:** An **echo**! Want another one?`
  },
  {
    keywords: ["meaning of life", "happiness", "happy", "life", "philosophy", "love"],
    match: /meaning of life|what is happiness|secret to happiness|what is love/i,
    english: `Deep question \u2014 and honestly a great one! Beyond the classic sci-fi answer (**42** from *The Hitchhiker's Guide to the Galaxy*!), most philosophers and psychologists agree happiness and meaning come down to three grounded things:

1. **Real connection** with people you care about.
2. **Building or learning things** that make you proud or curious.
3. **Being present** enough to enjoy tiny everyday moments \u2014 good music, a quiet walk, or laughing with a friend.`
  },
  {
    keywords: ["samurai", "armor", "katana", "shogun", "bushido", "japan"],
    match: /samurai|katana|shogun|bushido/i,
    english: `**Samurai armor history** spans more than 800 years of Japanese craftsmanship balancing mobility with protection:

- **\u014C-yoroi (Heian\u2013Kamakura period, 10th\u201314th c.):** Boxy armor worn by mounted archers, built from hundreds of small lacquered iron and leather scales (*kozane*) laced together with silk cords (*odoshi*).
- **D\u014D-maru & Hara-ate (Muromachi period):** Closer-fitting, lighter armor wrapped around the torso for fast infantry & sword combat as warfare shifted from horseback archery to foot soldiers.
- **T\u014Dsei-gusoku (Sengoku\u2013Edo period, 16th\u201319th c.):** Modern plate-style armor adapted to resist matchlock firearms (*tanegashima*), featuring solid iron breastplates (*d\u014D*), protective *kabuto* helmets with crests, and throat guards (*nodowa*).`,
    hinglish: `**Samurai armor history** Japan ki 800+ saal purani war craft hai:
- **\u014C-yoroi:** Ghode par ladne wale archers ke liye lacquered iron aur leather scales se bana armor.
- **D\u014D-maru:** Paidal ladne wale warriors ke liye halka aur flexible armor.
- **T\u014Dsei-gusoku:** Sengoku period me guns se bachne ke liye solid iron plates aur *kabuto* helmet wala armor bana!`
  },
  {
    keywords: ["react", "hooks", "usestate", "useeffect", "component", "jsx", "frontend"],
    match: /\breact\b|usestate|useeffect|react hooks/i,
    english: `**React** is a JavaScript library for building fast interactive UIs out of reusable components, and **React Hooks** let functional components manage state and side effects cleanly:

- **\`useState\`:** Stores dynamic UI values (counters, form inputs, toggles) and re-renders the component when updated.
- **\`useEffect\`:** Runs side effects after render \u2014 like fetching APIs, timers, or event listeners \u2014 with a cleanup function.
- **\`useMemo\` / \`useRef\`:** \`useMemo\` caches expensive calculations; \`useRef\` holds mutable DOM references or values without triggering re-renders.`,
    hinglish: `**React Hooks** simple functions hain jo functional components me state aur lifecycle features dete hain:

- **\`useState\`:** Component ka data (jaise score, input text, toggle) store aur update karta hai.
- **\`useEffect\`:** API fetch, timers, ya event listeners jaise side-effects handle karta hai render ke baad.
- **\`useRef\` & \`useMemo\`:** \`useRef\` DOM elements ya values ko bina re-render ke hold karta hai, aur \`useMemo\` heavy calculations cache karta hai!`
  },
  {
    keywords: ["python", "javascript", "typescript", "node", "programming", "coding"],
    match: /\b(what is python|what is javascript|python vs javascript|difference between js and ts|typescript)\b/i,
    english: `Quick breakdown of the top languages:

- **Python:** Clean, English-like syntax; dominant in AI/ML, automation, data science, and fast backend scripting.
- **JavaScript:** Runs natively in every browser (plus servers via Node.js), powering interactive websites, games, and full-stack apps.
- **TypeScript:** JavaScript with static type checking \u2014 catches bugs before your code even runs!`,
    hinglish: `**Python** AI, data science aur automation ke liye best hai kyunki iska syntax bilkul simple hai. **JavaScript** har browser me chalta hai aur websites/3D games banata hai, aur **TypeScript** JavaScript me type safety add karta hai taaki bugs pehle hi pakde jaayein!`
  },
  {
    keywords: ["elon musk", "spacex", "tesla", "starship", "falcon"],
    match: /elon musk|spacex|starship|tesla/i,
    english: `**Elon Musk** is a tech entrepreneur known for founding/leading **SpaceX** (reusable orbital rockets like Falcon 9 and the heavy Starship vehicle), **Tesla** (electric vehicles, battery storage, and autonomous driving software), **Neuralink**, and **xAI**.`,
    hinglish: `**Elon Musk** ek famous tech entrepreneur hain jo **SpaceX** (reusable Falcon 9 & Starship rockets), **Tesla** (electric cars aur battery tech), **Neuralink**, aur **xAI** ke CEO/founder hain.`
  },
  {
    keywords: ["gta", "gta 6", "rockstar", "open world", "3d game", "game studio"],
    match: /\bgta\b|gta\s*6|rockstar games/i,
    english: `**Grand Theft Auto (GTA)** is Rockstar Games' open-world action series \u2014 **GTA VI** takes players back to Leonida (inspired by Vice City / Florida) with dual protagonists Lucia & Jason.

Right inside **AI 3D Game Studio**, you can type prompts like \`GTA 6 neon vice city police chase\` or \`Ferrari highway racing\` to generate playable 3D worlds with unified procedural PBR vehicles, articulated character rigs, and responsive mobile controls!`,
    hinglish: `**GTA 6** Rockstar Games ka upcoming open-world game hai jo Leonida (Vice City / Florida) me set hai! Aur aap **AI 3D Game Studio** tab me \`GTA 6 city\` ya koi bhi 3D game prompt likh kar turant playable 3D game aur procedural PBR 3D world chala sakte ho.`
  },
  {
    keywords: ["money", "finance", "invest", "investing", "saving", "budget", "rich"],
    match: /save money|invest|compound interest|budgeting|50\/30\/20/i,
    english: `The simplest personal finance rule of thumb is the **50 / 30 / 20 framework**:

- **50%** for essentials (rent, groceries, bills, transport).
- **30%** for wants (food out, hobbies, entertainment).
- **20%** straight into savings/investing first!

And why starting early matters: **compound interest** means your returns earn returns of their own \u2014 money invested in your 20s has decades to snowball compared to starting later.`
  }
];
function scoreTopicMatch(q, entry) {
  if (entry.match && entry.match.test(q)) return 100;
  let score = 0;
  for (const kw of entry.keywords) {
    if (q.includes(kw.toLowerCase())) {
      score += kw.includes(" ") ? 3 : 2;
    }
  }
  return score;
}
function findBestKnowledgeTopic(q, lang) {
  let bestEntry = null;
  let bestScore = 0;
  for (const entry of KNOWLEDGE_TOPICS) {
    const score = scoreTopicMatch(q, entry);
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }
  if (!bestEntry || bestScore < 3) return null;
  return lang === "Hinglish" && bestEntry.hinglish ? bestEntry.hinglish : bestEntry.english;
}
function tryHandleFriendlyConversation(q, lang) {
  const hinglishDetected = lang === "Hinglish" || /\b(bhai|yaar|kaise|kya|tum|aap|samjhao|batao|haan|nahi|achha|shukriya)\b/i.test(q);
  if (/^(hlo+|hi+|helo+|hello+|hey+|hola|namaste|namaskar|hii+|yo+|sup|what'?s up|wassup|good (morning|afternoon|evening|night)|kaise ho|how are you|how r u|how's it going|hey buddy|hello friend)[!.\s?,a-z]{0,20}$/i.test(q) && !/\b(sky|code|math|solve|game|why|what is|explain)\b/i.test(q)) {
    if (hinglishDetected) {
      return `Heyy! Main bilkul badhiya hoon, shukriya! \u{1F60A} Batao aaj kya jaanna hai ya kis cheez me help chahiye? Coding, science, general knowledge, recipes, ya kuch bhi pooch lo!`;
    }
    return `Hey! Doing great \u2014 ready to help! \u{1F60A} Ask me anything \u2014 coding, science, history, math, recipes, or whatever you're curious about today.`;
  }
  if (/^(thanks?|thank you|thx|ty|shukriya|dhanyawad|awesome|cool|nice|great|love you|you are smart|good job|bahut badhiya)[!.\s]*$/i.test(q)) {
    return hinglishDetected ? `Anytime yaar! Koi aur sawal ho toh seedha pooch lena. \u{1F64C}` : `Anytime! Glad that helped \u2014 let me know if anything else comes up. \u{1F64C}`;
  }
  if (/\b(i feel|i am|i'm|feeling)\s+(sad|tired|exhausted|stressed|anxious|lonely|bored|demotivated|overwhelmed|happy|excited)\b/i.test(q)) {
    if (/\b(happy|excited)\b/i.test(q)) {
      return `Awesome to hear that!! \u{1F389} Enjoy the moment \u2014 what's got you excited today?`;
    }
    if (/\bbored\b/i.test(q)) {
      return `Let's fix that! Want a mind-blowing space fact, a quick brain riddle, or a fresh 3D game idea to build in Game Studio?`;
    }
    return hinglishDetected ? `Sun kar bura laga yaar \u2014 thoda deep breath lo aur paani piyo. Kabhi kabhi din heavy lagta hai, aur isme kuch galat nahi. Agar baat karni ho ya koi fun cheez dekhni ho, main yahin hoon. \u{1F499}` : `I hear you \u2014 some days just feel heavy, and it's completely okay to take a breather. Step away for a few minutes, grab some water, and if you want to talk it out or switch gears to something fun, I'm right here. \u{1F499}`;
  }
  const vsMatch = q.match(/([a-z0-9 .+#-]{2,28})\s+(?:vs\.?|versus|compared to)\s+([a-z0-9 .+#-]{2,28})/i);
  if (vsMatch) {
    const a = vsMatch[1].replace(/^(between|compare|which is better)\s+/i, "").trim();
    const b = vsMatch[2].replace(/[?!.]+$/, "").trim();
    if (a && b) {
      return `Comparing **${a}** vs **${b}**:

- **Choose ${a}** when you want faster onboarding, direct simplicity, or its specific ecosystem strengths.
- **Choose ${b}** when you need deeper customization, scaling flexibility, or compatibility with its wider toolchain.

Tell me your exact use case (e.g., mobile game, study, budget, or production app) and I'll recommend the exact winner between **${a}** and **${b}**.`;
    }
  }
  if (/^(how to|how do i|how can i)\s+/i.test(q)) {
    const subjectRaw = q.replace(/^(?:please\s+)?(?:how to|how do i|how can i)\s+/i, "").replace(/\?+$/, "").trim();
    if (subjectRaw.length >= 2) {
      const cleanSubject = subjectRaw.charAt(0).toUpperCase() + subjectRaw.slice(1);
      return hinglishDetected ? `**${cleanSubject}** karne ka sabse practical tarika:

1. **Setup ready karo:** Pehle zaroori tools ya ingredients ek jagah ikattha karo.
2. **Chhota step pehle lo:** Sabse basic working version start karo aur turant test karo.
3. **Refine karo:** Result dekh kar jo step slow ya weak lage use improve karo.` : `Practical steps for **${cleanSubject}**:

1. **Gather the essentials:** Prepare the core inputs, tools, or setup before starting.
2. **Build the smallest working pass first:** Get a working baseline quickly rather than over-engineering step one.
3. **Test and refine:** Check the output right away and adjust the weakest part first.`;
    }
  }
  return null;
}
function applyStyleTone(body, style) {
  if (style === "Concise") {
    const lines = body.split("\n").filter((l) => l.trim().length > 0);
    return lines.slice(0, 6).join("\n");
  }
  return body;
}
function generateNexoraChatReply(params) {
  const { messages, language, responseStyle, attachments = [] } = params;
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const rawQuery = (lastUser?.content || "").trim();
  const q = rawQuery.toLowerCase();
  const textAtts = [...attachments, ...lastUser?.attachments || []].filter((a) => a.textContent);
  if (textAtts.length > 0) {
    const first = textAtts[0];
    const isCode = /\.(ts|tsx|js|jsx|py|html|css|json|sql|cpp|java|lua|cs)$/i.test(first.name);
    if (isCode) {
      return applyStyleTone(analyzeCodeSnippet(first.textContent || "", first.name), responseStyle);
    }
    return applyStyleTone(summarizePlainText(first.textContent || ""), responseStyle);
  }
  const mathAns = trySolveMathQuestion(rawQuery, language);
  const asksIdentity = /\b(who are you|who made you|credit|credits|gemini|google|openai|unlimited|model are you|nexora)\b/i.test(q);
  if (asksIdentity && !/code|html|css|python|solve|explain/i.test(q)) {
    const identityText = language === "Hinglish" ? `Main **NEXORA Core** hoon \u2014 aapka AI assistant jo English, Hindi aur Hinglish me direct answers deta hai! Maths, coding, science, history, ya game ideas \u2014 kuch bhi poochiye, main seedha jawab dunga.` : `I'm **NEXORA Core** \u2014 your AI assistant ready with unlimited help! Ask me about science, coding, maths, history, daily life, or anything else and I'll give you a direct answer.`;
    if (mathAns) {
      return applyStyleTone(`${mathAns}

---

${identityText}`, responseStyle);
    }
    return identityText;
  }
  if (/^(make it shorter|shorter|brief|tldr|simpler|explain simpler|in hinglish|hinglish me)/i.test(q) && messages.length >= 2) {
    const prevAssistant = [...messages].reverse().find((m) => m.role === "assistant" && m.content.trim().length > 0);
    if (prevAssistant) {
      if (/hinglish/i.test(q)) {
        return `Simple Hinglish summary:

${summarizePlainText(prevAssistant.content)}`;
      }
      return summarizePlainText(prevAssistant.content);
    }
  }
  const fencedCode = rawQuery.match(/```[\w]*\n([\s\S]+?)```/);
  if (fencedCode) {
    return applyStyleTone(analyzeCodeSnippet(fencedCode[1], "Your Snippet"), responseStyle);
  }
  if (/^summar(?:ize|ise|y)\b[:\s]*/i.test(rawQuery) && rawQuery.length > 90) {
    const body = rawQuery.replace(/^summar(?:ize|ise|y)\b[:\s]*/i, "");
    return applyStyleTone(summarizePlainText(body), responseStyle);
  }
  if (mathAns) {
    return applyStyleTone(mathAns, responseStyle);
  }
  const topicAns = findBestKnowledgeTopic(q, language);
  if (topicAns) {
    return applyStyleTone(topicAns, responseStyle);
  }
  const codeAns = tryGenerateCodeResponse(rawQuery);
  if (codeAns) {
    return applyStyleTone(codeAns, responseStyle);
  }
  if (/\b(ideas?|brainstorm|plan|roadmap|title|youtube)\b/i.test(q)) {
    const subject = rawQuery.replace(/\b(give me|ideas for|brainstorm|make a|plan for|tips for)\b/gi, "").trim() || "your idea";
    return applyStyleTone(
      `Here are 3 concrete directions for **${subject}**:

1. **Hook Early:** Lead with a clear problem or striking visual in the first 5 seconds.
2. **Focus on One Core Feature:** Make the primary mechanic or takeaway unmistakable before adding extras.
3. **Iterate with Real Feedback:** Ship a minimal pass, test it, and polish the highest-impact detail next.`,
      responseStyle
    );
  }
  const conversational = tryHandleFriendlyConversation(rawQuery, language);
  if (conversational) {
    return applyStyleTone(conversational, responseStyle);
  }
  const cleanPhrase = rawQuery.replace(/[?!.]+$/, "").trim();
  if (language === "Hinglish" || /\b(kya|kaise|kyu|kaun|batao|samjhao|hindi|hinglish)\b/i.test(q)) {
    return `Offline mode me **"${cleanPhrase}"** ka full live lookup available nahi hai. Kripya apna sawal thoda detail me likhein (jaise maths calculation, code error, ya specific concept), ya live AI connection check karein taaki main turant exact jawab de sakun.`;
  }
  return `Live lookup isn't reachable right now for **"${cleanPhrase}"**. Share specific details, code, or numbers you're working with\u2014or retry once connected\u2014and I'll give you a precise answer.`;
}

// src/utils/localVideoDirector.ts
function inferMoodFromTopic(lower, style, biome) {
  if (/(night|neon|cyber|midnight|dark|rain|city\s*night|raat|dance|dancing|party|club|dj|concert|roblox)/i.test(lower) || biome === "cyber_arena" || biome === "indoor_studio") {
    return "night_neon";
  }
  if (/(sunset|golden|dusk|evening|desert|shaam)/i.test(lower)) return "golden_hour";
  if (/(storm|thunder|lightning|horror|toofan)/i.test(lower)) return "stormy";
  if (/(cozy|warm|classroom|cafe|room|story)/i.test(lower) || style === "Storybook 3D") return "cozy";
  if (biome === "space" || style === "Cinematic 3D") return "dramatic";
  return "daylight";
}
function inferActorsFromTopic(lower) {
  const found = [];
  const pushUnique = (role, color, accent) => {
    if (!found.some((a) => a.role === role)) {
      found.push({ role, color, accent });
    }
  };
  if (/(car|supercar|race|racing|ferrari|lambo|truck|gt|drift|gta|gaadi)/i.test(lower)) {
    pushUnique("car", "#EF4444", "#38BDF8");
  }
  if (/(dragon|wyvern|beast|monster)/i.test(lower)) {
    pushUnique("dragon", "#DC2626", "#FBBF24");
  }
  if (/(wizard|mage|magic|spell|sorcerer)/i.test(lower)) {
    pushUnique("wizard", "#7C3AED", "#F59E0B");
  }
  if (/(robot|mech|android|cyborg|ai\b)/i.test(lower)) {
    pushUnique("robot", "#0EA5E9", "#22D3EE");
  }
  if (/(drone|quadcopter|uav|scout)/i.test(lower)) {
    pushUnique("drone", "#38BDF8", "#F59E0B");
  }
  if (/(rocket|spaceship|astronaut|mars|orbit|shuttle)/i.test(lower)) {
    pushUnique("rocket", "#F8FAFC", "#EF4444");
  }
  if (/(dog|pup|puppy|wolf|hound)/i.test(lower)) {
    pushUnique("dog", "#D97706", "#FEF3C7");
  }
  if (/(cat|kitten|lion|tiger|panther)/i.test(lower)) {
    pushUnique("cat", "#F59E0B", "#FEF3C7");
  }
  if (/(bird|eagle|hawk|seagull|owl)/i.test(lower)) {
    pushUnique("bird", "#38BDF8", "#FDE047");
  }
  if (/(student|school|classroom|teacher|learn|homework)/i.test(lower)) {
    pushUnique("student", "#2563EB", "#F59E0B");
  }
  if (found.length === 0 || /(hero|detective|explorer|boy|girl|knight|police|player|man|woman|human)/i.test(lower)) {
    pushUnique("human", "#2563EB", "#F59E0B");
  }
  if (found.length === 1 && found[0].role === "human") {
    if (/(city|street|chase|highway)/i.test(lower)) {
      pushUnique("car", "#EF4444", "#38BDF8");
    } else {
      pushUnique("drone", "#06B6D4", "#F59E0B");
    }
  }
  return found.slice(0, 3);
}
function buildPropsForAct(biome, actIdx, lower) {
  const shift = actIdx % 3;
  switch (biome) {
    case "city":
    case "cyber_arena": {
      const accent = actIdx % 2 === 0 ? "#38BDF8" : "#EC4899";
      if (shift === 0) {
        return [
          { kind: "building", x: -9, z: -7.8, scale: 1.45, color: "#1E293B" },
          { kind: "building", x: -1.2, z: -9.5, scale: 1.9, color: "#0F172A" },
          { kind: "building", x: 8.5, z: -7.5, scale: 1.55, color: "#334155" },
          { kind: "streetlamp", x: -5.5, z: -3.2, scale: 1.05, color: "#FDE047" },
          { kind: "streetlamp", x: 5.5, z: -3.2, scale: 1.05, color: accent }
        ];
      }
      if (shift === 1) {
        return [
          { kind: "building", x: -10.5, z: -6.5, scale: 1.7, color: "#0F172A" },
          { kind: "portal", x: 0, z: -7.2, scale: 1.45, color: accent },
          { kind: "building", x: 10.2, z: -6.8, scale: 1.65, color: "#1E1B4B" },
          { kind: "streetlamp", x: -6.8, z: 3.4, scale: 1, color: accent },
          { kind: "streetlamp", x: 6.8, z: 3.4, scale: 1, color: "#FDE047" }
        ];
      }
      return [
        { kind: "stage", x: 0, z: -1.5, scale: 1.4, color: "#0F172A" },
        { kind: "building", x: -8.2, z: -8.8, scale: 1.85, color: "#312E81" },
        { kind: "building", x: 8.2, z: -8.8, scale: 1.75, color: "#1E293B" },
        { kind: "streetlamp", x: -4.2, z: -3.8, scale: 1, color: "#22D3EE" },
        { kind: "streetlamp", x: 4.2, z: -3.8, scale: 1, color: "#A855F7" }
      ];
    }
    case "fantasy_kingdom": {
      if (shift === 0) {
        return [
          { kind: "house", x: -7.2, z: -6.5, scale: 1.25, color: "#7C3AED" },
          { kind: "tree", x: 6.8, z: -4.8, scale: 1.25, color: "#10B981" },
          { kind: "fountain", x: 0.5, z: -4.2, scale: 1, color: "#94A3B8" },
          { kind: "flower", x: -3.2, z: 3.4, scale: 1.15, color: "#EC4899" }
        ];
      }
      if (shift === 1) {
        return [
          { kind: "portal", x: 0, z: -6.4, scale: 1.45, color: "#A855F7" },
          { kind: "rock", x: -6.5, z: -4, scale: 1.35, color: "#475569" },
          { kind: "pine", x: 7.2, z: -5.4, scale: 1.3, color: "#059669" },
          { kind: "chest", x: 2.5, z: 2.6, scale: 1, color: "#F59E0B" }
        ];
      }
      return [
        { kind: "mountain", x: -8.5, z: -11, scale: 1.8, color: "#4338CA" },
        { kind: "portal", x: 3.2, z: -6, scale: 1.35, color: "#38BDF8" },
        { kind: "house", x: -6.2, z: -5.2, scale: 1.15, color: "#6D28D9" },
        { kind: "chest", x: -1.8, z: 2.8, scale: 0.95, color: "#FBBF24" }
      ];
    }
    case "ocean": {
      if (shift === 0) {
        return [
          { kind: "boat", x: -5.8, z: -5.8, scale: 1.25, color: "#EA580C" },
          { kind: "tree", x: 4.5, z: -3.2, scale: 1.15, color: "#16A34A" },
          { kind: "rock", x: 7, z: -6.5, scale: 1.4, color: "#64748B" },
          { kind: "chest", x: 1.8, z: 2.4, scale: 0.95, color: "#F59E0B" }
        ];
      }
      return [
        { kind: "boat", x: 5.5, z: -5.2, scale: 1.3, color: "#DC2626" },
        { kind: "rock", x: -6.5, z: -4.8, scale: 1.5, color: "#475569" },
        { kind: "tree", x: -2.2, z: -3, scale: 1.05, color: "#22C55E" },
        { kind: "chest", x: -1.5, z: 2.2, scale: 1, color: "#FBBF24" }
      ];
    }
    case "classroom":
      return shift === 0 ? [
        { kind: "desk", x: -4.2, z: -2, scale: 1.05, color: "#B45309" },
        { kind: "desk", x: 0, z: -2, scale: 1.05, color: "#B45309" },
        { kind: "desk", x: 4.2, z: -2, scale: 1.05, color: "#B45309" },
        { kind: "bookshelf", x: -8, z: -5.5, scale: 1.2, color: "#78350F" }
      ] : [
        { kind: "stage", x: 0, z: -0.6, scale: 1.05, color: "#1E293B" },
        { kind: "desk", x: -5.5, z: -3.6, scale: 1, color: "#92400E" },
        { kind: "bookshelf", x: 7.5, z: -5.6, scale: 1.2, color: "#78350F" },
        { kind: "streetlamp", x: -4.8, z: -3.2, scale: 0.9, color: "#38BDF8" }
      ];
    case "indoor_studio":
      return shift === 0 ? [
        { kind: "stage", x: 0, z: -1.4, scale: 1.25, color: "#0F172A" },
        { kind: "streetlamp", x: -5.6, z: -3.6, scale: 1, color: "#EC4899" },
        { kind: "streetlamp", x: 5.6, z: -3.6, scale: 1, color: "#22D3EE" },
        { kind: "portal", x: 0, z: -7, scale: 1.25, color: "#A855F7" }
      ] : [
        { kind: "stage", x: 0, z: -1, scale: 1.35, color: "#1E1B4B" },
        { kind: "building", x: -8.5, z: -7.5, scale: 1.35, color: "#0F172A" },
        { kind: "building", x: 8.5, z: -7.5, scale: 1.35, color: "#1E1B4B" },
        { kind: "streetlamp", x: -4.5, z: 2.8, scale: 0.95, color: "#38BDF8" }
      ];
    case "mountain":
    case "desert":
      return shift === 0 ? [
        { kind: "mountain", x: -8.5, z: -11, scale: 1.8, color: "#64748B" },
        { kind: "mountain", x: 8.5, z: -11, scale: 2, color: "#475569" },
        { kind: "rock", x: -4.2, z: -3.5, scale: 1.15, color: "#94A3B8" },
        { kind: "pine", x: 5.5, z: -4.2, scale: 1.2, color: "#15803D" }
      ] : [
        { kind: "mountain", x: 0, z: -12.5, scale: 2.1, color: "#475569" },
        { kind: "house", x: -6.5, z: -5.5, scale: 1.05, color: "#92400E" },
        { kind: "pine", x: 6.2, z: -4.5, scale: 1.25, color: "#166534" },
        { kind: "rock", x: 2.5, z: 3, scale: 1, color: "#64748B" }
      ];
    case "space":
      return shift === 0 ? [
        { kind: "portal", x: 0, z: -7.2, scale: 1.45, color: "#38BDF8" },
        { kind: "rock", x: -7.2, z: -5.2, scale: 1.35, color: "#475569" },
        { kind: "rock", x: 7.2, z: -4.5, scale: 1.25, color: "#64748B" }
      ] : [
        { kind: "stage", x: 0, z: -1, scale: 1.3, color: "#1E293B" },
        { kind: "portal", x: -4.5, z: -6.5, scale: 1.25, color: "#A855F7" },
        { kind: "rock", x: 6.8, z: -5, scale: 1.5, color: "#334155" }
      ];
    default: {
      if (/\b(football|soccer|goal|match)\b/.test(lower)) {
        return [
          { kind: "goalpost", x: 7.2, z: 0, scale: 1.15, color: "#F8FAFC" },
          { kind: "ball", x: actIdx % 2 === 0 ? 1 : 4.2, z: 0.4, scale: 1, color: "#F8FAFC" },
          { kind: "tree", x: -7.5, z: -5.2, scale: 1.2, color: "#16A34A" },
          { kind: "tree", x: 6, z: -6.4, scale: 1.15, color: "#22C55E" }
        ];
      }
      return shift === 0 ? [
        { kind: "house", x: -7, z: -6, scale: 1.15, color: "#EA580C" },
        { kind: "tree", x: 6, z: -5, scale: 1.25, color: "#16A34A" },
        { kind: "fountain", x: 0, z: -4.5, scale: 1, color: "#94A3B8" },
        { kind: "flower", x: -3, z: 3.4, scale: 1.1, color: "#EC4899" }
      ] : [
        { kind: "pine", x: -6.5, z: -5.2, scale: 1.25, color: "#15803D" },
        { kind: "tree", x: 5.2, z: -5.5, scale: 1.3, color: "#22C55E" },
        { kind: "rock", x: -1.8, z: -3.8, scale: 1, color: "#64748B" },
        { kind: "flower", x: 3.8, z: 3.2, scale: 1.1, color: "#F59E0B" }
      ];
    }
  }
}
var CAMERA_SEQUENCE = [
  "establish-orbit",
  "tracking",
  "low-angle",
  "dolly-in",
  "zoom-sweep",
  "aerial-flyover"
];
function buildActArcProgression(primaryBiome, baseMood, baseWeather, sceneCount, lower) {
  const acts = [];
  for (let i = 0; i < sceneCount; i++) {
    let biome = primaryBiome;
    let mood = baseMood;
    let weather = baseWeather;
    if (sceneCount >= 4) {
      if (i === 0) {
        mood = baseMood === "stormy" ? "golden_hour" : baseMood;
      } else if (i === 1) {
        if (primaryBiome === "forest" && /(city|chase|street|car)/i.test(lower)) {
          biome = "city";
        }
      } else if (i === sceneCount - 2) {
        mood = baseMood === "daylight" ? "golden_hour" : baseMood;
        if (baseWeather === "clear" && (biome === "city" || biome === "cyber_arena")) {
          weather = "rain";
        }
      } else if (i === sceneCount - 1) {
        mood = biome === "cyber_arena" || biome === "space" ? "night_neon" : "golden_hour";
        if (biome === "fantasy_kingdom") weather = "embers";
      }
    }
    acts.push({ biome, mood, weather });
  }
  return acts;
}
function buildPresentationSlides(topic, count, language) {
  const clean = topic.trim();
  const shortSubject = clean.replace(/^(create|make|generate|build|a|an|the|presentation|slideshow|slides|pitch\s*deck)\s+/i, "").split(/\s+/).slice(0, 7).join(" ") || "Strategic Overview";
  const clauses = clean.split(/[.!?;\n,]+/).map((s) => s.trim()).filter((s) => s.length > 4);
  const isHindi = language === "Hindi" || language === "Hinglish";
  const deckBlueprints = [
    {
      title: `Slide 1: ${shortSubject}`,
      narration: isHindi ? `Namaste \u2014 aaj ke presentation mein hum ${shortSubject} ke mukhya pehlu aur vision ko samjhenge.` : `Welcome to this visual deck exploring ${shortSubject}, key opportunities, and our core strategy.`,
      keyPoints: [
        clauses[0]?.slice(0, 44) || `Core focus: ${shortSubject.slice(0, 30)}`,
        isHindi ? "Clear problem aur market opportunity" : "Clear vision & measurable goals",
        isHindi ? "Data-driven blueprint aur growth" : "Data-backed roadmap & outcomes"
      ]
    },
    {
      title: "Slide 2: Core Insights & Data",
      narration: isHindi ? `Sabse pehle samajhte hain mukhya trends, numbers aur woh drivers jo tezi se growth laa rahe hain.` : `Looking at the core drivers and metrics, clear patterns highlight where momentum is accelerating.`,
      keyPoints: [
        clauses[1]?.slice(0, 44) || "3.2x faster execution velocity",
        isHindi ? "High engagement aur steady growth" : "Rising adoption across key segments",
        isHindi ? "Smart efficiency aur cost optimization" : "Measurable KPI lift quarter-over-quarter"
      ]
    },
    {
      title: "Slide 3: Architecture & Workflow",
      narration: isHindi ? `Hamara step-by-step workflow complex kaam ko aasan, fast aur scalable bana deta hai.` : `This streamlined three-stage architecture turns complex challenges into repeatable, scalable workflows.`,
      keyPoints: [
        clauses[2]?.slice(0, 44) || "Stage 1: Automated discovery & setup",
        "Stage 2: Real-time intelligent execution",
        "Stage 3: Continuous quality & tracking"
      ]
    },
    {
      title: "Slide 4: Impact & Performance",
      narration: isHindi ? `Real-world results dikhate hain ki sahi execution se productivity aur user trust dono badhte hain.` : `Real-world deployment proves stronger reliability, faster turnaround, and sustained audience impact.`,
      keyPoints: [
        "98% operational reliability score",
        "60% reduction in manual effort",
        clauses[3]?.slice(0, 44) || "Verified scale across teams"
      ]
    },
    {
      title: "Slide 5: Strategic Roadmap",
      narration: isHindi ? `Agle charan mein hum naye features launch karke global scale par aage badhenge.` : `Over the next quarters, Phase II expands automation, partner integrations, and global reach.`,
      keyPoints: [
        "Q1\u2013Q2: Core launch & early scale",
        "Q3: Deep analytics & ecosystem",
        "Q4: Enterprise & global rollout"
      ]
    },
    {
      title: "Slide 6: Key Takeaways & Next Steps",
      narration: isHindi ? `Toh doston, yeh tha hamara poora summary \u2014 ab milkar agle step par kaam shuru karte hain.` : `To wrap up: clear focus, proven momentum, and an actionable plan ready for immediate launch.`,
      keyPoints: [
        "Clear problem-solution alignment",
        "Proven metrics & scalable engine",
        "Ready for immediate action today"
      ]
    }
  ];
  return Array.from({ length: count }, (_, idx) => {
    const bp = deckBlueprints[idx % deckBlueprints.length];
    return {
      title: bp.title,
      narration: bp.narration,
      subtitle: bp.narration.length > 82 ? `${bp.narration.slice(0, 79).trimEnd()}...` : bp.narration,
      keyPoints: bp.keyPoints
    };
  });
}
function buildShortsBeats(topic, count, language) {
  const clean = topic.trim();
  const shortSubject = clean.replace(/^(create|make|generate|a|an|the|youtube|yt|short|shorts|reel|reels|tiktok)\s+/i, "").split(/\s+/).slice(0, 7).join(" ") || "this wild moment";
  const isHindi = language === "Hindi" || language === "Hinglish";
  const shortsBlueprints = [
    {
      title: "HOOK \xB7 Wait For This!",
      narration: isHindi ? `Ruko zara! Kya aapne kabhi dekha hai ${shortSubject} itni tezi se badalte hue?` : `Stop scrolling! Watch what happens when ${shortSubject} kicks into full overdrive right now.`,
      keyPoints: ["01 \xB7 SCROLL-STOP HOOK", shortSubject.slice(0, 28)]
    },
    {
      title: "TWIST \xB7 The Secret Move",
      narration: isHindi ? `Asli secret yahin chhupa hai \u2014 ek pal mein poora scene palat jaata hai!` : `Here is the hidden twist nobody expects \u2014 everything accelerates in a single second!`,
      keyPoints: ["02 \xB7 BIG REVEAL", "Watch the speed shift"]
    },
    {
      title: "CLIMAX \xB7 Peak Energy",
      narration: isHindi ? `Ab dekho full power \u2014 roshni, speed aur action ek saath peak par pahunch gaya!` : `Peak intensity hits right here \u2014 lights, motion, and unstoppable energy colliding live!`,
      keyPoints: ["03 \xB7 PEAK MOMENT", "Maximum impact"]
    },
    {
      title: "PAYOFF \xB7 Follow For More",
      narration: isHindi ? `Yeh toh bas shuruat thi \u2014 comment mein batao agla Short kis par chahiye!` : `Now that is a clean finish! Drop a like and tell us what to animate next.`,
      keyPoints: ["04 \xB7 FINAL PAYOFF", "Like & Subscribe"]
    }
  ];
  return Array.from({ length: count }, (_, idx) => {
    const bp = shortsBlueprints[idx % shortsBlueprints.length];
    return {
      title: bp.title,
      narration: bp.narration,
      subtitle: bp.narration.length > 78 ? `${bp.narration.slice(0, 75).trimEnd()}...` : bp.narration,
      keyPoints: bp.keyPoints
    };
  });
}
function buildCinematicBeats(topic, count, primaryBiome, language) {
  const clean = topic.trim();
  const sentences = clean.split(/[.!?;\n]+/).map((s) => s.trim()).filter((s) => s.length > 5);
  const shortSubject = clean.replace(/^(create|make|generate|a|an|the|explain)\s+/i, "").split(/\s+/).slice(0, 7).join(" ") || "the journey";
  const isHindi = language === "Hindi" || language === "Hinglish";
  const actBlueprints = [
    {
      title: "Act I: Wide Horizon",
      narration: isHindi ? `Kahani ki shuruat hoti hai \u2014 ${shortSubject} ek shandaar drishya mein jeevant ho uthta hai.` : `Sweeping wide across the horizon as ${shortSubject} steps into motion under dramatic light.`,
      keyPoint: "Wide establishing reveal"
    },
    {
      title: "Act II: Velocity & Pursuit",
      narration: isHindi ? `Raftar tez hoti hai jab mukhya kirdar aage badhte hain aur camera saath track karta hai.` : `Momentum surges forward through the world as the camera locks into a fluid tracking pursuit.`,
      keyPoint: "Continuous tracking chase"
    },
    {
      title: "Act III: Dramatic Tension",
      narration: isHindi ? `Mausam aur roshni badalti hai \u2014 ab har kadam par romanch aur gehrai dikhayi deti hai.` : `Atmosphere deepens and shadows stretch as a low-angle push brings every detail into sharp focus.`,
      keyPoint: "Atmospheric lighting shift"
    },
    {
      title: "Act IV: Peak Climax",
      narration: isHindi ? `Sabse bada mod \u2014 tez movement aur roshan energy ke beech mukhya kirdar aage nikalte hain.` : `At peak velocity, light trails and dynamic motion converge in a high-energy cinematic breakthrough.`,
      keyPoint: "Climax breakthrough sequence"
    },
    {
      title: "Act V: Golden Crane Finale",
      narration: isHindi ? `Oonchai se aakhiri drishya \u2014 sunahri roshni mein poori duniya chamak uthti hai.` : `Rising into a sweeping aerial crane shot, golden light bathes the landscape as the finale unfolds.`,
      keyPoint: "Aerial crane resolution"
    },
    {
      title: "Epilogue: Horizon Fade",
      narration: isHindi ? `Safar poora hota hai, aur ek yaadgar nazara screen par chhod jaata hai.` : `A serene horizon sweep closes the sequence with lingering reflections and glowing atmosphere.`,
      keyPoint: "Closing horizon sweep"
    }
  ];
  return Array.from({ length: count }, (_, idx) => {
    const bp = actBlueprints[idx % actBlueprints.length];
    const narration = sentences[idx] || bp.narration;
    return {
      title: bp.title,
      narration,
      subtitle: narration.length > 82 ? `${narration.slice(0, 79).trimEnd()}...` : narration,
      keyPoint: sentences[idx] && sentences[idx].length <= 48 ? sentences[idx] : `${bp.keyPoint} \xB7 ${primaryBiome.replace("_", " ")}`
    };
  });
}
function synthesizeLocalVideoStoryboard(params) {
  const rawTopic = params.topic.trim() || "A cinematic 3D adventure across living worlds";
  const rawLower = rawTopic.toLowerCase();
  const normalized = normalizeMultilingualPrompt(rawTopic);
  const lower = `${rawTopic} ${normalized}`.toLowerCase();
  const isSlideshow = params.videoType === "presentation_slideshow";
  const isShorts = params.videoType === "shorts";
  const rawBiome = inferBiomeFromText(rawLower, params.style);
  const primaryBiome = isSlideshow ? "indoor_studio" : rawBiome !== "forest" || /\b(forest|park|meadow|jungle|garden|village|woods|nature|trees)\b/.test(rawLower) ? rawBiome : inferBiomeFromText(lower, params.style);
  const baseMood = isSlideshow ? "cozy" : inferMoodFromTopic(rawLower, params.style, primaryBiome);
  const baseWeather = isSlideshow ? "clear" : inferWeatherFromText(rawLower, primaryBiome, baseMood);
  const actorTemplates = inferActorsFromTopic(rawLower);
  const sceneCount = isSlideshow ? params.durationSeconds >= 120 ? 6 : 5 : isShorts ? 4 : params.durationSeconds >= 180 ? 6 : params.durationSeconds >= 90 ? 5 : 4;
  const slideBeats = isSlideshow ? buildPresentationSlides(rawTopic, sceneCount, params.language) : null;
  const shortsBeats = isShorts ? buildShortsBeats(rawTopic, sceneCount, params.language) : null;
  const beats = slideBeats || shortsBeats || buildCinematicBeats(rawTopic, sceneCount, primaryBiome, params.language).map((b) => ({
    title: b.title,
    narration: b.narration,
    subtitle: b.subtitle,
    keyPoints: [b.keyPoint]
  }));
  const actArcs = isSlideshow ? Array.from({ length: sceneCount }, () => ({
    biome: "indoor_studio",
    mood: "cozy",
    weather: "clear"
  })) : buildActArcProgression(primaryBiome, baseMood, baseWeather, sceneCount, lower);
  const sceneMotionPlans = [
    { start: [-8.2, 2.4], end: [6.8, -1.6] },
    { start: [-5.5, -4.2], end: [7.6, 2.8] },
    { start: [7.2, 3.2], end: [-6.4, -2.1] },
    { start: [-9, 0.4], end: [8.6, 0.2] },
    { start: [4.8, -4.6], end: [-5.6, 3.6] },
    { start: [-6, 2.2], end: [5.5, -2.4] }
  ];
  const scenesRaw = beats.map((beat, idx) => {
    const plan = sceneMotionPlans[idx % sceneMotionPlans.length];
    const arc = actArcs[idx];
    const shot = params.cameraOverride && params.cameraOverride !== "auto" ? params.cameraOverride : CAMERA_SEQUENCE[idx % CAMERA_SEQUENCE.length];
    const wantsDance = /\b(dance|dancing|party|disco|club|concert|dj|hip hop|tiktok)\b/.test(lower);
    const actors = actorTemplates.map((t, aIdx) => {
      const action = isSlideshow ? aIdx === 0 ? "talk" : "wave" : t.role === "car" ? "drive" : t.role === "drone" || t.role === "bird" || t.role === "dragon" || t.role === "rocket" ? "fly" : wantsDance && (t.role === "human" || t.role === "robot" || t.role === "student") ? "dance" : t.role === "wizard" && idx === sceneCount - 2 ? "cast-spell" : idx === 1 || idx === 3 ? "run" : idx === sceneCount - 1 && t.role !== "robot" ? "wave" : "walk";
      const offsetZ = (aIdx - 0.5) * 2.1;
      const offsetX = aIdx * -1.1;
      return {
        id: `actor_${t.role}_${aIdx}`,
        role: t.role,
        color: t.color,
        accentColor: t.accent,
        action,
        expression: idx === sceneCount - 1 ? "happy" : idx === sceneCount - 2 ? "excited" : "focused",
        startPos: [plan.start[0] + offsetX, plan.start[1] + offsetZ],
        endPos: [plan.end[0] + offsetX * 0.5, plan.end[1] + offsetZ],
        scale: t.role === "car" || t.role === "dragon" ? 1.12 : 1.04
      };
    });
    const isNight = arc.mood === "night_neon" || arc.biome === "space" || arc.biome === "cyber_arena";
    const isGolden = arc.mood === "golden_hour";
    return {
      id: `local_sc_${idx + 1}`,
      title: beat.title,
      narration: beat.narration,
      subtitle: beat.subtitle,
      keyPoints: beat.keyPoints,
      durationSeconds: 10,
      biome: arc.biome,
      mood: arc.mood,
      weather: arc.weather,
      cameraShot: shot,
      cameraMotion: isSlideshow ? "pan-right" : idx % 2 === 0 ? "orbit" : "zoom-in",
      transition: isSlideshow ? "wipe" : idx === sceneCount - 2 ? "zoom" : "crossfade",
      background: {
        topColor: isSlideshow ? "#090F1E" : isNight ? "#070B18" : isGolden ? "#312E81" : "#0284C7",
        bottomColor: isSlideshow ? "#0F172A" : isNight ? "#1E1B4B" : isGolden ? "#FDBA74" : "#BAE6FD",
        accentColor: actorTemplates[0]?.accent || "#38BDF8",
        atmosphere: isSlideshow ? "minimal" : arc.biome === "space" || isNight ? "stars" : isGolden ? "bokeh" : "minimal"
      },
      actors,
      props: buildPropsForAct(arc.biome, idx, lower),
      elements: [],
      imagePrompt: `${beat.title}: ${beat.narration} Subject focus: ${rawTopic}. Setting: ${arc.biome.replace("_", " ")} with ${arc.mood.replace("_", " ")} lighting.`
    };
  });
  const normalizedScenes = normalizeStoryboardDurations(
    enforceCharacterConsistency(scenesRaw),
    params.durationSeconds
  );
  const titleWords = rawTopic.split(/\s+/).slice(0, 6).join(" ");
  const draft = {
    id: `vid_local_${Date.now()}`,
    title: titleWords.length > 4 ? titleWords : "NEXORA Flow Cinema",
    videoType: params.videoType,
    style: params.style,
    aspectRatio: params.aspectRatio,
    totalDurationSeconds: normalizedScenes.reduce((s, sc) => s + sc.durationSeconds, 0),
    createdAt: Date.now(),
    scenes: normalizedScenes
  };
  return {
    ...draft,
    qualityReport: validateVideoStoryboardQuality(draft)
  };
}
function extendLocalVideoStoryboard(existing, extensionSeconds = 15, continuationPrompt = "") {
  const scenes = existing.scenes || [];
  const lastScene = scenes[scenes.length - 1];
  if (!lastScene) {
    return existing;
  }
  const nextIndex = scenes.length + 1;
  const cleanCont = continuationPrompt.trim();
  const nextShotPool = [
    "aerial-flyover",
    "low-angle-push",
    "zoom-sweep",
    "tracking"
  ];
  const nextShot = nextShotPool[nextIndex % nextShotPool.length];
  const nextMood = lastScene.mood === "daylight" ? "golden_hour" : lastScene.mood === "golden_hour" ? "night_neon" : lastScene.mood;
  const continuedActors = (lastScene.actors || []).map((a, idx) => {
    const startX = Math.max(-9, Math.min(9, a.endPos?.[0] ?? -4));
    const startZ = Math.max(-6, Math.min(6, a.endPos?.[1] ?? 0));
    const endX = startX > 0 ? -Math.min(8, startX + 2) : Math.min(8, Math.abs(startX) + 3);
    const endZ = startZ > 0 ? -2.2 + idx * 1.4 : 2.2 + idx * 1.4;
    return {
      ...a,
      startPos: [startX, startZ],
      endPos: [endX, endZ],
      expression: "excited"
    };
  });
  const narration = cleanCont || `Continuing the sequence into Act ${nextIndex} as shifting evening light reveals a brand-new horizon ahead.`;
  const extendedScene = {
    id: `ext_sc_${Date.now()}_${nextIndex}`,
    title: `Act ${nextIndex}: Flow Extension`,
    narration,
    subtitle: narration.length > 82 ? `${narration.slice(0, 79).trimEnd()}...` : narration,
    keyPoints: [`Extended scene \xB7 ${nextMood.replace("_", " ")}`],
    durationSeconds: Math.max(8, Math.min(30, Math.round(extensionSeconds))),
    biome: lastScene.biome,
    mood: nextMood,
    weather: lastScene.weather || "clear",
    cameraShot: nextShot,
    cameraMotion: "orbit",
    transition: "crossfade",
    background: {
      ...lastScene.background,
      topColor: nextMood === "night_neon" ? "#070B18" : "#312E81",
      bottomColor: nextMood === "night_neon" ? "#1E1B4B" : "#FDBA74"
    },
    actors: continuedActors,
    props: buildPropsForAct(lastScene.biome, nextIndex, cleanCont.toLowerCase()),
    elements: lastScene.elements || []
  };
  const nextScenes = enforceCharacterConsistency([...scenes, extendedScene]);
  const updated = {
    ...existing,
    totalDurationSeconds: nextScenes.reduce((s, sc) => s + sc.durationSeconds, 0),
    scenes: nextScenes
  };
  return {
    ...updated,
    qualityReport: validateVideoStoryboardQuality(updated)
  };
}

// serverApp.ts
var TEXT_MODEL = "gemini-4-hydrogen";
var FREE_SCRIPT_MODEL = "gemini-3.5-flash-lite";
var TTS_MODEL = "gemini-3.8-flash-lite-tts";
var TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets."
    );
    err.status = 403;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function extractErrorInfo(err) {
  const anyErr = err;
  let status = typeof anyErr?.status === "number" ? anyErr.status : typeof anyErr?.code === "number" && anyErr.code >= 400 && anyErr.code < 600 ? anyErr.code : 500;
  let message = (anyErr?.message || "An unexpected server error occurred.").trim();
  for (let i = 0; i < 3; i++) {
    if (message.startsWith("{")) {
      try {
        const parsed = JSON.parse(message);
        if (typeof parsed?.error?.code === "number") {
          status = parsed.error.code;
        }
        const inner = parsed?.error?.message || parsed?.message;
        if (typeof inner === "string" && inner.trim()) {
          message = inner.trim();
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }
  return { status, message };
}
async function withRetry(fn, retries = 2, delayMs = 1100) {
  try {
    return await fn();
  } catch (err) {
    const { status, message } = extractErrorInfo(err);
    if (retries > 0 && (status === 429 || status >= 500 || message.includes("UNAVAILABLE") || message.includes("high demand"))) {
      await new Promise((r) => setTimeout(r, delayMs));
      return withRetry(fn, retries - 1, delayMs * 1.8);
    }
    throw err;
  }
}
async function generateContentWithFallback(runner, preferredModel = TEXT_MODEL) {
  const candidates = preferredModel === "gemini-3.1-flash-lite" ? ["gemini-3.1-flash-lite", TEXT_MODEL] : [preferredModel, "gemini-3.1-flash-lite"];
  let lastErr;
  for (const modelName of candidates) {
    try {
      return await withRetry(() => runner(modelName), 1);
    } catch (err) {
      lastErr = err;
      const { status } = extractErrorInfo(err);
      if (status === 401 || status === 403) {
        throw err;
      }
    }
  }
  throw lastErr;
}
var app = express();
var jsonParser = express.json({ limit: "25mb" });
app.use((req, res, next) => {
  if (Buffer.isBuffer(req.body)) {
    try {
      const txt = req.body.toString("utf8").trim();
      req.body = txt ? JSON.parse(txt) : {};
    } catch {
      req.body = {};
    }
    next();
    return;
  }
  if (typeof req.body === "string") {
    try {
      const txt = req.body.trim();
      req.body = txt ? JSON.parse(txt) : {};
    } catch {
      req.body = {};
    }
    next();
    return;
  }
  if (req.body !== void 0 && typeof req.body === "object") {
    next();
    return;
  }
  if (req.readableEnded) {
    req.body = {};
    next();
    return;
  }
  jsonParser(req, res, next);
});
app.get("/api/health", (_req, res) => {
  const hasKey = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
  );
  res.json({ ok: true, model: TEXT_MODEL, configured: hasKey });
});
function isEnvConfigured(name, placeholder) {
  const val = (process.env[name] || "").trim();
  return Boolean(val && val !== placeholder);
}
function resolveModelExecutionProfile(rawProvider, rawModelId) {
  const spec = getModelSpec(rawModelId);
  const effectiveProvider = rawProvider && rawProvider !== "auto" ? rawProvider : spec.provider;
  const id = spec.id;
  const fastModels = /* @__PURE__ */ new Set([
    "muranyi-fast",
    "gemini-3.1-flash-lite",
    "gpt-4o-mini",
    "claude-3-5-haiku-latest"
  ]);
  const deepReasoningModels = /* @__PURE__ */ new Set([
    "atomos-flagship",
    "fable-5",
    "deepseek-reasoner"
  ]);
  const isFast = fastModels.has(id);
  const isDeep = deepReasoningModels.has(id);
  const directiveMap = {
    "atomos-flagship": "Model Profile \u2014 Atomos (Tesana Flagship): Deliver flagship-depth architectural precision, cohesive system design, crisp engineering trade-offs, and thorough multi-step accuracy.",
    "muranyi-3.2": "Model Profile \u2014 Muranyi 3.2 (Balanced Game Generation): Prioritize balanced 60 FPS gameplay loops, tactile physics, responsive controls, cohesive procedural visuals, and complete playable structure.",
    "muranyi-fast": "Model Profile \u2014 Muranyi Fast (Fast Edits): Apply clean, surgical, low-latency edits and preserve existing working logic while executing the exact requested modification concisely.",
    "gpt-4o": "Model Profile \u2014 GPT-4o (Language/Code Generation): Deliver crisp, well-structured language and production code with clear modular boundaries and complete working logic.",
    "gpt-5-mini": "Model Profile \u2014 GPT-5 Mini (Language/Code Generation): Deliver concise, accurate STEM, scripting, and full-stack code generation.",
    "claude-sonnet-4-20250514": "Model Profile \u2014 Claude Sonnet 4 (AI Coding): Prioritize disciplined software craftsmanship, clean separation of concerns, strict type/syntax safety, and zero stub implementations.",
    "claude-3-5-haiku-latest": "Model Profile \u2014 Claude 3.5 Haiku (Fast AI Coding): Deliver rapid, clean code edits and clear developer explanations.",
    "kimi-k2": "Model Profile \u2014 Kimi (Long-Context Synthesis): Maintain holistic cross-file consistency across long specifications, schemas, and multi-module codebases.",
    "fable-5": "Model Profile \u2014 Fable 5 (AI Reasoning): Perform rigorous, step-by-step causal technical decomposition, verify edge cases before outputting, and deliver logically airtight solutions."
  };
  const openRouterMap = {
    "gpt-4o": "openai/gpt-4o",
    "gpt-4o-mini": "openai/gpt-4o-mini",
    "gpt-5-mini": "openai/gpt-5-mini",
    "claude-sonnet-4-20250514": "anthropic/claude-sonnet-4",
    "claude-3-5-haiku-latest": "anthropic/claude-3.5-haiku",
    "kimi-k2": "moonshotai/kimi-k2",
    "deepseek-chat": "deepseek/deepseek-chat",
    "deepseek-reasoner": "deepseek/deepseek-r1"
  };
  return {
    modelId: id,
    provider: effectiveProvider,
    label: spec.label,
    thinkingLevel: isFast ? ThinkingLevel.LOW : isDeep ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM,
    geminiCandidates: isFast ? ["gemini-3.1-flash-lite", TEXT_MODEL] : [TEXT_MODEL, "gemini-3.1-flash-lite"],
    systemDirective: directiveMap[id] || "",
    openRouterModel: effectiveProvider === "openrouter" ? id : openRouterMap[id]
  };
}
function getNativeEndpointConfig(profile) {
  if (profile.provider === "tesana") {
    const key = (process.env.TESANA_API_KEY || "").trim();
    const baseUrl = (process.env.TESANA_BASE_URL || "").trim().replace(/\/+$/, "");
    if (key && baseUrl) {
      return {
        kind: "openai-compat",
        url: `${baseUrl}/chat/completions`,
        apiKey: key,
        model: profile.modelId
      };
    }
  }
  if (profile.provider === "muranyi") {
    const key = (process.env.MURANYI_API_KEY || "").trim();
    const baseUrl = (process.env.MURANYI_BASE_URL || "").trim().replace(/\/+$/, "");
    if (key && baseUrl) {
      return {
        kind: "openai-compat",
        url: `${baseUrl}/chat/completions`,
        apiKey: key,
        model: profile.modelId
      };
    }
  }
  if (profile.provider === "moonshot") {
    const key = (process.env.MOONSHOT_API_KEY || "").trim();
    if (key) {
      return {
        kind: "openai-compat",
        url: "https://api.moonshot.ai/v1/chat/completions",
        apiKey: key,
        model: "kimi-k2-0711-preview"
      };
    }
  }
  if (profile.provider === "fable") {
    const key = (process.env.FABLE_API_KEY || "").trim();
    const baseUrl = (process.env.FABLE_BASE_URL || "").trim().replace(/\/+$/, "");
    if (key && baseUrl) {
      return {
        kind: "openai-compat",
        url: `${baseUrl}/chat/completions`,
        apiKey: key,
        model: profile.modelId
      };
    }
  }
  if (profile.provider === "openai") {
    const key = (process.env.OPENAI_API_KEY || "").trim();
    if (key) {
      const deprecatedOpenAiMap = {
        "o3-mini": "gpt-5-mini",
        "o4-mini": "gpt-5-mini"
      };
      return {
        kind: "openai-compat",
        url: "https://api.openai.com/v1/chat/completions",
        apiKey: key,
        model: deprecatedOpenAiMap[profile.modelId] || profile.modelId || "gpt-4o"
      };
    }
  }
  if (profile.provider === "anthropic") {
    const key = (process.env.ANTHROPIC_API_KEY || "").trim();
    if (key) {
      return {
        kind: "anthropic",
        url: "https://api.anthropic.com/v1/messages",
        apiKey: key,
        model: profile.modelId || "claude-sonnet-4-20250514"
      };
    }
  }
  if (profile.provider === "deepseek") {
    const key = (process.env.DEEPSEEK_API_KEY || "").trim();
    if (key) {
      return {
        kind: "openai-compat",
        url: "https://api.deepseek.com/chat/completions",
        apiKey: key,
        model: profile.modelId || "deepseek-chat"
      };
    }
  }
  if (profile.provider === "openrouter") {
    const key = (process.env.OPENROUTER_API_KEY || "").trim();
    if (key) {
      return {
        kind: "openai-compat",
        url: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: key,
        model: profile.openRouterModel || profile.modelId || "meta-llama/llama-3.3-70b-instruct",
        extraHeaders: { "X-Title": "NEXORA AI" }
      };
    }
  }
  return null;
}
app.get("/api/providers", (_req, res) => {
  const hasGemini = isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY");
  const hasOpenRouter = isEnvConfigured("OPENROUTER_API_KEY");
  const makeStatus = (id, name, envVar, nativeConfigured, allowAdaptiveFallback = true) => ({
    id,
    name,
    envVar,
    configured: nativeConfigured || allowAdaptiveFallback && (hasGemini || hasOpenRouter),
    routedFallback: !nativeConfigured && allowAdaptiveFallback && (hasGemini || hasOpenRouter)
  });
  res.json({
    providers: [
      makeStatus("gemini", "Google Gemini", "GEMINI_API_KEY", hasGemini, false),
      makeStatus("tesana", "Tesana (Atomos)", "TESANA_API_KEY", isEnvConfigured("TESANA_API_KEY")),
      makeStatus("muranyi", "Muranyi (3.2 & Fast)", "MURANYI_API_KEY", isEnvConfigured("MURANYI_API_KEY")),
      makeStatus("openai", "OpenAI ChatGPT (GPT)", "OPENAI_API_KEY", isEnvConfigured("OPENAI_API_KEY")),
      makeStatus("anthropic", "Anthropic Claude", "ANTHROPIC_API_KEY", isEnvConfigured("ANTHROPIC_API_KEY")),
      makeStatus("moonshot", "Moonshot Kimi", "MOONSHOT_API_KEY", isEnvConfigured("MOONSHOT_API_KEY")),
      makeStatus("fable", "Fable (Fable 5)", "FABLE_API_KEY", isEnvConfigured("FABLE_API_KEY")),
      makeStatus("deepseek", "DeepSeek", "DEEPSEEK_API_KEY", isEnvConfigured("DEEPSEEK_API_KEY")),
      makeStatus("openrouter", "OpenRouter (Grok \xB7 Llama \xB7 Mistral \xB7 Qwen)", "OPENROUTER_API_KEY", hasOpenRouter, hasGemini),
      makeStatus("elevenlabs", "ElevenLabs Voice AI", "ELEVENLABS_API_KEY", isEnvConfigured("ELEVENLABS_API_KEY"), false)
    ]
  });
});
async function streamOpenAICompatibleChat(params) {
  const formattedMessages = [
    ...params.systemInstruction ? [{ role: "system", content: params.systemInstruction }] : [],
    ...params.messages.map((m) => {
      const textBlocks = [];
      const imageBlocks = [];
      if (m.attachments) {
        for (const att of m.attachments) {
          if (att.textContent) {
            textBlocks.push(`[Attached file: ${att.name}]
${att.textContent}`);
          } else if (att.dataBase64 && att.mimeType.startsWith("image/")) {
            imageBlocks.push({
              type: "image_url",
              image_url: { url: `data:${att.mimeType};base64,${att.dataBase64}` }
            });
          }
        }
      }
      if (m.content) textBlocks.push(m.content);
      const joinedText = textBlocks.join("\n\n") || "Analyze the attached file.";
      if (imageBlocks.length > 0 && m.role === "user") {
        return {
          role: m.role,
          content: [{ type: "text", text: joinedText }, ...imageBlocks]
        };
      }
      return { role: m.role, content: joinedText };
    })
  ];
  const resp = await fetch(params.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
      ...params.extraHeaders || {}
    },
    body: JSON.stringify({
      model: params.model,
      messages: formattedMessages,
      stream: true
    })
  });
  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => "");
    const err = new Error(errText || `Provider returned HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const parsed = JSON.parse(data);
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) params.onToken(delta);
      } catch {
      }
    }
  }
}
async function streamAnthropicChat(params) {
  const formattedMessages = params.messages.map((m) => {
    const parts = [];
    if (m.attachments) {
      for (const att of m.attachments) {
        if (att.textContent) parts.push(`[Attached file: ${att.name}]
${att.textContent}`);
      }
    }
    if (m.content) parts.push(m.content);
    return {
      role: m.role,
      content: parts.join("\n\n") || "Analyze the attached file."
    };
  });
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": params.apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: 4096,
      system: params.systemInstruction || "You are NEXORA AI.",
      messages: formattedMessages,
      stream: true
    })
  });
  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => "");
    const err = new Error(errText || `Anthropic returned HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data) continue;
      try {
        const parsed = JSON.parse(data);
        if (parsed.type === "content_block_delta" && parsed.delta?.text) {
          params.onToken(parsed.delta.text);
        }
      } catch {
      }
    }
  }
}
async function buildServerFallbackChatReply(messages) {
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content?.trim() || "";
  const isCasualGreeting = /^(hlo+|hi+|helo+|hello+|hey+|hola|namaste|namaskar|hii+|yo+|sup|what'?s up|wassup|good (?:morning|afternoon|evening|night)|kaise ho|how are you|thanks?|thank you|thx|shukriya)[!.\s?,]*$/i.test(
    lastUser
  );
  const cleanQuery = lastUser.replace(
    /^(?:please\s+)?(?:can you\s+|could you\s+)?(?:tell me about|who is|who was|what is|what are|explain|define)\s+/i,
    ""
  ).replace(/[?!.]+$/, "").trim();
  if (!isCasualGreeting && cleanQuery.length >= 3) {
    try {
      const ddgResp = await fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQuery)}&format=json&no_html=1&skip_disambig=1`,
        { signal: AbortSignal.timeout(4e3) }
      );
      if (ddgResp.ok) {
        const ddg = await ddgResp.json().catch(() => ({}));
        const ans = (ddg.Answer || ddg.AbstractText || ddg.Definition || "").trim();
        if (ans) return ans;
      }
    } catch {
    }
    try {
      const wikiTitle = encodeURIComponent(cleanQuery.replace(/\s+/g, "_"));
      const wikiResp = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${wikiTitle}`,
        { signal: AbortSignal.timeout(4e3) }
      );
      if (wikiResp.ok) {
        const wiki = await wikiResp.json().catch(() => ({}));
        if (wiki.extract && wiki.extract.trim()) {
          return wiki.extract.trim();
        }
      }
    } catch {
    }
  }
  return generateNexoraChatReply({
    messages: messages.map((m, idx) => ({
      id: `srv_${idx}`,
      role: m.role,
      content: m.content,
      createdAt: Date.now()
    })),
    language: "English",
    responseStyle: "Balanced"
  });
}
app.post("/api/chat", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  try {
    const {
      messages = [],
      systemInstruction = "",
      provider = "gemini",
      modelId = TEXT_MODEL
    } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      res.write(`data: ${JSON.stringify({ error: "Messages array is required." })}

`);
      res.end();
      return;
    }
    const profile = resolveModelExecutionProfile(provider, modelId);
    const safeSystemBase = systemInstruction || 'You are NEXORA AI, an intelligent, helpful, friendly AI assistant capable of understanding English, Hindi, and Hinglish. Always answer the user question directly and accurately with concrete facts, steps, or code \u2014 never give generic filler like "great question" without answering.';
    const safeSystem = profile.systemDirective ? `${safeSystemBase}

${profile.systemDirective}` : safeSystemBase;
    const hasGeminiConfigured = isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY");
    const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
    const isCreditOrBillingFailure = (status, msg) => status === 402 || status === 429 || /no credits|insufficient|credit balance|billing|exceeded your current quota|payment required/i.test(
      msg
    );
    if (provider === "nexora" && !hasGeminiConfigured) {
      const fallbackReply = await buildServerFallbackChatReply(messages);
      res.write(`data: ${JSON.stringify({ text: fallbackReply })}

`);
      res.write(`data: ${JSON.stringify({ done: true })}

`);
      res.end();
      return;
    }
    if (provider !== "gemini" && provider !== "nexora") {
      let providerSent = false;
      try {
        const nativeCfg = getNativeEndpointConfig(profile);
        if (nativeCfg) {
          if (nativeCfg.kind === "anthropic") {
            await streamAnthropicChat({
              apiKey: nativeCfg.apiKey,
              model: nativeCfg.model,
              systemInstruction: safeSystem,
              messages,
              onToken: (text) => {
                providerSent = true;
                res.write(`data: ${JSON.stringify({ text })}

`);
              }
            });
          } else {
            await streamOpenAICompatibleChat({
              url: nativeCfg.url,
              apiKey: nativeCfg.apiKey,
              model: nativeCfg.model,
              systemInstruction: safeSystem,
              messages,
              extraHeaders: nativeCfg.extraHeaders,
              onToken: (text) => {
                providerSent = true;
                res.write(`data: ${JSON.stringify({ text })}

`);
              }
            });
          }
          res.write(`data: ${JSON.stringify({ done: true })}

`);
          res.end();
          return;
        }
        if (openRouterKey && profile.openRouterModel) {
          await streamOpenAICompatibleChat({
            url: "https://openrouter.ai/api/v1/chat/completions",
            apiKey: openRouterKey,
            model: profile.openRouterModel,
            systemInstruction: safeSystem,
            messages,
            extraHeaders: { "X-Title": "NEXORA AI" },
            onToken: (text) => {
              providerSent = true;
              res.write(`data: ${JSON.stringify({ text })}

`);
            }
          });
          res.write(`data: ${JSON.stringify({ done: true })}

`);
          res.end();
          return;
        }
        if (!hasGeminiConfigured) {
          const fallbackAnswer = await buildServerFallbackChatReply(messages);
          res.write(`data: ${JSON.stringify({ text: fallbackAnswer })}

`);
          res.write(`data: ${JSON.stringify({ done: true })}

`);
          res.end();
          return;
        }
      } catch (providerErr) {
        const { status, message } = extractErrorInfo(providerErr);
        if (providerSent || !hasGeminiConfigured || !isCreditOrBillingFailure(status, message)) {
          throw providerErr;
        }
      }
    }
    if (!hasGeminiConfigured) {
      const fallbackAnswer = await buildServerFallbackChatReply(messages);
      res.write(`data: ${JSON.stringify({ text: fallbackAnswer })}

`);
      res.write(`data: ${JSON.stringify({ done: true })}

`);
      res.end();
      return;
    }
    const ai = getGeminiClient();
    const geminiCandidates = provider === "gemini" ? modelId === "gemini-3.1-flash-lite" ? ["gemini-3.1-flash-lite", TEXT_MODEL] : [TEXT_MODEL, "gemini-3.1-flash-lite"] : profile.geminiCandidates;
    const contents = messages.map((msg) => {
      const parts = [];
      if (msg.attachments && msg.attachments.length > 0) {
        for (const att of msg.attachments) {
          if (att.dataBase64 && att.mimeType) {
            parts.push({
              inlineData: {
                mimeType: att.mimeType,
                data: att.dataBase64
              }
            });
          } else if (att.textContent) {
            parts.push({
              text: `[Attached file: ${att.name}]
${att.textContent}`
            });
          }
        }
      }
      if (msg.content) {
        parts.push({ text: msg.content });
      } else if (parts.length === 0) {
        parts.push({ text: "Please analyze the attached file." });
      }
      return {
        role: msg.role === "assistant" ? "model" : "user",
        parts
      };
    });
    const lastUserText = [...messages].reverse().find((m) => m.role === "user")?.content?.trim() || "";
    const needsMediumReasoning = lastUserText.length > 240 || /\b(code|debug|algorithm|architecture|proof|derive|compare|optimize|sql|react|typescript)\b/i.test(
      lastUserText
    );
    const chatThinkingLevel = needsMediumReasoning && profile.thinkingLevel !== ThinkingLevel.LOW ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;
    let sentAnyChunk = false;
    let streamErr = null;
    for (const candidateModel of geminiCandidates) {
      try {
        const stream = await withRetry(
          () => ai.models.generateContentStream({
            model: candidateModel,
            contents,
            config: {
              abortSignal: AbortSignal.timeout(18e3),
              systemInstruction: safeSystem,
              ...candidateModel === TEXT_MODEL ? {
                thinkingConfig: {
                  thinkingLevel: chatThinkingLevel
                }
              } : {}
            }
          }),
          1
        );
        for await (const chunk of stream) {
          const text = chunk.text;
          if (text) {
            sentAnyChunk = true;
            res.write(`data: ${JSON.stringify({ text })}

`);
          }
        }
        if (sentAnyChunk) {
          streamErr = null;
          break;
        }
      } catch (err) {
        streamErr = err;
        const { status } = extractErrorInfo(err);
        if (sentAnyChunk || status === 401 || status === 403) {
          if (!sentAnyChunk && status === 403) {
            break;
          }
          throw err;
        }
      }
    }
    if (!sentAnyChunk) {
      const fallbackAnswer = await buildServerFallbackChatReply(messages);
      if (fallbackAnswer) {
        res.write(`data: ${JSON.stringify({ text: fallbackAnswer })}

`);
        res.write(`data: ${JSON.stringify({ done: true })}

`);
        res.end();
        return;
      }
      if (streamErr) {
        throw streamErr;
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}

`);
    res.end();
  } catch (err) {
    const info = extractErrorInfo(err);
    res.write(
      `data: ${JSON.stringify({ error: info.message, status: info.status })}

`
    );
    res.end();
  }
});
app.post("/api/homework", async (req, res) => {
  try {
    const {
      subject = "Maths",
      mode = "Solve",
      question = "",
      studentAnswer = "",
      language = "English",
      imageBase64,
      imageMimeType
    } = req.body;
    if (!question.trim() && !imageBase64) {
      res.status(400).json({ error: "Please provide a question or upload an image." });
      return;
    }
    if (!isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY")) {
      const localAnswer = generateNexoraChatReply({
        messages: [
          {
            id: "hw_local",
            role: "user",
            content: `[${subject} \xB7 ${mode}] ${question.trim() || "Explain this homework step by step."}${studentAnswer?.trim() ? `
Student attempt: ${studentAnswer.trim()}` : ""}`,
            createdAt: Date.now()
          }
        ],
        language: language || "English",
        responseStyle: "Balanced"
      });
      res.json({ result: localAnswer });
      return;
    }
    const ai = getGeminiClient();
    const modeInstructions = {
      Explain: "Explain the underlying concept clearly from scratch in simple language, then walk through how it applies to this question.",
      Solve: "First state the exact question (transcribing it accurately if an image is attached), then solve it step-by-step with clear formulas and a final highlighted answer.",
      "Give Hint": "Do NOT reveal the final answer yet. Provide 2-3 progressive, encouraging hints and the starting formula/approach so the student can solve it themselves.",
      "Check My Answer": "Carefully inspect the student\u2019s proposed answer, identify whether it is right or where the first mistake happened, and walk through the correct steps kindly."
    };
    const parts = [];
    if (imageBase64 && imageMimeType) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: imageBase64
        }
      });
    }
    const promptText = [
      `Subject: ${subject}`,
      `Mode: ${mode} \u2014 ${modeInstructions[mode] || modeInstructions.Solve}`,
      `Preferred Output Language: ${language}`,
      question.trim() ? `Question text: ${question.trim()}` : "Please read the question directly from the attached image.",
      mode === "Check My Answer" && studentAnswer?.trim() ? `Student's Answer to Check: ${studentAnswer.trim()}` : ""
    ].filter(Boolean).join("\n\n");
    parts.push({ text: promptText });
    const response = await generateContentWithFallback(
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: { parts },
        config: {
          systemInstruction: "You are NEXORA AI Homework Tutor. Be accurate, crystal clear, encouraging, and format math/science steps cleanly with Markdown.",
          ...modelName === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}
        }
      })
    );
    res.json({ result: response.text || "" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/youtube", async (req, res) => {
  try {
    const {
      topic = "",
      category = "Educational",
      language = "English"
    } = req.body;
    if (!topic.trim()) {
      res.status(400).json({ error: "Please enter a video topic or idea." });
      return;
    }
    if (!isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY")) {
      const cleanTopic = topic.trim();
      const slugTag = cleanTopic.toLowerCase().replace(/[^a-z0-9]+/g, "");
      res.json({
        titles: [
          `${cleanTopic}: Complete ${category} Guide (Step-by-Step)`,
          `Why Everyone Is Talking About ${cleanTopic} Right Now`,
          `${cleanTopic} Explained in Minutes (${language})`,
          `Top 5 Secrets About ${cleanTopic} You Need to Know`,
          `Mastering ${cleanTopic} \u2014 Beginner to Pro Breakdown`
        ],
        description: `${cleanTopic} \u2014 Full ${category} walkthrough in ${language}.

00:00 Hook & Overview
00:25 Key Concepts Explained
01:30 Practical Tips & Real Examples
03:00 Summary & Next Steps

Subscribe for more ${category} deep dives!`,
        tags: [
          cleanTopic,
          `${cleanTopic} tutorial`,
          `${cleanTopic} guide`,
          `${cleanTopic} ${language}`,
          category,
          `${category} tips`,
          "NEXORA AI"
        ],
        hashtags: [
          `#${slugTag || "nexora"}`,
          `#${category.replace(/[^a-zA-Z0-9]/g, "") || "youtube"}`,
          "#tutorial",
          "#guide"
        ],
        thumbnailIdeas: [
          {
            headlineText: `${cleanTopic.slice(0, 24).toUpperCase()} GUIDE`,
            visualConcept: "Bold high-contrast subject cutout on vibrant rim-lit backdrop with 3-word punchy badge."
          },
          {
            headlineText: "DO THIS FIRST!",
            visualConcept: "Split before/after comparison highlighting key result arrow."
          }
        ],
        hookScript: `In the next few minutes, you will learn everything that actually matters about ${cleanTopic} without the fluff \u2014 let's jump straight in.`
      });
      return;
    }
    const ai = getGeminiClient();
    const response = await generateContentWithFallback(
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: `Generate a complete YouTube SEO growth package for a ${category} video about: "${topic.trim()}". Output language: ${language}. Make titles high-CTR, description rich with timestamps/hook/CTA, 15 relevant SEO tags, 8 hashtags, 3 punchy thumbnail text concepts, and an engaging 15-second intro hook script.`,
        config: {
          systemInstruction: "You are a top-performing YouTube growth strategist and SEO copywriter.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              titles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "5 catchy, high-CTR video title options."
              },
              description: {
                type: Type.STRING,
                description: "Long, well-formatted SEO YouTube description with hook, summary, chapters placeholder, and CTA."
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "12-18 comma-ready YouTube search tags."
              },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "6-10 hashtags starting with #."
              },
              thumbnailIdeas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    headlineText: { type: Type.STRING },
                    visualConcept: { type: Type.STRING }
                  }
                }
              },
              hookScript: {
                type: Type.STRING,
                description: "First 15-second spoken hook script."
              }
            }
          }
        }
      })
    );
    const parsed = JSON.parse((response.text || "{}").trim());
    res.json(parsed);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/coding", async (req, res) => {
  try {
    const {
      language = "Python",
      mode = "Generate Code",
      prompt = "",
      code = "",
      outputLanguage = "English",
      modelId = "claude-sonnet-4-20250514",
      provider = "anthropic"
    } = req.body;
    if (!prompt.trim() && !code.trim()) {
      res.status(400).json({ error: "Please describe what to build or paste code to inspect." });
      return;
    }
    const profile = resolveModelExecutionProfile(provider, modelId);
    const systemInstruction = [
      "You are NEXORA AI Principal Software & Game Engineer. Write complete, bug-free, production-quality multi-file code (never stubs, never HTML/CSS-only when JS logic is needed) with clear fenced Markdown code blocks.",
      profile.systemDirective
    ].filter(Boolean).join("\n\n");
    const fullPrompt = [
      `Target Language / Stack: ${language}`,
      `Task Mode: ${mode}`,
      `Explanation Language: ${outputLanguage}`,
      prompt.trim() ? `Instructions: ${prompt.trim()}` : "",
      code.trim() ? `Existing Code:
\`\`\`
${code.trim()}
\`\`\`` : "",
      mode === "Complete Website" || mode === "Game Script" || language === "HTML/CSS/JS" ? "Deliver COMPLETE working JavaScript/application logic alongside styles and markup (never just HTML/CSS boilerplate). Organize complex builds across separated files using === FILE: <path> === sections or clean fenced blocks, and when generating a browser app include a runnable HTML preview." : ""
    ].filter(Boolean).join("\n\n");
    const nativeCfg = getNativeEndpointConfig(profile);
    const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
    if (nativeCfg) {
      try {
        let collected = "";
        if (nativeCfg.kind === "anthropic") {
          await streamAnthropicChat({
            apiKey: nativeCfg.apiKey,
            model: nativeCfg.model,
            systemInstruction,
            messages: [{ role: "user", content: fullPrompt }],
            onToken: (t) => {
              collected += t;
            }
          });
        } else {
          await streamOpenAICompatibleChat({
            url: nativeCfg.url,
            apiKey: nativeCfg.apiKey,
            model: nativeCfg.model,
            systemInstruction,
            messages: [{ role: "user", content: fullPrompt }],
            extraHeaders: nativeCfg.extraHeaders,
            onToken: (t) => {
              collected += t;
            }
          });
        }
        if (collected.trim()) {
          res.json({ result: collected, model: profile.label });
          return;
        }
      } catch {
      }
    }
    if (openRouterKey && profile.openRouterModel) {
      try {
        let collected = "";
        await streamOpenAICompatibleChat({
          url: "https://openrouter.ai/api/v1/chat/completions",
          apiKey: openRouterKey,
          model: profile.openRouterModel,
          systemInstruction,
          messages: [{ role: "user", content: fullPrompt }],
          extraHeaders: { "X-Title": "NEXORA AI" },
          onToken: (t) => {
            collected += t;
          }
        });
        if (collected.trim()) {
          res.json({ result: collected, model: profile.label });
          return;
        }
      } catch {
      }
    }
    if (!isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY")) {
      const localCodeReply = generateNexoraChatReply({
        messages: [
          {
            id: "code_local",
            role: "user",
            content: `Write ${language} code for (${mode}): ${prompt.trim() || code.trim()}`,
            createdAt: Date.now()
          }
        ],
        language: outputLanguage || "English",
        responseStyle: "Balanced"
      });
      res.json({ result: localCodeReply, model: `${profile.label} (Native)` });
      return;
    }
    const ai = getGeminiClient();
    const response = await generateContentWithFallback(
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: fullPrompt,
        config: {
          systemInstruction,
          ...modelName === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: profile.thinkingLevel } } : {}
        }
      }),
      profile.geminiCandidates[0]
    );
    res.json({ result: response.text || "", model: profile.label });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/utility", async (req, res) => {
  try {
    const { tool, payload } = req.body;
    if (!isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY")) {
      if (tool === "brainstorming") {
        const topic = (payload.topic || "Creative Project").trim();
        res.json({
          topic,
          summary: `Actionable brainstorming angles for "${topic}" (${payload.category || "General"}).`,
          pillars: [
            {
              category: "Core Product & Hook",
              ideas: [
                {
                  title: `${topic} Quick-Start MVP`,
                  description: `Launch a focused flagship version solving the #1 pain point around ${topic}.`,
                  actionStep: "Prototype the main user flow and test with 5 real users."
                },
                {
                  title: "Interactive Community Loop",
                  description: `Add shareable results or templates around ${topic} to drive organic growth.`,
                  actionStep: "Build a one-click share/export card."
                }
              ]
            },
            {
              category: "Content & Growth",
              ideas: [
                {
                  title: "Short-Form Demo Series",
                  description: `Record 30-second before/after transformations featuring ${topic}.`,
                  actionStep: "Publish 3 concise demo clips this week."
                }
              ]
            }
          ]
        });
        return;
      }
      const utilityPrompt = tool === "story" ? `Write a ${payload.genre || "Sci-Fi"} story (${payload.tone || "Inspiring"}): ${payload.prompt || ""}` : tool === "translator" ? `Translate (${payload.sourceLang || "Auto"} -> ${payload.targetLang || "Hindi"}): ${payload.text || ""}` : tool === "summarizer" ? `Summarize (${payload.format || "Bullet Points"}): ${payload.text || ""}` : payload.prompt || "";
      const reply = generateNexoraChatReply({
        messages: [{ id: "util_local", role: "user", content: utilityPrompt, createdAt: Date.now() }],
        language: payload.language || payload.targetLang || "English",
        responseStyle: "Balanced"
      });
      res.json({ result: reply });
      return;
    }
    const ai = getGeminiClient();
    if (tool === "brainstorming") {
      const response2 = await generateContentWithFallback(
        (modelName) => ai.models.generateContent({
          model: modelName,
          contents: `Brainstorm creative, practical ideas for topic: "${payload.topic}" in category "${payload.category || "General"}". Output language: ${payload.language || "English"}.`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                summary: { type: Type.STRING },
                pillars: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING },
                      ideas: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            title: { type: Type.STRING },
                            description: { type: Type.STRING },
                            actionStep: { type: Type.STRING }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        })
      );
      res.json(JSON.parse((response2.text || "{}").trim()));
      return;
    }
    let prompt = "";
    let systemInstruction = "You are NEXORA AI.";
    if (tool === "story") {
      systemInstruction = "You are an imaginative fiction writer and storyteller. Craft vivid, engaging stories with natural pacing.";
      prompt = `Write a ${payload.length || "Medium"} ${payload.genre || "Sci-Fi"} story with a ${payload.tone || "Inspiring"} tone in ${payload.language || "English"}.
Prompt / Premise: ${payload.prompt}`;
    } else if (tool === "translator") {
      systemInstruction = "You are a fluent multilingual translator specializing in English, Hindi, Hinglish, and global languages. Return accurate, natural-sounding translations with brief nuance notes if helpful.";
      prompt = `Translate the following text from ${payload.sourceLang || "Auto-detect"} to ${payload.targetLang || "Hindi"} using a ${payload.tone || "Natural"} tone:

${payload.text}`;
    } else if (tool === "summarizer") {
      systemInstruction = "You are an executive analyst. Distill dense text into clear, accurate takeaways without losing critical facts.";
      prompt = `Summarize the following content in "${payload.format || "Bullet Points"}" format in ${payload.language || "English"}:

${payload.text}`;
    } else if (tool === "voice") {
      systemInstruction = `You are NEXORA Voice Assistant. Respond in ${payload.language || "English"} in a natural, conversational spoken style (2 to 4 clear sentences, avoiding complex markdown symbols so it sounds great when read aloud).`;
      prompt = payload.prompt || "";
    } else {
      res.status(400).json({ error: "Unknown utility tool." });
      return;
    }
    const response = await generateContentWithFallback(
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: { systemInstruction }
      })
    );
    res.json({ result: response.text || "" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
function extractVectorArtworkPayload(rawText, fallbackTitle) {
  const cleaned = (rawText || "").trim().replace(/^```(?:json|svg|xml)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const tryJson = (str) => {
    try {
      const parsed = JSON.parse(str);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  };
  let obj = tryJson(cleaned);
  if (!obj) {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first >= 0 && last > first) {
      obj = tryJson(cleaned.slice(first, last + 1));
    }
  }
  if (obj && typeof obj.svgMarkup === "string" && obj.svgMarkup.includes("<svg")) {
    return {
      title: typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : fallbackTitle,
      svgMarkup: obj.svgMarkup,
      palette: Array.isArray(obj.palette) ? obj.palette.filter((p) => typeof p === "string") : [],
      artDirectionNotes: typeof obj.artDirectionNotes === "string" ? obj.artDirectionNotes : ""
    };
  }
  const unescaped = cleaned.replace(/\\"/g, '"').replace(/\\n/g, "\n");
  const svgMatch = unescaped.match(/<svg[\s\S]*?<\/svg>/i);
  if (svgMatch) {
    const titleMatch = unescaped.match(/"title"\s*:\s*"([^"]+)"/);
    return {
      title: titleMatch?.[1] || fallbackTitle,
      svgMarkup: svgMatch[0],
      palette: [],
      artDirectionNotes: "Recovered layered vector illustration."
    };
  }
  return { title: fallbackTitle, svgMarkup: "", palette: [], artDirectionNotes: "" };
}
app.post("/api/image", async (req, res) => {
  try {
    const {
      prompt = "",
      style = "Futuristic Illustration",
      aspectRatio = "1:1",
      previousSvg = "",
      previousImageBase64 = "",
      previousImageMimeType = "image/png",
      mode = "vector",
      referenceImages = []
    } = req.body;
    const validRefs = (Array.isArray(referenceImages) ? referenceImages : []).filter(
      (img) => img && typeof img.dataBase64 === "string" && img.dataBase64.length > 0 && typeof img.mimeType === "string" && img.mimeType.startsWith("image/")
    ).slice(0, 3);
    const cleanPrompt = (prompt || "").trim();
    if (!cleanPrompt && validRefs.length === 0) {
      res.status(400).json({
        error: "Please describe your image or upload a reference image."
      });
      return;
    }
    const effectivePrompt = cleanPrompt || `Transform and reimagine the uploaded reference image(s) in a cohesive ${style} visual style.`;
    if (!isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY")) {
      if (mode === "remix") {
        res.json({
          mode: "remix",
          title: cleanPrompt || `${style} Photo Remix`,
          svgMarkup: "",
          remixRecipe: {},
          palette: ["#0f172a", "#2563eb", "#22d3ee", "#f59e0b"],
          artDirectionNotes: "Applied NEXORA local atmospheric color grading and shader lighting."
        });
        return;
      }
      const [vw, vh] = aspectRatio === "16:9" ? [1280, 720] : aspectRatio === "9:16" ? [720, 1280] : aspectRatio === "4:3" ? [960, 720] : [800, 800];
      const safeTitle = (cleanPrompt || style).slice(0, 48);
      const proceduralSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="55%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient><radialGradient id="sun" cx="50%" cy="38%" r="32%"><stop offset="0%" stop-color="#fde68a"/><stop offset="60%" stop-color="#f59e0b" stop-opacity="0.55"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/></radialGradient></defs><rect width="${vw}" height="${vh}" fill="url(#sky)"/><circle cx="${Math.round(vw * 0.5)}" cy="${Math.round(vh * 0.36)}" r="${Math.round(Math.min(vw, vh) * 0.24)}" fill="url(#sun)"/><path d="M0 ${Math.round(vh * 0.72)} L${Math.round(vw * 0.22)} ${Math.round(vh * 0.5)} L${Math.round(vw * 0.45)} ${Math.round(vh * 0.66)} L${Math.round(vw * 0.72)} ${Math.round(vh * 0.44)} L${vw} ${Math.round(vh * 0.68)} L${vw} ${vh} L0 ${vh} Z" fill="#0f172a" opacity="0.88"/><path d="M0 ${Math.round(vh * 0.8)} L${Math.round(vw * 0.35)} ${Math.round(vh * 0.64)} L${Math.round(vw * 0.68)} ${Math.round(vh * 0.78)} L${vw} ${Math.round(vh * 0.62)} L${vw} ${vh} L0 ${vh} Z" fill="#020617"/><rect x="${Math.round(vw * 0.08)}" y="${Math.round(vh * 0.86)}" width="${Math.round(vw * 0.84)}" height="4" rx="2" fill="#22d3ee" opacity="0.65"/></svg>`;
      res.json({
        mode: "vector",
        title: safeTitle,
        svgMarkup: proceduralSvg,
        palette: ["#0f172a", "#1e3a8a", "#38bdf8", "#f59e0b"],
        artDirectionNotes: "Synthesized via NEXORA built-in vector renderer."
      });
      return;
    }
    const ai = getGeminiClient();
    if (mode === "remix") {
      if (validRefs.length === 0) {
        res.status(400).json({
          error: "Photo Remix requires at least one uploaded reference image."
        });
        return;
      }
      const remixPrompt = `Examine the uploaded reference photo(s) carefully. Design a cinematic color-grading, lighting, atmosphere, and particle remix recipe for the user's request: "${effectivePrompt}" in visual style "${style}".
Respond ONLY with JSON matching this schema so our high-resolution canvas compositor transforms the user's real photograph cleanly without destroying the real subject:
- brightness: 0.65..1.45
- contrast: 0.75..1.65
- saturate: 0.2..2.2
- hueRotate: -180..180
- sepia: 0..0.85
- bloom: 0..0.6
- vignette: 0..0.85
- tintTopColor & tintBottomColor: vivid hex colors matching the requested mood
- tintOpacity: 0..0.65
- blendMode: "screen" | "overlay" | "soft-light" | "color" | "multiply"
- particleEffect: "none" | "rain" | "neon-sparks" | "bokeh" | "sunbeams" | "grain"
- edgeStyle: "natural" | "cyber-scan" | "comic-ink" | "dream-glow" | "film-noir"
- palette: 4 hex colors
- title: short creative title
- artDirectionNotes: 1 sentence describing the exact relighting/grade applied to their photo.`;
      let recipeObj = {};
      try {
        const remixResp = await generateContentWithFallback(
          (modelName) => ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                ...validRefs.map((img) => ({
                  inlineData: {
                    mimeType: img.mimeType || "image/jpeg",
                    data: img.dataBase64
                  }
                })),
                { text: remixPrompt }
              ]
            },
            config: {
              abortSignal: AbortSignal.timeout(18e3),
              ...modelName === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {},
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                required: ["title", "brightness", "contrast", "saturate", "tintTopColor", "tintBottomColor"],
                properties: {
                  title: { type: Type.STRING },
                  brightness: { type: Type.NUMBER },
                  contrast: { type: Type.NUMBER },
                  saturate: { type: Type.NUMBER },
                  hueRotate: { type: Type.NUMBER },
                  sepia: { type: Type.NUMBER },
                  bloom: { type: Type.NUMBER },
                  vignette: { type: Type.NUMBER },
                  tintTopColor: { type: Type.STRING },
                  tintBottomColor: { type: Type.STRING },
                  tintOpacity: { type: Type.NUMBER },
                  blendMode: { type: Type.STRING },
                  particleEffect: { type: Type.STRING },
                  edgeStyle: { type: Type.STRING },
                  palette: { type: Type.ARRAY, items: { type: Type.STRING } },
                  artDirectionNotes: { type: Type.STRING }
                }
              }
            }
          })
        );
        recipeObj = JSON.parse((remixResp.text || "{}").trim());
      } catch {
        recipeObj = {};
      }
      res.json({
        mode: "remix",
        title: typeof recipeObj.title === "string" && recipeObj.title.trim() ? recipeObj.title.trim() : cleanPrompt || `${style} Photo Remix`,
        svgMarkup: "",
        remixRecipe: recipeObj,
        palette: Array.isArray(recipeObj.palette) ? recipeObj.palette : [],
        artDirectionNotes: typeof recipeObj.artDirectionNotes === "string" ? recipeObj.artDirectionNotes : "Applied AI lighting, atmosphere, and color grading directly to your photo."
      });
      return;
    }
    if (mode === "pixel") {
      const pixelParts = validRefs.map((img) => ({
        inlineData: {
          mimeType: img.mimeType || "image/jpeg",
          data: img.dataBase64
        }
      }));
      if (previousImageBase64) {
        pixelParts.push({
          inlineData: {
            mimeType: previousImageMimeType || "image/png",
            data: previousImageBase64
          }
        });
      }
      pixelParts.push({
        text: validRefs.length > 0 || previousImageBase64 ? `Using the provided reference image(s), ${effectivePrompt} Style direction: ${style}.` : `${effectivePrompt}. Style direction: ${style}.`
      });
      try {
        const pixelResponse = await ai.models.generateContent({
          model: "gemini-3.1-flash-lite-image",
          contents: { parts: pixelParts },
          config: {
            imageConfig: {
              aspectRatio
            }
          }
        });
        let generatedBase64 = "";
        let generatedMime = "image/png";
        let notes = "";
        for (const part of pixelResponse.candidates?.[0]?.content?.parts ?? []) {
          if (part.inlineData?.data && !generatedBase64) {
            generatedBase64 = part.inlineData.data;
            generatedMime = part.inlineData.mimeType || "image/png";
          } else if (part.text) {
            notes += `${part.text} `;
          }
        }
        if (!generatedBase64) {
          res.status(502).json({
            error: "Pixel Image AI returned no image pixels. Switch to Photo Remix (for uploaded photos) or Vector Studio."
          });
          return;
        }
        res.json({
          mode: "pixel",
          title: cleanPrompt ? cleanPrompt.slice(0, 48) : `${style} Edit`,
          svgMarkup: "",
          imageUrl: `data:${generatedMime};base64,${generatedBase64}`,
          palette: [],
          artDirectionNotes: notes.trim()
        });
        return;
      } catch (pixelErr) {
        const openaiKey = (process.env.OPENAI_API_KEY || "").trim();
        if (openaiKey && validRefs.length === 0) {
          try {
            const sizeMap = {
              "1:1": "1024x1024",
              "16:9": "1536x1024",
              "9:16": "1024x1536",
              "4:3": "1536x1024"
            };
            const oaResp = await fetch("https://api.openai.com/v1/images/generations", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${openaiKey}`
              },
              body: JSON.stringify({
                model: "gpt-image-1",
                prompt: `${effectivePrompt}. Visual style: ${style}.`,
                size: sizeMap[aspectRatio] || "1024x1024"
              })
            });
            if (oaResp.ok) {
              const oaData = await oaResp.json();
              const b64 = oaData.data?.[0]?.b64_json;
              const url = oaData.data?.[0]?.url;
              if (b64 || url) {
                res.json({
                  mode: "pixel",
                  title: cleanPrompt ? cleanPrompt.slice(0, 48) : `${style} Render`,
                  svgMarkup: "",
                  imageUrl: b64 ? `data:image/png;base64,${b64}` : url,
                  palette: [],
                  artDirectionNotes: "Generated using OpenAI gpt-image-1."
                });
                return;
              }
            }
          } catch {
          }
        }
        const info = extractErrorInfo(pixelErr);
        const lower = info.message.toLowerCase();
        const isBillingOrQuota = info.status === 401 || info.status === 402 || info.status === 403 || info.status === 429 || /billing|paid|tier|quota|permission|not enabled|found|unavailable/.test(lower);
        if (isBillingOrQuota) {
          res.status(info.status >= 400 ? info.status : 402).json({
            error: `Pixel Image AI (gemini-3.1-flash-lite-image) requires a billing-enabled paid Gemini API key or OPENAI_API_KEY in Settings > Secrets. Use Photo Remix for your uploaded photos or Vector Studio for text illustrations right away.`
          });
          return;
        }
        throw pixelErr;
      }
    }
    const viewBoxMap = {
      "1:1": "0 0 800 800",
      "16:9": "0 0 1280 720",
      "9:16": "0 0 720 1280",
      "4:3": "0 0 960 720"
    };
    const viewBox = viewBoxMap[aspectRatio] || "0 0 800 800";
    let instruction;
    if (previousSvg && validRefs.length > 0) {
      instruction = `Analyze the uploaded reference image(s) AND edit the existing SVG illustration according to: "${effectivePrompt}". Preserve recognizable subjects, poses, and colors while adding rich layered SVG detail (${style} style, viewBox="${viewBox}").
Existing SVG:
${previousSvg.slice(0, 6e3)}`;
    } else if (previousSvg) {
      instruction = `Edit the existing SVG illustration according to this instruction: "${effectivePrompt}". Maintain viewBox="${viewBox}" and rich multi-layered gradients, lighting, and foreground detail.
Existing SVG:
${previousSvg.slice(0, 6e3)}`;
    } else if (validRefs.length > 0) {
      instruction = `Examine the uploaded reference image(s) carefully \u2014 preserve the exact main subject(s), pose, composition, proportions, and colors \u2014 and craft a richly detailed, multi-layered vector illustration (<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">) with at least 25+ distinct SVG paths/shapes/gradients across sky/backdrop, midground, recognizable hero subject(s), highlights, and atmospheric lighting. User instruction: "${effectivePrompt}". Style: ${style}. Never output just 2-3 basic circles! Avoid <script> or external URLs.`;
    } else {
      instruction = `Create a richly detailed, museum-grade multi-layered vector illustration as valid standalone SVG markup (<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">) for: "${effectivePrompt}". Visual Style: ${style}. Build depth with at least 25+ distinct SVG shapes/paths: <defs> linear/radial gradients and soft glow filters, sky/backdrop layer, midground architecture/landscape silhouettes, detailed foreground focal subject(s), rim lighting, and atmospheric particles. Never return a sparse 2-circle placeholder. Avoid <script> or external URLs.`;
    }
    const contents = validRefs.length > 0 ? {
      parts: [
        ...validRefs.map((img) => ({
          inlineData: {
            mimeType: img.mimeType || "image/jpeg",
            data: img.dataBase64
          }
        })),
        { text: instruction }
      ]
    } : instruction;
    const runVectorGen = (modelName, timeoutMs) => ai.models.generateContent({
      model: modelName,
      contents,
      config: {
        abortSignal: AbortSignal.timeout(timeoutMs),
        systemInstruction: "You are a master vector illustrator and SVG technical artist. Always produce intricate, recognizable, layered scenes with rich gradients, shadows, highlights, and clear composition \u2014 never crude 2-shape placeholders.",
        ...modelName === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {},
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["title", "svgMarkup"],
          properties: {
            title: { type: Type.STRING },
            svgMarkup: {
              type: Type.STRING,
              description: `Complete valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">...</svg> code with 25+ layered shapes, rich gradients, lighting, and recognizable subject detail.`
            },
            palette: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "4 to 6 hex color codes used in the artwork."
            },
            artDirectionNotes: { type: Type.STRING }
          }
        }
      }
    });
    let extracted = {
      title: cleanPrompt || `${style} Illustration`,
      svgMarkup: "",
      palette: [],
      artDirectionNotes: ""
    };
    let lastErr = null;
    for (const candidateModel of [TEXT_MODEL, "gemini-3.1-flash-lite"]) {
      try {
        const resp = await withRetry(() => runVectorGen(candidateModel, 26e3), 1);
        const parsed = extractVectorArtworkPayload(
          resp.text || "",
          cleanPrompt || `${style} Illustration`
        );
        if (parsed.svgMarkup.includes("<svg")) {
          extracted = parsed;
          break;
        }
      } catch (err) {
        lastErr = err;
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) throw err;
      }
    }
    if (!extracted.svgMarkup.includes("<svg")) {
      if (lastErr) throw lastErr;
      res.status(502).json({
        error: "Vector generator could not build a valid SVG illustration. Please try a clearer description."
      });
      return;
    }
    res.json({ ...extracted, mode: "vector" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
function extractStoryboardJson(rawText, fallbackTitle) {
  const cleaned = (rawText || "").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
  const tryParse = (s) => {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };
  let parsed = tryParse(cleaned);
  if (!parsed) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      parsed = tryParse(cleaned.slice(start, end + 1));
    }
  }
  if (!parsed) {
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start >= 0 && end > start) {
      parsed = tryParse(cleaned.slice(start, end + 1));
    }
  }
  if (!parsed) {
    const idx = cleaned.indexOf('"scenes"');
    const arrStart = idx >= 0 ? cleaned.indexOf("[", idx) : cleaned.indexOf("[");
    if (arrStart >= 0) {
      const frag = cleaned.slice(arrStart);
      const lastBrace = frag.lastIndexOf("}");
      if (lastBrace > 0) {
        const arr = tryParse(`${frag.slice(0, lastBrace + 1)}]`);
        if (Array.isArray(arr) && arr.length > 0) {
          parsed = { title: fallbackTitle, scenes: arr };
        }
      }
    }
  }
  if (!parsed || typeof parsed !== "object") {
    return { title: fallbackTitle, scenes: [] };
  }
  if (Array.isArray(parsed)) {
    return { title: fallbackTitle, scenes: parsed.filter((x) => x && typeof x === "object") };
  }
  const obj = parsed;
  const nested = (obj.storyboard && typeof obj.storyboard === "object" ? obj.storyboard : null) || (obj.video && typeof obj.video === "object" ? obj.video : null);
  const title = typeof obj.title === "string" && obj.title.trim() || nested && typeof nested.title === "string" && nested.title.trim() || fallbackTitle;
  const candidate = obj.scenes ?? obj.chapters ?? obj.segments ?? (Array.isArray(obj.storyboard) ? obj.storyboard : void 0) ?? nested?.scenes ?? nested?.chapters;
  let scenes = [];
  if (Array.isArray(candidate)) {
    scenes = candidate.filter((x) => x && typeof x === "object");
  } else if (candidate && typeof candidate === "object") {
    scenes = Object.values(candidate).filter((x) => x && typeof x === "object");
  }
  return { title, scenes };
}
app.post("/api/video/storyboard", async (req, res) => {
  try {
    const {
      topic = "",
      durationSeconds = 120,
      videoType = "auto",
      style = "Auto (AI Decides)",
      aspectRatio = "16:9",
      language = "English",
      animationIntensity = "dynamic",
      cameraOverride = "auto"
    } = req.body;
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      res.status(400).json({ error: "Please describe your video topic or script." });
      return;
    }
    if (!isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY")) {
      const localSb = synthesizeLocalVideoStoryboard({
        topic: cleanTopic,
        durationSeconds: Number(durationSeconds) || 120,
        videoType: inferVideoFormatFromText(cleanTopic, videoType),
        style: style || "Auto (AI Decides)",
        aspectRatio: aspectRatio || "16:9",
        language: language || "English"
      });
      res.json({ title: localSb.title, scenes: localSb.scenes });
      return;
    }
    const ai = getGeminiClient();
    const sceneCount = durationSeconds <= 45 ? 4 : durationSeconds <= 120 ? 5 : 6;
    const perScene = Math.max(5, Math.round(durationSeconds / sceneCount));
    const formatDirective = videoType === "presentation_slideshow" ? 'Format: Executive Presentation Slideshow Video \u2014 structure each scene as a numbered Slide ("Slide 1: ...", "Slide 2: ...") with 3 crisp executive bullet "keyPoints" (4-8 words each) designed for sleek animated deck cards plus clear presenter voiceover.' : videoType === "shorts" ? 'Format: Vertical YouTube Shorts / Reels Video \u2014 open Scene 1 with a punchy scroll-stopping hook, keep spoken narration fast and energetic (8-16 words per beat), and include 2 punchy "keyPoints" for kinetic short-form captions.' : videoType === "whiteboard_explainer" ? 'Format: Whiteboard Explainer Video \u2014 focus on crisp educational breakdown with 2-3 short punchy "keyPoints" per scene for on-screen diagram callouts plus supporting characters.' : videoType === "2d_motion" ? 'Format: 2D Motion Graphics Video \u2014 crisp visual storytelling with 2 short "keyPoints" callouts per scene, dynamic vector characters, and vibrant color palettes.' : videoType === "cinematic_story" ? 'Format: Cinematic Story / Documentary \u2014 dramatic film-grade storytelling, moody lighting moods ("golden_hour", "dramatic", "stormy"), wide camera framing, and poignant keyPoints.' : videoType === "3d_animation" ? "Format: Real-Time 3D Animated Movie \u2014 dynamic 3D world biomes, moving articulated 3D actors, vehicles/animals, and expressive camera cinematography." : 'Format: Auto \u2014 decide the best format ("3d_animation", "2d_motion", "whiteboard_explainer", "cinematic_story", "presentation_slideshow", or "shorts") for this exact topic.';
    const cameraRule = cameraOverride && cameraOverride !== "auto" ? `3. Use "${cameraOverride}" for cameraShot across scenes to honor the user's requested camera direction.` : '3. Vary dynamic "cameraShot" across scenes for Google Flow cinema pacing: open with "establish-orbit", transition through "tracking" or "low-angle-push", build climax with "dolly-in" or "aerial-flyover", and finish with "zoom-sweep". Never repeat the same shot twice in a row.';
    const prompt = `Direct a continuous, visually vivid, film-grade ${durationSeconds}-second (${Math.round(durationSeconds / 60 * 10) / 10} minute) animated video about: "${cleanTopic}".
${formatDirective}
Direction Style: ${style}
Animation Intensity: ${animationIntensity}
Aspect Ratio: ${aspectRatio}
Language for title, narration, keyPoints, and subtitles: ${language}

CRITICAL SITUATIONAL & CONTINUITY RULES:
1. Choose the world "biome" for EACH scene dynamically to match the exact situation of the story AND evolve locations across acts so consecutive scenes look visually distinct:
   - Allowed biomes: "forest" (parks, meadows, villages, sports fields, nature), "city" (streets, racing cars, buildings, vlogs), "classroom" (school, math, science, homework), "indoor_studio" (coding, YouTube, podcast, music, stage, home), "ocean" (beach, island, sea, pirates, boats), "desert" (dunes, pyramids, safari), "mountain" (snow peaks, valley, winter), "fantasy_kingdom" (castles, magic, dragons, wizards), "cyber_arena" (esports, robots, sci-fi arena), "space" (ONLY if the prompt explicitly asks about planets, stars, rockets, astronauts, or outer space!).
   - NEVER use "space" as a default for everyday stories, comedy, sports, cars, coding, school, or animals!
2. Evolve scene "mood" and "weather" naturally as a dramatic 3-act lighting arc (e.g., daylight/clear -> golden_hour/wind -> night_neon/rain or embers):
   - mood: "daylight", "golden_hour", "night_neon", "stormy", "cozy", or "dramatic".
   - weather: "clear", "rain", "snow", "embers", or "wind".
${cameraRule}
4. CHARACTER CONSISTENCY, CHOREOGRAPHY & EXPRESSIONS:
   - Keep the main hero actor (same "role", same "color", same "accentColor") consistent across every scene in the story so viewers follow one unified protagonist.
   - Stage 2 to 3 actively moving "actors" per scene with distinct blocking coordinates across acts (varying travel directions\u2014left-to-right, diagonal depth sweeps, counter-crossings\u2014never identical coordinates in consecutive scenes).
   - Create ${sceneCount} progressive scenes (~${perScene}s each, summing to ${durationSeconds}s) that advance the story smoothly:
   - Keep narration vivid, expressive, and cinematic (1-2 crisp spoken sentences ~15-26 words) and subtitle under 78 characters.
   - Include "keyPoints": 2 to 3 punchy 3-to-6 word visual callouts per scene.
   - Include "imagePrompt": a concise, vivid photorealistic photography or editorial art prompt in English (18-30 words, zero embedded text, zero watermarks, concrete subject, camera framing, dramatic lighting) tailored for Pollinations.ai image generation matching this exact scene.
   - Each actor MUST include:
     - role: one of "human", "student", "wizard", "robot", "cat", "dog", "car", "drone", "bird", "dragon", "rocket"
     - action: one of "walk", "run", "jump", "fly", "drive", "cast-spell", "dance", "wave", "talk" (never static "idle")
     - expression: one of "neutral", "happy", "excited", "focused", "surprised" matching the emotional beat
     - startPos: [x, z] where x is -9..9, z is -6..6
     - endPos: [x, z] at least 5 units away from startPos so every actor travels visibly across the camera frame!
     - color & accentColor (contrasting vivid hex colors), scale (0.9..1.35)
   - Each scene MUST include 5 to 7 environment "props" grounded cleanly around the stage:
     - kind: one of "tree", "pine", "house", "building", "desk", "bookshelf", "mountain", "rock", "boat", "streetlamp", "stage", "portal", "chest", "flower", "fountain", "goalpost", "ball"
     - x (-12..12), z (-12..10), scale (0.8..1.8), hex color.`;
    const storyboardSchema = {
      type: Type.OBJECT,
      required: ["title", "scenes"],
      properties: {
        title: { type: Type.STRING },
        scenes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ["title", "narration", "imagePrompt", "durationSeconds", "biome", "mood", "cameraShot", "actors", "props"],
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              narration: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              imagePrompt: { type: Type.STRING },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              durationSeconds: { type: Type.INTEGER },
              biome: { type: Type.STRING },
              mood: { type: Type.STRING },
              weather: { type: Type.STRING },
              cameraShot: { type: Type.STRING },
              transition: { type: Type.STRING },
              actors: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["role", "action", "color", "startPos", "endPos"],
                  properties: {
                    id: { type: Type.STRING },
                    role: { type: Type.STRING },
                    action: { type: Type.STRING },
                    expression: { type: Type.STRING },
                    color: { type: Type.STRING },
                    accentColor: { type: Type.STRING },
                    startPos: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    endPos: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    scale: { type: Type.NUMBER }
                  }
                }
              },
              props: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["kind", "x", "z", "color"],
                  properties: {
                    kind: { type: Type.STRING },
                    x: { type: Type.NUMBER },
                    z: { type: Type.NUMBER },
                    scale: { type: Type.NUMBER },
                    color: { type: Type.STRING }
                  }
                }
              }
            }
          }
        }
      }
    };
    const runStoryboard = (modelName, timeoutMs, useSchema) => ai.models.generateContent({
      model: modelName,
      contents: useSchema ? prompt : `${prompt}

Return ONLY a valid JSON object: {"title":"...","scenes":[{"id":"s1","title":"...","narration":"...","subtitle":"...","keyPoints":["Point 1","Point 2"],"durationSeconds":${perScene},"biome":"forest","mood":"daylight","cameraShot":"follow-hero","actors":[{"role":"human","action":"walk","color":"#2563EB","accentColor":"#F59E0B","startPos":[-5,1],"endPos":[5,0],"scale":1.0}],"props":[{"kind":"tree","x":-6,"z":-5,"scale":1.2,"color":"#16A34A"}]}]}`,
      config: {
        abortSignal: AbortSignal.timeout(timeoutMs),
        systemInstruction: "You are an award-winning animation & video director skilled in 3D animation, 2D motion graphics, whiteboard explainers, and cinematic storytelling. Dynamically pick the right environment biome, mood, moving characters, vehicles, animals, keyPoints, and camera shots for each scene. Avoid space unless explicitly requested.",
        ...modelName === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {},
        responseMimeType: "application/json",
        ...useSchema ? { responseSchema: storyboardSchema } : {}
      }
    });
    let extracted = { title: cleanTopic, scenes: [] };
    let lastErr = null;
    const attempts = [
      { model: FREE_SCRIPT_MODEL, timeoutMs: 22e3, useSchema: true },
      { model: FREE_SCRIPT_MODEL, timeoutMs: 22e3, useSchema: false },
      { model: TEXT_MODEL, timeoutMs: 22e3, useSchema: true }
    ];
    for (const attempt of attempts) {
      try {
        const resp = await runStoryboard(attempt.model, attempt.timeoutMs, attempt.useSchema);
        const candidate = extractStoryboardJson(resp.text || "", cleanTopic);
        if (candidate.scenes.length > 0) {
          extracted = candidate;
          break;
        }
      } catch (err) {
        lastErr = err;
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) {
          throw err;
        }
      }
    }
    if (extracted.scenes.length === 0) {
      if (lastErr) throw lastErr;
      res.status(502).json({
        error: "Video model returned an empty storyboard. Please try again in a moment."
      });
      return;
    }
    res.json(extracted);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
var ELEVENLABS_FALLBACK_VOICES = [
  { voice_id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", category: "premade", description: "Warm, calm, expressive narration" },
  { voice_id: "29vD33N1CtxCmqQRPOHJ", name: "Drew", category: "premade", description: "Clear, balanced, well-rounded" },
  { voice_id: "EXAVITQu4vr4xnSDxMaL", name: "Bella", category: "premade", description: "Soft, articulate, friendly" },
  { voice_id: "ErXwobaYiN019PkySvjV", name: "Antoni", category: "premade", description: "Crisp, upbeat, conversational" },
  { voice_id: "TxGEqnHWrfWFTfGW9XjX", name: "Josh", category: "premade", description: "Deep, confident, storytelling" },
  { voice_id: "pNInz6obpgDQGcFmaJgB", name: "Adam", category: "premade", description: "Deep, authoritative, cinematic" },
  { voice_id: "AZnzlk1XvdvUeBnXmlld", name: "Domi", category: "premade", description: "Energetic, bold, expressive" },
  { voice_id: "MF3mGyEYCl7XYWbV9V6O", name: "Elli", category: "premade", description: "Bright, youthful, clear" }
];
app.get("/api/elevenlabs/voices", async (_req, res) => {
  const apiKey = (process.env.ELEVENLABS_API_KEY || "").trim();
  if (!apiKey) {
    res.json({ configured: false, voices: ELEVENLABS_FALLBACK_VOICES });
    return;
  }
  try {
    const resp = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: {
        "xi-api-key": apiKey
      },
      signal: AbortSignal.timeout(1e4)
    });
    if (!resp.ok) {
      res.json({ configured: true, voices: ELEVENLABS_FALLBACK_VOICES });
      return;
    }
    const data = await resp.json();
    const live = Array.isArray(data.voices) && data.voices.length > 0 ? data.voices.map((v) => ({
      voice_id: v.voice_id,
      name: v.name,
      category: v.category || "custom",
      description: v.description || ""
    })) : ELEVENLABS_FALLBACK_VOICES;
    res.json({ configured: true, voices: live });
  } catch {
    res.json({ configured: true, voices: ELEVENLABS_FALLBACK_VOICES });
  }
});
app.post("/api/tts", async (req, res) => {
  try {
    const {
      text = "",
      voiceName = "Kore",
      style = "Clear, warm, articulate assistant",
      provider = "gemini",
      elevenLabsVoiceId = "21m00Tcm4TlvDq8ikWAM",
      mode = "single",
      secondaryVoiceName = "Puck",
      speakerAName = "Alex",
      speakerBName = "Sam",
      dialogueLines = [],
      stability = 0.48,
      similarityBoost = 0.78
    } = req.body;
    const cleanText = String(text || "").replace(/```[\s\S]*?```/g, " Code block omitted. ").replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/^#{1,6}\s+/gm, "").replace(/[*_~>]/g, "").trim().slice(0, 2500);
    const validDialogue = Array.isArray(dialogueLines) ? dialogueLines.filter((d) => d && typeof d.text === "string" && d.text.trim()).slice(0, 14) : [];
    if (!cleanText && validDialogue.length === 0) {
      res.status(400).json({ error: "No speakable text provided." });
      return;
    }
    if (provider === "elevenlabs") {
      const elKey = (process.env.ELEVENLABS_API_KEY || "").trim();
      const hasGeminiForTts = Boolean(
        (process.env.GEMINI_API_KEY || "").trim() && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
      );
      if (!elKey) {
        res.status(403).json({
          error: "ELEVENLABS_API_KEY is not configured. Add ELEVENLABS_API_KEY in Settings > Secrets to synthesize ElevenLabs voices, or switch Voice Engine to Gemini TTS."
        });
        return;
      }
      const safeStability = Math.max(0, Math.min(1, Number.isFinite(Number(stability)) ? Number(stability) : 0.48));
      const safeSimilarity = Math.max(0, Math.min(1, Number.isFinite(Number(similarityBoost)) ? Number(similarityBoost) : 0.78));
      const elScript = cleanText || validDialogue.map((d) => `${d.speaker}: ${d.text}`).join("\n").slice(0, 2500);
      const safeVoiceId = encodeURIComponent(
        (elevenLabsVoiceId || "21m00Tcm4TlvDq8ikWAM").trim()
      );
      const elResp = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${safeVoiceId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
            "xi-api-key": elKey
          },
          body: JSON.stringify({
            text: elScript,
            model_id: "eleven_multilingual_v2",
            voice_settings: {
              stability: safeStability,
              similarity_boost: safeSimilarity
            }
          }),
          signal: AbortSignal.timeout(25e3)
        }
      );
      if (elResp.ok) {
        const arrayBuf = await elResp.arrayBuffer();
        const audioBase64 = Buffer.from(arrayBuf).toString("base64");
        res.json({
          audioBase64,
          mimeType: "audio/mpeg",
          provider: "elevenlabs"
        });
        return;
      }
      const errBody = await elResp.text().catch(() => "");
      let detail = `ElevenLabs API returned HTTP ${elResp.status}.`;
      try {
        const parsed = JSON.parse(errBody);
        if (typeof parsed.detail === "string") detail = parsed.detail;
        else if (parsed.detail?.message) detail = parsed.detail.message;
      } catch {
        if (errBody) detail = errBody.slice(0, 200);
      }
      const isElQuotaOrCredit = elResp.status === 402 || elResp.status === 429 || /credit|quota|limit|exceeded/i.test(detail);
      if (!hasGeminiForTts || !isElQuotaOrCredit) {
        res.status(elResp.status).json({
          error: `ElevenLabs TTS failed: ${detail}`
        });
        return;
      }
    }
    getGeminiClient();
    const apiKey = process.env.GEMINI_API_KEY;
    const makeClient = (apiVersion) => new GoogleGenAI({
      apiKey,
      ...apiVersion ? { apiVersion } : {},
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
    if (mode === "dialogue" && validDialogue.length > 0) {
      const spkA = (speakerAName || "Alex").trim() || "Alex";
      const spkB = (speakerBName || "Sam").trim() || "Sam";
      const voiceA = voiceName || "Kore";
      const voiceB = secondaryVoiceName || "Puck";
      const callMultiTts = async (apiVersion) => {
        const client = makeClient(apiVersion);
        return client.models.generateContent({
          model: "gemini-3.8-flash-tts",
          contents: [
            {
              role: "user",
              parts: validDialogue.map((turn) => ({
                text: `${turn.speaker}: ${turn.text}`,
                speechMetadata: {
                  speaker: turn.speaker === spkB ? spkB : spkA,
                  style: style || "Expressive, natural conversational dialogue"
                }
              }))
            }
          ],
          config: {
            abortSignal: AbortSignal.timeout(24e3),
            responseModalities: ["AUDIO"],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: spkA,
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceA } }
                  },
                  {
                    speaker: spkB,
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceB } }
                  }
                ]
              }
            }
          }
        });
      };
      let multiAudio = "";
      for (const apiVer of ["v1alpha", void 0]) {
        try {
          const multiResponse = await withRetry(() => callMultiTts(apiVer), 1);
          multiAudio = multiResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
          if (multiAudio) break;
        } catch (multiErr) {
          const { status } = extractErrorInfo(multiErr);
          if (status === 401 || status === 403 || status === 429) {
            throw multiErr;
          }
        }
      }
      if (multiAudio) {
        res.json({ audioBase64: multiAudio, mimeType: "audio/wav", provider: "gemini" });
        return;
      }
    }
    const effectiveSingleText = cleanText || validDialogue.map((d) => `${d.speaker}: ${d.text}`).join(". ").slice(0, 2500);
    const callTts = async (apiVersion, includeMetadata, includeSpeechConfig) => {
      const client = makeClient(apiVersion);
      return client.models.generateContent({
        model: TTS_MODEL,
        contents: [
          {
            role: "user",
            parts: [
              includeMetadata ? { text: effectiveSingleText, speechMetadata: { style } } : { text: effectiveSingleText }
            ]
          }
        ],
        config: {
          abortSignal: AbortSignal.timeout(22e3),
          responseModalities: ["AUDIO"],
          ...includeSpeechConfig ? {
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName }
              }
            }
          } : {}
        }
      });
    };
    let response;
    try {
      response = await withRetry(() => callTts("v1alpha", false, true), 1);
    } catch (primaryTtsErr) {
      const { status, message } = extractErrorInfo(primaryTtsErr);
      if (status === 429 || status === 401 || status === 403 || message.includes("quota")) {
        throw primaryTtsErr;
      }
      try {
        response = await withRetry(() => callTts(void 0, true, true), 1);
      } catch {
        response = await callTts("v1alpha", false, false);
      }
    }
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: "Voice model returned empty audio." });
      return;
    }
    res.json({ audioBase64: base64Audio, mimeType: "audio/wav", provider: "gemini" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/transcribe", async (req, res) => {
  try {
    const ai = getGeminiClient();
    const apiKey = process.env.GEMINI_API_KEY;
    const { audioBase64, mimeType = "audio/webm" } = req.body;
    if (!audioBase64) {
      res.status(400).json({ error: "Audio data is required for transcription." });
      return;
    }
    const transcribeContents = {
      parts: [
        {
          inlineData: {
            mimeType,
            data: audioBase64
          }
        },
        {
          text: "Transcribe this spoken audio accurately. Return only the transcribed words verbatim, preserving English, Hindi, or Hinglish phrases naturally without adding commentary."
        }
      ]
    };
    const attempts = [
      { model: TRANSCRIBE_MODEL, apiVersion: "v1alpha" },
      { model: TRANSCRIBE_MODEL },
      { model: TEXT_MODEL },
      { model: "gemini-3.1-flash-lite" }
    ];
    let transcriptText = "";
    let lastErr = null;
    for (const attempt of attempts) {
      try {
        const client = attempt.apiVersion ? new GoogleGenAI({
          apiKey,
          apiVersion: attempt.apiVersion,
          httpOptions: { headers: { "User-Agent": "aistudio-build" } }
        }) : ai;
        const response = await withRetry(
          () => client.models.generateContent({
            model: attempt.model,
            contents: transcribeContents
          }),
          1
        );
        transcriptText = (response.text || "").trim();
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) {
          throw err;
        }
      }
    }
    if (lastErr) {
      throw lastErr;
    }
    res.json({ text: transcriptText });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/captions", async (req, res) => {
  try {
    const ai = getGeminiClient();
    const apiKey = process.env.GEMINI_API_KEY;
    const {
      audioBase64 = "",
      audioMimeType = "audio/webm",
      topicOrScript = "",
      durationSeconds = 10,
      language = "English"
    } = req.body;
    const safeDuration = Math.max(2, Math.min(300, Number(durationSeconds) || 10));
    let sourceText = (topicOrScript || "").trim();
    if (audioBase64 && audioBase64.trim()) {
      const transcribeContents = {
        parts: [
          {
            inlineData: {
              mimeType: audioMimeType || "audio/webm",
              data: audioBase64.trim()
            }
          },
          {
            text: `Transcribe all spoken words from this audio accurately in ${language} so they can be formatted into closed captions. Return only the spoken words.`
          }
        ]
      };
      const attempts = [
        { model: TRANSCRIBE_MODEL, apiVersion: "v1alpha" },
        { model: TRANSCRIBE_MODEL },
        { model: TEXT_MODEL },
        { model: "gemini-3.1-flash-lite" }
      ];
      let lastErr = null;
      for (const attempt of attempts) {
        try {
          const client = attempt.apiVersion ? new GoogleGenAI({
            apiKey,
            apiVersion: attempt.apiVersion,
            httpOptions: { headers: { "User-Agent": "aistudio-build" } }
          }) : ai;
          const resp = await withRetry(
            () => client.models.generateContent({
              model: attempt.model,
              contents: transcribeContents
            }),
            1
          );
          const transcribed = (resp.text || "").trim();
          if (transcribed) {
            sourceText = transcribed;
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          const { status } = extractErrorInfo(err);
          if (status === 401 || status === 403) {
            throw err;
          }
        }
      }
      if (lastErr && !sourceText) {
        throw lastErr;
      }
    }
    if (!sourceText) {
      res.status(400).json({ error: "Provide either an audio/voiceover track or a script/topic to generate AI CC." });
      return;
    }
    const schema = {
      type: Type.OBJECT,
      properties: {
        captions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              startSec: { type: Type.NUMBER },
              endSec: { type: Type.NUMBER },
              text: { type: Type.STRING }
            },
            required: ["startSec", "endSec", "text"]
          }
        }
      },
      required: ["captions"]
    };
    const promptText = audioBase64 ? `Split the following transcribed spoken audio into snappy, readable short-form video closed captions (3 to 7 words per cue) spanning 0s to ${safeDuration.toFixed(1)}s. Keep timestamps strictly ascending and within [0, ${safeDuration.toFixed(1)}]. Language: ${language}.

Transcript:
${sourceText}` : `Create natural, punchy timed closed captions (3 to 7 words per cue) in ${language} spanning 0s to ${safeDuration.toFixed(1)}s based on the following script or video topic. If it is already a spoken script, break it accurately without skipping lines; if it is a topic, write natural voiceover caption cues.

Input:
${sourceText}`;
    const ccResponse = await generateContentWithFallback(
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: schema
        }
      })
    );
    const parsed = JSON.parse(ccResponse.text || '{"captions":[]}');
    const cleanCaptions = (Array.isArray(parsed.captions) ? parsed.captions : []).map((item, idx, arr) => {
      const start = Math.max(0, Math.min(safeDuration - 0.3, Number(item.startSec) || idx * safeDuration / Math.max(1, arr.length)));
      const rawEnd = Number(item.endSec) || start + safeDuration / Math.max(1, arr.length);
      const end = Math.max(start + 0.35, Math.min(safeDuration, rawEnd));
      return {
        startSec: Number(start.toFixed(2)),
        endSec: Number(end.toFixed(2)),
        text: String(item.text || "").trim()
      };
    }).filter((c) => c.text.length > 0);
    res.json({
      transcript: sourceText,
      captions: cleanCaptions
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
function buildEditorialSceneSvgDataUrl(sc, idx, dims, style) {
  const { width: w, height: h } = dims;
  const text = `${sc.title || ""} ${sc.prompt || ""} ${style}`.toLowerCase();
  const palettes = [
    { top: "#040814", mid: "#0F1B38", bot: "#1E1B4B", accent: "#38BDF8", warm: "#F59E0B" },
    { top: "#070412", mid: "#1F1147", bot: "#311042", accent: "#EC4899", warm: "#22D3EE" },
    { top: "#031214", mid: "#092D36", bot: "#0B1726", accent: "#2DD4BF", warm: "#FBBF24" },
    { top: "#110806", mid: "#2C140C", bot: "#0F172A", accent: "#FB923C", warm: "#FACC15" }
  ];
  let pal = palettes[idx % palettes.length];
  let motif = "studio";
  if (/ocean|sea|water|coral|reef|manta|wave|marine|island/.test(text)) {
    motif = "ocean";
    pal = { top: "#021224", mid: "#063254", bot: "#041B30", accent: "#22D3EE", warm: "#38BDF8" };
  } else if (/space|cosmos|galaxy|planet|nebula|orbit|rocket|star|lunar/.test(text)) {
    motif = "space";
    pal = { top: "#03040E", mid: "#130D32", bot: "#1E103D", accent: "#A855F7", warm: "#38BDF8" };
  } else if (/mountain|alpine|peak|forest|sunset|sunrise|valley|snow|nature|desert/.test(text)) {
    motif = "mountain";
    pal = { top: "#0A0D1C", mid: "#26234B", bot: "#121828", accent: "#F59E0B", warm: "#FB7185" };
  } else if (/city|street|tokyo|neon|cyber|supercar|car|drift|skyline|night/.test(text)) {
    motif = "city";
    pal = { top: "#050612", mid: "#121536", bot: "#1E1033", accent: "#06B6D4", warm: "#F43F5E" };
  } else if (/slide|deck|startup|analytics|kpi|roadmap|business|growth|chart|finance/.test(text)) {
    motif = "deck";
    pal = { top: "#050914", mid: "#0E1933", bot: "#091124", accent: "#38BDF8", warm: "#818CF8" };
  }
  const gid = `s${idx}_${Math.abs((sc.id || "x").split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % 999}`;
  const cx = Math.round(w * (0.48 + (idx % 3 - 1) * 0.14));
  const cy = Math.round(h * 0.42);
  const rOrb = Math.round(Math.min(w, h) * 0.34);
  let motifLayer = "";
  if (motif === "mountain") {
    motifLayer = `
      <circle cx="${cx}" cy="${Math.round(h * 0.36)}" r="${Math.round(rOrb * 0.45)}" fill="${pal.warm}" opacity="0.28" filter="url(#blur_${gid})"/>
      <circle cx="${cx}" cy="${Math.round(h * 0.36)}" r="${Math.round(rOrb * 0.24)}" fill="#FDE68A" opacity="0.72"/>
      <path d="M0,${Math.round(h * 0.72)} Q${Math.round(w * 0.22)},${Math.round(h * 0.46)} ${Math.round(w * 0.44)},${Math.round(h * 0.64)} T${w},${Math.round(h * 0.56)} L${w},${h} L0,${h} Z" fill="#0B1328" opacity="0.88"/>
      <path d="M0,${Math.round(h * 0.82)} Q${Math.round(w * 0.34)},${Math.round(h * 0.62)} ${Math.round(w * 0.62)},${Math.round(h * 0.76)} T${w},${Math.round(h * 0.68)} L${w},${h} L0,${h} Z" fill="#050914" opacity="0.96"/>
    `;
  } else if (motif === "ocean") {
    motifLayer = `
      <ellipse cx="${cx}" cy="${Math.round(h * 0.18)}" rx="${Math.round(w * 0.42)}" ry="${Math.round(h * 0.18)}" fill="${pal.accent}" opacity="0.22" filter="url(#blur_${gid})"/>
      <polygon points="${Math.round(w * 0.3)},0 ${Math.round(w * 0.45)},0 ${Math.round(w * 0.68)},${h} ${Math.round(w * 0.18)},${h}" fill="${pal.accent}" opacity="0.09"/>
      <path d="M0,${Math.round(h * 0.68)} C${Math.round(w * 0.3)},${Math.round(h * 0.58)} ${Math.round(w * 0.65)},${Math.round(h * 0.78)} ${w},${Math.round(h * 0.64)} L${w},${h} L0,${h} Z" fill="#04263D" opacity="0.85"/>
      <path d="M0,${Math.round(h * 0.8)} C${Math.round(w * 0.28)},${Math.round(h * 0.74)} ${Math.round(w * 0.72)},${Math.round(h * 0.88)} ${w},${Math.round(h * 0.76)} L${w},${h} L0,${h} Z" fill="#02101D" opacity="0.95"/>
    `;
  } else if (motif === "space") {
    motifLayer = `
      <circle cx="${cx}" cy="${cy}" r="${rOrb}" fill="url(#orb_${gid})" opacity="0.88"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(rOrb * 1.65)}" ry="${Math.round(rOrb * 0.34)}" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${pal.accent}" stroke-width="2.5" opacity="0.48"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(rOrb * 1.9)}" ry="${Math.round(rOrb * 0.42)}" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${pal.warm}" stroke-width="1.2" opacity="0.32"/>
      <circle cx="${Math.round(w * 0.18)}" cy="${Math.round(h * 0.22)}" r="2" fill="#FFFFFF" opacity="0.85"/>
      <circle cx="${Math.round(w * 0.82)}" cy="${Math.round(h * 0.16)}" r="2.5" fill="#FFFFFF" opacity="0.75"/>
      <circle cx="${Math.round(w * 0.76)}" cy="${Math.round(h * 0.72)}" r="1.8" fill="${pal.accent}" opacity="0.9"/>
    `;
  } else if (motif === "city") {
    motifLayer = `
      <ellipse cx="${cx}" cy="${Math.round(h * 0.55)}" rx="${Math.round(w * 0.45)}" ry="${Math.round(h * 0.22)}" fill="${pal.warm}" opacity="0.22" filter="url(#blur_${gid})"/>
      <path d="M0,${Math.round(h * 0.68)} L${w},${Math.round(h * 0.68)} L${w},${h} L0,${h} Z" fill="#060814" opacity="0.92"/>
      <line x1="0" y1="${Math.round(h * 0.68)}" x2="${w}" y2="${Math.round(h * 0.68)}" stroke="${pal.accent}" stroke-width="2" opacity="0.65"/>
      <path d="M${Math.round(w * 0.5)},${Math.round(h * 0.68)} L${Math.round(w * 0.14)},${h} M${Math.round(w * 0.5)},${Math.round(h * 0.68)} L${Math.round(w * 0.86)},${h}" stroke="${pal.warm}" stroke-width="2" opacity="0.42"/>
      <ellipse cx="${Math.round(w * 0.28)}" cy="${Math.round(h * 0.44)}" rx="${Math.round(w * 0.08)}" ry="${Math.round(w * 0.16)}" fill="${pal.accent}" opacity="0.16" filter="url(#blur_${gid})"/>
      <ellipse cx="${Math.round(w * 0.74)}" cy="${Math.round(h * 0.38)}" rx="${Math.round(w * 0.1)}" ry="${Math.round(w * 0.2)}" fill="${pal.warm}" opacity="0.18" filter="url(#blur_${gid})"/>
    `;
  } else if (motif === "deck") {
    motifLayer = `
      <g opacity="0.16" stroke="${pal.accent}" stroke-width="1">
        <line x1="${Math.round(w * 0.6)}" y1="0" x2="${Math.round(w * 0.6)}" y2="${h}"/>
        <line x1="${Math.round(w * 0.78)}" y1="0" x2="${Math.round(w * 0.78)}" y2="${h}"/>
        <line x1="0" y1="${Math.round(h * 0.34)}" x2="${w}" y2="${Math.round(h * 0.34)}"/>
        <line x1="0" y1="${Math.round(h * 0.66)}" x2="${w}" y2="${Math.round(h * 0.66)}"/>
      </g>
      <circle cx="${Math.round(w * 0.76)}" cy="${Math.round(h * 0.48)}" r="${Math.round(rOrb * 0.9)}" fill="none" stroke="${pal.accent}" stroke-width="2" opacity="0.35"/>
      <circle cx="${Math.round(w * 0.76)}" cy="${Math.round(h * 0.48)}" r="${Math.round(rOrb * 0.58)}" fill="${pal.accent}" opacity="0.14" filter="url(#blur_${gid})"/>
    `;
  } else {
    motifLayer = `
      <ellipse cx="${cx}" cy="${Math.round(h * 0.35)}" rx="${Math.round(rOrb * 1.15)}" ry="${Math.round(rOrb * 0.95)}" fill="${pal.accent}" opacity="0.22" filter="url(#blur_${gid})"/>
      <ellipse cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.76)}" rx="${Math.round(w * 0.46)}" ry="${Math.round(h * 0.12)}" fill="${pal.warm}" opacity="0.14" filter="url(#blur_${gid})"/>
      <path d="M0,${Math.round(h * 0.76)} Q${Math.round(w * 0.5)},${Math.round(h * 0.62)} ${w},${Math.round(h * 0.78)} L${w},${h} L0,${h} Z" fill="#040712" opacity="0.88"/>
    `;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg_${gid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.top}"/>
      <stop offset="52%" stop-color="${pal.mid}"/>
      <stop offset="100%" stop-color="${pal.bot}"/>
    </linearGradient>
    <radialGradient id="orb_${gid}" cx="38%" cy="35%" r="65%">
      <stop offset="0%" stop-color="${pal.warm}"/>
      <stop offset="55%" stop-color="${pal.accent}"/>
      <stop offset="100%" stop-color="${pal.bot}"/>
    </radialGradient>
    <filter id="blur_${gid}" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="${Math.round(Math.min(w, h) * 0.045)}"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg_${gid})"/>
  ${motifLayer}
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
app.post("/api/video/scene-images", async (req, res) => {
  try {
    const {
      aspectRatio = "16:9",
      style = "Photorealistic Cinema",
      videoType = "shorts",
      scenes = []
    } = req.body;
    if (!Array.isArray(scenes) || scenes.length === 0) {
      res.status(400).json({ error: "At least one scene prompt is required." });
      return;
    }
    const validRatio = aspectRatio === "9:16" ? "9:16" : aspectRatio === "1:1" ? "1:1" : "16:9";
    const dims = validRatio === "9:16" ? { width: 720, height: 1280 } : validRatio === "1:1" ? { width: 1024, height: 1024 } : { width: 1280, height: 720 };
    const isShorts = videoType === "shorts" || validRatio === "9:16";
    const isSlideshow = videoType === "presentation_slideshow";
    const limitedScenes = scenes.slice(0, 6);
    const seedBase = Math.floor(Date.now() % 1e5);
    const hasGeminiKey = isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY");
    const pollinationsKey = (process.env.POLLINATIONS_API_KEY || "").trim();
    const ai = hasGeminiKey ? getGeminiClient() : null;
    const buildScenePrompt = (sc, idx) => {
      const base = (sc.prompt || sc.title || `Scene ${idx + 1}`).replace(/[\r\n]+/g, " ").trim().slice(0, 260);
      if (isShorts) {
        return `Photorealistic vertical 9:16 cinematic frame, dramatic studio lighting, ultra-detailed photography, shallow depth of field, no text, no watermark: ${base}, ${style}`;
      }
      if (isSlideshow) {
        return `Clean executive widescreen photography, dark architectural studio backdrop with negative space on left for typography, ultra sharp, no embedded text, no watermark: ${base}, ${style}`;
      }
      return `Photorealistic cinematic film still, volumetric lighting, rich atmospheric depth, ultra-detailed textures, no text, no watermark: ${base}, ${style}`;
    };
    let geminiQuotaExhausted = !ai;
    let pollinationsBlocked = !pollinationsKey;
    const tryGeminiNativeImage = async (fullPrompt) => {
      if (!ai || geminiQuotaExhausted) return null;
      const models = ["gemini-2.5-flash-image", "gemini-3.1-flash-lite-image"];
      for (const modelName of models) {
        try {
          const resp = await ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [{ text: fullPrompt }]
            },
            config: {
              abortSignal: AbortSignal.timeout(25e3),
              imageConfig: {
                aspectRatio: validRatio
              }
            }
          });
          for (const part of resp.candidates?.[0]?.content?.parts ?? []) {
            if (part.thought) continue;
            if (part.inlineData?.data) {
              const mime = part.inlineData.mimeType || "image/png";
              return {
                imageUrl: `data:${mime};base64,${part.inlineData.data}`,
                model: modelName
              };
            }
          }
        } catch (err) {
          const info = extractErrorInfo(err);
          const lower = info.message.toLowerCase();
          if (info.status === 401 || info.status === 402 || info.status === 403 || info.status === 429 || /quota|billing|paid|tier|permission|exceeded|exhausted/.test(lower)) {
            geminiQuotaExhausted = true;
            return null;
          }
        }
      }
      return null;
    };
    const tryPollinationsFlux = async (fullPrompt, seed) => {
      if (!pollinationsKey || pollinationsBlocked) return null;
      const url = `https://gen.pollinations.ai/image/${encodeURIComponent(fullPrompt)}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seed}`;
      try {
        const resp = await fetch(url, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${pollinationsKey}`,
            Accept: "image/jpeg,image/png,image/webp,image/*"
          },
          signal: AbortSignal.timeout(28e3)
        });
        if (resp.status === 402 || resp.status === 401 || resp.status === 403) {
          pollinationsBlocked = true;
          return null;
        }
        if (!resp.ok) return null;
        const contentType = (resp.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
        if (!contentType.startsWith("image/")) return null;
        const bytes = Buffer.from(await resp.arrayBuffer());
        if (bytes.length < 1024) return null;
        return {
          imageUrl: `data:${contentType};base64,${bytes.toString("base64")}`,
          model: "pollinations/flux"
        };
      } catch {
        return null;
      }
    };
    const generateOneSceneFrame = async (sc, idx) => {
      const sceneId = sc.id || `scene_${idx + 1}`;
      const fullPrompt = buildScenePrompt(sc, idx);
      const seed = seedBase + idx * 137;
      const geminiHit = await tryGeminiNativeImage(fullPrompt);
      if (geminiHit) {
        return { id: sceneId, ...geminiHit };
      }
      const pollinationsHit = await tryPollinationsFlux(fullPrompt, seed);
      if (pollinationsHit) {
        return { id: sceneId, ...pollinationsHit };
      }
      return {
        id: sceneId,
        imageUrl: buildEditorialSceneSvgDataUrl(sc, idx, dims, style),
        model: "editorial-svg-fallback"
      };
    };
    const results = [];
    for (let i = 0; i < limitedScenes.length; i += 2) {
      const batch = limitedScenes.slice(i, i + 2);
      const settled = await Promise.all(
        batch.map((sc, offset) => generateOneSceneFrame(sc, i + offset))
      );
      results.push(...settled);
    }
    res.json({
      images: results,
      model: results[0]?.model || "gemini-2.5-flash-image"
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 502).json({ error: info.message });
  }
});
app.post("/api/video/veo", async (req, res) => {
  try {
    const {
      prompt = "",
      durationSeconds = 15,
      aspectRatio = "16:9",
      resolution = "720p",
      style = "Realistic 3D",
      cameraOverride = "auto",
      filmGrade = "auto",
      language = "English",
      videoSource = "auto",
      previousInteractionId = "",
      previousStoryboard = null,
      referenceImages = []
    } = req.body;
    const cleanPrompt = prompt.trim();
    const cleanPrevId = typeof previousInteractionId === "string" ? previousInteractionId.trim() : "";
    const isExtend = Boolean(cleanPrevId || previousStoryboard && Array.isArray(previousStoryboard.scenes) && previousStoryboard.scenes.length > 0);
    if (!cleanPrompt && !isExtend) {
      res.status(400).json({ error: "Please describe your video prompt for Meta AI / YT AI." });
      return;
    }
    const effectiveSource = videoSource === "meta_ai" || videoSource === "yt_ai" ? videoSource : /\b(yt|youtube|shorts?|reels?|viral|hook|subscribe|caption)\b/i.test(cleanPrompt) ? "yt_ai" : "auto";
    const clampedSecs = Math.max(5, Math.min(180, Math.round(Number(durationSeconds) || 15)));
    const validRatio = aspectRatio === "9:16" ? "9:16" : aspectRatio === "1:1" ? "1:1" : effectiveSource === "yt_ai" && /\b(short|shorts|reel|9:16)\b/i.test(cleanPrompt) ? "9:16" : "16:9";
    const veoRes = resolution === "1080p" ? "1080p" : resolution === "540p" ? "540p" : "720p";
    const dims = validRatio === "9:16" ? { width: 720, height: 1280 } : validRatio === "1:1" ? { width: 1024, height: 1024 } : { width: 1280, height: 720 };
    const camDirective = cameraOverride && cameraOverride !== "auto" ? ` Use ${cameraOverride} cinematography.` : " Use continuous fluid camera choreography (tracking shot, dolly push, or orbital sweep).";
    const gradeDirective = filmGrade && filmGrade !== "auto" && filmGrade !== "clean" ? ` Color grade: ${filmGrade.replace("_", " ")} film look with volumetric atmospheric depth.` : " Film-grade lighting, shallow depth of field, and atmospheric depth.";
    const baseText = cleanPrompt || "Continue the scene seamlessly with continuous camera motion and natural lighting.";
    const directedPrompt = `${baseText}. Style: ${style}.${camDirective}${gradeDirective} Photorealistic continuous motion.`;
    const validImages = Array.isArray(referenceImages) ? referenceImages.filter(
      (img) => img && typeof img.dataBase64 === "string" && img.dataBase64.trim().length > 32
    ).slice(0, 2) : [];
    const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || "").trim();
    if (hfToken && !isExtend && validImages.length === 0) {
      const hfVideoModels = ["Lightricks/LTX-Video", "Wan-AI/Wan2.1-T2V-14B"];
      for (const hfModel of hfVideoModels) {
        try {
          const hfResp = await fetch(`https://router.huggingface.co/hf-inference/models/${hfModel}`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${hfToken}`,
              "Content-Type": "application/json",
              Accept: "video/mp4"
            },
            body: JSON.stringify({ inputs: directedPrompt }),
            signal: AbortSignal.timeout(45e3)
          });
          if (hfResp.ok) {
            const ctype = (hfResp.headers.get("content-type") || "").toLowerCase();
            if (ctype.startsWith("video/")) {
              const buf = Buffer.from(await hfResp.arrayBuffer());
              if (buf.length > 4096 && buf.length < 35 * 1024 * 1024) {
                res.json({
                  mode: "mp4",
                  provider: effectiveSource === "yt_ai" ? "yt_ai" : "meta_ai",
                  videoBase64: buf.toString("base64"),
                  mimeType: ctype.split(";")[0] || "video/mp4",
                  model: `${effectiveSource === "yt_ai" ? "YT AI" : "Meta AI"} \xB7 ${hfModel}`,
                  durationSeconds: Math.min(15, clampedSecs),
                  aspectRatio: validRatio,
                  resolution: veoRes,
                  interactionId: `meta_yt_mp4_${Date.now()}`
                });
                return;
              }
            }
          }
        } catch {
        }
      }
    }
    const inferredFormat = effectiveSource === "yt_ai" ? validRatio === "9:16" ? "shorts" : "2d_motion" : validRatio === "9:16" ? "shorts" : "cinematic_story";
    let baseBoard = isExtend && previousStoryboard && Array.isArray(previousStoryboard.scenes) && previousStoryboard.scenes.length > 0 ? extendLocalVideoStoryboard(
      previousStoryboard,
      Math.max(8, Math.min(30, clampedSecs)),
      cleanPrompt
    ) : synthesizeLocalVideoStoryboard({
      topic: cleanPrompt,
      durationSeconds: clampedSecs,
      videoType: inferredFormat,
      style: style || "Realistic 3D",
      aspectRatio: validRatio,
      language: language || "English",
      cameraOverride: cameraOverride || "auto"
    });
    let directorModelLabel = effectiveSource === "yt_ai" ? "YT AI Creator Pipeline" : effectiveSource === "meta_ai" ? "Meta AI Visual Director" : "Meta AI + YT AI Studio";
    const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
    const togetherKey = (process.env.TOGETHER_API_KEY || "").trim();
    const llamaAuthUrl = togetherKey ? "https://api.together.xyz/v1/chat/completions" : openRouterKey ? "https://openrouter.ai/api/v1/chat/completions" : "";
    const llamaAuthKey = togetherKey || openRouterKey;
    const llamaModelId = togetherKey ? "meta-llama/Llama-3.3-70B-Instruct-Turbo" : "meta-llama/llama-3.3-70b-instruct";
    if (llamaAuthUrl && llamaAuthKey && !isExtend) {
      try {
        const llamaPrompt = `Create a cohesive ${baseBoard.scenes.length}-scene ${effectiveSource === "yt_ai" ? "YouTube AI Shorts/Video" : "Meta AI Cinema"} production plan about: "${cleanPrompt}". Style: ${style}. Language: ${language}.
Return ONLY valid JSON:
{"title":"...","scenes":[{"title":"...","narration":"...","subtitle":"...","keyPoints":["...","..."],"imagePrompt":"detailed photorealistic scene prompt in English without text"}]}`;
        const llamaResp = await fetch(llamaAuthUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${llamaAuthKey}`,
            "Content-Type": "application/json",
            ...openRouterKey ? { "X-Title": "NEXORA AI" } : {}
          },
          body: JSON.stringify({
            model: llamaModelId,
            messages: [
              {
                role: "system",
                content: "You are Meta AI & YT AI Video Director. Output strictly valid JSON with vivid narration, captions, and photorealistic image prompts."
              },
              { role: "user", content: llamaPrompt }
            ],
            temperature: 0.7
          }),
          signal: AbortSignal.timeout(14e3)
        });
        if (llamaResp.ok) {
          const llamaJson = await llamaResp.json().catch(() => ({}));
          const rawContent = llamaJson.choices?.[0]?.message?.content || "";
          const parsed = extractStoryboardJson(rawContent, cleanPrompt);
          if (parsed.scenes.length > 0) {
            directorModelLabel = effectiveSource === "yt_ai" ? "YT AI \xB7 Meta Llama 3.3" : "Meta AI \xB7 Llama 3.3";
            baseBoard = {
              ...baseBoard,
              title: parsed.title || baseBoard.title,
              scenes: baseBoard.scenes.map((sc, idx) => {
                const aiSc = parsed.scenes[idx];
                if (!aiSc) return sc;
                return {
                  ...sc,
                  title: typeof aiSc.title === "string" && aiSc.title.trim() ? aiSc.title.trim() : sc.title,
                  narration: typeof aiSc.narration === "string" && aiSc.narration.trim() ? aiSc.narration.trim() : sc.narration,
                  subtitle: typeof aiSc.subtitle === "string" && aiSc.subtitle.trim() ? aiSc.subtitle.trim() : sc.subtitle,
                  keyPoints: Array.isArray(aiSc.keyPoints) ? aiSc.keyPoints.filter((k) => typeof k === "string" && Boolean(k.trim())).slice(0, 3) : sc.keyPoints,
                  imagePrompt: typeof aiSc.imagePrompt === "string" && aiSc.imagePrompt.trim() ? aiSc.imagePrompt.trim() : sc.imagePrompt
                };
              })
            };
          }
        }
      } catch {
      }
    }
    const pollinationsKey = (process.env.POLLINATIONS_API_KEY || "").trim();
    let pollinationsBlocked = !pollinationsKey;
    const seedBase = Math.floor(Date.now() % 1e5);
    const resolveMetaYtSceneFrame = async (sc, idx) => {
      if (sc.imageUrl && sc.imageUrl.trim()) {
        return sc.imageUrl;
      }
      if (!isExtend && validImages[idx]?.dataBase64) {
        const mime = validImages[idx].mimeType && validImages[idx].mimeType.startsWith("image/") ? validImages[idx].mimeType : "image/png";
        const cleanB64 = validImages[idx].dataBase64.replace(/^data:image\/[^;]+;base64,/, "");
        return `data:${mime};base64,${cleanB64}`;
      }
      const scenePrompt = `${sc.imagePrompt || `${sc.title}. ${sc.narration}`}. ${style}, photorealistic cinema, no text, no watermark`;
      if (pollinationsKey && !pollinationsBlocked) {
        try {
          const url = `https://gen.pollinations.ai/image/${encodeURIComponent(scenePrompt)}?model=flux&width=${dims.width}&height=${dims.height}&nologo=true&seed=${seedBase + idx * 131}`;
          const resp = await fetch(url, {
            headers: {
              Authorization: `Bearer ${pollinationsKey}`,
              Accept: "image/jpeg,image/png,image/webp,image/*"
            },
            signal: AbortSignal.timeout(22e3)
          });
          if (resp.status === 401 || resp.status === 402 || resp.status === 403) {
            pollinationsBlocked = true;
          } else if (resp.ok) {
            const ctype = (resp.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
            if (ctype.startsWith("image/")) {
              const buf = Buffer.from(await resp.arrayBuffer());
              if (buf.length >= 1024) {
                return `data:${ctype};base64,${buf.toString("base64")}`;
              }
            }
          }
        } catch {
        }
      }
      if (hfToken) {
        try {
          const hfImgResp = await fetch(
            "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${hfToken}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ inputs: scenePrompt }),
              signal: AbortSignal.timeout(22e3)
            }
          );
          if (hfImgResp.ok) {
            const ctype = (hfImgResp.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
            if (ctype.startsWith("image/")) {
              const buf = Buffer.from(await hfImgResp.arrayBuffer());
              if (buf.length >= 1024) {
                return `data:${ctype};base64,${buf.toString("base64")}`;
              }
            }
          }
        } catch {
        }
      }
      return buildEditorialSceneSvgDataUrl(
        { id: sc.id, title: sc.title, prompt: sc.imagePrompt || sc.narration },
        idx,
        dims,
        style
      );
    };
    const resolvedScenes = [];
    for (let i = 0; i < baseBoard.scenes.length; i += 2) {
      const batch = baseBoard.scenes.slice(i, i + 2);
      const frames = await Promise.all(
        batch.map((sc, offset) => resolveMetaYtSceneFrame(sc, i + offset))
      );
      batch.forEach((sc, offset) => {
        resolvedScenes.push({
          ...sc,
          actors: [],
          props: [],
          imageUrl: frames[offset]
        });
      });
    }
    const sessionId = cleanPrevId || `meta_yt_${Date.now()}`;
    const finalStoryboard = {
      ...baseBoard,
      id: baseBoard.id || sessionId,
      aspectRatio: validRatio,
      filmGrade: filmGrade || baseBoard.filmGrade,
      scenes: resolvedScenes
    };
    res.json({
      mode: "storyboard",
      provider: effectiveSource === "yt_ai" ? "yt_ai" : effectiveSource === "meta_ai" ? "meta_ai" : "meta_yt_ai",
      videoBase64: "",
      mimeType: "video/webm",
      model: directorModelLabel,
      durationSeconds: finalStoryboard.totalDurationSeconds,
      aspectRatio: validRatio,
      resolution: veoRes,
      interactionId: sessionId,
      storyboard: finalStoryboard,
      externalLaunch: {
        metaAiUrl: "https://www.meta.ai/",
        ytAiUrl: "https://studio.youtube.com/",
        googleVidsUrl: "https://docs.google.com/videos/u/0",
        zskyUrl: "https://zsky.ai/"
      }
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status >= 400 ? info.status : 500).json({ error: info.message });
  }
});
app.post("/api/video/luma", async (req, res) => {
  try {
    const lumaKey = (process.env.LUMAAI_API_KEY || process.env.LUMA_API_KEY || "").trim();
    if (!lumaKey || lumaKey === "MY_LUMA_API_KEY") {
      res.status(503).json({
        error: "Luma Labs Dream Machine requires LUMAAI_API_KEY (or LUMA_API_KEY) in Settings > Secrets. Add your Luma API key or use Meta AI \xB7 YT AI."
      });
      return;
    }
    const {
      prompt,
      durationSeconds = 5,
      aspectRatio = "16:9",
      resolution = "720p",
      style = "Cinematic 3D",
      cameraOverride = "auto",
      filmGrade = "auto",
      model = "ray-2",
      previousGenerationId
    } = req.body;
    const cleanPrevId = typeof previousGenerationId === "string" ? previousGenerationId.trim() : "";
    const isExtend = Boolean(cleanPrevId);
    const cleanPrompt = typeof prompt === "string" ? prompt.trim() : "";
    if (!cleanPrompt && !isExtend) {
      res.status(400).json({ error: "Prompt is required for Luma Labs generation." });
      return;
    }
    const lumaRatio = aspectRatio === "9:16" ? "9:16" : aspectRatio === "1:1" ? "1:1" : "16:9";
    const lumaRes = resolution === "1080p" ? "1080p" : resolution === "540p" ? "540p" : "720p";
    const clampedSecs = Number(durationSeconds) >= 8 ? 9 : 5;
    const lumaModel = model === "ray-flash-2" ? "ray-flash-2" : "ray-2";
    const camDirective = cameraOverride && cameraOverride !== "auto" ? ` Camera movement: ${cameraOverride.replace("-", " ")}.` : "";
    const gradeDirective = filmGrade && filmGrade !== "auto" && filmGrade !== "clean" ? ` Color grade: ${filmGrade.replace("_", " ")} cinema look.` : "";
    const directedPrompt = isExtend ? `${cleanPrompt || "Continue seamlessly with continuous cinematic camera motion"}.${camDirective}${gradeDirective}` : `${cleanPrompt}. Style: ${style}.${camDirective}${gradeDirective} Photorealistic continuous cinema motion.`;
    const createBody = {
      model: lumaModel,
      prompt: directedPrompt,
      aspect_ratio: lumaRatio,
      resolution: lumaRes,
      duration: `${clampedSecs}s`
    };
    if (cleanPrevId) {
      createBody.keyframes = {
        frame0: {
          type: "generation",
          id: cleanPrevId
        }
      };
    }
    const createRes = await fetch("https://api.lumalabs.ai/dream-machine/v1/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lumaKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(createBody)
    });
    const createdJson = await createRes.json().catch(() => ({}));
    if (!createRes.ok || !createdJson.id) {
      const errMsg = createdJson.failure_reason || createdJson.detail || createdJson.error || `Luma API error (HTTP ${createRes.status})`;
      res.status(createRes.status >= 400 ? createRes.status : 502).json({ error: errMsg });
      return;
    }
    const generationId = createdJson.id;
    let finalVideoUrl = "";
    const startedAt = Date.now();
    const maxWaitMs = 18e4;
    while (Date.now() - startedAt < maxWaitMs) {
      const pollRes = await fetch(
        `https://api.lumalabs.ai/dream-machine/v1/generations/${encodeURIComponent(generationId)}`,
        {
          headers: {
            Authorization: `Bearer ${lumaKey}`,
            Accept: "application/json"
          }
        }
      );
      const pollJson = await pollRes.json().catch(() => ({}));
      if (pollJson.state === "completed" && pollJson.assets?.video) {
        finalVideoUrl = pollJson.assets.video;
        break;
      }
      if (pollJson.state === "failed") {
        res.status(502).json({
          error: pollJson.failure_reason || "Luma Dream Machine generation failed."
        });
        return;
      }
      await new Promise((r) => setTimeout(r, 3500));
    }
    if (!finalVideoUrl) {
      res.status(504).json({
        error: "Luma Labs rendering timed out before completion. Please try a shorter 5s clip."
      });
      return;
    }
    let videoBase64 = "";
    try {
      const vidFetch = await fetch(finalVideoUrl);
      if (vidFetch.ok) {
        const len = Number(vidFetch.headers.get("content-length") || "0");
        if (!len || len < 18 * 1024 * 1024) {
          const buf = Buffer.from(await vidFetch.arrayBuffer());
          if (buf.length < 18 * 1024 * 1024) {
            videoBase64 = buf.toString("base64");
          }
        }
      }
    } catch {
    }
    res.json({
      videoUrl: finalVideoUrl,
      videoBase64: videoBase64 || void 0,
      mimeType: "video/mp4",
      model: lumaModel,
      durationSeconds: clampedSecs,
      aspectRatio: lumaRatio,
      resolution: lumaRes,
      generationId
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
function extractServerGameHtml(rawText) {
  let text = (rawText || "").trim();
  if (!text) return "";
  const fenceMatch = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenceMatch && /<html|<!doctype/i.test(fenceMatch[1])) {
    text = fenceMatch[1].trim();
  } else {
    text = text.replace(/^```(?:html|xml)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }
  const doctypeIdx = text.search(/<!doctype\s+html/i);
  const htmlIdx = text.search(/<html[\s>]/i);
  const startIdx = doctypeIdx >= 0 ? doctypeIdx : htmlIdx;
  if (startIdx > 0) {
    text = text.slice(startIdx);
  }
  const endHtmlIdx = text.toLowerCase().lastIndexOf("</html>");
  if (endHtmlIdx >= 0) {
    text = text.slice(0, endHtmlIdx + "</html>".length);
  }
  text = text.replace(
    /import\s*\{[^}]*AudioContext[^}]*\}\s*from\s*['"][^'"]*three\/addons\/[^'"]*['"]\s*;?/gi,
    "const _NativeAudioCtx = window.AudioContext || window.webkitAudioContext;"
  );
  text = text.replace(
    /<script(?![^>]*\btype\s*=)([^>]*)>([\s\S]*?)<\/script>/gi,
    (full, attrs, body) => /\bimport\s+(?:[\w*{}\s,]+\s+from\s+)?['"][^'"]+['"]/.test(body) ? `<script type="module"${attrs}>${body}</script>` : full
  );
  text = text.replace(
    /new\s+THREE\.PMREMGenerator\s*\(\s*new\s+RoomEnvironment\s*\([^)]*\)\s*\)/g,
    "new THREE.PMREMGenerator(renderer)"
  );
  text = text.replace(
    /new\s+THREE\.CanvasTexture\s*\(\s*([^,)]+)\s*,\s*THREE\.SRGBColorSpace\s*\)/g,
    "((t)=>{t.colorSpace=THREE.SRGBColorSpace;return t;})(new THREE.CanvasTexture($1))"
  );
  text = text.replace(
    /document\.(getElementById|querySelector)\s*\(\s*(['"][^'"]+['"])\s*\)\s*\.appendChild\s*\(\s*([a-zA-Z_$][\w$]*\.domElement)\s*\)/g,
    (_m, method, selector, domEl) => `((function(el){ if(el && el.tagName !== 'CANVAS'){ el.appendChild(${domEl}); } else { document.body.appendChild(${domEl}); } })(document.${method}(${selector})))`
  );
  if (!/\.setSize\s*\(/i.test(text)) {
    text = text.replace(
      /(\b([a-zA-Z_$][\w$]*)\.domElement\b)/,
      (m, _full, varName) => `(${varName}.setSize(window.innerWidth, window.innerHeight), ${m})`
    );
  }
  text = text.replace(
    /document\.(getElementById|querySelector)\s*\(([^)]+)\)\s*\.addEventListener\s*\(/g,
    "document.$1($2)?.addEventListener("
  );
  text = text.replace(
    /\baudioContext\.(suspend|resume)\s*\(/g,
    "audioContext?.$1("
  );
  if (/new\s+THREE\.WebGLRenderer\s*\(\s*\{(?![^}]*\bcanvas\s*:)/i.test(text)) {
    text = text.replace(/<canvas\b[^>]*>\s*<\/canvas>/gi, "");
  }
  if (!text.includes("/* nx-layer-fix */") && /<\/head>/i.test(text)) {
    text = text.replace(
      /<\/head>/i,
      `<style>/* nx-layer-fix */ canvas{position:fixed;inset:0;z-index:0;display:block;} #hud,#ui,#overlay,#game-over,.hud,.thumbstick,.action-button,#thumbstick,#action-button,#mute-button,#restart-button{z-index:20;}</style></head>`
    );
  }
  if (/three|<canvas/i.test(text)) {
    text = text.replace(/(?:-webkit-)?backdrop-filter\s*:[^;}{]+;?/gi, "");
  }
  return text.trim();
}
function extractServerGameMeta(html, fallbackTitle) {
  const titleMatch = html.match(/<title>([^<]{1,90})<\/title>/i);
  const summaryComment = html.match(/<!--\s*SUMMARY:\s*([\s\S]{1,280}?)\s*-->/i);
  const rawTitle = titleMatch?.[1]?.replace(/\s+/g, " ").trim();
  return {
    title: rawTitle && rawTitle.length > 1 ? rawTitle : fallbackTitle,
    summary: summaryComment?.[1]?.replace(/\s+/g, " ").trim() || "Generated complete self-contained Three.js 3D game with PBR lighting, procedural textures, Web Audio SFX, AABB physics, and mobile + desktop controls."
  };
}
var VALID_SUB_ARCHETYPES = /* @__PURE__ */ new Set([
  "open_world_gta",
  "supercar",
  "open_world_drive",
  "fps_shooter",
  "space_shooter",
  "tank_war",
  "zombie_survival",
  "horror_survival",
  "knight_duel",
  "soccer",
  "basketball",
  "cricket",
  "flight_sim",
  "parkour",
  "maze_puzzle",
  "voxel_sandbox",
  "sandbox_world"
]);
var VALID_BIOMES = /* @__PURE__ */ new Set([
  "city",
  "coastal",
  "forest",
  "desert",
  "space",
  "stadium",
  "colosseum",
  "cyber_grid",
  "snow_peak"
]);
var VALID_THEME_MODES = /* @__PURE__ */ new Set([
  "daylight",
  "sunset",
  "neon_night",
  "cyber",
  "studio_light",
  "studio_dark",
  "emerald"
]);
var VALID_WEATHERS = /* @__PURE__ */ new Set(["clear", "rain", "snow", "mist"]);
var VALID_CAMERAS = /* @__PURE__ */ new Set([
  "Third-Person",
  "Chase Cam",
  "First-Person",
  "Isometric 3D"
]);
var SUB_TO_CATEGORY = {
  open_world_gta: "sandbox",
  supercar: "racing",
  open_world_drive: "racing",
  fps_shooter: "shooter",
  space_shooter: "shooter",
  tank_war: "shooter",
  zombie_survival: "survival",
  horror_survival: "survival",
  knight_duel: "fighting",
  soccer: "sports",
  basketball: "sports",
  cricket: "sports",
  flight_sim: "simulator",
  parkour: "platformer",
  maze_puzzle: "puzzle",
  voxel_sandbox: "sandbox",
  sandbox_world: "sandbox"
};
app.post("/api/game-director", async (req, res) => {
  const {
    prompt = "",
    cameraView = "Auto",
    difficulty = "Balanced",
    previousState = null,
    modelId = "muranyi-3.2",
    provider = "muranyi"
  } = req.body;
  const cleanPrompt = (prompt || "").trim();
  if (!cleanPrompt) {
    res.status(400).json({ error: "Prompt is required." });
    return;
  }
  const normalizedDiff = difficulty === "Relaxed" || difficulty === "Hardcore" ? difficulty : "Balanced";
  const baseParsed = parseUniversalPrompt(cleanPrompt, "threejs", "game", normalizedDiff);
  const profile = resolveModelExecutionProfile(provider, modelId);
  try {
    if (!isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY")) {
      res.json({
        title: baseParsed.title,
        category: baseParsed.category,
        subArchetype: baseParsed.subArchetype,
        worldBiome: baseParsed.worldBiome,
        themeMode: baseParsed.themeMode,
        weather: baseParsed.weather,
        cameraView: cameraView !== "Auto" ? cameraView : baseParsed.cameraView,
        primaryColor: baseParsed.primaryColor,
        accentColor: baseParsed.accentColor,
        playerSpeed: baseParsed.playerSpeed,
        enemyCount: baseParsed.enemyCount
      });
      return;
    }
    const ai = getGeminiClient();
    const systemPrompt = `You are the Lead 3D Game & World Director for an ultra-realistic, 100% procedural Three.js PBR engine.
${profile.systemDirective}
Interpret the user's prompt in ANY language (English, Hindi, Hinglish, Spanish, French, Arabic, Japanese, etc.) and output ONLY a compact JSON blueprint choosing the ideal AAA 3D world configuration.

ALLOWED ENUMS:
- subArchetype: "open_world_gta" | "supercar" | "open_world_drive" | "fps_shooter" | "space_shooter" | "tank_war" | "zombie_survival" | "horror_survival" | "knight_duel" | "soccer" | "basketball" | "cricket" | "flight_sim" | "parkour" | "maze_puzzle" | "voxel_sandbox" | "sandbox_world"
- worldBiome: "city" | "coastal" | "forest" | "desert" | "space" | "stadium" | "colosseum" | "cyber_grid" | "snow_peak"
- themeMode: "daylight" | "sunset" | "neon_night" | "cyber" | "emerald"
- weather: "clear" | "rain" | "snow" | "mist"
- cameraView: "Third-Person" | "Chase Cam" | "First-Person" | "Isometric 3D"

RULES:
- Pick rich atmospheric hex colors ("primaryColor", "accentColor") that match the exact vibe requested (e.g. Vice City sunset pink/cyan, Mumbai monsoon slate/amber, Dark horror crimson/teal, Cricket emerald/gold).
- Write "title" (2-5 punchy words) and "summary" (1-2 clear sentences describing the custom world, procedural vehicles/props, characters & mission).
- If previousState is provided and this is a visual/gameplay tweak, preserve the core subArchetype unless user asks for a brand-new genre.`;
    const userContent = previousState ? `Previous 3D World State: ${JSON.stringify({
      title: previousState.title,
      subArchetype: previousState.subArchetype,
      worldBiome: previousState.worldBiome,
      themeMode: previousState.themeMode,
      weather: previousState.weather
    })}
User Request (${cameraView}, ${normalizedDiff}): ${cleanPrompt}` : `New 3D Request (${cameraView}, ${normalizedDiff}): ${cleanPrompt}`;
    const candidates = profile.geminiCandidates;
    let rawJsonText = "";
    for (const model of candidates) {
      try {
        const resp = await ai.models.generateContent({
          model,
          contents: userContent,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: "application/json",
            abortSignal: AbortSignal.timeout(14e3),
            maxOutputTokens: 1024,
            ...model === TEXT_MODEL ? { thinkingConfig: { thinkingLevel: profile.thinkingLevel === ThinkingLevel.HIGH ? ThinkingLevel.MEDIUM : profile.thinkingLevel } } : {}
          }
        });
        if (resp.text && resp.text.trim().length > 10) {
          rawJsonText = resp.text.trim();
          break;
        }
      } catch (err) {
        const { status } = extractErrorInfo(err);
        if (status === 401 || status === 403) throw err;
      }
    }
    let parsedJson = {};
    if (rawJsonText) {
      const cleaned = rawJsonText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
      parsedJson = JSON.parse(cleaned);
    }
    const subArchetype = typeof parsedJson.subArchetype === "string" && VALID_SUB_ARCHETYPES.has(parsedJson.subArchetype) ? parsedJson.subArchetype : baseParsed.subArchetype;
    const worldBiome = typeof parsedJson.worldBiome === "string" && VALID_BIOMES.has(parsedJson.worldBiome) ? parsedJson.worldBiome : baseParsed.worldBiome;
    const themeMode = typeof parsedJson.themeMode === "string" && VALID_THEME_MODES.has(parsedJson.themeMode) ? parsedJson.themeMode : baseParsed.themeMode;
    const weather = typeof parsedJson.weather === "string" && VALID_WEATHERS.has(parsedJson.weather) ? parsedJson.weather : baseParsed.weather;
    const chosenCamera = cameraView !== "Auto" && VALID_CAMERAS.has(cameraView) ? cameraView : typeof parsedJson.cameraView === "string" && VALID_CAMERAS.has(parsedJson.cameraView) ? parsedJson.cameraView : baseParsed.cameraView;
    const hexRx = /^#[0-9a-fA-F]{6}$/;
    const primaryColor = typeof parsedJson.primaryColor === "string" && hexRx.test(parsedJson.primaryColor) ? parsedJson.primaryColor : baseParsed.primaryColor;
    const accentColor = typeof parsedJson.accentColor === "string" && hexRx.test(parsedJson.accentColor) ? parsedJson.accentColor : baseParsed.accentColor;
    res.json({
      title: typeof parsedJson.title === "string" && parsedJson.title.trim().length > 1 ? parsedJson.title.trim().slice(0, 60) : baseParsed.title,
      aiDirectedSummary: typeof parsedJson.summary === "string" && parsedJson.summary.trim().length > 6 ? parsedJson.summary.trim().slice(0, 260) : void 0,
      category: subArchetype && SUB_TO_CATEGORY[subArchetype] || baseParsed.category,
      subArchetype,
      worldBiome,
      themeMode,
      weather,
      cameraView: chosenCamera,
      primaryColor,
      accentColor,
      playerSpeed: typeof parsedJson.playerSpeed === "number" && Number.isFinite(parsedJson.playerSpeed) ? Math.min(38, Math.max(14, Math.round(parsedJson.playerSpeed))) : baseParsed.playerSpeed,
      enemyCount: typeof parsedJson.enemyCount === "number" && Number.isFinite(parsedJson.enemyCount) ? Math.min(14, Math.max(3, Math.round(parsedJson.enemyCount))) : baseParsed.enemyCount
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/game", async (req, res) => {
  const {
    prompt = "",
    cameraView: rawCameraView = "Auto",
    atmosphere = "Auto",
    difficulty = "Balanced",
    previousHtml = "",
    previousFiles = [],
    engine: rawEngine = "auto",
    creationKind: rawCreationKind = "auto",
    speedMode = "quality",
    modelId = "muranyi-3.2",
    provider = "muranyi",
    stream = false
  } = req.body;
  const cleanPrompt = (prompt || "").trim();
  if (!cleanPrompt) {
    res.status(400).json({ error: "Please describe the 3D game, 2D game, or website you want to build." });
    return;
  }
  const normalizedDiff = difficulty === "Relaxed" || difficulty === "Hardcore" ? difficulty : "Balanced";
  const parsedIntent = parseUniversalPrompt(
    cleanPrompt,
    rawEngine,
    rawCreationKind,
    normalizedDiff
  );
  const targetEngine = parsedIntent.engine;
  const targetMode = parsedIntent.kind;
  const cameraView = !rawCameraView || rawCameraView === "Auto" ? parsedIntent.cameraView || inferAutoGameCamera(cleanPrompt) : rawCameraView;
  let sseStarted = false;
  const sendSse = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}

`);
  };
  try {
    const profile = resolveModelExecutionProfile(provider, modelId);
    const hasGeminiConfigured = isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY");
    const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
    const nativeStudioCfg = getNativeEndpointConfig(profile);
    if (!hasGeminiConfigured && !openRouterKey && !nativeStudioCfg) {
      const localBuilt = synthesizeUniversalProject(
        {
          prompt: cleanPrompt,
          engine: rawEngine,
          creationKind: rawCreationKind,
          difficulty: normalizedDiff,
          cameraView: rawCameraView || "Auto",
          speedMode
        },
        null
      );
      if (stream) {
        sseStarted = true;
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        sendSse({
          done: true,
          engine: localBuilt.engine,
          creationKind: localBuilt.creationKind,
          title: localBuilt.title,
          summary: localBuilt.summary,
          setupGuide: localBuilt.setupGuide,
          projectState: localBuilt.projectState,
          html: localBuilt.html,
          files: localBuilt.files
        });
        res.end();
        return;
      }
      res.json({
        engine: localBuilt.engine,
        creationKind: localBuilt.creationKind,
        title: localBuilt.title,
        summary: localBuilt.summary,
        setupGuide: localBuilt.setupGuide,
        projectState: localBuilt.projectState,
        html: localBuilt.html,
        files: localBuilt.files
      });
      return;
    }
    const ai = hasGeminiConfigured ? getGeminiClient() : null;
    const isFastMode = speedMode === "fast" || profile.modelId === "muranyi-fast";
    const hasCustomAtmosphere = Boolean(atmosphere && atmosphere !== "Auto");
    const fallbackTitle = parsedIntent.title || cleanPrompt.replace(/\s+/g, " ").trim().slice(0, 46) || (targetMode === "webapp" ? "Interactive Web Studio" : targetMode === "game2d" ? "2D Arcade Game" : targetMode === "video3d" ? "3D Cinematic Scene" : "3D Arena Game");
    const modelCandidates = isFastMode ? ["gemini-3.1-flash-lite", TEXT_MODEL] : profile.geminiCandidates;
    const thinkingLevel = isFastMode ? ThinkingLevel.LOW : profile.thinkingLevel;
    const timeoutMs = isFastMode ? 28e3 : 38e3;
    const maxOutputTokens = 16384;
    if (targetEngine === "unity" || targetEngine === "roblox" || targetEngine === "blender") {
      const engineSpec = getEngineSpec(targetEngine);
      const isRefinement2 = Array.isArray(previousFiles) && previousFiles.length > 0;
      const engineInstructions = {
        unity: targetMode === "video3d" ? `Target Engine: UNITY ENGINE (C# \xB7 URP / HDRP Compatible).
Deliver complete production-ready multi-file Unity C# scripts separated STRICTLY by === FILE: Assets/Scripts/<Name>.cs === headers:
- Assets/Scripts/SceneEnvironmentBuilder.cs (builds sculpted procedural terrain, smooth Capsule/Sphere/Cylinder/Spline meshes \u2014 NO plain primitive box characters \u2014 assigns URP PBR Metallic/Smoothness Materials, Directional + Hemisphere/Fill lighting, Fog, and Post-Processing mood)
- Assets/Scripts/CameraRigAnimator.cs (smooth Catmull-Rom / damped multi-shot camera rail matching ${cameraView} with dolly/orbit/tracking keyframes and field-of-view transitions)
- Assets/Scripts/CinematicDirector.cs (timeline coroutine orchestrating character/vehicle animation keyframes, particle bursts, procedural AudioSource cues, Play/Pause/Restart HUD overlay, and ScreenCapture/Recorder trigger)
- README_UNITY.md (exact step-by-step Unity setup instructions: create Empty GameObject "NexoraDirector", attach the 3 scripts, press Play)` : `Target Engine: UNITY ENGINE (C# \xB7 URP Compatible).
Deliver complete playable multi-file Unity C# scripts separated STRICTLY by === FILE: Assets/Scripts/<Name>.cs === headers:
- Assets/Scripts/ProceduralWorldBuilder.cs (builds procedural PBR ground/track textures, sculpted vehicles/characters using multi-part meshes, auto-matched Skybox/Fog/Directional+Fill lighting, obstacles, collectibles, and roadside props)
- Assets/Scripts/PlayerController.cs (frame-rate independent Time.deltaTime movement, physics/CharacterController, BoxCollider/AABB trigger collisions, Desktop WASD/Arrows + Space AND OnGUI/Touch virtual controls)
- Assets/Scripts/GameManager.cs (score, combo, speed/health HUD, procedural AudioClip sound effects, camera follow rig matching ${cameraView}, Win/Game Over & Restart loop)
- README_UNITY.md (exact Unity setup steps to drag scripts onto an empty GameObject and hit Play immediately)`,
        roblox: targetMode === "video3d" ? `Target Engine: ROBLOX STUDIO (Strict Luau --!strict).
Deliver complete multi-script Roblox Studio Luau files separated STRICTLY by === FILE: <Folder>/<ScriptName>.luau === headers:
- ServerScriptService/CutsceneWorldBuilder.server.luau (auto-generates rich 3D terrain/models with PBR MaterialVariants/SmoothPlastic/Neon/Metal, auto-matched Lighting Atmosphere/Sky/Bloom/ClockTime, animated NPC/Vehicle rigs on RunService.Heartbeat, and sound cues)
- StarterPlayer/StarterPlayerScripts/CinematicCameraDirector.client.luau (sets Camera.CameraType = Enum.CameraType.Scriptable, smooth TweenService & CFrame cubic bezier camera rails matching ${cameraView}, ScreenGui cinematic letterbox/subtitles, and Play/Replay UI controls)
- README_ROBLOX.md (exact Roblox Studio Explorer placement instructions for ServerScriptService and StarterPlayerScripts)` : `Target Engine: ROBLOX STUDIO (Strict Luau --!strict).
Deliver complete playable multi-script Roblox Studio Luau project separated STRICTLY by === FILE: <Folder>/<ScriptName>.luau === headers:
- ReplicatedStorage/GameConfig.luau (shared tuning for Difficulty=${difficulty}, colors, lighting preset, and constants)
- ServerScriptService/GameWorldAndLoop.server.luau (procedural 3D arena/track/island build with sculpted multi-part Models \u2014 NO plain blocky builds \u2014 auto-matched Lighting/Atmosphere, spawning obstacles/collectibles, AABB/.Touched collision handling, RemoteEvent sync, leaderstats scoring)
- StarterPlayer/StarterPlayerScripts/ClientController.client.luau (smooth CameraType Scriptable/Follow matching ${cameraView}, UserInputService WASD + Space + mobile Touch/ContextActionService virtual buttons, procedural Sound playback, responsive HUD & Restart)
- README_ROBLOX.md (exact step-by-step Roblox Studio setup & Play test instructions)`,
        blender: targetMode === "video3d" ? `Target Engine: BLENDER 3D (Python bpy \xB7 Blender 4.0+ Compatible).
Deliver complete executable Blender Python scripts separated STRICTLY by === FILE: scripts/<name>.py === headers:
- scripts/render_3d_video.py (complete standalone script ready to run in Blender Scripting workspace or via 'blender -b -P scripts/render_3d_video.py': clears scene cleanly, builds ultra-realistic sculpted geometry with bmesh/SubdivisionSurface/Bevel/Smooth Shading \u2014 NO raw un-beveled cubes \u2014 creates procedural Principled BSDF shader node networks + procedural Nishita/ShaderNodeTexSky World lighting + Fog volume, animates characters/vehicles/elements with keyframes via fcurves/location/rotation across frames 1..240 at 30fps, configures tracked Bezier camera rail matching ${cameraView}, and sets EEVEE_NEXT/CYCLES + FFMPEG MP4 render output!)
- README_BLENDER.md (optional local Blender 4.x Scripting reference note)
- Ready to preview live inside NEXORA's Preview tab without any external copy-pasting or publishing.` : `Target Engine: BLENDER 3D (Python bpy Game Asset & World Builder + UPBGE/GLTF Pipeline).
Deliver complete executable Blender Python scripts separated STRICTLY by === FILE: scripts/<name>.py === headers:
- scripts/build_game_world.py (clears scene, procedurally sculpts hero model, modular track/arena environment, PBR Principled BSDF materials, COL_* AABB collision proxies, empty spawn markers, lighting rig, and automatic .glb GLTF export helper ready for Unity/Three.js/Godot)
- scripts/game_logic_controller.py (clean Python frame-delta gameplay/animation loop & physics rig controller for UPBGE / interactive Blender viewport playback)
- README_BLENDER.md (optional Blender 4.x reference notes)`
      };
      const multiSystemInstruction = `You are a Principal 3D Engine Architect specializing in ${engineSpec.label}.
STRICT OUTPUT CONTRACT:
1. Start immediately with these exact 3 HTML-style metadata comment tags at the top of output:
<!-- TITLE: Short Project Name -->
<!-- SUMMARY: 1 concise sentence describing the 3D gameplay, characters, lighting mood, or camera motion -->
<!-- SETUP: 1 concise sentence summarizing scene architecture -->
2. Then output each file strictly using this exact delimiter on its own line:
=== FILE: relative/path/to/file.ext ===
<complete file code with ZERO markdown code fences around it and ZERO "// TODO" placeholders>
3. ${engineInstructions[targetEngine]}
4. Make every mesh sculpted and detailed (bevels, subdivisions, multi-part assembly, procedural PBR materials, and auto-matched lighting).`;
      const multiUserPrompt = isRefinement2 ? `Update the existing ${engineSpec.label} project per USER REQUEST: "${cleanPrompt}" (Mode=${targetMode}, Camera=${cameraView}, Difficulty=${difficulty}).
Preserve complete working files separated strictly by === FILE: path === markers.

EXISTING PROJECT FILES:
${previousFiles.map((f) => `=== FILE: ${f.path} ===
${f.content}`).join("\n\n").slice(0, 4e4)}` : `Generate a complete, ultra-realistic ${engineSpec.label} ${targetMode === "video3d" ? "3D animation / video production" : "playable 3D game"} project:
CONCEPT: "${cleanPrompt}"
CAMERA: ${cameraView} | TUNING: ${difficulty} | LIGHTING: Auto-matched to world mood
Remember: Start with <!-- TITLE: ... -->, <!-- SUMMARY: ... -->, <!-- SETUP: ... --> and emit complete files using === FILE: path === markers.`;
      const isValidMultiOutput = (raw) => {
        const parsed = extractMultiFileProject(raw, targetEngine, targetMode, fallbackTitle);
        return parsed.files.length > 0 && parsed.files.some((f) => f.content.trim().length > 80);
      };
      if (stream) {
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders?.();
        sseStarted = true;
        let rawSuccess2 = "";
        let lastErr3 = null;
        if (ai) {
          for (const candidateModel of modelCandidates) {
            let rawBuffer = "";
            let sentAny = false;
            try {
              const genStream = await ai.models.generateContentStream({
                model: candidateModel,
                contents: multiUserPrompt,
                config: {
                  abortSignal: AbortSignal.timeout(timeoutMs),
                  maxOutputTokens,
                  systemInstruction: multiSystemInstruction,
                  ...candidateModel === TEXT_MODEL ? { thinkingConfig: { thinkingLevel } } : {}
                }
              });
              for await (const chunk of genStream) {
                const text = chunk.text;
                if (text) {
                  sentAny = true;
                  rawBuffer += text;
                  sendSse({ text });
                }
              }
              if (isValidMultiOutput(rawBuffer)) {
                rawSuccess2 = rawBuffer;
                break;
              }
              if (!sentAny) continue;
            } catch (err) {
              lastErr3 = err;
              const { status } = extractErrorInfo(err);
              if (status === 401 || status === 403) throw err;
            }
          }
        }
        if (!rawSuccess2 && openRouterKey) {
          let rawBuffer = "";
          try {
            await streamOpenAICompatibleChat({
              url: "https://openrouter.ai/api/v1/chat/completions",
              apiKey: openRouterKey,
              model: "meta-llama/llama-3.3-70b-instruct",
              systemInstruction: multiSystemInstruction,
              messages: [{ role: "user", content: multiUserPrompt }],
              extraHeaders: { "X-Title": "NEXORA AI" },
              onToken: (text) => {
                rawBuffer += text;
                sendSse({ text });
              }
            });
            if (isValidMultiOutput(rawBuffer)) {
              rawSuccess2 = rawBuffer;
              lastErr3 = null;
            }
          } catch (orErr) {
            lastErr3 = orErr;
          }
        }
        if (!rawSuccess2) {
          if (lastErr3) throw lastErr3;
          sendSse({
            error: `${engineSpec.shortLabel} generator returned incomplete scripts. Please try again.`,
            status: 502
          });
          res.end();
          return;
        }
        const parsedProject2 = extractMultiFileProject(rawSuccess2, targetEngine, targetMode, fallbackTitle);
        sendSse({
          done: true,
          engine: targetEngine,
          creationKind: targetMode,
          title: parsedProject2.title,
          summary: parsedProject2.summary,
          setupGuide: parsedProject2.setupGuide,
          projectState: parsedIntent,
          html: "",
          files: parsedProject2.files
        });
        res.end();
        return;
      }
      let rawSuccess = "";
      let lastErr2 = null;
      if (ai) {
        for (const candidateModel of modelCandidates) {
          try {
            const resp = await ai.models.generateContent({
              model: candidateModel,
              contents: multiUserPrompt,
              config: {
                abortSignal: AbortSignal.timeout(timeoutMs),
                maxOutputTokens,
                systemInstruction: multiSystemInstruction,
                ...candidateModel === TEXT_MODEL ? { thinkingConfig: { thinkingLevel } } : {}
              }
            });
            const text = resp.text || "";
            if (isValidMultiOutput(text)) {
              rawSuccess = text;
              break;
            }
          } catch (err) {
            lastErr2 = err;
            const { status } = extractErrorInfo(err);
            if (status === 401 || status === 403) throw err;
          }
        }
      }
      if (!rawSuccess) {
        if (lastErr2) throw lastErr2;
        res.status(502).json({
          error: `${engineSpec.shortLabel} generator could not produce valid scripts. Please refine your prompt.`
        });
        return;
      }
      const parsedProject = extractMultiFileProject(rawSuccess, targetEngine, targetMode, fallbackTitle);
      res.json({
        engine: targetEngine,
        creationKind: targetMode,
        title: parsedProject.title,
        summary: parsedProject.summary,
        setupGuide: parsedProject.setupGuide,
        projectState: parsedIntent,
        html: "",
        files: parsedProject.files
      });
      return;
    }
    const isRefinement = Boolean(previousHtml && previousHtml.trim().length > 200);
    const atmosphereInstruction = hasCustomAtmosphere ? `Match lighting and sky to ${atmosphere}.` : `Match background, palette, lighting, and atmosphere strictly to "${cleanPrompt}" (${parsedIntent.worldBiome} / ${parsedIntent.themeMode}).`;
    let systemInstruction = "";
    let userPrompt = "";
    const wants3dShowcaseWeb = targetEngine === "webapp" && !(parsedIntent.isFullStack || parsedIntent.subArchetype === "fullstack_app") && (parsedIntent.subArchetype === "portfolio_site" || /\b(3d|sketchfab|showcase|configurator|supercar|hypercar|automotive|luxury|watch|sneaker|shoe|headphone|furniture|architecture|vehicle|car|showroom)\b/i.test(
      cleanPrompt
    )) && !/\b(calculator|timer|stopwatch|bmi|emi|loan|todo|kanban|password|converter|clock|weather|typing|quiz|tic tac|memory match)\b/i.test(
      cleanPrompt
    );
    if (targetEngine === "webapp") {
      const isFullStackReq = Boolean(parsedIntent.isFullStack || parsedIntent.subArchetype === "fullstack_app");
      systemInstruction = isFullStackReq ? `You are a Principal Full-Stack Web Architect building complete, runnable Express + SQLite + HTML5/CSS/JS web applications.
STRICT OUTPUT CONTRACT:
1. Start with these exact 2 HTML metadata comments:
<!-- TITLE: Short Full-Stack App Name -->
<!-- SUMMARY: 1 concise sentence describing the full-stack Express API, SQLite schema, and client UI -->
2. Emit complete separated files STRICTLY using these exact headers (ZERO markdown code fences around file bodies and ZERO TODO placeholders):
=== FILE: index.html ===
(semantic HTML5 linking styles/main.css and <script src="src/app.js"></script>, featuring a domain-matched full-width or editorial top bar with Light/Dark theme toggle, mobile filter drawer toggle, KPI summary cards, interactive <canvas width="840" height="170"> analytics chart, create/edit drawer form, skeleton loading rows, and live record list + toast container)
=== FILE: styles/main.css ===
(distinct domain-specific palette & surface tokens tailored strictly to the business domain \u2014 e.g. warm cream/terracotta for hospitality, crisp bone/vermilion hairline grids for architecture/ops, matte obsidian/gold for finance/luxury, botanical sage for wellness \u2014 NEVER repeat generic centered dark-navy blue boilerplate; load Fraunces/Syne/Outfit + Plus Jakarta Sans + JetBrains Mono tabular-nums typography, zero horizontal overflow at 360px-430px and >=44px mobile touch targets)
=== FILE: src/app.js ===
(COMPLETE client JavaScript performing real fetch('/api/...') GET/POST/PUT/DELETE calls to Express endpoints, skeleton shimmer state, toast notifications on mutations, Light/Dark toggle, mobile filter drawer, Canvas chart, and safe localStorage wrapped in try/catch)
=== FILE: server/app.js ===
(COMPLETE Express v4 CommonJS server with cors(), express.json(), static serving, GET /api/health, GET /api/stats, GET/POST/PUT/PATCH/DELETE /api/<resource>, error middleware, listening on process.env.PORT || 3000)
=== FILE: server/db.js ===
(COMPLETE better-sqlite3 initializer enabling WAL mode and executing db/schema.sql if tables do not exist yet)
=== FILE: db/schema.sql ===
(CREATE TABLE IF NOT EXISTS <table_name> (...); followed by explicit flat INSERT INTO <table_name> (...) VALUES (...), (...); with 4-6 realistic seed rows!)
=== FILE: package.json ===
(valid JSON with "start": "node server/app.js" and dependencies "better-sqlite3", "cors", "express")
=== FILE: README.md ===
(concise local setup: npm install && npm start)
3. CRITICAL COMPATIBILITY: Keep client fetch('/api/...') paths simple and consistent with db/schema.sql table names. NEVER use inline onclick="..." or onchange="..." attributes in HTML or template strings \u2014 attach all handlers cleanly via addEventListener or event delegation in src/app.js, never use broken external image URLs or banned fonts (Inter/Geist/Space Grotesk/Roboto), and support both Array and { items } JSON shapes.` : `You are a Principal Frontend Design Engineer (Vercel / Linear / Stripe / Awwwards editorial craft).
Build a COMPLETE, STUNNING, 100% FUNCTIONAL interactive website or web application separated cleanly into organized folders and files.
STRICT OUTPUT CONTRACT:
1. Start with these exact 2 HTML metadata comments:
<!-- TITLE: Short App/Site Name -->
<!-- SUMMARY: 1 concise sentence describing what was built -->
2. Then emit separated files STRICTLY using these headers (ZERO markdown fences around file bodies):
=== FILE: index.html ===
(semantic HTML5 linking styles/main.css and <script src="src/app.js"></script> cleanly, with a crisp full-bleed sticky top navigation bar, collapsible mobile drawer <768px, and Light/Dark theme toggle \u2014 NEVER trap every website inside an identical centered box!)
=== FILE: styles/main.css ===
(BESPOKE domain-matched design architecture & palette \u2014 e.g. Editorial Culinary cream/terracotta with Fraunces serif, Matte Obsidian & Champagne Gold luxury showcase with Cormorant Garamond, Swiss Brutalist bone-paper hairline grid with Syne + JetBrains Mono, Botanical Organic sage/ivory, or Cyber Bento; NEVER repeat the same generic dark-navy blue card layout! Ensure CSS custom properties for Light & Dark themes, zero horizontal overflow on 360px-430px mobile, >=44px mobile touch targets)
=== FILE: src/app.js ===
(COMPLETE, rich working JavaScript logic powering every button, mobile drawer, theme toggle, category tabs, cart/drawer state, search filter, toast notifications, calculations, Canvas charts/art, Web Audio synth, and validated form submissions \u2014 NEVER leave HTML/CSS without real JavaScript!)
Optional helper modules under src/*.js if helpful, linked via <script> or type="module".
3. VISUAL & DESIGN DISCIPLINE (ZERO GENERIC PLACEHOLDERS):
    - NEVER use external image URLs (unsplash/picsum/placeholder), blank square placeholder SVGs, generic metric box boilerplate, or banned fonts (Inter/Geist/Space Grotesk/Roboto). Generate all hero artwork, icons, and product illustrations directly as crisp inline SVGs, CSS gradients, or Canvas artwork.${wants3dShowcaseWeb ? `
   - REQUIRED 3D SKETCHFAB SHOWCASE STAGE: Include an interactive Three.js 3D turntable hero viewer with <canvas id="nx-showcase-canvas" class="nx-inline-3d"> inside the hero panel, importmap for three@0.160.0 + OrbitControls + RoomEnvironment + GLTFLoader + DRACOLoader, procedural PBR fallback hero sculpture/vehicle, and window.addEventListener('message', ...) listening for NEXORA_INJECT_GLB_ASSETS / NEXORA_INJECT_GLB_SLOT (plus window.parent.postMessage({ type: 'NEXORA_REQUEST_GLB_ASSETS' }, '*')) so downloaded Sketchfab .GLB models render live.` : ""}
4. REAL INTERACTIVITY:
   - Guard all DOM queries and wrap localStorage/sessionStorage reads/writes in try/catch, and NEVER use inline onclick="..." attributes in template strings (attach listeners via addEventListener in src/app.js) so there are ZERO runtime console errors.`;
      const existingWebFiles = Array.isArray(previousFiles) && previousFiles.length > 0 ? previousFiles.map((f) => `=== FILE: ${f.path} ===
${f.content}`).join("\n\n") : previousHtml;
      userPrompt = isRefinement ? `Update this multi-file HTML5 ${isFullStackReq ? "full-stack Express + SQLite" : "website/web"} app per USER REQUEST: "${cleanPrompt}". Return ALL updated files separated strictly by === FILE: path === markers.

EXISTING PROJECT:
${existingWebFiles.slice(0, 42e3)}` : isFullStackReq ? `Build a complete, bespoke full-stack Express API + SQLite database web application for:
USER REQUEST: "${cleanPrompt}"
DETECTED DOMAIN: ${parsedIntent.title}
ATMOSPHERE: ${atmosphereInstruction}
Remember: Emit === FILE: index.html ===, === FILE: styles/main.css ===, === FILE: src/app.js ===, === FILE: server/app.js ===, === FILE: server/db.js ===, === FILE: db/schema.sql ===, === FILE: package.json ===, and === FILE: README.md ===.` : `Design and build a complete, bespoke, deeply interactive multi-file website / web application for:
USER REQUEST: "${cleanPrompt}"
DETECTED INTENT: ${parsedIntent.subArchetype} (${parsedIntent.title})
ATMOSPHERE: ${atmosphereInstruction}${wants3dShowcaseWeb ? '\nIMPORTANT: Embed <canvas id="nx-showcase-canvas" class="nx-inline-3d"> with Three.js GLTFLoader/DRACOLoader + NEXORA_INJECT_GLB_ASSETS support for live Sketchfab 3D model mounting.' : ""}
Remember: Emit === FILE: index.html ===, === FILE: styles/main.css ===, and complete interactive JavaScript in === FILE: src/app.js === (plus optional src/*.js modules). Never omit working JS logic.`;
    } else if (targetEngine === "canvas2d") {
      systemInstruction = `You are a Principal HTML5 2D Game Developer building lush, responsive 60 FPS multi-file Canvas 2D arcade games.
STRICT OUTPUT CONTRACT:
1. Start with:
<!-- TITLE: Short Game Name -->
<!-- SUMMARY: 1 concise sentence describing the 2D gameplay -->
2. Then emit separated files STRICTLY using these headers (ZERO markdown fences):
=== FILE: index.html ===
(links styles/arcade.css, includes <canvas id="game-canvas">, compact safe-area HUD with top-right icon-only SVG Sound/Pause/Restart buttons, Pause & GameOver overlays, bottom-left touch joystick + bottom-right non-overlapping Dash & Primary Action buttons, and <script src="src/game.js"></script>)
=== FILE: styles/arcade.css ===
(complete styling with env(safe-area-inset-*) padding and >=44px touch targets \u2014 NEVER use CSS backdrop-filter anywhere!)
=== FILE: src/game.js ===
(COMPLETE 60 FPS Canvas 2D engine, multi-layer parallax scenic backdrop, detailed multi-part sprites, particle bursts, hit-stop impact frames, floating score/damage popups, AABB/circle collisions, Web Audio SFX, keyboard + pause + touch joystick/dash/action buttons)
Optional src/levels.js or src/audio.js loaded before src/game.js.
3. WORLD & VISUAL ART DIRECTION (ZERO PLAIN SQUARES):
   - Render a multi-layer parallax scenic backdrop on the <canvas> matched specifically to "${cleanPrompt}" (sky gradient, stars/clouds/sun/nebula, distant skyline/mountains/trees, crisp ground/road).
   - Draw multi-part detailed sprites with gradients, shadows, highlights, articulated motion, particle bursts, hit-stop freeze frames, floating popups, and screen shake \u2014 NEVER plain single-color rectangles!`;
      const existing2dFiles = Array.isArray(previousFiles) && previousFiles.length > 0 ? previousFiles.map((f) => `=== FILE: ${f.path} ===
${f.content}`).join("\n\n") : previousHtml;
      userPrompt = isRefinement ? `Update this multi-file HTML5 Canvas 2D game per USER REQUEST: "${cleanPrompt}". Return ALL updated files separated strictly by === FILE: path === markers.

EXISTING PROJECT:
${existing2dFiles.slice(0, 42e3)}` : `Build a complete, high-craft 60 FPS multi-file HTML5 Canvas 2D game for:
CONCEPT: "${cleanPrompt}"
THEME: ${atmosphereInstruction}
Remember: Emit === FILE: index.html ===, === FILE: styles/arcade.css ===, and complete JS gameplay loop in === FILE: src/game.js ===.`;
    } else {
      systemInstruction = `You are a Principal Three.js Graphics & 3D ${targetMode === "video3d" ? "Cinema Director" : "Game Architect"} crafting bespoke, ultra-realistic, physically-based single-file HTML5 ${targetMode === "video3d" ? "3D animated movies" : "playable 3D games"}.
STRICT OUTPUT CONTRACT:
1. Output ONLY a single complete runnable HTML5 document starting with <!DOCTYPE html> and ending with </html>. Zero prose or markdown fences.
2. Include <title>Short Project Name</title> and <!-- SUMMARY: 1 concise sentence describing ${targetMode === "video3d" ? "3D animation scene/camera" : "gameplay, characters, and world"} --> inside <head>.
3. Load Three.js via this importmap in <head> (supports both procedural PBR geometry and Sketchfab GLTF/DRACO .GLB slot injection via postMessage):
<script type="importmap">
{
  "imports": {
    "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
    "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
  }
}
</script>
Place your script at the VERY END of <body> inside <script type="module"> ... </script> (CRITICAL: always type="module"!).
Import valid r170 modules:
  import * as THREE from 'three';
  import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
  import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
  import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
  import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
  import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
  import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
  import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
(NEVER import three/addons/audio/AudioContext.js; use window.AudioContext || window.webkitAudioContext.)
NEVER put a placeholder <canvas> tag in HTML and NEVER call getElementById(...).appendChild \u2014 ALWAYS mount the renderer canvas directly via:
  document.body.appendChild(renderer.domElement);

4. ULTRA-REALISTIC SCULPTED ART DIRECTION & DIVERSE PROCEDURAL WORLDS \u2014 ZERO BLOCKS, ZERO REPEATED MAPS:
   - COORDINATE AXIS CONTRACT: +Y up, -Z forward, +X right! Set mesh.position.set(x,y,z) BEFORE parent.add(mesh) \u2014 NEVER pass a Vector3 into .add().
   - SCULPTED MESHES (BANNED: plain BoxGeometry cars, plain box dragons/enemies, flat 2-row box city corridors):
     * Build every humanoid/NPC in a root THREE.Group at y=0 with hierarchical joints (pelvis, spine, chest, neck, head, shoulderL/R, elbowL/R, handL/R, thighL/R, kneeL/R, footL/R) using LatheGeometry/CapsuleGeometry/SphereGeometry \u2014 NEVER raw cubes.
     * For vehicles/ships/creatures/architecture: assemble 6-14 sculpted multi-part THREE.Group components using ExtrudeGeometry (beveled aero car silhouettes, tank sloped armor, flared boat hulls, dragon wings/head crests), LatheGeometry (tapered bodies, jet fuselages, ornate columns/domes), and CatmullRomCurve3 + TubeGeometry (winding highways, viaducts, horns, rails, branches)!
     * Distinct biome worlds per concept: winding S-curve highways with guardrails & overhead gantries for racing, circular columned amphitheaters for combat, meandering wave-shader streams & asymmetric forest groves, orbital stations/crystal spires for sci-fi, coastal sandbars + animated wave water (onBeforeCompile) for boats/islands \u2014 NEVER repeat the same corridor layout!
     * ALWAYS place a soft radial gradient contact shadow disc at y = 0.025 directly underneath every hero, vehicle, and enemy so nothing EVER floats in mid-air!
   - PHYSICALLY BASED MATERIALS, ATMOSPHERIC VFX & POST-PROCESSING:
     const pmrem = new THREE.PMREMGenerator(renderer);
     scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
     scene.environmentIntensity = 0.55;
     ALWAYS add HemisphereLight(skyHex, groundHex, 0.82) AND DirectionalLight(sunHex, 1.6) with castShadow = !isSoftwareGl!
     Generate seamless tileable 512x512 procedural CanvasTextures (albedo, normalMap, roughnessMap, emissive windows) with SRGBColorSpace & RepeatWrapping, MeshStandardMaterial({ map: groundTex, roughness: 0.88, metalness: 0.03, envMapIntensity: 0.14 }). Keep toneMappingExposure = 0.92.
     Include a THREE.Points soft-glow atmospheric particle field (motes/embers/fireflies/weather) and additive sunbeam/headlight volumetric cones where appropriate.
     Use EffectComposer + RenderPass + subtle UnrealBloomPass + OutputPass when !isSoftwareGl (fall back cleanly to renderer.render(scene, camera) on software WebGL).

5. VOLUMETRIC CLOUD SKY DOME, DISTANT MOUNTAINS & RENDERER:
   - AUTO-MATCHED SKY DOME & DISTANT HORIZON (FAR = 520): PerspectiveCamera(58, innerWidth / innerHeight, 0.2, 520), equirectangular 1024x512 procedural Sky Dome SphereGeometry(440, 32, 20) + distant mountain silhouette ring + scene.background + FogExp2 strictly matched to "${cleanPrompt}".
   - RENDERER: Check software WebGL safely (isSoftwareGl). Configure WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' }), outputColorSpace = THREE.SRGBColorSpace, toneMapping = THREE.ACESFilmicToneMapping, toneMappingExposure = 0.92, shadowMap.enabled = !isSoftwareGl, setPixelRatio(isSoftwareGl ? 1 : Math.min(devicePixelRatio, 2)), renderer.setSize(window.innerWidth, window.innerHeight), document.body.appendChild(renderer.domElement). Keep HUD/controls at z-index: 20.
   - NEVER use CSS backdrop-filter or backdrop-blur anywhere!

6. ${targetMode === "video3d" ? `CINEMATIC 3D ANIMATION & TIMELINE CONTROLS:
   - Auto-play immediately with continuous dynamic animated actors/vehicles, weather/particle effects, and smooth multi-angle camera choreography (${cameraView} + spline tracking/orbit cuts).
   - Provide a sleek dark bottom playback bar (z-index: 20) with Play/Pause, Restart, Camera Cut toggle, Time progress readout, and timeline scrubber (<input type="range">), plus lazy Web Audio ambient synth/SFX on user click.` : `GAMEPLAY-FIRST PLAYABILITY, NON-OVERLAPPING TOUCH HUD & GAME FEEL:
   - Make gameplay deeply faithful to "${cleanPrompt}" with smooth damped third-person camera + right-half screen touch-drag camera orbit, hit-stop impact frames, micro directional shake, particle bursts, floating damage/score popups, and THREE.Box3 AABB collisions.
   - RESPONSIVE SAFE-AREA HUD (ZERO OVERLAP, NO DUPLICATE BUTTONS, NO backdrop-filter):
     * Top-left: Compact Score/Stat/Health+Armor glass pill with env(safe-area-inset-*) padding.
     * Top-right: Icon-only inline SVG utility buttons (Day/Night, Sound, Pause, Restart) aligned neatly above any radar/minimap.
     * Bottom-left: Circular virtual thumbstick.
     * Bottom-right: Ergonomic arc of distinct buttons (single Jump, Dash, Attack/Fire, Aim/Car) + contextual prompt-toast positioned cleanly ABOVE the controls (bottom: calc(150px + env(safe-area-inset-bottom, 0px))) so it NEVER covers buttons!
   - Lazy AudioContext SFX inside first gesture + clamped delta-time loop (Math.min(clock.getDelta(), 0.05)) + resize & webglcontextlost handlers.`}`;
      userPrompt = isRefinement ? `Modify the existing ultra-realistic Three.js 3D HTML ${targetMode === "video3d" ? "animation" : "game"} below per USER REQUEST: "${cleanPrompt}" (Camera=${cameraView}, Difficulty=${difficulty}). ${atmosphereInstruction}
Ensure <script type="module">, GLTFLoader/DRACOLoader + procedural PBR fallbacks, document.body.appendChild(renderer.domElement), articulated hierarchical THREE.Group rigs (pelvis/shoulder/elbow/thigh/knee), grounded radial contact shadows, seamless fBm CanvasTexture ground, EffectComposer + UnrealBloomPass + OutputPass, right-half touch-drag camera orbit, hit-stop frames, icon-only top-right HUD SVG buttons, non-overlapping bottom-right action arc & prompt-toast, zero backdrop-filter, zero JS bugs, delta-time loop, and AudioContext SFX. Return the COMPLETE updated <!DOCTYPE html>...</html> document.

EXISTING HTML:
${previousHtml.slice(0, 42e3)}` : `Build a richly sculpted (~360-480 lines), ultra-realistic single-file Three.js ${targetMode === "video3d" ? "3D cinematic animated video" : "playable 3D game"} specifically crafted for:
CONCEPT: "${cleanPrompt}"
CAMERA: ${cameraView} | ${atmosphereInstruction} | TUNING: ${difficulty}

Mandatory checklist:
- <script type="module"> at end of <body>, renderer.setSize(innerWidth, innerHeight), document.body.appendChild(renderer.domElement)
- Support GLTFLoader + DRACOLoader Sketchfab GLB slot swap via window.addEventListener('message', ...) NEXORA_INJECT_GLB_ASSETS alongside procedural PBR geometry fallbacks
- Articulated hero/actors/vehicles in root THREE.Group at y=0 (pelvis/shoulder/elbow/thigh/knee joints, animated limbs/wheels, grounded soft contact shadow discs)
- Rich thematic environment matching "${cleanPrompt}" (trimmed stepped buildings, foliage, mountain horizon, roads/arenas, practical lights, collectibles, interactive mechanics)
- Seamless fBm CanvasTexture ground + RoomEnvironment PMREM + EffectComposer/UnrealBloomPass/OutputPass + ACESFilmicToneMapping (exposure 0.92)
- Volumetric cloud Sky Dome (r=440, camera far=520) + distant mountain ridge + scene.background + FogExp2
- Non-overlapping safe-area HUD (top-right icon-only SVG buttons above minimap, no duplicate JUMP buttons, clean prompt-toast above buttons, right-half touch-drag orbit, hit-stop, no backdrop-filter) + Math.min(clock.getDelta(), 0.05) loop + Web Audio SFX
Start immediately with <!DOCTYPE html>.`;
    }
    const stripEsModuleForCheck = (code) => code.replace(/^\s*import\s+(?:type\s+)?(?:[\w*\s{},$]+\s+from\s+)?['"][^'"]+['"];?\s*$/gm, "").replace(/^\s*export\s+(?:default\s+)?(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, "").replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, "");
    const parseAndValidateWebProject = (rawText) => {
      if (!rawText || rawText.trim().length < 120) return null;
      if (/^===\s*FILE:/m.test(rawText)) {
        const parsedMulti = extractMultiFileProject(
          rawText,
          targetEngine,
          targetMode,
          fallbackTitle
        );
        const sanitizedFiles = parsedMulti.files.map((f) => {
          if ((targetEngine === "threejs" || targetEngine === "canvas2d") && f.path.endsWith(".css")) {
            return {
              ...f,
              content: f.content.replace(/(?:-webkit-)?backdrop-filter\s*:[^;}{]+;?/gi, "")
            };
          }
          return f;
        });
        const jsFiles = sanitizedFiles.filter((f) => f.path.endsWith(".js"));
        const totalJsLen = jsFiles.reduce((acc, f) => acc + f.content.trim().length, 0);
        if (totalJsLen < 120) return null;
        for (const jf of jsFiles) {
          try {
            new Function(stripEsModuleForCheck(jf.content));
          } catch {
            return null;
          }
        }
        const assembled = assembleModularFilesToHtml(sanitizedFiles);
        const repairedHtml = extractServerGameHtml(assembled);
        if (!repairedHtml || repairedHtml.length < 400) return null;
        if (targetEngine === "threejs") {
          if (!/three/i.test(repairedHtml) || !/requestAnimationFrame\s*\(/i.test(repairedHtml)) return null;
          if (/ExtrudeGeometry\s*\(\s*new\s+THREE\.Shape\s*\(\s*\)/.test(repairedHtml)) return null;
        } else if (targetEngine === "canvas2d") {
          if (!/<canvas/i.test(repairedHtml) || !/getContext\s*\(\s*['"]2d['"]\s*\)/i.test(repairedHtml) || !/requestAnimationFrame\s*\(/i.test(repairedHtml)) {
            return null;
          }
        } else if (parsedIntent.isFullStack || parsedIntent.subArchetype === "fullstack_app") {
          const hasSql = sanitizedFiles.some((f) => f.path.toLowerCase().endsWith(".sql"));
          const hasServer = sanitizedFiles.some((f) => /^server\/|^backend\//i.test(f.path));
          if (!hasSql || !hasServer || !/<canvas/i.test(repairedHtml) || !/data-theme/i.test(repairedHtml)) {
            return null;
          }
        } else if (wants3dShowcaseWeb) {
          if (!repairedHtml.includes("nx-inline-3d") || !repairedHtml.includes("NEXORA_INJECT_GLB_ASSETS")) {
            return null;
          }
        }
        const modular2 = ensureModularProjectFiles(
          repairedHtml,
          sanitizedFiles,
          targetEngine,
          targetMode,
          parsedMulti.title
        );
        return {
          title: parsedMulti.title,
          summary: parsedMulti.summary,
          setupGuide: parsedMulti.setupGuide || void 0,
          html: modular2.html,
          files: modular2.files
        };
      }
      const candidateHtml = extractServerGameHtml(rawText);
      const low = candidateHtml.toLowerCase();
      if (!low.includes("<html") || !low.includes("</html>")) return null;
      if (targetEngine === "threejs") {
        if (!/three/i.test(candidateHtml) || !/requestAnimationFrame\s*\(/i.test(candidateHtml)) return null;
        if (/ExtrudeGeometry\s*\(\s*new\s+THREE\.Shape\s*\(\s*\)/.test(candidateHtml)) return null;
      } else if (targetEngine === "canvas2d") {
        if (!/<canvas/i.test(candidateHtml) || !/getContext\s*\(\s*['"]2d['"]\s*\)/i.test(candidateHtml) || !/requestAnimationFrame\s*\(/i.test(candidateHtml)) {
          return null;
        }
      } else {
        let totalInlineJs = 0;
        const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
        let m;
        while ((m = scriptRe.exec(candidateHtml)) !== null) {
          const attrs = m[1] || "";
          const code = (m[2] || "").trim();
          if (!code || /\bsrc\s*=/i.test(attrs) || /type\s*=\s*['"]importmap['"]/i.test(attrs)) continue;
          totalInlineJs += code.length;
          try {
            new Function(stripEsModuleForCheck(code));
          } catch {
            return null;
          }
        }
        if (candidateHtml.length < 600 || totalInlineJs < 120) return null;
        if (wants3dShowcaseWeb && (!candidateHtml.includes("nx-inline-3d") || !candidateHtml.includes("NEXORA_INJECT_GLB_ASSETS"))) {
          return null;
        }
      }
      const meta = extractServerGameMeta(candidateHtml, fallbackTitle);
      const modular = ensureModularProjectFiles(
        candidateHtml,
        void 0,
        targetEngine,
        targetMode,
        meta.title
      );
      return {
        title: meta.title,
        summary: meta.summary,
        html: modular.html,
        files: modular.files
      };
    };
    if (stream) {
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();
      sseStarted = true;
      if (profile.systemDirective) {
        systemInstruction = `${systemInstruction}

${profile.systemDirective}`;
      }
      let parsedWebOutput2 = null;
      let lastErr2 = null;
      if (nativeStudioCfg) {
        let rawBuffer = "";
        try {
          if (nativeStudioCfg.kind === "anthropic") {
            await streamAnthropicChat({
              apiKey: nativeStudioCfg.apiKey,
              model: nativeStudioCfg.model,
              systemInstruction,
              messages: [{ role: "user", content: userPrompt }],
              onToken: (text) => {
                rawBuffer += text;
                sendSse({ text });
              }
            });
          } else {
            await streamOpenAICompatibleChat({
              url: nativeStudioCfg.url,
              apiKey: nativeStudioCfg.apiKey,
              model: nativeStudioCfg.model,
              systemInstruction,
              messages: [{ role: "user", content: userPrompt }],
              extraHeaders: nativeStudioCfg.extraHeaders,
              onToken: (text) => {
                rawBuffer += text;
                sendSse({ text });
              }
            });
          }
          const candidate = parseAndValidateWebProject(rawBuffer);
          if (candidate) parsedWebOutput2 = candidate;
        } catch (nativeErr) {
          lastErr2 = nativeErr;
        }
      }
      if (!parsedWebOutput2 && ai) {
        for (const candidateModel of modelCandidates) {
          let rawBuffer = "";
          let sentAny = false;
          try {
            const genStream = await ai.models.generateContentStream({
              model: candidateModel,
              contents: userPrompt,
              config: {
                abortSignal: AbortSignal.timeout(timeoutMs),
                maxOutputTokens,
                systemInstruction,
                ...candidateModel === TEXT_MODEL ? { thinkingConfig: { thinkingLevel } } : {}
              }
            });
            for await (const chunk of genStream) {
              const text = chunk.text;
              if (text) {
                sentAny = true;
                rawBuffer += text;
                sendSse({ text });
              }
            }
            const candidate = parseAndValidateWebProject(rawBuffer);
            if (candidate) {
              parsedWebOutput2 = candidate;
              break;
            }
            if (!sentAny) continue;
          } catch (err) {
            lastErr2 = err;
            const { status } = extractErrorInfo(err);
            if (status === 401 || status === 403) {
              throw err;
            }
          }
        }
      }
      if (!parsedWebOutput2 && openRouterKey) {
        let rawBuffer = "";
        try {
          await streamOpenAICompatibleChat({
            url: "https://openrouter.ai/api/v1/chat/completions",
            apiKey: openRouterKey,
            model: profile.openRouterModel || "meta-llama/llama-3.3-70b-instruct",
            systemInstruction,
            messages: [{ role: "user", content: userPrompt }],
            extraHeaders: { "X-Title": "NEXORA AI" },
            onToken: (text) => {
              rawBuffer += text;
              sendSse({ text });
            }
          });
          const candidate = parseAndValidateWebProject(rawBuffer);
          if (candidate) {
            parsedWebOutput2 = candidate;
            lastErr2 = null;
          }
        } catch (orErr) {
          lastErr2 = orErr;
        }
      }
      if (!parsedWebOutput2) {
        if (lastErr2) throw lastErr2;
        sendSse({
          error: "Studio returned incomplete multi-file output. Please try again.",
          status: 502
        });
        res.end();
        return;
      }
      sendSse({
        done: true,
        engine: targetEngine,
        creationKind: targetMode,
        title: parsedWebOutput2.title,
        summary: parsedWebOutput2.summary,
        setupGuide: parsedWebOutput2.setupGuide,
        projectState: parsedIntent,
        html: parsedWebOutput2.html,
        files: parsedWebOutput2.files
      });
      res.end();
      return;
    }
    let parsedWebOutput = null;
    let lastErr = null;
    if (ai) {
      for (const candidateModel of modelCandidates) {
        try {
          const resp = await ai.models.generateContent({
            model: candidateModel,
            contents: userPrompt,
            config: {
              abortSignal: AbortSignal.timeout(timeoutMs),
              maxOutputTokens,
              systemInstruction,
              ...candidateModel === TEXT_MODEL ? { thinkingConfig: { thinkingLevel } } : {}
            }
          });
          const candidate = parseAndValidateWebProject(resp.text || "");
          if (candidate) {
            parsedWebOutput = candidate;
            break;
          }
        } catch (err) {
          lastErr = err;
          const { status } = extractErrorInfo(err);
          if (status === 401 || status === 403) {
            throw err;
          }
        }
      }
    }
    if (!parsedWebOutput && openRouterKey) {
      let rawBuffer = "";
      try {
        await streamOpenAICompatibleChat({
          url: "https://openrouter.ai/api/v1/chat/completions",
          apiKey: openRouterKey,
          model: "meta-llama/llama-3.3-70b-instruct",
          systemInstruction,
          messages: [{ role: "user", content: userPrompt }],
          extraHeaders: { "X-Title": "NEXORA AI" },
          onToken: (text) => {
            rawBuffer += text;
          }
        });
        const candidate = parseAndValidateWebProject(rawBuffer);
        if (candidate) {
          parsedWebOutput = candidate;
          lastErr = null;
        }
      } catch (orErr) {
        lastErr = orErr;
      }
    }
    if (!parsedWebOutput) {
      if (lastErr) throw lastErr;
      res.status(502).json({
        error: "Studio could not produce valid complete output. Please refine your prompt and try again."
      });
      return;
    }
    res.json({
      engine: targetEngine,
      creationKind: targetMode,
      title: parsedWebOutput.title,
      summary: parsedWebOutput.summary,
      setupGuide: parsedWebOutput.setupGuide,
      projectState: parsedIntent,
      html: parsedWebOutput.html,
      files: parsedWebOutput.files
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    if (sseStarted) {
      sendSse({ error: info.message, status: info.status });
      res.end();
      return;
    }
    res.status(info.status).json({ error: info.message });
  }
});
var githubOauthStates = /* @__PURE__ */ new Map();
var githubSessions = /* @__PURE__ */ new Map();
var GH_COOKIE_NAME = "nexora_gh_sid";
var GH_SESSION_TTL_MS = 24 * 60 * 60 * 1e3;
function getAppBaseUrl(req) {
  const configured = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (configured && configured !== "MY_APP_URL" && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.get("host") || "localhost:3000").split(",")[0].trim();
  return `${proto}://${host}`;
}
function parseRequestCookies(req) {
  const raw = req.headers.cookie || "";
  const out = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}
function resolveGithubSession(req) {
  const now = Date.now();
  for (const [key, rec] of githubSessions.entries()) {
    if (now - rec.createdAt > GH_SESSION_TTL_MS) githubSessions.delete(key);
  }
  const cookies = parseRequestCookies(req);
  const bearerHeader = String(req.headers.authorization || "").trim();
  const bearerToken = bearerHeader.toLowerCase().startsWith("bearer ") ? bearerHeader.slice(7).trim() : "";
  const sid = cookies[GH_COOKIE_NAME] || bearerToken;
  if (!sid) return null;
  const session = githubSessions.get(sid);
  if (!session) return null;
  return { sid, session };
}
function getGithubOAuthCredentials() {
  const clientId = (process.env.GITHUB_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || "").trim();
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret)
  };
}
app.get("/api/auth/github/status", (req, res) => {
  const { configured } = getGithubOAuthCredentials();
  const resolved = resolveGithubSession(req);
  res.json({
    oauthConfigured: configured,
    connected: Boolean(resolved),
    callbackUrl: `${getAppBaseUrl(req)}/auth/github/callback`,
    user: resolved ? {
      login: resolved.session.login,
      name: resolved.session.name,
      avatarUrl: resolved.session.avatarUrl
    } : null
  });
});
app.get("/api/auth/github/url", (req, res) => {
  const { clientId, configured } = getGithubOAuthCredentials();
  const baseUrl = getAppBaseUrl(req);
  const callbackUrl = `${baseUrl}/auth/github/callback`;
  if (!configured) {
    res.json({ configured: false, url: null, callbackUrl });
    return;
  }
  const now = Date.now();
  for (const [k, exp] of githubOauthStates.entries()) {
    if (exp < now) githubOauthStates.delete(k);
  }
  const state = crypto2.randomBytes(24).toString("hex");
  githubOauthStates.set(state, now + 10 * 60 * 1e3);
  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl,
    scope: "public_repo read:user",
    state
  });
  res.json({
    configured: true,
    url: `https://github.com/login/oauth/authorize?${authParams.toString()}`,
    callbackUrl
  });
});
app.get(["/auth/github/callback", "/auth/github/callback/"], async (req, res) => {
  const sendPopupPage = (payload, isError = false) => {
    const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c");
    res.status(isError ? 400 : 200).setHeader("Content-Type", "text/html; charset=utf-8").send(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>GitHub Auth</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#090d16;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px;">
  <div>
    <p style="font-size:15px;font-weight:600;">${isError ? "GitHub authorization failed" : "GitHub connected successfully"}</p>
    <p style="font-size:12px;color:#94a3b8;">You can close this window.</p>
  </div>
  <script>
    (function(){
      var data = ${safeJson};
      try {
        if (window.opener) {
          window.opener.postMessage(data, '*');
        }
      } catch (e) {}
      setTimeout(function(){ window.close(); }, 350);
    })();
  </script>
</body>
</html>`);
  };
  try {
    const code = String(req.query.code || "").trim();
    const state = String(req.query.state || "").trim();
    const errParam = String(req.query.error_description || req.query.error || "").trim();
    if (errParam) {
      sendPopupPage({ type: "GITHUB_OAUTH_ERROR", error: errParam }, true);
      return;
    }
    const exp = state ? githubOauthStates.get(state) : void 0;
    if (state) githubOauthStates.delete(state);
    if (!code || !exp || exp < Date.now()) {
      sendPopupPage({ type: "GITHUB_OAUTH_ERROR", error: "Invalid or expired OAuth state." }, true);
      return;
    }
    const { clientId, clientSecret, configured } = getGithubOAuthCredentials();
    if (!configured) {
      sendPopupPage({ type: "GITHUB_OAUTH_ERROR", error: "GitHub OAuth secrets are not configured on the server." }, true);
      return;
    }
    const callbackUrl = `${getAppBaseUrl(req)}/auth/github/callback`;
    const tokenResp = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: callbackUrl
      })
    });
    const tokenJson = await tokenResp.json().catch(() => ({}));
    if (!tokenResp.ok || !tokenJson.access_token) {
      sendPopupPage(
        {
          type: "GITHUB_OAUTH_ERROR",
          error: tokenJson.error_description || tokenJson.error || "Failed to exchange GitHub code."
        },
        true
      );
      return;
    }
    const userResp = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokenJson.access_token}`,
        "User-Agent": "NEXORA-AI-Studio"
      }
    });
    const ghUser = await userResp.json().catch(() => ({}));
    if (!userResp.ok || !ghUser.login) {
      sendPopupPage({ type: "GITHUB_OAUTH_ERROR", error: "Failed to load GitHub profile." }, true);
      return;
    }
    const sid = crypto2.randomBytes(32).toString("hex");
    githubSessions.set(sid, {
      accessToken: tokenJson.access_token,
      login: ghUser.login,
      name: ghUser.name || ghUser.login,
      avatarUrl: ghUser.avatar_url || "",
      createdAt: Date.now()
    });
    res.setHeader(
      "Set-Cookie",
      `${GH_COOKIE_NAME}=${encodeURIComponent(sid)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=86400`
    );
    sendPopupPage({
      type: "GITHUB_OAUTH_SUCCESS",
      login: ghUser.login,
      name: ghUser.name || ghUser.login,
      avatarUrl: ghUser.avatar_url || "",
      sessionToken: sid
    });
  } catch (err) {
    sendPopupPage(
      {
        type: "GITHUB_OAUTH_ERROR",
        error: err instanceof Error ? err.message : "GitHub OAuth error."
      },
      true
    );
  }
});
app.post("/api/auth/github/logout", (req, res) => {
  const resolved = resolveGithubSession(req);
  if (resolved) {
    githubSessions.delete(resolved.sid);
  }
  res.setHeader(
    "Set-Cookie",
    `${GH_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
  res.json({ ok: true });
});
async function ghApiFetch(token, path2, init) {
  const resp = await fetch(`https://api.github.com${path2}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "NEXORA-AI-Studio",
      "X-GitHub-Api-Version": "2022-11-28",
      ...init?.body ? { "Content-Type": "application/json" } : {},
      ...init?.headers || {}
    }
  });
  const text = await resp.text().catch(() => "");
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }
  return { status: resp.status, ok: resp.ok, data };
}
app.post("/api/github/publish", async (req, res) => {
  try {
    const {
      repoName = "",
      title = "NEXORA 3D Project",
      description = "Published with NEXORA AI Studio",
      engine = "threejs",
      creationKind = "game",
      html = "",
      files = [],
      setupGuide = "",
      githubToken = ""
    } = req.body;
    const resolvedSession = resolveGithubSession(req);
    const activeToken = (resolvedSession?.session.accessToken || githubToken || "").trim();
    if (!activeToken) {
      res.status(401).json({
        error: "GitHub authentication required. Connect with GitHub OAuth or enter a GitHub Personal Access Token (repo scope)."
      });
      return;
    }
    const safeRepo = sanitizeGithubRepoName(repoName || title);
    const targetEngine = engine === "unity" || engine === "roblox" || engine === "blender" || engine === "canvas2d" || engine === "webapp" ? engine : "threejs";
    const targetMode = creationKind === "video3d" || creationKind === "webapp" || creationKind === "game2d" ? creationKind : "game";
    const me = await ghApiFetch(activeToken, "/user");
    if (!me.ok || typeof me.data.login !== "string") {
      res.status(401).json({
        error: typeof me.data.message === "string" && me.data.message || "GitHub token is invalid or expired. Please reconnect GitHub."
      });
      return;
    }
    const owner = me.data.login;
    let defaultBranch = "main";
    const existingRepo = await ghApiFetch(activeToken, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}`);
    if (!existingRepo.ok) {
      if (existingRepo.status !== 404) {
        res.status(existingRepo.status).json({
          error: String(existingRepo.data.message || "Could not inspect GitHub repository.")
        });
        return;
      }
      const created = await ghApiFetch(activeToken, "/user/repos", {
        method: "POST",
        body: JSON.stringify({
          name: safeRepo,
          description: (description || title).slice(0, 220),
          private: false,
          auto_init: false
        })
      });
      if (!created.ok) {
        res.status(created.status).json({
          error: String(created.data.message || "Could not create GitHub repository.")
        });
        return;
      }
      if (typeof created.data.default_branch === "string" && created.data.default_branch) {
        defaultBranch = created.data.default_branch;
      }
    } else if (typeof existingRepo.data.default_branch === "string" && existingRepo.data.default_branch) {
      defaultBranch = existingRepo.data.default_branch;
    }
    const filesMap = /* @__PURE__ */ new Map();
    filesMap.set(".nojekyll", "");
    if (Array.isArray(files)) {
      for (const f of files) {
        if (!f || typeof f.path !== "string" || typeof f.content !== "string") continue;
        const cleanPath = sanitizeDeployFilePath(f.path);
        if (!cleanPath || !f.content.trim()) continue;
        filesMap.set(cleanPath, f.content);
      }
    }
    if (!filesMap.has("index.html") && (targetEngine === "threejs" || targetEngine === "canvas2d" || targetEngine === "webapp") && html && html.trim().length > 80) {
      filesMap.set("index.html", html);
    } else if (!filesMap.has("index.html")) {
      const showcaseHtml = buildShowcaseIndexHtml({
        title,
        summary: description,
        engine: targetEngine,
        creationKind: targetMode,
        files: Array.from(filesMap.entries()).filter(([p]) => p !== ".nojekyll").map(([p, content]) => ({
          path: p,
          language: "text",
          content
        })),
        setupGuide
      });
      filesMap.set("index.html", showcaseHtml);
    }
    const deployedFiles = [];
    for (const [filePath, content] of filesMap.entries()) {
      const encodedPath = filePath.split("/").map((seg) => encodeURIComponent(seg)).join("/");
      let existingSha;
      const checkFile = await ghApiFetch(
        activeToken,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/contents/${encodedPath}?ref=${encodeURIComponent(defaultBranch)}`
      );
      if (checkFile.ok && typeof checkFile.data.sha === "string") {
        existingSha = checkFile.data.sha;
      }
      const uploadRes = await ghApiFetch(
        activeToken,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/contents/${encodedPath}`,
        {
          method: "PUT",
          body: JSON.stringify({
            message: `Deploy ${filePath} from NEXORA AI Studio`,
            content: Buffer.from(content, "utf8").toString("base64"),
            branch: defaultBranch,
            ...existingSha ? { sha: existingSha } : {}
          })
        }
      );
      if (!uploadRes.ok) {
        res.status(uploadRes.status).json({
          error: `Failed pushing ${filePath}: ${String(uploadRes.data.message || "GitHub Contents API error")}`
        });
        return;
      }
      deployedFiles.push(filePath);
    }
    const pagesCheck = await ghApiFetch(
      activeToken,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/pages`
    );
    let pagesUrl = buildGithubPagesUrl(owner, safeRepo);
    if (pagesCheck.ok && typeof pagesCheck.data.html_url === "string" && pagesCheck.data.html_url) {
      pagesUrl = pagesCheck.data.html_url;
    } else if (pagesCheck.status === 404) {
      const pagesEnable = await ghApiFetch(
        activeToken,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/pages`,
        {
          method: "POST",
          body: JSON.stringify({
            source: {
              branch: defaultBranch,
              path: "/"
            }
          })
        }
      );
      if (pagesEnable.ok && typeof pagesEnable.data.html_url === "string" && pagesEnable.data.html_url) {
        pagesUrl = pagesEnable.data.html_url;
      }
    }
    res.json({
      ok: true,
      owner,
      repoName: safeRepo,
      repoUrl: `https://github.com/${owner}/${safeRepo}`,
      pagesUrl,
      deployedFiles
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
var blendSwapQuota = new BlendSwapDailyQuotaTracker(BLENDSWAP_DAILY_LIMIT);
var MAX_REMOTE_MODEL_BYTES = 28 * 1024 * 1024;
async function fetchAllowlistedModelBinary(initialUrl) {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 3; hop++) {
    if (!isAllowedAssetDownloadUrl(currentUrl)) {
      const err2 = new Error("Blocked remote model URL outside Sketchfab/BlendSwap CDN allowlist.");
      err2.status = 400;
      throw err2;
    }
    const resp = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(2e4),
      headers: {
        "User-Agent": "NEXORA-AI-Studio"
      }
    });
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get("location");
      if (!loc) {
        const err2 = new Error("Model download redirect had no destination.");
        err2.status = 502;
        throw err2;
      }
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }
    if (!resp.ok) {
      const err2 = new Error(`Model download failed with HTTP ${resp.status}.`);
      err2.status = resp.status >= 400 && resp.status < 600 ? resp.status : 502;
      throw err2;
    }
    const contentLength = Number(resp.headers.get("content-length") || 0);
    if (contentLength > MAX_REMOTE_MODEL_BYTES) {
      const err2 = new Error("3D model exceeds 28 MB browser import limit.");
      err2.status = 413;
      throw err2;
    }
    const reader = resp.body?.getReader();
    if (!reader) {
      const arr = await resp.arrayBuffer();
      if (arr.byteLength > MAX_REMOTE_MODEL_BYTES) {
        const err2 = new Error("3D model exceeds 28 MB browser import limit.");
        err2.status = 413;
        throw err2;
      }
      return {
        buffer: Buffer.from(arr),
        contentType: resp.headers.get("content-type") || "model/gltf-binary"
      };
    }
    const chunks = [];
    let totalBytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_REMOTE_MODEL_BYTES) {
          await reader.cancel().catch(() => {
          });
          const err2 = new Error("3D model exceeds 28 MB browser import limit.");
          err2.status = 413;
          throw err2;
        }
        chunks.push(Buffer.from(value));
      }
    }
    return {
      buffer: Buffer.concat(chunks),
      contentType: resp.headers.get("content-type") || "model/gltf-binary"
    };
  }
  const err = new Error("Too many redirects while fetching 3D asset.");
  err.status = 502;
  throw err;
}
app.use("/api/assets", (req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});
var AUTO_RESOLVE_CACHE_TTL_MS = 15 * 60 * 1e3;
var AUTO_RESOLVE_NEGATIVE_TTL_MS = 3 * 60 * 1e3;
var VERIFIED_GLB_URL_TTL_MS = 4 * 60 * 1e3;
var autoResolveQueryCache = /* @__PURE__ */ new Map();
var verifiedGlbUrlCache = /* @__PURE__ */ new Map();
var glbBinaryCache = /* @__PURE__ */ new Map();
function cacheGlbBinary(uid, buf) {
  if (buf.byteLength > 14 * 1024 * 1024) return;
  if (glbBinaryCache.size >= 18) {
    const oldest = glbBinaryCache.keys().next().value;
    if (oldest) glbBinaryCache.delete(oldest);
  }
  glbBinaryCache.set(uid, buf);
}
function isValidGlbBinary(buf) {
  return buf.byteLength >= 64 && buf.subarray(0, 4).toString("ascii") === "glTF";
}
function setAutoResolveCache(queryKey, item) {
  if (autoResolveQueryCache.size >= 200) {
    const oldestKey = autoResolveQueryCache.keys().next().value;
    if (oldestKey) autoResolveQueryCache.delete(oldestKey);
  }
  autoResolveQueryCache.set(queryKey, {
    expiresAt: Date.now() + (item ? AUTO_RESOLVE_CACHE_TTL_MS : AUTO_RESOLVE_NEGATIVE_TTL_MS),
    item
  });
}
async function resolveBestFreeSketchfabModel(query, token, slot) {
  const cacheKey = `${slot || "any"}::${query.toLowerCase()}`;
  const cached = autoResolveQueryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.item;
  }
  const searchUrl = new URL("https://api.sketchfab.com/v3/search");
  searchUrl.searchParams.set("type", "models");
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("downloadable", "true");
  searchUrl.searchParams.set("archives_flavours", "false");
  searchUrl.searchParams.set("count", "24");
  const resp = await fetch(searchUrl.toString(), {
    method: "GET",
    signal: AbortSignal.timeout(1e4),
    headers: {
      Authorization: `Token ${token}`,
      Accept: "application/json",
      "User-Agent": "NEXORA-AI-Studio"
    }
  });
  if (!resp.ok) {
    setAutoResolveCache(cacheKey, null);
    return null;
  }
  const data = await resp.json().catch(() => ({}));
  const freeItems = filterFreeSketchfabModels(Array.isArray(data.results) ? data.results : []);
  if (freeItems.length === 0) {
    setAutoResolveCache(cacheKey, null);
    return null;
  }
  const ranked = freeItems.map((item) => ({ item, score: scoreSketchfabCandidateForSlot(item, query, slot) })).filter((entry) => entry.score > -100).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const distA = Math.abs((a.item.vertexCount || 15e3) - 15e3);
    const distB = Math.abs((b.item.vertexCount || 15e3) - 15e3);
    return distA - distB;
  }).map((entry) => entry.item);
  for (const candidate of ranked.slice(0, 6)) {
    try {
      const dlResp = await fetch(
        `https://api.sketchfab.com/v3/models/${encodeURIComponent(candidate.id)}/download`,
        {
          method: "GET",
          signal: AbortSignal.timeout(9e3),
          headers: {
            Authorization: `Token ${token}`,
            Accept: "application/json",
            "User-Agent": "NEXORA-AI-Studio"
          }
        }
      );
      if (!dlResp.ok) continue;
      const dlJson = await dlResp.json().catch(() => ({}));
      const glbUrl = dlJson.glb?.url;
      const glbSize = Number(dlJson.glb?.size || 0);
      if (glbUrl && isAllowedAssetDownloadUrl(glbUrl) && (glbSize <= 0 || glbSize <= 14 * 1024 * 1024)) {
        verifiedGlbUrlCache.set(candidate.id, {
          url: glbUrl,
          expiresAt: Date.now() + VERIFIED_GLB_URL_TTL_MS
        });
        const resolvedItem = {
          ...candidate,
          downloadUrl: `/api/assets/sketchfab/${encodeURIComponent(candidate.id)}/download`
        };
        setAutoResolveCache(cacheKey, resolvedItem);
        return resolvedItem;
      }
    } catch {
    }
  }
  setAutoResolveCache(cacheKey, null);
  return null;
}
app.get("/api/assets/status", (_req, res) => {
  const sketchfabConfigured = Boolean((process.env.SKETCHFAB_API_TOKEN || "").trim());
  const blendswapConfigured = Boolean((process.env.BLENDSWAP_API_KEY || "").trim());
  res.json({
    sketchfabConfigured,
    blendswapConfigured,
    blendswapQuota: blendSwapQuota.getStatus()
  });
});
app.post("/api/assets/auto-resolve", async (req, res) => {
  try {
    const token = (process.env.SKETCHFAB_API_TOKEN || "").trim();
    if (!token) {
      res.json({ configured: false, freeOnly: true, resolved: {} });
      return;
    }
    const rawSlots = Array.isArray(req.body?.slots) ? req.body.slots.slice(0, 4) : [];
    const validSlotNames = /* @__PURE__ */ new Set(["hero", "enemy", "vehicle", "prop"]);
    const parsedSlots = rawSlots.map((entry) => {
      const slot = typeof entry?.slot === "string" && validSlotNames.has(entry.slot) ? entry.slot : null;
      const queries = Array.isArray(entry?.queries) ? entry.queries.map((q) => sanitizeSearchQuery(q)).filter(Boolean).slice(0, 3) : [];
      return slot && queries.length > 0 ? { slot, queries } : null;
    }).filter((s) => Boolean(s));
    const resolved = {};
    await Promise.all(
      parsedSlots.map(async ({ slot, queries }) => {
        for (const q of queries) {
          const item = await resolveBestFreeSketchfabModel(q, token, slot);
          if (item) {
            resolved[slot] = item;
            return;
          }
        }
      })
    );
    res.json({
      configured: true,
      freeOnly: true,
      resolved
    });
  } catch {
    res.json({ configured: true, freeOnly: true, resolved: {} });
  }
});
app.get("/api/assets/sketchfab", async (req, res) => {
  try {
    const token = (process.env.SKETCHFAB_API_TOKEN || "").trim();
    if (!token) {
      res.status(403).json({
        error: "SKETCHFAB_API_TOKEN is not configured. Add SKETCHFAB_API_TOKEN in Settings > Secrets."
      });
      return;
    }
    const q = sanitizeSearchQuery(req.query.q);
    if (!q) {
      res.status(400).json({ error: 'Search query "q" is required.' });
      return;
    }
    const searchUrl = new URL("https://api.sketchfab.com/v3/search");
    searchUrl.searchParams.set("type", "models");
    searchUrl.searchParams.set("q", q);
    searchUrl.searchParams.set("downloadable", "true");
    searchUrl.searchParams.set("archives_flavours", "false");
    searchUrl.searchParams.set("count", "18");
    const resp = await fetch(searchUrl.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(15e3),
      headers: {
        Authorization: `Token ${token}`,
        Accept: "application/json",
        "User-Agent": "NEXORA-AI-Studio"
      }
    });
    const rawText = await resp.text().catch(() => "");
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = {};
    }
    if (!resp.ok) {
      res.status(resp.status).json({
        error: data.detail || data.error || `Sketchfab search returned HTTP ${resp.status}.`
      });
      return;
    }
    const items = filterFreeSketchfabModels(Array.isArray(data.results) ? data.results : []);
    res.json({
      source: "sketchfab",
      freeOnly: true,
      items
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.get("/api/assets/sketchfab/:uid/download", async (req, res) => {
  try {
    const token = (process.env.SKETCHFAB_API_TOKEN || "").trim();
    if (!token) {
      res.status(403).json({
        error: "SKETCHFAB_API_TOKEN is not configured. Add SKETCHFAB_API_TOKEN in Settings > Secrets."
      });
      return;
    }
    const uid = req.params.uid;
    if (!isValidAssetUid(uid)) {
      res.status(400).json({ error: "Invalid Sketchfab model ID." });
      return;
    }
    const cachedBin = glbBinaryCache.get(uid);
    if (cachedBin && isValidGlbBinary(cachedBin)) {
      res.setHeader("Content-Type", "model/gltf-binary");
      res.setHeader("Cache-Control", "private, max-age=300");
      res.send(cachedBin);
      return;
    }
    let glbUrl = "";
    const cachedUrlEntry = verifiedGlbUrlCache.get(uid);
    if (cachedUrlEntry && cachedUrlEntry.expiresAt > Date.now() && isAllowedAssetDownloadUrl(cachedUrlEntry.url)) {
      glbUrl = cachedUrlEntry.url;
    } else {
      const metaResp = await fetch(
        `https://api.sketchfab.com/v3/models/${encodeURIComponent(uid)}`,
        {
          method: "GET",
          signal: AbortSignal.timeout(12e3),
          headers: {
            Authorization: `Token ${token}`,
            Accept: "application/json",
            "User-Agent": "NEXORA-AI-Studio"
          }
        }
      );
      if (!metaResp.ok) {
        res.status(metaResp.status).json({ error: "Could not verify Sketchfab model details." });
        return;
      }
      const meta = await metaResp.json().catch(() => ({}));
      if (meta.isDownloadable !== true || meta.isStore === true || meta.store === true || typeof meta.price === "number" && meta.price > 0) {
        res.status(403).json({
          error: "Only free downloadable Sketchfab models are permitted."
        });
        return;
      }
      const dlResp = await fetch(
        `https://api.sketchfab.com/v3/models/${encodeURIComponent(uid)}/download`,
        {
          method: "GET",
          signal: AbortSignal.timeout(15e3),
          headers: {
            Authorization: `Token ${token}`,
            Accept: "application/json",
            "User-Agent": "NEXORA-AI-Studio"
          }
        }
      );
      const dlJson = await dlResp.json().catch(() => ({}));
      if (!dlResp.ok) {
        res.status(dlResp.status).json({
          error: dlJson.detail || `Sketchfab download endpoint returned HTTP ${dlResp.status}.`
        });
        return;
      }
      glbUrl = dlJson.glb?.url || "";
      if (!glbUrl || !isAllowedAssetDownloadUrl(glbUrl)) {
        res.status(422).json({
          error: "This free model does not provide a direct .GLB stream. Open its Sketchfab page to download the archive manually."
        });
        return;
      }
    }
    const { buffer } = await fetchAllowlistedModelBinary(glbUrl);
    if (!isValidGlbBinary(buffer)) {
      verifiedGlbUrlCache.delete(uid);
      res.status(422).json({ error: "Downloaded file was not a valid GLB binary." });
      return;
    }
    cacheGlbBinary(uid, buffer);
    res.setHeader("Content-Type", "model/gltf-binary");
    res.setHeader("Cache-Control", "private, max-age=300");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(buffer);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/assets/blendswap", async (req, res) => {
  try {
    const apiKey = (process.env.BLENDSWAP_API_KEY || "").trim();
    if (!apiKey) {
      res.status(403).json({
        error: "BLENDSWAP_API_KEY is not configured. Add BLENDSWAP_API_KEY in Settings > Secrets.",
        quota: blendSwapQuota.getStatus()
      });
      return;
    }
    const body = req.body || {};
    const q = sanitizeSearchQuery(body.q);
    if (!q) {
      res.status(400).json({ error: 'Search query "q" is required.', quota: blendSwapQuota.getStatus() });
      return;
    }
    const quota = blendSwapQuota.consume();
    if (!quota.allowed) {
      res.status(429).json({
        error: `Daily BlendSwap free limit reached (${BLENDSWAP_DAILY_LIMIT}/${BLENDSWAP_DAILY_LIMIT} calls used today UTC). Use Sketchfab Free or try again tomorrow UTC.`,
        quota
      });
      return;
    }
    const requestedTool = typeof body.toolName === "string" && /^[a-zA-Z0-9_-]{2,64}$/.test(body.toolName) ? body.toolName : "search_models";
    const mcpResp = await fetch("https://blendswap.com/api/mcp", {
      method: "POST",
      signal: AbortSignal.timeout(15e3),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "User-Agent": "NEXORA-AI-Studio"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: `bs_${Date.now()}`,
        method: "tools/call",
        params: {
          name: requestedTool,
          arguments: {
            query: q,
            free_only: true,
            limit: 8
          }
        }
      })
    });
    const rawText = await mcpResp.text().catch(() => "");
    let parsedPayload = {};
    if (rawText.trim().startsWith("data:") || rawText.includes("\ndata:")) {
      const dataLines = rawText.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).filter((l) => l && l !== "[DONE]");
      const lastLine = dataLines[dataLines.length - 1];
      if (lastLine) {
        try {
          parsedPayload = JSON.parse(lastLine);
        } catch {
          parsedPayload = {};
        }
      }
    } else {
      try {
        parsedPayload = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsedPayload = {};
      }
    }
    if (!mcpResp.ok) {
      const errObj = parsedPayload && typeof parsedPayload === "object" ? parsedPayload : {};
      const errMsg = typeof errObj.error === "string" ? errObj.error : errObj.error?.message || errObj.message || `BlendSwap MCP returned HTTP ${mcpResp.status}.`;
      res.status(mcpResp.status).json({ error: errMsg, quota });
      return;
    }
    const rpcObj = parsedPayload && typeof parsedPayload === "object" ? parsedPayload : {};
    if (rpcObj.error?.message) {
      res.status(502).json({ error: rpcObj.error.message, quota });
      return;
    }
    const items = filterFreeBlendSwapAssets(rpcObj.result ?? parsedPayload);
    res.json({
      source: "blendswap",
      freeOnly: true,
      quota,
      items
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message, quota: blendSwapQuota.getStatus() });
  }
});
app.get("/api/assets/proxy-model", async (req, res) => {
  try {
    const rawUrl = typeof req.query.url === "string" ? req.query.url : "";
    if (!isAllowedAssetDownloadUrl(rawUrl)) {
      res.status(400).json({ error: "Only verified HTTPS Sketchfab/BlendSwap asset URLs are allowed." });
      return;
    }
    const { buffer } = await fetchAllowlistedModelBinary(rawUrl);
    res.setHeader("Content-Type", "model/gltf-binary");
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(buffer);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});
registerCreditAndAdminRoutes(app);
app.use("/api", (req, res) => {
  res.status(404).json({
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});
export {
  app
};
