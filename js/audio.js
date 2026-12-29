/**
 * Crystal-Clear English Speech & Clean Warm SFX Manager
 * Fixes macOS SpeechSynthesis bugs:
 *  1. Strictly blacklists ALL macOS novelty/robot/noisy voices (Albert, Bad News, Bahh, Bells, Boing, Bubbles, Zarvox, etc.)
 *  2. Prefers natural studio-clear voices (Google US English, Samantha, Alex, Allison, Ava, Karen, Daniel, Moira, Tessa)
 *  3. Sanitizes text (removes emojis, arrows, pipes) so TTS never speaks garbled symbols
 *  4. Adds clean 60ms debounce after cancel() to eliminate macOS first-syllable clipping & static buzz
 *  5. Uses soft sine/triangle chimes only (zero harsh sawtooth/square static), and defaults BGM OFF so speech is 100% pure!
 */
window.StarIsland = window.StarIsland || {};

(function (SI) {
  // Known macOS novelty / robotic / distorted voices that have lang='en-US' and sound like noise!
  const NOVELTY_VOICE_BLOCKLIST = [
    'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos',
    'eddy', 'flo', 'fred', 'good news', 'grandma', 'grandpa', 'jester',
    'junior', 'kathy', 'organ', 'ralph', 'reed', 'rocko', 'sandy',
    'shelley', 'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox',
    'espeak', 'eloquence'
  ];

  const PREFERRED_VOICES = [
    'google us english',
    'samantha (enhanced)',
    'samantha',
    'ava (premium)',
    'ava',
    'allison',
    'alex',
    'nicky',
    'aaron',
    'google uk english female',
    'google uk english male',
    'karen',
    'daniel',
    'moira',
    'tessa',
    'serena',
    'kate',
    'victoria'
  ];

  class AudioManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmEnabled = false; // Default OFF so English pronunciation has ZERO background interference
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.isSpeaking = false;
      this.enVoice = null;
      this.cleanVoices = [];
      this._speakTimer = null;
      this._activeUtter = null; // Prevent Chrome GC bug that cuts off long sentences
      this._initVoices();
    }

    _isCleanEnglishVoice(v) {
      if (!v || !v.lang || !v.lang.toLowerCase().startsWith('en')) return false;
      const name = (v.name || '').toLowerCase();
      for (const bad of NOVELTY_VOICE_BLOCKLIST) {
        if (name.includes(bad)) return false;
      }
      return true;
    }

    refreshVoices() {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
      const all = window.speechSynthesis.getVoices() || [];
      const clean = all.filter((v) => this._isCleanEnglishVoice(v));
      // Sort preferred voices to the top
      clean.sort((a, b) => {
        const an = (a.name || '').toLowerCase();
        const bn = (b.name || '').toLowerCase();
        const ai = PREFERRED_VOICES.findIndex((p) => an.includes(p));
        const bi = PREFERRED_VOICES.findIndex((p) => bn.includes(p));
        const ra = ai === -1 ? 999 : ai;
        const rb = bi === -1 ? 999 : bi;
        return ra - rb;
      });
      this.cleanVoices = clean;

      // Respect user/parent saved voice choice if available
      const savedName = SI.Learning?.settings?.voiceName;
      if (savedName) {
        const found = clean.find((v) => v.name === savedName);
        if (found) {
          this.enVoice = found;
          return clean;
        }
      }
      this.enVoice = clean[0] || null;
      return clean;
    }

    _initVoices() {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      this.refreshVoices();
      window.speechSynthesis.onvoiceschanged = () => this.refreshVoices();
    }

    setVoiceByName(name) {
      if (SI.Learning && SI.Learning.settings) SI.Learning.settings.voiceName = name;
      this.refreshVoices();
    }

    getCurrentVoiceName() {
      if (!this.enVoice) this.refreshVoices();
      return this.enVoice ? `${this.enVoice.name} (${this.enVoice.lang})` : '系统默认英语';
    }

    /** Clean text before TTS so arrows, emojis, pipes, and weird symbols NEVER get spoken */
    sanitizeForSpeech(text) {
      if (!text) return '';
      return String(text)
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
        .replace(/[←→↑↓↔|•·★☆]/g, ', ')
        .replace(/\s*,\s*,+/g, ', ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      // iPadOS Safari requires first speechSynthesis call inside a direct user tap to unlock TTS!
      if (!this._ttsUnlocked && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        this._ttsUnlocked = true;
        try {
          const u = new SpeechSynthesisUtterance(' ');
          u.volume = 0;
          u.rate = 2;
          window.speechSynthesis.speak(u);
        } catch (e) {}
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) {
        this.stopBgm();
        this.stopSpeech();
      } else {
        this.unlock();
      }
      return this.muted;
    }

    toggleBgm() {
      this.bgmEnabled = !this.bgmEnabled;
      if (this.bgmEnabled && !this.muted) {
        this.unlock();
        this.startBgm();
      } else {
        this.stopBgm();
      }
      return this.bgmEnabled;
    }

    /** Soft, warm bell-like SFX (zero harsh sawtooth/square static!) */
    playSfx(type) {
      if (this.muted || this.isSpeaking) return;
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const tone = (freq, dur, wave = 'sine', vol = 0.08, delay = 0, slideTo = null) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + delay);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + delay + dur);
        gain.gain.setValueAtTime(0.0005, now + delay);
        gain.gain.linearRampToValueAtTime(vol, now + delay + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + delay + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.02);
      };

      switch (type) {
        case 'click':
          tone(640, 0.055, 'sine', 0.06, 0, 820);
          break;
        case 'step':
          tone(210 + Math.random() * 25, 0.035, 'sine', 0.018);
          break;
        case 'coin':
          tone(987.77, 0.08, 'sine', 0.08, 0);
          tone(1318.5, 0.16, 'sine', 0.08, 0.07);
          break;
        case 'sparkle':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.13, 'triangle', 0.06, i * 0.05));
          break;
        case 'fanfare':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, i * 0.075));
          break;
        case 'hatch':
          [440, 523.25, 659.25, 880, 1046.5].forEach((f, i) => tone(f, 0.22, 'sine', 0.085, i * 0.07));
          break;
        case 'chop':
          tone(320, 0.055, 'triangle', 0.06, 0, 140);
          break;
        case 'sizzle':
          tone(520, 0.09, 'sine', 0.045, 0, 660);
          break;
        case 'splash':
          tone(360, 0.14, 'sine', 0.065, 0, 180);
          break;
        case 'wrong':
          tone(310, 0.12, 'sine', 0.065, 0, 230);
          tone(230, 0.14, 'sine', 0.06, 0.11, 190);
          break;
        case 'hit':
          tone(190, 0.1, 'triangle', 0.08, 0, 95);
          break;
        case 'heal':
          [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, 0.14, 'sine', 0.065, i * 0.055));
          break;
        case 'thunder':
          tone(110, 0.4, 'triangle', 0.08, 0, 52);
          break;
        case 'chest':
          [440, 523.25, 659.25, 880, 1046.5].forEach((f, i) => tone(f, 0.18, 'sine', 0.075, i * 0.065));
          break;
        default:
          tone(520, 0.07, 'sine', 0.055);
      }
    }

    startBgm() {
      if (this.bgmTimer || this.muted || !this.bgmEnabled) return;
      const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 440, 523.25, 659.25, 523.25, 392, 440, 523.25, 0];
      this.bgmTimer = setInterval(() => {
        if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running' || this.isSpeaking) return;
        const note = melody[this.bgmStep % melody.length];
        this.bgmStep += 1;
        if (!note) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.0005, now);
        gain.gain.linearRampToValueAtTime(0.016, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.6);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.64);
      }, 650);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    /**
     * Speak English cleanly with macOS anti-clip debounce & clean-voice enforcement.
     */
    speak(rawText, { rate = null, pitch = 1.0, onEnd = null } = {}) {
      const text = this.sanitizeForSpeech(rawText);
      if (!text || this.muted || !('speechSynthesis' in window)) {
        if (onEnd) onEnd();
        return;
      }

      if (this._speakTimer) {
        clearTimeout(this._speakTimer);
        this._speakTimer = null;
      }

      try {
        if (!this.enVoice) this.refreshVoices();
        const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
        if (wasBusy) window.speechSynthesis.cancel();

        const delayMs = wasBusy ? 75 : 10;
        this._speakTimer = setTimeout(() => {
          this._speakTimer = null;
          if (this.muted) { if (onEnd) onEnd(); return; }
          try {
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = this.enVoice?.lang || 'en-US';
            const baseRate = SI.Learning?.settings?.speechRate || 0.86;
            utter.rate = rate !== null ? rate : baseRate;
            utter.pitch = pitch;
            utter.volume = 1.0;
            if (this.enVoice) utter.voice = this.enVoice;

            this._activeUtter = utter;
            this.isSpeaking = true;

            utter.onend = () => {
              if (this._activeUtter === utter) this._activeUtter = null;
              this.isSpeaking = false;
              if (onEnd) onEnd();
            };
            utter.onerror = () => {
              if (this._activeUtter === utter) this._activeUtter = null;
              this.isSpeaking = false;
              if (onEnd) onEnd();
            };
            window.speechSynthesis.speak(utter);
          } catch (err) {
            this.isSpeaking = false;
            if (onEnd) onEnd();
          }
        }, delayMs);
      } catch (e) {
        this.isSpeaking = false;
        if (onEnd) onEnd();
      }
    }

    stopSpeech() {
      if (this._speakTimer) {
        clearTimeout(this._speakTimer);
        this._speakTimer = null;
      }
      this._activeUtter = null;
      this.isSpeaking = false;
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
    }
  }

  SI.Audio = new AudioManager();
})(window.StarIsland);
