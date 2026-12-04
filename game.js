/**
 * WATER SURVIVAL — Phase 5 (Final Polish: Animations, Atmosphere, Music/SFX, Lighting, Pooling)
 * Architecture:
 *   - CONFIG, GAME_STATE, AI_STATE, LEVEL_DEFINITIONS, COSMETICS_CATALOG, STAGE_THEMES
 *   - SaveSystem: LocalStorage persistence for levels, best times, coins, cosmetics & audio/control settings
 *   - SoundEngine: Synthesized Web Audio API background music sequencer + SFX with independent Music/SFX gain
 *   - InputManager: Unified keyboard + multi-touch pointer controls
 *   - ParticleSystem: Pooled splashes, ripples, wood splinters, bubbles, rain, coin glints & cosmetic trails
 *   - Platforms: ShoreBank, CheckpointDock, FloatingLog (stationary/moving/sinking), BreakingPlatform
 *   - CurrentZone & Coin: River current zones and collectible coins
 *   - MonsterAI & Monster: Finite-state underwater AI (PATROL, ALERT, CHASE, ATTACK, RETURN)
 *   - Player: Swept collisions, moving-log carry, ledge climbing, 8 animation states, swimming, stamina & cosmetics
 *   - RiverWorld: Handcrafted Levels 1–5 + procedural Endless Survival (Level 6+), caustic lighting & floating debris
 *   - WaterSurvivalGame: State machine, menus, shop, results screen, checkpoint respawn & 60fps loop
 */

const CONFIG = {
  VIEW_WIDTH: 1280,
  VIEW_HEIGHT: 720,
  WATER_Y: 585,
  RIVER_FLOOR_Y: 706,
  PIXELS_PER_METER: 22,

  // Player land & air physics (Phase 1)
  PLAYER_WIDTH: 30,
  PLAYER_HEIGHT: 52,
  EDGE_FORGIVENESS: 5,
  MOVE_SPEED: 315,
  GROUND_ACCEL: 2700,
  GROUND_DECEL: 2500,
  AIR_ACCEL: 2050,
  AIR_DECEL: 950,
  GRAVITY: 1600,
  MAX_FALL_SPEED: 920,
  JUMP_VELOCITY: -655,
  JUMP_CUT_MULTIPLIER: 0.55,
  COYOTE_TIME: 0.1,
  JUMP_BUFFER_TIME: 0.12,

  // Player water swimming & escape physics (Phase 2)
  SWIM_SPEED: 215,
  SWIM_ACCEL: 1450,
  SWIM_DRAG: 980,
  WATER_SURFACE_SWIM_Y: 626,
  WATER_VERTICAL_DAMPING: 6.8,
  WATER_JUMP_VELOCITY: -635,
  EXHAUSTED_WATER_JUMP_VELOCITY: -595,
  WATER_LEAP_COOLDOWN: 0.16,

  // Stamina system (Phase 3)
  STAMINA_MAX: 100,
  STAMINA_REGEN_RATE: 32,
  STAMINA_SWIM_DRAIN: 14,
  STAMINA_TREAD_DRAIN: 5.5,
  STAMINA_CURRENT_EXTRA_DRAIN: 5,
  STAMINA_JUMP_COST: 7,
  STAMINA_WATER_LEAP_COST: 11,
  STAMINA_LOW_THRESHOLD: 28,
  STAMINA_RECOVER_THRESHOLD: 20,
  LOW_STAMINA_SWIM_MULT: 0.78,
  EXHAUSTED_SWIM_MULT: 0.58,
  EXHAUSTED_LAND_MULT: 0.75,

  // Sinking & Breaking platform hazards (Phase 3)
  SINK_SPEED: 38,
  SINK_RECOVER_DELAY: 0.65,
  SINK_RECOVER_SPEED: 24,
  SINK_RESPAWN_DELAY: 4.4,
  BREAK_DELAY: 1.05,
  BREAK_RESPAWN_DELAY: 4.8,

  // Collision & loop safety
  MAX_DT: 0.05,
  MAX_SUBSTEP_MOVE: 6,
  LAND_SNAP_TOLERANCE: 10,

  // Timers
  STAGE_CLEAR_DELAY: 1.35,
  CAUGHT_DELAY: 0.85,
  MONSTER_RETURN_DELAY: 0.75,
  CHECKPOINT_BANNER_DURATION: 2.2,

  // Configurable Monster Speeds & AI Parameters by Role
  MONSTERS: {
    hunter: {
      name: 'The Hunter',
      width: 68,
      height: 28,
      patrolSpeed: 118,
      chaseSpeed: 242,
      attackSpeed: 375,
      alertDuration: 0.28,
      attackRange: 84,
      attackDuration: 0.34,
      attackCooldown: 0.65,
      catchRadius: 28,
    },
    stalker: {
      name: 'The Stalker',
      width: 78,
      height: 34,
      patrolSpeed: 86,
      chaseSpeed: 194,
      attackSpeed: 312,
      alertDuration: 0.36,
      attackRange: 80,
      attackDuration: 0.36,
      attackCooldown: 0.72,
      catchRadius: 30,
    },
  },
};

const GAME_STATE = {
  START: 'START',
  LEVEL_SELECT: 'LEVEL_SELECT',
  SHOP: 'SHOP',
  SETTINGS: 'SETTINGS',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  CAUGHT: 'CAUGHT',
  STAGE_CLEAR: 'STAGE_CLEAR',
  LEVEL_RESULTS: 'LEVEL_RESULTS',
  GAME_OVER: 'GAME_OVER',
};

const AI_STATE = {
  PATROL: 'PATROL',
  ALERT: 'ALERT',
  CHASE: 'CHASE',
  ATTACK: 'ATTACK',
  RETURN: 'RETURN',
};

const LEVEL_DEFINITIONS = [
  {
    level: 1,
    title: 'The Beginning',
    shortDesc: 'Stationary logs, wide tutorial gaps, and slow monsters.',
    monsterSpeedMult: 0.78,
    aggression: 0.78,
    parTime: 48,
    surgeTime: 90,
    clearBonus: 4,
  },
  {
    level: 2,
    title: 'Moving Waters',
    shortDesc: 'Drifting logs, higher jump steps, mild currents, and faster predators.',
    monsterSpeedMult: 0.96,
    aggression: 0.96,
    parTime: 52,
    surgeTime: 84,
    clearBonus: 5,
  },
  {
    level: 3,
    title: 'Sinking Danger',
    shortDesc: 'Waterlogged sinking logs, breaking planks, and demanding jump arcs.',
    monsterSpeedMult: 1.06,
    aggression: 1.1,
    parTime: 56,
    surgeTime: 80,
    clearBonus: 6,
  },
  {
    level: 4,
    title: 'The Hunt',
    shortDesc: 'Coordinated monster AI, scarce safe zones, and narrow escape routes.',
    monsterSpeedMult: 1.15,
    aggression: 1.35,
    parTime: 58,
    surgeTime: 76,
    clearBonus: 8,
  },
  {
    level: 5,
    title: 'The Dangerous River',
    shortDesc: 'Strong currents with moving, sinking, and breaking hazards under pressure.',
    monsterSpeedMult: 1.24,
    aggression: 1.48,
    parTime: 64,
    surgeTime: 78,
    clearBonus: 10,
  },
  {
    level: 6,
    title: 'Endless Survival',
    shortDesc: 'Procedural river crossings, randomized hazards, and rising difficulty.',
    monsterSpeedMult: 1.28,
    aggression: 1.52,
    parTime: 65,
    surgeTime: 76,
    clearBonus: 10,
    isEndless: true,
  },
];

function getLevelConfig(stageNum) {
  if (stageNum <= 5) {
    return LEVEL_DEFINITIONS[stageNum - 1];
  }
  const endlessOffset = stageNum - 6;
  return {
    level: stageNum,
    title: `Endless Survival · ${endlessOffset + 1}`,
    shortDesc: 'Procedural river crossings, randomized hazards, and rising difficulty.',
    monsterSpeedMult: Math.min(1.48, 1.28 + endlessOffset * 0.045),
    aggression: Math.min(1.75, 1.52 + endlessOffset * 0.05),
    parTime: 64 + Math.min(18, endlessOffset * 2),
    surgeTime: Math.max(66, 76 - endlessOffset * 1.5),
    clearBonus: 10 + Math.min(10, endlessOffset * 2),
    isEndless: true,
  };
}

const COSMETICS_CATALOG = {
  skin: [
    {
      id: 'skin_explorer',
      name: 'River Explorer',
      desc: 'Classic weathered traveler look.',
      cost: 0,
      skinColor: '#f0c4a0',
      hairColor: '#3b281c',
      eyeColor: '#18242b',
    },
    {
      id: 'skin_coral',
      name: 'Coral Diver',
      desc: 'Sun-tanned swimmer with aqua dive lens.',
      cost: 8,
      skinColor: '#e0a57c',
      hairColor: '#e3be6d',
      eyeColor: '#48efe2',
    },
    {
      id: 'skin_frost',
      name: 'Glacier Scout',
      desc: 'Frostborn complexion with silver hair.',
      cost: 14,
      skinColor: '#e4eff5',
      hairColor: '#90aec0',
      eyeColor: '#2ea8e6',
    },
    {
      id: 'skin_shadow',
      name: 'Night Stalker',
      desc: 'Stealth cowl with glowing amber gaze.',
      cost: 22,
      skinColor: '#2a333d',
      hairColor: '#151b22',
      eyeColor: '#ffb347',
    },
  ],
  outfit: [
    {
      id: 'outfit_teal',
      name: 'Teal Tunic',
      desc: 'Standard expedition tunic and amber band.',
      cost: 0,
      tunic: '#237873',
      tunicHighlight: '#349c95',
      sleeve: '#2a8b85',
      headband: '#e08a2e',
      pack: '#9c6632',
      packTrim: '#b97e43',
      pants: '#334d5e',
    },
    {
      id: 'outfit_rescue',
      name: 'Crimson Rescue',
      desc: 'High-visibility rapids coat and gold band.',
      cost: 10,
      tunic: '#c94136',
      tunicHighlight: '#eb6456',
      sleeve: '#d94f43',
      headband: '#f7cf54',
      pack: '#293540',
      packTrim: '#425566',
      pants: '#222d36',
    },
    {
      id: 'outfit_ranger',
      name: 'Timber Ranger',
      desc: 'Moss-green river cloak with leather trim.',
      cost: 16,
      tunic: '#496e35',
      tunicHighlight: '#67944d',
      sleeve: '#557d3e',
      headband: '#d4a359',
      pack: '#5e4024',
      packTrim: '#805934',
      pants: '#3c3127',
    },
    {
      id: 'outfit_voyager',
      name: 'Golden Voyager',
      desc: 'Ceremonial gold coat and ivory sash.',
      cost: 26,
      tunic: '#c98e1e',
      tunicHighlight: '#f2bf49',
      sleeve: '#d99c26',
      headband: '#fff0b8',
      pack: '#784e16',
      packTrim: '#a87124',
      pants: '#2b394a',
    },
  ],
  effect: [
    {
      id: 'effect_splash',
      name: 'Classic Splash',
      desc: 'Clean river spray on jumps and landings.',
      cost: 0,
      swatch: '#57c9d9',
      trailColorA: '#d9f8fc',
      trailColorB: '#65d0db',
    },
    {
      id: 'effect_sparkle',
      name: 'Golden Sparkles',
      desc: 'Radiant gold motes trail every leap.',
      cost: 12,
      swatch: '#f7cf54',
      trailColorA: '#ffe985',
      trailColorB: '#f5b82e',
    },
    {
      id: 'effect_foam',
      name: 'Tidal Foam Trail',
      desc: 'Crisp seafoam mist follows your movement.',
      cost: 18,
      swatch: '#7ef5da',
      trailColorA: '#b8fff0',
      trailColorB: '#3dd4b8',
    },
    {
      id: 'effect_ember',
      name: 'Ember Wake',
      desc: 'Blazing amber sparks on jumps and swims.',
      cost: 28,
      swatch: '#ff7d47',
      trailColorA: '#ffd275',
      trailColorB: '#ff6636',
    },
  ],
};

function findCosmetic(category, id) {
  const list = COSMETICS_CATALOG[category] || [];
  return list.find((item) => item.id === id) || list[0];
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

// ---------------------------------------------------------------------------
// Save System (Browser LocalStorage Persistence)
// ---------------------------------------------------------------------------
class SaveSystem {
  constructor() {
    this.storageKey = 'water_survival_save_v1';
    this.legacyBestKey = 'water_survival_best_m';
    this.data = this.load();
  }

  getDefaultData() {
    const legacyBest = Number(localStorage.getItem(this.legacyBestKey) || 0);
    return {
      unlockedLevel: 1,
      highestCompletedLevel: 0,
      totalCoins: 0,
      bestTimes: {},
      bestDistanceMeters: Number.isFinite(legacyBest) ? legacyBest : 0,
      bestEndlessLevel: 0,
      purchasedCosmetics: ['skin_explorer', 'outfit_teal', 'effect_splash'],
      equippedCosmetics: {
        skin: 'skin_explorer',
        outfit: 'outfit_teal',
        effect: 'effect_splash',
      },
      settings: {
        muted: false,
        musicVolume: 0.7,
        sfxVolume: 0.85,
        touchControls: null,
        reducedShake: false,
      },
    };
  }

  load() {
    const defaults = this.getDefaultData();
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;

      const purchased = Array.isArray(parsed.purchasedCosmetics)
        ? Array.from(new Set([...defaults.purchasedCosmetics, ...parsed.purchasedCosmetics]))
        : defaults.purchasedCosmetics;

      const rawMusicVol = Number(parsed.settings?.musicVolume);
      const rawSfxVol = Number(parsed.settings?.sfxVolume);

      return {
        unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
        highestCompletedLevel: Math.max(0, Number(parsed.highestCompletedLevel) || 0),
        totalCoins: Math.max(0, Math.floor(Number(parsed.totalCoins) || 0)),
        bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
        bestDistanceMeters: Math.max(
          defaults.bestDistanceMeters,
          Number(parsed.bestDistanceMeters) || 0
        ),
        bestEndlessLevel: Math.max(0, Number(parsed.bestEndlessLevel) || 0),
        purchasedCosmetics: purchased,
        equippedCosmetics: {
          skin: parsed.equippedCosmetics?.skin || defaults.equippedCosmetics.skin,
          outfit: parsed.equippedCosmetics?.outfit || defaults.equippedCosmetics.outfit,
          effect: parsed.equippedCosmetics?.effect || defaults.equippedCosmetics.effect,
        },
        settings: {
          muted: Boolean(parsed.settings?.muted),
          musicVolume: Number.isFinite(rawMusicVol)
            ? clamp(rawMusicVol, 0, 1)
            : defaults.settings.musicVolume,
          sfxVolume: Number.isFinite(rawSfxVol)
            ? clamp(rawSfxVol, 0, 1)
            : defaults.settings.sfxVolume,
          touchControls:
            typeof parsed.settings?.touchControls === 'boolean'
              ? parsed.settings.touchControls
              : null,
          reducedShake: Boolean(parsed.settings?.reducedShake),
        },
      };
    } catch {
      return defaults;
    }
  }

  save() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
      localStorage.setItem(this.legacyBestKey, String(this.data.bestDistanceMeters));
    } catch {
      // Ignore quota/private-mode storage failures gracefully
    }
  }

  reset() {
    localStorage.removeItem(this.legacyBestKey);
    localStorage.removeItem(this.storageKey);
    this.data = this.getDefaultData();
    this.save();
  }

  addCoins(amount) {
    if (amount <= 0) return;
    this.data.totalCoins += Math.floor(amount);
    this.save();
  }

  recordLevelClear(stageNum, clearSeconds) {
    const prevUnlocked = this.data.unlockedLevel;
    this.data.highestCompletedLevel = Math.max(this.data.highestCompletedLevel, stageNum);
    this.data.unlockedLevel = Math.max(this.data.unlockedLevel, stageNum + 1);
    if (stageNum >= 6) {
      this.data.bestEndlessLevel = Math.max(this.data.bestEndlessLevel, stageNum);
    }

    const key = String(stageNum);
    const prevBest = this.data.bestTimes[key];
    const isNewBest = typeof prevBest !== 'number' || clearSeconds < prevBest;
    if (isNewBest) {
      this.data.bestTimes[key] = Number(clearSeconds.toFixed(2));
    }
    this.save();
    return {
      newlyUnlockedNext: this.data.unlockedLevel > prevUnlocked,
      isNewBest,
      bestTime: this.data.bestTimes[key],
    };
  }

  updateBestDistance(meters) {
    if (meters > this.data.bestDistanceMeters) {
      this.data.bestDistanceMeters = meters;
      this.save();
    }
  }

  ownsCosmetic(id) {
    return this.data.purchasedCosmetics.includes(id);
  }

  purchaseCosmetic(category, item) {
    if (this.ownsCosmetic(item.id)) {
      this.equipCosmetic(category, item.id);
      return true;
    }
    if (this.data.totalCoins < item.cost) return false;
    this.data.totalCoins -= item.cost;
    this.data.purchasedCosmetics.push(item.id);
    this.data.equippedCosmetics[category] = item.id;
    this.save();
    return true;
  }

  equipCosmetic(category, id) {
    if (!this.ownsCosmetic(id)) return false;
    this.data.equippedCosmetics[category] = id;
    this.save();
    return true;
  }
}

// ---------------------------------------------------------------------------
// Sound Engine (Web Audio API — Procedural Music Sequencer + SFX)
// ---------------------------------------------------------------------------
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.muted = false;
    this.musicVolume = 0.7;
    this.sfxVolume = 0.85;

    this.musicTimer = null;
    this.musicStep = 0;
    this.musicPlaying = false;
    this.musicTension = false;
  }

  ensureContext(startMusicIfReady = false) {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.updateGainNodes();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (startMusicIfReady && this.ctx) {
      this.startMusic();
    }
    return this.ctx;
  }

  updateGainNodes() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.45, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.updateGainNodes();
  }

  setVolumes(musicVol, sfxVol) {
    this.musicVolume = clamp(musicVol, 0, 1);
    this.sfxVolume = clamp(sfxVol, 0, 1);
    this.updateGainNodes();
  }

  setMusicTension(active) {
    this.musicTension = Boolean(active);
  }

  startMusic() {
    if (this.musicPlaying || !this.ctx) return;
    this.musicPlaying = true;
    const scaleNotes = [220, 261.63, 293.66, 329.63, 392.0, 440, 523.25, 392.0];
    const bassNotes = [110, 110, 130.81, 146.83, 98, 98, 130.81, 123.47];
    const tensionBass = [110, 116.54, 110, 130.81, 98, 103.83, 98, 123.47];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicVolume <= 0.01) return;
      if (typeof document !== 'undefined' && document.hidden) return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      this.musicStep += 1;

      // Soft melodic marimba-like river pulse on selected beats
      if (step % 2 === 0 || (this.musicTension && step % 3 === 0)) {
        const noteIdx = (step + (this.musicTension ? 3 : 0)) % scaleNotes.length;
        const freq = scaleNotes[noteIdx] * (this.musicTension && step % 4 === 3 ? 1.122 : 1);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = this.musicTension ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(this.musicTension ? 0.14 : 0.1, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.3);
      }

      // Warm bass foundation every quarter-bar
      if (step % 4 === 0 || (this.musicTension && step % 2 === 0)) {
        const bassArr = this.musicTension ? tensionBass : bassNotes;
        const bassFreq = bassArr[Math.floor(step / 2) % bassArr.length];
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassFreq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(this.musicTension ? 420 : 280, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(this.musicTension ? 0.22 : 0.16, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.44);
      }
    }, 260);
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicPlaying = false;
  }

  playJump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(470, now + 0.11);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playLand(isWood = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isWood ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isWood ? 145 : 110, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playClimb() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [165, 235].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.28, start + 0.06);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.09);
    });
  }

  playSwimStroke() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.16;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  playSplash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.42;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + duration);
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  playWoodCrack() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playWoodBreak() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.22;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 2.0);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  playCoin() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [784, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.045;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  playPurchase() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 987.77].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.05;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  }

  playCheckpoint() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.07;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  playMonsterAlert() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const low = ctx.createOscillator();
    const lowGain = ctx.createGain();
    low.type = 'sawtooth';
    low.frequency.setValueAtTime(110, now);
    low.frequency.exponentialRampToValueAtTime(72, now + 0.28);
    lowGain.gain.setValueAtTime(0.12, now);
    lowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    low.connect(lowGain);
    lowGain.connect(this.sfxGain);
    low.start(now);
    low.stop(now + 0.31);

    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(520, now + 0.04);
    ping.frequency.exponentialRampToValueAtTime(780, now + 0.18);
    pingGain.gain.setValueAtTime(0.08, now + 0.04);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    ping.connect(pingGain);
    pingGain.connect(this.sfxGain);
    ping.start(now + 0.04);
    ping.stop(now + 0.25);
  }

  playMonsterAttack() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playMonsterCaught() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.35);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playGameOver() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 174.61, 130.81].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.14;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  playEscape() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.06;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  }

  playStageClear() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [440, 554.37, 659.25, 880];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.075;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.1, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }
}

// ---------------------------------------------------------------------------
// Input Manager (Keyboard + Multi-touch Pointer Buttons)
// ---------------------------------------------------------------------------
class InputManager {
  constructor() {
    this.keys = new Set();
    this.touchState = { left: false, right: false, jump: false };
    this.jumpJustPressed = false;
    this.jumpJustReleased = false;
    this.prevJumpHeld = false;

    this.onActionKey = null;

    this.bindKeyboard();
    this.bindTouchButtons();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat && this.onActionKey) {
        this.onActionKey(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.clear();
    });
  }

  bindTouchButtons() {
    const map = [
      { id: 'touchLeft', prop: 'left' },
      { id: 'touchRight', prop: 'right' },
      { id: 'touchJump', prop: 'jump' },
    ];

    map.forEach(({ id, prop }) => {
      const btn = document.getElementById(id);
      if (!btn) return;

      const activePointers = new Set();

      const setActive = (isDown) => {
        this.touchState[prop] = isDown;
        btn.classList.toggle('is-active', isDown);
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        activePointers.add(e.pointerId);
        setActive(true);
      });

      const release = (e) => {
        e.preventDefault();
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) {
          setActive(false);
        }
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });
  }

  clear() {
    this.keys.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.jump = false;
    this.jumpJustPressed = false;
    this.jumpJustReleased = false;
    this.prevJumpHeld = false;
    document.querySelectorAll('.touch-btn.is-active').forEach((el) => {
      el.classList.remove('is-active');
    });
  }

  updateFrame() {
    const jumpHeld = this.isJumpHeld();
    this.jumpJustPressed = jumpHeld && !this.prevJumpHeld;
    this.jumpJustReleased = !jumpHeld && this.prevJumpHeld;
    this.prevJumpHeld = jumpHeld;
  }

  isLeftHeld() {
    return this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchState.left;
  }

  isRightHeld() {
    return this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchState.right;
  }

  isJumpHeld() {
    return (
      this.keys.has('Space') ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.touchState.jump
    );
  }
}

// ---------------------------------------------------------------------------
// Particle System (Pooled Splashes, Ripples, Wood Splinters, Bubbles, Rain, Trails)
// ---------------------------------------------------------------------------
class ParticleSystem {
  constructor() {
    this.MAX_PARTICLES = 190;
    this.MAX_RIPPLES = 48;
    this.MAX_BUBBLES = 90;
    this.MAX_RAIN = 120;

    this.particles = [];
    this.ripples = [];
    this.bubbles = [];
    this.rainDrops = [];
  }

  clear() {
    this.particles.length = 0;
    this.ripples.length = 0;
    this.bubbles.length = 0;
    this.rainDrops.length = 0;
  }

  pushParticle(p) {
    if (this.particles.length >= this.MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  pushRipple(r) {
    if (this.ripples.length >= this.MAX_RIPPLES) {
      this.ripples.shift();
    }
    this.ripples.push(r);
  }

  pushBubble(b) {
    if (this.bubbles.length >= this.MAX_BUBBLES) {
      this.bubbles.shift();
    }
    this.bubbles.push(b);
  }

  spawnSplash(x, y, intensity = 1) {
    const count = Math.round(24 * intensity);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 320 * intensity;
      const upSpeed = -(200 + Math.random() * 340 * intensity);
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 20,
        y: y + Math.random() * 6,
        vx: spread,
        vy: upSpeed,
        radius: 2.5 + Math.random() * 4.5,
        alpha: 0.95,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        gravity: 980,
        color: Math.random() > 0.35 ? '#d9f8fc' : '#65d0db',
      });
    }

    for (let r = 0; r < 3; r++) {
      this.pushRipple({
        x,
        y: CONFIG.WATER_Y + 4,
        rx: 10 + r * 8,
        ry: 3 + r * 1.5,
        speed: 95 - r * 18,
        alpha: 0.85 - r * 0.18,
        life: 0,
        maxLife: 0.65 + r * 0.16,
      });
    }
  }

  spawnLandingPuff(x, y, isBank = false) {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const dir = i < count / 2 ? -1 : 1;
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 18,
        y: y - 1,
        vx: dir * (25 + Math.random() * 75),
        vy: -(20 + Math.random() * 55),
        radius: 2 + Math.random() * 2.5,
        alpha: 0.65,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.18,
        gravity: 160,
        color: isBank ? '#c4b89b' : '#d6b48a',
      });
    }
  }

  spawnCosmeticTrail(x, y, effectItem, count = 2) {
    if (!effectItem || effectItem.id === 'effect_splash') return;
    for (let i = 0; i < count; i++) {
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 48,
        vy: -(22 + Math.random() * 48),
        radius: 2 + Math.random() * 2.6,
        alpha: 0.88,
        life: 0,
        maxLife: 0.3 + Math.random() * 0.22,
        gravity: effectItem.id === 'effect_ember' ? -30 : 110,
        color: i % 2 === 0 ? effectItem.trailColorA : effectItem.trailColorB,
      });
    }
  }

  spawnVictoryBurst(x, y) {
    const colors = ['#ffe378', '#68f2c2', '#ff8c66', '#ffffff'];
    for (let i = 0; i < 34; i++) {
      const angle = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 160 + Math.random() * 280;
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 28,
        y: y - 16,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 3 + Math.random() * 3.5,
        alpha: 0.96,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        gravity: 480,
        color: colors[i % colors.length],
      });
    }
  }

  spawnWoodBreak(x, y, width) {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const px = x + Math.random() * width;
      this.pushParticle({
        isSplinter: true,
        x: px,
        y: y + Math.random() * 12,
        vx: (Math.random() - 0.5) * 190,
        vy: -(75 + Math.random() * 140),
        w: 8 + Math.random() * 12,
        h: 3 + Math.random() * 3,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 12,
        alpha: 0.95,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        gravity: 780,
        color: i % 2 === 0 ? '#8c5d33' : '#b8834f',
      });
    }
  }

  spawnCoinSparkle(x, y) {
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.2;
      const spd = 45 + Math.random() * 90;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 35,
        radius: 2 + Math.random() * 2.4,
        alpha: 0.95,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.2,
        gravity: 200,
        color: i % 2 === 0 ? '#ffe378' : '#fff6c2',
      });
    }
  }

  spawnWakeRipple(x, y, strength = 1) {
    this.pushRipple({
      x,
      y,
      rx: 6 * strength,
      ry: 2 * strength,
      speed: 42 * strength,
      alpha: 0.46,
      life: 0,
      maxLife: 0.48,
    });
  }

  spawnBubble(x, y, radius = 3.2) {
    this.pushBubble({
      x: x + (Math.random() - 0.5) * 12,
      y: y + (Math.random() - 0.5) * 8,
      vy: -(48 + Math.random() * 44),
      radius: radius * (0.75 + Math.random() * 0.65),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.65,
      life: 0,
      maxLife: 1.5,
    });
  }

  spawnAttackBurst(x, y, color = '#ff6b4a') {
    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
      const spd = 90 + Math.random() * 140;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 2.5 + Math.random() * 3.5,
        alpha: 0.9,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.18,
        gravity: 120,
        color,
      });
    }
  }

  updateRain(dt, cameraX, viewW, intensity = 0) {
    if (intensity <= 0.02) {
      if (this.rainDrops.length > 0) this.rainDrops.length = 0;
      return;
    }
    const targetCount = Math.round(this.MAX_RAIN * clamp(intensity, 0, 1));
    while (this.rainDrops.length < targetCount) {
      this.rainDrops.push({
        x: cameraX - 80 + Math.random() * (viewW + 220),
        y: -40 - Math.random() * 540,
        vx: -115 - Math.random() * 65,
        vy: 640 + Math.random() * 220,
        len: 14 + Math.random() * 12,
        alpha: 0.22 + Math.random() * 0.28,
      });
    }
    if (this.rainDrops.length > targetCount) {
      this.rainDrops.length = targetCount;
    }

    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y >= CONFIG.WATER_Y + 4) {
        if (Math.random() < 0.065) {
          this.spawnWakeRipple(d.x, CONFIG.WATER_Y + 4, 0.45);
        }
        d.x = cameraX - 40 + Math.random() * (viewW + 200);
        d.y = -30 - Math.random() * 140;
      } else if (d.x < cameraX - 120 || d.x > cameraX + viewW + 240) {
        d.x = cameraX - 40 + Math.random() * (viewW + 200);
      }
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.isSplinter) {
        p.rot += p.rotSpeed * dt;
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.ripples.splice(i, 1);
        continue;
      }
      r.rx += r.speed * dt;
      r.ry += r.speed * 0.18 * dt;
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.life += dt;
      b.y += b.vy * dt;
      b.x += Math.sin(b.life * 6 + b.phase) * 18 * dt;
      if (b.life >= b.maxLife || b.y <= CONFIG.WATER_Y + 4) {
        this.bubbles.splice(i, 1);
      }
    }
  }

  renderBubbles(ctx, cameraX, viewW = CONFIG.VIEW_WIDTH) {
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      const drawX = b.x - cameraX;
      if (drawX < -24 || drawX > viewW + 24) continue;
      ctx.save();
      ctx.globalAlpha = b.alpha * (1 - b.life / b.maxLife);
      ctx.strokeStyle = 'rgba(205, 248, 255, 0.85)';
      ctx.fillStyle = 'rgba(140, 232, 245, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(drawX, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  renderRain(ctx, cameraX, viewLeft, viewRight) {
    if (this.rainDrops.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      const sx = d.x - cameraX;
      if (sx < viewLeft - 40 || sx > viewRight + 40) continue;
      ctx.strokeStyle = `rgba(210, 236, 248, ${d.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sx, d.y);
      ctx.lineTo(sx - 3.2, d.y + d.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  render(ctx, cameraX, viewW = CONFIG.VIEW_WIDTH) {
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      const drawX = r.x - cameraX;
      if (drawX < -r.rx - 20 || drawX > viewW + r.rx + 20) continue;
      const t = r.life / r.maxLife;
      const alpha = r.alpha * (1 - t);
      ctx.save();
      ctx.strokeStyle = `rgba(218, 250, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(drawX, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const drawX = p.x - cameraX;
      if (drawX < -30 || drawX > viewW + 30) continue;
      const t = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = p.alpha * (1 - t);
      ctx.fillStyle = p.color;
      if (p.isSplinter) {
        ctx.translate(drawX, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      } else {
        ctx.beginPath();
        ctx.arc(drawX, p.y, p.radius * (1 - t * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// Water Current Zones & Coins (Phase 3)
// ---------------------------------------------------------------------------
class CurrentZone {
  constructor({ id, minX, maxX, forceX, label }) {
    this.id = id;
    this.minX = minX;
    this.maxX = maxX;
    this.forceX = forceX;
    this.label = label;
  }

  contains(x) {
    return x >= this.minX && x <= this.maxX;
  }

  render(ctx, cameraX, time, surgeMult = 1) {
    const startX = this.minX - cameraX;
    const width = this.maxX - this.minX;
    const activeForce = this.forceX * surgeMult;
    const dir = activeForce >= 0 ? 1 : -1;
    const isStrong = Math.abs(activeForce) >= 85;

    ctx.save();
    const bandGrad = ctx.createLinearGradient(startX, 0, startX + width, 0);
    bandGrad.addColorStop(0, 'rgba(130, 238, 255, 0)');
    bandGrad.addColorStop(0.15, isStrong ? 'rgba(95, 224, 245, 0.14)' : 'rgba(130, 238, 255, 0.08)');
    bandGrad.addColorStop(0.85, isStrong ? 'rgba(95, 224, 245, 0.14)' : 'rgba(130, 238, 255, 0.08)');
    bandGrad.addColorStop(1, 'rgba(130, 238, 255, 0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(startX, CONFIG.WATER_Y + 4, width, 125);

    const speed = Math.abs(activeForce) * 1.15;
    const spacing = 82;
    const offset = ((time * speed * dir) % spacing + spacing) % spacing;

    ctx.strokeStyle = isStrong ? 'rgba(204, 251, 255, 0.56)' : 'rgba(175, 244, 252, 0.36)';
    ctx.lineWidth = isStrong ? 2.2 : 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const rows = [CONFIG.WATER_Y + 22, CONFIG.WATER_Y + 52, CONFIG.WATER_Y + 84];
    rows.forEach((ry, rowIdx) => {
      const rowShift = (offset + rowIdx * 28) % spacing;
      for (let lx = this.minX + rowShift; lx <= this.maxX - 18; lx += spacing) {
        const sx = lx - cameraX;
        ctx.beginPath();
        ctx.moveTo(sx - 16 * dir, ry);
        ctx.lineTo(sx + 4 * dir, ry);
        ctx.moveTo(sx - 2 * dir, ry - 4.5);
        ctx.lineTo(sx + 5 * dir, ry);
        ctx.lineTo(sx - 2 * dir, ry + 4.5);
        ctx.stroke();
      }
    });

    const centerX = startX + width * 0.5;
    ctx.fillStyle = isStrong ? 'rgba(214, 252, 255, 0.78)' : 'rgba(190, 244, 250, 0.58)';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const arrowText = dir > 0 ? `${this.label} →` : `← ${this.label}`;
    ctx.fillText(arrowText, centerX, CONFIG.WATER_Y - 14);
    ctx.restore();
  }
}

class Coin {
  constructor({ id, x, y }) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.radius = 11;
    this.collected = false;
    this.phase = id * 0.7;
  }

  checkCollect(player, particles, sound) {
    if (this.collected) return false;
    const px = player.x + player.width * 0.5;
    const py = player.y + player.height * 0.5;
    if (Math.hypot(px - this.x, py - this.y) <= this.radius + 20) {
      this.collected = true;
      particles.spawnCoinSparkle(this.x, this.y);
      sound.playCoin();
      return true;
    }
    return false;
  }

  render(ctx, cameraX, time, viewW = CONFIG.VIEW_WIDTH) {
    if (this.collected) return;
    const drawX = this.x - cameraX;
    if (drawX < -30 || drawX > viewW + 30) return;
    const bobY = this.y + Math.sin(time * 3.8 + this.phase) * 4;
    const spinWidth = Math.max(0.28, Math.abs(Math.cos(time * 3.4 + this.phase)));

    ctx.save();
    ctx.translate(drawX, bobY);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    glow.addColorStop(0, 'rgba(255, 224, 102, 0.48)');
    glow.addColorStop(1, 'rgba(255, 210, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(spinWidth, 1);
    ctx.fillStyle = '#f5c23b';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#b37912';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffe98c';
    ctx.beginPath();
    ctx.arc(-2, -2, this.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Platforms: ShoreBank, CheckpointDock, FloatingLog (Moving/Sinking), BreakingPlatform
// ---------------------------------------------------------------------------
class ShoreBank {
  constructor({ x, width, topY, side }) {
    this.kind = 'bank';
    this.available = true;
    this.side = side;
    this.x = x;
    this.width = width;
    this.baseY = topY;
    this.topY = topY;
    this.prevTopY = topY;
    this.dx = 0;
    this.dy = 0;
    this.finishCelebrated = false;
  }

  update() {
    this.prevTopY = this.topY;
    this.dx = 0;
    this.dy = 0;
  }

  onPlayerLand(particles) {
    particles.spawnLandingPuff(this.x + this.width * 0.5, this.topY, true);
  }

  render(ctx, cameraX, time, viewW = CONFIG.VIEW_WIDTH) {
    const drawX = this.x - cameraX;
    if (drawX + this.width < -90 || drawX > viewW + 90) return;
    const bankHeight = 320;

    const earthGrad = ctx.createLinearGradient(0, this.topY, 0, this.topY + 190);
    earthGrad.addColorStop(0, '#5a4632');
    earthGrad.addColorStop(0.35, '#423325');
    earthGrad.addColorStop(1, '#261e16');
    ctx.fillStyle = earthGrad;
    ctx.beginPath();
    if (this.side === 'west') {
      ctx.moveTo(drawX, this.topY);
      ctx.lineTo(drawX + this.width - 14, this.topY);
      ctx.quadraticCurveTo(drawX + this.width + 6, this.topY + 38, drawX + this.width - 18, this.topY + bankHeight);
      ctx.lineTo(drawX, this.topY + bankHeight);
    } else {
      ctx.moveTo(drawX + 14, this.topY);
      ctx.lineTo(drawX + this.width, this.topY);
      ctx.lineTo(drawX + this.width, this.topY + bankHeight);
      ctx.lineTo(drawX + 18, this.topY + bankHeight);
      ctx.quadraticCurveTo(drawX - 6, this.topY + 38, drawX + 14, this.topY);
    }
    ctx.closePath();
    ctx.fill();

    // Riverbank stones & stratified soil highlights
    ctx.fillStyle = '#6d5e4f';
    const stoneBaseX = this.side === 'west' ? drawX + 18 : drawX + 26;
    for (let s = 0; s < 5; s++) {
      const sx = stoneBaseX + s * 32;
      const sy = this.topY + 26 + ((s * 17) % 24);
      ctx.beginPath();
      ctx.ellipse(sx, sy, 9 + (s % 3) * 3, 5.5, 0.1 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#3f7344';
    ctx.fillRect(drawX, this.topY, this.width, 16);
    ctx.fillStyle = '#559457';
    ctx.fillRect(drawX, this.topY, this.width, 6);

    // Swaying grass tufts & reeds along shoreline
    ctx.strokeStyle = '#64a862';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const tuftStart = this.side === 'west' ? drawX + 14 : drawX + 58;
    const tuftEnd = this.side === 'west' ? drawX + this.width - 58 : drawX + this.width - 16;
    for (let gx = tuftStart; gx < tuftEnd; gx += 26) {
      const sway = Math.sin(time * 2.4 + gx * 0.05) * 3;
      ctx.beginPath();
      ctx.moveTo(gx, this.topY + 2);
      ctx.quadraticCurveTo(gx + sway * 0.6, this.topY - 9, gx + sway, this.topY - 15);
      ctx.moveTo(gx + 5, this.topY + 2);
      ctx.quadraticCurveTo(gx + 6 + sway * 0.4, this.topY - 7, gx + 8 + sway * 0.8, this.topY - 11);
      ctx.stroke();
    }

    const pierX = this.side === 'west' ? drawX + this.width - 54 : drawX;
    ctx.fillStyle = '#754e2b';
    ctx.beginPath();
    ctx.roundRect(pierX, this.topY - 2, 54, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#996b41';
    ctx.fillRect(pierX + 2, this.topY - 2, 50, 4);

    // Plank seams & iron rivets
    ctx.fillStyle = '#382413';
    for (let px = pierX + 12; px < pierX + 48; px += 14) {
      ctx.fillRect(px, this.topY, 1.5, 11);
      ctx.beginPath();
      ctx.arc(px + 4, this.topY + 5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#4e331b';
    const postX = this.side === 'west' ? drawX + this.width - 18 : drawX + 8;
    ctx.fillRect(postX, this.topY + 8, 10, 120);
    // Mooring rope wrap on post
    ctx.fillStyle = '#c4a676';
    ctx.fillRect(postX - 1, this.topY + 18, 12, 4);
    ctx.fillRect(postX - 1, this.topY + 24, 12, 4);

    if (this.side === 'east') {
      // Safe Dock finish banner and warm dynamic lantern cone
      const poleX = drawX + 86;
      const poleTop = this.topY - 78;
      ctx.fillStyle = '#4b331d';
      ctx.fillRect(poleX, poleTop, 8, 78);
      ctx.fillRect(poleX - 4, poleTop, 30, 6);

      const wave = Math.sin(time * 6) * 2.5;
      ctx.fillStyle = this.finishCelebrated ? '#66f2aa' : '#e08a2e';
      ctx.beginPath();
      ctx.moveTo(poleX + 8, poleTop + 10);
      ctx.lineTo(poleX + 42, poleTop + 18 + wave);
      ctx.lineTo(poleX + 8, poleTop + 26);
      ctx.closePath();
      ctx.fill();

      const glowPulse = 0.8 + Math.sin(time * 4.5) * 0.14;
      const lanternX = poleX + 21;
      const lanternY = poleTop + 14;

      // Soft downward lantern light cone onto the dock
      const coneGrad = ctx.createLinearGradient(lanternX, lanternY, lanternX, this.topY + 12);
      coneGrad.addColorStop(0, `rgba(255, 214, 125, ${0.26 * glowPulse})`);
      coneGrad.addColorStop(1, 'rgba(255, 195, 90, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(lanternX - 5, lanternY + 6);
      ctx.lineTo(lanternX + 5, lanternY + 6);
      ctx.lineTo(lanternX + 48, this.topY + 8);
      ctx.lineTo(lanternX - 48, this.topY + 8);
      ctx.closePath();
      ctx.fill();

      const glow = ctx.createRadialGradient(lanternX, lanternY, 2, lanternX, lanternY, 44);
      glow.addColorStop(0, `rgba(255, 224, 138, ${0.9 * glowPulse})`);
      glow.addColorStop(0.5, `rgba(255, 185, 78, ${0.28 * glowPulse})`);
      glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffd984';
      ctx.fillRect(lanternX - 5, lanternY - 6, 10, 13);
      ctx.strokeStyle = '#382515';
      ctx.lineWidth = 2;
      ctx.strokeRect(lanternX - 5, lanternY - 6, 10, 13);
    }
  }
}

class CheckpointDock {
  constructor({ id, x, width = 155, topY = 516, label = 'Mid-River Pier' }) {
    this.id = id;
    this.kind = 'checkpoint';
    this.available = true;
    this.activated = false;
    this.label = label;
    this.x = x;
    this.width = width;
    this.baseY = topY;
    this.topY = topY;
    this.prevTopY = topY;
    this.dx = 0;
    this.dy = 0;
    this.flagRaise = 0;
  }

  update(dt) {
    this.prevTopY = this.topY;
    this.dx = 0;
    this.dy = 0;
    if (this.activated && this.flagRaise < 1) {
      this.flagRaise = Math.min(1, this.flagRaise + dt * 3.5);
    }
  }

  onPlayerLand(particles, impactX) {
    particles.spawnLandingPuff(impactX, this.topY, true);
  }

  render(ctx, cameraX, time, viewW = CONFIG.VIEW_WIDTH) {
    const drawX = this.x - cameraX;
    if (drawX + this.width < -90 || drawX > viewW + 90) return;

    ctx.fillStyle = '#3c2817';
    ctx.fillRect(drawX + 16, this.topY + 10, 12, 195);
    ctx.fillRect(drawX + this.width - 28, this.topY + 10, 12, 195);
    ctx.fillRect(drawX + this.width * 0.5 - 6, this.topY + 10, 12, 195);

    ctx.fillStyle = '#523820';
    ctx.fillRect(drawX + 8, this.topY + 12, this.width - 16, 12);

    ctx.fillStyle = '#7a5430';
    ctx.beginPath();
    ctx.roundRect(drawX, this.topY, this.width, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#a37648';
    ctx.fillRect(drawX + 4, this.topY + 1, this.width - 8, 4);

    // Deck plank seams and bolts
    ctx.fillStyle = '#3d2714';
    for (let px = drawX + 18; px < drawX + this.width - 16; px += 22) {
      ctx.fillRect(px, this.topY + 1, 1.5, 12);
      ctx.beginPath();
      ctx.arc(px + 5, this.topY + 7, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    const mastX = drawX + this.width * 0.5;
    const mastTop = this.topY - 64;
    ctx.fillStyle = '#4f3822';
    ctx.fillRect(mastX - 3, mastTop, 6, 64);

    if (this.activated) {
      const pulse = 0.8 + Math.sin(time * 5) * 0.16;
      const beam = ctx.createLinearGradient(mastX, mastTop, mastX, this.topY + 6);
      beam.addColorStop(0, `rgba(110, 245, 178, ${0.25 * pulse})`);
      beam.addColorStop(1, 'rgba(110, 245, 178, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(mastX - 4, mastTop);
      ctx.lineTo(mastX + 4, mastTop);
      ctx.lineTo(mastX + 36, this.topY + 6);
      ctx.lineTo(mastX - 36, this.topY + 6);
      ctx.closePath();
      ctx.fill();

      const glow = ctx.createRadialGradient(mastX, mastTop, 2, mastX, mastTop, 32);
      glow.addColorStop(0, `rgba(110, 245, 178, ${0.9 * pulse})`);
      glow.addColorStop(1, 'rgba(110, 245, 178, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mastX, mastTop, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = this.activated ? '#66f2aa' : '#657a82';
    ctx.beginPath();
    ctx.arc(mastX, mastTop, 5.5, 0, Math.PI * 2);
    ctx.fill();

    const flagY = lerp(this.topY - 22, mastTop + 8, this.flagRaise);
    const wave = Math.sin(time * 6.5) * 2.5;
    ctx.fillStyle = this.activated ? '#38c982' : '#536870';
    ctx.beginPath();
    ctx.moveTo(mastX + 3, flagY);
    ctx.lineTo(mastX + 30, flagY + 7 + wave);
    ctx.lineTo(mastX + 3, flagY + 15);
    ctx.closePath();
    ctx.fill();
  }
}

class FloatingLog {
  constructor({
    id,
    x,
    width,
    baseY,
    moving = false,
    sinking = false,
    minX = x,
    maxX = x,
    speed = 0,
    dir = 1,
    bobAmp = 2.4,
    bobFreq = 2.1,
    bobPhase = 0,
  }) {
    this.id = id;
    this.kind = 'log';
    this.moving = moving;
    this.sinking = sinking;
    this.available = true;

    this.x = x;
    this.startX = x;
    this.prevX = x;
    this.width = width;
    this.height = 30;
    this.baseY = baseY;
    this.minX = minX;
    this.maxX = maxX;
    this.speed = speed;
    this.dir = dir;
    this.startDir = dir;

    this.bobAmp = bobAmp;
    this.bobFreq = bobFreq;
    this.bobPhase = bobPhase;

    this.dipOffset = 0;
    this.dipVelocity = 0;

    this.sinkOffset = 0;
    this.sinkWarning = 0;
    this.sunk = false;
    this.sinkRecoverTimer = 0;
    this.respawnTimer = 0;
    this.playerStandingThisFrame = false;
    this.sinkBubbleTimer = 0;
    this.shakeX = 0;

    this.topY = baseY;
    this.prevTopY = baseY;
    this.dx = 0;
    this.dy = 0;
    this.wakeTimer = 0;
    this.landedCount = 0;
  }

  resetHazardState() {
    this.available = true;
    this.sunk = false;
    this.sinkOffset = 0;
    this.sinkWarning = 0;
    this.sinkRecoverTimer = 0;
    this.respawnTimer = 0;
    this.playerStandingThisFrame = false;
    this.shakeX = 0;
    this.dipOffset = 0;
    this.dipVelocity = 0;
    this.topY = this.baseY;
    this.prevTopY = this.baseY;
  }

  update(dt, time, particles, currentZones = [], _sound = null, surgeMult = 1) {
    this.prevX = this.x;
    this.prevTopY = this.topY;

    const centerX = this.x + this.width * 0.5;
    let currentForce = 0;
    for (let i = 0; i < currentZones.length; i++) {
      if (currentZones[i].contains(centerX)) {
        currentForce += currentZones[i].forceX * surgeMult;
      }
    }

    if (this.moving && this.speed > 0 && this.maxX > this.minX) {
      const effectiveSpeed = Math.max(45, this.speed + this.dir * currentForce * 0.42);
      this.x += this.dir * effectiveSpeed * dt;
      if (this.x >= this.maxX) {
        this.x = this.maxX;
        this.dir = -1;
      } else if (this.x <= this.minX) {
        this.x = this.minX;
        this.dir = 1;
      }

      this.wakeTimer += dt;
      if (this.wakeTimer >= 0.28) {
        this.wakeTimer = 0;
        const wakeX = this.dir > 0 ? this.x + 8 : this.x + this.width - 8;
        particles.spawnWakeRipple(wakeX, CONFIG.WATER_Y + 3);
      }
    }

    this.shakeX = 0;
    if (this.sinking) {
      if (this.sunk) {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) {
          this.sunk = false;
          this.available = true;
          this.sinkOffset = 20;
          this.sinkWarning = 0;
        }
      } else if (this.playerStandingThisFrame) {
        this.sinkRecoverTimer = CONFIG.SINK_RECOVER_DELAY;
        this.sinkWarning = Math.min(1, this.sinkWarning + dt * 3.2);
        this.sinkOffset += CONFIG.SINK_SPEED * dt;
        this.shakeX = Math.sin(time * 42) * (1.2 + this.sinkWarning * 2.2);

        this.sinkBubbleTimer -= dt;
        if (this.sinkBubbleTimer <= 0) {
          this.sinkBubbleTimer = 0.14;
          particles.spawnBubble(this.x + Math.random() * this.width, this.topY + 24, 2.8);
        }

        if (this.baseY + this.sinkOffset >= CONFIG.WATER_Y + 6) {
          this.sunk = true;
          this.available = false;
          this.respawnTimer = CONFIG.SINK_RESPAWN_DELAY;
          particles.spawnSplash(this.x + this.width * 0.5, CONFIG.WATER_Y, 0.72);
        }
      } else {
        if (this.sinkRecoverTimer > 0) {
          this.sinkRecoverTimer -= dt;
        } else if (this.sinkOffset > 0) {
          this.sinkOffset = Math.max(0, this.sinkOffset - CONFIG.SINK_RECOVER_SPEED * dt);
        }
        this.sinkWarning = Math.max(0, this.sinkWarning - dt * 2.4);
      }
    }
    this.playerStandingThisFrame = false;

    const stiffness = 135;
    const damping = 12;
    this.dipVelocity += (-stiffness * this.dipOffset - damping * this.dipVelocity) * dt;
    this.dipOffset += this.dipVelocity * dt;
    if (Math.abs(this.dipOffset) < 0.02 && Math.abs(this.dipVelocity) < 0.1) {
      this.dipOffset = 0;
      this.dipVelocity = 0;
    }

    const bob = Math.sin(time * this.bobFreq + this.bobPhase) * this.bobAmp;
    this.topY = this.baseY + bob + this.dipOffset + this.sinkOffset;

    this.dx = this.x - this.prevX;
    this.dy = this.topY - this.prevTopY;
  }

  onPlayerLand(particles, impactX) {
    this.dipVelocity = 68;
    this.landedCount += 1;
    particles.spawnLandingPuff(impactX, this.topY, false);
    particles.spawnWakeRipple(this.x + this.width * 0.5, CONFIG.WATER_Y + 3);
  }

  render(ctx, cameraX, time, viewW = CONFIG.VIEW_WIDTH) {
    const cullX = this.x - cameraX;
    if (cullX + this.width < -90 || cullX > viewW + 90) return;

    if (this.sunk) {
      const drawX = cullX;
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#2d1c0e';
      ctx.beginPath();
      ctx.roundRect(drawX, CONFIG.WATER_Y + 18, this.width, this.height, 15);
      ctx.fill();
      ctx.restore();
      return;
    }

    const drawX = cullX + this.shakeX;
    const drawY = this.topY;
    const r = this.height / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(5, 22, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(
      drawX + this.width * 0.5,
      CONFIG.WATER_Y + 8,
      this.width * 0.48,
      7,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    const barkGrad = ctx.createLinearGradient(0, drawY, 0, drawY + this.height);
    if (this.sinking) {
      barkGrad.addColorStop(0, '#785a47');
      barkGrad.addColorStop(0.32, '#573d2e');
      barkGrad.addColorStop(0.78, '#3b281d');
      barkGrad.addColorStop(1, '#261912');
    } else if (this.moving) {
      barkGrad.addColorStop(0, '#b57b42');
      barkGrad.addColorStop(0.32, '#8c582b');
      barkGrad.addColorStop(0.78, '#623a1a');
      barkGrad.addColorStop(1, '#462811');
    } else {
      barkGrad.addColorStop(0, '#9e6f45');
      barkGrad.addColorStop(0.32, '#784e2b');
      barkGrad.addColorStop(0.78, '#54351c');
      barkGrad.addColorStop(1, '#3b2311');
    }

    ctx.fillStyle = barkGrad;
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, this.width, this.height, r);
    ctx.fill();

    if (this.sinking && (this.sinkWarning > 0.05 || this.sinkOffset > 2)) {
      const warnPulse = 0.45 + 0.55 * Math.abs(Math.sin(time * 12));
      ctx.strokeStyle = `rgba(245, 162, 66, ${(0.75 * warnPulse).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(drawX + 1, drawY + 1, this.width - 2, this.height - 2, r);
      ctx.stroke();
    }

    ctx.fillStyle = this.moving ? 'rgba(255, 220, 168, 0.25)' : 'rgba(235, 206, 170, 0.2)';
    ctx.beginPath();
    ctx.roundRect(drawX + 10, drawY + 2, this.width - 20, 5, 3);
    ctx.fill();

    ctx.strokeStyle = 'rgba(38, 22, 10, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const grainStep = 28;
    for (let gx = drawX + 18; gx < drawX + this.width - 20; gx += grainStep) {
      ctx.moveTo(gx, drawY + 11);
      ctx.lineTo(gx + 14, drawY + 11);
      ctx.moveTo(gx + 6, drawY + 19);
      ctx.lineTo(gx + 22, drawY + 19);
    }
    ctx.stroke();

    ctx.fillStyle = this.sinking ? '#a88a70' : '#caa06e';
    ctx.beginPath();
    ctx.ellipse(drawX + this.width - 8, drawY + r, 6.5, r - 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#7e542e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(drawX + this.width - 8, drawY + r, 3.2, (r - 3) * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (this.moving) {
      ctx.fillStyle = '#d9b57e';
      ctx.fillRect(drawX + 20, drawY + 1, 5, this.height - 2);
      ctx.fillRect(drawX + this.width - 27, drawY + 1, 5, this.height - 2);
    }

    if (this.sinking) {
      const cx = drawX + this.width * 0.5;
      const cy = drawY + r;
      ctx.strokeStyle = this.sinkWarning > 0.1 ? 'rgba(255, 198, 118, 0.9)' : 'rgba(214, 194, 176, 0.65)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 2);
      ctx.lineTo(cx, cy + 3);
      ctx.lineTo(cx + 5, cy - 2);
      ctx.stroke();
    } else if (!this.moving) {
      ctx.fillStyle = '#4c8044';
      ctx.beginPath();
      ctx.ellipse(drawX + 26, drawY + 3, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse(drawX + this.width - 34, drawY + 3, 9, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const cx = drawX + this.width * 0.5;
      const cy = drawY + r;
      ctx.strokeStyle = 'rgba(255, 232, 192, 0.72)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 4 * this.dir, cy - 4);
      ctx.lineTo(cx + 3 * this.dir, cy);
      ctx.lineTo(cx - 4 * this.dir, cy + 4);
      ctx.stroke();
    }
  }
}

class BreakingPlatform {
  constructor({ id, x, width = 114, baseY = 526, breakDelay = CONFIG.BREAK_DELAY }) {
    this.id = id;
    this.kind = 'breaking';
    this.available = true;
    this.x = x;
    this.width = width;
    this.height = 22;
    this.baseY = baseY;
    this.topY = baseY;
    this.prevTopY = baseY;
    this.dx = 0;
    this.dy = 0;

    this.breakDelay = breakDelay;
    this.state = 'intact';
    this.crackTimer = breakDelay;
    this.respawnTimer = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.dustTimer = 0;
  }

  resetHazardState() {
    this.available = true;
    this.state = 'intact';
    this.crackTimer = this.breakDelay;
    this.respawnTimer = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.topY = this.baseY;
    this.prevTopY = this.baseY;
  }

  startCracking(sound) {
    if (this.state === 'intact') {
      this.state = 'cracking';
      this.crackTimer = this.breakDelay;
      if (sound) sound.playWoodCrack();
    }
  }

  onPlayerLand(particles, impactX, sound) {
    particles.spawnLandingPuff(impactX, this.topY, false);
    this.startCracking(sound);
  }

  update(dt, time, particles, _currentZones, sound) {
    this.prevTopY = this.topY;
    this.dx = 0;
    this.dy = 0;
    this.shakeX = 0;
    this.shakeY = 0;

    if (this.state === 'cracking') {
      this.crackTimer -= dt;
      const progress = clamp(1 - this.crackTimer / this.breakDelay, 0, 1);
      const amp = 0.9 + progress * 4.2;
      this.shakeX = Math.sin(time * 58) * amp;
      this.shakeY = Math.cos(time * 47) * (amp * 0.45);
      this.topY = this.baseY + progress * 3;

      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.12;
        particles.spawnLandingPuff(this.x + Math.random() * this.width, this.topY + this.height, false);
      }

      if (this.crackTimer <= 0) {
        this.state = 'broken';
        this.available = false;
        this.respawnTimer = CONFIG.BREAK_RESPAWN_DELAY;
        particles.spawnWoodBreak(this.x, this.topY, this.width);
        if (sound) sound.playWoodBreak();
      }
    } else if (this.state === 'broken') {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.resetHazardState();
      }
    } else {
      this.topY = this.baseY + Math.sin(time * 2.3 + this.id) * 1.4;
    }
  }

  render(ctx, cameraX, _time, viewW = CONFIG.VIEW_WIDTH) {
    if (this.state === 'broken') return;
    const drawX = this.x - cameraX + this.shakeX;
    if (drawX + this.width < -90 || drawX > viewW + 90) return;

    const drawY = this.topY + this.shakeY;
    const progress =
      this.state === 'cracking' ? clamp(1 - this.crackTimer / this.breakDelay, 0, 1) : 0;

    ctx.fillStyle = '#9c7144';
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, this.width, this.height, 4);
    ctx.fill();

    ctx.fillStyle = '#bd8e59';
    const plankCount = 4;
    const plankW = (this.width - 14) / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const px = drawX + 4 + i * (plankW + 2);
      ctx.fillRect(px, drawY + 2, plankW - 1, 7);
      // Nail heads on each plank
      ctx.fillStyle = '#3b2512';
      ctx.fillRect(px + 3, drawY + 4, 2, 2);
      ctx.fillRect(px + plankW - 6, drawY + 4, 2, 2);
      ctx.fillStyle = '#bd8e59';
    }

    // Rope lashings at each end
    ctx.fillStyle = '#d4b88c';
    ctx.fillRect(drawX + 16, drawY + 1, 5, this.height - 2);
    ctx.fillRect(drawX + this.width - 21, drawY + 1, 5, this.height - 2);

    if (this.state === 'cracking') {
      ctx.strokeStyle = `rgba(242, 118, 84, ${(0.4 + progress * 0.6).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(drawX, drawY, this.width, this.height);

      ctx.strokeStyle = '#29170a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const midX = drawX + this.width * 0.48;
      ctx.moveTo(midX - 12, drawY);
      ctx.lineTo(midX - 4, drawY + 9);
      ctx.lineTo(midX + 6, drawY + 14);
      ctx.lineTo(midX + 2, drawY + this.height);

      if (progress > 0.35) {
        ctx.moveTo(midX + 18, drawY);
        ctx.lineTo(midX + 12, drawY + 10);
        ctx.lineTo(midX + 22, drawY + this.height);
      }
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------------------
// Reusable Monster AI & Monster Entity (Phase 2 & 4 Level Scaling)
// ---------------------------------------------------------------------------
class MonsterAI {
  constructor({ role, monster, level = 1, patrolZone, speedMult = null, aggression = 1 }) {
    this.role = role;
    this.monster = monster;
    this.level = level;
    this.config = CONFIG.MONSTERS[role];
    this.patrolZone = patrolZone;
    this.speedMult = speedMult;
    this.aggression = aggression;
    this.surgeActive = false;

    this.state = AI_STATE.PATROL;
    this.patrolDir = role === 'hunter' ? 1 : -1;
    this.patrolAnchorX = (patrolZone.minX + patrolZone.maxX) * 0.5;

    this.alertTimer = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.returnDelayTimer = 0;
    this.lungeDirX = 1;
    this.lungeDirY = 0;
    this.targetX = this.patrolAnchorX;
    this.targetY = patrolZone.y;
  }

  setLevel(level) {
    this.level = Math.max(1, level);
  }

  resetToPatrol() {
    this.state = AI_STATE.PATROL;
    this.alertTimer = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.returnDelayTimer = 0;
    this.monster.x = this.patrolAnchorX;
    this.monster.y = this.patrolZone.y;
    this.monster.vx = 0;
    this.monster.vy = 0;
    this.monster.jawOpen = 0;
    this.monster.alertPulse = 0;
  }

  getSpeed(mode) {
    const cfg = getLevelConfig(this.level);
    const mult = (this.speedMult ?? cfg.monsterSpeedMult) * (this.surgeActive ? 1.14 : 1);
    if (mode === 'patrol') return this.config.patrolSpeed * lerp(1, mult, 0.7);
    if (mode === 'attack') return this.config.attackSpeed * mult;
    return this.config.chaseSpeed * mult;
  }

  onPlayerEnteredWater(player) {
    if (this.state === AI_STATE.PATROL || this.state === AI_STATE.RETURN) {
      this.state = AI_STATE.ALERT;
      this.alertTimer = this.config.alertDuration / Math.max(0.75, this.aggression);
      this.monster.alertPulse = 1;
      const pCenterX = player.x + player.width * 0.5;
      this.monster.facing = pCenterX >= this.monster.x ? 1 : -1;
    }
  }

  onPlayerSafeOnPlatform() {
    if (
      this.state === AI_STATE.ALERT ||
      this.state === AI_STATE.CHASE ||
      this.state === AI_STATE.ATTACK
    ) {
      this.state = AI_STATE.RETURN;
      this.returnDelayTimer = CONFIG.MONSTER_RETURN_DELAY;
      this.monster.jawOpen = 0;
    }
  }

  findNearestEscapePlatform(playerCenterX, playerVx, platforms) {
    let bestPlat = null;
    let bestScore = Infinity;

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p.available) continue;
      const closestX = clamp(playerCenterX, p.x, p.x + p.width);
      const dist = Math.abs(closestX - playerCenterX);
      if (dist > 440) continue;

      const dirBias =
        Math.abs(playerVx) > 25 && Math.sign(closestX - playerCenterX) === Math.sign(playerVx)
          ? -48
          : 0;
      const score = dist + dirBias;
      if (score < bestScore) {
        bestScore = score;
        bestPlat = { platform: p, edgeX: closestX };
      }
    }
    return bestPlat;
  }

  computeChaseTarget(player, platforms, allMonsters) {
    const playerCenterX = player.x + player.width * 0.5;
    const playerCenterY = clamp(
      player.y + player.height * 0.55,
      CONFIG.WATER_Y + 18,
      CONFIG.RIVER_FLOOR_Y - 16
    );

    if (this.role === 'hunter') {
      return { x: playerCenterX, y: playerCenterY };
    }

    const predictedX = playerCenterX + player.vx * 0.55;
    const escape = this.findNearestEscapePlatform(playerCenterX, player.vx, platforms);
    const hunter = allMonsters.find((m) => m.ai.role === 'hunter');

    let interceptX = predictedX;
    let interceptY = clamp(playerCenterY - 6, CONFIG.WATER_Y + 16, CONFIG.RIVER_FLOOR_Y - 22);

    if (escape) {
      const weight = clamp(0.45 * this.aggression, 0.35, 0.76);
      interceptX = lerp(predictedX, escape.edgeX, weight);
      interceptY = CONFIG.WATER_Y + 24;
    }

    if (hunter) {
      const hunterSide = Math.sign(hunter.x - playerCenterX) || -1;
      const distToPlayer = Math.abs(this.monster.x - playerCenterX);
      if (distToPlayer > 110 && Math.sign(this.monster.x - playerCenterX) === hunterSide) {
        interceptX = playerCenterX - hunterSide * 78;
        interceptY = Math.min(CONFIG.RIVER_FLOOR_Y - 24, playerCenterY + 26);
      }
    }

    return { x: interceptX, y: interceptY };
  }

  steerToward(tx, ty, speed, dt, turnRate = 7.5) {
    const dx = tx - this.monster.x;
    const dy = ty - this.monster.y;
    const dist = Math.hypot(dx, dy);

    let desiredVx = 0;
    let desiredVy = 0;
    if (dist > 1) {
      desiredVx = (dx / dist) * speed;
      desiredVy = (dy / dist) * speed;
    }

    this.monster.vx = lerp(this.monster.vx, desiredVx, Math.min(1, dt * turnRate));
    this.monster.vy = lerp(this.monster.vy, desiredVy, Math.min(1, dt * turnRate));
    this.monster.x += this.monster.vx * dt;
    this.monster.y += this.monster.vy * dt;

    if (Math.abs(this.monster.vx) > 6) {
      this.monster.facing = this.monster.vx >= 0 ? 1 : -1;
    }
    return dist;
  }

  update(dt, time, player, platforms, allMonsters, particles, sound) {
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }

    if (
      player.grounded &&
      (this.state === AI_STATE.ALERT ||
        this.state === AI_STATE.CHASE ||
        this.state === AI_STATE.ATTACK)
    ) {
      this.onPlayerSafeOnPlatform();
    }

    let attackedThisFrame = false;
    const playerCenterX = player.x + player.width * 0.5;
    const playerCenterY = player.y + player.height * 0.55;
    const distToPlayer = Math.hypot(playerCenterX - this.monster.x, playerCenterY - this.monster.y);

    switch (this.state) {
      case AI_STATE.PATROL: {
        if (player.inWater) {
          this.onPlayerEnteredWater(player);
          break;
        }
        const patrolSpeed = this.getSpeed('patrol');
        this.targetX += this.patrolDir * patrolSpeed * dt;
        if (this.targetX >= this.patrolZone.maxX) {
          this.targetX = this.patrolZone.maxX;
          this.patrolDir = -1;
        } else if (this.targetX <= this.patrolZone.minX) {
          this.targetX = this.patrolZone.minX;
          this.patrolDir = 1;
        }
        this.targetY =
          this.patrolZone.y +
          Math.sin(time * (this.role === 'hunter' ? 1.9 : 1.3) + (this.role === 'hunter' ? 0 : 2.1)) * 14;

        this.steerToward(this.targetX, this.targetY, patrolSpeed, dt, 4.5);
        this.monster.jawOpen = lerp(this.monster.jawOpen, 0, Math.min(1, dt * 8));
        break;
      }

      case AI_STATE.ALERT: {
        this.alertTimer -= dt;
        this.monster.facing = playerCenterX >= this.monster.x ? 1 : -1;
        this.monster.vx = lerp(this.monster.vx, -this.monster.facing * 24, Math.min(1, dt * 10));
        this.monster.vy = lerp(this.monster.vy, 0, Math.min(1, dt * 10));
        this.monster.x += this.monster.vx * dt;
        this.monster.y += this.monster.vy * dt;
        this.monster.jawOpen = lerp(this.monster.jawOpen, 0.35, Math.min(1, dt * 10));

        if (this.alertTimer <= 0) {
          this.state = player.grounded ? AI_STATE.RETURN : AI_STATE.CHASE;
          if (this.state === AI_STATE.RETURN) {
            this.returnDelayTimer = CONFIG.MONSTER_RETURN_DELAY;
          }
        }
        break;
      }

      case AI_STATE.CHASE: {
        if (player.grounded) {
          this.onPlayerSafeOnPlatform();
          break;
        }

        const chaseTarget = this.computeChaseTarget(player, platforms, allMonsters);
        this.targetX = chaseTarget.x;
        this.targetY = chaseTarget.y;

        const chaseSpeed = this.getSpeed('chase');
        const turnRate = 7.4 + this.aggression * 1.3;
        this.steerToward(this.targetX, this.targetY, chaseSpeed, dt, turnRate);
        this.monster.jawOpen = lerp(this.monster.jawOpen, 0.45, Math.min(1, dt * 8));

        if (distToPlayer <= this.config.attackRange && this.attackCooldown <= 0) {
          this.state = AI_STATE.ATTACK;
          this.attackTimer = this.config.attackDuration;
          attackedThisFrame = true;
          const dx = playerCenterX - this.monster.x;
          const dy = playerCenterY - this.monster.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          this.lungeDirX = dx / len;
          this.lungeDirY = dy / len;
          this.monster.facing = this.lungeDirX >= 0 ? 1 : -1;
          sound.playMonsterAttack();
          particles.spawnAttackBurst(
            this.monster.x + this.monster.facing * 20,
            this.monster.y,
            this.role === 'hunter' ? '#ff694a' : '#6ae8ff'
          );
        }
        break;
      }

      case AI_STATE.ATTACK: {
        if (player.grounded) {
          this.onPlayerSafeOnPlatform();
          break;
        }

        this.attackTimer -= dt;
        const lungeSpeed = this.getSpeed('attack');
        this.monster.vx = this.lungeDirX * lungeSpeed;
        this.monster.vy = this.lungeDirY * lungeSpeed;
        this.monster.x += this.monster.vx * dt;
        this.monster.y += this.monster.vy * dt;
        this.monster.jawOpen = lerp(this.monster.jawOpen, 1.0, Math.min(1, dt * 18));

        const postDist = Math.hypot(playerCenterX - this.monster.x, playerCenterY - this.monster.y);
        if (player.inWater && !player.grounded && postDist <= this.config.catchRadius) {
          return { caught: true, attacked: true, monster: this.monster };
        }

        if (this.attackTimer <= 0) {
          this.attackCooldown = this.config.attackCooldown / Math.max(0.8, this.aggression);
          this.state = player.grounded ? AI_STATE.RETURN : AI_STATE.CHASE;
          if (this.state === AI_STATE.RETURN) {
            this.returnDelayTimer = CONFIG.MONSTER_RETURN_DELAY;
          }
        }
        break;
      }

      case AI_STATE.RETURN: {
        if (player.inWater) {
          this.onPlayerEnteredWater(player);
          break;
        }

        if (this.returnDelayTimer > 0) {
          this.returnDelayTimer -= dt;
          this.steerToward(
            this.monster.x + this.monster.facing * 28,
            Math.max(this.patrolZone.y, CONFIG.WATER_Y + 62),
            this.getSpeed('patrol') * 0.6,
            dt,
            3.5
          );
          break;
        }

        const returnDist = this.steerToward(
          this.patrolAnchorX,
          this.patrolZone.y,
          this.getSpeed('patrol') * 1.15,
          dt,
          5.0
        );
        this.monster.jawOpen = lerp(this.monster.jawOpen, 0, Math.min(1, dt * 6));

        if (returnDist < 28) {
          this.targetX = this.monster.x;
          this.targetY = this.patrolZone.y;
          this.state = AI_STATE.PATROL;
        }
        break;
      }
    }

    this.monster.y = clamp(this.monster.y, CONFIG.WATER_Y + 14, CONFIG.RIVER_FLOOR_Y - 14);
    this.monster.x = clamp(this.monster.x, 120, platforms[platforms.length - 1].x - 30);

    return {
      caught: false,
      attacked: attackedThisFrame,
      monster: attackedThisFrame ? this.monster : null,
    };
  }
}

class Monster {
  constructor({ id, role, level, patrolZone, speedMult = null, aggression = 1 }) {
    const cfg = CONFIG.MONSTERS[role];
    this.id = id;
    this.role = role;
    this.name = cfg.name;
    this.width = cfg.width;
    this.height = cfg.height;

    this.x = (patrolZone.minX + patrolZone.maxX) * 0.5;
    this.y = patrolZone.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = role === 'hunter' ? 1 : -1;

    this.swimPhase = role === 'hunter' ? 0 : 1.8;
    this.eyeRevealTimer = role === 'hunter' ? 1.2 : 2.6;
    this.eyeAlpha = 0.25;
    this.jawOpen = 0;
    this.alertPulse = 0;

    this.bubbleTimer = 0.25;
    this.disturbTimer = 0.15;

    this.ai = new MonsterAI({ role, monster: this, level, patrolZone, speedMult, aggression });
  }

  update(dt, time, player, platforms, allMonsters, particles, sound) {
    const result = this.ai.update(dt, time, player, platforms, allMonsters, particles, sound);

    const speed = Math.hypot(this.vx, this.vy);
    this.swimPhase += dt * (4.5 + speed * 0.032);

    if (this.alertPulse > 0) {
      this.alertPulse = Math.max(0, this.alertPulse - dt * 2.5);
    }

    this.eyeRevealTimer += dt;
    if (this.ai.state === AI_STATE.PATROL || this.ai.state === AI_STATE.RETURN) {
      const wave = Math.sin(this.eyeRevealTimer * 1.45);
      const targetEyeAlpha = wave > 0.35 ? 0.85 : 0.16;
      this.eyeAlpha = lerp(this.eyeAlpha, targetEyeAlpha, Math.min(1, dt * 4));
    } else {
      this.eyeAlpha = lerp(this.eyeAlpha, 1.0, Math.min(1, dt * 14));
    }

    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0) {
      const isActive = this.ai.state === AI_STATE.CHASE || this.ai.state === AI_STATE.ATTACK;
      this.bubbleTimer = isActive ? 0.09 + Math.random() * 0.08 : 0.34 + Math.random() * 0.25;
      particles.spawnBubble(this.x - this.facing * 14, this.y - 4, isActive ? 3.8 : 2.6);
    }

    this.disturbTimer -= dt;
    if (this.disturbTimer <= 0) {
      const nearSurface = this.y < CONFIG.WATER_Y + 62;
      const isChasing = this.ai.state === AI_STATE.CHASE || this.ai.state === AI_STATE.ATTACK;
      if (nearSurface || isChasing) {
        this.disturbTimer = isChasing ? 0.14 : 0.38;
        particles.spawnWakeRipple(this.x, CONFIG.WATER_Y + 3, isChasing ? 1.15 : 0.75);
      } else {
        this.disturbTimer = 0.25;
      }
    }

    return result;
  }

  render(ctx, cameraX, time = 0, viewW = CONFIG.VIEW_WIDTH) {
    const drawX = this.x - cameraX;
    if (drawX < -130 || drawX > viewW + 130) return;

    const drawY = this.y;
    const isActive =
      this.ai.state === AI_STATE.ALERT ||
      this.ai.state === AI_STATE.CHASE ||
      this.ai.state === AI_STATE.ATTACK;
    const isAttacking = this.ai.state === AI_STATE.ATTACK;

    const tilt = clamp(this.vy * 0.0014 * this.facing, -0.35, 0.35);
    const undulate = Math.sin(this.swimPhase) * 4.8;

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(this.facing, 1);
    ctx.rotate(tilt);

    const bodyAlpha = isActive ? 0.96 : 0.44 + this.eyeAlpha * 0.32;
    ctx.globalAlpha = bodyAlpha;

    if (this.role === 'hunter') {
      // Motion lunge wake streaks during attack
      if (isAttacking) {
        ctx.strokeStyle = 'rgba(255, 130, 96, 0.52)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-26, -7);
        ctx.lineTo(-56, -7);
        ctx.moveTo(-28, 7);
        ctx.lineTo(-54, 7);
        ctx.stroke();
      }

      // Sleek razor tail fin
      ctx.fillStyle = '#381018';
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(-47, -14 + undulate);
      ctx.lineTo(-37, 0);
      ctx.lineTo(-47, 14 + undulate);
      ctx.closePath();
      ctx.fill();

      // Main crimson predator body
      ctx.fillStyle = isAttacking ? '#731b2c' : '#4f1420';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 29, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Underbelly + scar stripe markings
      ctx.fillStyle = '#6c2432';
      ctx.beginPath();
      ctx.ellipse(0, 5, 22, 5, 0, 0, Math.PI);
      ctx.fill();

      // Serrated dorsal fin ridge
      ctx.fillStyle = '#290a10';
      ctx.beginPath();
      ctx.moveTo(-18, -9);
      ctx.lineTo(-10, -22);
      ctx.lineTo(-3, -11);
      ctx.lineTo(5, -19);
      ctx.lineTo(12, -10);
      ctx.closePath();
      ctx.fill();

      // Pectoral fin + gill flares
      ctx.fillStyle = '#360c15';
      ctx.beginPath();
      ctx.moveTo(-2, 8);
      ctx.lineTo(-15, 20 - undulate * 0.4);
      ctx.lineTo(-12, 7);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ff6e4d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(2, 4);
      ctx.moveTo(0, -4);
      ctx.lineTo(-2, 3);
      ctx.stroke();

      // Articulated toothed upper & lower jaws
      const gape = this.jawOpen * 0.44;
      ctx.save();
      ctx.translate(16, -2);
      ctx.rotate(-gape);
      ctx.fillStyle = '#5e1826';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(23, -1);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      if (this.jawOpen > 0.08) {
        ctx.fillStyle = '#f8ece6';
        ctx.beginPath();
        ctx.moveTo(5, 2);
        ctx.lineTo(7, 6);
        ctx.lineTo(9, 2);
        ctx.moveTo(11, 1.5);
        ctx.lineTo(13, 5.5);
        ctx.lineTo(15, 1.5);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(16, 3);
      ctx.rotate(gape);
      ctx.fillStyle = '#3f0e17';
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(20, 2);
      ctx.lineTo(0, 6.5);
      ctx.closePath();
      ctx.fill();
      if (this.jawOpen > 0.08) {
        ctx.fillStyle = '#f8ece6';
        ctx.beginPath();
        ctx.moveTo(6, -1.5);
        ctx.lineTo(8, -5);
        ctx.lineTo(10, -1.5);
        ctx.moveTo(12, -1);
        ctx.lineTo(14, -4.5);
        ctx.lineTo(16, -1);
        ctx.fill();
      }
      ctx.restore();

      // Fierce ember eye aura
      ctx.globalAlpha = Math.max(bodyAlpha, this.eyeAlpha);
      const eyeGlow = ctx.createRadialGradient(14, -4, 1, 14, -4, isActive ? 16 : 10);
      eyeGlow.addColorStop(0, 'rgba(255, 118, 66, 0.96)');
      eyeGlow.addColorStop(1, 'rgba(255, 60, 30, 0)');
      ctx.fillStyle = eyeGlow;
      ctx.beginPath();
      ctx.arc(14, -4, isActive ? 16 : 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isAttacking ? '#fff5c4' : '#ff643d';
      ctx.beginPath();
      ctx.arc(14, -4, 3.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // THE STALKER — Abyssal Angler Leviathan with carapace plates & bioluminescent lure
      ctx.fillStyle = '#0f2336';
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.quadraticCurveTo(-40, -16 + undulate, -50, -14 + undulate);
      ctx.lineTo(-39, 0);
      ctx.quadraticCurveTo(-40, 16 + undulate, -50, 14 + undulate);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isAttacking ? '#1d4469' : '#132a42';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 33, 15.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Armored carapace plates along spine
      ctx.fillStyle = '#1d4363';
      for (let p = -18; p <= 8; p += 12) {
        ctx.beginPath();
        ctx.ellipse(p, -10, 6.5, 3.2, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping abyssal fins
      ctx.fillStyle = '#0d1e30';
      ctx.beginPath();
      ctx.moveTo(-4, -12);
      ctx.quadraticCurveTo(-16, -24 + undulate * 0.5, -24, -14);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-4, 12);
      ctx.quadraticCurveTo(-16, 24 - undulate * 0.5, -24, 14);
      ctx.closePath();
      ctx.fill();

      // Snapping abyssal jaws + fangs
      const gape = this.jawOpen * 0.36;
      ctx.save();
      ctx.translate(18, 0);
      ctx.fillStyle = '#1b3b5c';
      ctx.beginPath();
      ctx.moveTo(-2, -9.5);
      ctx.lineTo(21, -3 - gape * 8);
      ctx.lineTo(14, 0);
      ctx.lineTo(21, 4 + gape * 8);
      ctx.lineTo(-2, 9.5);
      ctx.closePath();
      ctx.fill();

      if (this.jawOpen > 0.08) {
        ctx.fillStyle = '#d9fbff';
        ctx.beginPath();
        ctx.moveTo(4, -5);
        ctx.lineTo(7, -1);
        ctx.lineTo(10, -4.5);
        ctx.moveTo(5, 5.5);
        ctx.lineTo(8, 1.5);
        ctx.lineTo(11, 5);
        ctx.fill();
      }
      ctx.restore();

      // Bioluminescent angler esca dangling in front of snout
      const lureBob = Math.sin(time * 4.5 + this.swimPhase) * 2.5;
      const lureX = 34;
      const lureY = -11 + lureBob;
      ctx.strokeStyle = 'rgba(120, 232, 248, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, -12);
      ctx.quadraticCurveTo(26, -22, lureX, lureY);
      ctx.stroke();

      ctx.globalAlpha = Math.max(bodyAlpha, this.eyeAlpha);
      const lureGlow = ctx.createRadialGradient(lureX, lureY, 1, lureX, lureY, isActive ? 17 : 12);
      lureGlow.addColorStop(0, 'rgba(138, 250, 255, 0.95)');
      lureGlow.addColorStop(1, 'rgba(64, 200, 235, 0)');
      ctx.fillStyle = lureGlow;
      ctx.beginPath();
      ctx.arc(lureX, lureY, isActive ? 17 : 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d8ffff';
      ctx.beginPath();
      ctx.arc(lureX, lureY, 2.8, 0, Math.PI * 2);
      ctx.fill();

      const eyeGlow = ctx.createRadialGradient(16, -4, 1, 16, -4, isActive ? 15 : 10);
      eyeGlow.addColorStop(0, 'rgba(110, 244, 255, 0.92)');
      eyeGlow.addColorStop(1, 'rgba(64, 200, 235, 0)');
      ctx.fillStyle = eyeGlow;
      ctx.beginPath();
      ctx.arc(16, -4, isActive ? 15 : 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isAttacking ? '#ffffff' : '#6ff2ff';
      ctx.beginPath();
      ctx.arc(16, -4, 3.3, 0, Math.PI * 2);
      ctx.arc(9, -6, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.ai.state === AI_STATE.ALERT || this.alertPulse > 0) {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = this.role === 'hunter' ? '#ff7c5c' : '#7ef4ff';
      ctx.lineWidth = 2;
      const r = 18 + (1 - this.alertPulse) * 20;
      ctx.beginPath();
      ctx.arc(8, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Player Character (Land, Swept Collisions, Swimming, Stamina, Currents, Cosmetics)
// ---------------------------------------------------------------------------
class Player {
  constructor(x, y) {
    this.width = CONFIG.PLAYER_WIDTH;
    this.height = CONFIG.PLAYER_HEIGHT;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;

    this.grounded = false;
    this.inWater = false;
    this.standingPlatform = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.waterLeapCooldown = 0;
    this.hasCutJump = false;
    this.isWaterLeap = false;

    this.stamina = CONFIG.STAMINA_MAX;
    this.exhausted = false;
    this.activeCurrent = null;

    this.squashX = 1;
    this.squashY = 1;
    this.runCycle = 0;
    this.swimCycle = 0;
    this.swimBubbleTimer = 0;
    this.swimSoundTimer = 0.15;
    this.trailTimer = 0;
    this.landTimer = 0;
    this.blinkTimer = 2.4;

    this.climbing = false;
    this.climbTimer = 0;
    this.climbDuration = 0.22;
    this.climbStartX = x;
    this.climbStartY = y;
    this.climbTargetX = x;
    this.climbTargetY = y;
    this.climbTargetPlatform = null;

    this.caught = false;
    this.celebrating = false;
    this.deathRotation = 0;

    this.visitedLogs = new Set();
    this.maxXReached = x;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.grounded = false;
    this.inWater = false;
    this.standingPlatform = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.waterLeapCooldown = 0;
    this.hasCutJump = false;
    this.isWaterLeap = false;
    this.stamina = CONFIG.STAMINA_MAX;
    this.exhausted = false;
    this.activeCurrent = null;
    this.squashX = 1;
    this.squashY = 1;
    this.runCycle = 0;
    this.swimCycle = 0;
    this.swimBubbleTimer = 0;
    this.swimSoundTimer = 0.15;
    this.trailTimer = 0;
    this.landTimer = 0;
    this.blinkTimer = 2.4;
    this.climbing = false;
    this.climbTimer = 0;
    this.climbTargetPlatform = null;
    this.caught = false;
    this.celebrating = false;
    this.deathRotation = 0;
    this.visitedLogs.clear();
    this.maxXReached = x;
  }

  consumeStamina(amount) {
    this.stamina = Math.max(0, this.stamina - amount);
    if (this.stamina <= 0) {
      this.exhausted = true;
    }
  }

  tryStartClimb(moveDir, platforms, particles, sound) {
    if (this.grounded || this.climbing || this.caught || this.celebrating || moveDir === 0) return false;
    if (!this.inWater && this.vy < -280) return false;

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p.available) continue;
      if (p.topY < this.y - 26 || p.topY > this.y + this.height - 4) continue;

      const hittingLeftEdge =
        moveDir > 0 && Math.abs(this.x + this.width - p.x) <= 14;
      const hittingRightEdge =
        moveDir < 0 && Math.abs(this.x - (p.x + p.width)) <= 14;

      if (hittingLeftEdge || hittingRightEdge) {
        this.climbing = true;
        this.climbTimer = 0;
        this.inWater = false;
        this.vx = 0;
        this.vy = 0;
        this.facing = moveDir;
        this.climbTargetPlatform = p;
        this.climbStartX = this.x;
        this.climbStartY = this.y;
        this.climbTargetX = hittingLeftEdge ? p.x + 8 : p.x + p.width - this.width - 8;
        this.climbTargetY = p.topY - this.height;
        particles.spawnSplash(this.x + this.width * 0.5, CONFIG.WATER_Y, 0.42);
        sound.playClimb();
        return true;
      }
    }
    return false;
  }

  update(
    dt,
    input,
    platforms,
    currentZones,
    worldWidth,
    particles,
    sound,
    callbacks = {},
    surgeMult = 1,
    equippedEffect = null
  ) {
    if (this.waterLeapCooldown > 0) {
      this.waterLeapCooldown = Math.max(0, this.waterLeapCooldown - dt);
    }
    if (this.landTimer > 0) {
      this.landTimer = Math.max(0, this.landTimer - dt);
    }
    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.14) {
      this.blinkTimer = 2.4 + Math.random() * 2.2;
    }

    if (this.climbing) {
      const plat = this.climbTargetPlatform;
      if (!plat || !plat.available) {
        this.climbing = false;
        this.climbTargetPlatform = null;
      } else {
        this.climbTimer += dt;
        this.climbStartX += plat.dx;
        this.climbTargetX += plat.dx;
        const t = clamp(this.climbTimer / this.climbDuration, 0, 1);
        const easeOut = 1 - Math.pow(1 - t, 2);
        this.x = clamp(lerp(this.climbStartX, this.climbTargetX, t), 0, worldWidth - this.width);
        this.y = lerp(this.climbStartY, plat.topY - this.height, easeOut) - Math.sin(t * Math.PI) * 8;

        if (t >= 1) {
          this.climbing = false;
          this.climbTargetPlatform = null;
          this.grounded = true;
          this.inWater = false;
          this.standingPlatform = plat;
          this.y = plat.topY - this.height;
          this.vy = 0;
          this.landTimer = 0.14;
          this.squashX = 1.14;
          this.squashY = 0.88;
          plat.onPlayerLand(particles, this.x + this.width * 0.5, sound);
          if (plat.kind === 'log') {
            this.visitedLogs.add(plat.id);
          }
          if (callbacks.onPlatformLanded) {
            callbacks.onPlatformLanded(plat);
          }
        }
        if (this.x > this.maxXReached) {
          this.maxXReached = this.x;
        }
        return;
      }
    }

    if (this.grounded && this.standingPlatform && !this.standingPlatform.available) {
      this.grounded = false;
      this.standingPlatform = null;
      this.coyoteTimer = 0;
    }

    if (this.grounded && this.standingPlatform) {
      this.x += this.standingPlatform.dx;
      this.y = this.standingPlatform.topY - this.height;

      if (this.standingPlatform.kind === 'log' && this.standingPlatform.sinking) {
        this.standingPlatform.playerStandingThisFrame = true;
      }
      if (this.standingPlatform.kind === 'breaking' && this.standingPlatform.state === 'intact') {
        this.standingPlatform.startCracking(sound);
      }
    }

    const centerX = this.x + this.width * 0.5;
    this.activeCurrent = null;
    for (let i = 0; i < currentZones.length; i++) {
      if (currentZones[i].contains(centerX)) {
        this.activeCurrent = currentZones[i];
        break;
      }
    }

    const moveDir = (input.isRightHeld() ? 1 : 0) - (input.isLeftHeld() ? 1 : 0);

    if (this.grounded) {
      this.stamina = Math.min(CONFIG.STAMINA_MAX, this.stamina + CONFIG.STAMINA_REGEN_RATE * dt);
      if (this.exhausted && this.stamina >= CONFIG.STAMINA_RECOVER_THRESHOLD) {
        this.exhausted = false;
      }
    } else if (this.inWater) {
      const baseDrain = moveDir !== 0 ? CONFIG.STAMINA_SWIM_DRAIN : CONFIG.STAMINA_TREAD_DRAIN;
      const activeForce = this.activeCurrent ? this.activeCurrent.forceX * surgeMult : 0;
      const currentDrain = Math.abs(activeForce) >= 85 ? CONFIG.STAMINA_CURRENT_EXTRA_DRAIN : 0;
      this.consumeStamina((baseDrain + currentDrain) * dt);
    }

    const swimMult = this.exhausted
      ? CONFIG.EXHAUSTED_SWIM_MULT
      : this.stamina <= CONFIG.STAMINA_LOW_THRESHOLD
        ? CONFIG.LOW_STAMINA_SWIM_MULT
        : 1;
    const landMult = this.exhausted ? CONFIG.EXHAUSTED_LAND_MULT : 1;

    if (moveDir !== 0) {
      this.facing = moveDir;
      const maxSpd = this.inWater ? CONFIG.SWIM_SPEED * swimMult : CONFIG.MOVE_SPEED * landMult;
      const accel = this.inWater
        ? CONFIG.SWIM_ACCEL
        : this.grounded
          ? CONFIG.GROUND_ACCEL
          : CONFIG.AIR_ACCEL;
      const targetVx = moveDir * maxSpd;
      if (this.vx < targetVx) {
        this.vx = Math.min(targetVx, this.vx + accel * dt);
      } else if (this.vx > targetVx) {
        this.vx = Math.max(targetVx, this.vx - accel * dt);
      }
    } else {
      const decel = this.inWater
        ? CONFIG.SWIM_DRAG
        : this.grounded
          ? CONFIG.GROUND_DECEL
          : CONFIG.AIR_DECEL;
      if (this.vx > 0) {
        this.vx = Math.max(0, this.vx - decel * dt);
      } else if (this.vx < 0) {
        this.vx = Math.min(0, this.vx + decel * dt);
      }
    }

    const currentDriftVx = this.inWater && this.activeCurrent ? this.activeCurrent.forceX * surgeMult : 0;

    if (input.jumpJustPressed) {
      this.jumpBufferTimer = CONFIG.JUMP_BUFFER_TIME;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.grounded) {
      this.coyoteTimer = CONFIG.COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      if (this.grounded || this.coyoteTimer > 0) {
        this.vy = CONFIG.JUMP_VELOCITY;
        this.grounded = false;
        this.standingPlatform = null;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.hasCutJump = false;
        this.isWaterLeap = false;
        this.landTimer = 0;
        this.consumeStamina(CONFIG.STAMINA_JUMP_COST);
        this.squashX = 0.8;
        this.squashY = 1.24;
        particles.spawnCosmeticTrail(this.x + this.width * 0.5, this.y + this.height - 6, equippedEffect, 5);
        sound.playJump();
      } else if (this.inWater && this.waterLeapCooldown <= 0) {
        this.vy = this.exhausted
          ? CONFIG.EXHAUSTED_WATER_JUMP_VELOCITY
          : CONFIG.WATER_JUMP_VELOCITY;
        this.inWater = false;
        this.waterLeapCooldown = CONFIG.WATER_LEAP_COOLDOWN;
        this.jumpBufferTimer = 0;
        this.hasCutJump = false;
        this.isWaterLeap = true;
        this.consumeStamina(CONFIG.STAMINA_WATER_LEAP_COST);
        this.squashX = 0.82;
        this.squashY = 1.22;
        particles.spawnSplash(this.x + this.width * 0.5, CONFIG.WATER_Y, 0.72);
        particles.spawnCosmeticTrail(this.x + this.width * 0.5, this.y + this.height * 0.5, equippedEffect, 6);
        sound.playJump();
      }
    }

    if (input.jumpJustReleased && !this.isWaterLeap && this.vy < -170 && !this.hasCutJump) {
      this.vy *= CONFIG.JUMP_CUT_MULTIPLIER;
      this.hasCutJump = true;
    }

    const effectiveVx = this.vx + currentDriftVx;
    const totalDx = Math.abs(effectiveVx * dt);
    const totalDy = Math.abs(this.vy * dt);
    const steps = Math.max(1, Math.ceil(Math.max(totalDx, totalDy) / CONFIG.MAX_SUBSTEP_MOVE));
    const subDt = dt / steps;

    for (let s = 0; s < steps; s++) {
      const prevBottom = this.y + this.height;

      this.x += effectiveVx * subDt;
      this.x = clamp(this.x, 0, worldWidth - this.width);

      if (this.grounded && this.standingPlatform) {
        const plat = this.standingPlatform;
        const stillOverlapping =
          plat.available &&
          this.x + this.width - CONFIG.EDGE_FORGIVENESS > plat.x &&
          this.x + CONFIG.EDGE_FORGIVENESS < plat.x + plat.width;

        if (stillOverlapping) {
          this.y = plat.topY - this.height;
          this.vy = 0;
        } else {
          this.grounded = false;
          this.standingPlatform = null;
        }
      }

      if (!this.grounded) {
        if (this.inWater) {
          const targetTopY = CONFIG.WATER_SURFACE_SWIM_Y - this.height;
          const depthError = this.y - targetTopY;
          this.vy += (-depthError * 14.5 - this.vy * CONFIG.WATER_VERTICAL_DAMPING) * subDt;
          this.vy = clamp(this.vy, -360, 280);
          this.y += this.vy * subDt;
          this.y = Math.min(this.y, CONFIG.RIVER_FLOOR_Y - this.height);
        } else {
          this.vy = Math.min(CONFIG.MAX_FALL_SPEED, this.vy + CONFIG.GRAVITY * subDt);
          this.y += this.vy * subDt;
        }

        if (this.tryStartClimb(moveDir, platforms, particles, sound)) {
          break;
        }

        const newBottom = this.y + this.height;

        if (!this.inWater && this.vy > 0 && newBottom >= CONFIG.WATER_Y + 14) {
          this.inWater = true;
          this.vy *= 0.34;
          particles.spawnSplash(this.x + this.width * 0.5, CONFIG.WATER_Y, 1.05);
          sound.playSplash();
          if (callbacks.onWaterEnter) {
            callbacks.onWaterEnter();
          }
        }

        if (this.vy >= 0) {
          let landedPlatform = null;
          let bestTopY = Infinity;

          for (let i = 0; i < platforms.length; i++) {
            const p = platforms[i];
            if (!p.available) continue;

            const horizOverlap =
              this.x + this.width - CONFIG.EDGE_FORGIVENESS > p.x &&
              this.x + CONFIG.EDGE_FORGIVENESS < p.x + p.width;

            if (!horizOverlap) continue;

            const crossedSurface =
              prevBottom <= p.prevTopY + CONFIG.LAND_SNAP_TOLERANCE &&
              newBottom >= p.topY;

            if (crossedSurface && p.topY < bestTopY) {
              bestTopY = p.topY;
              landedPlatform = p;
            }
          }

          if (landedPlatform) {
            const impactSpeed = this.vy;
            this.y = landedPlatform.topY - this.height;
            this.vy = 0;
            this.grounded = true;
            this.inWater = false;
            this.standingPlatform = landedPlatform;

            if (impactSpeed > 120) {
              this.squashX = 1.2;
              this.squashY = 0.82;
              this.landTimer = 0.16;
              landedPlatform.onPlayerLand(particles, this.x + this.width * 0.5, sound);
              particles.spawnCosmeticTrail(this.x + this.width * 0.5, this.y + this.height, equippedEffect, 4);
              sound.playLand(landedPlatform.kind !== 'bank');
            } else if (landedPlatform.kind === 'breaking') {
              landedPlatform.startCracking(sound);
            }

            if (landedPlatform.kind === 'log') {
              this.visitedLogs.add(landedPlatform.id);
            }

            if (callbacks.onPlatformLanded) {
              callbacks.onPlatformLanded(landedPlatform);
            }
          }
        }
      }
    }

    if (this.x > this.maxXReached) {
      this.maxXReached = this.x;
    }

    this.squashX = lerp(this.squashX, 1, Math.min(1, dt * 14));
    this.squashY = lerp(this.squashY, 1, Math.min(1, dt * 14));

    if (equippedEffect && equippedEffect.id !== 'effect_splash' && (!this.grounded || Math.abs(this.vx) > 65)) {
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = 0.08;
        particles.spawnCosmeticTrail(this.x + this.width * 0.5, this.y + this.height * 0.6, equippedEffect, 1);
      }
    }

    if (this.inWater) {
      this.swimCycle += dt * (4.2 + Math.abs(this.vx) * 0.035);
      this.swimBubbleTimer -= dt;
      if (this.swimBubbleTimer <= 0) {
        this.swimBubbleTimer = Math.abs(this.vx) > 25 ? 0.16 : 0.36;
        particles.spawnBubble(this.x + this.width * 0.5, this.y + this.height * 0.65, 2.6);
      }
      if (Math.abs(this.vx) > 25) {
        this.swimSoundTimer -= dt;
        if (this.swimSoundTimer <= 0) {
          this.swimSoundTimer = 0.42;
          sound.playSwimStroke();
        }
      } else {
        this.swimSoundTimer = 0.12;
      }
    } else if (this.grounded && Math.abs(this.vx) > 20) {
      this.runCycle += dt * (Math.abs(this.vx) / 36);
    } else if (this.grounded) {
      this.runCycle = 0;
    }
  }

  getAnimState() {
    if (this.caught) return 'death';
    if (this.climbing) return 'climb';
    if (this.inWater) return 'swim';
    if (!this.grounded) return this.vy < 0 ? 'jump' : 'fall';
    if (this.landTimer > 0) return 'land';
    if (Math.abs(this.vx) > 20) return 'run';
    return 'idle';
  }

  render(ctx, cameraX, time, cosmetics = null) {
    const skin = cosmetics?.skin || COSMETICS_CATALOG.skin[0];
    const outfit = cosmetics?.outfit || COSMETICS_CATALOG.outfit[0];
    const animState = this.getAnimState();

    const footX = this.x + this.width * 0.5 - cameraX;
    const celebrateHop = this.celebrating ? -Math.abs(Math.sin(time * 9)) * 16 : 0;
    const footY = this.y + this.height + celebrateHop;

    ctx.save();
    ctx.translate(footX, footY);
    if (animState === 'death') {
      ctx.translate(0, -24);
      ctx.rotate(this.deathRotation);
      ctx.translate(0, 24);
    }
    ctx.scale(this.facing * this.squashX, this.squashY);

    // Body lean & bounce per animation state
    let bodyTilt = 0;
    let bodyOffsetY = 0;
    if (animState === 'idle') {
      bodyOffsetY = Math.sin(time * 4) * 1.3;
    } else if (animState === 'run') {
      bodyTilt = 0.09;
      bodyOffsetY = -Math.abs(Math.sin(this.runCycle)) * 2.2;
    } else if (animState === 'swim') {
      bodyTilt = Math.abs(this.vx) > 22 ? 0.24 : 0.06;
      bodyOffsetY = Math.sin(this.swimCycle) * 1.8;
    } else if (animState === 'climb') {
      bodyTilt = 0.22;
      bodyOffsetY = 2;
    } else if (animState === 'land') {
      bodyTilt = 0.08;
      bodyOffsetY = 3.5;
    } else if (animState === 'jump') {
      bodyTilt = -0.05;
    } else if (animState === 'fall') {
      bodyTilt = 0.07;
    }

    ctx.rotate(bodyTilt);

    const stride =
      animState === 'run'
        ? Math.sin(this.runCycle)
        : animState === 'swim'
          ? Math.sin(this.swimCycle) * 0.72
          : 0;

    let backLegAngle = -stride * 0.6;
    let frontLegAngle = stride * 0.6;
    let frontArmAngle = -stride * 0.55;
    let backArmAngle = stride * 0.5;

    if (animState === 'idle') {
      frontArmAngle = Math.sin(time * 2.6) * 0.08;
      backArmAngle = -frontArmAngle;
    } else if (animState === 'jump') {
      backLegAngle = 0.45;
      frontLegAngle = -0.68;
      frontArmAngle = -2.05;
      backArmAngle = -1.45;
    } else if (animState === 'fall') {
      backLegAngle = 0.3;
      frontLegAngle = -0.22;
      frontArmAngle = -0.95 + Math.sin(time * 16) * 0.14;
      backArmAngle = 0.65;
    } else if (animState === 'land') {
      backLegAngle = 0.48;
      frontLegAngle = -0.45;
      frontArmAngle = -0.55;
      backArmAngle = 0.45;
    } else if (animState === 'swim') {
      frontArmAngle = -0.85 + Math.sin(this.swimCycle) * 0.95;
      backArmAngle = -0.85 - Math.sin(this.swimCycle) * 0.95;
    } else if (animState === 'climb') {
      const scramble = Math.sin((this.climbTimer / this.climbDuration) * Math.PI * 2);
      backLegAngle = -0.65 + scramble * 0.35;
      frontLegAngle = -0.95 - scramble * 0.35;
      frontArmAngle = -2.15 + scramble * 0.4;
      backArmAngle = -1.85 - scramble * 0.4;
    } else if (animState === 'death') {
      backLegAngle = Math.sin(time * 22) * 0.7;
      frontLegAngle = -backLegAngle;
      frontArmAngle = -2.3 + Math.sin(time * 20) * 0.5;
      backArmAngle = 1.9;
    }

    if (this.celebrating) {
      frontArmAngle = -2.4 + Math.sin(time * 14) * 0.3;
    }

    // Back arm (depth layer behind pack/torso)
    ctx.save();
    ctx.translate(-3, -33 + bodyOffsetY);
    ctx.rotate(backArmAngle);
    ctx.fillStyle = outfit.sleeve;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.roundRect(-2.5, 0, 5, 13, 2.5);
    ctx.fill();
    ctx.fillStyle = skin.skinColor;
    ctx.beginPath();
    ctx.arc(0, 13, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Back leg
    ctx.save();
    ctx.translate(-3, -16 + bodyOffsetY * 0.5);
    ctx.rotate(backLegAngle);
    ctx.fillStyle = '#253947';
    ctx.beginPath();
    ctx.roundRect(-3.5, 0, 7, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#4a311e';
    ctx.beginPath();
    ctx.roundRect(-4, 11, 9, 5, 2);
    ctx.fill();
    ctx.restore();

    // Backpack with strap detail
    ctx.fillStyle = outfit.pack;
    ctx.beginPath();
    ctx.roundRect(-14, -36 + bodyOffsetY, 9, 17, 3);
    ctx.fill();
    ctx.fillStyle = outfit.packTrim;
    ctx.fillRect(-13, -34 + bodyOffsetY, 7, 4);

    // Front leg
    ctx.save();
    ctx.translate(3, -16 + bodyOffsetY * 0.5);
    ctx.rotate(frontLegAngle);
    ctx.fillStyle = outfit.pants;
    ctx.beginPath();
    ctx.roundRect(-3.5, 0, 7, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#5c3d24';
    ctx.beginPath();
    ctx.roundRect(-4, 11, 10, 5, 2);
    ctx.fill();
    ctx.restore();

    // Torso
    ctx.fillStyle = this.exhausted ? '#4e6f6e' : outfit.tunic;
    ctx.beginPath();
    ctx.roundRect(-9, -37 + bodyOffsetY, 18, 22, 5);
    ctx.fill();

    ctx.fillStyle = this.exhausted ? '#688c8b' : outfit.tunicHighlight;
    ctx.fillRect(-6, -36 + bodyOffsetY, 12, 5);

    // Belt + buckle
    ctx.fillStyle = '#3b2513';
    ctx.fillRect(-9, -20 + bodyOffsetY, 18, 3);
    ctx.fillStyle = '#e5b857';
    ctx.fillRect(1, -20 + bodyOffsetY, 4, 3);

    // Front arm
    ctx.save();
    ctx.translate(1, -33 + bodyOffsetY);
    ctx.rotate(frontArmAngle);
    ctx.fillStyle = outfit.sleeve;
    ctx.beginPath();
    ctx.roundRect(-3, 0, 6, 14, 3);
    ctx.fill();
    ctx.fillStyle = skin.skinColor;
    ctx.beginPath();
    ctx.arc(0, 14, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head
    ctx.fillStyle = skin.skinColor;
    ctx.beginPath();
    ctx.arc(0, -44 + bodyOffsetY, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Hair / Hood
    ctx.fillStyle = skin.hairColor;
    ctx.beginPath();
    ctx.arc(-1, -46 + bodyOffsetY, 8.2, Math.PI, Math.PI * 2);
    ctx.fill();

    // Headband & dynamic scarf tails
    ctx.fillStyle = outfit.headband;
    ctx.fillRect(-8.5, -48 + bodyOffsetY, 17, 3.5);
    const tailAmp = Math.abs(this.vx) > 40 ? 4.2 : 2.2;
    const tailWave = Math.sin(time * 11 + this.x * 0.05) * tailAmp;
    ctx.beginPath();
    ctx.moveTo(-8, -47 + bodyOffsetY);
    ctx.lineTo(-17, -45 + tailWave + bodyOffsetY);
    ctx.lineTo(-15, -41 + tailWave + bodyOffsetY);
    ctx.closePath();
    ctx.fill();

    // Expressive eye (blinks during idle, wide when caught)
    ctx.fillStyle = skin.eyeColor;
    if (animState === 'idle' && this.blinkTimer < 0) {
      ctx.fillRect(2.5, -44.5 + bodyOffsetY, 3.2, 1.2);
    } else {
      ctx.beginPath();
      ctx.arc(4, -44 + bodyOffsetY, animState === 'death' ? 2.2 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Atmospheric Stage Themes & River World Generator
// ---------------------------------------------------------------------------
function getStageTheme(stageNum) {
  if (stageNum === 1) {
    return {
      skyTop: '#649cb0',
      skyMid: '#b5d6de',
      skyHorizon: '#f2dab9',
      sunCore: 'rgba(255, 246, 214, 0.96)',
      sunHalo: 'rgba(255, 224, 158, 0.46)',
      farHill: '#4c7378',
      nearRidge: '#254a4d',
      waterBack: '#156a78',
      rainIntensity: 0,
      lightning: false,
    };
  }
  if (stageNum === 2) {
    return {
      skyTop: '#4f8da8',
      skyMid: '#98cad8',
      skyHorizon: '#e9dfc2',
      sunCore: 'rgba(255, 244, 200, 0.95)',
      sunHalo: 'rgba(255, 214, 140, 0.42)',
      farHill: '#426c75',
      nearRidge: '#1e4449',
      waterBack: '#146777',
      rainIntensity: 0,
      lightning: false,
    };
  }
  if (stageNum === 3) {
    return {
      skyTop: '#496374',
      skyMid: '#7d9aa8',
      skyHorizon: '#cbb79f',
      sunCore: 'rgba(255, 228, 178, 0.72)',
      sunHalo: 'rgba(245, 198, 134, 0.3)',
      farHill: '#39555e',
      nearRidge: '#1b383d',
      waterBack: '#135a68',
      rainIntensity: 0.36,
      lightning: false,
    };
  }
  if (stageNum === 4) {
    return {
      skyTop: '#26384d',
      skyMid: '#5a637a',
      skyHorizon: '#d98f66',
      sunCore: 'rgba(255, 194, 132, 0.85)',
      sunHalo: 'rgba(240, 128, 86, 0.35)',
      farHill: '#2d3f4d',
      nearRidge: '#172933',
      waterBack: '#114d5c',
      rainIntensity: 0.16,
      lightning: false,
    };
  }
  if (stageNum === 5) {
    return {
      skyTop: '#1b2b3a',
      skyMid: '#374d5e',
      skyHorizon: '#687f8c',
      sunCore: 'rgba(208, 228, 244, 0.55)',
      sunHalo: 'rgba(148, 194, 224, 0.25)',
      farHill: '#223540',
      nearRidge: '#122229',
      waterBack: '#0e4857',
      rainIntensity: 0.85,
      lightning: true,
    };
  }
  return {
    skyTop: '#132030',
    skyMid: '#243c4f',
    skyHorizon: '#486b7a',
    sunCore: 'rgba(196, 234, 250, 0.65)',
    sunHalo: 'rgba(110, 200, 232, 0.28)',
    farHill: '#1a2d38',
    nearRidge: '#0f1f26',
    waterBack: '#0c4352',
    rainIntensity: 0.62,
    lightning: true,
  };
}

class RiverWorld {
  constructor() {
    this.stage = 1;
    this.levelConfig = getLevelConfig(1);
    this.theme = getStageTheme(1);
    this.worldWidth = 2650;
    this.westBankWidth = 220;
    this.eastBankX = 2388;
    this.platforms = [];
    this.currentZones = [];
    this.coins = [];
    this.monsters = [];
    this.clouds = this.createClouds();
    this.sparkles = this.createSparkles();
    this.debris = this.createDebris();
    this.kelp = this.createKelp();
    this.pebbles = this.createPebbles();
    this.lightningAlpha = 0;
    this.lightningTimer = 4.5;
  }

  createClouds() {
    return [
      { x: 180, y: 92, w: 135, speed: 12 },
      { x: 540, y: 66, w: 180, speed: 9 },
      { x: 960, y: 112, w: 150, speed: 14 },
      { x: 1480, y: 78, w: 190, speed: 10 },
      { x: 1980, y: 102, w: 145, speed: 13 },
      { x: 2520, y: 82, w: 170, speed: 11 },
    ];
  }

  createSparkles() {
    const items = [];
    for (let i = 0; i < 54; i++) {
      items.push({
        x: Math.random() * 4400,
        y: CONFIG.WATER_Y + 14 + Math.random() * 95,
        phase: Math.random() * Math.PI * 2,
        len: 10 + Math.random() * 22,
      });
    }
    return items;
  }

  createDebris() {
    const items = [];
    const kinds = ['leaf', 'twig', 'foam'];
    for (let i = 0; i < 36; i++) {
      items.push({
        kind: kinds[i % kinds.length],
        x: Math.random() * 4200,
        yOffset: 2 + Math.random() * 8,
        speed: 14 + Math.random() * 18,
        size: 5 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return items;
  }

  createKelp() {
    const items = [];
    for (let x = 260; x < 4200; x += 135) {
      items.push({
        x: x + ((x * 7) % 45),
        height: 34 + ((x * 11) % 36),
        phase: (x * 0.03) % (Math.PI * 2),
      });
    }
    return items;
  }

  createPebbles() {
    const items = [];
    for (let x = 140; x < 4400; x += 68) {
      items.push({
        x: x + ((x * 13) % 24),
        rx: 7 + ((x * 5) % 8),
        ry: 3.5 + ((x * 3) % 3),
      });
    }
    return items;
  }

  resetDynamicHazards() {
    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      if (typeof p.resetHazardState === 'function') {
        p.resetHazardState();
      }
    }
    for (let i = 0; i < this.monsters.length; i++) {
      this.monsters[i].ai.resetToPatrol();
    }
  }

  setSurgeActive(active) {
    for (let i = 0; i < this.monsters.length; i++) {
      this.monsters[i].ai.surgeActive = active;
    }
  }

  buildStage(stageNum) {
    this.stage = stageNum;
    this.levelConfig = getLevelConfig(stageNum);
    this.theme = getStageTheme(stageNum);
    this.lightningAlpha = 0;
    this.lightningTimer = 4.5;
    this.platforms = [];
    this.currentZones = [];
    this.coins = [];
    this.monsters = [];

    const westBank = new ShoreBank({
      x: 0,
      width: this.westBankWidth,
      topY: 530,
      side: 'west',
    });
    this.platforms.push(westBank);

    if (stageNum === 1) {
      // LEVEL 1: The Beginning — Stationary logs, slow monsters, wide gaps, tutorial gameplay
      this.eastBankX = 2388;
      this.worldWidth = 2650;

      this.platforms.push(
        new FloatingLog({ id: 1, x: 342, width: 158, baseY: 534, bobPhase: 0.2 }),
        new FloatingLog({ id: 2, x: 632, width: 152, baseY: 522, bobPhase: 1.1 }),
        new FloatingLog({ id: 3, x: 924, width: 148, baseY: 530, bobPhase: 2.0 }),
        new CheckpointDock({ id: 'cp-1', x: 1206, width: 160, topY: 518, label: 'Mid-River Pier' }),
        new FloatingLog({ id: 4, x: 1506, width: 152, baseY: 526, bobPhase: 0.7 }),
        new FloatingLog({ id: 5, x: 1802, width: 148, baseY: 516, bobPhase: 1.8 }),
        new FloatingLog({ id: 6, x: 2096, width: 150, baseY: 526, bobPhase: 2.9 })
      );

      [
        [420, 476],
        [566, 464],
        [708, 464],
        [998, 470],
        [1582, 466],
        [1876, 456],
        [2170, 466],
        [2315, 458],
      ].forEach(([cx, cy], idx) => this.coins.push(new Coin({ id: idx + 1, x: cx, y: cy })));
    } else if (stageNum === 2) {
      // LEVEL 2: Moving Waters — Moving logs, increased jump difficulty, mild current, faster monsters
      this.eastBankX = 2770;
      this.worldWidth = 3030;

      this.currentZones.push(
        new CurrentZone({
          id: 1,
          minX: 560,
          maxX: 1280,
          forceX: 68,
          label: 'Downstream Current',
        })
      );

      this.platforms.push(
        new FloatingLog({ id: 1, x: 340, width: 138, baseY: 534, bobPhase: 0.3 }),
        new FloatingLog({
          id: 2,
          x: 615,
          width: 134,
          baseY: 520,
          moving: true,
          minX: 590,
          maxX: 740,
          speed: 96,
          dir: 1,
          bobPhase: 1.4,
        }),
        new FloatingLog({
          id: 3,
          x: 1110,
          width: 130,
          baseY: 504,
          moving: true,
          minX: 980,
          maxX: 1140,
          speed: 112,
          dir: -1,
          bobPhase: 2.2,
        }),
        new CheckpointDock({ id: 'cp-2', x: 1390, width: 155, topY: 516, label: 'Moving Waters Pier' }),
        new FloatingLog({
          id: 4,
          x: 1690,
          width: 126,
          baseY: 530,
          moving: true,
          minX: 1665,
          maxX: 1845,
          speed: 122,
          dir: 1,
          bobPhase: 0.8,
        }),
        new FloatingLog({ id: 5, x: 2095, width: 124, baseY: 508, bobPhase: 1.9 }),
        new FloatingLog({
          id: 6,
          x: 2490,
          width: 126,
          baseY: 522,
          moving: true,
          minX: 2340,
          maxX: 2520,
          speed: 134,
          dir: -1,
          bobPhase: 3.1,
        })
      );

      [
        [409, 476],
        [720, 460],
        [1115, 444],
        [1790, 470],
        [2157, 450],
        [2490, 462],
        [2695, 456],
      ].forEach(([cx, cy], idx) => this.coins.push(new Coin({ id: idx + 1, x: cx, y: cy })));
    } else if (stageNum === 3) {
      // LEVEL 3: Sinking Danger — Sinking logs, breaking platforms, challenging jumps
      this.eastBankX = 2968;
      this.worldWidth = 3230;

      this.platforms.push(
        new FloatingLog({ id: 1, x: 345, width: 132, baseY: 530, bobPhase: 0.4 }),
        new FloatingLog({ id: 2, x: 608, width: 128, baseY: 514, sinking: true, bobPhase: 1.2 }),
        new BreakingPlatform({ id: 3, x: 874, width: 112, baseY: 500, breakDelay: 1.04 }),
        new FloatingLog({ id: 4, x: 1124, width: 124, baseY: 522, sinking: true, bobPhase: 2.1 }),
        new CheckpointDock({ id: 'cp-3', x: 1392, width: 155, topY: 516, label: 'Timber Shoals Pier' }),
        new BreakingPlatform({ id: 5, x: 1686, width: 108, baseY: 506, breakDelay: 0.98 }),
        new FloatingLog({ id: 6, x: 1936, width: 122, baseY: 526, sinking: true, bobPhase: 0.9 }),
        new BreakingPlatform({ id: 7, x: 2202, width: 108, baseY: 510, breakDelay: 0.95 }),
        new FloatingLog({ id: 8, x: 2456, width: 120, baseY: 520, sinking: true, bobPhase: 2.8 }),
        new BreakingPlatform({ id: 9, x: 2718, width: 108, baseY: 508, breakDelay: 0.95 })
      );

      [
        [411, 472],
        [672, 456],
        [930, 442],
        [1186, 464],
        [1740, 448],
        [1997, 468],
        [2256, 452],
        [2516, 462],
        [2772, 450],
      ].forEach(([cx, cy], idx) => this.coins.push(new Coin({ id: idx + 1, x: cx, y: cy })));
    } else if (stageNum === 4) {
      // LEVEL 4: The Hunt — Aggressive AI, fewer safe zones, narrow escape routes
      this.eastBankX = 2958;
      this.worldWidth = 3220;

      this.currentZones.push(
        new CurrentZone({
          id: 1,
          minX: 1680,
          maxX: 2560,
          forceX: -84,
          label: 'Predator Headwind',
        })
      );

      this.platforms.push(
        new BreakingPlatform({ id: 1, x: 356, width: 106, baseY: 524, breakDelay: 0.94 }),
        new FloatingLog({
          id: 2,
          x: 610,
          width: 114,
          baseY: 510,
          moving: true,
          minX: 594,
          maxX: 688,
          speed: 118,
          dir: 1,
          bobPhase: 0.6,
        }),
        new FloatingLog({ id: 3, x: 942, width: 112, baseY: 528, sinking: true, bobPhase: 1.7 }),
        new BreakingPlatform({ id: 4, x: 1196, width: 100, baseY: 506, breakDelay: 0.9 }),
        new CheckpointDock({ id: 'cp-4', x: 1446, width: 145, topY: 516, label: 'Hunter Gorge Pier' }),
        new FloatingLog({ id: 5, x: 1738, width: 110, baseY: 526, sinking: true, bobPhase: 2.4 }),
        new FloatingLog({
          id: 6,
          x: 2080,
          width: 112,
          baseY: 504,
          moving: true,
          minX: 1986,
          maxX: 2110,
          speed: 134,
          dir: -1,
          bobPhase: 1.2,
        }),
        new BreakingPlatform({ id: 7, x: 2362, width: 98, baseY: 518, breakDelay: 0.88 }),
        new FloatingLog({ id: 8, x: 2608, width: 108, baseY: 506, sinking: true, bobPhase: 3.1 })
      );

      this.eastBankX = 2864;
      this.worldWidth = 3126;

      [
        [409, 466],
        [680, 452],
        [998, 470],
        [1246, 448],
        [1793, 468],
        [2085, 446],
        [2411, 460],
        [2662, 448],
      ].forEach(([cx, cy], idx) => this.coins.push(new Coin({ id: idx + 1, x: cx, y: cy })));
    } else if (stageNum === 5) {
      // LEVEL 5: The Dangerous River — Strong currents, moving+sinking+breaking platforms, aggressive predators
      this.eastBankX = 3356;
      this.worldWidth = 3620;

      this.currentZones.push(
        new CurrentZone({
          id: 1,
          minX: 540,
          maxX: 1480,
          forceX: 112,
          label: 'Strong Downstream Surge',
        }),
        new CurrentZone({
          id: 2,
          minX: 1800,
          maxX: 3200,
          forceX: -124,
          label: 'Strong Headwind Current',
        })
      );

      this.platforms.push(
        new FloatingLog({ id: 1, x: 355, width: 118, baseY: 528, sinking: true, bobPhase: 0.5 }),
        new FloatingLog({
          id: 2,
          x: 620,
          width: 116,
          baseY: 514,
          moving: true,
          minX: 604,
          maxX: 704,
          speed: 130,
          dir: 1,
          bobPhase: 1.5,
        }),
        new BreakingPlatform({ id: 3, x: 960, width: 100, baseY: 498, breakDelay: 0.88 }),
        new FloatingLog({
          id: 4,
          x: 1210,
          width: 116,
          baseY: 520,
          moving: true,
          sinking: true,
          minX: 1192,
          maxX: 1286,
          speed: 104,
          dir: 1,
          bobPhase: 2.3,
        }),
        new CheckpointDock({ id: 'cp-5', x: 1542, width: 145, topY: 516, label: 'Rapids Refuge Pier' }),
        new BreakingPlatform({ id: 5, x: 1830, width: 98, baseY: 504, breakDelay: 0.84 }),
        new FloatingLog({
          id: 6,
          x: 2120,
          width: 114,
          baseY: 524,
          moving: true,
          minX: 2064,
          maxX: 2180,
          speed: 142,
          dir: -1,
          bobPhase: 0.9,
        }),
        new FloatingLog({ id: 7, x: 2436, width: 114, baseY: 506, sinking: true, bobPhase: 2.0 }),
        new FloatingLog({
          id: 8,
          x: 2704,
          width: 116,
          baseY: 520,
          moving: true,
          sinking: true,
          minX: 2682,
          maxX: 2772,
          speed: 108,
          dir: -1,
          bobPhase: 3.1,
        }),
        new BreakingPlatform({ id: 9, x: 3030, width: 98, baseY: 506, breakDelay: 0.84 })
      );

      [
        [414, 470],
        [700, 456],
        [1010, 440],
        [1285, 462],
        [1879, 446],
        [2160, 466],
        [2493, 448],
        [2760, 462],
        [3079, 448],
      ].forEach(([cx, cy], idx) => this.coins.push(new Coin({ id: idx + 1, x: cx, y: cy })));
    } else {
      // LEVEL 6+: Endless Survival — Procedural arrangements, randomized hazards, completable gaps
      const extraWidth = Math.min((stageNum - 5) * 260, 1300);
      const targetRiverEnd = 3350 + extraWidth;
      const midpointX = (this.westBankWidth + targetRiverEnd) * 0.5;

      let cursorX = this.westBankWidth;
      let prevY = 530;
      let itemId = 1;
      let coinId = 1;
      let checkpointPlaced = false;

      this.currentZones.push(
        new CurrentZone({
          id: 1,
          minX: 600,
          maxX: Math.min(midpointX - 100, 1450),
          forceX: 98 + Math.min(48, (stageNum - 5) * 8),
          label: 'Strong Downstream Surge',
        }),
        new CurrentZone({
          id: 2,
          minX: midpointX + 160,
          maxX: targetRiverEnd - 240,
          forceX: -(106 + Math.min(54, (stageNum - 5) * 9)),
          label: 'Strong Headwind Current',
        })
      );

      while (cursorX < targetRiverEnd - 220) {
        if (!checkpointPlaced && cursorX >= midpointX - 130) {
          const cpX = cursorX + 125;
          this.platforms.push(
            new CheckpointDock({
              id: `cp-${stageNum}`,
              x: cpX,
              width: 145,
              topY: 516,
              label: `Sector ${stageNum - 5} Pier`,
            })
          );
          cursorX = cpX + 145;
          prevY = 516;
          checkpointPlaced = true;
          continue;
        }

        // Guarantee every gap stays within safe reachable jump distance (112..148px)
        const gap = 112 + Math.random() * 36;
        const nextY = clamp(prevY + (Math.random() - 0.5) * 48, 490, 540);
        const roll = Math.random();

        if (roll < 0.28) {
          const width = clamp(122 - (stageNum - 5) * 2, 100, 124);
          const alsoSinks = Math.random() < 0.28;
          const travelSpan = alsoSinks ? 50 + Math.random() * 25 : 70 + Math.random() * 40;
          const minX = cursorX + Math.min(gap, 124);
          const maxX = minX + travelSpan;
          const speed = clamp(120 + (stageNum - 5) * 7 + Math.random() * 16, 115, 185);
          const dir = itemId % 2 === 0 ? 1 : -1;
          this.platforms.push(
            new FloatingLog({
              id: itemId,
              x: dir === 1 ? minX + 8 : maxX - 8,
              width,
              baseY: nextY,
              moving: true,
              sinking: alsoSinks,
              minX,
              maxX,
              speed,
              dir,
              bobPhase: itemId * 0.8,
            })
          );
          this.coins.push(new Coin({ id: coinId++, x: (minX + maxX) * 0.5 + width * 0.5, y: nextY - 58 }));
          cursorX = maxX + width;
        } else if (roll < 0.62) {
          const width = clamp(118 - (stageNum - 5) * 2, 96, 120);
          const x = cursorX + gap;
          this.platforms.push(
            new FloatingLog({
              id: itemId,
              x,
              width,
              baseY: nextY,
              sinking: true,
              bobPhase: itemId * 1.1,
            })
          );
          this.coins.push(new Coin({ id: coinId++, x: x + width * 0.5, y: nextY - 56 }));
          cursorX = x + width;
        } else if (roll < 0.9) {
          const width = 100;
          const x = cursorX + gap;
          this.platforms.push(
            new BreakingPlatform({
              id: itemId,
              x,
              width,
              baseY: nextY,
              breakDelay: Math.max(0.76, 0.92 - (stageNum - 6) * 0.03),
            })
          );
          this.coins.push(new Coin({ id: coinId++, x: x + width * 0.5, y: nextY - 56 }));
          cursorX = x + width;
        } else {
          const width = 122;
          const x = cursorX + gap;
          this.platforms.push(
            new FloatingLog({
              id: itemId,
              x,
              width,
              baseY: nextY,
              bobPhase: itemId * 0.7,
            })
          );
          cursorX = x + width;
        }

        prevY = nextY;
        itemId += 1;
      }

      this.eastBankX = cursorX + 132;
      this.worldWidth = this.eastBankX + 260;
    }

    const eastBank = new ShoreBank({
      x: this.eastBankX,
      width: this.worldWidth - this.eastBankX,
      topY: 520,
      side: 'east',
    });
    this.platforms.push(eastBank);

    const riverMidX = (this.westBankWidth + this.eastBankX) * 0.5;
    this.monsters.push(
      new Monster({
        id: 'hunter',
        role: 'hunter',
        level: stageNum,
        speedMult: this.levelConfig.monsterSpeedMult,
        aggression: this.levelConfig.aggression,
        patrolZone: {
          minX: this.westBankWidth + 140,
          maxX: Math.max(this.westBankWidth + 520, riverMidX + 180),
          y: 650,
        },
      }),
      new Monster({
        id: 'stalker',
        role: 'stalker',
        level: stageNum,
        speedMult: this.levelConfig.monsterSpeedMult,
        aggression: this.levelConfig.aggression,
        patrolZone: {
          minX: Math.max(this.westBankWidth + 520, riverMidX - 140),
          maxX: this.eastBankX - 120,
          y: 672,
        },
      })
    );
  }

  update(dt, time, particles, player, sound, surgeMult = 1, cameraX = 0, viewW = CONFIG.VIEW_WIDTH) {
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x -= c.speed * dt;
      if (c.x + c.w < -100) {
        c.x = this.worldWidth + 120;
      }
    }

    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      let flow = d.speed;
      for (let z = 0; z < this.currentZones.length; z++) {
        if (this.currentZones[z].contains(d.x)) {
          flow += this.currentZones[z].forceX * 0.55 * surgeMult;
          break;
        }
      }
      d.x += flow * dt;
      if (d.x > this.worldWidth + 80) d.x = -60;
      else if (d.x < -80) d.x = this.worldWidth + 60;
    }

    if (this.theme.lightning) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.8);
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5.5 + Math.random() * 6;
        this.lightningAlpha = 0.28;
      }
    } else {
      this.lightningAlpha = 0;
    }

    particles.updateRain(dt, cameraX, viewW, this.theme.rainIntensity);

    for (let i = 0; i < this.platforms.length; i++) {
      this.platforms[i].update(dt, time, particles, this.currentZones, sound, surgeMult);
    }

    let coinsCollectedNow = 0;
    if (player && !player.caught) {
      for (let i = 0; i < this.coins.length; i++) {
        if (this.coins[i].checkCollect(player, particles, sound)) {
          coinsCollectedNow += 1;
        }
      }
    }

    let caughtBy = null;
    let attackedBy = null;
    for (let i = 0; i < this.monsters.length; i++) {
      const res = this.monsters[i].update(
        dt,
        time,
        player,
        this.platforms,
        this.monsters,
        particles,
        sound
      );
      if (res && res.caught && !caughtBy) {
        caughtBy = res.monster;
      }
      if (res && res.attacked && !attackedBy) {
        attackedBy = res.monster;
      }
    }

    return { caughtBy, attackedBy, coinsCollectedNow };
  }

  renderBackground(ctx, cameraX, viewLeft, viewRight, viewTop, time = 0) {
    const t = this.theme;
    const skyGrad = ctx.createLinearGradient(0, Math.min(viewTop, -120), 0, CONFIG.WATER_Y);
    skyGrad.addColorStop(0, t.skyTop);
    skyGrad.addColorStop(0.55, t.skyMid);
    skyGrad.addColorStop(1, t.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(viewLeft, viewTop, viewRight - viewLeft, CONFIG.WATER_Y - viewTop + 4);

    if (this.lightningAlpha > 0.01) {
      ctx.fillStyle = `rgba(220, 240, 255, ${this.lightningAlpha.toFixed(3)})`;
      ctx.fillRect(viewLeft, viewTop, viewRight - viewLeft, CONFIG.WATER_Y - viewTop + 4);
    }

    const sunX = 960 - cameraX * 0.08;
    const sunY = 175;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 190);
    sunGlow.addColorStop(0, t.sunCore);
    sunGlow.addColorStop(0.32, t.sunHalo);
    sunGlow.addColorStop(1, 'rgba(255, 210, 140, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.stage >= 5 ? 'rgba(182, 206, 224, 0.36)' : 'rgba(255, 251, 244, 0.58)';
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      const cx = c.x - cameraX * 0.22;
      if (cx + c.w < viewLeft - 60 || cx > viewRight + 60) continue;
      ctx.beginPath();
      ctx.roundRect(cx, c.y, c.w, 26, 13);
      ctx.arc(cx + c.w * 0.34, c.y + 4, 20, 0, Math.PI * 2);
      ctx.arc(cx + c.w * 0.64, c.y + 2, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = t.farHill;
    ctx.beginPath();
    ctx.moveTo(viewLeft, CONFIG.WATER_Y);
    const farSpan = 360;
    for (let wx = -farSpan; wx <= this.worldWidth + farSpan; wx += farSpan) {
      const sx = wx - cameraX * 0.28;
      ctx.lineTo(sx, 415);
      ctx.lineTo(sx + farSpan * 0.48, 325);
      ctx.lineTo(sx + farSpan * 0.85, 395);
    }
    ctx.lineTo(viewRight, CONFIG.WATER_Y);
    ctx.closePath();
    ctx.fill();

    // Soft valley mist band between distant peaks & shoreline trees
    const mistGrad = ctx.createLinearGradient(0, 420, 0, CONFIG.WATER_Y);
    mistGrad.addColorStop(0, 'rgba(220, 242, 245, 0)');
    mistGrad.addColorStop(1, 'rgba(220, 242, 245, 0.14)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(viewLeft, 420, viewRight - viewLeft, CONFIG.WATER_Y - 420);

    ctx.fillStyle = t.nearRidge;
    ctx.beginPath();
    ctx.moveTo(viewLeft, CONFIG.WATER_Y);
    for (let wx = -120; wx <= this.worldWidth + 200; wx += 95) {
      const sx = wx - cameraX * 0.5;
      const peakH = 445 + ((wx * 13) % 38);
      ctx.lineTo(sx, 518);
      ctx.lineTo(sx + 26, peakH);
      ctx.lineTo(sx + 54, 518);
    }
    ctx.lineTo(viewRight, CONFIG.WATER_Y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = t.waterBack;
    ctx.fillRect(viewLeft, CONFIG.WATER_Y - 12, viewRight - viewLeft, 24);
  }

  renderWaterBack(ctx, cameraX, viewLeft, viewRight, time) {
    ctx.fillStyle = this.theme.waterBack;
    ctx.beginPath();
    ctx.moveTo(viewLeft, CONFIG.WATER_Y + 135);
    for (let sx = viewLeft; sx <= viewRight + 24; sx += 24) {
      const worldX = sx + cameraX;
      const waveY =
        CONFIG.WATER_Y -
        4 +
        Math.sin(worldX * 0.018 + time * 2.4) * 4.5 +
        Math.cos(worldX * 0.031 - time * 1.6) * 2.5;
      ctx.lineTo(sx, waveY);
    }
    ctx.lineTo(viewRight, CONFIG.WATER_Y + 135);
    ctx.closePath();
    ctx.fill();

    // Subtle underwater caustic light shafts
    ctx.save();
    ctx.fillStyle = 'rgba(130, 232, 245, 0.07)';
    for (let wx = 120; wx < this.worldWidth; wx += 230) {
      const sx = wx - cameraX + Math.sin(time * 0.9 + wx * 0.01) * 18;
      if (sx < viewLeft - 90 || sx > viewRight + 90) continue;
      ctx.beginPath();
      ctx.moveTo(sx, CONFIG.WATER_Y);
      ctx.lineTo(sx + 44, CONFIG.WATER_Y);
      ctx.lineTo(sx + 16, CONFIG.RIVER_FLOOR_Y + 16);
      ctx.lineTo(sx - 24, CONFIG.RIVER_FLOOR_Y + 16);
      ctx.closePath();
      ctx.fill();
    }

    // Swaying underwater kelp & riverbed pebbles (frustum culled)
    ctx.strokeStyle = 'rgba(20, 88, 76, 0.55)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < this.kelp.length; i++) {
      const k = this.kelp[i];
      const sx = k.x - cameraX;
      if (sx < viewLeft - 24 || sx > viewRight + 24) continue;
      const sway = Math.sin(time * 2.1 + k.phase) * 9;
      ctx.beginPath();
      ctx.moveTo(sx, CONFIG.RIVER_FLOOR_Y + 14);
      ctx.quadraticCurveTo(sx + sway, CONFIG.RIVER_FLOOR_Y - k.height * 0.5, sx + sway * 0.7, CONFIG.RIVER_FLOOR_Y - k.height);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(16, 48, 56, 0.75)';
    for (let i = 0; i < this.pebbles.length; i++) {
      const pb = this.pebbles[i];
      const sx = pb.x - cameraX;
      if (sx < viewLeft - 20 || sx > viewRight + 20) continue;
      ctx.beginPath();
      ctx.ellipse(sx, CONFIG.RIVER_FLOOR_Y + 8, pb.rx, pb.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderPlatforms(ctx, cameraX, time, viewW = CONFIG.VIEW_WIDTH) {
    for (let i = 0; i < this.platforms.length; i++) {
      this.platforms[i].render(ctx, cameraX, time, viewW);
    }
  }

  renderCoins(ctx, cameraX, time, viewW = CONFIG.VIEW_WIDTH) {
    for (let i = 0; i < this.coins.length; i++) {
      this.coins[i].render(ctx, cameraX, time, viewW);
    }
  }

  renderCurrentZones(ctx, cameraX, time, surgeMult = 1) {
    for (let i = 0; i < this.currentZones.length; i++) {
      this.currentZones[i].render(ctx, cameraX, time, surgeMult);
    }
  }

  renderMonsters(ctx, cameraX, time, viewW = CONFIG.VIEW_WIDTH) {
    for (let i = 0; i < this.monsters.length; i++) {
      this.monsters[i].render(ctx, cameraX, time, viewW);
    }
  }

  renderWaterFront(ctx, cameraX, viewLeft, viewRight, viewBottom, time) {
    const waterGrad = ctx.createLinearGradient(0, CONFIG.WATER_Y, 0, Math.max(viewBottom, CONFIG.WATER_Y + 180));
    waterGrad.addColorStop(0, 'rgba(20, 121, 134, 0.56)');
    waterGrad.addColorStop(0.32, 'rgba(13, 84, 96, 0.72)');
    waterGrad.addColorStop(1, 'rgba(7, 42, 51, 0.88)');

    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(viewLeft, viewBottom);
    ctx.lineTo(viewLeft, CONFIG.WATER_Y + 8);
    for (let sx = viewLeft; sx <= viewRight + 20; sx += 20) {
      const worldX = sx + cameraX;
      const waveY =
        CONFIG.WATER_Y +
        6 +
        Math.sin(worldX * 0.022 - time * 3.1) * 4.8 +
        Math.cos(worldX * 0.012 + time * 1.9) * 3;
      ctx.lineTo(sx, waveY);
    }
    ctx.lineTo(viewRight, viewBottom);
    ctx.closePath();
    ctx.fill();

    // Floating river debris (drifting leaves, twigs, foam flecks)
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      const sx = d.x - cameraX;
      if (sx < viewLeft - 20 || sx > viewRight + 20) continue;
      const sy =
        CONFIG.WATER_Y +
        d.yOffset +
        Math.sin(d.x * 0.022 - time * 3.1 + d.phase) * 3.8;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(time * 2.5 + d.phase) * 0.22);
      if (d.kind === 'leaf') {
        ctx.fillStyle = 'rgba(116, 174, 92, 0.78)';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.size, d.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'twig') {
        ctx.fillStyle = 'rgba(122, 82, 46, 0.82)';
        ctx.fillRect(-d.size, -1.3, d.size * 2, 2.6);
      } else {
        ctx.fillStyle = 'rgba(218, 249, 255, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.size * 0.8, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(195, 247, 252, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let sx = viewLeft; sx <= viewRight + 20; sx += 20) {
      const worldX = sx + cameraX;
      const waveY =
        CONFIG.WATER_Y +
        6 +
        Math.sin(worldX * 0.022 - time * 3.1) * 4.8 +
        Math.cos(worldX * 0.012 + time * 1.9) * 3;
      if (sx === viewLeft) {
        ctx.moveTo(sx, waveY);
      } else {
        ctx.lineTo(sx, waveY);
      }
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(145, 232, 240, 0.22)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < this.sparkles.length; i++) {
      const sp = this.sparkles[i];
      const sx = sp.x - cameraX + Math.sin(time * 1.2 + sp.phase) * 12;
      if (sx < viewLeft - 40 || sx > viewRight + 40) continue;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.8 + sp.phase);
      ctx.globalAlpha = 0.15 + pulse * 0.35;
      ctx.beginPath();
      ctx.moveTo(sx, sp.y);
      ctx.lineTo(sx + sp.len, sp.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
// Main Game Controller
// ---------------------------------------------------------------------------
class WaterSurvivalGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.stageFrame = document.getElementById('stageFrame');

    this.saveSystem = new SaveSystem();
    this.sound = new SoundEngine();
    this.sound.setMuted(this.saveSystem.data.settings.muted);
    this.sound.setVolumes(
      this.saveSystem.data.settings.musicVolume,
      this.saveSystem.data.settings.sfxVolume
    );

    this.input = new InputManager();
    this.particles = new ParticleSystem();
    this.world = new RiverWorld();
    this.world.buildStage(this.saveSystem.data.unlockedLevel);

    this.player = new Player(90, 530 - CONFIG.PLAYER_HEIGHT);

    this.state = GAME_STATE.START;
    this.screenStack = [];
    this.activeShopTab = 'skin';
    this.resetArmed = false;

    this.time = 0;
    this.stageTime = 0;
    this.surgeActive = false;
    this.caughtTimer = 0;
    this.stageClearTimer = 0;
    this.gameOverLockTimer = 0;
    this.checkpointBannerTimer = 0;
    this.wasChased = false;
    this.caughtByMonster = null;

    this.levelCoinsCollected = 0;
    this.activeCheckpoint = null;

    this.cameraX = 0;
    this.shakeTimer = 0;

    this.touchAutoDetected =
      window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.touchControlsForced =
      typeof this.saveSystem.data.settings.touchControls === 'boolean'
        ? this.saveSystem.data.settings.touchControls
        : this.touchAutoDetected;

    this.ui = {
      hud: document.getElementById('hud'),
      hudLevelTitle: document.getElementById('hudLevelTitle'),
      hudStage: document.getElementById('hudStage'),
      hudStaminaText: document.getElementById('hudStaminaText'),
      staminaBar: document.getElementById('staminaBar'),
      staminaFill: document.getElementById('staminaFill'),
      hudDistance: document.getElementById('hudDistance'),
      progressBar: document.getElementById('progressBar'),
      progressFill: document.getElementById('progressFill'),
      hudCoins: document.getElementById('hudCoins'),
      hudCheckpoint: document.getElementById('hudCheckpoint'),
      hudTimeLabel: document.getElementById('hudTimeLabel'),
      hudTime: document.getElementById('hudTime'),
      hudBest: document.getElementById('hudBest'),
      stageBanner: document.getElementById('stageBanner'),
      stageBannerTitle: document.getElementById('stageBannerTitle'),
      stageBannerSub: document.getElementById('stageBannerSub'),
      dangerBanner: document.getElementById('dangerBanner'),
      dangerBannerTitle: document.getElementById('dangerBannerTitle'),
      dangerBannerSub: document.getElementById('dangerBannerSub'),
      checkpointBanner: document.getElementById('checkpointBanner'),
      checkpointBannerSub: document.getElementById('checkpointBannerSub'),
      startScreen: document.getElementById('startScreen'),
      startProgressLine: document.getElementById('startProgressLine'),
      btnStart: document.getElementById('btnStart'),
      levelSelectScreen: document.getElementById('levelSelectScreen'),
      levelSelectMeta: document.getElementById('levelSelectMeta'),
      levelGrid: document.getElementById('levelGrid'),
      shopScreen: document.getElementById('shopScreen'),
      shopCoins: document.getElementById('shopCoins'),
      shopGrid: document.getElementById('shopGrid'),
      settingsScreen: document.getElementById('settingsScreen'),
      btnSettingSound: document.getElementById('btnSettingSound'),
      sliderMusicVol: document.getElementById('sliderMusicVol'),
      musicVolLabel: document.getElementById('musicVolLabel'),
      sliderSfxVol: document.getElementById('sliderSfxVol'),
      sfxVolLabel: document.getElementById('sfxVolLabel'),
      btnSettingTouch: document.getElementById('btnSettingTouch'),
      btnSettingShake: document.getElementById('btnSettingShake'),
      btnResetSave: document.getElementById('btnResetSave'),
      resetHelpText: document.getElementById('resetHelpText'),
      pauseScreen: document.getElementById('pauseScreen'),
      levelResultsScreen: document.getElementById('levelResultsScreen'),
      resultsKicker: document.getElementById('resultsKicker'),
      resultsTitle: document.getElementById('resultsTitle'),
      resultsDesc: document.getElementById('resultsDesc'),
      resTime: document.getElementById('resTime'),
      resBestTime: document.getElementById('resBestTime'),
      resCoinsEarned: document.getElementById('resCoinsEarned'),
      resTotalCoins: document.getElementById('resTotalCoins'),
      btnNextLevel: document.getElementById('btnNextLevel'),
      gameOverScreen: document.getElementById('gameOverScreen'),
      gameOverKicker: document.getElementById('gameOverKicker'),
      gameOverReason: document.getElementById('gameOverReason'),
      finalDistance: document.getElementById('finalDistance'),
      finalStage: document.getElementById('finalStage'),
      finalCoins: document.getElementById('finalCoins'),
      finalTime: document.getElementById('finalTime'),
      btnRespawnCheckpoint: document.getElementById('btnRespawnCheckpoint'),
      btnPlayAgain: document.getElementById('btnPlayAgain'),
      gameOverHint: document.getElementById('gameOverHint'),
      touchControls: document.getElementById('touchControls'),
      btnTouchToggle: document.getElementById('btnTouchToggle'),
      btnMute: document.getElementById('btnMute'),
      btnPause: document.getElementById('btnPause'),
    };

    this.viewport = {
      cssWidth: 1280,
      cssHeight: 720,
      dpr: 1,
      scale: 1,
      viewW: 1280,
      viewH: 720,
      offsetY: 0,
    };

    this.bindUI();
    this.syncSettingsUI();
    this.refreshStartScreen();
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    this.lastFrameTime = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  getEquippedCosmetics() {
    const eq = this.saveSystem.data.equippedCosmetics;
    return {
      skin: findCosmetic('skin', eq.skin),
      outfit: findCosmetic('outfit', eq.outfit),
      effect: findCosmetic('effect', eq.effect),
    };
  }

  refreshStartScreen() {
    const data = this.saveSystem.data;
    const highestText =
      data.highestCompletedLevel > 0 ? `Level ${data.highestCompletedLevel}` : 'None';
    this.ui.startProgressLine.textContent = `Unlocked: Level ${data.unlockedLevel} · Coins: ${data.totalCoins} · Highest Clear: ${highestText}`;
    this.ui.btnStart.textContent =
      data.unlockedLevel > 1 ? `Continue Level ${data.unlockedLevel}` : 'Start Game';
  }

  syncSettingsUI() {
    const settings = this.saveSystem.data.settings;
    this.sound.setMuted(settings.muted);
    this.sound.setVolumes(settings.musicVolume, settings.sfxVolume);
    this.ui.btnMute.textContent = settings.muted ? 'Sound Off' : 'Sound On';
    this.ui.btnMute.setAttribute('aria-pressed', String(settings.muted));

    this.ui.btnSettingSound.textContent = settings.muted ? 'Muted' : 'Unmuted';
    this.ui.btnSettingSound.setAttribute('aria-pressed', String(!settings.muted));

    const musicPct = Math.round(settings.musicVolume * 100);
    this.ui.sliderMusicVol.value = String(musicPct);
    this.ui.musicVolLabel.textContent = `${musicPct}%`;

    const sfxPct = Math.round(settings.sfxVolume * 100);
    this.ui.sliderSfxVol.value = String(sfxPct);
    this.ui.sfxVolLabel.textContent = `${sfxPct}%`;

    this.ui.btnSettingTouch.textContent = this.touchControlsForced ? 'On' : 'Off';
    this.ui.btnSettingTouch.setAttribute('aria-pressed', String(this.touchControlsForced));

    this.ui.btnSettingShake.textContent = settings.reducedShake ? 'Off' : 'On';
    this.ui.btnSettingShake.setAttribute('aria-pressed', String(!settings.reducedShake));

    this.resetArmed = false;
    this.ui.btnResetSave.textContent = 'Reset';
    this.ui.resetHelpText.textContent = 'Clears unlocked levels, coins, best times, and items';
  }

  renderLevelSelect() {
    const data = this.saveSystem.data;
    const highestText =
      data.highestCompletedLevel > 0 ? `Level ${data.highestCompletedLevel}` : 'None';
    this.ui.levelSelectMeta.textContent = `Highest Cleared: ${highestText} · Banked Coins: ${data.totalCoins}`;

    this.ui.levelGrid.innerHTML = '';

    LEVEL_DEFINITIONS.forEach((def) => {
      const stageNum = def.isEndless ? Math.max(6, data.unlockedLevel) : def.level;
      const unlocked = def.level <= data.unlockedLevel;
      const completed = def.isEndless
        ? data.highestCompletedLevel >= 6
        : data.highestCompletedLevel >= def.level;

      const bestTimeVal = def.isEndless
        ? data.bestTimes[String(stageNum)] ?? data.bestTimes['6']
        : data.bestTimes[String(def.level)];

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `level-card ${completed ? 'is-completed' : ''} ${!unlocked ? 'is-locked' : ''}`;
      card.disabled = !unlocked;
      card.dataset.level = String(stageNum);

      const statusLabel = !unlocked
        ? 'Locked'
        : completed
          ? 'Completed'
          : 'Unlocked';

      const displayNum = def.isEndless ? `Level ${stageNum}+` : `Level ${def.level}`;
      const bestLabel =
        typeof bestTimeVal === 'number' ? formatTime(bestTimeVal) : '--:--.-';

      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-card-num">${displayNum}</span>
          <span class="level-card-status">${statusLabel}</span>
        </div>
        <div class="level-card-title">${def.title}</div>
        <div class="level-card-desc">${def.shortDesc}</div>
        <div class="level-card-foot">
          <span>Best Time</span>
          <span class="level-card-time tabular">${bestLabel}</span>
        </div>
      `;

      if (unlocked) {
        card.addEventListener('click', () => this.startLevel(stageNum));
      }

      this.ui.levelGrid.appendChild(card);
    });
  }

  renderShop() {
    const data = this.saveSystem.data;
    this.ui.shopCoins.textContent = String(data.totalCoins);

    document.querySelectorAll('[data-shop-tab]').forEach((tab) => {
      const isSelected = tab.dataset.shopTab === this.activeShopTab;
      tab.classList.toggle('is-active', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
    });

    const items = COSMETICS_CATALOG[this.activeShopTab] || [];
    const equippedId = data.equippedCosmetics[this.activeShopTab];
    this.ui.shopGrid.innerHTML = '';

    items.forEach((item) => {
      const owned = this.saveSystem.ownsCosmetic(item.id);
      const equipped = equippedId === item.id;
      const canAfford = data.totalCoins >= item.cost;

      const card = document.createElement('div');
      card.className = `shop-card ${equipped ? 'is-equipped' : ''}`;

      const swatchBg =
        this.activeShopTab === 'skin'
          ? item.skinColor
          : this.activeShopTab === 'outfit'
            ? item.tunic
            : item.swatch;
      const swatchAccent =
        this.activeShopTab === 'skin'
          ? item.eyeColor
          : this.activeShopTab === 'outfit'
            ? item.headband
            : item.trailColorA;

      const metaText = equipped
        ? 'Currently equipped'
        : owned
          ? 'Owned'
          : `${item.cost} Coins`;

      card.innerHTML = `
        <div class="shop-card-info">
          <div class="shop-swatch" style="background-color: ${swatchBg};">
            <span class="shop-swatch-dot" style="background-color: ${swatchAccent};"></span>
          </div>
          <div>
            <div class="shop-item-title">${item.name}</div>
            <div class="shop-item-desc">${item.desc}</div>
            <div class="shop-item-meta tabular">${metaText}</div>
          </div>
        </div>
      `;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = equipped
        ? 'btn-secondary shop-action-btn'
        : owned
          ? 'btn-secondary shop-action-btn'
          : 'btn-primary shop-action-btn';

      if (equipped) {
        actionBtn.textContent = 'Equipped';
        actionBtn.disabled = true;
      } else if (owned) {
        actionBtn.textContent = 'Equip';
        actionBtn.addEventListener('click', () => {
          this.sound.ensureContext();
          this.saveSystem.equipCosmetic(this.activeShopTab, item.id);
          this.sound.playCoin();
          this.renderShop();
        });
      } else {
        actionBtn.textContent = `Buy · ${item.cost}`;
        actionBtn.disabled = !canAfford;
        actionBtn.addEventListener('click', () => {
          this.sound.ensureContext();
          if (this.saveSystem.purchaseCosmetic(this.activeShopTab, item)) {
            this.sound.playPurchase();
            this.renderShop();
            this.refreshStartScreen();
          }
        });
      }

      card.appendChild(actionBtn);
      this.ui.shopGrid.appendChild(card);
    });
  }

  openLevelSelect(fromState) {
    this.screenStack.push(fromState);
    this.renderLevelSelect();
    this.setState(GAME_STATE.LEVEL_SELECT);
  }

  openShop(fromState) {
    this.screenStack.push(fromState);
    this.renderShop();
    this.setState(GAME_STATE.SHOP);
  }

  openSettings(fromState) {
    this.screenStack.push(fromState);
    this.syncSettingsUI();
    this.setState(GAME_STATE.SETTINGS);
  }

  closeSubScreen() {
    const prev = this.screenStack.pop() || GAME_STATE.START;
    if (prev === GAME_STATE.START) {
      this.refreshStartScreen();
      this.setState(GAME_STATE.START);
    } else if (prev === GAME_STATE.LEVEL_SELECT) {
      this.renderLevelSelect();
      this.setState(GAME_STATE.LEVEL_SELECT);
    } else if (prev === GAME_STATE.LEVEL_RESULTS) {
      this.ui.resTotalCoins.textContent = String(this.saveSystem.data.totalCoins);
      this.setState(GAME_STATE.LEVEL_RESULTS);
    } else if (prev === GAME_STATE.PAUSED) {
      this.setState(GAME_STATE.PAUSED);
    } else {
      this.setState(prev);
    }
  }

  bindUI() {
    this.ui.btnStart.addEventListener('click', () =>
      this.startLevel(this.saveSystem.data.unlockedLevel)
    );
    document.getElementById('btnOpenLevels').addEventListener('click', () =>
      this.openLevelSelect(GAME_STATE.START)
    );
    document.getElementById('btnOpenShop').addEventListener('click', () =>
      this.openShop(GAME_STATE.START)
    );
    document.getElementById('btnOpenSettings').addEventListener('click', () =>
      this.openSettings(GAME_STATE.START)
    );

    document.getElementById('btnLevelSelectBack').addEventListener('click', () =>
      this.closeSubScreen()
    );
    document.getElementById('btnLevelSelectShop').addEventListener('click', () =>
      this.openShop(GAME_STATE.LEVEL_SELECT)
    );

    document.getElementById('btnShopBack').addEventListener('click', () =>
      this.closeSubScreen()
    );
    document.querySelectorAll('[data-shop-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeShopTab = tab.dataset.shopTab;
        this.renderShop();
      });
    });

    this.ui.btnSettingSound.addEventListener('click', () => {
      const nextMuted = !this.saveSystem.data.settings.muted;
      this.saveSystem.data.settings.muted = nextMuted;
      this.saveSystem.save();
      this.syncSettingsUI();
      if (!nextMuted) {
        this.sound.ensureContext(true);
      }
    });

    this.ui.sliderMusicVol.addEventListener('input', () => {
      const val = clamp(Number(this.ui.sliderMusicVol.value) / 100, 0, 1);
      this.saveSystem.data.settings.musicVolume = val;
      this.saveSystem.save();
      this.syncSettingsUI();
      this.sound.ensureContext(true);
    });

    this.ui.sliderSfxVol.addEventListener('input', () => {
      const val = clamp(Number(this.ui.sliderSfxVol.value) / 100, 0, 1);
      this.saveSystem.data.settings.sfxVolume = val;
      this.saveSystem.save();
      this.syncSettingsUI();
      this.sound.ensureContext(true);
    });

    this.ui.btnSettingTouch.addEventListener('click', () => {
      this.touchControlsForced = !this.touchControlsForced;
      this.saveSystem.data.settings.touchControls = this.touchControlsForced;
      this.saveSystem.save();
      this.syncSettingsUI();
      this.syncTouchVisibility();
    });

    this.ui.btnSettingShake.addEventListener('click', () => {
      this.saveSystem.data.settings.reducedShake = !this.saveSystem.data.settings.reducedShake;
      this.saveSystem.save();
      this.syncSettingsUI();
    });

    this.ui.btnResetSave.addEventListener('click', () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        this.ui.btnResetSave.textContent = 'Confirm Reset';
        this.ui.resetHelpText.textContent = 'Click Confirm Reset again to erase all saved data';
        return;
      }
      this.saveSystem.reset();
      this.touchControlsForced = this.touchAutoDetected;
      this.activeCheckpoint = null;
      this.levelCoinsCollected = 0;
      this.stageTime = 0;
      this.surgeActive = false;
      this.wasChased = false;
      this.caughtByMonster = null;
      this.syncSettingsUI();
      this.syncTouchVisibility();
      this.refreshStartScreen();
      this.world.buildStage(1);
      this.player.reset(90, 530 - CONFIG.PLAYER_HEIGHT);
      this.cameraX = 0;
      if (this.screenStack.includes(GAME_STATE.PAUSED) || this.screenStack.includes(GAME_STATE.LEVEL_RESULTS)) {
        this.screenStack = [GAME_STATE.START];
      }
    });

    document.getElementById('btnSettingsBack').addEventListener('click', () =>
      this.closeSubScreen()
    );

    document.getElementById('btnResume').addEventListener('click', () => this.togglePause());
    document.getElementById('btnPauseRestart').addEventListener('click', () => this.restartLevel());
    document.getElementById('btnPauseLevels').addEventListener('click', () =>
      this.openLevelSelect(GAME_STATE.PAUSED)
    );
    document.getElementById('btnPauseSettings').addEventListener('click', () =>
      this.openSettings(GAME_STATE.PAUSED)
    );

    document.getElementById('btnQuickRestart').addEventListener('click', () => this.restartLevel());
    this.ui.btnPlayAgain.addEventListener('click', () => this.restartLevel());
    this.ui.btnRespawnCheckpoint.addEventListener('click', () => this.respawnAtCheckpoint());
    document.getElementById('btnGameOverLevels').addEventListener('click', () =>
      this.openLevelSelect(GAME_STATE.GAME_OVER)
    );

    this.ui.btnNextLevel.addEventListener('click', () =>
      this.startLevel(this.world.stage + 1)
    );
    document.getElementById('btnReplayLevel').addEventListener('click', () =>
      this.restartLevel()
    );
    document.getElementById('btnResultsLevels').addEventListener('click', () =>
      this.openLevelSelect(GAME_STATE.LEVEL_RESULTS)
    );
    document.getElementById('btnResultsShop').addEventListener('click', () =>
      this.openShop(GAME_STATE.LEVEL_RESULTS)
    );

    this.ui.btnPause.addEventListener('click', () => this.togglePause());

    this.ui.btnMute.addEventListener('click', () => {
      const nextMuted = !this.saveSystem.data.settings.muted;
      this.saveSystem.data.settings.muted = nextMuted;
      this.saveSystem.save();
      this.syncSettingsUI();
      if (!nextMuted) {
        this.sound.ensureContext(true);
      }
    });

    this.ui.btnTouchToggle.addEventListener('click', () => {
      this.touchControlsForced = !this.touchControlsForced;
      this.saveSystem.data.settings.touchControls = this.touchControlsForced;
      this.saveSystem.save();
      this.syncSettingsUI();
      this.syncTouchVisibility();
    });

    this.input.onActionKey = (code) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' && (code === 'Space' || code === 'Enter')) {
        return;
      }
      if (activeTag === 'BUTTON' && code === 'Enter') {
        return;
      }
      if (this.state === GAME_STATE.START && (code === 'Space' || code === 'Enter')) {
        this.startLevel(this.saveSystem.data.unlockedLevel);
        return;
      }
      if (this.state === GAME_STATE.LEVEL_RESULTS && (code === 'Space' || code === 'Enter')) {
        this.startLevel(this.world.stage + 1);
        return;
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.PAUSED) {
          this.togglePause();
        } else if (
          this.state === GAME_STATE.LEVEL_SELECT ||
          this.state === GAME_STATE.SHOP ||
          this.state === GAME_STATE.SETTINGS
        ) {
          this.closeSubScreen();
        }
        return;
      }
      if (code === 'KeyR') {
        if (
          this.state === GAME_STATE.PLAYING ||
          this.state === GAME_STATE.PAUSED ||
          this.state === GAME_STATE.GAME_OVER
        ) {
          this.restartLevel();
        }
        return;
      }
      if (
        this.state === GAME_STATE.GAME_OVER &&
        this.gameOverLockTimer <= 0 &&
        (code === 'Space' || code === 'Enter')
      ) {
        if (this.activeCheckpoint && this.activeCheckpoint.stage === this.world.stage) {
          this.respawnAtCheckpoint();
        } else {
          this.restartLevel();
        }
      }
    };
  }

  resizeCanvas() {
    const rect = this.stageFrame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = Math.max(320, rect.width);
    const cssHeight = Math.max(240, rect.height);

    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);

    const targetVisibleWidth = cssWidth < cssHeight ? 680 : CONFIG.VIEW_WIDTH;
    const scale = Math.min(cssWidth / targetVisibleWidth, cssHeight / CONFIG.VIEW_HEIGHT);
    const viewW = cssWidth / scale;
    const viewH = cssHeight / scale;
    const offsetY = (viewH - CONFIG.VIEW_HEIGHT) * 0.44;

    this.viewport = { cssWidth, cssHeight, dpr, scale, viewW, viewH, offsetY };
  }

  syncTouchVisibility() {
    const show =
      this.touchControlsForced &&
      (this.state === GAME_STATE.PLAYING ||
        this.state === GAME_STATE.STAGE_CLEAR ||
        this.state === GAME_STATE.CAUGHT);
    this.ui.touchControls.hidden = !show;
    this.ui.btnTouchToggle.setAttribute('aria-pressed', String(this.touchControlsForced));
  }

  startLevel(stageNum) {
    const targetStage = Math.max(1, stageNum);
    this.screenStack = [];
    this.sound.ensureContext(true);
    this.input.clear();
    this.particles.clear();

    this.stageTime = 0;
    this.surgeActive = false;
    this.levelCoinsCollected = 0;
    this.activeCheckpoint = null;
    this.caughtTimer = 0;
    this.stageClearTimer = 0;
    this.checkpointBannerTimer = 0;
    this.shakeTimer = 0;
    this.wasChased = false;
    this.caughtByMonster = null;

    this.world.buildStage(targetStage);
    this.player.reset(90, 530 - CONFIG.PLAYER_HEIGHT);
    this.cameraX = 0;

    this.setState(GAME_STATE.PLAYING);
    this.updateHUD();
  }

  startNewGame() {
    this.startLevel(1);
  }

  restartLevel() {
    this.startLevel(this.world.stage);
  }

  respawnAtCheckpoint() {
    if (!this.activeCheckpoint || this.activeCheckpoint.stage !== this.world.stage) {
      this.restartLevel();
      return;
    }

    this.sound.ensureContext(true);
    this.input.clear();
    this.particles.clear();

    this.caughtTimer = 0;
    this.shakeTimer = 0;
    this.wasChased = false;
    this.caughtByMonster = null;

    this.world.resetDynamicHazards();
    this.player.reset(this.activeCheckpoint.x, this.activeCheckpoint.y);
    this.cameraX = clamp(
      this.player.x - this.viewport.viewW * 0.35,
      0,
      Math.max(0, this.world.worldWidth - this.viewport.viewW)
    );

    this.setState(GAME_STATE.PLAYING);
    this.updateHUD();
  }

  togglePause() {
    if (this.state === GAME_STATE.PLAYING) {
      this.input.clear();
      this.setState(GAME_STATE.PAUSED);
    } else if (this.state === GAME_STATE.PAUSED) {
      this.input.clear();
      this.setState(GAME_STATE.PLAYING);
    }
  }

  setState(nextState) {
    this.state = nextState;

    this.ui.startScreen.hidden = nextState !== GAME_STATE.START;
    this.ui.levelSelectScreen.hidden = nextState !== GAME_STATE.LEVEL_SELECT;
    this.ui.shopScreen.hidden = nextState !== GAME_STATE.SHOP;
    this.ui.settingsScreen.hidden = nextState !== GAME_STATE.SETTINGS;
    this.ui.pauseScreen.hidden = nextState !== GAME_STATE.PAUSED;
    this.ui.levelResultsScreen.hidden = nextState !== GAME_STATE.LEVEL_RESULTS;
    this.ui.gameOverScreen.hidden = nextState !== GAME_STATE.GAME_OVER;

    const showHud =
      nextState === GAME_STATE.PLAYING ||
      nextState === GAME_STATE.PAUSED ||
      nextState === GAME_STATE.CAUGHT ||
      nextState === GAME_STATE.STAGE_CLEAR;
    this.ui.hud.hidden = !showHud;

    if (nextState !== GAME_STATE.STAGE_CLEAR) {
      this.ui.stageBanner.hidden = true;
    }
    if (nextState !== GAME_STATE.PLAYING) {
      this.ui.dangerBanner.hidden = true;
      this.ui.checkpointBanner.hidden = true;
      this.sound.setMusicTension(false);
    }

    this.ui.btnPause.textContent = nextState === GAME_STATE.PAUSED ? 'Resume' : 'Pause';
    this.syncTouchVisibility();
  }

  getStageDistanceSpanMeters() {
    return Math.round((this.world.eastBankX - 90) / CONFIG.PIXELS_PER_METER);
  }

  getCurrentStageMeters() {
    const dx = Math.max(0, this.player.maxXReached - 90);
    return Math.min(this.getStageDistanceSpanMeters(), Math.round(dx / CONFIG.PIXELS_PER_METER));
  }

  activateCheckpoint(dock) {
    if (dock.activated) return;
    dock.activated = true;
    this.activeCheckpoint = {
      stage: this.world.stage,
      dockId: dock.id,
      x: dock.x + dock.width * 0.5 - this.player.width * 0.5,
      y: dock.topY - this.player.height,
      label: dock.label,
    };
    this.sound.playCheckpoint();
    this.ui.checkpointBannerSub.textContent = `Progress saved at ${dock.label}`;
    this.ui.checkpointBanner.hidden = false;
    this.checkpointBannerTimer = CONFIG.CHECKPOINT_BANNER_DURATION;
    this.updateHUD();
  }

  updateHUD() {
    const stageMeters = this.getCurrentStageMeters();
    const stageGoal = this.getStageDistanceSpanMeters();
    const cfg = this.world.levelConfig;

    this.saveSystem.updateBestDistance(stageMeters);

    const staminaPct = clamp(Math.round(this.player.stamina), 0, 100);
    this.ui.staminaFill.style.width = `${staminaPct}%`;
    this.ui.staminaBar.setAttribute('aria-valuenow', String(staminaPct));
    this.ui.staminaFill.classList.toggle('is-exhausted', this.player.exhausted);
    this.ui.staminaFill.classList.toggle(
      'is-low',
      !this.player.exhausted && this.player.stamina <= CONFIG.STAMINA_LOW_THRESHOLD
    );
    this.ui.hudStaminaText.textContent = this.player.exhausted
      ? 'Exhausted'
      : this.player.stamina <= CONFIG.STAMINA_LOW_THRESHOLD
        ? `${staminaPct}% Low`
        : `${staminaPct}%`;

    const pct = clamp(Math.round((stageMeters / Math.max(1, stageGoal)) * 100), 0, 100);
    this.ui.hudLevelTitle.textContent = cfg.title;
    this.ui.hudStage.textContent = `Level ${this.world.stage}`;
    this.ui.hudDistance.textContent = `${stageMeters} / ${stageGoal} m`;
    this.ui.progressFill.style.width = `${pct}%`;
    this.ui.progressBar.setAttribute('aria-valuenow', String(pct));
    this.ui.hudCoins.textContent = String(this.saveSystem.data.totalCoins);
    this.ui.hudCheckpoint.textContent =
      this.activeCheckpoint && this.activeCheckpoint.stage === this.world.stage
        ? 'Saved'
        : 'None';

    const timeToSurge = cfg.surgeTime - this.stageTime;
    if (this.surgeActive) {
      this.ui.hudTimeLabel.textContent = 'Surge Active';
      this.ui.hudTime.classList.add('hud-time-surge');
    } else if (timeToSurge <= 15) {
      this.ui.hudTimeLabel.textContent = `Surge in ${Math.max(1, Math.ceil(timeToSurge))}s`;
      this.ui.hudTime.classList.add('hud-time-surge');
    } else {
      this.ui.hudTimeLabel.textContent = 'Time';
      this.ui.hudTime.classList.remove('hud-time-surge');
    }

    this.ui.hudTime.textContent = formatTime(this.stageTime);
    this.ui.hudBest.textContent = `${this.saveSystem.data.bestDistanceMeters} m`;
  }

  syncDangerWarning() {
    if (this.state !== GAME_STATE.PLAYING || this.checkpointBannerTimer > 0) {
      this.ui.dangerBanner.hidden = true;
      return;
    }

    const anyChasing = this.world.monsters.some(
      (m) =>
        m.ai.state === AI_STATE.ALERT ||
        m.ai.state === AI_STATE.CHASE ||
        m.ai.state === AI_STATE.ATTACK
    );

    if ((this.player.inWater || (!this.player.grounded && this.wasChased)) && anyChasing) {
      const anyAttacking = this.world.monsters.some((m) => m.ai.state === AI_STATE.ATTACK);
      const currentNote =
        this.player.activeCurrent && Math.abs(this.player.activeCurrent.forceX) >= 85
          ? ' · Strong current'
          : '';
      this.ui.dangerBannerTitle.textContent = anyAttacking
        ? 'Predator Lunging!'
        : this.player.exhausted
          ? 'Danger: Exhausted in Water'
          : 'Danger: Monsters Alerted';
      this.ui.dangerBannerSub.textContent = `Swim and jump onto a floating log to escape${currentNote}`;
      this.ui.dangerBanner.hidden = false;
    } else if (this.player.exhausted) {
      this.ui.dangerBannerTitle.textContent = 'Stamina Exhausted';
      this.ui.dangerBannerSub.textContent = 'Stand on a safe log or pier to recover stamina';
      this.ui.dangerBanner.hidden = false;
    } else {
      this.ui.dangerBanner.hidden = true;
    }
  }

  triggerCaught(monster) {
    this.caughtByMonster = monster;
    this.player.caught = true;
    this.player.vx = 0;
    this.player.vy = -80;
    if (!this.saveSystem.data.settings.reducedShake) {
      this.shakeTimer = 0.36;
    }
    this.caughtTimer = CONFIG.CAUGHT_DELAY;

    this.particles.spawnSplash(this.player.x + this.player.width * 0.5, CONFIG.WATER_Y, 1.35);
    this.particles.spawnAttackBurst(
      this.player.x + this.player.width * 0.5,
      this.player.y + this.player.height * 0.5,
      monster.role === 'hunter' ? '#ff694a' : '#6ae8ff'
    );
    this.sound.playMonsterCaught();
    this.setState(GAME_STATE.CAUGHT);
  }

  showLevelResults() {
    const stageNum = this.world.stage;
    const cfg = this.world.levelConfig;
    const speedBonus = this.stageTime <= cfg.parTime ? 3 : 0;
    const bonusCoins = cfg.clearBonus + speedBonus;
    this.saveSystem.addCoins(bonusCoins);

    const record = this.saveSystem.recordLevelClear(stageNum, this.stageTime);
    const totalEarnedThisLevel = this.levelCoinsCollected + bonusCoins;

    this.ui.resultsKicker.textContent = `Level ${stageNum} · ${cfg.title}`;
    this.ui.resultsTitle.textContent = record.isNewBest ? 'New Best Crossing!' : 'Safe Dock Reached';
    this.ui.resultsDesc.textContent = record.newlyUnlockedNext
      ? `Unlocked Level ${stageNum + 1}. Earned +${cfg.clearBonus} clear bonus${speedBonus ? ` and +${speedBonus} fast-clear bonus` : ''}.`
      : `Crossing complete. Earned +${cfg.clearBonus} clear bonus${speedBonus ? ` and +${speedBonus} fast-clear bonus` : ''}.`;

    this.ui.resTime.textContent = formatTime(this.stageTime);
    this.ui.resBestTime.textContent = formatTime(record.bestTime);
    this.ui.resCoinsEarned.textContent = `+${totalEarnedThisLevel}`;
    this.ui.resTotalCoins.textContent = String(this.saveSystem.data.totalCoins);
    this.ui.btnNextLevel.textContent =
      stageNum >= 5 ? `Play Level ${stageNum + 1} (Endless)` : `Next: Level ${stageNum + 1}`;

    this.setState(GAME_STATE.LEVEL_RESULTS);
  }

  showGameOver() {
    const stageMeters = this.getCurrentStageMeters();

    if (this.caughtByMonster) {
      if (this.caughtByMonster.role === 'hunter') {
        this.ui.gameOverKicker.textContent = 'Caught by The Hunter';
        this.ui.gameOverReason.textContent =
          'The Hunter outpaced your swim before you reached a safe log.';
      } else {
        this.ui.gameOverKicker.textContent = 'Ambushed by The Stalker';
        this.ui.gameOverReason.textContent =
          'The Stalker cut off your escape route beneath the river.';
      }
    } else {
      this.ui.gameOverKicker.textContent = 'Caught in the River';
      this.ui.gameOverReason.textContent = 'An underwater predator caught the survivor.';
    }

    this.ui.finalTime.textContent = formatTime(this.stageTime);
    this.ui.finalCoins.textContent = String(this.levelCoinsCollected);
    this.ui.finalDistance.textContent = `${stageMeters} m`;
    this.ui.finalStage.textContent = `Level ${this.world.stage}`;

    const hasCheckpoint =
      Boolean(this.activeCheckpoint) && this.activeCheckpoint.stage === this.world.stage;
    this.ui.btnRespawnCheckpoint.hidden = !hasCheckpoint;
    this.ui.btnPlayAgain.className = hasCheckpoint ? 'btn-secondary' : 'btn-primary';
    this.ui.gameOverHint.textContent = hasCheckpoint
      ? 'Press Space or Enter to respawn at checkpoint · Press R to restart level'
      : 'Press Space, Enter, or R to restart level';

    this.gameOverLockTimer = 0.35;
    this.sound.playGameOver();
    this.setState(GAME_STATE.GAME_OVER);
  }

  updateCamera(dt) {
    const maxCamX = Math.max(0, this.world.worldWidth - this.viewport.viewW);
    const targetCamX = clamp(
      this.player.x + this.player.width * 0.5 - this.viewport.viewW * 0.38,
      0,
      maxCamX
    );
    this.cameraX = lerp(this.cameraX, targetCamX, Math.min(1, dt * 7.5));
  }

  update(dt) {
    this.input.updateFrame();

    if (this.state === GAME_STATE.PAUSED) {
      return;
    }

    this.time += dt;
    this.particles.update(dt);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.checkpointBannerTimer > 0) {
      this.checkpointBannerTimer = Math.max(0, this.checkpointBannerTimer - dt);
      if (this.checkpointBannerTimer === 0) {
        this.ui.checkpointBanner.hidden = true;
      }
    }

    if (
      this.state === GAME_STATE.START ||
      this.state === GAME_STATE.LEVEL_SELECT ||
      this.state === GAME_STATE.SHOP ||
      this.state === GAME_STATE.SETTINGS ||
      this.state === GAME_STATE.LEVEL_RESULTS
    ) {
      this.world.update(
        dt,
        this.time,
        this.particles,
        this.player,
        this.sound,
        1,
        this.cameraX,
        this.viewport.viewW
      );
      const maxCamX = Math.max(0, this.world.worldWidth - this.viewport.viewW);
      this.cameraX = clamp(120 + Math.sin(this.time * 0.35) * 110, 0, maxCamX);
      return;
    }

    if (this.state === GAME_STATE.GAME_OVER) {
      this.world.update(
        dt,
        this.time,
        this.particles,
        this.player,
        this.sound,
        1,
        this.cameraX,
        this.viewport.viewW
      );
      this.gameOverLockTimer = Math.max(0, this.gameOverLockTimer - dt);
      return;
    }

    if (this.state === GAME_STATE.CAUGHT) {
      this.world.update(
        dt,
        this.time,
        this.particles,
        this.player,
        this.sound,
        1,
        this.cameraX,
        this.viewport.viewW
      );
      this.player.deathRotation += dt * 7.5 * this.player.facing;
      this.player.y += this.player.vy * dt;
      this.player.vy = Math.min(240, this.player.vy + 460 * dt);
      this.caughtTimer -= dt;
      if (this.caughtTimer <= 0) {
        this.showGameOver();
      }
      return;
    }

    if (this.state === GAME_STATE.STAGE_CLEAR) {
      this.world.update(
        dt,
        this.time,
        this.particles,
        this.player,
        this.sound,
        1,
        this.cameraX,
        this.viewport.viewW
      );
      this.stageClearTimer -= dt;
      this.updateCamera(dt);
      if (this.stageClearTimer <= 0) {
        this.showLevelResults();
      }
      return;
    }

    // Active gameplay state
    this.stageTime += dt;
    if (!this.surgeActive && this.stageTime >= this.world.levelConfig.surgeTime) {
      this.surgeActive = true;
      this.world.setSurgeActive(true);
      this.sound.playMonsterAlert();
    }
    const surgeMult = this.surgeActive ? 1.28 : 1;
    const equipped = this.getEquippedCosmetics();

    this.player.update(
      dt,
      this.input,
      this.world.platforms,
      this.world.currentZones,
      this.world.worldWidth,
      this.particles,
      this.sound,
      {
        onWaterEnter: () => {
          if (!this.saveSystem.data.settings.reducedShake) {
            this.shakeTimer = 0.2;
          }
          this.wasChased = true;
          this.sound.playMonsterAlert();
          this.world.monsters.forEach((m) => m.ai.onPlayerEnteredWater(this.player));
        },
        onPlatformLanded: (plat) => {
          if (this.wasChased) {
            this.wasChased = false;
            this.sound.playEscape();
          }
          this.world.monsters.forEach((m) => m.ai.onPlayerSafeOnPlatform());
          if (plat.kind === 'checkpoint') {
            this.activateCheckpoint(plat);
          }
        },
      },
      surgeMult,
      equipped.effect
    );

    const { caughtBy, attackedBy, coinsCollectedNow } = this.world.update(
      dt,
      this.time,
      this.particles,
      this.player,
      this.sound,
      surgeMult,
      this.cameraX,
      this.viewport.viewW
    );

    if (attackedBy && !this.saveSystem.data.settings.reducedShake) {
      this.shakeTimer = Math.max(this.shakeTimer, 0.16);
    }

    const anyMonsterChasing = this.world.monsters.some(
      (m) =>
        m.ai.state === AI_STATE.ALERT ||
        m.ai.state === AI_STATE.CHASE ||
        m.ai.state === AI_STATE.ATTACK
    );
    this.sound.setMusicTension(this.surgeActive || anyMonsterChasing);

    if (this.player.grounded && this.player.standingPlatform) {
      if (!this.player.standingPlatform.available) {
        this.player.grounded = false;
        this.player.standingPlatform = null;
        this.player.coyoteTimer = 0;
      } else if (this.player.standingPlatform.kind === 'checkpoint') {
        this.activateCheckpoint(this.player.standingPlatform);
      }
    }

    if (coinsCollectedNow > 0) {
      this.levelCoinsCollected += coinsCollectedNow;
      this.saveSystem.addCoins(coinsCollectedNow);
    }

    this.updateCamera(dt);
    this.updateHUD();
    this.syncDangerWarning();

    if (caughtBy && this.player.inWater && !this.player.grounded) {
      this.triggerCaught(caughtBy);
      return;
    }

    if (
      this.player.grounded &&
      this.player.standingPlatform &&
      this.player.standingPlatform.kind === 'bank' &&
      this.player.standingPlatform.side === 'east'
    ) {
      this.player.celebrating = true;
      this.player.vx = 0;
      this.player.standingPlatform.finishCelebrated = true;
      this.particles.spawnVictoryBurst(
        this.player.x + this.player.width * 0.5,
        this.player.y + this.player.height * 0.35
      );
      this.sound.playStageClear();
      this.ui.stageBannerTitle.textContent = `Level ${this.world.stage} Complete`;
      this.ui.stageBannerSub.textContent = `${this.world.levelConfig.title} · Safe dock reached`;
      this.stageClearTimer = CONFIG.STAGE_CLEAR_DELAY;
      this.setState(GAME_STATE.STAGE_CLEAR);
      this.ui.stageBanner.hidden = false;
    }
  }

  render() {
    const ctx = this.ctx;
    const { dpr, scale, viewW, viewH, offsetY } = this.viewport;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.viewport.cssWidth, this.viewport.cssHeight);

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 8 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 6 : 0;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(shakeX, offsetY + shakeY);

    const viewLeft = 0;
    const viewRight = viewW;
    const viewTop = -offsetY - 20;
    const viewBottom = viewH - offsetY + 20;
    const surgeMult = this.surgeActive ? 1.28 : 1;

    this.world.renderBackground(ctx, this.cameraX, viewLeft, viewRight, viewTop, this.time);
    this.world.renderWaterBack(ctx, this.cameraX, viewLeft, viewRight, this.time);
    this.world.renderPlatforms(ctx, this.cameraX, this.time, viewW);
    this.world.renderCoins(ctx, this.cameraX, this.time, viewW);

    this.world.renderMonsters(ctx, this.cameraX, this.time, viewW);
    this.particles.renderBubbles(ctx, this.cameraX, viewW);

    if (
      this.state !== GAME_STATE.START &&
      this.state !== GAME_STATE.LEVEL_SELECT &&
      this.state !== GAME_STATE.SHOP &&
      this.state !== GAME_STATE.SETTINGS &&
      !(this.state === GAME_STATE.CAUGHT && this.player.y > CONFIG.WATER_Y + 52)
    ) {
      this.player.render(ctx, this.cameraX, this.time, this.getEquippedCosmetics());
    }

    this.world.renderWaterFront(ctx, this.cameraX, viewLeft, viewRight, viewBottom, this.time);
    this.world.renderCurrentZones(ctx, this.cameraX, this.time, surgeMult);
    this.particles.render(ctx, this.cameraX, viewW);
    this.particles.renderRain(ctx, this.cameraX, viewLeft, viewRight);

    if (this.state === GAME_STATE.PLAYING && this.player.inWater) {
      const pulse = 0.16 + Math.sin(this.time * 10) * 0.06;
      const dangerGrad = ctx.createLinearGradient(0, CONFIG.WATER_Y - 40, 0, viewBottom);
      dangerGrad.addColorStop(0, 'rgba(200, 38, 38, 0)');
      dangerGrad.addColorStop(1, `rgba(200, 38, 38, ${pulse.toFixed(3)})`);
      ctx.fillStyle = dangerGrad;
      ctx.fillRect(viewLeft, CONFIG.WATER_Y - 40, viewRight - viewLeft, viewBottom - (CONFIG.WATER_Y - 40));
    }

    ctx.restore();
  }

  loop(timestamp) {
    const rawDt = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;
    const dt = clamp(rawDt, 0, CONFIG.MAX_DT);

    this.update(dt);
    this.render();

    requestAnimationFrame((ts) => this.loop(ts));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.waterSurvivalGame = new WaterSurvivalGame();
});
