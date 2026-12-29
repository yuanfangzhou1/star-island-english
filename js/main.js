/**
 * Main Game Loop, Multi-Scene Exploration (Overworld + 4 Walkable Interiors/Dungeons),
 * Smooth A* Click-to-Walk, Direct Juicy Spirit Skills & All Unit 1–6 Interactions
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  let renderer = null;
  let cutscene = null;
  let running = false;
  let keys = {};
  let joyVec = { x: 0, y: 0 };
  let walkPath = [];
  let pendingInteract = null;
  let spiritPos = { x: 0, y: 0 };
  let speedBoostTimer = 0;
  let lastZoneId = null;
  let stepSfxTimer = 0;
  let nearbyTarget = null;
  let lastNearbyId = null;
  let timeAccumulator = 0;
  let playTimerSec = 0;
  let dailyReminderShown = false;
  let sceneCooldown = 0;

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  /**
   * Automatic OTA Hot-Update Checker for iPad PWA!
   * Compares local build in index.html against remote version.json (no-store).
   * Preserves 100% of localStorage saves & 85-word learning records on upgrade!
   */
  async function checkForAppUpdate() {
    if (!location.protocol.startsWith('http')) return;
    const localBuild = Number(document.body.dataset.build || 0);
    if (!localBuild) return;
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const remote = await res.json();
      if (remote && Number(remote.build) > localBuild) {
        const banner = document.getElementById('update-banner');
        const txt = document.getElementById('update-banner-text');
        if (banner && txt) {
          txt.textContent = `✨ 发现新版本 v${remote.version}：${remote.notes || '体验已优化'}（存档完全保留）`;
          banner.classList.remove('hidden');
        }
      }
    } catch (e) {
      // Offline on iPad — silently stay on cached version!
    }
  }

  async function applyAppUpdate() {
    SI.State.save();
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch (e) {}
    const url = new URL(location.href);
    url.searchParams.set('_upd', String(Date.now()));
    location.replace(url.toString());
  }

  function init() {
    SI.UI.initUIListeners();
    const updBtn = document.getElementById('btn-apply-update');
    const disBtn = document.getElementById('btn-dismiss-update');
    if (updBtn) updBtn.addEventListener('click', applyAppUpdate);
    if (disBtn) disBtn.addEventListener('click', () => document.getElementById('update-banner').classList.add('hidden'));
    const verTag = document.getElementById('app-version-tag');
    if (verTag) verTag.textContent = `版本 v${document.body.dataset.version || '1.0.0'} (Build ${document.body.dataset.build || '11'}) · 支持 iPad 离线与自动更新`;
    checkForAppUpdate();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkForAppUpdate();
    });
    const canvas = document.getElementById('game-canvas');
    renderer = new SI.WorldRenderer(canvas);
    renderer.resize();
    window.addEventListener('resize', () => {
      renderer.resize();
      if (cutscene) cutscene.resize();
    });

    const btnContinue = document.getElementById('btn-continue');
    if (SI.State.hasSave()) btnContinue.classList.remove('hidden');

    btnContinue.addEventListener('click', () => {
      SI.Audio.unlock();
      SI.Audio.playSfx('sparkle');
      SI.State.load();
      if (!SI.State.data.currentScene) SI.State.data.currentScene = 'overworld';
      SI.Audio.refreshVoices();
      enterWorld();
    });

    document.getElementById('btn-new-game').addEventListener('click', () => {
      SI.Audio.unlock();
      SI.Audio.playSfx('sparkle');
      SI.State.resetNewGame();
      SI.Audio.refreshVoices();
      startOpeningCutscene();
    });

    document.getElementById('btn-title-parent').addEventListener('click', () => {
      SI.Audio.unlock();
      if (SI.State.hasSave()) SI.State.load();
      SI.UI.openParentGate();
    });

    document.getElementById('btn-cutscene-next').addEventListener('click', () => { SI.Audio.playSfx('click'); if (cutscene) cutscene.nextStage(); });
    document.getElementById('btn-cutscene-replay').addEventListener('click', () => { if (cutscene) cutscene.replayCurrent(); });
    document.getElementById('btn-cutscene-skip').addEventListener('click', () => { if (cutscene) cutscene.stop(); finishCutscene(); });

    // HUD buttons
    document.getElementById('btn-exit-scene').addEventListener('click', () => exitCurrentScene());
    document.getElementById('btn-bag').addEventListener('click', () => { SI.Audio.playSfx('click'); SI.UI.openBagModal(); });
    document.getElementById('btn-spirits').addEventListener('click', () => { SI.Audio.playSfx('click'); SI.UI.openSpiritsModal(); });
    document.getElementById('btn-map').addEventListener('click', () => {
      SI.Audio.playSfx('click');
      SI.UI.openMapModal(() => {
        spiritPos.x = SI.State.data.x - 32;
        spiritPos.y = SI.State.data.y + 12;
        clearWalkPath();
        renderer.snapCamera(SI.State.data);
        SI.UI.updateHUD(true);
      });
    });
    document.getElementById('btn-quests').addEventListener('click', () => { SI.Audio.playSfx('click'); SI.UI.openQuestsModal(); });
    document.getElementById('btn-wordbook').addEventListener('click', () => { SI.Audio.playSfx('click'); SI.UI.openWordBookModal(1); });
    document.getElementById('btn-help').addEventListener('click', () => { SI.Audio.playSfx('click'); SI.UI.openKidGuideModal(); });
    document.getElementById('hud-quest-chip').addEventListener('click', () => {
      SI.Audio.playSfx('sparkle');
      guideToNextStep();
    });
    document.getElementById('hud-spirit-pill').addEventListener('click', () => { SI.Audio.playSfx('click'); SI.UI.openSpiritsModal(); });
    document.getElementById('hud-time-chip').addEventListener('click', () => {
      const d = SI.State.data;
      const dayEn = SI.DAYS_OF_WEEK[d.dayOfWeekIdx];
      SI.Audio.speak(`Today is ${dayEn}. It is ${d.weather}.`);
      SI.Learning.recordExposure(SI.DAY_WORD_IDS[d.dayOfWeekIdx], d.dayCount);
      SI.UI.toast(`📅 ${dayEn} · ${d.weather}（走进【我的小木屋】点大床就能切换明天/夜晚/雨天！）`, 3000);
    });
    document.getElementById('btn-sound').addEventListener('click', () => SI.UI.openAudioSettingsModal());
    document.getElementById('btn-parent').addEventListener('click', () => { SI.Audio.playSfx('click'); SI.UI.openParentGate(); });

    document.getElementById('btn-interact').addEventListener('click', () => triggerInteract());
    document.getElementById('btn-skill').addEventListener('click', () => triggerSpiritSkill());

    setupKeyboard();
    setupCanvasPointer();
    setupVirtualJoystick();
  }

  function clearWalkPath() {
    walkPath = [];
    pendingInteract = null;
    if (renderer) renderer.walkPath = [];
  }

  /** Smooth Cinema Iris Scene Transition into Home / Bistro / Waterfall Cave / Starlight Mine / Overworld */
  function switchScene(sceneId, customX = null, customY = null) {
    if (renderer.iris) return;
    clearWalkPath();
    SI.Audio.playSfx('sparkle');
    renderer.startIrisTransition(() => {
      const d = SI.State.data;
      d.currentScene = sceneId;
      if (sceneId === 'overworld') {
        if (customX !== null) d.x = customX;
        if (customY !== null) d.y = customY;
        const z = SI.Map.getZoneAt(d.x, d.y);
        lastZoneId = z.id;
        SI.UI.showZoneBanner(z);
      } else {
        const sc = SI.Scenes.get(sceneId);
        d.x = customX !== null ? customX : sc.spawnX;
        d.y = customY !== null ? customY : sc.spawnY;
        d.dir = 'up';
        SI.UI.showZoneBanner({ en: sc.nameEn, zh: sc.nameZh, icon: '' });
      }
      spiritPos = { x: d.x - 32, y: d.y + 12 };
      sceneCooldown = 0.7;
      renderer.snapCamera(d);
      SI.State.save();
      SI.UI.updateHUD(true);
    });
  }

  function exitCurrentScene(afterExitCb = null) {
    const d = SI.State.data;
    if (!d.currentScene || d.currentScene === 'overworld') {
      if (afterExitCb) afterExitCb();
      return;
    }
    const sc = SI.Scenes.get(d.currentScene);
    const dest = sc && sc.exitTo ? sc.exitTo : { x: 35 * 48, y: 39 * 48 };
    switchScene('overworld', dest.x, dest.y);
    if (afterExitCb) setTimeout(afterExitCb, 650);
  }

  /** One-tap Smart Auto-Guide directly to the exact next micro-step (wood, stone, chest, bridge, dust, boss!) */
  function guideToNextStep() {
    const d = SI.State.data;
    const step = SI.State.getSmartNextStep();
    if (!step || step.freePlay) {
      SI.UI.openQuestsModal();
      return;
    }
    const curScene = d.currentScene || 'overworld';
    if (curScene !== step.scene) {
      if (curScene !== 'overworld') {
        SI.UI.toast(`🚪 先走出屋外，带你去【${step.short}】！`, 2600);
        exitCurrentScene(() => guideToNextStep());
        return;
      }
    }
    const path = SI.Scenes.findPath(curScene, d.x, d.y, step.x, step.y, d);
    if (path.length) {
      walkPath = path;
      pendingInteract = step.targetEntityId ? findInteractableById(step.targetEntityId) : null;
      renderer.walkPath = walkPath;
      renderer.spawnTapRipple(step.x, step.y, '#fb923c');
      SI.UI.toast(`🧭 自动带你去：【${step.short}】！`, 2400);
    } else {
      SI.UI.toast(`🗺️ 目标在【${step.short}】，点右上角地图可直接飞过去！`, 2800);
    }
  }

  function findInteractableById(id) {
    const d = SI.State.data;
    const e = SI.Map.entities.find((x) => x.id === id);
    return e ? decorateEntityMeta(e, d) : null;
  }

  function bounceCoinHud() {
    const chip = document.querySelector('.coin-chip');
    if (!chip) return;
    chip.classList.remove('coin-pop');
    void chip.offsetWidth;
    chip.classList.add('coin-pop');
  }

  function startOpeningCutscene() {
    document.getElementById('title-screen').classList.add('hidden');
    document.getElementById('cutscene-screen').classList.remove('hidden');
    cutscene = new SI.CutscenePlayer(document.getElementById('cutscene-canvas'));
    cutscene.start(() => finishCutscene());
  }

  function finishCutscene() {
    document.getElementById('cutscene-screen').classList.add('hidden');
    SI.State.data.flags.introDone = true;
    SI.State.save();
    enterWorld();
    SI.UI.toast('🏝️ 欢迎来到星星岛！点击任意地面、建筑或人物即可走过去探索！', 4200);
  }

  function enterWorld() {
    document.getElementById('title-screen').classList.add('hidden');
    document.getElementById('cutscene-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    const d = SI.State.data;
    // Self-healing safety check: ensure player is NEVER out-of-bounds inside an interior room!
    if (d.currentScene && d.currentScene !== 'overworld') {
      const sc = SI.Scenes.get(d.currentScene);
      if (!sc) {
        d.currentScene = 'overworld';
      } else if (!SI.Scenes.isWalkable(d.currentScene, d.x, d.y, d)) {
        d.x = sc.spawnX;
        d.y = sc.spawnY;
      }
    }
    spiritPos = { x: d.x - 36, y: d.y + 10 };
    renderer.snapCamera(d);
    if (d.currentScene === 'overworld') {
      const z = SI.Map.getZoneAt(d.x, d.y);
      lastZoneId = z.id;
      SI.UI.showZoneBanner(z);
    }
    SI.UI.updateHUD(true);

    if (!running) {
      running = true;
      let last = performance.now();
      const frame = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        update(dt);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  }

  // =========================================================================
  // INPUTS: KEYBOARD, A* CLICK-TO-WALK + HOVER, VIRTUAL JOYSTICK
  // =========================================================================
  function setupKeyboard() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (SI.UI.isModalOpen()) {
        if (k === 'escape') SI.UI.closeModal();
        return;
      }
      if (SI.UI.isDialogueOpen()) {
        if (k === 'escape') SI.UI.closeDialogue();
        else if (k === ' ' || k === 'enter' || k === 'e') {
          e.preventDefault();
          const nextBtn = document.getElementById('btn-dialogue-next');
          const firstChoice = document.querySelector('#dialogue-choices .choice-btn');
          if (!nextBtn.classList.contains('hidden')) nextBtn.click();
          else if (firstChoice) firstChoice.click();
        } else if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
          SI.UI.closeDialogue();
        }
        return;
      }
      if (!running) return;
      if (k === ' ' || k === 'e' || k === 'enter') { e.preventDefault(); triggerInteract(); }
      else if (k === 'f') triggerSpiritSkill();
      else if (k === 'b') SI.UI.openBagModal();
      else if (k === 'p') SI.UI.openSpiritsModal();
      else if (k === 'm') SI.UI.openMapModal();
      else if (k === 'q') SI.UI.openQuestsModal();
    });
    window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  }

  function setupCanvasPointer() {
    const canvas = document.getElementById('game-canvas');

    canvas.addEventListener('pointermove', (e) => {
      if (!running || SI.UI.isModalOpen() || SI.UI.isDialogueOpen()) return;
      const rect = canvas.getBoundingClientRect();
      const wx = e.clientX - rect.left + renderer.camX;
      const wy = e.clientY - rect.top + renderer.camY;
      const hit = findInteractableAtPoint(wx, wy);
      renderer.hoverTarget = hit;
      canvas.style.cursor = hit ? 'pointer' : 'default';
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!running || SI.UI.isModalOpen() || renderer.iris) return;
      if (SI.UI.isDialogueOpen()) SI.UI.closeDialogue();
      SI.Audio.unlock();

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const d = SI.State.data;
      const curScene = d.currentScene || 'overworld';

      // Click floating Quest Compass Beacon (works in BOTH Overworld & Interiors!) -> auto-walk straight there!
      const qpr = renderer.questPointerRect;
      if (qpr && sx >= qpr.x && sx <= qpr.x + qpr.w && sy >= qpr.y && sy <= qpr.y + qpr.h) {
        SI.Audio.playSfx('sparkle');
        guideToNextStep();
        return;
      }

      const wx = sx + renderer.camX;
      const wy = sy + renderer.camY;
      renderer.spawnTapRipple(wx, wy, '#fef08a');

      const clickedTarget = findInteractableAtPoint(wx, wy);
      if (clickedTarget) {
        const dist = Math.hypot(clickedTarget.x - d.x, clickedTarget.y - d.y);
        if (dist <= 105) {
          clearWalkPath();
          if (Math.abs(clickedTarget.x - d.x) > Math.abs(clickedTarget.y - d.y)) d.dir = clickedTarget.x < d.x ? 'left' : 'right';
          else d.dir = clickedTarget.y < d.y ? 'up' : 'down';
          interactWith(clickedTarget);
          return;
        }
        const goalY = clickedTarget.kind === 'building' ? clickedTarget.y + 18 : clickedTarget.y + 20;
        const path = SI.Scenes.findPath(curScene, d.x, d.y, clickedTarget.x, goalY, d);
        if (path.length) {
          walkPath = path;
          pendingInteract = clickedTarget;
          renderer.walkPath = walkPath;
        } else {
          SI.UI.toast('前方被封印或断桥挡住啦，先解开机关就能过去！', 2200);
        }
        return;
      }

      const path = SI.Scenes.findPath(curScene, d.x, d.y, wx, wy, d);
      if (path.length) {
        walkPath = path;
        pendingInteract = null;
        renderer.walkPath = walkPath;
      }
    });
  }

  function setupVirtualJoystick() {
    const base = document.getElementById('joystick-base');
    const knob = document.getElementById('joystick-knob');
    let activePtr = null;

    function updateJoy(clientX, clientY) {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      let dx = clientX - cx, dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      knob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      joyVec.x = dx / maxR; joyVec.y = dy / maxR;
      if (Math.abs(joyVec.x) > 0.1 || Math.abs(joyVec.y) > 0.1) clearWalkPath();
    }

    base.addEventListener('pointerdown', (e) => { SI.Audio.unlock(); activePtr = e.pointerId; base.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === activePtr) updateJoy(e.clientX, e.clientY); });
    const resetJoy = (e) => { if (e.pointerId !== activePtr) return; activePtr = null; joyVec = { x: 0, y: 0 }; knob.style.transform = 'translate3d(0px, 0px, 0)'; };
    base.addEventListener('pointerup', resetJoy);
    base.addEventListener('pointercancel', resetJoy);
  }

  // =========================================================================
  // 60FPS GAME LOOP UPDATE
  // =========================================================================
  function update(dt) {
    const d = SI.State.data;
    const curScene = d.currentScene || 'overworld';
    const paused = SI.UI.isModalOpen() || SI.UI.isDialogueOpen() || !!renderer.iris;
    if (sceneCooldown > 0) sceneCooldown = Math.max(0, sceneCooldown - dt);

    playTimerSec += dt;
    if (playTimerSec >= 1) {
      SI.Learning.stats.totalPlaySeconds += Math.floor(playTimerSec);
      playTimerSec %= 1;
      const limitSec = (SI.Learning.settings.dailyLimitMin || 25) * 60;
      if (!dailyReminderShown && SI.Learning.stats.totalPlaySeconds >= limitSec && SI.Learning.stats.totalPlaySeconds > 600) {
        dailyReminderShown = true;
        SI.UI.toast(`⏰ 已经认真冒险 ${SI.Learning.settings.dailyLimitMin} 分钟啦！记得 rest your eyes 放松眼睛哦~`, 6000);
      }
    }

    if (!paused) {
      timeAccumulator += dt;
      if (timeAccumulator >= 3) {
        timeAccumulator -= 3;
        d.minute += 2;
        if (d.minute >= 60) { d.minute = 0; d.hour = (d.hour + 1) % 24; }
        SI.UI.updateHUD();
      }
    }

    if (speedBoostTimer > 0) speedBoostTimer = Math.max(0, speedBoostTimer - dt);

    let mx = 0, my = 0;
    if (!paused) {
      if (keys['w'] || keys['arrowup']) my -= 1;
      if (keys['s'] || keys['arrowdown']) my += 1;
      if (keys['a'] || keys['arrowleft']) mx -= 1;
      if (keys['d'] || keys['arrowright']) mx += 1;

      if (mx !== 0 || my !== 0) {
        clearWalkPath();
      } else if (Math.abs(joyVec.x) > 0.12 || Math.abs(joyVec.y) > 0.12) {
        mx = joyVec.x; my = joyVec.y;
      } else if (walkPath.length) {
        if (pendingInteract && Math.hypot(pendingInteract.x - d.x, pendingInteract.y - d.y) <= 84) {
          const targetObj = pendingInteract;
          clearWalkPath();
          interactWith(targetObj);
        } else {
          const nextPt = walkPath[0];
          const dx = nextPt.x - d.x, dy = nextPt.y - d.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 14) {
            walkPath.shift();
            if (!walkPath.length && pendingInteract) {
              const targetObj = pendingInteract;
              clearWalkPath();
              interactWith(targetObj);
            }
          } else {
            mx = dx / dist; my = dy / dist;
          }
        }
      }
    }

    const mag = Math.hypot(mx, my);
    let isWalking = false;
    if (mag > 0.05) {
      isWalking = true;
      mx /= mag; my /= mag;
      if (Math.abs(mx) > Math.abs(my)) d.dir = mx < 0 ? 'left' : 'right';
      else d.dir = my < 0 ? 'up' : 'down';

      const baseSpd = d.activeSpiritId === 'wind_rabbit' ? 235 : 196;
      const speed = baseSpd * (speedBoostTimer > 0 ? 1.45 : 1);
      const nx = d.x + mx * speed * dt;
      const ny = d.y + my * speed * dt;

      let moved = false;
      if (SI.Scenes.isWalkable(curScene, nx, d.y, d)) { d.x = nx; moved = true; }
      if (SI.Scenes.isWalkable(curScene, d.x, ny, d)) { d.y = ny; moved = true; }
      if (!moved && walkPath.length) walkPath.shift();

      if (moved && speedBoostTimer > 0 && Math.random() < 0.4) {
        renderer.spawnParticles(d.x, d.y + 8, '#38bdf8', 1);
      }

      stepSfxTimer -= dt;
      if (moved && stepSfxTimer <= 0) {
        SI.Audio.playSfx('step');
        stepSfxTimer = 0.28;
      }

      // Auto-exit when walking onto glowing Exit Mat inside any interior/dungeon!
      if (curScene !== 'overworld' && sceneCooldown <= 0) {
        const sc = SI.Scenes.get(curScene);
        const tc = Math.floor(d.x / SI.Map.TILE);
        const tr = Math.floor(d.y / SI.Map.TILE);
        if (sc && sc.grid[tr] && sc.grid[tr][tc] === SI.Scenes.IT.EXIT_MAT) {
          exitCurrentScene();
        }
      }
    }

    const spTargetX = d.x - (d.dir === 'right' ? 36 : d.dir === 'left' ? -36 : 24);
    const spTargetY = d.y + (d.dir === 'down' ? -28 : 24);
    spiritPos.x += (spTargetX - spiritPos.x) * Math.min(1, dt * 7);
    spiritPos.y += (spTargetY - spiritPos.y) * Math.min(1, dt * 7);

    if (curScene === 'overworld') {
      const curZone = SI.Map.getZoneAt(d.x, d.y);
      if (curZone.id !== lastZoneId) {
        lastZoneId = curZone.id;
        SI.UI.showZoneBanner(curZone);
        SI.UI.updateHUD();
      }
    }

    nearbyTarget = findNearestInteractable(d.x, d.y, 86);
    const nearId = nearbyTarget ? nearbyTarget.id : null;
    if (nearId !== lastNearbyId) {
      lastNearbyId = nearId;
      const btnA = document.getElementById('btn-interact');
      const lblA = document.getElementById('btn-interact-label');
      if (nearbyTarget) {
        btnA.classList.add('ready');
        lblA.textContent = nearbyTarget.shortAction || '互动';
      } else {
        btnA.classList.remove('ready');
        lblA.textContent = '互动';
      }
    }

    // Self-healing safety check if player somehow ends up outside interior bounds
    if (curScene !== 'overworld') {
      const sc = SI.Scenes.get(curScene);
      if (sc && (d.x < 0 || d.x > sc.width || d.y < 0 || d.y > sc.height)) {
        d.x = sc.spawnX;
        d.y = sc.spawnY;
        spiritPos = { x: d.x - 32, y: d.y + 12 };
        renderer.snapCamera(d);
      }
    }

    renderer.update(dt, d);
    renderer.render(d, spiritPos, nearbyTarget, isWalking, getActiveSceneQuestBeacon(curScene));
  }

  function getActiveSceneQuestBeacon(curScene) {
    const step = SI.State.getSmartNextStep();
    if (!step || step.freePlay) return null;
    if (curScene !== 'overworld' && step.scene !== curScene) {
      // Player is inside a room while next step is outside -> guide straight to the glowing Exit Mat!
      const sc = SI.Scenes.get(curScene);
      if (sc) {
        const exitEnt = sc.entities.find((e) => e.kind === 'scene_exit');
        if (exitEnt) {
          return { scene: curScene, x: exitEnt.x, y: exitEnt.y, short: `走出屋外 → ${step.short}`, icon: '🚪' };
        }
      }
    }
    return step;
  }

  // =========================================================================
  // INTERACTABLES FINDER (Supports Overworld + All 4 Walkable Interiors/Dungeons!)
  // =========================================================================
  function decorateEntityMeta(e, d) {
    let prompt = `Ⓐ ${e.nameZh || '互动'}`;
    let shortAction = '互动';
    if (e.kind === 'egg') { prompt = `Ⓐ 查看 ${e.nameZh}`; shortAction = '孵化蛋'; }
    else if (e.kind === 'farm') {
      const plot = d.farmPlots[e.plotIdx];
      if (plot.state === 'wild') { prompt = 'Ⓐ 翻土开垦'; shortAction = '翻土'; }
      else if (plot.state === 'tilled') { prompt = 'Ⓐ 播种 (seed)'; shortAction = '播种'; }
      else if (plot.weed) { prompt = 'Ⓐ 拔杂草'; shortAction = '除草'; }
      else if (plot.stage >= 3) { prompt = 'Ⓐ 收获作物！'; shortAction = '收获'; }
      else if (!plot.water) { prompt = 'Ⓐ 浇水'; shortAction = '浇水'; }
      else { prompt = '🌱 生长中 (回家睡一觉)'; shortAction = '观察'; }
    } else if (e.kind === 'resource') { prompt = `Ⓐ 采集 ${e.nameZh}`; shortAction = '采集'; }
    else if (e.kind === 'chest') { prompt = d.flags.openedChests[e.id] ? '已开启的宝箱' : `Ⓐ 打开 ${e.nameZh}`; shortAction = '开宝箱'; }
    else if (e.kind === 'bridge') { prompt = d.flags.bridgeFixed ? '🌉 星光大桥' : 'Ⓐ 修复断桥'; shortAction = '修桥'; }
    else if (e.kind === 'stone_gate') { prompt = '🌊 进入瀑布秘密水帘洞！'; shortAction = '进水帘洞'; }
    else if (e.kind === 'monster') { prompt = `⚔️ 挑战 ${e.nameZh}`; shortAction = '战斗'; }
    else if (e.kind === 'fishing') { prompt = '🎣 开始钓鱼'; shortAction = '钓鱼'; }
    else if (e.kind === 'signpost') { prompt = '🪧 查看英文路牌'; shortAction = '看路牌'; }
    else if (e.kind === 'health_board') { prompt = '💪 健康习惯打卡 (U4)'; shortAction = '打卡'; }
    else if (e.kind === 'weather_station') { prompt = '🌦️ 自然公园气象站 (U6)'; shortAction = '气象站'; }
    else if (e.kind === 'rest_dust') { prompt = `🧹 清扫 ${e.nameZh.split(' ')[0]}!`; shortAction = '清扫'; }
    else if (e.kind === 'rest_cook_counter' || e.kind === 'rest_guest') { prompt = '🍳 开始做菜接待客人！'; shortAction = '开始营业'; }
    else if (e.kind === 'mine_crystal') { prompt = '💥 砸碎星光矿石！'; shortAction = '挖矿'; }
    else if (e.kind === 'cave_rune_gate') { prompt = '🔮 解开水晶封印 (WATERFALL)'; shortAction = '解封印'; }
    else if (e.kind === 'cave_rainbow_egg') { prompt = '🥚 孵化彩虹秘境蛋！'; shortAction = '拿秘境蛋'; }
    else if (e.kind === 'scene_exit') { prompt = `🚪 ${e.nameZh}`; shortAction = '出去'; }
    else if (e.kind === 'portal_mine') { prompt = '⛰️ 进入星光矿洞地牢！'; shortAction = '进矿洞'; }
    e.prompt = prompt;
    e.shortAction = shortAction;
    return e;
  }

  function makeBuildingTarget(b) {
    const enterLabels = {
      home: '走进小木屋', restaurant: '走进餐厅', shop: '逛神秘商店',
      mine: '闯入星光矿洞', stage: '科技艺术节舞台', tent: '探险营地'
    };
    return {
      id: 'bldg_' + b.id,
      kind: 'building',
      building: b,
      x: b.doorX * SI.Map.TILE + 24,
      y: b.doorY * SI.Map.TILE + 12,
      nameZh: b.labelZh,
      shortAction: b.type === 'home' ? '进屋' : b.type === 'restaurant' ? '进餐厅' : b.type === 'mine' ? '进矿洞' : b.type === 'shop' ? '进商店' : '查看',
      prompt: `Ⓐ ${enterLabels[b.type] || '进入 ' + b.labelZh}`
    };
  }

  function findNearestInteractable(px, py, maxDist) {
    const d = SI.State.data;
    const curScene = d.currentScene || 'overworld';
    let best = null, bestD = maxDist;

    if (curScene !== 'overworld') {
      const sc = SI.Scenes.get(curScene);
      if (!sc) return null;
      for (let i = 0; i < sc.entities.length; i++) {
        const e = sc.entities[i];
        if (!renderer.isInteriorEntityVisible(e, d)) continue;
        const dist = Math.hypot(e.x - px, e.y - py);
        if (dist < bestD) { bestD = dist; best = decorateEntityMeta(e, d); }
      }
      return best;
    }

    for (let i = 0; i < SI.Map.BUILDINGS.length; i++) {
      const b = SI.Map.BUILDINGS[i];
      const bx = b.doorX * SI.Map.TILE + 24, by = b.doorY * SI.Map.TILE + 12;
      const dist = Math.hypot(bx - px, by - py);
      if (dist < bestD) { bestD = dist; best = makeBuildingTarget(b); }
    }
    for (let i = 0; i < SI.Map.entities.length; i++) {
      const e = SI.Map.entities[i];
      if (!renderer.isEntityVisible(e, d)) continue;
      const dist = Math.hypot(e.x - px, e.y - py);
      if (dist < bestD) { bestD = dist; best = decorateEntityMeta(e, d); }
    }
    return best;
  }

  function findInteractableAtPoint(wx, wy) {
    const d = SI.State.data;
    const curScene = d.currentScene || 'overworld';
    let best = null, bestD = 56;

    if (curScene !== 'overworld') {
      const sc = SI.Scenes.get(curScene);
      if (!sc) return null;
      for (let i = 0; i < sc.entities.length; i++) {
        const e = sc.entities[i];
        if (!renderer.isInteriorEntityVisible(e, d)) continue;
        const dist = Math.hypot(e.x - wx, (e.y - 8) - wy);
        if (dist < bestD) { bestD = dist; best = decorateEntityMeta(e, d); }
      }
      return best;
    }

    for (let i = 0; i < SI.Map.entities.length; i++) {
      const e = SI.Map.entities[i];
      if (!renderer.isEntityVisible(e, d)) continue;
      const dist = Math.hypot(e.x - wx, (e.y - 10) - wy);
      if (dist < bestD) { bestD = dist; best = decorateEntityMeta(e, d); }
    }
    if (best) return best;

    for (let i = 0; i < SI.Map.BUILDINGS.length; i++) {
      const b = SI.Map.BUILDINGS[i];
      const x1 = b.tileX * SI.Map.TILE - 6, y1 = b.tileY * SI.Map.TILE - 10;
      const x2 = (b.tileX + b.w) * SI.Map.TILE + 6, y2 = (b.tileY + b.h) * SI.Map.TILE + 28;
      if (wx >= x1 && wx <= x2 && wy >= y1 && wy <= y2) return makeBuildingTarget(b);
    }
    return null;
  }

  function triggerInteract() {
    if (SI.UI.isModalOpen() || SI.UI.isDialogueOpen()) return;
    if (nearbyTarget) interactWith(nearbyTarget);
    else SI.UI.toast('点击任意人物、门口、宝箱或农田，角色会自动走过去互动！', 2000);
  }

  // =========================================================================
  // DIRECT, SPECTACULAR SPIRIT FIELD SKILLS (Ⓑ Button / F Key)
  // =========================================================================
  function triggerSpiritSkill() {
    if (SI.UI.isModalOpen() || SI.UI.isDialogueOpen()) return;
    const sp = SI.State.getActiveSpirit();
    if (!sp) return SI.UI.toast('先去【精灵大树】孵化你的第一只精灵，就能释放炫酷技能！');
    const def = SI.SPIRITS_DB[sp.id];
    const d = SI.State.data;
    const curScene = d.currentScene || 'overworld';

    SI.Audio.playSfx('sparkle');
    renderer.spawnShockwave(spiritPos.x, spiritPos.y, def.colors.aura, 250);
    renderer.spawnParticles(spiritPos.x, spiritPos.y, def.colors.aura, 22);
    renderer.triggerShake(0.28);
    renderer.triggerFlash(def.colors.aura, 0.22);
    SI.Audio.speak(def.introEn);

    // DIRECT FEEDBACK: If standing near the branch-covered Mushroom Grove chest, ANY spirit skill blasts the branches & pops it open!
    if (curScene === 'overworld' && !d.flags.firstChestOpened) {
      const chest = SI.Map.entities.find((e) => e.id === 'first_chest');
      if (chest && Math.hypot(chest.x - d.x, chest.y - d.y) < 160) {
        renderer.showSpiritCallout(`💥 ${def.skillName}·劈开树枝!`);
        renderer.spawnParticles(chest.x, chest.y, '#4ade80', 32);
        renderer.spawnFireworks(2);
        interactWith(chest);
        return;
      }
    }

    // DIRECT FEEDBACK INSIDE STARLIGHT MINE: Smash nearby glowing crystal ore!
    if (curScene === 'starlight_mine') {
      if (!d.flags.minedCrystals) d.flags.minedCrystals = {};
      const sc = SI.Scenes.get('starlight_mine');
      let smashed = 0;
      sc.entities.forEach((e) => {
        if (e.kind === 'mine_crystal' && !d.flags.minedCrystals[e.id] && Math.hypot(e.x - d.x, e.y - d.y) < 260) {
          d.flags.minedCrystals[e.id] = true;
          SI.State.addCoins(45);
          d.inventory.stone += 2;
          smashed += 1;
          renderer.spawnParticles(e.x, e.y, '#c084fc', 28);
          renderer.spawnFlyingLoot(e.x, e.y, d.x, d.y, '💎', 3);
          renderer.spawnFloatingText(e.x, e.y - 20, '💥 +45 🪙 +2🪨', '#f5d0fe');
          bounceCoinHud();
        }
      });
      if (smashed > 0) {
        renderer.showSpiritCallout('💎 震碎星光矿脉!');
        SI.Audio.playSfx('coin');
        SI.State.save();
        SI.UI.updateHUD(true);
        return;
      }
    }

    // DIRECT FEEDBACK INSIDE DIRTY RESTAURANT: Sweep nearby dust in one blast!
    if (curScene === 'restaurant_interior' && !d.restaurant.cleaned) {
      if (!d.flags.cleanedDust) d.flags.cleanedDust = {};
      const sc = SI.Scenes.get('restaurant_interior');
      let swept = 0;
      sc.entities.forEach((e) => {
        if (e.kind === 'rest_dust' && !d.flags.cleanedDust[e.id] && Math.hypot(e.x - d.x, e.y - d.y) < 250) {
          sweepRestaurantDust(e);
          swept += 1;
        }
      });
      if (swept > 0) {
        renderer.showSpiritCallout('✨ 一键大扫除!');
        return;
      }
    }

    if (sp.id === 'star_cat' || sp.id === 'wise_owl') {
      renderer.showSpiritCallout('✨ 寻宝雷达发射!');
      const chests = SI.Map.entities.filter((e) => (e.kind === 'chest' && !d.flags.openedChests[e.id]) || (e.kind === 'bottle' && !d.flags.bottlesFound[e.id]));
      if (curScene === 'overworld' && chests.length) {
        chests.sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y));
        const c = chests[0];
        renderer.spawnCometTrail(spiritPos.x, spiritPos.y, c.x, c.y, '#fde047');
        const dirH = c.x < d.x - 60 ? '左边(西)' : c.x > d.x + 60 ? '右边(东)' : '';
        const dirV = c.y < d.y - 60 ? '上边(北)' : c.y > d.y + 60 ? '下边(南)' : '';
        renderer.spawnFloatingText(d.x, d.y - 42, `✨ 宝箱在${dirV}${dirH}!`, '#fef08a');
        SI.UI.toast(`🐱 金色流星飞向了宝藏方向：【${dirV}${dirH || '就在眼前'}】！`, 3200);
      } else {
        SI.UI.toast('✨ 附近隐藏宝藏已全部找到！');
      }
    } else if (sp.id === 'wind_rabbit') {
      speedBoostTimer = 8;
      renderer.showSpiritCallout('💨 疾风冲刺!');
      renderer.spawnFloatingText(d.x, d.y - 38, '💨 速度暴增 8 秒!', '#38bdf8');
    } else if (sp.id === 'rock_bear') {
      renderer.showSpiritCallout('💥 巨力碎石!');
      let count = 0;
      if (curScene === 'overworld') {
        SI.Map.entities.forEach((e) => {
          if (e.kind === 'resource' && e.resType === 'stone' && d.flags.collectedNodes[e.id] !== d.dayCount && Math.hypot(e.x - d.x, e.y - d.y) < 320) {
            d.flags.collectedNodes[e.id] = d.dayCount;
            d.inventory.stone += 2;
            count += 2;
            renderer.spawnParticles(e.x, e.y, '#fb923c', 22);
            renderer.spawnFlyingLoot(e.x, e.y, d.x, d.y, '🪨', 2);
            renderer.spawnFloatingText(e.x, e.y - 16, '💥 +2 🪨', '#fde68a');
          }
        });
      }
      if (count > 0) {
        SI.Audio.playSfx('coin');
        SI.State.save();
        SI.UI.toast(`🐻 轰隆！岩石熊震碎附近石堆，双倍收获 +${count} 石头！`, 2800);
      } else {
        SI.UI.toast('🐻 靠近石头堆或矿石按 Ⓑ，可以轰飞石头拿双倍奖励！', 2400);
      }
    } else if (sp.id === 'acorn_squirrel') {
      renderer.showSpiritCallout('🐿️ 旋风采集!');
      let gathered = 0;
      if (curScene === 'overworld') {
        SI.Map.entities.forEach((e) => {
          if (e.kind === 'resource' && d.flags.collectedNodes[e.id] !== d.dayCount && Math.hypot(e.x - d.x, e.y - d.y) < 360) {
            d.flags.collectedNodes[e.id] = d.dayCount;
            if (e.resType === 'wood') d.inventory.wood += 2;
            else if (e.resType === 'stone') d.inventory.stone += 1;
            else d.inventory.shells += 1;
            gathered += 1;
            renderer.spawnParticles(e.x, e.y, '#a3e635', 14);
          }
        });
      }
      SI.State.save();
      SI.UI.toast(gathered ? `🐿️ 一键吸入周围 ${gathered} 处木材/石头/贝壳！` : '🐿️ 周围暂时没有资源可采集哦！');
    } else if (sp.id === 'bubble_frog') {
      renderer.showSpiritCallout('💧 甘霖浇水!');
      let watered = 0;
      d.farmPlots.forEach((p) => { if (p.state === 'planted' && !p.water) { p.water = true; watered += 1; } });
      SI.State.save();
      SI.UI.toast(watered ? `🐸 一场清凉甘霖，帮农场 ${watered} 块作物全部浇好水啦！` : '🐸 农场里没有口渴的作物哦！');
    } else {
      speedBoostTimer = 6;
      renderer.showSpiritCallout(`✨ ${def.skillName}!`);
      renderer.spawnFloatingText(d.x, d.y - 38, `✨ ${def.skillName}!`, def.colors.aura);
    }
    SI.UI.updateHUD(true);
  }

  function sweepRestaurantDust(dustEntity) {
    const d = SI.State.data;
    if (!d.flags.cleanedDust) d.flags.cleanedDust = {};
    if (d.flags.cleanedDust[dustEntity.id]) return;
    d.flags.cleanedDust[dustEntity.id] = true;
    SI.Audio.playSfx('sparkle');
    renderer.spawnParticles(dustEntity.x, dustEntity.y, '#fef08a', 26);
    renderer.triggerShake(0.18);
    const doneCount = Object.keys(d.flags.cleanedDust).length;
    renderer.spawnFloatingText(dustEntity.x, dustEntity.y - 20, `✨ 亮晶晶! (${doneCount}/5)`, '#4ade80');
    SI.Audio.speak('Clean!');

    if (doneCount >= 5) {
      // INSTANT LIVE TRANSFORMATION OF THE ENTIRE RESTAURANT ROOM!!
      d.restaurant.cleaned = true;
      d.restaurant.unlocked = true;
      d.flags.restaurantOpened = true;
      SI.State.unlockLetter('letter_festival');
      SI.State.addCoins(40);
      SI.State.addPlayerXp(35);
      SI.Learning.stats.tasksCompleted += 1;
      SI.State.save();
      SI.Audio.playSfx('fanfare');
      renderer.showHeroBanner('星光餐厅华丽开业！', '快点大厨台或小熊客人开始做菜赚金币！', '🍳');
      bounceCoinHud();
      SI.UI.toast('🎊 哇！！餐厅瞬间变身星光美食屋！点【大厨烹饪台】或小熊客人开始做菜吧！', 5000);
      SI.UI.updateHUD(true);
    } else {
      SI.State.save();
      SI.UI.toast(`🧹 打扫干净一处！还剩 ${5 - doneCount} 处（也可以按 Ⓑ 用精灵技能一键清扫！）`, 2400);
    }
  }

  // =========================================================================
  // ALL WORLD + INTERIOR/DUNGEON INTERACTION HANDLERS
  // =========================================================================
  function interactWith(target) {
    const d = SI.State.data;
    const f = d.flags;
    SI.Audio.playSfx('click');

    // --- INTERIOR / DUNGEON SPECIFIC INTERACTIONS ---
    if (target.kind === 'scene_exit') { exitCurrentScene(); return; }
    if (target.kind === 'portal_mine') { switchScene('starlight_mine'); return; }
    if (target.kind === 'home_bed' || target.kind === 'home_decor_bench') {
      SI.MiniGames.openHomeInterior(() => SI.UI.updateHUD(true));
      return;
    }
    if (target.kind === 'fireplace') {
      renderer.spawnParticles(target.x, target.y, '#fb923c', 18);
      SI.UI.toast('🔥 壁炉暖烘烘的！体力恢复满满！');
      d.hp = d.maxHp; SI.UI.updateHUD(true);
      return;
    }
    if (target.kind === 'home_wordbook') { SI.UI.openWordBookModal(1); return; }
    if (target.kind === 'rest_dust') { sweepRestaurantDust(target); return; }
    if (target.kind === 'rest_cook_counter' || target.kind === 'rest_guest') {
      SI.MiniGames.openRestaurantService(() => {
        renderer.spawnFireworks(2);
        SI.UI.updateHUD(true);
      });
      return;
    }
    if (target.kind === 'rest_fridge') {
      SI.Audio.speak("Can I have some ice cream? Sure!");
      SI.Learning.recordTeacherItem('u5_s5', true, d.dayCount);
      SI.Learning.recordTeacherItem('u5_s6', true, d.dayCount);
      renderer.spawnParticles(target.x, target.y, '#7dd3fc', 16);
      SI.UI.toast('🍦 "Can I have some ice cream?" — "Sure!" (Unit 5 重点句)', 3200);
      return;
    }
    if (target.kind === 'cave_rune_gate') {
      SI.MiniGames.openSpellingPuzzle({
        wordId: 'waterfall',
        title: '🔮 击碎水晶封印 (Unit 6)',
        storyZh: '拼出“瀑布”的英文单词，击碎眼前的水晶屏障，踏上北边的彩虹精灵蛋祭坛！',
        onSolved: () => {
          f.waterfallGateOpened = true;
          SI.State.addCoins(60);
          SI.State.addPlayerXp(40);
          SI.State.save();
          renderer.triggerShake(0.4);
          renderer.showHeroBanner('水晶封印彻底粉碎！', '快走过水晶桥抱走彩虹秘境精灵蛋！', '🌊');
          renderer.spawnParticles(target.x, target.y - 30, '#38bdf8', 42);
          SI.UI.toast('💥 轰隆！水晶封印彻底粉碎！快走过水晶桥去拿【彩虹秘境精灵蛋】！', 4500);
          SI.UI.updateHUD(true);
        }
      });
      return;
    }
    if (target.kind === 'cave_rainbow_egg') {
      f.waterfallEggFound = true;
      SI.Audio.playSfx('hatch');
      renderer.showHeroBanner('彩虹精灵蛋破壳啦！', '获得传奇彩虹伙伴 +100 金币！', '🌈');
      bounceCoinHud();
      SI.State.addCoins(100);
      d.inventory.sweet_cake += 2;
      const bonusSp = ['star_cat', 'rock_bear', 'wind_rabbit'].find((id) => !SI.State.hasSpirit(id));
      if (bonusSp) {
        SI.State.addSpirit(bonusSp, SI.SPIRITS_DB[bonusSp].stages[0]);
        SI.UI.toast(`🌈 彩虹蛋震撼破壳！【${SI.SPIRITS_DB[bonusSp].stages[0]}】加入队伍！+100 金币！`, 5000);
      } else {
        SI.UI.toast('🌈 获得彩虹秘境大礼：+100 金币 🪙 + 2 份精灵甜点！', 4200);
      }
      SI.State.save();
      SI.UI.updateHUD(true);
      return;
    }
    if (target.kind === 'cave_chest') {
      if (f.openedChests[target.id]) return SI.UI.toast('这个秘宝箱已经拿过啦！');
      f.openedChests[target.id] = true;
      SI.Audio.playSfx('chest');
      renderer.spawnParticles(target.x, target.y, '#facc15', 30);
      if (target.rewardSupply) {
        d.inventory.energy_milk += 2; d.inventory.sweet_cake += 2;
        renderer.spawnFloatingText(target.x, target.y - 20, '+2🥛 +2🧁', '#7dd3fc');
        SI.UI.toast('💎 获得 2 瓶回血牛奶 + 2 份精灵甜点！', 3000);
      } else {
        const gain = target.rewardCoins || 80;
        SI.State.addCoins(gain);
        renderer.spawnFloatingText(target.x, target.y - 20, `+${gain} 🪙`, '#fef08a');
        SI.UI.toast(`🎁 打开秘宝箱！获得 +${gain} 金币！`, 3000);
      }
      SI.State.save(); SI.UI.updateHUD(true);
      return;
    }
    if (target.kind === 'mine_crystal') {
      f.minedCrystals[target.id] = true;
      SI.Audio.playSfx('coin');
      renderer.triggerShake(0.28);
      renderer.triggerFlash('#c084fc', 0.25);
      renderer.spawnParticles(target.x, target.y, '#c084fc', 30);
      SI.State.addCoins(45);
      d.inventory.stone += 2;
      renderer.spawnFlyingLoot(target.x, target.y, d.x, d.y, '💎', 3);
      renderer.spawnFloatingText(target.x, target.y - 20, '💥 +45 🪙 +2🪨', '#f5d0fe');
      bounceCoinHud();
      SI.UI.toast('💎 砸碎紫晶矿脉！获得 +45 金币和 2 块石头！', 2600);
      SI.State.save(); SI.UI.updateHUD(true);
      return;
    }

    // --- OVERWORLD BUILDINGS -> STEP INSIDE REAL WALKABLE MAPS! ---
    if (target.kind === 'building') {
      const b = target.building;
      if (b.type === 'home') {
        switchScene('home_interior');
      } else if (b.type === 'restaurant') {
        if (d.restaurant.cleaned || d.inventory.rusty_key > 0 || f.firstChestOpened) {
          switchScene('restaurant_interior');
        } else {
          SI.UI.startDialogue([{
            portrait: '🏚️', speaker: '废弃餐厅',
            en: 'The door is locked! Look for a key in Mushroom Grove!',
            zh: '门锁着呢！先去西边【蘑菇林】开隐藏宝箱拿生锈钥匙吧！（可点屏幕上的金色箭头自动过去）'
          }]);
        }
      } else if (b.type === 'mine') {
        switchScene('starlight_mine');
      } else if (b.type === 'shop') {
        SI.UI.openShopModal();
      } else if (b.type === 'tent') {
        SI.UI.startDialogue([{
          portrait: '🏕️', speaker: '探险营地',
          en: 'Welcome to Adventure Camp! Enter the Rainbow Waterfall Cave or Starlight Mine in the north!',
          zh: '欢迎来到探险营地！现在可以直接走进北边的【彩虹瀑布水帘洞】和【星光矿洞地牢】探险啦！'
        }]);
      } else if (b.type === 'stage') {
        handleFestivalStage();
      }
      return;
    }

    // --- OVERWORLD WATERFALL -> STEP DIRECTLY INSIDE WATERFALL CRYSTAL GROTTO! ---
    if (target.kind === 'stone_gate') {
      switchScene('waterfall_cave');
      return;
    }

    if (target.kind === 'egg' || target.kind === 'shrine') {
      if (!f.starterPicked) {
        SI.MiniGames.openStarterEggModal(target.spiritId || 'star_cat', (pickedId) => {
          renderer.showHeroBanner('第一只精灵破壳啦！', '它会一直跟在你身边释放酷炫大招！', '🥚');
          SI.UI.updateHUD(true);
          setTimeout(() => {
            const def = SI.SPIRITS_DB[pickedId];
            SI.UI.startDialogue([
              { portrait: def.emoji, speaker: def.stages[0], en: "I'm hungry! I'd like some rice.", zh: '咕噜咕噜……我饿了！我想吃一些米饭！(rice)', words: ['hungry', 'rice'] },
              { portrait: '🐱', speaker: '向导小猫米娅', en: "Let's go to the kitchen beside the restaurant!", zh: '跟着金色指引箭头去东南方【露天小厨房】喂它吃米饭吧！' }
            ]);
          }, 600);
        });
      } else {
        const missingStarters = ['star_cat', 'rock_bear', 'wind_rabbit'].filter((id) => !SI.State.hasSpirit(id));
        if (missingStarters.length && d.level >= 3) {
          const nextId = missingStarters[0];
          const def = SI.SPIRITS_DB[nextId];
          SI.UI.startDialogue([{
            portrait: def.emoji, speaker: '精灵大树',
            en: `${def.introEn} Would you like to be my friend?`,
            zh: `树下又落下一颗发光的蛋！${def.stages[0]} 想和你成为朋友！`,
            choices: [{
              en: 'Yes, please!', zh: '太好了，欢迎加入！', speak: 'Yes, please!',
              onPick: () => {
                SI.State.addSpirit(nextId, def.stages[0]);
                SI.Audio.playSfx('hatch');
                renderer.spawnFireworks(3);
                SI.UI.toast(`🎉 【${def.stages[0]}】加入了你的队伍！`, 3500);
                SI.UI.updateHUD(true);
              }
            }]
          }]);
        } else {
          SI.UI.startDialogue([{
            portrait: '🌳', speaker: '精灵大树',
            en: 'The Spirit Tree shines brightly! Reach Level 3 to meet another starter spirit here.',
            zh: '精灵大树散发着温暖星光！升到 Lv.3 后还能在这里再领养另外两只初始精灵！'
          }]);
        }
      }
      return;
    }

    if (target.kind === 'kitchen') {
      if (!f.starterPicked) return SI.UI.toast('先去北边【精灵大树】孵化你的第一只精灵吧！');
      SI.MiniGames.openFirstKitchen(() => {
        renderer.spawnFireworks(2);
        SI.UI.updateHUD(true);
        if (!f.firstChestOpened) {
          SI.UI.startDialogue([{
            portrait: '🐱', speaker: '向导小猫米娅',
            en: 'Great job! Now let us go to Mushroom Grove in the west and open the hidden chest!',
            zh: '太棒啦！现在去西边【蘑菇林】开隐藏宝箱（走近按 Ⓐ 或 Ⓑ 技能都能直接劈开树枝拿宝藏）！',
            words: ['treasure']
          }]);
        }
      });
      return;
    }

    if (target.kind === 'health_board') { SI.MiniGames.openHealthyHabitsGame(() => { renderer.spawnFireworks(2); SI.UI.updateHUD(true); }); return; }
    if (target.kind === 'weather_station') { SI.MiniGames.openWeatherRescueGame(() => { renderer.spawnFireworks(2); SI.UI.updateHUD(true); }); return; }

    if (target.kind === 'chest') {
      if (f.openedChests[target.id]) return SI.UI.toast('这个宝箱已经打开过啦！');
      f.openedChests[target.id] = true;
      SI.Audio.playSfx('chest');
      renderer.triggerShake(0.28);
      renderer.spawnShockwave(target.x, target.y, '#facc15', 180);
      renderer.spawnParticles(target.x, target.y, '#facc15', 32);

      if (target.id === 'first_chest') {
        f.firstChestOpened = true;
        d.coins += 50;
        d.inventory.mystery_seed += 3;
        d.inventory.rusty_key += 1;
        d.inventory.treasure_map += 1;
        SI.State.unlockLetter('letter_waterfall');
        SI.State.addPlayerXp(30);
        SI.Learning.stats.tasksCompleted += 1;
        SI.State.save();
        renderer.showHeroBanner('隐藏宝箱开启！', '获得 50金币 + 3神秘种子 + 生锈钥匙！', '🎁');
        renderer.spawnFlyingLoot(target.x, target.y, d.x, d.y, '🪙', 4);
        bounceCoinHud();
        SI.UI.updateHUD(true);
        SI.UI.startDialogue([
          { portrait: '🎁', speaker: '轰！树枝劈开，宝箱开启！', en: 'You found 50 coins, 3 mystery seeds, a rusty key, and a treasure map!', zh: '获得：🪙 50 金币、🌰 3 颗神秘种子、🗝️ 生锈的钥匙、🗺️ 残缺藏宝图！', words: ['seed', 'treasure'] },
          { portrait: '🗝️', speaker: '向导小猫米娅', en: 'Use the rusty key! Walk inside the old restaurant and sweep it clean!', zh: '快拿着钥匙走进东边的【废弃餐厅】，在室内把 5 处灰尘扫干净就能正式开业赚金币！' }
        ]);
      } else {
        const reward = target.rewardCoins || 50;
        SI.State.addCoins(reward);
        d.inventory.mystery_seed += 1;
        SI.State.save();
        renderer.spawnFloatingText(target.x, target.y - 20, `+${reward} 🪙`, '#fef08a');
        SI.UI.toast(`🎁 打开${target.nameZh}！获得 +${reward} 金币和 1 颗神秘种子！`, 3000);
        SI.UI.updateHUD(true);
      }
      return;
    }

    if (target.kind === 'bottle') {
      f.bottlesFound[target.id] = true;
      SI.State.unlockLetter('letter_rainy_frog');
      SI.Audio.playSfx('sparkle');
      SI.Learning.recordExposure('bottle', d.dayCount);
      SI.UI.startDialogue([{
        portrait: '🍾', speaker: '沙滩漂流瓶',
        en: 'On rainy days, a blue frog sings near the fishing pier and lake!',
        zh: '漂流瓶里写着：“下雨天时，钓鱼码头附近会出现一只蓝色青蛙！”（回小木屋点大床可切换雨天）',
        words: ['bottle', 'rainy', 'lake']
      }]);
      SI.State.save();
      return;
    }

    if (target.kind === 'farm') {
      const plot = d.farmPlots[target.plotIdx];
      if (plot.state === 'wild') {
        plot.state = 'tilled'; SI.Audio.playSfx('chop');
        renderer.spawnParticles(target.x, target.y, '#a16207', 12);
        SI.UI.toast('⛏️ 翻土完成！再点一次即可种下神秘种子 (seed)！');
      } else if (plot.state === 'tilled') {
        if (d.inventory.mystery_seed <= 0) return SI.UI.toast('背包没有种子啦！去神秘商店买种子，或去观察植物盆免费拿 2 颗！');
        d.inventory.mystery_seed -= 1;
        plot.state = 'planted'; plot.stage = 0; plot.water = false; plot.weed = false;
        f.firstFarmPlanted = true;
        SI.Audio.playSfx('sparkle'); SI.Audio.speak('seed'); SI.Learning.recordExposure('seed', d.dayCount);
        renderer.spawnFloatingText(target.x, target.y - 20, '🌰 seed', '#fef08a');
        SI.UI.toast('🌰 种下种子 (seed)！再点一次给它浇水吧！');
        if (!f.duskMysterySeen) {
          f.duskMysterySeen = true; d.hour = 18; d.seenSilhouettes.push('moon_wolf', 'star_dragon');
          renderer.duskEyesTimer = 5;
          setTimeout(() => {
            SI.UI.startDialogue([
              { portrait: '👀', speaker: '天色渐暗……', en: "What's that?", zh: '远处森林的草丛里闪过一双发光的大眼睛！小猫惊讶地问：“那是什么？”' },
              { portrait: '🐾', speaker: '精灵图鉴更新', en: 'A mysterious spirit silhouette appeared in the forest!', zh: '图鉴里多了一只神秘精灵剪影！修好断桥就能去北边森林、瀑布水帘洞和星光矿洞探险！', words: ['forest'] }
            ]);
          }, 900);
        }
      } else if (plot.state === 'planted') {
        if (plot.weed) { plot.weed = false; SI.Audio.playSfx('click'); SI.UI.toast('🌿 清理了杂草！'); }
        else if (plot.stage >= 3) {
          const bonus = plot.rare ? 45 : 22;
          SI.State.addCoins(bonus); d.inventory.crops_harvested += 1; d.inventory.flowers_harvested += 1;
          plot.state = 'tilled'; plot.stage = 0; plot.water = false; plot.rare = false;
          SI.Audio.playSfx('coin'); SI.Audio.speak('flower');
          renderer.spawnParticles(target.x, target.y, '#facc15', 22);
          renderer.spawnFloatingText(target.x, target.y - 22, `+${bonus} 🪙`, '#fef08a');
          if (d.inventory.crops_harvested === 1 && !SI.State.hasSpirit('acorn_squirrel')) {
            SI.State.addSpirit('acorn_squirrel', '松果鼠');
            renderer.spawnFireworks(2);
            SI.UI.toast('🐿️ 第一次收获！【松果鼠】加入队伍（技能：一键采集）！', 4000);
          } else if (d.inventory.flowers_harvested >= 3 && !SI.State.hasSpirit('rainbow_butterfly')) {
            SI.State.addSpirit('rainbow_butterfly', '彩虹蝶');
            renderer.spawnFireworks(2);
            SI.UI.toast('🦋 盛开的花朵吸引了【彩虹蝶】加入队伍！', 4000);
          } else SI.UI.toast(`🌻 收获鲜花 (flower)！获得 +${bonus} 金币！`);
        } else if (!plot.water) {
          plot.water = true; SI.Audio.playSfx('splash');
          const stageWords = ['seed', 'root', 'stem', 'flower'];
          const w = stageWords[plot.stage] || 'root';
          SI.Audio.speak(w); SI.Learning.recordExposure(w, d.dayCount);
          renderer.spawnParticles(target.x, target.y, '#38bdf8', 14);
          if (plot.stage < 2) { plot.stage += 1; SI.UI.toast(`💧 浇水成长 → ${stageWords[plot.stage]}！回小木屋睡一觉完全成熟！`); }
          else SI.UI.toast('💧 浇好水啦！走进【我的小木屋】点大床睡到明天就能收获！');
        } else SI.UI.toast('🌱 作物喝饱水啦！走进小木屋点大床“睡到明天”立刻成熟！');
      }
      SI.State.save(); SI.UI.updateHUD(true);
      return;
    }

    if (target.kind === 'botany') { SI.MiniGames.openBotanyLab(() => SI.UI.updateHUD(true)); return; }
    if (target.kind === 'fishing') { SI.MiniGames.openFishingGame(); return; }

    if (target.kind === 'secret_spirit') {
      const def = SI.SPIRITS_DB[target.spiritId];
      SI.UI.startDialogue([{
        portrait: def.emoji, speaker: def.stages[0],
        en: def.introEn, zh: `${def.introZh}（隐藏奇遇精灵发现了你！）`,
        words: [def.traitWord, target.reqWeather ? 'rainy' : 'forest'],
        choices: [{
          en: "Let's be friends!", zh: '太棒了，一起冒险吧！', speak: "Let's be friends!",
          onPick: () => {
            SI.State.addSpirit(target.spiritId, def.stages[0]);
            SI.Audio.playSfx('fanfare');
            renderer.spawnFireworks(3);
            SI.UI.toast(`🎉 隐藏精灵【${def.stages[0]}】加入队伍！`, 4000);
            SI.UI.updateHUD(true);
          }
        }]
      }]);
      return;
    }

    if (target.kind === 'bridge') {
      if (f.bridgeFixed) return SI.UI.toast('🌉 星光大桥已经修好，快过桥去瀑布水帘洞和星光矿洞探险吧！');
      const needW = 10, needS = 5, needC = 200;
      const canFix = d.inventory.wood >= needW && d.inventory.stone >= needS && d.coins >= needC;
      const missingChoice = !canFix ? [{
        en: d.inventory.wood < needW ? 'Let us find more wood!' : d.inventory.stone < needS ? 'Let us find more stone!' : 'Let us earn more coins!',
        zh: d.inventory.wood < needW ? `带我去捡木材！(还差 ${needW - d.inventory.wood} 个)` : d.inventory.stone < needS ? `带我去采石头！(还差 ${needS - d.inventory.stone} 块)` : `带我去餐厅赚金币！(还差 ${needC - d.coins} 🪙)`,
        speak: d.inventory.wood < needW ? 'Let us find more wood!' : d.inventory.stone < needS ? 'Let us find more stone!' : 'Let us earn more coins!',
        onPick: () => { setTimeout(() => guideToNextStep(), 120); }
      }] : [];
      SI.UI.startDialogue([{
        portrait: '🌉', speaker: '断桥 · Broken Bridge',
        en: canFix ? 'You have enough wood, stone, and coins! Let us fix the bridge!' : 'The bridge is broken! We need 10 wood, 5 stone, and 200 coins.',
        zh: `修复断桥需要：🪵 木材 ${d.inventory.wood}/${needW} · 🪨 石头 ${d.inventory.stone}/${needS} · 🪙 金币 ${d.coins}/${needC}`,
        words: ['bridge'],
        choices: canFix ? [{
          en: 'Fix the bridge!', zh: '立刻修好大桥！', speak: 'Fix the bridge!',
          onPick: () => {
            d.inventory.wood -= needW; d.inventory.stone -= needS; d.coins -= needC;
            f.bridgeFixed = true;
            SI.State.unlockLetter('letter_night_owl');
            SI.State.addPlayerXp(50); SI.Learning.stats.tasksCompleted += 1; SI.State.save();
            SI.Audio.playSfx('fanfare');
            renderer.showHeroBanner('星光大桥修通啦！', '迷雾森林 · 瀑布水帘洞 · 星光矿洞全部解锁！', '🌉');
            renderer.triggerShake(0.35);
            SI.UI.toast('🎉 断桥轰然修通！北部【迷雾森林】【瀑布水帘洞】【星光矿洞地牢】全部解锁！', 5000);
            SI.UI.updateHUD(true);
          }
        }] : missingChoice
      }]);
      return;
    }

    if (target.kind === 'resource') {
      f.collectedNodes[target.id] = d.dayCount;
      SI.Audio.playSfx('chop');
      renderer.triggerShake(0.14);
      renderer.spawnParticles(target.x, target.y, '#fde68a', 18);
      if (target.resType === 'wood') {
        d.inventory.wood += 2;
        renderer.spawnFlyingLoot(target.x, target.y, d.x, d.y, '🪵', 2);
        renderer.spawnFloatingText(target.x, target.y - 18, `+2 🪵 (${d.inventory.wood}/10)`);
      } else if (target.resType === 'stone') {
        const gain = d.activeSpiritId === 'rock_bear' ? 2 : 1;
        d.inventory.stone += gain;
        renderer.spawnFlyingLoot(target.x, target.y, d.x, d.y, '🪨', gain);
        renderer.spawnFloatingText(target.x, target.y - 18, `+${gain} 🪨 (${d.inventory.stone}/5)`);
      } else {
        d.inventory.shells += 1;
        renderer.spawnFlyingLoot(target.x, target.y, d.x, d.y, '🐚', 1);
        renderer.spawnFloatingText(target.x, target.y - 18, '+1 🐚 贝壳');
      }
      SI.State.save(); SI.UI.updateHUD(true);
      // Celebrate the instant bridge materials become ready!
      if (!f.bridgeFixed && d.inventory.wood >= 10 && d.inventory.stone >= 5 && d.coins >= 200) {
        renderer.showHeroBanner('修桥材料全部集齐！', '快跟着金色箭头去修好断桥吧！', '🎉');
      }
      return;
    }

    if (target.kind === 'signpost') {
      target.words.forEach((w) => SI.Learning.recordAttempt(w, 'reading', true, { firstTry: true, gameDay: d.dayCount }));
      const cleanSpeak = target.lines.map((l) => l.replace(/[←→↑↓]/g, '').trim()).join('. ');
      SI.UI.startDialogue([{ portrait: '🪧', speaker: '岛屿英文路牌', en: target.lines.join('   |   '), speakText: cleanSpeak, zh: '（点击任意英文单词听读音）', words: target.words }]);
      return;
    }

    if (target.kind === 'calendar') {
      const targetDayWord = SI.Learning.pickPracticeWords(['wednesday', 'tuesday', 'thursday', 'monday', 'friday', 'saturday', 'sunday'], 1, 'spelling')[0];
      SI.MiniGames.openSpellingPuzzle({
        wordId: targetDayWord,
        title: '📅 Unit 3 · 修复小镇星期公告牌',
        storyZh: '海风吹落了公告牌上的几个字母！听读音并拼好这个星期单词吧！',
        onSolved: () => {
          f.calendarRepaired = true; SI.State.addCoins(40); SI.State.addPlayerXp(25);
          renderer.spawnFireworks(2);
          SI.UI.toast('🎉 小镇日历修好啦！获得 +40 金币 🪙！', 3200);
          SI.UI.updateHUD(true);
        }
      });
      return;
    }

    if (target.kind === 'monster') {
      SI.MiniGames.openSpiritBattle(target, () => {
        if (target.isBoss) renderer.showHeroBanner('星辰幼龙苏醒啦！', '你击败了矿洞大 Boss，成为星星岛传奇英雄！', '🐉');
        else renderer.spawnFireworks(3);
        renderer.triggerShake(0.35);
        renderer.spawnParticles(target.x, target.y, '#c084fc', 36);
        bounceCoinHud();
        SI.UI.updateHUD(true);
      });
      return;
    }

    if (target.kind === 'dragon_altar') {
      if (f.starDragonAwakened) {
        renderer.spawnFireworks(4);
        SI.UI.startDialogue([{
          portrait: '🐉', speaker: '星辰幼龙',
          en: "Thank you, my clever friend! Let's fly over Star Island together!",
          zh: '你已经唤醒星辰幼龙通关终极地牢！继续收集全部 12 只精灵、装扮你的小屋和餐厅吧！',
          words: ['clever', 'island']
        }]);
      } else SI.UI.toast('⚔️ 先击败眼前的【星光迷雾守卫 BOSS】就能唤醒星辰幼龙！');
      return;
    }

    if (target.kind === 'npc') { handleNpcTalk(target); return; }
    if (target.kind === 'prop') {
      SI.UI.startDialogue([{ portrait: '⛵', speaker: '漂流小船', en: 'This is the little boat that brought us to Star Island!', zh: '就是这艘小船带我们漂流到了神奇的星星岛！', words: ['island'] }]);
    }
  }

  function handleNpcTalk(npc) {
    const f = SI.State.data.flags;
    if (npc.role === 'guide') {
      SI.UI.startDialogue([
        { portrait: '🐱', speaker: '向导小猫米娅', en: 'Hello! Welcome to Star Island!', zh: '你好！欢迎来到星星岛！' },
        { portrait: '🐱', speaker: '向导小猫米娅', en: f.starterPicked ? "Try walking inside My Home, Restaurant, Waterfall Cave, and Starlight Mine!" : "Let's go north to the Spirit Tree and pick your first spirit!", zh: f.starterPicked ? '现在小木屋、餐厅、瀑布水帘洞、星光矿洞全部都可以亲自走进去探险哦！' : '往正北走（或者点金色箭头）去【精灵大树】孵化你的第一只精灵！', words: ['tree'] }
      ]);
    } else if (npc.role === 'mayor') {
      SI.UI.startDialogue([
        { portrait: '🦊', speaker: '镇长狐叔', en: 'Welcome to Town Square! We are preparing for the Tech & Art Festival!', zh: '欢迎来到小镇广场！这里汇聚了 Unit 1~3 的趣味冒险任务！', words: ['festival'] },
        { portrait: '🦊', speaker: '镇长狐叔', en: 'Ask Max, Lily, Ben, and Tim: "What can you do for the festival?" Then click the stage!', zh: '采访完广场上的小伙伴，点击右边的【科技艺术节舞台】就能开演！' }
      ]);
    } else if (npc.role === 'festival_robot') {
      recruitFestival('robot', '🤖', '小发明家麦克斯', 'I can make a robot! I am clever and hard-working.', '我能制作机器人！我又聪明又勤奋。(clever, hard-working, make a robot)', ['u1_make_a_robot', 'u1_clever', 'u1_hard_working', 'u1_s5', 'u1_s6']);
    } else if (npc.role === 'festival_piano') {
      recruitFestival('piano', '🐰', '音乐家白兔莉莉', 'I am young and lovely! I can play the piano. Can he play the piano? No, he can not.', '我年轻又可爱！我会弹钢琴。(young, lovely, play the piano)', ['u1_young', 'u1_lovely', 'u1_play_the_piano', 'u1_s7', 'u1_s8']);
    } else if (npc.role === 'festival_chess') {
      recruitFestival('chess', '🐻', '棋手棕熊本', "What's he like? He is tall and strong! I can play Chinese chess.", '他什么样？他又高又壮！我会下中国象棋。(What\'s he like? He is tall and strong.)', ['u1_s1', 'u1_s2', 'u1_play_chinese_chess']);
    } else if (npc.role === 'festival_jump') {
      recruitFestival('jump_rope', '⚽', '运动小将提姆', 'I can jump rope! Is he good at football? Yes, he is.', '我会跳绳！他擅长踢足球吗？是的！(jump rope, Is he good at football? Yes, he is.)', ['u1_jump_rope', 'u1_s3', 'u1_s4']);
    } else if (npc.role === 'unit2_mike') {
      SI.MiniGames.openEmotionRescue(() => { renderer.spawnFireworks(2); SI.UI.updateHUD(true); });
    } else if (npc.role === 'unit3_school') {
      SI.MiniGames.openSchoolScheduleGame(() => { renderer.spawnFireworks(2); SI.UI.updateHUD(true); });
    } else if (npc.role === 'botanist') {
      SI.UI.startDialogue([{ portrait: '👩‍🔬', speaker: '植物学家青青 (U5)', en: 'Look at my transparent plant pot! You can see the seed, root, stem, leaf, and flower!', zh: '点旁边的【透明植物观察盆】探索 Unit 5 核心词 seed、stem、root 吧！', words: ['seed', 'root', 'stem', 'leaf', 'flower'] }]);
    } else if (npc.role === 'explorer') {
      SI.UI.startDialogue([
        { portrait: '🧭', speaker: '探险家阿星 (U6)', en: 'There are many rivers in this nature park! Walk into the Waterfall Cave and Starlight Mine!', zh: '直接点击彩虹瀑布石门可以走进【瀑布水帘洞】！再往北就能闯入【星光矿洞地牢】！', words: ['river', 'waterfall', 'forest', 'mountain'] }
      ]);
    }
  }

  function recruitFestival(key, portrait, speaker, en, zh, teacherIds) {
    const perf = SI.State.data.flags.festivalPerformers;
    const already = perf.includes(key);
    SI.UI.startDialogue([
      { portrait: '👦', speaker: '你', en: 'What can you do for the festival?', zh: '你能为科技艺术节做什么？', words: ['festival'] },
      {
        portrait, speaker, en, zh,
        choices: already ? [] : [{
          en: 'Wonderful! Join our festival!', zh: '太棒了！邀请你上台表演！', speak: 'Wonderful! Join our festival!',
          onPick: () => {
            perf.push(key); SI.State.addCoins(25);
            teacherIds.forEach((tid) => SI.Learning.recordTeacherItem(tid, true, SI.State.data.dayCount));
            SI.State.save(); SI.Audio.playSfx('sparkle');
            renderer.spawnParticles(SI.State.data.x, SI.State.data.y - 20, '#facc15', 22);
            SI.UI.toast(`🎪 已招募 ${speaker} 加入舞台表演（${perf.length}/4）！+25 🪙`, 3200);
            SI.UI.updateHUD(true);
          }
        }]
      }
    ]);
  }

  function handleFestivalStage() {
    const f = SI.State.data.flags;
    if (f.festivalPerformers.length === 0) {
      SI.UI.startDialogue([{ portrait: '🎪', speaker: '科技艺术节舞台', en: 'Ask friends in Town Square: "What can you do for the festival?" to recruit performers!', zh: '先点击广场上的麦克斯、白兔莉莉、棕熊本、提姆邀请他们上台吧！' }]);
      return;
    }
    if (!f.festivalStarted) {
      f.festivalStarted = true; SI.State.addCoins(90); SI.State.addPlayerXp(45);
      SI.Learning.stats.tasksCompleted += 1; SI.State.save(); SI.Audio.playSfx('fanfare');
      renderer.showHeroBanner('科技艺术节盛大开幕！', '全场欢呼！获得庆典奖金 +90 金币！', '🎪');
      bounceCoinHud();
      SI.UI.startDialogue([{
        portrait: '🎉', speaker: '科技艺术节盛大开幕！',
        en: 'Hooray! Look at the robot, piano, Chinese chess, and jump rope show on stage! Everyone is excited!',
        zh: `太震撼啦！烟花漫天绽放，你的 ${f.festivalPerformers.length} 位表演者正在舞台上欢呼演出！获得庆典奖金 +90 金币 🪙！`,
        words: ['excited', 'robot', 'piano']
      }]);
      SI.UI.updateHUD(true);
    } else {
      renderer.spawnFireworks(2);
      SI.Audio.playSfx('sparkle');
      SI.UI.toast('🎪 小镇科技艺术节盛大热演中！烟花为你绽放！');
    }
  }

  window.addEventListener('DOMContentLoaded', init);
})(window.StarIsland);
