/**
 * Star Island Complete Open-World Map (72 x 56 tiles, 48px/tile = 3456 x 2688 px)
 * Faithfully includes all 11 areas from the design document:
 *   Far North:    Starlight Mine (⛰️)
 *   North:        Misty Forest (🌲) -- Rainbow Waterfall (🌊) -- Adventure Camp (🏕️)
 *   Chokepoint:   Broken Bridge (🌉) across Crystal River
 *   Mid-North:    Mushroom Grove (🍄) -- Spirit Tree (🌳) -- Mystery Shop (🏪)
 *   Center:       My Farm (🌾) -- My Home (🏡) -- My Restaurant (🍳)
 *   Lower-Mid:    Town Square (🏘️) -- Fishing Pier (🎣)
 *   South:        Sunny Beach (🏖️) -- Sailboat (⛵)
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  const TILE = 48;
  const COLS = 72;
  const ROWS = 56;

  // Tile Types
  const T = {
    WATER: 0,
    SAND: 1,
    GRASS: 2,
    PATH: 3,
    FOREST_GRASS: 4,
    PLAZA: 5,
    WOOD_FLOOR: 6,
    ROCK_FLOOR: 7,
    BRIDGE: 8,
    BROKEN_BRIDGE: 9,
    CLIFF: 10,
    RIVER: 11,
    WATERFALL_POOL: 12,
    FARM_DIRT: 13
  };

  // Named Zones for Zone Banner & Mini-Map
  const ZONES = [
    { id: 'mine', en: 'Starlight Mine', zh: '星光矿洞', icon: '⛰️', x1: 24, y1: 1, x2: 48, y2: 10, lockedBeforeBridge: true },
    { id: 'misty_forest', en: 'Misty Forest', zh: '迷雾森林', icon: '🌲', x1: 5, y1: 10, x2: 27, y2: 22, lockedBeforeBridge: true },
    { id: 'waterfall', en: 'Rainbow Waterfall', zh: '彩虹瀑布', icon: '🌊', x1: 27, y1: 10, x2: 46, y2: 22, lockedBeforeBridge: true },
    { id: 'camp', en: 'Adventure Camp', zh: '探险营地', icon: '🏕️', x1: 46, y1: 10, x2: 66, y2: 22, lockedBeforeBridge: true },
    { id: 'mushroom_grove', en: 'Mushroom Grove', zh: '蘑菇林', icon: '🍄', x1: 6, y1: 24, x2: 26, y2: 34 },
    { id: 'spirit_tree', en: 'Spirit Tree', zh: '精灵大树', icon: '🌳', x1: 26, y1: 24, x2: 46, y2: 34 },
    { id: 'shop_area', en: 'Mystery Shop', zh: '神秘商店', icon: '🏪', x1: 46, y1: 24, x2: 65, y2: 34 },
    { id: 'farm', en: 'My Farm', zh: '我的农场', icon: '🌾', x1: 6, y1: 34, x2: 25, y2: 43 },
    { id: 'home', en: 'My Home', zh: '我的家园', icon: '🏡', x1: 25, y1: 34, x2: 45, y2: 43 },
    { id: 'restaurant', en: 'My Restaurant', zh: '我的餐厅', icon: '🍳', x1: 45, y1: 34, x2: 65, y2: 43 },
    { id: 'town_square', en: 'Town Square', zh: '小镇广场', icon: '🏘️', x1: 20, y1: 43, x2: 47, y2: 49 },
    { id: 'fishing_pier', en: 'Fishing Pier', zh: '钓鱼码头', icon: '🎣', x1: 47, y1: 43, x2: 66, y2: 51 },
    { id: 'beach', en: 'Sunny Beach', zh: '阳光沙滩', icon: '🏖️', x1: 12, y1: 49, x2: 54, y2: 55 }
  ];

  // Build deterministic tile grid
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(T.WATER));
  const deco = []; // Static decorative trees, flowers, mushrooms, lanterns
  const colliders = []; // World rectangles {x, y, w, h}

  function fillRect(x1, y1, x2, y2, tile) {
    for (let r = Math.max(0, y1); r <= Math.min(ROWS - 1, y2); r++) {
      for (let c = Math.max(0, x1); c <= Math.min(COLS - 1, x2); c++) {
        grid[r][c] = tile;
      }
    }
  }

  function buildTerrain() {
    // Island main landmass (organic oval-ish island silhouette)
    for (let r = 3; r <= 52; r++) {
      for (let c = 4; c <= 67; c++) {
        const dx = (c - 35.5) / 31;
        const dy = (r - 28) / 25;
        const d = dx * dx + dy * dy;
        if (d < 0.94) {
          grid[r][c] = T.GRASS;
        } else if (d < 1.05 && r >= 40) {
          grid[r][c] = T.SAND;
        }
      }
    }

    // Northern mountain & mine plateau
    fillRect(24, 2, 47, 10, T.ROCK_FLOOR);
    fillRect(22, 10, 49, 11, T.CLIFF);
    fillRect(34, 10, 37, 11, T.PATH); // Passage from waterfall cave to mine!

    // Northern Forest & Waterfall area
    fillRect(7, 11, 27, 21, T.FOREST_GRASS);
    fillRect(28, 11, 45, 21, T.GRASS);
    fillRect(46, 11, 63, 21, T.GRASS);

    // Rainbow Waterfall Pool
    fillRect(32, 12, 39, 15, T.WATERFALL_POOL);

    // Crystal River dividing South & North Island (rows 22-23)
    for (let c = 4; c <= 67; c++) {
      const wave = Math.round(Math.sin(c * 0.25) * 0.5);
      grid[22 + wave][c] = T.RIVER;
      grid[23 + wave][c] = T.RIVER;
    }

    // Broken Bridge across river at cols 34..37
    fillRect(34, 21, 37, 24, T.BROKEN_BRIDGE);

    // Mushroom Grove (darker enchanted grass)
    fillRect(8, 25, 24, 33, T.FOREST_GRASS);

    // Farm Dirt patch
    fillRect(10, 36, 22, 41, T.FARM_DIRT);

    // Town Square cobblestone plaza
    fillRect(27, 43, 44, 48, T.PLAZA);

    // Sunny Beach south
    for (let r = 49; r <= 52; r++) {
      for (let c = 14; c <= 55; c++) {
        if (grid[r][c] !== T.WATER) grid[r][c] = T.SAND;
      }
    }
    fillRect(20, 50, 50, 52, T.SAND);

    // Fishing Pier extending into Eastern Pond/Sea
    fillRect(54, 45, 65, 51, T.WATER);
    fillRect(51, 47, 61, 48, T.WOOD_FLOOR); // Wooden pier

    // Connected dirt/stone main footpaths (clear navigation!)
    // Vertical spine: Beach -> Town Square -> Home -> Spirit Tree -> Bridge -> Waterfall -> Mine
    fillRect(35, 16, 36, 50, T.PATH);
    // Horizontal lower road: Farm -> Home -> Restaurant -> Fishing Pier
    fillRect(15, 39, 55, 40, T.PATH);
    // Horizontal mid road: Mushroom Grove -> Spirit Tree -> Mystery Shop
    fillRect(16, 29, 56, 30, T.PATH);
    // Horizontal north road: Misty Forest -> Waterfall -> Adventure Camp
    fillRect(15, 18, 56, 19, T.PATH);
    // Connecting vertical roads
    fillRect(16, 29, 17, 40, T.PATH); // Mushroom Grove <-> Farm
    fillRect(54, 29, 55, 47, T.PATH); // Shop <-> Restaurant <-> Fishing Pier
    fillRect(35, 21, 36, 24, T.BROKEN_BRIDGE); // Keep bridge tile type on river

    // Decorative natural scenery (trees, wildflowers, mushrooms)
    const rng = (seed) => {
      const x = Math.sin(seed * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };

    for (let r = 4; r < ROWS - 4; r++) {
      for (let c = 5; c < COLS - 5; c++) {
        const t = grid[r][c];
        const v = rng(r * 101 + c * 37);
        // Scatter flowers on grass
        if (t === T.GRASS && v > 0.91) {
          deco.push({ type: 'flower', x: c * TILE + 24, y: r * TILE + 24, color: v > 0.96 ? '#fb7185' : v > 0.935 ? '#facc15' : '#a78bfa' });
        }
        // Scatter glowing mushrooms in Mushroom Grove
        if (t === T.FOREST_GRASS && r >= 25 && r <= 33 && v > 0.88) {
          deco.push({ type: 'mushroom', x: c * TILE + 24, y: r * TILE + 24, glow: v > 0.94 });
        }
        // Border trees (avoiding paths, buildings, and core interactive centers)
        if ((t === T.GRASS || t === T.FOREST_GRASS) && v > 0.89 && !isReservedArea(c, r)) {
          deco.push({ type: t === T.FOREST_GRASS ? 'pine' : 'tree', x: c * TILE + 24, y: r * TILE + 24, scale: 0.85 + (v - 0.89) * 3 });
        }
      }
    }
  }

  function isReservedArea(c, r) {
    // Keep plazas, buildings, roads, farm, spirit tree clearing, and beaches clear of random trees
    if (c >= 31 && c <= 40 && r >= 11 && r <= 52) return true;
    if (r >= 27 && r <= 32 && c >= 12 && c <= 60) return true;
    if (r >= 35 && r <= 49 && c >= 10 && c <= 62) return true;
    if (r >= 14 && r <= 20 && c >= 10 && c <= 60) return true;
    if (r >= 2 && r <= 10) return true;
    return false;
  }

  // Buildings on the Map
  const BUILDINGS = [
    { id: 'home', type: 'home', tileX: 29, tileY: 35, w: 4, h: 3, doorX: 31, doorY: 38, labelEn: 'My Home', labelZh: '我的小木屋' },
    { id: 'restaurant', type: 'restaurant', tileX: 48, tileY: 35, w: 5, h: 3, doorX: 50, doorY: 38, labelEn: 'Restaurant', labelZh: '星星餐厅' },
    { id: 'shop', type: 'shop', tileX: 52, tileY: 25, w: 4, h: 3, doorX: 54, doorY: 28, labelEn: 'Mystery Shop', labelZh: '神秘商店' },
    { id: 'camp_tent', type: 'tent', tileX: 54, tileY: 14, w: 3, h: 2, doorX: 55, doorY: 16, labelEn: 'Camp', labelZh: '探险营地' },
    { id: 'festival_stage', type: 'stage', tileX: 38, tileY: 43, w: 5, h: 3, doorX: 40, doorY: 46, labelEn: 'Festival Stage', labelZh: '科技艺术节舞台' },
    { id: 'mine_arch', type: 'mine', tileX: 34, tileY: 4, w: 4, h: 3, doorX: 36, doorY: 7, labelEn: 'Starlight Mine', labelZh: '星光矿洞' }
  ];

  // Interactive World Entities (NPCs, Eggs, Chests, Signposts, Resources, Secrets, Monsters)
  function getWorldEntities() {
    return [
      // Guide Cat near Beach / Spirit Tree
      { id: 'guide_cat', kind: 'npc', x: 35 * TILE + 24, y: 45 * TILE + 24, emoji: '🐱', nameZh: '向导小猫米娅', nameEn: 'Mia the Cat', role: 'guide' },

      // Boat on Beach
      { id: 'beach_boat', kind: 'prop', x: 35 * TILE + 24, y: 52 * TILE + 12, emoji: '⛵', nameZh: '漂流小船', nameEn: 'Boat' },

      // Spirit Tree & 3 Glowing Starter Eggs
      { id: 'spirit_tree_shrine', kind: 'shrine', x: 35.5 * TILE, y: 27 * TILE, emoji: '🌳', nameZh: '精灵大树', nameEn: 'Spirit Tree' },
      { id: 'egg_cat', kind: 'egg', spiritId: 'star_cat', x: 33 * TILE + 24, y: 28.5 * TILE, color: '#fde047', nameZh: '星光精灵蛋' },
      { id: 'egg_bear', kind: 'egg', spiritId: 'rock_bear', x: 35.5 * TILE, y: 29 * TILE, color: '#fb923c', nameZh: '岩石精灵蛋' },
      { id: 'egg_rabbit', kind: 'egg', spiritId: 'wind_rabbit', x: 38 * TILE + 24, y: 28.5 * TILE, color: '#f472b6', nameZh: '疾风精灵蛋' },

      // First Outdoor Kitchen beside Restaurant (for feeding hungry spirit min 3-6!)
      { id: 'first_kitchen', kind: 'kitchen', x: 46 * TILE + 24, y: 38 * TILE + 24, emoji: '🍳', nameZh: '露天小厨房', nameEn: 'Kitchen' },

      // Hidden Chest in Mushroom Grove (blocked by branches until cleared)
      { id: 'first_chest', kind: 'chest', x: 13 * TILE + 24, y: 27 * TILE + 24, nameZh: '隐藏宝箱', nameEn: 'Treasure Chest', guarded: true },

      // Extra Treasure Chests around island
      { id: 'beach_chest', kind: 'chest', x: 47 * TILE + 24, y: 51 * TILE + 24, nameZh: '沙滩宝箱', nameEn: 'Beach Chest', rewardCoins: 45 },
      { id: 'forest_chest', kind: 'chest', x: 10 * TILE + 24, y: 13 * TILE + 24, nameZh: '森林宝箱', nameEn: 'Forest Chest', rewardCoins: 80 },
      { id: 'camp_chest', kind: 'chest', x: 60 * TILE + 24, y: 15 * TILE + 24, nameZh: '营地补给箱', nameEn: 'Camp Chest', rewardCoins: 70 },

      // Message in a bottle on Beach
      { id: 'bottle_1', kind: 'bottle', x: 22 * TILE + 24, y: 51 * TILE + 24, emoji: '🍾', nameZh: '漂流瓶', nameEn: 'Message Bottle' },

      // Broken Bridge Interaction Trigger
      { id: 'bridge_trigger', kind: 'bridge', x: 35.5 * TILE, y: 24.4 * TILE, emoji: '🌉', nameZh: '断桥', nameEn: 'Broken Bridge' },

      // Farm Plots (6 interactive plots) + Botany Observation Pot
      { id: 'farm_plot_0', kind: 'farm', plotIdx: 0, x: 12 * TILE + 24, y: 37 * TILE + 24 },
      { id: 'farm_plot_1', kind: 'farm', plotIdx: 1, x: 15 * TILE + 24, y: 37 * TILE + 24 },
      { id: 'farm_plot_2', kind: 'farm', plotIdx: 2, x: 18 * TILE + 24, y: 37 * TILE + 24 },
      { id: 'farm_plot_3', kind: 'farm', plotIdx: 3, x: 12 * TILE + 24, y: 40 * TILE + 24 },
      { id: 'farm_plot_4', kind: 'farm', plotIdx: 4, x: 15 * TILE + 24, y: 40 * TILE + 24 },
      { id: 'farm_plot_5', kind: 'farm', plotIdx: 5, x: 18 * TILE + 24, y: 40 * TILE + 24 },
      { id: 'botany_pot', kind: 'botany', x: 21 * TILE + 24, y: 38 * TILE + 24, emoji: '🔍', nameZh: '透明植物观察盆', nameEn: 'Plant Lab' },

      // Fishing Spot on Pier
      { id: 'fishing_spot', kind: 'fishing', x: 61 * TILE + 24, y: 47.5 * TILE, emoji: '🎣', nameZh: '钓鱼码头', nameEn: 'Fishing Pier' },

      // Rainy Day Secret: Blue Frog near Pier/Lake
      { id: 'secret_blue_frog', kind: 'secret_spirit', spiritId: 'bubble_frog', reqWeather: 'rainy', x: 52 * TILE + 24, y: 45 * TILE + 24, emoji: '🐸', nameZh: '雨天蓝色青蛙' },

      // Night Secret: Wise Owl in Misty Forest
      { id: 'secret_wise_owl', kind: 'secret_spirit', spiritId: 'wise_owl', reqNight: true, x: 18 * TILE + 24, y: 15 * TILE + 24, emoji: '🦉', nameZh: '夜林智慧鸮' },

      // Town Square NPCs (Unit 1 Festival + Unit 2 Emotions + Unit 3 School & Calendar + Unit 4 Health + Unit 5 Botanist + Unit 6 Weather)
      { id: 'npc_mayor', kind: 'npc', x: 31 * TILE + 24, y: 45 * TILE + 24, emoji: '🦊', nameZh: '镇长狐叔', nameEn: 'Mayor Fox', role: 'mayor' },
      { id: 'npc_robot_kid', kind: 'npc', x: 28 * TILE + 24, y: 47 * TILE + 24, emoji: '🤖', nameZh: '小发明家麦克斯', nameEn: 'Max', role: 'festival_robot' },
      { id: 'npc_piano_bunny', kind: 'npc', x: 33 * TILE + 24, y: 47.5 * TILE, emoji: '🐰', nameZh: '音乐家白兔', nameEn: 'Lily', role: 'festival_piano' },
      { id: 'npc_chess_bear', kind: 'npc', x: 42 * TILE + 24, y: 47.5 * TILE, emoji: '🐻', nameZh: '棋手棕熊', nameEn: 'Ben', role: 'festival_chess' },
      { id: 'npc_jump_tim', kind: 'npc', x: 37 * TILE + 24, y: 47.5 * TILE, emoji: '⚽', nameZh: '运动小将提姆', nameEn: 'Tim (U1)', role: 'festival_jump' },
      { id: 'npc_sad_mike', kind: 'npc', x: 25 * TILE + 24, y: 45.5 * TILE, emoji: '😟', nameZh: '难过的迈克 (U2)', nameEn: 'Mike (U2)', role: 'unit2_mike' },
      { id: 'npc_teacher_lin', kind: 'npc', x: 26 * TILE + 24, y: 43.5 * TILE, emoji: '👩‍🏫', nameZh: '林老师课堂 (U3)', nameEn: 'Ms. Lin (U3)', role: 'unit3_school' },
      { id: 'health_board', kind: 'health_board', x: 34 * TILE + 24, y: 37 * TILE + 24, emoji: '💪', nameZh: '健康习惯打卡墙 (U4)', nameEn: 'Healthy Habits' },
      { id: 'weather_station', kind: 'weather_station', x: 48 * TILE + 24, y: 17 * TILE + 24, emoji: '🌦️', nameZh: '自然公园气象站 (U6)', nameEn: 'Weather Station' },
      { id: 'weather_station_south', kind: 'weather_station', x: 45 * TILE + 24, y: 44 * TILE + 24, emoji: '🌦️', nameZh: '气象小站 (U6)', nameEn: 'Weather Station' },
      { id: 'npc_botanist', kind: 'npc', x: 23 * TILE + 24, y: 36 * TILE + 24, emoji: '👩‍🔬', nameZh: '植物学家青青 (U5)', nameEn: 'Dr. Leaf', role: 'botanist' },
      { id: 'town_calendar', kind: 'calendar', x: 29 * TILE + 24, y: 43.5 * TILE, emoji: '📅', nameZh: '小镇星期公告牌 (U3)', nameEn: 'Town Calendar' },

      // English-Only Signposts (Level 3 Reading!)
      { id: 'sign_crossroad', kind: 'signpost', x: 33 * TILE + 24, y: 20 * TILE + 24, lines: ['← Forest', '↑ Waterfall', '→ Camp'], words: ['forest', 'waterfall'] },
      { id: 'sign_south', kind: 'signpost', x: 33 * TILE + 24, y: 42 * TILE + 24, lines: ['← Farm', '↑ Home & Tree', '→ Restaurant'], words: ['house', 'tree'] },

      // Adventure Camp Explorer NPC (gives combat & weather clues!)
      { id: 'npc_explorer', kind: 'npc', x: 52 * TILE + 24, y: 17 * TILE + 24, emoji: '🧭', nameZh: '探险家阿星', nameEn: 'Explorer Leo', role: 'explorer' },

      // Rainbow Waterfall Secret Cave Entrance (Walk inside Rainbow Crystal Grotto!)
      { id: 'waterfall_gate', kind: 'stone_gate', x: 35.5 * TILE, y: 15.6 * TILE, wordId: 'waterfall', nameZh: '瀑布水帘洞入口', nameEn: 'Waterfall Cave' },

      // Misty Forest Wild Monsters (Light Spirit Combat!)
      { id: 'monster_forest_1', kind: 'monster', monsterId: 'mist_slime', x: 15 * TILE + 24, y: 16 * TILE + 24, nameZh: '迷雾怪 Lv.3', nameEn: 'Mist Monster', hp: 70, atk: 12, weaknessWord: 'forest' },
      { id: 'monster_forest_2', kind: 'monster', monsterId: 'shadow_bat', x: 21 * TILE + 24, y: 13 * TILE + 24, nameZh: '暗影蝠 Lv.4', nameEn: 'Shadow Bat', hp: 85, atk: 14, weaknessWord: 'windy' },

      // Collectible Resource Nodes (Wood, Stone, Shells — ample on South Island for Day 1 Bridge Repair!)
      { id: 'wood_1', kind: 'resource', resType: 'wood', x: 18 * TILE, y: 26 * TILE, emoji: '🪵', nameZh: '枯木堆' },
      { id: 'wood_2', kind: 'resource', resType: 'wood', x: 21 * TILE, y: 31 * TILE, emoji: '🪵', nameZh: '松木堆' },
      { id: 'wood_3', kind: 'resource', resType: 'wood', x: 14 * TILE, y: 32 * TILE, emoji: '🪵', nameZh: '森林木材' },
      { id: 'wood_4', kind: 'resource', resType: 'wood', x: 26 * TILE, y: 31 * TILE, emoji: '🪵', nameZh: '落木' },
      { id: 'wood_5', kind: 'resource', resType: 'wood', x: 43 * TILE, y: 27 * TILE, emoji: '🪵', nameZh: '树枝堆' },
      { id: 'wood_6', kind: 'resource', resType: 'wood', x: 49 * TILE, y: 31 * TILE, emoji: '🪵', nameZh: '木料' },
      { id: 'wood_7', kind: 'resource', resType: 'wood', x: 28 * TILE, y: 41 * TILE, emoji: '🪵', nameZh: '路边木堆' },
      { id: 'wood_8', kind: 'resource', resType: 'wood', x: 43 * TILE, y: 41 * TILE, emoji: '🪵', nameZh: '工坊木料' },
      { id: 'stone_1', kind: 'resource', resType: 'stone', x: 11 * TILE, y: 29 * TILE, emoji: '🪨', nameZh: '花岗岩' },
      { id: 'stone_2', kind: 'resource', resType: 'stone', x: 23 * TILE, y: 26 * TILE, emoji: '🪨', nameZh: '巨石块' },
      { id: 'stone_3', kind: 'resource', resType: 'stone', x: 45 * TILE, y: 31 * TILE, emoji: '🪨', nameZh: '青石块' },
      { id: 'stone_south_4', kind: 'resource', resType: 'stone', x: 31 * TILE, y: 33 * TILE, emoji: '🪨', nameZh: '草地圆石' },
      { id: 'stone_south_5', kind: 'resource', resType: 'stone', x: 40 * TILE, y: 33 * TILE, emoji: '🪨', nameZh: '溪畔石块' },
      { id: 'stone_south_6', kind: 'resource', resType: 'stone', x: 24 * TILE, y: 42 * TILE, emoji: '🪨', nameZh: '农田大石' },
      { id: 'stone_4', kind: 'resource', resType: 'stone', x: 29 * TILE, y: 16 * TILE, emoji: '🪨', nameZh: '瀑布石' },
      { id: 'stone_5', kind: 'resource', resType: 'stone', x: 30 * TILE, y: 6 * TILE, emoji: '💎', nameZh: '星光矿石' },
      { id: 'shell_1', kind: 'resource', resType: 'shell', x: 26 * TILE, y: 51 * TILE, emoji: '🐚', nameZh: '彩色贝壳' },
      { id: 'shell_2', kind: 'resource', resType: 'shell', x: 40 * TILE, y: 51 * TILE, emoji: '🐚', nameZh: '星光贝壳' },
      { id: 'shell_3', kind: 'resource', resType: 'shell', x: 44 * TILE, y: 50 * TILE, emoji: '🐚', nameZh: '珍珠贝壳' }
    ];
  }

  function isWalkable(worldX, worldY, stateData) {
    const col = Math.floor(worldX / TILE);
    const row = Math.floor(worldY / TILE);
    if (col < 1 || col >= COLS - 1 || row < 1 || row >= ROWS - 1) return false;
    const t = grid[row][col];

    if (t === T.WATER || t === T.RIVER || t === T.CLIFF || t === T.WATERFALL_POOL) return false;
    if (t === T.BROKEN_BRIDGE && !(stateData && stateData.flags.bridgeFixed)) return false;

    // Gate north of waterfall until Stone Gate is opened
    if (row <= 15 && col >= 33 && col <= 38 && !(stateData && stateData.flags.waterfallGateOpened)) {
      if (row <= 14) return false;
    }

    // Building footprints (leave doors accessible)
    for (const b of BUILDINGS) {
      const bx1 = b.tileX * TILE + 6;
      const by1 = b.tileY * TILE + 8;
      const bx2 = (b.tileX + b.w) * TILE - 6;
      const by2 = (b.tileY + b.h) * TILE - 10;
      if (worldX >= bx1 && worldX <= bx2 && worldY >= by1 && worldY <= by2) {
        return false;
      }
    }

    return true;
  }

  function isTileWalkable(col, row, stateData) {
    return isWalkable(col * TILE + TILE / 2, row * TILE + TILE / 2, stateData);
  }

  /**
   * Fast A* Grid Pathfinding (runs in <0.5ms on 72x56 map)
   * Automatically snaps unwalkable goal (like clicking an NPC/building wall/water) to nearest walkable tile!
   */
  function findPath(startX, startY, goalX, goalY, stateData) {
    const sc = Math.max(1, Math.min(COLS - 2, Math.floor(startX / TILE)));
    const sr = Math.max(1, Math.min(ROWS - 2, Math.floor(startY / TILE)));
    let gc = Math.max(1, Math.min(COLS - 2, Math.floor(goalX / TILE)));
    let gr = Math.max(1, Math.min(ROWS - 2, Math.floor(goalY / TILE)));

    // If goal tile isn't walkable, spiral-search for closest walkable tile
    if (!isTileWalkable(gc, gr, stateData)) {
      let found = null;
      let bestDist = Infinity;
      for (let rad = 1; rad <= 5 && !found; rad++) {
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            const nc = gc + dc;
            const nr = gr + dr;
            if (isTileWalkable(nc, nr, stateData)) {
              const d = Math.hypot(nc - sc, nr - sr) + Math.hypot(dc, dr) * 0.5;
              if (d < bestDist) {
                bestDist = d;
                found = [nc, nr];
              }
            }
          }
        }
      }
      if (!found) return [];
      gc = found[0];
      gr = found[1];
    }

    if (sc === gc && sr === gr) {
      return [{ x: goalX, y: goalY }];
    }

    const total = COLS * ROWS;
    const gScore = new Float32Array(total);
    const fScore = new Float32Array(total);
    const cameFrom = new Int32Array(total);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    gScore.fill(1e9);
    fScore.fill(1e9);
    cameFrom.fill(-1);

    const startIdx = sr * COLS + sc;
    const goalIdx = gr * COLS + gc;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.abs(gc - sc) + Math.abs(gr - sr);

    const open = [startIdx];
    inOpen[startIdx] = 1;
    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
    ];

    let steps = 0;
    const MAX_STEPS = 1400;

    while (open.length && steps++ < MAX_STEPS) {
      // Pop lowest fScore
      let bestI = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < bestF) {
          bestF = fScore[open[i]];
          bestI = i;
        }
      }
      const curr = open[bestI];
      open[bestI] = open[open.length - 1];
      open.pop();
      inOpen[curr] = 0;

      if (curr === goalIdx) {
        const path = [];
        let p = curr;
        while (p !== -1 && p !== startIdx) {
          const pr = Math.floor(p / COLS);
          const pc = p % COLS;
          path.push({ x: pc * TILE + TILE / 2, y: pr * TILE + TILE / 2 });
          p = cameFrom[p];
        }
        path.reverse();
        return path;
      }

      closed[curr] = 1;
      const cr = Math.floor(curr / COLS);
      const cc = curr % COLS;

      for (let i = 0; i < dirs.length; i++) {
        const dc = dirs[i][0];
        const dr = dirs[i][1];
        const cost = dirs[i][2];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 1 || nc >= COLS - 1 || nr < 1 || nr >= ROWS - 1) continue;
        const nIdx = nr * COLS + nc;
        if (closed[nIdx]) continue;
        if (!isTileWalkable(nc, nr, stateData)) continue;
        // Prevent diagonal corner cutting through solid walls
        if (dc !== 0 && dr !== 0) {
          if (!isTileWalkable(cc + dc, cr, stateData) || !isTileWalkable(cc, cr + dr, stateData)) continue;
        }

        const tentativeG = gScore[curr] + cost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = curr;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(gc - nc, gr - nr);
          if (!inOpen[nIdx]) {
            open.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }
    return [];
  }

  function getZoneAt(worldX, worldY) {
    const col = Math.floor(worldX / TILE);
    const row = Math.floor(worldY / TILE);
    for (const z of ZONES) {
      if (col >= z.x1 && col <= z.x2 && row >= z.y1 && row <= z.y2) {
        return z;
      }
    }
    return ZONES[ZONES.length - 1];
  }

  buildTerrain();

  SI.Map = {
    TILE,
    COLS,
    ROWS,
    WIDTH: COLS * TILE,
    HEIGHT: ROWS * TILE,
    T,
    ZONES,
    grid,
    deco,
    BUILDINGS,
    entities: getWorldEntities(),
    isWalkable,
    findPath,
    getZoneAt
  };
})(window.StarIsland);
