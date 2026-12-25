import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const glbAssetCache = new Map(); // path -> Promise<{ scene, animations }>
const texCache = new Map();

// Full 3D Skeletal Rigged & Animated CC0 Actors (Zero manual upload needed!)
const QUATERNIUS_QUAD_CLIPS = {
  idle: 'AnimalArmature|Idle',
  walk: 'AnimalArmature|Gallop',
  attack: 'AnimalArmature|Attack',
  hit: 'AnimalArmature|Idle_HitReact_Left',
  faint: 'AnimalArmature|Death',
};

const QUATERNIUS_DEER_CLIPS = {
  idle: 'AnimalArmature|Idle',
  walk: 'AnimalArmature|Gallop',
  attack: 'AnimalArmature|Attack_Headbutt',
  hit: 'AnimalArmature|Idle_HitReact_Left',
  faint: 'AnimalArmature|Death',
};

export const RIGGED_ACTORS = {
  player: {
    path: './assets/cc0/hero_mage.glb',
    height: 1.56,
    shadowSize: 1.12,
    clips: {
      idle: 'Idle',
      walk: 'Running_A',
      attack: 'Spellcast_Shoot',
      hit: 'Hit_A',
      faint: 'Death_A',
      cheer: 'Cheer',
    },
  },
  sprout_rabbit: {
    path: './assets/cc0/anim_alpaca.glb',
    height: 1.32,
    shadowSize: 1.25,
    tint: 0xd9f99d,
    tintMix: 0.30,
    auraColor: 0x4ade80,
    clips: QUATERNIUS_DEER_CLIPS,
  },
  flame_fox: {
    path: './assets/cc0/anim_fox.glb',
    height: 1.24,
    shadowSize: 1.22,
    tint: 0xff7a2f,
    tintMix: 0.16,
    auraColor: 0xff6b2b,
    clips: QUATERNIUS_QUAD_CLIPS,
  },
  thunder_squirrel: {
    path: './assets/cc0/anim_shiba.glb',
    height: 1.20,
    shadowSize: 1.18,
    tint: 0xfde047,
    tintMix: 0.24,
    auraColor: 0xfacc15,
    clips: QUATERNIUS_QUAD_CLIPS,
  },
  frost_penguin: {
    path: './assets/cc0/anim_dragon.glb',
    height: 1.52,
    shadowSize: 1.35,
    tint: 0x7dd3fc,
    tintMix: 0.56,
    auraColor: 0x38bdf8,
    clips: {
      idle: 'Idle',
      walk: 'Idle',
      attack: 'DragonArmature|DragonArmature|Dragon_Attack2',
      hit: 'DragonArmature|DragonArmature|Dragon_Hit',
      faint: 'Death_A',
    },
  },
  deer_spring: {
    path: './assets/cc0/anim_stag.glb',
    height: 1.82,
    shadowSize: 1.48,
    tint: 0xffc2de,
    tintMix: 0.42,
    auraColor: 0xff94c2,
    clips: QUATERNIUS_DEER_CLIPS,
  },
  deer_summer: {
    path: './assets/cc0/anim_stag.glb',
    height: 1.82,
    shadowSize: 1.48,
    tint: 0xff7838,
    tintMix: 0.44,
    auraColor: 0xff7828,
    clips: QUATERNIUS_DEER_CLIPS,
  },
  deer_autumn: {
    path: './assets/cc0/anim_deer.glb',
    height: 1.72,
    shadowSize: 1.42,
    tint: 0xea7a22,
    tintMix: 0.34,
    auraColor: 0xf59e0b,
    clips: QUATERNIUS_DEER_CLIPS,
  },
  deer_winter: {
    path: './assets/cc0/anim_stag.glb',
    height: 1.82,
    shadowSize: 1.48,
    tint: 0xbbe6ff,
    tintMix: 0.52,
    auraColor: 0x7dd3fc,
    clips: QUATERNIUS_DEER_CLIPS,
  },
  dew_slime: {
    path: './assets/cc0/anim_slime.glb',
    height: 1.02,
    shadowSize: 1.15,
    tint: 0x38bdf8,
    tintMix: 0.48,
    auraColor: 0x38bdf8,
    clips: {
      idle: 'Idle',
      walk: 'Running_A',
      attack: '2H_Melee_Attack_Chop',
      hit: 'Idle',
      faint: 'Death_A',
    },
  },
  dusk_moth: {
    path: './assets/cc0/anim_bat.glb',
    height: 1.32,
    shadowSize: 1.15,
    tint: 0xa78bfa,
    tintMix: 0.35,
    auraColor: 0xa855f7,
    clips: {
      idle: 'Idle',
      walk: 'Idle',
      attack: 'BatArmature|BatArmature|Bat_Attack2',
      hit: 'BatArmature|BatArmature|Bat_Hit',
      faint: 'Death_A',
    },
  },
  pond_frog: {
    path: './assets/cc0/anim_frog.glb',
    height: 0.62,
    shadowSize: 0.72,
    clips: {
      idle: 'FrogArmature|Frog_Idle',
      walk: 'FrogArmature|Frog_Jump',
      attack: 'FrogArmature|Frog_Attack',
      hit: 'FrogArmature|Frog_Idle',
      faint: 'FrogArmature|Frog_Death',
    },
  },
};

// Detailed Medieval Village & Four-Season Nature CC0 Models
export const SCENERY_MODELS = {
  inn:         './assets/cc0/v_inn.glb',
  house1:      './assets/cc0/v_house1.glb',
  house2:      './assets/cc0/v_house2.glb',
  mill:        './assets/cc0/v_mill.glb',
  well:        './assets/cc0/v_well.glb',
  gazebo:      './assets/cc0/v_gazebo.glb',
  market:      './assets/cc0/v_market.glb',
  bonfire:     './assets/cc0/v_bonfire.glb',
  bench:       './assets/cc0/v_bench.glb',
  fence:       './assets/cc0/v_fence.glb',
  cart:        './assets/cc0/v_cart.glb',
  barrel:      './assets/cc0/v_barrel.glb',
  tree1:       './assets/cc0/n_tree1.glb',
  tree3:       './assets/cc0/n_tree3.glb',
  birch:       './assets/cc0/n_birch.glb',
  willow:      './assets/cc0/n_willow.glb',
  tree_autumn: './assets/cc0/n_tree_autumn.glb',
  pine_snow:   './assets/cc0/n_pine_snow.glb',
  bush:        './assets/cc0/n_bush.glb',
  bush_berry:  './assets/cc0/n_bush_berry.glb',
  flowers:     './assets/cc0/n_flowers.glb',
  grass:       './assets/cc0/n_grass.glb',
  grass2:      './assets/cc0/n_grass2.glb',
  rock1:       './assets/cc0/n_rock_moss1.glb',
  rock3:       './assets/cc0/n_rock_moss3.glb',
  stump:       './assets/cc0/n_stump.glb',
  log:         './assets/cc0/n_log.glb',
  lilypad:     './assets/cc0/n_lilypad.glb',
};

export function loadTextureCached(path) {
  if (!texCache.has(path)) {
    const t = texLoader.load(path);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    texCache.set(path, t);
  }
  return texCache.get(path);
}

export function loadGlbAsset(path) {
  if (!glbAssetCache.has(path)) {
    const p = new Promise((resolve) => {
      gltfLoader.load(
        path,
        (gltf) => {
          gltf.scene.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              child.frustumCulled = false;
            }
          });
          resolve({ scene: gltf.scene, animations: gltf.animations || [] });
        },
        undefined,
        () => resolve(null)
      );
    });
    glbAssetCache.set(path, p);
  }
  return glbAssetCache.get(path);
}

function resolveClip(clips, stateName, explicitMap = null) {
  if (!clips || !clips.length) return null;
  if (explicitMap && explicitMap[stateName]) {
    const exact = clips.find((c) => c.name === explicitMap[stateName]);
    if (exact) return exact;
  }
  const patterns = {
    idle:   [/^idle$/i, /\|idle$/i, /idle/i, /stand/i],
    walk:   [/running_a/i, /gallop$/i, /walk/i, /jump/i, /run/i],
    attack: [/spellcast_shoot/i, /attack/i, /chop/i, /bite/i],
    hit:    [/hit_a/i, /hitreact/i, /hit/i, /hurt/i],
    faint:  [/^death_a$/i, /death/i, /die/i],
    cheer:  [/cheer/i, /idle/i],
  };
  for (const rx of (patterns[stateName] || [])) {
    const found = clips.find((c) => rx.test(c.name || ''));
    if (found) return found;
  }
  return clips[0];
}

function applySeasonalTintAndSmooth(cloned, tintHex, tintMix) {
  const tintCol = tintHex != null ? new THREE.Color(tintHex) : null;
  cloned.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.frustumCulled = false;

    const cloneMat = (m) => {
      const mat = m.clone();
      if (tintCol && mat.color) {
        mat.color.lerp(tintCol, tintMix ?? 0.25);
      }
      if ('roughness' in mat) mat.roughness = Math.min(0.85, Math.max(0.35, mat.roughness ?? 0.65));
      if ('metalness' in mat) mat.metalness = Math.min(0.25, mat.metalness ?? 0.05);
      return mat;
    };
    child.material = Array.isArray(child.material)
      ? child.material.map(cloneMat)
      : (child.material ? cloneMat(child.material) : child.material);
  });
}

function attachAuraParticles(root, auraHex, height) {
  if (!auraHex) return;
  const col = new THREE.Color(auraHex);
  // Boost slightly above 1.0 so UnrealBloomPass makes elemental motes softly glow!
  const hdrCol = new THREE.Color(col.r * 1.65, col.g * 1.65, col.b * 1.65);
  const mat = new THREE.MeshBasicMaterial({ color: hdrCol, transparent: true, opacity: 0.85 });
  const geo = new THREE.SphereGeometry(0.055, 8, 6);
  const auraGroup = new THREE.Group();
  const motes = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(geo, mat);
    const angle = (i / 6) * Math.PI * 2;
    const rad = 0.42 + (i % 2) * 0.16;
    const baseY = height * (0.28 + (i % 3) * 0.24);
    m.position.set(Math.cos(angle) * rad, baseY, Math.sin(angle) * rad);
    auraGroup.add(m);
    motes.push({ mesh: m, angle, rad, baseY, speed: 1.4 + (i % 3) * 0.4 });
  }
  root.add(auraGroup);
  root.userData.auraMotes = motes;
}

function mountRiggedActor(root, asset, spec) {
  const cloned = SkeletonUtils.clone(asset.scene);
  applySeasonalTintAndSmooth(cloned, spec.tint, spec.tintMix);

  const wrapper = new THREE.Group();
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = (spec.height || 1.45) / Math.max(size.y, 0.001);
  cloned.scale.multiplyScalar(scale);
  cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  root.add(wrapper);

  const mixer = new THREE.AnimationMixer(cloned);
  const clips = asset.animations || [];
  const actions = {};
  for (const st of ['idle', 'walk', 'attack', 'hit', 'faint', 'cheer']) {
    const clip = resolveClip(clips, st, spec.clips);
    if (clip) {
      const act = mixer.clipAction(clip);
      if (st === 'attack' || st === 'hit' || st === 'faint' || st === 'cheer') {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = (st === 'faint');
      }
      actions[st] = act;
    }
  }

  let currentAction = null;
  let currentState = null;

  const playState = (stateName, forceRestart = false) => {
    const next = actions[stateName] || actions.idle;
    if (!next) return;
    if (currentState === 'faint' && stateName !== 'faint' && !forceRestart) return;
    if (currentState === stateName && !forceRestart) return;
    const prev = currentAction;
    currentState = stateName;
    currentAction = next;
    next.reset().fadeIn(0.18).play();
    if (prev && prev !== next) prev.fadeOut(0.18);

    if (stateName === 'attack' || stateName === 'hit' || stateName === 'cheer') {
      const onFinish = (ev) => {
        if (ev.action === next) {
          mixer.removeEventListener('finished', onFinish);
          if (currentState === stateName) playState('idle', true);
        }
      };
      mixer.addEventListener('finished', onFinish);
    }
  };

  if (actions.idle) playState('idle', true);

  root.userData.isRigged3D = true;
  root.userData.mixer = mixer;
  root.userData.playAnim = playState;
  root.userData.currentState = () => currentState;

  if (root.userData._pendingState) {
    playState(root.userData._pendingState, true);
    root.userData._pendingState = null;
  }
}

export function createSceneryModel(key, targetHeight = 2.0, onLoaded = null) {
  const root = new THREE.Group();
  const path = SCENERY_MODELS[key];
  if (path) {
    loadGlbAsset(path).then((asset) => {
      if (!asset) return;
      const cloned = asset.scene.clone(true);
      cloned.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
      const holder = new THREE.Group();
      holder.add(cloned);
      holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const scale = targetHeight / Math.max(size.y, 0.001);
      cloned.scale.multiplyScalar(scale);
      cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      root.add(holder);
      if (onLoaded) onLoaded(cloned, root);
    });
  }
  return root;
}

export function preloadVfxAssets() {
  [
    './assets/textures/magic_seal_mandala.png',
    './assets/textures/seal_card.png',
    './assets/textures/vfx_grass.png',
    './assets/textures/vfx_fire.png',
    './assets/textures/vfx_thunder.png',
    './assets/textures/vfx_ice.png',
    './assets/textures/vfx_wind_earth.png',
    './assets/textures/vfx_light_dark.png',
  ].forEach((p) => loadTextureCached(p));
}

let contactShadowTex = null;
function getContactShadowTex() {
  if (contactShadowTex) return contactShadowTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  g.addColorStop(0, 'rgba(18, 34, 16, 0.45)');
  g.addColorStop(0.6, 'rgba(18, 34, 16, 0.20)');
  g.addColorStop(1, 'rgba(18, 34, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  contactShadowTex = new THREE.CanvasTexture(c);
  return contactShadowTex;
}

export function createPlayerModel() {
  return createMonsterMesh('player', { isRareLv1: false });
}

export function createMonsterMesh(speciesId, { isRareLv1 = false } = {}) {
  const spec = RIGGED_ACTORS[speciesId] || RIGGED_ACTORS.dew_slime;
  const root = new THREE.Group();
  root.userData = {
    speciesId,
    baseHeight: spec.height || 1.4,
    isRigged3D: false,
  };

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.shadowSize || 1.35, spec.shadowSize || 1.35),
    new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  if (spec.auraColor) {
    attachAuraParticles(root, spec.auraColor, spec.height || 1.4);
  }

  if (isRareLv1) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.036, 14, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.5) })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, (spec.height || 1.6) + 0.28, 0);
    root.add(halo);
    root.userData.halo = halo;
  }

  loadGlbAsset(spec.path).then((asset) => {
    if (asset) mountRiggedActor(root, asset, spec);
  });

  return root;
}

export function triggerActorAction(mesh, actionName, targetPos = null) {
  if (!mesh) return;
  const ud = mesh.userData || {};
  if (ud.isRigged3D && ud.playAnim) {
    ud.playAnim(actionName, true);
  } else {
    ud._pendingState = actionName;
  }

  if (actionName === 'attack' && targetPos) {
    const start = mesh.position.clone();
    const dir = targetPos.clone().sub(start).multiplyScalar(0.34);
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / 380);
      const bump = Math.sin(p * Math.PI);
      mesh.position.x = start.x + dir.x * bump;
      mesh.position.z = start.z + dir.z * bump;
      mesh.position.y = bump * 0.22;
      if (p < 1) requestAnimationFrame(step);
      else mesh.position.copy(start);
    };
    requestAnimationFrame(step);
  } else if (actionName === 'hit') {
    flashHit(mesh);
    const start = mesh.position.clone();
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / 260);
      const shake = Math.sin(p * Math.PI * 5) * (1 - p) * 0.18;
      mesh.position.x = start.x + shake;
      if (p < 1) requestAnimationFrame(step);
      else mesh.position.copy(start);
    };
    requestAnimationFrame(step);
  }
}

export function flashHit(mesh) {
  if (!mesh) return;
  mesh.traverse((c) => {
    if (c.isMesh && c.material && c.material.emissive) {
      const origHex = c.material.emissive.getHex();
      const origInt = c.material.emissiveIntensity;
      c.material.emissive.setHex(0xffffff);
      c.material.emissiveIntensity = 0.78;
      setTimeout(() => {
        if (c.material && c.material.emissive) {
          c.material.emissive.setHex(origHex);
          c.material.emissiveIntensity = origInt;
        }
      }, 130);
    }
  });
}

export function animateActor(mesh, t, dt = 0.016, _camera = null, isMoving = false) {
  if (!mesh) return;
  const ud = mesh.userData || {};

  if (ud.isRigged3D && ud.mixer) {
    ud.mixer.update(dt);
    if (ud.playAnim) {
      const cur = ud.currentState ? ud.currentState() : null;
      if (cur !== 'attack' && cur !== 'hit' && cur !== 'faint' && cur !== 'cheer') {
        if (isMoving) ud.playAnim('walk');
        else if (ud._wasMoving) ud.playAnim('idle');
      }
    }
    ud._wasMoving = isMoving;
  }

  if (ud.auraMotes) {
    for (const m of ud.auraMotes) {
      const a = m.angle + t * m.speed;
      m.mesh.position.x = Math.cos(a) * m.rad;
      m.mesh.position.z = Math.sin(a) * m.rad;
      m.mesh.position.y = m.baseY + Math.sin(t * 2.6 + m.angle) * 0.14;
    }
  }

  if (ud.halo) {
    ud.halo.rotation.z = t * 2.2;
    ud.halo.position.y = (ud.baseHeight || 1.6) + 0.28 + Math.sin(t * 3.6) * 0.07;
  }
}
