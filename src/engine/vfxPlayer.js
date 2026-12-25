import * as THREE from 'three';
import { loadTextureCached } from './modelFactory.js';

// Studio-Grade HD-2.5D Glowing Spell VFX Engine + Arcane Magic Seal Mandala + UnrealBloomPass HDR Glow!

function hdrGlowSprite(texPath, scale = 2.6, tint = 0xffffff, intensity = 1.45) {
  const tex = loadTextureCached(texPath);
  const c = new THREE.Color(tint).multiplyScalar(intensity);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color: c,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

function hdrGlowMat(hex, intensity = 1.6, opacity = 0.92) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex).multiplyScalar(intensity),
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

export class VFXPlayer {
  constructor(scene, onCameraShake = null) {
    this.scene = scene;
    this.onCameraShake = onCameraShake;
    this.active = [];
  }

  shake(amount = 0.25, duration = 0.28) {
    if (this.onCameraShake) this.onCameraShake(amount, duration);
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const fx = this.active[i];
      fx.elapsed += dt;
      const p = Math.min(1, fx.elapsed / fx.duration);
      fx.tick(p, dt);
      if (fx.elapsed >= fx.duration) {
        this.scene.remove(fx.group);
        fx.group.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
        this.active.splice(i, 1);
        fx.resolve();
      }
    }
  }

  spawn(duration, buildFn, lightColor = null, lightPos = null) {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.scene.add(group);
      let light = null;
      if (lightColor) {
        light = new THREE.PointLight(lightColor, 0, 14);
        if (lightPos) light.position.copy(lightPos).add(new THREE.Vector3(0, 1.5, 0));
        group.add(light);
      }
      const tick = buildFn(group, light) || (() => {});
      this.active.push({ group, elapsed: 0, duration, tick, resolve });
    });
  }

  _spawnSparks(group, count, colorHex, radius = 0.09) {
    const mat = hdrGlowMat(colorHex, 2.0, 0.95);
    const geo = new THREE.SphereGeometry(radius, 8, 6);
    const arr = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      arr.push({
        m,
        a: (i / count) * Math.PI * 2 + Math.random() * 0.4,
        speed: 1.4 + Math.random() * 2.2,
        lift: 0.8 + Math.random() * 2.0,
      });
    }
    return arr;
  }

  async playSkill(skillId, fromPos, targetPositions, onImpact = null) {
    const targets = Array.isArray(targetPositions) ? targetPositions : [targetPositions];
    const centerTarget = targets.reduce((acc, p) => acc.add(p.clone()), new THREE.Vector3()).divideScalar(targets.length || 1);
    let impacted = false;
    const triggerImpact = (p, threshold = 0.5, shakeAmt = 0.22) => {
      if (!impacted && p >= threshold) {
        impacted = true;
        this.shake(shakeAmt, 0.26);
        if (onImpact) onImpact();
      }
    };

    // Map each element / skill family to its studio-painted glowing VFX sprite + bespoke animation!
    const vfxMap = {
      fire:  { tex: './assets/textures/vfx_fire.png',       col: 0xff7b24, mode: 'arc' },
      grass: { tex: './assets/textures/vfx_grass.png',      col: 0x4ade80, mode: 'vortex' },
      thun:  { tex: './assets/textures/vfx_thunder.png',    col: 0xfde047, mode: 'strike' },
      ice:   { tex: './assets/textures/vfx_ice.png',        col: 0x38bdf8, mode: 'erupt' },
      wind:  { tex: './assets/textures/vfx_wind_earth.png', col: 0x2dd4bf, mode: 'vortex' },
      light: { tex: './assets/textures/vfx_light_dark.png', col: 0xfde047, mode: 'strike' },
    };

    // === 2v2 ACTIVE COMBO SKILLS: Dual Studio VFX Plates + Bloom Shockwave + Cinematic Shake! ===
    if (skillId.startsWith('CB_')) {
      const comboSpecs = {
        CB_GR_FI: ['grass', 'fire',  0xff7b42, 0xff9ec2],
        CB_FI_TH: ['fire',  'thun',  0xfacc15, 0xff5500],
        CB_TH_IC: ['thun',  'ice',   0x38bdf8, 0xfde047],
        CB_IC_GR: ['ice',   'grass', 0x4ade80, 0x7dd3fc],
        CB_GR_TH: ['grass', 'thun',  0xa3e635, 0xfde047],
        CB_FI_IC: ['fire',  'ice',   0x7dd3fc, 0xff7b24],
      };
      const [kA, kB, colA, colB] = comboSpecs[skillId] || comboSpecs.CB_GR_FI;
      return this.spawn(1.55, (g, light) => {
        const spA = hdrGlowSprite(vfxMap[kA].tex, 3.6, 0xffffff, 1.55);
        const spB = hdrGlowSprite(vfxMap[kB].tex, 3.8, 0xffffff, 1.65);
        const shock1 = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.10, 12, 42), hdrGlowMat(colA, 2.0));
        const shock2 = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.08, 12, 42), hdrGlowMat(colB, 2.0));
        shock1.rotation.x = Math.PI / 2;
        shock2.rotation.x = Math.PI / 2;
        const sparks = this._spawnSparks(g, 28, colA, 0.09);
        g.add(spA, spB, shock1, shock2);

        return (p) => {
          triggerImpact(p, 0.48, 0.42);
          if (light) light.intensity = Math.sin(p * Math.PI) * 9.5;
          const swell = Math.sin(p * Math.PI);

          // Twin VFX swirl together from casters into explosive center!
          const tMove = Math.min(1, p / 0.48);
          const cur = new THREE.Vector3().lerpVectors(fromPos, centerTarget, tMove);
          const swirlR = (1 - tMove) * 1.1;
          spA.position.set(cur.x + Math.cos(p * 12) * swirlR, cur.y + 1.15 + Math.sin(p * Math.PI) * 0.5, cur.z + Math.sin(p * 12) * swirlR);
          spB.position.set(cur.x - Math.cos(p * 12) * swirlR, cur.y + 1.25 + Math.sin(p * Math.PI) * 0.5, cur.z - Math.sin(p * 12) * swirlR);
          spA.scale.setScalar(1.8 + swell * 3.1);
          spB.scale.setScalar(1.6 + swell * 3.4);
          spA.material.opacity = p > 0.78 ? (1 - p) / 0.22 : 1;
          spB.material.opacity = spA.material.opacity;

          shock1.position.set(centerTarget.x, centerTarget.y + 0.15, centerTarget.z);
          shock2.position.set(centerTarget.x, centerTarget.y + 0.35, centerTarget.z);
          shock1.scale.setScalar(0.3 + p * 3.2);
          shock2.scale.setScalar(0.2 + p * 3.8);
          shock1.material.opacity = swell;
          shock2.material.opacity = swell * 0.9;

          sparks.forEach(({ m, a, speed, lift }) => {
            const r = 0.3 + p * speed * 1.8;
            m.position.set(centerTarget.x + Math.cos(a + p * 6) * r, centerTarget.y + 0.4 + Math.sin(p * Math.PI) * lift, centerTarget.z + Math.sin(a + p * 6) * r);
          });
        };
      }, colA, centerTarget);
    }

    // === Seasonal Field Rewrite Ritual ===
    if (skillId.startsWith('SK_SE_')) {
      const col = skillId === 'SK_SE_SP' ? 0xff9ec2 : skillId === 'SK_SE_SU' ? 0xff8c24 : skillId === 'SK_SE_AU' ? 0xe85d35 : 0x7dd3fc;
      return this.spawn(1.25, (g, light) => {
        const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.11, 14, 48), hdrGlowMat(col, 2.2));
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.08, 14, 48), hdrGlowMat(0xffffff, 1.8));
        ring1.rotation.x = Math.PI / 2;
        ring2.rotation.x = Math.PI / 2;
        const sparks = this._spawnSparks(g, 24, col, 0.09);
        g.add(ring1, ring2);
        return (p) => {
          triggerImpact(p, 0.48, 0.2);
          if (light) light.intensity = Math.sin(p * Math.PI) * 6.5;
          ring1.position.y = 0.2 + p * 4.2;
          ring2.position.y = 0.6 + p * 3.2;
          ring1.scale.setScalar(0.8 + p * 0.7);
          ring2.scale.setScalar(0.6 + p * 0.9);
          ring1.material.opacity = Math.sin(p * Math.PI);
          ring2.material.opacity = Math.sin(p * Math.PI);
          sparks.forEach(({ m, a, speed, lift }) => {
            m.position.set(Math.cos(a + p * 4) * (2.5 + speed * 0.7), 0.3 + p * lift * 2.2, Math.sin(a + p * 4) * (2.5 + speed * 0.7));
          });
        };
      }, col, new THREE.Vector3(0, 1, 0));
    }

    // === Single / AoE Elemental Skills using Studio-Painted VFX Sprites! ===
    let fam = 'light';
    if (skillId.startsWith('SK_FI')) fam = 'fire';
    else if (skillId.startsWith('SK_GR')) fam = 'grass';
    else if (skillId.startsWith('SK_TH')) fam = 'thun';
    else if (skillId.startsWith('SK_IC') || skillId.startsWith('SK_WA')) fam = 'ice';
    else if (skillId.startsWith('SK_WI') || skillId.startsWith('SK_EA')) fam = 'wind';
    else if (skillId === 'SK_ATK') fam = 'fire';

    const cfg = vfxMap[fam];
    const isAoE = targets.length > 1 || ['SK_GR03', 'SK_FI02', 'SK_TH02', 'SK_IC03', 'SK_EA02'].includes(skillId);
    const tint = skillId === 'SK_ATK' ? 0xfef9c3 : (skillId.startsWith('SK_GR02') ? 0xffb8d4 : 0xffffff);

    return this.spawn(skillId === 'SK_ATK' ? 0.68 : 1.0, (g, light) => {
      const sprite = hdrGlowSprite(cfg.tex, isAoE ? 3.6 : 2.5, tint, skillId === 'SK_ATK' ? 1.8 : 1.45);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(isAoE ? 1.4 : 0.9, 0.08, 12, 36), hdrGlowMat(cfg.col, 1.9));
      ring.rotation.x = Math.PI / 2;
      const sparks = this._spawnSparks(g, isAoE ? 20 : 12, cfg.col, 0.075);
      g.add(sprite, ring);

      return (p) => {
        triggerImpact(p, 0.5, isAoE ? 0.3 : 0.18);
        if (light) light.intensity = Math.sin(p * Math.PI) * (isAoE ? 6.5 : 4.8);
        const swell = Math.sin(p * Math.PI);

        if (cfg.mode === 'arc' || skillId === 'SK_ATK') {
          const t = Math.min(1, p / 0.55);
          sprite.position.lerpVectors(fromPos, centerTarget, t);
          sprite.position.y += 0.95 + Math.sin(t * Math.PI) * (skillId === 'SK_ATK' ? 0.45 : 1.35);
          const sc = (isAoE ? 2.4 : 1.7) + (p >= 0.55 ? (p - 0.55) * 3.8 : 0);
          sprite.scale.set(sc, sc, 1);
        } else if (cfg.mode === 'strike') {
          sprite.position.set(centerTarget.x, centerTarget.y + 1.55 + (1 - Math.min(1, p * 2.4)) * 2.2, centerTarget.z);
          const sc = (isAoE ? 3.4 : 2.6) * (0.7 + swell * 0.5);
          sprite.scale.set(sc, sc, 1);
        } else if (cfg.mode === 'erupt') {
          sprite.position.set(centerTarget.x, centerTarget.y + 0.95 * Math.min(1, p * 2.0), centerTarget.z);
          const sc = (isAoE ? 3.6 : 2.6) * (0.4 + swell * 0.85);
          sprite.scale.set(sc, sc, 1);
        } else {
          sprite.position.set(centerTarget.x, centerTarget.y + 1.15 + p * 0.4, centerTarget.z);
          const sc = (isAoE ? 3.8 : 2.6) * (0.5 + swell * 0.85);
          sprite.scale.set(sc, sc, 1);
        }

        sprite.material.opacity = p > 0.75 ? (1 - p) / 0.25 : 1;
        ring.position.set(centerTarget.x, centerTarget.y + 0.14, centerTarget.z);
        ring.scale.setScalar(0.25 + p * (isAoE ? 2.6 : 1.8));
        ring.material.opacity = swell;

        sparks.forEach(({ m, a, speed, lift }) => {
          const r = 0.2 + p * speed * 1.3;
          m.position.set(centerTarget.x + Math.cos(a + p * 5) * r, centerTarget.y + 0.35 + swell * lift, centerTarget.z + Math.sin(a + p * 5) * r);
        });
      };
    }, cfg.col, centerTarget);
  }

  // === 4-Phase CrossGate Magic Seal Ritual powered by 1024x1024 Arcane Mandala + Ornate Golden Seal Card! ===
  async playSealRitual(fromPos, targetMesh, cardColorHex, success, shakes = 3) {
    const tPos = targetMesh.position.clone();
    const origScale = targetMesh.scale.clone();

    return this.spawn(3.2, (g, light) => {
      // 1. Razor-Sharp 1024x1024 Glowing Arcane Seal Mandala (dual counter-rotating layers on ground!)
      const mandalaTex = loadTextureCached('./assets/textures/magic_seal_mandala.png');
      const mOuter = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 3.4),
        new THREE.MeshBasicMaterial({
          map: mandalaTex,
          color: new THREE.Color(1.5, 1.5, 1.5), // HDR Bloom!
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      mOuter.rotation.x = -Math.PI / 2;
      mOuter.position.set(tPos.x, tPos.y + 0.04, tPos.z);
      mOuter.scale.setScalar(0.01);

      const mInner = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.3),
        new THREE.MeshBasicMaterial({
          map: mandalaTex,
          color: new THREE.Color(cardColorHex).multiplyScalar(1.6),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      mInner.rotation.x = -Math.PI / 2;
      mInner.position.set(tPos.x, tPos.y + 0.06, tPos.z);
      mInner.scale.setScalar(0.01);

      // 2. Translucent Rising Cyan-Gold Seal Light Cylinder
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.35, 2.8, 32, 1, true),
        hdrGlowMat(0x38bdf8, 1.1, 0.25)
      );
      pillar.position.set(tPos.x, tPos.y + 1.4, tPos.z);
      pillar.scale.set(0.01, 0.01, 0.01);

      // 3. Ornate Golden Seal Card (512x720 high-res front/back card!)
      const cardTex = loadTextureCached('./assets/textures/seal_card.png');
      const cardMat = new THREE.MeshBasicMaterial({
        map: cardTex,
        color: new THREE.Color(1.25, 1.25, 1.25),
        transparent: true,
        side: THREE.DoubleSide,
      });
      const cardMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.05), cardMat);
      g.add(mOuter, mInner, pillar, cardMesh);

      // 4. Spiral Energy Ribbons + Finale Starburst Sparks
      const ribbons = this._spawnSparks(g, 24, 0x7dd3fc, 0.075);
      const bursts = this._spawnSparks(g, 20, success ? 0xfde047 : 0x38bdf8, 0.095);
      bursts.forEach(({ m }) => { m.visible = false; });

      return (p) => {
        if (light) light.intensity = Math.sin(p * Math.PI) * 7.5;

        // Phase 1 (0 -> 0.18): Ornate Seal Card arcs from hero to hover above target
        if (p < 0.18) {
          const t = p / 0.18;
          cardMesh.position.lerpVectors(
            new THREE.Vector3(fromPos.x, fromPos.y + 1.1, fromPos.z),
            new THREE.Vector3(tPos.x, tPos.y + 2.55, tPos.z),
            t
          );
          cardMesh.position.y += Math.sin(t * Math.PI) * 1.1;
          cardMesh.rotation.y = t * Math.PI * 4;
          ribbons.forEach(({ m }) => { m.visible = false; });
        }
        // Phase 2 (0.18 -> 0.36): Arcane Mandala unfurls & rising magic pillar lights up!
        else if (p < 0.36) {
          const t = (p - 0.18) / 0.18;
          cardMesh.position.set(tPos.x, tPos.y + 2.55, tPos.z);
          cardMesh.rotation.y += 0.12;
          mOuter.scale.setScalar(0.05 + t * 1.05);
          mInner.scale.setScalar(0.05 + t * 1.05);
          mOuter.rotation.z = t * 2.2;
          mInner.rotation.z = -t * 3.4;
          pillar.scale.set(0.05 + t * 0.95, 0.05 + t * 0.95, 0.05 + t * 0.95);
          ribbons.forEach(({ m, a }, idx) => {
            m.visible = true;
            const h = ((t + (idx % 6) / 6) % 1) * 2.3;
            const r = 1.2 * (1 - h / 2.8);
            m.position.set(tPos.x + Math.cos(a + t * 8) * r, tPos.y + 0.1 + h, tPos.z + Math.sin(a + t * 8) * r);
          });
        }
        // Phase 3 (0.36 -> 0.78): Dramatic 1~3 Shakes + Creature pulsing into light!
        else if (p < 0.78) {
          const t = (p - 0.36) / 0.42;
          mOuter.rotation.z += 0.025;
          mInner.rotation.z -= 0.04;
          const wave = Math.sin(t * shakes * Math.PI * 2);
          cardMesh.position.set(tPos.x + wave * 0.16, tPos.y + 2.55, tPos.z);
          cardMesh.rotation.z = wave * 0.24;
          cardMesh.rotation.y += 0.07;
          const pulse = 0.76 + Math.abs(wave) * 0.14;
          targetMesh.scale.set(origScale.x * pulse, origScale.y * pulse, origScale.z * pulse);
          ribbons.forEach(({ m, a }, idx) => {
            const h = ((t * 2.5 + (idx % 6) / 6) % 1) * 2.4;
            const r = 1.15 * (1 - h / 2.7);
            m.position.set(tPos.x + Math.cos(a + t * 14) * r, tPos.y + 0.1 + h, tPos.z + Math.sin(a + t * 14) * r);
          });
        }
        // Phase 4 (0.78 -> 1.00): Success golden absorption OR Fail cyan shatter
        else {
          const t = (p - 0.78) / 0.22;
          ribbons.forEach(({ m }) => { m.visible = false; });
          mOuter.material.opacity = 1 - t;
          mInner.material.opacity = 1 - t;
          pillar.material.opacity = 0.25 * (1 - t);
          if (success) {
            if (t < 0.1) this.shake(0.28, 0.25);
            targetMesh.scale.setScalar(Math.max(0.001, 1 - t * 1.5));
            cardMesh.position.lerpVectors(
              new THREE.Vector3(tPos.x, tPos.y + 2.55, tPos.z),
              new THREE.Vector3(fromPos.x, fromPos.y + 1.3, fromPos.z),
              t
            );
            cardMesh.scale.setScalar(1.25 - t * 0.5);
          } else {
            if (t < 0.1) this.shake(0.22, 0.2);
            targetMesh.scale.copy(origScale);
            cardMesh.visible = false;
          }
          bursts.forEach(({ m, a, speed, lift }) => {
            m.visible = true;
            const r = 0.2 + t * speed * 1.4;
            m.position.set(tPos.x + Math.cos(a) * r, tPos.y + 0.8 + t * lift, tPos.z + Math.sin(a) * r);
          });
        }
      };
    }, success ? 0xfde047 : 0x38bdf8, tPos);
  }
}
