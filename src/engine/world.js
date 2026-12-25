import * as THREE from 'three';
import { createMonsterMesh, createPlayerModel, createSceneryPlaceholder, animateActor } from './modelFactory.js';

function smoothMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: false,
    roughness: opts.roughness ?? 0.68,
    metalness: opts.metalness ?? 0.03,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

// High-Resolution Hand-Painted Storybook Meadow Texture with sunlit dapples, soft paths & clover!
function createPainterlyMeadowTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(512, 512, 60, 512, 512, 620);
  g.addColorStop(0, '#9be06c');
  g.addColorStop(0.55, '#82cb5a');
  g.addColorStop(1, '#64ad44');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  // Painterly grass brush strokes & sunlit glades
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024;
    const r = 12 + Math.random() * 44;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(195, 244, 130, 0.16)' : (i % 3 === 1 ? 'rgba(80, 152, 54, 0.13)' : 'rgba(240, 248, 175, 0.08)');
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Scattered tiny storybook daisies & pink petals painted into the grass!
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
    this.duelPost = null;
    this.tallGrassBlades = [];
    this.ambientPetals = [];
    this.waterTex = null;

    this.player = createPlayerModel();
    this.player.position.set(0, 0, 4.8);
    this.group.add(this.player);

    this.follower = null;
    this.followerPos = new THREE.Vector3(1.25, 0, 5.4);

    this.stepAccum = 0;
    this.lastEncounterTime = 0;

    this._buildDiorama();
    this._spawnVisibleMobs();
  }

  setFollower(speciesId) {
    if (this.follower) this.group.remove(this.follower);
    this.follower = createMonsterMesh(speciesId, { faceRight: true });
    this.follower.scale.setScalar(0.84);
    this.follower.position.copy(this.followerPos);
    this.group.add(this.follower);
  }

  refreshActorModels(followerSpeciesId) {
    // Refresh player & follower & roaming mobs after importing a Tripo .glb at runtime!
    const oldPos = this.player.position.clone();
    const oldRot = this.player.rotation.y;
    this.group.remove(this.player);
    this.player = createPlayerModel();
    this.player.position.copy(oldPos);
    this.player.rotation.y = oldRot;
    this.group.add(this.player);

    this.setFollower(followerSpeciesId);
    for (const mob of this.visibleMobs) {
      const mPos = mob.mesh.position.clone();
      const vis = mob.mesh.visible;
      this.group.remove(mob.mesh);
      mob.mesh = createMonsterMesh(mob.speciesId, { isRareLv1: mob.isRareLv1, faceRight: false });
      mob.mesh.position.copy(mPos);
      mob.mesh.visible = vis;
      this.group.add(mob.mesh);
    }
  }

  _buildDiorama() {
    const g = this.group;

    // 1. Painterly Sunlit Storybook Meadow Island
    const meadowTex = createPainterlyMeadowTexture();
    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(19.0, 18.2, 1.2, 64),
      new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.82, metalness: 0.02 })
    );
    islandTop.position.set(0, -0.6, -1.5);
    islandTop.receiveShadow = true;
    g.add(islandTop);

    const earthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(18.1, 15.2, 2.8, 64),
      smoothMat(0x8c684b, { roughness: 0.88 })
    );
    earthBase.position.set(0, -2.6, -1.5);
    g.add(earthBase);

    // 2. Sparkling Animated Brook Pond on East Side + Wooden Footbridge!
    this.waterTex = createWaterTexture();
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 36),
      new THREE.MeshStandardMaterial({
        map: this.waterTex,
        roughness: 0.14,
        metalness: 0.18,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.16,
      })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.scale.set(1.25, 0.82, 1);
    pond.position.set(8.6, 0.025, -2.0);
    g.add(pond);

    // Rounded Warm Cobblestone Village Path Stones
    const stoneMatA = smoothMat(0xecdec4, { roughness: 0.72 });
    const stoneMatB = smoothMat(0xdfcca9, { roughness: 0.74 });
    const addStone = (x, z, rx, rz, rot = 0, alt = false) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), alt ? stoneMatB : stoneMatA);
      s.scale.set(rx, 0.06, rz);
      s.position.set(x, 0.018, z);
      s.rotation.y = rot;
      s.receiveShadow = true;
      g.add(s);
    };
    for (let z = 8.5; z >= -10.5; z -= 1.25) {
      addStone(-0.48 + Math.sin(z * 0.7) * 0.14, z, 0.62, 0.46, z * 0.3, false);
      addStone( 0.52 + Math.cos(z * 0.7) * 0.14, z - 0.45, 0.56, 0.44, -z * 0.25, true);
    }
    for (let x = -5.8; x <= 5.8; x += 1.35) {
      if (Math.abs(x) < 1.1) continue;
      addStone(x, 0.15 + Math.sin(x) * 0.18, 0.56, 0.44, x * 0.2, x > 0);
    }

    // 3. Storybook Cottages (`cottage.glb`) + Lush Trees (`oak_tree.glb`) + Glowing Lanterns (`lantern.glb`)
    this._placeCottage(-7.2, 3.0, 0.38);
    this._placeCottage(7.4, 3.4, -0.45);

    const treeSpecs = [
      [-11.8, 5.5, 1.18, 0.4], [-12.6, -0.8, 1.28, 1.2], [-10.8, -7.2, 1.2, 2.1], [-8.8, -12.0, 1.32, 0.8],
      [ 11.8, 5.8, 1.20, 1.8], [ 12.6, -5.2, 1.25, 0.2], [ 10.6, -9.2, 1.15, 2.8], [ 8.5, -12.6, 1.3, 1.1],
      [ -3.4, -14.8, 1.18, 0.5], [ 2.6, -15.0, 1.24, 2.4],
    ];
    for (const [tx, tz, sc, rot] of treeSpecs) {
      const tree = createSceneryPlaceholder('oak_tree', sc);
      tree.position.set(tx, 0, tz);
      tree.rotation.y = rot;
      g.add(tree);
      this.colliders.push({ x: tx, z: tz, r: 0.9 * sc });
    }

    this._placeLantern(-2.2, 3.8, 0.3);
    this._placeLantern(2.2, -2.2, -2.5);

    for (const [rx, rz, sc, rot] of [[-4.2, 6.2, 1.0, 0.5], [4.5, 6.2, 0.9, 2.1], [-9.2, -3.5, 1.2, 1.2], [11.2, -1.8, 1.1, 3.0], [-1.8, -11.5, 1.05, 0.8]]) {
      const rock = createSceneryPlaceholder('meadow_rock', sc);
      rock.position.set(rx, 0, rz);
      rock.rotation.y = rot;
      g.add(rock);
    }

    for (const fx of [-4.2, -2.5, 2.5, 4.2]) this._addSmoothFence(fx, 8.6);

    // 4. Interactive Lush Tall Grass Zones
    this._addGrassZone(-5.8, -4.5, 2.8, 2.4);
    this._addGrassZone(4.6, -5.8, 2.6, 2.3);
    this._addGrassZone(-5.5, -10.0, 2.6, 2.2);

    // 5. Glowing 2v2 Double-Battle Arena Beacon (NE) — HDR Bloom!
    const arena = new THREE.Group();
    arena.position.set(5.4, 0.04, -10.4);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.24, 36), smoothMat(0xf8fafc, { roughness: 0.42 }));
    pad.receiveShadow = true;
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.08, 14, 48),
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
    this.duelPost = { x: 5.4, z: -10.4, r: 2.0, mesh: arena };

    // 6. Distant Four-Season Horizon Peaks & Fluffy Sky Clouds
    this._addSmoothMountain(-24, -46, 16, 21, 0x82a4c9, 0xf5f9fe);
    this._addSmoothMountain(-10, -52, 13, 16, 0x90b0d2, 0xf5f9fe);
    this._addSmoothMountain(22, -48, 16, 19, 0xa4715d, 0xf97316);
    this._addSmoothMountain(38, -26, 14, 12, 0xcf9148, 0xe8643a);
    for (const [cx, cy, cz, s] of [[-18, 17, -34, 1.5], [4, 19, -40, 1.85], [24, 16, -30, 1.45], [-30, 15, -14, 1.35]]) {
      this._addSmoothCloud(cx, cy, cz, s);
    }

    // 7. Drifting Pink Sakura Petals & Sunlit Golden Dust Motes across the Village!
    const petalMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.92, 1.08), transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const moteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.85, 0.95), transparent: true, opacity: 0.85 });
    for (let i = 0; i < 42; i++) {
      const isMote = i % 3 === 0;
      const m = new THREE.Mesh(new THREE.SphereGeometry(isMote ? 0.055 : 0.085, 8, 6), isMote ? moteMat : petalMat);
      if (!isMote) m.scale.set(1.3, 0.25, 0.9);
      m.position.set((Math.random() - 0.5) * 28, 0.6 + Math.random() * 6.5, (Math.random() - 0.5) * 26);
      g.add(m);
      this.ambientPetals.push({ mesh: m, isMote, speed: 0.35 + Math.random() * 0.55, drift: Math.random() * 6.28 });
    }
  }

  _placeCottage(x, z, rotY) {
    const cot = createSceneryPlaceholder('cottage', 1.0);
    cot.position.set(x, 0, z);
    cot.rotation.y = rotY;
    this.group.add(cot);
    this.colliders.push({ x, z, r: 2.35 });
  }

  _placeLantern(x, z, rotY) {
    const lan = createSceneryPlaceholder('lantern', 1.0);
    lan.position.set(x, 0, z);
    lan.rotation.y = rotY;
    const warmLight = new THREE.PointLight(0xffd27d, 2.8, 9.5);
    warmLight.position.set(0, 1.95, 0.45);
    lan.add(warmLight);
    this.group.add(lan);
  }

  _addSmoothFence(x, z) {
    const f = new THREE.Group();
    f.position.set(x, 0, z);
    const wood = smoothMat(0x9b6b43, { roughness: 0.72 });
    const barMat = smoothMat(0xb58152, { roughness: 0.7 });
    for (const px of [-0.6, 0.6]) {
      const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.72, 6, 12), wood);
      p.position.set(px, 0.42, 0); p.castShadow = true; f.add(p);
    }
    const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 1.36, 6, 12), barMat);
    bar.rotation.z = Math.PI / 2; bar.position.y = 0.56; f.add(bar);
    this.group.add(f);
  }

  _addGrassZone(x, z, rx, rz) {
    this.grassZones.push({ x, z, rx, rz });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(rx, rx * 1.04, 0.08, 28), smoothMat(0x52a646, { roughness: 0.85 }));
    pad.scale.set(1, 1, rz / rx); pad.position.set(x, 0.02, z); pad.receiveShadow = true;
    this.group.add(pad);

    const bladeMat = smoothMat(0x3f983c, { roughness: 0.62 });
    const bladeGeo = new THREE.CapsuleGeometry(0.075, 0.55, 5, 10);
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * 0.88;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.set(x + Math.cos(a) * rx * dist, 0.28, z + Math.sin(a) * rz * dist);
      blade.scale.set(0.85, 0.85 + Math.random() * 0.4, 0.45);
      blade.rotation.y = Math.random() * Math.PI;
      this.group.add(blade);
      this.tallGrassBlades.push({ mesh: blade, phase: Math.random() * 6.28 });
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
    // 1. ★ Lv.1 Spring Spirit Fawn (HD-2.5D Illustrated Standee with HDR Golden Halo!)
    const rareDeer = createMonsterMesh('deer_spring', { isRareLv1: true, faceRight: false });
    rareDeer.position.set(-0.5, 0, -6.2);
    this.group.add(rareDeer);
    this.visibleMobs.push({
      id: 'rare_lv1_deer',
      speciesId: 'deer_spring',
      level: 1,
      isRareLv1: true,
      mode: '1v1',
      label: '★ Lv.1 初生春櫻靈鹿（高潛力明雷）',
      mesh: rareDeer,
      homeX: -0.5,
      homeZ: -6.2,
      phase: 0,
      respawnAt: 0,
    });

    // 2. Visible Autumn Maple Spirit Deer roaming western grove
    const autumnDeer = createMonsterMesh('deer_autumn', { isRareLv1: false, faceRight: true });
    autumnDeer.position.set(-7.2, 0, -9.8);
    this.group.add(autumnDeer);
    this.visibleMobs.push({
      id: 'visible_autumn_deer',
      speciesId: 'deer_autumn',
      level: 6,
      isRareLv1: false,
      mode: '1v1',
      label: 'Lv.6 秋楓靈鹿（明雷）',
      mesh: autumnDeer,
      homeX: -7.2,
      homeZ: -9.8,
      phase: 2.1,
      respawnAt: 0,
    });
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
    for (const b of this.tallGrassBlades) {
      b.mesh.rotation.z = Math.sin(t * 2.3 + b.phase) * 0.12;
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
      const speed = 5.6 * dt;
      const nx = Math.max(-13.5, Math.min(13.5, this.player.position.x + wx * speed));
      const nz = Math.max(-15.0, Math.min(11.0, this.player.position.z + wz * speed));

      let blocked = false;
      for (const c of this.colliders) {
        if (Math.hypot(nx - c.x, nz - c.z) < c.r + 0.45) { blocked = true; break; }
      }
      if (!blocked) {
        this.player.position.x = nx;
        this.player.position.z = nz;
        this.stepAccum += speed;
      }
      this.player.rotation.y = Math.atan2(wx, wz);
      this.player.position.y = Math.abs(Math.sin(t * 11)) * 0.12;
    } else {
      this.player.position.y *= 0.85;
    }

    // Animate skeletal player walk/idle if Tripo rigged player.glb is loaded!
    animateActor(this.player, t, dt, camera, moving);
    if (this.follower) {
      const desired = new THREE.Vector3(
        this.player.position.x - Math.sin(this.player.rotation.y) * 1.65,
        0,
        this.player.position.z - Math.cos(this.player.rotation.y) * 1.65
      );
      const followerMoving = this.followerPos.distanceTo(desired) > 0.22;
      if (this.followerPos.distanceTo(desired) > 0.15) {
        this.followerPos.lerp(desired, Math.min(1, dt * 6));
        this.follower.lookAt(this.player.position.x, this.follower.position.y, this.player.position.z);
      }
      this.follower.position.x = this.followerPos.x;
      this.follower.position.z = this.followerPos.z;
      animateActor(this.follower, t, dt, camera, followerMoving);
    }

    const now = performance.now();
    const canTrigger = now - this.lastEncounterTime > 2600;

    for (const mob of this.visibleMobs) {
      if (!mob.mesh.visible) {
        if (mob.respawnAt && now >= mob.respawnAt) { mob.mesh.visible = true; mob.respawnAt = 0; }
        continue;
      }
      const mx = mob.homeX + Math.sin(t * 0.7 + mob.phase) * 1.8;
      const mz = mob.homeZ + Math.cos(t * 0.55 + mob.phase) * 1.1;
      mob.mesh.lookAt(mx, mob.mesh.position.y, mz);
      mob.mesh.position.x = mx;
      mob.mesh.position.z = mz;
      animateActor(mob.mesh, t, dt, camera, true);

      if (canTrigger && Math.hypot(this.player.position.x - mx, this.player.position.z - mz) < 1.4) {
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
      if (Math.hypot(this.player.position.x - this.duelPost.x, this.player.position.z - this.duelPost.z) < 1.65) {
        this.lastEncounterTime = now;
        this.player.position.z = this.duelPost.z + 2.4;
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
          } else {
            const sp = roll < 0.65 ? 'deer_winter' : (roll < 0.85 ? 'deer_autumn' : 'deer_spring');
            const isRare = sp === 'deer_spring';
            onEncounter({
              type: 'grass',
              mode: '1v1',
              enemies: [{ speciesId: sp, level: 4 + Math.floor(Math.random() * 2), isRareLv1: isRare }],
              title: isRare ? '草叢暗雷：遇見 ★ Lv.1 初生稀有種！' : '草叢暗雷：野生四季靈鹿出現了！',
            });
          }
        }
      }
    }
  }
}
