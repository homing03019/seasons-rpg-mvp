// Monster Species (7 Stats + CrossGate-style Growth Grade / Lv.1 Rare Potential) + Seal Cards

export const SPECIES = {
  // === 4 Seasonal Starters (御四家) ===
  sprout_rabbit: {
    id: 'sprout_rabbit', dexNo: '001', name: '芽耳兔', seasonTag: '春',
    elems: ['grass'], catchRate: 0.45,
    base: { hp: 62, mp: 100, atk: 52, def: 56, spAtk: 60, spDef: 64, spd: 58 },
    skills: ['SK_ATK', 'SK_GR01', 'SK_GR02', 'SK_GR03', 'SK_SE_SP'],
    evolutions: ['花冠靈兔', '繁春森神兔'],
    modelPath: './assets/models/sprout_rabbit.glb',
    desc: '嫩葉雙耳與粉色花苞尾的春之小兔，擅長治癒與草系連攜。',
  },
  flame_fox: {
    id: 'flame_fox', dexNo: '004', name: '焰尾狐', seasonTag: '夏',
    elems: ['fire'], catchRate: 0.45,
    base: { hp: 56, mp: 100, atk: 54, def: 46, spAtk: 74, spDef: 52, spd: 70 },
    skills: ['SK_ATK', 'SK_FI01', 'SK_FI02', 'SK_FI03', 'SK_SE_SU'],
    evolutions: ['烈陽熾狐', '炎陽九尾靈狐'],
    modelPath: './assets/models/flame_fox.glb',
    desc: '尾巴像菱面火炬般躍動的夏之小狐，特攻與爆發力出眾。',
  },
  thunder_squirrel: {
    id: 'thunder_squirrel', dexNo: '007', name: '雷松鼠', seasonTag: '秋',
    elems: ['thunder'], catchRate: 0.45,
    base: { hp: 54, mp: 100, atk: 56, def: 48, spAtk: 68, spDef: 50, spd: 78 },
    skills: ['SK_ATK', 'SK_TH01', 'SK_TH02', 'SK_TH03', 'SK_SE_AU'],
    evolutions: ['楓電飛鼠', '疾雷蒼穹鼯'],
    modelPath: './assets/models/thunder_squirrel.glb',
    desc: '臉頰躍動金電的秋之栗鼠，擁有極致先手與麻痺控場能力。',
  },
  frost_penguin: {
    id: 'frost_penguin', dexNo: '010', name: '霜冠企鵝', seasonTag: '冬',
    elems: ['ice'], catchRate: 0.45,
    base: { hp: 70, mp: 100, atk: 50, def: 72, spAtk: 62, spDef: 68, spd: 44 },
    skills: ['SK_ATK', 'SK_IC01', 'SK_IC02', 'SK_IC03', 'SK_SE_WI'],
    evolutions: ['冰鎧企鵝', '極地冰帝企鵝'],
    modelPath: './assets/models/frost_penguin.glb',
    desc: '頭頂冰晶小王冠的冬之企鵝，兼具高防禦壁壘與全體冰爆。',
  },

  // === Four-Season Spirit Deer (四季靈鹿 4 形態) ===
  deer_spring: {
    id: 'deer_spring', dexNo: '013-Sp', name: '春櫻靈鹿', seasonTag: '春形態',
    elems: ['grass', 'light'], catchRate: 0.5,
    base: { hp: 64, mp: 100, atk: 50, def: 54, spAtk: 68, spDef: 68, spd: 64 },
    skills: ['SK_ATK', 'SK_GR01', 'SK_LI01', 'SK_SE_SP'],
    modelPath: './assets/models/deer_spring.glb',
    desc: '鹿角綻放粉櫻的春之靈鹿，野外偶見 Lv.1 高潛力初生個體。',
  },
  deer_summer: {
    id: 'deer_summer', dexNo: '013-Su', name: '夏焰靈鹿', seasonTag: '夏形態',
    elems: ['fire', 'light'], catchRate: 0.48,
    base: { hp: 60, mp: 100, atk: 56, def: 52, spAtk: 74, spDef: 58, spd: 68 },
    skills: ['SK_ATK', 'SK_FI01', 'SK_LI01', 'SK_SE_SU'],
    modelPath: './assets/models/deer_summer.glb',
    desc: '雙角燃燒金焰的夏之靈鹿，能召喚炎夏強化全場火焰。',
  },
  deer_autumn: {
    id: 'deer_autumn', dexNo: '013-Au', name: '秋楓靈鹿', seasonTag: '秋形態',
    elems: ['wind', 'thunder'], catchRate: 0.48,
    base: { hp: 58, mp: 100, atk: 54, def: 50, spAtk: 70, spDef: 60, spd: 76 },
    skills: ['SK_ATK', 'SK_WI01', 'SK_TH01', 'SK_SE_AU'],
    modelPath: './assets/models/deer_autumn.glb',
    desc: '綴滿紅楓的秋之靈鹿，身手敏捷並能呼喚秋嵐。',
  },
  deer_winter: {
    id: 'deer_winter', dexNo: '013-Wi', name: '冬冰靈鹿', seasonTag: '冬形態',
    elems: ['ice', 'light'], catchRate: 0.48,
    base: { hp: 68, mp: 100, atk: 48, def: 66, spAtk: 68, spDef: 70, spd: 58 },
    skills: ['SK_ATK', 'SK_IC01', 'SK_LI02', 'SK_SE_WI'],
    modelPath: './assets/models/deer_winter.glb',
    desc: '閃耀晶藍冰角的冬之靈鹿，能在戰場降下大雪。',
  },

  // === Wild Spring Meadow Creatures ===
  dew_slime: {
    id: 'dew_slime', dexNo: '017', name: '露珠史萊姆', seasonTag: '草叢野生',
    elems: ['water'], catchRate: 0.72,
    base: { hp: 54, mp: 90, atk: 42, def: 52, spAtk: 56, spDef: 56, spd: 46 },
    skills: ['SK_ATK', 'SK_WA01', 'SK_WA02'],
    modelPath: './assets/models/dew_slime.glb',
    desc: '晶瑩彈跳的草地水靈，新手封印師最常遇見的可愛夥伴。',
  },
  dusk_moth: {
    id: 'dusk_moth', dexNo: '021', name: '幽夜小蛾', seasonTag: '林間野生',
    elems: ['dark', 'wind'], catchRate: 0.62,
    base: { hp: 50, mp: 100, atk: 44, def: 44, spAtk: 64, spDef: 58, spd: 66 },
    skills: ['SK_ATK', 'SK_DK01', 'SK_DK02', 'SK_WI01'],
    modelPath: './assets/models/dusk_moth.glb',
    desc: '擅長「幽夜催眠」的夜光飛蛾，隊伍中帶一隻能大大提高封印率！',
  },
};

export const SEAL_CARDS = {
  normal: { id: 'normal', name: '普通封印卡', tier: 'normal', mult: 1.0,  elemBonus: null,    color: 0x3b82f6, icon: '🃏', desc: '基礎封印卡，適合血量壓低的普通野生怪' },
  silver: { id: 'silver', name: '銀級封印卡', tier: 'silver', mult: 1.55, elemBonus: null,    color: 0xe2e8f0, icon: '🥈', desc: '進階銀卡，封印成功率大幅提升 1.55×' },
  gold:   { id: 'gold',   name: '金級封印卡', tier: 'gold',   mult: 2.3,  elemBonus: null,    color: 0xfacc15, icon: '👑', desc: '頂級金卡，對 1 級高潛力稀有怪極為有效（2.3×）' },
  grass:  { id: 'grass',  name: '草屬封印卡', tier: 'elem',   mult: 1.15, elemBonus: 'grass', color: 0x22c55e, icon: '🌿', desc: '對「草屬性」怪獸觸發 2.2× 專屬加成' },
  fire:   { id: 'fire',   name: '火屬封印卡', tier: 'elem',   mult: 1.15, elemBonus: 'fire',  color: 0xf97316, icon: '🔥', desc: '對「火屬性」怪獸觸發 2.2× 專屬加成' },
};

// CrossGate-inspired Growth Grade (檔位: 0~20 檔, 滿檔 = 20 檔 SSR)
export function getGradeLabel(grade) {
  if (grade >= 19) return { label: `SSR 滿檔 (${grade}/20)`, color: '#eab308' };
  if (grade >= 16) return { label: `SR 優良 (${grade}/20)`, color: '#a855f7' };
  if (grade >= 12) return { label: `R 良好 (${grade}/20)`, color: '#0ea5e9' };
  return { label: `N 普通 (${grade}/20)`, color: '#64748b' };
}

export function createMonsterInstance(speciesId, level = 5, { isRareLv1 = false, forceGrade = null } = {}) {
  const sp = SPECIES[speciesId];
  if (!sp) throw new Error(`Unknown species: ${speciesId}`);
  const actualLv = isRareLv1 ? 1 : level;
  // Rare Lv.1 spawns guarantee high CrossGate growth grade (17~20 / 20!)
  const grade = forceGrade !== null
    ? forceGrade
    : (isRareLv1 ? 17 + Math.floor(Math.random() * 4) : 8 + Math.floor(Math.random() * 11));

  const gradeFactor = 0.88 + (grade / 20) * 0.24; // 0.88 ~ 1.12
  const scale = (baseStat, isHp = false) => {
    if (isHp) return Math.round((baseStat * 0.65 + actualLv * (baseStat * 0.095)) * gradeFactor);
    return Math.round((baseStat * 0.42 + actualLv * (baseStat * 0.08)) * gradeFactor);
  };

  const maxHp = scale(sp.base.hp, true);
  const maxMp = sp.base.mp;

  return {
    uid: `${speciesId}_${Math.random().toString(36).slice(2, 7)}`,
    speciesId,
    name: sp.name,
    elems: [...sp.elems],
    level: actualLv,
    exp: 0,
    expNext: actualLv * 35 + 25,
    grade,
    isRareLv1,
    maxHp,
    hp: maxHp,
    maxMp,
    mp: Math.round(maxMp * 0.65),
    stats: {
      atk: scale(sp.base.atk),
      def: scale(sp.base.def),
      spAtk: scale(sp.base.spAtk),
      spDef: scale(sp.base.spDef),
      spd: scale(sp.base.spd),
    },
    skills: [...sp.skills],
    status: null, // { id, turns }
    shield: 0,
    buffs: { atk: 1, def: 1, spAtk: 1, spd: 1 },
  };
}

export function applyLevelUp(mon) {
  const sp = SPECIES[mon.speciesId];
  mon.level += 1;
  mon.exp -= mon.expNext;
  mon.expNext = mon.level * 35 + 25;
  const gradeFactor = 0.88 + (mon.grade / 20) * 0.24;
  const oldMax = mon.maxHp;
  mon.maxHp = Math.round((sp.base.hp * 0.65 + mon.level * (sp.base.hp * 0.095)) * gradeFactor);
  mon.hp = Math.min(mon.maxHp, mon.hp + Math.max(4, mon.maxHp - oldMax));
  mon.stats.atk = Math.round((sp.base.atk * 0.42 + mon.level * (sp.base.atk * 0.08)) * gradeFactor);
  mon.stats.def = Math.round((sp.base.def * 0.42 + mon.level * (sp.base.def * 0.08)) * gradeFactor);
  mon.stats.spAtk = Math.round((sp.base.spAtk * 0.42 + mon.level * (sp.base.spAtk * 0.08)) * gradeFactor);
  mon.stats.spDef = Math.round((sp.base.spDef * 0.42 + mon.level * (sp.base.spDef * 0.08)) * gradeFactor);
  mon.stats.spd = Math.round((sp.base.spd * 0.42 + mon.level * (sp.base.spd * 0.08)) * gradeFactor);
}
