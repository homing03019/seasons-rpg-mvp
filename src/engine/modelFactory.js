import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();
const glbPromiseCache = new Map();

// Official Blender-authored Style A .glb models (automatically loaded everywhere!)
const BLENDER_MODELS = {
  sprout_rabbit: { path: './assets/models/sprout_rabbit.glb', scale: 1.05 },
  flame_fox:     { path: './assets/models/flame_fox.glb',     scale: 1.08 },
  deer_spring:   { path: './assets/models/deer_spring.glb',   scale: 1.08 },
};

function loadGlbCached(path) {
  if (!glbPromiseCache.has(path)) {
    const p = new Promise((resolve) => {
      gltfLoader.load(
        path,
        (gltf) => resolve(gltf.scene),
        undefined,
        () => resolve(null)
      );
    });
    glbPromiseCache.set(path, p);
  }
  return glbPromiseCache.get(path);
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

function addEyes(parent, y, z, sep = 0.14, size = 0.048) {
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2a1a12 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), eyeMat);
    eye.position.set(s * sep, y, z);
    parent.add(eye);
    const shine = new THREE.Mesh(new THREE.BoxGeometry(size * 0.45, size * 0.45, size * 0.45), shineMat);
    shine.position.set(s * sep + 0.015, y + 0.016, z + size * 0.72);
    parent.add(shine);
  }
}

export function createPlayerModel() {
  const g = new THREE.Group();
  // Legs
  for (const s of [-0.12, 0.12]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.16), mat(0x5b4636));
    leg.position.set(s, 0.12, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  // Tunic
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 6), mat(0x3a8d6e));
  body.position.y = 0.46;
  body.castShadow = true;
  g.add(body);
  // Red explorer cape
  const cape = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 5), mat(0xd84f48));
  cape.position.set(0, 0.46, -0.18);
  cape.rotation.x = 0.35;
  cape.castShadow = true;
  g.add(cape);
  // Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.18), mat(0x9b6639));
  pack.position.set(0, 0.5, -0.22);
  pack.castShadow = true;
  g.add(pack);
  // Head
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), mat(0xf9d5b4));
  head.position.y = 0.92;
  head.castShadow = true;
  g.add(head);
  // Hair cap
  const hair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), mat(0x78482a));
  hair.position.set(0, 1.0, -0.04);
  hair.scale.set(1.02, 0.78, 1.04);
  hair.castShadow = true;
  g.add(hair);
  addEyes(g, 0.91, 0.24, 0.1, 0.038);

  g.userData.animType = 'walk';
  return g;
}

function buildSproutRabbit() {
  const g = new THREE.Group();
  // Chubby body
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), mat(0xd8f5c9));
  body.position.y = 0.38;
  body.scale.set(1, 1.05, 0.95);
  body.castShadow = true;
  g.add(body);
  // Belly patch
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), mat(0xf7fced));
  belly.position.set(0, 0.34, 0.18);
  g.add(belly);
  // Head
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), mat(0xe6f9db));
  head.position.set(0, 0.76, 0.04);
  head.castShadow = true;
  g.add(head);
  // Twin leaf ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 5), mat(0x63c75a));
    ear.position.set(s * 0.16, 1.18, 0.02);
    ear.rotation.z = -s * 0.16;
    ear.scale.set(1, 1, 0.45);
    ear.castShadow = true;
    g.add(ear);
  }
  // Pink flower-bud tail
  const tail = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), mat(0xf99eb8));
  tail.position.set(0, 0.34, -0.38);
  tail.castShadow = true;
  g.add(tail);
  addEyes(g, 0.78, 0.33, 0.13, 0.048);
  // Cute pink nose
  const nose = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), mat(0xf472b6));
  nose.position.set(0, 0.71, 0.37);
  g.add(nose);
  g.userData.animType = 'hop';
  return g;
}

function buildFlameFox() {
  const g = new THREE.Group();
  // Legs
  for (const [lx, lz] of [[-0.14, 0.18], [0.14, 0.18], [-0.14, -0.18], [0.14, -0.18]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), mat(0xc75a1a));
    leg.position.set(lx, 0.14, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.56), mat(0xf07f29));
  body.position.set(0, 0.38, 0);
  body.castShadow = true;
  g.add(body);
  // Cream chest fluff
  const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), mat(0xfff1d6));
  chest.position.set(0, 0.42, 0.25);
  g.add(chest);
  // Head
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), mat(0xf7943c));
  head.position.set(0, 0.68, 0.24);
  head.castShadow = true;
  g.add(head);
  // Snout
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 5), mat(0xfff1d6));
  snout.position.set(0, 0.62, 0.52);
  snout.rotation.x = Math.PI / 2;
  g.add(snout);
  // Pointy fox ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 4), mat(0xd45a16));
    ear.position.set(s * 0.17, 0.96, 0.2);
    ear.rotation.z = -s * 0.24;
    ear.castShadow = true;
    g.add(ear);
  }
  // Glowing faceted flame tail!
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.46, -0.32);
  const tailOuter = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.27, 0),
    mat(0xff9b26, { emissive: 0xff5a00, emissiveIntensity: 0.45 })
  );
  tailOuter.scale.set(0.85, 1.5, 0.85);
  tailOuter.position.set(0, 0.18, -0.14);
  tailOuter.rotation.x = -0.45;
  tailOuter.castShadow = true;
  tailGroup.add(tailOuter);
  const tailTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.34, 5),
    mat(0xffe156, { emissive: 0xffb703, emissiveIntensity: 0.65 })
  );
  tailTip.position.set(0, 0.46, -0.26);
  tailTip.rotation.x = -0.3;
  tailGroup.add(tailTip);
  g.add(tailGroup);
  g.userData.tail = tailGroup;

  addEyes(g, 0.71, 0.5, 0.12, 0.044);
  g.userData.animType = 'idle';
  return g;
}

function buildThunderSquirrel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), mat(0xa86434));
  body.position.y = 0.36;
  body.scale.set(0.95, 1.1, 0.9);
  body.castShadow = true;
  g.add(body);
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(0.23, 1), mat(0xf6dfb8));
  belly.position.set(0, 0.34, 0.17);
  g.add(belly);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), mat(0xb8703b));
  head.position.set(0, 0.74, 0.06);
  head.castShadow = true;
  g.add(head);
  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), mat(0x8a4d22));
    ear.position.set(s * 0.17, 1.03, 0.04);
    ear.rotation.z = -s * 0.15;
    g.add(ear);
    // Glowing golden cheek sparks
    const cheek = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.075, 0),
      mat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.7 })
    );
    cheek.position.set(s * 0.25, 0.68, 0.22);
    g.add(cheek);
  }
  // Jagged lightning-bolt tail!
  const tail = new THREE.Group();
  tail.position.set(0, 0.36, -0.28);
  const boltMat = mat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 0.5 });
  const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), boltMat);
  seg1.position.set(0, 0.14, -0.14);
  seg1.rotation.x = -0.6;
  const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.14), boltMat);
  seg2.position.set(0, 0.36, -0.12);
  seg2.rotation.x = 0.5;
  const seg3 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), boltMat);
  seg3.position.set(0, 0.66, -0.26);
  seg3.rotation.x = -0.4;
  tail.add(seg1, seg2, seg3);
  g.add(tail);
  g.userData.tail = tail;

  addEyes(g, 0.76, 0.32, 0.12, 0.044);
  g.userData.animType = 'hop';
  return g;
}

function buildFrostPenguin() {
  const g = new THREE.Group();
  // Feet
  for (const s of [-0.14, 0.14]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.22), mat(0xf59e0b));
    foot.position.set(s, 0.04, 0.06);
    g.add(foot);
  }
  // Round glacier-blue body
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(0x5eb8e8));
  body.position.y = 0.46;
  body.scale.set(1.0, 1.12, 0.92);
  body.castShadow = true;
  g.add(body);
  // Snow-white belly & face
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), mat(0xf4faff));
  belly.position.set(0, 0.45, 0.14);
  belly.scale.set(0.92, 1.05, 0.8);
  g.add(belly);
  // Flippers
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.2), mat(0x47a4db));
    wing.position.set(s * 0.42, 0.46, 0);
    wing.rotation.z = s * 0.38;
    wing.castShadow = true;
    g.add(wing);
  }
  // Yellow beak
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), mat(0xfbbf24));
  beak.position.set(0, 0.64, 0.42);
  beak.rotation.x = Math.PI / 2;
  g.add(beak);
  // Translucent faceted ice-crystal crown!
  const crownMat = mat(0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 0.45, transparent: true, opacity: 0.88 });
  const cMain = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), crownMat);
  cMain.position.set(0, 1.0, 0.02);
  cMain.scale.set(0.75, 1.35, 0.75);
  g.add(cMain);
  for (const s of [-1, 1]) {
    const cSide = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), crownMat);
    cSide.position.set(s * 0.11, 0.94, 0.02);
    cSide.rotation.z = -s * 0.35;
    g.add(cSide);
  }
  addEyes(g, 0.7, 0.37, 0.14, 0.048);
  g.userData.animType = 'waddle';
  return g;
}

function buildSpiritDeer(season = 'spring', isRareLv1 = false) {
  const palettes = {
    spring: { coat: 0xf1d6c4, belly: 0xfff3eb, antler: 0x8b5a3c, accent: 0xff9ec2, emissive: 0xff6fa5 },
    summer: { coat: 0xe87b56, belly: 0xffdfba, antler: 0xff8c24, accent: 0xffe047, emissive: 0xff5a00 },
    autumn: { coat: 0xd68942, belly: 0xf7dfbe, antler: 0x6f4324, accent: 0xd94826, emissive: 0xb91c1c },
    winter: { coat: 0xe6f2fc, belly: 0xffffff, antler: 0x7dd3fc, accent: 0xbae6fd, emissive: 0x38bdf8 },
  };
  const pal = palettes[season] || palettes.spring;
  const g = new THREE.Group();

  // Slender fawn legs
  for (const [lx, lz] of [[-0.14, 0.24], [0.14, 0.24], [-0.14, -0.24], [0.14, -0.24]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.09), mat(pal.coat));
    leg.position.set(lx, 0.21, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.66), mat(pal.coat));
  body.position.set(0, 0.54, 0);
  body.castShadow = true;
  g.add(body);
  // Neck & Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.3, 6), mat(pal.belly));
  neck.position.set(0, 0.76, 0.26);
  neck.rotation.x = 0.2;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), mat(pal.coat));
  head.position.set(0, 0.96, 0.34);
  head.castShadow = true;
  g.add(head);
  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), mat(pal.coat));
    ear.position.set(s * 0.22, 1.04, 0.28);
    ear.rotation.z = -s * 0.85;
    g.add(ear);
  }
  // Seasonal Antlers!
  const antMat = mat(pal.antler, season === 'summer' || season === 'winter' ? { emissive: pal.emissive, emissiveIntensity: 0.35 } : {});
  const accMat = mat(pal.accent, { emissive: pal.emissive, emissiveIntensity: 0.35 });
  for (const s of [-1, 1]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 5), antMat);
    stem.position.set(s * 0.14, 1.28, 0.3);
    stem.rotation.z = -s * 0.35;
    g.add(stem);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.24, 5), antMat);
    branch.position.set(s * 0.24, 1.36, 0.32);
    branch.rotation.z = -s * 0.85;
    g.add(branch);
    // Blossom / Flame / Maple / Ice Crystal accents on antlers
    for (const [ax, ay] of [[s * 0.21, 1.48], [s * 0.32, 1.42], [s * 0.12, 1.38]]) {
      const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), accMat);
      bloom.position.set(ax, ay, 0.32);
      g.add(bloom);
    }
  }
  // Fluffy tail
  const tail = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), mat(pal.belly));
  tail.position.set(0, 0.62, -0.36);
  g.add(tail);

  addEyes(g, 0.97, 0.54, 0.1, 0.042);

  // Golden starlight halo for Lv.1 Rare High-Potential spawns!
  if (isRareLv1) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 6, 18),
      mat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.9 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 1.72, 0.25);
    g.add(halo);
    g.userData.halo = halo;
  }

  g.userData.animType = 'idle';
  return g;
}

function buildDewSlime() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.4, 1),
    mat(0x38bdf8, { transparent: true, opacity: 0.86, emissive: 0x0284c7, emissiveIntensity: 0.2 })
  );
  body.position.y = 0.34;
  body.scale.set(1.12, 0.84, 1.12);
  body.castShadow = true;
  g.add(body);
  const topDrop = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 5), mat(0x7dd3fc, { transparent: true, opacity: 0.9 }));
  topDrop.position.y = 0.72;
  g.add(topDrop);
  addEyes(g, 0.38, 0.38, 0.14, 0.048);
  g.userData.animType = 'hop';
  return g;
}

function buildDuskMoth() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), mat(0x4c1d95));
  body.position.y = 0.72;
  body.scale.set(0.85, 1.15, 0.95);
  body.castShadow = true;
  g.add(body);
  const wingMat = mat(0x8b5cf6, { emissive: 0x6d28d9, emissiveIntensity: 0.35 });
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.04), wingMat);
    wing.position.set(s * 0.34, 0.78, -0.04);
    wing.rotation.y = s * 0.25;
    wing.castShadow = true;
    g.add(wing);
    wings.push(wing);
  }
  g.userData.wings = wings;
  addEyes(g, 0.76, 0.2, 0.09, 0.045);
  g.userData.animType = 'fly';
  return g;
}

function buildProceduralMonster(speciesId, isRareLv1 = false) {
  switch (speciesId) {
    case 'sprout_rabbit':    return buildSproutRabbit();
    case 'flame_fox':        return buildFlameFox();
    case 'thunder_squirrel': return buildThunderSquirrel();
    case 'frost_penguin':    return buildFrostPenguin();
    case 'deer_spring':      return buildSpiritDeer('spring', isRareLv1);
    case 'deer_summer':      return buildSpiritDeer('summer', isRareLv1);
    case 'deer_autumn':      return buildSpiritDeer('autumn', isRareLv1);
    case 'deer_winter':      return buildSpiritDeer('winter', isRareLv1);
    case 'dew_slime':        return buildDewSlime();
    case 'dusk_moth':        return buildDuskMoth();
    default:                 return buildDewSlime();
  }
}

// Blender .glb loader with automatic procedural Style A fallback + shadows + Lv.1 rare halo
export function createMonsterMesh(speciesId, { isRareLv1 = false, modelPath = null } = {}) {
  const root = new THREE.Group();
  const procedural = buildProceduralMonster(speciesId, false);
  root.add(procedural);
  root.userData = { ...procedural.userData, speciesId };

  // Attach golden starlight halo directly to root so it stays visible on Blender .glb models!
  if (isRareLv1) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.30, 0.034, 6, 18),
      mat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.9 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 1.78, 0.15);
    root.add(halo);
    root.userData.halo = halo;
  }

  const registered = BLENDER_MODELS[speciesId];
  const resolvedPath = registered?.path || modelPath;
  const targetScale = registered?.scale || 1.0;

  if (resolvedPath) {
    loadGlbCached(resolvedPath).then((sceneTemplate) => {
      if (!sceneTemplate) return;
      const instance = sceneTemplate.clone(true);
      instance.scale.setScalar(targetScale);
      instance.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      root.remove(procedural);
      root.add(instance);
      // Tail animation handled on procedural fallback only
      delete root.userData.tail;
    });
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
  if (mesh.userData.tail) {
    mesh.userData.tail.rotation.y = Math.sin(t * 6.5) * 0.22;
  }
  if (mesh.userData.halo) {
    mesh.userData.halo.rotation.z = t * 2.2;
    mesh.userData.halo.position.y = 1.72 + Math.sin(t * 3.6) * 0.06;
  }
}
