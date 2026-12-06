/**
 * Modular runtime script generators embedded into self-contained Three.js single-file HTML games.
 * Keeps procedural 512x512 PBR textures, hierarchical humanoid skeletal animation,
 * vehicle/weapon VFX pools, and synthesized Web Audio SFX cleanly structured and testable.
 */

export function buildPbrTextureLibraryJs(): string {
  return `
    // === AAA PROCEDURAL 512x512 PBR TEXTURE SUITE (Albedo + Sobel Normal + Roughness + Bump) ===
    const maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    const pbrTexCache = new Map();

    function heightCanvasToNormalCanvas(hCanvas, strength = 2.4) {
      const w = hCanvas.width, h = hCanvas.height;
      const hCtx = hCanvas.getContext('2d');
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

      const actx = albedoCv.getContext('2d');
      const hctx = heightCv.getContext('2d');
      const rctx = roughCv.getContext('2d');

      actx.fillStyle = baseHex;
      actx.fillRect(0, 0, sz, sz);
      hctx.fillStyle = '#808080';
      hctx.fillRect(0, 0, sz, sz);
      rctx.fillStyle = isWet ? '#484848' : '#b8b8b8';
      rctx.fillRect(0, 0, sz, sz);

      let seed = 1337;
      for (let i = 0; i < kind.length; i++) seed = (seed * 31 + kind.charCodeAt(i)) & 0xfffffff;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      if (kind === 'asphalt') {
        const grainCount = isSoftwareGl ? 1400 : 3800;
        for (let i = 0; i < grainCount; i++) {
          const x = rand() * sz, y = rand() * sz, w = 1 + rand() * 3.5;
          const v = rand();
          actx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
          actx.fillRect(x, y, w, w);
          const hv = Math.round(105 + v * 50);
          hctx.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')';
          hctx.fillRect(x, y, w, w);
        }
        if (isWet) {
          for (let p = 0; p < 12; p++) {
            const px = rand() * sz, py = rand() * sz, pr = (0.06 + rand() * 0.14) * sz;
            const pg = rctx.createRadialGradient(px, py, 2, px, py, pr);
            pg.addColorStop(0, '#141414');
            pg.addColorStop(0.7, '#282828');
            pg.addColorStop(1, 'rgba(72,72,72,0)');
            rctx.fillStyle = pg;
            rctx.beginPath(); rctx.arc(px, py, pr, 0, Math.PI * 2); rctx.fill();
            hctx.fillStyle = '#707070';
            hctx.beginPath(); hctx.arc(px, py, pr * 0.75, 0, Math.PI * 2); hctx.fill();
          }
        }
      } else if (kind === 'concrete_facade' || kind === 'brick') {
        const stepY = Math.round(sz / 12);
        const stepX = Math.round(sz / 8);
        rctx.fillStyle = '#c8c8c8';
        rctx.fillRect(0, 0, sz, sz);
        for (let r = 0; r < 12; r++) {
          const y = r * stepY;
          for (let c = 0; c < 8; c++) {
            const x = c * stepX + (kind === 'brick' && r % 2 ? stepX * 0.5 : 0);
            if (kind === 'concrete_facade') {
              const pad = Math.round(stepX * 0.16);
              const lit = rand() > 0.34;
              actx.fillStyle = lit ? (rand() > 0.3 ? '#bae6fd' : '#fde68a') : '#1e293b';
              actx.fillRect(x + pad, y + pad * 0.8, stepX - pad * 2, stepY - pad * 1.6);
              hctx.fillStyle = '#525252';
              hctx.fillRect(x + pad, y + pad * 0.8, stepX - pad * 2, stepY - pad * 1.6);
              rctx.fillStyle = '#242424';
              rctx.fillRect(x + pad, y + pad * 0.8, stepX - pad * 2, stepY - pad * 1.6);
            } else {
              actx.fillStyle = rand() > 0.5 ? baseHex : accentHex;
              actx.fillRect((x + 2) % sz, y + 2, stepX - 4, stepY - 4);
              hctx.fillStyle = '#a8a8a8';
              hctx.fillRect((x + 2) % sz, y + 2, stepX - 4, stepY - 4);
            }
          }
          hctx.fillStyle = '#484848';
          hctx.fillRect(0, y, sz, 2);
        }
      } else if (kind === 'fabric') {
        const step = Math.max(4, Math.round(sz / 64));
        for (let y = 0; y < sz; y += step) {
          for (let x = 0; x < sz; x += step) {
            const diag = ((x + y) / step) % 2 === 0;
            actx.fillStyle = diag ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
            actx.fillRect(x, y, step, step);
            hctx.fillStyle = diag ? '#989898' : '#686868';
            hctx.fillRect(x, y, step, step);
          }
        }
        rctx.fillStyle = '#dcdcdc';
        rctx.fillRect(0, 0, sz, sz);
      } else if (kind === 'skin') {
        for (let i = 0; i < 900; i++) {
          const x = rand() * sz, y = rand() * sz, r = 1 + rand() * 3;
          actx.fillStyle = rand() > 0.5 ? 'rgba(255,225,200,0.05)' : 'rgba(140,80,50,0.04)';
          actx.fillRect(x, y, r, r);
          hctx.fillStyle = rand() > 0.5 ? '#888888' : '#787878';
          hctx.fillRect(x, y, r, r);
        }
        rctx.fillStyle = '#9e9e9e';
        rctx.fillRect(0, 0, sz, sz);
      } else if (kind === 'foliage' || kind === 'stone') {
        const count = kind === 'foliage' ? 1400 : 1200;
        for (let i = 0; i < count; i++) {
          const x = rand() * sz, y = rand() * sz;
          const w = 3 + rand() * (kind === 'foliage' ? 12 : 16);
          const h = 3 + rand() * (kind === 'foliage' ? 10 : 12);
          actx.fillStyle = rand() > 0.45 ? accentHex : 'rgba(0,0,0,0.14)';
          actx.fillRect(x, y, w, h);
          const hv = Math.round(70 + rand() * 115);
          hctx.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')';
          hctx.fillRect(x, y, w, h);
          const rv = Math.round(135 + rand() * 85);
          rctx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
          rctx.fillRect(x, y, w, h);
        }
      } else if (kind === 'water') {
        rctx.fillStyle = '#181818';
        rctx.fillRect(0, 0, sz, sz);
        for (let i = 0; i < 65; i++) {
          const x = rand() * sz, y = rand() * sz, w = 22 + rand() * 54, h = 5 + rand() * 12;
          actx.fillStyle = 'rgba(186,230,253,0.12)';
          actx.fillRect(x, y, w, h);
          hctx.fillStyle = '#b4b4b4';
          hctx.fillRect(x, y, w, h);
        }
      }

      const normalCv = heightCanvasToNormalCanvas(heightCv, kind === 'water' ? 1.8 : 2.3);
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

      // Hierarchical Skeleton: Hips -> Spine -> Chest -> Neck -> Head + Arms; Hips -> Thigh -> Calf -> Foot
      const hips = new THREE.Group();
      hips.position.y = 0.92;
      root.add(hips);

      const pelvisGeo = opts.isVoxel ? new THREE.BoxGeometry(0.54, 0.22, 0.34) : new THREE.CapsuleGeometry(0.22, 0.12, 4, 10);
      const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
      if (!opts.isVoxel) pelvisMesh.scale.set(1.22, 0.85, 0.88);
      pelvisMesh.castShadow = !isSoftwareGl;
      hips.add(pelvisMesh);

      const spine = new THREE.Group();
      spine.position.y = 0.12;
      hips.add(spine);

      const waistMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.56, 0.26, 0.34) : new THREE.CylinderGeometry(0.22, 0.21, 0.28, 10),
        primaryMat
      );
      waistMesh.position.y = 0.13;
      waistMesh.castShadow = !isSoftwareGl;
      spine.add(waistMesh);

      const chest = new THREE.Group();
      chest.position.y = 0.26;
      spine.add(chest);

      const chestMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.68, 0.46, 0.38) : new THREE.BoxGeometry(0.62, 0.46, 0.34),
        primaryMat
      );
      chestMesh.position.y = 0.23;
      chestMesh.castShadow = !isSoftwareGl;
      chest.add(chestMesh);

      // Character style accessories attached to chest
      if (opts.style === 'gta_hero') {
        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.36), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.58 }));
        collar.position.set(0, 0.23, -0.01);
        chest.add(collar);
      } else if (opts.style === 'knight') {
        const cape = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.95, 0.06), new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.78 }));
        cape.position.set(0, -0.05, 0.22);
        cape.rotation.x = 0.14;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.38), accentMat);
        trim.position.set(0, 0.28, 0);
        chest.add(cape, trim);
      } else if (opts.style === 'hero_suit') {
        const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: '#0f172a' }));
        emblem.scale.set(1.1, 1.3, 0.3);
        emblem.position.set(0, 0.26, -0.18);
        chest.add(emblem);
      } else if (opts.style === 'survival') {
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.22), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 }));
        pack.position.set(0, 0.22, 0.24);
        chest.add(pack);
      }

      const neck = new THREE.Group();
      neck.position.y = 0.46;
      chest.add(neck);

      const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 8), skinMat);
      neckMesh.position.y = 0.06;
      neck.add(neckMesh);

      const head = new THREE.Group();
      head.position.y = 0.24;
      neck.add(head);

      const headMat = (opts.style === 'gta_hero' || opts.style === 'survival' || opts.style === 'sports' || opts.style === 'civilian' || opts.isVoxel) ? skinMat : primaryMat;
      const headMesh = new THREE.Mesh(
        opts.isVoxel ? new THREE.BoxGeometry(0.48, 0.48, 0.48) : new THREE.SphereGeometry(0.24, 16, 14),
        opts.isZombie ? primaryMat : headMat
      );
      headMesh.castShadow = !isSoftwareGl;
      head.add(headMesh);

      if (opts.style === 'gta_hero' || opts.style === 'survival' || opts.style === 'civilian') {
        const hair = new THREE.Mesh(
          new THREE.SphereGeometry(0.255, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
          new THREE.MeshStandardMaterial({ color: opts.hairColor || '#1c1917', roughness: 0.82 })
        );
        hair.position.set(0, 0.03, 0.01);
        head.add(hair);
        if (opts.style === 'gta_hero') {
          const shades = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: '#09090b', metalness: 0.9, roughness: 0.1 }));
          shades.position.set(0, 0.02, -0.22);
          head.add(shades);
        }
      } else if (opts.style === 'knight') {
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.4), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 }));
        crest.position.set(0, 0.28, 0);
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.1), accentMat);
        slit.position.set(0, 0.02, -0.22);
        head.add(crest, slit);
      } else if (opts.style === 'hero_suit') {
        [-0.09, 0.09].forEach((ex) => {
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.06), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
          eye.position.set(ex, 0.03, -0.22);
          eye.rotation.z = ex < 0 ? -0.22 : 0.22;
          head.add(eye);
        });
      } else if (opts.style === 'sports') {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), primaryMat);
        cap.position.set(0, 0.04, 0);
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.2), primaryMat);
        brim.position.set(0, 0.08, -0.24);
        head.add(cap, brim);
      } else if (opts.isZombie) {
        const eyes = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.07, 0.12),
          new THREE.MeshBasicMaterial({ color: opts.eyeColor || '#fde047' })
        );
        eyes.position.set(0, 0.03, -0.21);
        head.add(eyes);
      }

      // Articulated Arms (Shoulder -> UpperArm -> Elbow/Forearm -> Hand)
      const armMat = (opts.style === 'gta_hero' || opts.isArmor || opts.isHeroSuit || opts.isZombie) ? primaryMat : skinMat;
      function makeArm(side) {
        const upperArm = new THREE.Group();
        upperArm.position.set(side * 0.42, 0.4, 0);
        const uGeo = opts.isVoxel ? new THREE.BoxGeometry(0.2, 0.34, 0.2) : new THREE.CapsuleGeometry(0.085, 0.22, 4, 8);
        const uMesh = new THREE.Mesh(uGeo, armMat);
        uMesh.position.y = -0.17;
        uMesh.castShadow = !isSoftwareGl;
        upperArm.add(uMesh);

        const forearm = new THREE.Group();
        forearm.position.y = -0.34;
        upperArm.add(forearm);
        const fGeo = opts.isVoxel ? new THREE.BoxGeometry(0.18, 0.32, 0.18) : new THREE.CapsuleGeometry(0.072, 0.2, 4, 8);
        const fMesh = new THREE.Mesh(fGeo, opts.style === 'gta_hero' ? skinMat : armMat);
        fMesh.position.y = -0.15;
        fMesh.castShadow = !isSoftwareGl;
        forearm.add(fMesh);

        const hand = new THREE.Group();
        hand.position.y = -0.31;
        forearm.add(hand);
        const hMesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), opts.isArmor ? primaryMat : skinMat);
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
          new THREE.BoxGeometry(0.07, 1.15, 0.12),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: opts.accentColor || '#38bdf8', emissiveIntensity: 0.42, metalness: 0.9, roughness: 0.15 })
        );
        blade.position.set(0, -0.05, -0.56);
        blade.rotation.x = Math.PI / 2;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.85, roughness: 0.22 }));
        guard.position.set(0, 0, -0.08);
        weaponPivot.add(blade, guard);
        armR.hand.add(weaponPivot);
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.07, 12), primaryMat);
        shield.rotation.x = Math.PI / 2;
        shield.position.set(-0.1, 0.05, -0.14);
        armL.forearm.add(shield);
      } else if (opts.weapon === 'bat') {
        weaponPivot = new THREE.Group();
        const bat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.06), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.62 }));
        bat.position.set(0, -0.12, -0.45);
        bat.rotation.x = Math.PI / 2.6;
        weaponPivot.add(bat);
        armR.hand.add(weaponPivot);
      } else if (opts.weapon === 'rifle') {
        weaponPivot = new THREE.Group();
        const gunMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.84, roughness: 0.28 });
        const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.56), gunMat);
        receiver.position.set(0, 0.02, -0.24);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.36, 8), gunMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.04, -0.58);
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
        weaponPivot.add(receiver, barrel, muzzleTip);
        armR.hand.add(weaponPivot);
      } else if (opts.weapon === 'torch') {
        weaponPivot = new THREE.Group();
        const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.42, 10), bootMat);
        torch.rotation.x = Math.PI / 2;
        torch.position.set(0, 0.02, -0.24);
        weaponPivot.add(torch);
        armR.hand.add(weaponPivot);
      }

      // Articulated Legs (Hip -> Thigh -> Knee/Calf -> Ankle/Foot)
      function makeLeg(side) {
        const thigh = new THREE.Group();
        thigh.position.set(side * 0.18, -0.02, 0);
        const tGeo = opts.isVoxel ? new THREE.BoxGeometry(0.24, 0.44, 0.24) : new THREE.CapsuleGeometry(0.115, 0.26, 4, 8);
        const tMesh = new THREE.Mesh(tGeo, pantsMat);
        tMesh.position.y = -0.22;
        tMesh.castShadow = !isSoftwareGl;
        thigh.add(tMesh);

        const calf = new THREE.Group();
        calf.position.y = -0.44;
        thigh.add(calf);
        const cGeo = opts.isVoxel ? new THREE.BoxGeometry(0.22, 0.42, 0.22) : new THREE.CapsuleGeometry(0.095, 0.26, 4, 8);
        const cMesh = new THREE.Mesh(cGeo, pantsMat);
        cMesh.position.y = -0.21;
        cMesh.castShadow = !isSoftwareGl;
        calf.add(cMesh);

        const foot = new THREE.Group();
        foot.position.y = -0.42;
        calf.add(foot);
        const fMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.34), bootMat);
        fMesh.position.set(0, -0.04, -0.07);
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

export function buildVfxAndAudioEngineJs(): string {
  return `
    // === RICH SYNTHESIZED WEB AUDIO + POOLED VFX (MUZZLE FLASH, CASINGS, TRACERS, EXHAUST, SHOCKWAVES, WORLD POPUPS) ===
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

    // Pooled Exhaust Puffs, Ejected Shell Casings, Explosion Shockwave Rings, and Muzzle Flash Light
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
      spawnSparks(x, y + 0.4, z, 16);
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
