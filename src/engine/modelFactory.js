import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();
const glbPromiseCache = new Map();

// High-Craft Smooth Blender .glb Registry (ZERO jagged low-poly facets!)
const BLENDER_MODELS = {
  player:           { path: './assets/models/player.glb',           scale: 1.04 },
  sprout_rabbit:    { path: './assets/models/sprout_rabbit.glb',    scale: 1.05 },
  flame_fox:        { path: './assets/models/flame_fox.glb',        scale: 1.08 },
  thunder_squirrel: { path: './assets/models/thunder_squirrel.glb', scale: 1.05 },
  frost_penguin:    { path: './assets/models/frost_penguin.glb',    scale: 1.05 },
  deer_spring:      { path: './assets/models/deer_spring.glb',      scale: 1.08 },
  deer_summer:      { path: './assets/models/deer_summer.glb',      scale: 1.08 },
};

const SCENERY_MODELS = {
  cottage:     './assets/models/cottage.glb',
  oak_tree:    './assets/models/oak_tree.glb',
  lantern:     './assets/models/lantern.glb',
  meadow_rock: './assets/models/meadow_rock.glb',
};

const VFX_MODELS = {
  seal_card:     './assets/vfx/vfx_seal_card.glb',
  seal_circle:   './assets/vfx/vfx_seal_circle.glb',
  fire_spiral:   './assets/vfx/vfx_fire_spiral.glb',
  leaf_blossom:  './assets/vfx/vfx_leaf_blossom.glb',
  ice_crystal:   './assets/vfx/vfx_ice_crystal.glb',
  lightning_arc: './assets/vfx/vfx_lightning_arc.glb',
};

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

export async function getVfxGlbClone(name) {
  const path = VFX_MODELS[name];
  if (!path) return null;
  const tpl = await loadGlbCached(path);
  if (!tpl) return null;
  const clone = tpl.clone(true);
  clone.traverse((c) => {
    if (c.isMesh && c.material) {
      c.material = c.material.clone();
      c.castShadow = false;
      c.receiveShadow = false;
    }
  });
  return clone;
}

// Preload key VFX assets silently on boot so spells fire with zero delay
export function preloadVfxAssets() {
  Object.values(VFX_MODELS).forEach((p) => loadGlbCached(p));
}

function smoothMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: false,
    roughness: opts.roughness ?? 0.52,
    metalness: opts.metalness ?? 0.04,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

function addSmoothEyes(parent, y, z, sep = 0.14, size = 0.05) {
  const eyeMat = smoothMat(0x1f120b, { roughness: 0.06 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 12), eyeMat);
    eye.position.set(s * sep, y, z);
    parent.add(eye);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(size * 0.36, 10, 8), shineMat);
    shine.position.set(s * sep + 0.014, y + 0.018, z + size * 0.8);
    parent.add(shine);
  }
}

export function createPlayerModel() {
  const root = new THREE.Group();
  root.userData.animType = 'walk';
  const reg = BLENDER_MODELS.player;
  loadGlbCached(reg.path).then((tpl) => {
    if (!tpl) return;
    const inst = tpl.clone(true);
    inst.scale.setScalar(reg.scale);
    root.add(inst);
  });
  return root;
}

function buildSmoothSlime() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 18),
    smoothMat(0x38bdf8, { roughness: 0.14, transparent: true, opacity: 0.88, emissive: 0x0284c7, emissiveIntensity: 0.22 })
  );
  body.position.y = 0.34;
  body.scale.set(1.12, 0.84, 1.12);
  body.castShadow = true;
  g.add(body);
  const topDrop = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 12),
    smoothMat(0x7dd3fc, { roughness: 0.12, transparent: true, opacity: 0.92 })
  );
  topDrop.position.y = 0.68;
  topDrop.scale.set(0.85, 1.3, 0.85);
  g.add(topDrop);
  addSmoothEyes(g, 0.38, 0.42, 0.14, 0.052);
  g.userData.animType = 'hop';
  return g;
}

function buildSmoothMoth() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), smoothMat(0x5b21b6, { roughness: 0.45 }));
  body.position.y = 0.72;
  body.scale.set(0.88, 1.15, 0.95);
  body.castShadow = true;
  g.add(body);
  const wingMat = smoothMat(0x9333ea, { roughness: 0.3, emissive: 0x7c3aed, emissiveIntensity: 0.38 });
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 12), wingMat);
    wing.scale.set(1.45, 1.0, 0.14);
    wing.position.set(s * 0.36, 0.78, -0.04);
    wing.rotation.y = s * 0.25;
    wing.castShadow = true;
    g.add(wing);
    wings.push(wing);
  }
  g.userData.wings = wings;
  addSmoothEyes(g, 0.76, 0.21, 0.095, 0.048);
  g.userData.animType = 'fly';
  return g;
}

function getAnimType(speciesId) {
  if (speciesId === 'sprout_rabbit' || speciesId === 'thunder_squirrel' || speciesId === 'dew_slime') return 'hop';
  if (speciesId === 'frost_penguin') return 'waddle';
  if (speciesId === 'dusk_moth') return 'fly';
  return 'idle';
}

export function createMonsterMesh(speciesId, { isRareLv1 = false, modelPath = null } = {}) {
  const root = new THREE.Group();
  root.userData = { speciesId, animType: getAnimType(speciesId) };

  // Golden starlight halo for Lv.1 Rare High-Potential spawns (smooth torus)
  if (isRareLv1) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.036, 14, 32),
      smoothMat(0xfde047, { roughness: 0.2, emissive: 0xfacc15, emissiveIntensity: 0.95 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 1.78, 0.12);
    root.add(halo);
    root.userData.halo = halo;
  }

  const registered = BLENDER_MODELS[speciesId];
  const resolvedPath = registered?.path || modelPath;
  const targetScale = registered?.scale || 1.0;

  if (registered) {
    loadGlbCached(resolvedPath).then((tpl) => {
      if (!tpl) return;
      const inst = tpl.clone(true);
      inst.scale.setScalar(targetScale);
      root.add(inst);
    });
  } else {
    const fallback = speciesId === 'dusk_moth' ? buildSmoothMoth() : buildSmoothSlime();
    root.add(fallback);
    if (fallback.userData.wings) root.userData.wings = fallback.userData.wings;
  }

  return root;
}

export function animateActor(mesh, t, speedMult = 1) {
  if (!mesh) return;
  const type = mesh.userData?.animType || 'idle';
  if (type === 'hop') {
    mesh.position.y = (mesh.userData.baseY || 0) + Math.abs(Math.sin(t * 4.5 * speedMult)) * 0.16;
  } else if (type === 'fly') {
    mesh.position.y = (mesh.userData.baseY || 0) + Math.sin(t * 4.2) * 0.14;
    if (mesh.userData.wings) {
      mesh.userData.wings[0].rotation.y = 0.25 + Math.sin(t * 14) * 0.45;
      mesh.userData.wings[1].rotation.y = -0.25 - Math.sin(t * 14) * 0.45;
    }
  } else if (type === 'waddle') {
    mesh.rotation.z = Math.sin(t * 4.0) * 0.07;
  } else {
    mesh.scale.y = 1 + Math.sin(t * 3.2) * 0.03;
  }
  if (mesh.userData.halo) {
    mesh.userData.halo.rotation.z = t * 2.2;
    mesh.userData.halo.position.y = 1.78 + Math.sin(t * 3.6) * 0.06;
  }
}
