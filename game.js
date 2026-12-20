(() => {
  "use strict";

  const canvas = document.querySelector("#mazeCanvas");
  let ctx = canvas.getContext("2d");
  const teleporterSprite = new Image();
  teleporterSprite.src = "./assets/teleporter.png";
  const trapClosedSprite = new Image();
  trapClosedSprite.src = "./assets/trap-closed.png";
  const trapOpenSprite = new Image();
  trapOpenSprite.src = "./assets/trap-open.png";
  const meatSprite = new Image();
  meatSprite.src = "./assets/meat.png";
  const collectibleSprite = new Image();
  collectibleSprite.src = "./assets/collectible.png";
  const slidingDoorSprite = new Image();
  slidingDoorSprite.src = "./assets/doors/sliding-door.png";
  const entranceDoorSprite = new Image();
  entranceDoorSprite.src = "./assets/doors/entrance-top-v2.png";
  const crystalShredderSprite = new Image();
  crystalShredderSprite.src = "./assets/crystal-shredder-v1.png";
  const accessReaderSprite = new Image();
  accessReaderSprite.src = "./assets/doors/access-reader-top.png";
  const ventSprite = new Image(); ventSprite.src = "./assets/vents/vent.png";
  const ventTorsoSprite = new Image(); ventTorsoSprite.src = "./assets/vents/torso-topdown.png";
  const ventArmSprite = new Image(); ventArmSprite.src = "./assets/vents/arm-bent.png";
  const ventScareSprite = new Image(); ventScareSprite.src = "./assets/vents/scare-grab.png";
  for (const sprite of [ventTorsoSprite, ventArmSprite, ventScareSprite]) {
    if (sprite.decode) sprite.decode().catch(() => {});
  }
  const bandageSprite = new Image(); bandageSprite.src = "./assets/bandage-natural.png";
  const drillSprite = new Image();
  drillSprite.src = "./assets/impact-drill.png";
  const DRILL_USES = 3;
  const ITEM_NAMES = { collectible: "蓝色水晶", teleporter: "传送器", meat: "肉块", trap: "捕兽夹", keycard: "门卡", bandage: "绷带", drill: "冲击钻" };
  const ITEM_HINTS = {
    drill: "左键钻开相邻墙格",
    meat: "可投掷以吸引怪物前去进食",
    teleporter: "鼠标左键进入全地图瞄准",
    trap: "鼠标左键放在脚下",
    keycard: "靠近滑动门，左键点击旁边的刷卡机",
  };
  const ACCESS_READER_SPRITE_CONTENT = { x: 79, y: 240, width: 2014, height: 242 };
  const monsterWalkSprite = new Image();
  monsterWalkSprite.src = "./assets/monster/walk.png";
  const monsterChaseSprite = new Image();
  monsterChaseSprite.src = "./assets/monster/chase.png";
  const monsterEatSprite = new Image();
  monsterEatSprite.src = "./assets/monster/eat.png";
  const monsterPartsSprite = new Image();
  monsterPartsSprite.src = "./assets/monster/parts.png";
  const wormHeadSprite = new Image();
  wormHeadSprite.src = "./assets/worm/head.png";
  const wormBodySprite = new Image();
  wormBodySprite.src = "./assets/worm/body.png";
  const wormTailSprite = new Image();
  wormTailSprite.src = "./assets/worm/tail.png";
  const wallTextureSprites = [
    "./assets/walls/brushed-steel.png",
    "./assets/walls/concrete-panels.png",
    "./assets/walls/painted-metal.png",
    "./assets/walls/armored-panels.png",
    "./assets/walls/ribbed-steel.png",
    "./assets/walls/perforated-steel.png",
  ].map((src) => {
    const image = new Image();
    image.src = src;
    return image;
  });
  const floorTextureSprites = [
    "./assets/floors/brushed-steel.png",
    "./assets/floors/diamond-plate.png",
    "./assets/floors/embossed-steel.png",
    "./assets/floors/modular-steel.png",
  ].map((src) => {
    const image = new Image();
    image.src = src;
    return image;
  });
  let wallShadowMaskCanvas = null;
  let monsterCollisionCanvas = null;
  let monsterCollisionMaskMode = false;
  let monsterCollisionPixelsAvailable = true;
  const mobileTerrainTextureCache = new WeakMap();

  function getMobileTerrainTexture(texture) {
    if (inputMode !== "mobile" || !texture?.naturalWidth) return texture;
    const maxTextureSize = MOBILE_GRAPHICS_PRESETS[activeGraphicsLevel].textureSize;
    let textureSizes = mobileTerrainTextureCache.get(texture);
    if (!textureSizes) {
      textureSizes = new Map();
      mobileTerrainTextureCache.set(texture, textureSizes);
    }
    const cached = textureSizes.get(maxTextureSize);
    if (cached) return cached;
    const scale = Math.min(1, maxTextureSize / Math.max(texture.naturalWidth, texture.naturalHeight));
    const bitmap = document.createElement("canvas");
    bitmap.width = Math.max(1, Math.round(texture.naturalWidth * scale));
    bitmap.height = Math.max(1, Math.round(texture.naturalHeight * scale));
    const bitmapContext = bitmap.getContext("2d");
    bitmapContext.imageSmoothingEnabled = true;
    bitmapContext.imageSmoothingQuality = "medium";
    bitmapContext.drawImage(texture, 0, 0, bitmap.width, bitmap.height);
    textureSizes.set(maxTextureSize, bitmap);
    return bitmap;
  }

  function getTextureVariationIndex(x, y, salt, textureCount) {
    let hash = Math.imul(x + 31, 0x45d9f3b) ^ Math.imul(y + 17, 0x45d9f3b) ^ salt;
    hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
    hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
    hash ^= hash >>> 16;
    const variation = (hash >>> 0) % 60;
    if (variation < 30) return 0;
    return 1 + Math.floor(((variation - 30) * (textureCount - 1)) / 30);
  }
  const ui = {
    delivered: document.querySelector("#progressText"),
    progress: document.querySelector("#progressFill"),
    inventoryCount: document.querySelector("#inventoryCount"),
    slots: [document.querySelector("#slot0"), document.querySelector("#slot1")],
    staminaFill: document.querySelector("#staminaFill"),
    staminaTrack: document.querySelector(".stamina-track"),
    staminaText: document.querySelector("#staminaText"),
    staminaState: document.querySelector("#staminaState"),
    mentalHealthFill: document.querySelector("#mentalHealthFill"),
    mentalHealthTrack: document.querySelector("#mentalHealthTrack"),
    mentalHealthText: document.querySelector("#mentalHealthValue"),
    toast: document.querySelector("#toast"),
    result: document.querySelector("#resultOverlay"),
    threatStatus: document.querySelector("#threatStatus"),
    threatText: document.querySelector("#threatText"),
    threatIQ: document.querySelector("#threatIQ"),
    scare: document.querySelector("#scareOverlay"),
    wormScare: document.querySelector("#wormScareOverlay"),
    senseBadge: document.querySelector("#senseBadge"),
    senseBadgeText: document.querySelector("#senseBadgeText"),
    senseOverlay: document.querySelector("#senseOverlay"),
    senseResult: document.querySelector("#senseResult"),
    iqDisplay: document.querySelector("#iqDisplay"),
    senseIntro: document.querySelector("#senseIntro"),
    roundCountdown: document.querySelector("#roundCountdown"),
    roundCountdownTrack: document.querySelector("#roundCountdownTrack"),
    skipRoundIntro: document.querySelector("#skipRoundIntro"),
    pauseOverlay: document.querySelector("#pauseOverlay"),
    resumePauseButton: document.querySelector("#resumePauseButton"),
    mobileDropButton: document.querySelector("#mobileDrop"),
    graphicsQualitySelect: document.querySelector("#graphicsQualitySelect"),
    graphicsQualityHint: document.querySelector("#graphicsQualityHint"),
    cheatOverlay: document.querySelector("#cheatOverlay"),
    closeCheatMenu: document.querySelector("#closeCheatMenu"),
    cheatCoordinates: document.querySelector("#cheatCoordinates"),
    cheatMonsterPosition: document.querySelector("#cheatMonsterPosition"),
    cheatWormPosition: document.querySelector("#cheatWormPosition"),
    cheatFeedback: document.querySelector("#cheatFeedback"),
    cheatHealthControls: document.querySelectorAll("#cheatOverlay [data-health-part]"),
    wormEntryWarning: document.querySelector("#wormEntryWarning"),
    wormEntryWarningText: document.querySelector("#wormEntryWarningText"),
    cheatSpeedValue: document.querySelector("#cheatSpeedValue"),
    cheatInvulnerableLabel: document.querySelector("#cheatInvulnerableLabel"),
    cheatNoclipLabel: document.querySelector("#cheatNoclipLabel"),
    cheatMonsterLabel: document.querySelector("#cheatMonsterLabel"),
    cheatWormLabel: document.querySelector("#cheatWormLabel"),
    cheatStaminaLabel: document.querySelector("#cheatStaminaLabel"),
    cheatCoordinatesLabel: document.querySelector("#cheatCoordinatesLabel"),
    cheatLevelTarget: document.querySelector("#cheatLevelTarget"),
    soundPanel: document.querySelector("#soundPanel"),
    soundLevelText: document.querySelector("#soundLevelText"),
    soundBars: [document.querySelector("#soundBar1"), document.querySelector("#soundBar2")],
  };

  const resultEyebrow = document.querySelector("#resultEyebrow");
  const resultTitle = document.querySelector("#resultTitle");
  const resultCopy = document.querySelector("#resultCopy");
  const playAgainLabel = document.querySelector("#playAgainLabel");
  const scareImage = ui.scare.querySelector(".scare-face-image");
  if (scareImage?.decode) scareImage.decode().catch(() => {});

  const LOGICAL_COLS = 21;
  const LOGICAL_ROWS = 15;
  const CORRIDOR_SCALE = 3;
  const ROOM_PADDING = 8;
  const COLS = LOGICAL_COLS * CORRIDOR_SCALE + ROOM_PADDING * 2;
  const ROWS = LOGICAL_ROWS * CORRIDOR_SCALE + ROOM_PADDING * 2;
  const NORMAL_SPEED = 4.1;
  const SPRINT_MULTIPLIER = 1.6;
  const STAMINA_DRAIN_SECONDS = 4;
  const STAMINA_RESTORE_SECONDS = 6;
  const MENTAL_HEALTH_EXPOSURE_DELAY_SECONDS = 5;
  const MENTAL_HEALTH_DRAIN_PER_SECOND = 1;
  const MAX_LEVEL_COLLECTIBLES = 9;
  const SLIDING_DOOR_ANIMATION_SECONDS = 0.52;
  const ENTRANCE_DOOR_ANIMATION_SECONDS = 1.1;
  const VENT_GRAB_RANGE = 5;
  const VENT_STRUGGLE_DRAIN_PER_SECOND = 0.20;
  const VENT_STRUGGLE_GAIN_PER_PRESS = 0.09;
  const HEAD_BLEED_SECONDS = 5;
  const HYPOXIA_DEATH_SECONDS = 6;
  const BREATH_HOLD_LIMIT_SECONDS = 50;
  const BREATH_INHALE_SECONDS = 3;
  const BREATH_EXHALE_SECONDS = 2.6;
  const VENT_RETREAT_SECONDS = 0.55;
  const MONSTER_PROXIMITY_LOCK_RANGE = 3;
  const MONSTER_EAT_SECONDS = 2.2;
  const TRAP_HOLD_SECONDS = 3.5;
  const GIANT_WORM_LENGTH = 40;
  const GIANT_WORM_WIDTH = 3;
  const GIANT_WORM_SEGMENT_SPACING = 1;
  const GIANT_WORM_SPEED = NORMAL_SPEED * SPRINT_MULTIPLIER * 1.1;
  const GIANT_WORM_LOSE_TARGET_DISTANCE = 30;
  const GIANT_WORM_MEMORY_SECONDS = 5;
  const GIANT_WORM_LOSE_SIGHT_GRACE_SECONDS = 0.4;
  const GIANT_WORM_SIGHT_CONFIRM_SECONDS = 0.4;
  const GIANT_WORM_FLEE_DISTANCE = 12;
  const GIANT_WORM_FLEE_SAFE_DISTANCE = GIANT_WORM_WIDTH / 2 + 3.2;
  const GIANT_WORM_FLEE_MAX_PATH = 14;
  const GIANT_WORM_FLEE_REPATH_SECONDS = 0.38;
  const MAX_HEARABLE_WALLS = 2;
  const MOBILE_GRAPHICS_PRESETS = {
    low: { label: "低画质", textureSize: 32, renderScale: 1 },
    medium: { label: "中画质", textureSize: 64, renderScale: 1.5 },
    high: { label: "高画质", textureSize: 96, renderScale: 2 },
  };
  const MOBILE_GRAPHICS_SETTING_KEY = "mazeMobileGraphics";
  function detectInitialMobileGraphicsLevel() {
    const memory = Number(navigator.deviceMemory) || 0;
    const cores = Number(navigator.hardwareConcurrency) || 0;
    if ((memory > 0 && memory <= 3) || (cores > 0 && cores <= 4)) return "low";
    if (memory >= 8 && cores >= 8) return "high";
    return "medium";
  }
  let mobileGraphicsSetting = "auto";
  try {
    const savedGraphicsSetting = window.localStorage?.getItem(MOBILE_GRAPHICS_SETTING_KEY);
    if (savedGraphicsSetting === "auto" || MOBILE_GRAPHICS_PRESETS[savedGraphicsSetting]) {
      mobileGraphicsSetting = savedGraphicsSetting;
    }
  } catch (_) {}
  let activeGraphicsLevel = mobileGraphicsSetting === "auto" ? detectInitialMobileGraphicsLevel() : mobileGraphicsSetting;
  let autoGraphicsElapsedMs = 0;
  let autoGraphicsFrameCount = 0;
  let autoGraphicsSlowWindows = 0;
  let autoGraphicsFastWindows = 0;
  let autoGraphicsCooldownMs = 0;
  const PLAYER_RADIUS = 0.22;
  const PLAYER_VISIBLE_RADIUS = 0.28;
  const MONSTER_HITBOX_LENGTH = 4;
  const MONSTER_HITBOX_WIDTH = 2;
  const MONSTER_HITBOX_FORWARD_OFFSET = 0.9;
  const WORM_MONSTER_KNOCKBACK_SPEED = 8.5;
  const WORM_MONSTER_KNOCKBACK_SECONDS = 0.42;
  const WORM_MONSTER_REASSEMBLY_SECONDS = 2.6;
  const keys = new Set();
  let inputMode = "desktop";
  const touchInput = { x: 0, y: 0, sprint: false, joystickPointer: null, sprintPointer: null };
  const touchBreaths = new Map();
  const MOBILE_CHECKPOINT_KEY = "mazeMobileCheckpointV1";
  let mobileCheckpointCache = null;
  let mobileCheckpointFeedback = "";
  let lastRoundSucceeded = false;
  let selectedBandageHand = null;
  let world;
  let levelConnection = null;
  let player;
  let monster;
  let giantWorm;
  let inventory;
  let levelNumber = 1;
  let levelCollectibles = 0;
  let statusOpen = false;
  let bodyHealth = {};
  let ventGrab = null;
  let bandageUse = null;
  let fatalCondition = null;
  let breathing = { air: 1, phase: "inhaleReady", elapsed: 0, withoutBreath: 0 };
  let tinnitusAudio = null;
  let lowAirTinnitus = null;
  let lowAirWarningTimer = 0;
  let headVisionSeverity = 0;
  let mentalHealth = 100;
  let monsterExposureSeconds = 0;
  let selectedInventorySlot = 0;
  let teleporterAimActive = false;
  let teleporterTerrain = null;
  let teleporterAimPointer = null;
  let teleporterAimZoom = 1;
  let teleporterAimPanX = 0;
  let teleporterAimPanY = 0;
  let teleporterAimDrag = null;
  let delivered;
  let collectibles;
  let stamina;
  let sprintLocked;
  let sprinting = false;
  let gameOver = false;
  let gamePaused = false;
  let cheatMenuOpen = false;
  let cheatReturnToPause = false;
  let playerInvulnerable = false;
  let playerNoClip = false;
  let playerSpeedMultiplier = 1;
  let monsterDisabled = false;
  let wormDisabled = false;
  let infiniteStamina = false;
  let showCheatCoordinates = false;
  let cheatCoordinatesTimer = 0;
  let playerDeaths = 0;
  try { playerDeaths = Math.max(0, Number(window.sessionStorage?.getItem("mazePlayerDeaths")) || 0); } catch (_) {}
  let monsterEverSeen = false;
  try { monsterEverSeen = window.sessionStorage?.getItem("mazeMonsterSeen") === "1"; } catch (_) {}
  let monsterSpottedThisLevel = false;
  let dialogueInputOpen = false;
  let activeDialogue = null;
  let dialogueQueue = [];
  let dialogueTones = [];
  let speechCooldowns = {};
  let crystalSeenCount = 0;
  let roundActive = false;
  let iqShuffleBag = [];
  let exitReady = true;
  let blockedNoticeItem = null;
  let toastTimeout;
  let lastFrame = 0;
  let animationTime = 0;
  let scareTimeout;
  let roundStartTimeout;
  let roundStartInterval;
  let audioContext = null;
  let masterAudioGain = null;
  let audioVolume = 100;
  try {
    const savedVolume = Number(window.localStorage?.getItem("mazeAudioVolume"));
    if (Number.isFinite(savedVolume) && window.localStorage?.getItem("mazeAudioVolume") !== null) {
      audioVolume = Math.max(0, Math.min(100, Math.round(savedVolume)));
    }
  } catch (_) {}
  let playerFootstepTimer = 0;
  let monsterFootstepTimer = 0;
  let playerFootstepIndex = 0;
  let screamAtmosphereSources = [];
  let screamAtmosphereNodes = [];
  let giantWormAudio = null;
  let shredderAudio = null;
  let entranceDoorAudio = null;
  let injuryAudioFilter = null;
  let heartbeatTimer = 0;
  let breathSoundTimer = 0;
  let breathWarningTimer = 0;
  let bandageSoundTimer = 0;
  let abdomenDamageTimer = 0;
  let abdomenCriticalTimer = 0;
  let view = { width: 0, height: 0, dpr: 1, tile: 1, left: 0, top: 0 };

  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const shuffle = (array) => {
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  };

  function getAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  }

  function getMasterAudioOutput(context) {
    if (!masterAudioGain) {
      masterAudioGain = context.createGain();
      masterAudioGain.gain.value = audioVolume / 100;
      masterAudioGain.connect(context.destination);
    }
    return masterAudioGain;
  }

  function setAudioVolume(value) {
    audioVolume = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    const slider = document.querySelector("#gameVolumeSlider");
    const output = document.querySelector("#gameVolumeValue");
    if (slider) {
      slider.value = String(audioVolume);
      slider.style.setProperty("--volume-fill", `${audioVolume}%`);
    }
    if (output) output.value = output.textContent = `${audioVolume}%`;
    if (masterAudioGain && audioContext) {
      masterAudioGain.gain.setTargetAtTime(audioVolume / 100, audioContext.currentTime, .025);
    }
    try { window.localStorage?.setItem("mazeAudioVolume", String(audioVolume)); } catch (_) {}
  }

  function environmentOutput(context) {
    if (!injuryAudioFilter) {
      injuryAudioFilter = context.createBiquadFilter();
      injuryAudioFilter.type = "lowpass";
      injuryAudioFilter.frequency.value = 18000;
      injuryAudioFilter.connect(getMasterAudioOutput(context));
    }
    return injuryAudioFilter;
  }

  function updateInjuryAudioFilter() {
    if (!injuryAudioFilter || !audioContext) return;
    const headInjury = Math.max(0, (50 - (bodyHealth.head ?? 100)) / 50);
    const fatalProgress = fatalCondition?.kind === "head" ? fatalCondition.elapsed / fatalCondition.duration : 0;
    const intensity = Math.max(headInjury * .45, fatalProgress);
    injuryAudioFilter.frequency.setTargetAtTime(18000 - intensity * 16500, audioContext.currentTime, .12);
  }

  function playInjuryNoise(duration, volume, frequency, rising = false) {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * duration)), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.min(.3, volume * 3), now + duration * (rising ? .65 : .15));
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter); filter.connect(gain); gain.connect(getMasterAudioOutput(context));
    source.start(now); source.stop(now + duration + .01);
  }

  function playInjuryImpact(part, damage) {
    const context = getAudioContext();
    if (!context) return;
    const strength = Math.min(1, .25 + damage / 100);
    const pitch = part === "head" ? 78 : part === "chest" ? 105 : part.includes("Leg") ? 95 : 135;
    playTone(context, pitch, context.currentTime, .18, .14 * strength, "sine", 48);
    playInjuryNoise(.16, .035 * strength, part.includes("Arm") ? 1250 : 450);
  }

  function updateInjurySounds(seconds) {
    updateInjuryAudioFilter();
    const fatal = fatalCondition?.kind;
    const headSeverity = Math.max(0, (50 - bodyHealth.head) / 50);
    if (headSeverity > 0 || fatal === "hypoxia") {
      heartbeatTimer -= seconds;
      if (heartbeatTimer <= 0) {
        const context = getAudioContext();
        const severity = fatal ? Math.min(1, .5 + fatalCondition.elapsed / fatalCondition.duration * .5) : headSeverity * .55;
        if (context) {
          playTone(context, 62, context.currentTime, .12, .06 + severity * .07, "sine", 44);
          playTone(context, 52, context.currentTime + .16, .12, .045 + severity * .05, "sine", 38);
        }
        heartbeatTimer = 1.15 - severity * .35;
      }
    } else heartbeatTimer = 0;
    if (!fatal && bodyHealth.chest < 10) {
      breathSoundTimer -= seconds;
      if (breathSoundTimer <= 0) {
        playInjuryNoise(.42, .022, 850, true);
        breathSoundTimer = 4;
      }
      breathWarningTimer -= seconds;
      if (breathing.withoutBreath >= 12 && breathWarningTimer <= 0) {
        playInjuryNoise(.32, .04, 1250);
        breathWarningTimer = 8;
      }
    } else { breathSoundTimer = 0; breathWarningTimer = 0; }
  }

  function playTone(context, frequency, startTime, duration, volume, type = "sine", endFrequency = frequency) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    if (endFrequency !== frequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + Math.min(0.012, duration * 0.18));
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(environmentOutput(context));
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.015);
  }

  function sayPlayerLine(text, immediate = false, tone = "normal") {
    const clean = String(text).trim();
    if (!clean) return;
    if (immediate) { dialogueQueue = []; dialogueTones = []; activeDialogue = null; }
    dialogueQueue.push(clean);
    dialogueTones.push(tone);
    if (dialogueQueue.length > 5) { dialogueQueue.shift(); dialogueTones.shift(); }
  }

  function saySituation(key, lines, cooldown, chance = 1) {
    if ((speechCooldowns[key] || 0) > 0 || !lines.length) return false;
    if (Math.random() >= chance) return false;
    speechCooldowns[key] = cooldown;
    sayPlayerLine(lines[randInt(0, lines.length - 1)], false, key);
    return true;
  }

  function updateSituationCooldowns(seconds) {
    for (const key of Object.keys(speechCooldowns)) speechCooldowns[key] = Math.max(0, speechCooldowns[key] - seconds);
  }

  function updateInjuryDialogue() {
    const labels = { head: "头部", chest: "胸部", abdomen: "腹部", leftArm: "左臂", rightArm: "右臂", leftLeg: "左腿", rightLeg: "右腿" };
    const injured = Object.keys(labels).filter((part) => bodyHealth[part] < 20);
    if (injured.length) {
      const part = injured.reduce((worst, next) => bodyHealth[next] < bodyHealth[worst] ? next : worst);
      saySituation("injury", ["先处理伤口......", "我好像流了很多血。", "有点疼哈。", `我的${labels[part]}部位受伤严重！`], 25);
    }
    if (!fatalCondition && bodyHealth.chest < 10 && breathing.air > 0 && breathing.air <= .2) {
      saySituation("air", ["吸气……呼气……别忘了呼吸。", "不行，喘不过来了……", "我真求你了！"], 18);
    }
  }

  function updateMentalDialogue() {
    if (mentalHealth <= 25) saySituation("mental", ["刚才那声音……是真的吧？", "不对，我是不是来过这里？", "我要疯了！", "我要回家找妈妈！"], 35);
  }

  function clearPlayerDialogue() {
    dialogueQueue = [];
    dialogueTones = [];
    activeDialogue = null;
    document.querySelector("#playerDialogue").hidden = true;
    dialogueInputOpen = false;
    document.querySelector("#dialogueForm").hidden = true;
  }

  function updatePlayerDialogue(seconds) {
    document.querySelector("#playerDialogue").classList.toggle("above-struggle", Boolean(ventGrab));
    if (!activeDialogue && dialogueQueue.length) {
      const text = dialogueQueue.shift();
      const tone = dialogueTones.shift() || "normal";
      const urgent = ["ventGrab", "worm", "monster", "lured"].includes(tone);
      const strained = ["injury", "air", "mental"].includes(tone);
      const profile = urgent
        ? { pitch: 890, wave: "triangle", speed: .045, interval: .085, volume: .075 }
        : strained ? { pitch: 470, wave: "sine", speed: .075, interval: .145, volume: .075 }
          : { pitch: 670, wave: "sine", speed: .055, interval: .11, volume: .07 };
      activeDialogue = { chars: Array.from(text), elapsed: 0, shown: 0, hold: 0, nextBlipAt: 0, profile };
      document.querySelector("#playerDialogueText").textContent = "";
      document.querySelector("#playerDialogue").hidden = false;
    }
    if (!activeDialogue) return;
    const line = activeDialogue;
    line.elapsed += seconds;
    const count = Math.min(line.chars.length, Math.floor(line.elapsed / line.profile.speed));
    if (count > line.shown) {
      line.shown = count;
      document.querySelector("#playerDialogueText").textContent = line.chars.slice(0, count).join("");
      if (line.elapsed >= line.nextBlipAt && /[^\s\p{P}]/u.test(line.chars[count - 1])) {
        const context = getAudioContext();
        const pitch = line.profile.pitch + (count % 3 - 1) * (line.profile.pitch > 800 ? 70 : 30);
        if (context) playTone(context, pitch, context.currentTime, .065, line.profile.volume, line.profile.wave, pitch * .82);
        line.nextBlipAt = line.elapsed + line.profile.interval;
      }
    }
    if (line.shown === line.chars.length) {
      line.hold += seconds;
      if (line.hold >= 1.3 + Math.min(6, line.chars.length * .12)) {
        activeDialogue = null;
        document.querySelector("#playerDialogue").hidden = true;
      }
    }
  }

  function setDialogueInput(open) {
    if (open && (!roundActive || gameOver || gamePaused || cheatMenuOpen || statusOpen || teleporterAimActive || ventGrab)) return;
    dialogueInputOpen = open;
    document.querySelector("#dialogueForm").hidden = !open;
    keys.clear();
    sprinting = false;
    if (open) document.querySelector("#dialogueInput").focus();
    else canvas.focus();
  }

  function speakOnEntry() {
    const returning = ["怎么又是这儿？", "又一次吗？", "别再来了..."];
    sayPlayerLine(playerDeaths ? returning[randInt(0, returning.length - 1)] : "这里是......", false, "entry");
  }

  function stopShredderSound() {
    if (!shredderAudio) return;
    for (const source of shredderAudio.sources) {
      try { source.stop(); } catch (_) {}
    }
    for (const node of [...shredderAudio.sources, ...shredderAudio.nodes]) node.disconnect();
    shredderAudio = null;
  }

  function startShredderSound() {
    if (shredderAudio) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const motor = context.createOscillator(), overtone = context.createOscillator();
    const filter = context.createBiquadFilter(), gain = context.createGain();
    motor.type = "sawtooth"; motor.frequency.setValueAtTime(68, now);
    overtone.type = "triangle"; overtone.frequency.setValueAtTime(137, now);
    filter.type = "lowpass"; filter.frequency.setValueAtTime(520, now);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.10, now + .12);
    motor.connect(filter); overtone.connect(filter); filter.connect(gain); gain.connect(environmentOutput(context));
    shredderAudio = { sources: [motor, overtone], nodes: [filter, gain] };
    motor.start(now); overtone.start(now);
  }

  function updateShredder(seconds) {
    if (!world?.shredderTimer) return;
    world.shredderTimer = Math.max(0, world.shredderTimer - seconds);
    if (world.shredderTimer > 0) startShredderSound();
    else stopShredderSound();
  }

  function stopEntranceDoorSound() {
    if (!entranceDoorAudio) return;
    for (const source of entranceDoorAudio.sources) {
      try { source.stop(); } catch (_) {}
    }
    for (const node of [...entranceDoorAudio.sources, ...entranceDoorAudio.nodes]) node.disconnect();
    entranceDoorAudio = null;
  }

  function startEntranceDoorSound(opening) {
    if (entranceDoorAudio) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * .45));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const phase = i / context.sampleRate;
      samples[i] = (Math.random() * 2 - 1) * (.55 + .45 * Math.sin(phase * 95));
    }
    const friction = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const motor = context.createOscillator();
    const gain = context.createGain();
    friction.buffer = buffer;
    friction.loop = true;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(opening ? 1100 : 800, now);
    motor.type = "sawtooth";
    motor.frequency.setValueAtTime(opening ? 95 : 78, now);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.065, now + .08);
    friction.connect(filter); filter.connect(gain); motor.connect(gain);
    gain.connect(environmentOutput(context));
    entranceDoorAudio = { sources: [friction, motor], nodes: [filter, gain] };
    friction.start(now); motor.start(now);
  }

  function playFootstepSound(actor, running = false, volumeScale = 1) {
    const context = getAudioContext();
    if (!context) return;
    const isMonster = actor === "monster";
    const now = context.currentTime;
    const duration = isMonster ? 0.19 : 0.075;
    const sampleCount = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < sampleCount; index += 1) {
      const fade = 1 - index / sampleCount;
      samples[index] = (Math.random() * 2 - 1) * fade * fade;
    }

    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    noise.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(isMonster ? 280 : running ? 1250 : 950, now);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime((isMonster ? 0.19 : running ? 0.058 : 0.043) * volumeScale, now + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    noise.connect(filter);
    filter.connect(envelope);
    envelope.connect(environmentOutput(context));
    noise.start(now);
    noise.stop(now + duration);

    if (isMonster) {
      playTone(context, 68, now, 0.2, 0.112 * volumeScale, "sine", 38);
    } else {
      const alternatingPitch = playerFootstepIndex % 2 ? 132 : 164;
      playTone(context, running ? alternatingPitch * 1.12 : alternatingPitch, now, 0.085, 0.027 * volumeScale, "triangle", 78);
      const legHealth = playerFootstepIndex % 2 ? bodyHealth.rightLeg : bodyHealth.leftLeg;
      const injury = Math.max(0, (60 - legHealth) / 60);
      if (injury > 0) {
        playTone(context, 90, now, .12, .07 * injury, "sine", 52);
        if (legHealth < 30) playInjuryNoise(.16, .015 * injury, 650);
      }
      playerFootstepIndex += 1;
    }
  }

  function monsterFootstepVolume() {
    if (!monster || !player) return 0.025;
    const distance = Math.hypot(monster.x - player.x, monster.y - player.y);
    const proximity = Math.max(0, Math.min(1, 1 - distance / 14));
    return 0.025 + 2.75 * Math.pow(proximity, 1.6);
  }

  function updateFootstepAudio(actor, moving, seconds, running = false) {
    const isPlayer = actor === "player";
    const timer = isPlayer ? playerFootstepTimer : monsterFootstepTimer;
    if (!moving) {
      if (isPlayer) playerFootstepTimer = 0;
      else monsterFootstepTimer = 0;
      return;
    }
    const nextTimer = timer - seconds;
    if (nextTimer <= 0) {
      playFootstepSound(actor, running, isPlayer ? 4 : monsterFootstepVolume() * 2);
      const interval = isPlayer ? (running ? 0.245 : 0.365) / legMovementFactor() : running ? 0.32 : 0.52;
      if (isPlayer) playerFootstepTimer = interval;
      else monsterFootstepTimer = interval;
    } else if (isPlayer) playerFootstepTimer = nextTimer;
    else monsterFootstepTimer = nextTimer;
  }

  function playChime(notes, spacing = 0.09) {
    const context = getAudioContext();
    if (!context) return;
    const startTime = context.currentTime;
    notes.forEach((frequency, index) => {
      playTone(context, frequency, startTime + index * spacing, 0.68, 0.065, "sine");
      playTone(context, frequency * 2, startTime + index * spacing, 0.42, 0.014, "sine");
    });
  }

  function playButtonSound() {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    playTone(context, 205, now, 0.14, 0.075, "sine", 92);
    playTone(context, 410, now, 0.09, 0.02, "triangle", 205);
  }

  function playGiantWormRoar() {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    playTone(context, 155, now, 1.15, 0.16, "sawtooth", 42);
    playTone(context, 78, now, 1.05, 0.19, "triangle", 29);

    const duration = 1.1;
    const sampleCount = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < sampleCount; index += 1) {
      const progress = index / sampleCount;
      const fade = Math.sin(Math.PI * progress) ** 0.7;
      samples[index] = (Math.random() * 2 - 1) * fade;
    }
    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    noise.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(430, now);
    filter.Q.setValueAtTime(0.7, now);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(0.13, now + 0.08);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    noise.connect(filter);
    filter.connect(envelope);
    envelope.connect(environmentOutput(context));
    noise.start(now);
    noise.stop(now + duration);
  }

  function startGiantWormMovementSound() {
    if (giantWormAudio) return;
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.connect(environmentOutput(context));

    const rumbleGain = context.createGain();
    rumbleGain.gain.setValueAtTime(0.23, now);
    const rumble = context.createOscillator();
    rumble.type = "sawtooth";
    rumble.frequency.setValueAtTime(42, now);
    rumble.connect(rumbleGain);
    rumbleGain.connect(master);

    const railGain = context.createGain();
    railGain.gain.setValueAtTime(0.09, now);
    const railTone = context.createOscillator();
    railTone.type = "triangle";
    railTone.frequency.setValueAtTime(68, now);
    railTone.connect(railGain);
    railGain.connect(master);

    const clatterGain = context.createGain();
    clatterGain.gain.setValueAtTime(0.05, now);
    const clatter = context.createOscillator();
    clatter.type = "square";
    clatter.frequency.setValueAtTime(46, now);
    clatter.connect(clatterGain);
    clatterGain.connect(master);
    const wheelPulse = context.createOscillator();
    const wheelPulseDepth = context.createGain();
    wheelPulse.type = "sine";
    wheelPulse.frequency.setValueAtTime(2.7, now);
    wheelPulseDepth.gain.setValueAtTime(0.045, now);
    wheelPulse.connect(wheelPulseDepth);
    wheelPulseDepth.connect(clatterGain.gain);

    const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const noiseSamples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noiseSamples.length; index += 1) noiseSamples[index] = (Math.random() * 2 - 1) * 0.22;
    const railNoise = context.createBufferSource();
    railNoise.buffer = noiseBuffer;
    railNoise.loop = true;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(260, now);
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(0.17, now);
    railNoise.connect(lowpass);
    lowpass.connect(noiseGain);
    noiseGain.connect(master);

    const sources = [rumble, railTone, clatter, wheelPulse, railNoise];
    const nodes = [master, rumbleGain, railGain, clatterGain, wheelPulseDepth, lowpass, noiseGain];
    sources.forEach((source) => source.start(now));
    giantWormAudio = { master, sources, nodes };
  }

  function stopGiantWormMovementSound() {
    if (!giantWormAudio) return;
    for (const source of giantWormAudio.sources) {
      try { source.stop(); } catch {}
    }
    for (const node of [...giantWormAudio.sources, ...giantWormAudio.nodes]) node.disconnect();
    giantWormAudio = null;
  }

  function updateGiantWormMovementSound() {
    if (!giantWorm || wormDisabled || !giantWorm.active || !roundActive || gamePaused || cheatMenuOpen || teleporterAimActive || gameOver) {
      if (giantWormAudio) stopGiantWormMovementSound();
      return;
    }
    if (!giantWormAudio && giantWorm.moving) startGiantWormMovementSound();
    if (!giantWormAudio) return;
    const closestDistance = Math.min(...giantWorm.segments.map((segment) => Math.hypot(player.x - segment.x, player.y - segment.y)));
    const distanceFalloff = Math.max(0, 1 - closestDistance / 58);
    const volume = giantWorm.moving ? Math.max(0.0001, 0.52 * distanceFalloff ** 1.7) : 0.0001;
    giantWormAudio.master.gain.setTargetAtTime(volume, audioContext.currentTime, 0.14);
  }

  function playScareAmbience(cause = "monster") {
    if (cause === "monster") startMonsterScareSound();
    else if (cause === "worm") startWormScareSound();
    else startScreamAtmosphere();
  }

  function stopScareAmbience() {
    stopScreamAtmosphere();
  }

  function startMonsterScareSound() {
    stopScareAmbience();
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    const master = context.createGain();
    const limiter = context.createDynamicsCompressor();
    master.gain.setValueAtTime(.75, now);
    limiter.threshold.setValueAtTime(-14, now);
    limiter.knee.setValueAtTime(12, now);
    limiter.ratio.setValueAtTime(12, now);
    limiter.attack.setValueAtTime(.003, now);
    limiter.release.setValueAtTime(.18, now);
    master.connect(limiter);
    limiter.connect(getMasterAudioOutput(context));

    const impactBuffer = context.createBuffer(1, Math.floor(context.sampleRate * .7), context.sampleRate);
    const samples = impactBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) {
      const t = i / context.sampleRate;
      samples[i] = (Math.random() * 2 - 1) * Math.exp(-t * 9);
    }
    const impact = context.createBufferSource();
    const impactFilter = context.createBiquadFilter();
    const impactGain = context.createGain();
    impact.buffer = impactBuffer;
    impactFilter.type = "lowpass";
    impactFilter.frequency.setValueAtTime(1800, now);
    impactFilter.frequency.exponentialRampToValueAtTime(180, now + .55);
    impactGain.gain.setValueAtTime(.48, now);
    impact.connect(impactFilter); impactFilter.connect(impactGain); impactGain.connect(master);

    const thump = context.createOscillator();
    const thumpGain = context.createGain();
    thump.type = "sine";
    thump.frequency.setValueAtTime(145, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + .48);
    thumpGain.gain.setValueAtTime(.0001, now);
    thumpGain.gain.exponentialRampToValueAtTime(.42, now + .012);
    thumpGain.gain.exponentialRampToValueAtTime(.0001, now + .65);
    thump.connect(thumpGain); thumpGain.connect(master);

    const growl = context.createOscillator();
    const growlFilter = context.createBiquadFilter();
    const growlGain = context.createGain();
    const growlTremolo = context.createOscillator();
    const growlDepth = context.createGain();
    growl.type = "sawtooth";
    growl.frequency.setValueAtTime(92, now);
    growl.frequency.exponentialRampToValueAtTime(56, now + 1.9);
    growlFilter.type = "bandpass";
    growlFilter.frequency.setValueAtTime(480, now);
    growlFilter.frequency.exponentialRampToValueAtTime(250, now + 1.9);
    growlFilter.Q.setValueAtTime(.8, now);
    growlGain.gain.setValueAtTime(.0001, now);
    growlGain.gain.exponentialRampToValueAtTime(.18, now + .12);
    growlGain.gain.setValueAtTime(.18, now + 1.25);
    growlGain.gain.exponentialRampToValueAtTime(.0001, now + 2.15);
    growlTremolo.frequency.setValueAtTime(22, now);
    growlDepth.gain.setValueAtTime(12, now);
    growlTremolo.connect(growlDepth); growlDepth.connect(growl.frequency);
    growl.connect(growlFilter); growlFilter.connect(growlGain); growlGain.connect(master);

    const shriek = context.createOscillator();
    const shriekFilter = context.createBiquadFilter();
    const shriekGain = context.createGain();
    const vibrato = context.createOscillator();
    const vibratoDepth = context.createGain();
    shriek.type = "sawtooth";
    shriek.frequency.setValueAtTime(340, now);
    shriek.frequency.exponentialRampToValueAtTime(690, now + .24);
    shriek.frequency.exponentialRampToValueAtTime(490, now + .82);
    shriek.frequency.exponentialRampToValueAtTime(1150, now + 1.08);
    shriek.frequency.exponentialRampToValueAtTime(430, now + 2.1);
    shriekFilter.type = "bandpass";
    shriekFilter.frequency.setValueAtTime(1600, now);
    shriekFilter.Q.setValueAtTime(.65, now);
    shriekGain.gain.setValueAtTime(.0001, now);
    shriekGain.gain.exponentialRampToValueAtTime(.12, now + .09);
    shriekGain.gain.setValueAtTime(.11, now + .82);
    shriekGain.gain.exponentialRampToValueAtTime(.24, now + 1.05);
    shriekGain.gain.exponentialRampToValueAtTime(.0001, now + 2.15);
    vibrato.frequency.setValueAtTime(17, now);
    vibratoDepth.gain.setValueAtTime(28, now);
    vibrato.connect(vibratoDepth); vibratoDepth.connect(shriek.frequency);
    shriek.connect(shriekFilter); shriekFilter.connect(shriekGain); shriekGain.connect(master);

    screamAtmosphereSources = [impact, thump, growl, growlTremolo, shriek, vibrato];
    screamAtmosphereNodes = [impactFilter, impactGain, thumpGain, growlFilter, growlGain, growlDepth, shriekFilter, shriekGain, vibratoDepth, master, limiter];
    screamAtmosphereSources.forEach((source) => source.start(now));
  }

  function startWormScareSound() {
    stopScareAmbience();
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;

    const master = context.createGain();
    const limiter = context.createDynamicsCompressor();
    const dry = context.createGain();
    master.gain.setValueAtTime(.82, now);
    limiter.threshold.setValueAtTime(-12, now);
    limiter.knee.setValueAtTime(10, now);
    limiter.ratio.setValueAtTime(14, now);
    limiter.attack.setValueAtTime(.004, now);
    limiter.release.setValueAtTime(.24, now);
    dry.connect(master);
    master.connect(limiter);
    limiter.connect(getMasterAudioOutput(context));

    const delay = context.createDelay(.6);
    const echoFilter = context.createBiquadFilter();
    const feedback = context.createGain();
    const echoGain = context.createGain();
    delay.delayTime.setValueAtTime(.23, now);
    echoFilter.type = "lowpass";
    echoFilter.frequency.setValueAtTime(760, now);
    feedback.gain.setValueAtTime(.28, now);
    echoGain.gain.setValueAtTime(.23, now);
    dry.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delay);
    echoFilter.connect(echoGain);
    echoGain.connect(master);

    const impactBuffer = context.createBuffer(1, Math.floor(context.sampleRate * .8), context.sampleRate);
    const impactSamples = impactBuffer.getChannelData(0);
    for (let index = 0; index < impactSamples.length; index += 1) {
      const progress = index / impactSamples.length;
      impactSamples[index] = (Math.random() * 2 - 1) * Math.exp(-progress * 8);
    }
    const impact = context.createBufferSource();
    const impactFilter = context.createBiquadFilter();
    const impactGain = context.createGain();
    impact.buffer = impactBuffer;
    impactFilter.type = "lowpass";
    impactFilter.frequency.setValueAtTime(1500, now);
    impactFilter.frequency.exponentialRampToValueAtTime(130, now + .68);
    impactGain.gain.setValueAtTime(.0001, now);
    impactGain.gain.exponentialRampToValueAtTime(.38, now + .012);
    impactGain.gain.exponentialRampToValueAtTime(.0001, now + .78);
    impact.connect(impactFilter);
    impactFilter.connect(impactGain);
    impactGain.connect(dry);

    const sub = context.createOscillator();
    const subFilter = context.createBiquadFilter();
    const subGain = context.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(27, now + 1.75);
    subFilter.type = "lowpass";
    subFilter.frequency.setValueAtTime(115, now);
    subGain.gain.setValueAtTime(.0001, now);
    subGain.gain.exponentialRampToValueAtTime(.21, now + .025);
    subGain.gain.exponentialRampToValueAtTime(.0001, now + 2.25);
    sub.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(dry);

    const growl = context.createOscillator();
    const growlFilter = context.createBiquadFilter();
    const growlGain = context.createGain();
    const growlMod = context.createOscillator();
    const growlModDepth = context.createGain();
    growl.type = "sawtooth";
    growl.frequency.setValueAtTime(78, now);
    growl.frequency.exponentialRampToValueAtTime(42, now + 2.25);
    growlFilter.type = "bandpass";
    growlFilter.frequency.setValueAtTime(260, now);
    growlFilter.frequency.exponentialRampToValueAtTime(135, now + 2.25);
    growlFilter.Q.setValueAtTime(2.1, now);
    growlGain.gain.setValueAtTime(.0001, now);
    growlGain.gain.exponentialRampToValueAtTime(.2, now + .14);
    growlGain.gain.setValueAtTime(.2, now + 1.18);
    growlGain.gain.exponentialRampToValueAtTime(.0001, now + 2.35);
    growlMod.frequency.setValueAtTime(5.8, now);
    growlModDepth.gain.setValueAtTime(9, now);
    growlMod.connect(growlModDepth);
    growlModDepth.connect(growl.frequency);
    growl.connect(growlFilter);
    growlFilter.connect(growlGain);
    growlGain.connect(dry);

    const raspBuffer = context.createBuffer(1, Math.floor(context.sampleRate * 2.3), context.sampleRate);
    const raspSamples = raspBuffer.getChannelData(0);
    for (let index = 0; index < raspSamples.length; index += 1) {
      raspSamples[index] = (Math.random() * 2 - 1) * (.65 + .35 * Math.sin(index / context.sampleRate * 21));
    }
    const rasp = context.createBufferSource();
    const raspFilter = context.createBiquadFilter();
    const raspGain = context.createGain();
    rasp.buffer = raspBuffer;
    raspFilter.type = "bandpass";
    raspFilter.frequency.setValueAtTime(1050, now);
    raspFilter.Q.setValueAtTime(.8, now);
    raspGain.gain.setValueAtTime(.0001, now);
    raspGain.gain.setValueAtTime(.0001, now + .32);
    raspGain.gain.exponentialRampToValueAtTime(.055, now + .65);
    raspGain.gain.exponentialRampToValueAtTime(.0001, now + 2.2);
    rasp.connect(raspFilter);
    raspFilter.connect(raspGain);
    raspGain.connect(dry);

    const shriek = context.createOscillator();
    const shriekFilter = context.createBiquadFilter();
    const shriekGain = context.createGain();
    const shriekMod = context.createOscillator();
    const shriekModDepth = context.createGain();
    shriek.type = "sawtooth";
    shriek.frequency.setValueAtTime(180, now);
    shriek.frequency.exponentialRampToValueAtTime(420, now + .72);
    shriek.frequency.exponentialRampToValueAtTime(235, now + 1.28);
    shriek.frequency.exponentialRampToValueAtTime(580, now + 1.48);
    shriek.frequency.exponentialRampToValueAtTime(190, now + 2.3);
    shriekFilter.type = "bandpass";
    shriekFilter.frequency.setValueAtTime(720, now);
    shriekFilter.frequency.exponentialRampToValueAtTime(1500, now + 1.45);
    shriekFilter.frequency.exponentialRampToValueAtTime(430, now + 2.3);
    shriekFilter.Q.setValueAtTime(1.7, now);
    shriekGain.gain.setValueAtTime(.0001, now);
    shriekGain.gain.exponentialRampToValueAtTime(.045, now + .36);
    shriekGain.gain.setValueAtTime(.045, now + 1.35);
    shriekGain.gain.exponentialRampToValueAtTime(.0001, now + 2.3);
    shriekMod.frequency.setValueAtTime(8.5, now);
    shriekModDepth.gain.setValueAtTime(18, now);
    shriekMod.connect(shriekModDepth);
    shriekModDepth.connect(shriek.frequency);
    shriek.connect(shriekFilter);
    shriekFilter.connect(shriekGain);
    shriekGain.connect(dry);

    screamAtmosphereSources = [impact, sub, growl, growlMod, rasp, shriek, shriekMod];
    screamAtmosphereNodes = [master, limiter, dry, delay, echoFilter, feedback, echoGain, impactFilter, impactGain, subFilter, subGain, growlFilter, growlGain, growlModDepth, raspFilter, raspGain, shriekFilter, shriekGain, shriekModDepth];
    screamAtmosphereSources.forEach((source) => source.start(now));
    [sub, growl, growlMod, shriek, shriekMod].forEach((source) => source.stop(now + 2.4));
  }

  function startScreamAtmosphere() {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;

    const crackleBuffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.42), context.sampleRate);
    const crackleSamples = crackleBuffer.getChannelData(0);
    for (let index = 0; index < crackleSamples.length; index += 1) {
      crackleSamples[index] = Math.random() < 0.0012
        ? (Math.random() * 2 - 1) * 0.32
        : (Math.random() * 2 - 1) * 0.018;
    }
    const crackle = context.createBufferSource();
    const crackleFilter = context.createBiquadFilter();
    const crackleVolume = context.createGain();
    crackle.buffer = crackleBuffer;
    crackle.loop = true;
    crackleFilter.type = "highpass";
    crackleFilter.frequency.setValueAtTime(2800, now);
    crackleFilter.Q.setValueAtTime(0.55, now);
    const mouthOpenAt = now + 0.88;
    crackleFilter.frequency.setValueAtTime(2800, mouthOpenAt);
    crackleFilter.frequency.linearRampToValueAtTime(6200, mouthOpenAt + 0.18);
    crackleFilter.Q.setValueAtTime(0.55, mouthOpenAt);
    crackleFilter.Q.linearRampToValueAtTime(1.2, mouthOpenAt + 0.18);
    crackleVolume.gain.setValueAtTime(0.0001, now);
    crackleVolume.gain.exponentialRampToValueAtTime(0.07, now + 0.12);
    crackleVolume.gain.setValueAtTime(0.07, mouthOpenAt);
    crackleVolume.gain.exponentialRampToValueAtTime(0.18, mouthOpenAt + 0.18);
    crackle.connect(crackleFilter);
    crackleFilter.connect(crackleVolume);
    crackleVolume.connect(environmentOutput(context));

    const flute = context.createOscillator();
    const fluteVibrato = context.createOscillator();
    const fluteVibratoDepth = context.createGain();
    const fluteVolume = context.createGain();
    const fluteOvertone = context.createOscillator();
    const overtoneVolume = context.createGain();
    flute.type = "sine";
    flute.frequency.setValueAtTime(784, now);
    flute.frequency.setValueAtTime(784, mouthOpenAt);
    flute.frequency.exponentialRampToValueAtTime(1568, mouthOpenAt + 0.2);
    fluteVibrato.type = "sine";
    fluteVibrato.frequency.setValueAtTime(4.8, now);
    fluteVibratoDepth.gain.setValueAtTime(2, now);
    fluteVibrato.frequency.setValueAtTime(4.8, mouthOpenAt);
    fluteVibrato.frequency.linearRampToValueAtTime(7.2, mouthOpenAt + 0.2);
    fluteVibratoDepth.gain.setValueAtTime(2, mouthOpenAt);
    fluteVibratoDepth.gain.linearRampToValueAtTime(10, mouthOpenAt + 0.2);
    fluteVibrato.connect(fluteVibratoDepth);
    fluteVibratoDepth.connect(flute.frequency);
    fluteVolume.gain.setValueAtTime(0.0001, now);
    fluteVolume.gain.exponentialRampToValueAtTime(0.022, now + 0.2);
    fluteVolume.gain.setValueAtTime(0.022, mouthOpenAt);
    fluteVolume.gain.exponentialRampToValueAtTime(0.07, mouthOpenAt + 0.2);
    flute.connect(fluteVolume);
    fluteVolume.connect(environmentOutput(context));
    fluteOvertone.type = "sine";
    fluteOvertone.frequency.setValueAtTime(1568, now);
    fluteOvertone.frequency.setValueAtTime(1568, mouthOpenAt);
    fluteOvertone.frequency.exponentialRampToValueAtTime(3136, mouthOpenAt + 0.2);
    overtoneVolume.gain.setValueAtTime(0.0001, now);
    overtoneVolume.gain.exponentialRampToValueAtTime(0.0045, now + 0.2);
    overtoneVolume.gain.setValueAtTime(0.0045, mouthOpenAt);
    overtoneVolume.gain.exponentialRampToValueAtTime(0.03, mouthOpenAt + 0.2);
    fluteOvertone.connect(overtoneVolume);
    overtoneVolume.connect(environmentOutput(context));

    screamAtmosphereSources = [crackle, flute, fluteVibrato, fluteOvertone];
    screamAtmosphereNodes = [crackleFilter, crackleVolume, fluteVibratoDepth, fluteVolume, overtoneVolume];
    screamAtmosphereSources.forEach((source) => source.start(now));
  }

  function stopScreamAtmosphere() {
    for (const source of screamAtmosphereSources) {
      try { source.stop(); } catch {}
    }
    for (const node of [...screamAtmosphereSources, ...screamAtmosphereNodes]) node.disconnect();
    screamAtmosphereSources = [];
    screamAtmosphereNodes = [];
  }

  function drawRoundIQ() {
    if (!iqShuffleBag.length) iqShuffleBag = shuffle([...IQ_OPTIONS]);
    return iqShuffleBag.pop();
  }

  const SENSE_OPTIONS = [
    { id: "sight", label: "视觉", result: "“它”可以看到", detail: "可视距离由怪物的 IQ 决定；只要视线经过的长方形空间没有墙体遮挡，怪物就能发现你。" },
    { id: "hearing", label: "听觉", result: "“它”可以听到", detail: "走路有一格声音，奔跑有两格声音；听音范围由 IQ 决定。IQ 10 和 IQ 30 会记住最后的声音位置 2.2 秒。" },
    { id: "smell", label: "嗅觉", result: "“它”可以闻到", detail: "嗅觉范围由 IQ 决定，怪物只能依靠气味寻找你。" },
    { id: "perception", label: "感知", result: "“它”可以感知到你", detail: "感知范围和定位精度由怪物的 IQ 决定。" },
  ];

  const IQ_OPTIONS = [
    { iq: 10, label: "很傻", walkFactor: 0.5, runFactor: 0.8, visionRange: 8, hearingRange: 6, smellRange: 6, perceptionRange: 7, perceptionStyle: "rough", detourChance: 0.7, hearingAwareness: 0.65, hearingMemorySeconds: 2.2, shortTermMemory: false },
    { iq: 30, label: "较傻", walkFactor: 0.6, runFactor: 0.85, visionRange: 12, hearingRange: 7, smellRange: 8, perceptionRange: 8, perceptionStyle: "corridor", perceptionErrorChance: 0.25, detourChance: 0.4, hearingAwareness: 0.82, hearingMemorySeconds: 2.2, shortTermMemory: false },
    { iq: 50, label: "中等", walkFactor: 0.7, runFactor: 0.85, visionRange: 20, hearingRange: 9, smellRange: 9, perceptionRange: 9, perceptionStyle: "precise", detourChance: 0, hearingAwareness: 1, shortTermMemory: true, memorySeconds: 3 },
    { iq: 100, label: "高智慧", walkFactor: 0.7, runFactor: 0.85, visionRange: Infinity, hearingRange: 11, smellRange: 11, perceptionRange: 9, perceptionStyle: "precise", detourChance: 0, hearingAwareness: 1.12, shortTermMemory: true, memorySeconds: 8, advancedMemory: true, fakeouts: true, fakeLag: true, guardsItems: true },
  ];

  function readMobileCheckpoint() {
    try {
      const raw = mobileCheckpointCache ?? localStorage.getItem(MOBILE_CHECKPOINT_KEY);
      if (!raw) return null;
      const save = JSON.parse(raw);
      const map = save?.world;
      const bodyParts = ["head", "chest", "abdomen", "leftArm", "rightArm", "leftLeg", "rightLeg"];
      const arrays = ["items", "teleporters", "meat", "traps", "bandages", "drills", "vents", "pillars", "rooms", "guidePath", "bloodStains"];
      if (save.version !== 1 || !Number.isSafeInteger(save.level) || save.level < 1
        || !map || map.level !== save.level || !Number.isInteger(map.cols) || !Number.isInteger(map.rows)
        || map.cols <= 0 || map.rows <= 0 || map.cols > 8192 || map.rows > 8192
        || !Number.isInteger(map.originX) || !Number.isInteger(map.originY)
        || !Number.isInteger(map.layoutCols) || !Number.isInteger(map.layoutRows)
        || map.originX < 0 || map.originY < 0 || map.layoutCols <= 0 || map.layoutRows <= 0
        || map.originX + map.layoutCols > map.cols || map.originY + map.layoutRows > map.rows
        || !Array.isArray(map.layoutGrid) || map.layoutGrid.length !== map.layoutRows
        || !map.layoutGrid.every(row => Array.isArray(row) && row.length === map.layoutCols)
        || !arrays.every(key => Array.isArray(map[key]))
        || !map.start || !map.startDoor || !map.nextDoor || !map.exit || !map.mainMazeBounds
        || ![map.start.x, map.start.y, map.exit.x, map.exit.y].every(Number.isFinite)
        || !Number.isInteger(map.totalCollectibles) || map.totalCollectibles < 1 || map.totalCollectibles > MAX_LEVEL_COLLECTIBLES
        || !map.giantWorm || !["segments", "trail", "path"].every(key => Array.isArray(map.giantWorm[key]))
        || !map.monster || !Array.isArray(map.monster.path) || !Number.isFinite(map.monster.x) || !Number.isFinite(map.monster.y)
        || !SENSE_OPTIONS.some(sense => sense.id === map.monster.sense)
        || !IQ_OPTIONS.some(profile => profile.iq === map.monster.iq)
        || !save.player || !Number.isFinite(save.player.x) || !Number.isFinite(save.player.y)
        || !Number.isFinite(save.player.faceX) || !Number.isFinite(save.player.faceY)
        || save.player.x < 0 || save.player.x >= map.cols || save.player.y < 0 || save.player.y >= map.rows
        || !save.bodyHealth || !bodyParts.every(key => Number.isFinite(save.bodyHealth[key]) && save.bodyHealth[key] >= 0 && save.bodyHealth[key] <= 100)
        || !Number.isFinite(save.mentalHealth) || save.mentalHealth < 0 || save.mentalHealth > 100
        || !Number.isFinite(save.stamina) || save.stamina < 0 || save.stamina > 1
        || !save.breathing || !["inhaleReady", "inhaling", "exhaleReady", "exhaling"].includes(save.breathing.phase)
        || !Number.isFinite(save.breathing.air) || !Number.isFinite(save.breathing.elapsed) || !Number.isFinite(save.breathing.withoutBreath)
        || !Number.isFinite(save.animationTime) || save.animationTime < 0
        || !Array.isArray(save.inventory) || save.inventory.length > 2
        || ![0, 1].includes(save.selectedInventorySlot)) return null;
      const hands = new Set();
      for (const item of save.inventory) {
        if (!item || ![0, 1].includes(item.hand) || hands.has(item.hand)) return null;
        hands.add(item.hand);
        if (item.type === "keycard") continue;
        const list = item.type === "collectible" ? map.items : inventoryEntities(item.type, map);
        const entity = list?.find(entry => entry.id === item.id);
        if (!entity || (item.type === "drill" && (!Number.isInteger(entity.durability) || entity.durability < 1 || entity.durability > DRILL_USES))) return null;
      }
      return save;
    } catch (_) {
      return null;
    }
  }

  function hasMobileCheckpointData() {
    try { return mobileCheckpointCache !== null || localStorage.getItem(MOBILE_CHECKPOINT_KEY) !== null; }
    catch (_) { return mobileCheckpointCache !== null; }
  }

  function saveMobileCheckpoint() {
    if (inputMode !== "mobile" || !world || !monster) return false;
    try {
      const startDoor = world.level === 1 ? world.startDoor
        : { ...world.startDoor, sealed: true, open: false, state: "closed", animationProgress: 0, transitionPending: false };
      const save = {
        version: 1,
        level: world.level,
        world: { ...world, grid: undefined, startDoor },
        player: world.level === 1 ? { ...player } : { ...player, x: world.start.x + .5, y: world.start.y + .5 },
        inventory,
        selectedInventorySlot,
        bodyHealth,
        mentalHealth,
        stamina,
        breathing,
        bandageUse,
        fatalCondition,
        headVisionSeverity,
        abdomenDamageTimer,
        abdomenCriticalTimer,
        animationTime,
      };
      const raw = JSON.stringify(save);
      mobileCheckpointCache = raw;
      try {
        localStorage.setItem(MOBILE_CHECKPOINT_KEY, raw);
        mobileCheckpointFeedback = `第 ${world.level} 层存档点已保存`;
      } catch (_) {
        mobileCheckpointFeedback = "存档仅本次有效；浏览器无法保存，请检查存储权限或空间";
      }
      return true;
    } catch (_) {
      mobileCheckpointFeedback = "本层存档失败，请检查浏览器存储空间";
      return false;
    }
  }

  function addGrandRoom(baseGrid, baseRooms, reservedSides = [], outgoingSide = null, sizeMultiplier = 1) {
    const baseRows = baseGrid.length;
    const baseCols = baseGrid[0].length;
    const roomSize = 50 * sizeMultiplier;
    const tunnelLength = 20 * sizeMultiplier;
    const tunnelWidth = 4 * sizeMultiplier;
    const outerPadding = 2 * sizeMultiplier;
    const side = shuffle(["north", "east", "south", "west"].filter((candidate) => !reservedSides.includes(candidate)))[0];
    const horizontal = side === "east" || side === "west";
    const extension = roomSize + tunnelLength + outerPadding;
    const cols = horizontal ? baseCols + extension : baseCols + roomSize;
    const rows = horizontal ? baseRows + roomSize : baseRows + extension;
    const offsetX = side === "west" ? extension : horizontal ? 0 : Math.floor(roomSize / 2);
    const offsetY = side === "north" ? extension : horizontal ? Math.floor(roomSize / 2) : 0;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(-1));

    for (let y = 0; y < baseRows; y += 1) {
      for (let x = 0; x < baseCols; x += 1) grid[offsetY + y][offsetX + x] = baseGrid[y][x];
    }

    const rooms = baseRooms.map((room) => ({ ...room, x: room.x + offsetX, y: room.y + offsetY }));
    const edgeCenters = {
      west: ROOM_PADDING + CORRIDOR_SCALE + Math.floor(CORRIDOR_SCALE / 2),
      east: baseCols - ROOM_PADDING - 2 * CORRIDOR_SCALE + Math.floor(CORRIDOR_SCALE / 2),
      north: ROOM_PADDING + CORRIDOR_SCALE + Math.floor(CORRIDOR_SCALE / 2),
      south: baseRows - ROOM_PADDING - 2 * CORRIDOR_SCALE + Math.floor(CORRIDOR_SCALE / 2),
    };
    const passageCandidatesAt = (axis) => {
      const candidates = [];
      if (horizontal) {
        for (let y = ROOM_PADDING + 2; y < baseRows - ROOM_PADDING - 2; y += 1) {
          if (baseGrid[y][axis] === 0) candidates.push(y);
        }
      } else {
        for (let x = ROOM_PADDING + 2; x < baseCols - ROOM_PADDING - 2; x += 1) {
          if (baseGrid[axis][x] === 0) candidates.push(x);
        }
      }
      return candidates;
    };
    const axisLength = horizontal ? baseCols : baseRows;
    const axisMin = ROOM_PADDING + CORRIDOR_SCALE;
    const axisMax = axisLength - ROOM_PADDING - CORRIDOR_SCALE;
    const inwardDirection = side === "east" || side === "south" ? -1 : 1;
    let sourceAxis = edgeCenters[side];
    let candidates = passageCandidatesAt(sourceAxis);
    for (let offset = 1; !candidates.length && offset < axisLength; offset += 1) {
      const nearbyAxis = edgeCenters[side] + inwardDirection * offset;
      if (nearbyAxis < axisMin || nearbyAxis >= axisMax) continue;
      const nearbyCandidates = passageCandidatesAt(nearbyAxis);
      if (nearbyCandidates.length) {
        sourceAxis = nearbyAxis;
        candidates = nearbyCandidates;
      }
    }
    const source = shuffle(candidates.filter((coordinate) => {
      const bandBefore = Math.floor(tunnelWidth / 2);
      const bandAfter = Math.ceil(tunnelWidth / 2);
      if (horizontal && reservedSides.includes("north") && coordinate - bandBefore < ROOM_PADDING + CORRIDOR_SCALE) return false;
      if (horizontal && reservedSides.includes("south") && coordinate + bandAfter > baseRows - ROOM_PADDING - CORRIDOR_SCALE) return false;
      if (!horizontal && reservedSides.includes("west") && coordinate - bandBefore < ROOM_PADDING + CORRIDOR_SCALE) return false;
      if (!horizontal && reservedSides.includes("east") && coordinate + bandAfter > baseCols - ROOM_PADDING - CORRIDOR_SCALE) return false;
      const entrySide = reservedSides[0];
      if (horizontal && entrySide === "north" && coordinate - roomSize / 2 < ROOM_PADDING) return false;
      if (horizontal && entrySide === "south" && coordinate + roomSize / 2 > baseRows - ROOM_PADDING) return false;
      if (!horizontal && entrySide === "west" && coordinate - roomSize / 2 < ROOM_PADDING) return false;
      if (!horizontal && entrySide === "east" && coordinate + roomSize / 2 > baseCols - ROOM_PADDING) return false;
      if (horizontal && outgoingSide === "north" && entrySide !== "south") return coordinate - roomSize / 2 >= ROOM_PADDING + CORRIDOR_SCALE;
      if (horizontal && outgoingSide === "south" && entrySide !== "north") return coordinate + roomSize / 2 <= baseRows - ROOM_PADDING - CORRIDOR_SCALE;
      if (!horizontal && outgoingSide === "west" && entrySide !== "east") return coordinate - roomSize / 2 >= ROOM_PADDING + CORRIDOR_SCALE;
      return true;
    }))[0];
    const centerX = horizontal ? 0 : offsetX + source;
    const centerY = horizontal ? offsetY + source : 0;
    const halfBefore = Math.floor(tunnelWidth / 2);
    const bandStart = horizontal ? centerY - halfBefore : centerX - halfBefore;

    if (horizontal) {
      const sourceX = offsetX + sourceAxis;
      const mapEdgeX = side === "east" ? offsetX + baseCols - 1 : offsetX;
      const approachStart = Math.min(sourceX, mapEdgeX);
      const approachEnd = Math.max(sourceX, mapEdgeX);
      for (let y = bandStart; y < bandStart + tunnelWidth; y += 1) {
        for (let x = approachStart; x <= approachEnd; x += 1) grid[y][x] = 0;
      }
      const tunnelStartX = side === "east" ? offsetX + baseCols : offsetX - tunnelLength;
      for (let y = bandStart; y < bandStart + tunnelWidth; y += 1) {
        for (let x = tunnelStartX; x < tunnelStartX + tunnelLength; x += 1) grid[y][x] = 0;
      }
      const roomX = side === "east" ? offsetX + baseCols + tunnelLength : offsetX - tunnelLength - roomSize;
      const roomY = centerY - Math.floor(roomSize / 2);
      for (let y = roomY; y < roomY + roomSize; y += 1) {
        for (let x = roomX; x < roomX + roomSize; x += 1) {
          const onWall = x === roomX || x === roomX + roomSize - 1 || y === roomY || y === roomY + roomSize - 1;
          grid[y][x] = onWall ? 1 : 0;
        }
      }
      const doorwayX = side === "east" ? roomX : roomX + roomSize - 1;
      for (let y = bandStart; y < bandStart + tunnelWidth; y += 1) grid[y][doorwayX] = 0;
      rooms.push({ x: roomX, y: roomY, width: roomSize, height: roomSize, isGrandRoom: true });
    } else {
      const sourceY = offsetY + sourceAxis;
      const mapEdgeY = side === "south" ? offsetY + baseRows - 1 : offsetY;
      const approachStart = Math.min(sourceY, mapEdgeY);
      const approachEnd = Math.max(sourceY, mapEdgeY);
      for (let x = bandStart; x < bandStart + tunnelWidth; x += 1) {
        for (let y = approachStart; y <= approachEnd; y += 1) grid[y][x] = 0;
      }
      const tunnelStartY = side === "south" ? offsetY + baseRows : offsetY - tunnelLength;
      for (let x = bandStart; x < bandStart + tunnelWidth; x += 1) {
        for (let y = tunnelStartY; y < tunnelStartY + tunnelLength; y += 1) grid[y][x] = 0;
      }
      const roomY = side === "south" ? offsetY + baseRows + tunnelLength : offsetY - tunnelLength - roomSize;
      const roomX = centerX - Math.floor(roomSize / 2);
      for (let y = roomY; y < roomY + roomSize; y += 1) {
        for (let x = roomX; x < roomX + roomSize; x += 1) {
          const onWall = x === roomX || x === roomX + roomSize - 1 || y === roomY || y === roomY + roomSize - 1;
          grid[y][x] = onWall ? 1 : 0;
        }
      }
      const doorwayY = side === "south" ? roomY : roomY + roomSize - 1;
      for (let x = bandStart; x < bandStart + tunnelWidth; x += 1) grid[doorwayY][x] = 0;
      rooms.push({ x: roomX, y: roomY, width: roomSize, height: roomSize, isGrandRoom: true });
    }

    return { grid, rooms, cols, rows, offsetX, offsetY, side };
  }

  function createGiantWorm(room) {
    const centerX = room.x + room.width / 2;
    const centerY = room.y + room.height / 2;
    const segments = Array.from({ length: GIANT_WORM_LENGTH }, (_, index) => {
      const progress = index / (GIANT_WORM_LENGTH - 1);
      const angle = progress * Math.PI * 2.05;
      const radius = 4 + progress * 3.3;
      return {
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
      };
    });
    return {
      room,
      segments,
      trail: segments.slice().reverse().map((point) => ({ ...point })),
      active: false,
      moving: false,
      faceX: 1,
      faceY: 0,
      x: segments[0].x,
      y: segments[0].y,
      path: [],
      pathIndex: 0,
      targetKey: "",
      repathTimer: 0,
      mode: "dormant",
      chargeWaitTimer: randInt(18, 28),
      chargeTarget: null,
      entryWarningPending: false,
      returnTargetIndex: 0,
      chaseHasEngagedPlayer: false,
      lostSightTimer: 0,
      sightAcquireTimer: 0,
      lastKnownPlayerPosition: null,
      lastKnownPlayerDirection: { x: 0, y: 0 },
      memorySearchTarget: null,
      lostTargetSearchTimer: 0,
      playerWasInMainMaze: null,
      playerWasInGiantRoom: null,
      roomIntruderChase: false,
      trapSource: null,
      returnToRoomAfterTrap: false,
      trappedTimer: 0,
      entangledPillar: null,
      orbitTracker: null,
    };
  }

  function buildLevelGuide(grid, entrance, shredder, exitDoor) {
    const cols = grid[0].length;
    const cell = (x, y) => Math.floor(y) * cols + Math.floor(x);
    const source = cell(shredder.x + shredder.width / 2, shredder.y + shredder.height / 2);
    const approaches = [entrance, exitDoor].map(door => {
      const dx = door.side === "west" ? 1 : door.side === "east" ? -1 : 0;
      const dy = door.side === "north" ? 1 : door.side === "south" ? -1 : 0;
      const x = door.x + door.width / 2 + dx * (door.width + 1) / 2;
      const y = door.y + door.height / 2 + dy * (door.height + 1) / 2;
      return { id: cell(x, y), dx, dy };
    });

    // One search from the shredder gives both routes a common trunk.
    const previous = new Int32Array(cols * grid.length).fill(-1);
    const queue = new Int32Array(previous.length);
    previous[source] = queue[0] = source;
    let count = 1;
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < count; i += 1) {
      if (previous[approaches[0].id] >= 0 && previous[approaches[1].id] >= 0) break;
      const id = queue[i];
      const x = id % cols, y = Math.floor(id / cols);
      for (const [dx, dy] of directions) {
        const next = id + dy * cols + dx;
        if (grid[y + dy]?.[x + dx] !== 0 || previous[next] !== -1) continue;
        previous[next] = id;
        queue[count++] = next;
      }
    }
    const [entryPath, exitPath] = approaches.map(({ id, dx, dy }) => {
      if (previous[id] < 0) return [];
      const path = [{ x: id % cols + .5 - dx / 2, y: Math.floor(id / cols) + .5 - dy / 2 }];
      while (id !== source) {
        path.push({ x: id % cols + .5, y: Math.floor(id / cols) + .5 });
        id = previous[id];
      }
      return path;
    });
    return [...entryPath, { x: source % cols + .5, y: Math.floor(source / cols) + .5 }, ...exitPath.reverse()];
  }

  function generateMaze(collectibleTarget = levelCollectibles || randInt(8, MAX_LEVEL_COLLECTIBLES), requestedEntrySide = null, requestedEntryAxis = null, previousGrandRoomSide = null, targetLevel = levelNumber) {
    const mazeMultiplier = targetLevel === 3 ? 3 : 1;
    const COLS = LOGICAL_COLS * mazeMultiplier;
    const ROWS = LOGICAL_ROWS * mazeMultiplier;
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
    const start = { x: 1, y: 1 };
    const visited = new Set(["1,1"]);
    const stack = [start];
    grid[start.y][start.x] = 0;

    while (stack.length) {
      const current = stack[stack.length - 1];
      const options = shuffle([
        { x: current.x + 2, y: current.y },
        { x: current.x - 2, y: current.y },
        { x: current.x, y: current.y + 2 },
        { x: current.x, y: current.y - 2 },
      ]).filter((next) => next.x > 0 && next.x < COLS - 1 && next.y > 0 && next.y < ROWS - 1 && !visited.has(`${next.x},${next.y}`));

      if (!options.length) {
        stack.pop();
        continue;
      }

      const next = options[0];
      grid[(current.y + next.y) / 2][(current.x + next.x) / 2] = 0;
      grid[next.y][next.x] = 0;
      visited.add(`${next.x},${next.y}`);
      stack.push(next);
    }

    // Add random loops, then reconnect a few dead-end branches to the maze.
    const connectors = [];
    for (let y = 1; y < ROWS - 1; y += 2) {
      for (let x = 2; x < COLS - 1; x += 2) {
        if (grid[y][x - 1] === 0 && grid[y][x + 1] === 0) connectors.push({ x, y });
      }
    }
    for (let y = 2; y < ROWS - 1; y += 2) {
      for (let x = 1; x < COLS - 1; x += 2) {
        if (grid[y - 1][x] === 0 && grid[y + 1][x] === 0) connectors.push({ x, y });
      }
    }
    const loopCount = Math.max(12, Math.round(connectors.length * 0.26));
    for (const connector of shuffle(connectors).slice(0, loopCount)) grid[connector.y][connector.x] = 0;

    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const openNeighborCount = (x, y) => directions.reduce((count, [dx, dy]) => (
      count + Number(grid[y + dy]?.[x + dx] === 0)
    ), 0);
    let deadEndCount = 0;
    for (let y = 1; y < ROWS - 1; y += 1) {
      for (let x = 1; x < COLS - 1; x += 1) {
        if (grid[y][x] === 0 && openNeighborCount(x, y) === 1) deadEndCount += 1;
      }
    }

    const deadEndConnectors = shuffle(connectors.filter((connector) => {
      if (grid[connector.y][connector.x] === 0) return false;
      return directions.some(([dx, dy]) => {
        const x = connector.x + dx;
        const y = connector.y + dy;
        return grid[y]?.[x] === 0 && openNeighborCount(x, y) === 1;
      });
    }));
    const deadEndsToOpen = Math.ceil(deadEndCount * 0.25);
    let openedDeadEndRoutes = 0;
    for (const connector of deadEndConnectors) {
      if (openedDeadEndRoutes >= deadEndsToOpen) break;
      if (grid[connector.y][connector.x] === 0) continue;
      const stillConnectsDeadEnd = directions.some(([dx, dy]) => {
        const x = connector.x + dx;
        const y = connector.y + dy;
        return grid[y]?.[x] === 0 && openNeighborCount(x, y) === 1;
      });
      if (!stillConnectsDeadEnd) continue;
      grid[connector.y][connector.x] = 0;
      openedDeadEndRoutes += 1;
    }

    if (targetLevel === 1 && !requestedEntrySide) grid[0][1] = 0;
    const distances = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
    const queue = [start];
    distances[start.y][start.x] = 0;
    for (let i = 0; i < queue.length; i += 1) {
      const cell = queue[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cell.x + dx;
        const y = cell.y + dy;
        if (x >= 0 && x < COLS && y >= 0 && y < ROWS && grid[y][x] === 0 && distances[y][x] < 0) {
          distances[y][x] = distances[cell.y][cell.x] + 1;
          queue.push({ x, y });
        }
      }
    }

    const exits = [];
    for (let y = 1; y < ROWS - 1; y += 2) {
      if (y !== 1) exits.push({ x: 1, y, door: { x: 0, y } });
      exits.push({ x: COLS - 2, y, door: { x: COLS - 1, y } });
    }
    for (let x = 1; x < COLS - 1; x += 2) {
      exits.push({ x, y: ROWS - 2, door: { x, y: ROWS - 1 } });
      if (x !== 1) exits.push({ x, y: 1, door: { x, y: 0 } });
    }
    const crystalExits = exits.filter((cell) => {
      const side = cell.door.x === 0 ? "west" : cell.door.x === COLS - 1 ? "east" : cell.door.y === 0 ? "north" : "south";
      return side !== requestedEntrySide;
    });
    const bestDistance = Math.max(...crystalExits.map((cell) => distances[cell.y][cell.x]));
    const exit = shuffle(crystalExits.filter((cell) => distances[cell.y][cell.x] === bestDistance))[0];
    const crystalExitSide = exit.door.x === 0 ? "west" : exit.door.x === COLS - 1 ? "east" : exit.door.y === 0 ? "north" : "south";
    const outgoingSide = shuffle(["north", "south", "west"].filter((side) => side !== (requestedEntrySide || "north") && side !== crystalExitSide))[0];
    grid[exit.door.y][exit.door.x] = 0;

    const floorCells = [];
    for (let y = 1; y < ROWS - 1; y += 1) {
      for (let x = 1; x < COLS - 1; x += 1) {
        if (grid[y][x] === 0 && !(x === start.x && y === start.y)) floorCells.push({ x, y });
      }
    }

    const totalCollectibles = Math.min(MAX_LEVEL_COLLECTIBLES, collectibleTarget);
    const itemCandidates = shuffle(floorCells.filter((cell) => {
      const farFromStart = Math.hypot(cell.x - start.x, cell.y - start.y) > 3;
      const farFromExit = Math.hypot(cell.x - exit.x, cell.y - exit.y) > 2;
      return farFromStart && farFromExit;
    }));
    const logicalItems = itemCandidates.slice(0, totalCollectibles);
    const scale = CORRIDOR_SCALE;
    const baseWidth = COLS * scale;
    const baseHeight = ROWS * scale;
    const scaledGrid = Array.from({ length: baseHeight }, () => Array(baseWidth).fill(1));
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const value = grid[y][x];
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) scaledGrid[y * scale + dy][x * scale + dx] = value;
        }
      }
    }

    // Widen a share of straight corridors by one tile, leaving the rest two tiles wide.
    for (let y = 1; y < ROWS - 1; y += 1) {
      for (let x = 1; x < COLS - 1; x += 1) {
        if (grid[y][x] !== 0 || Math.random() > 0.2) continue;
        const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0 && grid[y - 1][x] === 1 && grid[y + 1][x] === 1;
        const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0 && grid[y][x - 1] === 1 && grid[y][x + 1] === 1;
        if (horizontal && y * scale > 0) {
          const side = Math.random() < 0.5 ? y * scale - 1 : (y + 1) * scale;
          for (let dx = 0; dx < scale; dx += 1) scaledGrid[side][x * scale + dx] = 0;
        } else if (vertical && x * scale > 0) {
          const side = Math.random() < 0.5 ? x * scale - 1 : (x + 1) * scale;
          for (let dy = 0; dy < scale; dy += 1) scaledGrid[y * scale + dy][side] = 0;
        }
      }
    }

    const worldWidth = baseWidth + ROOM_PADDING * 2;
    const worldHeight = baseHeight + ROOM_PADDING * 2;
    let worldGrid = Array.from({ length: worldHeight }, () => Array(worldWidth).fill(-1));
    for (let y = 0; y < baseHeight; y += 1) {
      for (let x = 0; x < baseWidth; x += 1) {
        const logicalX = Math.floor(x / scale);
        const logicalY = Math.floor(y / scale);
        const isOuterWall = grid[logicalY][logicalX] === 1
          && (logicalX === 0 || logicalX === COLS - 1 || logicalY === 0 || logicalY === ROWS - 1);
        const entranceBoundary = targetLevel === 1 && !requestedEntrySide && logicalY === 0;
        worldGrid[ROOM_PADDING + y][ROOM_PADDING + x] = isOuterWall ? (entranceBoundary ? 1 : -1) : scaledGrid[y][x];
      }
    }

    const roomCorners = shuffle([
      { side: "top", region: (cell) => cell.x <= 5 && cell.y <= 5 },
      { side: "top", region: (cell) => cell.x >= COLS - 6 && cell.y <= 5 },
      { side: "bottom", region: (cell) => cell.x <= 5 && cell.y >= ROWS - 6 },
      { side: "bottom", region: (cell) => cell.x >= COLS - 6 && cell.y >= ROWS - 6 },
    ]).slice(0, randInt(2, 3));
    const rooms = [];
    for (const corner of roomCorners) {
      const candidates = shuffle(floorCells.filter((cell) => corner.region(cell)
        && Math.hypot(cell.x - start.x, cell.y - start.y) > 3
        && Math.hypot(cell.x - exit.x, cell.y - exit.y) > 2));
      const source = candidates[0] || shuffle(floorCells.filter(corner.region))[0];
      if (!source) continue;

      const roomWidth = randInt(10, 12);
      const roomHeight = randInt(10, 12);
      const sourceX = ROOM_PADDING + source.x * scale;
      const sourceY = ROOM_PADDING + source.y * scale;
      let roomX = Math.max(1, Math.min(worldWidth - roomWidth - 1, sourceX - Math.floor(roomWidth / 2)));
      let roomY = corner.side === "top" ? 1 : worldHeight - roomHeight - 1;
      const reservedSides = [outgoingSide, requestedEntrySide, ...(targetLevel === 1 ? ["north"] : [])];
      if (reservedSides.includes("north")) roomY = Math.max(roomY, ROOM_PADDING + scale);
      if (reservedSides.includes("south")) roomY = Math.min(roomY, worldHeight - ROOM_PADDING - scale - roomHeight);
      if (reservedSides.includes("west")) roomX = Math.max(roomX, ROOM_PADDING + scale);
      if (reservedSides.includes("east")) roomX = Math.min(roomX, worldWidth - ROOM_PADDING - scale - roomWidth);

      for (let y = roomY; y < roomY + roomHeight; y += 1) {
        for (let x = roomX; x < roomX + roomWidth; x += 1) {
          const onRoomWall = x === roomX || x === roomX + roomWidth - 1 || y === roomY || y === roomY + roomHeight - 1;
          worldGrid[y][x] = onRoomWall && worldGrid[y][x] !== 0 ? 1 : 0;
        }
      }

      const fromY = corner.side === "top" ? roomY + roomHeight - 1 : sourceY;
      const toY = corner.side === "top" ? sourceY + 1 : roomY;
      for (let y = Math.min(fromY, toY); y <= Math.max(fromY, toY); y += 1) {
        for (let dx = 0; dx < scale; dx += 1) worldGrid[y][sourceX + dx] = 0;
      }
      rooms.push({ x: roomX, y: roomY, width: roomWidth, height: roomHeight });
    }

    const grandRoomExtension = targetLevel >= 3
      ? addGrandRoom(worldGrid, rooms, [requestedEntrySide, outgoingSide, previousGrandRoomSide], outgoingSide, targetLevel === 3 ? mazeMultiplier : 1)
      : { grid: worldGrid, rooms, cols: worldWidth, rows: worldHeight, offsetX: 0, offsetY: 0, side: null };
    worldGrid = grandRoomExtension.grid;
    rooms.splice(0, rooms.length, ...grandRoomExtension.rooms);
    const mapOffsetX = grandRoomExtension.offsetX;
    const mapOffsetY = grandRoomExtension.offsetY;
    const mapCols = grandRoomExtension.cols;
    const mapRows = grandRoomExtension.rows;
    const grandRoom = rooms.find((room) => room.isGrandRoom);
    const mainMapPillars = [];
    const pillarRooms = shuffle(rooms.filter((room) => !room.isGrandRoom)).slice(0, 2);
    for (const [id, room] of pillarRooms.entries()) {
      const pillar = {
        id,
        x: room.x + Math.floor(room.width / 2) - 1,
        y: room.y + Math.floor(room.height / 2) - 1,
        width: 2,
        height: 2,
      };
      for (let y = pillar.y; y < pillar.y + pillar.height; y += 1) {
        for (let x = pillar.x; x < pillar.x + pillar.width; x += 1) worldGrid[y][x] = 1;
      }
      mainMapPillars.push(pillar);
    }
    const roundWorm = grandRoom ? createGiantWorm(grandRoom) : { active: false, offLevel: true, segments: [], trail: [], path: [], room: null, mode: "absent" };
    const defaultWorldStart = {
      x: mapOffsetX + ROOM_PADDING + start.x * scale,
      y: mapOffsetY + ROOM_PADDING + start.y * scale,
    };
    let worldStart = defaultWorldStart;
    let startSide = "north";
    let startEntryAxis = 1;
    let startDoor = {
      x: defaultWorldStart.x,
      y: defaultWorldStart.y - scale,
      width: scale,
      height: scale,
      side: "north",
    };
    let startApproach = { x: defaultWorldStart.x, y: defaultWorldStart.y, width: scale, height: scale };
    const firstEntrance = targetLevel === 1 && !requestedEntrySide;
    const entranceStaging = firstEntrance
      ? { x: startDoor.x, y: startDoor.y - scale, width: scale, height: scale }
      : null;
    if (firstEntrance) {
      Object.assign(startDoor, { firstEntrance: true, entryPlaceholder: true, panelThickness: 1, state: "closed", animationProgress: 0, open: false });
      worldStart = { x: entranceStaging.x + Math.floor(scale / 2), y: entranceStaging.y + Math.floor(scale / 2) };
    }
    if (requestedEntrySide) {
      for (let row = defaultWorldStart.y - scale; row < defaultWorldStart.y; row += 1) {
        for (let col = defaultWorldStart.x; col < defaultWorldStart.x + scale; col += 1) worldGrid[row][col] = -1;
      }
      const availableEntries = requestedEntrySide === "north" && requestedEntryAxis === 1
        ? [...exits, { x: 1, y: 1, door: { x: 1, y: 0 } }]
        : exits;
      const entryCandidates = availableEntries.map((cell) => {
        const side = cell.door.x === 0 ? "west" : cell.door.x === COLS - 1 ? "east" : cell.door.y === 0 ? "north" : "south";
        const axis = side === "west" || side === "east" ? cell.door.y : cell.door.x;
        const x = mapOffsetX + ROOM_PADDING + cell.door.x * scale
          + (side === "west" ? scale : side === "east" ? -scale : 0);
        const y = mapOffsetY + ROOM_PADDING + cell.door.y * scale
          + (side === "north" ? scale : side === "south" ? -scale : 0);
        const width = side === "west" || side === "east" ? scale : scale * 2;
        const height = side === "west" || side === "east" ? scale * 2 : scale;
        const approach = side === "north"
          ? { x, y: y + height, width, height: scale }
          : side === "south"
            ? { x, y: y - scale, width, height: scale }
            : side === "west"
              ? { x: x + width, y, width: scale, height }
              : { x: x - scale, y, width: scale, height };
        const bounds = {
          x: Math.min(x, approach.x),
          y: Math.min(y, approach.y),
          width: Math.max(x + width, approach.x + approach.width) - Math.min(x, approach.x),
          height: Math.max(y + height, approach.y + approach.height) - Math.min(y, approach.y),
        };
        return { cell, side, axis, x, y, width, height, approach, bounds };
      }).filter(({ cell, side, axis }) => {
        const exitSide = exit.door.x === 0 ? "west" : exit.door.x === COLS - 1 ? "east" : exit.door.y === 0 ? "north" : "south";
        const exitAxis = exitSide === "west" || exitSide === "east" ? exit.door.y : exit.door.x;
        const tooCloseToExit = side === exitSide && Math.abs(axis - exitAxis) < 3;
        const maxAxis = side === "west" || side === "east" ? ROWS - 2 : COLS - 2;
        return side === requestedEntrySide
          && axis + 1 <= maxAxis && !tooCloseToExit
          && (cell.door.x !== exit.door.x || cell.door.y !== exit.door.y);
      });
      const clearEntries = entryCandidates.filter(({ bounds }) => !rooms.some((room) => (
        bounds.x < room.x + room.width
        && bounds.x + bounds.width > room.x
        && bounds.y < room.y + room.height
        && bounds.y + bounds.height > room.y
      )));
      const candidates = shuffle(clearEntries.length ? clearEntries : entryCandidates);
      if (requestedEntryAxis !== null) candidates.sort((a, b) => Math.abs(a.axis - requestedEntryAxis) - Math.abs(b.axis - requestedEntryAxis));
      const entryCandidate = candidates[0];
      if (entryCandidate) {
        startSide = entryCandidate.side;
        startEntryAxis = entryCandidate.axis;
        startDoor = {
          x: entryCandidate.x,
          y: entryCandidate.y,
          width: entryCandidate.width,
          height: entryCandidate.height,
          side: entryCandidate.side,
          panelThickness: scale / 2,
          state: "closed",
          animationProgress: 0,
          transitionPending: false,
          sealed: true,
          entryPlaceholder: true,
        };
        startApproach = entryCandidate.approach;
        const approachCenterX = startApproach.x + startApproach.width / 2 - 0.5;
        const approachCenterY = startApproach.y + startApproach.height / 2 - 0.5;
        worldStart = {
          x: startSide === "west" ? startApproach.x : startSide === "east" ? startApproach.x + startApproach.width - 1 : approachCenterX,
          y: startSide === "north" ? startApproach.y : startSide === "south" ? startApproach.y + startApproach.height - 1 : approachCenterY,
        };
        for (let row = startDoor.y; row < startDoor.y + startDoor.height; row += 1) {
          for (let col = startDoor.x; col < startDoor.x + startDoor.width; col += 1) {
            if (worldGrid[row]?.[col] !== undefined) worldGrid[row][col] = 0;
          }
        }
        for (let row = startApproach.y; row < startApproach.y + startApproach.height; row += 1) {
          for (let col = startApproach.x; col < startApproach.x + startApproach.width; col += 1) {
            if (worldGrid[row]?.[col] !== undefined) worldGrid[row][col] = 0;
          }
        }
      }
    }
    const worldExit = {
      x: mapOffsetX + ROOM_PADDING + exit.door.x * scale,
      y: mapOffsetY + ROOM_PADDING + exit.door.y * scale,
      width: scale,
      height: scale,
    };
    const doorCandidates = exits.map((cell) => {
      const side = cell.door.x === 0 ? "west" : cell.door.y === 0 ? "north" : cell.door.y === ROWS - 1 ? "south" : "east";
      const axis = side === "west" ? cell.door.y : cell.door.x;
      const x = mapOffsetX + ROOM_PADDING + cell.door.x * scale;
      const y = mapOffsetY + ROOM_PADDING + cell.door.y * scale;
      const width = side === "west" ? scale : scale * 2;
      const height = side === "west" ? scale * 2 : scale;
      const portalBounds = side === "north"
        ? { x, y: y - (ROOM_PADDING - 1), width, height: height + ROOM_PADDING - 1 }
        : side === "south"
          ? { x, y, width, height: height + ROOM_PADDING - 1 }
          : { x: x - (ROOM_PADDING - 1), y, width: width + ROOM_PADDING - 1, height };
      const accessBounds = side === "north"
        ? { x, y, width, height: height + scale }
        : side === "south"
          ? { x, y: y - scale, width, height: height + scale }
          : { x, y, width: width + scale, height };
      return { cell, side, axis, x, y, portalBounds, accessBounds };
    }).filter(({ side, axis, portalBounds, accessBounds }) => {
      const sameSideAsExit = side === (exit.door.x === 0 ? "west" : exit.door.y === 0 ? "north" : exit.door.y === ROWS - 1 ? "south" : "east");
      const exitAxis = side === "west" ? exit.door.y : exit.door.x;
      const tooCloseToExit = sameSideAsExit && Math.abs(axis - exitAxis) < 3;
      const tooCloseToStart = side === startSide && Math.abs(axis - startEntryAxis) < 3;
      const overlapsEntrance = [startDoor, startApproach].some((zone) => (
        accessBounds.x < zone.x + zone.width + 1
        && accessBounds.x + accessBounds.width > zone.x - 1
        && accessBounds.y < zone.y + zone.height + 1
        && accessBounds.y + accessBounds.height > zone.y - 1
      ));
      const maxAxis = side === "west" ? ROWS - 2 : COLS - 2;
      const overlapsRoom = rooms.some((room) => (
        portalBounds.x < room.x + room.width
        && portalBounds.x + portalBounds.width > room.x
        && portalBounds.y < room.y + room.height
        && portalBounds.y + portalBounds.height > room.y
      ));
      return side === outgoingSide && side !== grandRoomExtension.side
        && axis + 1 <= maxAxis
        && !tooCloseToExit
        && !tooCloseToStart
        && !overlapsEntrance
        && !overlapsRoom;
    });
    const nextDoorCandidate = shuffle(doorCandidates)[0];
    const doorWidth = nextDoorCandidate.side === "west" ? scale : scale * 2;
    const doorHeight = nextDoorCandidate.side === "west" ? scale * 2 : scale;
    const nextDoor = {
      x: nextDoorCandidate.x,
      y: nextDoorCandidate.y,
      width: doorWidth,
      height: doorHeight,
      panelThickness: scale / 2,
      side: nextDoorCandidate.side,
      open: false,
      state: "closed",
      animationProgress: 0,
      transitionPending: false,
    };
    const readerLength = 1.15;
    const readerDepth = 0.18;
    const readerWallDepth = 1;
    const readerBayLength = 2;
    const readerBeforeDoor = nextDoor.side === "west"
      ? nextDoor.y - readerBayLength >= mapOffsetY + ROOM_PADDING + scale
      : nextDoor.x - readerBayLength >= mapOffsetX + ROOM_PADDING + scale;
    nextDoor.reader = nextDoor.side === "west"
      ? {
        x: nextDoor.x + nextDoor.width + readerWallDepth,
        y: readerBeforeDoor ? nextDoor.y - readerLength - 0.15 : nextDoor.y + nextDoor.height + 0.15,
        width: readerDepth,
        height: readerLength,
      }
      : {
        x: readerBeforeDoor ? nextDoor.x - readerLength - 0.15 : nextDoor.x + nextDoor.width + 0.15,
        y: nextDoor.side === "north" ? nextDoor.y + nextDoor.height + readerWallDepth : nextDoor.y - readerWallDepth - readerDepth,
        width: readerLength,
        height: readerDepth,
      };
    const readerBay = nextDoor.side === "west"
      ? {
        x: nextDoor.x + nextDoor.width,
        y: readerBeforeDoor ? nextDoor.y - readerBayLength : nextDoor.y + nextDoor.height,
        width: scale,
        height: readerBayLength,
      }
      : {
        x: readerBeforeDoor ? nextDoor.x - readerBayLength : nextDoor.x + nextDoor.width,
        y: nextDoor.side === "north" ? nextDoor.y + nextDoor.height : nextDoor.y - scale,
        width: readerBayLength,
        height: scale,
      };
    const readerMount = nextDoor.side === "west"
      ? { x: readerBay.x, y: readerBay.y, width: readerWallDepth, height: readerBay.height }
      : {
        x: readerBay.x,
        y: nextDoor.side === "north" ? readerBay.y : readerBay.y + readerBay.height - readerWallDepth,
        width: readerBay.width,
        height: readerWallDepth,
      };
    nextDoor.readerMount = readerMount;

    const approach = nextDoor.side === "north"
      ? { x: nextDoor.x, y: nextDoor.y + nextDoor.height, width: nextDoor.width, height: scale }
      : nextDoor.side === "south"
        ? { x: nextDoor.x, y: nextDoor.y - scale, width: nextDoor.width, height: scale }
        : { x: nextDoor.x + nextDoor.width, y: nextDoor.y, width: scale, height: nextDoor.height };
    for (let y = approach.y; y < approach.y + approach.height; y += 1) {
      for (let x = approach.x; x < approach.x + approach.width; x += 1) {
        if (worldGrid[y]?.[x] !== undefined) worldGrid[y][x] = 0;
      }
    }
    setSlidingDoorGrid(worldGrid, nextDoor, false);
    const accessZones = [
      entranceStaging || { x: Math.floor(worldStart.x), y: Math.floor(worldStart.y), width: scale, height: scale },
      startDoor,
      startApproach,
      readerBay,
      { x: worldExit.x, y: worldExit.y, width: worldExit.width, height: worldExit.height },
    ];
    for (const zone of accessZones) {
      for (let y = zone.y; y < zone.y + zone.height; y += 1) {
        for (let x = zone.x; x < zone.x + zone.width; x += 1) {
          if (worldGrid[y]?.[x] !== undefined) worldGrid[y][x] = 0;
        }
      }
    }
    if (startDoor.sealed || startDoor.firstEntrance) {
      setSlidingDoorGrid(worldGrid, startDoor, false);
    }
    for (let y = readerMount.y; y < readerMount.y + readerMount.height; y += 1) {
      for (let x = readerMount.x; x < readerMount.x + readerMount.width; x += 1) worldGrid[y][x] = 1;
    }

    const items = logicalItems.map((cell, id) => ({
      x: mapOffsetX + ROOM_PADDING + cell.x * scale + randInt(0, scale - 1),
      y: mapOffsetY + ROOM_PADDING + cell.y * scale + randInt(0, scale - 1),
      id,
      found: false,
    }));
    const occupied = new Set();
    const reservedItemZones = [...accessZones, nextDoor];
    const itemCellIsAvailable = (x, y) => worldGrid[y]?.[x] === 0 && !occupied.has(`${x},${y}`)
      && !reservedItemZones.some((zone) => x >= zone.x && x < zone.x + zone.width && y >= zone.y && y < zone.y + zone.height);
    for (const item of items) {
      if (!itemCellIsAvailable(item.x, item.y)) {
        let nearest = null;
        let nearestDistance = Infinity;
        for (let y = mapOffsetY + ROOM_PADDING + scale; y < mapOffsetY + ROOM_PADDING + (ROWS - 1) * scale; y += 1) {
          for (let x = mapOffsetX + ROOM_PADDING + scale; x < mapOffsetX + ROOM_PADDING + (COLS - 1) * scale; x += 1) {
            const distance = Math.hypot(x - item.x, y - item.y);
            if (distance < nearestDistance && itemCellIsAvailable(x, y)) {
              nearest = { x, y };
              nearestDistance = distance;
            }
          }
        }
        if (nearest) Object.assign(item, nearest);
      }
      occupied.add(`${item.x},${item.y}`);
    }
    for (const zone of accessZones) {
      for (let y = zone.y; y < zone.y + zone.height; y += 1) {
        for (let x = zone.x; x < zone.x + zone.width; x += 1) {
          occupied.add(`${x},${y}`);
        }
      }
    }
    const mapFloorCells = [];
    for (let y = 1; y < mapRows - 1; y += 1) {
      for (let x = 1; x < mapCols - 1; x += 1) {
        if (worldGrid[y][x] === 0) mapFloorCells.push({ x, y });
      }
    }
    const placementStart = firstEntrance ? defaultWorldStart : worldStart;
    const spawnX = Math.floor(placementStart.x + .5);
    const spawnY = Math.floor(placementStart.y + .5);
    const reachableFloor = new Set([`${spawnX},${spawnY}`]);
    const reachableQueue = [{ x: spawnX, y: spawnY }];
    for (let i = 0; i < reachableQueue.length; i += 1) {
      const cell = reachableQueue[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cell.x + dx, y = cell.y + dy, key = `${x},${y}`;
        if (worldGrid[y]?.[x] !== 0 || reachableFloor.has(key)) continue;
        reachableFloor.add(key);
        reachableQueue.push({ x, y });
      }
    }
    const itemFloorCells = mapFloorCells.filter((cell) => reachableFloor.has(`${cell.x},${cell.y}`) && !(grandRoom &&
      cell.x >= grandRoom.x && cell.x < grandRoom.x + grandRoom.width
      && cell.y >= grandRoom.y && cell.y < grandRoom.y + grandRoom.height
    ));
    const isRoomCell = (cell) => rooms.some((room) => (
      cell.x > room.x && cell.x < room.x + room.width - 1
      && cell.y > room.y && cell.y < room.y + room.height - 1
    ));
    const roomFloorCells = shuffle(itemFloorCells.filter(isRoomCell));
    const corridorFloorCells = shuffle(itemFloorCells.filter((cell) => !isRoomCell(cell)));
    const regionCounts = new Map();
    const regionCountsByType = new Map();
    const regionKey = (cell) => {
      const x = Math.max(0, Math.min(3, Math.floor((cell.x - mapOffsetX - ROOM_PADDING) / (COLS * scale) * 4)));
      const y = Math.max(0, Math.min(3, Math.floor((cell.y - mapOffsetY - ROOM_PADDING) / (ROWS * scale) * 4)));
      return `${x},${y}`;
    };
    const recordRegion = (cell, type) => {
      const region = regionKey(cell), key = `${type}:${region}`;
      regionCounts.set(region, (regionCounts.get(region) || 0) + 1);
      regionCountsByType.set(key, (regionCountsByType.get(key) || 0) + 1);
    };
    const teleporterCount = targetLevel === 3 ? randInt(8, 10) : randInt(3, 4);
    const teleporters = [];
    const takeLocation = (pool, type = "") => {
      let index = -1;
      if (targetLevel === 3 && type) {
        let best = Infinity;
        const seen = new Set();
        for (let i = 0; i < pool.length; i += 1) {
          const cell = pool[i], region = regionKey(cell);
          if (seen.has(region) || occupied.has(`${cell.x},${cell.y}`)) continue;
          seen.add(region);
          const score = (regionCountsByType.get(`${type}:${region}`) || 0) * 100 + (regionCounts.get(region) || 0);
          if (score < best) { best = score; index = i; }
          if (seen.size === 16) break;
        }
      } else index = pool.findIndex((cell) => !occupied.has(`${cell.x},${cell.y}`));
      if (index < 0) return null;
      const [cell] = pool.splice(index, 1);
      occupied.add(`${cell.x},${cell.y}`);
      if (targetLevel === 3 && type) recordRegion(cell, type);
      return cell;
    };
    const roomTeleporterCount = roomFloorCells.length
      ? Math.min(randInt(1, 2), teleporterCount - 1)
      : 0;
    while (teleporters.length < roomTeleporterCount) {
      const cell = takeLocation(roomFloorCells, "teleporter");
      if (!cell) break;
      teleporters.push({ ...cell, id: teleporters.length, found: false });
    }
    while (teleporters.length < teleporterCount) {
      const cell = takeLocation(corridorFloorCells, "teleporter") || takeLocation(roomFloorCells, "teleporter") || takeLocation(itemFloorCells, "teleporter");
      if (!cell) break;
      teleporters.push({ ...cell, id: teleporters.length, found: false });
    }

    const meatCount = targetLevel === 3 ? randInt(9, 15) : randInt(4, 6);
    const meat = [];
    const usedMeatRooms = new Set();
    const roomIndexForCell = (cell) => rooms.findIndex((room) => (
      cell.x > room.x && cell.x < room.x + room.width - 1
      && cell.y > room.y && cell.y < room.y + room.height - 1
    ));
    const availableMeatCells = (pool) => pool.filter((cell) => {
      if (occupied.has(`${cell.x},${cell.y}`)) return false;
      const roomIndex = roomIndexForCell(cell);
      return roomIndex < 0 || !usedMeatRooms.has(roomIndex);
    });
    const chooseSpreadOutCell = (pool) => {
      const candidates = availableMeatCells(pool);
      if (!candidates.length) return null;
      if (!meat.length) return shuffle(candidates)[0];
      const ranked = candidates.map((cell) => ({
        cell,
        spacing: Math.min(...meat.map((placed) => Math.hypot(cell.x - placed.x, cell.y - placed.y))),
      }));
      const bestSpacing = Math.max(...ranked.map((entry) => entry.spacing));
      return shuffle(ranked.filter((entry) => entry.spacing >= bestSpacing - 1.25))[0]?.cell || null;
    };
    const placeMeat = (cell) => {
      if (!cell) return false;
      const roomIndex = roomIndexForCell(cell);
      if (roomIndex >= 0) usedMeatRooms.add(roomIndex);
      occupied.add(`${cell.x},${cell.y}`);
      meat.push({ ...cell, id: meat.length, state: "ground", pickupAfter: 0 });
      return true;
    };
    const middleX = mapCols / 2;
    const middleY = mapRows / 2;
    const mapQuadrants = [
      (cell) => cell.x < middleX && cell.y < middleY,
      (cell) => cell.x >= middleX && cell.y < middleY,
      (cell) => cell.x < middleX && cell.y >= middleY,
      (cell) => cell.x >= middleX && cell.y >= middleY,
    ];
    if (targetLevel === 3) {
      const meatLocations = shuffle([...corridorFloorCells]);
      while (meat.length < meatCount) {
        const cell = takeLocation(meatLocations, "meat");
        if (!cell) break;
        meat.push({ ...cell, id: meat.length, state: "ground", pickupAfter: 0 });
      }
    } else {
      for (const inQuadrant of shuffle(mapQuadrants)) {
        if (meat.length >= meatCount) break;
        placeMeat(chooseSpreadOutCell(itemFloorCells.filter(inQuadrant)));
      }
      while (meat.length < meatCount) {
        const cell = chooseSpreadOutCell(itemFloorCells);
        if (!cell || !placeMeat(cell)) break;
      }
    }
    const trapCount = targetLevel === 3 ? randInt(9, 15) : randInt(3, 5);
    const traps = [];
    const trapLocations = shuffle([...corridorFloorCells, ...roomFloorCells]);
    while (traps.length < trapCount) {
      const cell = takeLocation(trapLocations, "trap");
      if (!cell) break;
      traps.push({ ...cell, id: traps.length, state: "ground", timer: 0 });
    }
    const bandages = [];
    const supplyLocations = shuffle([...itemFloorCells]);
    const bandageCount = targetLevel === 3 ? randInt(11, 20) : randInt(5, 8);
    while (bandages.length < bandageCount) {
      const cell = takeLocation(supplyLocations, "bandage");
      if (!cell) break;
      bandages.push({ ...cell, id: bandages.length, found: false });
    }
    const drills = [];
    const drillCount = targetLevel === 3 ? randInt(8, 10) : targetLevel <= 2 ? randInt(2, 5) : 0;
    while (drills.length < drillCount) {
      const cell = takeLocation(supplyLocations, "drill");
      if (!cell) break;
      drills.push({ ...cell, id: drills.length, found: false, durability: DRILL_USES });
    }
    const ventCandidates = [];
    for (const cell of itemFloorCells) {
      if (occupied.has(`${cell.x},${cell.y}`)) continue;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        if (worldGrid[cell.y + dy]?.[cell.x + dx] === 1) ventCandidates.push({ x: cell.x + 0.5 + dx * 0.48, y: cell.y + 0.5 + dy * 0.48, dx, dy, near: false, cooldown: 0 });
      }
    }
    const vents = [];
    const ventCount = targetLevel === 3 ? randInt(15, 25) : 12;
    shuffle(ventCandidates);
    if (targetLevel === 3) {
      while (vents.length < ventCount) {
        let bestIndex = -1, bestScore = Infinity;
        const seen = new Set();
        for (let i = 0; i < ventCandidates.length; i += 1) {
          const vent = ventCandidates[i], region = regionKey(vent);
          if (seen.has(region) || vents.some((other) => Math.hypot(vent.x - other.x, vent.y - other.y) < 3)) continue;
          seen.add(region);
          const score = (regionCountsByType.get(`vent:${region}`) || 0) * 100 + (regionCounts.get(region) || 0);
          if (score < bestScore) { bestScore = score; bestIndex = i; }
          if (seen.size === 16) break;
        }
        if (bestIndex < 0) break;
        const [vent] = ventCandidates.splice(bestIndex, 1);
        vents.push(vent); recordRegion(vent, "vent");
      }
    } else for (const vent of ventCandidates) {
      if (vents.every((other) => Math.hypot(vent.x - other.x, vent.y - other.y) >= 3)) vents.push(vent);
      if (vents.length === ventCount) break;
    }
    const monsterCandidates = [];
    for (const cell of itemFloorCells) {
      if (!isRoomCell(cell) && !occupied.has(`${cell.x},${cell.y}`)) monsterCandidates.push(cell);
    }
    const monsterSpawn = shuffle(monsterCandidates.filter((cell) => Math.hypot(cell.x - worldStart.x, cell.y - worldStart.y) > 8))[0] || shuffle(monsterCandidates)[0];
    const guidePath = targetLevel === 3 ? buildLevelGuide(worldGrid, startDoor, worldExit, nextDoor) : [];
    return {
      grid: worldGrid,
      layoutGrid: worldGrid,
      layoutCols: mapCols,
      layoutRows: mapRows,
      originX: 0,
      originY: 0,
      textureOriginX: 0,
      textureOriginY: 0,
      cols: mapCols,
      rows: mapRows,
      grandRoomSide: grandRoomExtension.side,
      level: targetLevel,
      grandRoom,
      mainMazeBounds: {
        x: mapOffsetX + ROOM_PADDING,
        y: mapOffsetY + ROOM_PADDING,
        width: COLS * scale,
        height: ROWS * scale,
      },
      pillars: mainMapPillars,
      giantWorm: roundWorm,
      start: worldStart,
      startDoor,
      startSide,
      exit: worldExit,
      nextDoor,
      guidePath,
      shredderTimer: 0,
      items,
      teleporters,
      meat,
      traps,
      bandages,
      drills,
      vents,
      bloodStains: [],
      totalCollectibles,
      monsterSpawn,
      rooms,
    };
  }

  function createLevelMonster(map, selectedSense, selectedIQ) {
    return {
      x: map.monsterSpawn.x + 0.5,
      y: map.monsterSpawn.y + 0.5,
      faceX: 1,
      faceY: 0,
      path: [],
      pathIndex: 0,
      targetKey: "",
      tileKey: "",
      repathIn: 0,
      alerted: false,
      proximityLocked: false,
      mode: "patrol",
      collectibleNoiseTarget: null,
      noiseEventType: "收集品",
      collectibleInspectTimer: 0,
      patrolTarget: null,
      lastSeen: null,
      lastDirection: { x: 0, y: 0 },
      lastSeenSpeed: NORMAL_SPEED,
      memoryTimer: 0,
      memoryTarget: null,
      sense: selectedSense.id,
      iq: selectedIQ.iq,
      iqProfile: selectedIQ,
      hearingSuspicion: 0,
      hearingChaseActive: false,
      noiseMemoryTimer: 0,
      lastNoiseTarget: null,
      approximateTarget: null,
      approximateTargetTimer: 0,
      detourTarget: null,
      detourCooldown: 0,
      fakeoutTarget: null,
      fakeoutTimer: 0,
      fakeoutCooldown: 0,
      fakeLagTimer: 0,
      fakeLagCooldown: 0,
      guardTarget: null,
      guardPatrolTargets: null,
      guardPatrolIndex: 0,
      guardPatrolTimer: 0,
      guardCooldown: 0,
      meatReturnTarget: null,
      eatingMeatTimer: 0,
      eatingMeatId: null,
      trappedTimer: 0,
      trappedMode: null,
      wormStunActive: false,
      wormStunnedMode: null,
      wormKnockbackTimer: 0,
      wormKnockbackX: 0,
      wormKnockbackY: 0,
      wormDismemberment: null,
      wormReassemblyUnlocked: false,
      wormFleeRepathTimer: 0,
    };
  }

  function startRound(startLevel = 1, checkpoint = null) {
    resetTouchInput();
    document.querySelector("#mobileControls").hidden = inputMode !== "mobile";
    document.querySelector("#mobileStruggle").hidden = true;
    clearPlayerDialogue();
    speechCooldowns = {};
    crystalSeenCount = 0;
    monsterSpottedThisLevel = false;
    stopShredderSound();
    stopEntranceDoorSound();
    levelConnection = null;
    ventGrab = null;
    bandageUse = null;
    fatalCondition = null;
    stopLowAirTinnitus();
    lowAirWarningTimer = 0;
    headVisionSeverity = 0;
    heartbeatTimer = 0;
    breathSoundTimer = 0;
    breathWarningTimer = 0;
    bandageSoundTimer = 0;
    abdomenDamageTimer = 0;
    abdomenCriticalTimer = 0;
    updateInjuryAudioFilter();
    breathing = { air: 1, phase: "inhaleReady", elapsed: 0, withoutBreath: 0 };
    stopTinnitus();
    document.querySelector("#actionProgress").hidden = true;
    document.querySelector("#fatalOverlay").hidden = true;
    canvas.style.filter = "";
    document.querySelector("#ventStruggle").hidden = true;
    const requestedLevel = checkpoint ? checkpoint.level : typeof startLevel === "number" && Number.isFinite(startLevel) ? startLevel : 1;
    levelNumber = checkpoint ? requestedLevel : Math.max(1, Math.min(99, Math.floor(requestedLevel) || 1));
    levelCollectibles = checkpoint ? checkpoint.world.totalCollectibles : randInt(8, MAX_LEVEL_COLLECTIBLES);
    bodyHealth = checkpoint ? checkpoint.bodyHealth : { head: 100, chest: 100, abdomen: 100, leftArm: 100, rightArm: 100, leftLeg: 100, rightLeg: 100 };
    updateInjuryAudioFilter();
    mentalHealth = checkpoint ? checkpoint.mentalHealth : 100;
    monsterExposureSeconds = 0;
    updateMentalHealthUI();
    clearTimeout(scareTimeout);
    stopScareAmbience();
    stopGiantWormMovementSound();
    clearTimeout(roundStartTimeout);
    clearInterval(roundStartInterval);
    world = checkpoint ? checkpoint.world : generateMaze(levelCollectibles, levelNumber > 1 ? "north" : null);
    if (checkpoint) {
      world.grid = buildLevelGrid([world], world.cols, world.rows);
      if (world.startDoor.sealed) setSlidingDoorGrid(world.grid, world.startDoor, false);
      world.monster.iqProfile = IQ_OPTIONS.find(profile => profile.iq === world.monster.iq);
      animationTime = checkpoint.animationTime || 0;
      breathing = checkpoint.breathing;
      bandageUse = checkpoint.bandageUse || null;
      fatalCondition = checkpoint.fatalCondition || null;
      headVisionSeverity = checkpoint.headVisionSeverity || 0;
      abdomenDamageTimer = checkpoint.abdomenDamageTimer || 0;
      abdomenCriticalTimer = checkpoint.abdomenCriticalTimer || 0;
      document.querySelector("#actionProgress").hidden = !bandageUse;
      if (fatalCondition) {
        const overlay = document.querySelector("#fatalOverlay");
        overlay.dataset.cause = fatalCondition.kind;
        overlay.hidden = false;
      }
    }
    giantWorm = world.giantWorm;
    if (!checkpoint) giantWorm.offLevel = world.level < 3;
    player = checkpoint ? checkpoint.player : {
      x: world.start.x + 0.5,
      y: world.start.y + 0.5,
      faceX: 0,
      faceY: -1,
    };
    const selectedSense = checkpoint ? SENSE_OPTIONS.find(sense => sense.id === world.monster.sense) : SENSE_OPTIONS[randInt(0, SENSE_OPTIONS.length - 1)];
    const selectedIQ = checkpoint ? world.monster.iqProfile : drawRoundIQ();
    monster = checkpoint ? world.monster : createLevelMonster(world, selectedSense, selectedIQ);
    world.monster = monster;
    inventory = checkpoint ? checkpoint.inventory : [];
    selectedInventorySlot = checkpoint ? checkpoint.selectedInventorySlot : 0;
    teleporterAimActive = false;
    teleporterTerrain = null;
    teleporterAimPointer = null;
    teleporterAimZoom = 1;
    teleporterAimPanX = 0;
    teleporterAimPanY = 0;
    teleporterAimDrag = null;
    canvas.classList.remove("teleporter-aiming");
    document.querySelector("#mobileMapControls").hidden = true;
    document.querySelector("#mobileControls").classList.remove("is-aiming");
    delivered = 0;
    collectibles = world.totalCollectibles;
    stamina = checkpoint ? checkpoint.stamina : 1;
    sprintLocked = false;
    sprinting = false;
    gameOver = false;
    gamePaused = false;
    resetCheatState();
    statusOpen = false;
    document.querySelector("#statusOverlay").hidden = true;
    roundActive = false;
    exitReady = true;
    blockedNoticeItem = null;
    keys.clear();
    playerFootstepTimer = 0;
    monsterFootstepTimer = 0;
    ui.result.hidden = true;
    ui.scare.hidden = true;
    ui.wormScare.hidden = true;
    document.querySelector("#ventScareOverlay").hidden = true;
    ui.wormEntryWarning.hidden = true;
    ui.pauseOverlay.hidden = true;
    ui.senseOverlay.hidden = false;
    ui.senseResult.textContent = selectedSense.result;
    ui.iqDisplay.textContent = `怪物 IQ：${selectedIQ.iq} · ${selectedIQ.label}`;
    document.querySelector("#levelText").textContent = `第 ${levelNumber} 层`;
    ui.threatIQ.textContent = `IQ ${selectedIQ.iq}`;
    ui.threatIQ.title = `本局怪物智慧值：IQ ${selectedIQ.iq} · ${selectedIQ.label}`;
    ui.senseIntro.textContent = "5 秒后自动开始游戏";
    ui.roundCountdown.style.width = "100%";
    ui.roundCountdownTrack.setAttribute("aria-valuenow", "5");
    let secondsLeft = 5;
    roundStartInterval = setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      ui.roundCountdown.style.width = `${secondsLeft * 20}%`;
      ui.roundCountdownTrack.setAttribute("aria-valuenow", String(secondsLeft));
      ui.senseIntro.textContent = secondsLeft > 0
        ? `${secondsLeft} 秒后自动开始游戏`
        : "正在开始游戏";
    }, 1000);
    ui.senseBadge.dataset.sense = selectedSense.id;
    ui.senseBadgeText.textContent = selectedSense.label;
    ui.senseBadge.title = `本局怪物能力：${selectedSense.label} · IQ ${selectedIQ.iq}`;
    ui.senseBadge.hidden = true;
    ui.soundPanel.hidden = true;
    ui.threatStatus.classList.remove("alerted");
    ui.threatStatus.classList.remove("searching");
    ui.threatText.textContent = "游荡中";
    updateHud();
    if (inputMode === "mobile") {
      if (checkpoint) mobileCheckpointFeedback = `已读取第 ${levelNumber} 层存档点`;
      else saveMobileCheckpoint();
    }
    roundStartTimeout = setTimeout(beginRound, 5000);
  }

  function beginRound() {
    clearTimeout(roundStartTimeout);
    roundStartTimeout = null;
    clearInterval(roundStartInterval);
    roundStartInterval = null;
    if (!world || gameOver || roundActive) return;
    ui.senseOverlay.hidden = true;
    ui.roundCountdown.style.width = "0%";
    ui.roundCountdownTrack.setAttribute("aria-valuenow", "0");
    ui.senseBadge.hidden = false;
    roundActive = true;
    if (fatalCondition?.kind === "hypoxia") startTinnitus();
    if (world.startDoor.firstEntrance && world.startDoor.state === "closed") {
      world.startDoor.state = "opening";
      world.startDoor.animationProgress = 0;
    } else speakOnEntry();
    updateSoundMeter(0);
    const initialMessage = world.startDoor.firstEntrance ? "入口大门正在开启，进入后自动关闭" : "开始探索";
    showToast(inputMode === "mobile" && mobileCheckpointFeedback ? `${initialMessage} · ${mobileCheckpointFeedback}` : initialMessage, inputMode === "mobile" ? 3200 : 1800);
    mobileCheckpointFeedback = "";
  }

  function togglePause() {
    if (!world || !roundActive || gameOver) return;
    gamePaused = !gamePaused;
    resetTouchInput();
    if (gamePaused) { stopTinnitus(); stopLowAirTinnitus(); stopShredderSound(); stopEntranceDoorSound(); }
    else if (fatalCondition?.kind === "hypoxia" && !cheatMenuOpen) startTinnitus();
    keys.clear();
    sprinting = false;
    playerFootstepTimer = 0;
    monsterFootstepTimer = 0;
    updateSoundMeter(0);
    ui.pauseOverlay.hidden = !gamePaused;
    if (gamePaused) ui.resumePauseButton.focus();
    else canvas.focus();
  }

  function toggleStatus(open = !statusOpen) {
    if (open && (!roundActive || gameOver || gamePaused || cheatMenuOpen || teleporterAimActive || ventGrab || fatalCondition)) return;
    statusOpen = open;
    selectedBandageHand = null;
    resetTouchInput();
    if (!open && inputMode === "mobile") { keys.delete("q"); keys.delete("r"); }
    keys.clear();
    sprinting = false;
    const overlay = document.querySelector("#statusOverlay");
    overlay.hidden = !open;
    if (open) {
      overlay.querySelector(".status-card").scrollTop = 0;
      const slots = document.querySelector("#statusInventory");
      slots.replaceChildren(...[0, 1].map((index) => {
        const slot = document.createElement("div");
        const held = handItem(index);
        slot.textContent = `${index === 0 ? "左手" : "右手"}　${held ? inventoryLabel(held) : "空"}${handAvailable(index) ? "" : "（受伤）"}`;
        slot.draggable = inputMode !== "mobile" && held?.type === "bandage" && handAvailable(index);
        slot.dataset.hand = index;
        slot.addEventListener("dragstart", (event) => event.dataTransfer.setData("text/plain", String(index)));
        if (inputMode === "mobile" && held?.type === "bandage" && handAvailable(index)) {
          slot.dataset.mobileBandage = "true";
          slot.setAttribute("role", "button");
          slot.tabIndex = 0;
          slot.addEventListener("click", () => {
            selectedBandageHand = index;
            slots.querySelectorAll("[data-mobile-bandage]").forEach(entry => entry.classList.toggle("selected-bandage", Number(entry.dataset.hand) === index));
            document.querySelector("#bodyHealthReadout").textContent = "已选中绷带，请点击受伤部位";
          });
        }
        return slot;
      }));
      for (const part of overlay.querySelectorAll("[data-body]")) {
        part.title = `${part.dataset.label}：${Math.ceil(bodyHealth[part.dataset.body])}%`;
        part.setAttribute("aria-label", part.title);
        part.style.filter = `hue-rotate(${Math.round((100 - bodyHealth[part.dataset.body]) * -1.1)}deg) brightness(${0.5 + bodyHealth[part.dataset.body] / 200})`;
      }
      updateMentalHealthUI();
      updateBreathingUI();
      document.querySelector("#bodyHealthReadout").textContent = "选择部位查看血量";
      document.querySelector("#closeStatusButton").focus();
    } else canvas.focus();
  }

  function updateStatusHealth() {
    for (const part of document.querySelectorAll("#statusOverlay [data-body]")) {
      const health = bodyHealth[part.dataset.body];
      part.title = `${part.dataset.label}：${Math.ceil(health)}%`;
      part.setAttribute("aria-label", part.title);
      part.style.filter = `hue-rotate(${Math.round((100 - health) * -1.1)}deg) brightness(${0.5 + health / 200})`;
    }
  }

  function getWorldCols() {
    return world?.cols ?? COLS;
  }

  function getWorldRows() {
    return world?.rows ?? ROWS;
  }

  function isOpen(x, y) {
    const col = Math.floor(x);
    const row = Math.floor(y);
    return row >= 0 && row < getWorldRows() && col >= 0 && col < getWorldCols() && world.grid[row][col] === 0;
  }

  function canOccupy(x, y) {
    const radius = PLAYER_RADIUS;
    const checks = [
      [x, y], [x - radius, y], [x + radius, y], [x, y - radius], [x, y + radius],
      [x - radius * 0.72, y - radius * 0.72], [x + radius * 0.72, y - radius * 0.72],
      [x - radius * 0.72, y + radius * 0.72], [x + radius * 0.72, y + radius * 0.72],
    ];
    return checks.every(([checkX, checkY]) => isOpen(checkX, checkY));
  }

  function canPlayerOccupy(x, y) {
    if (playerNoClip) {
      return x >= PLAYER_RADIUS && y >= PLAYER_RADIUS
        && x <= getWorldCols() - PLAYER_RADIUS && y <= getWorldRows() - PLAYER_RADIUS;
    }
    if (!canOccupy(x, y)) return false;
    const nextBodyClearance = wormBodyClearanceAt(x, y);
    if (nextBodyClearance > 0) return true;
    const currentBodyClearance = wormBodyClearanceAt(player.x, player.y);
    return currentBodyClearance < 0 && nextBodyClearance > currentBodyClearance + 0.001;
  }

  function wormHeadTouchesPlayerAt(x, y) {
    if (!giantWorm || wormDisabled || giantWorm.offLevel || !giantWorm.segments.length) return false;
    const head = giantWorm.segments[0];
    const nextSegment = giantWorm.segments[1];
    const hasMotionFacing = giantWorm.active && Math.hypot(giantWorm.faceX, giantWorm.faceY) > 0.001;
    let faceX = hasMotionFacing ? giantWorm.faceX : head.x - (nextSegment?.x ?? head.x - 1);
    let faceY = hasMotionFacing ? giantWorm.faceY : head.y - (nextSegment?.y ?? head.y);
    const faceLength = Math.hypot(faceX, faceY) || 1;
    faceX /= faceLength;
    faceY /= faceLength;
    const sideX = -faceY;
    const sideY = faceX;
    const relativeX = x - head.x;
    const relativeY = y - head.y;
    const forward = relativeX * faceX + relativeY * faceY;
    const side = relativeX * sideX + relativeY * sideY;
    const headHalfLength = GIANT_WORM_WIDTH * 0.6;
    const headHalfWidth = GIANT_WORM_WIDTH * 0.49;
    const expandedEllipse = Math.hypot(forward / headHalfLength, side / headHalfWidth);
    return forward >= -PLAYER_RADIUS && expandedEllipse <= 1 + PLAYER_RADIUS / headHalfWidth;
  }

  function wormBodyClearanceAt(x, y) {
    if (!giantWorm || wormDisabled || giantWorm.offLevel || giantWorm.segments.length < 2) return Infinity;
    let clearance = Infinity;
    const collisionRadius = GIANT_WORM_WIDTH / 2 + PLAYER_RADIUS;
    for (let index = 1; index < giantWorm.segments.length; index += 1) {
      const segment = giantWorm.segments[index];
      clearance = Math.min(clearance, Math.hypot(x - segment.x, y - segment.y) - collisionRadius);
    }
    return clearance;
  }

  function movePlayer(dx, dy, seconds, speed) {
    const distance = Math.hypot(dx, dy);
    if (!distance) return;
    const unitX = dx / distance;
    const unitY = dy / distance;
    player.faceX = unitX;
    player.faceY = unitY;
    const travelDistance = Math.min(speed * seconds, Math.hypot(getWorldCols(), getWorldRows()));
    if (playerNoClip) {
      player.x = Math.max(PLAYER_RADIUS, Math.min(getWorldCols() - PLAYER_RADIUS, player.x + unitX * travelDistance));
      player.y = Math.max(PLAYER_RADIUS, Math.min(getWorldRows() - PLAYER_RADIUS, player.y + unitY * travelDistance));
      return;
    }
    const steps = Math.max(1, Math.ceil(travelDistance / 0.09));
    const stepX = (unitX * travelDistance) / steps;
    const stepY = (unitY * travelDistance) / steps;
    for (let i = 0; i < steps; i += 1) {
      let moved = false;
      if (canPlayerOccupy(player.x + stepX, player.y)) {
        player.x += stepX;
        moved = true;
      }
      if (canPlayerOccupy(player.x, player.y + stepY)) {
        player.y += stepY;
        moved = true;
      }
      if (!moved) break;
    }
  }

  function updateMentalHealthUI() {
    const percent = Math.max(0, Math.min(100, Math.round(mentalHealth)));
    ui.mentalHealthFill.style.width = `${mentalHealth}%`;
    ui.mentalHealthText.textContent = `${percent}%`;
    ui.mentalHealthTrack.setAttribute("aria-valuenow", String(percent));
    ui.mentalHealthTrack.setAttribute("aria-valuetext", `心理健康值 ${percent}%`);
    ui.mentalHealthTrack.classList.toggle("strained", mentalHealth <= 50 && mentalHealth > 25);
    ui.mentalHealthTrack.classList.toggle("critical", mentalHealth <= 25);
  }

  function updateMentalHealth(seconds) {
    const activelyPursued = !monsterDisabled
      && monster.mode === "chase"
      && monster.alerted
      && !monster.wormStunActive
      && monster.trappedTimer <= 0;
    if (!activelyPursued) {
      monsterExposureSeconds = 0;
      return;
    }

    const previousExposure = monsterExposureSeconds;
    monsterExposureSeconds += seconds;
    const previousExcess = Math.max(0, previousExposure - MENTAL_HEALTH_EXPOSURE_DELAY_SECONDS);
    const currentExcess = Math.max(0, monsterExposureSeconds - MENTAL_HEALTH_EXPOSURE_DELAY_SECONDS);
    const drainSeconds = currentExcess - previousExcess;
    if (drainSeconds <= 0 || mentalHealth <= 0) return;

    mentalHealth = Math.max(0, mentalHealth - drainSeconds * MENTAL_HEALTH_DRAIN_PER_SECOND * (bandageUse ? 2 : 1));
    updateMentalHealthUI();
  }

  function getSlidingDoorPanelBounds(door) {
    const vertical = door.side === "west" || door.side === "east";
    const alignFarX = door.entryPlaceholder ? door.side === "east" : door.side === "west";
    const alignFarY = door.entryPlaceholder ? door.side === "south" : door.side === "north";
    return {
      x: door.x + (alignFarX ? door.width - door.panelThickness : 0),
      y: door.y + (alignFarY ? door.height - door.panelThickness : 0),
      width: vertical ? door.panelThickness : door.width,
      height: vertical ? door.height : door.panelThickness,
    };
  }

  function setSlidingDoorGrid(grid, door, open) {
    const panel = getSlidingDoorPanelBounds(door);
    for (let row = door.y; row < door.y + door.height; row += 1) {
      for (let col = door.x; col < door.x + door.width; col += 1) {
        const touchesPanel = col < panel.x + panel.width && col + 1 > panel.x
          && row < panel.y + panel.height && row + 1 > panel.y;
        if (grid[row]?.[col] !== undefined) grid[row][col] = !open && touchesPanel ? 1 : 0;
      }
    }
  }

  function translateMaze(map, dx, dy) {
    const moved = new Set();
    const move = (point) => {
      if (!point || moved.has(point)) return;
      moved.add(point);
      if (Number.isFinite(point.x)) point.x += dx;
      if (Number.isFinite(point.y)) point.y += dy;
      for (const key of ["fromX", "startX", "targetX", "retreatTargetX"]) {
        if (Number.isFinite(point[key])) point[key] += dx;
      }
      for (const key of ["fromY", "startY", "targetY", "retreatTargetY"]) {
        if (Number.isFinite(point[key])) point[key] += dy;
      }
    };
    map.originX += dx;
    map.originY += dy;
    map.textureOriginX += dx;
    map.textureOriginY += dy;
    [map.start, map.startDoor, map.exit, map.nextDoor, map.nextDoor.reader, map.nextDoor.readerMount, map.monsterSpawn, map.mainMazeBounds,
      ...map.guidePath, ...map.rooms, ...map.pillars, ...map.items, ...map.teleporters, ...map.meat, ...map.traps, ...map.bandages, ...map.drills, ...map.vents, ...map.bloodStains].forEach(move);
    const worm = map.giantWorm;
    [worm, worm.room, worm.chargeTarget, worm.lastKnownPlayerPosition, worm.memorySearchTarget,
      ...worm.segments, ...worm.trail, ...worm.path].forEach(move);
    worm.targetKey = "";
    const creature = map.monster;
    if (creature) {
      [creature, creature.collectibleNoiseTarget, creature.patrolTarget, creature.lastSeen, creature.memoryTarget,
        creature.lastNoiseTarget, creature.approximateTarget, creature.detourTarget, creature.fakeoutTarget,
        creature.meatReturnTarget, ...(creature.path || []), ...(creature.guardPatrolTargets || []),
        ...(creature.wormDismemberment?.parts || [])].forEach(move);
      creature.targetKey = "";
      creature.tileKey = "";
    }
  }

  function getLevelCell(map, x, y) {
    return map.layoutGrid[y - map.originY]?.[x - map.originX] ?? -1;
  }

  function getConnectionPlacement(previous, next) {
    const door = previous.nextDoor;
    const entry = next.startDoor;
    return {
      x: door.side === "west" ? door.x - entry.x - entry.width : door.x - entry.x,
      y: door.side === "north" ? door.y - entry.y - entry.height
        : door.side === "south" ? door.y + door.height - entry.y : door.y - entry.y,
    };
  }

  function buildLevelGrid(maps, cols, rows) {
    const grid = Array.from({ length: rows }, () => Array(cols).fill(-1));
    for (const map of maps) {
      for (let row = 0; row < map.layoutRows; row += 1) {
        for (let col = 0; col < map.layoutCols; col += 1) {
          const cell = map.layoutGrid[row][col];
          if (cell >= 0) grid[map.originY + row][map.originX + col] = cell;
        }
      }
    }
    return grid;
  }

  function updateLevelDoorGrid(map, door, open) {
    setSlidingDoorGrid(map.layoutGrid, {
      ...door, x: door.x - map.originX, y: door.y - map.originY,
    }, open);
  }

  function extendEntranceLayout(map, door, passage) {
    const x = Math.min(map.originX, door.x, passage.x);
    const y = Math.min(map.originY, door.y, passage.y);
    const cols = Math.max(map.originX + map.layoutCols, door.x + door.width, passage.x + passage.width) - x;
    const rows = Math.max(map.originY + map.layoutRows, door.y + door.height, passage.y + passage.height) - y;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(-1));
    for (let row = 0; row < map.layoutRows; row += 1) {
      for (let col = 0; col < map.layoutCols; col += 1) {
        grid[map.originY - y + row][map.originX - x + col] = map.layoutGrid[row][col];
      }
    }
    for (let row = passage.y; row < passage.y + passage.height; row += 1) {
      for (let col = passage.x; col < passage.x + passage.width; col += 1) grid[row - y][col - x] = 0;
    }
    map.originX = x;
    map.originY = y;
    map.layoutCols = cols;
    map.layoutRows = rows;
    map.layoutGrid = grid;
    updateLevelDoorGrid(map, door, false);
  }

  function connectNextLevel(door) {
    const previous = world;
    const collectibleCount = Math.min(MAX_LEVEL_COLLECTIBLES, levelCollectibles + randInt(1, 3));
    const entrySide = door.side === "north" ? "south" : door.side === "south" ? "north" : "east";
    const entryAxis = Math.round((door.side === "west"
      ? door.y - previous.mainMazeBounds.y : door.x - previous.mainMazeBounds.x) / CORRIDOR_SCALE);
    // Both maze bodies and their entrances share the same axis; reserved room placement keeps the seam clear.
    const next = generateMaze(collectibleCount, entrySide, entryAxis, previous.grandRoomSide, levelNumber + 1);
    const placement = getConnectionPlacement(previous, next);
    const rebaseX = -Math.min(previous.originX, placement.x);
    const rebaseY = -Math.min(previous.originY, placement.y);
    translateMaze(previous, rebaseX, rebaseY);
    player.x += rebaseX;
    player.y += rebaseY;
    view.left -= rebaseX * view.tile;
    view.top -= rebaseY * view.tile;
    translateMaze(next, placement.x + rebaseX, placement.y + rebaseY);
    updateLevelDoorGrid(next, next.startDoor, true);
    const entry = next.startDoor;
    const passage = door.side === "north"
      ? { x: door.x, y: entry.y + entry.height, width: door.width, height: 0 }
      : door.side === "south"
        ? { x: door.x, y: door.y + door.height, width: door.width, height: 0 }
        : { x: entry.x + entry.width, y: door.y, width: 0, height: door.height };
    // The placeholder becomes open floor between the maze and the shared door.
    if (next.guidePath.length) {
      const first = next.guidePath[0];
      if (door.side === "west") first.x = door.x;
      else first.y = door.side === "north" ? door.y : door.y + door.height;
    }
    next.startDoor = door;
    extendEntranceLayout(next, door, passage);
    next.selectedSense = SENSE_OPTIONS[randInt(0, SENSE_OPTIONS.length - 1)];
    next.monster = createLevelMonster(next, next.selectedSense, drawRoundIQ());
    next.giantWorm.offLevel = true;
    const cols = Math.max(previous.originX + previous.layoutCols, next.originX + next.layoutCols);
    const rows = Math.max(previous.originY + previous.layoutRows, next.originY + next.layoutRows);
    const grid = buildLevelGrid([previous, next], cols, rows);
    for (let y = passage.y; y < passage.y + passage.height; y += 1) {
      for (let x = passage.x; x < passage.x + passage.width; x += 1) grid[y][x] = 0;
    }
    previous.grid = next.grid = grid;
    previous.cols = next.cols = cols;
    previous.rows = next.rows = rows;
    levelConnection = { previous, next, door, passage, entered: false };
  }

  function openSlidingDoorPassage(door) {
    setSlidingDoorGrid(world.grid, door, true);
    updateLevelDoorGrid(levelConnection?.previous || world, door, true);
    if (levelConnection) updateLevelDoorGrid(levelConnection.next, door, true);
  }

  function enterConnectedLevel() {
    stopShredderSound();
    stopEntranceDoorSound();
    const connection = levelConnection;
    connection.entered = true;
    world = connection.next;
    monsterSpottedThisLevel = false;
    monster = world.monster;
    giantWorm = world.giantWorm;
    stopGiantWormMovementSound();
    levelNumber += 1;
    saySituation("nextLevel", ["总算出来了……等等？", "怎么还有一层？！", `666，还有第${levelNumber}关。`], 4);
    levelCollectibles = collectibles = world.totalCollectibles;
    delivered = 0;
    exitReady = true;
    blockedNoticeItem = null;
    monsterExposureSeconds = 0;
    for (const carried of inventory) {
      const list = inventoryEntities(carried.type, world);
      if (!list) continue;
      const item = findInventoryEntity(carried, connection.previous);
      const id = list.reduce((highest, entry) => Math.max(highest, entry.id), -1) + 1;
      list.push({ ...item, id });
      carried.id = id;
    }
    const sense = world.selectedSense;
    ui.senseResult.textContent = sense.result;
    ui.iqDisplay.textContent = `怪物 IQ：${monster.iq} · ${monster.iqProfile.label}`;
    document.querySelector("#levelText").textContent = `第 ${levelNumber} 层`;
    ui.threatIQ.textContent = `IQ ${monster.iq}`;
    ui.threatIQ.title = `本局怪物智慧值：IQ ${monster.iq} · ${monster.iqProfile.label}`;
    ui.senseBadge.dataset.sense = sense.id;
    ui.senseBadgeText.textContent = sense.label;
    ui.senseBadge.title = `本局怪物能力：${sense.label} · IQ ${monster.iq}`;
    ui.threatStatus.classList.remove("alerted", "searching");
    ui.threatText.textContent = "游荡中";
    ui.wormEntryWarning.hidden = true;
    if (inputMode === "mobile") {
      saveMobileCheckpoint();
      showToast(`已进入第 ${levelNumber} 层 · ${mobileCheckpointFeedback}`, 2800);
      mobileCheckpointFeedback = "";
    } else showToast(`已进入第 ${levelNumber} 层`, 1500);
    updateHud();
  }

  function discardPreviousLevel() {
    const { next, door } = levelConnection;
    door.sealed = true;
    door.transitionPending = false;
    updateLevelDoorGrid(next, door, false);
    next.grid = buildLevelGrid([next], next.cols, next.rows);
    // The shared doorway stays sealed at the same world coordinates after the old map is released.
    setSlidingDoorGrid(next.grid, door, false);
    levelConnection = null;
  }

  function advanceSlidingDoorAnimation(seconds, door = levelConnection?.door || world.nextDoor) {
    if (door.state === "opening") {
      door.animationProgress = Math.min(1, door.animationProgress + seconds / SLIDING_DOOR_ANIMATION_SECONDS);
      if (door.animationProgress >= 1) {
        door.state = "open";
        door.open = true;
        openSlidingDoorPassage(door);
      }
      return false;
    }
    if (door.state === "closing") {
      door.animationProgress = Math.max(0, door.animationProgress - seconds / SLIDING_DOOR_ANIMATION_SECONDS);
      if (door.animationProgress <= 0) {
        door.state = "closed";
        door.open = false;
        setSlidingDoorGrid(world.grid, door, false);
        if (levelConnection?.entered && door === levelConnection.door) discardPreviousLevel();
      }
    }
    return false;
  }

  function updateEntranceDoor(seconds) {
    const door = world.startDoor;
    if (!door.firstEntrance) return;
    if (door.state === "opening") {
      startEntranceDoorSound(true);
      door.animationProgress = Math.min(1, door.animationProgress + seconds / ENTRANCE_DOOR_ANIMATION_SECONDS);
      if (door.animationProgress >= 1) {
        stopEntranceDoorSound();
        door.state = "open";
        door.open = true;
        setSlidingDoorGrid(world.grid, door, true);
        updateLevelDoorGrid(world, door, true);
      }
    } else if (door.state === "open" && player.y - PLAYER_RADIUS >= door.y + door.height) {
      door.state = "closing";
      speakOnEntry();
      startEntranceDoorSound(false);
      setSlidingDoorGrid(world.grid, door, false);
      updateLevelDoorGrid(world, door, false);
    } else if (door.state === "closing") {
      startEntranceDoorSound(false);
      door.animationProgress = Math.max(0, door.animationProgress - seconds / ENTRANCE_DOOR_ANIMATION_SECONDS);
      if (door.animationProgress <= 0) { door.state = "closed"; door.open = false; stopEntranceDoorSound(); }
    }
  }

  function legMovementFactor() {
    const factor = (health) => health >= 60 ? 1 : .5 + Math.max(0, health) / 120;
    return (factor(bodyHealth.leftLeg) + factor(bodyHealth.rightLeg)) / 2;
  }

  function stopTinnitus() {
    if (!tinnitusAudio) return;
    try { tinnitusAudio.oscillator.stop(); } catch (_) {}
    tinnitusAudio.oscillator.disconnect();
    tinnitusAudio.gain.disconnect();
    tinnitusAudio = null;
  }

  function stopLowAirTinnitus() {
    if (!lowAirTinnitus) return;
    const audio = lowAirTinnitus;
    lowAirTinnitus = null;
    try { audio.oscillator.stop(); } catch (_) {}
    audio.oscillator.disconnect();
    audio.gain.disconnect();
  }

  function playLowAirTinnitus() {
    const context = getAudioContext();
    if (!context || lowAirTinnitus) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(2100, now);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.055, now + .12);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .65);
    oscillator.connect(gain);
    gain.connect(getMasterAudioOutput(context));
    lowAirTinnitus = { oscillator, gain };
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
      if (lowAirTinnitus?.oscillator === oscillator) lowAirTinnitus = null;
    };
    oscillator.start(now);
    oscillator.stop(now + .66);
  }

  function startTinnitus() {
    const context = getAudioContext();
    if (!context || tinnitusAudio) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(2600, context.currentTime);
    gain.gain.setValueAtTime(.0001, context.currentTime);
    gain.gain.linearRampToValueAtTime(.07, context.currentTime + 1.5);
    oscillator.connect(gain);
    gain.connect(getMasterAudioOutput(context));
    oscillator.start();
    tinnitusAudio = { oscillator, gain };
  }

  function beginFatalCondition(kind) {
    if (fatalCondition || playerInvulnerable || gameOver) return;
    stopLowAirTinnitus();
    lowAirWarningTimer = 0;
    fatalCondition = { kind, elapsed: 0, bloodTimer: 0, duration: kind === "head" ? HEAD_BLEED_SECONDS : HYPOXIA_DEATH_SECONDS };
    if (statusOpen) toggleStatus(false);
    if (teleporterAimActive) cancelTeleporterAim(false);
    if (ventGrab) {
      ventGrab.vent.retreatTimer = VENT_RETREAT_SECONDS;
      ventGrab = null;
      document.querySelector("#ventStruggle").hidden = true;
    }
    if (bandageUse?.part === "head" && kind === "head") {
      bandageUse = null;
      document.querySelector("#actionProgress").hidden = true;
    }
    sprinting = false;
    const overlay = document.querySelector("#fatalOverlay");
    overlay.hidden = false;
    overlay.dataset.cause = kind;
    if (kind === "hypoxia") startTinnitus();
    showToast(kind === "head" ? "头部重伤，大量出血" : "严重缺氧，意识正在消失", 2500);
  }

  function updateBreathingUI() {
    const panel = document.querySelector("#breathingPanel");
    panel.hidden = bodyHealth.chest >= 10;
    const inhaleKey = inputMode === "mobile" ? "吸气按钮" : keyLabel("inhale");
    const exhaleKey = inputMode === "mobile" ? "呼气按钮" : keyLabel("exhale");
    const phaseNames = { inhaleReady: `按住 ${inhaleKey} 吸气`, inhaling: `正在吸气，请保持按住 ${inhaleKey}`, exhaleReady: `按住 ${exhaleKey} 呼气`, exhaling: `正在呼气，请保持按住 ${exhaleKey}` };
    const duration = breathing.phase === "inhaling" ? BREATH_INHALE_SECONDS : BREATH_EXHALE_SECONDS;
    const phaseProgress = breathing.phase === "inhaling" || breathing.phase === "exhaling" ? Math.min(1, breathing.elapsed / duration) : 0;
    document.querySelector("#breathingPhase").textContent = phaseNames[breathing.phase];
    document.querySelector("#breathingFill").style.width = `${phaseProgress * 100}%`;
    const track = document.querySelector("#breathingTrack");
    track.setAttribute("aria-valuenow", String(Math.round(phaseProgress * 100)));
    document.querySelector("#breathingAir").textContent = `空气 ${Math.ceil(breathing.air * 100)}% · 按住 ${inhaleKey} 吸气 3 秒 / 按住 ${exhaleKey} 呼气 2.6 秒`;
  }

  function startBreathingPhase(key) {
    if (fatalCondition || bodyHealth.chest >= 10 || gameOver || gamePaused || cheatMenuOpen || !roundActive) return;
    if (key === "q" && breathing.phase === "inhaleReady") { breathing.phase = "inhaling"; breathing.elapsed = 0; playInjuryNoise(.7, .035, 1050, true); }
    else if (key === "r" && breathing.phase === "exhaleReady") { breathing.phase = "exhaling"; breathing.elapsed = 0; playInjuryNoise(.65, .03, 700); }
    updateBreathingUI();
  }

  function updateVitals(seconds) {
    const targetVision = bodyHealth.head < 20 ? .4 + .6 * (20 - Math.max(0, bodyHealth.head)) / 20 : 0;
    const visionStep = seconds * .65;
    headVisionSeverity += Math.max(-visionStep, Math.min(visionStep, targetVision - headVisionSeverity));
    if (bodyHealth.abdomen > 0 && bodyHealth.abdomen < 15) {
      abdomenCriticalTimer = 0;
      abdomenDamageTimer += seconds;
      while (abdomenDamageTimer >= 5 - 1e-9 && bodyHealth.abdomen > 0) {
        abdomenDamageTimer = Math.max(0, abdomenDamageTimer - 5);
        bodyHealth.abdomen = Math.max(0, bodyHealth.abdomen - 1);
      }
    } else if (bodyHealth.abdomen <= 0) {
      abdomenDamageTimer = 0;
      abdomenCriticalTimer += seconds;
      while (abdomenCriticalTimer >= 6 - 1e-9) {
        abdomenCriticalTimer = Math.max(0, abdomenCriticalTimer - 6);
        bodyHealth.head = Math.max(0, bodyHealth.head - 1);
        bodyHealth.chest = Math.max(0, bodyHealth.chest - 1);
      }
    } else { abdomenDamageTimer = 0; abdomenCriticalTimer = 0; }
    if (bodyHealth.head <= 0) beginFatalCondition("head");
    if (!fatalCondition && bodyHealth.chest <= 0) beginFatalCondition("hypoxia");
    if (!fatalCondition && bodyHealth.chest < 10) {
      breathing.withoutBreath += seconds;
      breathing.air = Math.max(0, breathing.air - seconds * (sprinting ? 2 : 1) / BREATH_HOLD_LIMIT_SECONDS);
      if (breathing.phase === "inhaling" || breathing.phase === "exhaling") {
        const requiredKey = breathing.phase === "inhaling" ? "q" : "r";
        if (!keys.has(requiredKey)) {
          breathing.phase = breathing.phase === "inhaling" ? "inhaleReady" : "exhaleReady";
          breathing.elapsed = 0;
        } else breathing.elapsed += seconds;
        if (breathing.phase === "inhaling" && breathing.elapsed >= BREATH_INHALE_SECONDS - 1e-9) {
          breathing.air = 1;
          breathing.withoutBreath = 0;
          breathing.phase = "exhaleReady";
          breathing.elapsed = 0;
        } else if (breathing.phase === "exhaling" && breathing.elapsed >= BREATH_EXHALE_SECONDS - 1e-9) {
          breathing.phase = "inhaleReady";
          breathing.elapsed = 0;
        }
      }
      if (breathing.air <= .35 || breathing.withoutBreath >= 20) bodyHealth.chest = Math.max(0, bodyHealth.chest - seconds * .1);
      if (bodyHealth.chest <= 0 || breathing.withoutBreath >= BREATH_HOLD_LIMIT_SECONDS) beginFatalCondition("hypoxia");
    } else if (!fatalCondition && bodyHealth.chest >= 10) {
      breathing = { air: 1, phase: "inhaleReady", elapsed: 0, withoutBreath: 0 };
    }
    updateInjurySounds(seconds);
    if (statusOpen) { updateBreathingUI(); updateStatusHealth(); }
    if (!fatalCondition) {
      const lowAir = bodyHealth.chest < 10 && breathing.air > 0 && breathing.air <= .2;
      if (lowAir) {
        lowAirWarningTimer -= seconds;
        if (lowAirWarningTimer <= 0) {
          playLowAirTinnitus();
          lowAirWarningTimer = 3;
        }
        const intensity = 1 - breathing.air / .2;
        const pulse = .65 + .35 * Math.sin(animationTime * 3.5);
        canvas.style.filter = `blur(${((.8 + intensity * 2.2) * pulse).toFixed(2)}px)`;
      } else {
        stopLowAirTinnitus();
        lowAirWarningTimer = 0;
        canvas.style.filter = "";
      }
      return;
    }
    fatalCondition.elapsed = Math.min(fatalCondition.duration, fatalCondition.elapsed + seconds);
    const progress = fatalCondition.elapsed / fatalCondition.duration;
    canvas.style.filter = `blur(${(progress * 5).toFixed(2)}px)`;
    document.querySelector("#fatalOverlay").style.opacity = String(.18 + progress * .72);
    if (fatalCondition.kind === "head") {
      fatalCondition.bloodTimer -= seconds;
      while (fatalCondition.bloodTimer <= 0) {
        fatalCondition.bloodTimer += .24 - progress * .14;
        world.bloodStains.push({ x: player.x + (Math.random() - .5) * .34, y: player.y + (Math.random() - .5) * .34, radius: .07 + progress * .18 });
      }
    }
    if (fatalCondition.elapsed >= fatalCondition.duration) finishGame(false, fatalCondition.kind === "head" ? "headBleed" : "hypoxia");
  }

  function update(seconds) {
    if (!world || gameOver || gamePaused || cheatMenuOpen || !roundActive) return;
    updateSituationCooldowns(seconds);
    updatePlayerDialogue(seconds);
    updateVitals(seconds);
    if (gameOver) return;
    updateInjuryDialogue();
    updateMentalDialogue();
    updateShredder(seconds);
    if (teleporterAimActive) return;
    updateEntranceDoor(seconds);
    advanceSlidingDoorAnimation(seconds);
    const dx = touchInput.x + Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
    const dy = touchInput.y + Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
    const moving = dx !== 0 || dy !== 0;
    const wantsSprint = touchInput.sprint || keys.has("shift");
    if (infiniteStamina) {
      sprintLocked = false;
      stamina = 1;
    } else if (!wantsSprint) sprintLocked = false;

    const leftLeg = bodyHealth.leftLeg, rightLeg = bodyHealth.rightLeg;
    const cannotRun = bandageUse || fatalCondition || (leftLeg < 15 && rightLeg < 15);
    sprinting = moving && !ventGrab && wantsSprint && !cannotRun && !sprintLocked && (infiniteStamina || stamina > 0);
    if (infiniteStamina) {
      stamina = 1;
    } else if (sprinting) {
      stamina = Math.max(0, stamina - seconds / STAMINA_DRAIN_SECONDS);
      if (stamina === 0) {
        sprintLocked = true;
        showToast(`体力耗尽，松开${inputMode === "mobile" ? "奔跑键" : ` ${keyLabel("sprint")}`} 后恢复`, 1800);
      }
    } else if (!wantsSprint) {
      stamina = Math.min(1, stamina + seconds / STAMINA_RESTORE_SECONDS);
    }

    const legFactor = legMovementFactor() * (sprinting && (leftLeg < 10 || rightLeg < 10) ? .5 : 1);
    const bleedFactor = fatalCondition?.kind === "head" ? Math.max(.1, 1 - .9 * fatalCondition.elapsed / HEAD_BLEED_SECONDS) : 1;
    const speed = NORMAL_SPEED * playerSpeedMultiplier * (sprinting ? SPRINT_MULTIPLIER : 1) * legFactor * bleedFactor;
    const previousX = player.x;
    const previousY = player.y;
    if (moving && !ventGrab) movePlayer(dx, dy, seconds, speed);
    checkNextDoor();
    updateVentEncounter(seconds);
    if (gameOver) return;
    const actuallyMoving = Math.hypot(player.x - previousX, player.y - previousY) > 0.002;
    const noiseLevel = actuallyMoving ? (sprinting ? 2 : 1) : 0;
    updateFootstepAudio("player", actuallyMoving, seconds, sprinting);
    updateSoundMeter(noiseLevel);
    updateTraps(0);
    if (monsterTouchesPlayer()) finishGame(false);
    if (gameOver) return;
    updateGiantWorm(seconds);
    if (gameOver) return;
    updateMeatItems(seconds);
    const monsterPreviousX = monster.x;
    const monsterPreviousY = monster.y;
    if (!monsterDisabled) updateMonster(seconds, noiseLevel);
    if (gameOver) return;
    updateMentalHealth(seconds);
    updateBandage(seconds);
    updateTraps(seconds);
    const monsterActuallyMoving = Math.hypot(monster.x - monsterPreviousX, monster.y - monsterPreviousY) > 0.002;
    const monsterIsRunning = ["chase", "fakeout", "fleeWorm", "investigateCollectible", "investigateMeat", "investigateMeatReturn"].includes(monster.mode);
    updateFootstepAudio("monster", !monsterDisabled && monsterActuallyMoving, seconds, monsterIsRunning);
    collectNearbyItems();
    checkExit();
    updateHud();
  }

  function startBandage(hand, part) {
    const carried = handItem(hand);
    if (part === "head" && (bodyHealth.head <= 0 || fatalCondition?.kind === "head")) { showToast("头部伤势无法包扎", 1500); return; }
    if (!carried || carried.type !== "bandage" || !handAvailable(hand) || !Object.hasOwn(bodyHealth, part) || bodyHealth[part] >= 100 || bandageUse) return;
    removeHandItem(hand);
    bandageUse = { part, elapsed: 0 };
    bandageSoundTimer = 0;
    playInjuryNoise(.3, .045, 2200);
    document.querySelector("#actionProgress").hidden = false;
    toggleStatus(false);
    showToast("正在包扎，5 秒内无法奔跑", 2200);
    updateHud();
  }

  function updateBandage(seconds) {
    if (!bandageUse) return;
    bandageSoundTimer -= seconds;
    if (bandageSoundTimer <= 0) {
      playInjuryNoise(.24, .025, 1500, true);
      bandageSoundTimer = .85;
    }
    bandageUse.elapsed += seconds;
    if (!ventGrab) document.querySelector("#actionProgress").textContent = `包扎中 ${Math.max(0, 5 - bandageUse.elapsed).toFixed(1)} 秒`;
    if (bandageUse.elapsed < 5) return;
    bodyHealth[bandageUse.part] = Math.min(100, bodyHealth[bandageUse.part] + 20);
    playInjuryNoise(.12, .03, 2400);
    bandageUse = null;
    document.querySelector("#actionProgress").hidden = !ventGrab;
    showToast("包扎完成，部位恢复 20%", 1800);
  }

  function playerInVentLane(vent) {
    const dx = player.x - vent.x;
    const dy = player.y - vent.y;
    const distance = -(dx * vent.dx + dy * vent.dy);
    const lateral = Math.abs(dx * vent.dy - dy * vent.dx);
    if (distance < 0 || distance > VENT_GRAB_RANGE || lateral > 0.5) return false;
    const samples = Math.max(1, Math.ceil(distance * 8));
    for (let i = 1; i < samples; i += 1) {
      const t = i / samples;
      if (!isOpen(vent.x + dx * t, vent.y + dy * t)) return false;
    }
    return true;
  }

  function updateVentEncounter(seconds) {
    for (const vent of world.vents) {
      vent.cooldown = Math.max(0, vent.cooldown - seconds);
      vent.retreatTimer = Math.max(0, (vent.retreatTimer || 0) - seconds);
      const nearby = playerInVentLane(vent);
      if (world.level >= 2 && nearby && !vent.near && !vent.cooldown && !ventGrab && !fatalCondition && !playerInvulnerable && Math.random() < 0.5) {
        if (dialogueInputOpen) setDialogueInput(false);
        if (statusOpen) toggleStatus(false);
        const forward = (vent.x - player.x) * player.faceX + (vent.y - player.y) * player.faceY;
        const side = player.faceX * (vent.y - player.y) - player.faceY * (vent.x - player.x);
        const parts = forward > .45 ? ["head", "chest", "abdomen"] : forward < -.45 ? ["leftLeg", "rightLeg", "abdomen"] : side > 0 ? ["rightArm", "rightLeg"] : ["leftArm", "leftLeg"];
        const part = parts[randInt(0, parts.length - 1)];
        ventGrab = { vent, part, elapsed: 0, progress: 0.5, shakePhase: 0 };
        saySituation("ventGrab", ["这里面有东西！", "别抓我，别抓我！", "你简直是屎色的！！！"], 15);
        document.querySelector("#ventStruggle").hidden = false;
        vent.cooldown = 12;
        const context = getAudioContext();
        if (context) {
          playTone(context, 115, context.currentTime, .24, .2, "sine", 42);
          playTone(context, 70, context.currentTime, .16, .12, "triangle", 38);
        }
        showToast(inputMode === "mobile" ? "咚！连续点击「挣脱」" : `咚！快速按 ${keyLabel("struggle")} 挣脱`, 2500);
      }
      vent.near = nearby;
    }
    if (!ventGrab) return;
    ventGrab.elapsed += seconds;
    ventGrab.shakePhase += seconds * getVentShakeFrequency(ventGrab.progress) * Math.PI * 2;
    ventGrab.progress = Math.max(0, ventGrab.progress - seconds * VENT_STRUGGLE_DRAIN_PER_SECOND);
    updateVentStruggleUI();
    if (ventGrab.progress <= 0) {
      finishGame(false, "vent");
      return;
    }
    if (ventGrab.progress >= 1) resolveVentEscape();
  }

  function getVentShakeFrequency(progress) {
    return 4 + Math.max(0, Math.min(1, progress)) * 16;
  }

  function resolveVentEscape() {
    if (!ventGrab || ventGrab.progress < 1) return;
      const damage = Math.max(1, Math.min(100, Math.ceil(ventGrab.elapsed * 10)));
      const part = ventGrab.part;
      bodyHealth[part] = Math.max(0, bodyHealth[part] - damage);
      playInjuryImpact(part, damage);
      const injuredHand = part === "leftArm" ? 0 : part === "rightArm" ? 1 : -1;
      if (injuredHand >= 0 && !handAvailable(injuredHand)) {
        const dropped = removeHandItem(injuredHand);
        if (dropped?.type === "keycard") world.keycardIssued = false;
        else if (dropped) {
          const item = findInventoryEntity(dropped);
          if (item) {
            item.x = Math.floor(player.x); item.y = Math.floor(player.y);
            item.dropTileKey = `${item.x},${item.y}`;
            if (dropped.type === "meat" || dropped.type === "trap") item.state = "ground";
            else item.found = false;
          }
        }
      }
      ventGrab.vent.retreatTimer = VENT_RETREAT_SECONDS;
      ventGrab.vent.retreatTargetX = player.x;
      ventGrab.vent.retreatTargetY = player.y;
      ventGrab.vent.retreatShakePhase = ventGrab.shakePhase;
      ventGrab = null;
      saySituation("ventEscape", ["差一点就进去了……", "我最好检查一下身体还好吗...", "屎人...臭死我了。"], 15);
      document.querySelector("#ventStruggle").hidden = true;
      document.querySelector("#actionProgress").hidden = !bandageUse;
      canvas.focus();
      showToast(`挣脱成功，${{head:"头部",chest:"胸部",abdomen:"腹部",leftArm:"左臂",rightArm:"右臂",leftLeg:"左腿",rightLeg:"右腿"}[part]}受伤 ${damage}%`, 2400);
  }

  function updateVentStruggleUI() {
    if (!ventGrab) return;
    const bar = document.querySelector("#ventStruggleTrack");
    const percent = Math.max(0, Math.min(100, ventGrab.progress * 100));
    bar.setAttribute("aria-valuenow", String(Math.floor(percent)));
    document.querySelector("#ventStruggleMarker").style.left = `${percent}%`;
  }

  function handItem(index) { return inventory.find((item) => item.hand === index); }
  function handAvailable(index) { return bodyHealth[index === 0 ? "leftArm" : "rightArm"] >= 10; }
  function freeHand() { return [0, 1].find((index) => handAvailable(index) && !handItem(index)); }
  function removeHandItem(index) { const item = handItem(index); if (item) inventory.splice(inventory.indexOf(item), 1); return item; }

  function collectNearbyItems() {
    const pickupables = [
      ...world.items.filter((item) => !item.found).map((item) => ({ item, type: "collectible" })),
      ...world.teleporters.filter((item) => !item.found).map((item) => ({ item, type: "teleporter" })),
      ...world.meat.filter((item) => item.state === "ground").map((item) => ({ item, type: "meat" })),
      ...world.traps.filter((item) => item.state === "ground").map((item) => ({ item, type: "trap" })),
      ...world.bandages.filter((item) => !item.found).map((item) => ({ item, type: "bandage" })),
      ...world.drills.filter((item) => !item.found).map((item) => ({ item, type: "drill" })),
    ];
    for (const { item, type } of pickupables) {
      const distance = Math.hypot(player.x - (item.x + 0.5), player.y - (item.y + 0.5));
      if (item.dropTileKey && distance <= 0.82) continue;
      if (item.dropTileKey) item.dropTileKey = null;
      if (animationTime < (item.pickupAfter || 0)) continue;
      if (distance > 0.55) continue;
      if (freeHand() === undefined) {
        const noticeKey = `${type}:${item.id}`;
        if (blockedNoticeItem !== noticeKey) showToast(inputMode === "mobile" ? "物品栏已满，点击「放下」可丢下一件" : `物品栏已满，按 ${keyLabel("drop")} 可原地丢下一件`, 1700);
        blockedNoticeItem = noticeKey;
        continue;
      }
      if (type === "collectible" && canPlayerSeeCrystal(item)) noticeCrystal(item);
      if (type === "meat" || type === "trap") item.state = "held";
      else item.found = true;
      blockedNoticeItem = null;
      inventory.push({ type, id: item.id, hand: freeHand() });
      if (type === "collectible") speakCrystalPickup(item);
      playChime([880, 1174.66], 0.085);
      if (type === "collectible") {
        monster.collectibleNoiseTarget = { x: item.x, y: item.y };
        monster.noiseEventType = "收集品";
        monster.collectibleInspectTimer = 0;
        monster.path = [];
        monster.targetKey = "";
        monster.repathIn = 0;
        if (monsterEverSeen && !monsterDisabled && !monster.wormStunActive && !monster.wormDismemberment && monster.trappedTimer <= 0) {
          saySituation("lured", ["完了，它听见了。", "我就知道会这样！"], 22);
        }
        showToast("拾取了蓝色遗物，声响引来了怪物", 1700);
      } else {
        if (type === "drill") showToast(`拾取了冲击钻 · 耐久 ${item.durability}/${DRILL_USES} · 点击相邻墙格`, 2300);
        else showToast(`拾取了${ITEM_NAMES[type]}`, 1200);
      }
    }
  }

  function inventoryEntities(type, map) {
    return { teleporter: map.teleporters, meat: map.meat, trap: map.traps, bandage: map.bandages, drill: map.drills }[type];
  }

  function findInventoryEntity(carried, map = world) {
    if (!carried) return null;
    const list = carried.type === "collectible" ? map.items : inventoryEntities(carried.type, map);
    return list?.find(item => item.id === carried.id);
  }

  function inventoryLabel(carried, entity = carried.type === "drill" && findInventoryEntity(carried)) {
    if (carried.type === "drill") return `冲击钻 · 耐久 ${entity.durability}/${DRILL_USES}`;
    return ITEM_NAMES[carried.type];
  }

  function selectInventorySlot(index) {
    selectedInventorySlot = (index + 2) % 2;
    if (teleporterAimActive) cancelTeleporterAim(false);
    updateHud();
    const carried = handItem(selectedInventorySlot);
    if (!carried) {
      showToast(`第 ${selectedInventorySlot + 1} 格是空的`, 900);
      return;
    }
    showToast(`已选中：${inventoryLabel(carried)}`, 900);
  }

  function cancelTeleporterAim(showMessage = true) {
    if (!teleporterAimActive) return;
    teleporterAimActive = false;
    teleporterTerrain = null;
    teleporterAimPointer = null;
    teleporterAimZoom = 1;
    teleporterAimPanX = 0;
    teleporterAimPanY = 0;
    teleporterAimDrag = null;
    canvas.classList.remove("teleporter-aiming");
    document.querySelector("#mobileMapControls").hidden = true;
    document.querySelector("#mobileControls").classList.remove("is-aiming");
    if (showMessage) showToast("已取消传送瞄准", 1000);
  }

  function beginTeleporterAim() {
    if (!world || !roundActive || gameOver || gamePaused) return;
    const carried = handItem(selectedInventorySlot);
    if (carried?.type !== "teleporter") {
      showToast("先选中一个金属传送器", 1100);
      return;
    }
    teleporterAimActive = true;
    resetTouchInput();
    if (inputMode === "mobile") {
      document.querySelector("#mobileMapControls").hidden = false;
      document.querySelector("#mobileControls").classList.add("is-aiming");
    }
    stopEntranceDoorSound();
    teleporterAimZoom = 1;
    teleporterAimPanX = 0;
    teleporterAimPanY = 0;
    teleporterAimDrag = null;
    keys.clear();
    sprinting = false;
    playerFootstepTimer = 0;
    monsterFootstepTimer = 0;
    updateSoundMeter(0);
    canvas.classList.add("teleporter-aiming");
    showToast(inputMode === "mobile" ? "拖动地图，点 ＋／－ 缩放；点击地面传送" : "滚轮缩放，右键拖动画面；左键选落点传送，Esc 取消", 2400);
  }

  function getTeleporterTarget(pointer = teleporterAimPointer) {
    if (!teleporterAimActive || !pointer || view.tile <= 0) return null;
    const x = Math.floor((pointer.x - view.left) / view.tile);
    const y = Math.floor((pointer.y - view.top) / view.tile);
    const insideMap = x >= 0 && x < getWorldCols() && y >= 0 && y < getWorldRows();
    const worldX = (pointer.x - view.left) / view.tile;
    const worldY = (pointer.y - view.top) / view.tile;
    const inDoor = [world.nextDoor, world.startDoor].some((door) => (
      worldX >= door.x && worldX <= door.x + door.width && worldY >= door.y && worldY <= door.y + door.height
    ));
    const entrance = world.startDoor;
    const crossesEntrance = Boolean(entrance.firstEntrance && (player.y < entrance.y) !== (worldY < entrance.y));
    const valid = insideMap && !inDoor && !crossesEntrance && getLevelCell(world, x, y) === 0
      && world.grid[y][x] === 0 && canOccupy(worldX, worldY);
    return {
      x,
      y,
      worldX,
      worldY,
      crossesEntrance,
      valid,
    };
  }

  function useTeleporterAtPointer() {
    const carried = handItem(selectedInventorySlot);
    if (carried?.type !== "teleporter") {
      cancelTeleporterAim(false);
      showToast("传送器已不在当前栏位", 1100);
      return;
    }
    const target = getTeleporterTarget();
    if (!target?.valid) {
      showToast(target?.crossesEntrance ? "传送器无法穿过入口大门" : "落点必须是可通行的地面", 1100);
      return;
    }
    const item = findInventoryEntity(carried);
    if (!item) {
      cancelTeleporterAim(false);
      return;
    }
    removeHandItem(selectedInventorySlot);
    item.found = true;
    player.x = target.worldX;
    player.y = target.worldY;

    cancelTeleporterAim(false);
    playChime([659.25, 987.77, 1318.51], 0.07);
    showToast("传送完成 · 消耗 1 个传送器", 1500);
    updateHud();
    if (monsterTouchesPlayer()) finishGame(false);
  }

  function dropInventoryItem() {
    if (ventGrab) return;
    const carried = handItem(selectedInventorySlot);
    if (!carried) {
      showToast(`第 ${selectedInventorySlot + 1} 格没有物品`, 1000);
      return;
    }
    if (carried.type === "keycard") {
      showToast("靠近滑动门，使用门卡点击旁边的刷卡机", 1500);
      return;
    }
    const item = findInventoryEntity(carried);
    if (!item) return;
    if (teleporterAimActive) cancelTeleporterAim(false);
    removeHandItem(selectedInventorySlot);

    item.x = Math.floor(player.x);
    item.y = Math.floor(player.y);
    item.dropTileKey = `${item.x},${item.y}`;
    if (carried.type === "meat") {
      item.state = "bait";
      playMeatLandingSound(0.45);
    } else if (carried.type === "trap") {
      item.state = "ground";
      item.timer = 0;
    } else {
      item.found = false;
    }
    blockedNoticeItem = null;
    showToast(`已将${ITEM_NAMES[carried.type]}放在原地`, 1100);
    updateHud();
  }

  function isDrillableWall(x, y) {
    if (getLevelCell(world, x, y) !== 1 || world.grid[y]?.[x] !== 1) return false;
    const covers = zone => zone && x >= zone.x && x < zone.x + zone.width && y >= zone.y && y < zone.y + zone.height;
    if ([world.startDoor, world.nextDoor, world.nextDoor.readerMount, ...world.pillars].some(covers)) return false;
    if (world.startDoor.firstEntrance && y < world.startDoor.y + world.startDoor.height) return false;
    return getLevelCell(world, x - 1, y) >= 0 && getLevelCell(world, x + 1, y) >= 0
      && getLevelCell(world, x, y - 1) >= 0 && getLevelCell(world, x, y + 1) >= 0;
  }

  function useDrill(carried, pointer) {
    const drill = findInventoryEntity(carried);
    if (!drill || drill.durability <= 0) return;
    const x = Math.floor((pointer.x - view.left) / view.tile);
    const y = Math.floor((pointer.y - view.top) / view.tile);
    if (Math.abs(x - Math.floor(player.x)) + Math.abs(y - Math.floor(player.y)) !== 1) {
      showToast("靠近墙壁，点击上下左右相邻的墙格", 1400);
      return;
    }
    if (!isDrillableWall(x, y)) {
      showToast("这里无法钻开", 1000);
      return;
    }
    // Joined levels use a shared collision grid and a separate local layout.
    world.layoutGrid[y - world.originY][x - world.originX] = 0;
    world.grid[y][x] = 0;
    world.vents = world.vents.filter(vent =>
      Math.floor(vent.x + vent.dx * .5) !== x || Math.floor(vent.y + vent.dy * .5) !== y);
    drill.durability -= 1;
    if (!drill.durability) removeHandItem(carried.hand);
    updateHud();
    showToast(drill.durability ? `墙壁已钻开 · ${inventoryLabel(carried)}` : "墙壁已钻开 · 冲击钻已耗尽", 1200);
    const audio = getAudioContext();
    if (audio) {
      playTone(audio, 320, audio.currentTime, .29, .055, "sawtooth", 95);
      for (let i = 0; i < 6; i++) playTone(audio, 145, audio.currentTime + i * .045, .04, .08, "square", 54);
    }
  }

  function throwMeat() {
    if (!world || gamePaused || gameOver || !roundActive) return;
    const carried = handItem(selectedInventorySlot);
    if (carried?.type !== "meat") {
      showToast(`当前选中栏位不是肉块，按 ${keyLabel("slot1")} / ${keyLabel("slot2")} 或滚轮切换`, 1300);
      return;
    }
    const item = findInventoryEntity(carried);
    if (!item) return;
    removeHandItem(selectedInventorySlot);

    const directionLength = Math.hypot(player.faceX, player.faceY) || 1;
    const directionX = player.faceX / directionLength;
    const directionY = player.faceY / directionLength;
    let landing = { x: Math.floor(player.x), y: Math.floor(player.y) };
    for (let distance = 0.12; distance <= 5; distance += 0.12) {
      const x = player.x + directionX * distance;
      const y = player.y + directionY * distance;
      if (!isOpen(x, y)) break;
      landing = { x: Math.floor(x), y: Math.floor(y) };
    }
    item.state = "thrown";
    item.x = player.x;
    item.y = player.y;
    item.fromX = player.x;
    item.fromY = player.y;
    item.targetX = landing.x + 0.5;
    item.targetY = landing.y + 0.5;
    item.progress = 0;
    item.flightDuration = 0.42;
    item.dropTileKey = null;
    playMeatThrowSound();
    showToast("肉块被扔出，怪物可能会被吸引", 1500);
    updateHud();
  }

  function placeTrap() {
    if (!world || gamePaused || gameOver || !roundActive || teleporterAimActive) return;
    const carried = handItem(selectedInventorySlot);
    if (carried?.type !== "trap") return;
    const item = findInventoryEntity(carried);
    if (!item) return;
    removeHandItem(selectedInventorySlot);

    item.x = Math.floor(player.x);
    item.y = Math.floor(player.y);
    item.state = "armed";
    item.timer = 0;
    item.dropTileKey = null;
    playTrapSound(false);
    showToast("捕兽夹已在脚下布置", 1200);
    updateHud();
  }

  function playTrapSound(triggered) {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    if (triggered) {
      playTone(context, 240, now, 0.13, 0.12, "square", 76);
      playTone(context, 690, now + 0.02, 0.08, 0.055, "triangle", 290);
    } else {
      playTone(context, 330, now, 0.1, 0.055, "triangle", 165);
    }
  }

  function playMeatThrowSound() {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    playTone(context, 180, now, 0.16, 0.11, "triangle", 82);
    playTone(context, 460, now + 0.025, 0.11, 0.045, "sine", 260);
  }

  function playMeatLandingSound(volume = 1) {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    playTone(context, 125, now, 0.22, 0.13 * volume, "triangle", 62);
    playTone(context, 390, now + 0.035, 0.13, 0.035 * volume, "sine", 220);
  }

  function updateMeatItems(seconds) {
    for (const item of world.meat) {
      if (item.state !== "thrown") continue;
      item.progress = Math.min(1, item.progress + seconds / item.flightDuration);
      const progress = item.progress;
      item.x = item.fromX + (item.targetX - item.fromX) * progress;
      item.y = item.fromY + (item.targetY - item.fromY) * progress - Math.sin(progress * Math.PI) * 0.6;
      if (progress >= 1) {
        item.state = "bait";
        item.x = item.targetX - 0.5;
        item.y = item.targetY - 0.5;
        playMeatLandingSound();
        showToast("肉块落地，散发出气味", 1200);
      }
    }
  }

  function updateTraps(seconds) {
    for (const trap of world.traps) {
      if (trap.state === "triggered") {
        trap.timer = Math.max(0, trap.timer - seconds);
        if (trap.timer === 0) trap.state = "spent";
        continue;
      }
      if (trap.state !== "armed") continue;
      const trapX = trap.x + 0.5;
      const trapY = trap.y + 0.5;
      const wormSteppedIn = !wormDisabled && giantWorm.active && giantWorm.segments.some((segment) => (
        Math.hypot(segment.x - trapX, segment.y - trapY) <= GIANT_WORM_WIDTH / 2 + 0.5
      ));
      if (wormSteppedIn) {
        trap.state = "triggered";
        trap.timer = TRAP_HOLD_SECONDS;
        giantWorm.trappedTimer = TRAP_HOLD_SECONDS;
        giantWorm.trapSource = "item";
        giantWorm.returnToRoomAfterTrap = true;
        giantWorm.path = [];
        giantWorm.repathTimer = 0;
        giantWorm.moving = false;
        playTrapSound(true);
        showToast("巨型蠕虫踩中捕兽夹，正在挣脱！", 1800);
        continue;
      }
      const faceLength = Math.hypot(monster.faceX, monster.faceY) || 1;
      const forwardX = monster.faceX / faceLength;
      const forwardY = monster.faceY / faceLength;
      const sideX = -forwardY;
      const sideY = forwardX;
      const hitboxCenterX = monster.x + forwardX * MONSTER_HITBOX_FORWARD_OFFSET;
      const hitboxCenterY = monster.y + forwardY * MONSTER_HITBOX_FORWARD_OFFSET;
      const relativeX = trapX - hitboxCenterX;
      const relativeY = trapY - hitboxCenterY;
      const localForward = relativeX * forwardX + relativeY * forwardY;
      const localSide = relativeX * sideX + relativeY * sideY;
      const monsterSteppedIn = Math.abs(localForward) <= MONSTER_HITBOX_LENGTH / 2 + 0.5
        && Math.abs(localSide) <= MONSTER_HITBOX_WIDTH / 2 + 0.5;
      if (!monsterDisabled && !monster.wormStunActive && !monster.wormDismemberment && monsterSteppedIn) {
        trap.state = "triggered";
        trap.timer = TRAP_HOLD_SECONDS;
        monster.trappedTimer = TRAP_HOLD_SECONDS;
        monster.trappedMode = monster.mode;
        monster.mode = "trapped";
        monster.path = [];
        monster.repathIn = 0;
        playTrapSound(true);
        showToast("怪物踩中捕兽夹，被困住了！", 1600);
      }
    }
  }

  function alertMonsterToMachine(x, y, type) {
    if (!monster || monsterDisabled || monster.wormStunActive || monster.wormDismemberment || monster.trappedTimer > 0) return;
    const centerX = Math.floor(x), centerY = Math.floor(y);
    let target = null, nearest = Infinity;
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const cx = centerX + dx, cy = centerY + dy;
        const distance = Math.hypot(cx + .5 - x, cy + .5 - y);
        if (distance < nearest && getLevelCell(world, cx, cy) === 0 && world.grid[cy]?.[cx] === 0) {
          target = { x: cx, y: cy };
          nearest = distance;
        }
      }
    }
    if (!target) return;
    monster.collectibleNoiseTarget = target;
    monster.noiseEventType = type;
    monster.collectibleInspectTimer = 0;
    monster.path = [];
    monster.targetKey = "";
    monster.repathIn = 0;
    if (monsterEverSeen) saySituation("lured", ["完了，它听见了。", "我就知道会这样！"], 22);
  }

  function checkExit() {
    const atExit = player.x >= world.exit.x - 0.12
      && player.x <= world.exit.x + world.exit.width + 0.12
      && player.y >= world.exit.y - 0.12
      && player.y <= world.exit.y + world.exit.height + 0.12;
    if (!atExit) {
      exitReady = true;
      return;
    }
    if (!exitReady) return;
    exitReady = false;
    const carriedCollectibles = inventory.filter((item) => item.type === "collectible" && handAvailable(item.hand));
    if (carriedCollectibles.length) {
      const crusherLines = ["好响！", "......"];
      if (monsterEverSeen) crusherLines.push("这么大声，它不会听见吧？");
      saySituation("crusher", crusherLines, 10);
      world.shredderTimer = 2.2;
      startShredderSound();
      alertMonsterToMachine(world.exit.x + world.exit.width / 2, world.exit.y + world.exit.height / 2, "粉碎机");
      delivered += carriedCollectibles.length;
      const selectedItem = handItem(selectedInventorySlot);
      inventory = inventory.filter((item) => !carriedCollectibles.includes(item));
      const retainedSelection = selectedItem && inventory.includes(selectedItem) ? selectedItem.hand : -1;
      selectedInventorySlot = retainedSelection >= 0
        ? retainedSelection
        : Math.min(selectedInventorySlot, Math.max(0, inventory.length - 1));
      playChime([987.77, 1318.51, 1567.98], 0.1);
      if (delivered >= collectibles) {
        if (!world.keycardIssued) {
          const hand = freeHand();
          if (hand === undefined) { showToast("没有可用的手拿门卡，请先治疗或腾出手", 2600); return; }
          world.keycardIssued = true;
          inventory.push({ type: "keycard", hand });
          selectedInventorySlot = hand;
          saySituation("keycard", ["能开门吗？", "门呢？门在哪儿？", "是用来卡住门的吗？"], 10);
          showToast("全部水晶已送达，获得门卡！到滑动门旁的刷卡机使用", 3000);
        }
      } else {
        const left = collectibles - delivered;
        showToast(`粉碎机已接收水晶 · 还需找到 ${left} 件`, 2300);
      }
    } else if (delivered >= collectibles && !world.keycardIssued && freeHand() !== undefined) {
      const hand = freeHand();
      inventory.push({ type: "keycard", hand });
      world.keycardIssued = true;
      selectedInventorySlot = hand;
      saySituation("keycard", ["能开门吗？", "门呢？门在哪儿？", "是用来卡住门的吗？"], 10);
      showToast("获得门卡", 1500);
    } else if (delivered < collectibles) {
      showToast("带上蓝色水晶再来粉碎机", 1500);
    }
  }

  function openNextDoor(pointer) {
    if (levelConnection) return;
    const door = world.nextDoor;
    const x = (pointer.x - view.left) / view.tile;
    const y = (pointer.y - view.top) / view.tile;
    const reader = door.reader;
    const clickPadding = 0.12;
    if (x < reader.x - clickPadding || x > reader.x + reader.width + clickPadding
      || y < reader.y - clickPadding || y > reader.y + reader.height + clickPadding) {
      showToast("请用门卡点击滑动门旁的刷卡机", 1500);
      return;
    }
    if (!handAvailable(selectedInventorySlot)) { showToast("这只手臂受伤，无法使用门卡", 1200); return; }
    const nearestX = Math.max(reader.x, Math.min(player.x, reader.x + reader.width));
    const nearestY = Math.max(reader.y, Math.min(player.y, reader.y + reader.height));
    if (Math.hypot(player.x - nearestX, player.y - nearestY) > 3.6) {
      showToast("离刷卡机太远了", 1200);
      return;
    }
    if (door.state !== "closed") return;
    connectNextLevel(door);
    door.state = "opening";
    door.animationProgress = 0;
    alertMonsterToMachine(door.reader.x + door.reader.width / 2, door.reader.y + door.reader.height / 2, "滑动门");
    removeHandItem(selectedInventorySlot);

    const context = getAudioContext();
    if (context) playTone(context, 880, context.currentTime, 0.13, 0.09, "sine", 740);
    updateHud();
    showToast("刷卡成功，滑动门正在打开", 1700);
  }

  function checkNextDoor() {
    const connection = levelConnection;
    if (!connection || connection.entered) return;
    const { door, passage } = connection;
    if (door.state !== "open") return;
    const withinDoorWidth = player.x >= door.x + PLAYER_RADIUS && player.x < door.x + door.width - PLAYER_RADIUS;
    const withinDoorHeight = player.y >= door.y + PLAYER_RADIUS && player.y < door.y + door.height - PLAYER_RADIUS;
    const passedDoor = door.side === "north"
      ? withinDoorWidth && player.y < passage.y - PLAYER_RADIUS - 0.15
      : door.side === "south"
        ? withinDoorWidth && player.y > passage.y + passage.height + PLAYER_RADIUS + 0.15
        : withinDoorHeight && player.x < passage.x - PLAYER_RADIUS - 0.15;
    if (!passedDoor) return;
    enterConnectedLevel();
    door.state = "closing";
    door.animationProgress = 1;
    door.transitionPending = true;
    setSlidingDoorGrid(world.grid, door, false);
  }

  function shortestPath(start, goal) {
    const cols = getWorldCols(), rows = getWorldRows();
    if (start.x < 0 || start.x >= cols || start.y < 0 || start.y >= rows || goal.x < 0 || goal.x >= cols || goal.y < 0 || goal.y >= rows) return [];
    const startIndex = start.y * cols + start.x, goalIndex = goal.y * cols + goal.x;
    const previous = new Int32Array(cols * rows);
    previous.fill(-1);
    previous[startIndex] = startIndex;
    const queue = new Int32Array(cols * rows);
    queue[0] = startIndex;
    let length = 1;
    for (let index = 0; index < length && previous[goalIndex] === -1; index += 1) {
      const cell = queue[index], cx = cell % cols, cy = Math.floor(cell / cols);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cx + dx, y = cy + dy, next = y * cols + x;
        if (x < 0 || x >= cols || y < 0 || y >= rows || world.grid[y][x] !== 0 || previous[next] !== -1) continue;
        previous[next] = cell;
        queue[length++] = next;
      }
    }
    if (previous[goalIndex] === -1) return [];
    const path = [];
    for (let current = goalIndex;; current = previous[current]) {
      path.push({ x: current % cols, y: Math.floor(current / cols) });
      if (current === startIndex) break;
    }
    return path.reverse();
  }

  function reachableCells(start, maxDistance) {
    const distances = new Map([[`${start.x},${start.y}`, 0]]);
    const queue = [start];
    for (let index = 0; index < queue.length; index += 1) {
      const cell = queue[index];
      const distance = distances.get(`${cell.x},${cell.y}`);
      if (distance >= maxDistance) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cell.x + dx;
        const y = cell.y + dy;
        const key = `${x},${y}`;
        if (x < 0 || x >= getWorldCols() || y < 0 || y >= getWorldRows() || world.grid[y][x] !== 0 || distances.has(key)) continue;
        distances.set(key, distance + 1);
        queue.push({ x, y });
      }
    }
    return queue;
  }

  function findMonsterPath(start, goal) {
    const direct = shortestPath(start, goal);
    if (monster.proximityLocked) return direct;
    if (monster.detourTarget) {
      if (start.x === monster.detourTarget.x && start.y === monster.detourTarget.y) {
        monster.detourTarget = null;
        monster.detourCooldown = 2;
        return direct;
      }
      const toDetour = shortestPath(start, monster.detourTarget);
      const fromDetour = shortestPath(monster.detourTarget, goal);
      if (toDetour.length && fromDetour.length) return [...toDetour, ...fromDetour.slice(1)];
      monster.detourTarget = null;
    }

    const profile = monster.iqProfile;
    if (!profile.detourChance || monster.detourCooldown > 0 || direct.length < 6 || Math.random() >= profile.detourChance) return direct;
    const options = shuffle(reachableCells(start, 5)
      .filter((cell) => !(cell.x === start.x && cell.y === start.y) && !(cell.x === goal.x && cell.y === goal.y))
    ).slice(0, world.level === 3 ? 8 : 20)
      .map((cell) => {
        const first = shortestPath(start, cell);
        const second = shortestPath(cell, goal);
        return { cell, first, second, length: first.length + second.length - 2 };
      })
      .filter((route) => route.first.length && route.second.length && route.length >= direct.length + 2 && route.length <= direct.length + 6);
    const detour = shuffle(options)[0];
    if (!detour) return direct;
    monster.detourTarget = detour.cell;
    return [...detour.first, ...detour.second.slice(1)];
  }

  function choosePatrolTarget() {
    const current = { x: Math.floor(monster.x), y: Math.floor(monster.y) };
    const allPassages = reachableCells(current, world.level === 3 ? 40 : getWorldCols() * getWorldRows())
      .filter((cell) => cell.x > 0 && cell.x < getWorldCols() - 1 && cell.y > 0 && cell.y < getWorldRows() - 1);
    const choices = allPassages.filter((cell) => Math.abs(cell.x - current.x) + Math.abs(cell.y - current.y) >= 2);
    monster.guardTarget = null;
    monster.guardPatrolTargets = null;
    monster.guardPatrolIndex = 0;
    monster.guardPatrolTimer = 0;
    if (monster.iqProfile.guardsItems && monster.guardCooldown <= 0 && Math.random() < 0.42) {
      const guardableItems = shuffle([
        ...world.items.filter((item) => !item.found).map((item) => ({ item, type: "collectible" })),
        ...world.teleporters.filter((item) => !item.found).map((item) => ({ item, type: "teleporter" })),
        ...world.meat.filter((item) => item.state === "ground").map((item) => ({ item, type: "meat" })),
      ]);
      for (const { item, type } of guardableItems) {
        const nearby = allPassages.filter((cell) => (
          Math.abs(cell.x - item.x) + Math.abs(cell.y - item.y) <= 2
          && Math.abs(cell.x - current.x) + Math.abs(cell.y - current.y) >= 2
        ));
        let longestPatrol = 1;
        let patrolPairs = [];
        for (let first = 0; first < nearby.length; first += 1) {
          for (let second = first + 1; second < nearby.length; second += 1) {
            const pathLength = shortestPath(nearby[first], nearby[second]).length - 1;
            if (pathLength < 2 || pathLength > 4) continue;
            if (pathLength > longestPatrol) {
              longestPatrol = pathLength;
              patrolPairs = [];
            }
            if (pathLength === longestPatrol) patrolPairs.push([nearby[first], nearby[second]]);
          }
        }
        if (patrolPairs.length) {
          monster.guardTarget = { type, id: item.id };
          monster.guardPatrolTargets = shuffle(patrolPairs)[0];
          monster.guardPatrolIndex = randInt(0, 1);
          monster.guardPatrolTimer = randInt(5, 8);
          return monster.guardPatrolTargets[monster.guardPatrolIndex];
        }
      }
    }
    return shuffle(choices.length ? choices : allPassages)[0] || current;
  }

  function chooseMemoryTarget(origin, direction, canMisread = false) {
    const start = { x: Math.floor(origin.x), y: Math.floor(origin.y) };
    const candidates = reachableCells(start, 10).filter((cell) => cell.x > 0 && cell.x < getWorldCols() - 1 && cell.y > 0 && cell.y < getWorldRows() - 1);
    const projected = { x: origin.x + direction.x * 4, y: origin.y + direction.y * 4 };
    const forward = candidates.map((cell) => {
      const dx = cell.x + 0.5 - origin.x;
      const dy = cell.y + 0.5 - origin.y;
      const progress = dx * direction.x + dy * direction.y;
      const sideStep = Math.abs(dx * direction.y - dy * direction.x);
      const miss = Math.hypot(cell.x + 0.5 - projected.x, cell.y + 0.5 - projected.y);
      return { cell, progress, score: miss + sideStep * 0.6 };
    }).filter((entry) => entry.progress > 0.5).sort((a, b) => a.score - b.score);
    if (canMisread && forward.length > 1 && Math.random() < 0.28) {
      const alternatives = forward.slice(1).filter((entry) => entry.score <= forward[0].score + 4);
      if (alternatives.length) return shuffle(alternatives)[0].cell;
    }
    return forward[0]?.cell || start;
  }

  // Alpha masks sampled from the three sprite sheets (64 × 32 per animation frame).
  // These keep file:// games precise when browser security blocks canvas pixel reads.
  const MONSTER_SPRITE_MASKS = {
    walk: [
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkAAAAAAAAAFgAAAAAAAAAPAAAAAAAAAB8AAAYDAACA+wcAjwEAAID/B8D/DwAAgPkD4PEHAAAA/GPwwQgAAAD+//uAAAAAAP7//wABAOCH////A/AAGP/////f/wMA/P//////DwDw//////8PAAD///8B/gEAAP78fwAAAAAA/HE4AAAAAMD/A3jAAQAAwP8DeCAAAACA4QHw+AcAAIADAPD/AAAAgB8A8P8EAACAJwAA4AkAAIASAABAAgAAAAQAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAMAAIACAACBAQAAwB0AgP8BAADAAwDA/wcAAOD+AMDBCAAA4P8A4IAAAAAg/mDwAAEAAAD+//EAAAAAAP7//wDAAAAA////A/wD8MD//////w+E////////HwD+//////8DAPj///8DYAAAAPz5/wEAAAAw/wPwAwAAAPj/A8AHAAAADg8AAD8QAAAPPAAA/v8BgAcEAAD8fwAAEQAAAAA8AQAFAAAAAEAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAABgAAAAgAQA4P4BAADgAQDg/wAAAOAAAPAcAQAA8AAA8BAAAAD4/wDgIAAAAPj/8/EBAAAAAP///wPwAQAA////j/8HAID//////x8AwP//////H/j/////f/gBBP////8HAAAA8Pv//wcAAAD+ge/5BwAAAOfAD7gPAACAAeAHeD8AAMABcADwfD4A4AN4AODgfwCQAPAAwIEfAEAA4A/AHwAAAADADcAfAAAAAIACgAcAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAQAAAAAAAAAPAAAAAAAAgBsAAAAAAACA+wHAAQAAAMD/AcDDAAAA4P8A4CcAAAAA/ADw/gAAAAB+cHj8AQAAAP7//zACAMAD/v//IQAAMB////+D4AMI/P///5//DwD4//////8/AOD//////x8AAP7//wP4AwAA/P98BwAAAAD8A3gGAAAAAB8AcAwAAAAABwBw/AEAAAAeAPD8AgAAADwB8P8BAAAA3ADgfwAAAAAkAQA4AgAAAAAAANAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAA==",
    ],
    chase: [
      "AAAAAAAAAAAAAAgAAAAAAAAAYAAAAAAAAAAWAAACAAAAAA4AAAcAAAAAnweABwAAAIDnB8AHAAAAgP8H4McBAADA/wfwZwAAAAD4//D2AwAAAPz/+/wAAAAA/P//fAEAAAD+//8YAgAAAP///xAAAAD/////EAwAwP/////BPwBg+P////P/AADg//////8BEAD+/////wEAAP7///8/AAAA/I8/AAAAAAD8zw8cAAAAgP/HBwMAAACA/8HnPwAAAAAHwP9HAAAAAA7AvzcAAAAA/sEPDQAAAAD8wgMSAAAAADiCAQIAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAEAAAAAAAAAAIAAAAAAAAADYAgAAAAAAADgAAADAAAAA3AEAAGAAAACeDwAAMAAAAP8fAHz8BACA/w8A/n8AAID754D/fwMAAPj74wcYAAAA/P/3AzAAAAD8//8BYACAA////wF4AOD/////Af8BEP7////j/wcI+P//////BwTA//////8DAAD///8fcAAAAH/8fwAAAAAYP4gfDAAAAPwfgA8yAAAA/B/A/w8AAADOH8D/HwAAAIcP4P9HAACAAw5AAAsAAMAHAAAAMgAAgB8AAAAEAACAFgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAoAAAAAAAAAagAAAAAOAAAOAAAAAAMAAP4HAACAHQCA/8cA4P8jAMD/94P+/w/wh//7///DEwgO+P//PwAjABz8//8f8AUA+P///wf+BwDw//////8fAOD//////x8AgP/////4BwCA////D8AAAMj/8PgDAADg/w8A4A9wAOD/AwDA/w0A8P8AAAD//wBwIAAAAIQfADgAAAAAAO4AHAAAAAAAGAAeAAAAAAAgABwAAAAAAAAAPAAAAAAAAAAKAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAABUAAAAAAADAwgEAAAAAAMD9AQAAAAAAwPsBAAAAAADA/wEAAAAAAOD/AAAAAAAA4Pv4AQAAAHBg+P8DAQAAyAH4/+//AQAAA/7////vAwD+//////8HAPz///8H/x8A8P//////PwAA//////8fAMD/////2AMA+P/n/wcYAAD83wP8AzgAABgOA/AHMAwAOAAAgB/gOwBwBwAAf8BPAPAPAAD4nwcA4AEAAOAHCABQBAAAgDcAAJAAAACADQAAAAEAAAAxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    ],
    eat: [
      "AAAAAAAAAAAAAAIAAAAAAABACQAAAAAAAMACAAAAAAAA4AkAAAAAAADgwwCAgAAAAPD+AcDDDgAA8P8B4P8BAAD4/wD4/wcAAIB/AHxgCAAAwD8MPkAAAADA//8/gAEAAOD//38AYADg/////wP+A/j///////8PDP///////w8C8P//////BwDA//8/APwAAMCP/z8AADwAjh8MPoABfAD+HwB8QAAEAO4/AHjgAwAAnD8A8P8HAAA8PgDg/xEAAPwAAOCDBwAAOAMAAAAJAABQAAAAAAIAACABAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAIAAAAAAABACQAAAAAAAMACAAAAAAAA4AkAAAAAAADgwwAAAAAAAPD+AQAAAAAA8P8BAAAAAAD4/wAABwAAAIB/AIAPAAAAwD8M4B8EAADA/z/wPwIAAOD////5PwDg/////+APAPj/////wRMADP////+DAQAC8P///w/7AQDA////f/8DAMAP/////wcAjh8M/v//AQD+HwB8wP8AAO4/AHjA/DgAnD8A8GDgfQA8PgDg/4F9APwAAOD/BwAAOAMAQOABAABQAAAAgAYAACABAACACQAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAIAAAAAAABACQAAAAAAAMACAAAAAAAA4A0AAAAAAADgwwAAAAAAAPD+AQAAAAAA8P8BAAAAAAD4/wAAAAAAAIB/AAAAAAAAwD8EgAMAAADA/z/4BwAAAOD///8PAADg/////w8AAPj/////HgAADP////85BgAC8P////MBAADA////5xMAAMAP///fDwAAjh8M/v9/AAD+HwD8//8BAO4/AHj4/wMAnD8AcOD/AwA8PgDg//8PAPwAAOD/8B8AOAMAwP/HHwBQAAAAwAMAACABAACABAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
      "AAAAAAAAAAAAAAIAAAAAAABAAQAAAAAAAMACAAAAAAAA4A0AAAAAAADgwwAAAAAAAPD+AQAAAAAA8P8BgAMAAAD4/wDgBwEAAIB/APj/DwAAwD8M/P4RAADA/39/8A0AAOD//3/AAADg/////4EBAPj/////AzgADP///////wAC8P//////AQDA//////8DAMCP/z/A/wcAjh8MPgD4BwD+HwB8AAAcAO4/AHjAAD4AnD8A8PEPIgA8PgDg/wcAAPwAAOD/EwAAOAMAQIAPAABQAAAAAAEAACABAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    ],
  };

  function monsterSpriteMaskTouchesPlayer() {
    const { sprite, frameIndex, isChasing, bob } = getMonsterSpriteState();
    const masks = sprite === monsterEatSprite ? MONSTER_SPRITE_MASKS.eat
      : sprite === monsterChaseSprite ? MONSTER_SPRITE_MASKS.chase : MONSTER_SPRITE_MASKS.walk;
    if (typeof masks[frameIndex] === "string") masks[frameIndex] = Uint8Array.from(atob(masks[frameIndex]), c => c.charCodeAt(0));
    const mask = masks[frameIndex];
    const angle = Math.atan2(monster.faceY, monster.faceX);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const dx = player.x - monster.x, dy = player.y - monster.y;
    const forward = dx * cos + dy * sin - 0.9;
    const side = -dx * sin + dy * cos - bob;
    const scaleX = isChasing ? 1.06 : 1;
    const scaleY = isChasing ? 0.94 : 1;
    const stepX = 4.2 * scaleX / 64, stepY = 2.1 * scaleY / 32;
    const centerX = forward / stepX + 32, centerY = side / stepY + 16;
    const minX = Math.max(0, Math.floor(centerX - PLAYER_VISIBLE_RADIUS / stepX));
    const maxX = Math.min(63, Math.floor(centerX + PLAYER_VISIBLE_RADIUS / stepX));
    const minY = Math.max(0, Math.floor(centerY - PLAYER_VISIBLE_RADIUS / stepY));
    const maxY = Math.min(31, Math.floor(centerY + PLAYER_VISIBLE_RADIUS / stepY));
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const bit = y * 64 + x;
        if (!(mask[bit >> 3] & (1 << (bit & 7)))) continue;
        // Compare against the sampled pixel's rectangle, not just its center.
        const gapX = Math.max(0, Math.abs(forward - (x + .5 - 32) * stepX) - stepX / 2);
        const gapY = Math.max(0, Math.abs(side - (y + .5 - 16) * stepY) - stepY / 2);
        if (Math.hypot(gapX, gapY) <= PLAYER_VISIBLE_RADIUS) return true;
      }
    }
    return false;
  }

  function monsterTouchesPlayer() {
    if (!monster || monsterDisabled || playerInvulnerable || monster.wormStunActive || monster.wormDismemberment) return false;
    const tile = view.tile;
    if (!tile || Math.hypot(player.x - monster.x, player.y - monster.y) > 3.5) return false;
    if (!monsterCollisionPixelsAvailable) return monsterSpriteMaskTouchesPlayer();

    const maskSize = Math.max(1, Math.ceil(tile * 8));
    if (!monsterCollisionCanvas) monsterCollisionCanvas = document.createElement("canvas");
    if (monsterCollisionCanvas.width !== maskSize || monsterCollisionCanvas.height !== maskSize) {
      monsterCollisionCanvas.width = maskSize;
      monsterCollisionCanvas.height = maskSize;
    }
    const maskCtx = monsterCollisionCanvas.getContext("2d");
    maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    maskCtx.clearRect(0, 0, maskSize, maskSize);
    const maskCenter = maskSize / 2;
    maskCtx.setTransform(1, 0, 0, 1, maskCenter - monster.x * tile, maskCenter - monster.y * tile);

    const previousCtx = ctx;
    ctx = maskCtx;
    monsterCollisionMaskMode = true;
    try {
      drawMonster();
    } finally {
      monsterCollisionMaskMode = false;
      ctx = previousCtx;
    }

    const playerX = maskCenter + (player.x - monster.x) * tile;
    const playerY = maskCenter + (player.y - monster.y) * tile;
    const playerRadius = PLAYER_VISIBLE_RADIUS * tile;
    const left = Math.max(0, Math.floor(playerX - playerRadius));
    const top = Math.max(0, Math.floor(playerY - playerRadius));
    const right = Math.min(maskSize, Math.ceil(playerX + playerRadius));
    const bottom = Math.min(maskSize, Math.ceil(playerY + playerRadius));
    if (right <= left || bottom <= top) return false;

    let pixels;
    try {
      pixels = maskCtx.getImageData(left, top, right - left, bottom - top).data;
    } catch (error) {
      if (error.name !== "SecurityError") throw error;
      monsterCollisionPixelsAvailable = false;
      monsterCollisionCanvas = null;
      return monsterSpriteMaskTouchesPlayer();
    }
    const radiusSquared = playerRadius * playerRadius;
    const sampleWidth = right - left;
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const dx = x + .5 - playerX;
        const dy = y + .5 - playerY;
        if (dx * dx + dy * dy > radiusSquared) continue;
        const alphaIndex = ((y - top) * sampleWidth + (x - left)) * 4 + 3;
        if (pixels[alphaIndex] >= 64) return true;
      }
    }
    return false;
  }

  function findGiantWormMonsterContact() {
    if (!monster || monsterDisabled || wormDisabled || monster.wormStunActive || monster.wormDismemberment || monster.trappedTimer > 0) return null;
    const faceLength = Math.hypot(monster.faceX, monster.faceY) || 1;
    const forwardX = monster.faceX / faceLength;
    const forwardY = monster.faceY / faceLength;
    const sideX = -forwardY;
    const sideY = forwardX;
    const centerX = monster.x + forwardX * MONSTER_HITBOX_FORWARD_OFFSET;
    const centerY = monster.y + forwardY * MONSTER_HITBOX_FORWARD_OFFSET;
    let closest = null;
    let closestGap = Infinity;
    for (const segment of giantWorm.segments) {
      const relativeX = segment.x - centerX;
      const relativeY = segment.y - centerY;
      const localForward = relativeX * forwardX + relativeY * forwardY;
      const localSide = relativeX * sideX + relativeY * sideY;
      const nearestForward = Math.max(-MONSTER_HITBOX_LENGTH / 2, Math.min(localForward, MONSTER_HITBOX_LENGTH / 2));
      const nearestSide = Math.max(-MONSTER_HITBOX_WIDTH / 2, Math.min(localSide, MONSTER_HITBOX_WIDTH / 2));
      const gap = Math.hypot(localForward - nearestForward, localSide - nearestSide);
      if (gap < closestGap) {
        closestGap = gap;
        closest = segment;
      }
    }
    return closestGap <= GIANT_WORM_WIDTH / 2 ? closest : null;
  }

  function createWormDismemberment(impactX, impactY) {
    const faceX = monster.faceX;
    const faceY = monster.faceY;
    const sideX = -faceY;
    const sideY = faceX;
    const impactAngle = Math.atan2(impactY, impactX);
    const partDefinitions = [
      { kind: "leg", homeX: -0.34, homeY: -0.15, side: -1 },
      { kind: "leg", homeX: -0.34, homeY: 0.15, side: 1 },
      { kind: "arm", homeX: 0.23, homeY: -0.15, side: -1 },
      { kind: "arm", homeX: 0.23, homeY: 0.15, side: 1 },
      { kind: "torso", homeX: -0.04, homeY: 0 },
      { kind: "neck", homeX: 0.58, homeY: 0 },
      { kind: "head", homeX: 1.15, homeY: 0 },
    ];
    const parts = partDefinitions.map((definition, index) => {
      const homeOffsetX = (faceX * definition.homeX + sideX * definition.homeY) * 2;
      const homeOffsetY = (faceY * definition.homeX + sideY * definition.homeY) * 2;
      const spread = (index - (partDefinitions.length - 1) / 2) * 0.27 + (Math.random() - 0.5) * 0.16;
      const direction = impactAngle + spread;
      const speed = WORM_MONSTER_KNOCKBACK_SPEED * (0.55 + Math.random() * 0.45);
      const canGrowTentacles = definition.kind === "arm" || definition.kind === "leg";
      return {
        ...definition,
        x: monster.x + homeOffsetX,
        y: monster.y + homeOffsetY,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        z: 0.05,
        vz: 1.6 + Math.random() * 1.2,
        angle: impactAngle + (Math.random() - 0.5) * 1.6,
        spin: (Math.random() - 0.5) * 7,
        age: 0,
        landed: false,
        hitWall: false,
        reassemblyDelay: definition.kind === "torso" ? 0.12 : definition.kind === "head" ? 0.52 : 0.28 + Math.random() * 0.24,
        tentacles: canGrowTentacles
          ? Array.from({ length: randInt(3, 5) }, () => ({ phase: Math.random() * Math.PI * 2, length: 0.35 + Math.random() * 0.35 }))
          : [],
      };
    });
    return { phase: "scattered", elapsed: 0, parts, impactAngle };
  }

  function updateScatteredMonsterParts(state, seconds) {
    for (const part of state.parts) {
      if (part.landed) continue;
      part.age += seconds;
      const steps = Math.max(1, Math.ceil(Math.hypot(part.vx, part.vy) * seconds / 0.055));
      for (let step = 0; step < steps; step += 1) {
        const nextX = part.x + part.vx * seconds / steps;
        const nextY = part.y + part.vy * seconds / steps;
        if (canOccupy(nextX, nextY)) {
          part.x = nextX;
          part.y = nextY;
          continue;
        }
        const canMoveX = canOccupy(nextX, part.y);
        const canMoveY = canOccupy(part.x, nextY);
        part.hitWall = true;
        if (canMoveX && (!canMoveY || Math.abs(part.vx) >= Math.abs(part.vy))) {
          part.x = nextX;
          part.vy *= -0.24;
        } else if (canMoveY) {
          part.y = nextY;
          part.vx *= -0.24;
        } else {
          part.vx *= -0.24;
          part.vy *= -0.24;
        }
        part.vz = Math.min(part.vz, -0.8);
      }
      part.z += part.vz * seconds;
      part.vz -= 8.2 * seconds;
      part.angle += part.spin * seconds;
      const friction = Math.exp((part.hitWall ? -3.8 : -1.15) * seconds);
      part.vx *= friction;
      part.vy *= friction;
      part.spin *= Math.exp(-1.6 * seconds);
      if (part.z <= 0 || part.age >= 1.35) {
        part.z = 0;
        part.vz = 0;
        if (part.age >= 1.35 || Math.abs(part.vx) + Math.abs(part.vy) < 0.35) {
          part.landed = true;
          part.vx = 0;
          part.vy = 0;
          part.spin = 0;
        } else {
          part.vz = Math.abs(part.vz) > 0.7 ? Math.abs(part.vz) * 0.24 : 0;
        }
      }
    }
  }

  function beginMonsterReassembly(state) {
    state.phase = "reassembling";
    state.elapsed = 0;
    const faceX = monster.faceX;
    const faceY = monster.faceY;
    const sideX = -faceY;
    const sideY = faceX;
    for (const part of state.parts) {
      part.startX = part.x;
      part.startY = part.y;
      part.startZ = part.z;
      part.startAngle = part.angle;
      part.targetX = monster.x + (faceX * part.homeX + sideX * part.homeY) * 2;
      part.targetY = monster.y + (faceY * part.homeX + sideY * part.homeY) * 2;
      part.targetAngle = Math.atan2(faceY, faceX);
    }
  }

  function updateMonsterReassembly(state, seconds) {
    state.elapsed = Math.min(WORM_MONSTER_REASSEMBLY_SECONDS, state.elapsed + seconds);
    for (const part of state.parts) {
      const duration = WORM_MONSTER_REASSEMBLY_SECONDS - part.reassemblyDelay;
      const rawProgress = Math.max(0, Math.min(1, (state.elapsed - part.reassemblyDelay) / duration));
      const progress = rawProgress * rawProgress * (3 - 2 * rawProgress);
      part.x = part.startX + (part.targetX - part.startX) * progress;
      part.y = part.startY + (part.targetY - part.startY) * progress;
      part.z = part.startZ * (1 - progress);
      const angleDelta = Math.atan2(Math.sin(part.targetAngle - part.startAngle), Math.cos(part.targetAngle - part.startAngle));
      part.angle = part.startAngle + angleDelta * progress;
      part.spin = 0;
    }
    return state.elapsed >= WORM_MONSTER_REASSEMBLY_SECONDS;
  }

  function knockMonsterAwayFromGiantWorm() {
    const contact = findGiantWormMonsterContact();
    if (!contact) return false;
    let dx = monster.x - contact.x;
    let dy = monster.y - contact.y;
    let length = Math.hypot(dx, dy);
    if (length < 0.001) {
      dx = -giantWorm.faceX;
      dy = -giantWorm.faceY;
      length = Math.hypot(dx, dy) || 1;
    }
    monster.wormStunActive = true;
    monster.wormStunnedMode = monster.mode;
    monster.wormKnockbackTimer = WORM_MONSTER_KNOCKBACK_SECONDS;
    monster.wormKnockbackX = dx / length;
    monster.wormKnockbackY = dy / length;
    monster.faceX = monster.wormKnockbackX;
    monster.faceY = monster.wormKnockbackY;
    monster.wormDismemberment = createWormDismemberment(monster.wormKnockbackX, monster.wormKnockbackY);
    monster.wormReassemblyUnlocked = false;
    monster.mode = "wormStunned";
    monster.path = [];
    monster.targetKey = "";
    monster.repathIn = 0;
    const context = getAudioContext();
    if (context) playTone(context, 105, context.currentTime, 0.16, 0.11, "triangle", 58);
    showToast("蠕虫猛烈撞击！怪物被撞散并昏迷", 1800);
    return true;
  }

  function giantWormCellIsSafe(x, y) {
    if (x < 2 || x >= getWorldCols() - 2 || y < 2 || y >= getWorldRows() - 2) return false;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (world.grid[y + dy]?.[x + dx] !== 0) return false;
      }
    }
    return true;
  }

  function closestGiantWormSafeCell(point) {
    let closest = null;
    let shortest = Infinity;
    for (let y = 2; y < getWorldRows() - 2; y += 1) {
      for (let x = 2; x < getWorldCols() - 2; x += 1) {
        if (!giantWormCellIsSafe(x, y)) continue;
        const distance = Math.hypot(x + 0.5 - point.x, y + 0.5 - point.y);
        if (distance < shortest) {
          shortest = distance;
          closest = { x, y };
        }
      }
    }
    return closest;
  }

  function findGiantWormPath(start, goal) {
    const first = closestGiantWormSafeCell(start);
    const last = closestGiantWormSafeCell(goal);
    if (!first || !last) return [];
    const keyFor = (cell) => `${cell.x},${cell.y}`;
    const previous = new Map([[keyFor(first), null]]);
    const queue = [first];
    for (let index = 0; index < queue.length; index += 1) {
      const cell = queue[index];
      if (cell.x === last.x && cell.y === last.y) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        const key = keyFor(next);
        if (previous.has(key) || !giantWormCellIsSafe(next.x, next.y)) continue;
        previous.set(key, keyFor(cell));
        queue.push(next);
      }
    }
    const goalKey = keyFor(last);
    if (!previous.has(goalKey)) return [];
    const path = [];
    let key = goalKey;
    while (key !== null) {
      const [x, y] = key.split(",").map(Number);
      path.push({ x, y });
      key = previous.get(key);
    }
    return path.reverse();
  }

  function giantWormCanOccupy(x, y) {
    const radius = GIANT_WORM_WIDTH / 2;
    for (let cellY = Math.floor(y - radius); cellY <= Math.floor(y + radius); cellY += 1) {
      for (let cellX = Math.floor(x - radius); cellX <= Math.floor(x + radius); cellX += 1) {
        if (world.grid[cellY]?.[cellX] === 0) continue;
        const nearestX = Math.max(cellX, Math.min(x, cellX + 1));
        const nearestY = Math.max(cellY, Math.min(y, cellY + 1));
        if (Math.hypot(x - nearestX, y - nearestY) < radius - 0.015) return false;
      }
    }
    return true;
  }

  function giantWormFullyInsideGrandRoom() {
    if (!giantWorm?.room || giantWorm.segments.length !== GIANT_WORM_LENGTH) return false;
    const room = giantWorm.room;
    const wallClearance = 1 + GIANT_WORM_WIDTH / 2 - 0.05;
    return giantWorm.segments.every((segment) => (
      segment.x >= room.x + wallClearance
      && segment.x < room.x + room.width - wallClearance
      && segment.y >= room.y + wallClearance
      && segment.y < room.y + room.height - wallClearance
    ));
  }

  function giantWormReturnTargets() {
    const room = giantWorm.room;
    const left = room.x + 4;
    const right = room.x + room.width - 5;
    const top = room.y + 4;
    const bottom = room.y + room.height - 5;
    switch (world.grandRoomSide) {
      case "east": return [{ x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }, { x: left, y: bottom }];
      case "west": return [{ x: left, y: top }, { x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }];
      case "south": return [{ x: right, y: bottom }, { x: left, y: bottom }, { x: left, y: top }, { x: right, y: top }];
      default: return [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
    }
  }

  function completeGiantWormReturnIfHome() {
    if (giantWorm?.mode !== "return" || !giantWormFullyInsideGrandRoom()) return false;
    giantWorm.mode = "wait";
    giantWorm.entryWarningPending = false;
    giantWorm.chargeWaitTimer = randInt(18, 28);
    giantWorm.chaseHasEngagedPlayer = false;
    giantWorm.lostSightTimer = 0;
    giantWorm.sightAcquireTimer = 0;
    giantWorm.lastKnownPlayerPosition = null;
    giantWorm.lastKnownPlayerDirection = { x: 0, y: 0 };
    giantWorm.memorySearchTarget = null;
    giantWorm.lostTargetSearchTimer = 0;
    giantWorm.returnTargetIndex = 0;
    giantWorm.chargeTarget = null;
    giantWorm.path = [];
    giantWorm.pathIndex = 0;
    giantWorm.targetKey = "";
    giantWorm.repathTimer = 0;
    showToast("蠕虫已完全回到巨型房间，重新盘踞", 1900);
    return true;
  }

  function trimGiantWormTrail() {
    const trail = giantWorm.trail;
    let remaining = GIANT_WORM_LENGTH * GIANT_WORM_SEGMENT_SPACING + 2;
    let keepFrom = trail.length - 1;
    for (let index = trail.length - 1; index > 0 && remaining > 0; index -= 1) {
      remaining -= Math.hypot(trail[index].x - trail[index - 1].x, trail[index].y - trail[index - 1].y);
      keepFrom = index - 1;
    }
    if (keepFrom > 0) trail.splice(0, keepFrom);
  }

  function placeGiantWormSegmentsOnTrail() {
    const trail = giantWorm.trail;
    for (let segmentIndex = 1; segmentIndex < giantWorm.segments.length; segmentIndex += 1) {
      let remaining = segmentIndex * GIANT_WORM_SEGMENT_SPACING;
      for (let index = trail.length - 1; index > 0; index -= 1) {
        const newer = trail[index];
        const older = trail[index - 1];
        const gap = Math.hypot(newer.x - older.x, newer.y - older.y);
        if (gap >= remaining && gap > 0) {
          const progress = remaining / gap;
          giantWorm.segments[segmentIndex].x = newer.x + (older.x - newer.x) * progress;
          giantWorm.segments[segmentIndex].y = newer.y + (older.y - newer.y) * progress;
          break;
        }
        remaining -= gap;
        if (index === 1) {
          giantWorm.segments[segmentIndex].x = older.x;
          giantWorm.segments[segmentIndex].y = older.y;
        }
      }
    }
  }

  function detectGiantWormEntanglement() {
    const options = world.pillars.map((pillar) => {
      const x = pillar.x + pillar.width / 2;
      const y = pillar.y + pillar.height / 2;
      return { pillar, x, y, radius: Math.hypot(player.x - x, player.y - y) };
    }).filter((entry) => entry.radius >= 2.8 && entry.radius <= 7.5);
    const target = options.sort((a, b) => a.radius - b.radius)[0];
    if (!target || !giantWorm.segments.some((segment) => Math.hypot(segment.x - target.x, segment.y - target.y) <= 12)) {
      giantWorm.orbitTracker = null;
      return false;
    }

    const angle = Math.atan2(player.y - target.y, player.x - target.x);
    const tracker = giantWorm.orbitTracker;
    if (!tracker || tracker.pillarId !== target.pillar.id) {
      giantWorm.orbitTracker = {
        pillarId: target.pillar.id,
        angle,
        radius: target.radius,
        progress: 0,
        direction: 0,
        lastMoveAt: animationTime,
        playerX: player.x,
        playerY: player.y,
      };
      return false;
    }

    const playerStep = Math.hypot(player.x - tracker.playerX, player.y - tracker.playerY);
    const angleChange = Math.atan2(Math.sin(angle - tracker.angle), Math.cos(angle - tracker.angle));
    const radiusStable = Math.abs(target.radius - tracker.radius) <= 0.5;
    if (playerStep > 0.015) {
      tracker.lastMoveAt = animationTime;
      if (!radiusStable || Math.abs(angleChange) > 0.75) {
        tracker.progress = 0;
        tracker.direction = 0;
      } else if (Math.abs(angleChange) > 0.004) {
        const direction = Math.sign(angleChange);
        if (tracker.direction && direction !== tracker.direction) tracker.progress = 0;
        tracker.direction = direction;
        tracker.progress += angleChange;
      }
    } else if (animationTime - tracker.lastMoveAt > 0.35) {
      tracker.progress = 0;
      tracker.direction = 0;
    }
    tracker.angle = angle;
    tracker.radius = target.radius;
    tracker.playerX = player.x;
    tracker.playerY = player.y;

    if (Math.abs(tracker.progress) < Math.PI * 2) return false;
    giantWorm.trappedTimer = 1.1;
    giantWorm.entangledPillar = target.pillar.id;
    giantWorm.orbitTracker = null;
    giantWorm.path = [];
    showToast("蠕虫被柱子缠住了，正在挣脱！", 1500);
    return true;
  }

  function chooseGiantWormChargeTarget() {
    const bounds = world.mainMazeBounds;
    const candidates = [];
    for (let y = Math.ceil(bounds.y + 2); y < bounds.y + bounds.height - 2; y += 1) {
      for (let x = Math.ceil(bounds.x + 2); x < bounds.x + bounds.width - 2; x += 1) {
        if (!giantWormCellIsSafe(x, y)) continue;
        const distanceFromRoom = Math.hypot(
          x + 0.5 - (giantWorm.room.x + giantWorm.room.width / 2),
          y + 0.5 - (giantWorm.room.y + giantWorm.room.height / 2),
        );
        candidates.push({ x, y, distanceFromRoom });
      }
    }
    if (!candidates.length) return null;
    candidates.sort((a, b) => b.distanceFromRoom - a.distanceFromRoom);
    const farthest = candidates[0].distanceFromRoom;
    const distantCandidates = shuffle(candidates.filter((cell) => cell.distanceFromRoom >= farthest - 10));
    for (const candidate of distantCandidates) {
      if (findGiantWormPath(giantWorm.segments[0], candidate).length) return candidate;
    }
    const distantKeys = new Set(distantCandidates.map((cell) => `${cell.x},${cell.y}`));
    for (const candidate of shuffle(candidates.filter((cell) => !distantKeys.has(`${cell.x},${cell.y}`)))) {
      if (findGiantWormPath(giantWorm.segments[0], candidate).length) return candidate;
    }
    return null;
  }

  function startGiantWormCharge(announce = false) {
    const target = chooseGiantWormChargeTarget();
    if (!target) {
      giantWorm.mode = "wait";
      giantWorm.chargeWaitTimer = 8;
      return false;
    }
    giantWorm.mode = "charge";
    giantWorm.entryWarningPending = true;
    giantWorm.chaseHasEngagedPlayer = false;
    giantWorm.lostSightTimer = 0;
    giantWorm.sightAcquireTimer = 0;
    giantWorm.lastKnownPlayerPosition = null;
    giantWorm.lastKnownPlayerDirection = { x: 0, y: 0 };
    giantWorm.memorySearchTarget = null;
    giantWorm.lostTargetSearchTimer = 0;
    giantWorm.chargeTarget = { x: target.x, y: target.y };
    giantWorm.path = [];
    giantWorm.pathIndex = 0;
    giantWorm.targetKey = "";
    giantWorm.repathTimer = 0;
    if (announce) {
      playGiantWormRoar();
      showToast("远处传来嘶吼，巨型蠕虫正在冲向主迷宫！", 2200);
    }
    return true;
  }

  function giantWormCanSeePlayer() {
    if (!giantWorm?.segments.length) return false;
    const head = giantWorm.segments[0];
    const dx = player.x - head.x;
    const dy = player.y - head.y;
    const distance = Math.hypot(dx, dy);
    if (distance > GIANT_WORM_LOSE_TARGET_DISTANCE) return false;
    const samples = Math.max(1, Math.ceil(distance * 12));
    for (let index = 1; index < samples; index += 1) {
      const progress = index / samples;
      if (!isOpen(head.x + dx * progress, head.y + dy * progress)) return false;
    }
    return true;
  }

  function rememberGiantWormPlayerPosition() {
    const previous = giantWorm.lastKnownPlayerPosition;
    if (previous) {
      const dx = player.x - previous.x;
      const dy = player.y - previous.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0.025) {
        giantWorm.lastKnownPlayerDirection = { x: dx / distance, y: dy / distance };
      }
    }
    if (Math.hypot(giantWorm.lastKnownPlayerDirection.x, giantWorm.lastKnownPlayerDirection.y) < 0.1) {
      const facingLength = Math.hypot(player.faceX, player.faceY) || 1;
      giantWorm.lastKnownPlayerDirection = { x: player.faceX / facingLength, y: player.faceY / facingLength };
    }
    giantWorm.lastKnownPlayerPosition = { x: player.x, y: player.y };
  }

  function beginGiantWormMemorySearch() {
    const lastKnown = giantWorm.lastKnownPlayerPosition || { x: player.x, y: player.y };
    const direction = giantWorm.lastKnownPlayerDirection || { x: 0, y: 0 };
    giantWorm.memorySearchTarget = {
      x: Math.max(1.5, Math.min(getWorldCols() - 1.5, lastKnown.x + direction.x * 2.5)),
      y: Math.max(1.5, Math.min(getWorldRows() - 1.5, lastKnown.y + direction.y * 2.5)),
    };
    giantWorm.lostTargetSearchTimer = GIANT_WORM_MEMORY_SECONDS;
  }

  function updateGiantWorm(seconds) {
    if (!giantWorm || wormDisabled || world.level < 3) return;
    giantWorm.moving = false;
    const room = giantWorm.room;
    if (giantWorm.offLevel) {
      giantWorm.chargeWaitTimer = Math.max(0, giantWorm.chargeWaitTimer - seconds);
      if (giantWorm.chargeWaitTimer > 0) return;
      const margin = GIANT_WORM_WIDTH * view.tile;
      const visible = giantWorm.segments.some((segment) => {
        const x = segment.x * view.tile + view.left;
        const y = segment.y * view.tile + view.top;
        return x >= -margin && x <= view.width + margin && y >= -margin && y <= view.height + margin;
      });
      if (visible) return;
      giantWorm.offLevel = false;
      giantWorm.active = true;
      startGiantWormCharge(true);
    }
    const mazeBounds = world.mainMazeBounds;
    const playerInMainMaze = player.x >= mazeBounds.x && player.x < mazeBounds.x + mazeBounds.width
      && player.y >= mazeBounds.y && player.y < mazeBounds.y + mazeBounds.height;
    const playerEnteredMainMaze = giantWorm.playerWasInMainMaze !== null
      && playerInMainMaze && !giantWorm.playerWasInMainMaze;
    const playerInGiantRoom = player.x >= room.x + 1 && player.x < room.x + room.width - 1
      && player.y >= room.y + 1 && player.y < room.y + room.height - 1;
    const playerEnteredGiantRoom = giantWorm.playerWasInGiantRoom !== null
      && playerInGiantRoom && !giantWorm.playerWasInGiantRoom;
    giantWorm.playerWasInMainMaze = playerInMainMaze;
    giantWorm.playerWasInGiantRoom = playerInGiantRoom;
    // During the entry warning, keep the charge independent of player movement.
    if (playerEnteredGiantRoom && !giantWorm.entryWarningPending && giantWorm.trappedTimer <= 0) {
      giantWorm.entryWarningPending = false;
      giantWorm.active = true;
      giantWorm.mode = "chase";
      giantWorm.chaseHasEngagedPlayer = false;
      giantWorm.lastKnownPlayerPosition = null;
      giantWorm.lastKnownPlayerDirection = { x: player.faceX, y: player.faceY };
      rememberGiantWormPlayerPosition();
      giantWorm.lostSightTimer = 0;
      giantWorm.sightAcquireTimer = 0;
      giantWorm.memorySearchTarget = null;
      giantWorm.lostTargetSearchTimer = 0;
      giantWorm.roomIntruderChase = true;
      giantWorm.chargeTarget = null;
      giantWorm.path = [];
      giantWorm.pathIndex = 0;
      giantWorm.targetKey = "";
      giantWorm.repathTimer = 0;
      playGiantWormRoar();
      showToast("你进入了巨型房间，蠕虫开始追逐！", 1900);
    }
    if (!giantWorm.active) {
      giantWorm.chargeWaitTimer = Math.max(0, giantWorm.chargeWaitTimer - seconds);
      if (giantWorm.chargeWaitTimer > 0 && !playerEnteredMainMaze) return;
      giantWorm.active = true;
      startGiantWormCharge(true);
    }

    const wormHead = giantWorm.segments[0];
    const wormHeadInMainMaze = wormHead.x >= mazeBounds.x && wormHead.x < mazeBounds.x + mazeBounds.width
      && wormHead.y >= mazeBounds.y && wormHead.y < mazeBounds.y + mazeBounds.height;
    if (giantWorm.mode === "charge" && wormHeadInMainMaze) {
      saySituation("worm", ["什么东西在震？！", "这也太大了，跑啊！"], 30);
      giantWorm.mode = "chase";
      giantWorm.roomIntruderChase = false;
      giantWorm.chaseHasEngagedPlayer = false;
      giantWorm.lostSightTimer = 0;
      giantWorm.sightAcquireTimer = 0;
      giantWorm.lastKnownPlayerPosition = null;
      giantWorm.lastKnownPlayerDirection = { x: player.faceX, y: player.faceY };
      rememberGiantWormPlayerPosition();
      giantWorm.memorySearchTarget = null;
      giantWorm.lostTargetSearchTimer = 0;
      giantWorm.chargeTarget = null;
      giantWorm.path = [];
      giantWorm.pathIndex = 0;
      giantWorm.targetKey = "";
      giantWorm.repathTimer = 0;
      showToast("蠕虫已进入主迷宫，开始追逐你！", 1900);
    }

    if (giantWorm.mode === "wait") {
      if (playerEnteredMainMaze) {
        startGiantWormCharge(true);
      } else {
        giantWorm.chargeWaitTimer = Math.max(0, giantWorm.chargeWaitTimer - seconds);
        if (giantWorm.chargeWaitTimer <= 0) startGiantWormCharge(true);
      }
    }
    const wormSeesPlayer = ["chase", "search"].includes(giantWorm.mode) && giantWormCanSeePlayer();
    if (giantWorm.mode === "chase") {
      if (wormSeesPlayer) {
        giantWorm.lostSightTimer = 0;
        giantWorm.sightAcquireTimer = 0;
        giantWorm.chaseHasEngagedPlayer = true;
        rememberGiantWormPlayerPosition();
      } else if (giantWorm.chaseHasEngagedPlayer) {
        giantWorm.lostSightTimer += seconds;
        if (giantWorm.lostSightTimer >= GIANT_WORM_LOSE_SIGHT_GRACE_SECONDS) {
          giantWorm.mode = "search";
          giantWorm.roomIntruderChase = false;
          giantWorm.lostSightTimer = 0;
          giantWorm.sightAcquireTimer = 0;
          beginGiantWormMemorySearch();
          giantWorm.chargeTarget = null;
          giantWorm.path = [];
          giantWorm.pathIndex = 0;
          giantWorm.targetKey = "";
          giantWorm.repathTimer = 0;
          showToast("蠕虫失去视线，正沿最后踪迹搜索 5 秒", 1900);
        }
      } else {
        giantWorm.lostSightTimer = 0;
      }
    }
    if (giantWorm.mode === "search") {
      if (wormSeesPlayer) {
        giantWorm.sightAcquireTimer += seconds;
        if (giantWorm.sightAcquireTimer >= GIANT_WORM_SIGHT_CONFIRM_SECONDS) {
          giantWorm.mode = "chase";
          giantWorm.chaseHasEngagedPlayer = true;
          giantWorm.lostSightTimer = 0;
          giantWorm.sightAcquireTimer = 0;
          rememberGiantWormPlayerPosition();
          giantWorm.memorySearchTarget = null;
          giantWorm.lostTargetSearchTimer = 0;
          giantWorm.path = [];
          giantWorm.pathIndex = 0;
          giantWorm.targetKey = "";
          giantWorm.repathTimer = 0;
          showToast("蠕虫重新发现了你！", 1300);
        }
      } else {
        giantWorm.sightAcquireTimer = 0;
      }
      if (giantWorm.mode === "search" && !wormSeesPlayer) {
        giantWorm.lostTargetSearchTimer = Math.max(0, giantWorm.lostTargetSearchTimer - seconds);
        if (giantWorm.lostTargetSearchTimer <= 0) {
          giantWorm.mode = "return";
          giantWorm.roomIntruderChase = false;
          giantWorm.lostSightTimer = 0;
          giantWorm.sightAcquireTimer = 0;
          giantWorm.chargeTarget = null;
          giantWorm.memorySearchTarget = null;
          giantWorm.returnTargetIndex = 0;
          giantWorm.path = [];
          giantWorm.pathIndex = 0;
          giantWorm.targetKey = "";
          giantWorm.repathTimer = 0;
        }
      }
    }

    if (giantWorm.trappedTimer > 0) {
      giantWorm.trappedTimer = Math.max(0, giantWorm.trappedTimer - seconds);
      if (giantWorm.trappedTimer > 0) return;
      const returnToRoomAfterTrap = giantWorm.trapSource === "item" && giantWorm.returnToRoomAfterTrap;
      giantWorm.trapSource = null;
      giantWorm.returnToRoomAfterTrap = false;
      giantWorm.entangledPillar = null;
      giantWorm.path = [];
      giantWorm.targetKey = "";
      giantWorm.repathTimer = 0;
      if (returnToRoomAfterTrap) {
        giantWorm.mode = "return";
        giantWorm.chaseHasEngagedPlayer = false;
        giantWorm.lostTargetSearchTimer = 0;
        giantWorm.memorySearchTarget = null;
        giantWorm.roomIntruderChase = false;
        giantWorm.chargeTarget = null;
        giantWorm.returnTargetIndex = 0;
      } else {
        showToast("巨型蠕虫挣脱了！", 1000);
      }
    } else if (detectGiantWormEntanglement()) {
      return;
    }

    const head = giantWorm.segments[0];
    let target = null;
    if (giantWorm.mode === "chase") {
      const targetPosition = giantWorm.lostSightTimer > 0 && giantWorm.lastKnownPlayerPosition
        ? giantWorm.lastKnownPlayerPosition
        : player;
      target = {
        x: Math.max(1.5, Math.min(getWorldCols() - 1.5, targetPosition.x)),
        y: Math.max(1.5, Math.min(getWorldRows() - 1.5, targetPosition.y)),
      };
    } else if (giantWorm.mode === "charge") {
      target = giantWorm.chargeTarget;
    } else if (giantWorm.mode === "return") {
      const returnTargets = giantWormReturnTargets();
      target = returnTargets[giantWorm.returnTargetIndex % returnTargets.length];
    } else if (giantWorm.mode === "search") {
      target = giantWorm.memorySearchTarget || giantWorm.lastKnownPlayerPosition || { x: player.x, y: player.y };
    }

    if (target) {
      const targetKey = `${Math.floor(target.x)},${Math.floor(target.y)}`;
      giantWorm.repathTimer -= seconds;
      const targetChanged = giantWorm.targetKey !== targetKey;
      if (targetChanged || (!giantWorm.path.length && giantWorm.repathTimer <= 0)) {
        giantWorm.path = findGiantWormPath(head, target);
        giantWorm.pathIndex = 0;
        giantWorm.targetKey = targetKey;
        giantWorm.repathTimer = 0.18;
      }

      const waypoint = giantWorm.path[giantWorm.pathIndex];
      if (waypoint) {
        const dx = waypoint.x + 0.5 - head.x;
        const dy = waypoint.y + 0.5 - head.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= 0.025 && giantWorm.pathIndex < giantWorm.path.length - 1) {
          giantWorm.pathIndex += 1;
        } else if (distance > 0.001) {
          giantWorm.faceX = dx / distance;
          giantWorm.faceY = dy / distance;
          const movementSpeed = giantWorm.mode === "charge" ? GIANT_WORM_SPEED * 1.3 : GIANT_WORM_SPEED;
          const step = Math.min(distance, movementSpeed * seconds);
          const substeps = Math.max(1, Math.ceil(step / 0.06));
          for (let index = 0; index < substeps; index += 1) {
            const nextX = head.x + (dx / distance) * (step / substeps);
            const nextY = head.y + (dy / distance) * (step / substeps);
            if (!giantWormCanOccupy(nextX, nextY)) break;
            head.x = nextX;
            head.y = nextY;
          }
          if (Math.hypot(head.x - giantWorm.trail[giantWorm.trail.length - 1].x, head.y - giantWorm.trail[giantWorm.trail.length - 1].y) > 0.025) {
            giantWorm.trail.push({ x: head.x, y: head.y });
            giantWorm.moving = true;
            trimGiantWormTrail();
            placeGiantWormSegmentsOnTrail();
          }
          if (Math.hypot(head.x - (waypoint.x + 0.5), head.y - (waypoint.y + 0.5)) <= 0.025
            && giantWorm.pathIndex < giantWorm.path.length - 1) giantWorm.pathIndex += 1;
        }
      }
      if ((giantWorm.mode === "charge" || giantWorm.mode === "return")
        && Math.hypot(head.x - (target.x + 0.5), head.y - (target.y + 0.5)) < 0.3) {
        if (giantWorm.mode === "charge") {
          giantWorm.mode = "chase";
          giantWorm.chaseHasEngagedPlayer = false;
          giantWorm.lostSightTimer = 0;
          giantWorm.sightAcquireTimer = 0;
          giantWorm.lastKnownPlayerPosition = { x: player.x, y: player.y };
          giantWorm.lostTargetSearchTimer = 0;
          giantWorm.roomIntruderChase = false;
          showToast("蠕虫已冲入主迷宫，开始追逐你！", 1900);
        } else if (!giantWormFullyInsideGrandRoom()) {
          const returnTargets = giantWormReturnTargets();
          giantWorm.returnTargetIndex = (giantWorm.returnTargetIndex + 1) % returnTargets.length;
        }
        giantWorm.chargeTarget = null;
        giantWorm.path = [];
        giantWorm.pathIndex = 0;
        giantWorm.targetKey = "";
        giantWorm.repathTimer = 0;
      }
    }
    giantWorm.x = head.x;
    giantWorm.y = head.y;
    completeGiantWormReturnIfHome();

    knockMonsterAwayFromGiantWorm();
    updateTraps(0);
    if (giantWorm.trappedTimer > 0) return;
    const playerTouchesWormBody = wormBodyClearanceAt(player.x, player.y) <= 0;
    if (!playerInvulnerable && !playerTouchesWormBody && wormHeadTouchesPlayerAt(player.x, player.y)) {
      finishGame(false, "worm");
    }
  }

  function monsterSeesPlayer() {
    if (monster.sense !== "sight") return false;
    const dx = player.x - monster.x;
    const dy = player.y - monster.y;
    const distance = Math.hypot(dx, dy);
    if (distance > monster.iqProfile.visionRange) return false;
    const samples = Math.max(1, Math.ceil(distance * 12));
    for (let index = 1; index < samples; index += 1) {
      const progress = index / samples;
      if (!isOpen(monster.x + dx * progress, monster.y + dy * progress)) return false;
    }
    return true;
  }

  function monsterSmellsPlayer() {
    if (monster.sense !== "smell") return false;
    return Math.hypot(player.x - monster.x, player.y - monster.y) <= monster.iqProfile.smellRange;
  }

  function monsterSensesPlayer() {
    if (monster.sense !== "perception") return false;
    return Math.hypot(player.x - monster.x, player.y - monster.y) <= monster.iqProfile.perceptionRange;
  }

  function countWallsBetween(fromX, fromY, toX, toY) {
    const distance = Math.hypot(toX - fromX, toY - fromY);
    const samples = Math.max(1, Math.ceil(distance * 16));
    let wallCount = 0;
    let insideWall = false;
    for (let index = 1; index < samples; index += 1) {
      const progress = index / samples;
      const x = Math.floor(fromX + (toX - fromX) * progress);
      const y = Math.floor(fromY + (toY - fromY) * progress);
      const isInteriorWall = x > 0 && x < getWorldCols() - 1 && y > 0 && y < getWorldRows() - 1
        && world.grid[y]?.[x] === 1;
      if (isInteriorWall && !insideWall) wallCount += 1;
      insideWall = isInteriorWall;
    }
    return wallCount;
  }

  function monsterKnownPlayerPosition(seconds) {
    const profile = monster.iqProfile;
    if (monster.sense !== "perception" || profile.perceptionStyle === "precise") {
      return { x: player.x, y: player.y };
    }
    if (profile.perceptionStyle === "corridor") {
      monster.approximateTargetTimer -= seconds;
      if (!monster.approximateTarget || monster.approximateTargetTimer <= 0) {
        const playerCell = { x: Math.floor(player.x), y: Math.floor(player.y) };
        let guess = playerCell;
        if (Math.random() < profile.perceptionErrorChance) {
          const mistakenCorridors = reachableCells(playerCell, 3).filter((cell) => (
            (cell.x === playerCell.x || cell.y === playerCell.y)
            && Math.hypot(cell.x - playerCell.x, cell.y - playerCell.y) >= 1
          ));
          guess = shuffle(mistakenCorridors)[0] || playerCell;
        }
        monster.approximateTarget = { x: guess.x + 0.5, y: guess.y + 0.5 };
        monster.approximateTargetTimer = 1.2;
      }
      return monster.approximateTarget;
    }

    monster.approximateTargetTimer -= seconds;
    if (!monster.approximateTarget || monster.approximateTargetTimer <= 0) {
      const playerCell = { x: Math.floor(player.x), y: Math.floor(player.y) };
      const facingX = player.faceX || 0;
      const facingY = player.faceY || 1;
      const candidates = reachableCells(playerCell, 4)
        .filter((cell) => Math.hypot(cell.x + 0.5 - player.x, cell.y + 0.5 - player.y) >= 1)
        .map((cell) => {
          const dx = cell.x + 0.5 - player.x + facingX * 2;
          const dy = cell.y + 0.5 - player.y + facingY * 2;
          return { cell, score: Math.hypot(dx, dy) };
        })
        .sort((a, b) => a.score - b.score);
      const guess = candidates[0]?.cell || playerCell;
      monster.approximateTarget = { x: guess.x + 0.5, y: guess.y + 0.5 };
      monster.approximateTargetTimer = 0.7;
    }
    return monster.approximateTarget;
  }

  function monsterHearsPlayer(noiseLevel, seconds) {
    if (monster.sense !== "hearing") return { heard: false, detected: false };
    const memorySeconds = monster.iqProfile.hearingMemorySeconds || (monster.iqProfile.shortTermMemory ? 2.2 : 0);
    const keepsMemory = memorySeconds > 0;
    const range = monster.iqProfile.hearingRange;
    const getPlayerHearingDistance = () => {
      const route = shortestPath(
        { x: Math.floor(monster.x), y: Math.floor(monster.y) },
        { x: Math.floor(player.x), y: Math.floor(player.y) },
      );
      return {
        distance: route.length ? route.length - 1 : Infinity,
        walls: countWallsBetween(monster.x, monster.y, player.x, player.y),
      };
    };
    const clearChase = (preserveMemory = false) => {
      monster.hearingChaseActive = false;
      monster.hearingSuspicion = 0;
      if (!preserveMemory) {
        monster.noiseMemoryTimer = 0;
        monster.lastNoiseTarget = null;
      }
    };
    if (!noiseLevel) {
      if (monster.hearingChaseActive) {
        const { distance, walls } = getPlayerHearingDistance();
        if (distance <= range && walls <= MAX_HEARABLE_WALLS) {
          return { heard: false, detected: true };
        }
        if (keepsMemory) {
          monster.lastNoiseTarget = { x: Math.floor(player.x), y: Math.floor(player.y) };
          monster.noiseMemoryTimer = memorySeconds;
        }
        clearChase(keepsMemory);
      }
      monster.hearingSuspicion = Math.max(0, monster.hearingSuspicion - seconds * 0.5);
      monster.noiseMemoryTimer = Math.max(0, monster.noiseMemoryTimer - seconds);
      return { heard: false, detected: false };
    }
    const { distance, walls: wallsBetween } = getPlayerHearingDistance();
    if (distance > range || wallsBetween > MAX_HEARABLE_WALLS) {
      if (monster.hearingChaseActive) clearChase(keepsMemory);
      monster.hearingSuspicion = Math.max(0, monster.hearingSuspicion - seconds * 0.35);
      monster.noiseMemoryTimer = Math.max(0, monster.noiseMemoryTimer - seconds);
      return { heard: false, detected: false };
    }
    monster.noiseMemoryTimer = memorySeconds;
    monster.lastNoiseTarget = { x: Math.floor(player.x), y: Math.floor(player.y) };
    const closeness = Math.max(0.05, 1 - distance / range);
    const detectionRate = (0.15 + noiseLevel * 0.6 * closeness) * monster.iqProfile.hearingAwareness;
    monster.hearingSuspicion = Math.min(1, monster.hearingSuspicion + seconds * detectionRate);
    const detected = monster.hearingChaseActive || monster.hearingSuspicion >= 1;
    if (detected) monster.hearingChaseActive = true;
    return { heard: true, detected };
  }

  function monsterWalkSpeed() {
    return NORMAL_SPEED * monster.iqProfile.walkFactor;
  }

  function monsterRunSpeed() {
    return NORMAL_SPEED * SPRINT_MULTIPLIER * monster.iqProfile.runFactor;
  }

  function distanceToGiantWorm(x, y) {
    if (!giantWorm?.segments.length) return Infinity;
    let nearest = Infinity;
    for (const segment of giantWorm.segments) {
      nearest = Math.min(nearest, Math.hypot(x - segment.x, y - segment.y));
    }
    return nearest;
  }

  function findGiantWormFleePath(start) {
    const startCell = { x: Math.floor(start.x), y: Math.floor(start.y) };
    if (world.grid[startCell.y]?.[startCell.x] !== 0) return [];
    const startKey = `${startCell.x},${startCell.y}`;
    const startDistance = distanceToGiantWorm(startCell.x + 0.5, startCell.y + 0.5);
    const previous = new Map([[startKey, null]]);
    const queue = [{ cell: startCell, steps: 0, wormDistance: startDistance }];
    let bestKey = null;
    let bestScore = startDistance;

    for (let index = 0; index < queue.length; index += 1) {
      const current = queue[index];
      if (current.steps >= GIANT_WORM_FLEE_MAX_PATH) continue;
      const currentKey = `${current.cell.x},${current.cell.y}`;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = current.cell.x + dx;
        const y = current.cell.y + dy;
        const key = `${x},${y}`;
        if (x < 0 || x >= getWorldCols() || y < 0 || y >= getWorldRows()
          || world.grid[y][x] !== 0 || previous.has(key)) continue;

        const wormDistance = distanceToGiantWorm(x + 0.5, y + 0.5);
        const movingTowardWorm = wormDistance <= current.wormDistance + 0.05;
        if (wormDistance < GIANT_WORM_FLEE_SAFE_DISTANCE && movingTowardWorm) continue;

        const steps = current.steps + 1;
        previous.set(key, currentKey);
        queue.push({ cell: { x, y }, steps, wormDistance });
        const dangerPenalty = Math.max(0, GIANT_WORM_FLEE_SAFE_DISTANCE - wormDistance) * 2.5;
        const score = wormDistance - steps * 0.07 - dangerPenalty;
        if (wormDistance >= startDistance + 0.25 && score > bestScore) {
          bestKey = key;
          bestScore = score;
        }
      }
    }

    if (!bestKey) return [startCell];
    const path = [];
    let key = bestKey;
    while (key !== null) {
      const [x, y] = key.split(",").map(Number);
      path.push({ x, y });
      key = previous.get(key);
    }
    return path.reverse();
  }

  function updateMonsterWormFlee(seconds) {
    const canFlee = monster.iq > 50 && !wormDisabled && giantWorm?.active
      && distanceToGiantWorm(monster.x, monster.y) <= GIANT_WORM_FLEE_DISTANCE;
    if (!canFlee) {
      if (monster.mode === "fleeWorm") {
        monster.path = [];
        monster.pathIndex = 0;
        monster.targetKey = "";
        monster.repathIn = 0;
      }
      monster.wormFleeRepathTimer = 0;
      return false;
    }

    if (monster.mode !== "fleeWorm") {
      monster.mode = "fleeWorm";
      monster.path = [];
      monster.pathIndex = 0;
      monster.wormFleeRepathTimer = 0;
    }
    monster.wormFleeRepathTimer = Math.max(0, monster.wormFleeRepathTimer - seconds);
    if (monster.wormFleeRepathTimer <= 0 || !monster.path.length || monster.pathIndex >= monster.path.length) {
      monster.path = findGiantWormFleePath(monster);
      monster.pathIndex = monster.path.length > 1 ? 1 : 0;
      monster.wormFleeRepathTimer = GIANT_WORM_FLEE_REPATH_SECONDS;
    }

    const next = monster.path[monster.pathIndex];
    if (next) {
      const targetX = next.x + 0.5;
      const targetY = next.y + 0.5;
      const dx = targetX - monster.x;
      const dy = targetY - monster.y;
      const distance = Math.hypot(dx, dy);
      const step = monsterRunSpeed() * seconds;
      if (distance > 0.001) {
        monster.faceX = dx / distance;
        monster.faceY = dy / distance;
      }
      if (distance <= step) {
        monster.x = targetX;
        monster.y = targetY;
        monster.pathIndex += 1;
      } else if (distance > 0) {
        monster.x += (dx / distance) * step;
        monster.y += (dy / distance) * step;
      }
    }

    monster.alerted = false;
    ui.threatStatus.classList.remove("alerted");
    ui.threatStatus.classList.add("searching");
    ui.threatText.textContent = "躲避蠕虫";
    if (monsterTouchesPlayer()) finishGame(false);
    return true;
  }

  function findGuardTarget(target) {
    if (!target) return null;
    if (target.type === "collectible") {
      const item = world.items.find((entry) => entry.id === target.id);
      return item && !item.found ? item : null;
    }
    if (target.type === "teleporter") {
      const item = world.teleporters.find((entry) => entry.id === target.id);
      return item && !item.found ? item : null;
    }
    if (target.type === "meat") {
      return world.meat.find((entry) => entry.id === target.id && entry.state === "ground") || null;
    }
    return null;
  }

  function clearGuardPatrol() {
    monster.guardTarget = null;
    monster.guardPatrolTargets = null;
    monster.guardPatrolIndex = 0;
    monster.guardPatrolTimer = 0;
    monster.patrolTarget = null;
  }

  function updateMonsterWormStun(seconds) {
    if (!monster.wormStunActive) return false;
    monster.wormKnockbackTimer = Math.max(0, monster.wormKnockbackTimer - seconds);
    const dismemberment = monster.wormDismemberment;
    if (dismemberment?.phase === "scattered") updateScatteredMonsterParts(dismemberment, seconds);
    if (monster.trappedTimer > 0) monster.trappedTimer = Math.max(0, monster.trappedTimer - seconds);
    const wormBodyIsHome = giantWormFullyInsideGrandRoom() && giantWorm.trappedTimer <= 0;
    if (!monster.wormReassemblyUnlocked) {
      if (wormDisabled) {
        monster.wormReassemblyUnlocked = true;
      } else {
        if (giantWorm?.mode === "return" && wormBodyIsHome) completeGiantWormReturnIfHome();
        monster.wormReassemblyUnlocked = giantWorm?.mode === "wait" && wormBodyIsHome;
      }
    }
    if (!monster.wormReassemblyUnlocked) {
      monster.mode = "wormStunned";
      ui.threatStatus.classList.remove("alerted");
      ui.threatStatus.classList.add("searching");
      ui.threatText.textContent = giantWorm?.mode === "return" || giantWorm?.mode === "wait"
        ? "等待蠕虫全身回到巨型房间"
        : "被蠕虫撞晕";
      return true;
    }
    if (dismemberment?.phase === "scattered") beginMonsterReassembly(dismemberment);
    if (dismemberment?.phase === "reassembling") {
      const reassembled = updateMonsterReassembly(dismemberment, seconds);
      if (!reassembled) {
        monster.mode = "wormStunned";
        ui.threatStatus.classList.remove("alerted");
        ui.threatStatus.classList.add("searching");
        ui.threatText.textContent = "触手正在重组";
        return true;
      }
      monster.wormDismemberment = null;
      monster.wormReassemblyUnlocked = false;
    }
    monster.wormStunActive = false;
    monster.wormKnockbackTimer = 0;
    monster.wormKnockbackX = 0;
    monster.wormKnockbackY = 0;
    monster.path = [];
    monster.targetKey = "";
    monster.repathIn = 0;
    monster.mode = monster.trappedTimer > 0 ? "trapped" : monster.wormStunnedMode || "patrol";
    monster.wormStunnedMode = null;
    showToast("怪物的身体重组完成，恢复行动", 1400);
    return monster.trappedTimer > 0;
  }

  function updateMonster(seconds, noiseLevel) {
    if (!monster) return;
    if (updateMonsterWormStun(seconds)) return;
    if (monster.trappedTimer > 0) {
      monster.trappedTimer = Math.max(0, monster.trappedTimer - seconds);
      monster.mode = "trapped";
      if (monster.trappedTimer > 0) return;
      monster.mode = monster.trappedMode || "patrol";
      monster.trappedMode = null;
      monster.path = [];
      monster.repathIn = 0;
      showToast("普通怪物挣脱了捕兽夹！", 1000);
    }
    const proximityLocked = Math.hypot(player.x - monster.x, player.y - monster.y) <= MONSTER_PROXIMITY_LOCK_RANGE;
    if (proximityLocked !== monster.proximityLocked) {
      monster.path = [];
      monster.targetKey = "";
      monster.repathIn = 0;
      monster.approximateTarget = null;
      monster.approximateTargetTimer = 0;
    }
    monster.proximityLocked = proximityLocked;
    if (proximityLocked) {
      monster.detourTarget = null;
      monster.collectibleNoiseTarget = null;
      monster.collectibleInspectTimer = 0;
      if (monster.eatingMeatId !== null) {
        const interruptedMeat = world.meat.find((item) => item.id === monster.eatingMeatId && item.state === "eating");
        if (interruptedMeat) interruptedMeat.state = "bait";
        monster.eatingMeatId = null;
        monster.eatingMeatTimer = 0;
      }
    } else if (updateMonsterWormFlee(seconds)) return;
    monster.detourCooldown = Math.max(0, monster.detourCooldown - seconds);
    monster.fakeoutCooldown = Math.max(0, monster.fakeoutCooldown - seconds);
    monster.fakeLagCooldown = Math.max(0, monster.fakeLagCooldown - seconds);
    monster.guardCooldown = Math.max(0, monster.guardCooldown - seconds);
    monster.collectibleInspectTimer = Math.max(0, monster.collectibleInspectTimer - seconds);
    if (monster.collectibleNoiseTarget) {
      const targetX = monster.collectibleNoiseTarget.x + 0.5;
      const targetY = monster.collectibleNoiseTarget.y + 0.5;
      if (Math.hypot(monster.x - targetX, monster.y - targetY) < 0.2) {
        monster.collectibleNoiseTarget = null;
        monster.collectibleInspectTimer = 1.15;
        monster.path = [];
        monster.targetKey = "";
        monster.repathIn = 0;
      }
    }
    if (monster.eatingMeatTimer > 0) {
      monster.eatingMeatTimer = Math.max(0, monster.eatingMeatTimer - seconds);
      if (monster.eatingMeatTimer === 0) {
        const eatenMeat = world.meat.find((item) => item.id === monster.eatingMeatId && item.state === "eating");
        if (eatenMeat) eatenMeat.state = "eaten";
        monster.eatingMeatId = null;
        const context = getAudioContext();
        if (context) playTone(context, 95, context.currentTime, 0.18, 0.08, "triangle", 55);
        showToast("怪物吃掉了肉块", 1300);
      }
    }
    if (monster.fakeoutTimer > 0) {
      monster.fakeoutTimer = Math.max(0, monster.fakeoutTimer - seconds);
      if (!monster.fakeoutTimer) monster.fakeoutTarget = null;
    }
    if (monster.fakeLagTimer > 0) monster.fakeLagTimer = Math.max(0, monster.fakeLagTimer - seconds);
    const hearingState = monsterHearsPlayer(noiseLevel, seconds);
    if (proximityLocked && monster.sense === "hearing") {
      monster.hearingChaseActive = true;
      monster.hearingSuspicion = 1;
      monster.lastNoiseTarget = { x: Math.floor(player.x), y: Math.floor(player.y) };
    }
    const seesPlayer = monster.sense === "sight" && monsterSeesPlayer();
    const sensesPlayer = monsterSensesPlayer();
    const smellsPlayer = monsterSmellsPlayer();
    const detectsPlayer = proximityLocked || seesPlayer || smellsPlayer || sensesPlayer || hearingState.detected;
    if (detectsPlayer && monster.guardTarget) {
      clearGuardPatrol();
      monster.guardCooldown = 7;
    }
    const nearbyMeat = !proximityLocked && monster.eatingMeatTimer <= 0 && world.meat.find((item) => item.state === "bait"
      && Math.hypot(monster.x - (item.x + 0.5), monster.y - (item.y + 0.5)) < 0.32);
    if (nearbyMeat) {
      nearbyMeat.state = "eating";
      monster.eatingMeatId = nearbyMeat.id;
      monster.eatingMeatTimer = MONSTER_EAT_SECONDS;
    }
    const activeMeatBait = !proximityLocked && world.meat.find((item) => item.state === "bait");
    const eatingMeat = monster.eatingMeatTimer > 0;
    const investigatingCollectible = Boolean(monster.collectibleNoiseTarget);
    const inspectingCollectible = !investigatingCollectible && monster.collectibleInspectTimer > 0;
    const checkingCollectibleNoise = investigatingCollectible || inspectingCollectible;
    const investigatingMeat = Boolean(activeMeatBait) || eatingMeat;
    const playerPursuitActive = detectsPlayer && !checkingCollectibleNoise && !investigatingMeat;
    if (investigatingMeat) {
      let returnTarget = null;
      if (detectsPlayer) {
        returnTarget = { x: Math.floor(player.x), y: Math.floor(player.y) };
      } else if (!monster.meatReturnTarget && (monster.alerted || monster.mode === "chase")) {
        const lastPlayerPosition = monster.lastSeen || player;
        returnTarget = { x: Math.floor(lastPlayerPosition.x), y: Math.floor(lastPlayerPosition.y) };
      } else if (!monster.meatReturnTarget && monster.mode === "investigateNoise" && monster.lastNoiseTarget) {
        returnTarget = { ...monster.lastNoiseTarget };
      } else if (!monster.meatReturnTarget && monster.mode === "investigate" && monster.memoryTarget) {
        returnTarget = { ...monster.memoryTarget };
      }
      if (returnTarget) monster.meatReturnTarget = returnTarget;
    }
    const heardNoise = hearingState.heard;
    const wasAlerted = monster.alerted;
    const wasInvestigatingNoise = monster.mode === "investigateNoise";
    if (playerPursuitActive) {
      monster.fakeLagTimer = 0;
      monster.fakeoutTimer = 0;
      monster.fakeoutTarget = null;
    }
    if (!playerPursuitActive && detectsPlayer && monster.iqProfile.fakeLag && monster.fakeLagTimer <= 0 && monster.fakeLagCooldown <= 0 && monster.fakeoutTimer <= 0) {
      monster.fakeLagCooldown = 8 + Math.random() * 8;
      if (Math.random() < 0.32) monster.fakeLagTimer = 0.45 + Math.random() * 0.65;
    }
    if (!playerPursuitActive && detectsPlayer && monster.iqProfile.fakeouts && monster.fakeoutTimer <= 0 && monster.fakeoutCooldown <= 0 && monster.fakeLagTimer <= 0) {
      monster.fakeoutCooldown = 9 + Math.random() * 7;
      if (Math.random() < 0.48) {
        const currentCell = { x: Math.floor(monster.x), y: Math.floor(monster.y) };
        const currentDistance = Math.hypot(player.x - monster.x, player.y - monster.y);
        const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => ({ x: currentCell.x + dx, y: currentCell.y + dy }))
          .filter((cell) => world.grid[cell.y]?.[cell.x] === 0);
        const misleading = adjacent.filter((cell) => Math.hypot(cell.x + 0.5 - player.x, cell.y + 0.5 - player.y) > currentDistance + 0.15);
        const fakeTarget = shuffle(misleading.length ? misleading : adjacent)[0];
        if (fakeTarget) {
          monster.fakeoutTarget = fakeTarget;
          monster.fakeoutTimer = 0.72;
        }
      }
    }
    if (detectsPlayer) {
      const knownPosition = proximityLocked ? { x: player.x, y: player.y } : monsterKnownPlayerPosition(seconds);
      if (monster.lastSeen) {
        const seenDx = knownPosition.x - monster.lastSeen.x;
        const seenDy = knownPosition.y - monster.lastSeen.y;
        const seenDistance = Math.hypot(seenDx, seenDy);
        if (seenDistance > 0.02) {
          monster.lastDirection = { x: seenDx / seenDistance, y: seenDy / seenDistance };
        }
      } else {
        const towardPlayerX = knownPosition.x - monster.x;
        const towardPlayerY = knownPosition.y - monster.y;
        const towardPlayerDistance = Math.hypot(towardPlayerX, towardPlayerY) || 1;
        monster.lastDirection = { x: towardPlayerX / towardPlayerDistance, y: towardPlayerY / towardPlayerDistance };
      }
      monster.lastSeen = knownPosition;
      monster.lastSeenSpeed = monsterRunSpeed();
      if (monster.iqProfile.shortTermMemory) {
        monster.memoryTimer = monster.iqProfile.memorySeconds || 3;
        monster.memoryTarget = null;
      } else {
        monster.memoryTimer = 0;
        monster.memoryTarget = null;
      }
    } else if (wasAlerted) {
      if (monster.iqProfile.shortTermMemory) {
        if (Math.hypot(monster.lastDirection.x, monster.lastDirection.y) < 0.1) {
          const towardLastSeenX = (monster.lastSeen?.x ?? player.x) - monster.x;
          const towardLastSeenY = (monster.lastSeen?.y ?? player.y) - monster.y;
          const length = Math.hypot(towardLastSeenX, towardLastSeenY) || 1;
          monster.lastDirection = { x: towardLastSeenX / length, y: towardLastSeenY / length };
        }
        monster.memoryTimer = monster.iqProfile.memorySeconds || 3;
        monster.memoryTarget = chooseMemoryTarget(monster.lastSeen || player, monster.lastDirection, Boolean(monster.iqProfile.advancedMemory));
        const senseSource = {
          sight: "视线",
          hearing: "声音",
          smell: "气味",
          perception: "感知",
        }[monster.sense];
        showToast(`怪物失去了${senseSource}，正朝你消失的方向搜索`, 2200);
      } else {
        monster.memoryTimer = 0;
        monster.memoryTarget = null;
        monster.lastSeen = null;
        monster.lastDirection = { x: 0, y: 0 };
      }
    } else if (monster.memoryTimer > 0) {
      monster.memoryTimer = Math.max(0, monster.memoryTimer - seconds);
    }
    monster.alerted = detectsPlayer;
    const investigatingNoise = !detectsPlayer
      && monster.sense === "hearing"
      && monster.lastNoiseTarget
      && (heardNoise || ((monster.iqProfile.shortTermMemory || monster.iqProfile.hearingMemorySeconds > 0) && monster.noiseMemoryTimer > 0));
    const searching = monster.iqProfile.shortTermMemory
      && !detectsPlayer && !investigatingNoise && monster.memoryTimer > 0;
    if (!investigatingMeat && detectsPlayer) {
      monster.meatReturnTarget = null;
    } else if (!investigatingMeat && monster.meatReturnTarget) {
      const returnedToTarget = Math.hypot(
        monster.x - (monster.meatReturnTarget.x + 0.5),
        monster.y - (monster.meatReturnTarget.y + 0.5),
      ) < 0.42;
      if (returnedToTarget) monster.meatReturnTarget = null;
    }
    const returningAfterMeat = !investigatingMeat && Boolean(monster.meatReturnTarget);
    const guardingItem = Boolean(monster.guardTarget) && !detectsPlayer && !investigatingMeat;
    ui.threatStatus.classList.toggle("alerted", detectsPlayer && !investigatingMeat && !checkingCollectibleNoise);
    ui.threatStatus.classList.toggle("searching", searching || Boolean(investigatingNoise) || investigatingMeat || returningAfterMeat || guardingItem || checkingCollectibleNoise);
    const senseMessage = proximityLocked ? "近距离锁定你了" : {
      sight: "看见你了",
      hearing: "听见你了",
      smell: "闻到你了",
      perception: "感觉到你了",
    }[monster.sense];
    ui.threatText.textContent = eatingMeat ? "进食中" : investigatingCollectible ? `查看${monster.noiseEventType || "收集品"}声响` : inspectingCollectible ? "检查声响位置" : investigatingMeat ? "追逐肉块" : detectsPlayer ? senseMessage : investigatingNoise ? "追查声音" : returningAfterMeat ? "继续追踪" : guardingItem ? "守着物品" : searching ? "搜索中" : "游荡中";
    if (detectsPlayer && !wasAlerted) showToast(`${senseMessage}！快拉开距离`, 1800);
    else if (heardNoise && !detectsPlayer && !wasInvestigatingNoise) showToast("怪物听到了动静，正在靠近", 1300);

    const current = { x: Math.floor(monster.x), y: Math.floor(monster.y) };
    const fakeLagActive = monster.fakeLagTimer > 0;
    const fakeoutActive = !fakeLagActive && detectsPlayer && monster.fakeoutTimer > 0 && monster.fakeoutTarget;
    const nextMode = eatingMeat ? "eatMeat" : investigatingCollectible ? "investigateCollectible" : inspectingCollectible ? "inspectCollectible" : investigatingMeat ? "investigateMeat" : playerPursuitActive ? "chase" : fakeLagActive ? "fakeLag" : fakeoutActive ? "fakeout" : detectsPlayer ? "chase" : investigatingNoise ? "investigateNoise" : returningAfterMeat ? "investigateMeatReturn" : searching ? "investigate" : "patrol";
    if (monster.mode !== nextMode) {
      monster.mode = nextMode;
      monster.targetKey = "";
      monster.repathIn = 0;
      if (nextMode === "patrol") {
        monster.patrolTarget = null;
        monster.memoryTarget = null;
      }
    }

    if (nextMode === "patrol") {
      if (monster.guardTarget && !findGuardTarget(monster.guardTarget)) {
        clearGuardPatrol();
        monster.guardCooldown = Math.max(monster.guardCooldown, 6);
      }
      if (monster.guardTarget) {
        monster.guardPatrolTimer = Math.max(0, monster.guardPatrolTimer - seconds);
        if (monster.guardPatrolTimer <= 0) {
          clearGuardPatrol();
          monster.guardCooldown = Math.max(monster.guardCooldown, 7);
          showToast("怪物离开了物品附近", 1200);
        }
      }
      const reachedPatrolTarget = monster.patrolTarget && Math.hypot(
        monster.x - (monster.patrolTarget.x + 0.5),
        monster.y - (monster.patrolTarget.y + 0.5),
      ) < 0.08;
      if (!monster.patrolTarget) {
        monster.patrolTarget = choosePatrolTarget();
      } else if (reachedPatrolTarget && monster.guardTarget && monster.guardPatrolTargets?.length > 1) {
        monster.guardPatrolIndex = (monster.guardPatrolIndex + 1) % monster.guardPatrolTargets.length;
        monster.patrolTarget = monster.guardPatrolTargets[monster.guardPatrolIndex];
      } else if (reachedPatrolTarget) {
        monster.patrolTarget = choosePatrolTarget();
      }
    } else if (nextMode === "investigate") {
      const reachedMemoryTarget = monster.memoryTarget && Math.hypot(
        monster.x - (monster.memoryTarget.x + 0.5),
        monster.y - (monster.memoryTarget.y + 0.5),
      ) < 0.08;
      if (reachedMemoryTarget) {
        const nextMemoryTarget = chooseMemoryTarget(monster, monster.lastDirection, Boolean(monster.iqProfile.advancedMemory));
        if (nextMemoryTarget.x === current.x && nextMemoryTarget.y === current.y) {
          monster.memoryTimer = 0;
        } else {
          monster.memoryTarget = nextMemoryTarget;
        }
      }
    }

    const approximateChase = !proximityLocked && monster.sense === "perception" && monster.iqProfile.perceptionStyle !== "precise";
    const target = nextMode === "fakeLag" || nextMode === "eatMeat" || nextMode === "inspectCollectible" ? null
      : nextMode === "fakeout" ? monster.fakeoutTarget
      : nextMode === "chase"
        ? approximateChase
          ? { x: Math.floor(monster.lastSeen.x), y: Math.floor(monster.lastSeen.y) }
          : { x: Math.floor(player.x), y: Math.floor(player.y) }
        : nextMode === "investigateCollectible" ? monster.collectibleNoiseTarget
        : nextMode === "investigateMeat" ? { x: Math.floor(activeMeatBait.x), y: Math.floor(activeMeatBait.y) }
        : nextMode === "investigateMeatReturn" ? monster.meatReturnTarget
        : nextMode === "investigate" ? monster.memoryTarget
          : nextMode === "investigateNoise" ? monster.lastNoiseTarget : monster.patrolTarget;
    if (!target) {
      if (monsterTouchesPlayer()) finishGame(false);
      return;
    }
    const targetKey = `${target.x},${target.y}`;
    const tileKey = `${current.x},${current.y}`;
    monster.repathIn -= seconds;
    if (monster.repathIn <= 0 || monster.targetKey !== targetKey || monster.tileKey !== tileKey) {
      monster.path = findMonsterPath(current, target);
      monster.pathIndex = monster.path.length > 1 ? 1 : 0;
      monster.targetKey = targetKey;
      monster.tileKey = tileKey;
      monster.repathIn = 0.28;
    }

    const next = monster.path[monster.pathIndex];
    if (next) {
      const targetX = next.x + 0.5;
      const targetY = next.y + 0.5;
      const dx = targetX - monster.x;
      const dy = targetY - monster.y;
      const distance = Math.hypot(dx, dy);
      const movementSpeed = nextMode === "chase" || nextMode === "fakeout" || nextMode === "investigateCollectible" || nextMode === "investigateMeat" || nextMode === "investigateMeatReturn" ? monsterRunSpeed()
        : nextMode === "investigate" ? monster.lastSeenSpeed : monsterWalkSpeed();
      const step = movementSpeed * seconds;
      if (distance > 0.001) {
        monster.faceX = dx / distance;
        monster.faceY = dy / distance;
      }
      if (distance <= step) {
        monster.x = targetX;
        monster.y = targetY;
        monster.pathIndex += 1;
      } else if (distance > 0) {
        monster.x += (dx / distance) * step;
        monster.y += (dy / distance) * step;
      }
    }

    if (monsterTouchesPlayer()) finishGame(false);
  }

  function finishGame(success, cause = "monster") {
    if (gameOver || (!success && playerInvulnerable)) return;
    const injuryDeath = cause === "headBleed" || cause === "hypoxia";
    if (fatalCondition && !injuryDeath && !success) return;
    lastRoundSucceeded = success;
    if (!success) {
      playerDeaths += 1;
      try { window.sessionStorage?.setItem("mazePlayerDeaths", String(playerDeaths)); } catch (_) {}
    }
    clearPlayerDialogue();
    gameOver = true;
    resetTouchInput();
    document.querySelector("#mobileControls").hidden = true;
    stopShredderSound();
    stopEntranceDoorSound();
    if (statusOpen) toggleStatus(false);
    stopLowAirTinnitus();
    canvas.style.filter = "";
    if (injuryAudioFilter && audioContext) injuryAudioFilter.frequency.setTargetAtTime(18000, audioContext.currentTime, .12);
    stopTinnitus();
    document.querySelector("#ventScareOverlay").hidden = true;
    document.querySelector("#ventStruggle").hidden = true;
    document.querySelector("#actionProgress").hidden = true;
    stopGiantWormMovementSound();
    ui.wormEntryWarning.hidden = true;
    if (teleporterAimActive) cancelTeleporterAim(false);
    resultEyebrow.textContent = success ? "MISSION COMPLETE" : "RUN ENDED";
    resultTitle.textContent = success ? "全部回收" : injuryDeath ? "玩家死亡" : "被怪物抓住了";
    resultCopy.textContent = success ? "所有蓝色遗物都已送达出口。" : cause === "headBleed" ? "头部重伤导致失血死亡。" : cause === "hypoxia" ? "严重缺氧导致死亡。" : cause === "vent" ? "你没能挣脱，被通风口里的怪物拖走了。" : cause === "worm" ? "巨型蠕虫追上了你；利用柱子绕行，争取把它缠住并拉开距离。" : "怪物追上了你，试着利用走廊和奔跑拉开距离。";
    const retryCheckpoint = inputMode === "mobile" && !success ? readMobileCheckpoint() : null;
    playAgainLabel.textContent = retryCheckpoint ? `从第 ${retryCheckpoint.level} 层存档点重试` : success ? "再开一局" : "再试一次";
    if (success || injuryDeath) {
      ui.result.hidden = false;
      ui.scare.hidden = true;
      ui.wormScare.hidden = true;
      document.querySelector("#fatalOverlay").hidden = true;
      canvas.style.filter = "";
      if (success) showToast("全部遗物已送达", 1800);
    } else {
      ui.result.hidden = true;
      const wormCaughtPlayer = cause === "worm";
      const ventCaughtPlayer = cause === "vent";
      ui.scare.hidden = wormCaughtPlayer || ventCaughtPlayer;
      ui.wormScare.hidden = !wormCaughtPlayer;
      if (ventCaughtPlayer) {
        const overlay = document.querySelector("#ventScareOverlay");
        overlay.hidden = false;
        overlay.classList.remove("active");
        void overlay.offsetWidth;
        overlay.classList.add("active");
      }
      playScareAmbience(cause);
      clearTimeout(scareTimeout);
      scareTimeout = setTimeout(() => {
        stopScareAmbience();
        ui.scare.hidden = true;
        ui.wormScare.hidden = true;
        document.querySelector("#ventScareOverlay").hidden = true;
        if (gameOver) ui.result.hidden = false;
      }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 150 : wormCaughtPlayer ? 2650 : 2250);
    }
  }

  function updateHud() {
    ui.delivered.textContent = `${delivered} / ${collectibles}`;
    ui.progress.style.width = `${collectibles ? (delivered / collectibles) * 100 : 0}%`;
    ui.inventoryCount.textContent = `${inventory.length} / 2`;
    ui.slots.forEach((slot, index) => {
      const carried = handItem(index);
      const filled = Boolean(carried);
      const drill = carried?.type === "drill" && findInventoryEntity(carried);
      const label = filled ? inventoryLabel(carried, drill) : "空";
      slot.classList.toggle("filled", filled);
      slot.classList.toggle("selected", index === selectedInventorySlot);
      slot.dataset.type = carried?.type || "";
      if (drill) slot.dataset.durability = drill.durability;
      else delete slot.dataset.durability;
      slot.setAttribute("aria-label", "物品栏第" + (index + 1) + "格，" + label + (index === selectedInventorySlot ? "，当前选中" : ""));
      slot.title = filled
        ? `${label}：${ITEM_HINTS[carried.type] || ""}${carried.type === "keycard" ? "" : `${ITEM_HINTS[carried.type] ? "，" : ""}${keyLabel("drop")} 放下`}`
        : `物品栏第 ${index + 1} 格 · 空`;
    });
    const mobileSelectedItem = handItem(selectedInventorySlot);
    const mobileThrowingMeat = inputMode === "mobile" && mobileSelectedItem?.type === "meat";
    ui.mobileDropButton.classList.toggle("is-throwing", mobileThrowingMeat);
    ui.mobileDropButton.setAttribute("aria-label", mobileThrowingMeat ? "投掷选中肉块" : "放下选中物品");
    ui.mobileDropButton.title = mobileThrowingMeat ? "投掷肉块" : "放下选中物品";
    ui.mobileDropButton.querySelector("span").textContent = mobileThrowingMeat ? "扔肉" : "放下";
    const percent = Math.round(stamina * 100);
    ui.staminaFill.style.width = `${percent}%`;
    ui.staminaText.textContent = `${percent}%`;
    ui.staminaTrack.classList.toggle("exhausted", stamina < 0.25);
    if (infiniteStamina) ui.staminaState.textContent = "无限体力";
    else if (stamina >= 0.99) ui.staminaState.textContent = "准备就绪";
    else if (sprinting) ui.staminaState.textContent = "奔跑中";
    else if (sprintLocked) ui.staminaState.textContent = inputMode === "mobile" ? "松开奔跑键恢复" : `松开 ${keyLabel("sprint")} 恢复`;
    else ui.staminaState.textContent = "恢复中 · 6 秒回满";
  }

  function updateSoundMeter(level) {
    const hearingActive = monster?.sense === "hearing";
    ui.soundPanel.hidden = !hearingActive;
    ui.soundBars.forEach((bar, index) => bar.classList.toggle("active", hearingActive && level > index));
    ui.soundLevelText.textContent = level === 0 ? "安静" : `${level} 格`;
  }

  function showToast(message, duration = 1500) {
    ui.toast.textContent = message;
    ui.toast.classList.add("visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => ui.toast.classList.remove("visible"), duration);
  }

  function reportCheat(message) {
    ui.cheatFeedback.textContent = message;
    showToast(message, 1400);
  }

  function updateCheatMenuLabels() {
    ui.cheatInvulnerableLabel.textContent = `${playerInvulnerable ? "关闭" : "开启"}玩家无敌模式`;
    ui.cheatNoclipLabel.textContent = `${playerNoClip ? "关闭" : "开启"}玩家穿墙模式`;
    ui.cheatMonsterLabel.textContent = `${monsterDisabled ? "恢复" : "删除"}普通怪物`;
    ui.cheatWormLabel.textContent = `${wormDisabled ? "恢复" : "删除"}蠕虫`;
    ui.cheatStaminaLabel.textContent = `${infiniteStamina ? "关闭" : "启动"}无限体力`;
    ui.cheatCoordinatesLabel.textContent = `${showCheatCoordinates ? "关闭" : "开启"}怪物与蠕虫位置显示`;
    ui.cheatLevelTarget.value = String(world?.level ?? levelNumber);
    ui.cheatSpeedValue.textContent = `${playerSpeedMultiplier.toFixed(2)}×`;
    ui.cheatHealthControls.forEach((control) => {
      const part = control.dataset.healthPart;
      const value = Math.round(bodyHealth[part] ?? 100);
      control.value = String(value);
      control.parentElement.querySelector("output").textContent = `${value}%`;
    });
  }

  function resetCheatState() {
    cheatMenuOpen = false;
    cheatReturnToPause = false;
    playerInvulnerable = false;
    playerNoClip = false;
    playerSpeedMultiplier = 1;
    monsterDisabled = false;
    wormDisabled = false;
    infiniteStamina = false;
    showCheatCoordinates = false;
    cheatCoordinatesTimer = 0;
    ui.cheatOverlay.hidden = true;
    ui.cheatCoordinates.hidden = true;
    ui.cheatFeedback.textContent = "选择一项操作；再次按 Shift + H 或 Esc 关闭菜单。";
    updateCheatMenuLabels();
  }

  function toggleCheatMenu(open = !cheatMenuOpen) {
    if (open) {
      if (!world || gameOver || teleporterAimActive) return;
      cheatReturnToPause = gamePaused;
      cheatMenuOpen = true;
      stopTinnitus();
      stopLowAirTinnitus();
      stopShredderSound();
      stopEntranceDoorSound();
      keys.clear();
      sprinting = false;
      stopGiantWormMovementSound();
      updateCheatMenuLabels();
      ui.cheatOverlay.hidden = false;
      ui.closeCheatMenu.focus();
      updateHud();
      return;
    }
    if (!cheatMenuOpen) return;
    cheatMenuOpen = false;
    if (fatalCondition?.kind === "hypoxia" && !gamePaused) startTinnitus();
    ui.cheatOverlay.hidden = true;
    if (cheatReturnToPause && gamePaused) ui.resumePauseButton.focus();
    else canvas.focus();
    cheatReturnToPause = false;
    updateHud();
  }

  function addCheatItem(type) {
    if (!world || gameOver) return;
    if (inventory.length >= 2) {
      reportCheat("物品栏已满，先清空或放下一件物品");
      return;
    }
    if (freeHand() === undefined) {
      reportCheat("没有可以使用的手");
      return;
    }
    const floorX = Math.floor(player.x);
    const floorY = Math.floor(player.y);
    let item;
    if (type === "collectible") {
      item = world.items.find((entry) => !entry.found);
      if (item) {
        item.found = true;
      } else {
        if (collectibles >= MAX_LEVEL_COLLECTIBLES) {
          reportCheat("本层水晶已达到 9 个上限");
          return;
        }
        const id = world.items.reduce((highest, entry) => Math.max(highest, entry.id), -1) + 1;
        item = { id, x: floorX, y: floorY, found: true };
        world.items.push(item);
        collectibles += 1;
      }
      exitReady = true;
    } else if (type === "teleporter") {
      const id = world.teleporters.reduce((highest, entry) => Math.max(highest, entry.id), -1) + 1;
      item = { id, x: floorX, y: floorY, found: true };
      world.teleporters.push(item);
    } else if (type === "meat") {
      const id = world.meat.reduce((highest, entry) => Math.max(highest, entry.id), -1) + 1;
      item = { id, x: floorX, y: floorY, state: "held", pickupAfter: 0 };
      world.meat.push(item);
    } else if (type === "trap") {
      const id = world.traps.reduce((highest, entry) => Math.max(highest, entry.id), -1) + 1;
      item = { id, x: floorX, y: floorY, state: "held", timer: 0 };
      world.traps.push(item);
    } else if (type === "bandage" || type === "drill") {
      const list = inventoryEntities(type, world);
      const id = list.reduce((highest, entry) => Math.max(highest, entry.id), -1) + 1;
      item = { id, x: floorX, y: floorY, found: true };
      if (type === "drill") item.durability = DRILL_USES;
      list.push(item);
    } else {
      return;
    }
    inventory.push({ type, id: item.id, hand: freeHand() });
    selectedInventorySlot = inventory.at(-1).hand;
    playChime([880, 1174.66], 0.07);
    reportCheat(`作弊：获得${ITEM_NAMES[type]}`);
    updateHud();
  }

  function clearCheatInventory() {
    for (const carried of inventory) {
      const item = findInventoryEntity(carried);
      if (!item) continue;
      item.x = Math.floor(player.x);
      item.y = Math.floor(player.y);
      item.dropTileKey = `${item.x},${item.y}`;
      if (carried.type === "meat") item.state = "bait";
      else if (carried.type === "trap") {
        item.state = "ground";
        item.timer = 0;
      } else item.found = false;
    }
    inventory = inventory.filter((item) => item.type === "keycard");
    selectedInventorySlot = 0;
    blockedNoticeItem = null;
    updateHud();
    reportCheat("物品栏已清空，携带物品放在脚下");
  }

  function applyCheat(action) {
    if (!world || gameOver) return;
    if (["teleporter", "meat", "trap", "collectible", "bandage", "drill"].includes(action)) {
      addCheatItem(action);
      return;
    }
    if (action === "invulnerable") {
      playerInvulnerable = !playerInvulnerable;
      reportCheat(`玩家无敌模式${playerInvulnerable ? "已开启" : "已关闭"}`);
    } else if (action === "noclip") {
      playerNoClip = !playerNoClip;
      reportCheat(`玩家穿墙模式${playerNoClip ? "已开启" : "已关闭"}`);
    } else if (action === "speedUp") {
      playerSpeedMultiplier *= 1.25;
      reportCheat(`玩家速度倍率：${playerSpeedMultiplier.toFixed(2)}×`);
    } else if (action === "speedDown") {
      playerSpeedMultiplier /= 1.25;
      reportCheat(`玩家速度倍率：${playerSpeedMultiplier.toFixed(2)}×`);
    } else if (action === "speedReset") {
      playerSpeedMultiplier = 1;
      reportCheat("玩家速度已恢复");
    } else if (action === "monster") {
      monsterDisabled = !monsterDisabled;
      if (monsterDisabled) {
        ui.threatText.textContent = "普通怪物已移除";
        ui.threatStatus.classList.remove("alerted");
        ui.threatStatus.classList.remove("searching");
      }
      reportCheat(`普通怪物${monsterDisabled ? "已移除" : "已恢复"}`);
    } else if (action === "worm") {
      wormDisabled = !wormDisabled;
      if (wormDisabled) stopGiantWormMovementSound();
      reportCheat(`巨型蠕虫${wormDisabled ? "已移除" : "已恢复"}`);
    } else if (action === "clearInventory") {
      clearCheatInventory();
      return;
    } else if (action === "stamina") {
      infiniteStamina = !infiniteStamina;
      if (infiniteStamina) {
        stamina = 1;
        sprintLocked = false;
      }
      reportCheat(`无限体力${infiniteStamina ? "已启动" : "已关闭"}`);
    } else if (action === "coordinates") {
      showCheatCoordinates = !showCheatCoordinates;
      ui.cheatCoordinates.hidden = !showCheatCoordinates;
      cheatCoordinatesTimer = 0;
      reportCheat(`怪物与蠕虫位置显示${showCheatCoordinates ? "已开启" : "已关闭"}`);
    } else if (action === "jumpLevel") {
      const targetLevel = Number(ui.cheatLevelTarget.value);
      if (!Number.isInteger(targetLevel) || targetLevel < 1 || targetLevel > 99) {
        reportCheat("请输入 1 到 99 之间的关卡编号");
        return;
      }
      startRound(targetLevel);
      showToast(`已跳转到第 ${targetLevel} 层`, 1800);
      return;
    }
    updateCheatMenuLabels();
    updateHud();
  }

  function updateCheatCoordinates(seconds) {
    if (!showCheatCoordinates || !world) return;
    cheatCoordinatesTimer -= seconds;
    if (cheatCoordinatesTimer > 0) return;
    cheatCoordinatesTimer = 0.15;
    ui.cheatMonsterPosition.textContent = `${monsterDisabled ? "已移除 · " : ""}X ${monster.x.toFixed(1)} / Y ${monster.y.toFixed(1)}`;
    const wormHead = giantWorm.segments[0];
    const wormModeNames = { dormant: "盘踞", wait: "等待", charge: "冲撞", chase: "追击", search: "丢失目标·搜索", return: "返房" };
    const wormState = wormDisabled ? "已移除 · " : `${wormModeNames[giantWorm.mode] || giantWorm.mode} · `;
    ui.cheatWormPosition.textContent = !wormHead || (giantWorm.offLevel && !wormDisabled)
      ? "不在当前层"
      : `${wormState}X ${wormHead.x.toFixed(1)} / Y ${wormHead.y.toFixed(1)}`;
  }

  function updateWormEntryWarning() {
    if (!giantWorm || wormDisabled || !giantWorm.active || !roundActive || gameOver
      || gamePaused || cheatMenuOpen || teleporterAimActive
      || !giantWorm.entryWarningPending || giantWorm.offLevel
      || !["charge", "chase", "search"].includes(giantWorm.mode) || giantWorm.trappedTimer > 0) {
      ui.wormEntryWarning.hidden = true;
      return;
    }
    const bounds = world.mainMazeBounds;
    const head = giantWorm.segments[0];
    const headInMainMaze = head.x >= bounds.x && head.x < bounds.x + bounds.width
      && head.y >= bounds.y && head.y < bounds.y + bounds.height;
    if (headInMainMaze) {
      giantWorm.entryWarningPending = false;
      ui.wormEntryWarning.hidden = true;
      return;
    }
    // Keep the warning visible while the worm recalculates its route.
    if (!giantWorm.path.length) {
      ui.wormEntryWarningText.textContent = "蠕虫正在接近主迷宫";
      ui.wormEntryWarning.hidden = false;
      return;
    }

    let distanceToEntry = 0;
    let previous = head;
    let entryFound = false;
    for (let index = giantWorm.pathIndex; index < giantWorm.path.length; index += 1) {
      const waypoint = giantWorm.path[index];
      const point = { x: waypoint.x + 0.5, y: waypoint.y + 0.5 };
      distanceToEntry += Math.hypot(point.x - previous.x, point.y - previous.y);
      previous = point;
      if (point.x >= bounds.x && point.x < bounds.x + bounds.width
        && point.y >= bounds.y && point.y < bounds.y + bounds.height) {
        entryFound = true;
        break;
      }
    }
    if (!entryFound) {
      ui.wormEntryWarningText.textContent = "蠕虫正在接近主迷宫";
      ui.wormEntryWarning.hidden = false;
      return;
    }
    const entrySpeed = GIANT_WORM_SPEED * (giantWorm.mode === "charge" ? 1.3 : 1);
    // The head's front reaches the maze before its center reaches the first tile's center.
    const secondsToEntry = Math.max(0, distanceToEntry - GIANT_WORM_WIDTH * 0.6 - 0.5) / entrySpeed;
    if (secondsToEntry <= 0) {
      ui.wormEntryWarning.hidden = true;
      return;
    }
    const countdown = Math.max(1, Math.ceil(secondsToEntry));
    ui.wormEntryWarningText.textContent = `蠕虫将在 ${countdown} 秒后进入主迷宫`;
    ui.wormEntryWarning.hidden = false;
  }

  function updateGraphicsQualityHint() {
    if (!ui.graphicsQualityHint || !ui.graphicsQualitySelect) return;
    ui.graphicsQualitySelect.value = mobileGraphicsSetting;
    const currentLabel = MOBILE_GRAPHICS_PRESETS[activeGraphicsLevel].label;
    ui.graphicsQualityHint.textContent = mobileGraphicsSetting === "auto"
      ? `自动模式 · 当前${currentLabel}；会根据设备性能和运行帧率调整。`
      : `手动模式 · 当前${currentLabel}。`;
  }

  function setMobileGraphicsSetting(setting) {
    if (setting !== "auto" && !MOBILE_GRAPHICS_PRESETS[setting]) return;
    mobileGraphicsSetting = setting;
    const nextLevel = setting === "auto" ? detectInitialMobileGraphicsLevel() : setting;
    autoGraphicsElapsedMs = 0;
    autoGraphicsFrameCount = 0;
    autoGraphicsSlowWindows = 0;
    autoGraphicsFastWindows = 0;
    autoGraphicsCooldownMs = 0;
    try { window.localStorage?.setItem(MOBILE_GRAPHICS_SETTING_KEY, setting); } catch (_) {}
    if (nextLevel !== activeGraphicsLevel) {
      activeGraphicsLevel = nextLevel;
      resizeCanvas();
    }
    updateGraphicsQualityHint();
  }

  function monitorAutomaticGraphics(frameDeltaMs) {
    if (inputMode !== "mobile" || mobileGraphicsSetting !== "auto" || !roundActive
      || gamePaused || cheatMenuOpen || teleporterAimActive || document.hidden) return;
    if (!Number.isFinite(frameDeltaMs) || frameDeltaMs <= 0 || frameDeltaMs > 1500) {
      autoGraphicsElapsedMs = 0;
      autoGraphicsFrameCount = 0;
      return;
    }
    autoGraphicsElapsedMs += frameDeltaMs;
    autoGraphicsFrameCount += 1;
    if (autoGraphicsElapsedMs < 4000) return;

    const sampleMs = autoGraphicsElapsedMs;
    const averageFps = autoGraphicsFrameCount * 1000 / sampleMs;
    autoGraphicsElapsedMs = 0;
    autoGraphicsFrameCount = 0;
    if (autoGraphicsCooldownMs > 0) {
      autoGraphicsCooldownMs = Math.max(0, autoGraphicsCooldownMs - sampleMs);
      autoGraphicsSlowWindows = 0;
      autoGraphicsFastWindows = 0;
      return;
    }

    if (averageFps < 30) {
      autoGraphicsSlowWindows += 1;
      autoGraphicsFastWindows = 0;
    } else if (averageFps > 55) {
      autoGraphicsFastWindows += 1;
      autoGraphicsSlowWindows = 0;
    } else {
      autoGraphicsSlowWindows = 0;
      autoGraphicsFastWindows = 0;
    }

    let nextLevel = activeGraphicsLevel;
    if (autoGraphicsSlowWindows >= 2 && activeGraphicsLevel !== "low") {
      nextLevel = activeGraphicsLevel === "high" ? "medium" : "low";
    } else if (autoGraphicsFastWindows >= 3 && activeGraphicsLevel !== "high") {
      nextLevel = activeGraphicsLevel === "low" ? "medium" : "high";
    }
    if (nextLevel === activeGraphicsLevel) return;

    activeGraphicsLevel = nextLevel;
    autoGraphicsSlowWindows = 0;
    autoGraphicsFastWindows = 0;
    autoGraphicsCooldownMs = 10000;
    resizeCanvas();
    updateGraphicsQualityHint();
    if (!gamePaused) showToast(`手机画质已自动调整为${MOBILE_GRAPHICS_PRESETS[nextLevel].label}`, 1800);
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const devicePixelRatio = window.devicePixelRatio || 1;
    const renderScale = inputMode === "mobile" ? MOBILE_GRAPHICS_PRESETS[activeGraphicsLevel].renderScale : 2;
    const dpr = Math.min(devicePixelRatio, renderScale);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    view.width = rect.width;
    view.height = rect.height;
    view.dpr = dpr;
    view.tile = Math.max(1, Math.min(rect.width / 24, rect.height / 16));
    view.left = 0;
    view.top = 0;
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else {
        showToast("当前浏览器不支持游戏全屏，可尝试 F11", 2200);
      }
    } catch (_) {
      showToast("无法进入全屏，可尝试浏览器的 F11 全屏", 2200);
    }
  }

  function updateFullscreenUI() {
    const active = Boolean(document.fullscreenElement);
    const button = document.querySelector("#fullscreenButton");
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", active ? "退出全屏" : "进入全屏");
    button.title = active ? "退出全屏（F）" : "进入全屏（F）";
    document.querySelector("#fullscreenLabel").textContent = active ? "退出全屏" : "全屏";
    resizeCanvas();
    if (world) draw();
  }

  function roundedRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
  }

  function getVisibleMazeLevels() {
    return levelConnection ? [levelConnection.previous, levelConnection.next] : [world];
  }

  function getMazeAtWorldCell(x, y) {
    if (!levelConnection) return world;
    return getLevelCell(levelConnection.previous, x, y) >= 0 ? levelConnection.previous : levelConnection.next;
  }

  function getWorldTextureIndex(x, y, salt, count) {
    const map = getMazeAtWorldCell(x, y);
    return getTextureVariationIndex(x - map.textureOriginX, y - map.textureOriginY, salt, count);
  }

  function applyLevelTilePalette(map, x, y, tile, isWall) {
    if (map?.level !== 2) return;
    if (isWall) {
      ctx.save();
      ctx.globalCompositeOperation = "saturation";
      ctx.fillStyle = "#808080";
      ctx.fillRect(x, y, tile, tile);
      ctx.restore();
      ctx.fillStyle = "rgba(164,169,171,.18)";
    } else {
      ctx.fillStyle = "rgba(3,5,8,.68)";
    }
    ctx.fillRect(x, y, tile, tile);
  }

  function drawLevelGuide() {
    if (world?.level !== 3 || world.guidePath?.length < 2) return;
    const tile = view.tile;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(world.guidePath[0].x * tile, world.guidePath[0].y * tile);
    for (let index = 1; index < world.guidePath.length; index += 1) {
      ctx.lineTo(world.guidePath[index].x * tile, world.guidePath[index].y * tile);
    }
    const width = Math.max(1.5, tile * .19);
    ctx.strokeStyle = "rgba(52,37,4,.8)";
    ctx.lineWidth = width + Math.max(1, tile * .06);
    ctx.stroke();
    ctx.strokeStyle = "#ffda32";
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }

  function withMazeRenderState(map, drawContent) {
    const activeWorld = world;
    const activeMonster = monster;
    const activeWorm = giantWorm;
    world = map;
    monster = map.monster;
    giantWorm = map.giantWorm;
    try {
      drawContent();
    } finally {
      world = activeWorld;
      monster = activeMonster;
      giantWorm = activeWorm;
    }
  }

  function drawMazeObjects(map) {
    for (const stain of map.bloodStains) {
      ctx.fillStyle = "rgba(105, 4, 13, .82)";
      ctx.beginPath();
      ctx.arc(stain.x * view.tile, stain.y * view.tile, stain.radius * view.tile, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!(levelConnection && map === levelConnection.next)) {
      if (map.startDoor.firstEntrance) drawEntranceDoor(map.startDoor);
      else if (map.startDoor.sealed) drawSlidingDoor(map.startDoor);
      else drawDoor(map.startDoor.x, map.startDoor.y, "entrance", map.startDoor.width, map.startDoor.height);
    }
    drawDoor(map.exit.x, map.exit.y, "exit", map.exit.width, map.exit.height, map);
    drawSlidingDoor(map.nextDoor);
    drawSlidingDoorReader(map.nextDoor);
    for (const vent of map.vents) {
      ctx.save();
      ctx.translate(vent.x * view.tile, vent.y * view.tile);
      ctx.rotate(Math.atan2(vent.dy, vent.dx) + Math.PI / 2);
      if (ventSprite.complete && ventSprite.naturalWidth) ctx.drawImage(ventSprite, -view.tile * .6, -view.tile * .18, view.tile * 1.2, view.tile * .36);
      else { ctx.fillStyle = "#343d40"; ctx.fillRect(-view.tile * .6, -view.tile * .12, view.tile * 1.2, view.tile * .24); }
      ctx.restore();
      if (ventGrab?.vent === vent || vent.retreatTimer > 0) drawVentMonster(vent);
    }
    for (const item of map.drills) if (!item.found && drillSprite.naturalWidth) {
      const size = view.tile * .95;
      ctx.drawImage(drillSprite, (item.x + .025) * view.tile, (item.y + .025) * view.tile, size, size);
    }
    for (const item of map.bandages) if (!item.found) {
      if (bandageSprite.complete && bandageSprite.naturalWidth) {
        const scale = Math.min(view.tile * .85 / bandageSprite.naturalWidth, view.tile * .85 / bandageSprite.naturalHeight);
        const width = bandageSprite.naturalWidth * scale, height = bandageSprite.naturalHeight * scale;
        ctx.drawImage(bandageSprite, (item.x + .5) * view.tile - width / 2, (item.y + .5) * view.tile - height / 2, width, height);
      }
      else { ctx.fillStyle = "#eeeeee"; ctx.fillRect((item.x+.2)*view.tile, (item.y+.2)*view.tile, view.tile*.6, view.tile*.6); }
    }
    for (const item of map.items) if (!item.found) drawCollectible(item);
    for (const item of map.teleporters) if (!item.found) drawTeleporter(item);
    for (const item of map.meat) if (item.state !== "held" && item.state !== "eaten") drawMeat(item);
    for (const item of map.traps) if (item.state !== "held") drawTrap(item);
  }

  function drawVentMonster(vent) {
    const tile = view.tile;
    const active = ventGrab?.vent === vent;
    const amount = active ? Math.min(1, ventGrab.elapsed / .22) : Math.max(0, vent.retreatTimer / VENT_RETREAT_SECONDS);
    const targetX = player.x;
    const targetY = player.y;
    const baseX = vent.x - vent.dx * .2;
    const baseY = vent.y - vent.dy * .2;
    const targetDistance = Math.hypot(targetX - baseX, targetY - baseY);
    const forwardX = targetDistance > .001 ? (targetX - baseX) / targetDistance : -vent.dx;
    const forwardY = targetDistance > .001 ? (targetY - baseY) / targetDistance : -vent.dy;
    const sideX = -forwardY, sideY = forwardX;
    const phase = active ? ventGrab.shakePhase : vent.retreatShakePhase || 0;
    const shake = Math.sin(phase) * tile * .065 * amount;
    const centerX = (baseX + forwardX * .45 * amount) * tile + sideX * shake;
    const centerY = (baseY + forwardY * .45 * amount) * tile + sideY * shake;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(Math.atan2(forwardY, forwardX) - Math.PI / 2 + Math.sin(phase) * .055 * amount);
    if (ventTorsoSprite.complete && ventTorsoSprite.naturalWidth) {
      const scale = Math.min(tile * 1.5 / ventTorsoSprite.naturalWidth, tile * 1.7 / ventTorsoSprite.naturalHeight);
      const width = ventTorsoSprite.naturalWidth * scale, height = ventTorsoSprite.naturalHeight * scale;
      ctx.drawImage(ventTorsoSprite, -width / 2, -height / 2, width, height);
    } else { ctx.fillStyle = "#644435"; ctx.beginPath(); ctx.arc(0, 0, tile * .38, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    for (const side of [-1, 1]) {
      const armShake = Math.sin(phase + side * .7) * tile * .12 * amount;
      const shoulderX = centerX + sideX * side * tile * .48;
      const shoulderY = centerY + sideY * side * tile * .48;
      const endX = (baseX + (targetX - baseX) * amount) * tile + sideX * (side * tile * .32 + armShake);
      const endY = (baseY + (targetY - baseY) * amount) * tile + sideY * (side * tile * .32 + armShake);
      const dx = endX - shoulderX, dy = endY - shoulderY;
      const length = Math.max(tile * .8 * amount, Math.hypot(dx, dy));
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
      if (side < 0) ctx.scale(-1, 1);
      ctx.strokeStyle = "#3f291f";
      ctx.lineWidth = tile * .28;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(tile * .32, length * .45, 0, length);
      ctx.stroke();
      ctx.strokeStyle = "#95634b";
      ctx.lineWidth = tile * .18;
      ctx.stroke();
      if (ventArmSprite.complete && ventArmSprite.naturalWidth) ctx.drawImage(ventArmSprite, -tile * .55, 0, tile * 1.1, length);
      ctx.restore();
    }
  }

  function drawTeleporterTerrain(cols, rows, tile) {
    // Terrain stays fixed while aiming. One pixel per cell keeps zoom and pan cheap.
    if (!teleporterTerrain) {
      teleporterTerrain = document.createElement("canvas");
      teleporterTerrain.width = cols;
      teleporterTerrain.height = rows;
      const terrain = teleporterTerrain.getContext("2d");
      const image = terrain.createImageData(cols, rows);
      const pixels = image.data;
      for (let y = 0; y < rows; y += 1) {
        const row = world.grid[y];
        for (let x = 0; x < cols; x += 1) {
          if (row[x] < 0) continue;
          const wall = row[x] === 1;
          const i = (y * cols + x) * 4;
          pixels[i] = wall ? 186 : 67;
          pixels[i + 1] = wall ? 194 : 76;
          pixels[i + 2] = wall ? 196 : 80;
          pixels[i + 3] = 255;
        }
      }
      terrain.putImageData(image, 0, 0);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(teleporterTerrain, 0, 0, cols * tile, rows * tile);
    ctx.restore();
  }

  function draw() {
    if (!world || !view.width || !view.height) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.fillStyle = "#808a8c";
    ctx.fillRect(0, 0, view.width, view.height);

    // Keep mobile terrain on backing-store pixel boundaries to stop subpixel texture shimmer.
    const pixelSnapCamera = inputMode === "mobile" && !teleporterAimActive;
    const requestedTile = teleporterAimActive
      ? Math.min(view.width / getWorldCols(), view.height / getWorldRows()) * 0.94 * teleporterAimZoom
      : Math.max(1, Math.min(view.width / 24, view.height / 16));
    const tile = pixelSnapCamera
      ? Math.max(1 / view.dpr, Math.round(requestedTile * view.dpr) / view.dpr)
      : requestedTile;
    view.tile = tile;
    const centeredLeft = view.width / 2 - player.x * tile;
    const centeredTop = view.height / 2 - player.y * tile;
    const mapWidth = getWorldCols() * tile;
    const mapHeight = getWorldRows() * tile;
    const centeredAimLeft = (view.width - mapWidth) / 2;
    const centeredAimTop = (view.height - mapHeight) / 2;
    const rawLeft = teleporterAimActive
      ? Math.max(Math.min(0, view.width - mapWidth), Math.min(Math.max(0, view.width - mapWidth), centeredAimLeft + teleporterAimPanX))
      : centeredLeft;
    const rawTop = teleporterAimActive
      ? Math.max(Math.min(0, view.height - mapHeight), Math.min(Math.max(0, view.height - mapHeight), centeredAimTop + teleporterAimPanY))
      : centeredTop;
    const left = pixelSnapCamera ? Math.round(rawLeft * view.dpr) / view.dpr : rawLeft;
    const top = pixelSnapCamera ? Math.round(rawTop * view.dpr) / view.dpr : rawTop;
    view.left = left;
    view.top = top;
    ctx.save();
    ctx.translate(left, top);
    const minX = Math.max(0, Math.floor(-left / tile) - 1);
    const maxX = Math.min(getWorldCols(), Math.ceil((view.width - left) / tile) + 1);
    const minY = Math.max(0, Math.floor(-top / tile) - 1);
    const maxY = Math.min(getWorldRows(), Math.ceil((view.height - top) / tile) + 1);
    const visibleMaps = getVisibleMazeLevels();
    if (teleporterAimActive && visibleMaps.some(map => map.level === 3)) {
      drawTeleporterTerrain(getWorldCols(), getWorldRows(), tile);
    } else {
      drawTexturedTerrain(minX, maxX, minY, maxY, tile);
    }

    const visibleFloorCells = teleporterAimActive ? null : getPlayerVisibleFloorCells(minX, maxX - 1, minY, maxY - 1);
    if (visibleFloorCells) {
      checkPlayerSeesMonster(visibleFloorCells);
      checkPlayerSeesCrystals();
      for (const map of visibleMaps) withMazeRenderState(map, drawMainMapPillars);
      drawWallOcclusionShadows(visibleFloorCells, minX, maxX, minY, maxY);
    }
    for (const map of visibleMaps) withMazeRenderState(map, drawLevelGuide);
    drawSceneObjects(visibleMaps, tile, visibleFloorCells);
    ctx.restore();
    drawScreenEffects(tile);
  }

  function drawTexturedTerrain(minX, maxX, minY, maxY, tile) {
    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        const px = x * tile;
        const py = y * tile;
        if (world.grid[y][x] < 0) continue;
        if (world.grid[y][x] === 1) {
          const textureIndex = getWorldTextureIndex(x, y, 0x13579bdf, wallTextureSprites.length);
          const texture = wallTextureSprites[textureIndex];
          if (texture.complete && texture.naturalWidth > 0) {
            ctx.drawImage(getMobileTerrainTexture(texture), px, py, tile, tile);
          } else {
            ctx.fillStyle = "#c0c3c4";
            ctx.fillRect(px, py, tile, tile);
          }
          applyLevelTilePalette(getMazeAtWorldCell(x, y), px, py, tile, true);
          ctx.fillStyle = "rgba(255,255,255,.12)";
          ctx.fillRect(px, py, tile, Math.max(1, tile * .025));
          ctx.fillRect(px, py, Math.max(1, tile * .025), tile);
          ctx.fillStyle = "rgba(20,25,27,.12)";
          ctx.fillRect(px, py + tile - Math.max(1, tile * .035), tile, Math.max(1, tile * .035));
          ctx.strokeStyle = "rgba(32,38,40,.20)";
          ctx.lineWidth = Math.max(.6, tile * .018);
          ctx.strokeRect(px + .5, py + .5, tile - 1, tile - 1);
        } else {
          const textureIndex = getWorldTextureIndex(x, y, 0x2468ace0, floorTextureSprites.length);
          const texture = floorTextureSprites[textureIndex];
          if (texture.complete && texture.naturalWidth > 0) {
            ctx.drawImage(getMobileTerrainTexture(texture), px, py, tile, tile);
          } else {
            ctx.fillStyle = "#707274";
            ctx.fillRect(px, py, tile, tile);
          }
          applyLevelTilePalette(getMazeAtWorldCell(x, y), px, py, tile, false);
          ctx.fillStyle = "rgba(8,11,12,.08)";
          ctx.fillRect(px, py + tile - Math.max(1, tile * .035), tile, Math.max(1, tile * .035));
          ctx.strokeStyle = "rgba(24,29,31,.12)";
          ctx.lineWidth = Math.max(.45, tile * .012);
          ctx.strokeRect(px + tile * .025, py + tile * .025, tile * .95, tile * .95);
        }
      }
    }
  }

  function drawSceneObjects(visibleMaps, tile, visibleFloorCells) {
    for (const map of visibleMaps) drawMazeObjects(map);
    if (!teleporterAimActive && handItem(selectedInventorySlot)?.type === "drill" && handAvailable(selectedInventorySlot)) {
      ctx.save();
      ctx.strokeStyle = "#ffd259";
      ctx.lineWidth = Math.max(1.5, tile * .055);
      ctx.setLineDash([tile * .15, tile * .075]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = Math.floor(player.x) + dx, y = Math.floor(player.y) + dy;
        if (isDrillableWall(x, y)) ctx.strokeRect((x + .05) * tile, (y + .05) * tile, tile * .9, tile * .9);
      }
      ctx.restore();
    }
    if (teleporterAimActive) {
      if (!monsterDisabled) drawMonsterRangeIndicator();
      for (const map of visibleMaps) withMazeRenderState(map, drawGiantWorm);
    } else {
      ctx.save();
      clipToPlayerVisibleFloor(visibleFloorCells, tile);
      for (const map of visibleMaps) withMazeRenderState(map, () => { drawGiantWorm(); drawMonster(); });
      ctx.restore();
    }
    for (const map of visibleMaps) {
      for (const item of map.traps) if (item.state === "triggered") drawTrap(item);
    }
    drawPlayer();
  }

  function drawScreenEffects(tile) {
    const vignette = ctx.createRadialGradient(view.width / 2, view.height / 2, Math.min(view.width, view.height) * .22, view.width / 2, view.height / 2, Math.max(view.width, view.height) * .72);
    vignette.addColorStop(0, "rgba(248,250,245,.01)");
    vignette.addColorStop(1, "rgba(29,39,40,.13)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, view.width, view.height);
    if (!teleporterAimActive && headVisionSeverity > .001) {
      const severity = Math.max(0, Math.min(1, headVisionSeverity));
      const tremble = (Math.sin(animationTime * 11) + .5 * Math.sin(animationTime * 17)) * .09 * severity;
      const radius = tile * (12 - severity * 9 + tremble);
      const centerX = view.width / 2 + Math.sin(animationTime * 9) * tile * .06 * severity;
      const centerY = view.height / 2 + Math.sin(animationTime * 13) * tile * .06 * severity;
      const tunnel = ctx.createRadialGradient(centerX, centerY, radius * .55, centerX, centerY, radius);
      tunnel.addColorStop(0, "rgba(3,5,5,0)");
      tunnel.addColorStop(1, `rgba(3,5,5,${.97 * Math.min(1, severity * 4)})`);
      ctx.fillStyle = tunnel;
      ctx.fillRect(0, 0, view.width, view.height);
    }
    if (teleporterAimActive) drawTeleporterAimOverlay();
  }

  function getPlayerVisibleFloorCells(minX, maxX, minY, maxY) {
    const cells = [];
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        if (world.grid[y]?.[x] !== 0) continue;
        if (playerHasLineOfSightToCell(x, y)) cells.push({ x, y });
      }
    }
    return cells;
  }

  function checkPlayerSeesMonster(visibleCells) {
    if (!roundActive || gameOver || gamePaused || cheatMenuOpen || statusOpen || monsterDisabled || monsterSpottedThisLevel
      || !monster || monster.wormStunActive || monster.wormDismemberment) return;
    const screenX = view.left + monster.x * view.tile, screenY = view.top + monster.y * view.tile;
    if (screenX < 0 || screenX > view.width || screenY < 0 || screenY > view.height) return;
    const x = Math.floor(monster.x), y = Math.floor(monster.y);
    if (!visibleCells.some((cell) => cell.x === x && cell.y === y)) return;
    monsterSpottedThisLevel = true;
    monsterEverSeen = true;
    try { window.sessionStorage?.setItem("mazeMonsterSeen", "1"); } catch (_) {}
    const returning = levelNumber > 1 || playerDeaths > 0;
    if (returning && Math.random() >= .2) return;
    const lines = returning
      ? ["怎么又是这个怪物？", "又来", "妈妈妈妈你不要吸烟啊！我好害怕！"]
      : ["什么？！", "哪来的怪物？？？", "何意味？", "这是什么东西？", "？！怪物物怪！？"];
    sayPlayerLine(lines[randInt(0, lines.length - 1)], false, "monster");
  }

  function noticeCrystal(item) {
    if (item.seenByPlayer) return;
    item.seenByPlayer = true;
    crystalSeenCount += 1;
    if ((speechCooldowns.crystal || 0) > 0 || Math.random() >= .8) return;
    const lines = ["这个嘛？", "我想我应该把这个闪亮亮的东西带走..."];
    if (crystalSeenCount >= 3) lines.push("又一块……还差多少？");
    const line = lines[randInt(0, lines.length - 1)];
    if (line === "又一块……还差多少？") item.pendingCrystalPickupLine = true;
    else {
      speechCooldowns.crystal = 10;
      sayPlayerLine(line, false, "crystal");
    }
  }

  function speakCrystalPickup(item) {
    if (!item.pendingCrystalPickupLine) return;
    item.pendingCrystalPickupLine = false;
    if (crystalSeenCount < 3 || (speechCooldowns.crystal || 0) > 0) return;
    speechCooldowns.crystal = 10;
    sayPlayerLine("又一块……还差多少？", false, "crystal");
  }

  function canPlayerSeeCrystal(item) {
    if (!roundActive || gameOver || gamePaused || cheatMenuOpen || statusOpen || !world) return;
    if (world.startDoor.firstEntrance && player.y - PLAYER_RADIUS < world.startDoor.y + world.startDoor.height) return;
    const x = view.left + (item.x + .5) * view.tile, y = view.top + (item.y + .5) * view.tile;
    return x >= 0 && x <= view.width && y >= 0 && y <= view.height
      && world.grid[item.y]?.[item.x] === 0 && playerHasLineOfSightToCell(item.x, item.y);
  }

  function checkPlayerSeesCrystals() {
    for (const item of world.items) {
      if (item.found || item.seenByPlayer) continue;
      if (canPlayerSeeCrystal(item)) noticeCrystal(item);
    }
  }

  function playerHasLineOfSightToCell(targetX, targetY) {
    let cellX = Math.floor(player.x);
    let cellY = Math.floor(player.y);
    if (cellX === targetX && cellY === targetY) return true;

    const targetCenterX = targetX + .5;
    const targetCenterY = targetY + .5;
    const dx = targetCenterX - player.x;
    const dy = targetCenterY - player.y;
    const stepX = Math.sign(dx);
    const stepY = Math.sign(dy);
    const deltaX = stepX === 0 ? Infinity : Math.abs(1 / dx);
    const deltaY = stepY === 0 ? Infinity : Math.abs(1 / dy);
    let maxX = stepX === 0 ? Infinity : ((stepX > 0 ? cellX + 1 : cellX) - player.x) / dx;
    let maxY = stepY === 0 ? Infinity : ((stepY > 0 ? cellY + 1 : cellY) - player.y) / dy;
    const isBlocked = (x, y) => world.grid[y]?.[x] !== 0;
    const maxSteps = Math.abs(targetX - cellX) + Math.abs(targetY - cellY) + 4;

    for (let step = 0; step < maxSteps; step += 1) {
      if (Math.abs(maxX - maxY) < 1e-9) {
        if (isBlocked(cellX + stepX, cellY) || isBlocked(cellX, cellY + stepY)) return false;
        cellX += stepX;
        cellY += stepY;
        maxX += deltaX;
        maxY += deltaY;
      } else if (maxX < maxY) {
        cellX += stepX;
        maxX += deltaX;
      } else {
        cellY += stepY;
        maxY += deltaY;
      }
      if (cellX === targetX && cellY === targetY) return true;
      if (isBlocked(cellX, cellY)) return false;
    }
    return false;
  }

  function clipToPlayerVisibleFloor(cells, tile) {
    ctx.beginPath();
    for (const cell of cells) ctx.rect(cell.x * tile, cell.y * tile, tile, tile);
    ctx.clip();
  }

  function drawWallOcclusionShadows(visibleFloorCells, minX, maxX, minY, maxY) {
    const tile = view.tile;
    const visibleKeys = new Set(visibleFloorCells.map(({ x, y }) => `${x},${y}`));
    const maskWidth = Math.max(1, Math.ceil(view.width));
    const maskHeight = Math.max(1, Math.ceil(view.height));
    if (!wallShadowMaskCanvas) {
      wallShadowMaskCanvas = document.createElement("canvas");
    }
    if (wallShadowMaskCanvas.width !== maskWidth || wallShadowMaskCanvas.height !== maskHeight) {
      wallShadowMaskCanvas.width = maskWidth;
      wallShadowMaskCanvas.height = maskHeight;
    }
    const maskCtx = wallShadowMaskCanvas.getContext("2d");
    maskCtx.clearRect(0, 0, maskWidth, maskHeight);
    maskCtx.save();
    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        if (world.grid[y]?.[x] !== 0 || visibleKeys.has(`${x},${y}`)) continue;
        maskCtx.fillStyle = "rgba(0,0,0,.72)";
        maskCtx.fillRect(x * tile + view.left, y * tile + view.top, tile, tile);
      }
    }
    maskCtx.restore();

    ctx.save();
    ctx.beginPath();
    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        if (world.grid[y]?.[x] === 0) ctx.rect(x * tile, y * tile, tile, tile);
      }
    }
    ctx.clip();
    ctx.drawImage(wallShadowMaskCanvas, -view.left, -view.top);
    ctx.restore();
  }

  function drawMonsterRangeIndicator() {
    const tile = view.tile;
    const roughCenterX = Math.max(4, Math.min(getWorldCols() - 4, Math.floor(monster.x / 8) * 8 + 4));
    const roughCenterY = Math.max(4, Math.min(getWorldRows() - 4, Math.floor(monster.y / 8) * 8 + 4));
    const centerX = roughCenterX * tile;
    const centerY = roughCenterY * tile;
    const radius = 8 * tile;
    ctx.save();
    ctx.fillStyle = "rgba(198,35,49,.075)";
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(224,48,61,.9)";
    ctx.lineWidth = Math.max(1.4, tile * 0.075);
    ctx.setLineDash([Math.max(3, tile * 0.34), Math.max(2, tile * 0.2)]);
    ctx.shadowColor = "rgba(226,40,58,.38)";
    ctx.shadowBlur = Math.max(5, tile * 0.42);
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    const label = "怪物在圈内";
    ctx.font = `600 ${Math.max(9, Math.min(13, tile * 0.72))}px sans-serif`;
    const labelWidth = ctx.measureText(label).width + 14;
    const labelHeight = Math.max(22, tile * 1.55);
    roundedRect(centerX - labelWidth / 2, centerY - labelHeight / 2, labelWidth, labelHeight, labelHeight / 2);
    ctx.fillStyle = "rgba(48,13,18,.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(242,96,104,.68)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#ffd4d2";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, centerX, centerY);
    ctx.restore();
  }

  function drawTeleporterAimOverlay() {
    const target = getTeleporterTarget();
    const pointer = teleporterAimPointer;
    const color = target?.valid ? "#83f4db" : "#ff706e";
    if (pointer) {
      ctx.save();
      if (target && target.x >= 0 && target.x < getWorldCols() && target.y >= 0 && target.y < getWorldRows()) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(view.left + target.x * view.tile + 1, view.top + target.y * view.tile + 1, view.tile - 2, view.tile - 2);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pointer.x - 11, pointer.y);
      ctx.lineTo(pointer.x + 11, pointer.y);
      ctx.moveTo(pointer.x, pointer.y - 11);
      ctx.lineTo(pointer.x, pointer.y + 11);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    const label = inputMode === "mobile" ? "游戏已暂停 · 拖动地图 · 点击地面传送" : "游戏已暂停 · 滚轮缩放 · 右键拖动 · 左键传送 · Esc 取消";
    ctx.font = `600 ${inputMode === "mobile" ? 11 : 13}px sans-serif`;
    const labelWidth = ctx.measureText(label).width + 28;
    roundedRect((view.width - labelWidth) / 2, 14, labelWidth, 34, 9);
    ctx.fillStyle = "rgba(12,22,23,.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(131,244,219,.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#e5f6ef";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, view.width / 2, 31);
    ctx.restore();
  }

  function drawSlidingDoor(door) {
    const tile = view.tile;
    const panel = getSlidingDoorPanelBounds(door);
    const verticalDoor = door.side === "west" || door.side === "east";
    const panelX = panel.x * tile;
    const panelY = panel.y * tile;
    const panelRectWidth = panel.width * tile;
    const panelRectHeight = panel.height * tile;
    const progress = door.state === "opening" || door.state === "closing"
      ? door.animationProgress
      : door.open ? 1 : 0;
    ctx.save();
    // Keep a floor under the thin panel instead of exposing the old, thicker wall tiles.
    for (let row = door.y; row < door.y + door.height; row += 1) {
      for (let col = door.x; col < door.x + door.width; col += 1) {
        const texture = floorTextureSprites[getWorldTextureIndex(col, row, 0x2468ace0, floorTextureSprites.length)];
        if (texture.complete && texture.naturalWidth > 0) ctx.drawImage(texture, col * tile, row * tile, tile, tile);
        else {
          ctx.fillStyle = "#707274";
          ctx.fillRect(col * tile, row * tile, tile, tile);
        }
        applyLevelTilePalette(world, col * tile, row * tile, tile, false);
      }
    }
    ctx.strokeStyle = "#26383b";
    ctx.lineWidth = Math.max(1.5, tile * .16);
    ctx.strokeRect(panelX + ctx.lineWidth / 2, panelY + ctx.lineWidth / 2, panelRectWidth - ctx.lineWidth, panelRectHeight - ctx.lineWidth);
    ctx.strokeStyle = door.state === "open" || door.state === "closing" ? "rgba(85,244,213,.82)" : "rgba(185,222,218,.68)";
    ctx.lineWidth = Math.max(1, tile * .035);
    ctx.strokeRect(panelX + tile * .1, panelY + tile * .1, panelRectWidth - tile * .2, panelRectHeight - tile * .2);

    const panelWidth = verticalDoor ? panelRectHeight : panelRectWidth;
    const panelHeight = verticalDoor ? panelRectWidth : panelRectHeight;
    ctx.save();
    ctx.translate(panelX + panelRectWidth / 2, panelY + panelRectHeight / 2);
    if (verticalDoor) ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.rect(-panelWidth / 2, -panelHeight / 2, panelWidth, panelHeight);
    ctx.clip();
    if (slidingDoorSprite.complete && slidingDoorSprite.naturalWidth > 0) {
      const sourceWidth = slidingDoorSprite.naturalWidth;
      const sourceHeight = slidingDoorSprite.naturalHeight;
      const halfWidth = sourceWidth / 2;
      ctx.drawImage(
        slidingDoorSprite,
        0, 0, halfWidth, sourceHeight,
        -panelWidth / 2 - progress * panelWidth / 2, -panelHeight / 2,
        panelWidth / 2, panelHeight,
      );
      ctx.drawImage(
        slidingDoorSprite,
        halfWidth, 0, halfWidth, sourceHeight,
        progress * panelWidth / 2, -panelHeight / 2,
        panelWidth / 2, panelHeight,
      );
    } else {
      ctx.fillStyle = "#334347";
      ctx.fillRect(-panelWidth / 2 - progress * panelWidth / 2, -panelHeight / 2, panelWidth / 2, panelHeight);
      ctx.fillRect(progress * panelWidth / 2, -panelHeight / 2, panelWidth / 2, panelHeight);
    }
    ctx.restore();
    ctx.restore();
  }

  function drawSlidingDoorReader(door) {
    const reader = door.reader;
    if (!reader) return;
    const tile = view.tile;
    const x = reader.x * tile;
    const y = reader.y * tile;
    const width = reader.width * tile;
    const height = reader.height * tile;
    const vertical = door.side === "west" || door.side === "east";
    const length = vertical ? height : width;
    const depth = vertical ? width : height;
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    if (door.side === "west") ctx.rotate(-Math.PI / 2);
    else if (door.side === "south") ctx.rotate(Math.PI);
    else if (door.side === "east") ctx.rotate(Math.PI / 2);
    // The rear edge touches the wall; only the horizontal top cap projects into the corridor.
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#10181b";
    ctx.fillRect(-length / 2, -depth / 2 - tile * .015, length, tile * .035);
    if (accessReaderSprite.complete && accessReaderSprite.naturalWidth > 0) {
      const source = ACCESS_READER_SPRITE_CONTENT;
      ctx.drawImage(accessReaderSprite, source.x, source.y, source.width, source.height,
        -length / 2, -depth / 2, length, depth);
    } else {
      const metal = ctx.createLinearGradient(0, -depth / 2, 0, depth / 2);
      metal.addColorStop(0, "#737d80");
      metal.addColorStop(.28, "#384346");
      metal.addColorStop(1, "#242f32");
      ctx.fillStyle = metal;
      ctx.fillRect(-length / 2, -depth / 2, length, depth);
      ctx.fillStyle = "#55f4d5";
      ctx.fillRect(length * .32, -depth * .12, depth * .24, depth * .24);
    }
    ctx.restore();
  }

  function drawEntranceDoor(door) {
    const tile = view.tile, width = door.width * tile, height = tile * .46;
    const x = door.x * tile, y = door.y * tile;
    const progress = Math.max(0, Math.min(1, door.animationProgress));
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip();
    if (entranceDoorSprite.complete && entranceDoorSprite.naturalWidth > 0) {
      ctx.drawImage(entranceDoorSprite, 100, 240, 985, 280,
        x - progress * width / 2, y, width / 2, height);
      ctx.drawImage(entranceDoorSprite, 1085, 240, 985, 280,
        x + width / 2 + progress * width / 2, y, width / 2, height);
    } else {
      ctx.fillStyle = "#506265";
      ctx.fillRect(x - progress * width / 2, y, width / 2, height);
      ctx.fillRect(x + width / 2 + progress * width / 2, y, width / 2, height);
    }
    ctx.restore();
  }

  function drawDoor(x, y, type, width = 1, height = 1, map = world) {
    const tile = view.tile;
    const doorWidth = width * tile;
    const doorHeight = height * tile;
    const centerX = (x + width / 2) * tile;
    const centerY = (y + height / 2) * tile;
    const isExit = type === "exit";
    if (!isExit && entranceDoorSprite.complete && entranceDoorSprite.naturalWidth > 0) {
      ctx.drawImage(entranceDoorSprite, 100, 240, 1970, 280,
        centerX - doorWidth / 2, y * tile, doorWidth, tile * .46);
      return;
    }
    if (isExit && crystalShredderSprite.complete && crystalShredderSprite.naturalWidth > 0) {
      const machineWidth = doorWidth * .98, machineHeight = machineWidth * 2 / 3;
      const active = map.shredderTimer > 0;
      const shakeX = active ? Math.sin(animationTime * 43) * tile * .025 : 0;
      const shakeY = active ? Math.cos(animationTime * 37) * tile * .018 : 0;
      ctx.save();
      ctx.translate(centerX + shakeX, centerY + shakeY);
      ctx.drawImage(crystalShredderSprite, -machineWidth / 2, -machineHeight / 2, machineWidth, machineHeight);
      if (active) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-machineWidth * .195, -machineHeight * .17, machineWidth * .39, machineHeight * .34);
        ctx.clip();
        ctx.lineWidth = Math.max(1, tile * .035);
        for (let row = 0; row < 2; row += 1) {
          const shift = ((animationTime * (row ? -1 : 1) * tile * .9) % (tile * .17));
          ctx.strokeStyle = row ? "rgba(179,209,214,.55)" : "rgba(130,224,255,.6)";
          for (let ix = -8; ix <= 8; ix += 1) {
            const px = ix * tile * .17 + shift;
            ctx.beginPath();
            ctx.moveTo(px, row ? 0 : -machineHeight * .16);
            ctx.lineTo(px + tile * .08, row ? machineHeight * .16 : 0);
            ctx.stroke();
          }
        }
        ctx.restore();
        ctx.fillStyle = `rgba(115,235,255,${.45 + .45 * Math.abs(Math.sin(animationTime * 12))})`;
        ctx.beginPath(); ctx.arc(machineWidth * .33, -machineHeight * .03, tile * .045, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }
    ctx.save();
    const accent = isExit ? "#d8bb82" : "#9bc6c5";
    ctx.shadowColor = isExit ? "rgba(216,187,130,.50)" : "rgba(155,198,197,.38)";
    ctx.shadowBlur = tile * .65;
    ctx.fillStyle = isExit ? "rgba(216,187,130,.15)" : "rgba(155,198,197,.12)";
    roundedRect(centerX - doorWidth * .43, centerY - doorHeight * .43, doorWidth * .86, doorHeight * .86, tile * .12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(11,17,19,.74)";
    roundedRect(centerX - doorWidth * .32, centerY - doorHeight * .34, doorWidth * .64, doorHeight * .62, tile * .08);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1, tile * .045);
    ctx.strokeRect(centerX - doorWidth * .36, centerY - doorHeight * .37, doorWidth * .72, doorHeight * .72);
    ctx.fillStyle = accent;
    ctx.fillRect(centerX - doorWidth * .30, centerY + doorHeight * .19, doorWidth * .60, Math.max(1.4, tile * .055));
    ctx.fillStyle = "rgba(224,232,223,.48)";
    ctx.fillRect(centerX - doorWidth * .23, centerY - doorHeight * .17, doorWidth * .46, Math.max(1, tile * .025));
    ctx.restore();
  }

  function drawCollectible(item) {
    const tile = view.tile;
    const cx = (item.x + .5) * tile;
    const cy = (item.y + .5) * tile;
    if (collectibleSprite.complete && collectibleSprite.naturalWidth > 0) {
      const height = tile * 0.72;
      const width = height * collectibleSprite.naturalWidth / collectibleSprite.naturalHeight;
      ctx.save();
      ctx.shadowColor = "rgba(62,165,255,.76)";
      ctx.shadowBlur = tile * 0.34;
      ctx.drawImage(collectibleSprite, cx - width / 2, cy - height / 2, width, height);
      ctx.restore();
      return;
    }
    const size = tile * .34;
    ctx.save();
    ctx.shadowColor = "rgba(62,165,229,.82)";
    ctx.shadowBlur = tile * .65;
    ctx.fillStyle = "rgba(54,154,220,.18)";
    roundedRect(cx - size * .85, cy - size * .85, size * 1.7, size * 1.7, tile * .11);
    ctx.fill();
    ctx.shadowBlur = tile * .25;
    const gradient = ctx.createLinearGradient(cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2);
    gradient.addColorStop(0, "#b1ecff");
    gradient.addColorStop(.45, "#59c2f1");
    gradient.addColorStop(1, "#3287d0");
    ctx.fillStyle = gradient;
    roundedRect(cx - size / 2, cy - size / 2, size, size, tile * .07);
    ctx.fill();
    ctx.strokeStyle = "rgba(228,248,255,.75)";
    ctx.lineWidth = Math.max(.7, tile * .035);
    ctx.stroke();
    ctx.restore();
  }

  function drawTeleporter(item) {
    const tile = view.tile;
    const cx = (item.x + 0.5) * tile;
    const cy = (item.y + 0.5) * tile;
    if (teleporterSprite.complete && teleporterSprite.naturalWidth > 0) {
      const width = tile * 0.82;
      const height = width * teleporterSprite.naturalHeight / teleporterSprite.naturalWidth;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.12);
      ctx.shadowColor = "rgba(39,120,137,.42)";
      ctx.shadowBlur = tile * 0.2;
      ctx.drawImage(teleporterSprite, -width / 2, -height / 2, width, height);
      ctx.restore();
      return;
    }
    const width = tile * 0.78;
    const height = tile * 0.54;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.12);
    ctx.shadowColor = "rgba(39,120,137,.4)";
    ctx.shadowBlur = tile * 0.22;
    const plate = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
    plate.addColorStop(0, "#edf2ef");
    plate.addColorStop(0.45, "#9ba8a8");
    plate.addColorStop(1, "#526064");
    ctx.fillStyle = plate;
    roundedRect(-width / 2, -height / 2, width, height, tile * 0.08);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(34,48,51,.8)";
    ctx.lineWidth = Math.max(1, tile * 0.035);
    ctx.stroke();
    ctx.strokeStyle = "#4bd0cc";
    ctx.lineWidth = Math.max(0.8, tile * 0.025);
    ctx.beginPath();
    ctx.moveTo(-width * 0.33, -height * 0.2);
    ctx.lineTo(-width * 0.1, -height * 0.2);
    ctx.lineTo(-width * 0.1, height * 0.12);
    ctx.lineTo(width * 0.12, height * 0.12);
    ctx.lineTo(width * 0.12, -height * 0.2);
    ctx.lineTo(width * 0.33, -height * 0.2);
    ctx.moveTo(-width * 0.33, height * 0.27);
    ctx.lineTo(-width * 0.2, height * 0.27);
    ctx.lineTo(-width * 0.2, height * 0.08);
    ctx.stroke();
    ctx.fillStyle = "#39484a";
    for (const [x, y] of [[-0.38, -0.32], [0.38, -0.32], [-0.38, 0.32], [0.38, 0.32]]) {
      ctx.beginPath();
      ctx.arc(x * width, y * height, Math.max(0.8, tile * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMeat(item) {
    const tile = view.tile;
    const airborne = item.state === "thrown";
    const cx = (item.x + (airborne ? 0 : 0.5)) * tile;
    const cy = (item.y + (airborne ? 0 : 0.5)) * tile;
    const eating = item.state === "eating";
    const eatenProgress = eating ? 1 - monster.eatingMeatTimer / MONSTER_EAT_SECONDS : 0;
    const bitePulse = eating ? 1 + Math.sin(animationTime * 15) * 0.08 : 1;
    const size = tile * (airborne ? 0.27 : 0.24) * (eating ? Math.max(0.12, 1 - eatenProgress * 0.78) * bitePulse : 1);
    ctx.save();
    if (eating) ctx.globalAlpha = 1 - eatenProgress * 0.35;
    if (airborne) {
      ctx.fillStyle = "rgba(30,22,22,.22)";
      ctx.beginPath();
      ctx.ellipse(item.targetX * tile, item.targetY * tile, size * 0.9, size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = item.state === "bait" ? "rgba(215,42,49,.58)" : "rgba(215,42,49,.36)";
    ctx.shadowBlur = tile * (item.state === "bait" ? 0.3 : 0.18);
    if (meatSprite.complete && meatSprite.naturalWidth > 0) {
      const width = size * 2;
      const height = width * meatSprite.naturalHeight / meatSprite.naturalWidth;
      ctx.drawImage(meatSprite, cx - width / 2, cy - height / 2, width, height);
    } else {
      const flesh = ctx.createRadialGradient(cx - size * 0.3, cy - size * 0.35, size * 0.08, cx, cy, size);
      flesh.addColorStop(0, "#ff8a78");
      flesh.addColorStop(0.45, "#ce3942");
      flesh.addColorStop(1, "#741d2a");
      ctx.fillStyle = flesh;
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.82, cy + size * 0.08);
      ctx.bezierCurveTo(cx - size * 0.9, cy - size * 0.52, cx - size * 0.28, cy - size * 0.78, cx - size * 0.02, cy - size * 0.48);
      ctx.bezierCurveTo(cx + size * 0.28, cy - size * 0.92, cx + size * 0.78, cy - size * 0.45, cx + size * 0.7, cy - size * 0.02);
      ctx.bezierCurveTo(cx + size * 0.98, cy + size * 0.4, cx + size * 0.4, cy + size * 0.72, cx + size * 0.04, cy + size * 0.48);
      ctx.bezierCurveTo(cx - size * 0.32, cy + size * 0.84, cx - size * 0.9, cy + size * 0.55, cx - size * 0.82, cy + size * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,183,158,.75)";
      ctx.lineWidth = Math.max(0.7, tile * 0.025);
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.42, cy - size * 0.15);
      ctx.quadraticCurveTo(cx - size * 0.12, cy - size * 0.52, cx + size * 0.25, cy - size * 0.38);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    if (item.state === "bait") {
      ctx.strokeStyle = "rgba(181,75,57,.52)";
      ctx.lineWidth = Math.max(0.8, tile * 0.02);
      for (let strand = 0; strand < 2; strand += 1) {
        const sway = Math.sin(animationTime * 1.6 + strand * 1.7 + item.id) * tile * 0.07;
        const offsetX = (strand - 0.5) * tile * 0.1;
        ctx.beginPath();
        ctx.moveTo(cx + offsetX, cy - size * 0.5);
        ctx.bezierCurveTo(cx + offsetX + sway, cy - size - tile * 0.14, cx + offsetX - sway, cy - size - tile * 0.3, cx + offsetX + sway * 0.4, cy - size - tile * 0.42);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawTrap(item) {
    const tile = view.tile;
    const cx = (item.x + 0.5) * tile;
    const cy = (item.y + 0.5) * tile;
    const spent = item.state === "spent";
    const triggered = item.state === "triggered";
    const pulse = triggered ? 0.82 + Math.sin(animationTime * 18) * 0.18 : 1;
    const sprite = item.state === "armed" ? trapOpenSprite : trapClosedSprite;
    if (sprite.complete && sprite.naturalWidth > 0) {
      const width = tile * 0.72;
      const height = width * sprite.naturalHeight / sprite.naturalWidth;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = spent ? 0.42 : 1;
      ctx.shadowColor = triggered ? `rgba(227,55,45,${0.5 + pulse * 0.22})` : "rgba(188,204,202,.4)";
      ctx.shadowBlur = tile * (triggered ? 0.3 : 0.16);
      ctx.drawImage(sprite, -width / 2, -height / 2, width, height);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = spent ? 0.42 : 1;
    ctx.shadowColor = triggered ? "rgba(227,55,45,.72)" : "rgba(188,204,202,.48)";
    ctx.shadowBlur = tile * (triggered ? 0.42 : 0.2);
    ctx.fillStyle = "#354347";
    roundedRect(-tile * 0.36, -tile * 0.25, tile * 0.72, tile * 0.5, tile * 0.08);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = triggered ? `rgba(255,91,72,${pulse})` : "#d2dfd9";
    ctx.lineWidth = Math.max(1, tile * 0.09);
    ctx.lineCap = "round";
    ctx.beginPath();
    if (spent) {
      ctx.moveTo(-tile * 0.24, -tile * 0.18);
      ctx.lineTo(tile * 0.24, tile * 0.18);
      ctx.moveTo(tile * 0.24, -tile * 0.18);
      ctx.lineTo(-tile * 0.24, tile * 0.18);
    } else {
      ctx.arc(0, 0, tile * 0.25, Math.PI * 1.08, Math.PI * 1.92);
      ctx.moveTo(-tile * 0.23, -tile * 0.12);
      ctx.lineTo(-tile * 0.34, -tile * 0.25);
      ctx.moveTo(tile * 0.23, -tile * 0.12);
      ctx.lineTo(tile * 0.34, -tile * 0.25);
    }
    ctx.stroke();
    ctx.fillStyle = triggered ? "#ff5b48" : "#edcf8b";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.2, tile * 0.075), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const tile = view.tile;
    const cx = player.x * tile;
    const cy = player.y * tile;
    const radius = tile * PLAYER_VISIBLE_RADIUS;
    ctx.save();
    if (sprinting) {
      ctx.strokeStyle = "rgba(232,205,139,.62)";
      ctx.lineWidth = Math.max(1, tile * .045);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.55, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.shadowColor = sprinting ? "rgba(238,202,126,.75)" : "rgba(194,224,200,.66)";
    ctx.shadowBlur = tile * .62;
    const gradient = ctx.createRadialGradient(cx - radius * .35, cy - radius * .45, radius * .08, cx, cy, radius * 1.25);
    gradient.addColorStop(0, "#f5f0dc");
    gradient.addColorStop(.52, sprinting ? "#dbbf7d" : "#b8d9bd");
    gradient.addColorStop(1, sprinting ? "#89734e" : "#668a72");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    const angle = Math.atan2(player.faceY, player.faceX);
    ctx.fillStyle = "#26372f";
    ctx.beginPath();
    ctx.arc(cx + Math.cos(angle) * radius * .45, cy + Math.sin(angle) * radius * .45, Math.max(1, radius * .17), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGiantWorm() {
    if (wormDisabled || !giantWorm || giantWorm.offLevel || giantWorm.segments.length < 2) return;
    const tile = view.tile;
    const segments = giantWorm.segments;
    const toCanvas = (point) => ({ x: point.x * tile, y: point.y * tile });
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    const tail = toCanvas(segments[segments.length - 1]);
    ctx.moveTo(tail.x, tail.y);
    for (let index = segments.length - 2; index >= 0; index -= 1) {
      const point = toCanvas(segments[index]);
      ctx.lineTo(point.x, point.y);
    }
    ctx.strokeStyle = "rgba(39,5,17,.92)";
    ctx.lineWidth = tile * (GIANT_WORM_WIDTH + 0.06);
    ctx.stroke();
    ctx.strokeStyle = "#48101b";
    ctx.lineWidth = tile * GIANT_WORM_WIDTH;
    ctx.stroke();

    const head = segments[0];
    const next = segments[1];
    const faceX = giantWorm.active ? giantWorm.faceX : head.x - next.x;
    const faceY = giantWorm.active ? giantWorm.faceY : head.y - next.y;
    const tailTip = segments[segments.length - 1];
    const tailBefore = segments[segments.length - 2];
    const tailAngle = Math.atan2(tailTip.y - tailBefore.y, tailTip.x - tailBefore.x);

    if (wormTailSprite.complete && wormTailSprite.naturalWidth > 0) {
      ctx.save();
      const tailEndX = tailTip.x + Math.cos(tailAngle) * GIANT_WORM_WIDTH * 0.5;
      const tailEndY = tailTip.y + Math.sin(tailAngle) * GIANT_WORM_WIDTH * 0.5;
      ctx.translate(tailEndX * tile, tailEndY * tile);
      ctx.rotate(tailAngle);
      ctx.drawImage(wormTailSprite, -tile * 5, -tile * 1.5, tile * 5, tile * 3);
      ctx.restore();
    }

    if (wormBodySprite.complete && wormBodySprite.naturalWidth > 0) {
      for (let index = segments.length - 6; index >= 4; index -= 5) {
        const before = segments[index - 1];
        const after = segments[index + 1];
        const point = segments[index];
        const angle = Math.atan2(after.y - before.y, after.x - before.x);
        ctx.save();
        ctx.translate(point.x * tile, point.y * tile);
        ctx.rotate(angle);
        ctx.drawImage(wormBodySprite, -tile * 2.5, -tile * 1.5, tile * 5, tile * 3);
        ctx.restore();
      }
    }

    ctx.translate(head.x * tile, head.y * tile);
    ctx.rotate(Math.atan2(faceY, faceX));
    if (wormHeadSprite.complete && wormHeadSprite.naturalWidth > 0) {
      ctx.drawImage(wormHeadSprite, -tile * 1.8, -tile * 1.5, tile * 3.6, tile * 3);
    } else {
      ctx.shadowColor = "rgba(212,30,53,.62)";
      ctx.shadowBlur = tile * 0.5;
      const headFlesh = ctx.createLinearGradient(-tile, -tile, tile * 2, tile);
      headFlesh.addColorStop(0, "#d93946");
      headFlesh.addColorStop(0.55, "#941629");
      headFlesh.addColorStop(1, "#4b0d1d");
      ctx.fillStyle = headFlesh;
      ctx.beginPath();
      ctx.ellipse(0, 0, tile * 1.8, tile * 1.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      const maw = ctx.createRadialGradient(tile * 0.35, -tile * 0.1, tile * 0.15, tile * 0.2, 0, tile * 1.7);
      maw.addColorStop(0, "#070107");
      maw.addColorStop(0.62, "#1a020b");
      maw.addColorStop(1, "#4a0819");
      ctx.fillStyle = maw;
      ctx.beginPath();
      ctx.ellipse(tile * 0.08, 0, tile * 1.72, tile * 1.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMainMapPillars() {
    const tile = view.tile;
    for (const pillar of world.pillars) {
      const x = pillar.x * tile;
      const y = pillar.y * tile;
      const width = pillar.width * tile;
      const height = pillar.height * tile;
      ctx.save();
      ctx.fillStyle = "rgba(13,22,24,.36)";
      roundedRect(x + tile * 0.12, y + tile * 0.2, width - tile * 0.12, height - tile * 0.12, tile * 0.16);
      ctx.fill();
      const face = ctx.createLinearGradient(x, y, x + width, y + height);
      face.addColorStop(0, "#9ca9a8");
      face.addColorStop(0.52, "#707f80");
      face.addColorStop(1, "#4b5a5d");
      ctx.fillStyle = face;
      roundedRect(x + tile * 0.06, y + tile * 0.04, width - tile * 0.12, height - tile * 0.12, tile * 0.14);
      ctx.fill();
      ctx.strokeStyle = "rgba(224,235,229,.58)";
      ctx.lineWidth = Math.max(1, tile * 0.05);
      roundedRect(x + tile * 0.16, y + tile * 0.14, width - tile * 0.32, height - tile * 0.32, tile * 0.1);
      ctx.stroke();
      ctx.strokeStyle = "rgba(31,43,46,.58)";
      ctx.lineWidth = Math.max(1, tile * 0.055);
      ctx.beginPath();
      ctx.moveTo(x + width * 0.24, y + height * 0.5);
      ctx.lineTo(x + width * 0.76, y + height * 0.5);
      ctx.stroke();
      ctx.restore();
    }
  }

  function getMonsterSpriteState() {
    const isEating = monster.mode === "eatMeat";
    const isFrozen = ["trapped", "wormStunned", "fakeLag"].includes(monster.mode);
    const isChasing = !isEating && !isFrozen && (monster.alerted || ["chase", "fleeWorm", "investigateMeat", "investigateMeatReturn"].includes(monster.mode));
    const sprite = isEating && monsterEatSprite.complete && monsterEatSprite.naturalWidth > 0
      ? monsterEatSprite
      : isChasing && monsterChaseSprite.complete && monsterChaseSprite.naturalWidth > 0
        ? monsterChaseSprite
        : monsterWalkSprite;
    const frameIndex = isFrozen ? 0 : isEating
      ? Math.min(3, Math.floor(((MONSTER_EAT_SECONDS - monster.eatingMeatTimer) / MONSTER_EAT_SECONDS) * 4))
      : Math.floor(animationTime * (isChasing ? 10.5 : 5.5)) % 4;
    const bob = isFrozen || isEating ? 0 : Math.sin(animationTime * (isChasing ? 22 : 10)) * (isChasing ? 0.035 : 0.018);
    return { sprite, frameIndex, isChasing, bob };
  }

  function drawMonster() {
    if (monsterDisabled || !monster) return;
    if (monster.wormDismemberment) {
      drawWormDismemberedMonster();
      return;
    }
    const tile = view.tile;
    const cx = monster.x * tile;
    const cy = monster.y * tile;
    if (monsterWalkSprite.complete && monsterWalkSprite.naturalWidth > 0) {
      const { sprite, frameIndex, isChasing, bob } = getMonsterSpriteState();
      const frameWidth = sprite.naturalWidth / 2;
      const frameHeight = sprite.naturalHeight / 2;
      const frameX = (frameIndex % 2) * frameWidth;
      const frameY = Math.floor(frameIndex / 2) * frameHeight;
      const angle = Math.atan2(monster.faceY, monster.faceX);
      const spriteWidth = tile * 4.2;
      const spriteHeight = tile * 2.1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.translate(tile * 0.9, bob * tile);
      if (isChasing) ctx.scale(1.06, 0.94);
      if (!monsterCollisionMaskMode) {
        ctx.fillStyle = "rgba(0,0,0,.4)";
        ctx.beginPath();
        ctx.ellipse(-tile * 0.12, tile * 0.17, tile * 1.68, tile * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = "rgba(183,198,208,.64)";
        ctx.shadowBlur = tile * 0.34;
      }
      ctx.drawImage(
        sprite,
        frameX,
        frameY,
        frameWidth,
        frameHeight,
        -spriteWidth / 2,
        -spriteHeight / 2,
        spriteWidth,
        spriteHeight,
      );
      ctx.restore();
      return;
    }
    const eating = monster.mode === "eatMeat";
    const dazed = monster.mode === "wormStunned";
    const phase = monster.mode === "fakeLag" || monster.mode === "trapped" || dazed ? 0 : animationTime * (eating ? 4.4 : monster.mode === "patrol" ? 6 : 11);
    const angle = Math.atan2(monster.faceY, monster.faceX);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(tile * 2, tile * 2);
    const bodyTwitch = eating ? Math.sin(animationTime * 4.2) : 0;
    if (eating) {
      ctx.translate(Math.sin(animationTime * 3.5) * 0.035, Math.sin(animationTime * 4.7 + 0.8) * 0.045);
      ctx.rotate(bodyTwitch * 0.035);
      ctx.scale(1 + bodyTwitch * 0.02, 1 - bodyTwitch * 0.024);
    }

    if (!monsterCollisionMaskMode) {
      ctx.fillStyle = "rgba(0,0,0,.48)";
      ctx.beginPath();
      ctx.ellipse(-0.02, 0.12, 0.62, 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const legMotion = eating ? 0.45 : 1;
    drawMonsterLeg(-0.34, -0.15, -1, phase + Math.PI, legMotion);
    drawMonsterLeg(-0.34, 0.15, 1, phase + Math.PI, legMotion);
    drawMonsterLeg(0.23, -0.15, -1, phase, legMotion);
    drawMonsterLeg(0.23, 0.15, 1, phase, legMotion);

    ctx.shadowColor = "rgba(241,38,54,.75)";
    ctx.shadowBlur = monsterCollisionMaskMode ? 0 : 0.24;
    const flesh = ctx.createLinearGradient(-0.5, -0.38, 0.42, 0.42);
    flesh.addColorStop(0, "#ff6762");
    flesh.addColorStop(0.32, "#c3263a");
    flesh.addColorStop(0.72, "#86182d");
    flesh.addColorStop(1, "#501321");
    ctx.fillStyle = flesh;
    ctx.beginPath();
    ctx.moveTo(-0.5, -0.01);
    ctx.bezierCurveTo(-0.43, -0.19, -0.21, -0.28, 0.02, -0.23);
    ctx.bezierCurveTo(0.28, -0.21, 0.48, -0.12, 0.46, 0.03);
    ctx.bezierCurveTo(0.41, 0.21, 0.13, 0.29, -0.18, 0.23);
    ctx.bezierCurveTo(-0.43, 0.19, -0.55, 0.12, -0.5, -0.01);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "rgba(255,124,116,.58)";
    ctx.lineWidth = 0.035;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-0.34, -0.08);
    ctx.bezierCurveTo(-0.17, -0.19, -0.03, -0.09, 0.1, -0.15);
    ctx.moveTo(-0.29, 0.12);
    ctx.bezierCurveTo(-0.12, 0.04, 0.02, 0.18, 0.22, 0.08);
    ctx.stroke();

    ctx.strokeStyle = "rgba(59,7,20,.55)";
    ctx.lineWidth = 0.022;
    ctx.beginPath();
    ctx.moveTo(-0.42, 0.015);
    ctx.bezierCurveTo(-0.31, -0.045, -0.25, -0.01, -0.17, 0.035);
    ctx.moveTo(-0.31, 0.17);
    ctx.bezierCurveTo(-0.18, 0.12, -0.09, 0.14, -0.015, 0.19);
    ctx.moveTo(-0.08, -0.205);
    ctx.bezierCurveTo(0.015, -0.16, 0.1, -0.18, 0.2, -0.145);
    ctx.moveTo(0.16, 0.22);
    ctx.bezierCurveTo(0.25, 0.17, 0.33, 0.15, 0.41, 0.09);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,132,121,.31)";
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.moveTo(-0.39, 0.045);
    ctx.bezierCurveTo(-0.31, 0.008, -0.25, 0.035, -0.19, 0.07);
    ctx.moveTo(-0.25, 0.2);
    ctx.bezierCurveTo(-0.16, 0.16, -0.1, 0.18, -0.045, 0.205);
    ctx.moveTo(0.205, 0.235);
    ctx.bezierCurveTo(0.28, 0.19, 0.35, 0.175, 0.405, 0.13);
    ctx.stroke();

    drawMonsterNeck();
    drawMonsterHead();
    drawMonsterSpine();
    if (dazed && !monsterCollisionMaskMode) {
      ctx.fillStyle = "rgba(246,217,139,.95)";
      for (let index = 0; index < 3; index += 1) {
        const angle = animationTime * 2.4 + index * Math.PI * 2 / 3;
        ctx.beginPath();
        ctx.arc(0.22 + Math.cos(angle) * 0.27, -0.47 + Math.sin(angle) * 0.07, 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawWormDismemberedMonster() {
    const state = monster.wormDismemberment;
    const tile = view.tile;
    if (!state) return;
    if (state.phase === "reassembling") {
      for (const part of state.parts) {
        if (part.kind === "arm" || part.kind === "leg") drawReassemblyTentacles(part, state, tile);
      }
    }
    const drawOrder = { leg: 0, arm: 1, torso: 2, neck: 3, head: 4 };
    for (const part of [...state.parts].sort((left, right) => drawOrder[left.kind] - drawOrder[right.kind])) {
      ctx.save();
      ctx.globalAlpha = part.kind === "torso" ? 1 : 0.98;
      if (!monsterCollisionMaskMode) {
        ctx.fillStyle = "rgba(0,0,0,.42)";
        ctx.beginPath();
        ctx.ellipse(part.x * tile, part.y * tile + tile * 0.12, tile * 0.48, tile * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.translate(part.x * tile, part.y * tile - part.z * tile);
      ctx.rotate(part.angle);
      ctx.scale(tile * 2, tile * 2);
      drawMonsterFragmentShape(part.kind, part.side || 0);
      ctx.restore();
    }
  }

  function drawMonsterFragmentShape(kind, side) {
    if (monsterPartsSprite.complete && monsterPartsSprite.naturalWidth > 0) {
      const parts = {
        head: { column: 0, row: 0, width: 0.88, height: 0.46 },
        torso: { column: 1, row: 0, width: 1.02, height: 0.52 },
        leg: { column: 0, row: 1, width: 0.88, height: 0.5 },
        arm: { column: 0, row: 1, width: 0.88, height: 0.5 },
        neck: { column: 1, row: 1, width: 0.9, height: 0.4 },
      };
      const part = parts[kind] || parts.torso;
      const frameWidth = monsterPartsSprite.naturalWidth / 2;
      const frameHeight = monsterPartsSprite.naturalHeight / 2;
      ctx.drawImage(
        monsterPartsSprite,
        part.column * frameWidth,
        part.row * frameHeight,
        frameWidth,
        frameHeight,
        -part.width / 2,
        -part.height / 2,
        part.width,
        part.height,
      );
      return;
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (kind === "torso") {
      const flesh = ctx.createLinearGradient(-0.45, -0.3, 0.5, 0.34);
      flesh.addColorStop(0, "#ff6762");
      flesh.addColorStop(0.36, "#c3263a");
      flesh.addColorStop(0.78, "#86182d");
      flesh.addColorStop(1, "#501321");
      ctx.fillStyle = flesh;
      ctx.beginPath();
      ctx.moveTo(-0.48, -0.04);
      ctx.bezierCurveTo(-0.38, -0.29, -0.08, -0.28, 0.25, -0.18);
      ctx.bezierCurveTo(0.49, -0.1, 0.52, 0.12, 0.26, 0.24);
      ctx.bezierCurveTo(-0.07, 0.34, -0.39, 0.22, -0.48, -0.04);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,124,116,.62)";
      ctx.lineWidth = 0.035;
      ctx.beginPath();
      ctx.moveTo(-0.29, -0.04);
      ctx.bezierCurveTo(-0.1, -0.18, 0.02, 0.02, 0.31, -0.1);
      ctx.moveTo(-0.24, 0.13);
      ctx.bezierCurveTo(-0.05, 0.02, 0.12, 0.22, 0.33, 0.08);
      ctx.stroke();
      return;
    }
    if (kind === "head") {
      const head = ctx.createLinearGradient(-0.28, -0.22, 0.32, 0.2);
      head.addColorStop(0, "#e74a4e");
      head.addColorStop(0.52, "#ad1d31");
      head.addColorStop(1, "#581322");
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.31, 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff0cb";
      ctx.beginPath();
      ctx.ellipse(0.06, -0.075, 0.042, 0.05, 0, 0, Math.PI * 2);
      ctx.ellipse(0.06, 0.075, 0.042, 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#42101d";
      ctx.beginPath();
      ctx.arc(0.07, -0.075, 0.02, 0, Math.PI * 2);
      ctx.arc(0.07, 0.075, 0.02, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#260610";
      ctx.beginPath();
      ctx.ellipse(0.19, 0, 0.15, 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ff7168";
      ctx.lineWidth = 0.025;
      ctx.beginPath();
      ctx.ellipse(0.19, 0, 0.15, 0.095, 0, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    if (kind === "neck") {
      ctx.strokeStyle = "#4e1220";
      ctx.lineWidth = 0.2;
      ctx.beginPath();
      ctx.moveTo(-0.3, 0.015);
      ctx.bezierCurveTo(-0.1, -0.12, 0.14, 0.11, 0.35, -0.015);
      ctx.stroke();
      ctx.strokeStyle = "#c3263a";
      ctx.lineWidth = 0.14;
      ctx.beginPath();
      ctx.moveTo(-0.3, 0.015);
      ctx.bezierCurveTo(-0.1, -0.12, 0.14, 0.11, 0.35, -0.015);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,132,121,.62)";
      ctx.lineWidth = 0.028;
      ctx.beginPath();
      ctx.moveTo(-0.2, -0.025);
      ctx.quadraticCurveTo(0.02, -0.05, 0.25, -0.035);
      ctx.stroke();
      return;
    }

    const isLeg = kind === "leg";
    const distalX = isLeg ? -0.34 : 0.31;
    const distalY = side * 0.08;
    ctx.strokeStyle = "#4e1220";
    ctx.lineWidth = isLeg ? 0.15 : 0.12;
    ctx.beginPath();
    ctx.moveTo(-distalX * 0.2, -distalY);
    ctx.quadraticCurveTo(distalX * 0.42, side * 0.2, distalX, distalY);
    ctx.stroke();
    ctx.strokeStyle = "#b32638";
    ctx.lineWidth = isLeg ? 0.085 : 0.07;
    ctx.beginPath();
    ctx.moveTo(-distalX * 0.2, -distalY);
    ctx.quadraticCurveTo(distalX * 0.42, side * 0.2, distalX, distalY);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,132,121,.68)";
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    ctx.moveTo(-distalX * 0.1, -distalY * 0.7);
    ctx.quadraticCurveTo(distalX * 0.4, side * 0.13, distalX * 0.82, distalY);
    ctx.stroke();
    ctx.fillStyle = "#501321";
    ctx.beginPath();
    ctx.arc(-distalX * 0.2, -distalY, 0.08, 0, Math.PI * 2);
    ctx.arc(distalX, distalY, 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawReassemblyTentacles(part, state, tile) {
    if (!part.tentacles.length) return;
    const delayProgress = Math.max(0, Math.min(1, (state.elapsed - part.reassemblyDelay * 0.25) / 0.8));
    if (delayProgress <= 0) return;
    const cos = Math.cos(part.angle);
    const sin = Math.sin(part.angle);
    const worldDx = monster.x - part.x;
    const worldDy = monster.y - part.y;
    const targetX = (worldDx * cos + worldDy * sin) / 2;
    const targetY = (-worldDx * sin + worldDy * cos) / 2;
    const isLeg = part.kind === "leg";
    const distalX = isLeg ? -0.34 : part.kind === "arm" ? 0.31 : -0.27;
    const rootSpan = part.kind === "head" || part.kind === "neck" ? 0.16 : 0.1;
    ctx.save();
    ctx.translate(part.x * tile, part.y * tile - part.z * tile);
    ctx.rotate(part.angle);
    ctx.scale(tile * 2, tile * 2);
    ctx.lineCap = "round";
    for (const [index, tendril] of part.tentacles.entries()) {
      const spread = (index - (part.tentacles.length - 1) / 2) * rootSpan;
      const rootX = distalX;
      const rootY = spread + (part.side || 0) * 0.045;
      const progress = delayProgress;
      const targetVectorX = targetX - rootX;
      const targetVectorY = targetY - rootY;
      const length = Math.hypot(targetVectorX, targetVectorY) || 1;
      const wave = Math.sin(animationTime * 7 + tendril.phase) * 0.085 * (1 - progress * 0.55);
      const perpX = -targetVectorY / length;
      const perpY = targetVectorX / length;
      const tipX = rootX + targetVectorX * progress + perpX * wave;
      const tipY = rootY + targetVectorY * progress + perpY * wave;
      const controlX = rootX + (tipX - rootX) * 0.52 + perpX * wave * 0.8;
      const controlY = rootY + (tipY - rootY) * 0.52 + perpY * wave * 0.8;
      ctx.strokeStyle = "rgba(62,54,61,.96)";
      ctx.lineWidth = 0.034;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.quadraticCurveTo(controlX, controlY, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = "rgba(175,165,167,.78)";
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(rootX - 0.008, rootY);
      ctx.quadraticCurveTo(controlX - 0.008, controlY, tipX - 0.008, tipY);
      ctx.stroke();
      ctx.fillStyle = "rgba(226,220,215,.88)";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMonsterSpine() {
    const vertebrae = [
      { x: 0.23, y: -0.01, height: 0.045 },
      { x: 0.37, y: -0.015, height: 0.058 },
      { x: 0.52, y: -0.005, height: 0.052 },
      { x: 0.66, y: 0, height: 0.047 },
      { x: 0.79, y: 0.005, height: 0.045 },
      { x: 0.91, y: 0.01, height: 0.052 },
    ];
    ctx.save();
    ctx.shadowColor = "rgba(49,7,18,.56)";
    ctx.shadowBlur = monsterCollisionMaskMode ? 0 : 0.045;
    ctx.strokeStyle = "rgba(77,8,22,.64)";
    ctx.lineWidth = 0.035;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0.18, 0.015);
    ctx.bezierCurveTo(0.4, -0.025, 0.58, -0.005, 0.75, 0.005);
    ctx.bezierCurveTo(0.83, 0.01, 0.89, 0.012, 0.96, 0.02);
    ctx.stroke();
    for (const [index, joint] of vertebrae.entries()) {
      const halfWidth = index === 1 || index === 2 ? 0.031 : 0.026;
      const ridge = ctx.createLinearGradient(joint.x, joint.y - joint.height, joint.x + 0.025, joint.y + 0.03);
      ridge.addColorStop(0, "#f16a61");
      ridge.addColorStop(0.48, "#ba2938");
      ridge.addColorStop(1, "#701326");
      ctx.fillStyle = ridge;
      ctx.beginPath();
      ctx.moveTo(joint.x - halfWidth, joint.y + 0.025);
      ctx.quadraticCurveTo(joint.x - halfWidth * 0.8, joint.y - 0.012, joint.x, joint.y - joint.height);
      ctx.quadraticCurveTo(joint.x + halfWidth * 0.8, joint.y - 0.012, joint.x + halfWidth, joint.y + 0.025);
      ctx.quadraticCurveTo(joint.x, joint.y + 0.04, joint.x - halfWidth, joint.y + 0.025);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,145,129,.42)";
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(joint.x - halfWidth * 0.35, joint.y + 0.002);
      ctx.quadraticCurveTo(joint.x, joint.y - joint.height * 0.72, joint.x + halfWidth * 0.22, joint.y - joint.height * 0.64);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMonsterLeg(hipX, hipY, side, phase, motionAmount = 1) {
    const swing = Math.sin(phase) * 0.13 * motionAmount;
    const kneeX = hipX + swing;
    const kneeY = side * 0.3;
    const footX = hipX + swing + (hipX > 0 ? 0.1 : -0.1);
    const footY = side * 0.43;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#4e1220";
    ctx.lineWidth = 0.15;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.stroke();
    ctx.strokeStyle = "#b32638";
    ctx.lineWidth = 0.08;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.stroke();
    ctx.strokeStyle = "#e74a50";
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(footX, footY);
    ctx.lineTo(footX + (hipX > 0 ? 0.13 : -0.13), footY - side * 0.035);
    ctx.moveTo(footX, footY + side * 0.025);
    ctx.lineTo(footX + (hipX > 0 ? 0.1 : -0.1), footY + side * 0.075);
    ctx.stroke();
    drawMonsterTendrils(hipX, hipY, kneeX, kneeY, footX, footY, side);
    ctx.restore();
  }

  function drawMonsterTendrils(hipX, hipY, kneeX, kneeY, footX, footY, side) {
    const roots = [
      { x: hipX + (kneeX - hipX) * 0.48, y: hipY + (kneeY - hipY) * 0.48 },
      { x: hipX + (kneeX - hipX) * 0.86, y: hipY + (kneeY - hipY) * 0.86 },
      { x: kneeX + (footX - kneeX) * 0.48, y: kneeY + (footY - kneeY) * 0.48 },
    ];
    ctx.save();
    ctx.lineCap = "round";
    for (const [index, root] of roots.entries()) {
      const wave = Math.sin(animationTime * 1.15 + index * 1.8 + hipX * 2.7 + side) * 0.045;
      const length = 0.12 + Math.sin(animationTime * 0.8 + index + hipX) * 0.018;
      const curl = Math.cos(animationTime * 1.05 + index * 1.4 + side) * 0.045;
      const tipX = root.x + (index === 1 ? -0.035 : 0.035) + wave;
      const tipY = root.y + side * length;
      ctx.strokeStyle = "rgba(65,10,24,.92)";
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.moveTo(root.x, root.y);
      ctx.quadraticCurveTo(root.x + curl, root.y + side * length * 0.7, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = "rgba(246,91,91,.72)";
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(root.x - 0.008, root.y + side * 0.018);
      ctx.quadraticCurveTo(root.x + curl - 0.008, root.y + side * length * 0.7, tipX - 0.008, tipY);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMonsterNeck() {
    ctx.save();
    ctx.shadowColor = "rgba(238,47,57,.45)";
    ctx.shadowBlur = monsterCollisionMaskMode ? 0 : 0.12;
    const neck = ctx.createLinearGradient(0.18, -0.2, 1.12, 0.12);
    neck.addColorStop(0, "#a51d31");
    neck.addColorStop(0.48, "#e13a45");
    neck.addColorStop(1, "#741527");
    ctx.fillStyle = neck;
    ctx.beginPath();
    ctx.moveTo(0.12, -0.12);
    ctx.bezierCurveTo(0.42, -0.2, 0.56, -0.13, 0.75, -0.09);
    ctx.bezierCurveTo(0.91, -0.07, 1.02, -0.06, 1.08, -0.01);
    ctx.bezierCurveTo(1.1, 0.035, 1.0, 0.09, 0.88, 0.095);
    ctx.bezierCurveTo(0.61, 0.08, 0.49, 0.14, 0.15, 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,121,111,.45)";
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(0.35, -0.07);
    ctx.bezierCurveTo(0.55, -0.14, 0.7, -0.06, 0.91, -0.025);
    ctx.stroke();
    ctx.restore();
  }

  function drawMonsterHead() {
    ctx.save();
    ctx.shadowColor = "rgba(251,45,57,.78)";
    ctx.shadowBlur = monsterCollisionMaskMode ? 0 : 0.18;
    const head = ctx.createLinearGradient(0.82, -0.2, 1.38, 0.2);
    head.addColorStop(0, "#e74a4e");
    head.addColorStop(0.5, "#ad1d31");
    head.addColorStop(1, "#581322");
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.moveTo(0.85, -0.02);
    ctx.bezierCurveTo(0.91, -0.21, 1.16, -0.29, 1.34, -0.16);
    ctx.bezierCurveTo(1.47, -0.04, 1.44, 0.13, 1.28, 0.21);
    ctx.bezierCurveTo(1.11, 0.29, 0.88, 0.2, 0.85, -0.02);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#fff0cb";
    ctx.beginPath();
    ctx.ellipse(1.17, -0.12, 0.04, 0.05, 0, 0, Math.PI * 2);
    ctx.ellipse(1.17, 0.12, 0.04, 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#42101d";
    ctx.beginPath();
    ctx.arc(1.18, -0.12, 0.018, 0, Math.PI * 2);
    ctx.arc(1.18, 0.12, 0.018, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#260610";
    ctx.beginPath();
    ctx.moveTo(1.19, -0.19);
    ctx.bezierCurveTo(1.38, -0.17, 1.47, -0.1, 1.47, 0);
    ctx.bezierCurveTo(1.47, 0.1, 1.38, 0.17, 1.19, 0.19);
    ctx.bezierCurveTo(1.31, 0.09, 1.31, -0.09, 1.19, -0.19);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ff7168";
    ctx.lineWidth = 0.035;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(1.18, -0.19);
    ctx.bezierCurveTo(1.4, -0.16, 1.48, -0.08, 1.48, 0);
    ctx.bezierCurveTo(1.48, 0.08, 1.4, 0.16, 1.18, 0.19);
    ctx.stroke();
    ctx.restore();
  }

  function frame(timestamp) {
    const frameDeltaMs = lastFrame ? timestamp - lastFrame : 0;
    const seconds = Math.min(frameDeltaMs / 1000, 0.05);
    lastFrame = timestamp;
    if (gameOver) {
      requestAnimationFrame(frame);
      return;
    }
    monitorAutomaticGraphics(frameDeltaMs);
    if (!gamePaused && !cheatMenuOpen && !teleporterAimActive) animationTime += seconds;
    update(seconds);
    if (gameOver) {
      requestAnimationFrame(frame);
      return;
    }
    updateCheatCoordinates(seconds);
    updateWormEntryWarning();
    updateGiantWormMovementSound();
    if (inputMode === "mobile") document.querySelector("#mobileStruggle").hidden = !ventGrab;
    draw();
    requestAnimationFrame(frame);
  }

  function resetTouchInput() {
    touchInput.x = 0;
    touchInput.y = 0;
    touchInput.sprint = false;
    touchInput.joystickPointer = null;
    touchInput.sprintPointer = null;
    touchBreaths.clear();
    document.querySelector("#joystickKnob").style.transform = "translate(-50%, -50%)";
    document.querySelector("#mobileSprint").classList.remove("is-held");
  }

  function setInputMode(mode) {
    inputMode = mode;
    resetTouchInput();
    const mobile = mode === "mobile";
    document.body.classList.toggle("mobile-mode", mobile);
    document.querySelector("#mobileControls").hidden = !mobile;
    document.querySelector("#mobilePause").hidden = !mobile;
    document.querySelector("#bodyHelp").textContent = mobile ? "点击身体部位查看血量" : "将鼠标移到部位上查看血量";
    document.querySelector("#statusItemHelp").textContent = mobile
      ? "点击手中的绷带，再点击受伤部位；状态栏打开时游戏仍在继续"
      : "将绷带从手中拖到受伤部位；打开状态栏时游戏仍在继续";
    if (mobile && mobileGraphicsSetting === "auto") {
      activeGraphicsLevel = detectInitialMobileGraphicsLevel();
      autoGraphicsElapsedMs = 0;
      autoGraphicsFrameCount = 0;
      autoGraphicsSlowWindows = 0;
      autoGraphicsFastWindows = 0;
      autoGraphicsCooldownMs = 0;
    }
    updateGraphicsQualityHint();
    refreshBindingUI();
  }

  function captureTouch(element, event) {
    try { element.setPointerCapture(event.pointerId); } catch (_) {}
  }

  function bindMobileTap(button, action) {
    let lastTouchActionAt = -Infinity;
    button.addEventListener("pointerdown", (event) => {
      if (inputMode !== "mobile" || event.pointerType !== "touch") return;
      event.preventDefault();
      lastTouchActionAt = performance.now();
      playButtonSound();
      action(event);
    });
    button.addEventListener("click", (event) => {
      if (inputMode === "mobile" && event.detail > 0 && performance.now() - lastTouchActionAt < 700) return;
      action(event);
    });
  }

  const joystick = document.querySelector("#mobileJoystick");
  function updateJoystick(event) {
    const rect = joystick.getBoundingClientRect();
    const radius = rect.width * .36;
    let x = event.clientX - (rect.left + rect.width / 2);
    let y = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(x, y);
    if (distance > radius) { x *= radius / distance; y *= radius / distance; }
    touchInput.x = distance < radius * .18 ? 0 : x / radius;
    touchInput.y = distance < radius * .18 ? 0 : y / radius;
    document.querySelector("#joystickKnob").style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  }
  joystick.addEventListener("pointerdown", event => {
    if (inputMode !== "mobile" || touchInput.joystickPointer !== null || !roundActive || gameOver || gamePaused || statusOpen || teleporterAimActive || cheatMenuOpen) return;
    event.preventDefault();
    touchInput.joystickPointer = event.pointerId;
    captureTouch(joystick, event);
    updateJoystick(event);
  });
  joystick.addEventListener("pointermove", event => {
    if (event.pointerId === touchInput.joystickPointer) { event.preventDefault(); updateJoystick(event); }
  });
  function releaseJoystick(event) {
    if (event.pointerId !== touchInput.joystickPointer) return;
    touchInput.joystickPointer = null;
    touchInput.x = touchInput.y = 0;
    document.querySelector("#joystickKnob").style.transform = "translate(-50%, -50%)";
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) joystick.addEventListener(type, releaseJoystick);
  const mobileSprintButton = document.querySelector("#mobileSprint");
  mobileSprintButton.addEventListener("pointerdown", event => {
    if (inputMode !== "mobile" || touchInput.sprintPointer !== null || !roundActive || gameOver || gamePaused || statusOpen || teleporterAimActive || cheatMenuOpen) return;
    event.preventDefault();
    touchInput.sprintPointer = event.pointerId;
    touchInput.sprint = true;
    mobileSprintButton.classList.add("is-held");
    captureTouch(mobileSprintButton, event);
  });
  function releaseSprint(event) {
    if (event.pointerId !== touchInput.sprintPointer) return;
    touchInput.sprintPointer = null;
    touchInput.sprint = false;
    mobileSprintButton.classList.remove("is-held");
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) mobileSprintButton.addEventListener(type, releaseSprint);
  bindMobileTap(document.querySelector("#mobilePause"), togglePause);
  bindMobileTap(document.querySelector("#mobileHealth"), () => toggleStatus());
  bindMobileTap(document.querySelector("#mobileDrop"), () => {
    if (!roundActive || gameOver || gamePaused || statusOpen || cheatMenuOpen || teleporterAimActive) return;
    if (handItem(selectedInventorySlot)?.type === "meat") throwMeat();
    else dropInventoryItem();
  });
  bindMobileTap(document.querySelector("#mobileStruggle"), () => {
    if (!ventGrab || gamePaused || cheatMenuOpen || gameOver || !roundActive) return;
    ventGrab.progress = Math.min(1, ventGrab.progress + VENT_STRUGGLE_GAIN_PER_PRESS);
    updateVentStruggleUI();
    if (ventGrab.progress >= 1) resolveVentEscape();
  });
  ui.slots.forEach((slot, index) => bindMobileTap(slot, () => {
    if (inputMode === "mobile" && roundActive && !gameOver && !gamePaused && !statusOpen && !cheatMenuOpen && !teleporterAimActive) selectInventorySlot(index);
  }));
  for (const [id, key] of [["mobileInhale", "q"], ["mobileExhale", "r"]]) {
    const button = document.querySelector(`#${id}`);
    button.addEventListener("pointerdown", event => {
      if (inputMode !== "mobile" || !statusOpen || !roundActive || gamePaused || gameOver || bodyHealth.chest >= 10 || touchBreaths.has(key)) return;
      event.preventDefault();
      touchBreaths.set(key, event.pointerId);
      captureTouch(button, event);
      keys.add(key);
      startBreathingPhase(key);
    });
    const release = event => {
      if (touchBreaths.get(key) !== event.pointerId) return;
      touchBreaths.delete(key);
      keys.delete(key);
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, release);
  }
  bindMobileTap(document.querySelector("#mobileMapZoomIn"), () => { if (teleporterAimActive) teleporterAimZoom = Math.min(8, teleporterAimZoom * 1.4); });
  bindMobileTap(document.querySelector("#mobileMapZoomOut"), () => { if (teleporterAimActive) teleporterAimZoom = Math.max(1, teleporterAimZoom / 1.4); });
  bindMobileTap(document.querySelector("#mobileMapCancel"), () => cancelTeleporterAim());

  const DEFAULT_BINDINGS = {
    up: "KeyW", left: "KeyA", down: "KeyS", right: "KeyD", sprint: "Shift",
    slot1: "Digit1", slot2: "Digit2", drop: "KeyQ", status: "KeyE",
    struggle: "Space", inhale: "KeyQ", exhale: "KeyR", fullscreen: "KeyF", dialogue: "KeyH",
  };
  const BINDING_NAMES = {
    up: "向上移动", left: "向左移动", down: "向下移动", right: "向右移动", sprint: "奔跑",
    slot1: "物品栏一", slot2: "物品栏二", drop: "放下物品", status: "玩家状态",
    struggle: "挣脱", inhale: "吸气", exhale: "呼气", fullscreen: "全屏", dialogue: "输入台词",
  };
  const BINDING_STORAGE = "mazeKeyBindingsV1";
  let bindings = { ...DEFAULT_BINDINGS };
  let bindingCapture = null;
  let manualFromPause = false;
  let menuReturnFocus = null;
  const mainMenu = document.querySelector("#mainMenu");
  const menuDialog = document.querySelector("#menuDialog");
  const menuPanels = [...menuDialog.querySelectorAll(".menu-panel")];
  const bindingMessage = document.querySelector("#bindingMessage");
  const bindingList = document.querySelector("#bindingsList");

  function validBindingCode(code) {
    return typeof code === "string" && /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Shift|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backquote)$/.test(code);
  }

  function bindingConflict(action, code, mapping = bindings) {
    return Object.keys(DEFAULT_BINDINGS).find(other => other !== action && mapping[other] === code
      && !([action, other].includes("drop") && [action, other].includes("inhale")));
  }

  function loadBindings() {
    try {
      const saved = JSON.parse(localStorage.getItem(BINDING_STORAGE));
      if (!saved || typeof saved !== "object") return;
      const candidate = {};
      for (const action of Object.keys(DEFAULT_BINDINGS)) {
        if (!validBindingCode(saved[action])) return;
        candidate[action] = saved[action];
      }
      if (Object.keys(candidate).some(action => bindingConflict(action, candidate[action], candidate))) return;
      bindings = candidate;
    } catch (_) { /* Storage can be unavailable, especially in private browsing. */ }
  }

  function keyLabel(action) {
    const code = bindings[action];
    const names = { Shift: "SHIFT", Space: "SPACE", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backquote: "`" };
    return names[code] || code.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Numpad/, "小键盘 ");
  }

  function refreshBindingUI() {
    document.querySelectorAll("[data-key-label]").forEach(node => { node.textContent = keyLabel(node.dataset.keyLabel); });
    bindingList.replaceChildren(...Object.keys(DEFAULT_BINDINGS).map(action => {
      const row = document.createElement("div");
      row.className = "binding-row";
      const label = document.createElement("span");
      label.textContent = BINDING_NAMES[action];
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.binding = action;
      button.textContent = bindingCapture === action ? "按下新键…" : keyLabel(action);
      button.classList.toggle("is-capturing", bindingCapture === action);
      button.setAttribute("aria-label", `${BINDING_NAMES[action]}：${keyLabel(action)}，点击修改`);
      button.addEventListener("click", () => {
        bindingCapture = action;
        bindingMessage.textContent = `正在设置「${BINDING_NAMES[action]}」：按下新键，按 Esc 取消。`;
        refreshBindingUI();
        bindingList.querySelector(`[data-binding="${action}"]`).focus();
      });
      row.append(label, button);
      return row;
    }));
    document.querySelector("#ventStruggle p").textContent = inputMode === "mobile" ? "连续点击右侧「挣脱」" : `连续按 ${keyLabel("struggle")} 挣脱`;
    document.querySelector(".mobile-hint").textContent = `${keyLabel("up")}/${keyLabel("left")}/${keyLabel("down")}/${keyLabel("right")} 移动 · ${keyLabel("sprint")} 奔跑 · ${keyLabel("status")} 状态 · ${keyLabel("drop")} 放下 · 左键使用 · Esc 暂停`;
    canvas.setAttribute("aria-label", inputMode === "mobile"
      ? "俯视角实验室迷宫。使用左下角摇杆移动，按住奔跑键加速；点击物品格切换，点击场景使用物品。"
      : `俯视角实验室迷宫。${keyLabel("up")}/${keyLabel("left")}/${keyLabel("down")}/${keyLabel("right")} 移动；${keyLabel("status")} 查看状态；${keyLabel("slot1")}/${keyLabel("slot2")} 或滚轮切换物品；${keyLabel("drop")} 放下；左键使用；Escape 暂停。`);
    document.querySelector("#fullscreenButton").title = `切换全屏（${keyLabel("fullscreen")}）`;
  }

  function saveBindings() {
    try { localStorage.setItem(BINDING_STORAGE, JSON.stringify(bindings)); } catch (_) {}
  }

  function showMenuPanel(id) {
    bindingCapture = null;
    if (menuDialog.hidden) menuReturnFocus = document.activeElement;
    menuDialog.hidden = false;
    menuPanels.forEach(panel => { panel.hidden = panel.id !== id; });
    if (id === "menuControlsPanel") {
      bindingMessage.textContent = "方向键始终可用于移动；Esc 用于暂停和返回。";
      refreshBindingUI();
    }
    menuDialog.querySelector(`#${id} button`).focus();
  }

  function closeMenuPanel() {
    bindingCapture = null;
    menuDialog.hidden = true;
    menuPanels.forEach(panel => { panel.hidden = true; });
    if (manualFromPause) { manualFromPause = false; document.querySelector("#pauseManual").focus(); }
    else if (menuReturnFocus instanceof HTMLElement) menuReturnFocus.focus();
  }

  function normalizedCode(event) {
    return event.code === "ShiftLeft" || event.code === "ShiftRight" ? "Shift" : event.code;
  }

  loadBindings();
  refreshBindingUI();
  function showMobileCheckpointMenu() {
    const checkpoint = readMobileCheckpoint();
    if (!checkpoint) return false;
    document.querySelector("#mobileCheckpointSummary").textContent = `继续第 ${checkpoint.level} 层入口的存档点；地图、随身物品和身体状态将恢复到进入该层时。`;
    showMenuPanel("menuMobileCheckpoint");
    return true;
  }

  function showNewGameStory() {
    const notice = document.querySelector("#checkpointOverwriteNotice");
    notice.hidden = inputMode !== "mobile" || !hasMobileCheckpointData();
    showMenuPanel("menuStory");
  }

  function startFromMenu(checkpoint = null) {
    closeMenuPanel();
    mainMenu.hidden = true;
    document.querySelector(".game-shell").hidden = false;
    resizeCanvas();
    startRound(checkpoint?.level || 1, checkpoint);
    ui.skipRoundIntro.focus();
  }

  document.querySelector("#menuStart").addEventListener("click", () => showMenuPanel("menuDevice"));
  document.querySelector("#chooseDesktop").addEventListener("click", () => { setInputMode("desktop"); showNewGameStory(); });
  document.querySelector("#chooseMobile").addEventListener("click", () => {
    setInputMode("mobile");
    if (!showMobileCheckpointMenu()) showNewGameStory();
  });
  document.querySelector("#continueMobileCheckpoint").addEventListener("click", () => {
    const checkpoint = readMobileCheckpoint();
    if (checkpoint) startFromMenu(checkpoint);
    else document.querySelector("#mobileCheckpointSummary").textContent = "存档无法读取，请返回或选择从第一层重新开始。";
  });
  document.querySelector("#restartMobileCheckpoint").addEventListener("click", showNewGameStory);
  document.querySelector("#mobileCheckpointBack").addEventListener("click", () => showMenuPanel("menuDevice"));
  document.querySelector("#storyBack").addEventListener("click", () => {
    if (inputMode !== "mobile" || !showMobileCheckpointMenu()) showMenuPanel("menuDevice");
  });
  document.querySelector("#menuCredits").addEventListener("click", () => showMenuPanel("menuCreditPanel"));
  document.querySelector("#menuControls").addEventListener("click", () => showMenuPanel("menuControlsPanel"));
  document.querySelector("#pauseManual").addEventListener("click", () => { manualFromPause = true; showMenuPanel("menuControlsPanel"); });
  for (const id of ["deviceBack", "creditsBack", "controlsBack"]) document.querySelector(`#${id}`).addEventListener("click", closeMenuPanel);
  document.querySelector("#resetKeys").addEventListener("click", () => {
    bindings = { ...DEFAULT_BINDINGS };
    bindingCapture = null;
    saveBindings();
    bindingMessage.textContent = "已恢复默认键位。";
    refreshBindingUI();
  });
  document.querySelector("#storyBegin").addEventListener("click", () => startFromMenu());
  menuDialog.addEventListener("keydown", event => {
    if (event.key !== "Tab" || menuDialog.hidden) return;
    const panel = menuPanels.find(entry => !entry.hidden);
    const focusable = [...panel.querySelectorAll("button:not([disabled])")];
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    const code = normalizedCode(event);
    const target = event.target;
    const isEditableTarget = target instanceof HTMLElement
      && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    if (bindingCapture) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (key === "escape") {
        bindingCapture = null;
        bindingMessage.textContent = "已取消修改。";
      } else if (!validBindingCode(code) || event.ctrlKey || event.altKey || event.metaKey || (event.shiftKey && code !== "Shift")) {
        bindingMessage.textContent = "请使用单个字母、数字、符号、空格或 Shift；方向键与 Esc 保留。";
        return;
      } else {
        const conflict = bindingConflict(bindingCapture, code);
        if (conflict) {
          bindingMessage.textContent = `该按键已用于「${BINDING_NAMES[conflict]}」，请换一个键。`;
          return;
        }
        const action = bindingCapture;
        bindings[action] = code;
        bindingCapture = null;
        saveBindings();
        bindingMessage.textContent = `已将「${BINDING_NAMES[action]}」设置为 ${keyLabel(action)}。`;
      }
      refreshBindingUI();
      return;
    }
    if (!mainMenu.hidden || !menuDialog.hidden) {
      if (key === "escape" && !menuDialog.hidden) {
        event.preventDefault();
        if (!document.querySelector("#menuStory").hidden) {
          if (inputMode !== "mobile" || !showMobileCheckpointMenu()) showMenuPanel("menuDevice");
        } else if (!document.querySelector("#menuMobileCheckpoint").hidden) showMenuPanel("menuDevice");
        else closeMenuPanel();
      }
      return;
    }
    if (dialogueInputOpen) {
      if (key === "escape" && !event.isComposing) { event.preventDefault(); setDialogueInput(false); }
      return;
    }
    if (ventGrab && code === bindings.struggle) {
      event.preventDefault();
      if (!event.repeat && !gamePaused && !cheatMenuOpen && !gameOver) {
        ventGrab.progress = Math.min(1, ventGrab.progress + VENT_STRUGGLE_GAIN_PER_PRESS);
        updateVentStruggleUI();
        if (ventGrab.progress >= 1) resolveVentEscape();
      }
      return;
    }
    if (isEditableTarget && key !== "escape") return;
    if (event.shiftKey && code === "KeyH" && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      if (!event.repeat) toggleCheatMenu();
      return;
    }
    if (code === bindings.fullscreen && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      if (!event.repeat) toggleFullscreen();
      return;
    }
    if (gamePaused && key !== "escape") return;
    const slotIndex = code === bindings.slot1
      ? 0
      : code === bindings.slot2
        ? 1
        : -1;
    if (slotIndex !== -1 && !isEditableTarget) {
      event.preventDefault();
      if (!event.repeat && roundActive && !gameOver && !gamePaused && !cheatMenuOpen) selectInventorySlot(slotIndex);
      return;
    }
    if (code === bindings.status) {
      event.preventDefault();
      if (!event.repeat) toggleStatus();
      return;
    }
    if ((code === bindings.inhale || code === bindings.exhale) && bodyHealth.chest < 10 && !fatalCondition && !gamePaused && !cheatMenuOpen && roundActive) {
      event.preventDefault();
      const breathKey = code === bindings.inhale ? "q" : "r";
      keys.add(breathKey);
      if (!event.repeat) startBreathingPhase(breathKey);
      return;
    }
    if (statusOpen) {
      if (key === "escape") { event.preventDefault(); toggleStatus(false); }
      return;
    }
    if (code === bindings.dialogue) {
      if (isEditableTarget || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      if (!event.repeat) {
        if (!cheatMenuOpen) setDialogueInput(true);
      }
      return;
    }
    if (key === "escape") {
      event.preventDefault();
      if (!event.repeat) {
        if (cheatMenuOpen) toggleCheatMenu(false);
        else if (teleporterAimActive) cancelTeleporterAim();
        else togglePause();
      }
      return;
    }
    if (code === bindings.drop) {
      event.preventDefault();
      if (!event.repeat && roundActive && !gameOver && !gamePaused && !cheatMenuOpen) dropInventoryItem();
      return;
    }
    const movement = code === bindings.up ? "w" : code === bindings.left ? "a"
      : code === bindings.down ? "s" : code === bindings.right ? "d"
        : code === bindings.sprint ? "shift"
          : ({ ArrowUp: "arrowup", ArrowLeft: "arrowleft", ArrowDown: "arrowdown", ArrowRight: "arrowright" })[code];
    if (movement) {
      event.preventDefault();
      if (roundActive && !gameOver && !gamePaused && !cheatMenuOpen && !teleporterAimActive) {
        getAudioContext();
        keys.add(movement);
      }
    }
  }, true);
  canvas.addEventListener("pointerdown", (event) => {
    if (!roundActive || gameOver || gamePaused || statusOpen || cheatMenuOpen || dialogueInputOpen) return;
    if (teleporterAimActive && inputMode === "mobile" && event.pointerType === "touch") {
      event.preventDefault();
      if (teleporterAimDrag) return;
      captureTouch(canvas, event);
      teleporterAimDrag = {
        pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        panX: teleporterAimPanX, panY: teleporterAimPanY, touch: true, moved: false,
      };
      return;
    }
    if (teleporterAimActive && event.button === 2) {
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      teleporterAimDrag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        panX: teleporterAimPanX,
        panY: teleporterAimPanY,
      };
      return;
    }
    if (event.button !== 0) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    teleporterAimPointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (teleporterAimActive) {
      useTeleporterAtPointer();
      return;
    }
    const selected = handItem(selectedInventorySlot);
    if (ventGrab) return;
    if (!handAvailable(selectedInventorySlot)) { showToast("这只手臂受伤，无法抓握物品", 1200); return; }
    if (selected?.type === "teleporter") beginTeleporterAim();
    else if (selected?.type === "drill") useDrill(selected, teleporterAimPointer);
    else if (selected?.type === "meat") throwMeat();
    else if (selected?.type === "trap") placeTrap();
    else if (selected?.type === "keycard") openNextDoor(teleporterAimPointer);
    else if (!selected) showToast(inputMode === "mobile" ? "当前栏位为空，点击物品格切换" : `当前栏位为空，按 ${keyLabel("slot1")} / ${keyLabel("slot2")} 或滚轮切换`, 1200);
    else if (selected.type === "bandage") showToast(inputMode === "mobile" ? "打开健康状态，点击绷带后再点击受伤部位" : `按 ${keyLabel("status")} 打开状态，将绷带拖到受伤部位`, 1500);
    else showToast("蓝色遗物会在出口自动交付", 1100);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!teleporterAimActive) return;
    const rect = canvas.getBoundingClientRect();
    teleporterAimPointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (teleporterAimDrag?.pointerId === event.pointerId) {
      const dx = event.clientX - teleporterAimDrag.startX, dy = event.clientY - teleporterAimDrag.startY;
      if (!teleporterAimDrag.touch || Math.hypot(dx, dy) > 8) {
        teleporterAimDrag.moved = true;
        teleporterAimPanX = teleporterAimDrag.panX + dx;
        teleporterAimPanY = teleporterAimDrag.panY + dy;
      }
    }
  });
  canvas.addEventListener("pointerleave", () => {
    if (teleporterAimActive && !teleporterAimDrag) teleporterAimPointer = null;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (teleporterAimDrag?.pointerId !== event.pointerId) return;
    const drag = teleporterAimDrag;
    teleporterAimDrag = null;
    if (drag.touch && !drag.moved && teleporterAimActive) {
      const rect = canvas.getBoundingClientRect();
      teleporterAimPointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      useTeleporterAtPointer();
    }
  });
  canvas.addEventListener("pointercancel", () => {
    teleporterAimDrag = null;
  });
  canvas.addEventListener("contextmenu", (event) => {
    if (teleporterAimActive) event.preventDefault();
  });
  canvas.addEventListener("wheel", (event) => {
    if (!roundActive || gameOver || gamePaused || statusOpen || cheatMenuOpen) return;
    event.preventDefault();
    if (teleporterAimActive) {
      teleporterAimZoom = Math.max(1, Math.min(8, teleporterAimZoom * (event.deltaY < 0 ? 1.14 : 1 / 1.14)));
      return;
    }
    selectInventorySlot(selectedInventorySlot + (event.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  window.addEventListener("keyup", (event) => {
    const code = normalizedCode(event);
    const released = code === bindings.up ? "w" : code === bindings.left ? "a"
      : code === bindings.down ? "s" : code === bindings.right ? "d"
        : code === bindings.sprint ? "shift"
          : ({ ArrowUp: "arrowup", ArrowLeft: "arrowleft", ArrowDown: "arrowdown", ArrowRight: "arrowright" })[code];
    if (released) keys.delete(released);
    if (code === bindings.inhale) keys.delete("q");
    if (code === bindings.exhale) keys.delete("r");
    if ((code === bindings.inhale && breathing.phase === "inhaling") || (code === bindings.exhale && breathing.phase === "exhaling")) {
      breathing.phase = code === bindings.inhale ? "inhaleReady" : "exhaleReady";
      breathing.elapsed = 0;
      if (statusOpen) updateBreathingUI();
    }
  });
  window.addEventListener("blur", () => { keys.clear(); resetTouchInput(); });
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("button");
    if (button && !button.disabled) playButtonSound();
  });
  const gameVolumeSlider = document.querySelector("#gameVolumeSlider");
  let lastVolumePreviewAt = 0;
  gameVolumeSlider.addEventListener("input", () => {
    setAudioVolume(gameVolumeSlider.value);
    const now = performance.now();
    if (now - lastVolumePreviewAt < 140) return;
    const context = getAudioContext();
    if (!context) return;
    lastVolumePreviewAt = now;
    playTone(context, 660, context.currentTime, .08, .06, "sine", 880);
  });
  setAudioVolume(audioVolume);
  ui.graphicsQualitySelect.addEventListener("change", () => {
    setMobileGraphicsSetting(ui.graphicsQualitySelect.value);
  });
  updateGraphicsQualityHint();
  document.querySelector("#newMazeButton").addEventListener("click", startRound);
  document.querySelector("#fullscreenButton").addEventListener("click", toggleFullscreen);
  document.addEventListener("fullscreenchange", updateFullscreenUI);
  document.querySelector("#playAgainButton").addEventListener("click", () => {
    const checkpoint = inputMode === "mobile" && !lastRoundSucceeded ? readMobileCheckpoint() : null;
    if (checkpoint) startRound(checkpoint.level, checkpoint);
    else startRound();
  });
  ui.skipRoundIntro.addEventListener("click", beginRound);
  ui.resumePauseButton.addEventListener("click", togglePause);
  document.querySelector("#closeStatusButton").addEventListener("click", () => toggleStatus(false));
  document.querySelector("#dialogueForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.querySelector("#dialogueInput");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    setDialogueInput(false);
    sayPlayerLine(text, true);
  });
  document.querySelector("#closeDialogueInput").addEventListener("click", () => setDialogueInput(false));
  document.querySelectorAll("#statusOverlay [data-body]").forEach((part) => {
    const showHealth = () => { document.querySelector("#bodyHealthReadout").textContent = `${part.dataset.label}　${Math.ceil(bodyHealth[part.dataset.body])}%`; };
    part.addEventListener("mouseenter", showHealth);
    part.addEventListener("focus", showHealth);
    part.addEventListener("click", () => {
      if (inputMode !== "mobile") return;
      showHealth();
      if (selectedBandageHand !== null) startBandage(selectedBandageHand, part.dataset.body);
    });
    part.addEventListener("dragover", (event) => event.preventDefault());
    part.addEventListener("drop", (event) => {
      event.preventDefault();
      const hand = Number(event.dataTransfer.getData("text/plain"));
      if (hand === 0 || hand === 1) startBandage(hand, part.dataset.body);
    });
  });
  ui.closeCheatMenu.addEventListener("click", () => toggleCheatMenu(false));
  ui.cheatOverlay.addEventListener("click", (event) => {
    if (event.target === ui.cheatOverlay) toggleCheatMenu(false);
  });
  ui.cheatOverlay.querySelectorAll("[data-cheat]").forEach((button) => {
    button.addEventListener("click", () => applyCheat(button.dataset.cheat));
  });
  ui.cheatHealthControls.forEach((control) => {
    control.addEventListener("input", () => {
      const part = control.dataset.healthPart;
      const value = Number(control.value);
      bodyHealth[part] = value;
      control.parentElement.querySelector("output").textContent = `${value}%`;
      const partNames = { head: "头部", chest: "胸部", abdomen: "腹部", leftArm: "左臂", rightArm: "右臂", leftLeg: "左腿", rightLeg: "右腿" };
      ui.cheatFeedback.textContent = `已将${partNames[part]}血量调整为 ${value}%；关闭作弊菜单后生效。`;
    });
  });
  ui.cheatOverlay.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !cheatMenuOpen) return;
    const focusable = [...ui.cheatOverlay.querySelectorAll("button:not([disabled])")];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  ui.pauseOverlay.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !gamePaused) return;
    const focusable = [...ui.pauseOverlay.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])")];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();
  document.querySelector("#menuStart").focus();
  requestAnimationFrame(frame);
})();
