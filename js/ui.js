/**
 * UI Manager: Storybook Dialogues, HUD, Bag, Spirit Codex, Shop, Map, Quests/Letters & Parent Dashboard
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  let modalOnClose = null;
  let dialogueQueue = [];
  let currentLine = null;
  let dialogueDoneCb = null;
  let showDialogueZh = true;

  function toast(msg, duration = 2600) {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast-pill';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.classList.add('fade-out'), Math.max(400, duration - 350));
    setTimeout(() => el.remove(), duration);
  }

  function openModal(title, icon, html, onClose = null) {
    if (modalOnClose) {
      const prev = modalOnClose;
      modalOnClose = null;
      prev();
    }
    modalOnClose = onClose;
    const iconEl = document.getElementById('modal-icon');
    const titleEl = document.getElementById('modal-title');
    const contentEl = document.getElementById('modal-content');
    // Avoid duplicated emoji when title already starts with an icon
    const startsWithNonAscii = title && /^[^\x00-\x7F\u4e00-\u9fff]/.test(title.trim());
    if (startsWithNonAscii) {
      iconEl.classList.add('hidden');
      titleEl.textContent = title;
    } else {
      iconEl.classList.remove('hidden');
      iconEl.textContent = icon || '✨';
      titleEl.textContent = title;
    }
    contentEl.innerHTML = html;
    document.getElementById('modal-backdrop').classList.remove('hidden');
    contentEl.scrollTop = 0;
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
    if (modalOnClose) {
      const cb = modalOnClose;
      modalOnClose = null;
      cb();
    }
    SI.Audio.stopSpeech();
    updateHUD();
  }

  function isModalOpen() {
    return !document.getElementById('modal-backdrop').classList.contains('hidden');
  }

  function isDialogueOpen() {
    return !document.getElementById('dialogue-box').classList.contains('hidden');
  }

  // =========================================================================
  // STORYBOOK DIALOGUE SYSTEM (Clickable English Words + Speech Replay)
  // =========================================================================
  function startDialogue(lines, onComplete = null) {
    dialogueQueue = lines.slice();
    dialogueDoneCb = onComplete;
    showDialogueZh = SI.Learning.settings.zhAssistMode !== 'hidden';
    document.getElementById('dialogue-box').classList.remove('hidden');
    showNextDialogueLine();
  }

  function closeDialogue() {
    dialogueQueue = [];
    currentLine = null;
    dialogueDoneCb = null;
    document.getElementById('dialogue-box').classList.add('hidden');
    SI.Audio.stopSpeech();
  }

  function showNextDialogueLine() {
    if (!dialogueQueue.length) {
      document.getElementById('dialogue-box').classList.add('hidden');
      SI.Audio.stopSpeech();
      const cb = dialogueDoneCb;
      dialogueDoneCb = null;
      if (cb) cb();
      return;
    }

    currentLine = dialogueQueue.shift();
    document.getElementById('dialogue-portrait').textContent = currentLine.portrait || '🐱';
    document.getElementById('dialogue-speaker').textContent = currentLine.speaker || '向导小猫';

    const enBox = document.getElementById('dialogue-en');
    const zhBox = document.getElementById('dialogue-zh');
    const choiceBox = document.getElementById('dialogue-choices');
    const nextBtn = document.getElementById('btn-dialogue-next');

    enBox.innerHTML = SI.MiniGames.renderClickableSentence(currentLine.en || '');
    SI.MiniGames.bindWordChips(enBox);

    zhBox.textContent = currentLine.zh || '';
    zhBox.classList.toggle('hidden', !showDialogueZh);

    if (currentLine.words) {
      currentLine.words.forEach((wid) => SI.Learning.recordExposure(wid, SI.State.data.dayCount));
    }
    const toSpeak = currentLine.speakText || currentLine.en;
    if (toSpeak) {
      SI.Audio.speak(toSpeak);
    }

    choiceBox.innerHTML = '';
    if (currentLine.choices && currentLine.choices.length) {
      nextBtn.classList.add('hidden');
      currentLine.choices.forEach((ch) => {
        const b = document.createElement('button');
        b.className = 'choice-btn';
        b.innerHTML = `<span class="choice-arrow">👉</span> <b>${ch.en || ch.label}</b>${ch.zh ? ` <small>${ch.zh}</small>` : ''}`;
        b.addEventListener('click', () => {
          SI.Audio.playSfx('click');
          if (ch.speak) SI.Audio.speak(ch.speak);
          if (ch.onPick) ch.onPick();
          showNextDialogueLine();
        });
        choiceBox.appendChild(b);
      });
    } else {
      nextBtn.classList.remove('hidden');
    }
  }

  // =========================================================================
  // DIRTY-CHECKED HUD UPDATE (Zero unnecessary DOM thrashing at 60fps!)
  // =========================================================================
  let lastHudSig = '';
  function updateHUD(force = false) {
    const d = SI.State.data;
    const sc = d.currentScene && d.currentScene !== 'overworld' ? SI.Scenes.get(d.currentScene) : null;
    const zone = sc ? { id: sc.id, icon: '', zh: sc.nameZh } : SI.Map.getZoneAt(d.x, d.y);
    const sp = SI.State.getActiveSpirit();
    const questTxt = SI.State.getCurrentQuestText();
    const sig = `${d.currentScene}|${d.level}|${d.hp}|${d.maxHp}|${d.coins}|${d.dayCount}|${d.dayOfWeekIdx}|${d.hour}|${Math.floor(d.minute)}|${d.weather}|${zone.id}|${sp ? sp.id + ':' + sp.level + ':' + sp.xp : 'none'}|${questTxt}`;
    if (!force && sig === lastHudSig) return;
    lastHudSig = sig;

    document.getElementById('hud-level').textContent = d.level;
    document.getElementById('hud-hearts').textContent = '❤️'.repeat(d.hp) + '🤍'.repeat(Math.max(0, d.maxHp - d.hp));
    document.getElementById('hud-coins').textContent = d.coins;
    document.getElementById('hud-day-count').textContent = d.dayCount;
    document.getElementById('hud-day-en').textContent = SI.DAYS_OF_WEEK[d.dayOfWeekIdx] || 'Monday';

    const hh = String(d.hour).padStart(2, '0');
    const mm = String(Math.floor(d.minute)).padStart(2, '0');
    document.getElementById('hud-clock').textContent = `${hh}:${mm}`;

    const wObj = SI.WEATHERS.find((x) => x.id === d.weather) || SI.WEATHERS[0];
    document.getElementById('hud-weather-icon').textContent = d.hour >= 19 || d.hour < 6 ? '🌙' : wObj.icon;

    document.getElementById('hud-zone-name').textContent = sc ? sc.nameZh : `${zone.icon} ${zone.zh}`;
    document.getElementById('hud-quest-text').textContent = questTxt;

    const exitBtn = document.getElementById('btn-exit-scene');
    if (exitBtn) exitBtn.classList.toggle('hidden', !sc);

    const spPill = document.getElementById('hud-spirit-pill');
    if (sp) {
      const def = SI.SPIRITS_DB[sp.id];
      spPill.classList.remove('hidden');
      document.getElementById('hud-spirit-icon').textContent = def.emoji;
      document.getElementById('hud-spirit-name').textContent = `${SI.State.getSpiritDisplayName(sp)} Lv.${sp.level}`;
      document.getElementById('hud-spirit-xp').style.width = `${Math.min(100, (sp.xp / (sp.level * 40)) * 100)}%`;
      document.getElementById('btn-skill-label').textContent = def.skillName;
    } else {
      spPill.classList.add('hidden');
      document.getElementById('btn-skill-label').textContent = '精灵技能';
    }
  }

  let bannerTimer = null;
  function showZoneBanner(zone) {
    const el = document.getElementById('zone-banner');
    document.getElementById('zone-banner-en').textContent = zone.en;
    document.getElementById('zone-banner-zh').textContent = `${zone.icon} ${zone.zh}`;
    el.classList.remove('hidden');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.classList.add('hidden'), 2300);
  }

  // =========================================================================
  // BAG MODAL
  // =========================================================================
  function openBagModal() {
    const inv = SI.State.data.inventory;
    const rows = [
      { icon: '🪵', zh: '木材', en: 'wood', count: inv.wood, desc: '修复断桥需要 10 个' },
      { icon: '🪨', zh: '石头', en: 'stone', count: inv.stone, desc: '修复断桥需要 5 个' },
      { icon: '🌰', zh: '神秘种子', en: 'seed', count: inv.mystery_seed, desc: '可在我的农场播种' },
      { icon: '🥛', zh: '新鲜牛奶', en: 'milk', count: inv.energy_milk, desc: '精灵战斗回血道具' },
      { icon: '🧁', zh: '精灵甜点', en: 'sweet', count: inv.sweet_cake, desc: '喂给精灵升级进化', action: 'feed_treat' },
      { icon: '🗝️', zh: '生锈的钥匙', en: 'key', count: inv.rusty_key, desc: '打开废弃餐厅的钥匙' },
      { icon: '🗺️', zh: '残缺藏宝图', en: 'map', count: inv.treasure_map, desc: '指向彩虹瀑布后的秘密蛋' },
      { icon: '🐚', zh: '海滩贝壳', en: 'shell', count: inv.shells, desc: '可在商店换取金币', action: 'sell_shells' },
      { icon: '🐟', zh: '钓鱼记录', en: 'fish', count: inv.fish_caught, desc: `收集种类：${SI.State.data.fishCollection.length}/${SI.FISH_TYPES.length}` }
    ];

    const html = `
      <div class="bag-grid">
        ${rows.map((r) => `
          <div class="bag-card" data-speak="${r.en}">
            <div class="bag-icon">${r.icon}</div>
            <div class="bag-info">
              <div class="bag-title"><b>${r.zh}</b> <span class="en-tag">${r.en}</span></div>
              <div class="bag-desc">${r.desc}</div>
            </div>
            <div class="bag-right">
              <span class="bag-qty">×${r.count}</span>
              ${r.action === 'feed_treat' && r.count > 0 ? `<button class="btn-mini" id="btn-bag-treat">喂精灵</button>` : ''}
              ${r.action === 'sell_shells' && r.count > 0 ? `<button class="btn-mini" id="btn-bag-shell">卖掉(+${r.count * 12}🪙)</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    openModal('🎒 冒险者背包 · Backpack', '🎒', html);
    const root = document.getElementById('modal-content');
    root.querySelectorAll('.bag-card').forEach((card) => {
      card.addEventListener('click', () => SI.Audio.speak(card.dataset.speak, { rate: 0.88 }));
    });
    const treatBtn = root.querySelector('#btn-bag-treat');
    if (treatBtn) {
      treatBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sp = SI.State.getActiveSpirit();
        if (!sp) return toast('先孵化一只精灵吧！');
        inv.sweet_cake -= 1;
        const res = SI.State.addSpiritXp(sp.id, 35, 20);
        SI.Audio.playSfx(res.evolved ? 'fanfare' : 'sparkle');
        toast(res.evolved ? `🎉 ${sp.nickname} 进化成了 ${res.newStageName}！` : `🧁 ${sp.nickname} 吃得很开心！经验 +35！`, 3200);
        openBagModal();
        updateHUD();
      });
    }
    const shellBtn = root.querySelector('#btn-bag-shell');
    if (shellBtn) {
      shellBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const gain = inv.shells * 12;
        inv.shells = 0;
        SI.State.addCoins(gain);
        SI.Audio.playSfx('coin');
        toast(`🪙 卖掉贝壳获得 +${gain} 金币！`);
        openBagModal();
        updateHUD();
      });
    }
  }

  // =========================================================================
  // SPIRIT CODEX & EVOLUTION PANEL (All 12 Spirits)
  // =========================================================================
  function openSpiritsModal() {
    const d = SI.State.data;
    const allIds = Object.keys(SI.SPIRITS_DB);

    const html = `
      <div class="codex-header-bar">
        <span>已收集精灵：<b>${d.spirits.length} / ${allIds.length}</b></span>
        <span>战斗小队（最多2只）：${d.battlePartyIds.map((id) => SI.SPIRITS_DB[id]?.emoji).join(' ') || '无'}</span>
        <span>进化节点：Lv.1 → Lv.5 → Lv.10</span>
      </div>
      <div class="spirit-codex-grid">
        ${allIds.map((id) => {
          const def = SI.SPIRITS_DB[id];
          const owned = d.spirits.find((s) => s.id === id);
          const isSil = !owned && d.seenSilhouettes.includes(id);
          if (!owned) {
            return `
              <div class="codex-card locked">
                <div class="codex-emoji ${isSil ? 'silhouette' : 'unknown'}">${isSil ? def.emoji : '❓'}</div>
                <div class="codex-name">${isSil ? '神秘剪影精灵' : '未发现精灵'}</div>
                <div class="codex-hint">线索：${def.obtainHint}</div>
              </div>
            `;
          }
          const stage = SI.State.getSpiritStageIndex(owned);
          const isActive = d.activeSpiritId === id;
          const inBattle = d.battlePartyIds.includes(id);
          return `
            <div class="codex-card owned ${isActive ? 'active-sp' : ''}">
              <div class="codex-top">
                <span class="codex-emoji">${def.emoji}${owned.accessory ? (owned.accessory === 'hat_crown' ? '👑' : owned.accessory === 'hat_chef' ? '👨‍🍳' : '🎩') : ''}</span>
                <div>
                  <div class="codex-name">${owned.nickname} <span class="lvl-pill">Lv.${owned.level}</span></div>
                  <div class="codex-stage">${def.stages[stage]} · ${def.enName}</div>
                  <div class="codex-trait" data-speak="${def.traitWord}">🔊 ${def.traitWord} (${def.traitZh}) · 💖 ${owned.friendship}</div>
                </div>
              </div>
              <div class="codex-evo-track">
                ${def.stages.map((st, i) => `<span class="evo-node ${i <= stage ? 'reached' : ''}">${st}</span>`).join(' → ')}
              </div>
              <div class="codex-skill">⚡ 技能【${def.skillName}】：${def.skillDesc}</div>
              <div class="codex-actions">
                <button class="btn-mini ${isActive ? 'active-pill' : ''}" data-follow="${id}">${isActive ? '✓ 正在跟随' : '设为跟随'}</button>
                <button class="btn-mini ${inBattle ? 'active-pill' : ''}" data-party="${id}">${inBattle ? '✓ 出战中' : '加入战斗队'}</button>
                ${d.ownedAccessories.length ? `<button class="btn-mini" data-hat="${id}">🎩 换帽子</button>` : ''}
                ${d.inventory.sweet_cake > 0 ? `<button class="btn-mini" data-feed="${id}">🧁 喂甜点</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    openModal('🐾 星星岛精灵图鉴 · Spirit Codex', '🐾', html);
    const root = document.getElementById('modal-content');

    root.querySelectorAll('.codex-trait').forEach((el) => {
      el.addEventListener('click', () => SI.Audio.speak(el.dataset.speak, { rate: 0.85 }));
    });
    root.querySelectorAll('[data-follow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.activeSpiritId = btn.dataset.follow;
        SI.Audio.playSfx('click');
        SI.State.save();
        updateHUD();
        openSpiritsModal();
      });
    });
    root.querySelectorAll('[data-party]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.party;
        const idx = d.battlePartyIds.indexOf(id);
        if (idx >= 0) {
          if (d.battlePartyIds.length > 1) d.battlePartyIds.splice(idx, 1);
        } else {
          if (d.battlePartyIds.length >= 2) d.battlePartyIds.shift();
          d.battlePartyIds.push(id);
        }
        SI.Audio.playSfx('click');
        SI.State.save();
        openSpiritsModal();
      });
    });
    root.querySelectorAll('[data-hat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sp = d.spirits.find((s) => s.id === btn.dataset.hat);
        if (!sp) return;
        const opts = [null, ...d.ownedAccessories];
        const nextIdx = (opts.indexOf(sp.accessory) + 1) % opts.length;
        sp.accessory = opts[nextIdx];
        SI.Audio.playSfx('sparkle');
        SI.State.save();
        openSpiritsModal();
      });
    });
    root.querySelectorAll('[data-feed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (d.inventory.sweet_cake <= 0) return;
        d.inventory.sweet_cake -= 1;
        const res = SI.State.addSpiritXp(btn.dataset.feed, 35, 20);
        SI.Audio.playSfx(res.evolved ? 'fanfare' : 'sparkle');
        if (res.evolved) toast(`🎉 哇！进化成了【${res.newStageName}】！`, 4000);
        openSpiritsModal();
        updateHUD();
      });
    });
  }

  // =========================================================================
  // MYSTERY SHOP MODAL
  // =========================================================================
  function openShopModal() {
    const d = SI.State.data;
    const html = `
      <div class="shop-header-bar">
        <span>欢迎来到神秘商店！点击商品英文名称可听发音 🔊</span>
        <span class="shop-coins">我的金币：🪙 <b>${d.coins}</b></span>
      </div>
      <div class="shop-grid">
        ${SI.SHOP_ITEMS.map((item) => {
          const alreadyOwned = (item.type === 'furniture' && d.ownedFurniture.includes(item.id)) ||
                               (item.type === 'building' && d.ownedBuildings.includes(item.id)) ||
                               (item.type === 'accessory' && d.ownedAccessories.includes(item.id));
          return `
            <div class="shop-card">
              <div class="shop-icon">${item.icon}</div>
              <div class="shop-body">
                <div class="shop-en" data-speak="${item.displayEn}">🔊 ${item.displayEn}</div>
                <div class="shop-zh">${item.zh}</div>
                <div class="shop-desc">${item.desc}</div>
              </div>
              <button class="btn-primary shop-buy-btn" data-buy="${item.id}" ${alreadyOwned ? 'disabled' : ''}>
                ${alreadyOwned ? '✓ 已拥有' : `🪙 ${item.price}`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;

    openModal('🏪 神秘商店 · Mystery Shop', '🏪', html);
    const root = document.getElementById('modal-content');

    root.querySelectorAll('.shop-en').forEach((el) => {
      el.addEventListener('click', () => SI.Audio.speak(el.dataset.speak, { rate: 0.86 }));
    });

    root.querySelectorAll('.shop-buy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = SI.SHOP_ITEMS.find((x) => x.id === btn.dataset.buy);
        if (!item) return;
        if (d.coins < item.price) {
          SI.Audio.playSfx('wrong');
          return toast(`金币还差 ${item.price - d.coins} 枚！去餐厅做美食或钓鱼赚金币吧！`);
        }
        d.coins -= item.price;
        SI.Audio.playSfx('coin');
        SI.Audio.speak(item.displayEn, { rate: 0.88 });
        SI.Learning.recordExposure(item.en, d.dayCount);

        if (item.type === 'seed') d.inventory.mystery_seed += 2;
        else if (item.type === 'consumable') d.inventory.energy_milk += 1;
        else if (item.type === 'treat') d.inventory.sweet_cake += 1;
        else if (item.type === 'furniture') d.ownedFurniture.push(item.id);
        else if (item.type === 'building') {
          d.ownedBuildings.push(item.id);
          SI.Audio.playSfx('fanfare');
          toast(`🎉 太棒了！你在小岛建成了【${item.zh}】！快回小木屋附近看看吧！`, 4000);
        } else if (item.type === 'accessory') {
          d.ownedAccessories.push(item.id);
          toast(`🎩 获得了【${item.zh}】，快去精灵图鉴给小伙伴戴上！`);
        }
        SI.State.save();
        updateHUD();
        openShopModal();
      });
    });
  }

  // =========================================================================
  // STAR ISLAND MAP & FAST TRAVEL
  // =========================================================================
  function openMapModal(onTeleport) {
    const d = SI.State.data;
    const html = `
      <p class="modal-lead">点击星星岛上任意已解锁区域，可以听它的英文名称并直接快速传送过去！</p>
      <div class="island-map-grid">
        ${SI.Map.ZONES.map((z) => {
          const locked = z.lockedBeforeBridge && !d.flags.bridgeFixed;
          return `
            <button class="map-zone-card ${locked ? 'locked' : ''}" data-zid="${z.id}" ${locked ? 'disabled' : ''}>
              <div class="mz-icon">${locked ? '🔒' : z.icon}</div>
              <div class="mz-en">${z.en}</div>
              <div class="mz-zh">${z.zh} ${locked ? '(需先修好断桥)' : ''}</div>
            </button>
          `;
        }).join('')}
      </div>
    `;
    openModal('🗺️ 星星岛全景地图 · Star Island Map', '🗺️', html);
    const root = document.getElementById('modal-content');
    root.querySelectorAll('.map-zone-card:not(.locked)').forEach((btn) => {
      btn.addEventListener('click', () => {
        const z = SI.Map.ZONES.find((x) => x.id === btn.dataset.zid);
        if (!z) return;
        SI.Audio.speak(z.en, { rate: 0.88 });
        // Pick safe walkable landing point per zone
        const spots = {
          beach: [35, 50], town_square: [35, 45], fishing_pier: [57, 47.5],
          farm: [17, 39], home: [31, 39], restaurant: [50, 39],
          mushroom_grove: [17, 29], spirit_tree: [35.5, 29.5], shop_area: [54, 29.5],
          misty_forest: [18, 18.5], waterfall: [35.5, 18.5], camp: [53, 18.5], mine: [35.5, 9]
        };
        const [tx, ty] = spots[z.id] || [35, 39];
        d.currentScene = 'overworld';
        d.x = tx * SI.Map.TILE + 24;
        d.y = ty * SI.Map.TILE + 24;
        SI.Audio.playSfx('sparkle');
        closeModal();
        showZoneBanner(z);
        if (onTeleport) onTeleport();
      });
    });
  }

  // =========================================================================
  // QUESTS & STORY LETTERS (Level 5 Reading Comprehension!)
  // =========================================================================
  function openQuestsModal() {
    const d = SI.State.data;
    d.unreadLetters = [];
    SI.State.save();

    const milestones = [
      { done: d.flags.starterPicked, text: '1. 在精灵大树孵化你的第一只精灵伙伴' },
      { done: d.flags.firstSpiritFed, text: '2. 在露天小厨房喂饥饿的精灵吃米饭 (rice)' },
      { done: d.flags.firstChestOpened, text: '3. 在蘑菇林找到被树枝挡住的隐藏宝箱' },
      { done: d.flags.restaurantOpened, text: '4. 用生锈钥匙打扫并开业自己的第一家餐厅' },
      { done: d.flags.firstFarmPlanted, text: '5. 在我的农场开垦土地并种下神秘种子' },
      { done: d.flags.bridgeFixed, text: `6. 收集木材(${d.inventory.wood}/10)、石头(${d.inventory.stone}/5)、金币(${d.coins}/200) 修复断桥` },
      { done: d.flags.waterfallGateOpened, text: '7. 在彩虹瀑布破解古老石门拼写机关 (WATERFALL)' },
      { done: d.flags.mineBossDefeated, text: '8. 通关星光矿洞，唤醒传奇精灵【星辰幼龙】' },
      { done: d.flags.festivalStarted, text: '9. Unit 1 科技艺术节：采访广场4位小伙伴并开演' },
      { done: d.flags.unit2MikeHelped, text: '10. Unit 2 情绪与倾听：安慰广场上难过的迈克 (Mike)' },
      { done: d.flags.unit3SchoolDone, text: '11. Unit 3 星期与三单：完成林老师课堂 & 星期公告牌' },
      { done: d.flags.unit4HealthDoneDay > 0, text: '12. Unit 4 健康好习惯：完成小木屋旁健康习惯打卡墙' },
      { done: d.flags.unit6WeatherDone, text: '13. Unit 6 自然公园气象站：完成 fog/flood/fire/snowstorm 预警' }
    ];

    const unlocked = SI.LETTERS.filter((l) => d.unlockedLetters.includes(l.id));

    const html = `
      <div class="quests-layout">
        <div class="quest-col">
          <h3>⭐ 星星岛主线冒险进度</h3>
          <div class="milestone-list">
            ${milestones.map((m) => `
              <div class="milestone-item ${m.done ? 'done' : ''}">
                <span>${m.done ? '✅' : '⬜'}</span>
                <span>${m.text}</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="quest-col">
          <h3>✉️ 收到的英语线索信件（点击单词可听读）</h3>
          ${unlocked.length ? unlocked.map((l) => `
            <div class="letter-card">
              <div class="letter-head">
                <b>📩 ${l.title}</b>
                <button class="btn-mini" data-read-letter="${l.id}">🔊 朗读信件</button>
              </div>
              <div class="letter-en">${SI.MiniGames.renderClickableSentence(l.en)}</div>
              <details class="letter-zh-details">
                <summary>查看中文参考（建议先自己读英文哦）</summary>
                <p>${l.zh}</p>
              </details>
            </div>
          `).join('') : '<p class="muted">探索沙滩漂流瓶、开启宝箱和帮助居民后，会收到神秘英文线索信哦！</p>'}
        </div>
      </div>
    `;

    openModal('📜 冒险日志与线索信件', '📜', html);
    const root = document.getElementById('modal-content');
    SI.MiniGames.bindWordChips(root);
    root.querySelectorAll('[data-read-letter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const l = SI.LETTERS.find((x) => x.id === btn.dataset.readLetter);
        if (l) {
          SI.Audio.speak(l.en, { rate: 0.84 });
          l.words.forEach((w) => SI.Learning.recordAttempt(w, 'recall', true, { firstTry: true, gameDay: d.dayCount }));
        }
      });
    });
  }

  // =========================================================================
  // ALL 6 UNITS — 85 TEACHER DICTATION ITEMS WORDBOOK & MINI-CHALLENGE
  // =========================================================================
  function openWordBookModal(activeUnit = 1) {
    const items = SI.Curriculum.getTeacherItemsByUnit(activeUnit);
    const unitMeta = SI.Curriculum.UNITS[activeUnit];
    const badgeIcon = (b) => ({ green: '🟢', yellow: '🟡', red: '🔴', gray: '⚪' }[b] || '⚪');

    const unitLaunchMap = {
      1: { label: '🎪 去小镇广场参加科技艺术节', fn: () => { closeModal(); SI.State.data.currentScene = 'overworld'; SI.State.data.x = 31 * 48; SI.State.data.y = 46 * 48; SI.State.save(); updateHUD(true); toast('已到达小镇广场，点击麦克斯/莉莉/本/提姆即可采访！'); } },
      2: { label: '💛 立刻开启 Unit 2 安慰迈克挑战', fn: () => SI.MiniGames.openEmotionRescue(() => updateHUD(true)) },
      3: { label: '👩‍🏫 立刻开启 Unit 3 星期与三单课堂', fn: () => SI.MiniGames.openSchoolScheduleGame(() => updateHUD(true)) },
      4: { label: '💪 立刻开启 Unit 4 健康习惯打卡', fn: () => SI.MiniGames.openHealthyHabitsGame(() => updateHUD(true)) },
      5: { label: '🌱 观察植物盆 (seed/stem/root)', fn: () => SI.MiniGames.openBotanyLab(() => updateHUD(true)) },
      6: { label: '🌦️ 立刻开启 Unit 6 自然与气象预警', fn: () => SI.MiniGames.openWeatherRescueGame(() => updateHUD(true)) }
    };

    const html = `
      <div class="wordbook-wrap">
        <div class="parent-tabs">
          ${Object.values(SI.Curriculum.UNITS).map((u) => `
            <button class="ptab ${u.id === activeUnit ? 'active' : ''}" data-wb-unit="${u.id}">${u.icon} Unit ${u.id}</button>
          `).join('')}
        </div>

        <div class="shop-header-bar">
          <span><b>${unitMeta.name}</b>（共 ${items.length} 条老师默写重点，点击任意卡片听清晰英语发音 🔊）</span>
          <button class="btn-primary" id="btn-wb-launch">${unitLaunchMap[activeUnit].label}</button>
        </div>

        <div class="wordbook-grid">
          ${items.map((item) => {
            const b = SI.Learning.getTeacherBadge(item.id);
            const tag = item.kind === 'word' ? '单词' : item.kind === 'phrase' ? '词组' : '重点句';
            return `
              <button class="wb-card" data-tid="${item.id}" data-en="${item.en.replace(/"/g, '&quot;')}">
                <div class="wb-top">
                  <span class="wb-kind">${item.icon || '📘'} ${tag}</span>
                  <span>${badgeIcon(b)}</span>
                </div>
                <div class="wb-en">🔊 ${item.en}</div>
                <div class="wb-zh">${item.zh}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    openModal('📖 五年级上册全册 85 条重点词句本 (Units 1–6)', '📖', html);
    const root = document.getElementById('modal-content');

    root.querySelectorAll('[data-wb-unit]').forEach((btn) => {
      btn.addEventListener('click', () => openWordBookModal(Number(btn.dataset.wbUnit)));
    });
    root.querySelector('#btn-wb-launch').addEventListener('click', () => {
      unitLaunchMap[activeUnit].fn();
    });
    root.querySelectorAll('.wb-card').forEach((card) => {
      card.addEventListener('click', () => {
        SI.Audio.speak(card.dataset.en);
        SI.Learning.recordTeacherItem(card.dataset.tid, null, SI.State.data.dayCount);
        card.classList.add('word-pop');
        setTimeout(() => card.classList.remove('word-pop'), 260);
      });
    });
  }

  // =========================================================================
  // CLEAN AUDIO & VOICE PICKER MODAL (Eliminates macOS noisy voices!)
  // =========================================================================
  function openAudioSettingsModal() {
    const voices = SI.Audio.refreshVoices();
    const curName = SI.Audio.enVoice ? SI.Audio.enVoice.name : '';
    const rate = SI.Learning.settings.speechRate || 0.86;

    const html = `
      <div class="audio-settings-box">
        <p class="modal-lead">已自动过滤 macOS 系统里的怪声/杂音语音包（如 Albert / Zarvox 等），并默认关闭背景音乐以保证英语发音清晰纯净。</p>
        <div class="set-row">
          <label>英语朗读音色（共检测到 ${voices.length} 个清晰英语音色）：</label>
          <select id="aud-voice-sel" class="select-input">
            ${voices.length ? voices.map((v) => `<option value="${v.name}" ${v.name === curName ? 'selected' : ''}>${v.name} (${v.lang})</option>`).join('') : '<option value="">系统默认英语</option>'}
          </select>
        </div>
        <div class="set-row">
          <label>英语朗读语速：</label>
          <select id="aud-rate-sel" class="select-input">
            <option value="0.72" ${rate <= 0.75 ? 'selected' : ''}>0.72x 慢速清晰（适合零基础）</option>
            <option value="0.86" ${rate > 0.75 && rate <= 0.92 ? 'selected' : ''}>0.86x 标准童声节奏（推荐）</option>
            <option value="1.0" ${rate > 0.92 ? 'selected' : ''}>1.0x 原速朗读</option>
          </select>
        </div>
        <div class="set-row">
          <label>声音与轻音乐开关：</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn-mini ${!SI.Audio.muted ? 'active-pill' : ''}" id="btn-aud-mute">${SI.Audio.muted ? '🔇 当前已静音（点此开启）' : '🔊 声音已开启'}</button>
            <button class="btn-mini ${SI.Audio.bgmEnabled ? 'active-pill' : ''}" id="btn-aud-bgm">${SI.Audio.bgmEnabled ? '🎵 背景音乐：开' : '🎵 背景音乐：关（推荐）'}</button>
          </div>
        </div>
        <div class="set-actions" style="justify-content:center;margin-top:14px">
          <button class="btn-primary btn-lg" id="btn-aud-test">🔊 试听清晰发音："What would you like to eat?"</button>
        </div>
      </div>
    `;

    openModal('🔊 英语发音与声音设置', '🔊', html);
    const root = document.getElementById('modal-content');

    root.querySelector('#aud-voice-sel').addEventListener('change', (e) => {
      SI.Audio.setVoiceByName(e.target.value);
      SI.State.save();
      SI.Audio.speak("Hello! Welcome to Star Island! I'd like some beef and rice.");
    });
    root.querySelector('#aud-rate-sel').addEventListener('change', (e) => {
      SI.Learning.settings.speechRate = Number(e.target.value);
      SI.State.save();
      SI.Audio.speak('Is there a waterfall in the forest? Yes, there is.');
    });
    root.querySelector('#btn-aud-mute').addEventListener('click', () => {
      const muted = SI.Audio.toggleMute();
      document.getElementById('btn-sound').innerHTML = muted ? '🔇<span>静音</span>' : '🔊<span>声音</span>';
      openAudioSettingsModal();
    });
    root.querySelector('#btn-aud-bgm').addEventListener('click', () => {
      SI.Audio.toggleBgm();
      openAudioSettingsModal();
    });
    root.querySelector('#btn-aud-test').addEventListener('click', () => {
      SI.Audio.speak("What would you like to eat? I'd like some beef and rice.");
    });
  }

  // =========================================================================
  // PARENT DASHBOARD (85-Item Teacher Dictation Tracker + Per-Unit Quiz + Voice Settings)
  // =========================================================================
  function openParentGate() {
    const a = 6 + Math.floor(Math.random() * 4);
    const b = 7 + Math.floor(Math.random() * 3);
    const ans = a * b;
    const html = `
      <div class="parent-gate">
        <p>此区域仅面向家长，用于查看孩子真实英语掌握报告与调整学习设置。</p>
        <div class="gate-question">请输入计算结果解锁：<b>${a} × ${b} = ?</b></div>
        <div class="egg-name-row">
          <input id="parent-gate-input" class="text-input" type="number" placeholder="输入答案" />
          <button class="btn-primary" id="btn-gate-ok">进入家长报告</button>
        </div>
      </div>
    `;
    openModal('🔒 家长入口验证', '📊', html);
    const inp = document.getElementById('parent-gate-input');
    const go = () => {
      if (Number(inp.value) === ans) {
        SI.Audio.playSfx('click');
        openParentDashboard('report');
      } else {
        SI.Audio.playSfx('wrong');
        toast('答案不对哦，请家长再算一下~');
      }
    };
    document.getElementById('btn-gate-ok').addEventListener('click', go);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  }

  function openParentDashboard(activeTab = 'report', filterUnit = 0) {
    const report = SI.Learning.getReport();
    const sets = SI.Learning.settings;

    const badgeIcon = (b) => ({ green: '🟢', yellow: '🟡', red: '🔴', gray: '⚪' }[b] || '⚪');

    let tabBody = '';
    if (activeTab === 'report') {
      const bars = [
        ['听力理解', report.scores.listening],
        ['单词认读', report.scores.reading],
        ['独立拼写', report.scores.spelling],
        ['句型应用', report.scores.sentence],
        ['阅读理解', report.scores.comprehension]
      ];
      tabBody = `
        <div class="parent-summary-cards">
          <div class="p-stat-card"><span>累计游玩时长</span><b>${report.playMinutes} 分钟</b></div>
          <div class="p-stat-card"><span>完成冒险任务</span><b>${report.tasksCompleted} 个</b></div>
          <div class="p-stat-card"><span>老师85条词句进度</span><b>已学 ${report.teacherSeen} · 掌握 ${report.teacherMastered}/85</b></div>
        </div>
        <div class="parent-bars">
          ${bars.map(([label, val]) => `
            <div class="p-bar-row">
              <span class="p-bar-label">${label}</span>
              <div class="p-bar-track"><div class="p-bar-fill" style="width:${val}%"></div></div>
              <span class="p-bar-pct">${val}%</span>
            </div>
          `).join('')}
        </div>
        <div class="parent-diagnosis">
          <div class="diag-box">
            <h4>🔴 经常拼错 / 需重点巩固</h4>
            <p>${report.freqMisspelled.length ? report.freqMisspelled.join(' · ') : '暂未发现明显高频拼写错误，继续保持！'}</p>
          </div>
          <div class="diag-box">
            <h4>🟡 听得懂但还不会写</h4>
            <p>${report.listenNoSpell.length ? report.listenNoSpell.join(' · ') : '暂无（随着孩子解锁拼写机关与单元抽查后会自动识别）'}</p>
          </div>
          <div class="diag-box">
            <h4>🎯 下次游戏自动加强计划</h4>
            <p>${report.nextFocus.join('、')}</p>
          </div>
        </div>
      `;
    } else if (activeTab === 'words') {
      const list = SI.Curriculum.getTeacherItemsByUnit(filterUnit);
      tabBody = `
        <div class="unit-filter-row">
          <button class="btn-mini ${filterUnit === 0 ? 'active-pill' : ''}" data-funit="0">老师全册85条 (${SI.Curriculum.TEACHER_85.length})</button>
          ${Object.values(SI.Curriculum.UNITS).map((u) => `
            <button class="btn-mini ${filterUnit === u.id ? 'active-pill' : ''}" data-funit="${u.id}">Unit ${u.id}</button>
          `).join('')}
        </div>
        <div class="word-table-wrap">
          <table class="word-table">
            <thead>
              <tr><th>单元</th><th>类型</th><th>英语原句 / 词组</th><th>中文</th><th>朗读</th><th>掌握</th></tr>
            </thead>
            <tbody>
              ${list.map((item) => `
                <tr>
                  <td>U${item.unit}</td>
                  <td>${item.kind === 'word' ? '单词' : item.kind === 'phrase' ? '词组' : '重点句'}</td>
                  <td style="text-align:left"><b>${item.en}</b></td>
                  <td style="text-align:left">${item.zh}</td>
                  <td><button class="btn-mini p-speak-item" data-en="${item.en.replace(/"/g, '&quot;')}">🔊</button></td>
                  <td>${badgeIcon(SI.Learning.getTeacherBadge(item.id))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === 'settings') {
      const voices = SI.Audio.refreshVoices();
      const curVoice = SI.Audio.enVoice ? SI.Audio.enVoice.name : '';
      tabBody = `
        <div class="parent-settings-form">
          <div class="set-row">
            <label>清晰英语朗读音色（已自动屏蔽杂音音色）：</label>
            <select id="set-voice-name" class="select-input">
              ${voices.map((v) => `<option value="${v.name}" ${v.name === curVoice ? 'selected' : ''}>${v.name} (${v.lang})</option>`).join('')}
            </select>
          </div>
          <div class="set-row">
            <label>每日建议游玩提醒（分钟）：</label>
            <select id="set-daily-limit" class="select-input">
              ${[15, 20, 25, 30, 45].map((m) => `<option value="${m}" ${sets.dailyLimitMin === m ? 'selected' : ''}>${m} 分钟</option>`).join('')}
            </select>
          </div>
          <div class="set-row">
            <label>近期重点复习单元：</label>
            <select id="set-focus-unit" class="select-input">
              <option value="0" ${sets.focusUnit === 0 ? 'selected' : ''}>全册6单元综合（含85条重点）</option>
              ${Object.values(SI.Curriculum.UNITS).map((u) => `<option value="${u.id}" ${sets.focusUnit === u.id ? 'selected' : ''}>${u.name}</option>`).join('')}
            </select>
          </div>
          <div class="set-row">
            <label>拼写挑战强度：</label>
            <select id="set-spell-freq" class="select-input">
              <option value="low" ${sets.spellingFreq === 'low' ? 'selected' : ''}>轻松（优先补 1 个缺失字母）</option>
              <option value="medium" ${sets.spellingFreq === 'medium' ? 'selected' : ''}>适中（自动随掌握度进阶）</option>
              <option value="high" ${sets.spellingFreq === 'high' ? 'selected' : ''}>加强（更多完整拼写挑战）</option>
            </select>
          </div>
          <div class="set-row">
            <label>中文辅助显示方式：</label>
            <select id="set-zh-mode" class="select-input">
              <option value="auto" ${sets.zhAssistMode === 'auto' ? 'selected' : ''}>智能渐隐（熟练后逐渐隐藏，仍可点击查看）</option>
              <option value="always" ${sets.zhAssistMode === 'always' ? 'selected' : ''}>始终显示中文（适合零基础起步）</option>
              <option value="hidden" ${sets.zhAssistMode === 'hidden' ? 'selected' : ''}>默认隐藏中文（沉浸式英文）</option>
            </select>
          </div>
          <div class="set-actions">
            <button class="btn-primary" id="btn-save-settings">💾 保存学习设置</button>
            <button class="btn-ghost" id="btn-copy-savecode">📋 复制存档口令 (iPad备份)</button>
            <button class="btn-ghost" id="btn-paste-savecode">📥 粘贴口令恢复</button>
            <button class="btn-ghost" id="btn-export-save">📤 导出 JSON</button>
            <button class="btn-ghost" id="btn-import-save">📥 导入 JSON</button>
            <input type="file" id="import-file-input" accept=".json" class="hidden" />
          </div>
        </div>
      `;
    } else if (activeTab === 'quiz') {
      const pool = SI.Curriculum.getTeacherItemsByUnit(filterUnit);
      const sample = pool.slice().sort(() => Math.random() - 0.5).slice(0, 6);
      tabBody = `
        <div class="parent-quiz-box">
          <div class="unit-filter-row">
            <span>选择默写单元：</span>
            <button class="btn-mini ${filterUnit === 0 ? 'active-pill' : ''}" data-qunit="0">全册随机</button>
            ${Object.values(SI.Curriculum.UNITS).map((u) => `
              <button class="btn-mini ${filterUnit === u.id ? 'active-pill' : ''}" data-qunit="${u.id}">Unit ${u.id}</button>
            `).join('')}
          </div>
          <p class="muted">完全同步老师三张默写纸！点“🔊 报听写”让孩子独立默写，系统自动判卷（忽略大小写和末尾标点）：</p>
          ${sample.map((item, idx) => `
            <div class="pquiz-row" data-tid="${item.id}" data-ans="${item.en.toLowerCase()}" data-alt="${(item.alt || []).join('|').toLowerCase()}">
              <span style="min-width:165px"><b>#${idx + 1}</b> ${item.zh}</span>
              <button class="btn-mini pquiz-speak" data-en="${item.en.replace(/"/g, '&quot;')}">🔊 报听写</button>
              <input type="text" class="text-input pquiz-inp" style="flex:1;min-width:200px" placeholder="输入英文单词 / 词组 / 句子" />
              <span class="pquiz-res"></span>
            </div>
          `).join('')}
          <button class="btn-primary" id="btn-grade-pquiz">✅ 批改并写入85条学习档案</button>
        </div>
      `;
    }

    const html = `
      <div class="parent-dashboard">
        <div class="parent-tabs">
          <button class="ptab ${activeTab === 'report' ? 'active' : ''}" data-ptab="report">📊 本周学习报告</button>
          <button class="ptab ${activeTab === 'words' ? 'active' : ''}" data-ptab="words">📚 重点词库档案</button>
          <button class="ptab ${activeTab === 'quiz' ? 'active' : ''}" data-ptab="quiz">✍️ 独立抽查听写</button>
          <button class="ptab ${activeTab === 'settings' ? 'active' : ''}" data-ptab="settings">⚙️ 家长设置与存档</button>
        </div>
        <div class="parent-tab-body">${tabBody}</div>
      </div>
    `;

    openModal('📊 家长英语学习报告与控制中心', '📊', html);
    const root = document.getElementById('modal-content');

    root.querySelectorAll('.ptab').forEach((btn) => {
      btn.addEventListener('click', () => openParentDashboard(btn.dataset.ptab, filterUnit));
    });
    root.querySelectorAll('[data-funit]').forEach((btn) => {
      btn.addEventListener('click', () => openParentDashboard('words', Number(btn.dataset.funit)));
    });
    root.querySelectorAll('[data-qunit]').forEach((btn) => {
      btn.addEventListener('click', () => openParentDashboard('quiz', Number(btn.dataset.qunit)));
    });
    root.querySelectorAll('.p-speak-item').forEach((btn) => {
      btn.addEventListener('click', () => SI.Audio.speak(btn.dataset.en));
    });

    const saveBtn = root.querySelector('#btn-save-settings');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const vSel = root.querySelector('#set-voice-name');
        if (vSel) SI.Audio.setVoiceByName(vSel.value);
        sets.dailyLimitMin = Number(root.querySelector('#set-daily-limit').value);
        sets.focusUnit = Number(root.querySelector('#set-focus-unit').value);
        sets.spellingFreq = root.querySelector('#set-spell-freq').value;
        sets.zhAssistMode = root.querySelector('#set-zh-mode').value;
        SI.State.save();
        toast('✅ 家长学习与语音设置已保存！');
      });
    }

    const copyCodeBtn = root.querySelector('#btn-copy-savecode');
    if (copyCodeBtn) {
      copyCodeBtn.addEventListener('click', async () => {
        try {
          const b64 = btoa(unescape(encodeURIComponent(SI.State.exportJSON())));
          await navigator.clipboard.writeText(b64);
          toast('📋 已复制存档口令！可粘贴到备忘录或微信永久备份！', 3500);
        } catch (err) {
          toast('请使用“导出 JSON”保存存档文件哦~');
        }
      });
    }
    const pasteCodeBtn = root.querySelector('#btn-paste-savecode');
    if (pasteCodeBtn) {
      pasteCodeBtn.addEventListener('click', () => {
        const code = window.prompt('请粘贴之前备份的存档口令：');
        if (!code) return;
        try {
          const jsonStr = decodeURIComponent(escape(atob(code.trim())));
          SI.State.importJSON(jsonStr);
          toast('✅ 存档与学习进度已恢复！', 3200);
          updateHUD(true);
          openParentDashboard('report');
        } catch (err) {
          toast('❌ 口令无效，请确认复制完整！');
        }
      });
    }

    const expBtn = root.querySelector('#btn-export-save');
    if (expBtn) {
      expBtn.addEventListener('click', () => {
        const blob = new Blob([SI.State.exportJSON()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `star-island-save-day${SI.State.data.dayCount}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast('📤 已下载存档与学习报告 JSON！');
      });
    }

    const impBtn = root.querySelector('#btn-import-save');
    const impInp = root.querySelector('#import-file-input');
    if (impBtn && impInp) {
      impBtn.addEventListener('click', () => impInp.click());
      impInp.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            SI.State.importJSON(reader.result);
            toast('✅ 存档导入成功！');
            updateHUD();
            openParentDashboard('report');
          } catch (err) {
            toast('❌ 存档文件格式不正确');
          }
        };
        reader.readAsText(file);
      });
    }

    root.querySelectorAll('.pquiz-speak').forEach((btn) => {
      btn.addEventListener('click', () => SI.Audio.speak(btn.dataset.en, { rate: 0.78 }));
    });
    const gradeBtn = root.querySelector('#btn-grade-pquiz');
    if (gradeBtn) {
      gradeBtn.addEventListener('click', () => {
        const norm = (s) => (s || '').trim().toLowerCase().replace(/[.?!。？！]/g, '').replace(/\s+/g, ' ');
        let okCount = 0;
        const rows = root.querySelectorAll('.pquiz-row');
        rows.forEach((row) => {
          const tid = row.dataset.tid;
          const ans = norm(row.dataset.ans);
          const alts = (row.dataset.alt || '').split('|').filter(Boolean).map(norm);
          const val = norm(row.querySelector('.pquiz-inp').value);
          const ok = val === ans || alts.includes(val);
          if (ok) okCount += 1;
          SI.Learning.recordTeacherItem(tid, ok, SI.State.data.dayCount, true);
          row.querySelector('.pquiz-res').innerHTML = ok ? '✅ 正确' : `❌ 应为 <b>${row.dataset.ans}</b>`;
        });
        SI.State.save();
        toast(`默写批改完成：${okCount} / ${rows.length} 正确，已同步写入85条档案！`, 3500);
      });
    }
  }

  // Wire static dialogue & modal buttons
  function initUIListeners() {
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    });
    document.getElementById('btn-dialogue-next').addEventListener('click', () => {
      SI.Audio.playSfx('click');
      showNextDialogueLine();
    });
    document.getElementById('btn-dialogue-close').addEventListener('click', () => {
      SI.Audio.playSfx('click');
      closeDialogue();
    });
    document.getElementById('btn-dialogue-speak').addEventListener('click', () => {
      if (currentLine) SI.Audio.speak(currentLine.speakText || currentLine.en);
    });
    document.getElementById('btn-dialogue-slow').addEventListener('click', () => {
      if (currentLine) SI.Audio.speak(currentLine.speakText || currentLine.en, { rate: 0.7 });
    });
    document.getElementById('btn-dialogue-zh-toggle').addEventListener('click', () => {
      showDialogueZh = !showDialogueZh;
      document.getElementById('dialogue-zh').classList.toggle('hidden', !showDialogueZh);
    });
  }

  function openKidGuideModal() {
    const html = `
      <div class="kid-guide-modal">
        <div class="kg-cards">
          <div class="kg-card"><span>👆</span><b>点哪走哪</b><p>在 iPad/电脑上直接点地面、人物、门口或木材，人物会自动绕路走过去！</p></div>
          <div class="kg-card"><span>🧭</span><b>看金色箭头</b><p>每一步都有发光的金色指引路标和顶部任务条，<b>点一下就自动带你去下一步</b>！</p></div>
          <div class="kg-card"><span>⚡</span><b>蓝色 Ⓑ 放技能</b><p>劈开宝箱树枝、一键扫餐厅灰尘、砸石头拿双倍、发金色流星找宝藏！</p></div>
          <div class="kg-card"><span>🚪</span><b>进屋与出门</b><p>小木屋、餐厅、瀑布水帘洞、星光矿洞都能亲自走进去，点左上角【走出外面】随时出来！</p></div>
          <div class="kg-card"><span>🔊</span><b>点英文听读</b><p>带黄底的英文单词都可以直接点着听发音，答错不扣金币，随便多试！</p></div>
          <div class="kg-card"><span>🌈</span><b>隐藏精灵彩蛋</b><p>小木屋大床可切<b>雨天</b>去码头找蓝青蛙、切<b>夜晚</b>去森林找猫头鹰！</p></div>
        </div>
      </div>
    `;
    openModal('❓ 星星岛小玩家 10 秒上手指南', '❓', html);
  }

  SI.UI = {
    initUIListeners,
    toast,
    openModal,
    closeModal,
    isModalOpen,
    isDialogueOpen,
    startDialogue,
    closeDialogue,
    updateHUD,
    showZoneBanner,
    openBagModal,
    openSpiritsModal,
    openShopModal,
    openMapModal,
    openQuestsModal,
    openWordBookModal,
    openAudioSettingsModal,
    openKidGuideModal,
    openParentGate
  };
})(window.StarIsland);
