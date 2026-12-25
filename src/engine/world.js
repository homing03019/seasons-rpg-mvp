import * as THREE from 'three';
import { createMonsterMesh, createPlayerModel, createSceneryModel, animateActor } from './modelFactory.js';

function smoothMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: false,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.03,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

// High-Resolution Hand-Painted Storybook Meadow Texture with sunlit dapples, soft paths & wildflowers!
function createPainterlyMeadowTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(512, 512, 70, 512, 512, 620);
  g.addColorStop(0, '#9be06c');
  g.addColorStop(0.58, '#82cb5a');
  g.addColorStop(1, '#5fa842');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  // Warm dirt village plaza clearing in center
  const plaza = ctx.createRadialGradient(512, 540, 24, 512, 540, 175);
  plaza.addColorStop(0, 'rgba(226, 202, 162, 0.72)');
  plaza.addColorStop(0.65, 'rgba(206, 182, 138, 0.35)');
  plaza.addColorStop(1, 'rgba(130, 203, 90, 0.0)');
  ctx.fillStyle = plaza;
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024;
    const r = 12 + Math.random() * 44;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(195, 244, 130, 0.16)' : (i % 3 === 1 ? 'rgba(80, 152, 54, 0.13)' : 'rgba(240, 248, 175, 0.08)');
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 240; i++) {
    const x = 90 + Math.random() * 844, y = 90 + Math.random() * 844;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 252, 232, 0.85)' : (i % 3 === 1 ? 'rgba(255, 192, 214, 0.82)' : 'rgba(255, 224, 108, 0.85)');
    ctx.beginPath(); ctx.arc(x, y, 2.2 + Math.random() * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Animated Shimmering Brook Water Texture
function createWaterTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#38bdf8');
  g.addColorStop(0.5, '#60d5fa');
  g.addColorStop(1, '#22a6e0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 4;
  for (let y = 16; y < 256; y += 32) {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const yy = y + Math.sin((x / 256) * Math.PI * 4 + y) * 5;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Overworld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.colliders = [];
    this.grassZones = [];
    this.visibleMobs = [];
    this.ambientCritters = [];
    this.duelPost = null;
    this.tallGrassClumps = [];
    this.ambientPetals = [];
    this.bonfireEmbers = [];
    this.bonfireLight = null;
    this.millBlades = null;
    this.waterTex = null;

    this.player = createPlayerModel();
    this.player.position.set(0, 0, 5.2);
    this.group.add(this.player);

    this.follower = null;
    this.followerPos = new THREE.Vector3(1.45, 0, 5.8);

    this.stepAccum = 0;
    this.lastEncounterTime = 0;

    this._buildDiorama();
    this._spawnVisibleMobs();
  }

  setFollower(speciesId) {
    if (this.follower) this.group.remove(this.follower);
    this.follower = createMonsterMesh(speciesId);
    this.follower.scale.setScalar(0.84);
    this.follower.position.copy(this.followerPos);
    this.group.add(this.follower);
  }

  _placeScenery(key, x, z, height, rotY = 0, colliderR = 0, onLoaded = null) {
    const obj = createSceneryModel(key, height, onLoaded);
    obj.position.set(x, 0, z);
    obj.rotation.y = rotY;
    this.group.add(obj);
    if (colliderR > 0) this.colliders.push({ x, z, r: colliderR });
    return obj;
  }

  _buildDiorama() {
    const g = this.group;

    // 1. Expansive Sunlit Storybook Meadow Island
    const meadowTex = createPainterlyMeadowTexture();
    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(22.5, 21.5, 1.2, 64),
      new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.84, metalness: 0.02 })
    );
    islandTop.position.set(0, -0.6, -1.5);
    islandTop.receiveShadow = true;
    g.add(islandTop);

    const earthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(21.4, 18.0, 3.0, 64),
      smoothMat(0x8a6648, { roughness: 0.9 })
    );
    earthBase.position.set(0, -2.7, -1.5);
    g.add(earthBase);

    // 2. Sparkling Pond + Weeping Willow + Lilypads + Lakeside Gazebo!
    this.waterTex = createWaterTexture();
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(3.6, 36),
      new THREE.MeshStandardMaterial({
        map: this.waterTex,
        roughness: 0.14,
        metalness: 0.18,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.16,
      })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.scale.set(1.22, 0.85, 1);
    pond.position.set(9.2, 0.025, -1.2);
    g.add(pond);
    this.colliders.push({ x: 9.2, z: -1.2, r: 2.8 });

    // Floating Lilypads on the pond
    for (const [lx, lz, rot] of [[8.1, -0.6, 0.4], [9.8, -1.9, 1.8], [10.4, -0.5, 2.7], [8.6, -2.1, 0.9]]) {
      const lp = createSceneryModel('lilypad', 0.24);
      lp.position.set(lx, 0.035, lz);
      lp.rotation.y = rot;
      g.add(lp);
    }

    // Warm Cobblestone Village Plaza Paths
    const stoneMatA = smoothMat(0xecdec4, { roughness: 0.74 });
    const stoneMatB = smoothMat(0xdfcca9, { roughness: 0.76 });
    const addStone = (x, z, rx, rz, rot = 0, alt = false) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), alt ? stoneMatB : stoneMatA);
      s.scale.set(rx, 0.055, rz);
      s.position.set(x, 0.018, z);
      s.rotation.y = rot;
      s.receiveShadow = true;
      g.add(s);
    };
    for (let z = 10.5; z >= -11.5; z -= 1.25) {
      addStone(-0.52 + Math.sin(z * 0.65) * 0.14, z, 0.64, 0.46, z * 0.3, false);
      addStone( 0.54 + Math.cos(z * 0.65) * 0.14, z - 0.45, 0.58, 0.44, -z * 0.25, true);
    }
    for (let x = -6.8; x <= 6.2; x += 1.32) {
      if (Math.abs(x) < 1.1) continue;
      addStone(x, 1.2 + Math.sin(x * 0.7) * 0.16, 0.58, 0.44, x * 0.2, x > 0);
    }

    // 3. Detailed Medieval Fantasy Village Buildings & Interactive Props (100% CC0)
    // West: Cozy Village Inn & Timber Cottage
    this._placeScenery('inn', -9.2, 1.8, 5.2, 0.52, 2.9);
    this._placeScenery('house1', -8.2, 7.8, 4.4, 0.38, 2.3);

    // East: Cottage, Spinning Windmill, Lakeside Gazebo & Market Plaza
    this._placeScenery('house2', 8.2, 6.8, 4.5, -0.58, 2.4);
    this._placeScenery('mill', 11.4, -7.2, 6.8, -0.62, 2.5, (cloned) => {
      const blades = cloned.getObjectByName('Mill_Blades');
      if (blades) this.millBlades = blades;
    });
    this._placeScenery('gazebo', 13.0, 1.6, 3.3, -1.1, 1.6);

    // Town Square Storytelling Props: Stone Well, Market Stall, Cart, Barrels, Benches & Bonfire!
    this._placeScenery('well', -3.0, 2.8, 2.35, 0.3, 1.0);
    this._placeScenery('market', 4.6, 2.8, 2.95, -0.45, 1.4);
    this._placeScenery('barrel', 3.0, 3.6, 0.92, 0.2, 0.5);
    this._placeScenery('barrel', 3.6, 4.1, 0.85, 1.4, 0.45);
    this._placeScenery('cart', 6.4, 3.2, 1.45, -0.8, 1.1);
    this._placeScenery('bench', -2.6, 6.2, 0.88, 0.18, 0.6);
    this._placeScenery('bench', 5.2, -1.6, 0.88, -1.2, 0.6);

    // Flickering Warm Village Bonfire + HDR Glowing Flame Core + Rising Embers!
    this._placeScenery('bonfire', -3.2, -0.6, 1.15, 0, 0.85, (cloned) => {
      cloned.traverse((c) => {
        if (c.isMesh && c.material && c.material.color) {
          // Tint pale untextured fire tongues warm glowing orange-gold!
          const hsl = {};
          c.material.color.getHSL(hsl);
          if (hsl.l > 0.72 && hsl.s < 0.25) {
            c.material = c.material.clone();
            c.material.color.setHex(0xff8c24);
            c.material.emissive = new THREE.Color(0xff5a14);
            c.material.emissiveIntensity = 1.65;
          }
        }
      });
    });
    this.bonfireLight = new THREE.PointLight(0xffaa44, 4.2, 12.5);
    this.bonfireLight.position.set(-3.2, 1.35, -0.6);
    g.add(this.bonfireLight);
    const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.2, 0.25), transparent: true, opacity: 0.92 });
    const emberGeo = new THREE.SphereGeometry(0.055, 8, 6);
    for (let i = 0; i < 12; i++) {
      const em = new THREE.Mesh(emberGeo, emberMat);
      em.position.set(-3.2 + (Math.random() - 0.5) * 0.5, 0.4 + Math.random() * 1.4, -0.6 + (Math.random() - 0.5) * 0.5);
      g.add(em);
      this.bonfireEmbers.push({ mesh: em, phase: Math.random() * 6.28, speed: 0.8 + Math.random() * 0.8 });
    }

    // Southern Wooden Village Entrance Fences
    for (const [fx, fz, rot] of [[-4.8, 10.6, 0.08], [-2.8, 10.8, 0.04], [2.8, 10.8, -0.04], [4.8, 10.6, -0.08]]) {
      this._placeScenery('fence', fx, fz, 1.05, rot, 0.6);
    }

    // 4. Four-Season Lush Nature Perimeter (Spring Oaks/Birch, Weeping Willow, Autumn Trees, Snow Pines!)
    const trees = [
      // Lush Spring West & South Grove
      ['tree1', -14.2,  6.2, 5.2, 0.4],
      ['birch', -15.0, -0.8, 5.4, 1.2],
      ['tree3', -13.6, -6.5, 5.0, 2.1],
      ['birch', -11.2, -12.6, 5.3, 0.8],
      ['tree1',  -7.0, 13.0, 4.8, 1.5],
      ['tree3',   6.8, 12.6, 4.7, 2.4],
      // Lakeside Weeping Willow
      ['willow', 13.8, -2.6, 5.6, -0.5],
      // Eastern Autumn Border (hinting at Autumn Plains!)
      ['tree_autumn', 14.5,  5.6, 5.1, 1.8],
      ['tree_autumn', 15.2, -6.4, 5.3, 0.3],
      ['tree_autumn', 12.4, -12.2, 4.9, 2.7],
      // Northern Snow-Dusted Evergreens (hinting at Winter Mountain!)
      ['pine_snow', -5.4, -16.8, 5.8, 0.5],
      ['pine_snow', -0.4, -17.6, 6.2, 1.7],
      ['pine_snow',  5.0, -16.5, 5.6, 2.4],
      ['pine_snow',  9.4, -15.2, 5.4, 1.1],
    ];
    for (const [key, tx, tz, h, rot] of trees) {
      this._placeScenery(key, tx, tz, h, rot, 0.95);
    }

    // Rich Ground Details: Mossy Boulders, Berry Bushes, Wildflower Clusters, Mossy Logs & Stumps!
    const props = [
      ['rock1', -5.4, 6.6, 1.05, 0.5],
      ['rock3',  5.2, 7.6, 0.95, 2.1],
      ['rock1', -11.4, -3.5, 1.25, 1.2],
      ['rock3',  11.8, -3.6, 1.15, 3.0],
      ['rock1', -2.6, -13.2, 1.10, 0.8],
      ['stump', -6.2, -1.6, 0.78, 0.6],
      ['log',   -10.2, -9.2, 0.65, 0.9],
      ['bush_berry', -5.6, 4.6, 1.15, 0.3],
      ['bush',       -11.2, 5.0, 1.25, 1.4],
      ['bush_berry',  6.2, 4.8, 1.10, 2.2],
      ['bush',        11.2, 4.2, 1.20, 0.7],
      ['bush_berry', -8.8, -11.8, 1.15, 1.9],
      ['flowers', -3.6, 4.8, 0.45, 0.2],
      ['flowers',  2.4, 6.4, 0.48, 1.1],
      ['flowers',  6.8, -3.8, 0.46, 2.0],
      ['flowers', -1.8, -4.4, 0.45, 0.7],
      ['flowers',  3.4, -8.2, 0.46, 1.5],
    ];
    for (const [key, px, pz, h, rot] of props) {
      this._placeScenery(key, px, pz, h, rot, key.startsWith('rock') ? 0.65 : 0);
    }

    // 5. Interactive Swaying CC0 Tall Grass Zones (Dark Encounters!)
    this._addGrassZone(-6.8, -5.2, 3.0, 2.5);
    this._addGrassZone(4.6, -6.2, 2.8, 2.4);
    this._addGrassZone(-6.4, -11.0, 2.8, 2.3);

    // 6. Glowing 2v2 Double-Battle Arena Beacon (NE) — HDR Bloom!
    const arena = new THREE.Group();
    arena.position.set(5.4, 0.04, -12.2);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.45, 0.24, 36), smoothMat(0xf8fafc, { roughness: 0.42 }));
    pad.receiveShadow = true;
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.08, 14, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.95, 0.25) })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.16;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 22, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.8, 0.45) })
    );
    beacon.scale.set(0.85, 1.25, 0.85);
    beacon.position.y = 1.65;
    arena.add(pad, glowRing, beacon);
    arena.userData.beacon = beacon;
    g.add(arena);
    this.duelPost = { x: 5.4, z: -12.2, r: 2.1, mesh: arena };

    // 7. Distant Four-Season Horizon Peaks & Fluffy Sky Clouds
    this._addSmoothMountain(-26, -50, 17, 22, 0x82a4c9, 0xf5f9fe);
    this._addSmoothMountain(-10, -56, 14, 17, 0x90b0d2, 0xf5f9fe);
    this._addSmoothMountain(24, -52, 17, 20, 0xa4715d, 0xf97316);
    this._addSmoothMountain(42, -28, 15, 13, 0xcf9148, 0xe8643a);
    for (const [cx, cy, cz, s] of [[-18, 17, -36, 1.5], [4, 19, -42, 1.85], [26, 16, -32, 1.45], [-32, 15, -16, 1.35]]) {
      this._addSmoothCloud(cx, cy, cz, s);
    }

    // 8. Drifting Pink Sakura Petals & Sunlit Golden Dust Motes across the Village!
    const petalMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.92, 1.08), transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const moteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.85, 0.95), transparent: true, opacity: 0.85 });
    for (let i = 0; i < 45; i++) {
      const isMote = i % 3 === 0;
      const m = new THREE.Mesh(new THREE.SphereGeometry(isMote ? 0.055 : 0.085, 8, 6), isMote ? moteMat : petalMat);
      if (!isMote) m.scale.set(1.3, 0.25, 0.9);
      m.position.set((Math.random() - 0.5) * 34, 0.6 + Math.random() * 6.5, (Math.random() - 0.5) * 30);
      g.add(m);
      this.ambientPetals.push({ mesh: m, isMote, speed: 0.35 + Math.random() * 0.55, drift: Math.random() * 6.28 });
    }
  }

  _addGrassZone(x, z, rx, rz) {
    this.grassZones.push({ x, z, rx, rz });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(rx, rx * 1.04, 0.07, 28), smoothMat(0x52a646, { roughness: 0.86 }));
    pad.scale.set(1, 1, rz / rx); pad.position.set(x, 0.015, z); pad.receiveShadow = true;
    this.group.add(pad);

    // Populate with lush, fuller artist-crafted CC0 swaying grass clumps!
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * 0.88;
      const clump = createSceneryModel(i % 2 === 0 ? 'grass' : 'grass2', 0.72 + Math.random() * 0.30);
      clump.position.set(x + Math.cos(a) * rx * dist, 0, z + Math.sin(a) * rz * dist);
      clump.scale.set(1.45, 1.0, 1.45);
      clump.rotation.y = Math.random() * Math.PI * 2;
      this.group.add(clump);
      this.tallGrassClumps.push({ mesh: clump, phase: Math.random() * 6.28 });
    }
  }

  _addSmoothMountain(x, z, r, h, baseCol, capCol) {
    const m = new THREE.Group();
    m.position.set(x, -1.5, z);
    const base = new THREE.Mesh(new THREE.ConeGeometry(r, h, 28), smoothMat(baseCol, { roughness: 0.85 }));
    base.position.y = h / 2;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 28), smoothMat(capCol, { roughness: 0.72 }));
    cap.position.y = h * 0.79;
    m.add(base, cap);
    this.group.add(m);
  }

  _addSmoothCloud(x, y, z, s) {
    const c = new THREE.Group();
    c.position.set(x, y, z);
    const m = smoothMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.24, roughness: 0.9 });
    for (const [ox, oy, r] of [[0, 0, 1.45], [-1.3, -0.25, 1.05], [1.35, -0.2, 1.1], [0.4, 0.45, 0.95]]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r * s, 18, 14), m);
      puff.position.set(ox * s, oy * s, 0);
      c.add(puff);
    }
    this.group.add(c);
  }

  _spawnVisibleMobs() {
    // 1. ★ Lv.1 Spring Spirit Stag (Full 3D Rigged + Skeletal Gallop + Golden Halo!)
    const rareDeer = createMonsterMesh('deer_spring', { isRareLv1: true });
    rareDeer.position.set(-0.4, 0, -6.8);
    this.group.add(rareDeer);
    this.visibleMobs.push({
      id: 'rare_lv1_deer',
      speciesId: 'deer_spring',
      level: 1,
      isRareLv1: true,
      mode: '1v1',
      label: '★ Lv.1 初生春櫻靈鹿（高潛力明雷）',
      mesh: rareDeer,
      homeX: -0.4,
      homeZ: -6.8,
      radiusX: 2.0,
      radiusZ: 1.2,
      phase: 0,
      respawnAt: 0,
    });

    // 2. Autumn Maple Spirit Deer roaming western forest glade
    const autumnDeer = createMonsterMesh('deer_autumn', { isRareLv1: false });
    autumnDeer.position.set(-8.0, 0, -10.5);
    this.group.add(autumnDeer);
    this.visibleMobs.push({
      id: 'visible_autumn_deer',
      speciesId: 'deer_autumn',
      level: 6,
      isRareLv1: false,
      mode: '1v1',
      label: 'Lv.6 秋楓靈鹿（明雷）',
      mesh: autumnDeer,
      homeX: -8.0,
      homeZ: -10.5,
      radiusX: 1.8,
      radiusZ: 1.3,
      phase: 2.1,
      respawnAt: 0,
    });

    // 3. Bouncing Dew Slime roaming near the pond!
    const slime = createMonsterMesh('dew_slime', { isRareLv1: false });
    slime.position.set(5.2, 0, -3.6);
    this.group.add(slime);
    this.visibleMobs.push({
      id: 'visible_dew_slime',
      speciesId: 'dew_slime',
      level: 4,
      isRareLv1: false,
      mode: '1v1',
      label: 'Lv.4 露水史萊姆（明雷）',
      mesh: slime,
      homeX: 5.2,
      homeZ: -3.6,
      radiusX: 1.2,
      radiusZ: 0.9,
      phase: 4.0,
      respawnAt: 0,
    });

    // 4. Ambient Pondside Hopping Frog (non-hostile village wildlife!)
    const frog = createMonsterMesh('pond_frog');
    frog.position.set(6.8, 0, -0.2);
    this.group.add(frog);
    this.ambientCritters.push({ mesh: frog, homeX: 6.8, homeZ: -0.2, phase: 1.2 });
  }

  respawnMobSoon(mobId, delaySec = 10) {
    const m = this.visibleMobs.find((x) => x.id === mobId);
    if (m) {
      m.mesh.visible = false;
      m.respawnAt = performance.now() + delaySec * 1000;
    }
  }

  update(dt, t, keys, cameraYaw, camera, onEncounter) {
    if (this.waterTex) {
      this.waterTex.offset.x = t * 0.08;
      this.waterTex.offset.y = Math.sin(t * 0.6) * 0.04;
    }
    if (this.millBlades) {
      // Mill_Blades local Y axis maps to world axle axis!
      this.millBlades.rotation.y += dt * 0.85;
    }
    if (this.bonfireLight) {
      this.bonfireLight.intensity = 3.8 + Math.sin(t * 11.5) * 0.55 + Math.cos(t * 17.3) * 0.3;
    }
    for (const em of this.bonfireEmbers) {
      em.mesh.position.y += em.speed * dt;
      em.mesh.position.x = -3.2 + Math.sin(t * 2.5 + em.phase) * 0.28;
      em.mesh.position.z = -0.6 + Math.cos(t * 2.1 + em.phase) * 0.28;
      if (em.mesh.position.y > 2.35) em.mesh.position.y = 0.45;
    }
    for (const b of this.tallGrassClumps) {
      b.mesh.rotation.z = Math.sin(t * 2.2 + b.phase) * 0.07;
    }
    for (const p of this.ambientPetals) {
      if (p.isMote) {
        p.mesh.position.y += Math.sin(t * 1.4 + p.drift) * 0.25 * dt;
      } else {
        p.mesh.position.y -= p.speed * dt;
        p.mesh.position.x += Math.sin(t * 1.2 + p.drift) * 0.55 * dt;
        p.mesh.rotation.y += dt * 2.1;
        if (p.mesh.position.y < 0.15) p.mesh.position.y = 6.8;
      }
    }
    if (this.duelPost?.mesh?.userData?.beacon) {
      this.duelPost.mesh.userData.beacon.rotation.y = t * 1.8;
      this.duelPost.mesh.userData.beacon.position.y = 1.65 + Math.sin(t * 3.0) * 0.18;
    }

    let ix = 0, iz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) iz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iz += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;

    const moving = ix !== 0 || iz !== 0;
    if (moving) {
      const len = Math.hypot(ix, iz);
      ix /= len; iz /= len;
      const sin = Math.sin(cameraYaw), cos = Math.cos(cameraYaw);
      const wx = ix * cos + iz * sin;
      const wz = -ix * sin + iz * cos;
      const speed = 5.8 * dt;
      const nx = Math.max(-16.0, Math.min(16.0, this.player.position.x + wx * speed));
      const nz = Math.max(-16.5, Math.min(12.2, this.player.position.z + wz * speed));

      let blocked = false;
      for (const c of this.colliders) {
        if (Math.hypot(nx - c.x, nz - c.z) < c.r + 0.48) { blocked = true; break; }
      }
      if (!blocked) {
        this.player.position.x = nx;
        this.player.position.z = nz;
        this.stepAccum += speed;
      }
      // Smoothly rotate hero toward movement direction
      const targetRot = Math.atan2(wx, wz);
      let diff = targetRot - this.player.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.player.rotation.y += diff * Math.min(1, dt * 12);
    }

    // Play real skeletal Running_A / Idle on hero_mage.glb!
    animateActor(this.player, t, dt, camera, moving);

    if (this.follower) {
      const desired = new THREE.Vector3(
        this.player.position.x - Math.sin(this.player.rotation.y) * 1.85,
        0,
        this.player.position.z - Math.cos(this.player.rotation.y) * 1.85
      );
      const dist = this.followerPos.distanceTo(desired);
      const followerMoving = dist > 0.25;
      if (dist > 0.16) {
        this.followerPos.lerp(desired, Math.min(1, dt * 5.2));
        this.follower.lookAt(this.player.position.x, 0, this.player.position.z);
      }
      this.follower.position.x = this.followerPos.x;
      this.follower.position.z = this.followerPos.z;
      animateActor(this.follower, t, dt, camera, followerMoving);
    }

    for (const cr of this.ambientCritters) {
      const hopping = Math.sin(t * 0.9 + cr.phase) > 0.25;
      if (hopping) {
        const cx = cr.homeX + Math.sin(t * 0.7 + cr.phase) * 0.9;
        const cz = cr.homeZ + Math.cos(t * 0.6 + cr.phase) * 0.7;
        cr.mesh.lookAt(cx, 0, cz);
        cr.mesh.position.set(cx, 0, cz);
      }
      animateActor(cr.mesh, t, dt, camera, hopping);
    }

    const now = performance.now();
    const canTrigger = now - this.lastEncounterTime > 2600;

    for (const mob of this.visibleMobs) {
      if (!mob.mesh.visible) {
        if (mob.respawnAt && now >= mob.respawnAt) { mob.mesh.visible = true; mob.respawnAt = 0; }
        continue;
      }
      const mx = mob.homeX + Math.sin(t * 0.65 + mob.phase) * mob.radiusX;
      const mz = mob.homeZ + Math.cos(t * 0.52 + mob.phase) * mob.radiusZ;
      mob.mesh.lookAt(mx, 0, mz);
      mob.mesh.position.x = mx;
      mob.mesh.position.z = mz;
      animateActor(mob.mesh, t, dt, camera, true);

      if (canTrigger && Math.hypot(this.player.position.x - mx, this.player.position.z - mz) < 1.45) {
        this.lastEncounterTime = now;
        this.respawnMobSoon(mob.id, 12);
        onEncounter({
          type: 'visible',
          mode: mob.mode,
          enemies: [{ speciesId: mob.speciesId, level: mob.level, isRareLv1: mob.isRareLv1 }],
          title: mob.label,
        });
        return;
      }
    }

    if (canTrigger && this.duelPost) {
      if (Math.hypot(this.player.position.x - this.duelPost.x, this.player.position.z - this.duelPost.z) < 1.8) {
        this.lastEncounterTime = now;
        this.player.position.z = this.duelPost.z + 2.6;
        onEncounter({
          type: 'duel_2v2',
          mode: '2v2',
          enemies: [
            { speciesId: 'deer_spring', level: 1, isRareLv1: true },
            { speciesId: 'deer_summer', level: 6, isRareLv1: false },
          ],
          title: '2v2 四季靈鹿雙打試煉（含 ★ Lv.1 春櫻靈鹿）',
        });
        return;
      }
    }

    if (canTrigger && moving && this.stepAccum > 3.2) {
      const inGrass = this.grassZones.some(
        (z) => Math.abs(this.player.position.x - z.x) <= z.rx && Math.abs(this.player.position.z - z.z) <= z.rz
      );
      if (inGrass) {
        this.stepAccum = 0;
        if (Math.random() < 0.42) {
          this.lastEncounterTime = now;
          const roll = Math.random();
          if (roll < 0.35) {
            onEncounter({
              type: 'grass',
              mode: '2v2',
              enemies: [
                { speciesId: 'deer_autumn', level: 5, isRareLv1: false },
                { speciesId: 'deer_winter', level: 5, isRareLv1: false },
              ],
              title: '草叢暗雷：秋楓＆冬冰靈鹿雙打遭遇！',
            });
          } else if (roll < 0.60) {
            onEncounter({
              type: 'grass',
              mode: '1v1',
              enemies: [{ speciesId: 'dusk_moth', level: 5, isRareLv1: false }],
              title: '草叢暗雷：野生暮影翼蝠飛撲出來了！',
            });
          } else {
            const sp = roll < 0.82 ? 'deer_winter' : 'deer_spring';
            const isRare = sp === 'deer_spring';
            onEncounter({
              type: 'grass',
              mode: '1v1',
              enemies: [{ speciesId: sp, level: isRare ? 1 : 5, isRareLv1: isRare }],
              title: isRare ? '草叢暗雷：遇見 ★ Lv.1 初生稀有種！' : '草叢暗雷：野生四季靈鹿出現了！',
            });
          }
        }
      }
    }
  }
}
