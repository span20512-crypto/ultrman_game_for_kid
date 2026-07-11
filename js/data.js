// 角色与场景数据（PRD 5.1 首发 8 名奥特战士）
// 平衡原则：同类攻击差异 ≤15%，差异只体现在速度、范围、击退与表现。

const CHARS = [
  { id: 'shodai', name: '初代奥特曼', tag: '均衡', beamName: '斯派修姆光线',
    color: '#E8434F', accent: '#C0C8D4', beamColor: '#9BE7FF',
    voice: '光之巨人，参上！', speed: 1.0, dmg: 1.0, kb: 1.0, range: 1.0, range3: 1.0, punchCd: 1.0,
    lunge: 0, shieldMul: 0.7 },
  { id: 'seven', name: '赛文奥特曼', tag: '远程', beamName: '艾梅利姆光线',
    color: '#D8334A', accent: '#E8B54A', beamColor: '#8CF7A6',
    voice: '看我的第三击，够得更远！', speed: 0.98, dmg: 1.0, kb: 1.0, range: 1.0, range3: 1.4, punchCd: 1.0,
    lunge: 0, shieldMul: 0.7 },
  { id: 'taro', name: '泰罗奥特曼', tag: '力量', beamName: '斯特利姆光线',
    color: '#F0433F', accent: '#FFD93D', beamColor: '#FFD93D',
    voice: '我的拳头最有力！', speed: 0.92, dmg: 1.08, kb: 1.5, range: 1.0, range3: 1.0, punchCd: 1.25,
    lunge: 0, shieldMul: 0.7 },
  { id: 'tiga', name: '迪迦奥特曼', tag: '灵活', beamName: '哉佩利敖光线',
    color: '#8A5FC8', accent: '#C0C8D4', beamColor: '#C9B6FF',
    voice: '跟上我的速度吧！', speed: 1.22, dmg: 0.92, kb: 0.8, range: 1.0, range3: 1.0, punchCd: 0.9,
    lunge: 0, shieldMul: 0.7 },
  { id: 'dyna', name: '戴拿奥特曼', tag: '突进', beamName: '索尔捷特光线',
    color: '#E8484F', accent: '#3E6FD9', beamColor: '#FF9DE2',
    voice: '出拳时向前冲！', speed: 1.05, dmg: 1.0, kb: 1.0, range: 1.0, range3: 1.0, punchCd: 1.0,
    lunge: 90, shieldMul: 0.7 },
  { id: 'gaia', name: '盖亚奥特曼', tag: '防护', beamName: '光子冰刀',
    color: '#C43A4B', accent: '#2F3542', beamColor: '#8FE7FF',
    voice: '我的护盾更结实！', speed: 0.98, dmg: 0.95, kb: 1.0, range: 1.0, range3: 1.0, punchCd: 1.0,
    lunge: 0, shieldMul: 0.55 },
  { id: 'zero', name: '赛罗奥特曼', tag: '连击', beamName: '赛罗集束射线',
    color: '#3E7FE8', accent: '#E8434F', beamColor: '#9BE7FF',
    voice: '两万年的修行，看连击！', speed: 1.08, dmg: 0.95, kb: 0.9, range: 1.0, range3: 1.0, punchCd: 0.75,
    lunge: 0, shieldMul: 0.7 },
  { id: 'zeta', name: '泽塔奥特曼', tag: '新手友好', beamName: '泽斯帝姆光线',
    color: '#4D96FF', accent: '#FF4757', beamColor: '#FFF176',
    voice: '一起变强吧，师父！', speed: 1.02, dmg: 1.0, kb: 1.0, range: 1.18, range3: 1.18, punchCd: 1.0,
    lunge: 0, shieldMul: 0.7 },
];

// 练习模式的训练木桩（不可被选择）
const DUMMY = {
  id: 'dummy', name: '训练木桩', tag: '练习专用', beamName: '—',
  color: '#B08968', accent: '#8A6A4F', beamColor: '#B08968',
  voice: '', speed: 0, dmg: 0, kb: 1, range: 1, range3: 1, punchCd: 1, lunge: 0, shieldMul: 1,
  dummy: true,
};

const STAGES = [
  { id: 'kingdom', name: '光之国竞技场', icon: '✨', bg: 'linear-gradient(180deg,#B388FF 0%,#7FD1FF 55%,#E8FBFF 100%)', ground: 'linear-gradient(180deg,#E8ECF2,#C9D4E4)' },
  { id: 'earth', name: '地球训练场', icon: '🏙️', bg: 'linear-gradient(180deg,#4D96FF 0%,#7FD1FF 60%,#DFF3FF 100%)', ground: 'linear-gradient(180deg,#FFD93D,#FFB347)' },
  { id: 'space', name: '宇宙光能台', icon: '🌌', bg: 'linear-gradient(180deg,#3B4A8C 0%,#5C6FD6 55%,#9BB8FF 100%)', ground: 'linear-gradient(180deg,#9BE7FF,#5C9DE8)' },
];

// 默认按键（PRD 4.2）
const P1K = { left: 'a', right: 'd', up: 'w', punch: 'f', sp: 'g' };
const P2K = { left: 'arrowleft', right: 'arrowright', up: 'arrowup', punch: 'k', sp: 'l' };

// 鼓励语（PRD 4.6：失败方也有正向反馈，不出现 KO / 嘲讽）
const WIN_LINES = ['训练完成，太棒了！', '光之训练大成功！', '配合得真好，胜利！'];
const LOSE_LINES = [
  '化作光回去休息啦，下一局又会元气满满！',
  '休息一下，再试一次，你一定行！',
  '这局练得很认真，勇气满分！',
];
const DRAW_LINE = '势均力敌！两位都获得平局徽章 🎖';

// 本地存储键（仅保存设置、教学状态与光之星）
const LS = {
  stars: 'ula_stars',
  courage: 'ula_courage',
  aiLevel: 'ula_ai_level',
  winStreak: 'ula_win_streak',
  loseStreak: 'ula_lose_streak',
  tutorialDone: 'ula_tutorial_done',
  settings: 'ula_settings',
};
