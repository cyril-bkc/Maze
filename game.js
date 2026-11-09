(() => {
  "use strict";

  const canvas = document.querySelector("#mazeCanvas");
  let ctx = canvas.getContext("2d");
  let wallShadowMaskCanvas = null;
  let monsterCollisionCanvas = null;
  let monsterCollisionMaskMode = false;
  const ui = {
    delivered: document.querySelector("#progressText"),
    progress: document.querySelector("#progressFill"),
    inventoryCount: document.querySelector("#inventoryCount"),
    slots: [document.querySelector("#slot0"), document.querySelector("#slot1")],
    staminaFill: document.querySelector("#staminaFill"),
    staminaTrack: document.querySelector(".stamina-track"),
    staminaText: document.querySelector("#staminaText"),
    staminaState: document.querySelector("#staminaState"),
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
    cheatOverlay: document.querySelector("#cheatOverlay"),
    closeCheatMenu: document.querySelector("#closeCheatMenu"),
    cheatCoordinates: document.querySelector("#cheatCoordinates"),
    cheatMonsterPosition: document.querySelector("#cheatMonsterPosition"),
    cheatWormPosition: document.querySelector("#cheatWormPosition"),
    cheatFeedback: document.querySelector("#cheatFeedback"),
    wormEntryWarning: document.querySelector("#wormEntryWarning"),
    wormEntryWarningText: document.querySelector("#wormEntryWarningText"),
    cheatSpeedValue: document.querySelector("#cheatSpeedValue"),
    cheatInvulnerableLabel: document.querySelector("#cheatInvulnerableLabel"),
    cheatNoclipLabel: document.querySelector("#cheatNoclipLabel"),
    cheatMonsterLabel: document.querySelector("#cheatMonsterLabel"),
    cheatWormLabel: document.querySelector("#cheatWormLabel"),
    cheatStaminaLabel: document.querySelector("#cheatStaminaLabel"),
    cheatCoordinatesLabel: document.querySelector("#cheatCoordinatesLabel"),
    soundPanel: document.querySelector("#soundPanel"),
    soundLevelText: document.querySelector("#soundLevelText"),
    soundBars: [document.querySelector("#soundBar1"), document.querySelector("#soundBar2")],
  };

  const resultEyebrow = document.querySelector("#resultEyebrow");
  const resultTitle = document.querySelector("#resultTitle");
  const resultCopy = document.querySelector("#resultCopy");
  const playAgainLabel = document.querySelector("#playAgainLabel");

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
  const MONSTER_EAT_SECONDS = 2.2;
  const TRAP_HOLD_SECONDS = 3.5;
  const GIANT_WORM_LENGTH = 40;
  const GIANT_WORM_WIDTH = 3;
  const GIANT_WORM_SEGMENT_SPACING = 1;
  const GIANT_WORM_SPEED = NORMAL_SPEED * SPRINT_MULTIPLIER * 1.1;
  const GIANT_WORM_LOSE_TARGET_DISTANCE = 30;
  const GIANT_WORM_MEMORY_SECONDS = 5;
  const MAX_HEARABLE_WALLS = 2;
  const PLAYER_RADIUS = 0.22;
  const MONSTER_HITBOX_LENGTH = 4;
  const MONSTER_HITBOX_WIDTH = 2;
  const MONSTER_HITBOX_FORWARD_OFFSET = 0.9;
  const WORM_MONSTER_KNOCKBACK_SPEED = 8.5;
  const WORM_MONSTER_KNOCKBACK_SECONDS = 0.42;
  const WORM_MONSTER_REASSEMBLY_SECONDS = 2.6;
  const keys = new Set();
  let world;
  let player;
  let monster;
  let giantWorm;
  let inventory;
  let selectedInventorySlot = 0;
  let teleporterAimActive = false;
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
  let playerFootstepTimer = 0;
  let monsterFootstepTimer = 0;
  let playerFootstepIndex = 0;
  let screamAtmosphereSources = [];
  let screamAtmosphereNodes = [];
  let giantWormAudio = null;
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
    envelope.connect(context.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.015);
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
    envelope.connect(context.destination);
    noise.start(now);
    noise.stop(now + duration);

    if (isMonster) {
      playTone(context, 68, now, 0.2, 0.112 * volumeScale, "sine", 38);
    } else {
      const alternatingPitch = playerFootstepIndex % 2 ? 132 : 164;
      playTone(context, running ? alternatingPitch * 1.12 : alternatingPitch, now, 0.085, 0.027 * volumeScale, "triangle", 78);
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
      const interval = isPlayer ? (running ? 0.245 : 0.365) : running ? 0.32 : 0.52;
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
    envelope.connect(context.destination);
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
    master.connect(context.destination);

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

  function playScareAmbience() {
    startScreamAtmosphere();
  }

  function stopScareAmbience() {
    stopScreamAtmosphere();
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
    crackleVolume.connect(context.destination);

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
    fluteVolume.connect(context.destination);
    fluteOvertone.type = "sine";
    fluteOvertone.frequency.setValueAtTime(1568, now);
    fluteOvertone.frequency.setValueAtTime(1568, mouthOpenAt);
    fluteOvertone.frequency.exponentialRampToValueAtTime(3136, mouthOpenAt + 0.2);
    overtoneVolume.gain.setValueAtTime(0.0001, now);
    overtoneVolume.gain.exponentialRampToValueAtTime(0.0045, now + 0.2);
    overtoneVolume.gain.setValueAtTime(0.0045, mouthOpenAt);
    overtoneVolume.gain.exponentialRampToValueAtTime(0.03, mouthOpenAt + 0.2);
    fluteOvertone.connect(overtoneVolume);
    overtoneVolume.connect(context.destination);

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

  function addGrandRoom(baseGrid, baseRooms) {
    const baseRows = baseGrid.length;
    const baseCols = baseGrid[0].length;
    const roomSize = 50;
    const tunnelLength = 20;
    const tunnelWidth = 4;
    const outerPadding = 2;
    const side = shuffle(["north", "east", "south", "west"])[0];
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
    const source = shuffle(candidates)[0];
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
      returnTargetIndex: 0,
      chaseHasEngagedPlayer: false,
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

  function generateMaze() {
    const COLS = LOGICAL_COLS;
    const ROWS = LOGICAL_ROWS;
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

    grid[0][1] = 0;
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
    const bestDistance = Math.max(...exits.map((cell) => distances[cell.y][cell.x]));
    const exit = shuffle(exits.filter((cell) => distances[cell.y][cell.x] === bestDistance))[0];
    grid[exit.door.y][exit.door.x] = 0;

    const floorCells = [];
    for (let y = 1; y < ROWS - 1; y += 1) {
      for (let x = 1; x < COLS - 1; x += 1) {
        if (grid[y][x] === 0 && !(x === start.x && y === start.y)) floorCells.push({ x, y });
      }
    }

    const totalCollectibles = randInt(8, 10);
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
        worldGrid[ROOM_PADDING + y][ROOM_PADDING + x] = isOuterWall ? -1 : scaledGrid[y][x];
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
      const roomX = sourceX - Math.floor(roomWidth / 2);
      const roomY = corner.side === "top" ? 1 : worldHeight - roomHeight - 1;

      for (let y = roomY; y < roomY + roomHeight; y += 1) {
        for (let x = roomX; x < roomX + roomWidth; x += 1) {
          const onRoomWall = x === roomX || x === roomX + roomWidth - 1 || y === roomY || y === roomY + roomHeight - 1;
          worldGrid[y][x] = onRoomWall ? 1 : 0;
        }
      }

      const fromY = corner.side === "top" ? roomY + roomHeight - 1 : sourceY;
      const toY = corner.side === "top" ? sourceY + 1 : roomY;
      for (let y = Math.min(fromY, toY); y <= Math.max(fromY, toY); y += 1) {
        for (let dx = 0; dx < scale; dx += 1) worldGrid[y][sourceX + dx] = 0;
      }
      rooms.push({ x: roomX, y: roomY, width: roomWidth, height: roomHeight });
    }

    const grandRoomExtension = addGrandRoom(worldGrid, rooms);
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
    const roundWorm = createGiantWorm(grandRoom);
    const worldStart = {
      x: mapOffsetX + ROOM_PADDING + start.x * scale,
      y: mapOffsetY + ROOM_PADDING + start.y * scale,
    };
    const worldExit = {
      x: mapOffsetX + ROOM_PADDING + exit.door.x * scale,
      y: mapOffsetY + ROOM_PADDING + exit.door.y * scale,
      width: scale,
      height: scale,
    };
    const accessZones = [
      { x: worldStart.x, y: worldStart.y, width: scale, height: scale },
      { x: worldExit.x, y: worldExit.y, width: worldExit.width, height: worldExit.height },
    ];
    for (const zone of accessZones) {
      for (let y = zone.y; y < zone.y + zone.height; y += 1) {
        for (let x = zone.x; x < zone.x + zone.width; x += 1) {
          if (worldGrid[y]?.[x] !== undefined) worldGrid[y][x] = 0;
        }
      }
    }

    const items = logicalItems.map((cell, id) => ({
      x: mapOffsetX + ROOM_PADDING + cell.x * scale + randInt(0, scale - 1),
      y: mapOffsetY + ROOM_PADDING + cell.y * scale + randInt(0, scale - 1),
      id,
      found: false,
    }));
    const occupied = new Set(items.map((item) => `${item.x},${item.y}`));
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
    const itemFloorCells = mapFloorCells.filter((cell) => !(
      cell.x >= grandRoom.x && cell.x < grandRoom.x + grandRoom.width
      && cell.y >= grandRoom.y && cell.y < grandRoom.y + grandRoom.height
    ));
    const isRoomCell = (cell) => rooms.some((room) => (
      cell.x > room.x && cell.x < room.x + room.width - 1
      && cell.y > room.y && cell.y < room.y + room.height - 1
    ));
    const roomFloorCells = shuffle(itemFloorCells.filter(isRoomCell));
    const corridorFloorCells = shuffle(itemFloorCells.filter((cell) => !isRoomCell(cell)));
    const teleporterCount = randInt(3, 4);
    const teleporters = [];
    const takeLocation = (pool) => {
      const index = pool.findIndex((cell) => !occupied.has(`${cell.x},${cell.y}`));
      if (index < 0) return null;
      const [cell] = pool.splice(index, 1);
      occupied.add(`${cell.x},${cell.y}`);
      return cell;
    };
    const roomTeleporterCount = roomFloorCells.length
      ? Math.min(randInt(1, 2), teleporterCount - 1)
      : 0;
    while (teleporters.length < roomTeleporterCount) {
      const cell = takeLocation(roomFloorCells);
      if (!cell) break;
      teleporters.push({ ...cell, id: teleporters.length, found: false });
    }
    while (teleporters.length < teleporterCount) {
      const cell = takeLocation(corridorFloorCells) || takeLocation(roomFloorCells) || takeLocation(itemFloorCells);
      if (!cell) break;
      teleporters.push({ ...cell, id: teleporters.length, found: false });
    }

    const meatCount = randInt(4, 6);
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
    for (const inQuadrant of shuffle(mapQuadrants)) {
      if (meat.length >= meatCount) break;
      placeMeat(chooseSpreadOutCell(itemFloorCells.filter(inQuadrant)));
    }
    while (meat.length < meatCount) {
      const cell = chooseSpreadOutCell(itemFloorCells);
      if (!cell || !placeMeat(cell)) break;
    }
    const trapCount = randInt(3, 5);
    const traps = [];
    const trapLocations = shuffle([...corridorFloorCells, ...roomFloorCells]);
    while (traps.length < trapCount) {
      const cell = takeLocation(trapLocations);
      if (!cell) break;
      traps.push({ ...cell, id: traps.length, state: "ground", timer: 0 });
    }
    const monsterCandidates = [];
    for (const cell of itemFloorCells) {
      if (!isRoomCell(cell) && !occupied.has(`${cell.x},${cell.y}`)) monsterCandidates.push(cell);
    }
    const monsterSpawn = shuffle(monsterCandidates.filter((cell) => Math.hypot(cell.x - worldStart.x, cell.y - worldStart.y) > 8))[0] || shuffle(monsterCandidates)[0];
    return {
      grid: worldGrid,
      cols: mapCols,
      rows: mapRows,
      grandRoomSide: grandRoomExtension.side,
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
      exit: worldExit,
      items,
      teleporters,
      meat,
      traps,
      totalCollectibles,
      monsterSpawn,
      rooms,
    };
  }

  function startRound() {
    clearTimeout(scareTimeout);
    stopScareAmbience();
    stopGiantWormMovementSound();
    clearTimeout(roundStartTimeout);
    clearInterval(roundStartInterval);
    world = generateMaze();
    giantWorm = world.giantWorm;
    player = { x: world.start.x + 0.5, y: world.start.y + 0.5, faceX: 0, faceY: -1 };
    const selectedSense = SENSE_OPTIONS[randInt(0, SENSE_OPTIONS.length - 1)];
    const selectedIQ = drawRoundIQ();
    monster = {
      x: world.monsterSpawn.x + 0.5,
      y: world.monsterSpawn.y + 0.5,
      faceX: 1,
      faceY: 0,
      path: [],
      pathIndex: 0,
      targetKey: "",
      tileKey: "",
      repathIn: 0,
      alerted: false,
      mode: "patrol",
      collectibleNoiseTarget: null,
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
    };
    inventory = [];
    selectedInventorySlot = 0;
    teleporterAimActive = false;
    teleporterAimPointer = null;
    teleporterAimZoom = 1;
    teleporterAimPanX = 0;
    teleporterAimPanY = 0;
    teleporterAimDrag = null;
    canvas.classList.remove("teleporter-aiming");
    delivered = 0;
    collectibles = world.totalCollectibles;
    stamina = 1;
    sprintLocked = false;
    sprinting = false;
    gameOver = false;
    gamePaused = false;
    resetCheatState();
    roundActive = false;
    exitReady = true;
    blockedNoticeItem = null;
    keys.clear();
    playerFootstepTimer = 0;
    monsterFootstepTimer = 0;
    ui.result.hidden = true;
    ui.scare.hidden = true;
    ui.wormScare.hidden = true;
    ui.wormEntryWarning.hidden = true;
    ui.pauseOverlay.hidden = true;
    ui.senseOverlay.hidden = false;
    ui.senseResult.textContent = selectedSense.result;
    ui.iqDisplay.textContent = `怪物 IQ：${selectedIQ.iq} · ${selectedIQ.label}`;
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
    updateSoundMeter(0);
    showToast("开始探索", 1400);
  }

  function togglePause() {
    if (!world || !roundActive || gameOver) return;
    gamePaused = !gamePaused;
    keys.clear();
    sprinting = false;
    playerFootstepTimer = 0;
    monsterFootstepTimer = 0;
    updateSoundMeter(0);
    ui.pauseOverlay.hidden = !gamePaused;
    if (gamePaused) ui.resumePauseButton.focus();
    else canvas.focus();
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
    if (!giantWorm || wormDisabled || !giantWorm.segments.length) return false;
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
    if (!giantWorm || wormDisabled || giantWorm.segments.length < 2) return Infinity;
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

  function update(seconds) {
    if (!world || gameOver || gamePaused || cheatMenuOpen || teleporterAimActive || !roundActive) return;
    const dx = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
    const dy = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
    const moving = dx !== 0 || dy !== 0;
    if (infiniteStamina) {
      sprintLocked = false;
      stamina = 1;
    } else if (!keys.has("shift")) sprintLocked = false;

    sprinting = moving && keys.has("shift") && !sprintLocked && (infiniteStamina || stamina > 0);
    if (infiniteStamina) {
      stamina = 1;
    } else if (sprinting) {
      stamina = Math.max(0, stamina - seconds / STAMINA_DRAIN_SECONDS);
      if (stamina === 0) {
        sprintLocked = true;
        showToast("体力耗尽，松开 Shift 后恢复", 1800);
      }
    } else if (!keys.has("shift")) {
      stamina = Math.min(1, stamina + seconds / STAMINA_RESTORE_SECONDS);
    }

    const speed = NORMAL_SPEED * playerSpeedMultiplier * (sprinting ? SPRINT_MULTIPLIER : 1);
    const previousX = player.x;
    const previousY = player.y;
    if (moving) movePlayer(dx, dy, seconds, speed);
    const actuallyMoving = Math.hypot(player.x - previousX, player.y - previousY) > 0.002;
    const noiseLevel = actuallyMoving ? (sprinting ? 2 : 1) : 0;
    updateFootstepAudio("player", actuallyMoving, seconds, sprinting);
    updateSoundMeter(noiseLevel);
    updateTraps(0);
    if (monsterTouchesPlayer()) finishGame(false);
    if (gameOver) return;
    updateGiantWorm(seconds, noiseLevel);
    if (gameOver) return;
    updateMeatItems(seconds);
    const monsterPreviousX = monster.x;
    const monsterPreviousY = monster.y;
    if (!monsterDisabled) updateMonster(seconds, noiseLevel);
    if (gameOver) return;
    updateTraps(seconds);
    const monsterActuallyMoving = Math.hypot(monster.x - monsterPreviousX, monster.y - monsterPreviousY) > 0.002;
    const monsterIsRunning = ["chase", "fakeout", "investigateCollectible", "investigateMeat", "investigateMeatReturn"].includes(monster.mode);
    updateFootstepAudio("monster", !monsterDisabled && monsterActuallyMoving, seconds, monsterIsRunning);
    collectNearbyItems();
    checkExit();
    updateHud();
  }

  function collectNearbyItems() {
    const pickupables = [
      ...world.items.filter((item) => !item.found).map((item) => ({ item, type: "collectible" })),
      ...world.teleporters.filter((item) => !item.found).map((item) => ({ item, type: "teleporter" })),
      ...world.meat.filter((item) => item.state === "ground").map((item) => ({ item, type: "meat" })),
      ...world.traps.filter((item) => item.state === "ground").map((item) => ({ item, type: "trap" })),
    ];
    for (const { item, type } of pickupables) {
      const distance = Math.hypot(player.x - (item.x + 0.5), player.y - (item.y + 0.5));
      if (item.dropTileKey && distance <= 0.82) continue;
      if (item.dropTileKey) item.dropTileKey = null;
      if (animationTime < (item.pickupAfter || 0)) continue;
      if (distance > 0.55) continue;
      if (inventory.length >= 2) {
        const noticeKey = `${type}:${item.id}`;
        if (blockedNoticeItem !== noticeKey) showToast("物品栏已满，按 Q 可原地丢下一件", 1700);
        blockedNoticeItem = noticeKey;
        continue;
      }
      if (type === "meat" || type === "trap") item.state = "held";
      else item.found = true;
      blockedNoticeItem = null;
      inventory.push({ type, id: item.id });
      playChime([880, 1174.66], 0.085);
      const itemName = type === "collectible" ? "蓝色遗物" : type === "teleporter" ? "金属传送器" : type === "meat" ? "肉块" : "捕兽夹";
      if (type === "collectible") {
        monster.collectibleNoiseTarget = { x: item.x, y: item.y };
        monster.collectibleInspectTimer = 0;
        monster.path = [];
        monster.targetKey = "";
        monster.repathIn = 0;
        showToast("拾取了蓝色遗物，声响引来了怪物", 1700);
      } else {
        showToast(`拾取了${itemName}`, 1200);
      }
    }
  }

  function findInventoryEntity(carried) {
    if (!carried) return null;
    if (carried.type === "collectible") return world.items.find((item) => item.id === carried.id);
    if (carried.type === "teleporter") return world.teleporters.find((item) => item.id === carried.id);
    if (carried.type === "meat") return world.meat.find((item) => item.id === carried.id);
    if (carried.type === "trap") return world.traps.find((item) => item.id === carried.id);
    return null;
  }

  function selectInventorySlot(index) {
    selectedInventorySlot = (index + 2) % 2;
    if (teleporterAimActive) cancelTeleporterAim(false);
    updateHud();
    const carried = inventory[selectedInventorySlot];
    if (!carried) {
      showToast(`第 ${selectedInventorySlot + 1} 格是空的`, 900);
      return;
    }
    const itemNames = { collectible: "蓝色遗物", teleporter: "金属传送器", meat: "肉块", trap: "捕兽夹" };
    showToast(`已选中：${itemNames[carried.type]}`, 900);
  }

  function cancelTeleporterAim(showMessage = true) {
    if (!teleporterAimActive) return;
    teleporterAimActive = false;
    teleporterAimPointer = null;
    teleporterAimZoom = 1;
    teleporterAimPanX = 0;
    teleporterAimPanY = 0;
    teleporterAimDrag = null;
    canvas.classList.remove("teleporter-aiming");
    if (showMessage) showToast("已取消传送瞄准", 1000);
  }

  function beginTeleporterAim() {
    if (!world || !roundActive || gameOver || gamePaused) return;
    const carried = inventory[selectedInventorySlot];
    if (carried?.type !== "teleporter") {
      showToast("先选中一个金属传送器", 1100);
      return;
    }
    teleporterAimActive = true;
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
    showToast("滚轮缩放，右键拖动画面；左键选落点传送，Esc 取消", 2400);
  }

  function getTeleporterTarget(pointer = teleporterAimPointer) {
    if (!teleporterAimActive || !pointer || view.tile <= 0) return null;
    const x = Math.floor((pointer.x - view.left) / view.tile);
    const y = Math.floor((pointer.y - view.top) / view.tile);
    const insideMap = x >= 0 && x < getWorldCols() && y >= 0 && y < getWorldRows();
    const worldX = (pointer.x - view.left) / view.tile;
    const worldY = (pointer.y - view.top) / view.tile;
    const valid = insideMap && world.grid[y][x] === 0 && canOccupy(worldX, worldY);
    return {
      x,
      y,
      worldX,
      worldY,
      valid,
    };
  }

  function useTeleporterAtPointer() {
    const carried = inventory[selectedInventorySlot];
    if (carried?.type !== "teleporter") {
      cancelTeleporterAim(false);
      showToast("传送器已不在当前栏位", 1100);
      return;
    }
    const target = getTeleporterTarget();
    if (!target?.valid) {
      showToast("落点必须是可通行的地面", 1100);
      return;
    }
    const item = findInventoryEntity(carried);
    if (!item) {
      cancelTeleporterAim(false);
      return;
    }
    inventory.splice(selectedInventorySlot, 1);
    item.found = true;
    player.x = target.worldX;
    player.y = target.worldY;
    selectedInventorySlot = Math.min(selectedInventorySlot, Math.max(0, inventory.length - 1));
    cancelTeleporterAim(false);
    playChime([659.25, 987.77, 1318.51], 0.07);
    showToast("传送完成 · 消耗 1 个传送器", 1500);
    updateHud();
    if (monsterTouchesPlayer()) finishGame(false);
  }

  function dropInventoryItem() {
    const carried = inventory[selectedInventorySlot];
    if (!carried) {
      showToast(`第 ${selectedInventorySlot + 1} 格没有物品`, 1000);
      return;
    }
    const item = findInventoryEntity(carried);
    if (!item) return;
    if (teleporterAimActive) cancelTeleporterAim(false);
    inventory.splice(selectedInventorySlot, 1);
    selectedInventorySlot = Math.min(selectedInventorySlot, Math.max(0, inventory.length - 1));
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
    const itemName = { collectible: "蓝色遗物", teleporter: "传送器", meat: "肉块", trap: "捕兽夹" }[carried.type];
    showToast(`已将${itemName}放在原地`, 1100);
    updateHud();
  }

  function throwMeat() {
    if (!world || gamePaused || gameOver || !roundActive) return;
    const carried = inventory[selectedInventorySlot];
    if (carried?.type !== "meat") {
      showToast("当前选中栏位不是肉块，按 1 / 2 或滚轮切换", 1300);
      return;
    }
    const item = findInventoryEntity(carried);
    if (!item) return;
    inventory.splice(selectedInventorySlot, 1);
    selectedInventorySlot = Math.min(selectedInventorySlot, Math.max(0, inventory.length - 1));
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
    const carried = inventory[selectedInventorySlot];
    if (carried?.type !== "trap") return;
    const item = findInventoryEntity(carried);
    if (!item) return;
    inventory.splice(selectedInventorySlot, 1);
    selectedInventorySlot = Math.min(selectedInventorySlot, Math.max(0, inventory.length - 1));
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
      if (!monsterDisabled && monsterSteppedIn) {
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
    const carriedCollectibles = inventory.filter((item) => item.type === "collectible");
    if (carriedCollectibles.length) {
      delivered += carriedCollectibles.length;
      const selectedItem = inventory[selectedInventorySlot];
      inventory = inventory.filter((item) => item.type !== "collectible");
      const retainedSelection = selectedItem ? inventory.indexOf(selectedItem) : -1;
      selectedInventorySlot = retainedSelection >= 0
        ? retainedSelection
        : Math.min(selectedInventorySlot, Math.max(0, inventory.length - 1));
      playChime([987.77, 1318.51, 1567.98], 0.1);
      if (delivered >= collectibles) {
        finishGame(true);
      } else {
        const left = collectibles - delivered;
        showToast(`已送达出口 · 还需找到 ${left} 件`, 2300);
      }
    } else if (delivered < collectibles) {
      showToast("带上蓝色遗物再来出口", 1500);
    }
  }

  function shortestPath(start, goal) {
    const startKey = `${start.x},${start.y}`;
    const goalKey = `${goal.x},${goal.y}`;
    const previous = new Map([[startKey, null]]);
    const queue = [start];
    for (let index = 0; index < queue.length; index += 1) {
      const cell = queue[index];
      const cellKey = `${cell.x},${cell.y}`;
      if (cellKey === goalKey) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cell.x + dx;
        const y = cell.y + dy;
        const key = `${x},${y}`;
        if (x < 0 || x >= getWorldCols() || y < 0 || y >= getWorldRows() || world.grid[y][x] !== 0 || previous.has(key)) continue;
        previous.set(key, cellKey);
        queue.push({ x, y });
      }
    }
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
    const options = reachableCells(start, 5)
      .filter((cell) => !(cell.x === start.x && cell.y === start.y) && !(cell.x === goal.x && cell.y === goal.y))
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
    const allPassages = reachableCells(current, getWorldCols() * getWorldRows())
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

  function monsterTouchesPlayer() {
    if (!monster || monsterDisabled || playerInvulnerable || monster.wormStunActive) return false;
    const tile = view.tile;
    if (!tile || Math.hypot(player.x - monster.x, player.y - monster.y) > 3.5) return false;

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
    const playerRadius = PLAYER_RADIUS * tile;
    const left = Math.max(0, Math.floor(playerX - playerRadius));
    const top = Math.max(0, Math.floor(playerY - playerRadius));
    const right = Math.min(maskSize, Math.ceil(playerX + playerRadius));
    const bottom = Math.min(maskSize, Math.ceil(playerY + playerRadius));
    if (right <= left || bottom <= top) return false;

    const pixels = maskCtx.getImageData(left, top, right - left, bottom - top).data;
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
    if (!monster || monsterDisabled || wormDisabled || monster.wormStunActive || monster.trappedTimer > 0) return null;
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
    giantWorm.chargeWaitTimer = randInt(18, 28);
    giantWorm.chaseHasEngagedPlayer = false;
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
    giantWorm.chaseHasEngagedPlayer = false;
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
      showToast("远处传来嘶吼，巨型蠕虫冲进了主迷宫！", 2200);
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

  function updateGiantWorm(seconds, noiseLevel) {
    if (!giantWorm || wormDisabled) return;
    giantWorm.moving = false;
    const room = giantWorm.room;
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
    if (playerEnteredGiantRoom && giantWorm.trappedTimer <= 0) {
      giantWorm.active = true;
      giantWorm.mode = "chase";
      giantWorm.chaseHasEngagedPlayer = false;
      giantWorm.lastKnownPlayerPosition = null;
      giantWorm.lastKnownPlayerDirection = { x: player.faceX, y: player.faceY };
      rememberGiantWormPlayerPosition();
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
      giantWorm.mode = "chase";
      giantWorm.roomIntruderChase = false;
      giantWorm.chaseHasEngagedPlayer = false;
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
    if (giantWorm.mode === "charge" && noiseLevel > 0) {
      giantWorm.mode = "chase";
      giantWorm.roomIntruderChase = false;
      giantWorm.chaseHasEngagedPlayer = false;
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
      showToast("蠕虫在冲撞中听见了你的脚步，转向追踪！", 2100);
    }
    if (giantWorm.mode === "chase") {
      if (giantWormCanSeePlayer()) {
        giantWorm.chaseHasEngagedPlayer = true;
        rememberGiantWormPlayerPosition();
      } else if (giantWorm.chaseHasEngagedPlayer) {
        giantWorm.mode = "search";
        giantWorm.roomIntruderChase = false;
        beginGiantWormMemorySearch();
        giantWorm.chargeTarget = null;
        giantWorm.path = [];
        giantWorm.pathIndex = 0;
        giantWorm.targetKey = "";
        giantWorm.repathTimer = 0;
        showToast("蠕虫失去视线，正沿最后踪迹搜索 5 秒", 1900);
      }
    }
    if (giantWorm.mode === "search") {
      if (giantWormCanSeePlayer()) {
        giantWorm.mode = "chase";
        giantWorm.chaseHasEngagedPlayer = true;
        rememberGiantWormPlayerPosition();
        giantWorm.memorySearchTarget = null;
        giantWorm.lostTargetSearchTimer = 0;
        giantWorm.path = [];
        giantWorm.pathIndex = 0;
        giantWorm.targetKey = "";
        giantWorm.repathTimer = 0;
        showToast("蠕虫重新发现了你！", 1300);
      } else {
        giantWorm.lostTargetSearchTimer = Math.max(0, giantWorm.lostTargetSearchTimer - seconds);
        if (giantWorm.lostTargetSearchTimer <= 0) {
          giantWorm.mode = "return";
          giantWorm.roomIntruderChase = false;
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
      target = {
        x: Math.max(1.5, Math.min(getWorldCols() - 1.5, player.x)),
        y: Math.max(1.5, Math.min(getWorldRows() - 1.5, player.y)),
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
    const seesPlayer = monster.sense === "sight" && monsterSeesPlayer();
    const sensesPlayer = monsterSensesPlayer();
    const smellsPlayer = monsterSmellsPlayer();
    const detectsPlayer = seesPlayer || smellsPlayer || sensesPlayer || hearingState.detected;
    if (detectsPlayer && monster.guardTarget) {
      clearGuardPatrol();
      monster.guardCooldown = 7;
    }
    const nearbyMeat = monster.eatingMeatTimer <= 0 && world.meat.find((item) => item.state === "bait"
      && Math.hypot(monster.x - (item.x + 0.5), monster.y - (item.y + 0.5)) < 0.32);
    if (nearbyMeat) {
      nearbyMeat.state = "eating";
      monster.eatingMeatId = nearbyMeat.id;
      monster.eatingMeatTimer = MONSTER_EAT_SECONDS;
    }
    const activeMeatBait = world.meat.find((item) => item.state === "bait");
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
      const knownPosition = monsterKnownPlayerPosition(seconds);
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
    const senseMessage = {
      sight: "看见你了",
      hearing: "听见你了",
      smell: "闻到你了",
      perception: "感觉到你了",
    }[monster.sense];
    ui.threatText.textContent = eatingMeat ? "进食中" : investigatingCollectible ? "查看收集品声响" : inspectingCollectible ? "检查拾取位置" : investigatingMeat ? "追逐肉块" : detectsPlayer ? senseMessage : investigatingNoise ? "追查声音" : returningAfterMeat ? "继续追踪" : guardingItem ? "守着物品" : searching ? "搜索中" : "游荡中";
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

    const approximateChase = monster.sense === "perception" && monster.iqProfile.perceptionStyle !== "precise";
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
    gameOver = true;
    stopGiantWormMovementSound();
    if (teleporterAimActive) cancelTeleporterAim(false);
    resultEyebrow.textContent = success ? "MISSION COMPLETE" : "RUN ENDED";
    resultTitle.textContent = success ? "全部回收" : "被怪物抓住了";
    resultCopy.textContent = success ? "所有蓝色遗物都已送达出口。" : cause === "worm" ? "巨型蠕虫追上了你；利用柱子绕行，争取把它缠住并拉开距离。" : "怪物追上了你，试着利用走廊和奔跑拉开距离。";
    playAgainLabel.textContent = success ? "再开一局" : "再试一次";
    if (success) {
      ui.result.hidden = false;
      ui.scare.hidden = true;
      ui.wormScare.hidden = true;
      showToast("全部遗物已送达", 1800);
    } else {
      ui.result.hidden = true;
      const wormCaughtPlayer = cause === "worm";
      ui.scare.hidden = wormCaughtPlayer;
      ui.wormScare.hidden = !wormCaughtPlayer;
      playScareAmbience();
      clearTimeout(scareTimeout);
      scareTimeout = setTimeout(() => {
        stopScareAmbience();
        ui.scare.hidden = true;
        ui.wormScare.hidden = true;
        if (gameOver) ui.result.hidden = false;
      }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 150 : wormCaughtPlayer ? 2650 : 2250);
    }
  }

  function updateHud() {
    ui.delivered.textContent = `${delivered} / ${collectibles}`;
    ui.progress.style.width = `${collectibles ? (delivered / collectibles) * 100 : 0}%`;
    ui.inventoryCount.textContent = `${inventory.length} / 2`;
    ui.slots.forEach((slot, index) => {
      const carried = inventory[index];
      const filled = Boolean(carried);
      const itemNames = { collectible: "蓝色遗物", teleporter: "金属传送器", meat: "肉块", trap: "捕兽夹" };
      slot.classList.toggle("filled", filled);
      slot.classList.toggle("selected", index === selectedInventorySlot);
      slot.dataset.type = carried?.type || "";
      slot.setAttribute("aria-label", "物品栏第" + (index + 1) + "格，" + (filled ? itemNames[carried.type] : "空") + (index === selectedInventorySlot ? "，当前选中" : ""));
      slot.title = filled
        ? `${itemNames[carried.type]}${carried.type === "meat" ? "：鼠标左键投掷，Q 原地放下" : carried.type === "teleporter" ? "：鼠标左键进入全地图瞄准，Q 原地放下" : carried.type === "trap" ? "：鼠标左键放在脚下，Q 放回地面" : "：按 Q 原地放下"}`
        : `物品栏第 ${index + 1} 格 · 空`;
    });
    const percent = Math.round(stamina * 100);
    ui.staminaFill.style.width = `${percent}%`;
    ui.staminaText.textContent = `${percent}%`;
    ui.staminaTrack.classList.toggle("exhausted", stamina < 0.25);
    if (infiniteStamina) ui.staminaState.textContent = "无限体力";
    else if (stamina >= 0.99) ui.staminaState.textContent = "准备就绪";
    else if (sprinting) ui.staminaState.textContent = "奔跑中";
    else if (sprintLocked) ui.staminaState.textContent = "松开 Shift 恢复";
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
    ui.cheatSpeedValue.textContent = `${playerSpeedMultiplier.toFixed(2)}×`;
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
    ui.cheatFeedback.textContent = "选择一项操作；再次按 H 或 Esc 关闭菜单。";
    updateCheatMenuLabels();
  }

  function toggleCheatMenu(open = !cheatMenuOpen) {
    if (open) {
      if (!world || gameOver || teleporterAimActive) return;
      cheatReturnToPause = gamePaused;
      cheatMenuOpen = true;
      keys.clear();
      sprinting = false;
      stopGiantWormMovementSound();
      ui.cheatOverlay.hidden = false;
      ui.closeCheatMenu.focus();
      updateHud();
      return;
    }
    if (!cheatMenuOpen) return;
    cheatMenuOpen = false;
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
    const floorX = Math.floor(player.x);
    const floorY = Math.floor(player.y);
    let item;
    if (type === "collectible") {
      item = world.items.find((entry) => !entry.found);
      if (item) {
        item.found = true;
      } else {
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
    } else {
      return;
    }
    inventory.push({ type, id: item.id });
    selectedInventorySlot = inventory.length - 1;
    playChime([880, 1174.66], 0.07);
    reportCheat(`作弊：获得${type === "collectible" ? "一个收集品" : type === "teleporter" ? "一个传送器" : type === "meat" ? "一块肉" : "一个捕兽夹"}`);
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
    inventory = [];
    selectedInventorySlot = 0;
    blockedNoticeItem = null;
    updateHud();
    reportCheat("物品栏已清空，携带物品放在脚下");
  }

  function applyCheat(action) {
    if (!world || gameOver) return;
    if (["teleporter", "meat", "trap", "collectible"].includes(action)) {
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
    ui.cheatWormPosition.textContent = `${wormState}X ${wormHead.x.toFixed(1)} / Y ${wormHead.y.toFixed(1)}`;
  }

  function updateWormEntryWarning() {
    if (!giantWorm || wormDisabled || !giantWorm.active || !roundActive || gameOver
      || gamePaused || cheatMenuOpen || teleporterAimActive
      || giantWorm.mode !== "charge" || giantWorm.trappedTimer > 0) {
      ui.wormEntryWarning.hidden = true;
      return;
    }
    const bounds = world.mainMazeBounds;
    const head = giantWorm.segments[0];
    const headInMainMaze = head.x >= bounds.x && head.x < bounds.x + bounds.width
      && head.y >= bounds.y && head.y < bounds.y + bounds.height;
    if (headInMainMaze || !giantWorm.path.length) {
      ui.wormEntryWarning.hidden = true;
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
      ui.wormEntryWarning.hidden = true;
      return;
    }
    const secondsToEntry = distanceToEntry / (GIANT_WORM_SPEED * 1.3);
    if (secondsToEntry > 2 || secondsToEntry <= 0) {
      ui.wormEntryWarning.hidden = true;
      return;
    }
    const countdown = Math.max(1, Math.ceil(secondsToEntry));
    ui.wormEntryWarningText.textContent = `蠕虫将在 ${countdown} 秒后进入主迷宫`;
    ui.wormEntryWarning.hidden = false;
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    view.width = rect.width;
    view.height = rect.height;
    view.dpr = dpr;
    view.tile = Math.max(1, Math.min(rect.width / 24, rect.height / 16));
    view.left = 0;
    view.top = 0;
  }

  function roundedRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
  }

  function draw() {
    if (!world || !view.width || !view.height) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.fillStyle = "#808a8c";
    ctx.fillRect(0, 0, view.width, view.height);

    const tile = teleporterAimActive
      ? Math.min(view.width / getWorldCols(), view.height / getWorldRows()) * 0.94 * teleporterAimZoom
      : Math.max(1, Math.min(view.width / 24, view.height / 16));
    view.tile = tile;
    const centeredLeft = view.width / 2 - player.x * tile;
    const centeredTop = view.height / 2 - player.y * tile;
    const mapWidth = getWorldCols() * tile;
    const mapHeight = getWorldRows() * tile;
    const centeredAimLeft = (view.width - mapWidth) / 2;
    const centeredAimTop = (view.height - mapHeight) / 2;
    const left = teleporterAimActive
      ? Math.max(Math.min(0, view.width - mapWidth), Math.min(Math.max(0, view.width - mapWidth), centeredAimLeft + teleporterAimPanX))
      : mapWidth <= view.width
        ? (view.width - mapWidth) / 2
        : Math.min(0, Math.max(view.width - mapWidth, centeredLeft));
    const top = teleporterAimActive
      ? Math.max(Math.min(0, view.height - mapHeight), Math.min(Math.max(0, view.height - mapHeight), centeredAimTop + teleporterAimPanY))
      : mapHeight <= view.height
        ? (view.height - mapHeight) / 2
        : Math.min(0, Math.max(view.height - mapHeight, centeredTop));
    view.left = left;
    view.top = top;
    ctx.save();
    ctx.translate(left, top);
    const minX = Math.max(0, Math.floor(-left / tile) - 1);
    const maxX = Math.min(getWorldCols(), Math.ceil((view.width - left) / tile) + 1);
    const minY = Math.max(0, Math.floor(-top / tile) - 1);
    const maxY = Math.min(getWorldRows(), Math.ceil((view.height - top) / tile) + 1);

    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        const px = x * tile;
        const py = y * tile;
        if (world.grid[y][x] < 0) continue;
        if (world.grid[y][x] === 1) {
          const steelPanel = (x * 7 + y * 11) % 9 === 0;
          const wallTones = ["#929a9c", "#9ba3a5", "#8e9799", "#a1a8aa"];
          ctx.fillStyle = wallTones[(x * 17 + y * 31) % wallTones.length];
          ctx.fillRect(px, py, tile, tile);
          const inset = tile * .055;
          ctx.fillStyle = steelPanel ? "rgba(35,42,44,.12)" : "rgba(44,50,52,.075)";
          ctx.fillRect(px + inset, py + inset, tile - inset * 2, tile - inset * 2);
          ctx.fillStyle = steelPanel ? "rgba(250,252,253,.62)" : "rgba(252,254,255,.70)";
          ctx.fillRect(px + inset, py + inset, tile - inset * 2, Math.max(1, tile * .055));
          ctx.fillRect(px + inset, py + inset, Math.max(1, tile * .045), tile - inset * 2);
          ctx.fillStyle = "rgba(35,45,44,.16)";
          ctx.fillRect(px + inset, py + tile - inset - Math.max(1, tile * .055), tile - inset * 2, Math.max(1, tile * .055));
          ctx.strokeStyle = "rgba(48,55,57,.22)";
          ctx.lineWidth = Math.max(.6, tile * .025);
          ctx.strokeRect(px + inset, py + inset, tile - inset * 2, tile - inset * 2);
          if (steelPanel) {
            const rivet = Math.max(1, tile * .045);
            ctx.fillStyle = "rgba(248,251,247,.86)";
            for (const [rx, ry] of [[.19, .19], [.81, .19], [.19, .81], [.81, .81]]) {
              ctx.beginPath();
              ctx.arc(px + tile * rx, py + tile * ry, rivet, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = "rgba(42,55,58,.17)";
            ctx.fillRect(px + tile * .45, py + tile * .18, tile * .1, tile * .64);
          } else if ((x * 13 + y * 5) % 7 === 0) {
            ctx.strokeStyle = "rgba(69,81,78,.14)";
            ctx.lineWidth = Math.max(.45, tile * .018);
            ctx.beginPath();
            ctx.moveTo(px + tile * .24, py + tile * .37);
            ctx.lineTo(px + tile * .69, py + tile * .43);
            ctx.lineTo(px + tile * .56, py + tile * .75);
            ctx.stroke();
          }
        } else {
          const steelFloor = (x * 19 + y * 23) % 13 < 3;
          const floorTones = steelFloor ? ["#4f6064", "#5b6b6e", "#46575b"] : ["#707d7e", "#7c8887", "#667475", "#858f8d"];
          ctx.fillStyle = floorTones[(x * 13 + y * 19) % floorTones.length];
          ctx.fillRect(px, py, tile, tile);
          ctx.strokeStyle = steelFloor ? "rgba(244,248,244,.42)" : "rgba(57,70,70,.20)";
          ctx.lineWidth = Math.max(.45, tile * .018);
          ctx.strokeRect(px + tile * .07, py + tile * .07, tile * .86, tile * .86);
          ctx.fillStyle = "rgba(35,47,47,.14)";
          ctx.fillRect(px + tile * .11, py + tile * .88, tile * .78, Math.max(1, tile * .025));

          if (steelFloor) {
            ctx.fillStyle = "rgba(235,241,237,.82)";
            for (const [rx, ry] of [[.15, .15], [.85, .15], [.15, .85], [.85, .85]]) {
              ctx.beginPath();
              ctx.arc(px + tile * rx, py + tile * ry, Math.max(.8, tile * .035), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = "rgba(44,58,59,.19)";
            for (let seam = 0; seam < 3; seam += 1) {
              ctx.fillRect(px + tile * (.28 + seam * .18), py + tile * .42, tile * .1, Math.max(1, tile * .025));
            }
          }

          if ((x * 11 + y * 23) % 37 === 0) {
            const ventX = px + tile * .19;
            const ventY = py + tile * .24;
            const ventWidth = tile * .62;
            const ventHeight = tile * .48;
            ctx.fillStyle = "rgba(42,53,55,.38)";
            roundedRect(ventX, ventY, ventWidth, ventHeight, tile * .04);
            ctx.fill();
            ctx.strokeStyle = "rgba(231,238,233,.42)";
            ctx.lineWidth = Math.max(.5, tile * .02);
            for (let grate = 1; grate <= 3; grate += 1) {
              const lineX = ventX + ventWidth * grate / 4;
              ctx.beginPath();
              ctx.moveTo(lineX, ventY + ventHeight * .12);
              ctx.lineTo(lineX, ventY + ventHeight * .88);
              ctx.stroke();
            }
          } else if ((x * 7 + y * 17) % 31 === 0) {
            const lightX = px + tile * .22;
            const lightY = py + tile * .16;
            ctx.fillStyle = "rgba(247,249,241,.58)";
            roundedRect(lightX, lightY, tile * .56, tile * .10, tile * .04);
            ctx.fill();
            ctx.fillStyle = "rgba(255,255,242,.78)";
            roundedRect(lightX + tile * .08, lightY + tile * .035, tile * .40, Math.max(1, tile * .025), tile * .01);
            ctx.fill();
          }
        }
      }
    }

    const visibleFloorCells = teleporterAimActive ? [] : getPlayerVisibleFloorCells(minX, maxX - 1, minY, maxY - 1);
    if (!teleporterAimActive) {
      drawMainMapPillars();
      drawWallOcclusionShadows(visibleFloorCells, minX, maxX, minY, maxY);
    }
    drawDoor(world.start.x, world.start.y - CORRIDOR_SCALE, "entrance", CORRIDOR_SCALE, CORRIDOR_SCALE);
    drawDoor(world.exit.x, world.exit.y, "exit", world.exit.width, world.exit.height);
    for (const item of world.items) if (!item.found) drawCollectible(item);
    for (const item of world.teleporters) if (!item.found) drawTeleporter(item);
    for (const item of world.meat) if (item.state !== "held" && item.state !== "eaten") drawMeat(item);
    for (const item of world.traps) if (item.state !== "held") drawTrap(item);
    if (teleporterAimActive) {
      if (!monsterDisabled) drawMonsterRangeIndicator();
      drawGiantWorm();
    } else {
      ctx.save();
      clipToPlayerVisibleFloor(visibleFloorCells, tile);
      drawGiantWorm();
      drawMonster();
      ctx.restore();
    }
    for (const item of world.traps) if (item.state === "triggered") drawTrap(item);
    drawPlayer();
    ctx.restore();

    const vignette = ctx.createRadialGradient(view.width / 2, view.height / 2, Math.min(view.width, view.height) * .22, view.width / 2, view.height / 2, Math.max(view.width, view.height) * .72);
    vignette.addColorStop(0, "rgba(248,250,245,.01)");
    vignette.addColorStop(1, "rgba(29,39,40,.13)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, view.width, view.height);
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
    const label = "游戏已暂停 · 滚轮缩放 · 右键拖动 · 左键传送 · Esc 取消";
    ctx.font = "600 13px sans-serif";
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

  function drawDoor(x, y, type, width = 1, height = 1) {
    const tile = view.tile;
    const doorWidth = width * tile;
    const doorHeight = height * tile;
    const centerX = (x + width / 2) * tile;
    const centerY = (y + height / 2) * tile;
    const isExit = type === "exit";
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
    const radius = tile * .28;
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
    if (wormDisabled || !giantWorm || giantWorm.segments.length < 2) return;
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
    ctx.strokeStyle = "#9f172d";
    ctx.lineWidth = tile * GIANT_WORM_WIDTH;
    ctx.stroke();
    ctx.strokeStyle = "rgba(232,61,75,.72)";
    ctx.lineWidth = tile * 1.48;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,132,119,.45)";
    ctx.lineWidth = Math.max(1, tile * 0.24);
    ctx.stroke();

    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(61,7,23,.72)";
    ctx.lineWidth = Math.max(1, tile * 0.19);
    for (let index = 2; index < segments.length - 1; index += 2) {
      const before = segments[index - 1];
      const after = segments[index + 1];
      const point = segments[index];
      const tangentX = after.x - before.x;
      const tangentY = after.y - before.y;
      const tangentLength = Math.hypot(tangentX, tangentY) || 1;
      const normalX = -tangentY / tangentLength;
      const normalY = tangentX / tangentLength;
      const halfWidth = GIANT_WORM_WIDTH * 0.43;
      ctx.beginPath();
      ctx.moveTo((point.x - normalX * halfWidth) * tile, (point.y - normalY * halfWidth) * tile);
      ctx.lineTo((point.x + normalX * halfWidth) * tile, (point.y + normalY * halfWidth) * tile);
      ctx.stroke();
    }

    const head = segments[0];
    const next = segments[1];
    const faceX = giantWorm.active ? giantWorm.faceX : head.x - next.x;
    const faceY = giantWorm.active ? giantWorm.faceY : head.y - next.y;
    ctx.translate(head.x * tile, head.y * tile);
    ctx.rotate(Math.atan2(faceY, faceX));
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

  function drawMonster() {
    if (monsterDisabled || !monster) return;
    if (monster.wormDismemberment) {
      drawWormDismemberedMonster();
      return;
    }
    const tile = view.tile;
    const cx = monster.x * tile;
    const cy = monster.y * tile;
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
      ctx.strokeStyle = "rgba(53,7,20,.96)";
      ctx.lineWidth = 0.034;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.quadraticCurveTo(controlX, controlY, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = "rgba(246,91,91,.78)";
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(rootX - 0.008, rootY);
      ctx.quadraticCurveTo(controlX - 0.008, controlY, tipX - 0.008, tipY);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,132,121,.88)";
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
    const seconds = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
    lastFrame = timestamp;
    if (!gamePaused && !cheatMenuOpen && !teleporterAimActive) animationTime += seconds;
    update(seconds);
    updateCheatCoordinates(seconds);
    updateWormEntryWarning();
    updateGiantWormMovementSound();
    draw();
    requestAnimationFrame(frame);
  }

  const movementKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright", "shift"]);
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key === "h") {
      event.preventDefault();
      if (!event.repeat) toggleCheatMenu();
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
    if (key === "1" || key === "2") {
      event.preventDefault();
      if (!event.repeat && roundActive && !gameOver && !gamePaused && !cheatMenuOpen) selectInventorySlot(Number(key) - 1);
      return;
    }
    if (key === "q") {
      event.preventDefault();
      if (!event.repeat && roundActive && !gameOver && !gamePaused && !cheatMenuOpen) dropInventoryItem();
      return;
    }
    if (movementKeys.has(key)) {
      event.preventDefault();
      if (roundActive && !gameOver && !gamePaused && !cheatMenuOpen && !teleporterAimActive) {
        getAudioContext();
        keys.add(key);
      }
    }
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (!roundActive || gameOver || gamePaused) return;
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
    const selected = inventory[selectedInventorySlot];
    if (selected?.type === "teleporter") beginTeleporterAim();
    else if (selected?.type === "meat") throwMeat();
    else if (selected?.type === "trap") placeTrap();
    else if (!selected) showToast("当前栏位为空，按 1 / 2 或滚轮切换", 1200);
    else showToast("蓝色遗物会在出口自动交付", 1100);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!teleporterAimActive) return;
    const rect = canvas.getBoundingClientRect();
    teleporterAimPointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (teleporterAimDrag?.pointerId === event.pointerId) {
      teleporterAimPanX = teleporterAimDrag.panX + event.clientX - teleporterAimDrag.startX;
      teleporterAimPanY = teleporterAimDrag.panY + event.clientY - teleporterAimDrag.startY;
    }
  });
  canvas.addEventListener("pointerleave", () => {
    if (teleporterAimActive && !teleporterAimDrag) teleporterAimPointer = null;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (teleporterAimDrag?.pointerId === event.pointerId) teleporterAimDrag = null;
  });
  canvas.addEventListener("pointercancel", () => {
    teleporterAimDrag = null;
  });
  canvas.addEventListener("contextmenu", (event) => {
    if (teleporterAimActive) event.preventDefault();
  });
  canvas.addEventListener("wheel", (event) => {
    if (!roundActive || gameOver || gamePaused) return;
    event.preventDefault();
    if (teleporterAimActive) {
      teleporterAimZoom = Math.max(1, Math.min(8, teleporterAimZoom * (event.deltaY < 0 ? 1.14 : 1 / 1.14)));
      return;
    }
    selectInventorySlot(selectedInventorySlot + (event.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("button");
    if (button && !button.disabled) playButtonSound();
  });
  document.querySelector("#newMazeButton").addEventListener("click", startRound);
  document.querySelector("#playAgainButton").addEventListener("click", startRound);
  ui.skipRoundIntro.addEventListener("click", beginRound);
  ui.resumePauseButton.addEventListener("click", togglePause);
  ui.closeCheatMenu.addEventListener("click", () => toggleCheatMenu(false));
  ui.cheatOverlay.addEventListener("click", (event) => {
    if (event.target === ui.cheatOverlay) toggleCheatMenu(false);
  });
  ui.cheatOverlay.querySelectorAll("[data-cheat]").forEach((button) => {
    button.addEventListener("click", () => applyCheat(button.dataset.cheat));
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
    const focusable = [...ui.pauseOverlay.querySelectorAll("button:not([disabled]), [tabindex]:not([tabindex='-1'])")];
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
  startRound();
  requestAnimationFrame(frame);
})();
