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

// Generate a soft painterly meadow canvas texture so the ground has warm dappled richness with zero hard grid seams!
function createMeadowTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 30, 256, 256, 340);
  g.addColorStop(0, '#96dc6c');
  g.addColorStop(0.65, '#82cb5c');
  g.addColorStop(1, '#6eb84e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // Subtle organic dappled sunlit grass blobs
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 10 + Math.random() * 28;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(176, 236, 118, 0.18)' : 'rgba(84, 158, 62, 0.14)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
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

    this.player = createPlayerModel();
    this.player.position.set(0, 0, 4.8);
    this.group.add(this.player);

    this.follower = null;
    this.followerPos = new THREE.Vector3(1.15, 0, 5.4);

    this.stepAccum = 0;
    this.lastEncounterTime = 0;

    this._buildDiorama();
    this._spawnVisibleMobs();
  }

  setFollower(speciesId) {
    if (this.follower) this.group.remove(this.follower);
    this.follower = createMonsterMesh(speciesId);
    this.follower.scale.setScalar(0.86);
    this.follower.position.copy(this.followerPos);
    this.group.add(this.follower);
  }

  _buildDiorama() {
    const g = this.group;

    // 1. Silky Smooth Rounded Storybook Island Meadow (48-segment curved edge, ZERO blocky square cliffs!)
    const meadowTex = createMeadowTexture();
    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(18.5, 17.8, 1.2, 48),
      new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.78, metalness: 0.02 })
    );
    islandTop.position.set(0, -0.6, -1.5);
    islandTop.receiveShadow = true;
    g.add(islandTop);

    const earthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(17.7, 15.0, 2.6, 48),
      smoothMat(0x8f6b4e, { roughness: 0.85 })
    );
    earthBase.position.set(0, -2.5, -1.5);
    g.add(earthBase);

    // Rounded Warm Cobblestone Village Path Stones (smooth flat pebbles!)
    const stoneMatA = smoothMat(0xe8dac0, { roughness: 0.72 });
    const stoneMatB = smoothMat(0xdbc8a6, { roughness: 0.74 });
    const addStone = (x, z, rx, rz, rot = 0, alt = false) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), alt ? stoneMatB : stoneMatA);
      s.scale.set(rx, 0.06, rz);
      s.position.set(x, 0.015, z);
      s.rotation.y = rot;
      s.receiveShadow = true;
      g.add(s);
    };
    for (let z = 8.5; z >= -10.5; z -= 1.25) {
      addStone(-0.48 + Math.sin(z * 0.7) * 0.14, z, 0.62, 0.46, z * 0.3, false);
      addStone( 0.52 + Math.cos(z * 0.7) * 0.14, z - 0.45, 0.56, 0.44, -z * 0.25, true);
    }
    for (let x = -6.0; x <= 6.0; x += 1.35) {
      if (Math.abs(x) < 1.1) continue;
      addStone(x, 0.15 + Math.sin(x) * 0.18, 0.56, 0.44, x * 0.2, x > 0);
    }

    // 2. High-Craft Blender Storybook Cottages (`cottage.glb`)
    this._placeCottage(-7.2, 3.0, 0.38);
    this._placeCottage(7.4, 2.4, -0.42);

    // 3. High-Craft Blender Lush Cloud-Canopy Oak Trees (`oak_tree.glb`)
    const treeSpecs = [
      [-11.6, 5.5, 1.15, 0.4], [-12.5, -0.8, 1.25, 1.2], [-10.8, -7.2, 1.18, 2.1], [-8.8, -12.0, 1.30, 0.8],
      [ 11.4, 5.8, 1.18, 1.8], [ 12.2, -1.8, 1.22, 0.2], [ 10.6, -8.2, 1.12, 2.8], [ 8.5, -12.4, 1.28, 1.1],
      [ -3.4, -14.8, 1.16, 0.5], [ 2.6, -15.0, 1.22, 2.4],
    ];
    for (const [tx, tz, sc, rot] of treeSpecs) {
      const tree = createSceneryPlaceholder('oak_tree', sc);
      tree.position.set(tx, 0, tz);
      tree.rotation.y = rot;
      g.add(tree);
      this.colliders.push({ x: tx, z: tz, r: 0.9 * sc });
    }

    // 4. High-Craft Blender Curved Lanterns (`lantern.glb`) with Real Warm Point Lights!
    this._placeLantern(-2.2, 3.8, 0.3);
    this._placeLantern(2.2, -2.2, -2.5);

    // 5. High-Craft Blender Mossy Meadow Boulders & Wildflowers (`meadow_rock.glb`)
    for (const [rx, rz, sc, rot] of [[-4.2, 6.2, 1.0, 0.5], [4.5, 6.0, 0.9, 2.1], [-9.2, -3.5, 1.2, 1.2], [9.4, -4.2, 1.1, 3.0], [-1.8, -11.5, 1.05, 0.8]]) {
      const rock = createSceneryPlaceholder('meadow_rock', sc);
      rock.position.set(rx, 0, rz);
      rock.rotation.y = rot;
      g.add(rock);
    }

    // 6. Smooth Rounded Wooden Fences
    for (const fx of [-4.2, -2.5, 2.5, 4.2]) {
      this._addSmoothFence(fx, 8.6);
    }

    // 7. Interactive Lush Curved Tall Grass Patches (Dark Encounter Zones)
    this._addGrassZone(-5.8, -4.5, 2.8, 2.4);
    this._addGrassZone(6.2, -5.2, 2.8, 2.5);
    this._addGrassZone(-5.5, -10.0, 2.6, 2.2);

    // 8. Smooth Glowing 2v2 Double-Battle Arena Beacon (NE)
    const arena = new THREE.Group();
    arena.position.set(5.4, 0.04, -10.4);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.24, 32), smoothMat(0xf1f5f9, { roughness: 0.45 }));
    pad.receiveShadow = true;
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.08, 14, 42),
      smoothMat(0xf97316, { emissive: 0xf97316, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.16;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 22, 16),
      smoothMat(0xfde047, { emissive: 0xf97316, emissiveIntensity: 0.9, roughness: 0.12 })
    );
    beacon.scale.set(0.85, 1.25, 0.85);
    beacon.position.y = 1.6;
    arena.add(pad, glowRing, beacon);
    arena.userData.beacon = beacon;
    g.add(arena);
    this.duelPost = { x: 5.4, z: -10.4, r: 2.0, mesh: arena };

    // 9. Smooth Distant Four-Season Horizon Peaks & Fluffy Rounded Clouds (ZERO jagged cones!)
    this._addSmoothMountain(-24, -46, 16, 21, 0x82a4c9, 0xf5f9fe);
    this._addSmoothMountain(-10, -52, 13, 16, 0x90b0d2, 0xf5f9fe);
    this._addSmoothMountain(22, -48, 16, 19, 0xa4715d, 0xf97316);
    this._addSmoothMountain(38, -26, 14, 12, 0xcf9148, 0xe8643a);
    for (const [cx, cy, cz, s] of [[-18, 17, -34, 1.5], [4, 19, -40, 1.85], [24, 16, -30, 1.45], [-30, 15, -14, 1.35]]) {
      this._addSmoothCloud(cx, cy, cz, s);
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
    const warmLight = new THREE.PointLight(0xffd27d, 2.2, 8.5);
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
      p.position.set(px, 0.42, 0);
      p.castShadow = true;
      f.add(p);
    }
    const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 1.36, 6, 12), barMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 0.56;
    f.add(bar);
    this.group.add(f);
  }

  _addGrassZone(x, z, rx, rz) {
    this.grassZones.push({ x, z, rx, rz });
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(rx, rx * 1.04, 0.08, 28),
      smoothMat(0x55ab48, { roughness: 0.82 })
    );
    pad.scale.set(1, 1, rz / rx);
    pad.position.set(x, 0.02, z);
    pad.receiveShadow = true;
    this.group.add(pad);

    const bladeMat = smoothMat(0x3f983c, { roughness: 0.62 });
    const bladeGeo = new THREE.CapsuleGeometry(0.075, 0.55, 5, 10);
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * 0.88;
      const bx = x + Math.cos(a) * rx * dist;
      const bz = z + Math.sin(a) * rz * dist;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.set(bx, 0.28, bz);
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
    const rareDeer = createMonsterMesh('deer_spring', { isRareLv1: true });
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

    const moth = createMonsterMesh('dusk_moth');
    moth.position.set(-7.2, 0, -9.8);
    this.group.add(moth);
    this.visibleMobs.push({
      id: 'visible_moth',
      speciesId: 'dusk_moth',
      level: 5,
      isRareLv1: false,
      mode: '1v1',
      label: 'Lv.5 幽夜小蛾（明雷）',
      mesh: moth,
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

  update(dt, t, keys, cameraYaw, onEncounter) {
    for (const b of this.tallGrassBlades) {
      b.mesh.rotation.z = Math.sin(t * 2.3 + b.phase) * 0.12;
    }
    if (this.duelPost?.mesh?.userData?.beacon) {
      this.duelPost.mesh.userData.beacon.rotation.y = t * 1.8;
      this.duelPost.mesh.userData.beacon.position.y = 1.6 + Math.sin(t * 3.0) * 0.18;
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

    if (this.follower) {
      const desired = new THREE.Vector3(
        this.player.position.x - Math.sin(this.player.rotation.y) * 1.48,
        0,
        this.player.position.z - Math.cos(this.player.rotation.y) * 1.48
      );
      if (this.followerPos.distanceTo(desired) > 0.15) {
        this.followerPos.lerp(desired, Math.min(1, dt * 6));
        this.follower.lookAt(this.player.position.x, this.follower.position.y, this.player.position.z);
      }
      this.follower.position.x = this.followerPos.x;
      this.follower.position.z = this.followerPos.z;
      animateActor(this.follower, t, moving ? 1.5 : 0.7);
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
      animateActor(mob.mesh, t);

      if (canTrigger && Math.hypot(this.player.position.x - mx, this.player.position.z - mz) < 1.35) {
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
          if (roll < 0.25) {
            onEncounter({
              type: 'grass',
              mode: '2v2',
              enemies: [
                { speciesId: 'dew_slime', level: 4, isRareLv1: false },
                { speciesId: 'dusk_moth', level: 5, isRareLv1: false },
              ],
              title: '草叢暗雷：野生雙打遭遇！',
            });
          } else {
            const sp = roll < 0.65 ? 'dew_slime' : (roll < 0.88 ? 'dusk_moth' : 'deer_spring');
            const isRare = sp === 'deer_spring' && Math.random() < 0.5;
            onEncounter({
              type: 'grass',
              mode: '1v1',
              enemies: [{ speciesId: sp, level: 4 + Math.floor(Math.random() * 2), isRareLv1: isRare }],
              title: isRare ? '草叢暗雷：遇見 ★ Lv.1 初生稀有種！' : '草叢暗雷：野生怪獸出現了！',
            });
          }
        }
      }
    }
  }
}
