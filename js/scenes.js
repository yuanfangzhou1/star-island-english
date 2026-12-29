/**
 * Walkable Interior & Dungeon Scene Maps (4 Full Independent Explorable Maps!)
 *  1. home_interior       (20 x 15) — Cozy Wooden Cabin with crackling fireplace, bed, live placed furniture & Healthy Wall
 *  2. restaurant_interior (22 x 16) — Walkthrough Bistro: physically walk & sweep dust/cobwebs -> fairy lights & live dining guests!
 *  3. waterfall_cave      (24 x 18) — Glowing Rainbow Crystal Grotto behind the Waterfall with rainbow light shafts, crystal gate & Rainbow Egg!
 *  4. starlight_mine      (26 x 22) — Epic Amethyst Crystal Mine Dungeon with minecart tracks, glowing ore, shadow guard & Star Dragon Boss Sanctuary!
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  const TILE = 48;

  // Interior / Dungeon Tile Types
  const IT = {
    VOID: 0,
    WALL_TOP: 1,
    WALL_FRONT: 2,
    WOOD_FLOOR: 3,
    CHECKER_FLOOR: 4,
    CAVE_FLOOR: 5,
    CAVE_WATER: 6,
    CAVE_BRIDGE: 7,
    MINE_FLOOR: 8,
    MINE_TRACK: 9,
    EXIT_MAT: 10,
    SANCTUARY_FLOOR: 11
  };

  function makeGrid(cols, rows, fill = IT.VOID) {
    return Array.from({ length: rows }, () => Array(cols).fill(fill));
  }

  function fillBox(g, x1, y1, x2, y2, val) {
    for (let r = y1; r <= y2; r++) {
      for (let c = x1; c <= x2; c++) {
        if (g[r] && g[r][c] !== undefined) g[r][c] = val;
      }
    }
  }

  // =========================================================================
  // SCENE 1: MY HOME INTERIOR (Cozy Fireplace Cabin)
  // =========================================================================
  function buildHomeScene() {
    const cols = 18, rows = 13;
    const grid = makeGrid(cols, rows, IT.WALL_TOP);
    fillBox(grid, 2, 2, 15, 3, IT.WALL_FRONT);
    fillBox(grid, 2, 4, 15, 10, IT.WOOD_FLOOR);
    // Exit doorway mat at bottom center
    grid[10][8] = IT.EXIT_MAT;
    grid[10][9] = IT.EXIT_MAT;

    return {
      id: 'home_interior',
      nameEn: 'My Cozy Cabin',
      nameZh: '🏡 我的小木屋 · 室内',
      cols, rows,
      width: cols * TILE,
      height: rows * TILE,
      grid,
      ambient: 'warm_cabin',
      spawnX: 8.5 * TILE + 24,
      spawnY: 9.2 * TILE,
      exitTo: { scene: 'overworld', x: 31 * TILE + 24, y: 39.2 * TILE },
      entities: [
        { id: 'home_exit', kind: 'scene_exit', x: 8.5 * TILE + 24, y: 10.5 * TILE, nameZh: '走出小木屋', emoji: '🚪' },
        { id: 'home_bed', kind: 'home_bed', x: 4 * TILE + 24, y: 5.5 * TILE, nameZh: '软软大床 (睡到明天/切天气)', emoji: '🛏️' },
        { id: 'home_fireplace', kind: 'fireplace', x: 8.5 * TILE + 24, y: 4.3 * TILE, nameZh: '温暖壁炉', emoji: '🔥' },
        { id: 'home_decor', kind: 'home_decor_bench', x: 13.5 * TILE + 24, y: 5.5 * TILE, nameZh: '装扮工作台 (换配色/摆家具)', emoji: '🎨' },
        { id: 'home_health', kind: 'health_board', x: 13.5 * TILE + 24, y: 8.5 * TILE, nameZh: '健康习惯打卡墙 (U4)', emoji: '💪' },
        { id: 'home_bookshelf', kind: 'home_wordbook', x: 4 * TILE + 24, y: 8.5 * TILE, nameZh: '英语魔法书架 (全册85条)', emoji: '📖' }
      ]
    };
  }

  // =========================================================================
  // SCENE 2: MY RESTAURANT INTERIOR (Walk & Sweep -> Fairy-Lit Bistro!)
  // =========================================================================
  function buildRestaurantScene() {
    const cols = 20, rows = 14;
    const grid = makeGrid(cols, rows, IT.WALL_TOP);
    fillBox(grid, 2, 2, 17, 3, IT.WALL_FRONT);
    fillBox(grid, 2, 4, 17, 11, IT.CHECKER_FLOOR);
    grid[11][9] = IT.EXIT_MAT;
    grid[11][10] = IT.EXIT_MAT;

    return {
      id: 'restaurant_interior',
      nameEn: 'Star Island Bistro',
      nameZh: '🍳 我的星星餐厅 · 室内',
      cols, rows,
      width: cols * TILE,
      height: rows * TILE,
      grid,
      ambient: 'bistro',
      spawnX: 9.5 * TILE + 24,
      spawnY: 10.2 * TILE,
      exitTo: { scene: 'overworld', x: 50 * TILE + 24, y: 39.2 * TILE },
      entities: [
        { id: 'rest_exit', kind: 'scene_exit', x: 9.5 * TILE + 24, y: 11.5 * TILE, nameZh: '走出餐厅', emoji: '🚪' },
        // Physical dust piles / cobwebs to walk up to and blast clean when restaurant is not yet cleaned!
        { id: 'dust_1', kind: 'rest_dust', x: 5 * TILE + 24, y: 6 * TILE, nameZh: '灰尘堆 (点击清扫!)', emoji: '🕸️' },
        { id: 'dust_2', kind: 'rest_dust', x: 9.5 * TILE + 24, y: 6.5 * TILE, nameZh: '脏餐桌 (点击擦亮!)', emoji: '🧹' },
        { id: 'dust_3', kind: 'rest_dust', x: 14.5 * TILE + 24, y: 6 * TILE, nameZh: '蜘蛛网 (点击清除!)', emoji: '🕸️' },
        { id: 'dust_4', kind: 'rest_dust', x: 6.5 * TILE + 24, y: 9.2 * TILE, nameZh: '倒下的椅子 (摆整齐!)', emoji: '🪑' },
        { id: 'dust_5', kind: 'rest_dust', x: 13 * TILE + 24, y: 9.2 * TILE, nameZh: '旧炉灶 (修好炉灶!)', emoji: '🔥' },
        // Active bistro interactive stations (visible once cleaned!)
        { id: 'rest_stove', kind: 'rest_cook_counter', x: 9.5 * TILE + 24, y: 4.8 * TILE, nameZh: '大厨烹饪台 (开始营业做菜!)', emoji: '🍳' },
        { id: 'rest_fridge', kind: 'rest_fridge', x: 15.5 * TILE + 24, y: 4.8 * TILE, nameZh: '冰激淋冷柜 (听食物发音)', emoji: '🍦' },
        { id: 'rest_guest_bear', kind: 'rest_guest', x: 5.5 * TILE + 24, y: 7.5 * TILE, nameZh: '胖胖小熊客人 (点餐!)', emoji: '🐻' },
        { id: 'rest_guest_panda', kind: 'rest_guest', x: 14 * TILE + 24, y: 7.5 * TILE, nameZh: '美食熊猫客人 (点餐!)', emoji: '🐼' }
      ]
    };
  }

  // =========================================================================
  // SCENE 3: RAINBOW WATERFALL SECRET CAVE (Glowing Crystal Grotto!)
  // =========================================================================
  function buildWaterfallCaveScene() {
    const cols = 22, rows = 16;
    const grid = makeGrid(cols, rows, IT.WALL_TOP);
    fillBox(grid, 2, 2, 19, 3, IT.WALL_FRONT);
    fillBox(grid, 2, 4, 19, 13, IT.CAVE_WATER);
    // Island stepping platforms & bridges inside the crystal lake!
    fillBox(grid, 8, 10, 13, 13, IT.CAVE_FLOOR); // Entrance shore
    fillBox(grid, 10, 8, 11, 10, IT.CAVE_BRIDGE); // South bridge
    fillBox(grid, 4, 6, 17, 8, IT.CAVE_FLOOR); // Mid crystal terrace
    fillBox(grid, 10, 4, 11, 6, IT.CAVE_BRIDGE); // North glowing bridge to Rainbow Egg altar!
    fillBox(grid, 8, 4, 13, 5, IT.SANCTUARY_FLOOR); // Rainbow Egg sanctuary
    grid[13][10] = IT.EXIT_MAT;
    grid[13][11] = IT.EXIT_MAT;

    return {
      id: 'waterfall_cave',
      nameEn: 'Rainbow Crystal Grotto',
      nameZh: '🌊 瀑布后的秘密水帘洞',
      cols, rows,
      width: cols * TILE,
      height: rows * TILE,
      grid,
      ambient: 'waterfall_cave',
      spawnX: 10.5 * TILE + 24,
      spawnY: 12.1 * TILE,
      exitTo: { scene: 'overworld', x: 35.5 * TILE, y: 17 * TILE },
      entities: [
        { id: 'wc_exit', kind: 'scene_exit', x: 10.5 * TILE + 24, y: 13.4 * TILE, nameZh: '穿出水帘回到彩虹瀑布', emoji: '🌊' },
        { id: 'wc_rune_gate', kind: 'cave_rune_gate', x: 10.5 * TILE + 24, y: 7.2 * TILE, nameZh: '水晶符文封印 (拼写解锁!)', emoji: '🔮' },
        { id: 'wc_chest_left', kind: 'cave_chest', x: 5 * TILE + 24, y: 7 * TILE, nameZh: '水帘秘宝箱 (+80金币)', rewardCoins: 80, emoji: '🎁' },
        { id: 'wc_chest_right', kind: 'cave_chest', x: 16 * TILE + 24, y: 7 * TILE, nameZh: '蓝晶补给箱 (牛奶+甜点)', rewardSupply: true, emoji: '💎' },
        { id: 'wc_rainbow_egg', kind: 'cave_rainbow_egg', x: 10.5 * TILE + 24, y: 4.5 * TILE, nameZh: '彩虹秘境精灵蛋！', emoji: '🥚' },
        { id: 'wc_to_mine', kind: 'portal_mine', x: 16.5 * TILE + 24, y: 6.2 * TILE, nameZh: '通往星光矿洞的密道 ⛰️', emoji: '🌀' }
      ]
    };
  }

  // =========================================================================
  // SCENE 4: STARLIGHT MINE DUNGEON (Amethyst Caverns & Star Dragon Boss!)
  // =========================================================================
  function buildStarlightMineScene() {
    const cols = 24, rows = 20;
    const grid = makeGrid(cols, rows, IT.WALL_TOP);
    fillBox(grid, 2, 2, 21, 3, IT.WALL_FRONT);
    // Winding epic crystal cavern layout
    fillBox(grid, 9, 14, 14, 17, IT.MINE_FLOOR); // Entry cavern
    fillBox(grid, 4, 11, 19, 14, IT.MINE_FLOOR); // Wide crystal mining hall
    fillBox(grid, 10, 8, 13, 11, IT.MINE_FLOOR); // Central bridge corridor
    fillBox(grid, 6, 4, 17, 8, IT.SANCTUARY_FLOOR); // Grand Star Dragon Boss Arena!
    // Minecart rails running through the center
    for (let r = 9; r <= 16; r++) grid[r][11] = IT.MINE_TRACK;
    grid[17][11] = IT.EXIT_MAT;
    grid[17][12] = IT.EXIT_MAT;

    return {
      id: 'starlight_mine',
      nameEn: 'Starlight Crystal Mine',
      nameZh: '⛰️ 星光矿洞地牢 · 终极秘境',
      cols, rows,
      width: cols * TILE,
      height: rows * TILE,
      grid,
      ambient: 'starlight_mine',
      spawnX: 11.5 * TILE + 24,
      spawnY: 16.1 * TILE,
      exitTo: { scene: 'overworld', x: 35.5 * TILE, y: 8.8 * TILE },
      entities: [
        { id: 'mine_exit', kind: 'scene_exit', x: 11.5 * TILE + 24, y: 17.4 * TILE, nameZh: '离开星光矿洞', emoji: '🚪' },
        { id: 'mine_ore_1', kind: 'mine_crystal', x: 5.5 * TILE + 24, y: 12.5 * TILE, nameZh: '紫晶矿脉 (砸开赚金币!)', emoji: '💎' },
        { id: 'mine_ore_2', kind: 'mine_crystal', x: 17.5 * TILE + 24, y: 12.5 * TILE, nameZh: '星光矿石 (砸开赚金币!)', emoji: '💎' },
        { id: 'mine_chest', kind: 'cave_chest', x: 18 * TILE + 24, y: 11.2 * TILE, nameZh: '矿工秘宝箱 (+100金币)', rewardCoins: 100, emoji: '🎁' },
        { id: 'mine_guard', kind: 'monster', monsterId: 'shadow_bat', x: 11.5 * TILE + 24, y: 10 * TILE, nameZh: '矿洞暗影蝠 Lv.4', nameEn: 'Shadow Bat', hp: 80, atk: 13, weaknessWord: 'mountain' },
        { id: 'mine_boss', kind: 'monster', monsterId: 'mist_guardian', x: 11.5 * TILE + 24, y: 6.4 * TILE, nameZh: '星光迷雾守卫 BOSS Lv.6', nameEn: 'Mist Guardian', hp: 130, atk: 17, weaknessWord: 'mountain', isBoss: true },
        { id: 'mine_dragon_altar', kind: 'dragon_altar', x: 11.5 * TILE + 24, y: 4.5 * TILE, nameZh: '🐉 星辰幼龙封印祭坛', emoji: '🐉' }
      ]
    };
  }

  const SCENES = {
    home_interior: buildHomeScene(),
    restaurant_interior: buildRestaurantScene(),
    waterfall_cave: buildWaterfallCaveScene(),
    starlight_mine: buildStarlightMineScene()
  };

  function isSceneWalkable(sceneId, worldX, worldY, stateData) {
    if (sceneId === 'overworld') return SI.Map.isWalkable(worldX, worldY, stateData);
    const sc = SCENES[sceneId];
    if (!sc) return false;
    const col = Math.floor(worldX / TILE);
    const row = Math.floor(worldY / TILE);
    if (col < 0 || col >= sc.cols || row < 0 || row >= sc.rows) return false;
    const t = sc.grid[row][col];
    if (t === IT.VOID || t === IT.WALL_TOP || t === IT.WALL_FRONT || t === IT.CAVE_WATER) return false;

    // Crystal rune barrier inside Waterfall Cave blocks row <= 6 until solved!
    if (sceneId === 'waterfall_cave' && row <= 6 && !(stateData && stateData.flags.waterfallGateOpened)) {
      return false;
    }
    return true;
  }

  /** Generic fast A* pathfinding for BOTH Overworld AND all 4 Interior/Dungeon Scenes! */
  function findPathInScene(sceneId, startX, startY, goalX, goalY, stateData) {
    if (sceneId === 'overworld') return SI.Map.findPath(startX, startY, goalX, goalY, stateData);
    const sc = SCENES[sceneId];
    if (!sc) return [];
    const cols = sc.cols, rows = sc.rows;
    const isOk = (c, r) => isSceneWalkable(sceneId, c * TILE + TILE / 2, r * TILE + TILE / 2, stateData);

    const sx = Math.max(0, Math.min(cols - 1, Math.floor(startX / TILE)));
    const sy = Math.max(0, Math.min(rows - 1, Math.floor(startY / TILE)));
    let gx = Math.max(0, Math.min(cols - 1, Math.floor(goalX / TILE)));
    let gy = Math.max(0, Math.min(rows - 1, Math.floor(goalY / TILE)));

    if (!isOk(gx, gy)) {
      let found = null, best = Infinity;
      for (let rad = 1; rad <= 4 && !found; rad++) {
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            const nc = gx + dc, nr = gy + dr;
            if (isOk(nc, nr)) {
              const d = Math.hypot(nc - sx, nr - sy);
              if (d < best) { best = d; found = [nc, nr]; }
            }
          }
        }
      }
      if (!found) return [];
      gx = found[0]; gy = found[1];
    }
    if (sx === gx && sy === gy) return [{ x: goalX, y: goalY }];

    const total = cols * rows;
    const gScore = new Float32Array(total).fill(1e9);
    const fScore = new Float32Array(total).fill(1e9);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    const sIdx = sy * cols + sx, gIdx = gy * cols + gx;
    gScore[sIdx] = 0;
    fScore[sIdx] = Math.abs(gx - sx) + Math.abs(gy - sy);
    const open = [sIdx];
    inOpen[sIdx] = 1;
    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];

    let steps = 0;
    while (open.length && steps++ < 600) {
      let bi = 0, bf = fScore[open[0]];
      for (let i = 1; i < open.length; i++) if (fScore[open[i]] < bf) { bf = fScore[open[i]]; bi = i; }
      const curr = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      inOpen[curr] = 0;
      if (curr === gIdx) {
        const path = [];
        let p = curr;
        while (p !== -1 && p !== sIdx) {
          path.push({ x: (p % cols) * TILE + TILE / 2, y: Math.floor(p / cols) * TILE + TILE / 2 });
          p = cameFrom[p];
        }
        path.reverse();
        return path;
      }
      closed[curr] = 1;
      const cr = Math.floor(curr / cols), cc = curr % cols;
      for (let i = 0; i < dirs.length; i++) {
        const nc = cc + dirs[i][0], nr = cr + dirs[i][1];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (closed[nIdx] || !isOk(nc, nr)) continue;
        if (dirs[i][0] !== 0 && dirs[i][1] !== 0 && (!isOk(cc + dirs[i][0], cr) || !isOk(cc, cr + dirs[i][1]))) continue;
        const tg = gScore[curr] + dirs[i][2];
        if (tg < gScore[nIdx]) {
          cameFrom[nIdx] = curr; gScore[nIdx] = tg; fScore[nIdx] = tg + Math.hypot(gx - nc, gy - nr);
          if (!inOpen[nIdx]) { open.push(nIdx); inOpen[nIdx] = 1; }
        }
      }
    }
    return [];
  }

  SI.Scenes = {
    IT,
    SCENES,
    get(id) { return SCENES[id] || null; },
    isWalkable: isSceneWalkable,
    findPath: findPathInScene
  };
})(window.StarIsland);
