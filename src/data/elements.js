// 9 Elements + Neutral + Four-Season Field Definitions

export const ELEMENTS = {
  neutral: { id: 'neutral', name: '無', color: '#94a3b8', bg: '#f1f5f9', text: '#334155', icon: '✦' },
  grass:   { id: 'grass',   name: '草', color: '#22c55e', bg: '#dcfce7', text: '#166534', icon: '🌿' },
  fire:    { id: 'fire',    name: '火', color: '#f97316', bg: '#ffedd5', text: '#9a3412', icon: '🔥' },
  water:   { id: 'water',   name: '水', color: '#0ea5e9', bg: '#e0f2fe', text: '#075985', icon: '💧' },
  thunder: { id: 'thunder', name: '雷', color: '#eab308', bg: '#fef9c3', text: '#854d0e', icon: '⚡' },
  ice:     { id: 'ice',     name: '冰', color: '#38bdf8', bg: '#e0f2fe', text: '#0369a1', icon: '❄️' },
  wind:    { id: 'wind',    name: '風', color: '#14b8a6', bg: '#ccfbf1', text: '#115e59', icon: '🍃' },
  earth:   { id: 'earth',   name: '地', color: '#a16207', bg: '#fef3c7', text: '#713f12', icon: '🪨' },
  light:   { id: 'light',   name: '光', color: '#f59e0b', bg: '#fef3c7', text: '#92400e', icon: '☀️' },
  dark:    { id: 'dark',    name: '暗', color: '#7c3aed', bg: '#ede9fe', text: '#5b21b6', icon: '🌙' },
};

const STRONG_AGAINST = {
  grass:   ['water', 'earth'],
  fire:    ['grass', 'ice'],
  water:   ['fire', 'earth'],
  thunder: ['water', 'wind'],
  ice:     ['grass', 'wind', 'earth'],
  wind:    ['grass', 'earth'],
  earth:   ['fire', 'thunder'],
  light:   ['dark'],
  dark:    ['light'],
};

const RESISTED_BY = {
  grass:   ['fire', 'ice', 'wind'],
  fire:    ['water', 'earth'],
  water:   ['grass', 'thunder'],
  thunder: ['grass', 'earth'],
  ice:     ['fire', 'water'],
  wind:    ['thunder', 'ice'],
  earth:   ['grass', 'water', 'wind'],
  light:   ['light'],
  dark:    ['dark'],
};

export function getTypeMultiplier(attackElem, defenderElems) {
  if (!attackElem || attackElem === 'neutral') return 1.0;
  let mult = 1.0;
  for (const def of defenderElems) {
    if (STRONG_AGAINST[attackElem]?.includes(def)) mult *= 1.5;
    else if (RESISTED_BY[attackElem]?.includes(def)) mult *= 0.67;
  }
  return mult;
}

export const SEASONS = {
  spring: {
    id: 'spring',
    name: '春林場地',
    icon: '🌸',
    desc: '草/光 +25% · 每回合回復 5% HP',
    boostElems: { grass: 1.25, light: 1.25 },
    healPct: 0.05,
    skyTop: 0x87c8f5,
    skyBottom: 0xf7f0d7,
    sunColor: 0xfff4d6,
    ambientColor: 0xdff5dc,
    particleColor: 0xffa6c9,
    groundTint: 0x88cf66,
  },
  summer: {
    id: 'summer',
    name: '夏炎場地',
    icon: '☀️',
    desc: '火 +30% / 水 -20% · 灼傷強化',
    boostElems: { fire: 1.3, water: 0.8 },
    burnBonus: 1.5,
    skyTop: 0x4fa6f5,
    skyBottom: 0xffdfb0,
    sunColor: 0xffd28a,
    ambientColor: 0xffe4c4,
    particleColor: 0xff8c42,
    groundTint: 0xa8be55,
  },
  autumn: {
    id: 'autumn',
    name: '秋風場地',
    icon: '🍁',
    desc: '雷/風 +25% · 全體暴擊 +15%',
    boostElems: { thunder: 1.25, wind: 1.25 },
    critBonus: 0.15,
    skyTop: 0x7aa4d6,
    skyBottom: 0xf9d8b6,
    sunColor: 0xffd7a3,
    ambientColor: 0xf4dec4,
    particleColor: 0xe85d35,
    groundTint: 0xc99c4e,
  },
  winter: {
    id: 'winter',
    name: '冬雪場地',
    icon: '❄️',
    desc: '冰 +25% · 冰系物防 +20%',
    boostElems: { ice: 1.25 },
    iceDefBonus: 1.2,
    skyTop: 0x8fb5db,
    skyBottom: 0xeaf4fc,
    sunColor: 0xeef7ff,
    ambientColor: 0xd7ecfc,
    particleColor: 0xffffff,
    groundTint: 0xdbeeff,
  },
};

export const STATUSES = {
  burn:   { id: 'burn',   name: '灼傷', color: '#ea580c', bg: '#ffedd5', catchBonus: 1.35 },
  para:   { id: 'para',   name: '麻痺', color: '#ca8a04', bg: '#fef9c3', catchBonus: 1.35 },
  freeze: { id: 'freeze', name: '冰凍', color: '#0284c7', bg: '#e0f2fe', catchBonus: 1.55 },
  sleep:  { id: 'sleep',  name: '睡眠', color: '#7c3aed', bg: '#ede9fe', catchBonus: 1.65 },
};
