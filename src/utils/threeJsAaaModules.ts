/**
 * Modular runtime script generators for Three.js 3D games.
 * Produces clean standalone ES modules (`src/pbrTextures.js`, `src/characterRig.js`, `src/audio.js`, `src/vfx.js`)
 * and supports inline assembly into single-file HTML for sandboxed iframe Preview.
 */

function dedentModuleBody(code: string, spaces = 4): string {
  const rx = new RegExp(`^ {1,${spaces}}`, 'gm');
  return code.replace(rx, '').trim();
}

export function buildPbrTextureLibraryJs(): string {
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

export function buildPbrTextureModuleJs(): string {
  const body = dedentModuleBody(buildPbrTextureLibraryJs(), 4)
    .split('\n')
    .map((line) => (line ? `  ${line}` : ''))
    .join('\n');
  return `import * as THREE from 'three';

export function createPbrTextureLibrary(renderer, isSoftwareGl) {
${body}
  return { maxAniso, heightCanvasToNormalCanvas, makePbrTextureSet };
}
`;
}

export function buildWorldEnvironmentModuleJs(): string {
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
      Math.sin(x * 0.038) * Math.cos(z * 0.036) * 2.4 +
      Math.sin(x * 0.082 + z * 0.065) * 1.15 +
      Math.cos(z * 0.022 - x * 0.019) * 3.1;

    if (isGtaCity) {
      const innerFlat = smoothstep(76, 102, Math.max(Math.abs(x), Math.abs(z)));
      return innerFlat * (4.0 + Math.abs(wave) * 1.9);
    }
    if (CFG.category === 'racing') {
      const roadMargin = smoothstep(14.5, 28, Math.abs(x));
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

  function buildSteppedTower({ bx, bz, width, height, depth, wallMat, podiumMat, trimMat, beaconColor, isSoftwareGl: soft }) {
    const grp = new THREE.Group();
    const baseY = groundHeightAt(bx, bz);
    grp.position.set(bx, baseY, bz);

    // 1. Concrete / Stone Ground Podium Lobby
    const podH = Math.min(4.2, height * 0.28);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(width + 0.9, podH, depth + 0.9), podiumMat);
    podium.position.y = podH * 0.5;
    podium.castShadow = !soft;
    podium.receiveShadow = !soft;
    grp.add(podium);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(width * 0.58, 0.24, 1.5), trimMat);
    canopy.position.set(0, podH * 0.72, depth * 0.5 + 0.85);
    grp.add(canopy);

    // 2. Main Recessed Curtain-Wall Shaft + Corner Structural Pilasters
    const shaftH = height - podH;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(width, shaftH, depth), wallMat);
    shaft.position.y = podH + shaftH * 0.5;
    shaft.castShadow = !soft;
    shaft.receiveShadow = !soft;
    grp.add(shaft);

    const pilasterGeo = new THREE.BoxGeometry(0.45, shaftH, 0.45);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const col = new THREE.Mesh(pilasterGeo, podiumMat);
      col.position.set(sx * (width * 0.5 - 0.1), podH + shaftH * 0.5, sz * (depth * 0.5 - 0.1));
      grp.add(col);
    });

    // 3. Upper Setback Penthouse + Parapet + Spire
    const pentW = width * 0.72, pentD = depth * 0.72, pentH = Math.max(2.2, height * 0.18);
    const pent = new THREE.Mesh(new THREE.BoxGeometry(pentW, pentH, pentD), wallMat);
    pent.position.y = height + pentH * 0.5;
    pent.castShadow = !soft;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(pentW + 0.35, 0.38, pentD + 0.35), trimMat);
    crown.position.y = height + pentH + 0.19;
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(pentW * 0.42, 0.85, pentD * 0.36), podiumMat);
    hvac.position.set(-pentW * 0.18, height + pentH + 0.8, pentD * 0.1);
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.12, 3.0, 8),
      new THREE.MeshStandardMaterial({ color: beaconColor || '#e2e8f0', emissive: beaconColor || '#000000', emissiveIntensity: 0.65, metalness: 0.7 })
    );
    spire.position.set(pentW * 0.2, height + pentH + 1.85, -pentD * 0.15);
    grp.add(pent, crown, hvac, spire);
    return { group: grp, topY: baseY + height + pentH + 0.4 };
  }

  function buildSculptedTree({ x, z, scale = 1, variant = 'pine', barkMat, leafMat, isSoftwareGl: soft }) {
    const grp = new THREE.Group();
    grp.position.set(x, groundHeightAt(x, z) - 0.08, z);
    grp.scale.setScalar(scale);

    if (variant === 'palm') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 4.4, 8), barkMat);
      trunk.position.y = 2.2;
      trunk.rotation.z = 0.08;
      trunk.castShadow = !soft;
      grp.add(trunk);
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.5, 5), leafMat);
        frond.scale.set(0.75, 1.0, 0.28);
        frond.position.set(Math.cos(ang) * 0.9, 4.35, Math.sin(ang) * 0.9);
        frond.rotation.z = -Math.cos(ang) * 1.15;
        frond.rotation.x = Math.sin(ang) * 1.15;
        frond.castShadow = !soft;
        grp.add(frond);
      }
      return grp;
    }

    // Organic deciduous / conifer multi-tier canopy
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.8, 8), barkMat);
    trunk.position.y = 1.4;
    trunk.castShadow = !soft;
    grp.add(trunk);

    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.4, 6), barkMat);
    b1.position.set(0.32, 2.45, 0.1);
    b1.rotation.z = -0.58;
    grp.add(b1);

    const clusters = variant === 'oak'
      ? [[0, 3.7, 0, 1.55], [-0.85, 3.2, 0.55, 1.1], [0.85, 3.35, -0.45, 1.15], [0.1, 4.5, 0.2, 1.05]]
      : [[0, 3.0, 0, 1.6], [0, 4.2, 0, 1.25], [0, 5.2, 0, 0.85]];
    clusters.forEach(([cx, cy, cz, rad]) => {
      const geo = variant === 'oak'
        ? new THREE.DodecahedronGeometry(rad, 1)
        : new THREE.ConeGeometry(rad, rad * 1.65, 9);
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
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 4.8, 8), postMat);
    pole.position.y = 2.4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.1), postMat);
    arm.position.set(0.5, 4.75, 0);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), bulbMat);
    lantern.position.set(0.95, 4.65, 0);
    grp.add(pole, arm, lantern);
    return grp;
  }

  function scatterInstancedNature({ grassCount, rockCount, maxR, minR = 8, isClearFn, grassMat, rockMat }) {
    if (isParkour || isVoxel || isBoatTheme || CFG.worldBiome === 'stadium') return;
    const dummy = new THREE.Object3D();
    let nSeed = 4242;
    const nRand = () => { nSeed = (nSeed * 1664525 + 1013904223) >>> 0; return nSeed / 4294967296; };

    if (grassCount > 0 && grassMat && CFG.worldBiome !== 'desert' && CFG.worldBiome !== 'space') {
      const bladeGeo = new THREE.ConeGeometry(0.18, 0.72, 4);
      bladeGeo.translate(0, 0.36, 0);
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
        dummy.rotation.set((nRand() - 0.5) * 0.2, nRand() * Math.PI * 2, (nRand() - 0.5) * 0.2);
        const s = 0.75 + nRand() * 0.95;
        dummy.scale.set(s, s * (0.85 + nRand() * 0.6), s);
        dummy.updateMatrix();
        grassInst.setMatrixAt(placed++, dummy.matrix);
      }
      grassInst.count = placed;
      grassInst.instanceMatrix.needsUpdate = true;
      scene.add(grassInst);
    }

    if (rockCount > 0 && rockMat) {
      const rockGeo = new THREE.DodecahedronGeometry(0.65, 1);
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
        const sx = 0.7 + nRand() * 1.4;
        const sy = 0.45 + nRand() * 0.85;
        const sz = 0.7 + nRand() * 1.4;
        dummy.position.set(rx, ry + sy * 0.22, rz);
        dummy.rotation.set(nRand() * 0.5, nRand() * Math.PI * 2, nRand() * 0.5);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        rockInst.setMatrixAt(placed++, dummy.matrix);
      }
      rockInst.count = placed;
      rockInst.instanceMatrix.needsUpdate = true;
      scene.add(rockInst);
    }
  }

  return {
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
  };
}
`;
}

export function buildArticulatedRigEngineJs(): string {
  return `
    // === HIERARCHICAL ARTICULATED HUMANOID SKELETON & PROCEDURAL BLENDED ANIMATION ENGINE ===
    function createAnimState() {
      return {
        wIdle: 1, wWalk: 0, wRun: 0, wAir: 0, wAim: 0, wDrive: 0,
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

      const chestMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.6, 0.44, 0.34) : new THREE.CylinderGeometry(0.28, 0.22, 0.44, 12),
        primaryMat
      );
      if (!opts.isVoxel) chestMesh.scale.set(1.16, 1.0, 0.76);
      chestMesh.position.y = 0.22;
      chestMesh.castShadow = !isSoftwareGl;
      chest.add(chestMesh);

      // Character style accessories attached to chest
      if (opts.style === 'gta_hero') {
        const lapel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13, 0.1, 0.42, 10),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.56 })
        );
        lapel.scale.set(1.0, 1.0, 0.72);
        lapel.position.set(0, 0.22, -0.05);
        chest.add(lapel);
      } else if (opts.style === 'knight') {
        const cape = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.92, 0.04), new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.78 }));
        cape.position.set(0, -0.04, 0.21);
        cape.rotation.x = 0.14;
        const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.24, 0.22, 12), accentMat);
        trim.scale.set(1.18, 1.0, 0.78);
        trim.position.set(0, 0.3, 0);
        chest.add(cape, trim);
      } else if (opts.style === 'hero_suit') {
        const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: '#0f172a' }));
        emblem.scale.set(1.05, 1.25, 0.28);
        emblem.position.set(0, 0.26, -0.21);
        chest.add(emblem);
      } else if (opts.style === 'survival') {
        const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.42, 10), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 }));
        pack.scale.set(1.0, 1.0, 0.68);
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
          const shades = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.065, 0.08), new THREE.MeshStandardMaterial({ color: '#09090b', metalness: 0.9, roughness: 0.1 }));
          shades.position.set(0, 0.02, -0.19);
          head.add(shades);
        } else {
          const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
          [-0.065, 0.065].forEach((ex) => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
            eye.position.set(ex, 0.02, -0.195);
            head.add(eye);
          });
        }
      } else if (opts.style === 'knight') {
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.36), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 }));
        crest.position.set(0, 0.25, 0);
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), accentMat);
        slit.position.set(0, 0.02, -0.19);
        head.add(crest, slit);
      } else if (opts.style === 'hero_suit') {
        [-0.08, 0.08].forEach((ex) => {
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
          eye.position.set(ex, 0.03, -0.19);
          eye.rotation.z = ex < 0 ? -0.22 : 0.22;
          head.add(eye);
        });
      } else if (opts.style === 'sports') {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), primaryMat);
        cap.position.set(0, 0.04, 0);
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.18), primaryMat);
        brim.position.set(0, 0.07, -0.21);
        head.add(cap, brim);
      } else if (opts.isZombie) {
        const eyes = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.055, 0.1),
          new THREE.MeshBasicMaterial({ color: opts.eyeColor || '#fde047' })
        );
        eyes.position.set(0, 0.03, -0.185);
        head.add(eyes);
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
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 1.12, 0.1),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: opts.accentColor || '#38bdf8', emissiveIntensity: 0.42, metalness: 0.9, roughness: 0.15 })
        );
        blade.position.set(0, -0.05, -0.56);
        blade.rotation.x = Math.PI / 2;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.09), new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.85, roughness: 0.22 }));
        guard.position.set(0, 0, -0.08);
        weaponPivot.add(blade, guard);
        armR.hand.add(weaponPivot);
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 12), primaryMat);
        shield.rotation.x = Math.PI / 2;
        shield.position.set(-0.1, 0.05, -0.14);
        armL.forearm.add(shield);
      } else if (opts.weapon === 'bat') {
        weaponPivot = new THREE.Group();
        const bat = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.08, 0.055), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.62 }));
        bat.position.set(0, -0.12, -0.45);
        bat.rotation.x = Math.PI / 2.6;
        weaponPivot.add(bat);
        armR.hand.add(weaponPivot);
      } else if (opts.weapon === 'rifle') {
        weaponPivot = new THREE.Group();
        const gunMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.84, roughness: 0.28 });
        const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.54), gunMat);
        receiver.position.set(0, 0.02, -0.24);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.34, 8), gunMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.04, -0.56);
        muzzleTip = new THREE.Object3D();
        muzzleTip.position.set(0, 0.04, -0.76);
        const muzzleFlash = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.13, 0),
          new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.92 })
        );
        muzzleFlash.scale.set(1.0, 1.0, 2.2);
        muzzleFlash.visible = false;
        muzzleTip.add(muzzleFlash);
        muzzleTip.userData.flashMesh = muzzleFlash;
        weaponPivot.add(receiver, barrel, muzzleTip);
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
          hips, spine, chest, neck, head,
          upperArmL: armL.upperArm, forearmL: armL.forearm, handL: armL.hand,
          upperArmR: armR.upperArm, forearmR: armR.forearm, handR: armR.hand,
          thighL: legL.thigh, calfL: legL.calf, footL: legL.foot,
          thighR: legR.thigh, calfR: legR.calf, footR: legR.foot,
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
      const isDead = Boolean(state.isDead);
      const blendRate = 1 - Math.exp(-12 * dt);

      // Smooth state weight transitions (never snapping)
      const tgtDrive = isDriving ? 1 : 0;
      const tgtAir = !grounded && !isDriving ? 1 : 0;
      const tgtRun = grounded && !isDriving && speedNorm > 0.58 ? 1 : 0;
      const tgtWalk = grounded && !isDriving && speedNorm > 0.08 && speedNorm <= 0.58 ? 1 : 0;
      const tgtIdle = grounded && !isDriving && speedNorm <= 0.08 ? 1 : 0;
      const tgtAim = isAiming && !isDriving ? 1 : 0;

      anim.wDrive = THREE.MathUtils.lerp(anim.wDrive, tgtDrive, blendRate);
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

      // Spine & Chest pitch (sprint lean + aim turn + hit flinch + breathing)
      const hitFlinch = anim.hitTimer > 0 ? Math.sin(anim.hitTimer * 28) * 0.35 : 0;
      const sprintLean = -(0.08 * anim.wWalk + 0.24 * anim.wRun) - crouchAmt * 0.55 + hitFlinch;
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

      // Legs: Locomotion + Air Jump/Fall + Landing Crouch + Seated Driving
      const thighSwingL = sL * amp;
      const thighSwingR = sR * amp;
      const kneeFlexL = Math.max(0, Math.sin(anim.walkPhase + 0.85)) * (0.55 * anim.wWalk + 1.05 * anim.wRun);
      const kneeFlexR = Math.max(0, Math.sin(anim.walkPhase + Math.PI + 0.85)) * (0.55 * anim.wWalk + 1.05 * anim.wRun);

      const airThighL = (state.vy || 0) > 0 ? 0.68 : 0.25;
      const airThighR = (state.vy || 0) > 0 ? -0.25 : 0.42;
      const airCalfL = (state.vy || 0) > 0 ? 0.95 : 0.55;
      const airCalfR = (state.vy || 0) > 0 ? 0.45 : 0.65;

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

      // Arms: Idle subtle drape, Opposing Walk/Run swing, Aiming + Recoil, Reload, Melee Combo, Seated Driving wheel grip
      const armSwingL = -sL * amp * 0.88;
      const armSwingR = -sR * amp * 0.88;
      const elbowLocomotionL = 0.25 + Math.max(0, armSwingL) * 0.55;
      const elbowLocomotionR = 0.25 + Math.max(0, armSwingR) * 0.55;

      const steerHandTilt = (state.steerInput || 0) * 0.28;
      let tgtArmLX = anim.wDrive * (1.05 + steerHandTilt) + (1 - anim.wDrive) * (armSwingL * locoWeight + anim.wAir * 0.72 + anim.wAim * 0.88);
      let tgtArmRX = anim.wDrive * (1.05 - steerHandTilt) + (1 - anim.wDrive) * (armSwingR * locoWeight + anim.wAir * 0.72 + anim.wAim * (1.42 + anim.recoil * 0.42));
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

export function buildCharacterRigModuleJs(): string {
  const body = dedentModuleBody(buildArticulatedRigEngineJs(), 4)
    .split('\n')
    .map((line) => (line ? `  ${line}` : ''))
    .join('\n');
  return `import * as THREE from 'three';

export function createCharacterRigEngine({ makePbrTextureSet, isSoftwareGl }) {
${body}
  return { createAnimState, buildArticulatedHumanoid, updateHumanoidRig };
}
`;
}

function buildAudioCoreJs(): string {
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

function buildVfxCoreJs(onSparksExpr = 'spawnSparks'): string {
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

export function buildVfxAndAudioEngineJs(): string {
  return `${buildAudioCoreJs()}\n${buildVfxCoreJs('spawnSparks')}`;
}

export function buildAudioModuleJs(): string {
  const body = dedentModuleBody(buildAudioCoreJs(), 4)
    .split('\n')
    .map((line) => (line ? `  ${line}` : ''))
    .join('\n');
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

export function buildVfxModuleJs(): string {
  const body = dedentModuleBody(buildVfxCoreJs('emitSparks'), 4)
    .split('\n')
    .map((line) => (line ? `  ${line}` : ''))
    .join('\n');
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

