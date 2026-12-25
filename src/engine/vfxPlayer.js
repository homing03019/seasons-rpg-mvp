import * as THREE from 'three';

// 1-to-1 Unique Low-Poly 3D VFX Engine + 4-Phase CrossGate Magic Seal Circle (`VFX_SEAL_KIT`)

function glowMat(color, opacity = 0.92, additive = false) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !additive,
  });
}

function flatMat(color, emissive = 0x000000, emissiveIntensity = 0.4) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    flatShading: true,
    roughness: 0.4,
    transparent: true,
    opacity: 0.95,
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
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
        this.active.splice(i, 1);
        fx.resolve();
      }
    }
  }

  spawn(duration, buildFn) {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.scene.add(group);
      const tick = buildFn(group) || (() => {});
      this.active.push({ group, elapsed: 0, duration, tick, resolve });
    });
  }

  // Play 1-to-1 unique 3D VFX for any of the 33 skills
  async playSkill(skillId, fromPos, targetPositions, onImpact = null) {
    const targets = Array.isArray(targetPositions) ? targetPositions : [targetPositions];
    const centerTarget = targets.reduce((acc, p) => acc.add(p.clone()), new THREE.Vector3()).divideScalar(targets.length || 1);
    let impacted = false;
    const triggerImpact = (p, threshold = 0.55) => {
      if (!impacted && p >= threshold) {
        impacted = true;
        if (onImpact) onImpact();
      }
    };

    switch (skillId) {
      case 'SK_ATK':
        return this.spawn(0.65, (g) => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 6), glowMat(0xffffff, 0.85, true));
          const burst = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), glowMat(0xfef08a, 0.9, true));
          burst.visible = false;
          g.add(cone, burst);
          return (p) => {
            if (p < 0.55) {
              const t = p / 0.55;
              cone.position.lerpVectors(fromPos, centerTarget, t);
              cone.position.y += 0.6;
              cone.lookAt(centerTarget.x, centerTarget.y + 0.6, centerTarget.z);
              cone.rotateX(Math.PI / 2);
            } else {
              triggerImpact(p, 0.55);
              cone.visible = false;
              burst.visible = true;
              const t = (p - 0.55) / 0.45;
              burst.position.set(centerTarget.x, centerTarget.y + 0.65, centerTarget.z);
              burst.scale.setScalar(0.4 + t * 1.5);
              burst.rotation.y += 0.3;
              burst.material.opacity = 1 - t;
            }
          };
        });

      case 'SK_GR01': // 飛葉旋斬: 3 sharp crescent green leaves orbiting & slashing
        return this.spawn(0.85, (g) => {
          const leaves = [];
          for (let i = 0; i < 3; i++) {
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 4), flatMat(0x4ade80, 0x16a34a, 0.55));
            leaf.scale.set(1, 1, 0.25);
            g.add(leaf);
            leaves.push(leaf);
          }
          return (p) => {
            triggerImpact(p, 0.52);
            const pos = new THREE.Vector3().lerpVectors(fromPos, centerTarget, Math.min(1, p * 1.7));
            leaves.forEach((l, i) => {
              const ang = p * 14 + (i * Math.PI * 2) / 3;
              const rad = p < 0.6 ? 0.55 : 0.55 + (p - 0.6) * 2.2;
              l.position.set(pos.x + Math.cos(ang) * rad, pos.y + 0.7 + Math.sin(ang * 2) * 0.2, pos.z + Math.sin(ang) * rad);
              l.rotation.set(0.6, ang, 1.1);
              l.material.opacity = p > 0.7 ? (1 - p) / 0.3 : 1;
            });
          };
        });

      case 'SK_GR02': // 花瓣治癒: Blooming low-poly flower bud under ally + rising green sparkles
        return this.spawn(1.0, (g) => {
          const petals = [];
          for (let i = 0; i < 6; i++) {
            const pet = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 4), flatMat(0xf9a8d4, 0xf472b6, 0.45));
            pet.position.set(centerTarget.x, centerTarget.y + 0.1, centerTarget.z);
            g.add(pet);
            petals.push(pet);
          }
          const motes = [];
          for (let i = 0; i < 12; i++) {
            const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), glowMat(0x86efac, 0.95, true));
            g.add(m);
            motes.push({ m, a: i * 0.9, r: 0.35 + (i % 3) * 0.22 });
          }
          return (p) => {
            triggerImpact(p, 0.45);
            petals.forEach((pet, i) => {
              const a = (i / 6) * Math.PI * 2;
              pet.rotation.set(0, a, 0.25 + Math.sin(p * Math.PI) * 0.9);
              pet.position.set(centerTarget.x + Math.cos(a) * 0.45 * p, centerTarget.y + 0.25, centerTarget.z + Math.sin(a) * 0.45 * p);
              pet.material.opacity = p > 0.7 ? (1 - p) / 0.3 : 0.95;
            });
            motes.forEach(({ m, a, r }) => {
              m.position.set(centerTarget.x + Math.cos(a + p * 5) * r, centerTarget.y + 0.2 + p * 1.9, centerTarget.z + Math.sin(a + p * 5) * r);
              m.material.opacity = Math.sin(p * Math.PI);
            });
          };
        });

      case 'SK_GR03': // 繁花風暴: Twin swirling vine rings + blossom tornado across enemies
        return this.spawn(1.15, (g) => {
          const rings = [];
          for (let i = 0; i < 4; i++) {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65 + i * 0.35, 0.08, 5, 14), flatMat(0x22c55e, 0x15803d, 0.45));
            ring.rotation.x = Math.PI / 2;
            g.add(ring);
            rings.push(ring);
          }
          const petals = [];
          for (let i = 0; i < 18; i++) {
            const pet = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), flatMat(0xff9ec2, 0xf472b6, 0.55));
            pet.scale.set(1.2, 0.3, 0.9);
            g.add(pet);
            petals.push({ pet, a: i * 0.7, h: (i % 6) * 0.32 });
          }
          return (p) => {
            triggerImpact(p, 0.55);
            rings.forEach((r, i) => {
              r.position.set(centerTarget.x, centerTarget.y + 0.25 + i * 0.45 * Math.sin(p * Math.PI), centerTarget.z);
              r.rotation.z = p * (i % 2 ? 12 : -12);
              r.scale.setScalar(0.3 + Math.sin(p * Math.PI) * 1.25);
              r.material.opacity = Math.sin(p * Math.PI);
            });
            petals.forEach(({ pet, a, h }) => {
              const rad = 0.5 + p * 2.2;
              pet.position.set(centerTarget.x + Math.cos(a + p * 10) * rad, centerTarget.y + 0.2 + h + p * 1.2, centerTarget.z + Math.sin(a + p * 10) * rad);
              pet.rotation.set(p * 8, p * 6, 0);
              pet.material.opacity = p > 0.75 ? (1 - p) / 0.25 : 1;
            });
          };
        });

      case 'SK_FI01': // 星火彈: Parabolic faceted fireball + bursting ember cubes
        return this.spawn(0.85, (g) => {
          const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), flatMat(0xff9b26, 0xff4500, 0.85));
          const embers = [];
          for (let i = 0; i < 10; i++) {
            const e = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), glowMat(0xfde047, 0.95, true));
            e.visible = false;
            g.add(e);
            embers.push({ e, dir: new THREE.Vector3((Math.random()-0.5)*2.8, 0.8 + Math.random()*1.8, (Math.random()-0.5)*2.8) });
          }
          g.add(orb);
          return (p) => {
            if (p < 0.6) {
              const t = p / 0.6;
              orb.position.lerpVectors(fromPos, centerTarget, t);
              orb.position.y += 0.65 + Math.sin(t * Math.PI) * 1.4;
              orb.rotation.set(t * 10, t * 8, 0);
            } else {
              triggerImpact(p, 0.6);
              orb.visible = false;
              const t = (p - 0.6) / 0.4;
              embers.forEach(({ e, dir }) => {
                e.visible = true;
                e.position.set(centerTarget.x + dir.x * t, centerTarget.y + 0.6 + dir.y * t - t * t * 1.1, centerTarget.z + dir.z * t);
                e.rotation.set(t * 9, t * 9, 0);
                e.material.opacity = 1 - t;
              });
            }
          };
        });

      case 'SK_FI02': // 熾焰光環: Ground jagged fire ring expanding + perimeter fire pillars
        return this.spawn(1.0, (g) => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.14, 5, 12), glowMat(0xff6b00, 0.95, true));
          ring.rotation.x = Math.PI / 2;
          g.add(ring);
          const pillars = [];
          for (let i = 0; i < 8; i++) {
            const pil = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.35, 5), glowMat(0xffae26, 0.9, true));
            g.add(pil);
            pillars.push(pil);
          }
          return (p) => {
            triggerImpact(p, 0.48);
            const r = 0.4 + p * 2.6;
            ring.position.set(centerTarget.x, centerTarget.y + 0.15, centerTarget.z);
            ring.scale.setScalar(r);
            ring.rotation.z = p * 5;
            ring.material.opacity = 1 - p;
            pillars.forEach((pil, i) => {
              const a = (i / 8) * Math.PI * 2 + p * 2;
              pil.position.set(centerTarget.x + Math.cos(a) * r * 0.72, centerTarget.y + 0.6 * Math.sin(p * Math.PI), centerTarget.z + Math.sin(a) * r * 0.72);
              pil.scale.y = 0.2 + Math.sin(p * Math.PI) * 1.25;
              pil.material.opacity = Math.sin(p * Math.PI);
            });
          };
        });

      case 'SK_FI03': // 烈陽吐息: Miniature low-poly sun core + high-energy red-gold fire beam
        return this.spawn(1.05, (g) => {
          const sun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), glowMat(0xfde047, 0.95, true));
          const dist = fromPos.distanceTo(centerTarget);
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, dist, 7), glowMat(0xff5500, 0.88, true));
          beam.visible = false;
          g.add(sun, beam);
          return (p) => {
            sun.position.set(fromPos.x, fromPos.y + 0.9, fromPos.z);
            sun.scale.setScalar(0.3 + Math.sin(p * Math.PI) * 1.1);
            sun.rotation.y += 0.25;
            if (p >= 0.3) {
              triggerImpact(p, 0.45);
              beam.visible = true;
              const mid = new THREE.Vector3().lerpVectors(fromPos, centerTarget, 0.5);
              beam.position.set(mid.x, mid.y + 0.75, mid.z);
              beam.lookAt(centerTarget.x, centerTarget.y + 0.75, centerTarget.z);
              beam.rotateX(Math.PI / 2);
              const t = (p - 0.3) / 0.7;
              beam.scale.set(0.6 + Math.sin(t * Math.PI) * 1.1, 1, 0.6 + Math.sin(t * Math.PI) * 1.1);
              beam.material.opacity = 1 - t * 0.9;
            }
          };
        });

      case 'SK_TH01': // 電光箭: High-speed jagged golden lightning arrow
        return this.spawn(0.6, (g) => {
          const bolt = new THREE.Group();
          const bMat = glowMat(0xfde047, 0.98, true);
          for (let i = 0; i < 4; i++) {
            const seg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.7), bMat);
            seg.position.set((i % 2 ? 0.14 : -0.14), 0, (i - 1.5) * 0.55);
            seg.rotation.y = i % 2 ? -0.35 : 0.35;
            bolt.add(seg);
          }
          g.add(bolt);
          return (p) => {
            triggerImpact(p, 0.45);
            bolt.position.lerpVectors(fromPos, centerTarget, Math.min(1, p * 1.8));
            bolt.position.y += 0.7;
            bolt.lookAt(centerTarget.x, centerTarget.y + 0.7, centerTarget.z);
            bolt.visible = Math.floor(p * 18) % 2 === 0 || p < 0.5;
          };
        });

      case 'SK_TH02': // 落雷震環: Sky thundercloud + forked vertical bolt + starburst electric ring
        return this.spawn(1.0, (g) => {
          const cloud = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), flatMat(0x475569, 0x1e293b, 0.2));
          cloud.scale.set(1.8, 0.65, 1.3);
          cloud.position.set(centerTarget.x, centerTarget.y + 4.2, centerTarget.z);
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.08, 4.2, 5), glowMat(0xfef08a, 0.98, true));
          bolt.position.set(centerTarget.x, centerTarget.y + 2.1, centerTarget.z);
          bolt.visible = false;
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 1.8, 10), glowMat(0xfacc15, 0.9, true));
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(centerTarget.x, centerTarget.y + 0.1, centerTarget.z);
          ring.visible = false;
          g.add(cloud, bolt, ring);
          return (p) => {
            if (p > 0.25 && p < 0.75) {
              triggerImpact(p, 0.35);
              bolt.visible = Math.floor(p * 24) % 2 === 0;
              ring.visible = true;
              const t = (p - 0.25) / 0.5;
              ring.scale.setScalar(0.3 + t * 1.45);
              ring.rotation.z = t * 6;
              ring.material.opacity = 1 - t;
            } else {
              bolt.visible = false;
              ring.visible = false;
            }
            cloud.material.opacity = p > 0.75 ? (1 - p) / 0.25 : 0.95;
          };
        });

      case 'SK_IC01': // 冰晶突刺: 3 erupting angled hexagonal ice spikes
        return this.spawn(0.95, (g) => {
          const spikes = [];
          const offsets = [[0, 0, 1.5, 0], [-0.45, 0.25, 1.05, 0.28], [0.45, -0.2, 1.15, -0.25]];
          offsets.forEach(([ox, oz, h, tilt]) => {
            const s = new THREE.Mesh(new THREE.ConeGeometry(0.24, h, 6), flatMat(0x7dd3fc, 0x38bdf8, 0.55));
            s.position.set(centerTarget.x + ox, centerTarget.y - 0.4, centerTarget.z + oz);
            s.rotation.z = tilt;
            g.add(s);
            spikes.push({ s, h });
          });
          return (p) => {
            triggerImpact(p, 0.42);
            spikes.forEach(({ s, h }, idx) => {
              const local = Math.max(0, Math.min(1, (p - idx * 0.08) * 1.5));
              const rise = Math.sin(local * Math.PI);
              s.position.y = centerTarget.y - 0.3 + rise * (h * 0.7);
              s.material.opacity = p > 0.72 ? (1 - p) / 0.28 : 0.9;
            });
          };
        });

      case 'SK_IC02': // 霜雪壁壘: 6 floating hexagonal ice shield panels forming an arc
        return this.spawn(0.95, (g) => {
          const panels = [];
          for (let i = 0; i < 6; i++) {
            const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 6), flatMat(0xbae6fd, 0x38bdf8, 0.5));
            pan.rotation.x = Math.PI / 2;
            g.add(pan);
            panels.push(pan);
          }
          return (p) => {
            triggerImpact(p, 0.4);
            panels.forEach((pan, i) => {
              const a = (i / 6) * Math.PI * 2 + p * 2.5;
              const r = 0.75 + (1 - Math.sin(p * Math.PI)) * 0.35;
              pan.position.set(centerTarget.x + Math.cos(a) * r, centerTarget.y + 0.75, centerTarget.z + Math.sin(a) * r);
              pan.lookAt(centerTarget.x, centerTarget.y + 0.75, centerTarget.z);
              pan.material.opacity = Math.sin(p * Math.PI) * 0.85;
            });
          };
        });

      case 'SK_IC03': // 寒霜星爆: Giant falling spinning snowflake shattering into frost cluster
        return this.spawn(1.15, (g) => {
          const flake = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), flatMat(0xe0f2fe, 0x38bdf8, 0.75));
          flake.scale.set(1.4, 0.25, 1.4);
          const shards = [];
          for (let i = 0; i < 12; i++) {
            const sh = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.75, 5), flatMat(0x7dd3fc, 0x0ea5e9, 0.55));
            sh.visible = false;
            g.add(sh);
            shards.push({ sh, a: (i / 12) * Math.PI * 2 });
          }
          g.add(flake);
          return (p) => {
            if (p < 0.52) {
              const t = p / 0.52;
              flake.position.set(centerTarget.x, centerTarget.y + 4.0 - t * 3.5, centerTarget.z);
              flake.rotation.y = t * 8;
            } else {
              triggerImpact(p, 0.52);
              flake.visible = false;
              const t = (p - 0.52) / 0.48;
              shards.forEach(({ sh, a }) => {
                sh.visible = true;
                const r = 0.4 + t * 2.4;
                sh.position.set(centerTarget.x + Math.cos(a) * r, centerTarget.y + 0.35 + Math.sin(t * Math.PI) * 0.7, centerTarget.z + Math.sin(a) * r);
                sh.rotation.z = a;
                sh.material.opacity = 1 - t;
              });
            }
          };
        });

      // === 2v2 Active Combo Skills (Spectacular Dual-Element Choreography) ===
      case 'CB_GR_FI': // 花焰綻放: Swirling sakura petal vortex igniting dual golden-orange fire rings!
        return this.spawn(1.45, (g) => {
          const fireRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 6, 16), glowMat(0xff6b00, 0.95, true));
          const fireRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.14, 6, 16), glowMat(0xfde047, 0.9, true));
          fireRing1.rotation.x = Math.PI / 2;
          fireRing2.rotation.x = Math.PI / 2;
          const petals = [];
          for (let i = 0; i < 28; i++) {
            const pet = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.14, 0),
              glowMat(i % 2 === 0 ? 0xff9ec2 : 0xffae26, 0.95, true)
            );
            pet.scale.set(1.4, 0.35, 1.0);
            g.add(pet);
            petals.push({ pet, a: i * 0.65, r0: 0.4 + (i % 5) * 0.35, y0: (i % 4) * 0.35 });
          }
          g.add(fireRing1, fireRing2);
          return (p) => {
            triggerImpact(p, 0.52);
            const swell = Math.sin(p * Math.PI);
            fireRing1.position.set(centerTarget.x, centerTarget.y + 0.35 + p * 0.6, centerTarget.z);
            fireRing2.position.set(centerTarget.x, centerTarget.y + 0.8 + p * 0.9, centerTarget.z);
            fireRing1.scale.setScalar(0.35 + p * 1.75);
            fireRing2.scale.setScalar(0.25 + p * 1.9);
            fireRing1.rotation.z = p * 8;
            fireRing2.rotation.z = -p * 10;
            fireRing1.material.opacity = swell;
            fireRing2.material.opacity = swell * 0.9;
            petals.forEach(({ pet, a, r0, y0 }) => {
              const rad = r0 + p * 2.5;
              pet.position.set(
                centerTarget.x + Math.cos(a + p * 11) * rad,
                centerTarget.y + 0.25 + y0 + p * 1.6,
                centerTarget.z + Math.sin(a + p * 11) * rad
              );
              pet.rotation.set(p * 10, p * 8, 0);
              pet.material.opacity = p > 0.78 ? (1 - p) / 0.22 : 1;
            });
          };
        });

      case 'CB_FI_TH': // 過載爆裂: Crimson flame sphere pierced by golden lightning → plasma nova!
        return this.spawn(1.35, (g) => {
          const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), glowMat(0xff4500, 0.95, true));
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.1, 4.5, 5), glowMat(0xfef08a, 0.98, true));
          const nova = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), glowMat(0xffffff, 0.9, true));
          nova.visible = false;
          g.add(core, bolt, nova);
          return (p) => {
            core.position.set(centerTarget.x, centerTarget.y + 1.0, centerTarget.z);
            bolt.position.set(centerTarget.x, centerTarget.y + 3.0, centerTarget.z);
            if (p < 0.55) {
              const t = p / 0.55;
              core.scale.setScalar(0.3 + t * 1.4);
              core.rotation.set(t * 10, t * 12, 0);
              bolt.visible = t > 0.45 && Math.floor(t * 25) % 2 === 0;
            } else {
              triggerImpact(p, 0.55);
              core.visible = false;
              bolt.visible = false;
              nova.visible = true;
              const t = (p - 0.55) / 0.45;
              nova.position.set(centerTarget.x, centerTarget.y + 0.9, centerTarget.z);
              nova.scale.setScalar(0.6 + t * 2.8);
              nova.material.color.setHex(t < 0.35 ? 0xfef08a : 0xff6b00);
              nova.material.opacity = 1 - t;
            }
          };
        });

      case 'CB_TH_IC': // 超導極光: Prism ice pillars refracting golden aurora lightning net!
        return this.spawn(1.4, (g) => {
          const pillars = [];
          const beams = [];
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const pil = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.9, 6), flatMat(0xbae6fd, 0x38bdf8, 0.65));
            pil.position.set(centerTarget.x + Math.cos(a) * 1.65, centerTarget.y - 0.5, centerTarget.z + Math.sin(a) * 1.65);
            g.add(pil);
            pillars.push(pil);
            const bm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3.2), glowMat(0xfde047, 0.95, true));
            bm.position.set(centerTarget.x, centerTarget.y + 1.0, centerTarget.z);
            bm.rotation.y = a + 0.5;
            bm.visible = false;
            g.add(bm);
            beams.push(bm);
          }
          return (p) => {
            triggerImpact(p, 0.5);
            pillars.forEach((pil) => {
              pil.position.y = centerTarget.y - 0.5 + Math.sin(p * Math.PI) * 1.3;
              pil.material.opacity = p > 0.78 ? (1 - p) / 0.22 : 0.92;
            });
            beams.forEach((bm, i) => {
              bm.visible = p > 0.35 && p < 0.85 && Math.floor(p * 26 + i) % 2 === 0;
              bm.rotation.y += 0.08;
            });
          };
        });

      case 'CB_IC_GR': // 霜露新生: Giant crystal ice lotus blooming + emerald healing dew
      case 'CB_GR_TH': // 森雷藤網: Electrified emerald vine dome
      case 'CB_FI_IC': // 蒸氣迷霧: Red-blue twin swirls bursting into glowing steam cloud
        return this.spawn(1.35, (g) => {
          const colA = skillId === 'CB_IC_GR' ? 0x7dd3fc : skillId === 'CB_GR_TH' ? 0x22c55e : 0xff6b00;
          const colB = skillId === 'CB_IC_GR' ? 0x4ade80 : skillId === 'CB_GR_TH' ? 0xfacc15 : 0x38bdf8;
          const orbA = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), glowMat(colA, 0.92, true));
          const orbB = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), glowMat(colB, 0.92, true));
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.16, 6, 18), glowMat(0xffffff, 0.85, true));
          ring.rotation.x = Math.PI / 2;
          g.add(orbA, orbB, ring);
          return (p) => {
            triggerImpact(p, 0.55);
            const r = Math.max(0.1, (1 - p) * 2.0);
            orbA.position.set(centerTarget.x + Math.cos(p * 12) * r, centerTarget.y + 0.8 + p * 0.8, centerTarget.z + Math.sin(p * 12) * r);
            orbB.position.set(centerTarget.x - Math.cos(p * 12) * r, centerTarget.y + 0.8 + p * 0.8, centerTarget.z - Math.sin(p * 12) * r);
            ring.position.set(centerTarget.x, centerTarget.y + 0.45, centerTarget.z);
            ring.scale.setScalar(0.3 + p * 1.9);
            ring.material.opacity = Math.sin(p * Math.PI);
          };
        });

      // === Seasonal Field Rewrite Skills (4 unique sky-wide rituals) ===
      case 'SK_SE_SP':
      case 'SK_SE_SU':
      case 'SK_SE_AU':
      case 'SK_SE_WI': {
        const col = skillId === 'SK_SE_SP' ? 0xff9ec2 : skillId === 'SK_SE_SU' ? 0xff9b26 : skillId === 'SK_SE_AU' ? 0xe85d35 : 0xbae6fd;
        return this.spawn(1.2, (g) => {
          const domeRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.14, 6, 24), glowMat(col, 0.9, true));
          domeRing.rotation.x = Math.PI / 2;
          const pillars = [];
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 4.5, 6), glowMat(col, 0.72, true));
            pil.position.set(Math.cos(a) * 3.2, 2.2, Math.sin(a) * 3.2);
            g.add(pil);
            pillars.push(pil);
          }
          g.add(domeRing);
          return (p) => {
            triggerImpact(p, 0.5);
            domeRing.position.y = 0.2 + p * 3.6;
            domeRing.rotation.z = p * 4;
            domeRing.material.opacity = Math.sin(p * Math.PI);
            pillars.forEach((pil) => {
              pil.scale.y = Math.sin(p * Math.PI);
              pil.material.opacity = Math.sin(p * Math.PI) * 0.75;
            });
          };
        });
      }

      // === Remaining Elemental Skills (Water, Wind, Earth, Light, Dark, Buffs) ===
      default: {
        const elemPalette = {
          SK_WA01: 0x38bdf8, SK_WA02: 0x0ea5e9,
          SK_TH03: 0xfde047,
          SK_WI01: 0x2dd4bf, SK_WI02: 0x5eead4,
          SK_EA01: 0xb45309, SK_EA02: 0xd97706,
          SK_LI01: 0xfde047, SK_LI02: 0xfef08a,
          SK_DK01: 0x7c3aed, SK_DK02: 0x9333ea,
        };
        const col = elemPalette[skillId] || 0x38bdf8;
        const isBeam = skillId.startsWith('SK_LI');
        const isEarth = skillId.startsWith('SK_EA');
        const isDark = skillId.startsWith('SK_DK');
        return this.spawn(0.95, (g) => {
          if (isBeam) {
            const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5.2, 8), glowMat(col, 0.85, true));
            const star = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 5, 8), glowMat(0xffffff, 0.9, true));
            star.rotation.x = Math.PI / 2;
            g.add(beam, star);
            return (p) => {
              triggerImpact(p, 0.45);
              beam.position.set(centerTarget.x, centerTarget.y + 2.6, centerTarget.z);
              beam.scale.set(Math.sin(p * Math.PI) * 1.2, 1, Math.sin(p * Math.PI) * 1.2);
              star.position.set(centerTarget.x, centerTarget.y + 3.2 - p * 2.8, centerTarget.z);
              star.rotation.z = p * 7;
              star.material.opacity = Math.sin(p * Math.PI);
            };
          }
          if (isEarth) {
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.85, 5), flatMat(col, 0x92400e, 0.25));
            g.add(spike);
            return (p) => {
              triggerImpact(p, 0.4);
              spike.position.set(centerTarget.x, centerTarget.y - 0.5 + Math.sin(p * Math.PI) * 1.35, centerTarget.z);
              spike.material.opacity = p > 0.75 ? (1 - p) / 0.25 : 1;
            };
          }
          if (isDark) {
            const o1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), flatMat(col, 0x6d28d9, 0.65));
            const o2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), flatMat(0xc084fc, 0x7c3aed, 0.65));
            g.add(o1, o2);
            return (p) => {
              triggerImpact(p, 0.55);
              const r = 1.25 * (1 - p * 0.8);
              o1.position.set(centerTarget.x + Math.cos(p * 10) * r, centerTarget.y + 0.8, centerTarget.z + Math.sin(p * 10) * r);
              o2.position.set(centerTarget.x - Math.cos(p * 10) * r, centerTarget.y + 0.8, centerTarget.z - Math.sin(p * 10) * r);
              o1.material.opacity = p > 0.78 ? (1 - p) / 0.22 : 1;
              o2.material.opacity = o1.material.opacity;
            };
          }
          // Water / Wind / Buff swirling crystals
          const cyl = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.13, 6, 14), glowMat(col, 0.9, true));
          cyl.rotation.x = Math.PI / 2;
          g.add(cyl);
          return (p) => {
            triggerImpact(p, 0.5);
            cyl.position.lerpVectors(fromPos, centerTarget, Math.min(1, p * 1.5));
            cyl.position.y += 0.55 + Math.sin(p * Math.PI) * 0.6;
            cyl.scale.setScalar(0.4 + p * 1.2);
            cyl.rotation.z = p * 9;
            cyl.material.opacity = 1 - p * 0.85;
          };
        });
      }
    }
  }

  // === 4-Phase CrossGate Magic Seal Circle (`VFX_SEAL_KIT`) ===
  async playSealRitual(fromPos, targetMesh, cardColorHex, success, shakes = 3) {
    const tPos = targetMesh.position.clone();
    const origScale = targetMesh.scale.clone();

    return this.spawn(3.1, (g) => {
      // 1. Floating stylized Seal Card (golden border + colored crystal core)
      const cardGroup = new THREE.Group();
      const cardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.66, 0.05), flatMat(0xfde047, 0xf59e0b, 0.45));
      const cardCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat(cardColorHex, 0.95, true));
      cardCore.position.z = 0.04;
      cardGroup.add(cardFrame, cardCore);
      g.add(cardGroup);

      // 2. Dual Counter-Rotating Geometric Magic Rune Rings
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.055, 6, 24), glowMat(0x38bdf8, 0.95, true));
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 6, 6), glowMat(0xfde047, 0.95, true));
      outerRing.rotation.x = Math.PI / 2;
      innerRing.rotation.x = Math.PI / 2;
      outerRing.position.set(tPos.x, tPos.y + 0.06, tPos.z);
      innerRing.position.set(tPos.x, tPos.y + 0.08, tPos.z);
      outerRing.scale.setScalar(0.01);
      innerRing.scale.setScalar(0.01);
      g.add(outerRing, innerRing);

      // 3. Three Rising Energy Ribbons / Sparkling Diamonds
      const sparkles = [];
      for (let i = 0; i < 18; i++) {
        const sp = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.075, 0),
          glowMat(i % 2 === 0 ? 0x7dd3fc : 0xfde047, 0.95, true)
        );
        sp.visible = false;
        g.add(sp);
        sparkles.push({ sp, a: i * 0.7, offset: (i % 6) / 6 });
      }

      // 4. Finale burst shards (gold if success, cyan shards if fail)
      const shards = [];
      for (let i = 0; i < 14; i++) {
        const sh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.12, 0),
          glowMat(success ? 0xfde047 : 0x38bdf8, 0.95, true)
        );
        sh.visible = false;
        g.add(sh);
        shards.push({
          sh,
          dir: new THREE.Vector3((Math.random() - 0.5) * 3.2, 0.5 + Math.random() * 2.2, (Math.random() - 0.5) * 3.2),
        });
      }

      return (p) => {
        // Phase 1 (0.00 -> 0.18): Card arcs from player to hover above target
        if (p < 0.18) {
          const t = p / 0.18;
          cardGroup.position.lerpVectors(
            new THREE.Vector3(fromPos.x, fromPos.y + 1.0, fromPos.z),
            new THREE.Vector3(tPos.x, tPos.y + 2.25, tPos.z),
            t
          );
          cardGroup.position.y += Math.sin(t * Math.PI) * 1.1;
          cardGroup.rotation.y = t * Math.PI * 3;
        }
        // Phase 2 (0.18 -> 0.36): Magic Seal Circle expands & energy ribbons spiral upward
        else if (p < 0.36) {
          const t = (p - 0.18) / 0.18;
          cardGroup.position.set(tPos.x, tPos.y + 2.25, tPos.z);
          cardGroup.rotation.y += 0.12;
          outerRing.scale.setScalar(0.05 + t * 1.05);
          innerRing.scale.setScalar(0.05 + t * 1.05);
          outerRing.rotation.z = t * 5;
          innerRing.rotation.z = -t * 7;
          sparkles.forEach(({ sp, a, offset }) => {
            sp.visible = true;
            const h = ((t + offset) % 1) * 2.1;
            const r = 0.95 * (1 - h / 2.6);
            sp.position.set(tPos.x + Math.cos(a + t * 8) * r, tPos.y + 0.1 + h, tPos.z + Math.sin(a + t * 8) * r);
          });
        }
        // Phase 3 (0.36 -> 0.78): Suspense Shakes (1~3 shakes) + pulsing absorption
        else if (p < 0.78) {
          const t = (p - 0.36) / 0.42;
          outerRing.rotation.z += 0.08;
          innerRing.rotation.z -= 0.11;
          const shakeWave = Math.sin(t * shakes * Math.PI * 2);
          cardGroup.position.set(tPos.x + shakeWave * 0.14, tPos.y + 2.25, tPos.z);
          cardGroup.rotation.z = shakeWave * 0.28;
          cardGroup.rotation.y += 0.08;
          // Target shrinks slightly & pulses inside magic circle
          const pulse = 0.75 + Math.abs(shakeWave) * 0.15;
          targetMesh.scale.set(origScale.x * pulse, origScale.y * pulse, origScale.z * pulse);
          sparkles.forEach(({ sp, a, offset }) => {
            const h = ((t * 2.4 + offset) % 1) * 2.2;
            const r = 0.9 * (1 - h / 2.5);
            sp.position.set(tPos.x + Math.cos(a + t * 14) * r, tPos.y + 0.1 + h, tPos.z + Math.sin(a + t * 14) * r);
          });
        }
        // Phase 4 (0.78 -> 1.00): Success golden absorption OR Fail shatter
        else {
          const t = (p - 0.78) / 0.22;
          sparkles.forEach(({ sp }) => { sp.visible = false; });
          outerRing.material.opacity = 1 - t;
          innerRing.material.opacity = 1 - t;
          if (success) {
            targetMesh.scale.setScalar(Math.max(0.001, (1 - t * 1.4)));
            cardGroup.position.lerpVectors(
              new THREE.Vector3(tPos.x, tPos.y + 2.25, tPos.z),
              new THREE.Vector3(fromPos.x, fromPos.y + 1.2, fromPos.z),
              t
            );
            cardGroup.scale.setScalar(1.25 - t * 0.5);
          } else {
            targetMesh.scale.copy(origScale);
            cardGroup.visible = false;
          }
          shards.forEach(({ sh, dir }) => {
            sh.visible = true;
            sh.position.set(tPos.x + dir.x * t, tPos.y + 0.8 + dir.y * t, tPos.z + dir.z * t);
            sh.rotation.set(t * 10, t * 8, 0);
            sh.material.opacity = 1 - t;
          });
        }
      };
    });
  }
}
