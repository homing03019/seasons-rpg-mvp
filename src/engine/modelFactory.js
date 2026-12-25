import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const glbPromiseCache = new Map();
const texCache = new Map();

// Crisp HD-2.5D Illustrated Creature Sprites (extracted directly from official Style A concept art!)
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

export function loadGlbCached(path) {
  if (!glbPromiseCache.has(path)) {
    const p = new Promise((resolve) => {
      gltfLoader.load(
        path,
        (gltf) => {
          gltf.scene.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              if (child.material) {
                child.material.flatShading = false;
                child.material.needsUpdate = true;
              }
            }
          });
          resolve(gltf.scene);
        },
        undefined,
        () => resolve(null)
      );
    });
    glbPromiseCache.set(path, p);
  }
  return glbPromiseCache.get(path);
}

export function createSceneryPlaceholder(name, scale = 1.0) {
  const root = new THREE.Group();
  const path = SCENERY_MODELS[name];
  if (path) {
    loadGlbCached(path).then((tpl) => {
      if (!tpl) return;
      const inst = tpl.clone(true);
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

// Soft contact shadow disc texture (grounds HD-2.5D standees seamlessly on 3D grass)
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
  root.userData.animType = 'walk';
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  loadGlbCached(SCENERY_MODELS.player).then((tpl) => {
    if (!tpl) return;
    const inst = tpl.clone(true);
    inst.scale.setScalar(1.06);
    root.add(inst);
  });
  return root;
}

function createProceduralFallbackSprite(speciesId) {
  const g = new THREE.Group();
  if (speciesId === 'dusk_moth') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 20, 14),
      new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.4 })
    );
    body.position.y = 0.78;
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7, emissive: 0x7c3aed, emissiveIntensity: 0.55, roughness: 0.25,
    });
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12), wingMat);
      w.scale.set(1.5, 1.0, 0.14);
      w.position.set(s * 0.38, 0.84, -0.04);
      w.castShadow = true;
      g.add(w);
      wings.push(w);
    }
    g.add(body);
    g.userData.wings = wings;
    g.userData.animType = 'fly';
  } else {
    // Glossy translucent crystal Dew Slime
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 24, 18),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8, roughness: 0.1, metalness: 0.05,
        transparent: true, opacity: 0.86, emissive: 0x0284c7, emissiveIntensity: 0.28,
      })
    );
    body.position.y = 0.38;
    body.scale.set(1.15, 0.84, 1.15);
    body.castShadow = true;
    g.add(body);
    g.userData.animType = 'hop';
  }
  return g;
}

// Creates a studio-crisp HD-2.5D Billboard Standee (with exact silhouette castShadow, contact shadow & squash-stretch!)
export function createMonsterMesh(speciesId, { isRareLv1 = false, faceRight = true } = {}) {
  const root = new THREE.Group();
  const spec = CREATURE_SPRITES[speciesId];

  // Grounded soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  if (spec) {
    const tex = loadTextureCached(spec.path);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.28,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(spec.size, spec.size), mat);
    plane.position.y = spec.size * 0.49;
    plane.castShadow = true;
    plane.receiveShadow = false;
    // Exact cutout shadow matching sprite silhouette!
    plane.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest: 0.32,
    });

    const standeePivot = new THREE.Group();
    standeePivot.add(plane);
    root.add(standeePivot);

    root.userData = {
      speciesId,
      isStandee: true,
      standeePivot,
      standeeMesh: plane,
      baseSize: spec.size,
      facingSign: (faceRight ? 1 : -1) * (spec.flipForAlly ? -1 : 1),
      animType: (speciesId === 'sprout_rabbit' || speciesId === 'thunder_squirrel') ? 'hop' : 'breathe',
    };
  } else {
    const fb = createProceduralFallbackSprite(speciesId);
    root.add(fb);
    root.userData = { speciesId, isStandee: false, ...fb.userData };
  }

  // Radiant Golden Starlight Halo for ★ Lv.1 High-Potential Rare Spawns (triggers UnrealBloomPass!)
  if (isRareLv1) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.035, 14, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.5) }) // HDR > 1.0 glows cleanly in Bloom!
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, (spec?.size || 1.6) * 0.98, 0);
    root.add(halo);
    root.userData.halo = halo;
  }

  return root;
}

// Hit flash & bounce helper for snappy JRPG battle feedback
export function flashHit(mesh) {
  const m = mesh?.userData?.standeeMesh;
  if (m && m.material) {
    const orig = m.material.emissive.getHex();
    m.material.emissive.setHex(0xffffff);
    m.material.emissiveIntensity = 0.85;
    setTimeout(() => {
      if (m.material) {
        m.material.emissive.setHex(orig);
        m.material.emissiveIntensity = 0;
      }
    }, 130);
  }
}

export function animateActor(mesh, t, camera = null, speedMult = 1) {
  if (!mesh) return;
  const ud = mesh.userData || {};

  // Billboard HD-2.5D standee cleanly toward camera (Y-axis cylindrical billboard so it stays upright like Octopath!)
  if (ud.isStandee && ud.standeePivot && camera) {
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    const myPos = new THREE.Vector3();
    mesh.getWorldPosition(myPos);
    const angle = Math.atan2(camPos.x - myPos.x, camPos.z - myPos.z);
    // Cancel parent Y rotation so standee always faces camera cleanly
    ud.standeePivot.rotation.y = angle - mesh.rotation.y;

    const sign = ud.facingSign || 1;
    if (ud.animType === 'hop') {
      const wave = Math.abs(Math.sin(t * 4.4 * speedMult));
      ud.standeePivot.position.y = wave * 0.14;
      ud.standeePivot.scale.set(sign * (1 + (1 - wave) * 0.045), 1 + wave * 0.055, 1);
      ud.standeePivot.rotation.z = Math.sin(t * 4.4 * speedMult) * 0.04;
    } else {
      const breath = Math.sin(t * 3.1 * speedMult);
      ud.standeePivot.position.y = Math.max(0, breath) * 0.04;
      ud.standeePivot.scale.set(sign * (1 - breath * 0.025), 1 + breath * 0.032, 1);
    }
  } else if (ud.animType === 'fly') {
    mesh.position.y = (ud.baseY || 0) + Math.sin(t * 4.2) * 0.14;
    if (ud.wings) {
      ud.wings[0].rotation.y = 0.25 + Math.sin(t * 14) * 0.45;
      ud.wings[1].rotation.y = -0.25 - Math.sin(t * 14) * 0.45;
    }
  } else if (ud.animType === 'hop') {
    mesh.position.y = (ud.baseY || 0) + Math.abs(Math.sin(t * 4.5 * speedMult)) * 0.16;
  }

  if (ud.halo) {
    ud.halo.rotation.z = t * 2.2;
    ud.halo.position.y = (ud.baseSize || 1.6) * 0.98 + Math.sin(t * 3.6) * 0.07;
  }
}
