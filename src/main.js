import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ELEMENTS, SEASONS, STATUSES } from './data/elements.js';
import { SKILLS } from './data/skills.js';
import { SEAL_CARDS, createMonsterInstance, getGradeLabel } from './data/monsters.js';
import { preloadVfxAssets, registerRuntimeTripoGlb } from './engine/modelFactory.js';
import { Overworld } from './engine/world.js';
import { VFXPlayer } from './engine/vfxPlayer.js';
import { BattleEngine } from './engine/battleEngine.js';

// === 1. Renderer + Studio PMREM + Cinematic UnrealBloomPass + Gradient Sky Dome ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ad2f7);
scene.fog = new THREE.Fog(0xdff0fb, 30, 82);

// Sunlit Sky Dome Gradient Shader (warm cream horizon fading to vibrant blue sky!)
const skyGeo = new THREE.SphereGeometry(95, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor:    { value: new THREE.Color(0x6db9f2) },
    bottomColor: { value: new THREE.Color(0xf9f1dc) },
  },
  vertexShader: `
    varying vec3 vWorldPosition;
    void main() {
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPosition.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    varying vec3 vWorldPosition;
    void main() {
      float h = normalize(vWorldPosition).y;
      float t = pow(max(h + 0.08, 0.0), 0.62);
      gl_FragColor = vec4(mix(bottomColor, topColor, clamp(t, 0.0, 1.0)), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
preloadVfxAssets();

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 160);

const hemiLight = new THREE.HemisphereLight(0xf6fcff, 0x86c466, 0.92);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.48);
sunLight.position.set(14, 24, 14);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.bias = -0.0005;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 65;
const d = 22;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);

// Post-Processing: Subtle Golden Sunlit Bloom (makes spells, magic mandala & halos RADIATE!)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34, // strength
  0.48, // radius
  0.86  // threshold: only HDR emissive spells, halos, runes & lamps glow!
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// === 2. Game State ===
const state = {
  mode: 'explore',
  party: [
    createMonsterInstance('sprout_rabbit', 7, { forceGrade: 18 }),
    createMonsterInstance('flame_fox', 7, { forceGrade: 19 }),
    createMonsterInstance('thunder_squirrel', 7, { forceGrade: 18 }),
    createMonsterInstance('frost_penguin', 7, { forceGrade: 18 }),
  ],
  bag: { normal: 10, silver: 5, gold: 3, grass: 4, fire: 4 },
  dexOwned: new Set(['sprout_rabbit', 'flame_fox', 'thunder_squirrel', 'frost_penguin']),
};

// Camera Shake Controller
let shakeAmt = 0;
let shakeTime = 0;
function triggerCameraShake(amount, duration) {
  shakeAmt = Math.max(shakeAmt, amount);
  shakeTime = Math.max(shakeTime, duration);
}

// Floating 3D-Projected Anime Damage Popups!
function spawnFloatText(worldPos, text, color = '#ffffff') {
  const proj = worldPos.clone().add(new THREE.Vector3(0, 1.75, 0)).project(camera);
  const x = (proj.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-proj.y * 0.5 + 0.5) * window.innerHeight;
  const el = document.createElement('div');
  el.className = 'dmg-float';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

// === 3. World, VFX & Battle Engine ===
const overworld = new Overworld(scene);
overworld.setFollower(state.party[0].speciesId);

const vfxPlayer = new VFXPlayer(scene, triggerCameraShake);

// Angle 2 Camera Controller (~26° Rotatable Medium Scenic Angle)
const camCtrl = { yaw: 0.08, pitch: 26 * Math.PI / 180, dist: 13.0, dragging: false, lastX: 0 };
const keys = {};
window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'explore') return;
  if (e.button === 2 || e.button === 0) { camCtrl.dragging = true; camCtrl.lastX = e.clientX; }
});
window.addEventListener('pointermove', (e) => {
  if (!camCtrl.dragging || state.mode !== 'explore') return;
  const dx = e.clientX - camCtrl.lastX; camCtrl.lastX = e.clientX;
  camCtrl.yaw -= dx * 0.0065;
});
window.addEventListener('pointerup', () => { camCtrl.dragging = false; });
canvas.addEventListener('wheel', (e) => {
  if (state.mode !== 'explore') return;
  camCtrl.dist = Math.max(8.5, Math.min(18.5, camCtrl.dist + e.deltaY * 0.008));
}, { passive: true });

// === 4. UI Bindings ===
const exploreHud = document.getElementById('explore-hud');
const battleHud = document.getElementById('battle-hud');
const rankBadge = document.getElementById('rank-badge');
const seasonBadge = document.getElementById('battle-season-badge');
const enemiesEl = document.getElementById('battle-enemies');
const alliesEl = document.getElementById('battle-allies');
const drawerEl = document.getElementById('battle-drawer');
const battleLogEl = document.getElementById('battle-log');
const partyModal = document.getElementById('party-modal');
const partyGrid = document.getElementById('party-grid');

const cmdAtk = document.getElementById('cmd-atk');
const cmdSkill = document.getElementById('cmd-skill');
const cmdCombo = document.getElementById('cmd-combo');
const cmdSeal = document.getElementById('cmd-seal');
const cmdSwap = document.getElementById('cmd-swap');
const cmdRun = document.getElementById('cmd-run');

let openDrawer = null;

function updateRankBadge() {
  const count = state.dexOwned.size;
  const rank = count >= 8 ? '銀牌封印師' : (count >= 6 ? '銅牌封印師' : '見習封印師');
  rankBadge.textContent = `${rank} · 圖鑑 ${count}/10 · 隊伍 ${state.party.length}`;
}

function setSceneLighting(se) {
  skyMat.uniforms.topColor.value.setHex(se.skyTop);
  skyMat.uniforms.bottomColor.value.setHex(se.skyBottom);
  scene.fog.color.setHex(se.skyBottom);
  sunLight.color.setHex(se.sunColor);
  hemiLight.color.setHex(se.ambientColor);
}

const battle = new BattleEngine(scene, vfxPlayer, {
  onLog: (msg) => { battleLogEl.textContent = msg; },
  onSeasonVisual: (se) => setSceneLighting(se),
  onFloatText: (pos, txt, col) => spawnFloatText(pos, txt, col),
  onUIUpdate: () => renderBattleUI(),
  onEnd: (result) => {
    if (result?.captured) {
      state.dexOwned.add(result.captured.speciesId);
      updateRankBadge();
    }
    state.mode = 'explore';
    overworld.group.visible = true;
    overworld.setFollower(state.party[0].speciesId);
    setSceneLighting(SEASONS.spring);
    exploreHud.classList.remove('hidden');
    battleHud.classList.add('hidden');
    closeDrawer();
  },
});

function enterBattle(encounter) {
  if (state.mode === 'battle') return;
  state.mode = 'battle';
  overworld.group.visible = false;
  exploreHud.classList.add('hidden');
  battleHud.classList.remove('hidden');
  closeDrawer();
  battle.start({
    mode: encounter.mode,
    enemiesSpec: encounter.enemies,
    party: state.party,
    bag: state.bag,
    seasonId: 'spring',
    title: encounter.title,
  });
}

function hpClass(ratio) { return ratio <= 0.32 ? 'low' : (ratio <= 0.6 ? 'mid' : ''); }
function elemTagsHtml(elems) {
  return elems.map((id) => {
    const e = ELEMENTS[id] || ELEMENTS.neutral;
    return `<span class="mini-tag" style="background:${e.bg};color:${e.text};">${e.icon}${e.name}</span>`;
  }).join('');
}

function renderBattleUI() {
  if (!battle.active) return;
  const se = SEASONS[battle.seasonId] || SEASONS.spring;
  seasonBadge.innerHTML = `<span>${se.icon} ${se.name}</span><span style="opacity:.45">·</span><span>剩 ${battle.seasonTurns} 回合</span><span style="opacity:.45">·</span><span style="color:#15803d;">${se.desc}</span>`;

  enemiesEl.innerHTML = battle.enemies.map((slot, idx) => {
    const m = slot.mon;
    const ratio = m.hp / m.maxHp;
    const isSel = idx === battle.selectedEnemyIdx && m.hp > 0;
    const rareTag = m.isRareLv1 ? `<span class="mini-tag" style="background:#fef3c7;color:#92400e;">★ Lv.1 高潛力</span>` : '';
    const stTag = m.status ? `<span class="mini-tag" style="background:${STATUSES[m.status.id].bg};color:${STATUSES[m.status.id].color};">${STATUSES[m.status.id].name}</span>` : '';
    const catchHint = (m.hp > 0 && ratio <= 0.42) ? `<span style="color:#dc2626;font-weight:800;">易封印!</span>` : `<span>HP ${m.hp}/${m.maxHp}</span>`;
    return `
      <div data-enemy-idx="${idx}" class="glass-card unit-card clickable ${isSel ? 'selected' : ''} ${m.hp <= 0 ? 'fainted' : ''}">
        <div class="unit-head"><span>${m.name} ${m.isRareLv1 ? '⭐' : ''}</span><span style="font-size:11px;color:#475569;">Lv.${m.level}</span></div>
        <div class="tag-row">${elemTagsHtml(m.elems)}${rareTag}${stTag}</div>
        <div class="bar-row"><div class="bar-track"><div class="bar-fill bar-hp ${hpClass(ratio)}" style="width:${Math.round(ratio * 100)}%"></div></div></div>
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#475569;margin-top:3px;">${catchHint}<span>${isSel ? '🎯 目標' : ''}</span></div>
      </div>`;
  }).join('');
  enemiesEl.querySelectorAll('[data-enemy-idx]').forEach((el) => {
    el.addEventListener('click', () => battle.selectEnemyTarget(Number(el.dataset.enemyIdx)));
  });

  alliesEl.innerHTML = battle.allies.map((slot, idx) => {
    const m = slot.mon;
    const hpR = m.hp / m.maxHp, mpR = m.mp / m.maxMp;
    const isTurn = !battle.busy && idx === battle.selectedAllyIdx && m.hp > 0;
    const stTag = m.status ? `<span class="mini-tag" style="background:${STATUSES[m.status.id].bg};color:${STATUSES[m.status.id].color};">${STATUSES[m.status.id].name}</span>` : '';
    const shTag = m.shield > 0 ? `<span class="mini-tag" style="background:#e0f2fe;color:#0369a1;">🛡️${m.shield}</span>` : '';
    return `
      <div class="glass-card unit-card ally-card ${isTurn ? 'active-turn' : ''} ${m.hp <= 0 ? 'fainted' : ''}">
        <div class="unit-head"><span>${m.name}</span><span style="font-size:11px;color:#475569;">Lv.${m.level}</span></div>
        <div class="tag-row">${elemTagsHtml(m.elems)}${stTag}${shTag}</div>
        <div class="bar-row"><span style="width:20px;">HP</span><div class="bar-track"><div class="bar-fill bar-hp ${hpClass(hpR)}" style="width:${Math.round(hpR * 100)}%"></div></div><span style="width:42px;text-align:right;">${m.hp}/${m.maxHp}</span></div>
        <div class="bar-row"><span style="width:20px;">MP</span><div class="bar-track"><div class="bar-fill bar-mp" style="width:${Math.round(mpR * 100)}%"></div></div><span style="width:42px;text-align:right;">${m.mp}/${m.maxMp}</span></div>
      </div>`;
  }).join('');

  const disabled = battle.busy;
  [cmdAtk, cmdSkill, cmdSeal, cmdSwap, cmdRun].forEach((b) => { b.disabled = disabled; });
  const combos = battle.getAvailableCombos();
  const hasReadyCombo = combos.some((c) => c.canAfford) && battle.selectedAllyIdx === 0;
  cmdCombo.disabled = disabled || combos.length === 0 || battle.selectedAllyIdx !== 0;
  cmdCombo.classList.toggle('combo-ready', hasReadyCombo && !disabled);
  cmdCombo.innerHTML = combos.length
    ? `<span>🔥 ★ 合體技 <small>${hasReadyCombo ? 'READY' : '需30MP'}</small></span>`
    : `<span>🔥 ★ 合體技 <small>2v2</small></span>`;

  if (openDrawer && !disabled) renderDrawer(openDrawer);
  else if (disabled) closeDrawer();
}

function closeDrawer() {
  openDrawer = null;
  drawerEl.classList.add('hidden');
  [cmdSkill, cmdCombo, cmdSeal, cmdSwap].forEach((b) => b.classList.remove('active'));
}
function toggleDrawer(kind, btn) {
  if (openDrawer === kind) { closeDrawer(); return; }
  closeDrawer(); openDrawer = kind; btn.classList.add('active');
  renderDrawer(kind); drawerEl.classList.remove('hidden');
}

function renderDrawer(kind) {
  const ally = battle.getActiveAllySlot()?.mon;
  if (!ally) return;
  if (kind === 'skill') {
    const activeSkills = ally.skills.filter((id) => id !== 'SK_ATK').map((id) => SKILLS[id]).filter(Boolean);
    drawerEl.innerHTML = `<div class="drawer-title">${ally.name} 技能清單（MP ${ally.mp}/${ally.maxMp}）</div>` +
      activeSkills.map((sk) => {
        const el = ELEMENTS[sk.elem] || ELEMENTS.neutral;
        return `<button class="drawer-item" data-use-skill="${sk.id}" ${ally.mp >= sk.mp ? '' : 'disabled'}>
          <div class="drawer-item-top"><span>${el.icon} ${sk.name}</span><span style="color:#2563eb;">${sk.mp} MP</span></div>
          <div class="drawer-item-desc">${sk.desc}</div></button>`;
      }).join('');
    drawerEl.querySelectorAll('[data-use-skill]').forEach((b) => {
      b.addEventListener('click', () => { const id = b.dataset.useSkill; closeDrawer(); battle.submitPlayerAction({ type: 'skill', skillId: id }); });
    });
  } else if (kind === 'combo') {
    const combos = battle.getAvailableCombos();
    drawerEl.innerHTML = `<div class="drawer-title">2v2 主動合體技（雙人各耗 30 MP）</div>` +
      combos.map(({ skill, canAfford }) => `<button class="drawer-item" data-use-combo="${skill.id}" ${canAfford ? '' : 'disabled'}>
        <div class="drawer-item-top"><span>🔥 ${skill.name}</span><span style="color:#ec4899;">威力 ${skill.power}</span></div>
        <div class="drawer-item-desc">${skill.desc}</div></button>`).join('');
    drawerEl.querySelectorAll('[data-use-combo]').forEach((b) => {
      b.addEventListener('click', () => { const id = b.dataset.useCombo; closeDrawer(); battle.submitPlayerAction({ type: 'combo', skillId: id }); });
    });
  } else if (kind === 'seal') {
    const targetMon = battle.enemies[battle.selectedEnemyIdx]?.mon;
    drawerEl.innerHTML = `<div class="drawer-title">對【${targetMon?.name || '目標'}】施展魔力封印</div>` +
      Object.values(SEAL_CARDS).map((card) => {
        const qty = state.bag[card.id] || 0;
        const pct = Math.round(battle.estimateCatchRate(card.id) * 100);
        return `<button class="drawer-item" data-use-card="${card.id}" ${qty > 0 ? '' : 'disabled'}>
          <div class="drawer-item-top"><span>${card.icon} ${card.name} ×${qty}</span><span style="color:#16a34a;">約 ${pct}%</span></div>
          <div class="drawer-item-desc">${card.desc}</div></button>`;
      }).join('');
    drawerEl.querySelectorAll('[data-use-card]').forEach((b) => {
      b.addEventListener('click', () => { const id = b.dataset.useCard; closeDrawer(); battle.submitPlayerAction({ type: 'seal', cardId: id }); });
    });
  } else if (kind === 'swap') {
    const activeUids = new Set(battle.allies.map((a) => a.mon.uid));
    const bench = state.party.filter((m) => !activeUids.has(m.uid) && m.hp > 0);
    drawerEl.innerHTML = `<div class="drawer-title">選擇後備夥伴替換 ${ally.name}</div>` +
      (bench.length ? bench.map((m) => `<button class="drawer-item" data-swap-uid="${m.uid}">
        <div class="drawer-item-top"><span>${m.name} Lv.${m.level}</span><span style="color:#16a34a;">HP ${m.hp}/${m.maxHp}</span></div>
        <div class="drawer-item-desc">${elemTagsHtml(m.elems)}</div></button>`).join('')
        : `<div class="drawer-item-desc" style="padding:8px;">沒有可上場的後備夥伴</div>`);
    drawerEl.querySelectorAll('[data-swap-uid]').forEach((b) => {
      b.addEventListener('click', () => { const uid = b.dataset.swapUid; closeDrawer(); battle.submitPlayerAction({ type: 'swap', partyUid: uid }); });
    });
  }
}

cmdAtk.addEventListener('click', () => { closeDrawer(); battle.submitPlayerAction({ type: 'skill', skillId: 'SK_ATK' }); });
cmdSkill.addEventListener('click', () => toggleDrawer('skill', cmdSkill));
cmdCombo.addEventListener('click', () => toggleDrawer('combo', cmdCombo));
cmdSeal.addEventListener('click', () => toggleDrawer('seal', cmdSeal));
cmdSwap.addEventListener('click', () => toggleDrawer('swap', cmdSwap));
cmdRun.addEventListener('click', () => { closeDrawer(); battle.submitPlayerAction({ type: 'run' }); });

function renderPartyModal() {
  partyGrid.innerHTML = state.party.map((m, idx) => {
    const g = getGradeLabel(m.grade);
    const slotTag = idx === 0 ? '先發 1（跟隨）' : (idx === 1 ? '先發 2（2v2）' : '後備');
    return `
      <div class="glass-card" style="padding:12px;">
        <div class="unit-head"><span>${m.name} ${m.isRareLv1 ? '⭐' : ''}</span><span style="font-size:11px;color:#0284c7;">Lv.${m.level}</span></div>
        <div class="tag-row">${elemTagsHtml(m.elems)}<span class="mini-tag" style="background:#f1f5f9;color:${g.color};">${g.label}</span></div>
        <div class="stat-pills"><span>HP ${m.hp}/${m.maxHp}</span><span>MP ${m.mp}/${m.maxMp}</span><span>速 ${m.stats.spd}</span><span>物攻 ${m.stats.atk}</span><span>物防 ${m.stats.def}</span><span>特攻 ${m.stats.spAtk}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:9px;">
          <span style="font-size:11px;font-weight:700;color:#475569;">${slotTag}</span>
          ${idx > 0 ? `<button data-promote="${idx}" class="glass-pill action-chip" style="padding:4px 10px;font-size:11px;">設為先發 1</button>` : ''}
        </div>
      </div>`;
  }).join('');
  partyGrid.querySelectorAll('[data-promote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.promote);
      const [picked] = state.party.splice(i, 1);
      state.party.unshift(picked);
      overworld.setFollower(state.party[0].speciesId);
      renderPartyModal();
    });
  });
}

document.getElementById('btn-party').addEventListener('click', () => { renderPartyModal(); partyModal.classList.remove('hidden'); });
document.getElementById('btn-close-party').addEventListener('click', () => partyModal.classList.add('hidden'));

// Tripo 3D Rigged GLB Live Importer UI
const tripoModal = document.getElementById('tripo-modal');
const tripoTarget = document.getElementById('tripo-target');
const tripoFile = document.getElementById('tripo-file');
const tripoStatus = document.getElementById('tripo-status');
const tripoClipsEl = document.getElementById('tripo-clips');

document.getElementById('btn-tripo').addEventListener('click', () => tripoModal.classList.remove('hidden'));
document.getElementById('btn-close-tripo').addEventListener('click', () => tripoModal.classList.add('hidden'));

tripoFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const targetId = tripoTarget.value;
  tripoStatus.textContent = `⏳ 正在解析 ${file.name} 與骨骼動畫軌道…`;
  tripoClipsEl.innerHTML = '';
  try {
    const info = await registerRuntimeTripoGlb(targetId, file);
    // If target is a starter in party, also promote to follower if needed or refresh world immediately!
    overworld.refreshActorModels(state.party[0].speciesId);
    const clipList = info.clips.length ? info.clips.join('、') : '（未偵測到內嵌動畫軌道，僅載入靜態 3D 模型）';
    tripoStatus.innerHTML = `✅ 已成功掛載 <b>${info.fileName}</b> 到 <b>${targetId}</b>！<br/>偵測到骨骼動畫（${info.clips.length} 條）：${clipList}`;
    if (info.clips.length) {
      tripoClipsEl.innerHTML = info.clips.map((name) =>
        `<button data-test-clip="${name}" class="glass-pill action-chip" style="padding:5px 10px;font-size:11px;">▶ 測試播放：${name}</button>`
      ).join('');
      tripoClipsEl.querySelectorAll('[data-test-clip]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const clipName = btn.dataset.testClip;
          const actor = targetId === 'player'
            ? overworld.player
            : (overworld.follower?.userData?.speciesId === targetId
              ? overworld.follower
              : overworld.visibleMobs.find((m) => m.speciesId === targetId)?.mesh);
          if (actor?.userData?.playClipName) actor.userData.playClipName(clipName);
        });
      });
    }
  } catch (err) {
    tripoStatus.textContent = `❌ 載入失敗：${err?.message || err}`;
  }
  tripoFile.value = '';
});
document.getElementById('btn-test-2v2').addEventListener('click', () => {
  enterBattle({
    type: 'quick_2v2', mode: '2v2',
    enemies: [{ speciesId: 'deer_spring', level: 1, isRareLv1: true }, { speciesId: 'deer_summer', level: 6, isRareLv1: false }],
    title: '2v2 四季靈鹿試煉（點「★ 合體技：花焰綻放」或「魔力封印」體驗全新特效！）',
  });
});
document.getElementById('btn-test-lv1').addEventListener('click', () => {
  enterBattle({
    type: 'quick_lv1', mode: '1v1',
    enemies: [{ speciesId: 'deer_spring', level: 1, isRareLv1: true }],
    title: '★ 遭遇 Lv.1 初生春櫻靈鹿（快用魔力封印卡展開 1024px 發光六芒星法陣！）',
  });
});
document.getElementById('btn-heal').addEventListener('click', () => {
  for (const m of state.party) { m.hp = m.maxHp; m.mp = m.maxMp; m.status = null; }
  rankBadge.textContent = '💚 全隊 HP/MP 已完全回復！';
  setTimeout(updateRankBadge, 1800);
});

updateRankBadge();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;

  if (state.mode === 'explore') {
    if (keys['KeyQ']) camCtrl.yaw += 1.5 * dt;
    if (keys['KeyE']) camCtrl.yaw -= 1.5 * dt;

    overworld.update(dt, t, keys, camCtrl.yaw, camera, (enc) => enterBattle(enc));

    const p = overworld.player.position;
    const lookTarget = new THREE.Vector3(p.x, 1.0, p.z - 0.6);
    const camX = lookTarget.x + Math.sin(camCtrl.yaw) * Math.cos(camCtrl.pitch) * camCtrl.dist;
    const camY = lookTarget.y + Math.sin(camCtrl.pitch) * camCtrl.dist;
    const camZ = lookTarget.z + Math.cos(camCtrl.yaw) * Math.cos(camCtrl.pitch) * camCtrl.dist;
    camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 8));
    camera.lookAt(lookTarget);
  } else {
    battle.update(dt, t, camera);
    vfxPlayer.update(dt);
    const sway = Math.sin(t * 0.45) * 0.65;
    const desiredPos = new THREE.Vector3(-4.2 + sway, 4.8, 8.8);
    camera.position.lerp(desiredPos, Math.min(1, dt * 5));
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      camera.position.x += (Math.random() - 0.5) * shakeAmt;
      camera.position.y += (Math.random() - 0.5) * shakeAmt;
      if (shakeTime <= 0) shakeAmt = 0;
    }
    camera.lookAt(0.2, 1.0, -0.3);
  }

  composer.render();
}
animate();
