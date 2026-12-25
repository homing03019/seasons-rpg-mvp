import * as THREE from 'three';
import { getVfxGlbClone } from './modelFactory.js';

// High-Craft Smooth 3D VFX Engine powered by Blender .glb Kits + Dynamic Spell Point Lighting

function glowMat(color, opacity = 0.92, additive = true) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !additive,
  });
}

function smoothMat(color, emissive = 0x000000, emissiveIntensity = 0.5) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    flatShading: false,
    roughness: 0.24,
    transparent: true,
    opacity: 0.96,
  });
}

function setGroupOpacity(obj, opacity) {
  obj.traverse((c) => {
    if (c.isMesh && c.material) {
      c.material.transparent = true;
      c.material.opacity = Math.max(0, Math.min(1, opacity));
    }
  });
}

export class VFXPlayer {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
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
          if (obj.geometry && !obj.userData.shared) obj.geometry.dispose();
          if (obj.material && !obj.userData.shared) obj.material.dispose();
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
        light = new THREE.PointLight(lightColor, 0, 12);
        if (lightPos) light.position.copy(lightPos).add(new THREE.Vector3(0, 1.4, 0));
        group.add(light);
      }
      const tick = buildFn(group, light) || (() => {});
      this.active.push({ group, elapsed: 0, duration, tick, resolve });
    });
  }

  async playSkill(skillId, fromPos, targetPositions, onImpact = null) {
    const targets = Array.isArray(targetPositions) ? targetPositions : [targetPositions];
    const centerTarget = targets.reduce((acc, p) => acc.add(p.clone()), new THREE.Vector3()).divideScalar(targets.length || 1);
    let impacted = false;
    const triggerImpact = (p, threshold = 0.52) => {
      if (!impacted && p >= threshold) {
        impacted = true;
        if (onImpact) onImpact();
      }
    };

    // Fire skills using Blender vfx_fire_spiral.glb!
    if (skillId === 'SK_FI01' || skillId === 'SK_FI02' || skillId === 'SK_FI03') {
      const fireGlb = await getVfxGlbClone('fire_spiral');
      return this.spawn(1.05, (g, light) => {
        const model = fireGlb || new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), glowMat(0xff6b00));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 14, 36), glowMat(0xffae26, 0.9));
        ring.rotation.x = Math.PI / 2;
        g.add(model, ring);
        const sparks = [];
        for (let i = 0; i < 14; i++) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowMat(0xfde047, 0.95));
          g.add(sp);
          sparks.push({ sp, a: (i / 14) * Math.PI * 2, speed: 1.5 + (i % 4) * 0.5 });
        }
        return (p) => {
          triggerImpact(p, 0.55);
          if (light) light.intensity = Math.sin(p * Math.PI) * 5.5;
          if (skillId === 'SK_FI01') {
            const t = Math.min(1, p / 0.58);
            model.position.lerpVectors(fromPos, centerTarget, t);
            model.position.y += 0.75 + Math.sin(t * Math.PI) * 1.45;
            model.rotation.set(p * 8, p * 12, 0);
            model.scale.setScalar(p < 0.58 ? 0.9 : 0.9 + (p - 0.58) * 2.2);
          } else if (skillId === 'SK_FI02') {
            model.position.set(centerTarget.x, centerTarget.y + 0.55, centerTarget.z);
            model.scale.setScalar(0.5 + p * 2.4);
            model.rotation.y = p * 10;
          } else {
            const t = Math.min(1, p * 1.5);
            model.position.lerpVectors(fromPos, centerTarget, t);
            model.position.y += 0.85;
            model.scale.set(1.1 + p * 1.3, 1.1 + p * 1.3, 1.6 + p * 1.8);
            model.rotation.z = p * 14;
          }
          ring.position.set(centerTarget.x, centerTarget.y + 0.14, centerTarget.z);
          ring.scale.setScalar(0.2 + p * 2.4);
          ring.material.opacity = Math.sin(p * Math.PI);
          setGroupOpacity(model, p > 0.75 ? (1 - p) / 0.25 : 1.0);
          sparks.forEach(({ sp, a, speed }) => {
            const r = 0.25 + p * speed * 1.35;
            sp.position.set(centerTarget.x + Math.cos(a + p * 4) * r, centerTarget.y + 0.4 + Math.sin(p * Math.PI) * 1.6, centerTarget.z + Math.sin(a + p * 4) * r);
            sp.material.opacity = Math.sin(p * Math.PI);
          });
        };
      }, 0xff6b00, centerTarget);
    }

    // Grass skills using Blender vfx_leaf_blossom.glb!
    if (skillId === 'SK_GR01' || skillId === 'SK_GR02' || skillId === 'SK_GR03') {
      const leafGlb = await getVfxGlbClone('leaf_blossom');
      return this.spawn(1.05, (g, light) => {
        const model = leafGlb || new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.1, 14, 32), glowMat(0x4ade80));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 14, 36), glowMat(skillId === 'SK_GR02' ? 0xf9a8d4 : 0x4ade80, 0.88));
        ring.rotation.x = Math.PI / 2;
        g.add(model, ring);
        return (p) => {
          triggerImpact(p, 0.5);
          if (light) light.intensity = Math.sin(p * Math.PI) * 4.2;
          if (skillId === 'SK_GR01') {
            model.position.lerpVectors(fromPos, centerTarget, Math.min(1, p * 1.6));
            model.position.y += 0.72;
            model.rotation.y = p * 15;
            model.scale.setScalar(0.85 + Math.sin(p * Math.PI) * 0.55);
          } else if (skillId === 'SK_GR02') {
            model.position.set(centerTarget.x, centerTarget.y + 0.25 + p * 1.4, centerTarget.z);
            model.rotation.y = p * 8;
            model.scale.setScalar(0.7 + Math.sin(p * Math.PI) * 0.6);
          } else {
            model.position.set(centerTarget.x, centerTarget.y + 0.35 + p * 1.1, centerTarget.z);
            model.rotation.y = p * 14;
            model.scale.setScalar(0.8 + Math.sin(p * Math.PI) * 1.9);
          }
          ring.position.set(centerTarget.x, centerTarget.y + 0.12 + p * 0.9, centerTarget.z);
          ring.scale.setScalar(0.4 + p * 1.8);
          ring.material.opacity = Math.sin(p * Math.PI);
          setGroupOpacity(model, p > 0.76 ? (1 - p) / 0.24 : 1);
        };
      }, 0x4ade80, centerTarget);
    }

    // Thunder skills using Blender vfx_lightning_arc.glb!
    if (skillId === 'SK_TH01' || skillId === 'SK_TH02' || skillId === 'SK_TH03') {
      const boltGlb = await getVfxGlbClone('lightning_arc');
      return this.spawn(0.95, (g, light) => {
        const model = boltGlb || new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 3.8, 12), glowMat(0xfde047));
        model.position.copy(centerTarget);
        g.add(model);
        return (p) => {
          triggerImpact(p, 0.38);
          if (light) light.intensity = (p < 0.7 ? (Math.floor(p * 24) % 2 ? 7.0 : 2.5) : 0);
          model.scale.setScalar(skillId === 'SK_TH02' ? 1.35 : 0.95);
          model.rotation.y = p * 6;
          model.visible = p < 0.78 && (Math.floor(p * 26) % 3 !== 0);
          setGroupOpacity(model, p > 0.65 ? (1 - p) / 0.35 : 1);
        };
      }, 0xfde047, centerTarget);
    }

    // Ice skills using Blender vfx_ice_crystal.glb!
    if (skillId === 'SK_IC01' || skillId === 'SK_IC02' || skillId === 'SK_IC03') {
      const iceGlb = await getVfxGlbClone('ice_crystal');
      return this.spawn(1.1, (g, light) => {
        const model = iceGlb || new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.5, 16), smoothMat(0x7dd3fc, 0x38bdf8, 0.6));
        model.position.copy(centerTarget);
        g.add(model);
        return (p) => {
          triggerImpact(p, 0.42);
          if (light) light.intensity = Math.sin(p * Math.PI) * 4.5;
          const rise = Math.sin(Math.min(1, p * 1.25) * Math.PI);
          const sc = skillId === 'SK_IC03' ? 1.55 : 1.05;
          model.scale.set(sc, Math.max(0.05, rise * sc), sc);
          model.rotation.y = p * (skillId === 'SK_IC02' ? 6 : 2);
          setGroupOpacity(model, p > 0.72 ? (1 - p) / 0.28 : 0.95);
        };
      }, 0x38bdf8, centerTarget);
    }

    // === 2v2 ACTIVE COMBO SKILLS: Dual Blender VFX .glb Choreography! ===
    if (skillId.startsWith('CB_')) {
      const pairMap = {
        CB_GR_FI: ['leaf_blossom', 'fire_spiral', 0xff7b42],
        CB_FI_TH: ['fire_spiral', 'lightning_arc', 0xfacc15],
        CB_TH_IC: ['lightning_arc', 'ice_crystal', 0x38bdf8],
        CB_IC_GR: ['ice_crystal', 'leaf_blossom', 0x4ade80],
        CB_GR_TH: ['leaf_blossom', 'lightning_arc', 0xa3e635],
        CB_FI_IC: ['fire_spiral', 'ice_crystal', 0x7dd3fc],
      };
      const [vfxA, vfxB, lCol] = pairMap[skillId] || pairMap.CB_GR_FI;
      const [mA, mB] = await Promise.all([getVfxGlbClone(vfxA), getVfxGlbClone(vfxB)]);
      return this.spawn(1.5, (g, light) => {
        const aObj = mA || new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 14), glowMat(lCol));
        const bObj = mB || new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.12, 14, 36), glowMat(0xffffff));
        const shockRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.10, 14, 40), glowMat(lCol, 0.92));
        shockRing.rotation.x = Math.PI / 2;
        g.add(aObj, bObj, shockRing);
        return (p) => {
          triggerImpact(p, 0.5);
          if (light) light.intensity = Math.sin(p * Math.PI) * 8.0;
          aObj.position.set(centerTarget.x, centerTarget.y + 0.4 + p * 0.9, centerTarget.z);
          aObj.rotation.y = p * 12;
          aObj.scale.setScalar(0.6 + Math.sin(p * Math.PI) * 1.9);
          bObj.position.set(centerTarget.x, centerTarget.y + 0.25 + p * 0.5, centerTarget.z);
          bObj.rotation.y = -p * 10;
          bObj.scale.setScalar(0.5 + Math.sin(p * Math.PI) * 1.75);
          shockRing.position.set(centerTarget.x, centerTarget.y + 0.15, centerTarget.z);
          shockRing.scale.setScalar(0.3 + p * 2.9);
          shockRing.material.opacity = Math.sin(p * Math.PI);
          const fade = p > 0.78 ? (1 - p) / 0.22 : 1;
          setGroupOpacity(aObj, fade);
          setGroupOpacity(bObj, fade);
        };
      }, lCol, centerTarget);
    }

    // === Seasonal Field Rewrite & Remaining Smooth High-Segment VFX ===
    const colMap = {
      SK_ATK: 0xfef08a,
      SK_SE_SP: 0xff9ec2, SK_SE_SU: 0xff8c24, SK_SE_AU: 0xe85d35, SK_SE_WI: 0xbae6fd,
      SK_WA01: 0x38bdf8, SK_WA02: 0x0ea5e9, SK_WI01: 0x2dd4bf, SK_WI02: 0x5eead4,
      SK_EA01: 0xd97706, SK_EA02: 0xb45309, SK_LI01: 0xfde047, SK_LI02: 0xfef08a,
      SK_DK01: 0x8b5cf6, SK_DK02: 0xa855f7,
    };
    const col = colMap[skillId] || 0x38bdf8;
    const isSeason = skillId.startsWith('SK_SE_');
    return this.spawn(isSeason ? 1.25 : 0.85, (g, light) => {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(isSeason ? 0.6 : 0.36, 22, 16), smoothMat(col, col, 0.85));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(isSeason ? 3.0 : 0.85, 0.08, 14, 40), glowMat(col, 0.9));
      ring.rotation.x = Math.PI / 2;
      g.add(orb, ring);
      return (p) => {
        triggerImpact(p, 0.5);
        if (light) light.intensity = Math.sin(p * Math.PI) * 5.0;
        if (isSeason) {
          orb.visible = false;
          ring.position.set(0, 0.2 + p * 3.8, 0);
          ring.scale.setScalar(0.8 + p * 0.6);
          ring.material.opacity = Math.sin(p * Math.PI);
        } else {
          const t = Math.min(1, p / 0.56);
          orb.position.lerpVectors(fromPos, centerTarget, t);
          orb.position.y += 0.68 + Math.sin(t * Math.PI) * 0.6;
          orb.scale.setScalar(p < 0.56 ? 0.9 : 0.9 + (p - 0.56) * 1.9);
          orb.material.opacity = p > 0.7 ? (1 - p) / 0.3 : 0.95;
          ring.position.set(centerTarget.x, centerTarget.y + 0.18, centerTarget.z);
          ring.scale.setScalar(0.2 + p * 2.1);
          ring.material.opacity = Math.sin(p * Math.PI);
        }
      };
    }, col, centerTarget);
  }

  // === 4-Phase CrossGate Magic Seal Circle powered by Blender vfx_seal_card.glb + vfx_seal_circle.glb! ===
  async playSealRitual(fromPos, targetMesh, cardColorHex, success, shakes = 3) {
    const tPos = targetMesh.position.clone();
    const origScale = targetMesh.scale.clone();
    const [cardGlb, circleGlb] = await Promise.all([
      getVfxGlbClone('seal_card'),
      getVfxGlbClone('seal_circle'),
    ]);

    return this.spawn(3.15, (g, light) => {
      const cardObj = cardGlb || new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.06), smoothMat(0xfde047, 0xf59e0b, 0.5));
      // Tint central crystal gem to card tier / element color!
      cardObj.traverse((c) => {
        if (c.isMesh && (c.name.includes('CenterGem') || c.name.includes('Stud'))) {
          c.material.color.setHex(cardColorHex);
          if (c.material.emissive) c.material.emissive.setHex(cardColorHex);
        }
      });
      g.add(cardObj);

      const circleObj = circleGlb || new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 14, 36), glowMat(0x38bdf8));
      circleObj.position.set(tPos.x, tPos.y + 0.03, tPos.z);
      circleObj.scale.setScalar(0.01);
      g.add(circleObj);

      const burstOrbs = [];
      for (let i = 0; i < 16; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glowMat(success ? 0xfde047 : 0x38bdf8, 0.95));
        b.visible = false;
        g.add(b);
        burstOrbs.push({ b, dir: new THREE.Vector3((Math.random()-0.5)*3.4, 0.5 + Math.random()*2.3, (Math.random()-0.5)*3.4) });
      }

      return (p) => {
        if (light) light.intensity = Math.sin(p * Math.PI) * 6.0;
        // Phase 1 (0 -> 0.18): Ornate Seal Card arcs above target
        if (p < 0.18) {
          const t = p / 0.18;
          cardObj.position.lerpVectors(
            new THREE.Vector3(fromPos.x, fromPos.y + 1.0, fromPos.z),
            new THREE.Vector3(tPos.x, tPos.y + 2.35, tPos.z),
            t
          );
          cardObj.position.y += Math.sin(t * Math.PI) * 1.15;
          cardObj.rotation.y = t * Math.PI * 3;
        }
        // Phase 2 (0.18 -> 0.36): Magic Seal Circle & Rising Helical Ribbons bloom open!
        else if (p < 0.36) {
          const t = (p - 0.18) / 0.18;
          cardObj.position.set(tPos.x, tPos.y + 2.35, tPos.z);
          cardObj.rotation.y += 0.1;
          circleObj.scale.setScalar(0.04 + t * 1.1);
          circleObj.rotation.y = t * 3.8;
        }
        // Phase 3 (0.36 -> 0.78): Dramatic 1~3 Shakes + Energy Absorption
        else if (p < 0.78) {
          const t = (p - 0.36) / 0.42;
          circleObj.rotation.y += 0.06;
          const wave = Math.sin(t * shakes * Math.PI * 2);
          cardObj.position.set(tPos.x + wave * 0.15, tPos.y + 2.35, tPos.z);
          cardObj.rotation.z = wave * 0.26;
          cardObj.rotation.y += 0.08;
          const pulse = 0.74 + Math.abs(wave) * 0.14;
          targetMesh.scale.set(origScale.x * pulse, origScale.y * pulse, origScale.z * pulse);
        }
        // Phase 4 (0.78 -> 1.00): Success golden absorption OR Fail cyan burst
        else {
          const t = (p - 0.78) / 0.22;
          setGroupOpacity(circleObj, 1 - t);
          if (success) {
            targetMesh.scale.setScalar(Math.max(0.001, 1 - t * 1.45));
            cardObj.position.lerpVectors(
              new THREE.Vector3(tPos.x, tPos.y + 2.35, tPos.z),
              new THREE.Vector3(fromPos.x, fromPos.y + 1.2, fromPos.z),
              t
            );
            cardObj.scale.setScalar(1.25 - t * 0.55);
          } else {
            targetMesh.scale.copy(origScale);
            cardObj.visible = false;
          }
          burstOrbs.forEach(({ b, dir }) => {
            b.visible = true;
            b.position.set(tPos.x + dir.x * t, tPos.y + 0.8 + dir.y * t, tPos.z + dir.z * t);
            b.material.opacity = 1 - t;
          });
        }
      };
    }, success ? 0xfde047 : 0x38bdf8, tPos);
  }
}
