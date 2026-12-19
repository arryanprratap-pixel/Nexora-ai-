import {
  inferEngineLanguageFromPath,
  sanitizeDeployFilePath,
  sanitizeGithubRepoName,
} from './nexoraLogic';
import type {
  GameTargetEngine,
  StudioCreationMode,
  StudioScriptFile,
} from '../types/nexora';

export interface SplitProjectOptions {
  engine: GameTargetEngine;
  creationKind: StudioCreationMode;
  title: string;
  explicitFiles?: StudioScriptFile[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanScriptIndent(code: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length === 0) return '';
  const indents = lines
    .filter((l) => l.trim().length > 0)
    .map((l) => l.match(/^(\s*)/)?.[1].length ?? 0);
  const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((l) => (l.length >= minIndent ? l.slice(minIndent) : l)).join('\n');
}

function makePackageJson(title: string, engine: GameTargetEngine, creationKind: StudioCreationMode): StudioScriptFile {
  const slug = sanitizeGithubRepoName(title || 'nexora-project');
  const pkg: Record<string, unknown> = {
    name: slug,
    version: '1.0.0',
    private: true,
    description: `${title || 'Interactive Build'} (${engine} · ${creationKind})`,
    scripts: {
      start: 'npx serve .',
    },
  };
  if (engine === 'threejs') {
    pkg.dependencies = {
      three: '^0.160.0',
    };
  }
  return {
    path: 'package.json',
    language: 'json',
    content: JSON.stringify(pkg, null, 2),
  };
}

/**
 * Splits a runnable single-file HTML document (for Three.js 3D, Canvas 2D, or Web App)
 * into clean organized folders and files (`index.html`, `styles/*.css`, `src/*.js`, `package.json`).
 */
export function splitHtmlIntoModularFiles(
  html: string,
  options: SplitProjectOptions
): StudioScriptFile[] {
  const source = (html || '').trim();
  if (!source) return [];

  if (options.explicitFiles && options.explicitFiles.length > 1) {
    const hasPkg = options.explicitFiles.some((f) => f.path === 'package.json');
    return hasPkg
      ? options.explicitFiles
      : [...options.explicitFiles, makePackageJson(options.title, options.engine, options.creationKind)];
  }

  const cssPath = options.engine === 'canvas2d' ? 'styles/arcade.css' : 'styles/main.css';
  const cssBlocks: string[] = [];
  let workingHtml = source.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, inner: string) => {
    const cleaned = cleanScriptIndent(inner || '');
    if (cleaned) cssBlocks.push(cleaned);
    return cssBlocks.length === 1 ? `<link rel="stylesheet" href="${cssPath}" />` : '';
  });

  const files: StudioScriptFile[] = [];
  const extractedScripts: Array<{ path: string; isModule: boolean; content: string }> = [];
  let inlineCounter = 0;

  workingHtml = workingHtml.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (fullMatch, attrs: string, inner: string) => {
      const trimmedAttrs = (attrs || '').trim();
      if (/\bsrc\s*=/i.test(trimmedAttrs)) {
        return fullMatch;
      }
      if (/type\s*=\s*['"]importmap['"]/i.test(trimmedAttrs)) {
        return fullMatch;
      }
      if (/id\s*=\s*['"]nx-(storage-shim|boot-guard|api-bridge)['"]/i.test(trimmedAttrs)) {
        return '';
      }
      const trimmedBody = cleanScriptIndent(inner || '');
      if (!trimmedBody) return '';

      const isModule = /\btype\s*=\s*['"]module['"]/i.test(trimmedAttrs);
      // Skip tiny 3-line immediate Play Now bootstrapper from separate src/ files — keep inline or fold cleanly
      if (!isModule && trimmedBody.length < 180 && /start-btn/.test(trimmedBody)) {
        return fullMatch;
      }

      inlineCounter += 1;
      let targetPath = '';
      if (options.engine === 'threejs') {
        targetPath = isModule
          ? 'src/main.js'
          : inlineCounter === 1
            ? 'src/boot.js'
            : `src/script-${inlineCounter}.js`;
      } else if (options.engine === 'canvas2d') {
        targetPath = inlineCounter === 1 ? 'src/game.js' : `src/module-${inlineCounter}.js`;
      } else {
        targetPath = inlineCounter === 1 ? 'src/app.js' : `src/module-${inlineCounter}.js`;
      }

      // Avoid duplicate targetPath
      while (extractedScripts.some((s) => s.path === targetPath)) {
        inlineCounter += 1;
        targetPath = `src/module-${inlineCounter}.js`;
      }

      extractedScripts.push({ path: targetPath, isModule, content: trimmedBody });
      return isModule
        ? `<script type="module" src="${targetPath}"></script>`
        : `<script src="${targetPath}"></script>`;
    }
  );

  files.push({
    path: 'index.html',
    language: 'html',
    content: workingHtml.replace(/\n{3,}/g, '\n\n').trim(),
  });

  if (cssBlocks.length > 0) {
    files.push({
      path: cssPath,
      language: 'css',
      content: cssBlocks.join('\n\n'),
    });
  }

  for (const s of extractedScripts) {
    // Also extract `const CFG = {...};` into `src/config.js` when it's a clean JSON literal
    const cfgMatch = s.content.match(/^(?:const|let)\s+CFG\s*=\s*(\{[\s\S]*?\});/m);
    if (
      s.isModule &&
      cfgMatch &&
      cfgMatch[1].startsWith('{') &&
      !extractedScripts.some((o) => o.path === 'src/config.js')
    ) {
      try {
        JSON.parse(cfgMatch[1]);
        files.push({
          path: 'src/config.js',
          language: 'javascript',
          content: `export const CFG = ${cfgMatch[1]};`,
        });
        const updatedMain = s.content.replace(
          cfgMatch[0],
          `import { CFG } from './config.js';`
        );
        files.push({
          path: s.path,
          language: inferEngineLanguageFromPath(s.path, options.engine),
          content: updatedMain,
        });
        continue;
      } catch {
        // CFG wasn't pure JSON; keep intact inside main script
      }
    }

    files.push({
      path: s.path,
      language: inferEngineLanguageFromPath(s.path, options.engine),
      content: s.content,
    });
  }

  files.push(makePackageJson(options.title, options.engine, options.creationKind));
  return files;
}

function buildFullStackPreviewApiBridgeScript(fileMap: Map<string, string>): string {
  const sqlEntries = Array.from(fileMap.entries()).filter(([p]) => p.toLowerCase().endsWith('.sql'));
  const serverEntries = Array.from(fileMap.entries()).filter(([p]) =>
    /^server\/|^backend\/|^api\//i.test(p)
  );
  if (sqlEntries.length === 0 && serverEntries.length === 0) return '';

  const schemaSql = sqlEntries.map(([, c]) => c).join('\n\n');
  const serverCode = serverEntries.map(([, c]) => c).join('\n');
  const routeHints: string[] = [];
  const routeRx = /app\.(?:get|post|put|patch|delete)\s*\(\s*['"`]\/api\/([a-z0-9_-]+)/gi;
  let rm: RegExpExecArray | null;
  while ((rm = routeRx.exec(serverCode)) !== null) {
    if (rm[1] && rm[1] !== 'health' && rm[1] !== 'stats' && !routeHints.includes(rm[1])) {
      routeHints.push(rm[1]);
    }
  }

  const clientCode = Array.from(fileMap.entries())
    .filter(([p]) => /\.(html|js)$/i.test(p) && !/^server\/|^backend\//i.test(p))
    .map(([, c]) => c)
    .join('\n');
  const wrapListResponse =
    /\b(?:res|data|json|listJson|payload|body)\s*\.\s*(?:items|rows)\b/.test(clientCode) &&
    !/\b(?:res|data|json|listJson|payload|body)\s*\.\s*map\s*\(|Array\.isArray\s*\(/.test(clientCode);

  const safePayload = JSON.stringify({ schemaSql, routeHints, wrapListResponse }).replace(/<\/script/gi, '<\\/script');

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
      if (/^-?\d+(?:\.\d+)?$/.test(v)) return Number(v);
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

/**
 * Re-assembles modular project files (`index.html`, `styles/*.css`, `src/*.js`)
 * back into a complete single-file runnable HTML document for sandboxed iframe Preview and single-file .html export.
 */
export function assembleModularFilesToHtml(files: StudioScriptFile[]): string {
  if (!Array.isArray(files) || files.length === 0) return '';

  const fileMap = new Map<string, string>();
  for (const f of files) {
    if (!f || typeof f.path !== 'string' || typeof f.content !== 'string') continue;
    const norm = f.path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
    fileMap.set(norm, f.content);
  }

  const indexHtml =
    fileMap.get('index.html') ||
    fileMap.get('public/index.html') ||
    Array.from(fileMap.entries()).find(([p]) => p.endsWith('.html'))?.[1] ||
    '';
  if (!indexHtml) return '';

  const resolveAssetContent = (rawRef: string): { path: string; content: string } | null => {
    const clean = rawRef.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
    const candidates = [clean, `public/${clean}`, clean.replace(/^public\//, '')];
    for (const c of candidates) {
      const content = fileMap.get(c);
      if (content !== undefined) return { path: c, content };
    }
    return null;
  };

  let assembled = indexHtml;

  // 1. Inline local CSS <link rel="stylesheet" href="...">
  assembled = assembled.replace(
    /<link\b([^>]*\brel\s*=\s*['"]stylesheet['"][^>]*)>/gi,
    (fullTag, attrs: string) => {
      const hrefMatch = attrs.match(/\bhref\s*=\s*['"]([^'"]+)['"]/i);
      if (!hrefMatch) return fullTag;
      const rawHref = hrefMatch[1].replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
      if (/^https?:\/\//i.test(rawHref)) return fullTag;
      const resolved = resolveAssetContent(rawHref);
      if (!resolved) return fullTag;
      return `<style>\n${resolved.content}\n</style>`;
    }
  );

  // 2. Inline local <script src="..."></script> (classic & ES modules with local ./ imports)
  const resolveRelativeImport = (baseDir: string, spec: string): string => {
    const clean = spec.replace(/\\/g, '/');
    const parts = (baseDir ? baseDir.split('/') : []).filter(Boolean);
    for (const seg of clean.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') parts.pop();
      else parts.push(seg);
    }
    return parts.join('/');
  };

  const inlineModuleTree = (entryPath: string): string => {
    const visited = new Set<string>();
    const externalImports: string[] = [];
    const seenExternal = new Set<string>();
    const chunks: string[] = [];

    const visit = (filePath: string) => {
      const norm = filePath.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
      if (visited.has(norm)) return;
      visited.add(norm);
      const src = fileMap.get(norm);
      if (src === undefined) return;

      const lastSlash = norm.lastIndexOf('/');
      const dir = lastSlash >= 0 ? norm.slice(0, lastSlash) : '';

      // Extract external and relative ES imports cleanly (single-line or multi-line)
      const processed = src.replace(
        /^\s*import\s+(?:type\s+)?[\w*\s{},$]+\s+from\s+['"]([^'"]+)['"];?\s*$/gm,
        (fullLine, moduleId: string) => {
          if (moduleId.startsWith('./') || moduleId.startsWith('../')) {
            const depPath = resolveRelativeImport(dir, moduleId);
            visit(depPath);
            return '';
          }
          const normalizedExt = fullLine.trim();
          if (!seenExternal.has(normalizedExt)) {
            seenExternal.add(normalizedExt);
            externalImports.push(normalizedExt);
          }
          return '';
        }
      );

      // Strip export keywords only when bundling into a single script block
      const withoutExports = processed
        .replace(/^\s*export\s+(?:default\s+)?(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '')
        .replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '')
        .trim();

      if (withoutExports) {
        chunks.push(withoutExports);
      }
    };

    visit(entryPath);
    return [...externalImports, '', ...chunks].join('\n').trim();
  };

  assembled = assembled.replace(
    /<script\b([^>]*)\bsrc\s*=\s*['"]([^'"]+)['"]([^>]*)>\s*<\/script>/gi,
    (fullTag, preAttrs: string, rawSrc: string, postAttrs: string) => {
      const normSrc = rawSrc.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
      if (/^https?:\/\//i.test(normSrc)) return fullTag;
      const resolved = resolveAssetContent(normSrc);
      if (!resolved) return fullTag;
      const combinedAttrs = `${preAttrs} ${postAttrs}`;
      const isModule = /\btype\s*=\s*['"]module['"]/i.test(combinedAttrs);
      if (isModule) {
        const bundled = inlineModuleTree(resolved.path);
        return `<script type="module">\n${bundled}\n</script>`;
      }
      return `<script>\n${resolved.content}\n</script>`;
    }
  );

  // Guard: ensure any CSS or JS files that aren't referenced by index.html still stay clean
  for (const [path, content] of fileMap.entries()) {
    if (path.endsWith('.css') && !assembled.includes(content.slice(0, Math.min(40, content.length)))) {
      const styleTag = `<style>\n${content}\n</style>`;
      if (/<\/head>/i.test(assembled)) {
        assembled = assembled.replace(/<\/head>/i, `${styleTag}\n</head>`);
      }
    }
  }

  // Inject Preview-Only Express + SQLite API bridge if backend/database files exist
  const apiBridge = buildFullStackPreviewApiBridgeScript(fileMap);
  if (apiBridge && !assembled.includes('id="nx-api-bridge"')) {
    if (/<head[^>]*>/i.test(assembled)) {
      assembled = assembled.replace(/<head([^>]*)>/i, `<head$1>\n${apiBridge}`);
    } else if (/<body[^>]*>/i.test(assembled)) {
      assembled = assembled.replace(/<body([^>]*)>/i, `<body$1>\n${apiBridge}`);
    } else {
      assembled = `${apiBridge}\n${assembled}`;
    }
  }

  return assembled;
}

/**
 * Ensures any project's files array has clean folder structure (for threejs, canvas2d, webapp).
 */
export function ensureModularProjectFiles(
  html: string,
  files: StudioScriptFile[] | undefined,
  engine: GameTargetEngine,
  creationKind: StudioCreationMode,
  title: string
): { html: string; files: StudioScriptFile[] } {
  const validFiles = Array.isArray(files)
    ? files.filter((f) => f && typeof f.path === 'string' && typeof f.content === 'string')
    : [];

  if (engine === 'unity' || engine === 'unreal' || engine === 'roblox' || engine === 'blender') {
    return { html, files: validFiles };
  }

  // If valid multi-file output already exists (e.g. from AI === FILE: ... === or modular generator)
  const nonJsonCount = validFiles.filter((f) => f.path !== 'package.json').length;
  if (nonJsonCount >= 2) {
    const normalized = validFiles.map((f) => ({
      ...f,
      language: f.language || inferEngineLanguageFromPath(f.path, engine),
    }));
    const hasPkg = normalized.some((f) => f.path === 'package.json');
    const finalFiles = hasPkg
      ? normalized
      : [...normalized, makePackageJson(title, engine, creationKind)];
    const assembled = assembleModularFilesToHtml(finalFiles);
    return {
      html: assembled || html,
      files: finalFiles,
    };
  }

  // Single-file HTML: split cleanly into organized folders & files
  const sourceHtml = html || validFiles.find((f) => f.path.endsWith('.html'))?.content || '';
  const split = splitHtmlIntoModularFiles(sourceHtml, {
    engine,
    creationKind,
    title,
  });
  return {
    html: sourceHtml,
    files: split.length > 0 ? split : validFiles,
  };
}

/**
 * Groups files by folder for the Code Explorer tree UI.
 */
export interface FileTreeFolderGroup {
  folder: string;
  items: Array<{ file: StudioScriptFile; index: number; fileName: string }>;
}

export function groupFilesByFolder(files: StudioScriptFile[]): FileTreeFolderGroup[] {
  const groups = new Map<string, FileTreeFolderGroup['items']>();
  files.forEach((file, index) => {
    const clean = (file.path || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const slash = clean.lastIndexOf('/');
    const folder = slash >= 0 ? clean.slice(0, slash) : '/';
    const fileName = slash >= 0 ? clean.slice(slash + 1) : clean;
    if (!groups.has(folder)) groups.set(folder, []);
    groups.get(folder)!.push({ file, index, fileName });
  });

  // Order: root ('/'), 'public', 'styles', 'src', 'server', 'db', others alphabetically
  const orderWeight = (dir: string) => {
    if (dir === '/') return 0;
    if (dir === 'public') return 1;
    if (dir === 'styles') return 2;
    if (dir === 'src') return 3;
    if (dir === 'server') return 4;
    if (dir === 'db') return 5;
    return 6;
  };

  return Array.from(groups.entries())
    .sort(([a], [b]) => orderWeight(a) - orderWeight(b) || a.localeCompare(b))
    .map(([folder, items]) => ({ folder, items }));
}

/* ==================== PURE ZERO-DEPENDENCY STORE-MODE ZIP ARCHIVE BUILDER ==================== */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildProjectZipBlob(files: StudioScriptFile[]): Blob {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;
  let count = 0;

  for (const f of files) {
    if (!f || typeof f.path !== 'string' || typeof f.content !== 'string') continue;
    const safePath = sanitizeDeployFilePath(f.path);
    if (!safePath) continue;

    const nameBytes = encoder.encode(safePath);
    const dataBytes = encoder.encode(f.content);
    const crc = crc32Bytes(dataBytes);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store method
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localChunks.push(localHeader, dataBytes);
    centralChunks.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
    count += 1;
  }

  let centralSize = 0;
  for (const c of centralChunks) centralSize += c.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, count, true);
  ev.setUint16(10, count, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [...localChunks, ...centralChunks, endRecord].map(
    (u) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer
  );
  return new Blob(blobParts, { type: 'application/zip' });
}

export function cleanPathCheck(rawPath: string): string | null {
  return sanitizeDeployFilePath(rawPath) || null;
}

export function inferScriptPathForSnippet(index: number, engine: GameTargetEngine): string {
  if (engine === 'threejs') return index === 0 ? 'src/main.js' : `src/module-${index}.js`;
  if (engine === 'canvas2d') return index === 0 ? 'src/game.js' : `src/module-${index}.js`;
  return index === 0 ? 'src/app.js' : `src/module-${index}.js`;
}

export { escapeRegExp };
