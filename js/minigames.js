/**
 * Interactive Mini-Games & Educational Gameplay Loops
 * - Starter Egg Hatching
 * - First Kitchen (Drag/Tap Feed Hungry Spirit)
 * - Abandoned Restaurant Cleaning & Naming
 * - Interactive Restaurant Cooking (Pick -> Chop -> Fire Control -> Bonus Order -> Day Summary)
 * - Botany Transparent Observation Pot (Magnifying Glass on seed/root/stem/leaf/flower)
 * - Ancient Stone Gate & Calendar Adaptive Spelling Puzzle
 * - Fishing Pier Casting & Reel Mini-Game
 * - Light Spirit Adventure Combat (Normal Attack + Optional English Super-Skill!)
 * - My Home Free Room Decorator & Rest/Weather Control
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Helper to make words in a sentence clickable for pronunciation
  function renderClickableSentence(sentence) {
    return sentence
      .split(/(\s+)/)
      .map((part) => {
        if (/^\s+$/.test(part)) return part;
        const info = SI.Curriculum.lookupWord(part);
        if (info) {
          const tip = `${info.en}: ${info.zh}`;
          return `<span class="word-chip" data-speak="${info.en}" data-word-id="${info.id || ''}" title="${tip}">${part}</span>`;
        }
        return `<span class="word-plain" data-speak="${part.replace(/[^a-zA-Z']/g, '')}">${part}</span>`;
      })
      .join('');
  }

  function bindWordChips(container) {
    container.querySelectorAll('.word-chip, .word-plain').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const word = el.dataset.speak;
        const wid = el.dataset.wordId;
        if (word) SI.Audio.speak(word, { rate: 0.84 });
        if (wid) SI.Learning.recordExposure(wid, SI.State.data.dayCount);
        el.classList.add('word-pop');
        setTimeout(() => el.classList.remove('word-pop'), 320);
        if (el.title) SI.UI.toast(`🔊 ${el.title}`, 1800);
      });
    });
  }

  // =========================================================================
  // 1. STARTER EGG SELECTION & HATCHING
  // =========================================================================
  function openStarterEggModal(preselectId, onHatched) {
    const starters = ['star_cat', 'rock_bear', 'wind_rabbit'];
    let selected = preselectId || 'star_cat';

    function render() {
      const def = SI.SPIRITS_DB[selected];
      SI.Learning.recordExposure(def.traitWord, SI.State.data.dayCount);
      SI.Audio.speak(def.introEn, { rate: 0.86 });

      const html = `
        <div class="egg-modal">
          <p class="modal-lead">点击每一颗发光的精灵蛋，听听它们会说什么吧！（其他两只以后也能在岛上遇到哦）</p>
          <div class="egg-cards">
            ${starters.map((id) => {
              const s = SI.SPIRITS_DB[id];
              return `
                <button class="egg-card ${selected === id ? 'selected' : ''}" data-id="${id}">
                  <div class="egg-emoji-glow">${s.emoji}</div>
                  <div class="egg-name">${s.stages[0]}</div>
                  <div class="egg-trait-badge">${s.traitWord} · ${s.traitZh}</div>
                  <div class="egg-skill-mini">技能：${s.skillName}</div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="egg-speech-panel">
            <div class="egg-speech-en">${renderClickableSentence(def.introEn)}</div>
            <div class="egg-speech-zh">${def.introZh}</div>
            <button class="btn-mini" id="btn-egg-replay">🔊 再听一次</button>
          </div>

          <div class="egg-name-row">
            <label for="starter-nickname">给你的精灵取个名字：</label>
            <input id="starter-nickname" class="text-input" type="text" value="${def.stages[0]}" maxlength="10" />
            <button class="btn-primary" id="btn-hatch-egg">✨ 孵化这颗精灵蛋！</button>
          </div>
        </div>
      `;

      SI.UI.openModal('🥚 精灵大树的神秘蛋', '🌳', html);
      const root = document.getElementById('modal-content');
      bindWordChips(root);

      root.querySelectorAll('.egg-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          SI.Audio.playSfx('click');
          selected = btn.dataset.id;
          render();
        });
      });

      root.querySelector('#btn-egg-replay').addEventListener('click', () => {
        SI.Audio.speak(def.introEn, { rate: 0.84 });
      });

      root.querySelector('#btn-hatch-egg').addEventListener('click', () => {
        const nick = (root.querySelector('#starter-nickname').value || '').trim() || def.stages[0];
        SI.Audio.playSfx('hatch');
        root.innerHTML = `
          <div class="hatch-celebration">
            <div class="hatch-egg-anim">${def.emoji}</div>
            <h3>🎉 破壳成功！${nick} 加入了你的冒险！</h3>
            <p class="hatch-sub">${def.introEn}</p>
            <p>它从现在开始会一直跟在你身后一起探索星星岛！</p>
            <button class="btn-primary btn-lg" id="btn-hatch-done">出发吧！🌟</button>
          </div>
        `;
        SI.Audio.speak(`Hello! ${def.introEn}`, { rate: 0.88 });
        root.querySelector('#btn-hatch-done').addEventListener('click', () => {
          SI.State.addSpirit(selected, nick);
          SI.State.data.flags.starterPicked = true;
          SI.State.addPlayerXp(25);
          SI.Learning.stats.tasksCompleted += 1;
          SI.State.save();
          SI.UI.closeModal();
          if (onHatched) onHatched(selected);
        });
      });
    }

    render();
  }

  // =========================================================================
  // 2. FIRST KITCHEN — FEED HUNGRY SPIRIT (Drag & Drop + Tap Support)
  // =========================================================================
  function openFirstKitchen(onDone) {
    const sp = SI.State.getActiveSpirit();
    const spDef = sp ? SI.SPIRITS_DB[sp.id] : SI.SPIRITS_DB.star_cat;
    const isFirstTime = !SI.State.data.flags.firstSpiritFed;
    const targetWordId = isFirstTime ? 'rice' : SI.Learning.pickPracticeWords(['beef', 'rice', 'bread', 'milk'], 1, 'listening')[0];
    const targetWord = SI.Curriculum.WORD_BY_ID[targetWordId];
    const items = shuffle(['beef', 'rice', 'bread', 'milk']);
    let attempts = 0;
    let usedHint = false;

    const orderSentence = `I'd like some ${targetWord.en}.`;
    SI.Learning.recordExposure(targetWordId, SI.State.data.dayCount);

    const html = `
      <div class="kitchen-game">
        <div class="kitchen-request-bar">
          <div class="kitchen-spirit-avatar">${spDef.emoji}</div>
          <div class="kitchen-bubble">
            <div class="kitchen-en">${renderClickableSentence(orderSentence)}</div>
            <div class="kitchen-zh" id="kitchen-zh">${isFirstTime ? `我想吃一些${targetWord.zh}。` : '（点击喇叭听发音，或点"中文提示"）'}</div>
          </div>
          <div class="kitchen-audio-btns">
            <button class="btn-mini" id="btn-k-speak">🔊 听语音</button>
            <button class="btn-mini" id="btn-k-hint">💡 提示</button>
          </div>
        </div>

        <p class="modal-lead">点击食材可听读音；<strong>拖动</strong>（或双击）正确的食物放入烹饪锅喂给小精灵！</p>

        <div class="ingredient-shelf" id="k-shelf">
          ${items.map((id) => {
            const w = SI.Curriculum.WORD_BY_ID[id];
            const sc = isFirstTime ? { showZh: true, showImage: true } : SI.Learning.getScaffold(id);
            return `
              <div class="ing-card" draggable="true" data-id="${id}">
                <div class="ing-icon">${sc.showImage ? w.icon : '❓'}</div>
                <div class="ing-en">${w.en}</div>
                <div class="ing-zh">${sc.showZh ? w.zh : ''}</div>
                <button class="ing-feed-btn" data-feed="${id}">放进锅里 🍲</button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="cooking-pot-zone" id="k-pot">
          <div class="pot-icon">🍲</div>
          <div class="pot-label" id="k-pot-status">把食物拖到这里，或点击卡片下方的“放进锅里”</div>
        </div>
      </div>
    `;

    SI.UI.openModal('🍳 我的第一间厨房', '🍳', html);
    const root = document.getElementById('modal-content');
    bindWordChips(root);
    SI.Audio.speak(orderSentence, { rate: 0.85 });

    const pot = root.querySelector('#k-pot');
    const potStatus = root.querySelector('#k-pot-status');

    function handleServe(wordId) {
      attempts += 1;
      if (wordId === targetWordId) {
        SI.Audio.playSfx('sparkle');
        SI.Learning.recordAttempt(targetWordId, 'listening', true, { firstTry: attempts === 1, usedHint, gameDay: SI.State.data.dayCount });
        SI.Learning.recordAttempt(targetWordId, 'reading', true, { firstTry: attempts === 1, usedHint, gameDay: SI.State.data.dayCount });
        SI.Learning.stats.tasksCompleted += 1;
        SI.State.data.flags.firstSpiritFed = true;
        const lvRes = SI.State.addSpiritXp(sp?.id, 25, 15);
        SI.State.addPlayerXp(20);
        SI.Audio.speak(`Yummy! Thank you! Delicious ${targetWord.en}!`, { rate: 0.88 });

        pot.classList.add('pot-success');
        potStatus.innerHTML = `🎉 太棒了！${spDef.emoji} 开心地吃完了 <b>${targetWord.en} (${targetWord.zh})</b>！<br>解锁了精灵技能【${spDef.skillName}】，亲密度 +15！`;
        setTimeout(() => {
          SI.UI.closeModal();
          if (lvRes.evolved) SI.UI.toast(`✨ 你的精灵进化成了 ${lvRes.newStageName}！`, 4000);
          if (onDone) onDone();
        }, 1900);
      } else {
        SI.Audio.playSfx('wrong');
        SI.Learning.recordAttempt(targetWordId, 'listening', false, { firstTry: false, usedHint, gameDay: SI.State.data.dayCount });
        const picked = SI.Curriculum.WORD_BY_ID[wordId];
        pot.classList.add('pot-shake');
        setTimeout(() => pot.classList.remove('pot-shake'), 450);
        potStatus.innerHTML = `${spDef.emoji} 闻了闻 <b>${picked.en}</b>，摇了摇头："<b>${targetWord.en}, please!</b>"`;
        SI.Audio.speak(`${targetWord.en}, please!`, { rate: 0.82 });
      }
    }

    root.querySelector('#btn-k-speak').addEventListener('click', () => SI.Audio.speak(orderSentence, { rate: 0.82 }));
    root.querySelector('#btn-k-hint').addEventListener('click', () => {
      usedHint = true;
      root.querySelector('#kitchen-zh').textContent = `💡 中文提示：我想要一些 ${targetWord.zh} (${targetWord.icon} ${targetWord.en})`;
      SI.Audio.speak(targetWord.en, { rate: 0.78 });
    });

    // Click card to hear pronunciation, drag to pot OR click quick button
    root.querySelectorAll('.ing-card').forEach((card) => {
      const id = card.dataset.id;
      const w = SI.Curriculum.WORD_BY_ID[id];
      card.addEventListener('click', () => {
        SI.Audio.speak(w.en);
        SI.Learning.recordExposure(id, SI.State.data.dayCount);
      });
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', id);
      });
    });

    root.querySelectorAll('.ing-feed-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleServe(btn.dataset.feed);
      });
    });

    pot.addEventListener('dragover', (e) => {
      e.preventDefault();
      pot.classList.add('pot-hover');
    });
    pot.addEventListener('dragleave', () => pot.classList.remove('pot-hover'));
    pot.addEventListener('drop', (e) => {
      e.preventDefault();
      pot.classList.remove('pot-hover');
      const id = e.dataTransfer.getData('text/plain');
      if (id) handleServe(id);
    });
  }

  // =========================================================================
  // 3. ABANDONED RESTAURANT CLEANING & NAMING
  // =========================================================================
  function openRestaurantClean(onDone) {
    const tasks = [
      { id: 'dust', icon: '🧹', label: '擦掉餐桌灰尘', en: 'Clean the table', done: false },
      { id: 'web', icon: '🕸️', label: '清除墙角蜘蛛网', en: 'Clear cobwebs', done: false },
      { id: 'chair', icon: '🪑', label: '摆整齐桌椅', en: 'Move the chairs', done: false },
      { id: 'stove', icon: '🔥', label: '修理旧炉灶', en: 'Fix the stove', done: false },
      { id: 'plate', icon: '🍽️', label: '摆上漂亮餐盘', en: 'Set the plates', done: false }
    ];

    function render() {
      const allDone = tasks.every((t) => t.done);
      const html = `
        <div class="clean-game">
          <p class="modal-lead">用生锈的钥匙打开了废弃餐厅！点击下方每一处杂乱，把你的第一家餐厅打扫得亮晶晶吧！</p>
          <div class="clean-grid">
            ${tasks.map((t) => `
              <button class="clean-tile ${t.done ? 'cleaned' : ''}" data-id="${t.id}">
                <div class="clean-icon">${t.done ? '✨' : t.icon}</div>
                <div class="clean-zh">${t.done ? '已完成！' : t.label}</div>
                <div class="clean-en">${t.en}</div>
              </button>
            `).join('')}
          </div>
          ${allDone ? `
            <div class="clean-finish-box">
              <h3>🎉 餐厅焕然一新！给你的餐厅取个响亮的名字吧：</h3>
              <div class="egg-name-row">
                <input id="rest-name-input" class="text-input" type="text" value="${SI.State.data.restaurant.name}" maxlength="12" />
                <button class="btn-primary btn-lg" id="btn-open-rest">🎊 正式开业！</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
      SI.UI.openModal('🏚️ 打扫你的第一家餐厅', '🧹', html);
      const root = document.getElementById('modal-content');

      root.querySelectorAll('.clean-tile').forEach((btn) => {
        btn.addEventListener('click', () => {
          const t = tasks.find((x) => x.id === btn.dataset.id);
          if (t && !t.done) {
            t.done = true;
            SI.Audio.playSfx('sparkle');
            SI.Audio.speak(t.en, { rate: 0.9 });
            render();
          }
        });
      });

      const openBtn = root.querySelector('#btn-open-rest');
      if (openBtn) {
        openBtn.addEventListener('click', () => {
          const nm = (root.querySelector('#rest-name-input').value || '').trim() || '星星小餐厅';
          SI.State.data.restaurant.name = nm;
          SI.State.data.restaurant.cleaned = true;
          SI.State.data.restaurant.unlocked = true;
          SI.State.data.flags.restaurantOpened = true;
          SI.State.unlockLetter('letter_festival');
          SI.State.addPlayerXp(30);
          SI.Learning.stats.tasksCompleted += 1;
          SI.State.save();
          SI.Audio.playSfx('fanfare');
          SI.UI.closeModal();
          if (onDone) onDone();
        });
      }
    }
    render();
  }

  // =========================================================================
  // 4. INTERACTIVE RESTAURANT SERVICE & COOKING GAME
  // =========================================================================
  function openRestaurantService(onFinished) {
    const rest = SI.State.data.restaurant;
    const guestsPool = [
      { id: 'bear', emoji: '🐻', name: '胖胖小熊', fav: 'beef_rice', bonusWord: 'ice_cream', bonusEn: 'Can I have some ice cream?', bonusZh: '我可以来一点冰激淋吗？(Sure.)' },
      { id: 'rabbit', emoji: '🐰', name: '白兔小姐', fav: 'burger_tea', bonusWord: 'tea', bonusEn: 'Can I have some tea?', bonusZh: '我可以来一点茶吗？(Sure.)' },
      { id: 'panda', emoji: '🐼', name: '神秘美食熊猫', fav: 'panda_dumplings', bonusWord: 'ice_cream', bonusEn: 'Can I have some ice cream?', bonusZh: '我可以来一点冰激淋吗？(Sure.)', isPanda: true },
      { id: 'owl', emoji: '🦉', name: '猫头鹰博士', fav: 'chicken_soup', bonusWord: 'hamburger', bonusEn: 'Can I have a hamburger?', bonusZh: '我可以来一个汉堡包吗？(Sure.)' }
    ];

    // Pick 3 customers for today's shift
    const availableRecipes = SI.RECIPES.filter((r) => r.unlockLv <= rest.level);
    const shiftGuests = [];
    for (let i = 0; i < 3; i++) {
      let g = guestsPool[i % guestsPool.length];
      if (i === 2 && rest.totalServed >= 4 && !SI.State.hasSpirit('bamboo_panda')) {
        g = guestsPool[4]; // Special Panda guest!
      }
      const recipe = availableRecipes.find((r) => r.id === g.fav) || availableRecipes[Math.floor(Math.random() * availableRecipes.length)];
      shiftGuests.push({ guest: g, recipe });
    }

    let guestIdx = 0;
    let totalCoins = 0;
    let totalStars = 0;
    let dishesMade = 0;
    let heatRaf = null;

    function cleanup() {
      if (heatRaf) cancelAnimationFrame(heatRaf);
      heatRaf = null;
    }

    function startGuest() {
      cleanup();
      if (guestIdx >= shiftGuests.length) {
        showSummary();
        return;
      }

      const { guest, recipe } = shiftGuests[guestIdx];
      const needed = recipe.ingredients.slice();
      const picked = [];
      let wrongCount = 0;
      let usedHint = false;
      const orderEn = `I'd like some ${recipe.enPhrase}.`;
      const orderZh = `我想要一些 ${recipe.ingredients.map((id) => SI.Curriculum.WORD_BY_ID[id]?.zh).join('和')}。`;
      needed.forEach((id) => SI.Learning.recordExposure(id, SI.State.data.dayCount));

      // Distractor foods
      const allFoodIds = ['beef', 'rice', 'bread', 'milk', 'chicken', 'soup', 'ice_cream', 'vegetables', 'fruit', 'hamburger', 'tea', 'dumplings', 'sandwich', 'salad'];
      const shelfIds = shuffle([
        ...needed,
        ...shuffle(allFoodIds.filter((x) => !needed.includes(x))).slice(0, Math.max(4, 6 - needed.length))
      ]);

      function renderPickStep() {
        const html = `
          <div class="rest-shift">
            <div class="rest-topbar">
              <span>客人 ${guestIdx + 1} / ${shiftGuests.length}</span>
              <span>今日收入：🪙 ${totalCoins}</span>
              <span>餐厅 Lv.${rest.level}</span>
            </div>

            <div class="kitchen-request-bar">
              <div class="kitchen-spirit-avatar">${guest.emoji}</div>
              <div class="kitchen-bubble">
                <div class="guest-name-tag">${guest.name} 点单：</div>
                <div class="kitchen-en">${renderClickableSentence(orderEn)}</div>
                <div class="kitchen-zh" id="r-zh">${rest.totalServed < 2 ? orderZh : '（点击单词或喇叭重听，语音播放时不会扣时间哦）'}</div>
              </div>
              <div class="kitchen-audio-btns">
                <button class="btn-mini" id="btn-r-speak">🔊 重听</button>
                <button class="btn-mini" id="btn-r-hint">💡 提示</button>
              </div>
            </div>

            <div class="selected-tray">
              已选食材 (${picked.length}/${needed.length})：
              ${picked.length ? picked.map((id) => `<span class="tray-pill">${SI.Curriculum.WORD_BY_ID[id].icon} ${SI.Curriculum.WORD_BY_ID[id].en}</span>`).join('') : '<span class="muted">请从下方选择正确食材</span>'}
            </div>

            <div class="ingredient-shelf compact">
              ${shelfIds.map((id) => {
                const w = SI.Curriculum.WORD_BY_ID[id];
                const sc = SI.Learning.getScaffold(id);
                const chosen = picked.includes(id);
                return `
                  <button class="ing-card ${chosen ? 'chosen' : ''}" data-id="${id}">
                    <div class="ing-icon">${sc.showImage ? w.icon : '🍽️'}</div>
                    <div class="ing-en">${w.en}</div>
                    <div class="ing-zh">${sc.showZh ? w.zh : ''}</div>
                  </button>
                `;
              }).join('')}
            </div>
            <div id="r-feedback" class="r-feedback"></div>
          </div>
        `;
        SI.UI.openModal(`🍳 ${rest.name} · 点餐选材`, '🍳', html, cleanup);
        const root = document.getElementById('modal-content');
        bindWordChips(root);

        root.querySelector('#btn-r-speak').addEventListener('click', () => SI.Audio.speak(orderEn, { rate: 0.84 }));
        root.querySelector('#btn-r-hint').addEventListener('click', () => {
          usedHint = true;
          root.querySelector('#r-zh').textContent = `💡 ${orderZh}`;
          SI.Audio.speak(orderEn, { rate: 0.78 });
        });

        root.querySelectorAll('.ing-card').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.id;
            const w = SI.Curriculum.WORD_BY_ID[id];
            if (picked.includes(id)) return;
            if (needed.includes(id)) {
              picked.push(id);
              SI.Audio.speak(w.en);
              SI.Learning.recordAttempt(id, 'listening', true, { firstTry: wrongCount === 0, usedHint, gameDay: SI.State.data.dayCount });
              if (picked.length === needed.length) {
                setTimeout(() => startChopAndCookStep(guest, recipe, wrongCount === 0), 450);
              } else {
                renderPickStep();
              }
            } else {
              wrongCount += 1;
              SI.Audio.playSfx('wrong');
              SI.Audio.speak(`Not ${w.en}. ${orderEn}`);
              needed.forEach((nid) => SI.Learning.recordAttempt(nid, 'listening', false, { firstTry: false, usedHint, gameDay: SI.State.data.dayCount }));
              root.querySelector('#r-feedback').innerHTML = `${guest.emoji} 摆摆手："Not ${w.en}! ${orderEn}"（再试试看！）`;
            }
          });
        });
      }

      SI.Audio.speak(orderEn, { rate: 0.85 });
      renderPickStep();
    }

    // Step 2 & 3: Tactile Slicing + Timing Heat Gauge!
    function startChopAndCookStep(guest, recipe, firstTryOrder) {
      let chops = 0;
      const targetChops = 4;
      let needle = 0;
      let dir = 1;
      const hasFlameFox = SI.State.hasSpirit('flame_fox');
      const greenMin = hasFlameFox ? 30 : 38;
      const greenMax = hasFlameFox ? 70 : 62;

      const html = `
        <div class="cook-stage">
          <h3>🔪 第一步：快速切配食材 (${recipe.icon} ${recipe.nameZh})</h3>
          <div class="chopping-board" id="chop-board">
            <div class="chop-items">${recipe.ingredients.map((id) => SI.Curriculum.WORD_BY_ID[id].icon).join(' ')}</div>
            <div class="chop-hint" id="chop-hint">快速点击或滑动切菜板！(${chops}/${targetChops})</div>
            <div class="progress-track"><div class="progress-fill" id="chop-fill" style="width:0%"></div></div>
          </div>

          <div class="heat-panel locked" id="heat-panel">
            <h3>🔥 第二步：掌控火候！指针进入绿色区域时点击“出锅”</h3>
            <div class="heat-bar">
              <div class="heat-green" style="left:${greenMin}%;width:${greenMax - greenMin}%"></div>
              <div class="heat-needle" id="heat-needle" style="left:0%"></div>
            </div>
            <button class="btn-primary btn-lg" id="btn-stop-heat" disabled>🍲 完美出锅！</button>
          </div>
        </div>
      `;
      SI.UI.openModal(`🍳 烹饪中：${recipe.nameZh}`, '🔥', html, cleanup);
      const root = document.getElementById('modal-content');
      const board = root.querySelector('#chop-board');
      const chopFill = root.querySelector('#chop-fill');
      const chopHint = root.querySelector('#chop-hint');
      const heatPanel = root.querySelector('#heat-panel');
      const stopBtn = root.querySelector('#btn-stop-heat');
      const needleEl = root.querySelector('#heat-needle');

      function doChop() {
        if (chops >= targetChops) return;
        chops += 1;
        SI.Audio.playSfx('chop');
        board.classList.add('board-bounce');
        setTimeout(() => board.classList.remove('board-bounce'), 140);
        chopFill.style.width = `${(chops / targetChops) * 100}%`;
        chopHint.textContent = chops >= targetChops ? '✅ 切好啦！快掌控下面的火候吧！' : `继续切！(${chops}/${targetChops})`;
        if (chops >= targetChops) {
          heatPanel.classList.remove('locked');
          stopBtn.disabled = false;
          startHeatLoop();
        }
      }

      board.addEventListener('click', doChop);
      board.addEventListener('touchstart', (e) => { e.preventDefault(); doChop(); });

      function startHeatLoop() {
        let last = performance.now();
        const tick = (now) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          if (!SI.Audio.isSpeaking) {
            needle += dir * dt * 88;
            if (needle >= 100) { needle = 100; dir = -1; }
            if (needle <= 0) { needle = 0; dir = 1; }
            needleEl.style.left = needle + '%';
          }
          heatRaf = requestAnimationFrame(tick);
        };
        heatRaf = requestAnimationFrame(tick);
      }

      stopBtn.addEventListener('click', () => {
        cleanup();
        const perfect = needle >= greenMin && needle <= greenMax;
        SI.Audio.playSfx(perfect ? 'sparkle' : 'sizzle');
        const tipBonus = (perfect ? 12 : 4) + (SI.State.hasSpirit('bamboo_panda') ? 10 : 0) + (hasFlameFox ? 8 : 0);
        const earned = recipe.basePrice + tipBonus;
        totalCoins += earned;
        totalStars += perfect ? 5 : 4;
        dishesMade += 1;
        startBonusOrderStep(guest, recipe, earned, perfect);
      });
    }

    // Step 4: Quick Bonus Fridge / Dialogue Follow-up ("Can I have some ice cream?")
    function startBonusOrderStep(guest, recipe, earned, perfect) {
      const targetId = guest.bonusWord;
      const targetW = SI.Curriculum.WORD_BY_ID[targetId];
      const options = shuffle([targetId, 'milk', 'tea', 'sandwich', 'ice_cream'].filter((v, i, a) => a.indexOf(v) === i)).slice(0, 4);
      if (!options.includes(targetId)) options[0] = targetId;
      let tries = 0;

      const html = `
        <div class="bonus-order">
          <div class="dish-served-banner">
            ${recipe.icon} ${perfect ? '🌟 完美火候！' : '👍 美味出锅！'} ${guest.emoji} ${guest.name} 吃得超开心，付了 <b>+${earned} 金币</b>！
          </div>
          <div class="kitchen-request-bar">
            <div class="kitchen-spirit-avatar">${guest.emoji}</div>
            <div class="kitchen-bubble">
              <div class="guest-name-tag">客人离开前又加点了一份：</div>
              <div class="kitchen-en">${renderClickableSentence(guest.bonusEn)}</div>
              <div class="kitchen-zh">${guest.bonusZh}</div>
            </div>
            <button class="btn-mini" id="btn-b-speak">🔊 听语音</button>
          </div>
          <p class="modal-lead">打开冰箱，取出客人想要的加点吧！</p>
          <div class="fridge-grid">
            ${shuffle(options).map((id) => {
              const w = SI.Curriculum.WORD_BY_ID[id];
              return `<button class="fridge-item" data-id="${id}"><span class="fi-icon">${w.icon}</span><span>${w.en}</span></button>`;
            }).join('')}
          </div>
        </div>
      `;
      SI.UI.openModal('🧊 餐厅冰箱加点', '🍦', html);
      const root = document.getElementById('modal-content');
      bindWordChips(root);
      SI.Audio.speak(guest.bonusEn, { rate: 0.86 });

      root.querySelector('#btn-b-speak').addEventListener('click', () => SI.Audio.speak(guest.bonusEn, { rate: 0.84 }));
      root.querySelectorAll('.fridge-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          tries += 1;
          const id = btn.dataset.id;
          if (id === targetId) {
            SI.Audio.playSfx('coin');
            SI.Learning.recordAttempt(targetId, 'sentence', true, { firstTry: tries === 1, gameDay: SI.State.data.dayCount });
            totalCoins += 15;
            dishesMade += 1;
            if (guest.isPanda && !SI.State.hasSpirit('bamboo_panda')) {
              SI.State.addSpirit('bamboo_panda', '竹叶熊猫');
              SI.UI.toast('🐼 神秘美食熊猫爱上了你的手艺，加入成为你的精灵伙伴！', 4500);
            }
            guestIdx += 1;
            startGuest();
          } else {
            SI.Audio.playSfx('wrong');
            SI.Learning.recordAttempt(targetId, 'sentence', false, { firstTry: false, gameDay: SI.State.data.dayCount });
            SI.Audio.speak(`${targetW.en}, please!`, { rate: 0.85 });
            btn.classList.add('pot-shake');
            setTimeout(() => btn.classList.remove('pot-shake'), 400);
          }
        });
      });
    }

    function showSummary() {
      cleanup();
      rest.totalServed += shiftGuests.length;
      rest.totalDishes += dishesMade;
      SI.State.addCoins(totalCoins);
      SI.State.addPlayerXp(35);
      SI.Learning.stats.tasksCompleted += 1;

      // Upgrade restaurant level naturally!
      let newRecipeMsg = '';
      if (rest.totalServed >= 3 && rest.level < 2) {
        rest.level = 2;
        newRecipeMsg = '🥗 解锁新食谱：鲜蔬果沙拉 & 星星汉堡餐！（餐厅升至 Lv.2）';
      } else if (rest.totalServed >= 6 && rest.level < 3) {
        rest.level = 3;
        newRecipeMsg = '🥟 解锁新食谱：竹香饺子宴 & 鲜鱼三明治！（餐厅升至 Lv.3）';
      } else if (rest.totalServed >= 10 && rest.level < 4) {
        rest.level = 4;
        newRecipeMsg = '✨ 餐厅升至 Lv.4！精灵助手来帮忙啦！';
      }

      // Flame Fox unlock after 5 total customers!
      let spiritUnlock = '';
      if (rest.totalServed >= 5 && !SI.State.hasSpirit('flame_fox')) {
        SI.State.addSpirit('flame_fox', '火焰狐');
        spiritUnlock = '🦊 新精灵加入：【火焰狐】被香味吸引加入了你的队伍！';
      }

      const activeSp = SI.State.getActiveSpirit();
      const lvRes = SI.State.addSpiritXp(activeSp?.id, 28, 15);
      const avgStar = Math.round(totalStars / shiftGuests.length);
      const starsStr = '★'.repeat(avgStar) + '☆'.repeat(5 - avgStar);

      const html = `
        <div class="day-summary-card">
          <h3>⭐ 今日营业结束 · ${rest.name}</h3>
          <div class="summary-rows">
            <div class="sum-row"><span>接待客人</span><b>${shiftGuests.length} 位</b></div>
            <div class="sum-row"><span>制作美食</span><b>${dishesMade} 份</b></div>
            <div class="sum-row"><span>营业收入</span><b class="gold-text">+${totalCoins} 金币 🪙</b></div>
            <div class="sum-row"><span>顾客满意度</span><b class="star-text">${starsStr}</b></div>
            <div class="sum-row"><span>精灵亲密度</span><b>+15 💖 ${lvRes.evolved ? '🎉 进化啦！' : ''}</b></div>
          </div>
          ${newRecipeMsg ? `<div class="unlock-banner">🎁 ${newRecipeMsg}</div>` : ''}
          ${spiritUnlock ? `<div class="unlock-banner">${spiritUnlock}</div>` : ''}
          <button class="btn-primary btn-lg" id="btn-sum-done">收好金币，继续冒险！</button>
        </div>
      `;
      SI.Audio.playSfx('fanfare');
      SI.UI.openModal('⭐ 今日营业结算', '🍳', html);
      document.getElementById('btn-sum-done').addEventListener('click', () => {
        SI.State.save();
        SI.UI.closeModal();
        if (onFinished) onFinished();
      });
    }

    startGuest();
  }

  // =========================================================================
  // 5. BOTANY TRANSPARENT OBSERVATION POT (Unit 5 Plants: seed/root/stem/leaf/flower)
  // =========================================================================
  function openBotanyLab(onDone) {
    const parts = [
      { id: 'flower', x: 50, y: 14, icon: '🌻', en: 'flower', zh: '花', fact: 'Flowers attract bees and make seeds!' },
      { id: 'leaf', x: 28, y: 36, icon: '🍃', en: 'leaf', zh: '叶子', fact: 'Leaves use sunlight to make food for the plant!' },
      { id: 'stem', x: 52, y: 46, icon: '🌿', en: 'stem', zh: '茎', fact: 'The stem carries water up from the roots!' },
      { id: 'root', x: 46, y: 74, icon: '🌱', en: 'root', zh: '根', fact: 'Roots grow underground and drink water!' },
      { id: 'seed', x: 64, y: 84, icon: '🌰', en: 'seed', zh: '种子', fact: 'A tiny seed can grow into a big plant!' }
    ];

    let activePart = parts[0];

    function render() {
      const inspected = SI.State.data.botanyInspected;
      const html = `
        <div class="botany-lab">
          <p class="modal-lead">用放大镜 🔍 点击透明花盆中植物的不同部位，听读英文并探索植物如何生长！(${inspected.length}/5)</p>
          <div class="botany-stage">
            <div class="botany-pot-visual">
              <div class="pot-sky"></div>
              <div class="pot-soil"></div>
              <div class="plant-trunk"></div>
              ${parts.map((p) => `
                <button class="plant-hotspot ${activePart.id === p.id ? 'active' : ''} ${inspected.includes(p.id) ? 'done' : ''}"
                  style="left:${p.x}%;top:${p.y}%" data-id="${p.id}">
                  <span>${p.icon}</span>
                  <small>${p.en}</small>
                </button>
              `).join('')}
            </div>

            <div class="botany-info-card">
              <div class="botany-big-icon">${activePart.icon}</div>
              <div class="botany-word-en">${activePart.en} <button class="btn-mini" id="btn-bot-speak">🔊</button></div>
              <div class="botany-word-zh">${activePart.zh} · ${SI.Curriculum.WORD_BY_ID[activePart.id]?.phonetic || ''}</div>
              <p class="botany-fact">${activePart.fact}</p>
              ${inspected.length >= 5 ? `<div class="unlock-banner">🎉 你已经认识了全部 5 个植物部位！获得 35 金币 + 2 颗神秘种子！</div>` : ''}
            </div>
          </div>
        </div>
      `;

      SI.UI.openModal('🔍 透明植物观察盆 · Plant Lab', '🌱', html);
      const root = document.getElementById('modal-content');

      root.querySelector('#btn-bot-speak').addEventListener('click', () => {
        SI.Audio.speak(activePart.en, { rate: 0.82 });
      });

      root.querySelectorAll('.plant-hotspot').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = parts.find((x) => x.id === btn.dataset.id);
          if (!p) return;
          activePart = p;
          SI.Audio.playSfx('click');
          SI.Audio.speak(p.en, { rate: 0.84 });
          SI.Learning.recordExposure(p.id, SI.State.data.dayCount);
          SI.Learning.recordAttempt(p.id, 'reading', true, { firstTry: true, gameDay: SI.State.data.dayCount });
          if (!inspected.includes(p.id)) {
            inspected.push(p.id);
            if (inspected.length === 5) {
              SI.Audio.playSfx('fanfare');
              SI.State.addCoins(35);
              SI.State.data.inventory.mystery_seed += 2;
              SI.Learning.stats.tasksCompleted += 1;
              SI.State.save();
              if (onDone) onDone();
            }
          }
          render();
        });
      });
    }

    render();
    SI.Audio.speak(activePart.en, { rate: 0.84 });
  }

  // =========================================================================
  // 6. ADAPTIVE SPELLING PUZZLE (Ancient Stone Gate / Broken Calendar / Treasure Lock)
  // =========================================================================
  function openSpellingPuzzle({ wordId, title, storyZh, onSolved }) {
    const wordObj = SI.Curriculum.WORD_BY_ID[wordId] || SI.Curriculum.WORD_BY_ID.waterfall;
    const rawWord = wordObj.en.replace(/\s+/g, '');
    const upper = rawWord.toUpperCase();
    const diff = SI.Learning.getSpellingDifficulty(wordId);

    // Determine missing indices based on adaptive difficulty
    const missingIdxs = [];
    if (diff === 1) {
      missingIdxs.push(Math.min(upper.length - 1, Math.floor(upper.length / 2)));
    } else if (diff === 2) {
      missingIdxs.push(1, Math.floor(upper.length / 2));
      if (upper.length >= 7) missingIdxs.push(upper.length - 2);
    } else {
      for (let i = 0; i < upper.length; i++) missingIdxs.push(i);
    }

    const filled = upper.split('').map((ch, i) => (missingIdxs.includes(i) ? '' : ch));
    const neededLetters = missingIdxs.map((i) => upper[i]);
    const distractors = diff <= 2 ? shuffle(['A', 'E', 'I', 'O', 'U', 'L', 'R', 'N', 'T'].filter((c) => !neededLetters.includes(c))).slice(0, 3) : [];
    const tilePool = shuffle([...neededLetters, ...distractors]).map((ch, idx) => ({ id: idx, ch, used: false }));

    let attempts = 0;
    let usedHint = false;

    function render() {
      const hasOwl = SI.State.hasSpirit('wise_owl');
      const html = `
        <div class="spell-puzzle">
          <p class="modal-lead">${storyZh}</p>
          <div class="spell-clue-row">
            <span class="spell-icon">${wordObj.icon}</span>
            <span class="spell-zh">${wordObj.zh}</span>
            <button class="btn-mini" id="btn-sp-speak">🔊 听读音</button>
            <button class="btn-mini" id="btn-sp-hint">💡 提示一个字母${hasOwl ? ' (智慧鸮免费)' : ''}</button>
          </div>

          <div class="spell-slots">
            ${filled.map((ch, idx) => `
              <div class="spell-slot ${missingIdxs.includes(idx) ? 'editable' : 'fixed'} ${ch ? 'filled' : ''}" data-slot="${idx}">
                ${ch || '_'}
              </div>
            `).join('')}
          </div>

          <div class="spell-tiles">
            ${tilePool.map((t) => `
              <button class="letter-tile ${t.used ? 'used' : ''}" data-tid="${t.id}" ${t.used ? 'disabled' : ''}>${t.ch}</button>
            `).join('')}
          </div>

          <div class="spell-actions">
            <button class="btn-ghost" id="btn-sp-clear">↩ 重新摆放</button>
            <button class="btn-primary" id="btn-sp-check">✨ 激活符文</button>
          </div>
          <div id="sp-msg" class="r-feedback"></div>
        </div>
      `;

      SI.UI.openModal(title || '🪨 古老石门符文', '✨', html);
      const root = document.getElementById('modal-content');

      root.querySelector('#btn-sp-speak').addEventListener('click', () => SI.Audio.speak(wordObj.en, { rate: 0.78 }));

      root.querySelector('#btn-sp-hint').addEventListener('click', () => {
        if (!hasOwl) usedHint = true;
        const emptyIdx = filled.findIndex((c) => c === '');
        if (emptyIdx === -1) return;
        const needCh = upper[emptyIdx];
        const tile = tilePool.find((t) => !t.used && t.ch === needCh);
        if (tile) tile.used = true;
        filled[emptyIdx] = needCh;
        SI.Audio.playSfx('click');
        render();
      });

      root.querySelectorAll('.letter-tile').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.dataset.tid);
          const tile = tilePool.find((t) => t.id === tid);
          const emptyIdx = filled.findIndex((c) => c === '');
          if (!tile || tile.used || emptyIdx === -1) return;
          tile.used = true;
          filled[emptyIdx] = tile.ch;
          SI.Audio.playSfx('click');
          render();
        });
      });

      root.querySelector('#btn-sp-clear').addEventListener('click', () => {
        missingIdxs.forEach((i) => { filled[i] = ''; });
        tilePool.forEach((t) => { t.used = false; });
        render();
      });

      root.querySelector('#btn-sp-check').addEventListener('click', () => {
        if (filled.includes('')) {
          root.querySelector('#sp-msg').textContent = '还有空格没有填完哦！';
          return;
        }
        attempts += 1;
        const answer = filled.join('');
        if (answer === upper) {
          SI.Audio.playSfx('fanfare');
          SI.Audio.speak(wordObj.en, { rate: 0.85 });
          SI.Learning.recordAttempt(wordId, 'spelling', true, { firstTry: attempts === 1, usedHint, gameDay: SI.State.data.dayCount });
          SI.Learning.stats.tasksCompleted += 1;
          root.querySelector('#sp-msg').innerHTML = `<b style="color:#16a34a">🎉 拼写成功！${wordObj.en} (${wordObj.zh}) 石门缓缓打开了！</b>`;
          setTimeout(() => {
            SI.UI.closeModal();
            if (onSolved) onSolved();
          }, 1200);
        } else {
          SI.Audio.playSfx('wrong');
          SI.Learning.recordAttempt(wordId, 'spelling', false, { firstTry: false, usedHint, gameDay: SI.State.data.dayCount });
          root.querySelector('#sp-msg').innerHTML = `不对哦，再听一遍发音试试看！(${wordObj.en[0]}... 开头)`;
          SI.Audio.speak(wordObj.en, { rate: 0.72 });
        }
      });
    }

    SI.Audio.speak(wordObj.en, { rate: 0.8 });
    render();
  }

  // =========================================================================
  // 7. FISHING PIER MINI-GAME
  // =========================================================================
  function openFishingGame() {
    let phase = 'idle'; // idle | waiting | biting
    let timer = null;

    function clearT() {
      if (timer) clearTimeout(timer);
      timer = null;
    }

    function render(msg = '点击“抛竿”，等浮标沉下去有大水花时立刻收线！') {
      const html = `
        <div class="fishing-box">
          <div class="fishing-pond ${phase}">
            <div class="pond-bobber">${phase === 'biting' ? '💦🐟💦' : phase === 'waiting' ? '🔴' : '🎣'}</div>
            <div class="pond-status">${phase === 'biting' ? '⚡ 鱼上钩啦！快点【收线】！' : msg}</div>
          </div>
          <div class="fishing-actions">
            ${phase === 'idle' ? `<button class="btn-primary btn-lg" id="btn-cast">🎣 抛竿钓鱼 (Cast)</button>` : ''}
            ${phase === 'waiting' ? `<button class="btn-ghost btn-lg" id="btn-reel">等待咬钩中…</button>` : ''}
            ${phase === 'biting' ? `<button class="btn-primary btn-lg pulse-btn" id="btn-reel">⚡ 立刻收线！(Pull!)</button>` : ''}
          </div>
          <div class="fish-stats">累计钓到：${SI.State.data.inventory.fish_caught} 条鱼（钓到 3 条可吸引 🐢 水晶龟！）</div>
        </div>
      `;
      SI.UI.openModal('🎣 阳光钓鱼码头 · Fishing Pier', '🎣', html, clearT);
      const root = document.getElementById('modal-content');

      const castBtn = root.querySelector('#btn-cast');
      if (castBtn) {
        castBtn.addEventListener('click', () => {
          SI.Audio.playSfx('splash');
          SI.Learning.recordExposure('fish', SI.State.data.dayCount);
          phase = 'waiting';
          render('浮标漂在水面上……仔细盯着看哦！');
          const waitMs = 1500 + Math.random() * 2200;
          timer = setTimeout(() => {
            phase = 'biting';
            SI.Audio.playSfx('sparkle');
            SI.Audio.speak('A fish!', { rate: 0.95 });
            render();
            const windowMs = SI.State.hasSpirit('crystal_turtle') ? 2600 : 1900;
            timer = setTimeout(() => {
              if (phase === 'biting') {
                phase = 'idle';
                SI.Audio.playSfx('wrong');
                render('哎呀，鱼游走啦！再抛一次竿吧！');
              }
            }, windowMs);
          }, waitMs);
        });
      }

      const reelBtn = root.querySelector('#btn-reel');
      if (reelBtn) {
        reelBtn.addEventListener('click', () => {
          clearT();
          if (phase === 'biting') {
            SI.Audio.playSfx('coin');
            const roll = Math.random();
            const fish = roll > 0.88 ? SI.FISH_TYPES[3] : roll > 0.68 ? SI.FISH_TYPES[2] : roll > 0.35 ? SI.FISH_TYPES[1] : SI.FISH_TYPES[0];
            SI.State.data.inventory.fish_caught += 1;
            if (!SI.State.data.fishCollection.includes(fish.id)) SI.State.data.fishCollection.push(fish.id);
            SI.State.addCoins(fish.price);
            SI.State.addPlayerXp(15);
            SI.Audio.speak(fish.en, { rate: 0.88 });
            let bonus = '';
            if (SI.State.data.inventory.fish_caught >= 3 && !SI.State.hasSpirit('crystal_turtle')) {
              SI.State.addSpirit('crystal_turtle', '水晶龟');
              bonus = ' 🎉 水晶龟 🐢 游过来成为你的伙伴啦！';
            }
            SI.State.save();
            phase = 'idle';
            render(`🎉 钓到了 ${fish.icon} ${fish.zh} (${fish.en})！卖给商店获得 +${fish.price} 🪙！${bonus}`);
          } else {
            SI.Audio.playSfx('wrong');
            phase = 'idle';
            render('拉得太早啦！等浮标冒水花再点收线哦！');
          }
        });
      }
    }

    render();
  }

  // =========================================================================
  // 8. LIGHT SPIRIT ADVENTURE COMBAT (Normal Attack + Optional English Power Skill!)
  // =========================================================================
  function openSpiritBattle(monsterEntity, onVictory) {
    const party = SI.State.data.battlePartyIds
      .map((id) => SI.State.data.spirits.find((s) => s.id === id))
      .filter(Boolean);
    if (!party.length && SI.State.data.spirits.length) party.push(SI.State.data.spirits[0]);
    if (!party.length) {
      SI.UI.toast('先去精灵大树孵化一只精灵伙伴吧！');
      return;
    }

    const team = party.map((sp) => ({
      sp,
      def: SI.SPIRITS_DB[sp.id],
      hp: sp.maxHp,
      maxHp: sp.maxHp,
      atk: SI.SPIRITS_DB[sp.id].baseAtk + (sp.level - 1) * 4
    }));

    const enemy = {
      name: monsterEntity.nameZh,
      en: monsterEntity.nameEn,
      emoji: monsterEntity.isBoss ? '👾' : (monsterEntity.monsterId === 'shadow_bat' ? '🦇' : '👻'),
      hp: monsterEntity.hp,
      maxHp: monsterEntity.hp,
      atk: monsterEntity.atk,
      weakness: monsterEntity.weaknessWord
    };

    let activeIdx = 0;
    let defending = false;
    let battleLog = `遭遇了 ${enemy.name}！普通攻击可随时使用，【英语必杀】可打出双倍超强伤害！`;
    let runeQuiz = null; // When player triggers English Power Skill

    function render() {
      const ally = team[activeIdx] || team[0];
      const html = `
        <div class="battle-arena">
          <div class="battle-enemy-box">
            <div class="enemy-sprite">${enemy.emoji}</div>
            <div class="enemy-info">
              <div class="combat-name">${enemy.name}</div>
              <div class="hp-bar"><div class="hp-fill enemy" style="width:${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%"></div></div>
              <div class="hp-num">HP ${Math.max(0, enemy.hp)} / ${enemy.maxHp}</div>
            </div>
          </div>

          <div class="battle-log">${battleLog}</div>

          ${runeQuiz ? `
            <div class="rune-challenge">
              <div class="rune-title">✨ 听发音，点击正确的英语魔法符文发动必杀技！ <button class="btn-mini" id="btn-rune-speak">🔊 再听一遍</button></div>
              <div class="rune-grid">
                ${runeQuiz.options.map((w) => `<button class="rune-btn" data-id="${w.id}">${w.en}</button>`).join('')}
              </div>
            </div>
          ` : `
            <div class="battle-team-row">
              ${team.map((t, idx) => `
                <div class="ally-card ${idx === activeIdx ? 'active' : ''}" data-aidx="${idx}">
                  <div class="ally-emoji">${t.def.emoji}</div>
                  <div class="ally-meta">
                    <div class="combat-name">${t.sp.nickname} Lv.${t.sp.level}</div>
                    <div class="hp-bar"><div class="hp-fill ally" style="width:${Math.max(0, (t.hp / t.maxHp) * 100)}%"></div></div>
                    <div class="hp-num">HP ${Math.max(0, t.hp)} / ${t.maxHp}</div>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="battle-actions">
              <button class="b-btn atk" id="b-atk">⚡ 普通攻击</button>
              <button class="b-btn magic" id="b-magic">✨ 英语必杀 (2.2倍)</button>
              <button class="b-btn def" id="b-def">🛡️ 防御回气</button>
              <button class="b-btn heal" id="b-heal">🥛 牛奶治疗 (${SI.State.data.inventory.energy_milk})</button>
            </div>
          `}
        </div>
      `;

      SI.UI.openModal(`⚔️ 精灵探险战斗 · ${enemy.name}`, '⚔️', html);
      const root = document.getElementById('modal-content');

      root.querySelectorAll('.ally-card').forEach((card) => {
        card.addEventListener('click', () => {
          const idx = Number(card.dataset.aidx);
          if (team[idx].hp > 0) {
            activeIdx = idx;
            render();
          }
        });
      });

      if (runeQuiz) {
        root.querySelector('#btn-rune-speak').addEventListener('click', () => SI.Audio.speak(runeQuiz.target.en, { rate: 0.82 }));
        root.querySelectorAll('.rune-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const ok = btn.dataset.id === runeQuiz.target.id;
            SI.Learning.recordAttempt(runeQuiz.target.id, 'listening', ok, { firstTry: true, gameDay: SI.State.data.dayCount });
            const dmg = ok ? Math.round(ally.atk * 2.2) : Math.round(ally.atk * 0.7);
            enemy.hp -= dmg;
            SI.Audio.playSfx(ok ? 'sparkle' : 'hit');
            battleLog = ok
              ? `🌟 符文共鸣【${runeQuiz.target.en} = ${runeQuiz.target.zh}】！${ally.sp.nickname} 发动超强必杀，造成 ${dmg} 点伤害！`
              : `符文能量偏移（正确答案是 ${runeQuiz.target.en}），造成 ${dmg} 点轻击！`;
            runeQuiz = null;
            checkEnemyOrCounter();
          });
        });
        return;
      }

      root.querySelector('#b-atk').addEventListener('click', () => {
        const dmg = ally.atk + Math.floor(Math.random() * 5);
        enemy.hp -= dmg;
        SI.Audio.playSfx('hit');
        battleLog = `⚡ ${ally.sp.nickname} 发起攻击，造成 ${dmg} 点伤害！`;
        checkEnemyOrCounter();
      });

      root.querySelector('#b-magic').addEventListener('click', () => {
        const pool = ['forest', 'waterfall', 'mountain', 'river', 'bridge', 'beef', 'rice', 'clever', 'strong', 'rainy', 'sunny', 'wednesday'];
        const targetId = SI.Learning.pickPracticeWords(pool, 1, 'listening')[0] || enemy.weakness;
        const target = SI.Curriculum.WORD_BY_ID[targetId];
        const distractors = shuffle(pool.filter((x) => x !== targetId)).slice(0, 3).map((id) => SI.Curriculum.WORD_BY_ID[id]);
        runeQuiz = { target, options: shuffle([target, ...distractors]) };
        SI.Audio.speak(target.en, { rate: 0.82 });
        render();
      });

      root.querySelector('#b-def').addEventListener('click', () => {
        defending = true;
        const heal = 10;
        ally.hp = Math.min(ally.maxHp, ally.hp + heal);
        SI.Audio.playSfx('heal');
        battleLog = `🛡️ ${ally.sp.nickname} 摆出防御姿态并恢复 ${heal} 点体力！`;
        enemyTurn();
      });

      root.querySelector('#b-heal').addEventListener('click', () => {
        if (SI.State.data.inventory.energy_milk <= 0) {
          SI.UI.toast('背包里没有新鲜牛奶了，可以去神秘商店买哦！');
          return;
        }
        SI.State.data.inventory.energy_milk -= 1;
        ally.hp = Math.min(ally.maxHp, ally.hp + 45);
        SI.Audio.playSfx('heal');
        battleLog = `🥛 喝下新鲜牛奶 (milk)，恢复 45 点体力！`;
        enemyTurn();
      });
    }

    function checkEnemyOrCounter() {
      if (enemy.hp <= 0) {
        SI.Audio.playSfx('fanfare');
        const coinReward = monsterEntity.isBoss ? 180 : 55;
        SI.State.addCoins(coinReward);
        SI.State.data.flags.defeatedMonsters[monsterEntity.id] = true;
        team.forEach((t) => SI.State.addSpiritXp(t.sp.id, monsterEntity.isBoss ? 65 : 35, 15));
        SI.Learning.stats.tasksCompleted += 1;

        let extraMsg = '';
        if (!monsterEntity.isBoss && !SI.State.hasSpirit('moon_wolf')) {
          SI.State.addSpirit('moon_wolf', '月光狼');
          extraMsg = '🐺 迷雾散去！被困的【月光狼】加入了你的冒险队伍！';
        }
        if (monsterEntity.isBoss) {
          SI.State.data.flags.mineBossDefeated = true;
          if (!SI.State.hasSpirit('star_dragon')) {
            SI.State.addSpirit('star_dragon', '星辰幼龙');
            SI.State.data.flags.starDragonAwakened = true;
            extraMsg = '🐉 传奇时刻！你唤醒了沉睡的【星辰幼龙】！星星岛重现璀璨星光！';
          }
        }
        SI.State.save();

        const root = document.getElementById('modal-content');
        root.innerHTML = `
          <div class="hatch-celebration">
            <div class="hatch-egg-anim">🏆</div>
            <h3>🎉 战斗胜利！净化了 ${enemy.name}！</h3>
            <p>获得 <b>+${coinReward} 金币 🪙</b> 与大量精灵经验！</p>
            ${extraMsg ? `<div class="unlock-banner">${extraMsg}</div>` : ''}
            <button class="btn-primary btn-lg" id="btn-b-win">继续探险！</button>
          </div>
        `;
        root.querySelector('#btn-b-win').addEventListener('click', () => {
          SI.UI.closeModal();
          if (onVictory) onVictory();
        });
        return;
      }
      enemyTurn();
    }

    function enemyTurn() {
      const ally = team[activeIdx] || team[0];
      const rawDmg = enemy.atk + Math.floor(Math.random() * 4);
      const shieldFactor = SI.State.hasSpirit('crystal_turtle') ? 0.8 : 1;
      const dmg = Math.max(3, Math.round(rawDmg * (defending ? 0.4 : 1) * shieldFactor));
      defending = false;
      ally.hp -= dmg;
      if (ally.hp <= 0) {
        ally.hp = 0;
        const nextAlive = team.findIndex((t) => t.hp > 0);
        if (nextAlive === -1) {
          battleLog = '精灵累啦！我们先回小木屋休息一下再来挑战吧！(不扣金币哦)';
          render();
          setTimeout(() => SI.UI.closeModal(), 1800);
          return;
        }
        activeIdx = nextAlive;
        battleLog += ` | ${enemy.name} 反击，${team[activeIdx].sp.nickname} 接力上场！`;
      } else {
        battleLog += ` | ${enemy.name} 反击造成 ${dmg} 点伤害！`;
      }
      render();
    }

    render();
  }

  // =========================================================================
  // 9. MY HOME INTERIOR — FREE DECORATOR, COLOR THEME & TIME/WEATHER REST
  // =========================================================================
  function openHomeInterior(onUpdate) {
    let selectedFurnId = null;

    function render() {
      const d = SI.State.data;
      const owned = d.ownedFurniture.map((id) => SI.SHOP_ITEMS.find((x) => x.id === id)).filter(Boolean);
      const themeBg = {
        warm: 'linear-gradient(180deg, #fef3c7 0%, #fde68a 100%)',
        forest: 'linear-gradient(180deg, #dcfce7 0%, #bbf7d0 100%)',
        ocean: 'linear-gradient(180deg, #e0f2fe 0%, #bae6fd 100%)',
        star: 'linear-gradient(180deg, #ede9fe 0%, #ddd6fe 100%)'
      }[d.homeTheme];

      const html = `
        <div class="home-designer">
          <div class="home-toolbar">
            <div class="theme-picker">
              <span>小屋配色：</span>
              ${[['warm', '暖阳橙'], ['forest', '森林绿'], ['ocean', '海风蓝'], ['star', '星空紫']].map(([k, lbl]) => `
                <button class="btn-mini ${d.homeTheme === k ? 'active-pill' : ''}" data-theme="${k}">${lbl}</button>
              `).join('')}
            </div>
            <div class="rest-controls">
              <button class="btn-primary" id="btn-sleep-day">🌙 睡到明天 (作物生长!)</button>
              <button class="btn-mini" id="btn-set-night">🌌 切换夜晚</button>
              <button class="btn-mini" id="btn-set-rain">🌧️ 召唤雨天</button>
            </div>
          </div>

          <div class="home-layout">
            <div class="room-canvas" id="room-canvas" style="background:${themeBg}">
              <div class="room-hint">点击下方家具选中，再点击房间任意位置自由摆放！点击已摆放家具可听英文发音</div>
              ${d.placedFurniture.map((pf, idx) => {
                const item = SI.SHOP_ITEMS.find((x) => x.id === pf.itemId);
                if (!item) return '';
                return `
                  <div class="placed-furn" style="left:${pf.x}px;top:${pf.y}px" data-pidx="${idx}" title="${item.displayEn} (${item.zh})">
                    <span class="pf-icon">${item.icon}</span>
                    <span class="pf-label">${item.displayEn}</span>
                  </div>
                `;
              }).join('')}
            </div>

            <div class="furn-sidebar">
              <h4>🪑 我的家具库（在神秘商店购买更多）</h4>
              <div class="furn-list">
                ${owned.map((item) => `
                  <button class="furn-pick-btn ${selectedFurnId === item.id ? 'selected' : ''}" data-fid="${item.id}">
                    <span>${item.icon}</span>
                    <div><b>${item.displayEn}</b><small>${item.zh}</small></div>
                  </button>
                `).join('')}
              </div>
              <div class="room-tip-box">
                💡 小提示：切换成<b>下雨天</b>去钓鱼码头可以发现蓝色青蛙 🐸；切换成<b>夜晚</b>去迷雾森林可以发现智慧鸮 🦉！
              </div>
            </div>
          </div>
        </div>
      `;

      SI.UI.openModal('🏡 我的温馨小木屋 · My Home', '🏡', html);
      const root = document.getElementById('modal-content');

      root.querySelectorAll('[data-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          d.homeTheme = btn.dataset.theme;
          SI.Audio.playSfx('click');
          SI.State.save();
          render();
          if (onUpdate) onUpdate();
        });
      });

      root.querySelectorAll('.furn-pick-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedFurnId = btn.dataset.fid;
          const item = SI.SHOP_ITEMS.find((x) => x.id === selectedFurnId);
          if (item) {
            SI.Audio.speak(item.displayEn, { rate: 0.88 });
            SI.Learning.recordExposure(item.en, d.dayCount);
          }
          render();
        });
      });

      root.querySelector('#room-canvas').addEventListener('click', (e) => {
        const placedEl = e.target.closest('.placed-furn');
        if (placedEl && !selectedFurnId) {
          const idx = Number(placedEl.dataset.pidx);
          const pf = d.placedFurniture[idx];
          const item = SI.SHOP_ITEMS.find((x) => x.id === pf.itemId);
          if (item) {
            SI.Audio.speak(`There is a ${item.displayEn.toLowerCase()} in my house.`, { rate: 0.86 });
            SI.UI.toast(`🔊 ${item.displayEn} (${item.zh})`);
          }
          return;
        }
        if (!selectedFurnId) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const x = Math.max(36, Math.min(rect.width - 36, Math.round(e.clientX - rect.left)));
        const y = Math.max(46, Math.min(rect.height - 32, Math.round(e.clientY - rect.top)));
        const existingIdx = d.placedFurniture.findIndex((p) => p.itemId === selectedFurnId);
        if (existingIdx >= 0) {
          d.placedFurniture[existingIdx].x = x;
          d.placedFurniture[existingIdx].y = y;
        } else {
          d.placedFurniture.push({ itemId: selectedFurnId, x, y });
        }
        SI.Audio.playSfx('sparkle');
        selectedFurnId = null;
        SI.State.save();
        render();
      });

      root.querySelector('#btn-sleep-day').addEventListener('click', () => {
        SI.State.advanceDay();
        const dayEn = SI.DAYS_OF_WEEK[d.dayOfWeekIdx];
        SI.Audio.playSfx('fanfare');
        SI.Audio.speak(`Good morning! Today is ${dayEn}!`, { rate: 0.88 });
        SI.Learning.recordExposure(SI.DAY_WORD_IDS[d.dayOfWeekIdx], d.dayCount);
        SI.UI.toast(`☀️ 新的一天！Day ${d.dayCount} · ${dayEn}（浇过水的作物长大了！）`, 3500);
        SI.UI.closeModal();
        if (onUpdate) onUpdate();
      });

      root.querySelector('#btn-set-night').addEventListener('click', () => {
        d.hour = 20;
        d.minute = 30;
        SI.Audio.playSfx('sparkle');
        SI.State.save();
        SI.UI.toast('🌌 夜幕降临！听说夜晚的迷雾森林里有神秘猫头鹰……', 3200);
        SI.UI.closeModal();
        if (onUpdate) onUpdate();
      });

      root.querySelector('#btn-set-rain').addEventListener('click', () => {
        d.weather = 'rainy';
        SI.Audio.playSfx('splash');
        SI.Audio.speak("It's rainy today!", { rate: 0.88 });
        SI.Learning.recordExposure('rainy', d.dayCount);
        SI.State.save();
        SI.UI.toast('🌧️ 下雨啦！快去钓鱼码头附近看看有没有蓝色青蛙！', 3200);
        SI.UI.closeModal();
        if (onUpdate) onUpdate();
      });
    }

    render();
  }

  // =========================================================================
  // 10. UNIT 2: FEELINGS & HELPING MIKE (All 12 Unit 2 Teacher Items!)
  // =========================================================================
  function openEmotionRescue(onDone) {
    const scenarios = [
      {
        emoji: '😢', feeling: 'sad', teacherId: 'u2_s1',
        promptEn: "You look sad. What's the matter?", promptZh: '迈克看起来很难过，怎么回事？选出表达“难过”的单词：',
        options: [
          { en: 'sad', zh: '难过的', ok: true, tid: 'u2_sad' },
          { en: 'excited', zh: '兴奋的', ok: false, tid: 'u2_excited' },
          { en: 'angry', zh: '生气的', ok: false, tid: 'u2_angry' }
        ]
      },
      {
        emoji: '😟', feeling: 'worried', teacherId: 'u2_s3',
        promptEn: 'I need to talk to Mike. He is worried about his test. What should he do?',
        promptZh: '迈克很担心(worried)考试！他应该向谁寻求帮助？',
        options: [
          { en: 'ask your teacher for help', zh: '向老师寻求帮助', ok: true, tid: 'u2_ask_teacher' },
          { en: 'angry', zh: '愤怒的', ok: false, tid: 'u2_angry' },
          { en: 'talk with your parents', zh: '与你的父母交流', ok: true, tid: 'u2_talk_parents' }
        ]
      },
      {
        emoji: '🤝', feeling: 'excited', teacherId: 'u2_s2',
        promptEn: "It's important to listen to each other. You can share ideas and help each other!",
        promptZh: '好朋友闹别扭生气(angry)了，听取彼此想法很重要！该怎么做？',
        options: [
          { en: 'listen to your friend', zh: '倾听你的朋友', ok: true, tid: 'u2_listen_friend' },
          { en: 'share ideas', zh: '分享观点，想法', ok: true, tid: 'u2_share_ideas' },
          { en: 'be angry', zh: '继续生气', ok: false, tid: 'u2_angry' }
        ]
      }
    ];
    let step = 0;

    function render() {
      if (step >= scenarios.length) {
        SI.State.data.flags.unit2MikeHelped = true;
        SI.State.addCoins(50);
        SI.State.addPlayerXp(30);
        ['u2_sad', 'u2_worried', 'u2_excited', 'u2_angry', 'u2_s1', 'u2_s2', 'u2_s3', 'u2_s4'].forEach((id) =>
          SI.Learning.recordTeacherItem(id, true, SI.State.data.dayCount)
        );
        SI.Learning.stats.tasksCompleted += 1;
        SI.State.save();
        SI.Audio.playSfx('fanfare');
        SI.Audio.speak("Thank you! Now I feel excited! You can share ideas and help each other.");
        SI.UI.openModal('💛 Unit 2 · 倾听与帮助完成！', '🤩', `
          <div class="hatch-celebration">
            <div class="hatch-egg-anim">🤩</div>
            <h3>迈克开心起来啦！(excited)</h3>
            <p class="hatch-sub">You can share ideas and help each other.</p>
            <p>获得 <b>+50 金币 🪙</b>，Unit 2 情绪与沟通词句已记录到学习档案！</p>
            <button class="btn-primary btn-lg" id="btn-u2-end">太棒了！</button>
          </div>
        `);
        document.getElementById('btn-u2-end').addEventListener('click', () => { SI.UI.closeModal(); if (onDone) onDone(); });
        return;
      }

      const sc = scenarios[step];
      SI.Audio.speak(sc.promptEn);
      const html = `
        <div class="unit-quest-card">
          <div class="rest-topbar"><span>Unit 2 情绪小天使任务</span><span>进度 ${step + 1} / ${scenarios.length}</span></div>
          <div class="kitchen-request-bar">
            <div class="kitchen-spirit-avatar">${sc.emoji}</div>
            <div class="kitchen-bubble">
              <div class="kitchen-en">${renderClickableSentence(sc.promptEn)}</div>
              <div class="kitchen-zh">${sc.promptZh}</div>
            </div>
            <button class="btn-mini" id="btn-u2-speak">🔊 重听</button>
          </div>
          <div class="fridge-grid">
            ${sc.options.map((op, i) => `
              <button class="fridge-item" data-idx="${i}">
                <div><b>${op.en}</b><br><small class="muted">${op.zh}</small></div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      SI.UI.openModal('💛 Unit 2 · 帮帮难过的迈克', '💛', html);
      const root = document.getElementById('modal-content');
      bindWordChips(root);
      root.querySelector('#btn-u2-speak').addEventListener('click', () => SI.Audio.speak(sc.promptEn));
      root.querySelectorAll('.fridge-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const op = sc.options[Number(btn.dataset.idx)];
          SI.Learning.recordTeacherItem(op.tid, op.ok, SI.State.data.dayCount);
          if (op.ok) {
            SI.Audio.playSfx('sparkle');
            SI.Audio.speak(op.en);
            step += 1;
            setTimeout(render, 650);
          } else {
            SI.Audio.playSfx('wrong');
            SI.UI.toast('换一个更温暖、更合适的做法试试看哦！');
          }
        });
      });
    }
    render();
  }

  // =========================================================================
  // 11. UNIT 3: MS. LIN'S SCHOOL SCHEDULE & 3RD-PERSON SINGULAR (All 18 Unit 3 Items!)
  // =========================================================================
  function openSchoolScheduleGame(onDone) {
    const questions = [
      {
        en: "What's your favourite day at school? What do you have on Wednesdays?",
        zh: '星期三你有什么课？选出课本标准回答：',
        tid: 'u3_s2',
        options: [
          { en: 'I have Chinese, maths, music and PE.', zh: '我有语文，数学，音乐和体育课。', ok: true, tid: 'u3_s3' },
          { en: 'I have beef and ice cream.', zh: '我有牛肉和冰激淋。', ok: false, tid: 'u3_s2' }
        ]
      },
      {
        en: 'What do you usually do on the weekend?',
        zh: '周末你通常做什么？选出正确句型：',
        tid: 'u3_s4',
        options: [
          { en: 'I sometimes play chess with my dad.', zh: '我有时候和爸爸下棋。', ok: true, tid: 'u3_s5' },
          { en: 'Does your mother work on Saturdays and Sundays?', zh: '你妈妈周六周日都工作吗？', ok: false, tid: 'u3_s6' }
        ]
      },
      {
        en: 'Look at third-person singular (三单形式): She ____ her homework and ____ her room.',
        zh: '注意老师重点考的【第三人称单数】！选出正确三单词组：',
        tid: 'u3_homework',
        options: [
          { en: 'does her homework & tidies her room', zh: '做她的作业、整理她的房间 (三单)', ok: true, tid: 'u3_tidies_room' },
          { en: 'do her homework & tidy her room', zh: '原型动词（少了三单变化）', ok: false, tid: 'u3_homework' }
        ]
      },
      {
        en: 'Does your mother work on Saturdays and Sundays? And what does she do after work?',
        zh: '选出正确回答和另外两个【三单词组】：',
        tid: 'u3_s6',
        options: [
          { en: 'Yes, she does. She has pipa lessons and washes his clothes.', zh: '是的，都工作。(has pipa lessons / washes his clothes)', ok: true, tid: 'u3_pipa' },
          { en: 'Yes, she is. She have pipa lessons.', zh: '助动词和三单搭配不对哦', ok: false, tid: 'u3_washes_clothes' }
        ]
      }
    ];
    let step = 0;

    function render() {
      if (step >= questions.length) {
        SI.State.data.flags.unit3SchoolDone = true;
        SI.State.addCoins(55);
        SI.State.addPlayerXp(35);
        ['u3_homework', 'u3_tidies_room', 'u3_pipa', 'u3_washes_clothes', 'u3_s1', 'u3_s2', 'u3_s3', 'u3_s4', 'u3_s5', 'u3_s6', 'u3_s7'].forEach((id) =>
          SI.Learning.recordTeacherItem(id, true, SI.State.data.dayCount)
        );
        SI.Learning.stats.tasksCompleted += 1;
        SI.State.save();
        SI.Audio.playSfx('fanfare');
        SI.UI.openModal('📅 Unit 3 · 星光课堂满分通关！', '👩‍🏫', `
          <div class="hatch-celebration">
            <div class="hatch-egg-anim">🏫</div>
            <h3>星期、课程与动词三单全部掌握！</h3>
            <p>获得 <b>+55 金币 🪙</b>！别忘了也可以去修好旁边的【小镇星期公告牌】练习拼写 Monday~Sunday 哦！</p>
            <button class="btn-primary btn-lg" id="btn-u3-end">收下奖励！</button>
          </div>
        `);
        document.getElementById('btn-u3-end').addEventListener('click', () => { SI.UI.closeModal(); if (onDone) onDone(); });
        return;
      }

      const q = questions[step];
      SI.Audio.speak(q.en);
      const html = `
        <div class="unit-quest-card">
          <div class="rest-topbar"><span>Unit 3 星期与三单小课堂</span><span>第 ${step + 1} / ${questions.length} 题</span></div>
          <div class="kitchen-request-bar">
            <div class="kitchen-spirit-avatar">👩‍🏫</div>
            <div class="kitchen-bubble">
              <div class="kitchen-en">${renderClickableSentence(q.en)}</div>
              <div class="kitchen-zh">${q.zh}</div>
            </div>
            <button class="btn-mini" id="btn-u3-speak">🔊 重听</button>
          </div>
          <div class="choice-stack">
            ${shuffle(q.options).map((op, i) => `
              <button class="choice-card-btn" data-ok="${op.ok ? '1' : '0'}" data-tid="${op.tid}" data-en="${op.en.replace(/"/g, '&quot;')}">
                <b>${op.en}</b>
                <small>${op.zh}</small>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      SI.UI.openModal('👩‍🏫 Unit 3 · 林老师的星期课堂', '📅', html);
      const root = document.getElementById('modal-content');
      bindWordChips(root);
      root.querySelector('#btn-u3-speak').addEventListener('click', () => SI.Audio.speak(q.en));
      root.querySelectorAll('.choice-card-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ok = btn.dataset.ok === '1';
          SI.Learning.recordTeacherItem(btn.dataset.tid, ok, SI.State.data.dayCount);
          if (ok) {
            SI.Audio.playSfx('sparkle');
            SI.Audio.speak(btn.dataset.en);
            step += 1;
            setTimeout(render, 850);
          } else {
            SI.Audio.playSfx('wrong');
            SI.UI.toast('仔细看看第三人称单数 (does / tidies / has / washes) 和句型哦！');
          }
        });
      });
    }
    render();
  }

  // =========================================================================
  // 12. UNIT 4: HEALTHY HABITS CHECK-IN (All 11 Unit 4 Teacher Items!)
  // =========================================================================
  function openHealthyHabitsGame(onDone) {
    const habits = [
      { id: 'u4_exercise', icon: '🏃', en: 'Exercise every day.', zh: '每天锻炼。', good: true, done: false },
      { id: 'u4_eat_healthy', icon: '🥗', en: 'Eat healthy food.', zh: '吃健康的食物。', good: true, done: false },
      { id: 'u4_drink_water', icon: '💧', en: 'Drink enough water.', zh: '喝足够的水。', good: true, done: false },
      { id: 'u4_get_sleep', icon: '😴', en: 'Get enough sleep.', zh: '得到充足的睡眠。', good: true, done: false },
      { id: 'u4_less_candy', icon: '🍬', en: 'eat less candy', zh: '少吃糖果', good: true, done: false },
      { id: 'u4_rest_eyes', icon: '👀', en: 'rest your eyes', zh: '放松你的眼睛', good: true, done: false },
      { id: 'u4_brush_teeth', icon: '🪥', en: 'brush your teeth', zh: '刷你的牙齿', good: true, done: false },
      { id: 'u4_check_phone', icon: '📱', en: 'check your phone often', zh: '总是看手机（不健康！）', good: false, done: false }
    ];

    function render() {
      const doneCount = habits.filter((h) => h.good && h.done).length;
      const totalGood = habits.filter((h) => h.good).length;
      const html = `
        <div class="clean-game">
          <div class="kitchen-request-bar">
            <div class="kitchen-spirit-avatar">💪</div>
            <div class="kitchen-bubble">
              <div class="kitchen-en">${renderClickableSentence('How can we stay healthy?')}</div>
              <div class="kitchen-zh">我们怎么才能保持健康？点击完成所有【健康好习惯】打卡，别点到坏习惯哦！(${doneCount}/${totalGood})</div>
            </div>
            <button class="btn-mini" id="btn-u4-speak">🔊 听句型</button>
          </div>
          <div class="clean-grid">
            ${habits.map((h) => `
              <button class="clean-tile ${h.done ? 'cleaned' : ''}" data-id="${h.id}">
                <div class="clean-icon">${h.done ? '✅' : h.icon}</div>
                <div class="clean-en" style="font-weight:900;color:#0f172a;font-size:14px">${h.en}</div>
                <div class="clean-zh">${h.zh}</div>
              </button>
            `).join('')}
          </div>
          ${doneCount >= totalGood ? `
            <div class="clean-finish-box">
              <p><b>妈妈小叮嘱：</b>"Can I play on Mum's phone?" — <b>"No, you shouldn't play on the phone so often."</b></p>
              <button class="btn-primary btn-lg" id="btn-u4-claim">💚 领取健康活力奖励 (+45 🪙 & 满体力！)</button>
            </div>
          ` : ''}
        </div>
      `;
      SI.UI.openModal('💪 Unit 4 · 健康好习惯打卡墙', '💚', html);
      const root = document.getElementById('modal-content');
      bindWordChips(root);
      root.querySelector('#btn-u4-speak').addEventListener('click', () => SI.Audio.speak('How can we stay healthy?'));

      root.querySelectorAll('.clean-tile').forEach((btn) => {
        btn.addEventListener('click', () => {
          const h = habits.find((x) => x.id === btn.dataset.id);
          if (!h) return;
          if (!h.good) {
            SI.Audio.playSfx('wrong');
            SI.Audio.speak("No, you shouldn't play on the phone so often.");
            SI.Learning.recordTeacherItem('u4_s3', true, SI.State.data.dayCount);
            SI.UI.toast("📱 No, you shouldn't play on the phone so often!（不应该总玩手机哦！）", 3200);
            return;
          }
          if (!h.done) {
            h.done = true;
            SI.Audio.playSfx('sparkle');
            SI.Audio.speak(h.en);
            SI.Learning.recordTeacherItem(h.id, true, SI.State.data.dayCount);
            render();
          }
        });
      });

      const claimBtn = root.querySelector('#btn-u4-claim');
      if (claimBtn) {
        claimBtn.addEventListener('click', () => {
          SI.State.data.flags.unit4HealthDoneDay = SI.State.data.dayCount;
          SI.State.data.hp = SI.State.data.maxHp;
          SI.State.addCoins(45);
          SI.State.addPlayerXp(30);
          ['u4_s1', 'u4_s2', 'u4_s3', 'u4_check_phone'].forEach((id) => SI.Learning.recordTeacherItem(id, true, SI.State.data.dayCount));
          SI.Learning.stats.tasksCompleted += 1;
          SI.State.save();
          SI.Audio.playSfx('fanfare');
          SI.UI.closeModal();
          SI.UI.toast('💚 健康打卡完成！体力已满，获得 +45 金币！');
          if (onDone) onDone();
        });
      }
    }
    SI.Audio.speak('How can we stay healthy?');
    render();
  }

  // =========================================================================
  // 13. UNIT 6: NATURE PARK & EXTREME WEATHER RESCUE (All 14 Unit 6 Items!)
  // =========================================================================
  function openWeatherRescueGame(onDone) {
    const stages = [
      {
        en: 'There are many rivers in this nature park. Is there a waterfall in the forest?',
        zh: '森林里有瀑布吗？（看看星星岛北边的彩虹瀑布！）',
        options: [
          { en: 'Yes, there is.', zh: '是的，这里有。', ok: true, tid: 'u6_s3' },
          { en: "No, there isn't.", zh: '不，这里没有。', ok: false, tid: 'u6_s5' }
        ]
      },
      {
        en: 'Is there a famous mountain in the nature park?',
        zh: '自然公园里有名山吗？按课本对话选择否定回答：',
        options: [
          { en: "No, there isn't.", zh: '不，这里没有。', ok: true, tid: 'u6_s5' },
          { en: 'Yes, there are.', zh: '复数形式不匹配 is there 哦', ok: false, tid: 'u6_s4' }
        ]
      },
      {
        en: 'There will be heavy rain this afternoon! Watch out for flood, fog, fire, and snowstorm!',
        zh: '气象预警！请点击听懂【洪水；水灾】对应的英文单词：',
        options: [
          { en: 'flood', zh: '🌊 洪水；水灾', ok: true, tid: 'u6_flood' },
          { en: 'fog', zh: '🌫️ 雾气', ok: false, tid: 'u6_fog' },
          { en: 'fire', zh: '🔥 火；火灾', ok: false, tid: 'u6_fire' },
          { en: 'snowstorm', zh: '❄️ 大雪，暴雪', ok: false, tid: 'u6_snowstorm' }
        ]
      },
      {
        en: 'Emergency alert! Which word means 大雪，暴雪?',
        zh: '最后一道气象预警：哪个单词表示【大雪，暴雪】？',
        options: [
          { en: 'snowstorm', zh: '❄️ 大雪，暴雪', ok: true, tid: 'u6_snowstorm' },
          { en: 'fog', zh: '🌫️ 雾气', ok: false, tid: 'u6_fog' },
          { en: 'fire', zh: '🔥 火；火灾', ok: false, tid: 'u6_fire' },
          { en: 'flood', zh: '🌊 洪水；水灾', ok: false, tid: 'u6_flood' }
        ]
      }
    ];
    let step = 0;

    function render() {
      if (step >= stages.length) {
        SI.State.data.flags.unit6WeatherDone = true;
        SI.State.addCoins(60);
        SI.State.addPlayerXp(35);
        ['u6_river', 'u6_waterfall', 'u6_forest', 'u6_mountain', 'u6_fog', 'u6_flood', 'u6_fire', 'u6_snowstorm', 'u6_s1', 'u6_s2', 'u6_s3', 'u6_s4', 'u6_s5', 'u6_s6'].forEach((id) =>
          SI.Learning.recordTeacherItem(id, true, SI.State.data.dayCount)
        );
        SI.Learning.stats.tasksCompleted += 1;
        SI.State.save();
        SI.Audio.playSfx('fanfare');
        SI.UI.openModal('🌦️ Unit 6 · 自然与气象预警通关！', '🌊', `
          <div class="hatch-celebration">
            <div class="hatch-egg-anim">🌦️</div>
            <h3>太棒了！你成了星星岛首席小小气象员！</h3>
            <p>获得 <b>+60 金币 🪙</b>，Unit 6 自然公园与极端天气词句已全部解锁！</p>
            <button class="btn-primary btn-lg" id="btn-u6-end">继续探险！</button>
          </div>
        `);
        document.getElementById('btn-u6-end').addEventListener('click', () => { SI.UI.closeModal(); if (onDone) onDone(); });
        return;
      }

      const st = stages[step];
      SI.Audio.speak(st.en);
      const html = `
        <div class="unit-quest-card">
          <div class="rest-topbar"><span>Unit 6 自然公园与极端天气预警</span><span>第 ${step + 1} / ${stages.length} 关</span></div>
          <div class="kitchen-request-bar">
            <div class="kitchen-spirit-avatar">🌦️</div>
            <div class="kitchen-bubble">
              <div class="kitchen-en">${renderClickableSentence(st.en)}</div>
              <div class="kitchen-zh">${st.zh}</div>
            </div>
            <button class="btn-mini" id="btn-u6-speak">🔊 重听</button>
          </div>
          <div class="fridge-grid">
            ${shuffle(st.options).map((op) => `
              <button class="fridge-item" data-ok="${op.ok ? '1' : '0'}" data-tid="${op.tid}" data-en="${op.en}">
                <div><b>${op.en}</b><br><small class="muted">${op.zh}</small></div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      SI.UI.openModal('🌦️ Unit 6 · 自然公园气象站', '🌦️', html);
      const root = document.getElementById('modal-content');
      bindWordChips(root);
      root.querySelector('#btn-u6-speak').addEventListener('click', () => SI.Audio.speak(st.en));
      root.querySelectorAll('.fridge-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ok = btn.dataset.ok === '1';
          SI.Learning.recordTeacherItem(btn.dataset.tid, ok, SI.State.data.dayCount);
          if (ok) {
            SI.Audio.playSfx('sparkle');
            SI.Audio.speak(btn.dataset.en);
            step += 1;
            setTimeout(render, 650);
          } else {
            SI.Audio.playSfx('wrong');
            SI.Audio.speak(btn.dataset.en);
            SI.UI.toast('再听听看，换一个答案试试哦！');
          }
        });
      });
    }
    render();
  }

  SI.MiniGames = {
    renderClickableSentence,
    bindWordChips,
    openStarterEggModal,
    openFirstKitchen,
    openRestaurantClean,
    openRestaurantService,
    openBotanyLab,
    openSpellingPuzzle,
    openFishingGame,
    openSpiritBattle,
    openHomeInterior,
    openEmotionRescue,
    openSchoolScheduleGame,
    openHealthyHabitsGame,
    openWeatherRescueGame
  };
})(window.StarIsland);
