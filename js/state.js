/**
 * Core Game State, 12 Spirits with Evolution, Shop/Furniture, Recipes, Quests & Save System
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  const SAVE_KEY = 'star_island_save_v2';

  const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const DAY_WORD_IDS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const WEATHERS = [
    { id: 'sunny', en: 'sunny', zh: '晴朗', icon: '☀️' },
    { id: 'cloudy', en: 'cloudy', zh: '多云', icon: '⛅' },
    { id: 'rainy', en: 'rainy', zh: '下雨', icon: '🌧️' },
    { id: 'windy', en: 'windy', zh: '微风', icon: '🌬️' }
  ];

  // All 12 Collectible Spirits from the Design Spec
  const SPIRITS_DB = {
    star_cat: {
      id: 'star_cat',
      stages: ['星光幼猫', '月影灵猫', '星月守护者'],
      enName: 'Starlight Cat',
      traitWord: 'clever',
      traitZh: '聪明',
      emoji: '🐱',
      colors: { body: '#fef3c7', accent: '#f59e0b', eye: '#1e293b', aura: '#fde047' },
      shape: 'cat',
      introEn: "I'm clever. I can find treasure!",
      introZh: '我很聪明。我能找到宝藏！',
      skillName: '寻宝雷达',
      skillDesc: '发现附近的隐藏宝箱与秘密通道',
      obtainHint: '精灵大树初始选择 / 迷雾森林探索',
      baseAtk: 16,
      baseHp: 65
    },
    rock_bear: {
      id: 'rock_bear',
      stages: ['岩石小熊', '重甲棕熊', '巨岩守卫'],
      enName: 'Rock Bear',
      traitWord: 'strong',
      traitZh: '强壮',
      emoji: '🐻',
      colors: { body: '#b45309', accent: '#78350f', eye: '#1e293b', aura: '#fb923c' },
      shape: 'bear',
      introEn: "I'm strong. I can move rocks!",
      introZh: '我很强壮。我能搬动石头！',
      skillName: '巨力碎石',
      skillDesc: '搬动巨石、敲碎矿石获得双倍石头',
      obtainHint: '精灵大树初始选择 / 星光矿洞探索',
      baseAtk: 20,
      baseHp: 85
    },
    wind_rabbit: {
      id: 'wind_rabbit',
      stages: ['疾风小兔', '流云灵兔', '风翼灵兔'],
      enName: 'Wind Rabbit',
      traitWord: 'lovely',
      traitZh: '可爱',
      emoji: '🐰',
      colors: { body: '#ffffff', accent: '#f472b6', eye: '#1e293b', aura: '#38bdf8' },
      shape: 'rabbit',
      introEn: "I'm lovely. I can run fast!",
      introZh: '我很可爱。我能跑得很快！',
      skillName: '疾风加速',
      skillDesc: '奔跑速度大幅提升，轻松探索全岛',
      obtainHint: '精灵大树初始选择 / 草地奇遇',
      baseAtk: 15,
      baseHp: 60
    },
    acorn_squirrel: {
      id: 'acorn_squirrel',
      stages: ['松果松鼠', '丰收栗鼠', '森林收藏家'],
      enName: 'Acorn Squirrel',
      traitWord: 'helpful',
      traitZh: '乐于助人',
      emoji: '🐿️',
      colors: { body: '#d97706', accent: '#fef3c7', eye: '#1e293b', aura: '#a3e635' },
      shape: 'squirrel',
      introEn: "I'm helpful. I can gather wood and fruit!",
      introZh: '我乐于助人。我能帮你采集木材和水果！',
      skillName: '快速采集',
      skillDesc: '一键收集周围的木材、贝壳与水果',
      obtainHint: '完成农场收获任务获得',
      baseAtk: 14,
      baseHp: 62
    },
    bubble_frog: {
      id: 'bubble_frog',
      stages: ['水泡小蛙', '蓝雨歌蛙', '清泉守护蛙'],
      enName: 'Bubble Frog',
      traitWord: 'happy',
      traitZh: '开心',
      emoji: '🐸',
      colors: { body: '#38bdf8', accent: '#0284c7', eye: '#0f172a', aura: '#7dd3fc' },
      shape: 'frog',
      introEn: "I'm happy on rainy days! I can water plants!",
      introZh: '我在雨天很开心！我能帮植物浇水！',
      skillName: '甘霖浇水',
      skillDesc: '一次性给农场所有作物浇水并加速生长',
      obtainHint: '下雨天在池塘/钓鱼码头旁发现蓝色青蛙',
      baseAtk: 15,
      baseHp: 70
    },
    flame_fox: {
      id: 'flame_fox',
      stages: ['火焰小狐', '星厨火狐', '烈焰主厨狐'],
      enName: 'Flame Fox',
      traitWord: 'funny',
      traitZh: '有趣',
      emoji: '🦊',
      colors: { body: '#f97316', accent: '#fef08a', eye: '#1e293b', aura: '#ef4444' },
      shape: 'fox',
      introEn: "I'm funny. I can cook delicious food!",
      introZh: '我很有趣。我会做美味的食物！',
      skillName: '完美火候',
      skillDesc: '餐厅烹饪火候判定变宽，小费 +30%',
      obtainHint: '餐厅累计接待 5 位客人解锁',
      baseAtk: 22,
      baseHp: 68
    },
    wise_owl: {
      id: 'wise_owl',
      stages: ['智慧小鸮', '星夜猫头鹰', '知识大贤鸮'],
      enName: 'Wise Owl',
      traitWord: 'clever',
      traitZh: '智慧',
      emoji: '🦉',
      colors: { body: '#92400e', accent: '#fde68a', eye: '#f59e0b', aura: '#c084fc' },
      shape: 'owl',
      introEn: "I can see hidden secrets at night!",
      introZh: '我能在夜晚发现隐藏的机关！',
      skillName: '夜视洞察',
      skillDesc: '揭示拼写石门和战斗弱点提示',
      obtainHint: '夜晚前往迷雾森林触发奇遇',
      baseAtk: 19,
      baseHp: 72
    },
    crystal_turtle: {
      id: 'crystal_turtle',
      stages: ['水晶小龟', '碧波灵龟', '沧海圣龟'],
      enName: 'Crystal Turtle',
      traitWord: 'kind',
      traitZh: '善良',
      emoji: '🐢',
      colors: { body: '#14b8a6', accent: '#99f6e4', eye: '#0f172a', aura: '#2dd4bf' },
      shape: 'turtle',
      introEn: "I'm kind. I can swim across the river!",
      introZh: '我很善良。我能游过河流！',
      skillName: '水波护盾',
      skillDesc: '战斗中为队友提供强力护盾，钓鱼更易上钩',
      obtainHint: '在钓鱼码头钓到 3 条鱼后出现',
      baseAtk: 16,
      baseHp: 95
    },
    rainbow_butterfly: {
      id: 'rainbow_butterfly',
      stages: ['彩虹粉蝶', '星花幻蝶', '奇迹彩蝶'],
      enName: 'Rainbow Butterfly',
      traitWord: 'lovely',
      traitZh: '美丽',
      emoji: '🦋',
      colors: { body: '#ec4899', accent: '#fde047', eye: '#1e293b', aura: '#f472b6' },
      shape: 'butterfly',
      introEn: 'Flowers are fresh and sweet!',
      introZh: '花朵又新鲜又香甜！',
      skillName: '奇迹花粉',
      skillDesc: '提高农场培育稀有作物的概率',
      obtainHint: '在农场收获 3 朵花朵后飞来',
      baseAtk: 17,
      baseHp: 64
    },
    bamboo_panda: {
      id: 'bamboo_panda',
      stages: ['竹叶小熊', '美食熊猫', '食神大熊猫'],
      enName: 'Bamboo Panda',
      traitWord: 'kind',
      traitZh: '温和',
      emoji: '🐼',
      colors: { body: '#f8fafc', accent: '#1e293b', eye: '#0f172a', aura: '#4ade80' },
      shape: 'panda',
      introEn: "I'd like some dumplings and tea!",
      introZh: '我想要一些饺子和茶！',
      skillName: '美食人气',
      skillDesc: '大幅提升餐厅客人的小费和满意度',
      obtainHint: '在餐厅为神秘熊猫客人制作美食',
      baseAtk: 21,
      baseHp: 88
    },
    moon_wolf: {
      id: 'moon_wolf',
      stages: ['月光幼狼', '银影苍狼', '月神天狼'],
      enName: 'Moonlight Wolf',
      traitWord: 'strong',
      traitZh: '勇敢',
      emoji: '🐺',
      colors: { body: '#cbd5e1', accent: '#6366f1', eye: '#38bdf8', aura: '#818cf8' },
      shape: 'wolf',
      introEn: 'I can clear the forest mist!',
      introZh: '我能驱散森林里的迷雾！',
      skillName: '月光破雾',
      skillDesc: '净化迷雾，战斗攻击力大幅强化',
      obtainHint: '在迷雾森林击败迷雾怪并解救迷路精灵',
      baseAtk: 26,
      baseHp: 82
    },
    star_dragon: {
      id: 'star_dragon',
      stages: ['星辰幼龙', '流光翼龙', '星岛圣龙'],
      enName: 'Star Dragon',
      traitWord: 'excited',
      traitZh: '传奇',
      emoji: '🐉',
      colors: { body: '#6366f1', accent: '#fde047', eye: '#f43f5e', aura: '#facc15' },
      shape: 'dragon',
      introEn: "Let's fly over Star Island!",
      introZh: '让我们飞越星星岛吧！',
      skillName: '星辰飞翼',
      skillDesc: '最强伙伴！全队属性提升并解锁星光庆典',
      obtainHint: '解开彩虹瀑布石门并通关星光矿洞终极挑战',
      baseAtk: 32,
      baseHp: 110
    }
  };

  // Shop Furniture, Buildings, Seeds & Cosmetics
  const SHOP_ITEMS = [
    // Seeds & Supplies
    { id: 'mystery_seed', en: 'seed', displayEn: 'Mystery Seed', zh: '神秘种子', icon: '🌰', price: 15, type: 'seed', desc: '种在农田里，观察 seed→root→stem→flower 生长' },
    { id: 'energy_milk', en: 'milk', displayEn: 'Fresh Milk', zh: '新鲜牛奶', icon: '🥛', price: 20, type: 'consumable', desc: '战斗或冒险中恢复精灵 45 点体力' },
    { id: 'sweet_cake', en: 'sweet', displayEn: 'Sweet Treat', zh: '精灵甜点', icon: '🧁', price: 25, type: 'treat', desc: '喂给精灵，亲密度与经验 +35！' },
    // Furniture & Island Builds (from Design Spec)
    { id: 'small_rug', en: 'rug', displayEn: 'Small Rug', zh: '小地毯', icon: '🧶', price: 30, type: 'furniture', desc: '温馨的房间地毯，可摆放在家园中' },
    { id: 'wall_clock', en: 'clock', displayEn: 'Star Clock', zh: '星星挂钟', icon: '🕰️', price: 45, type: 'furniture', desc: 'Unit 5 词汇：clock，装饰家园墙面' },
    { id: 'potted_plant', en: 'plant', displayEn: 'Potted Plant', zh: '室内盆栽', icon: '🪴', price: 50, type: 'furniture', desc: '让小木屋充满自然气息' },
    { id: 'spirit_bed', en: 'bed', displayEn: 'Spirit Bed', zh: '精灵小床', icon: '🛏️', price: 80, type: 'furniture', desc: '精灵休息的软软小床，每日额外恢复活力' },
    { id: 'wooden_table', en: 'table', displayEn: 'Wooden Table', zh: '木制餐桌', icon: '🪑', price: 90, type: 'furniture', desc: '温馨的小木桌，可以摆放水瓶与花朵' },
    { id: 'garden_swing', en: 'swing', displayEn: 'Garden Swing', zh: '花园秋千', icon: '🎠', price: 120, type: 'furniture', desc: '和精灵一起玩耍的秋千' },
    { id: 'fish_tank', en: 'fish', displayEn: 'Fish Tank', zh: '小型鱼缸', icon: '🐠', price: 150, type: 'furniture', desc: '展示在钓鱼码头钓到的鱼儿' },
    { id: 'spirit_playground', en: 'happy', displayEn: 'Spirit Playground', zh: '精灵游乐场', icon: '🎪', price: 300, type: 'furniture', desc: '多只精灵开心互动的游乐场' },
    { id: 'treehouse', en: 'house', displayEn: 'Treehouse', zh: '梦幻树屋', icon: '🌳', price: 500, type: 'building', desc: '解锁温馨树屋空间，所有精灵每日获得经验！' },
    { id: 'magic_garden', en: 'flower', displayEn: 'Magic Garden', zh: '魔法花园', icon: '🌷', price: 800, type: 'building', desc: '大幅提高稀有变异作物几率！' },
    { id: 'sky_observatory', en: 'island', displayEn: 'Sky Observatory', zh: '天空观景台', icon: '🔭', price: 1200, type: 'building', desc: '可自由切换昼夜与天气，观测夜间精灵！' },
    // Spirit Accessories
    { id: 'hat_star', en: 'clever', displayEn: 'Star Wizard Hat', zh: '星光小巫帽', icon: '🎩', price: 60, type: 'accessory', desc: '给你的精灵戴上闪亮小帽子！' },
    { id: 'hat_crown', en: 'strong', displayEn: 'Golden Crown', zh: '小小皇冠', icon: '👑', price: 140, type: 'accessory', desc: '闪闪发光的精灵皇冠' },
    { id: 'hat_chef', en: 'cook', displayEn: 'Chef Hat', zh: '大厨高帽', icon: '👨‍🍳', price: 95, type: 'accessory', desc: '给你的精灵戴上可爱厨师帽！' }
  ];

  // Restaurant Menu & Recipes (All 5 Teacher Unit 5 core foods right from Lv.1!)
  const RECIPES = [
    { id: 'beef_rice', nameZh: '牛肉盖饭', enPhrase: 'beef and rice', ingredients: ['beef', 'rice'], icon: '🍛', basePrice: 32, unlockLv: 1 },
    { id: 'burger_tea', nameZh: '汉堡配热茶', enPhrase: 'a hamburger and tea', ingredients: ['hamburger', 'tea'], icon: '🍔', basePrice: 36, unlockLv: 1 },
    { id: 'panda_dumplings', nameZh: '鲜香饺子茶', enPhrase: 'dumplings and tea', ingredients: ['dumplings', 'tea'], icon: '🥟', basePrice: 38, unlockLv: 1 },
    { id: 'chicken_soup', nameZh: '暖心鸡汤', enPhrase: 'chicken soup', ingredients: ['chicken', 'soup'], icon: '🍲', basePrice: 35, unlockLv: 1 },
    { id: 'ice_cream_cup', nameZh: '甜心冰激淋', enPhrase: 'ice cream', ingredients: ['ice_cream'], icon: '🍦', basePrice: 24, unlockLv: 1 },
    { id: 'bread_milk', nameZh: '元气早餐', enPhrase: 'bread and milk', ingredients: ['bread', 'milk'], icon: '🥐', basePrice: 28, unlockLv: 2 },
    { id: 'veggie_salad', nameZh: '鲜蔬果沙拉', enPhrase: 'vegetables and fruit', ingredients: ['vegetables', 'fruit'], icon: '🥗', basePrice: 34, unlockLv: 2 },
    { id: 'fresh_sandwich', nameZh: '鲜鱼三明治', enPhrase: 'a sandwich and salad', ingredients: ['sandwich', 'salad'], icon: '🥪', basePrice: 46, unlockLv: 3 }
  ];

  const FISH_TYPES = [
    { id: 'gold_carp', en: 'Golden Fish', zh: '星光金鱼', icon: '🐠', price: 22, rarity: 'common' },
    { id: 'blue_tuna', en: 'River Fish', zh: '清溪银鱼', icon: '🐟', price: 28, rarity: 'common' },
    { id: 'puffer', en: 'Bubble Fish', zh: '泡泡河豚', icon: '🐡', price: 40, rarity: 'rare' },
    { id: 'star_jelly', en: 'Star Jellyfish', zh: '星尘水母', icon: '🪼', price: 65, rarity: 'epic' }
  ];

  // Story Letters / Reading Comprehension Clues (Level 5 Application)
  const LETTERS = [
    {
      id: 'letter_waterfall',
      title: '残缺的藏宝图',
      sender: '神秘探险家',
      en: 'Look at the rainbow waterfall in the north. Behind the waterfall, there is a secret cave and a glowing egg! First, fix the broken bridge with wood and stone.',
      zh: '去北边的彩虹瀑布看看吧。瀑布后面有一个秘密山洞和一颗发光的精灵蛋！首先，用木材和石头修好断桥。',
      words: ['waterfall', 'bridge'],
      unlockedBy: 'first_chest'
    },
    {
      id: 'letter_rainy_frog',
      title: '沙滩漂流瓶里的纸条',
      sender: '水手老龟',
      en: 'On rainy days, a blue frog sings near the fishing pier and lake! Wait for a rainy day, or change the weather at home, and come listen.',
      zh: '下雨天的时候，一只蓝色青蛙会在钓鱼码头和湖边唱歌！等一个下雨天，或者在家切换天气，过来听听吧。',
      words: ['rainy', 'lake'],
      unlockedBy: 'bottle_1'
    },
    {
      id: 'letter_night_owl',
      title: '迷雾森林的求助信',
      sender: '小兔子莉莉',
      en: 'My friend Wise Owl is worried in the misty forest at night. He loves clever friends. Please visit the forest at night!',
      zh: '我的朋友智慧鸮夜晚在迷雾森林里很担心。它喜欢聪明的朋友。请夜晚去迷雾森林看看它！',
      words: ['worried', 'forest', 'clever'],
      unlockedBy: 'bridge_fixed'
    },
    {
      id: 'letter_festival',
      title: '小镇科技艺术节邀请函',
      sender: '镇长猫头鹰',
      en: 'Our town festival is on Wednesday! Please ask three friends in Town Square: "What can you do for the festival?" Then start the show on stage!',
      zh: '我们的小镇艺术节在星期三举办！请在小镇广场采访三位小伙伴："What can you do for the festival?"，然后在舞台开演吧！',
      words: ['festival', 'wednesday'],
      unlockedBy: 'restaurant_opened'
    }
  ];

  function createInitialState() {
    return {
      version: 2,
      playerName: '小冒险家',
      level: 1,
      xp: 0,
      hp: 3,
      maxHp: 3,
      coins: 20,
      x: 34 * 48 + 24, // Start on Sunny Beach
      y: 47 * 48 + 24,
      dir: 'up',
      currentScene: 'overworld',

      // Time & Weather
      dayCount: 1,
      dayOfWeekIdx: 0, // 0 = Monday
      hour: 8,
      minute: 0,
      weather: 'sunny',

      // Resources & Inventory
      inventory: {
        wood: 2,
        stone: 1,
        shells: 0,
        mystery_seed: 0,
        energy_milk: 1,
        sweet_cake: 1,
        rusty_key: 0,
        treasure_map: 0,
        crops_harvested: 0,
        flowers_harvested: 0,
        fish_caught: 0,
        crystals: 0
      },
      fishCollection: [],
      ownedFurniture: ['small_rug'],
      placedFurniture: [
        { itemId: 'small_rug', x: 240, y: 210 }
      ],
      homeTheme: 'warm', // warm | forest | ocean | star
      ownedBuildings: [],
      ownedAccessories: [],

      // Spirits
      spirits: [], // Array of { id, nickname, level, xp, friendship, accessory, hp, maxHp }
      activeSpiritId: null,
      battlePartyIds: [],
      seenSilhouettes: [],

      // Restaurant
      restaurant: {
        unlocked: false,
        cleaned: false,
        name: '星星小餐厅',
        level: 1,
        totalServed: 0,
        totalDishes: 0,
        unlockedRecipes: ['beef_rice', 'bread_milk', 'chicken_soup', 'ice_cream_cup'],
        pandaVisited: false
      },

      // Farm Plots (6 rich plots near My Farm)
      farmPlots: [
        { id: 0, state: 'wild', water: false, stage: 0, weed: false, cropType: 'sunflower', rare: false },
        { id: 1, state: 'wild', water: false, stage: 0, weed: false, cropType: 'carrot', rare: false },
        { id: 2, state: 'wild', water: false, stage: 0, weed: false, cropType: 'strawberry', rare: false },
        { id: 3, state: 'wild', water: false, stage: 0, weed: false, cropType: 'sunflower', rare: false },
        { id: 4, state: 'wild', water: false, stage: 0, weed: false, cropType: 'carrot', rare: false },
        { id: 5, state: 'wild', water: false, stage: 0, weed: false, cropType: 'strawberry', rare: false }
      ],
      botanyInspected: [], // ['seed','root','stem','leaf','flower']

      // World Flags & Main Progression
      flags: {
        introDone: false,
        starterPicked: false,
        firstSpiritFed: false,
        firstChestOpened: false,
        restaurantKeyUsed: false,
        restaurantOpened: false,
        firstFarmPlanted: false,
        duskMysterySeen: false,
        bridgeFixed: false,
        waterfallGateOpened: false,
        waterfallEggFound: false,
        mineBossDefeated: false,
        starDragonAwakened: false,
        calendarRepaired: false,
        festivalStarted: false,
        festivalPerformers: [], // ['robot', 'piano', 'chess', 'jump_rope']
        unit2MikeHelped: false,
        unit3SchoolDone: false,
        unit4HealthDoneDay: 0,
        unit6WeatherDone: false,
        cleanedDust: {},
        minedCrystals: {},
        collectedNodes: {}, // keyed by nodeId -> dayCount
        openedChests: {},
        bottlesFound: {},
        npcBefriended: {},
        defeatedMonsters: {}
      },

      unlockedLetters: [],
      unreadLetters: []
    };
  }

  class GameStateManager {
    constructor() {
      this.data = createInitialState();
    }

    hasSave() {
      try {
        return !!localStorage.getItem(SAVE_KEY);
      } catch (e) {
        return false;
      }
    }

    resetNewGame() {
      this.data = createInitialState();
      SI.Learning.records = {};
      SI.Learning.stats.tasksCompleted = 0;
      this.save();
    }

    save() {
      try {
        const payload = {
          game: this.data,
          learning: SI.Learning.serialize(),
          savedAt: Date.now()
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      } catch (e) {
        console.warn('Save failed:', e);
      }
    }

    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.game) {
          const base = createInitialState();
          this.data = Object.assign({}, base, parsed.game);
          this.data.inventory = Object.assign({}, base.inventory, parsed.game.inventory || {});
          this.data.flags = Object.assign({}, base.flags, parsed.game.flags || {});
          this.data.restaurant = Object.assign({}, base.restaurant, parsed.game.restaurant || {});
          if (parsed.learning) SI.Learning.load(parsed.learning);
          return true;
        }
      } catch (e) {
        console.warn('Load failed:', e);
      }
      return false;
    }

    exportJSON() {
      return JSON.stringify({
        game: this.data,
        learning: SI.Learning.serialize(),
        exportedAt: new Date().toISOString()
      }, null, 2);
    }

    importJSON(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (!parsed.game) throw new Error('Invalid save file');
      localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
      return this.load();
    }

    // Helper methods
    getActiveSpirit() {
      if (!this.data.activeSpiritId) return null;
      return this.data.spirits.find((s) => s.id === this.data.activeSpiritId) || this.data.spirits[0] || null;
    }

    getSpiritStageIndex(spiritInstance) {
      if (!spiritInstance) return 0;
      if (spiritInstance.level >= 10) return 2;
      if (spiritInstance.level >= 5) return 1;
      return 0;
    }

    getSpiritDisplayName(spiritInstance) {
      const def = SPIRITS_DB[spiritInstance.id];
      if (!def) return spiritInstance.nickname || '精灵';
      const stageName = def.stages[this.getSpiritStageIndex(spiritInstance)];
      return spiritInstance.nickname && spiritInstance.nickname !== def.stages[0]
        ? `${spiritInstance.nickname} (${stageName})`
        : stageName;
    }

    hasSpirit(id) {
      return this.data.spirits.some((s) => s.id === id);
    }

    addSpirit(id, nickname) {
      if (this.hasSpirit(id)) return null;
      const def = SPIRITS_DB[id];
      if (!def) return null;
      const inst = {
        id,
        nickname: nickname || def.stages[0],
        level: 1,
        xp: 0,
        friendship: 10,
        accessory: null,
        hp: def.baseHp,
        maxHp: def.baseHp
      };
      this.data.spirits.push(inst);
      if (!this.data.activeSpiritId) this.data.activeSpiritId = id;
      if (this.data.battlePartyIds.length < 2) this.data.battlePartyIds.push(id);
      this.save();
      return inst;
    }

    addSpiritXp(spiritId, xpAmount, friendshipGain = 10) {
      const sp = this.data.spirits.find((s) => s.id === spiritId) || this.getActiveSpirit();
      if (!sp) return { evolved: false, leveledUp: false };
      const oldStage = this.getSpiritStageIndex(sp);
      const oldLv = sp.level;
      sp.xp += xpAmount;
      sp.friendship = Math.min(999, sp.friendship + friendshipGain);
      const def = SPIRITS_DB[sp.id];

      while (sp.xp >= sp.level * 40 && sp.level < 12) {
        sp.xp -= sp.level * 40;
        sp.level += 1;
        sp.maxHp = def.baseHp + (sp.level - 1) * 10;
        sp.hp = sp.maxHp;
      }

      const newStage = this.getSpiritStageIndex(sp);
      this.save();
      return {
        spirit: sp,
        leveledUp: sp.level > oldLv,
        evolved: newStage > oldStage,
        newStageName: def.stages[newStage]
      };
    }

    addCoins(amount) {
      this.data.coins = Math.max(0, this.data.coins + amount);
      this.save();
    }

    addPlayerXp(amount) {
      this.data.xp += amount;
      while (this.data.xp >= this.data.level * 60) {
        this.data.xp -= this.data.level * 60;
        this.data.level += 1;
      }
      this.save();
    }

    unlockLetter(letterId) {
      if (!this.data.unlockedLetters.includes(letterId)) {
        this.data.unlockedLetters.push(letterId);
        this.data.unreadLetters.push(letterId);
        this.save();
        return true;
      }
      return false;
    }

    advanceDay(targetWeather = null) {
      this.data.dayCount += 1;
      this.data.dayOfWeekIdx = (this.data.dayOfWeekIdx + 1) % 7;
      this.data.hour = 8;
      this.data.minute = 0;
      this.data.hp = this.data.maxHp;

      if (targetWeather) {
        this.data.weather = targetWeather;
      } else {
        const roll = Math.random();
        this.data.weather = roll < 0.5 ? 'sunny' : roll < 0.72 ? 'cloudy' : roll < 0.88 ? 'rainy' : 'windy';
      }

      // Grow watered farm plots
      this.data.farmPlots.forEach((p) => {
        if (p.state === 'planted') {
          if (p.water || this.data.weather === 'rainy') {
            p.stage = Math.min(3, p.stage + 1);
            p.water = false;
            if (p.stage === 3) {
              const rareChance = this.data.ownedBuildings.includes('magic_garden') ? 0.45 : (this.hasSpirit('rainbow_butterfly') ? 0.35 : 0.18);
              p.rare = Math.random() < rareChance;
            }
          }
          if (p.stage < 3 && Math.random() < 0.25) p.weed = true;
        }
      });

      // Treehouse bonus XP for all spirits
      if (this.data.ownedBuildings.includes('treehouse')) {
        this.data.spirits.forEach((s) => this.addSpiritXp(s.id, 18, 5));
      }

      // Heal all spirits
      this.data.spirits.forEach((s) => { s.hp = s.maxHp; });
      this.save();
    }

    /**
     * Context-Aware Step-by-Step Smart Quest GPS!
     * Always tells the child the EXACT next actionable step (even which nearest wood/stone pile to pick!).
     */
    getSmartNextStep() {
      const f = this.data.flags;
      const d = this.data;
      const T = SI.Map ? SI.Map.TILE : 48;
      const curScene = d.currentScene || 'overworld';

      const findNearestSouthResource = (resType) => {
        if (!SI.Map) return null;
        const nodes = SI.Map.entities.filter((e) =>
          e.kind === 'resource' && e.resType === resType && e.y > 24 * T && f.collectedNodes[e.id] !== d.dayCount
        );
        if (!nodes.length) return null;
        nodes.sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y));
        return nodes[0];
      };

      if (!f.starterPicked) {
        return { scene: 'overworld', x: 35.5 * T, y: 28.5 * T, short: '去精灵大树选精灵蛋', hudText: '第1步：去【精灵大树】孵化第一只精灵！', icon: '🥚' };
      }
      if (!f.firstSpiritFed) {
        return { scene: 'overworld', x: 46.5 * T, y: 38.5 * T, short: '去小厨房喂米饭(rice)', hudText: '第2步：去【露天小厨房】喂精灵吃米饭！', icon: '🍚' };
      }
      if (!f.firstChestOpened) {
        return { scene: 'overworld', x: 13.5 * T, y: 27.5 * T, short: '去蘑菇林开隐藏宝箱', hudText: '第3步：去【蘑菇林】按Ⓑ或点宝箱劈开树枝！', icon: '🎁' };
      }
      if (!f.restaurantOpened) {
        if (curScene === 'restaurant_interior' && SI.Scenes) {
          const sc = SI.Scenes.get('restaurant_interior');
          const remain = sc.entities.filter((e) => e.kind === 'rest_dust' && !(f.cleanedDust && f.cleanedDust[e.id]));
          if (remain.length) {
            remain.sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y));
            return { scene: 'restaurant_interior', x: remain[0].x, y: remain[0].y, short: `扫干净灰尘 (剩${remain.length}处)`, hudText: `打扫餐厅：点发光灰尘或按Ⓑ横扫！(剩 ${remain.length} 处)`, icon: '🧹' };
          }
        }
        return { scene: 'overworld', x: 50.5 * T, y: 38 * T, short: '走进餐厅打扫变身！', hudText: '第4步：走进【废弃餐厅】把5处灰尘扫干净！', icon: '🍳' };
      }
      if (!f.firstFarmPlanted) {
        return { scene: 'overworld', x: 15.5 * T, y: 38.5 * T, short: '去农场翻土种种子', hudText: '第5步：去【我的农场】翻土种下神秘种子！', icon: '🌱' };
      }
      if (!f.bridgeFixed) {
        // Smart sub-step guidance for Wood -> Stone -> Coins -> Fix Bridge!
        if (d.inventory.wood < 10) {
          const need = 10 - d.inventory.wood;
          const node = findNearestSouthResource('wood');
          if (node) {
            return { scene: 'overworld', x: node.x, y: node.y, short: `去捡木材 (还差${need}个)`, hudText: `修桥准备①：先捡木材 ${d.inventory.wood}/10（还差${need}个）`, icon: '🪵', targetEntityId: node.id };
          }
          return { scene: 'overworld', x: 31 * T + 24, y: 38.5 * T, short: '回家睡一觉刷新木材', hudText: `木材 ${d.inventory.wood}/10：进小木屋睡一觉明天刷新更多木材！`, icon: '🛏️' };
        }
        if (d.inventory.stone < 5) {
          const need = 5 - d.inventory.stone;
          const node = findNearestSouthResource('stone');
          if (node) {
            return { scene: 'overworld', x: node.x, y: node.y, short: `去采石头 (还差${need}块)`, hudText: `修桥准备②：去采石头 ${d.inventory.stone}/5（按Ⓑ双倍采石！）`, icon: '🪨', targetEntityId: node.id };
          }
          return { scene: 'overworld', x: 31 * T + 24, y: 38.5 * T, short: '回家睡一觉刷新石头', hudText: `石头 ${d.inventory.stone}/5：进小木屋睡一觉明天刷新石头！`, icon: '🛏️' };
        }
        if (d.coins < 200) {
          return { scene: 'overworld', x: 50.5 * T, y: 38 * T, short: `去餐厅赚金币 (${d.coins}/200)`, hudText: `修桥准备③：去餐厅做菜赚金币 ${d.coins}/200！`, icon: '🪙' };
        }
        return { scene: 'overworld', x: 35.5 * T, y: 24.4 * T, short: '材料齐了！立刻修断桥！', hudText: '🎉 材料集齐啦！立刻去北边修好【断桥】！', icon: '🌉' };
      }
      if (!f.waterfallGateOpened) {
        if (curScene === 'waterfall_cave') {
          return { scene: 'waterfall_cave', x: 10.5 * T + 24, y: 7.2 * T, short: '点水晶封印拼写解码！', hudText: '水帘洞探险：点【水晶符文封印】拼出 WATERFALL！', icon: '🔮' };
        }
        return { scene: 'overworld', x: 35.5 * T, y: 15.6 * T, short: '走进彩虹瀑布水帘洞！', hudText: '过桥向北：走进【彩虹瀑布水帘洞】解开水晶封印！', icon: '🌊' };
      }
      if (!f.waterfallEggFound) {
        if (curScene === 'waterfall_cave') {
          return { scene: 'waterfall_cave', x: 10.5 * T + 24, y: 4.5 * T, short: '抱走彩虹秘境精灵蛋！', hudText: '水帘洞宝藏：走过水晶桥拿走【彩虹秘境精灵蛋】！', icon: '🥚' };
        }
        return { scene: 'overworld', x: 35.5 * T, y: 15.6 * T, short: '进水帘洞拿彩虹精灵蛋', hudText: '进入【瀑布水帘洞】抱走北边的彩虹秘境精灵蛋！', icon: '🥚' };
      }
      if (!f.mineBossDefeated) {
        if (curScene === 'starlight_mine') {
          return { scene: 'starlight_mine', x: 11.5 * T + 24, y: 6.4 * T, short: '击败矿洞 Boss 唤醒星辰龙！', hudText: '终极挑战：击败【星光迷雾守卫 BOSS】唤醒星辰幼龙！', icon: '🐉' };
        }
        return { scene: 'overworld', x: 36 * T + 24, y: 7.2 * T, short: '闯入星光矿洞地牢！', hudText: '终极冒险：闯入最北边【星光矿洞】唤醒星辰幼龙！', icon: '⛰️' };
      }
      if (!f.festivalStarted) {
        const perf = f.festivalPerformers || [];
        if (perf.length < 4) {
          return { scene: 'overworld', x: 33 * T + 24, y: 46.5 * T, short: `小镇广场招募表演者(${perf.length}/4)`, hudText: `举办艺术节：去【小镇广场】采访小伙伴 (${perf.length}/4)`, icon: '🎪' };
        }
        return { scene: 'overworld', x: 40 * T + 24, y: 46 * T, short: '点击大舞台盛大开演！', hudText: '🎉 表演者齐啦！点击【科技艺术节舞台】放烟花开演！', icon: '🎪' };
      }
      return { scene: 'overworld', x: 35.5 * T, y: 38 * T, short: '自由探索全岛收集12精灵', hudText: '🏆 主线全通关！自由收集12只精灵、装修树屋吧！', icon: '🏆', freePlay: true };
    }

    getCurrentQuestText() {
      return this.getSmartNextStep().hudText;
    }
  }

  SI.DAYS_OF_WEEK = DAYS_OF_WEEK;
  SI.DAY_WORD_IDS = DAY_WORD_IDS;
  SI.WEATHERS = WEATHERS;
  SI.SPIRITS_DB = SPIRITS_DB;
  SI.SHOP_ITEMS = SHOP_ITEMS;
  SI.RECIPES = RECIPES;
  SI.FISH_TYPES = FISH_TYPES;
  SI.LETTERS = LETTERS;
  SI.State = new GameStateManager();
})(window.StarIsland);
