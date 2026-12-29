/**
 * Full-Retina (2x) Hand-Illustrated Storybook 2D World Renderer
 * - Native 2x Retina DPR for main canvas AND every offscreen sprite/sign/NPC cache (razor-sharp!)
 * - Painterly terrain (smooth sunlit grass patches, turquoise shallow shoreline, flagstone Star Plaza)
 * - Hand-drawn chibi storybook NPCs, illustrated Festival Stage with curtains & bunting flags, detailed buildings
 * - Off-screen golden Quest Compass arrow so players always know which way to explore next
 * - Zero nameplate/prompt overlap + 60fps offscreen caching
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  const { TILE, T } = SI.Map;

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  class WorldRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.camX = 0;
      this.camY = 0;
      this.time = 0;
      this.particles = [];
      this.floatingTexts = [];
      this.rainDrops = Array.from({ length: 55 }, () => ({
        x: Math.random() * 1600,
        y: Math.random() * 1000,
        len: 10 + Math.random() * 10,
        speed: 380 + Math.random() * 180
      }));
      this.walkPath = [];
      this.hoverTarget = null;
      this.skillPulse = null;
      this.shockwaves = [];
      this.comets = [];
      this.confetti = [];
      this.tapRipples = [];
      this.flyingLoot = [];
      this.sunMotes = Array.from({ length: 26 }, () => ({
        x: Math.random() * 1600,
        y: Math.random() * 1000,
        r: 1.8 + Math.random() * 2.8,
        vx: 8 + Math.random() * 14,
        vy: -6 - Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.35 ? '#fef08a' : '#fbcfe8'
      }));
      this.heroBanner = null; // { title, sub, icon, life, maxLife }
      this.flashColor = null;
      this.flashAlpha = 0;
      this.iris = null; // { phase: 'close'|'open', progress: 0..1, onMid }
      this.spiritBanner = null; // { text, life }
      this.shakeTime = 0;
      this.duskEyesTimer = 0;

      // Retina-resolution offscreen caches
      this.terrainCanvas = null;
      this.terrainBridgeFixed = null;
      this.emojiCache = new Map();
      this.npcCache = new Map();
      this.signCache = new Map();
      this.promptCache = new Map();
      this.drawables = [];

      // Pre-compute animated water shimmer points
      this.waterTiles = [];
      for (let r = 0; r < SI.Map.ROWS; r++) {
        for (let c = 0; c < SI.Map.COLS; c++) {
          const t = SI.Map.grid[r][c];
          if ((t === T.WATER || t === T.RIVER || t === T.WATERFALL_POOL) && (c + r) % 2 === 0) {
            this.waterTiles.push({ c, r, t });
          }
        }
      }
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.viewW = w;
      this.viewH = h;
      // Clear resolution-dependent caches on DPR change
      this.signCache.clear();
      this.promptCache.clear();
      this.emojiCache.clear();
      this.npcCache.clear();
    }

    /** Bake painterly static island terrain at crisp resolution */
    ensureTerrainCache(bridgeFixed) {
      if (this.terrainCanvas && this.terrainBridgeFixed === bridgeFixed) return;
      this.terrainBridgeFixed = bridgeFixed;
      // Bake terrain at 1.5x or 2x capped to safe GPU texture size (max 4096px)
      const scale = Math.min(this.dpr, Math.floor(4096 / Math.max(SI.Map.WIDTH, SI.Map.HEIGHT) * 100) / 100, 1.18);
      this.terrainScale = scale;
      if (!this.terrainCanvas) {
        this.terrainCanvas = document.createElement('canvas');
        this.terrainCanvas.width = Math.ceil(SI.Map.WIDTH * scale);
        this.terrainCanvas.height = Math.ceil(SI.Map.HEIGHT * scale);
      }
      const tctx = this.terrainCanvas.getContext('2d', { alpha: false });
      tctx.setTransform(scale, 0, 0, scale, 0, 0);

      // Base tiles with smooth organic palette (NO ugly checkerboard!)
      for (let r = 0; r < SI.Map.ROWS; r++) {
        for (let c = 0; c < SI.Map.COLS; c++) {
          this._bakeStaticTile(tctx, c, r, SI.Map.grid[r][c], bridgeFixed);
        }
      }

      // Soft painterly shoreline borders & Town Square Star Compass Medallion!
      this._bakeTownPlazaArt(tctx);
      this._bakeSoftPathEdges(tctx);
    }

    _bakeStaticTile(ctx, c, r, tile, bridgeFixed) {
      const x = c * TILE;
      const y = r * TILE;
      const n = hash2(c, r);

      switch (tile) {
        case T.WATER: {
          // Check if near land for shallow turquoise coastal water!
          let nearLand = false;
          for (let dr = -2; dr <= 2 && !nearLand; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < SI.Map.ROWS && nc >= 0 && nc < SI.Map.COLS) {
                const nt = SI.Map.grid[nr][nc];
                if (nt !== T.WATER && nt !== T.RIVER) { nearLand = true; break; }
              }
            }
          }
          ctx.fillStyle = nearLand ? '#22b8cf' : '#0ea5e9';
          ctx.fillRect(x, y, TILE + 1, TILE + 1);
          if (nearLand && n > 0.55) {
            ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
            ctx.beginPath(); ctx.ellipse(x + 24, y + 24, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
          }
          break;
        }
        case T.RIVER:
        case T.WATERFALL_POOL: {
          ctx.fillStyle = tile === T.WATERFALL_POOL ? '#38bdf8' : '#0284c7';
          ctx.fillRect(x, y, TILE + 1, TILE + 1);
          ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
          ctx.fillRect(x + 6, y + 10, 22, 4);
          break;
        }
        case T.SAND: {
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(x, y, TILE + 1, TILE + 1);
          if (n > 0.45) {
            ctx.fillStyle = '#fcd34d';
            ctx.beginPath();
            ctx.arc(x + 12 + n * 20, y + 14 + n * 16, 4 + n * 5, 0, Math.PI * 2);
            ctx.fill();
          }
          if (n > 0.72) {
            ctx.fillStyle = '#f59e0b';
            ctx.globalAlpha = 0.28;
            ctx.fillRect(x + 26, y + 32, 3, 2);
            ctx.fillRect(x + 10, y + 20, 2, 2);
            ctx.globalAlpha = 1;
          }
          // Soft surf foam line where sand meets south/side water
          if (r + 1 < SI.Map.ROWS && SI.Map.grid[r + 1][c] === T.WATER) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
            ctx.beginPath();
            ctx.ellipse(x + 24, y + TILE - 3, 28, 5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (c - 1 >= 0 && SI.Map.grid[r][c - 1] === T.WATER) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.fillRect(x, y, 5, TILE);
          }
          break;
        }
        case T.GRASS: {
          // Smooth sunlit meadow grass (seamless painterly patches, zero gridlines!)
          ctx.fillStyle = '#63c76a';
          ctx.fillRect(x, y, TILE + 1, TILE + 1);
          if (n > 0.58) {
            ctx.fillStyle = '#72d277';
            ctx.beginPath();
            ctx.ellipse(x + 24, y + 24, 22, 16, n * 3, 0, Math.PI * 2);
            ctx.fill();
          } else if (n < 0.25) {
            ctx.fillStyle = '#55b85d';
            ctx.beginPath();
            ctx.ellipse(x + 22, y + 24, 20, 14, n * 3, 0, Math.PI * 2);
            ctx.fill();
          }
          // Delicate hand-drawn grass blades
          if (n > 0.65) {
            ctx.strokeStyle = '#3da34a';
            ctx.lineWidth = 1.6;
            ctx.lineCap = 'round';
            const gx = x + 12 + (n * 17) % 24;
            const gy = y + 18 + (n * 29) % 20;
            ctx.beginPath();
            ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 6);
            ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7);
            ctx.stroke();
          }
          break;
        }
        case T.FOREST_GRASS: {
          ctx.fillStyle = '#3f9653';
          ctx.fillRect(x, y, TILE + 1, TILE + 1);
          if (n > 0.52) {
            ctx.fillStyle = '#48a45c';
            ctx.beginPath(); ctx.ellipse(x + 24, y + 24, 20, 15, n, 0, Math.PI * 2); ctx.fill();
          }
          if (n > 0.72) {
            ctx.fillStyle = '#2d753e';
            ctx.beginPath(); ctx.arc(x + 16, y + 22, 3, 0, Math.PI * 2); ctx.arc(x + 21, y + 24, 2.5, 0, Math.PI * 2); ctx.fill();
          }
          break;
        }
        case T.PATH: {
          ctx.fillStyle = '#edd2a4';
          ctx.fillRect(x, y, TILE + 1, TILE + 1);
          if (n > 0.45) {
            ctx.fillStyle = '#e2c088';
            ctx.beginPath(); ctx.ellipse(x + 16 + n * 12, y + 18 + n * 12, 8, 5, 0.3, 0, Math.PI * 2); ctx.fill();
          }
          if (n > 0.78) {
            ctx.fillStyle = '#cfa76b';
            ctx.beginPath(); ctx.ellipse(x + 32, y + 32, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
          }
          break;
        }
        case T.PLAZA: {
          // Warm cream cobblestone plaza with delicate grout lines
          ctx.fillStyle = '#ebe5d8';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = (c + r) % 2 === 0 ? '#f6f2e8' : '#efeae0';
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, TILE - 4, TILE - 4, 6);
          ctx.fill();
          ctx.strokeStyle = '#d6cfc2';
          ctx.lineWidth = 1;
          ctx.stroke();
          break;
        }
        case T.WOOD_FLOOR: {
          ctx.fillStyle = '#b8682b';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = '#924c1b';
          for (let i = 0; i < 4; i++) ctx.fillRect(x, y + i * 12, TILE, 2);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(x + 4, y + 4, 3, 3);
          ctx.fillRect(x + TILE - 7, y + 4, 3, 3);
          break;
        }
        case T.FARM_DIRT: {
          ctx.fillStyle = '#a16207';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = '#854d0e';
          ctx.beginPath();
          ctx.roundRect(x + 3, y + 8, TILE - 6, 10, 4);
          ctx.roundRect(x + 3, y + 26, TILE - 6, 10, 4);
          ctx.fill();
          break;
        }
        case T.ROCK_FLOOR: {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(x, y, TILE, TILE);
          if (n > 0.45) {
            ctx.fillStyle = '#78889f';
            ctx.beginPath(); ctx.ellipse(x + 22, y + 22, 16, 10, n, 0, Math.PI * 2); ctx.fill();
          }
          break;
        }
        case T.CLIFF: {
          ctx.fillStyle = '#475569';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = '#334155';
          ctx.fillRect(x, y + TILE - 14, TILE, 14);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x, y, TILE, 6);
          break;
        }
        case T.BROKEN_BRIDGE: {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(x, y, TILE, TILE);
          if (bridgeFixed) {
            ctx.fillStyle = '#d97706';
            ctx.fillRect(x + 2, y, TILE - 4, TILE);
            ctx.fillStyle = '#92400e';
            for (let i = 0; i < 4; i++) ctx.fillRect(x + 2, y + i * 12, TILE - 4, 2);
            if (c === 34) { ctx.fillStyle = '#fef08a'; ctx.fillRect(x, y, 6, TILE); }
            if (c === 37) { ctx.fillStyle = '#fef08a'; ctx.fillRect(x + TILE - 6, y, 6, TILE); }
          } else {
            ctx.fillStyle = '#78350f';
            if (r === 21 || r === 24) ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 10);
            else if ((c + r) % 2 === 0) ctx.fillRect(x + 8, y + 14, 16, 10);
          }
          break;
        }
      }
    }

    _bakeTownPlazaArt(ctx) {
      // Ornamental golden Star-Compass Medallion in center of Town Square!
      const cx = 33.5 * TILE;
      const cy = 46 * TILE;
      ctx.save();
      ctx.strokeStyle = '#d6c7a9';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, 56, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.fill();
      // 4-point compass star
      ctx.fillStyle = 'rgba(217, 119, 6, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 38); ctx.lineTo(cx + 10, cy - 10); ctx.lineTo(cx + 38, cy);
      ctx.lineTo(cx + 10, cy + 10); ctx.lineTo(cx, cy + 38); ctx.lineTo(cx - 10, cy + 10);
      ctx.lineTo(cx - 38, cy); ctx.lineTo(cx - 10, cy - 10); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _bakeSoftPathEdges(ctx) {
      // Subtle warm grass-to-sand transition strip along top of beach
      const y = 49 * TILE;
      ctx.fillStyle = 'rgba(253, 230, 138, 0.55)';
      for (let c = 14; c <= 54; c++) {
        if (SI.Map.grid[49][c] === T.SAND && SI.Map.grid[48][c] !== T.SAND) {
          ctx.beginPath();
          ctx.ellipse(c * TILE + 24, y, 26, 7, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    /** Razor-sharp 2x Retina cached emoji sprite */
    drawCachedEmoji(ctx, emoji, x, y, size = 28) {
      const key = `${emoji}_${size}_${this.dpr}`;
      let rec = this.emojiCache.get(key);
      if (!rec) {
        const pad = 10;
        const logDim = size + pad * 2;
        const c = document.createElement('canvas');
        c.width = Math.ceil(logDim * this.dpr);
        c.height = Math.ceil(logDim * this.dpr);
        const bctx = c.getContext('2d');
        bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        bctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillText(emoji, logDim / 2, logDim / 2 + 1);
        rec = { canvas: c, w: logDim, h: logDim };
        this.emojiCache.set(key, rec);
      }
      ctx.drawImage(rec.canvas, Math.round(x - rec.w / 2), Math.round(y - rec.h / 2), rec.w, rec.h);
    }

    /** Razor-sharp 2x Retina hand-illustrated Storybook Chibi NPC sprites! */
    drawIllustratedNpc(ctx, role, x, y, bob, stateData) {
      const isHappyMike = role === 'unit2_mike' && stateData.flags.unit2MikeHelped;
      const key = `${role}_${isHappyMike ? 'ok' : 'base'}_${this.dpr}`;
      let rec = this.npcCache.get(key);
      if (!rec) {
        const logW = 58, logH = 66;
        const c = document.createElement('canvas');
        c.width = Math.ceil(logW * this.dpr);
        c.height = Math.ceil(logH * this.dpr);
        const g = c.getContext('2d');
        g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        g.translate(logW / 2, logH - 12);
        this._paintStorybookNpc(g, role, isHappyMike);
        rec = { canvas: c, w: logW, h: logH };
        this.npcCache.set(key, rec);
      }
      // Ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(x, y + 12, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(rec.canvas, Math.round(x - rec.w / 2), Math.round(y - rec.h + 18 + bob), rec.w, rec.h);
    }

    _paintStorybookNpc(g, role, isHappyMike) {
      const outline = '#1e293b';
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.lineCap = 'round';

      const drawCuteEyes = (ey, mood = 'happy') => {
        g.fillStyle = '#0f172a';
        g.beginPath(); g.arc(-5, ey, 2.3, 0, Math.PI * 2); g.arc(5, ey, 2.3, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(-5.7, ey - 0.8, 0.85, 0, Math.PI * 2); g.arc(4.3, ey - 0.8, 0.85, 0, Math.PI * 2); g.fill();
        // Cheeks
        g.fillStyle = 'rgba(244, 63, 94, 0.35)';
        g.beginPath(); g.arc(-8.5, ey + 3, 2.5, 0, Math.PI * 2); g.arc(8.5, ey + 3, 2.5, 0, Math.PI * 2); g.fill();
        // Mouth
        g.strokeStyle = '#1e293b';
        g.lineWidth = 1.6;
        g.beginPath();
        if (mood === 'sad') {
          g.arc(0, ey + 7, 3.2, Math.PI + 0.3, Math.PI * 2 - 0.3);
          // Worried brows
          g.moveTo(-8, ey - 5); g.lineTo(-3, ey - 3.5);
          g.moveTo(8, ey - 5); g.lineTo(3, ey - 3.5);
        } else {
          g.arc(0, ey + 3.5, 3, 0.2, Math.PI - 0.2);
        }
        g.stroke();
      };

      const drawBody = (shirtCol, accentCol) => {
        g.fillStyle = '#334155';
        g.beginPath(); g.ellipse(-5, 2, 4, 2.5, 0, 0, Math.PI * 2); g.ellipse(5, 2, 4, 2.5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = shirtCol;
        g.strokeStyle = outline;
        g.lineWidth = 2;
        g.beginPath(); g.roundRect(-11, -16, 22, 18, 7); g.fill(); g.stroke();
        if (accentCol) {
          g.fillStyle = accentCol;
          g.fillRect(-10, -15, 20, 4.5);
        }
      };

      if (role === 'guide') {
        // Mia the Cat
        drawBody('#38bdf8', '#fde047');
        g.fillStyle = '#fef3c7'; g.strokeStyle = '#92400e';
        g.beginPath(); g.moveTo(-11, -30); g.lineTo(-14, -44); g.lineTo(-3, -36); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(11, -30); g.lineTo(14, -44); g.lineTo(3, -36); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.arc(0, -26, 13.5, 0, Math.PI * 2); g.fill(); g.stroke();
        drawCuteEyes(-27);
      } else if (role === 'mayor') {
        // Mayor Fox in green vest + red bowtie
        drawBody('#15803d', '#ef4444');
        g.fillStyle = '#f97316'; g.strokeStyle = '#7c2d12';
        g.beginPath(); g.moveTo(-11, -30); g.lineTo(-15, -46); g.lineTo(-2, -37); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(11, -30); g.lineTo(15, -46); g.lineTo(2, -37); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.arc(0, -26, 13.5, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fff7ed'; g.beginPath(); g.ellipse(0, -21, 9, 5.5, 0, 0, Math.PI * 2); g.fill();
        drawCuteEyes(-28);
      } else if (role === 'festival_piano') {
        // Musician Bunny Lily with pink bow
        drawBody('#f472b6', '#fef08a');
        g.fillStyle = '#ffffff'; g.strokeStyle = '#64748b';
        g.beginPath(); g.ellipse(-6, -44, 4.5, 11, -0.1, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(6, -44, 4.5, 11, 0.1, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fbcfe8';
        g.beginPath(); g.ellipse(-6, -44, 2, 7, -0.1, 0, Math.PI * 2); g.ellipse(6, -44, 2, 7, 0.1, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.strokeStyle = '#64748b';
        g.beginPath(); g.arc(0, -26, 13.5, 0, Math.PI * 2); g.fill(); g.stroke();
        // Pink bow
        g.fillStyle = '#ec4899';
        g.beginPath(); g.arc(9, -36, 4.5, 0, Math.PI * 2); g.fill();
        drawCuteEyes(-27);
      } else if (role === 'festival_chess') {
        // Chess Bear Ben
        drawBody('#2563eb', '#fbbf24');
        g.fillStyle = '#b45309'; g.strokeStyle = '#451a03';
        g.beginPath(); g.arc(-10, -37, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(10, -37, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(0, -26, 14, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fde68a'; g.beginPath(); g.ellipse(0, -21, 7.5, 5, 0, 0, Math.PI * 2); g.fill();
        drawCuteEyes(-28);
      } else if (role === 'festival_robot') {
        // Inventor Max with cyan goggles & antenna
        drawBody('#0284c7', '#38bdf8');
        g.strokeStyle = '#334155'; g.beginPath(); g.moveTo(0, -39); g.lineTo(0, -47); g.stroke();
        g.fillStyle = '#facc15'; g.beginPath(); g.arc(0, -48, 3.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fde68a'; g.strokeStyle = '#78350f';
        g.beginPath(); g.arc(0, -26, 13, 0, Math.PI * 2); g.fill(); g.stroke();
        // Inventor hair & goggles
        g.fillStyle = '#475569'; g.beginPath(); g.arc(0, -29, 13, Math.PI, Math.PI * 2); g.fill();
        g.fillStyle = '#38bdf8'; g.strokeStyle = '#0f172a';
        g.beginPath(); g.arc(-5, -34, 4, 0, Math.PI * 2); g.arc(5, -34, 4, 0, Math.PI * 2); g.fill(); g.stroke();
        drawCuteEyes(-25);
      } else if (role === 'festival_jump') {
        // Sporty Tim with red headband + soccer ball
        drawBody('#ef4444', '#ffffff');
        g.fillStyle = '#fde68a'; g.strokeStyle = '#78350f';
        g.beginPath(); g.arc(0, -26, 13, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#78350f'; g.beginPath(); g.arc(0, -29, 13, Math.PI, Math.PI * 2); g.fill();
        g.fillStyle = '#ef4444'; g.fillRect(-13, -33, 26, 4.5);
        drawCuteEyes(-25);
        // Little soccer ball at feet
        g.fillStyle = '#ffffff'; g.strokeStyle = '#0f172a'; g.lineWidth = 1.6;
        g.beginPath(); g.arc(15, -2, 6, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(15, -2, 2.2, 0, Math.PI * 2); g.fill();
      } else if (role === 'unit2_mike') {
        // Classmate Mike (sad/worried until comforted!)
        drawBody('#6366f1', '#c7d2fe');
        g.fillStyle = '#fde68a'; g.strokeStyle = '#78350f';
        g.beginPath(); g.arc(0, -26, 13, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#451a03'; g.beginPath(); g.arc(0, -30, 13.5, Math.PI, Math.PI * 2); g.fill();
        drawCuteEyes(-25, isHappyMike ? 'happy' : 'sad');
      } else if (role === 'unit3_school') {
        // Teacher Ms. Lin with glasses & book
        drawBody('#14b8a6', '#fef3c7');
        g.fillStyle = '#451a03'; g.beginPath(); g.arc(0, -40, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fde68a'; g.strokeStyle = '#78350f';
        g.beginPath(); g.arc(0, -26, 13, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#451a03'; g.beginPath(); g.arc(0, -29, 13.2, Math.PI, Math.PI * 2); g.fill();
        drawCuteEyes(-25);
        // Gold glasses
        g.strokeStyle = '#b45309'; g.lineWidth = 1.5;
        g.strokeRect(-9, -29, 7, 6); g.strokeRect(2, -29, 7, 6);
      } else if (role === 'botanist') {
        // Dr. Leaf with wide green sun-hat
        drawBody('#16a34a', '#bbf7d0');
        g.fillStyle = '#fde68a'; g.strokeStyle = '#78350f';
        g.beginPath(); g.arc(0, -26, 13, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fcd34d'; g.strokeStyle = '#b45309';
        g.beginPath(); g.ellipse(0, -34, 18, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(0, -35, 11, Math.PI, Math.PI * 2); g.fill(); g.stroke();
        drawCuteEyes(-25);
      } else {
        // Explorer Leo
        drawBody('#d97706', '#fef3c7');
        g.fillStyle = '#fde68a'; g.strokeStyle = '#78350f';
        g.beginPath(); g.arc(0, -26, 13, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#a16207'; g.strokeStyle = '#451a03';
        g.beginPath(); g.ellipse(0, -33, 17, 4.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(0, -34, 11, Math.PI, Math.PI * 2); g.fill(); g.stroke();
        drawCuteEyes(-25);
      }
    }

    /** Razor-sharp 2x Retina dark nameplate */
    drawBuildingSign(ctx, x, y, text) {
      const key = `${text}_${this.dpr}`;
      let rec = this.signCache.get(key);
      if (!rec) {
        const tmp = document.createElement('canvas');
        const tctx = tmp.getContext('2d');
        tctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        const logW = Math.ceil(tctx.measureText(text).width) + 22;
        const logH = 24;
        tmp.width = Math.ceil(logW * this.dpr);
        tmp.height = Math.ceil(logH * this.dpr);
        tctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        tctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        tctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        tctx.beginPath(); tctx.roundRect(0.5, 0.5, logW - 1, logH - 1, 12); tctx.fill();
        tctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        tctx.lineWidth = 1;
        tctx.stroke();
        tctx.fillStyle = '#ffffff';
        tctx.textAlign = 'center';
        tctx.textBaseline = 'middle';
        tctx.fillText(text, logW / 2, logH / 2 + 0.5);
        rec = { canvas: tmp, w: logW, h: logH };
        if (this.signCache.size > 140) this.signCache.clear();
        this.signCache.set(key, rec);
      }
      ctx.drawImage(rec.canvas, Math.round(x - rec.w / 2), Math.round(y - rec.h / 2), rec.w, rec.h);
    }

    /** Razor-sharp 2x Retina golden interact prompt */
    drawInteractHint(ctx, target) {
      const label = target.prompt || `Ⓐ ${target.nameZh || '互动'}`;
      const key = `${label}_${this.dpr}`;
      let rec = this.promptCache.get(key);
      if (!rec) {
        const tmp = document.createElement('canvas');
        const tctx = tmp.getContext('2d');
        tctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        const logW = Math.ceil(tctx.measureText(label).width) + 26;
        const logH = 30;
        tmp.width = Math.ceil(logW * this.dpr);
        tmp.height = Math.ceil(logH * this.dpr);
        tctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        tctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        tctx.fillStyle = '#fef08a';
        tctx.strokeStyle = '#b45309';
        tctx.lineWidth = 2;
        tctx.beginPath(); tctx.roundRect(1, 1, logW - 2, logH - 2, 14); tctx.fill(); tctx.stroke();
        tctx.fillStyle = '#78350f';
        tctx.textAlign = 'center';
        tctx.textBaseline = 'middle';
        tctx.fillText(label, logW / 2, logH / 2 + 0.5);
        rec = { canvas: tmp, w: logW, h: logH };
        if (this.promptCache.size > 100) this.promptCache.clear();
        this.promptCache.set(key, rec);
      }
      const py = target.y - 74 + Math.sin(this.time * 5) * 3;
      ctx.drawImage(rec.canvas, Math.round(target.x - rec.w / 2), Math.round(py), rec.w, rec.h);
    }

    spawnParticles(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const spd = 45 + Math.random() * 110;
        this.particles.push({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 35,
          life: 0.55 + Math.random() * 0.45, maxLife: 1.0, size: 3.5 + Math.random() * 4, color
        });
      }
    }

    /** Tap/Touch golden ripple ring + sparkle burst for super-responsive iPad feel! */
    spawnTapRipple(x, y, color = '#fef08a') {
      this.tapRipples.push({ x, y, color, r: 6, maxR: 42, life: 0.42, maxLife: 0.42 });
      this.spawnParticles(x, y, color, 6);
    }

    /** Magnetic flying loot icon bursting from resource/chest right into player! */
    spawnFlyingLoot(fromX, fromY, toX, toY, emoji, count = 3) {
      for (let i = 0; i < count; i++) {
        this.flyingLoot.push({
          sx: fromX + (Math.random() - 0.5) * 20,
          sy: fromY + (Math.random() - 0.5) * 14,
          tx: toX, ty: toY,
          arcH: 52 + Math.random() * 44,
          emoji,
          t: -i * 0.08,
          dur: 0.58 + Math.random() * 0.14
        });
      }
    }

    /** Dramatic Cinema Hero Milestone Banner with rotating sunbeams & fireworks! */
    showHeroBanner(title, sub = '', icon = '🌟') {
      this.heroBanner = { title, sub, icon, life: 2.8, maxLife: 2.8 };
      this.spawnFireworks(4);
    }

    /** Multi-ring dramatic shockwave + radial starlight rays! */
    spawnShockwave(x, y, color = '#fde047', maxR = 230) {
      this.shockwaves.push({ x, y, color, r: 12, maxR, life: 0.6, maxLife: 0.6, rays: true });
      this.shockwaves.push({ x, y, color: '#ffffff', r: 4, maxR: maxR * 0.72, life: 0.45, maxLife: 0.45, rays: false });
    }

    /** Glowing homing comet trail (Starlight Cat treasure radar!) */
    spawnCometTrail(fromX, fromY, toX, toY, color = '#fde047') {
      const dx = toX - fromX, dy = toY - fromY;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const travel = Math.min(dist, 340);
      this.comets.push({
        x: fromX, y: fromY,
        tx: fromX + (dx / dist) * travel,
        ty: fromY + (dy / dist) * travel,
        color, life: 0.85, maxLife: 0.85
      });
    }

    /** Full-screen celebratory Fireworks & Confetti burst! */
    spawnFireworks(screenCount = 3) {
      const palette = ['#fde047', '#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#c084fc'];
      for (let b = 0; b < screenCount; b++) {
        const cx = this.viewW * (0.25 + Math.random() * 0.5);
        const cy = this.viewH * (0.2 + Math.random() * 0.35);
        for (let i = 0; i < 24; i++) {
          const ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.25;
          const spd = 90 + Math.random() * 190;
          this.confetti.push({
            x: cx, y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            color: palette[(i + b) % palette.length],
            size: 4 + Math.random() * 4.5,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 10,
            life: 1.2 + Math.random() * 0.7,
            maxLife: 1.9
          });
        }
      }
      this.triggerFlash('#fef08a', 0.35);
    }

    triggerFlash(color = '#ffffff', alpha = 0.45) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    }

    showSpiritCallout(text) {
      this.spiritBanner = { text, life: 1.6 };
    }

    /** Silky Cinema Iris Transition when stepping into/out of interiors & dungeons! */
    startIrisTransition(onMidpoint) {
      if (this.iris) return;
      this.iris = { phase: 'close', progress: 0, onMid: onMidpoint };
    }

    spawnFloatingText(x, y, text, color = '#fef08a') {
      this.floatingTexts.push({ x, y, text, color, life: 1.45, maxLife: 1.45 });
    }

    triggerShake(duration = 0.26) { this.shakeTime = Math.max(this.shakeTime, duration); }
    triggerSkillPulse(x, y, color) { this.spawnShockwave(x, y, color, 240); }

    snapCamera(stateData) {
      const sc = stateData.currentScene && stateData.currentScene !== 'overworld' ? SI.Scenes.get(stateData.currentScene) : null;
      const worldW = sc ? sc.width : SI.Map.WIDTH;
      const worldH = sc ? sc.height : SI.Map.HEIGHT;
      if (worldW <= this.viewW) this.camX = -(this.viewW - worldW) / 2;
      else this.camX = Math.max(0, Math.min(worldW - this.viewW, stateData.x - this.viewW / 2));
      if (worldH <= this.viewH) this.camY = -(this.viewH - worldH) / 2;
      else this.camY = Math.max(0, Math.min(worldH - this.viewH, stateData.y - this.viewH / 2));
    }

    update(dt, stateData) {
      this.time += dt;
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.duskEyesTimer > 0) this.duskEyesTimer = Math.max(0, this.duskEyesTimer - dt);
      if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
      if (this.spiritBanner) {
        this.spiritBanner.life -= dt;
        if (this.spiritBanner.life <= 0) this.spiritBanner = null;
      }
      if (this.heroBanner) {
        this.heroBanner.life -= dt;
        if (this.heroBanner.life <= 0) this.heroBanner = null;
      }

      // Ambient drifting sun-motes / magical petals
      for (let i = 0; i < this.sunMotes.length; i++) {
        const m = this.sunMotes[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt + Math.sin(this.time * 2 + m.phase) * 8 * dt;
        if (m.x > this.viewW + 20) m.x = -20;
        if (m.y < -20) m.y = this.viewH + 20;
      }

      // Tap ripples & magnetic flying loot
      for (let i = this.tapRipples.length - 1; i >= 0; i--) {
        const tr = this.tapRipples[i];
        tr.life -= dt;
        const p = 1 - Math.max(0, tr.life / tr.maxLife);
        tr.r = 6 + (tr.maxR - 6) * (1 - Math.pow(1 - p, 2));
        if (tr.life <= 0) this.tapRipples.splice(i, 1);
      }
      for (let i = this.flyingLoot.length - 1; i >= 0; i--) {
        const fl = this.flyingLoot[i];
        fl.t += dt;
        fl.tx = stateData.x;
        fl.ty = stateData.y - 12;
        if (fl.t >= fl.dur) {
          this.spawnParticles(fl.tx, fl.ty, '#fef08a', 5);
          this.flyingLoot.splice(i, 1);
        }
      }

      // Iris Transition update
      if (this.iris) {
        this.iris.progress += dt * 3.8;
        if (this.iris.phase === 'close' && this.iris.progress >= 1) {
          this.iris.progress = 1;
          this.iris.phase = 'open';
          if (this.iris.onMid) { const fn = this.iris.onMid; this.iris.onMid = null; fn(); }
        } else if (this.iris.phase === 'open' && this.iris.progress >= 2) {
          this.iris = null;
        }
      }

      const sc = stateData.currentScene && stateData.currentScene !== 'overworld' ? SI.Scenes.get(stateData.currentScene) : null;
      const worldW = sc ? sc.width : SI.Map.WIDTH;
      const worldH = sc ? sc.height : SI.Map.HEIGHT;
      const targetCamX = worldW <= this.viewW ? -(this.viewW - worldW) / 2 : Math.max(0, Math.min(worldW - this.viewW, stateData.x - this.viewW / 2));
      const targetCamY = worldH <= this.viewH ? -(this.viewH - worldH) / 2 : Math.max(0, Math.min(worldH - this.viewH, stateData.y - this.viewH / 2));
      const lerp = Math.min(1, dt * 10);
      this.camX += (targetCamX - this.camX) * lerp;
      this.camY += (targetCamY - this.camY) * lerp;

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const f = this.floatingTexts[i];
        f.y -= 36 * dt; f.life -= dt;
        if (f.life <= 0) this.floatingTexts.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        const pct = 1 - Math.max(0, sw.life / sw.maxLife);
        sw.r = 12 + (sw.maxR - 12) * (1 - Math.pow(1 - pct, 3));
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }
      for (let i = this.comets.length - 1; i >= 0; i--) {
        const cm = this.comets[i];
        cm.life -= dt;
        const t = 1 - Math.max(0, cm.life / cm.maxLife);
        const cx = cm.x + (cm.tx - cm.x) * t;
        const cy = cm.y + (cm.ty - cm.y) * t;
        this.particles.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.35, maxLife: 0.35, size: 4.5, color: cm.color });
        if (cm.life <= 0) this.comets.splice(i, 1);
      }
      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const cf = this.confetti[i];
        cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.vy += 220 * dt; cf.vx *= 0.985; cf.rot += cf.vrot * dt; cf.life -= dt;
        if (cf.life <= 0) this.confetti.splice(i, 1);
      }
      if (stateData.weather === 'rainy' && !sc) {
        for (let i = 0; i < this.rainDrops.length; i++) {
          const r = this.rainDrops[i];
          r.y += r.speed * dt; r.x -= 65 * dt;
          if (r.y > this.viewH + 20) { r.y = -20; r.x = Math.random() * (this.viewW + 140); }
        }
      }
    }

    render(stateData, spiritPos, nearbyInteractable, isWalking, questTarget) {
      const ctx = this.ctx;
      const w = this.viewW;
      const h = this.viewH;
      const camX = Math.round(this.camX);
      const camY = Math.round(this.camY);

      // Dispatch to dedicated rich Interior / Dungeon Renderer if inside a building or cavern!
      if (stateData.currentScene && stateData.currentScene !== 'overworld') {
        this.renderInteriorScene(ctx, w, h, camX, camY, stateData, spiritPos, nearbyInteractable, isWalking, questTarget);
        if (questTarget) this.drawQuestPointer(ctx, w, h, camX, camY, questTarget);
        this.renderScreenOverlays(ctx, w, h);
        return;
      }

      this.ensureTerrainCache(!!stateData.flags.bridgeFixed);

      ctx.save();
      let shakeX = 0, shakeY = 0;
      if (this.shakeTime > 0) {
        shakeX = (Math.random() - 0.5) * 6;
        shakeY = (Math.random() - 0.5) * 6;
      }
      ctx.translate(-camX + shakeX, -camY + shakeY);

      // 1. Single GPU blit of painterly terrain!
      const sx = Math.max(0, camX - 2);
      const sy = Math.max(0, camY - 2);
      const sw = Math.min(SI.Map.WIDTH - sx, w + 4);
      const sh = Math.min(SI.Map.HEIGHT - sy, h + 4);
      const ts = this.terrainScale || 1;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(this.terrainCanvas, sx * ts, sy * ts, sw * ts, sh * ts, sx, sy, sw, sh);
      }

      // 2. Animated water wave glints on visible tiles
      const minC = Math.floor(camX / TILE);
      const maxC = Math.ceil((camX + w) / TILE);
      const minR = Math.floor(camY / TILE);
      const maxR = Math.ceil((camY + h) / TILE);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      const waveOff = Math.sin(this.time * 2.4) * 5;
      for (let i = 0; i < this.waterTiles.length; i++) {
        const wt = this.waterTiles[i];
        if (wt.c < minC || wt.c > maxC || wt.r < minR || wt.r > maxR) continue;
        ctx.fillRect(wt.c * TILE + 12 + waveOff, wt.r * TILE + 18, 16, 2.5);
      }

      // 3. Rainbow Waterfall
      if (40 * TILE > camX && 32 * TILE < camX + w && 16 * TILE > camY && 9 * TILE < camY + h) {
        this.drawRainbowWaterfall(ctx);
      }

      // 4. Visual A* Breadcrumb Path & Click Destination
      if (this.walkPath && this.walkPath.length) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
        for (let i = 0; i < this.walkPath.length; i += 2) {
          const pt = this.walkPath[i];
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2); ctx.fill();
        }
        const lastPt = this.walkPath[this.walkPath.length - 1];
        const pulse = 11 + Math.sin(this.time * 8) * 3;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(lastPt.x, lastPt.y, pulse, 0, Math.PI * 2); ctx.stroke();
      }

      // Hover highlight ring
      if (this.hoverTarget) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(this.hoverTarget.x, this.hoverTarget.y, 28, 0, Math.PI * 2); ctx.stroke();
      }

      // Tap ripple rings
      for (let i = 0; i < this.tapRipples.length; i++) {
        const tr = this.tapRipples[i];
        ctx.strokeStyle = tr.color;
        ctx.globalAlpha = Math.max(0, tr.life / tr.maxLife);
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Dramatic multi-ring shockwaves + radiant starlight rays!
      for (let i = 0; i < this.shockwaves.length; i++) {
        const sw = this.shockwaves[i];
        const alpha = Math.max(0, sw.life / sw.maxLife);
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
        if (sw.rays) {
          ctx.lineWidth = 3;
          ctx.globalAlpha = alpha * 0.65;
          for (let r = 0; r < 12; r++) {
            const ang = (Math.PI * 2 * r) / 12 + this.time * 2.5;
            ctx.beginPath();
            ctx.moveTo(sw.x + Math.cos(ang) * (sw.r * 0.4), sw.y + Math.sin(ang) * (sw.r * 0.4));
            ctx.lineTo(sw.x + Math.cos(ang) * (sw.r * 1.15), sw.y + Math.sin(ang) * (sw.r * 1.15));
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;

      // Radiant Golden Spotlight Pillar on the Current Step-by-Step Quest Target when visible!
      if (questTarget && !questTarget.freePlay && questTarget.scene === 'overworld') {
        this.drawTargetSpotlight(ctx, questTarget.x, questTarget.y, questTarget.icon || '⭐');
      }

      // 5. Depth-sorted visible drawables
      const drawables = this.drawables;
      drawables.length = 0;

      for (let i = 0; i < SI.Map.BUILDINGS.length; i++) {
        const b = SI.Map.BUILDINGS[i];
        const by = (b.tileY + b.h) * TILE;
        if ((b.tileX + b.w) * TILE < camX - 90 || b.tileX * TILE > camX + w + 90) continue;
        if (by < camY - 90 || b.tileY * TILE > camY + h + 90) continue;
        drawables.push({ y: by, kind: 'bldg', obj: b });
      }
      if (stateData.ownedBuildings.includes('treehouse')) drawables.push({ y: 36 * TILE, kind: 'lm', obj: { t: 'treehouse', x: 26.5 * TILE, y: 35.2 * TILE } });
      if (stateData.ownedBuildings.includes('magic_garden')) drawables.push({ y: 42 * TILE, kind: 'lm', obj: { t: 'magic_garden', x: 27 * TILE, y: 41.5 * TILE } });
      if (stateData.ownedBuildings.includes('sky_observatory')) drawables.push({ y: 35 * TILE, kind: 'lm', obj: { t: 'sky_observatory', x: 41.5 * TILE, y: 35.5 * TILE } });

      for (let i = 0; i < SI.Map.deco.length; i++) {
        const d = SI.Map.deco[i];
        if (d.x < camX - 60 || d.x > camX + w + 60 || d.y < camY - 60 || d.y > camY + h + 90) continue;
        drawables.push({ y: d.y, kind: 'deco', obj: d });
      }
      for (let i = 0; i < SI.Map.entities.length; i++) {
        const e = SI.Map.entities[i];
        if (!this.isEntityVisible(e, stateData)) continue;
        if (e.x < camX - 80 || e.x > camX + w + 80 || e.y < camY - 80 || e.y > camY + h + 110) continue;
        drawables.push({ y: e.y, kind: 'ent', obj: e });
      }

      const activeSp = SI.State.getActiveSpirit();
      if (activeSp && spiritPos) drawables.push({ y: spiritPos.y, kind: 'spirit', obj: activeSp });
      drawables.push({ y: stateData.y, kind: 'player', obj: stateData });

      drawables.sort((a, b) => a.y - b.y);

      for (let i = 0; i < drawables.length; i++) {
        const item = drawables[i];
        if (item.kind === 'bldg') this.drawBuilding(ctx, item.obj, stateData);
        else if (item.kind === 'lm') this.drawOwnedLandmark(ctx, item.obj.t, item.obj.x, item.obj.y);
        else if (item.kind === 'deco') this.drawDeco(ctx, item.obj);
        else if (item.kind === 'ent') this.drawEntity(ctx, item.obj, stateData, nearbyInteractable && nearbyInteractable.id === item.obj.id);
        else if (item.kind === 'spirit') this.drawSpiritSprite(ctx, spiritPos.x, spiritPos.y, item.obj);
        else this.drawPlayer(ctx, stateData, isWalking);
      }

      if (nearbyInteractable) this.drawInteractHint(ctx, nearbyInteractable);
      if (this.spiritBanner && spiritPos) {
        this.drawInteractHint(ctx, { x: spiritPos.x, y: spiritPos.y + 18, prompt: this.spiritBanner.text });
      }

      if (this.duskEyesTimer > 0) {
        const ex = stateData.x - 120, ey = stateData.y - 110;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.beginPath(); ctx.arc(ex - 10, ey, 11, 0, Math.PI * 2); ctx.arc(ex + 10, ey, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.ellipse(ex - 10, ey, 6, 4, 0, 0, Math.PI * 2); ctx.ellipse(ex + 10, ey, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Magnetic flying loot icons arcing smoothly into the player!
      for (let i = 0; i < this.flyingLoot.length; i++) {
        const fl = this.flyingLoot[i];
        if (fl.t < 0) continue;
        const p = Math.min(1, fl.t / fl.dur);
        const lx = fl.sx + (fl.tx - fl.sx) * p;
        const ly = fl.sy + (fl.ty - fl.sy) * p - Math.sin(p * Math.PI) * fl.arcH;
        this.drawCachedEmoji(ctx, fl.emoji, lx, ly, 24);
      }

      if (this.floatingTexts.length) {
        ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        for (let i = 0; i < this.floatingTexts.length; i++) {
          const f = this.floatingTexts[i];
          ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
          ctx.strokeText(f.text, f.x, f.y);
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      // 6. Screen-space Atmosphere
      this.drawAtmosphere(ctx, w, h, stateData, camX, camY);

      // 7. Off-screen Quest Compass Arrow (so the child ALWAYS knows where the main quest is!)
      if (questTarget) {
        this.drawQuestPointer(ctx, w, h, camX, camY, questTarget);
      }

      // 8. Global Fireworks, Flash & Iris Transition overlays
      this.renderScreenOverlays(ctx, w, h);
    }

    /** Global VFX overlays: Ambient Sun-Motes, Hero Milestone Ribbon, Confetti Fireworks, Flash & Iris */
    renderScreenOverlays(ctx, w, h) {
      // Gentle magical drifting sun-motes & petals
      for (let i = 0; i < this.sunMotes.length; i++) {
        const m = this.sunMotes[i];
        ctx.fillStyle = m.color;
        ctx.globalAlpha = 0.25 + Math.sin(this.time * 3 + m.phase) * 0.2;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (this.confetti.length) {
        for (let i = 0; i < this.confetti.length; i++) {
          const cf = this.confetti[i];
          ctx.save();
          ctx.globalAlpha = Math.min(1, cf.life / 0.4);
          ctx.translate(cf.x, cf.y);
          ctx.rotate(cf.rot);
          ctx.fillStyle = cf.color;
          ctx.fillRect(-cf.size, -cf.size * 0.55, cf.size * 2, cf.size * 1.1);
          ctx.restore();
        }
      }

      // Cinematic Hero Milestone Celebration Ribbon!
      if (this.heroBanner) {
        const hb = this.heroBanner;
        const p = 1 - hb.life / hb.maxLife;
        const alpha = p < 0.12 ? p / 0.12 : p > 0.8 ? (1 - p) / 0.2 : 1;
        const scale = p < 0.15 ? 0.65 + (p / 0.15) * 0.35 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(w / 2, h * 0.34);

        // Rotating golden sunbeams behind banner!
        ctx.save();
        ctx.rotate(this.time * 0.9);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        for (let i = 0; i < 12; i++) {
          ctx.rotate(Math.PI / 6);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -160); ctx.lineTo(22, -160); ctx.closePath(); ctx.fill();
        }
        ctx.restore();

        ctx.scale(scale, scale);
        const bw = Math.min(w - 40, 440), bh = 96;
        const grad = ctx.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2);
        grad.addColorStop(0, '#f59e0b');
        grad.addColorStop(0.5, '#fbbf24');
        grad.addColorStop(1, '#ea580c');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 26); ctx.fill(); ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${hb.icon} ${hb.title}`, 0, hb.sub ? -12 : 0);
        if (hb.sub) {
          ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillStyle = '#fef9c3';
          ctx.fillText(hb.sub, 0, 20);
        }
        ctx.restore();
      }

      if (this.flashAlpha > 0 && this.flashColor) {
        ctx.fillStyle = this.flashColor;
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      if (this.iris) {
        const maxR = Math.hypot(w, h) * 0.65;
        const r = this.iris.phase === 'close'
          ? Math.max(0, maxR * (1 - this.iris.progress))
          : maxR * (this.iris.progress - 1);
        ctx.save();
        ctx.fillStyle = '#0b1324';
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        ctx.arc(w / 2, h / 2, Math.max(0, r), 0, Math.PI * 2, true);
        ctx.fill('evenodd');
        ctx.restore();
      }
    }

    /**
     * Full Walkable Interior & Dungeon Scene Renderer (Home, Bistro, Waterfall Grotto, Starlight Mine!)
     */
    renderInteriorScene(ctx, w, h, camX, camY, stateData, spiritPos, nearbyInteractable, isWalking, questTarget) {
      const sc = SI.Scenes.get(stateData.currentScene);
      if (!sc) return;
      const IT = SI.Scenes.IT;

      // Rich atmospheric background fill around the map
      const bgMap = {
        warm_cabin: '#2c1810',
        bistro: stateData.restaurant.cleaned ? '#2a1a12' : '#1e293b',
        waterfall_cave: '#071b33',
        starlight_mine: '#0d091f'
      };
      ctx.fillStyle = bgMap[sc.ambient] || '#0f172a';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      let shakeX = 0, shakeY = 0;
      if (this.shakeTime > 0) { shakeX = (Math.random() - 0.5) * 7; shakeY = (Math.random() - 0.5) * 7; }
      ctx.translate(-camX + shakeX, -camY + shakeY);

      // 1. Render Interior / Dungeon Tiles
      const themeWallCol = { warm: '#b45309', forest: '#166534', ocean: '#0369a1', star: '#5b21b6' }[stateData.homeTheme] || '#b45309';
      for (let r = 0; r < sc.rows; r++) {
        for (let c = 0; c < sc.cols; c++) {
          const t = sc.grid[r][c];
          if (t === IT.VOID) continue;
          const x = c * TILE, y = r * TILE;
          if (t === IT.WALL_TOP) {
            ctx.fillStyle = sc.ambient === 'waterfall_cave' ? '#0f294a' : sc.ambient === 'starlight_mine' ? '#1e1338' : '#3f2314';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
          } else if (t === IT.WALL_FRONT) {
            ctx.fillStyle = sc.ambient === 'warm_cabin' ? themeWallCol
              : sc.ambient === 'bistro' ? (stateData.restaurant.cleaned ? '#dc2626' : '#475569')
              : sc.ambient === 'waterfall_cave' ? '#1e4e79' : '#312059';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.fillRect(x, y + TILE - 7, TILE + 1, 7);
          } else if (t === IT.WOOD_FLOOR) {
            ctx.fillStyle = (r % 2 === 0) ? '#d69e63' : '#ca9156';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
            ctx.fillStyle = 'rgba(120,53,15,0.22)';
            ctx.fillRect(x, y + TILE - 2, TILE, 2);
          } else if (t === IT.CHECKER_FLOOR) {
            const clean = stateData.restaurant.cleaned;
            ctx.fillStyle = clean ? ((c + r) % 2 === 0 ? '#fffbeb' : '#fde68a') : ((c + r) % 2 === 0 ? '#94a3b8' : '#cbd5e1');
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
          } else if (t === IT.CAVE_WATER) {
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
            const shimmer = Math.sin(this.time * 3 + c + r) * 4;
            ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
            ctx.fillRect(x + 10 + shimmer, y + 20, 18, 3);
          } else if (t === IT.CAVE_FLOOR) {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#1e3a5f' : '#23456e';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
          } else if (t === IT.CAVE_BRIDGE) {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
          } else if (t === IT.MINE_FLOOR) {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#2b2042' : '#32264d';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
          } else if (t === IT.MINE_TRACK) {
            ctx.fillStyle = '#2b2042';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(x + 6, y + 10, TILE - 12, 6);
            ctx.fillRect(x + 6, y + 32, TILE - 12, 6);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(x + 11, y, 4, TILE);
            ctx.fillRect(x + TILE - 15, y, 4, TILE);
          } else if (t === IT.SANCTUARY_FLOOR) {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#3b2466' : '#452b75';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
          } else if (t === IT.EXIT_MAT) {
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(x, y, TILE + 1, TILE + 1);
            const pulse = 0.55 + Math.sin(this.time * 5) * 0.3;
            ctx.fillStyle = `rgba(254, 240, 138, ${pulse})`;
            ctx.beginPath(); ctx.roundRect(x + 6, y + 6, TILE - 12, TILE - 12, 8); ctx.fill();
          }
        }
      }

      // 2. Scene-Specific Visual Spectacle & Architectural Details!
      if (sc.id === 'home_interior') {
        // Cozy central woven rug + sunlit windows + fireplace aura + live placed furniture!
        ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(6 * TILE, 6 * TILE, 6 * TILE, 3.2 * TILE, 18); ctx.fill(); ctx.stroke();
        // Sunlit cabin windows
        [4.5 * TILE, 12.5 * TILE].forEach((wx) => {
          ctx.fillStyle = '#7dd3fc'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.roundRect(wx, 2.3 * TILE, 64, 46, 8); ctx.fill(); ctx.stroke();
        });
        // Animated fireplace warm flickering glow!
        const fpX = 8.5 * TILE + 24, fpY = 4.3 * TILE;
        const glowR = 125 + Math.sin(this.time * 9) * 10;
        const fg = ctx.createRadialGradient(fpX, fpY, 10, fpX, fpY, glowR);
        fg.addColorStop(0, 'rgba(251, 146, 60, 0.45)');
        fg.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fpX, fpY, glowR, 0, Math.PI * 2); ctx.fill();
        // Render owned furniture inside the cabin!
        const owned = stateData.ownedFurniture || [];
        owned.forEach((fid, idx) => {
          const item = SI.SHOP_ITEMS.find((i) => i.id === fid);
          if (item && fid !== 'small_rug') {
            const fx = (6.3 + (idx % 4) * 1.6) * TILE;
            const fy = (6.6 + Math.floor(idx / 4) * 1.4) * TILE;
            this.drawCachedEmoji(ctx, item.icon, fx, fy, 28);
          }
        });
      } else if (sc.id === 'restaurant_interior') {
        if (stateData.restaurant.cleaned) {
          // Golden fairy string lights across top wall + warm dining tables!
          ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(2 * TILE, 3.2 * TILE); ctx.quadraticCurveTo(10 * TILE, 4.1 * TILE, 18 * TILE, 3.2 * TILE); ctx.stroke();
          for (let i = 0; i < 9; i++) {
            const lx = (3 + i * 1.75) * TILE;
            const ly = 3.55 * TILE + Math.sin(i * 0.5) * 6;
            ctx.fillStyle = (i % 2 === 0) ? '#fef08a' : '#fb923c';
            ctx.beginPath(); ctx.arc(lx, ly, 5 + Math.sin(this.time * 5 + i) * 1.2, 0, Math.PI * 2); ctx.fill();
          }
          // Wooden kitchen counter
          ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.roundRect(6 * TILE, 4.2 * TILE, 8 * TILE, 36, 8); ctx.fill(); ctx.stroke();
        } else {
          // Moody cobwebs in corners while dirty!
          ctx.strokeStyle = 'rgba(226,232,240,0.45)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(2 * TILE, 4 * TILE); ctx.lineTo(4 * TILE, 4 * TILE); ctx.lineTo(2 * TILE, 6 * TILE); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(18 * TILE, 4 * TILE); ctx.lineTo(16 * TILE, 4 * TILE); ctx.lineTo(18 * TILE, 6 * TILE); ctx.stroke();
        }
      } else if (sc.id === 'waterfall_cave') {
        // SPECTACULAR Diagonal Rainbow-Prism Light Shafts pouring down through cavern!
        const rainbow = ['rgba(248,113,113,0.14)', 'rgba(250,204,21,0.14)', 'rgba(74,222,128,0.14)', 'rgba(56,189,248,0.18)', 'rgba(192,132,252,0.16)'];
        for (let i = 0; i < rainbow.length; i++) {
          ctx.fillStyle = rainbow[i];
          ctx.beginPath();
          const bx = (5.5 + i * 2.2) * TILE + Math.sin(this.time * 1.2 + i) * 10;
          ctx.moveTo(bx, 2 * TILE); ctx.lineTo(bx + 42, 2 * TILE);
          ctx.lineTo(bx - 55, 13 * TILE); ctx.lineTo(bx - 95, 13 * TILE);
          ctx.closePath(); ctx.fill();
        }
        // Pulsing Crystal Barrier across North Bridge until WATERFALL gate solved!
        if (!stateData.flags.waterfallGateOpened) {
          const glow = 0.65 + Math.sin(this.time * 6) * 0.25;
          ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
          ctx.fillRect(9.5 * TILE, 6.2 * TILE, 3 * TILE, 14);
          ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 3;
          ctx.strokeRect(9.5 * TILE, 6.2 * TILE, 3 * TILE, 14);
        }
      } else if (sc.id === 'starlight_mine') {
        // Glowing Grand Star Dragon Magic Circle in the Boss Arena!
        const ax = 11.5 * TILE + 24, ay = 6.2 * TILE;
        const cleared = stateData.flags.starDragonAwakened;
        ctx.strokeStyle = cleared ? 'rgba(250, 204, 21, 0.7)' : 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ax, ay, 92, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(ax, ay, 64, 0, Math.PI * 2); ctx.stroke();
        // Glowing crystals along mine walls!
        const crystalSpots = [[3.5, 11.5], [19.5, 11.5], [6.5, 4.5], [17.5, 4.5], [9.2, 14.5], [14.8, 14.5]];
        crystalSpots.forEach(([cx, cy], idx) => {
          const px = cx * TILE, py = cy * TILE;
          const g = ctx.createRadialGradient(px, py, 4, px, py, 60);
          g.addColorStop(0, idx % 2 === 0 ? 'rgba(56,189,248,0.42)' : 'rgba(192,132,252,0.42)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 60, 0, Math.PI * 2); ctx.fill();
        });
      }

      // Spotlight on interior quest target (e.g., dust piles, waterfall crystal barrier, boss!)
      if (questTarget && !questTarget.freePlay && questTarget.scene === sc.id) {
        this.drawTargetSpotlight(ctx, questTarget.x, questTarget.y, questTarget.icon || '⭐');
      }

      // 3. Tap Ripples, Breadcrumb Path & Shockwaves
      for (let i = 0; i < this.tapRipples.length; i++) {
        const tr = this.tapRipples[i];
        ctx.strokeStyle = tr.color; ctx.globalAlpha = Math.max(0, tr.life / tr.maxLife); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (this.walkPath && this.walkPath.length) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
        for (let i = 0; i < this.walkPath.length; i += 2) {
          ctx.beginPath(); ctx.arc(this.walkPath[i].x, this.walkPath[i].y, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
      for (let i = 0; i < this.shockwaves.length; i++) {
        const sw = this.shockwaves[i];
        ctx.strokeStyle = sw.color; ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife); ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 4. Depth-sorted Entities, Spirit & Player inside Interior/Dungeon
      const drawables = this.drawables;
      drawables.length = 0;
      for (let i = 0; i < sc.entities.length; i++) {
        const e = sc.entities[i];
        if (!this.isInteriorEntityVisible(e, stateData)) continue;
        drawables.push({ y: e.y, kind: 'ient', obj: e });
      }
      const activeSp = SI.State.getActiveSpirit();
      if (activeSp && spiritPos) drawables.push({ y: spiritPos.y, kind: 'spirit', obj: activeSp });
      drawables.push({ y: stateData.y, kind: 'player', obj: stateData });
      drawables.sort((a, b) => a.y - b.y);

      for (let i = 0; i < drawables.length; i++) {
        const item = drawables[i];
        if (item.kind === 'spirit') this.drawSpiritSprite(ctx, spiritPos.x, spiritPos.y, item.obj);
        else if (item.kind === 'player') this.drawPlayer(ctx, stateData, isWalking);
        else this.drawInteriorEntity(ctx, item.obj, stateData, nearbyInteractable && nearbyInteractable.id === item.obj.id);
      }

      if (nearbyInteractable) this.drawInteractHint(ctx, nearbyInteractable);
      if (this.spiritBanner && spiritPos) {
        this.drawInteractHint(ctx, { x: spiritPos.x, y: spiritPos.y + 18, prompt: this.spiritBanner.text });
      }

      // Magnetic flying loot inside interiors/dungeons
      for (let i = 0; i < this.flyingLoot.length; i++) {
        const fl = this.flyingLoot[i];
        if (fl.t < 0) continue;
        const p = Math.min(1, fl.t / fl.dur);
        const lx = fl.sx + (fl.tx - fl.sx) * p;
        const ly = fl.sy + (fl.ty - fl.sy) * p - Math.sin(p * Math.PI) * fl.arcH;
        this.drawCachedEmoji(ctx, fl.emoji, lx, ly, 24);
      }

      // Particles & Floating Text
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Magnetic flying loot icons arcing smoothly into the player!
      for (let i = 0; i < this.flyingLoot.length; i++) {
        const fl = this.flyingLoot[i];
        if (fl.t < 0) continue;
        const p = Math.min(1, fl.t / fl.dur);
        const lx = fl.sx + (fl.tx - fl.sx) * p;
        const ly = fl.sy + (fl.ty - fl.sy) * p - Math.sin(p * Math.PI) * fl.arcH;
        this.drawCachedEmoji(ctx, fl.emoji, lx, ly, 24);
      }

      if (this.floatingTexts.length) {
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        for (let i = 0; i < this.floatingTexts.length; i++) {
          const f = this.floatingTexts[i];
          ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
          ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    }

    isInteriorEntityVisible(e, stateData) {
      const f = stateData.flags || {};
      if (e.kind === 'rest_dust') return !stateData.restaurant.cleaned && !(f.cleanedDust && f.cleanedDust[e.id]);
      if (e.kind === 'rest_cook_counter' || e.kind === 'rest_fridge' || e.kind === 'rest_guest') return !!stateData.restaurant.cleaned;
      if (e.kind === 'cave_rune_gate') return !f.waterfallGateOpened;
      if (e.kind === 'cave_rainbow_egg') return !f.waterfallEggFound;
      if (e.kind === 'mine_crystal') return !(f.minedCrystals && f.minedCrystals[e.id]);
      if (e.kind === 'monster') return !(f.defeatedMonsters && f.defeatedMonsters[e.id]);
      return true;
    }

    drawInteriorEntity(ctx, e, stateData, isNear) {
      const bob = Math.sin(this.time * 3.8 + e.x * 0.04) * 3;
      if (isNear) {
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, 28 + Math.sin(this.time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
      }
      // Special glowing aura for eggs, boss, crystals, dust targets
      if (e.kind === 'cave_rainbow_egg' || e.kind === 'cave_rune_gate' || e.kind === 'mine_crystal' || e.kind === 'rest_dust' || e.kind === 'monster') {
        const col = e.kind === 'rest_dust' ? 'rgba(250, 204, 21, 0.35)'
          : e.kind === 'monster' ? 'rgba(244, 63, 94, 0.35)'
          : 'rgba(56, 189, 248, 0.38)';
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(e.x, e.y, (e.isBoss ? 40 : 26) + Math.sin(this.time * 5) * 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 13, 17, 7, 0, 0, Math.PI * 2); ctx.fill();

      const sz = e.isBoss ? 44 : e.kind === 'dragon_altar' || e.kind === 'cave_rainbow_egg' ? 36 : 30;
      const icon = e.kind === 'cave_chest' && stateData.flags.openedChests[e.id] ? '📦' : (e.emoji || '✨');
      this.drawCachedEmoji(ctx, icon, e.x, e.y - 2 + bob, sz);

      if (!isNear) {
        this.drawBuildingSign(ctx, e.x, e.y - (e.isBoss ? 44 : 32), e.nameZh);
      }
    }

    /** Glowing vertical sunbeam + pulsing ground rings + bouncing arrow on the exact next target! */
    drawTargetSpotlight(ctx, x, y, icon) {
      const pulse = Math.sin(this.time * 5.5);
      // Soft vertical golden light beam
      const grad = ctx.createLinearGradient(x, y - 135, x, y + 10);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
      grad.addColorStop(0.6, 'rgba(250, 204, 21, 0.22)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 24, y - 135, 48, 145);

      // Pulsing golden concentric ground rings
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 0.65 + pulse * 0.25;
      ctx.beginPath(); ctx.ellipse(x, y + 6, 28 + pulse * 5, 13 + pulse * 2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;

      // Bouncing golden pointer badge high above target
      const by = y - 64 + Math.abs(Math.sin(this.time * 6)) * -10;
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - 10, by - 12);
      ctx.lineTo(x + 10, by - 12);
      ctx.lineTo(x, by + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    /** Eye-Catching Animated Golden-Orange Edge Quest Beacon (Impossible to miss on iPad!) */
    drawQuestPointer(ctx, w, h, camX, camY, qt) {
      if (!qt || qt.freePlay) { this.questPointerRect = null; return; }
      const sx = qt.x - camX;
      const sy = qt.y - camY;
      // Only show edge pill if target is outside the comfortable screen center
      if (sx > 90 && sx < w - 90 && sy > 120 && sy < h - 150) {
        this.questPointerRect = null;
        return;
      }

      const cx = w / 2;
      const cy = h / 2;
      const ang = Math.atan2(sy - cy, sx - cx);
      const hudTopEl = document.querySelector('.hud-top');
      const hudBottom = hudTopEl ? hudTopEl.getBoundingClientRect().bottom : (w < 720 ? 210 : 88);
      const topSafe = Math.max(116, Math.round(hudBottom) + 34);
      const padX = Math.min(w / 2 - 115, 480);
      const padY = Math.min(h / 2 - 138, 280);
      const px = Math.max(122, Math.min(w - 122, cx + Math.cos(ang) * padX));
      const py = Math.max(topSafe, Math.min(h - 146, cy + Math.sin(ang) * padY));

      const arrow = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang))
        ? (Math.cos(ang) > 0 ? '➡' : '⬅')
        : (Math.sin(ang) > 0 ? '⬇' : '⬆');
      const mainText = `${arrow} ${qt.icon || '⭐'} ${qt.short || qt.label}`;
      const subText = '点我自动带路 ▶';

      const bounce = Math.sin(this.time * 6) * 3.5;
      const bx = px + (arrow === '➡' ? bounce : arrow === '⬅' ? -bounce : 0);
      const by = py + (arrow === '⬇' ? bounce : arrow === '⬆' ? -bounce : 0);

      ctx.save();
      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const tw = Math.max(150, ctx.measureText(mainText).width + 30);
      const bh = 46;
      const rx = Math.round(bx - tw / 2);
      const ry = Math.round(by - bh / 2);
      this.questPointerRect = { x: rx, y: ry, w: tw, h: bh, qt };

      // Outer pulsing glow halo
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 4 + Math.sin(this.time * 7) * 1.5;
      ctx.beginPath(); ctx.roundRect(rx - 2, ry - 2, tw + 4, bh + 4, 24); ctx.stroke();

      // Vibrant sunset-gold pill body
      const bg = ctx.createLinearGradient(rx, ry, rx, ry + bh);
      bg.addColorStop(0, '#fb923c');
      bg.addColorStop(1, '#ea580c');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(rx, ry, tw, bh, 22); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mainText, bx, ry + 16);
      ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(subText, bx, ry + 34);
      ctx.restore();
    }

    isEntityVisible(e, stateData) {
      const f = stateData.flags;
      if (e.kind === 'egg' && f.starterPicked) return false;
      if (e.kind === 'bottle' && f.bottlesFound[e.id]) return false;
      if (e.kind === 'resource' && f.collectedNodes[e.id] === stateData.dayCount) return false;
      if (e.kind === 'waterfall_egg' && (!f.waterfallGateOpened || f.waterfallEggFound)) return false;
      if (e.kind === 'monster' && f.defeatedMonsters[e.id] && e.isBoss) return false;
      if (e.kind === 'secret_spirit') {
        if (SI.State.hasSpirit(e.spiritId)) return false;
        if (e.reqWeather && stateData.weather !== e.reqWeather) return false;
        if (e.reqNight && stateData.hour < 19 && stateData.hour >= 6) return false;
      }
      return true;
    }

    drawRainbowWaterfall(ctx) {
      const x = 32 * TILE, y = 10 * TILE, w = 8 * TILE, h = 5 * TILE;
      ctx.fillStyle = '#475569'; ctx.fillRect(x - 16, y, w + 32, 2.2 * TILE);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(x + 24, y + 8, w - 48, h - 18);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      for (let i = 0; i < 10; i++) {
        const sx = x + 36 + i * 32;
        const sy = y + 10 + ((this.time * 130 + i * 37) % (h - 45));
        ctx.fillRect(sx, sy, 6, 26);
      }
      const colors = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#60a5fa', '#c084fc'];
      ctx.globalAlpha = 0.58; ctx.lineWidth = 4;
      for (let i = 0; i < colors.length; i++) {
        ctx.strokeStyle = colors[i];
        ctx.beginPath(); ctx.arc(x + w / 2, y + h - 8, 95 - i * 5, Math.PI, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    drawBuilding(ctx, b, stateData) {
      const x = b.tileX * TILE, y = b.tileY * TILE, w = b.w * TILE, h = b.h * TILE;

      // Soft contact shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath(); ctx.roundRect(x - 4, y + h - 8, w + 8, 16, 8); ctx.fill();

      if (b.type === 'home') {
        const themeWall = { warm: '#fef3c7', forest: '#dcfce7', ocean: '#e0f2fe', star: '#ede9fe' }[stateData.homeTheme] || '#fef3c7';
        const themeRoof = { warm: '#ea580c', forest: '#15803d', ocean: '#0284c7', star: '#7c3aed' }[stateData.homeTheme] || '#ea580c';
        ctx.fillStyle = themeWall; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(x + 8, y + 38, w - 16, h - 42, 8); ctx.fill(); ctx.stroke();
        // Chimney
        ctx.fillStyle = '#9a3412'; ctx.fillRect(x + w - 42, y + 4, 18, 30);
        // Pitched Roof with highlight trim
        ctx.fillStyle = themeRoof;
        ctx.beginPath(); ctx.moveTo(x - 8, y + 48); ctx.lineTo(x + w / 2, y - 8); ctx.lineTo(x + w + 8, y + 48); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 6, y + 42); ctx.lineTo(x + w / 2, y + 2); ctx.lineTo(x + w - 6, y + 42); ctx.stroke();
        // Door & Warm Paned Windows + Flower Boxes
        ctx.fillStyle = '#92400e';
        ctx.beginPath(); ctx.roundRect(x + w / 2 - 18, y + h - 48, 36, 44, [14, 14, 0, 0]); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(x + w / 2 + 10, y + h - 24, 3, 0, Math.PI * 2); ctx.fill();
        [x + 22, x + w - 52].forEach((wx) => {
          ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(wx, y + 64, 30, 26, 4); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(wx + 15, y + 64); ctx.lineTo(wx + 15, y + 90); ctx.moveTo(wx, y + 77); ctx.lineTo(wx + 30, y + 77); ctx.stroke();
          ctx.fillStyle = '#16a34a'; ctx.fillRect(wx - 2, y + 89, 34, 6);
        });
        this.drawBuildingSign(ctx, x + w / 2, y + h + 16, '🏡 我的家园 · Home');
      } else if (b.type === 'restaurant') {
        const clean = stateData.restaurant.cleaned;
        ctx.fillStyle = clean ? '#fff7ed' : '#94a3b8'; ctx.strokeStyle = clean ? '#9a3412' : '#475569'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(x + 6, y + 36, w - 12, h - 40, 8); ctx.fill(); ctx.stroke();
        const sw = (w - 8) / 8;
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = clean ? (i % 2 === 0 ? '#ef4444' : '#ffffff') : (i % 2 === 0 ? '#64748b' : '#cbd5e1');
          ctx.beginPath(); ctx.roundRect(x + 4 + i * sw, y + 18, sw, 30, [0, 0, 8, 8]); ctx.fill();
        }
        ctx.fillStyle = clean ? '#b91c1c' : '#475569';
        ctx.beginPath(); ctx.roundRect(x, y + 6, w, 14, 6); ctx.fill();
        ctx.fillStyle = clean ? '#b45309' : '#334155';
        ctx.beginPath(); ctx.roundRect(x + w / 2 - 20, y + h - 46, 40, 42, [10, 10, 0, 0]); ctx.fill();
        ctx.fillStyle = clean ? '#fef08a' : '#64748b'; ctx.strokeStyle = clean ? '#9a3412' : '#334155'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(x + 22, y + 64, 48, 30, 5); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(x + w - 70, y + 64, 48, 30, 5); ctx.fill(); ctx.stroke();
        if (clean) {
          this.drawCachedEmoji(ctx, '🍛', x + 46, y + 79, 18);
          this.drawCachedEmoji(ctx, '🍦', x + w - 46, y + 79, 18);
        }
        const rName = clean ? `🍳 ${stateData.restaurant.name} Lv.${stateData.restaurant.level}` : '🏚️ 废弃餐厅 (需要钥匙)';
        this.drawBuildingSign(ctx, x + w / 2, y + h + 16, rName);
      } else if (b.type === 'shop') {
        ctx.fillStyle = '#f5f3ff'; ctx.strokeStyle = '#5b21b6'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(x + 8, y + 36, w - 16, h - 40, 8); ctx.fill(); ctx.stroke();
        const sw = (w - 8) / 6;
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#7c3aed' : '#fbbf24';
          ctx.beginPath(); ctx.roundRect(x + 4 + i * sw, y + 12, sw, 32, [0, 0, 8, 8]); ctx.fill();
        }
        ctx.fillStyle = '#6d28d9';
        ctx.beginPath(); ctx.roundRect(x + w / 2 - 18, y + h - 44, 36, 40, [10, 10, 0, 0]); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(x + 20, y + 60, 44, 34, 6); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(x + w - 64, y + 60, 44, 34, 6); ctx.fill(); ctx.stroke();
        this.drawCachedEmoji(ctx, '🎁', x + 42, y + 77, 18);
        this.drawCachedEmoji(ctx, '🎩', x + w - 42, y + 77, 18);
        this.drawBuildingSign(ctx, x + w / 2, y + h + 16, '🏪 神秘商店 · Shop');
      } else if (b.type === 'tent') {
        ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h - 6); ctx.lineTo(x, y + h - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fed7aa';
        ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2 + 24, y + h - 6); ctx.lineTo(x + w / 2 - 24, y + h - 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#431407';
        ctx.beginPath(); ctx.moveTo(x + w / 2, y + 32); ctx.lineTo(x + w / 2 + 18, y + h - 6); ctx.lineTo(x + w / 2 - 18, y + h - 6); ctx.closePath(); ctx.fill();
        this.drawBuildingSign(ctx, x + w / 2, y + h + 14, '🏕️ 探险营地');
      } else if (b.type === 'stage') {
        // Richly Illustrated Town Square Festival Stage!
        // Raised stage side front skirt
        ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(x + 2, y + h - 30, w - 4, 28, 6); ctx.fill(); ctx.stroke();
        // Wooden stage deck with warm planking
        ctx.fillStyle = '#d97706';
        ctx.beginPath(); ctx.roundRect(x + 2, y + 40, w - 4, h - 62, 8); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)'; ctx.lineWidth = 1.5;
        for (let py = y + 54; py < y + h - 26; py += 12) {
          ctx.beginPath(); ctx.moveTo(x + 6, py); ctx.lineTo(x + w - 6, py); ctx.stroke();
        }
        // Center golden star carpet on deck
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.ellipse(x + w / 2, y + 80, 32, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f59e0b';
        this.drawCachedEmoji(ctx, '⭐', x + w / 2, y + 80, 22);
        // Front wooden steps
        ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
        ctx.fillRect(x + w / 2 - 26, y + h - 18, 52, 14);
        ctx.strokeRect(x + w / 2 - 26, y + h - 18, 52, 14);
        // Left & Right decorative striped stage pillars
        [x + 10, x + w - 22].forEach((px) => {
          ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(px, y + 6, 12, 46, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(px + 1, y + 16, 10, 8);
          ctx.fillRect(px + 1, y + 32, 10, 8);
        });
        // Velvet scalloped crimson banner top + colorful bunting flags!
        ctx.fillStyle = '#e11d48'; ctx.strokeStyle = '#881337'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(x + 6, y + 2, w - 12, 22, 8); ctx.fill(); ctx.stroke();
        const flagColors = ['#fde047', '#38bdf8', '#4ade80', '#f472b6', '#fb923c', '#c084fc'];
        const fw = (w - 32) / 6;
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = flagColors[i];
          ctx.beginPath();
          ctx.moveTo(x + 16 + i * fw, y + 24);
          ctx.lineTo(x + 16 + (i + 1) * fw, y + 24);
          ctx.lineTo(x + 16 + (i + 0.5) * fw, y + 38);
          ctx.closePath(); ctx.fill();
        }
        // Glowing warm footlights along front edge
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(x + 28 + i * ((w - 56) / 4), y + h - 25, 4, 0, Math.PI * 2); ctx.fill();
        }
        // Recruited performers on stage!
        const performers = stateData.flags.festivalPerformers || [];
        const pIcons = { robot: '🤖', piano: '🎹', chess: '♟️', jump_rope: '⚽' };
        for (let idx = 0; idx < performers.length; idx++) {
          const bounce = stateData.flags.festivalStarted ? Math.abs(Math.sin(this.time * 6 + idx)) * 9 : 0;
          this.drawCachedEmoji(ctx, pIcons[performers[idx]] || '🌟', x + 44 + idx * 48, y + 78 - bounce, 24);
        }
        this.drawBuildingSign(ctx, x + w / 2, y + h + 16, stateData.flags.festivalStarted ? '🎪 艺术节热演中！' : '🎪 科技艺术节舞台');
      } else if (b.type === 'mine') {
        ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(x + w / 2, y + h - 10, w / 2, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(x + w / 2, y + h - 6, w / 2 - 22, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(x + 22, y + h - 10); ctx.lineTo(x + 30, y + h - 38); ctx.lineTo(x + 38, y + h - 10); ctx.fill();
        ctx.fillStyle = '#c084fc';
        ctx.beginPath(); ctx.moveTo(x + w - 38, y + h - 10); ctx.lineTo(x + w - 30, y + h - 42); ctx.lineTo(x + w - 22, y + h - 10); ctx.fill();
        this.drawBuildingSign(ctx, x + w / 2, y + h + 16, '⛰️ 星光矿洞 · Mine');
      }
    }

    drawOwnedLandmark(ctx, type, x, y) {
      if (type === 'treehouse') {
        ctx.fillStyle = '#78350f'; ctx.fillRect(x - 14, y - 20, 28, 52);
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(x, y - 34, 44, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(x - 20, y - 48, 40, 28);
        ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.moveTo(x - 26, y - 48); ctx.lineTo(x, y - 70); ctx.lineTo(x + 26, y - 48); ctx.fill();
        this.drawBuildingSign(ctx, x, y + 46, '🌳 梦幻树屋');
      } else if (type === 'magic_garden') {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
        ctx.beginPath(); ctx.ellipse(x, y, 42, 24, 0, 0, Math.PI * 2); ctx.fill();
        this.drawCachedEmoji(ctx, '🌷', x - 18, y, 22);
        this.drawCachedEmoji(ctx, '🌸', x, y - 4, 22);
        this.drawCachedEmoji(ctx, '🌺', x + 18, y, 22);
        this.drawBuildingSign(ctx, x, y + 32, '🌷 魔法花园');
      } else if (type === 'sky_observatory') {
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x - 20, y - 22, 40, 44);
        ctx.fillStyle = '#4f46e5'; ctx.beginPath(); ctx.arc(x, y - 22, 24, Math.PI, Math.PI * 2); ctx.fill();
        this.drawCachedEmoji(ctx, '🔭', x, y - 36, 22);
        this.drawBuildingSign(ctx, x, y + 36, '🔭 天空观景台');
      }
    }

    drawDeco(ctx, d) {
      if (d.type === 'flower') {
        ctx.fillStyle = '#15803d'; ctx.fillRect(d.x - 1, d.y - 4, 2, 7);
        ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(d.x, d.y - 6, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(d.x, d.y - 6, 2, 0, Math.PI * 2); ctx.fill();
      } else if (d.type === 'mushroom') {
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(d.x - 4, d.y - 8, 8, 10);
        ctx.fillStyle = d.glow ? '#c084fc' : '#ef4444';
        ctx.beginPath(); ctx.arc(d.x, d.y - 10, 11, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(d.x - 5, d.y - 15, 3, 3); ctx.fillRect(d.x + 3, d.y - 14, 3, 3);
      } else {
        const s = d.scale || 1;
        ctx.fillStyle = 'rgba(15,23,42,0.16)';
        ctx.beginPath(); ctx.ellipse(d.x, d.y + 4, 20 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(d.x - 6 * s, d.y - 18 * s, 12 * s, 24 * s);
        if (d.type === 'pine') {
          ctx.fillStyle = '#166534';
          ctx.beginPath(); ctx.moveTo(d.x, d.y - 62 * s); ctx.lineTo(d.x + 24 * s, d.y - 14 * s); ctx.lineTo(d.x - 24 * s, d.y - 14 * s); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath(); ctx.moveTo(d.x, d.y - 72 * s); ctx.lineTo(d.x + 18 * s, d.y - 34 * s); ctx.lineTo(d.x - 18 * s, d.y - 34 * s); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = '#15803d';
          ctx.beginPath(); ctx.arc(d.x - 11 * s, d.y - 30 * s, 17 * s, 0, Math.PI * 2); ctx.arc(d.x + 11 * s, d.y - 30 * s, 17 * s, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath(); ctx.arc(d.x, d.y - 42 * s, 21 * s, 0, Math.PI * 2); ctx.fill();
          // Sunlit highlight on canopy top
          ctx.fillStyle = '#4ade80';
          ctx.beginPath(); ctx.arc(d.x - 5 * s, d.y - 48 * s, 10 * s, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    drawEntity(ctx, e, stateData, isNear) {
      const bob = Math.sin(this.time * 3.2 + e.x * 0.05) * 2.5;

      if (isNear) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, 26 + Math.sin(this.time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
      }

      if (e.kind === 'npc') {
        this.drawIllustratedNpc(ctx, e.role, e.x, e.y, bob, stateData);
        // Hide dark nameplate when bright golden interact prompt is already showing (ZERO overlap!)
        if (!isNear) this.drawBuildingSign(ctx, e.x, e.y - 54, e.nameZh);
        return;
      }

      if (e.kind === 'shrine') {
        const glow = 0.24 + Math.sin(this.time * 2.5) * 0.08;
        ctx.fillStyle = `rgba(254, 240, 138, ${glow})`;
        ctx.beginPath(); ctx.arc(e.x, e.y - 30, 86, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(e.x - 22, e.y - 42, 44, 62, 10); ctx.fill();
        ctx.fillStyle = '#16a34a';
        ctx.beginPath(); ctx.arc(e.x - 36, e.y - 68, 42, 0, Math.PI * 2); ctx.arc(e.x + 36, e.y - 68, 42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(e.x, e.y - 92, 52, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(e.x - 14, e.y - 106, 24, 0, Math.PI * 2); ctx.fill();
        this.drawCachedEmoji(ctx, '⭐', e.x - 28, e.y - 78 + bob * 0.4, 18);
        this.drawCachedEmoji(ctx, '✨', e.x + 26, e.y - 90 - bob * 0.4, 18);
        this.drawCachedEmoji(ctx, '🌟', e.x, e.y - 116 + bob * 0.4, 18);
        this.drawBuildingSign(ctx, e.x, e.y + 34, '🌳 精灵大树 · Spirit Tree');
        return;
      }

      if (e.kind === 'egg' || e.kind === 'waterfall_egg') {
        const col = e.color || '#c084fc';
        ctx.fillStyle = 'rgba(254,240,138,0.38)';
        ctx.beginPath(); ctx.arc(e.x, e.y - 6, 22 + Math.sin(this.time * 5) * 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(e.x, e.y - 8 + bob * 0.6, 13, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(e.x - 4, e.y - 13 + bob * 0.6, 3.2, 0, Math.PI * 2); ctx.fill();
        return;
      }

      if (e.kind === 'chest') {
        const opened = stateData.flags.openedChests[e.id];
        ctx.fillStyle = opened ? '#78716c' : '#b45309'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(e.x - 19, e.y - 14, 38, 26, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = opened ? '#a8a29e' : '#facc15';
        ctx.fillRect(e.x - 19, e.y - 3, 38, 4.5);
        ctx.fillRect(e.x - 4.5, e.y - 6, 9, 10);
        if (e.guarded && !opened) {
          ctx.strokeStyle = '#14532d'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(e.x - 22, e.y - 16); ctx.lineTo(e.x + 22, e.y + 12); ctx.moveTo(e.x + 22, e.y - 16); ctx.lineTo(e.x - 22, e.y + 12); ctx.stroke();
        }
        return;
      }

      if (e.kind === 'farm') {
        const plot = stateData.farmPlots[e.plotIdx];
        ctx.fillStyle = plot.state === 'wild' ? '#713f12' : (plot.water ? '#451a03' : '#78350f');
        ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(e.x - 22, e.y - 18, 44, 36, 6); ctx.fill(); ctx.stroke();
        if (plot.state === 'wild') this.drawBuildingSign(ctx, e.x, e.y + 2, '荒地');
        else if (plot.state === 'tilled') this.drawBuildingSign(ctx, e.x, e.y + 2, '可播种');
        else if (plot.state === 'planted') {
          const icons = ['🌰', '🌱', '🌿', plot.rare ? '🌟' : '🌻'];
          this.drawCachedEmoji(ctx, icons[plot.stage] || '🌱', e.x, e.y, 22);
          if (plot.weed) this.drawCachedEmoji(ctx, '🌾', e.x + 15, e.y - 12, 13);
          if (plot.water) this.drawCachedEmoji(ctx, '💧', e.x - 15, e.y - 12, 12);
        }
        return;
      }

      if (e.kind === 'signpost') {
        ctx.fillStyle = '#78350f'; ctx.fillRect(e.x - 3, e.y - 12, 6, 26);
        ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(e.x - 24, e.y - 34, 48, 24, 5); ctx.fill(); ctx.stroke();
        if (!isNear) this.drawBuildingSign(ctx, e.x, e.y - 22, 'SIGN');
        return;
      }

      if (e.kind === 'stone_gate') {
        if (!stateData.flags.waterfallGateOpened) {
          ctx.fillStyle = '#475569'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.roundRect(e.x - 34, e.y - 36, 68, 48, 8); ctx.fill(); ctx.stroke();
          this.drawBuildingSign(ctx, e.x, e.y - 12, 'W A T _ R');
        } else {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.beginPath(); ctx.arc(e.x, e.y - 10, 26, 0, Math.PI * 2); ctx.fill();
          this.drawCachedEmoji(ctx, '✨', e.x, e.y - 10, 20);
        }
        return;
      }

      if (e.kind === 'monster') {
        const defeated = stateData.flags.defeatedMonsters[e.id];
        ctx.fillStyle = 'rgba(139, 92, 246, 0.28)';
        ctx.beginPath(); ctx.arc(e.x, e.y, e.isBoss ? 36 : 24, 0, Math.PI * 2); ctx.fill();
        this.drawCachedEmoji(ctx, e.isBoss ? '👾' : (e.monsterId === 'shadow_bat' ? '🦇' : '👻'), e.x, e.y + bob, e.isBoss ? 38 : 28);
        if (!defeated && !isNear) this.drawBuildingSign(ctx, e.x, e.y - 30, e.nameZh);
        return;
      }

      // Crisp 2x cached icon entities (stations, resources, boat, secrets)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 12, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      this.drawCachedEmoji(ctx, e.emoji || '✨', e.x, e.y - 2 + (e.kind === 'secret_spirit' ? bob : 0), e.kind === 'prop' ? 36 : 28);

      if (!isNear && (e.kind === 'kitchen' || e.kind === 'botany' || e.kind === 'calendar' || e.kind === 'secret_spirit' || e.kind === 'dragon_altar' || e.kind === 'health_board' || e.kind === 'weather_station')) {
        this.drawBuildingSign(ctx, e.x, e.y - 28, e.nameZh);
      }
    }

    drawPlayer(ctx, stateData, isWalking) {
      const x = stateData.x, y = stateData.y;
      const walkBob = isWalking ? Math.abs(Math.sin(this.time * 12)) * 5 : Math.sin(this.time * 2.5) * 1.2;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath(); ctx.ellipse(x, y + 14, 15, 6.5, 0, 0, Math.PI * 2); ctx.fill();

      const footSwing = isWalking ? Math.sin(this.time * 12) * 5 : 0;
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.ellipse(x - 6, y + 11 + footSwing * 0.4, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 6, y + 11 - footSwing * 0.4, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x - 11, y - 6 - walkBob, 22, 18, 7); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(x - 10, y - 6 - walkBob, 20, 5);

      ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y - 16 - walkBob, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(x, y - 20 - walkBob, 13, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - 14, y - 22 - walkBob, 28, 4);

      if (stateData.dir !== 'up') {
        const dx = stateData.dir === 'left' ? -3 : stateData.dir === 'right' ? 3 : 0;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(x - 4 + dx, y - 15 - walkBob, 2.2, 0, Math.PI * 2); ctx.arc(x + 4 + dx, y - 15 - walkBob, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x - 4.7 + dx, y - 15.8 - walkBob, 0.8, 0, Math.PI * 2); ctx.arc(x + 3.3 + dx, y - 15.8 - walkBob, 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.beginPath(); ctx.arc(x - 7 + dx, y - 12 - walkBob, 2.4, 0, Math.PI * 2); ctx.arc(x + 7 + dx, y - 12 - walkBob, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawSpiritSprite(ctx, x, y, spiritInst) {
      const def = SI.SPIRITS_DB[spiritInst.id];
      if (!def) return;
      const stage = SI.State.getSpiritStageIndex(spiritInst);
      const hop = Math.abs(Math.sin(this.time * 5)) * 4;
      const scale = 1 + stage * 0.14;

      ctx.save();
      ctx.translate(x, y - hop);
      ctx.scale(scale, scale);

      if (stage >= 1) {
        ctx.fillStyle = def.colors.aura;
        ctx.globalAlpha = 0.25 + Math.sin(this.time * 4) * 0.08;
        ctx.beginPath(); ctx.arc(0, -6, 22 + stage * 4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath(); ctx.ellipse(0, 10 + hop * 0.5, 12, 5, 0, 0, Math.PI * 2); ctx.fill();

      if (stage >= 2 || def.shape === 'dragon' || def.shape === 'butterfly') {
        const flap = Math.sin(this.time * 8) * 4;
        ctx.fillStyle = def.colors.aura;
        ctx.beginPath();
        ctx.ellipse(-16, -8 + flap, 9, 5, -0.4, 0, Math.PI * 2);
        ctx.ellipse(16, -8 + flap, 9, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = def.colors.body; ctx.strokeStyle = def.colors.accent; ctx.lineWidth = 2;
      if (def.shape === 'cat' || def.shape === 'fox' || def.shape === 'wolf') {
        ctx.beginPath(); ctx.moveTo(-11, -12); ctx.lineTo(-14, -24); ctx.lineTo(-3, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(11, -12); ctx.lineTo(14, -24); ctx.lineTo(3, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (def.shape === 'rabbit') {
        ctx.beginPath(); ctx.ellipse(-6, -24, 4, 11, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(6, -24, 4, 11, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (def.shape === 'bear' || def.shape === 'panda' || def.shape === 'squirrel') {
        ctx.fillStyle = def.shape === 'panda' ? '#1e293b' : def.colors.body;
        ctx.beginPath(); ctx.arc(-10, -17, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(10, -17, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      ctx.fillStyle = def.colors.body;
      ctx.beginPath(); ctx.arc(0, -6, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = def.colors.eye;
      ctx.beginPath(); ctx.arc(-4.5, -7, 2.2, 0, Math.PI * 2); ctx.arc(4.5, -7, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-5.2, -7.8, 0.85, 0, Math.PI * 2); ctx.arc(3.8, -7.8, 0.85, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = def.colors.eye; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -3.5, 3, 0.15, Math.PI - 0.15); ctx.stroke();

      if (spiritInst.accessory) {
        const hatIcons = { hat_star: '🎩', hat_crown: '👑', hat_chef: '👨‍🍳' };
        this.drawCachedEmoji(ctx, hatIcons[spiritInst.accessory] || '⭐', 0, -23, 15);
      }
      ctx.restore();
    }

    drawAtmosphere(ctx, w, h, stateData, camX, camY) {
      const hr = stateData.hour;
      if (hr >= 17 && hr < 19) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
        ctx.fillRect(0, 0, w, h);
      }
      if (hr >= 19 || hr < 6) {
        ctx.fillStyle = 'rgba(15, 23, 54, 0.42)';
        ctx.fillRect(0, 0, w, h);
        const px = stateData.x - camX, py = stateData.y - camY;
        const rad = ctx.createRadialGradient(px, py, 20, px, py, 180);
        rad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
        rad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(px - 180, py - 180, 360, 360);
        ctx.fillStyle = '#fef08a';
        for (let i = 0; i < 12; i++) {
          const fx = (i * 197 + this.time * 22) % w;
          const fy = (i * 131 + Math.sin(this.time * 2 + i) * 30) % h;
          ctx.globalAlpha = 0.4 + Math.sin(this.time * 4 + i) * 0.35;
          ctx.fillRect(fx, fy, 4, 4);
        }
        ctx.globalAlpha = 1;
      }
      if (stateData.weather === 'rainy') {
        ctx.fillStyle = 'rgba(30, 58, 138, 0.12)'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < this.rainDrops.length; i++) {
          const r = this.rainDrops[i];
          ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 4, r.y + r.len);
        }
        ctx.stroke();
      }
    }
  }

  /** Crisp 2x Retina Opening Cutscene Animator */
  class CutscenePlayer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.t = 0;
      this.stage = 0;
      this.raf = null;
      this.onComplete = null;
      this.stages = [
        { en: 'A little boat sails across the starry blue sea...', zh: '一艘小船在蔚蓝的大海上航行……', dur: 4.2, speak: false },
        { en: 'Suddenly, dark clouds gather! A giant wave and lightning strike Star Island!', zh: '天空突然乌云密布！巨浪与闪电劈向远处的小岛，小船卷入了漩涡……', dur: 4.6, speak: false, sfx: 'thunder' },
        { en: 'Hello! Are you OK?', zh: '你好！你还好吗？（点击下方喇叭可以再听一遍）', dur: 6.0, speak: true },
        { en: 'Welcome to Star Island!', zh: '欢迎来到星星岛！让我们一起开始冒险吧！', dur: 6.0, speak: true }
      ];
    }

    start(onComplete) {
      this.onComplete = onComplete;
      this.t = 0; this.stage = 0;
      this.resize();
      this.showStage(0);
      let last = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.t += dt;
        this.draw();
        if (this.stage < 2 && this.t >= this.stages[this.stage].dur) this.nextStage();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.w = w; this.h = h;
    }

    showStage(idx) {
      this.stage = idx; this.t = 0;
      const st = this.stages[idx];
      if (!st) { this.stop(); if (this.onComplete) this.onComplete(); return; }
      document.getElementById('cutscene-en').textContent = st.en;
      document.getElementById('cutscene-zh').textContent = st.zh;
      const replayBtn = document.getElementById('btn-cutscene-replay');
      if (st.speak) { replayBtn.classList.remove('hidden'); SI.Audio.speak(st.en); }
      else replayBtn.classList.add('hidden');
      if (st.sfx) SI.Audio.playSfx(st.sfx);
    }

    replayCurrent() { const st = this.stages[this.stage]; if (st && st.speak) SI.Audio.speak(st.en); }
    nextStage() { this.showStage(this.stage + 1); }
    stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; SI.Audio.stopSpeech(); }

    draw() {
      const ctx = this.ctx, w = this.w, h = this.h, t = this.t;
      if (this.stage === 0) {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
        sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#7dd3fc');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(w * 0.78, h * 0.22, 42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(w * 0.76, h * 0.56, 130, 38, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0369a1'; ctx.fillRect(0, h * 0.56, w, h * 0.44);
        const bx = w * 0.24 + t * 55, by = h * 0.58 + Math.sin(t * 4) * 6;
        ctx.fillStyle = '#92400e';
        ctx.beginPath(); ctx.moveTo(bx - 36, by); ctx.lineTo(bx + 36, by); ctx.lineTo(bx + 24, by + 18); ctx.lineTo(bx - 24, by + 18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.lineTo(bx + 26, by - 4); ctx.lineTo(bx, by - 4); ctx.closePath(); ctx.fill();
      } else if (this.stage === 1) {
        const flash = (t > 1.2 && t < 1.45) || (t > 2.6 && t < 2.8);
        ctx.fillStyle = flash ? '#e0f2fe' : '#1e293b'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(0, h * 0.52, w, h * 0.48);
        if (flash) {
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(w * 0.65, 0); ctx.lineTo(w * 0.6, h * 0.25); ctx.lineTo(w * 0.67, h * 0.28); ctx.lineTo(w * 0.58, h * 0.55); ctx.stroke();
        }
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
        for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.68, i * 32, i * 11, t * 2, 0, Math.PI * 1.6); ctx.stroke(); }
        if (t > 3.5) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, (t - 3.5) / 1.0)})`; ctx.fillRect(0, 0, w, h); }
      } else {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.55);
        sky.addColorStop(0, '#38bdf8'); sky.addColorStop(1, '#bae6fd');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, h * 0.48, w, h * 0.16);
        ctx.fillStyle = '#fde68a'; ctx.fillRect(0, h * 0.6, w, h * 0.4);
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.44, 58, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#78350f'; ctx.fillRect(w * 0.72 - 10, h * 0.46, 20, 46);
        const cx = w * 0.5, cy = h * 0.64 + Math.sin(t * 5) * 4;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(2.8, 2.8);
        ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(-14, -22); ctx.lineTo(-3, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(11, -10); ctx.lineTo(14, -22); ctx.lineTo(3, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -4, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(-4.5, -5, 2.2, 0, Math.PI * 2); ctx.arc(4.5, -5, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, -1, 3, 0.2, Math.PI - 0.2); ctx.stroke();
        ctx.restore();
      }
    }
  }

  SI.WorldRenderer = WorldRenderer;
  SI.CutscenePlayer = CutscenePlayer;
})(window.StarIsland);
