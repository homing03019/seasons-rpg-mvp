import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const glbAssetCache = new Map(); // path -> Promise<{ scene, animations }>
const texCache = new Map();

// Runtime overrides loaded via Drag-and-Drop / File Picker ("載入 Tripo .glb 即時試播")
const runtimeTripoOverrides = new Map(); // speciesId -> { scene, animations, fileName }

// Optional permanent Tripo rigged+animated GLB paths in assets/models/
const TRIPO_RIGGED_PATHS = {
  player:           { path: './assets/models/tripo_player.glb',           height: 1.45 },
  sprout_rabbit:    { path: './assets/models/tripo_sprout_rabbit.glb',    height: 1.40 },
  flame_fox:        { path: './assets/models/tripo_flame_fox.glb',        height: 1.35 },
  thunder_squirrel: { path: './assets/models/tripo_thunder_squirrel.glb', height: 1.38 },
  frost_penguin:    { path: './assets/models/tripo_frost_penguin.glb',    height: 1.38 },
  deer_spring:      { path: './assets/models/tripo_deer_spring.glb',      height: 1.70 },
  deer_summer:      { path: './assets/models/tripo_deer_summer.glb',      height: 1.70 },
  deer_autumn:      { path: './assets/models/tripo_deer_autumn.glb',      height: 1.70 },
  deer_winter:      { path: './assets/models/tripo_deer_winter.glb',      height: 1.70 },
};

// Crisp HD-2.5D fallback sprites for creatures that don't have a Tripo .glb yet
const CREATURE_SPRITES = {
  sprout_rabbit:    { path: './assets/sprites/sprout_rabbit.png',    size: 1.75, flipForAlly: false },
  flame_fox:        { path: './assets/sprites/flame_fox.png',        size: 1.85, flipForAlly: false },
  thunder_squirrel: { path: './assets/sprites/thunder_squirrel.png', size: 1.78, flipForAlly: false },
  frost_penguin:    { path: './assets/sprites/frost_penguin.png',    size: 1.75, flipForAlly: false },
  deer_spring:      { path: './assets/sprites/deer_spring.png',      size: 2.05, flipForAlly: true },
  deer_summer:      { path: './assets/sprites/deer_summer.png',      size: 2.05, flipForAlly: true },
  deer_autumn:      { path: './assets/sprites/deer_autumn.png',      size: 2.05, flipForAlly: true },
  deer_winter:      { path: './assets/sprites/deer_winter.png',      size: 2.05, flipForAlly: true },
};

const SCENERY_MODELS = {
  player:      './assets/models/player.glb',
  cottage:     './assets/models/cottage.glb',
  oak_tree:    './assets/models/oak_tree.glb',
  lantern:     './assets/models/lantern.glb',
  meadow_rock: './assets/models/meadow_rock.glb',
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
              child.frustumCulled = false; // prevents SkinnedMesh clipping during animations!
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

// Parse a user-selected local Tripo .glb File (ArrayBuffer) directly in browser!
export async function registerRuntimeTripoGlb(speciesId, file) {
  const buf = await file.arrayBuffer();
  return new Promise((resolve, reject) => {
    gltfLoader.parse(
      buf,
      '',
      (gltf) => {
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            child.frustumCulled = false;
          }
        });
        const asset = {
          scene: gltf.scene,
          animations: gltf.animations || [],
          fileName: file.name,
        };
        runtimeTripoOverrides.set(speciesId, asset);
        resolve({
          speciesId,
          fileName: file.name,
          clips: asset.animations.map((c) => c.name || 'UnnamedClip'),
        });
      },
      (err) => reject(err)
    );
  });
}

export function getRuntimeTripoInfo(speciesId) {
  return runtimeTripoOverrides.get(speciesId) || null;
}

// Fuzzy-match Tripo/Mixamo/glTF clip names to standard game states
function resolveClipByState(clips, stateName) {
  if (!clips || !clips.length) return null;
  const patterns = {
    idle:   [/idle/i, /stand/i, /breath/i, /wait/i, /rest/i],
    walk:   [/walk/i, /run/i, /trot/i, /move/i, /locomot/i, /jog/i],
    attack: [/attack/i, /slash/i, /strike/i, /bite/i, /cast/i, /skill/i, /punch/i, /jump/i],
    hit:    [/hit/i, /hurt/i, /damage/i, /react/i, /stagger/i],
    faint:  [/die/i, /death/i, /faint/i, /fall/i, /down/i],
  };
  const list = patterns[stateName] || [];
  for (const rx of list) {
    const found = clips.find((c) => rx.test(c.name || ''));
    if (found) return found;
  }
  if (stateName === 'idle') return clips[0];
  if (stateName === 'walk') return clips[1] || clips[0];
  if (stateName === 'attack') return clips[2] || clips[0];
  return clips[0];
}

// Normalize any Tripo .glb (auto-scale to targetHeight, center X/Z, rest feet on Y=0) & attach AnimationMixer!
function mountRiggedTripoAsset(root, fallbackObj, asset, targetHeight = 1.45) {
  // SkeletonUtils.clone properly clones SkinnedMeshes + Bone bindings!
  const cloned = SkeletonUtils.clone(asset.scene);
  cloned.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.frustumCulled = false;
    }
  });

  // Compute bounding box to normalize Tripo scale & ground contact cleanly
  const wrapper = new THREE.Group();
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.y, 0.001);
  const scale = targetHeight / maxDim;
  cloned.scale.multiplyScalar(scale);
  cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  if (fallbackObj && fallbackObj.parent === root) {
    root.remove(fallbackObj);
  }
  root.add(wrapper);

  // Setup AnimationMixer for full 3D skeletal playback!
  const mixer = new THREE.AnimationMixer(cloned);
  const clips = asset.animations || [];
  const actions = {};
  for (const st of ['idle', 'walk', 'attack', 'hit', 'faint']) {
    const clip = resolveClipByState(clips, st);
    if (clip) {
      const act = mixer.clipAction(clip);
      if (st === 'attack' || st === 'hit' || st === 'faint') {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = (st === 'faint');
      }
      actions[st] = act;
    }
  }
  // Also expose all raw clips by name for manual preview
  const namedActions = {};
  clips.forEach((c) => {
    namedActions[c.name || 'Clip'] = mixer.clipAction(c);
  });

  let currentAction = null;
  let currentState = null;

  const playState = (stateName, forceRestart = false) => {
    const next = actions[stateName] || actions.idle;
    if (!next) return;
    if (currentState === stateName && !forceRestart) return;
    const prev = currentAction;
    currentState = stateName;
    currentAction = next;
    next.reset().fadeIn(0.2).play();
    if (prev && prev !== next) prev.fadeOut(0.2);

    // Automatically cross-fade back to idle after one-shot attack/hit clips finish
    if (stateName === 'attack' || stateName === 'hit') {
      const onFinish = (ev) => {
        if (ev.action === next) {
          mixer.removeEventListener('finished', onFinish);
          playState('idle', true);
        }
      };
      mixer.addEventListener('finished', onFinish);
    }
  };

  if (actions.idle) playState('idle', true);

  root.userData.isStandee = false;
  root.userData.isRigged3D = true;
  root.userData.mixer = mixer;
  root.userData.playAnim = playState;
  root.userData.playClipName = (name) => {
    const next = namedActions[name];
    if (!next) return;
    if (currentAction && currentAction !== next) currentAction.fadeOut(0.2);
    currentAction = next;
    currentState = name;
    next.reset().fadeIn(0.2).play();
  };
  root.userData.clipNames = clips.map((c) => c.name || 'Clip');
}

export function createSceneryPlaceholder(name, scale = 1.0) {
  const root = new THREE.Group();
  const path = SCENERY_MODELS[name];
  if (path) {
    loadGlbAsset(path).then((asset) => {
      if (!asset) return;
      const inst = asset.scene.clone(true);
      inst.scale.setScalar(scale);
      root.add(inst);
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
  g.addColorStop(0, 'rgba(18, 34, 16, 0.48)');
  g.addColorStop(0.6, 'rgba(18, 34, 16, 0.22)');
  g.addColorStop(1, 'rgba(18, 34, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  contactShadowTex = new THREE.CanvasTexture(c);
  return contactShadowTex;
}

export function createPlayerModel() {
  const root = new THREE.Group();
  root.userData = { speciesId: 'player', animType: 'walk' };
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const fallbackHolder = new THREE.Group();
  root.add(fallbackHolder);

  // Prefer runtime-imported Tripo player.glb -> permanent tripo_player.glb -> default player.glb
  const rt = runtimeTripoOverrides.get('player');
  if (rt) {
    mountRiggedTripoAsset(root, fallbackHolder, rt, TRIPO_RIGGED_PATHS.player.height);
  } else {
    loadGlbAsset(TRIPO_RIGGED_PATHS.player.path).then((tripoAsset) => {
      if (tripoAsset) {
        mountRiggedTripoAsset(root, fallbackHolder, tripoAsset, TRIPO_RIGGED_PATHS.player.height);
      } else {
        loadGlbAsset(SCENERY_MODELS.player).then((baseAsset) => {
          if (!baseAsset) return;
          const inst = baseAsset.scene.clone(true);
          inst.scale.setScalar(1.06);
          fallbackHolder.add(inst);
        });
      }
    });
  }
  return root;
}

function createProceduralFallbackSprite(speciesId) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 24, 18),
    new THREE.MeshStandardMaterial({
      color: speciesId === 'dusk_moth' ? 0x7c3aed : 0x38bdf8,
      roughness: 0.14, transparent: true, opacity: 0.88,
      emissive: speciesId === 'dusk_moth' ? 0x5b21b6 : 0x0284c7, emissiveIntensity: 0.28,
    })
  );
  body.position.y = 0.42;
  body.castShadow = true;
  g.add(body);
  return g;
}

// Creates either a Full 3D Tripo Skeletal Animated Model (if loaded) OR crisp HD-2.5D Sprite fallback!
export function createMonsterMesh(speciesId, { isRareLv1 = false, faceRight = true } = {}) {
  const root = new THREE.Group();
  const spec = CREATURE_SPRITES[speciesId];
  const tripoSpec = TRIPO_RIGGED_PATHS[speciesId];

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const fallbackHolder = new THREE.Group();
  root.add(fallbackHolder);

  if (spec) {
    const tex = loadTextureCached(spec.path);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, transparent: true, alphaTest: 0.28,
      roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(spec.size, spec.size), mat);
    plane.position.y = spec.size * 0.49;
    plane.castShadow = true;
    plane.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.32,
    });
    fallbackHolder.add(plane);

    root.userData = {
      speciesId,
      isStandee: true,
      standeePivot: fallbackHolder,
      standeeMesh: plane,
      baseSize: spec.size,
      facingSign: (faceRight ? 1 : -1) * (spec.flipForAlly ? -1 : 1),
      animType: (speciesId === 'sprout_rabbit' || speciesId === 'thunder_squirrel') ? 'hop' : 'breathe',
    };
  } else {
    fallbackHolder.add(createProceduralFallbackSprite(speciesId));
    root.userData = { speciesId, isStandee: false, animType: 'hop' };
  }

  if (isRareLv1) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.035, 14, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.5) })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, (spec?.size || 1.6) * 0.98, 0);
    root.add(halo);
    root.userData.halo = halo;
  }

  // Upgrade seamlessly to Full 3D Rigged Tripo GLB if available (runtime override OR assets/models/tripo_<id>.glb)!
  const rt = runtimeTripoOverrides.get(speciesId);
  if (rt) {
    mountRiggedTripoAsset(root, fallbackHolder, rt, tripoSpec?.height || 1.45);
  } else if (tripoSpec) {
    loadGlbAsset(tripoSpec.path).then((asset) => {
      if (asset) {
        mountRiggedTripoAsset(root, fallbackHolder, asset, tripoSpec.height);
      }
    });
  }

  return root;
}

// Trigger skeletal animation OR crisp 2.5D lunge/recoil action!
export function triggerActorAction(mesh, actionName, targetPos = null) {
  if (!mesh) return;
  const ud = mesh.userData || {};
  if (ud.isRigged3D && ud.playAnim) {
    ud.playAnim(actionName, true);
  }
  // Add snappy physical lunge / knockback motion on top so EVERY hit has punch!
  if (actionName === 'attack' && targetPos) {
    const start = mesh.position.clone();
    const dir = targetPos.clone().sub(start).multiplyScalar(0.35);
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / 360);
      const bump = Math.sin(p * Math.PI);
      mesh.position.x = start.x + dir.x * bump;
      mesh.position.z = start.z + dir.z * bump;
      mesh.position.y = bump * 0.35;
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
      const shake = Math.sin(p * Math.PI * 5) * (1 - p) * 0.22;
      mesh.position.x = start.x + shake;
      mesh.position.y = Math.sin(p * Math.PI) * 0.22;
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
      c.material.emissiveIntensity = 0.85;
      setTimeout(() => {
        if (c.material && c.material.emissive) {
          c.material.emissive.setHex(origHex);
          c.material.emissiveIntensity = origInt;
        }
      }, 130);
    }
  });
}

export function animateActor(mesh, t, dt = 0.016, camera = null, isMoving = false) {
  if (!mesh) return;
  const ud = mesh.userData || {};

  // 1. Full 3D Skeletal Animation Playback (Tripo GLB via AnimationMixer!)
  if (ud.isRigged3D && ud.mixer) {
    ud.mixer.update(dt);
    if (ud.playAnim) {
      if (isMoving) ud.playAnim('walk');
      else if (ud._wasMoving) ud.playAnim('idle');
    }
    ud._wasMoving = isMoving;
  }
  // 2. HD-2.5D Sprite Standee Fallback with Squash-Stretch & Walk Bounce
  else if (ud.isStandee && ud.standeePivot && camera) {
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const myPos = new THREE.Vector3();
    mesh.getWorldPosition(myPos);
    const angle = Math.atan2(camPos.x - myPos.x, camPos.z - myPos.z);
    ud.standeePivot.rotation.y = angle - mesh.rotation.y;

    const sign = ud.facingSign || 1;
    const speedMult = isMoving ? 1.85 : 0.9;
    if (isMoving || ud.animType === 'hop') {
      const wave = Math.abs(Math.sin(t * 4.5 * speedMult));
      ud.standeePivot.position.y = wave * (isMoving ? 0.24 : 0.12);
      ud.standeePivot.scale.set(sign * (1 + (1 - wave) * 0.06), 1 + wave * 0.07, 1);
      ud.standeePivot.rotation.z = Math.sin(t * 4.5 * speedMult) * (isMoving ? 0.11 : 0.04);
    } else {
      const breath = Math.sin(t * 3.1);
      ud.standeePivot.position.y = Math.max(0, breath) * 0.04;
      ud.standeePivot.scale.set(sign * (1 - breath * 0.025), 1 + breath * 0.032, 1);
      ud.standeePivot.rotation.z = 0;
    }
  }

  if (ud.halo) {
    ud.halo.rotation.z = t * 2.2;
    ud.halo.position.y = (ud.baseSize || 1.6) * 0.98 + Math.sin(t * 3.6) * 0.07;
  }
}
