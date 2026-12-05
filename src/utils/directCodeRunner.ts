import { inferEngineLanguageFromPath } from './nexoraLogic';
import type { GameTargetEngine, StudioScriptFile } from '../types/nexora';

export interface DirectCodeMatch {
  detected: boolean;
  kind: 'html' | 'javascript_threejs' | 'python_bpy' | 'lua_roblox' | 'csharp_unity' | 'none';
  html: string;
  files: StudioScriptFile[];
  title: string;
}

/**
 * Detects when the user pasted/typed literal source code (HTML, CSS/JS, Three.js,
 * Blender Python, Roblox Luau, or Unity C#) so ANY studio executes THAT exact code
 * directly rather than substituting a synthetic template.
 */
export function extractDirectTypedCode(
  rawInput: string,
  preferredEngine: GameTargetEngine = 'threejs'
): DirectCodeMatch {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return { detected: false, kind: 'none', html: '', files: [], title: '' };
  }

  // Unwrap single markdown fence if user pasted ```html ... ``` or ```js ... ```
  const fenceMatch = /^```(?:html|htm|js|javascript|python|py|lua|luau|cs|csharp)?\s*\n([\s\S]*?)\n?```$/i.exec(
    trimmed
  );
  const code = (fenceMatch ? fenceMatch[1] : trimmed).trim();

  // 1. Complete HTML5 document or HTML fragment with tags
  if (
    /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(code) ||
    (/<(?:script|canvas|style|body|div|svg|button|h[1-6])[\s>]/i.test(code) &&
      /<\/(?:script|html|body|div|svg|button|h[1-6])>/i.test(code))
  ) {
    const isFullDoc = /<!doctype\s+html|<html[\s>]/i.test(code);
    const fullHtml = isFullDoc
      ? code
      : `<!DOCTYPE html>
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
      kind: 'html',
      html: fullHtml,
      files: [{ path: 'index.html', language: 'html', content: fullHtml }],
      title: titleMatch?.[1]?.trim() || 'Custom Typed Build',
    };
  }

  // 2. Raw Three.js / WebGL / Canvas JavaScript snippet
  if (
    /(?:THREE\.Scene|THREE\.WebGLRenderer|new\s+THREE\.|document\.createElement\(['"]canvas['"]\)|getContext\(['"](?:2d|webgl2?)['"]\)|import\s+\*\s+as\s+THREE)/.test(
      code
    ) &&
    code.split('\n').length >= 3
  ) {
    const usesEsImport = /^\s*import\s+/m.test(code);
    const wrappedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Custom 3D Script</title>
  <style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#090d16;}</style>
  ${
    usesEsImport
      ? `<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.170.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.170.0/examples/jsm/"}}</script>`
      : `<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>`
  }
</head>
<body>
<script${usesEsImport ? ' type="module"' : ''}>
${code}
</script>
</body>
</html>`;
    return {
      detected: true,
      kind: 'javascript_threejs',
      html: wrappedHtml,
      files: [{ path: 'index.html', language: 'html', content: wrappedHtml }],
      title: 'Custom Typed 3D Script',
    };
  }

  // 3. Blender Python bpy script
  if (/(?:\bimport\s+bpy\b|\bbpy\.ops\.|\bbpy\.context\.)/.test(code)) {
    return {
      detected: true,
      kind: 'python_bpy',
      html: '',
      files: [{ path: 'scripts/custom_scene.py', language: 'python', content: code }],
      title: 'Custom Blender Python Script',
    };
  }

  // 4. Roblox Luau script
  if (/(?:game:GetService\(|Instance\.new\(|RunService\.(?:Heartbeat|RenderStepped))/.test(code)) {
    return {
      detected: true,
      kind: 'lua_roblox',
      html: '',
      files: [
        {
          path: 'StarterPlayer/StarterPlayerScripts/CustomScript.client.luau',
          language: 'lua',
          content: code,
        },
      ],
      title: 'Custom Roblox Luau Script',
    };
  }

  // 5. Unity C# script
  if (/(?:\busing\s+UnityEngine\b|\bMonoBehaviour\b)/.test(code)) {
    return {
      detected: true,
      kind: 'csharp_unity',
      html: '',
      files: [
        {
          path: 'Assets/Scripts/CustomController.cs',
          language: inferEngineLanguageFromPath('Assets/Scripts/CustomController.cs', preferredEngine),
          content: code,
        },
      ],
      title: 'Custom Unity C# Script',
    };
  }

  return { detected: false, kind: 'none', html: '', files: [], title: '' };
}
