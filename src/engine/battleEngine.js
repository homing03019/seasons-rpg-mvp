import * as THREE from 'three';
import { ELEMENTS, SEASONS, STATUSES, getTypeMultiplier } from '../data/elements.js';
import { SKILLS, findAvailableCombos } from '../data/skills.js';
import { SPECIES, SEAL_CARDS, createMonsterInstance, applyLevelUp } from '../data/monsters.js';
import { createMonsterMesh, createSceneryModel, animateActor, triggerActorAction } from './modelFactory.js';

function smoothMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: false,
    roughness: opts.roughness ?? 0.78,
    metalness: 0.04,
  });
}

export class BattleEngine {
  constructor(scene, vfxPlayer, callbacks) {
    this.scene = scene;
    this.vfx = vfxPlayer;
    this.cb = callbacks; // { onUIUpdate, onLog, onEnd, onSeasonVisual }

    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.mode = '1v1';
    this.active = false;
    this.busy = false;
    this.seasonId = 'spring';
    this.seasonTurns = 4;

    this.allies = [];   // { mon, mesh, homePos }
    this.enemies = [];  // { mon, mesh, homePos }
    this.partyRef = null;
    this.bagRef = null;

    this.selectedAllyIdx = 0;
    this.selectedEnemyIdx = 0;
    this.queuedAllyActions = [];

    this.particles = [];
    this.arenaGround = null;
    this._buildArena();
  }

  _buildArena() {
    const g = this.group;
    // Silky Smooth Rounded Diorama Battle Terrace (48 segments, ZERO blocky edges!)
    this.arenaGround = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 7.2, 1.0, 48),
      smoothMat(0x88cf66)
    );
    this.arenaGround.position.y = -0.5;
    this.arenaGround.receiveShadow = true;
    g.add(this.arenaGround);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(7.72, 7.2, 0.58, 48),
      smoothMat(0x9a7554, { roughness: 0.85 })
    );
    rim.position.y = -0.88;
    g.add(rim);

    // Subtle glowing stone battle ring etched on terrace floor
    const floorRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.06, 12, 48),
      smoothMat(0xf4f0e2, { roughness: 0.65 })
    );
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.y = 0.01;
    g.add(floorRing);

    // Ring the diorama battle stage with detailed CC0 Four-Season trees, mossy rocks, bushes, flowers & fences!
    const arenaProps = [
      ['tree1',       -5.8, -5.0, 4.4, 0.5],
      ['birch',        5.9, -4.6, 4.6, 1.8],
      ['tree_autumn', -6.6,  2.8, 4.1, 2.4],
      ['pine_snow',    6.4,  2.6, 4.5, 0.9],
      ['rock1',       -4.8, -5.4, 1.05, 0.4],
      ['rock3',        4.6, -5.6, 1.15, 2.0],
      ['rock1',       -6.1, -0.8, 0.95, 1.2],
      ['rock3',        6.2, -1.2, 0.92, 2.9],
      ['bush_berry',  -3.6, -6.1, 1.05, 0.6],
      ['bush',         3.5, -6.2, 1.12, 1.7],
      ['flowers',     -4.4,  4.2, 0.45, 0.3],
      ['flowers',      4.5,  3.8, 0.48, 1.4],
      ['grass',       -5.2, -2.8, 0.68, 0.8],
      ['grass2',       5.4, -3.0, 0.65, 2.2],
      ['fence',       -1.6, -6.5, 0.95, 0.12],
      ['fence',        1.6, -6.5, 0.95, -0.12],
    ];
    for (const [key, px, pz, h, rot] of arenaProps) {
      const obj = createSceneryModel(key, h);
      obj.position.set(px, 0, pz);
      obj.rotation.y = rot;
      g.add(obj);
    }

    // Smooth Floating Seasonal Petals / Embers / Snowflakes
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffa6c9, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), pMat);
      m.scale.set(1.2, 0.35, 1.0);
      m.position.set((Math.random() - 0.5) * 14, 0.5 + Math.random() * 5.5, (Math.random() - 0.5) * 14);
      g.add(m);
      this.particles.push({ mesh: m, speed: 0.5 + Math.random() * 0.8, drift: Math.random() * 6.28 });
    }
    this.particleMat = pMat;
  }

  start({ mode = '1v1', enemiesSpec = [], party, bag, seasonId = 'spring', title = '戰鬥開始！' }) {
    this.clearActors();
    this.mode = mode;
    this.active = true;
    this.busy = false;
    this.partyRef = party;
    this.bagRef = bag;
    this.seasonId = seasonId;
    this.seasonTurns = 4;
    this.queuedAllyActions = [];
    this.group.visible = true;

    const maxSlots = mode === '2v2' ? 2 : 1;
    const allyPositions = maxSlots === 2
      ? [new THREE.Vector3(-2.4, 0, 2.5), new THREE.Vector3(0.4, 0, 3.1)]
      : [new THREE.Vector3(-1.8, 0, 2.4)];
    const enemyPositions = maxSlots === 2
      ? [new THREE.Vector3(-0.3, 0, -2.9), new THREE.Vector3(2.4, 0, -2.1)]
      : [new THREE.Vector3(1.8, 0, -2.3)];

    // Deploy living allies from party
    const living = party.filter((m) => m.hp > 0);
    for (let i = 0; i < Math.min(maxSlots, living.length); i++) {
      const mon = living[i];
      mon.buffs = { atk: 1, def: 1, spAtk: 1, spd: 1 };
      mon.shield = 0;
      mon.mp = Math.max(mon.mp, Math.round(mon.maxMp * 0.6));
      const mesh = createMonsterMesh(mon.speciesId, { isRareLv1: mon.isRareLv1, faceRight: true });
      mesh.position.copy(allyPositions[i]);
      mesh.lookAt(enemyPositions[0].x, 0, enemyPositions[0].z);
      this.group.add(mesh);
      this.allies.push({ mon, mesh, homePos: allyPositions[i].clone() });
    }

    // Spawn enemies
    for (let i = 0; i < Math.min(maxSlots, enemiesSpec.length); i++) {
      const spec = enemiesSpec[i];
      const mon = createMonsterInstance(spec.speciesId, spec.level, { isRareLv1: !!spec.isRareLv1 });
      const mesh = createMonsterMesh(mon.speciesId, { isRareLv1: mon.isRareLv1, faceRight: false });
      mesh.position.copy(enemyPositions[i]);
      mesh.lookAt(allyPositions[0].x, 0, allyPositions[0].z);
      this.group.add(mesh);
      this.enemies.push({ mon, mesh, homePos: enemyPositions[i].clone() });
    }

    this.selectedAllyIdx = 0;
    this.selectedEnemyIdx = 0;
    this._applySeasonVisuals();
    this.cb.onLog(`${title}（${mode.toUpperCase()}）`);
    this.cb.onUIUpdate();
  }

  clearActors() {
    for (const a of [...this.allies, ...this.enemies]) {
      if (a.mesh) this.group.remove(a.mesh);
    }
    this.allies = [];
    this.enemies = [];
  }

  _applySeasonVisuals() {
    const se = SEASONS[this.seasonId] || SEASONS.spring;
    if (this.arenaGround) this.arenaGround.material.color.setHex(se.groundTint);
    if (this.particleMat) this.particleMat.color.setHex(se.particleColor);
    if (this.cb.onSeasonVisual) this.cb.onSeasonVisual(se);
  }

  getActiveAllySlot() {
    return this.allies[this.selectedAllyIdx] || null;
  }

  getAvailableCombos() {
    if (this.mode !== '2v2' || this.allies.length < 2) return [];
    return findAvailableCombos(this.allies[0].mon, this.allies[1].mon);
  }

  selectEnemyTarget(idx) {
    if (this.enemies[idx] && this.enemies[idx].mon.hp > 0) {
      this.selectedEnemyIdx = idx;
      this.cb.onUIUpdate();
    }
  }

  estimateCatchRate(cardId, enemyIdx = this.selectedEnemyIdx) {
    const target = this.enemies[enemyIdx]?.mon;
    const card = SEAL_CARDS[cardId];
    if (!target || !card) return 0;
    const sp = SPECIES[target.speciesId];
    const hpRatio = target.hp / target.maxHp;
    const hpFactor = 0.28 + (1 - hpRatio) * 1.15; // low HP dramatically raises capture rate!
    const statusFactor = target.status ? (STATUSES[target.status.id]?.catchBonus || 1.25) : 1.0;
    const elemFactor = (card.elemBonus && target.elems.includes(card.elemBonus)) ? 2.2 : card.mult;
    const raw = sp.catchRate * hpFactor * statusFactor * elemFactor;
    return Math.max(0.08, Math.min(0.96, raw));
  }

  // Player submits an action for current active ally slot
  async submitPlayerAction(action) {
    if (!this.active || this.busy) return;

    // Escape immediately
    if (action.type === 'run') {
      this.busy = true;
      this.cb.onLog('成功撤退，回到春之起始村！');
      await this._sleep(650);
      this._finishBattle({ outcome: 'run' });
      return;
    }

    // Combo Skill consumes BOTH allies' turns simultaneously in 2v2!
    if (action.type === 'combo') {
      this.queuedAllyActions = [{
        actorSide: 'ally',
        actorIdx: 0,
        partnerIdx: 1,
        type: 'combo',
        skillId: action.skillId,
        targetIdx: this._ensureLivingEnemyIdx(),
      }];
      await this._executeRound();
      return;
    }

    // Queue single-slot action
    this.queuedAllyActions.push({
      actorSide: 'ally',
      actorIdx: this.selectedAllyIdx,
      ...action,
      targetIdx: action.targetIdx ?? this._ensureLivingEnemyIdx(),
    });

    // If 2v2 and another living ally hasn't chosen yet, advance selection
    const nextIdx = this.allies.findIndex(
      (a, idx) => idx > this.selectedAllyIdx && a.mon.hp > 0
    );
    if (nextIdx !== -1) {
      this.selectedAllyIdx = nextIdx;
      this.cb.onLog(`請為 ${this.allies[nextIdx].mon.name} 選擇本回合指令！`);
      this.cb.onUIUpdate();
      return;
    }

    // All living allies queued → Execute full turn!
    await this._executeRound();
  }

  _ensureLivingEnemyIdx() {
    if (this.enemies[this.selectedEnemyIdx]?.mon.hp > 0) return this.selectedEnemyIdx;
    const idx = this.enemies.findIndex((e) => e.mon.hp > 0);
    this.selectedEnemyIdx = idx >= 0 ? idx : 0;
    return this.selectedEnemyIdx;
  }

  async _executeRound() {
    this.busy = true;
    this.cb.onUIUpdate();

    // Generate enemy AI actions
    const enemyActions = [];
    this.enemies.forEach((e, idx) => {
      if (e.mon.hp <= 0) return;
      const affordable = e.mon.skills
        .map((id) => SKILLS[id])
        .filter((s) => s && e.mon.mp >= s.mp);
      // Prefer elemental skills occasionally, else normal attack to regen MP
      const pool = affordable.filter((s) => s.id !== 'SK_ATK');
      const pick = (pool.length && Math.random() < 0.65)
        ? pool[Math.floor(Math.random() * pool.length)]
        : SKILLS.SK_ATK;
      const livingAllies = this.allies.map((a, i) => (a.mon.hp > 0 ? i : -1)).filter((i) => i >= 0);
      const tIdx = livingAllies[Math.floor(Math.random() * livingAllies.length)] ?? 0;
      enemyActions.push({
        actorSide: 'enemy',
        actorIdx: idx,
        type: 'skill',
        skillId: pick.id,
        targetIdx: tIdx,
      });
    });

    const allActions = [...this.queuedAllyActions, ...enemyActions];
    this.queuedAllyActions = [];

    // Sort by action priority (seal/swap first, priority skills next, then effective speed)
    const actionPriority = (act) => {
      if (act.type === 'swap') return 100;
      if (act.type === 'seal') return 90;
      const sk = SKILLS[act.skillId];
      if (sk?.priority) return 50 + sk.priority * 10;
      if (act.type === 'combo') return 25;
      return 0;
    };
    const actorSpeed = (act) => {
      const slot = act.actorSide === 'ally' ? this.allies[act.actorIdx] : this.enemies[act.actorIdx];
      if (!slot) return 0;
      const paraMult = slot.mon.status?.id === 'para' ? 0.5 : 1;
      return slot.mon.stats.spd * (slot.mon.buffs?.spd || 1) * paraMult;
    };

    allActions.sort((a, b) => {
      const pa = actionPriority(a), pb = actionPriority(b);
      if (pa !== pb) return pb - pa;
      return actorSpeed(b) - actorSpeed(a);
    });

    for (const act of allActions) {
      if (!this.active) break;
      const actorSlot = act.actorSide === 'ally' ? this.allies[act.actorIdx] : this.enemies[act.actorIdx];
      if (!actorSlot || actorSlot.mon.hp <= 0) continue;

      if (act.type === 'swap') {
        await this._doSwap(act.actorIdx, act.partyUid);
      } else if (act.type === 'seal') {
        const caughtAll = await this._doSeal(act.actorIdx, act.targetIdx, act.cardId);
        if (caughtAll) return;
      } else if (act.type === 'combo') {
        await this._doComboSkill(act);
      } else if (act.type === 'skill') {
        await this._doSkill(act);
      }

      if (this._checkBattleOver()) return;
    }

    // End-of-turn seasonal effects, status ticks & +5 MP regen
    await this._endOfTurnTicks();
    if (this._checkBattleOver()) return;

    // Reset active ally selection to first living ally
    this.selectedAllyIdx = Math.max(0, this.allies.findIndex((a) => a.mon.hp > 0));
    this._ensureLivingEnemyIdx();
    this.busy = false;
    this.cb.onUIUpdate();
  }

  async _doSwap(slotIdx, partyUid) {
    const newMon = this.partyRef.find((m) => m.uid === partyUid && m.hp > 0);
    if (!newMon) return;
    const oldSlot = this.allies[slotIdx];
    this.group.remove(oldSlot.mesh);
    newMon.buffs = { atk: 1, def: 1, spAtk: 1, spd: 1 };
    newMon.shield = 0;
    const mesh = createMonsterMesh(newMon.speciesId, { isRareLv1: newMon.isRareLv1 });
    mesh.position.copy(oldSlot.homePos);
    const foe = this.enemies.find((e) => e.mon.hp > 0) || this.enemies[0];
    if (foe) mesh.lookAt(foe.homePos.x, 0, foe.homePos.z);
    this.group.add(mesh);
    this.allies[slotIdx] = { mon: newMon, mesh, homePos: oldSlot.homePos.clone() };
    this.cb.onLog(`替換上場！去吧，${newMon.name}！`);
    this.cb.onUIUpdate();
    await this._sleep(550);
  }

  async _doSeal(allyIdx, enemyIdx, cardId) {
    const ally = this.allies[allyIdx];
    const enemySlot = this.enemies[enemyIdx]?.mon.hp > 0
      ? this.enemies[enemyIdx]
      : this.enemies.find((e) => e.mon.hp > 0);
    const card = SEAL_CARDS[cardId];
    if (!ally || !enemySlot || !card || (this.bagRef[cardId] || 0) <= 0) return false;

    this.bagRef[cardId] -= 1;
    const chance = this.estimateCatchRate(cardId, this.enemies.indexOf(enemySlot));
    const success = Math.random() < chance;
    const shakes = success ? 3 : (Math.random() < 0.5 ? 2 : 1);

    this.cb.onLog(`投出【${card.name}】！魔力封印陣展開（預估 ${Math.round(chance * 100)}%）…`);
    this.cb.onUIUpdate();

    await this.vfx.playSealRitual(ally.mesh.position, enemySlot.mesh, card.color, success, shakes);

    if (success) {
      const captured = enemySlot.mon;
      captured.hp = Math.max(1, captured.hp);
      captured.status = null;
      this.partyRef.push(captured);
      this.cb.onLog(`✨ 封印成功！【${captured.name} Lv.${captured.level}（檔位 ${captured.grade}/20）】已加入隊伍！`);
      // Mark enemy as defeated/captured
      enemySlot.mon.hp = 0;
      enemySlot.mesh.visible = false;
      this.cb.onUIUpdate();
      await this._sleep(950);
      if (this.enemies.every((e) => e.mon.hp <= 0)) {
        this._finishBattle({ outcome: 'caught', captured });
        return true;
      }
    } else {
      this.cb.onLog(`封印破裂！${enemySlot.mon.name} 掙脫了魔力法陣！`);
      this.cb.onUIUpdate();
      await this._sleep(600);
    }
    return false;
  }

  async _doComboSkill(act) {
    const a1 = this.allies[0];
    const a2 = this.allies[1];
    const sk = SKILLS[act.skillId];
    if (!a1 || !a2 || a1.mon.hp <= 0 || a2.mon.hp <= 0 || !sk) return;
    if (a1.mon.mp < sk.mp || a2.mon.mp < sk.mp) {
      this.cb.onLog('MP 不足，無法發動合體技！');
      return;
    }

    a1.mon.mp -= sk.mp;
    a2.mon.mp -= sk.mp;
    this.cb.onLog(`🔥 2v2 合體技發動！${a1.mon.name} × ${a2.mon.name} → 【${sk.name}】！`);
    this.cb.onUIUpdate();

    const targets = sk.target === 'enemy_all'
      ? this.enemies.filter((e) => e.mon.hp > 0)
      : [this.enemies[act.targetIdx]?.mon.hp > 0 ? this.enemies[act.targetIdx] : this.enemies.find((e) => e.mon.hp > 0)].filter(Boolean);

    const midFrom = a1.mesh.position.clone().add(a2.mesh.position).multiplyScalar(0.5);
    const targetPositions = targets.map((t) => t.mesh.position);
    triggerActorAction(a1.mesh, 'attack', targetPositions[0]);
    triggerActorAction(a2.mesh, 'attack', targetPositions[0]);

    await this.vfx.playSkill(sk.id, midFrom, targetPositions, () => {
      for (const tSlot of targets) {
        this._applyDamage(a1.mon, tSlot, sk, a2.mon);
      }
      if (sk.healAlliesPct) {
        for (const al of this.allies) {
          if (al.mon.hp > 0) {
            const heal = Math.round(al.mon.maxHp * sk.healAlliesPct);
            al.mon.hp = Math.min(al.mon.maxHp, al.mon.hp + heal);
            al.mon.status = null;
          }
        }
      }
      this.cb.onUIUpdate();
    });
    await this._sleep(350);
  }

  async _doSkill(act) {
    const isAlly = act.actorSide === 'ally';
    const actorSlot = isAlly ? this.allies[act.actorIdx] : this.enemies[act.actorIdx];
    const mon = actorSlot.mon;
    const sk = SKILLS[act.skillId] || SKILLS.SK_ATK;

    // Status action check
    if (mon.status?.id === 'sleep') {
      mon.status.turns -= 1;
      if (mon.status.turns > 0) {
        this.cb.onLog(`${mon.name} 正在沉睡中，無法行動！`);
        await this._sleep(550);
        return;
      }
      mon.status = null;
      this.cb.onLog(`${mon.name} 醒過來了！`);
    } else if (mon.status?.id === 'freeze') {
      if (Math.random() < 0.45) {
        mon.status = null;
        this.cb.onLog(`${mon.name} 掙脫了冰凍！`);
      } else {
        this.cb.onLog(`${mon.name} 被凍住了，無法行動！`);
        await this._sleep(550);
        return;
      }
    } else if (mon.status?.id === 'para' && Math.random() < 0.25) {
      this.cb.onLog(`${mon.name} 身體麻痺，行動受阻！`);
      await this._sleep(550);
      return;
    }

    if (mon.mp < sk.mp) {
      this.cb.onLog(`${mon.name} MP 不足，改用【元氣衝撞】！`);
      return this._doSkill({ ...act, skillId: 'SK_ATK' });
    }

    mon.mp = Math.min(mon.maxMp, mon.mp - sk.mp + (sk.mpGain || 0));
    this.cb.onLog(`${mon.name} 使出了【${sk.name}】！`);
    this.cb.onUIUpdate();

    // Determine target slots
    const allyPool = isAlly ? this.allies : this.enemies;
    const enemyPool = isAlly ? this.enemies : this.allies;
    let targetSlots = [];

    if (sk.target === 'field') {
      targetSlots = [actorSlot];
    } else if (sk.target === 'self') {
      targetSlots = [actorSlot];
    } else if (sk.target === 'ally_one') {
      const lowest = [...allyPool].filter((s) => s.mon.hp > 0).sort((a, b) => (a.mon.hp / a.mon.maxHp) - (b.mon.hp / b.mon.maxHp))[0];
      targetSlots = lowest ? [lowest] : [actorSlot];
    } else if (sk.target === 'ally_all') {
      targetSlots = allyPool.filter((s) => s.mon.hp > 0);
    } else if (sk.target === 'enemy_all') {
      targetSlots = enemyPool.filter((s) => s.mon.hp > 0);
    } else {
      const chosen = enemyPool[act.targetIdx]?.mon.hp > 0 ? enemyPool[act.targetIdx] : enemyPool.find((s) => s.mon.hp > 0);
      targetSlots = chosen ? [chosen] : [];
    }

    if (!targetSlots.length) return;
    triggerActorAction(actorSlot.mesh, 'attack', targetSlots[0].mesh.position);

    await this.vfx.playSkill(sk.id, actorSlot.mesh.position, targetSlots.map((s) => s.mesh.position), () => {
      if (sk.cat === 'season' && sk.seasonId) {
        this.seasonId = sk.seasonId;
        this.seasonTurns = 4;
        this._applySeasonVisuals();
        const se = SEASONS[sk.seasonId];
        this.cb.onLog(`${se.icon} 戰場改寫為【${se.name}】！（${se.desc}）`);
      } else if (sk.cat === 'heal') {
        for (const t of targetSlots) {
          const heal = Math.round(t.mon.maxHp * (sk.healPct || 0.3));
          t.mon.hp = Math.min(t.mon.maxHp, t.mon.hp + heal);
          t.mon.status = null;
          this.cb.onLog(`${t.mon.name} 回復了 ${heal} HP！`);
        }
      } else if (sk.cat === 'buff') {
        for (const t of targetSlots) {
          if (sk.shieldPct) {
            const mult = (sk.elem === 'ice' && this.seasonId === 'winter') ? 1.5 : 1.0;
            t.mon.shield += Math.round(t.mon.maxHp * sk.shieldPct * mult);
            this.cb.onLog(`${t.mon.name} 獲得了晶體護盾！`);
          }
          if (sk.buff) {
            t.mon.buffs[sk.buff.stat] = Math.min(1.8, (t.mon.buffs[sk.buff.stat] || 1) * sk.buff.mult);
          }
        }
      } else if (sk.cat === 'status') {
        for (const t of targetSlots) {
          if (sk.status && Math.random() < sk.status.chance) {
            t.mon.status = { id: sk.status.id, turns: 2 };
            this.cb.onLog(`${t.mon.name} 陷入了【${STATUSES[sk.status.id].name}】！`);
          } else {
            this.cb.onLog(`但對 ${t.mon.name} 沒有生效！`);
          }
        }
      } else {
        for (const t of targetSlots) {
          this._applyDamage(mon, t, sk);
        }
      }
      this.cb.onUIUpdate();
    });

    await this._sleep(260);
  }

  _applyDamage(attacker, defenderSlot, sk, partner = null) {
    const def = defenderSlot.mon;
    if (def.hp <= 0) return;

    const isSpec = sk.cat === 'spec';
    const baseAtk = isSpec
      ? attacker.stats.spAtk * (attacker.buffs?.spAtk || 1)
      : attacker.stats.atk * (attacker.buffs?.atk || 1);
    const partnerAtk = partner ? (partner.stats.spAtk * 0.45) : 0;

    let baseDef = isSpec ? def.stats.spDef : def.stats.def * (def.buffs?.def || 1);
    if (!isSpec && this.seasonId === 'winter' && def.elems.includes('ice')) baseDef *= 1.2;
    if (sk.ignoreDef) baseDef *= (1 - sk.ignoreDef);

    // Type & Seasonal Field multipliers
    const typeMult = getTypeMultiplier(sk.elem, def.elems);
    const se = SEASONS[this.seasonId];
    const seasonMult = se?.boostElems?.[sk.elem] || 1.0;
    const stab = attacker.elems.includes(sk.elem) ? 1.15 : 1.0;
    const critChance = 0.08 + (se?.critBonus || 0);
    const isCrit = Math.random() < critChance;

    const raw = (((2 * attacker.level / 5 + 2) * sk.power * ((baseAtk + partnerAtk) / Math.max(12, baseDef))) / 18 + 4)
      * typeMult * seasonMult * stab * (isCrit ? 1.4 : 1.0) * (0.92 + Math.random() * 0.16);
    let dmg = Math.max(3, Math.round(raw));

    // Absorb with shield first
    if (def.shield > 0) {
      const absorbed = Math.min(def.shield, dmg);
      def.shield -= absorbed;
      dmg -= absorbed;
    }

    def.hp = Math.max(0, def.hp - dmg);
    // Trigger skeletal Hit animation + recoil + floating 3D-projected damage popup!
    triggerActorAction(defenderSlot.mesh, 'hit');
    if (this.cb.onFloatText) {
      const label = typeMult > 1.05 ? `-${dmg} 絕佳!` : (isCrit ? `-${dmg} 暴擊!` : `-${dmg}`);
      const color = typeMult > 1.05 ? '#f97316' : (isCrit ? '#ef4444' : '#ffffff');
      this.cb.onFloatText(defenderSlot.mesh.position, label, color);
    }

    const effTag = typeMult > 1.05 ? '（效果絕佳！）' : (typeMult < 0.95 ? '（效果減弱）' : '');
    const critTag = isCrit ? '💥 暴擊！' : '';
    this.cb.onLog(`${critTag}${def.name} 受到 ${dmg} 點傷害${effTag}`);

    // Status & debuff procs
    if (def.hp > 0 && sk.status && !def.status && Math.random() < sk.status.chance) {
      def.status = { id: sk.status.id, turns: 2 };
      this.cb.onLog(`${def.name} 陷入了【${STATUSES[sk.status.id].name}】！`);
    }
    if (def.hp > 0 && sk.debuff) {
      def.buffs[sk.debuff.stat] = Math.max(0.55, (def.buffs[sk.debuff.stat] || 1) * sk.debuff.mult);
    }
    if (def.hp <= 0) {
      triggerActorAction(defenderSlot.mesh, 'faint');
      this.cb.onLog(`${def.name} 倒下了！`);
    }
  }

  async _endOfTurnTicks() {
    const se = SEASONS[this.seasonId];
    for (const slot of [...this.allies, ...this.enemies]) {
      const m = slot.mon;
      if (m.hp <= 0) continue;
      // Natural +5 MP regen
      m.mp = Math.min(m.maxMp, m.mp + 5);
      // Spring Field 5% HP heal
      if (se?.healPct && m.hp < m.maxHp) {
        m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.round(m.maxHp * se.healPct)));
      }
      // Burn DoT
      if (m.status?.id === 'burn') {
        const burnDmg = Math.max(2, Math.round(m.maxHp * 0.08 * (se?.burnBonus || 1)));
        m.hp = Math.max(0, m.hp - burnDmg);
        this.cb.onLog(`${m.name} 受到灼傷 ${burnDmg} 點傷害！`);
        if (m.hp <= 0) triggerActorAction(slot.mesh, 'faint');
      }
    }
    this.seasonTurns = Math.max(1, this.seasonTurns - 1);
    this.cb.onUIUpdate();
    await this._sleep(220);
  }

  _checkBattleOver() {
    const enemiesAlive = this.enemies.some((e) => e.mon.hp > 0);
    const alliesAlive = this.allies.some((a) => a.mon.hp > 0);
    if (!enemiesAlive) {
      // Award EXP & level up living allies
      const expGain = this.enemies.reduce((s, e) => s + e.mon.level * 18 + 18, 0);
      const levelUps = [];
      for (const a of this.allies) {
        if (a.mon.hp > 0) {
          a.mon.exp += expGain;
          while (a.mon.exp >= a.mon.expNext) {
            applyLevelUp(a.mon);
            levelUps.push(`${a.mon.name} Lv.${a.mon.level}`);
          }
        }
      }
      const lvText = levelUps.length ? `｜升級：${levelUps.join('、')}` : '';
      this.cb.onLog(`🏆 戰鬥勝利！獲得 ${expGain} 經驗值${lvText}`);
      setTimeout(() => this._finishBattle({ outcome: 'win', expGain }), 1150);
      return true;
    }
    if (!alliesAlive) {
      // Auto-revive party at village so prototype never softlocks
      for (const m of this.partyRef) {
        m.hp = m.maxHp;
        m.mp = Math.round(m.maxMp * 0.7);
        m.status = null;
      }
      this.cb.onLog('隊伍力竭，已送回春之起始村完全回復！');
      setTimeout(() => this._finishBattle({ outcome: 'lose' }), 1150);
      return true;
    }
    return false;
  }

  _finishBattle(result) {
    this.active = false;
    this.busy = false;
    this.group.visible = false;
    this.clearActors();
    this.cb.onEnd(result);
  }

  update(dt, t, camera = null) {
    if (!this.group.visible) return;
    for (const s of [...this.allies, ...this.enemies]) {
      if (s.mesh.visible) animateActor(s.mesh, t, dt, camera, false);
    }
    for (const p of this.particles) {
      p.mesh.position.y -= p.speed * dt;
      p.mesh.position.x += Math.sin(t + p.drift) * 0.35 * dt;
      p.mesh.rotation.y += dt * 1.8;
      if (p.mesh.position.y < 0.1) p.mesh.position.y = 5.6;
    }
  }

  _sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
}
