// Initial 33 Skills Pool (1 Normal + 22 Elemental + 4 Seasonal Field + 6 2v2 Active Combos)
// Hard Rule: Every skill has a 1-to-1 unique VFX ID (`VFX_<ID>`).

export const SKILLS = {
  // 1. Basic MP-restoring Normal Attack
  SK_ATK: {
    id: 'SK_ATK', name: '元氣衝撞', elem: 'neutral', cat: 'phys', target: 'enemy_one',
    power: 40, mp: 0, mpGain: 20, vfxId: 'VFX_SK_ATK',
    desc: '基礎普攻，命中回復自身 +20 MP',
  },

  // 2. Grass (3)
  SK_GR01: {
    id: 'SK_GR01', name: '飛葉旋斬', elem: 'grass', cat: 'phys', target: 'enemy_one',
    power: 55, mp: 15, vfxId: 'VFX_SK_GR01',
    desc: '3 片彎月翠葉高速迴旋斜斬目標',
  },
  SK_GR02: {
    id: 'SK_GR02', name: '花瓣治癒', elem: 'grass', cat: 'heal', target: 'ally_one',
    power: 0, healPct: 0.35, mp: 20, vfxId: 'VFX_SK_GR02',
    desc: '綻放光花苞回復友方 35% HP 並淨化異常',
  },
  SK_GR03: {
    id: 'SK_GR03', name: '繁花風暴', elem: 'grass', cat: 'spec', target: 'enemy_all',
    power: 75, mp: 30, vfxId: 'VFX_SK_GR03',
    desc: '雙股藤蔓龍捲風捲起櫻瓣席捲全敵',
  },

  // 3. Fire (3)
  SK_FI01: {
    id: 'SK_FI01', name: '星火彈', elem: 'fire', cat: 'spec', target: 'enemy_one',
    power: 55, mp: 15, status: { id: 'burn', chance: 0.25 }, vfxId: 'VFX_SK_FI01',
    desc: '拋射稜面火球，25% 機率附加灼傷',
  },
  SK_FI02: {
    id: 'SK_FI02', name: '熾焰光環', elem: 'fire', cat: 'spec', target: 'enemy_all',
    power: 75, mp: 30, status: { id: 'burn', chance: 0.2 }, vfxId: 'VFX_SK_FI02',
    desc: '地面擴張鋸齒火環灼燒全體敵人',
  },
  SK_FI03: {
    id: 'SK_FI03', name: '烈陽吐息', elem: 'fire', cat: 'spec', target: 'enemy_one',
    power: 95, mp: 35, status: { id: 'burn', chance: 0.5 }, vfxId: 'VFX_SK_FI03',
    desc: '凝聚微型烈日核噴射赤金火束',
  },

  // 4. Water (2)
  SK_WA01: {
    id: 'SK_WA01', name: '水泡連彈', elem: 'water', cat: 'spec', target: 'enemy_one',
    power: 55, mp: 15, debuff: { stat: 'spd', mult: 0.85 }, vfxId: 'VFX_SK_WA01',
    desc: '連續弧線晶體水泡撞擊並降速',
  },
  SK_WA02: {
    id: 'SK_WA02', name: '湧泉守護', elem: 'water', cat: 'buff', target: 'ally_all',
    power: 0, shieldPct: 0.25, mp: 25, vfxId: 'VFX_SK_WA02',
    desc: '展開六角水幕護罩為全隊提供護盾',
  },

  // 5. Thunder (3)
  SK_TH01: {
    id: 'SK_TH01', name: '電光箭', elem: 'thunder', cat: 'spec', target: 'enemy_one',
    power: 55, mp: 15, priority: 1, status: { id: 'para', chance: 0.25 }, vfxId: 'VFX_SK_TH01',
    desc: '高速先手金電長箭，25% 機率麻痺',
  },
  SK_TH02: {
    id: 'SK_TH02', name: '落雷震環', elem: 'thunder', cat: 'spec', target: 'enemy_all',
    power: 75, mp: 30, status: { id: 'para', chance: 0.2 }, vfxId: 'VFX_SK_TH02',
    desc: '召雲劈下分岔巨雷震開電擊星環',
  },
  SK_TH03: {
    id: 'SK_TH03', name: '極速蓄電', elem: 'thunder', cat: 'buff', target: 'self',
    power: 0, mp: 15, mpGain: 35, buff: { stat: 'spAtk', mult: 1.35 }, vfxId: 'VFX_SK_TH03',
    desc: '提升特攻並充能回復大量 MP',
  },

  // 6. Ice (3)
  SK_IC01: {
    id: 'SK_IC01', name: '冰晶突刺', elem: 'ice', cat: 'spec', target: 'enemy_one',
    power: 55, mp: 15, status: { id: 'freeze', chance: 0.2 }, vfxId: 'VFX_SK_IC01',
    desc: '地面連竄 3 根六角冰錐，20% 冰凍',
  },
  SK_IC02: {
    id: 'SK_IC02', name: '霜雪壁壘', elem: 'ice', cat: 'buff', target: 'ally_one',
    power: 0, shieldPct: 0.35, mp: 20, vfxId: 'VFX_SK_IC02',
    desc: '拼合 6 面六角冰盾吸收大量傷害',
  },
  SK_IC03: {
    id: 'SK_IC03', name: '寒霜星爆', elem: 'ice', cat: 'spec', target: 'enemy_all',
    power: 80, mp: 32, debuff: { stat: 'spd', mult: 0.85 }, vfxId: 'VFX_SK_IC03',
    desc: '巨型旋轉雪花墜落炸裂成全場冰簇',
  },

  // 7. Wind (2)
  SK_WI01: {
    id: 'SK_WI01', name: '翠風氣旋', elem: 'wind', cat: 'spec', target: 'enemy_one',
    power: 55, mp: 15, vfxId: 'VFX_SK_WI01',
    desc: '倒圓錐螺旋青風捲起目標',
  },
  SK_WI02: {
    id: 'SK_WI02', name: '順風加速', elem: 'wind', cat: 'buff', target: 'ally_all',
    power: 0, mp: 20, buff: { stat: 'spd', mult: 1.35 }, vfxId: 'VFX_SK_WI02',
    desc: '全隊速度大幅提升',
  },

  // 8. Earth (2)
  SK_EA01: {
    id: 'SK_EA01', name: '岩晶衝擊', elem: 'earth', cat: 'phys', target: 'enemy_one',
    power: 60, mp: 18, vfxId: 'VFX_SK_EA01',
    desc: '腳下隆起巨型嵌金礦石岩刺',
  },
  SK_EA02: {
    id: 'SK_EA02', name: '大地裂震', elem: 'earth', cat: 'phys', target: 'enemy_all',
    power: 80, mp: 32, vfxId: 'VFX_SK_EA02',
    desc: '震裂微縮地磚掀起石塊波浪',
  },

  // 9. Light (2)
  SK_LI01: {
    id: 'SK_LI01', name: '星光稜柱', elem: 'light', cat: 'spec', target: 'enemy_one',
    power: 65, mp: 20, vfxId: 'VFX_SK_LI01',
    desc: '空中八芒星陣落下金白稜柱光束',
  },
  SK_LI02: {
    id: 'SK_LI02', name: '晨曦淨化', elem: 'light', cat: 'heal', target: 'ally_all',
    power: 0, healPct: 0.25, mp: 22, vfxId: 'VFX_SK_LI02',
    desc: '暖金曙光穹頂罩落，全隊回血並淨化',
  },

  // 10. Dark (2)
  SK_DK01: {
    id: 'SK_DK01', name: '暗影魔球', elem: 'dark', cat: 'spec', target: 'enemy_one',
    power: 65, mp: 20, debuff: { stat: 'def', mult: 0.82 }, vfxId: 'VFX_SK_DK01',
    desc: '雙紫黑暗球螺旋夾撞並降防',
  },
  SK_DK02: {
    id: 'SK_DK02', name: '幽夜催眠', elem: 'dark', cat: 'status', target: 'enemy_one',
    power: 0, mp: 20, status: { id: 'sleep', chance: 0.78 }, vfxId: 'VFX_SK_DK02',
    desc: '高機率使目標睡眠（大幅提高封印成功率！）',
  },

  // 11. Four-Season Field Rewrite Skills (4)
  SK_SE_SP: {
    id: 'SK_SE_SP', name: '召喚春風', elem: 'grass', cat: 'season', target: 'field',
    seasonId: 'spring', power: 0, mp: 30, vfxId: 'VFX_SK_SE_SP',
    desc: '改寫戰場為「春林場地」（4 回合：草/光 +25%、回血）',
  },
  SK_SE_SU: {
    id: 'SK_SE_SU', name: '召喚炎夏', elem: 'fire', cat: 'season', target: 'field',
    seasonId: 'summer', power: 0, mp: 30, vfxId: 'VFX_SK_SE_SU',
    desc: '改寫戰場為「夏炎場地」（4 回合：火 +30%、水 -20%）',
  },
  SK_SE_AU: {
    id: 'SK_SE_AU', name: '召喚秋嵐', elem: 'wind', cat: 'season', target: 'field',
    seasonId: 'autumn', power: 0, mp: 30, vfxId: 'VFX_SK_SE_AU',
    desc: '改寫戰場為「秋風場地」（4 回合：雷/風 +25%、暴擊 +15%）',
  },
  SK_SE_WI: {
    id: 'SK_SE_WI', name: '召喚降雪', elem: 'ice', cat: 'season', target: 'field',
    seasonId: 'winter', power: 0, mp: 30, vfxId: 'VFX_SK_SE_WI',
    desc: '改寫戰場為「冬雪場地」（4 回合：冰 +25%、冰防 +20%）',
  },

  // 12. 2v2 Active Combo Skills (6 pairwise starter combinations)
  CB_GR_FI: {
    id: 'CB_GR_FI', name: '花焰綻放', elem: 'fire', secondaryElem: 'grass', isCombo: true,
    pair: ['grass', 'fire'], cat: 'spec', target: 'enemy_all',
    power: 130, mp: 30, status: { id: 'burn', chance: 1.0 }, vfxId: 'VFX_CB_GR_FI',
    desc: '【合體技】櫻瓣雙螺旋點燃金火雙環橫掃全敵，必灼傷',
  },
  CB_FI_TH: {
    id: 'CB_FI_TH', name: '過載爆裂', elem: 'thunder', secondaryElem: 'fire', isCombo: true,
    pair: ['fire', 'thunder'], cat: 'spec', target: 'enemy_one',
    power: 165, mp: 30, ignoreDef: 0.3, vfxId: 'VFX_CB_FI_TH',
    desc: '【合體技】紅蓮火核貫入金雷壓縮爆破，無視 30% 防禦',
  },
  CB_TH_IC: {
    id: 'CB_TH_IC', name: '超導極光', elem: 'ice', secondaryElem: 'thunder', isCombo: true,
    pair: ['thunder', 'ice'], cat: 'spec', target: 'enemy_all',
    power: 135, mp: 30, debuff: { stat: 'def', mult: 0.8 }, vfxId: 'VFX_CB_TH_IC',
    desc: '【合體技】稜鏡冰柱陣折射金雷形成極光雷網並降防',
  },
  CB_IC_GR: {
    id: 'CB_IC_GR', name: '霜露新生', elem: 'grass', secondaryElem: 'ice', isCombo: true,
    pair: ['ice', 'grass'], cat: 'spec', target: 'enemy_all',
    power: 105, healAlliesPct: 0.3, mp: 30, vfxId: 'VFX_CB_IC_GR',
    desc: '【合體技】水晶冰蓮綻放打擊敵陣同時回復我方 30% HP',
  },
  CB_GR_TH: {
    id: 'CB_GR_TH', name: '森雷藤網', elem: 'grass', secondaryElem: 'thunder', isCombo: true,
    pair: ['grass', 'thunder'], cat: 'spec', target: 'enemy_all',
    power: 125, mp: 30, status: { id: 'para', chance: 0.8 }, vfxId: 'VFX_CB_GR_TH',
    desc: '【合體技】金脈發光藤蔓電網籠罩全敵，高機率麻痺',
  },
  CB_FI_IC: {
    id: 'CB_FI_IC', name: '蒸氣迷霧', elem: 'water', secondaryElem: 'fire', isCombo: true,
    pair: ['fire', 'ice'], cat: 'spec', target: 'enemy_all',
    power: 120, mp: 30, debuff: { stat: 'atk', mult: 0.8 }, vfxId: 'VFX_CB_FI_IC',
    desc: '【合體技】冰火龍流對撞爆開白金蒸氣雲，壓低敵方攻擊',
  },
};

export const COMBO_LIST = Object.values(SKILLS).filter((s) => s.isCombo);

export function findAvailableCombos(allyA, allyB) {
  if (!allyA || !allyB || allyA.hp <= 0 || allyB.hp <= 0) return [];
  const results = [];
  for (const combo of COMBO_LIST) {
    const [e1, e2] = combo.pair;
    const matchDirect = allyA.elems.includes(e1) && allyB.elems.includes(e2);
    const matchSwap = allyA.elems.includes(e2) && allyB.elems.includes(e1);
    if (matchDirect || matchSwap) {
      results.push({
        skill: combo,
        canAfford: allyA.mp >= combo.mp && allyB.mp >= combo.mp,
      });
    }
  }
  return results;
}
