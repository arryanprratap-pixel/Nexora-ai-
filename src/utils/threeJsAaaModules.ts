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
              if (paneTone > 0.87) {
                // Warm lit interior office/apartment glow
                gGrad.addColorStop(0, '#fef08a');
                gGrad.addColorStop(0.65, '#f59e0b');
                gGrad.addColorStop(1, '#78350f');
              } else if (paneTone > 0.76) {
                // Cool cyan/sky modern interior glow
                gGrad.addColorStop(0, '#bae6fd');
                gGrad.addColorStop(0.55, '#38bdf8');
                gGrad.addColorStop(1, '#0c4a6e');
              } else if (paneTone > 0.62) {
                // Sky reflection glass pane
                gGrad.addColorStop(0, '#64748b');
                gGrad.addColorStop(0.55, '#94a3b8');
                gGrad.addColorStop(1, '#cbd5e1');
              } else {
                gGrad.addColorStop(0, '#0f172a');
                gGrad.addColorStop(0.5, '#1e293b');
                gGrad.addColorStop(1, '#334155');
              }
              actx.fillStyle = gGrad;
              actx.fillRect(gx, gy, gw, gh);
              // Top window frame glint + vertical mullion
              actx.fillStyle = 'rgba(255,255,255,0.16)';
              actx.fillRect(gx + 1, gy + 1, gw - 2, 2);
              actx.fillStyle = 'rgba(15,23,42,0.55)';
              actx.fillRect(gx + Math.round(gw * 0.5) - 1, gy, 2, gh);
              hctx.fillStyle = '#4c4c4c';
              hctx.fillRect(gx, gy, gw, gh);
              rctx.fillStyle = paneTone > 0.76 ? '#141414' : '#242424';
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

  // Seeded multi-octave value noise (fBm) for unique hills, ridges, and valleys per prompt
  function terrainHash2(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7 + racePhase * 19.37) * 43758.5453123;
    return n - Math.floor(n);
  }
  function valueNoise2D(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = terrainHash2(ix, iz);
    const b = terrainHash2(ix + 1, iz);
    const c = terrainHash2(ix, iz + 1);
    const d = terrainHash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }
  function fbmTerrain(x, z) {
    return (
      (valueNoise2D(x * 0.025, z * 0.025) - 0.5) * 8.5 +
      (valueNoise2D(x * 0.06, z * 0.06) - 0.5) * 3.4 +
      (valueNoise2D(x * 0.13, z * 0.13) - 0.5) * 1.25
    );
  }

  // Smooth contoured terrain heightmap (keeps plazas/roads/track/stadium flat while surrounding worlds flow into unique hills)
  function groundHeightAt(x, z) {
    if (isParkour) return -7.2;
    if (isVoxel || isBoatTheme || CFG.worldBiome === 'stadium') return 0;
    const dist = Math.hypot(x, z);
    const wave = fbmTerrain(x, z);

    if (isGtaCity) {
      const innerFlat = smoothstep(76, 102, Math.max(Math.abs(x), Math.abs(z)));
      return innerFlat * (4.2 + Math.abs(wave) * 1.7);
    }
    if (CFG.category === 'racing') {
      const rx = roadCenterX(z);
      const roadMargin = smoothstep(14.5, 30, Math.abs(x - rx));
      return roadMargin * (2.2 + Math.abs(wave) * 1.5);
    }
    if (isMaze || isHorror) {
      const manorMargin = smoothstep(26, 46, Math.max(Math.abs(x), Math.abs(z)));
      return manorMargin * (1.8 + Math.abs(wave) * 1.25);
    }
    // Natural open survival / fantasy / desert / coastal / space worlds
    const centerClear = smoothstep(12, 34, dist);
    const outerRidge = smoothstep(64, 118, dist) * 12.5;
    return Math.max(0, centerClear * (1.8 + wave * 0.95) + outerRidge);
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
      const lobbyCanopy = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.9, 0.24, rad * 0.55), trimMat);
      lobbyCanopy.position.set(0, 3.1, rad * 1.15);
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.45, 0.65, rad * 0.35), trimMat);
      hvac.position.set(rad * 0.25, height + crownH + 0.32, -rad * 0.2);
      grp.add(crown, halo, spire, lobbyCanopy, hvac);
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
      const mechUnit = new THREE.Mesh(new THREE.BoxGeometry(width * 0.26, 0.72, depth * 0.22), trimMat);
      mechUnit.position.set(width * 0.08, podH + midH + topH + 0.36, -depth * 0.1);
      grp.add(neonRim, mechUnit);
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

export function buildArticulatedRigEngineJs(): string {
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

export function buildGlbLoaderModuleJs(): string {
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


