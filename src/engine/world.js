import * as THREE from 'three';
import { createMonsterMesh, createPlayerModel, animateActor } from './modelFactory.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.04,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

export class Overworld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.colliders = []; // { x, z, r }
    this.grassZones = []; // { x, z, rx, rz }
    this.visibleMobs = []; // roaming visible encounters
    this.duelPost = null; // 2v2 training arena beacon
    this.tallGrassBlades = [];

    this.player = createPlayerModel();
    this.player.position.set(0, 0, 4.5);
    this.group.add(this.player);

    this.follower = null;
    this.followerPos = new THREE.Vector3(1.1, 0, 5.2);

    this.stepAccum = 0;
    this.lastEncounterTime = 0;

    this._buildDiorama();
    this._spawnVisibleMobs();
  }

  setFollower(speciesId) {
    if (this.follower) this.group.remove(this.follower);
    this.follower = createMonsterMesh(speciesId);
    this.follower.scale.setScalar(0.85);
    this.follower.position.copy(this.followerPos);
    this.group.add(this.follower);
  }

  _buildDiorama() {
    const g = this.group;

    // 1. Stylized Low-Poly Meadow Ground (checkerboard warm-green tiles + cobblestone village road)
    const tileSize = 2.5;
    for (let gx = -6; gx <= 6; gx++) {
      for (let gz = -7; gz <= 6; gz++) {
        const isMainPath = Math.abs(gx) <= 0 && gz >= -5 && gz <= 5;
        const isCrossPath = gz === 0 && gx >= -4 && gx <= 4;
        const isPath = isMainPath || isCrossPath;
        const even = (gx + gz) % 2 === 0;
        const col = isPath
          ? (even ? 0xe5d6b8 : 0xd9c6a3)
          : (even ? 0x8ad167 : 0x7fc65c);
        const tile = new THREE.Mesh(new THREE.BoxGeometry(tileSize, 0.6, tileSize), flatMat(col));
        tile.position.set(gx * tileSize, -0.3, gz * tileSize);
        tile.receiveShadow = true;
        g.add(tile);
      }
    }

    // Diorama earthen cliff base skirt
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(33, 2.8, 36), flatMat(0x8a6548));
    cliff.position.set(0, -1.95, -1.25);
    g.add(cliff);

    // 2. Cozy Timber-Framed Cottages (Style A)
    this._addCottage(-7.5, 3.0, 0.3);
    this._addCottage(7.8, 2.2, -0.35);

    // 3. Low-Poly Trees framing the Spring Village & Meadow
    const treePositions = [
      [-11.5, 6.0, 1.15], [-12.2, 0.5, 1.3], [-10.5, -6.5, 1.2], [-12.0, -11.5, 1.35],
      [11.2, 6.2, 1.2], [12.0, -1.5, 1.25], [10.8, -7.8, 1.15], [11.8, -12.2, 1.3],
      [-5.5, -13.0, 1.25], [5.8, -13.5, 1.3], [-1.8, -14.8, 1.1], [2.4, -15.0, 1.2],
    ];
    for (const [tx, tz, sc] of treePositions) {
      this._addTree(tx, tz, sc);
    }

    // 4. Wooden Fences & Warm Lanterns
    for (const fx of [-4.2, -2.5, 2.5, 4.2]) {
      this._addFence(fx, 8.2);
    }
    this._addLantern(-2.2, 3.6);
    this._addLantern(2.2, -2.4);

    // 5. Interactive Tall Grass Patches (Dark Encounter Zones)
    this._addGrassZone(-5.8, -4.5, 2.8, 2.4);
    this._addGrassZone(6.2, -5.2, 2.8, 2.5);
    this._addGrassZone(-5.5, -10.0, 2.6, 2.2);

    // 6. 2v2 Double-Battle Training Pedestal (Glowing Stone Arena Ring)
    const arena = new THREE.Group();
    arena.position.set(5.5, 0.05, -10.5);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.25, 8), flatMat(0xe2e8f0));
    pad.receiveShadow = true;
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.08, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.16;
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      flatMat(0xfde047, { emissive: 0xf97316, emissiveIntensity: 0.7 })
    );
    beacon.position.y = 1.6;
    arena.add(pad, glowRing, beacon);
    arena.userData.beacon = beacon;
    g.add(arena);
    this.duelPost = { x: 5.5, z: -10.5, r: 2.0, mesh: arena };

    // 7. Distant Four-Season Continent Horizon (Visible with Angle 2 26° Rotatable Camera!)
    // Winter Snow Mountain (NW)
    this._addMountain(-24, -44, 15, 21, 0x7a9cc2, 0xf2f7fc);
    this._addMountain(-11, -50, 12, 16, 0x88a8cc, 0xf2f7fc);
    // Summer Volcano (NE)
    this._addMountain(22, -46, 15, 19, 0x9b6654, 0xf97316);
    // Autumn Golden Hill (East)
    this._addMountain(38, -24, 13, 12, 0xc98a42, 0xe85d35);
    // Fluffy Low-Poly Sky Clouds
    for (const [cx, cy, cz, s] of [[-18, 17, -34, 1.5], [4, 19, -40, 1.8], [24, 16, -30, 1.4], [-30, 15, -14, 1.3]]) {
      this._addCloud(cx, cy, cz, s);
    }
  }

  _addCottage(x, z, rotY = 0) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = rotY;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 3.0), flatMat(0xf5e8cf));
    wall.position.y = 1.25;
    wall.castShadow = true;
    wall.receiveShadow = true;
    c.add(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.05, 2.1, 4), flatMat(0xd66840));
    roof.position.y = 3.5;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    c.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.14), flatMat(0x7c4b2e));
    door.position.set(0, 0.68, 1.5);
    c.add(door);
    for (const wx of [-1.05, 1.05]) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.58, 0.12),
        flatMat(0xffd773, { emissive: 0xffae26, emissiveIntensity: 0.45 })
      );
      win.position.set(wx, 1.35, 1.5);
      c.add(win);
    }
    this.group.add(c);
    this.colliders.push({ x, z, r: 2.3 });
  }

  _addTree(x, z, s = 1) {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.3 * s, 1.4 * s, 6), flatMat(0x8b5a3c));
    trunk.position.y = 0.7 * s;
    trunk.castShadow = true;
    t.add(trunk);
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15 * s, 0), flatMat(0x5eb857));
    c1.position.y = 2.0 * s;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.82 * s, 0), flatMat(0x79d166));
    c2.position.set(0.35 * s, 2.75 * s, 0.2 * s);
    c2.castShadow = true;
    t.add(c1, c2);
    this.group.add(t);
    this.colliders.push({ x, z, r: 0.75 * s });
  }

  _addFence(x, z) {
    const f = new THREE.Group();
    f.position.set(x, 0, z);
    for (const px of [-0.6, 0.6]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), flatMat(0x9b6b43));
      p.position.set(px, 0.42, 0);
      p.castShadow = true;
      f.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.1), flatMat(0xb07d4f));
    bar.position.y = 0.58;
    f.add(bar);
    this.group.add(f);
  }

  _addLantern(x, z) {
    const l = new THREE.Group();
    l.position.set(x, 0, z);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), flatMat(0x6e472b));
    post.position.y = 0.95;
    post.castShadow = true;
    const lamp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      flatMat(0xffe07d, { emissive: 0xffb703, emissiveIntensity: 0.8 })
    );
    lamp.position.y = 2.0;
    l.add(post, lamp);
    this.group.add(l);
  }

  _addGrassZone(x, z, rx, rz) {
    this.grassZones.push({ x, z, rx, rz });
    // Darker rich meadow base patch
    const pad = new THREE.Mesh(new THREE.BoxGeometry(rx * 2, 0.08, rz * 2), flatMat(0x52a648));
    pad.position.set(x, 0.02, z);
    pad.receiveShadow = true;
    this.group.add(pad);

    const bladeMat = flatMat(0x3f963d);
    for (let i = 0; i < 24; i++) {
      const bx = x + (Math.random() - 0.5) * (rx * 1.85);
      const bz = z + (Math.random() - 0.5) * (rz * 1.85);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.72, 4), bladeMat);
      blade.position.set(bx, 0.36, bz);
      blade.rotation.y = Math.random() * Math.PI;
      this.group.add(blade);
      this.tallGrassBlades.push({ mesh: blade, phase: Math.random() * 6.28 });
    }
  }

  _addMountain(x, z, r, h, baseCol, capCol) {
    const m = new THREE.Group();
    m.position.set(x, -1, z);
    const base = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), flatMat(baseCol));
    base.position.y = h / 2;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 5), flatMat(capCol));
    cap.position.y = h * 0.79;
    m.add(base, cap);
    this.group.add(m);
  }

  _addCloud(x, y, z, s) {
    const c = new THREE.Group();
    c.position.set(x, y, z);
    const m = flatMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.18 });
    for (const [ox, oy, r] of [[0, 0, 1.4], [-1.3, -0.25, 1.0], [1.35, -0.2, 1.05]]) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 0), m);
      puff.position.set(ox * s, oy * s, 0);
      c.add(puff);
    }
    this.group.add(c);
  }

  _spawnVisibleMobs() {
    // 1. Visible Rare Lv.1 Spring Spirit Fawn (Golden Starlight Halo!)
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

    // 2. Visible Roaming Dusk Moth near northern grove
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
    // Sway tall grass
    for (const b of this.tallGrassBlades) {
      b.mesh.rotation.z = Math.sin(t * 2.3 + b.phase) * 0.1;
    }
    // Spin 2v2 Duel Beacon
    if (this.duelPost?.mesh?.userData?.beacon) {
      this.duelPost.mesh.userData.beacon.rotation.y = t * 1.8;
      this.duelPost.mesh.userData.beacon.position.y = 1.6 + Math.sin(t * 3.0) * 0.18;
    }

    // Move Player relative to Camera Yaw
    let ix = 0, iz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) iz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iz += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;

    const moving = ix !== 0 || iz !== 0;
    if (moving) {
      const len = Math.hypot(ix, iz);
      ix /= len;
      iz /= len;
      const sin = Math.sin(cameraYaw);
      const cos = Math.cos(cameraYaw);
      const wx = ix * cos + iz * sin;
      const wz = -ix * sin + iz * cos;
      const speed = 5.6 * dt;
      const nx = Math.max(-13.5, Math.min(13.5, this.player.position.x + wx * speed));
      const nz = Math.max(-15.0, Math.min(11.0, this.player.position.z + wz * speed));

      let blocked = false;
      for (const c of this.colliders) {
        if (Math.hypot(nx - c.x, nz - c.z) < c.r + 0.45) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        this.player.position.x = nx;
        this.player.position.z = nz;
        this.stepAccum += speed;
      }
      const targetRot = Math.atan2(wx, wz);
      this.player.rotation.y = targetRot;
      this.player.position.y = Math.abs(Math.sin(t * 11)) * 0.12;
    } else {
      this.player.position.y *= 0.85;
    }

    // Follower smoothly trots behind player
    if (this.follower) {
      const desired = new THREE.Vector3(
        this.player.position.x - Math.sin(this.player.rotation.y) * 1.45,
        0,
        this.player.position.z - Math.cos(this.player.rotation.y) * 1.45
      );
      const dist = this.followerPos.distanceTo(desired);
      if (dist > 0.15) {
        this.followerPos.lerp(desired, Math.min(1, dt * 6));
        this.follower.lookAt(this.player.position.x, this.follower.position.y, this.player.position.z);
      }
      this.follower.position.x = this.followerPos.x;
      this.follower.position.z = this.followerPos.z;
      animateActor(this.follower, t, moving ? 1.5 : 0.7);
    }

    // Roam visible mobs & check collision
    const now = performance.now();
    const canTrigger = now - this.lastEncounterTime > 2600;

    for (const mob of this.visibleMobs) {
      if (!mob.mesh.visible) {
        if (mob.respawnAt && now >= mob.respawnAt) {
          mob.mesh.visible = true;
          mob.respawnAt = 0;
        }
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

    // Check 2v2 Training Beacon collision
    if (canTrigger && this.duelPost) {
      const d = Math.hypot(this.player.position.x - this.duelPost.x, this.player.position.z - this.duelPost.z);
      if (d < 1.65) {
        this.lastEncounterTime = now;
        // Nudge player slightly south so leaving battle doesn't immediately re-trigger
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

    // Check Tall Grass Dark Encounter!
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
