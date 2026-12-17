(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("statusMessage");
  const restartBtn = document.getElementById("restartBtn");
  const helpBtn = document.getElementById("helpBtn");
  const levelBtn = document.getElementById("levelBtn");
  const muteBtn = document.getElementById("muteBtn");
  const levelBadge = document.getElementById("levelBadge");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const HUD_HEIGHT = 64;
  const HINT_BAR_HEIGHT = 32;
  const RING_CENTER = { x: 380, y: 318 };

  const PEG_COUNT = 4;
  const PEG_RING_R = 20;
  const PEG_HOOK_RADIUS = 46;
  const WIND_TARGET_ANGLE = Math.PI; // 180-deg sweep around bobbin pegs locks the seam

  const SEAM_THREAD_COST = 20;
  const MISTAKE_THREAD_COST = 10;

  const RESIN_DRIP_INTERVAL = 2.4;
  const RESIN_FALL_TIME = 1.1;
  const RESIN_HARD_TIME = 3.6;
  const RESIN_HIT_COST = 10;
  const MAX_ACTIVE_DRIPS = 3;

  // Repositioning corridor targets across Level 2's 3 puzzle rings
  const RESIN_DROP_ZONES = [
    { x: 145, y: 315 },
    { x: 375, y: 245 },
    { x: 515, y: 325 },
    { x: 235, y: 388 },
    { x: 475, y: 195 },
    { x: 375, y: 424 },
    { x: 605, y: 325 },
  ];

  const OVERLAY_CARD = { w: 560, h: 288, offsetY: 0 };
  const OVERLAY_BTN = {
    x: WIDTH / 2 - 96,
    y: HEIGHT / 2 + OVERLAY_CARD.h / 2 + OVERLAY_CARD.offsetY - 58,
    w: 192,
    h: 40,
  };
  const OVERLAY_NEXT_BTN = {
    x: WIDTH / 2 - 186,
    y: OVERLAY_BTN.y,
    w: 178,
    h: 40,
  };
  const OVERLAY_REPLAY_BTN = {
    x: WIDTH / 2 + 8,
    y: OVERLAY_BTN.y,
    w: 178,
    h: 40,
  };

  const HELP_PILL_BTN = { x: 612, y: 76, w: 92, h: 26 };
  const RESTART_PILL_BTN = { x: 612, y: 108, w: 92, h: 26 };
  const HELP_CARD = { w: 620, h: 360 };
  const HELP_CLOSE_BTN = {
    x: WIDTH / 2 - 86,
    y: HEIGHT / 2 + HELP_CARD.h / 2 - 58,
    w: 172,
    h: 38,
  };
  const PAUSE_CARD = { w: 420, h: 204 };
  const PAUSE_RESUME_BTN = {
    x: WIDTH / 2 - 174,
    y: HEIGHT / 2 + PAUSE_CARD.h / 2 - 58,
    w: 164,
    h: 38,
  };
  const PAUSE_RESTART_BTN = {
    x: WIDTH / 2 + 10,
    y: HEIGHT / 2 + PAUSE_CARD.h / 2 - 58,
    w: 164,
    h: 38,
  };

  // Side panels for Target Seam Pattern and Per-Spool Thread Reserves
  const PATTERN_PANEL = { x: 716, y: 74, w: 226, h: 196 };
  const MECHANISM_PANEL = { x: 716, y: 280, w: 226, h: 280 };

  // Two distinct playable levels: Level 1 (Calm 1-Bobbin, 2-Peg Tutorial) & Level 2 (3-Ring Cavern)
  const LEVELS = [
    {
      id: 1,
      name: "Level 1: Calm Tutorial",
      badgeText: "LEVEL 1 · TUTORIAL",
      hudTitle: "Level 1 — Calm Tutorial (1 Bobbin, 2 Pegs)",
      isTutorial: true,
      hasResinDrips: false,
      idleGearSpeed: 0.18,
      recommendedStarts: [0, 2],
      deadEndHint:
        "Dead end reached! Hint: start on Left Peg [1] or Right Peg [3] to wind through the Central Bobbin.",
      puzzleRings: [{ x: 380, y: 318, r: 165, label: "", hubGearIdx: 0 }],
      nodes: [
        { id: 0, kind: "peg", label: "Left Peg", short: "L-Peg", x: 215, y: 318, spoolMax: 30 },
        { id: 1, kind: "bobbin", label: "Central Bobbin", short: "Bobbin", x: 380, y: 318, spoolMax: 30 },
        { id: 2, kind: "peg", label: "Right Peg", short: "R-Peg", x: 545, y: 318, spoolMax: 30 },
      ],
      seams: [
        [0, 1],
        [1, 2],
      ],
      gears: [{ id: 0, x: 380, y: 318, r: 64, teeth: 14, ratio: 1, phase: 0 }],
      gearEdges: [],
      obstacles: [],
    },
    {
      id: 2,
      name: "Level 2: Multi-Ring Caverns",
      badgeText: "LEVEL 2 · 3 PUZZLE RINGS",
      hudTitle: "Level 2 — 3 Gear-Linked Puzzle Rings",
      isTutorial: false,
      hasResinDrips: true,
      idleGearSpeed: 0.36,
      recommendedStarts: [2, 5],
      deadEndHint:
        "Dead end reached! Hint: start at Hub-W [3] or Hub-E [6] to wind all 10 seams across the 3 rings.",
      puzzleRings: [
        { x: 188, y: 354, r: 118, label: "WEST RING", hubGearIdx: 2 },
        { x: 375, y: 200, r: 114, label: "CROWN RING", hubGearIdx: 6 },
        { x: 562, y: 354, r: 118, label: "EAST RING", hubGearIdx: 4 },
      ],
      nodes: [
        { id: 0, kind: "bobbin", ring: 0, label: "W-Top", short: "W-Top", x: 190, y: 240, spoolMax: 50 },
        { id: 1, kind: "bobbin", ring: 0, label: "W-Left", short: "W-Left", x: 88, y: 398, spoolMax: 30 },
        { id: 2, kind: "bobbin", ring: 0, label: "Hub-W", short: "Hub-W", x: 286, y: 424, spoolMax: 50 },
        { id: 3, kind: "bobbin", ring: 1, label: "Crown", short: "Crown", x: 375, y: 118, spoolMax: 30 },
        { id: 4, kind: "bobbin", ring: 2, label: "E-Top", short: "E-Top", x: 560, y: 240, spoolMax: 50 },
        { id: 5, kind: "bobbin", ring: 2, label: "Hub-E", short: "Hub-E", x: 464, y: 424, spoolMax: 50 },
        { id: 6, kind: "bobbin", ring: 2, label: "E-Right", short: "E-Rgt", x: 662, y: 398, spoolMax: 30 },
      ],
      seams: [
        [0, 1],
        [1, 2],
        [2, 0],
        [0, 3],
        [3, 4],
        [4, 0],
        [4, 5],
        [5, 6],
        [6, 4],
        [2, 5],
      ],
      gears: [
        { id: 0, x: 375, y: 336, r: 48, teeth: 12, ratio: 1, phase: 0 },
        { id: 1, x: 281, y: 345, r: 48, teeth: 12, ratio: -1, phase: 0.26 },
        { id: 2, x: 188, y: 354, r: 48, teeth: 12, ratio: 1, phase: 0 },
        { id: 3, x: 469, y: 345, r: 48, teeth: 12, ratio: -1, phase: 0.26 },
        { id: 4, x: 562, y: 354, r: 48, teeth: 12, ratio: 1, phase: 0 },
        { id: 5, x: 375, y: 266, r: 28, teeth: 7, ratio: -12 / 7, phase: 0.2 },
        { id: 6, x: 375, y: 200, r: 44, teeth: 11, ratio: 12 / 11, phase: 0.1 },
      ],
      gearEdges: [
        [2, 1],
        [1, 0],
        [0, 3],
        [3, 4],
        [0, 5],
        [5, 6],
      ],
      obstacles: [
        { x: 82, y: 165, r: 28, seed: 4.1 },
        { x: 120, y: 505, r: 24, seed: 1.2 },
        { x: 375, y: 516, r: 24, seed: 3.3 },
        { x: 630, y: 165, r: 26, seed: 5.4 },
        { x: 620, y: 505, r: 24, seed: 2.7 },
      ],
    },
  ];

  // Decorative background amber clusters with fossilized fern inclusions
  const AMBER_CLUSTERS = [
    { x: 36, y: 246, scale: 0.82, tilt: -0.25, hasFossil: true },
    { x: 46, y: 496, scale: 1.0, tilt: 0.2, hasFossil: false },
    { x: 248, y: 92, scale: 0.72, tilt: 0.14, hasFossil: false },
    { x: 512, y: 92, scale: 0.72, tilt: -0.14, hasFossil: true },
    { x: 678, y: 266, scale: 0.76, tilt: 0.24, hasFossil: true },
    { x: 678, y: 526, scale: 0.74, tilt: -0.22, hasFossil: false },
  ];

  const keysPressed = new Set();

  const state = {
    levelIndex: 0,
    mode: "playing", // "playing" | "won" | "lost"
    showHelp: false,
    paused: false,
    muted: false,
    loseReason: "",
    loseKind: "depleted", // "depleted" | "deadend" | "resin" | "short"
    time: 0,
    elapsedTime: 0,
    isNewBest: false,
    mistakesCount: 0,
    resinHits: 0,
    unwindCount: 0,
    activeNodeId: null,
    hoveredNodeId: null,
    litSeams: new Set(),
    seamPulse: new Map(),
    woundSeamsOrder: [],
    visitedOrder: [],
    spoolThreads: [],
    pegWraps: [],
    bobbinAngles: [],
    bobbinSpins: [],
    hookedBobbin: null, // { nodeId, entryAngle, lastAngle, sweptAngle }
    windAnims: [], // { nodeId, progress, dir }
    gearAngle: 0,
    gearMomentum: 0,
    gearAngles: [],
    gearVelocities: [],
    gearGlows: [],
    ringAngles: [],
    ringVelocities: [],
    ringGlows: [],
    transferPulses: [],
    isDragging: false,
    pointer: { x: RING_CENTER.x, y: RING_CENTER.y },
    wisp: {
      x: RING_CENTER.x,
      y: 348,
      vx: 0,
      vy: 0,
      radius: 13,
      speed: 280,
      hitFlash: 0,
    },
    tabCycleIndex: 0,
    hadTutorialMistake: false,
    resinDrips: [],
    resinSpawnTimer: 1.4,
    dripHitCooldown: 0,
    dripSpawnIndex: 0,
    particles: [],
    floatingTexts: [],
    ambientMotes: [],
    flashMessage: "",
    flashTimer: 0,
    flashTone: "warn",
  };

  function getLevel() {
    return LEVELS[state.levelIndex];
  }

  function getNodes() {
    return getLevel().nodes;
  }

  function getSeams() {
    return getLevel().seams;
  }

  function getObstacles() {
    return getLevel().obstacles;
  }

  function getGears() {
    return getLevel().gears;
  }

  function getTotalThreadMax() {
    return getNodes().reduce((sum, n) => sum + n.spoolMax, 0);
  }

  function edgeKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  function pointInRect(px, py, rect) {
    return (
      px >= rect.x &&
      px <= rect.x + rect.w &&
      py >= rect.y &&
      py <= rect.y + rect.h
    );
  }

  function normalizeAngleDelta(delta) {
    let d = delta;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function getPendingWindDrain() {
    if (state.hookedBobbin === null || state.activeNodeId === null) return 0;
    const pct = Math.min(
      1,
      Math.abs(state.hookedBobbin.sweptAngle) / WIND_TARGET_ANGLE
    );
    return Math.round(SEAM_THREAD_COST * pct);
  }

  function getEffectiveSpoolThread(nodeId) {
    const base = state.spoolThreads[nodeId] || 0;
    if (state.activeNodeId === nodeId && state.hookedBobbin !== null) {
      return Math.max(0, base - getPendingWindDrain());
    }
    return base;
  }

  function getTotalThread() {
    const nodes = getNodes();
    let total = 0;
    for (let i = 0; i < nodes.length; i++) {
      total += getEffectiveSpoolThread(i);
    }
    return total;
  }

  function createAmbientMotes() {
    const count = getLevel().isTutorial ? 26 : 40;
    const speedScale = getLevel().isTutorial ? 0.65 : 1;
    const motes = [];
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * WIDTH,
        y: HUD_HEIGHT + Math.random() * (HEIGHT - HUD_HEIGHT - HINT_BAR_HEIGHT),
        r: 1.2 + Math.random() * 2.5,
        vx: (Math.random() - 0.5) * 14 * speedScale,
        vy: (-8 - Math.random() * 18) * speedScale,
        alpha: 0.24 + Math.random() * 0.52,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return motes;
  }

  function spawnBurst(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 45 + Math.random() * 135;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        size: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  let audioCtx = null;

  function ensureAudioCtx() {
    if (state.muted) return null;
    const AudioCtor =
      typeof window !== "undefined" &&
      (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtor) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.12, type = "sine", gainVal = 0.08, endFreq = null) {
    const ac = ensureAudioCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playSfx(kind) {
    if (state.muted) return;
    switch (kind) {
      case "anchor":
        playTone(440, 0.11, "triangle", 0.07, 560);
        break;
      case "wind":
        playTone(520, 0.14, "sine", 0.08, 760);
        break;
      case "unwind":
        playTone(560, 0.13, "sine", 0.06, 360);
        break;
      case "gear":
        playTone(220, 0.08, "triangle", 0.05, 300);
        break;
      case "hit":
        playTone(190, 0.2, "sawtooth", 0.07, 95);
        break;
      case "win":
        playTone(523.25, 0.16, "triangle", 0.08, 659.25);
        setTimeout(() => playTone(659.25, 0.18, "triangle", 0.08, 783.99), 90);
        setTimeout(() => playTone(783.99, 0.28, "sine", 0.09, 1046.5), 180);
        break;
      case "lose":
        playTone(240, 0.22, "sawtooth", 0.07, 150);
        setTimeout(() => playTone(165, 0.3, "triangle", 0.07, 105), 130);
        break;
    }
  }

  function toggleMute(forceState) {
    state.muted = typeof forceState === "boolean" ? forceState : !state.muted;
    if (muteBtn) {
      muteBtn.textContent = state.muted ? "Sound: Off (M)" : "Sound: On (M)";
    }
    setStatus(
      state.muted ? "Sound effects muted (M to unmute)." : "Sound effects enabled.",
      true,
      "info"
    );
    if (!state.muted) {
      playSfx("anchor");
    }
  }

  const STORAGE_KEY = "amberCavernsBestV1";

  function loadBestRecords() {
    try {
      if (typeof localStorage === "undefined") return {};
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveBestRecord(levelId, timeSec, stars) {
    const records = loadBestRecords();
    const key = String(levelId);
    const prev = records[key];
    const isBetter =
      !prev ||
      stars > prev.stars ||
      (stars === prev.stars && timeSec < prev.timeSec);
    if (isBetter) {
      records[key] = { timeSec: Number(timeSec.toFixed(2)), stars };
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
        }
      } catch (_) {}
    }
    return { best: records[key], isNewBest: isBetter };
  }

  function getWinStars() {
    const penalties = state.mistakesCount + state.resinHits;
    if (penalties === 0 && state.unwindCount === 0) return 3;
    if (penalties === 0) return 2;
    return 1;
  }

  function spawnFloatingText(x, y, text, color = "#ffd37a") {
    state.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.35,
      maxLife: 1.35,
      vy: -32,
    });
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function wrapTextLines(text, maxWidth, font) {
    ctx.save();
    ctx.font = font;
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    ctx.restore();
    return lines;
  }

  function setStatus(text, flash = false, tone = "info") {
    const resolvedTone = flash && tone === "info" ? "warn" : tone;
    statusEl.textContent = text;
    statusEl.dataset.tone = resolvedTone;
    if (flash) {
      state.flashMessage = text;
      state.flashTimer = 2.0;
      state.flashTone = resolvedTone;
    }
  }

  function syncLevelControls() {
    const lvl = getLevel();
    if (levelBadge) {
      levelBadge.textContent = lvl.badgeText;
    }
    if (levelBtn) {
      levelBtn.textContent =
        state.levelIndex === 0 ? "Switch to Level 2" : "Back to Level 1";
    }
  }

  function loadLevel(index) {
    state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    syncLevelControls();
    resetGame();
  }

  function resetGame(showRestartFlash = false) {
    const lvl = getLevel();
    const nodes = lvl.nodes;
    state.mode = "playing";
    state.paused = false;
    state.loseReason = "";
    state.loseKind = "depleted";
    state.elapsedTime = 0;
    state.isNewBest = false;
    state.mistakesCount = 0;
    state.resinHits = 0;
    state.unwindCount = 0;
    state.activeNodeId = null;
    state.hoveredNodeId = null;
    state.litSeams = new Set();
    state.seamPulse = new Map();
    state.woundSeamsOrder = [];
    state.visitedOrder = [];
    state.spoolThreads = nodes.map((n) => n.spoolMax);
    state.pegWraps = nodes.map(() => 0);
    state.bobbinAngles = nodes.map(() => 0);
    state.bobbinSpins = nodes.map(() => 0);
    state.hookedBobbin = null;
    state.windAnims = [];
    state.gearMomentum = 0;
    state.gearAngles = lvl.gears.map((g) => g.phase);
    state.gearVelocities = lvl.gears.map(() => 0);
    state.gearGlows = lvl.gears.map(() => 0);
    state.ringAngles = lvl.puzzleRings.map(() => 0);
    state.ringVelocities = lvl.puzzleRings.map(() => 0);
    state.ringGlows = lvl.puzzleRings.map(() => 0);
    state.transferPulses = [];
    state.isDragging = false;
    state.tabCycleIndex = 0;
    state.hadTutorialMistake = false;
    state.resinDrips = [];
    state.resinSpawnTimer = 1.4;
    state.dripHitCooldown = 0;
    state.dripSpawnIndex = 0;
    state.wisp.x = RING_CENTER.x;
    state.wisp.y = lvl.isTutorial ? 404 : 348;
    state.wisp.vx = 0;
    state.wisp.vy = 0;
    state.wisp.hitFlash = 0;
    state.particles = [];
    state.floatingTexts = [];
    state.ambientMotes = createAmbientMotes();
    state.flashMessage = "";
    state.flashTimer = 0;
    state.flashTone = "info";

    if (showRestartFlash) {
      spawnBurst(state.wisp.x, state.wisp.y, "#ffd37a", 14);
      setStatus(
        `${lvl.name} restarted — ready to weave!`,
        true,
        "info"
      );
    } else if (lvl.isTutorial) {
      setStatus(
        "Calm Tutorial: Start on Left Peg [1] or Right Peg [3], wind around Central Bobbin [2], then finish on the other peg."
      );
    } else {
      setStatus(
        "Level 2: Wind all 10 seams across 3 rings while avoiding hardening resin drips!"
      );
    }
  }

  function toggleHelp(forceState) {
    state.showHelp =
      typeof forceState === "boolean" ? forceState : !state.showHelp;
    if (state.showHelp) {
      state.paused = false;
    }
    state.isDragging = false;
    state.hookedBobbin = null;
  }

  function togglePause(forceState) {
    if (state.mode !== "playing" || state.showHelp) return;
    state.paused = typeof forceState === "boolean" ? forceState : !state.paused;
    state.isDragging = false;
    state.hookedBobbin = null;
    setStatus(
      state.paused ? "Game paused (press P or click Resume to continue)." : "Game resumed.",
      true,
      "info"
    );
  }

  function isTargetSeam(a, b) {
    const key = edgeKey(a, b);
    return getSeams().some(([u, v]) => edgeKey(u, v) === key);
  }

  function getRemainingSeamsFrom(nodeId) {
    return getSeams().filter(([u, v]) => {
      if (u !== nodeId && v !== nodeId) return false;
      return !state.litSeams.has(edgeKey(u, v));
    });
  }

  function getReachableNextIds(nodeId) {
    if (nodeId === null) return getLevel().recommendedStarts;
    return getRemainingSeamsFrom(nodeId).map(([u, v]) => (u === nodeId ? v : u));
  }

  function cycleWispToNextTarget() {
    if (state.mode !== "playing" || state.showHelp) return;
    const candidates = getReachableNextIds(state.activeNodeId);
    if (candidates.length === 0) return;
    const chosenId = candidates[state.tabCycleIndex % candidates.length];
    state.tabCycleIndex = (state.tabCycleIndex + 1) % candidates.length;
    moveWispToBobbin(chosenId);
  }

  function moveWispToBobbin(nodeId) {
    const nodes = getNodes();
    if (nodeId < 0 || nodeId >= nodes.length) return;
    const node = nodes[nodeId];
    state.wisp.x = node.x;
    state.wisp.y = node.y;
    spawnBurst(node.x, node.y, "#ffd37a", 6);
    const actionWord = state.activeNodeId === null ? "anchor" : "wind";
    setStatus(`Wisp focused on ${node.label} — press Space or Enter to ${actionWord}.`);
  }

  function segmentHitsObstacle(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return null;

    for (const obs of getObstacles()) {
      let t = ((obs.x - x1) * dx + (obs.y - y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const dist = Math.hypot(obs.x - cx, obs.y - cy);
      if (dist <= obs.r + 4) {
        return { type: "obsidian", obs, cx, cy };
      }
    }

    for (const drip of state.resinDrips) {
      if (drip.phase !== "hardened") continue;
      let t = ((drip.tx - x1) * dx + (drip.ty - y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const dist = Math.hypot(drip.tx - cx, drip.ty - cy);
      if (dist <= drip.r + 2) {
        return { type: "resin", drip, cx, cy };
      }
    }
    return null;
  }

  function findFallbackSpoolId() {
    const nodes = getNodes();
    let bestId = 0;
    let bestDist = Infinity;
    for (const n of nodes) {
      if (state.spoolThreads[n.id] <= 0) continue;
      const d = Math.hypot(n.x - state.wisp.x, n.y - state.wisp.y);
      if (d < bestDist) {
        bestDist = d;
        bestId = n.id;
      }
    }
    return bestId;
  }

  function handleResinHit(drip) {
    if (state.dripHitCooldown > 0 || state.mode !== "playing") return;
    state.dripHitCooldown = 0.85;
    state.wisp.hitFlash = 0.45;
    state.resinHits += 1;
    playSfx("hit");
    spawnBurst(drip.tx, drip.ty, "#ff5e3a", 16);

    const targetSpoolId =
      state.activeNodeId !== null ? state.activeNodeId : findFallbackSpoolId();
    const targetNode = getNodes()[targetSpoolId];
    state.spoolThreads[targetSpoolId] = Math.max(
      0,
      state.spoolThreads[targetSpoolId] - RESIN_HIT_COST
    );
    spawnFloatingText(
      drip.tx,
      drip.ty - 14,
      `-${RESIN_HIT_COST} ${targetNode.short}`,
      "#ff7854"
    );
    setStatus(
      `Hardened resin hit! Reposition quickly! (-${RESIN_HIT_COST} ${targetNode.short} thread)`,
      true,
      "danger"
    );

    if (state.spoolThreads[targetSpoolId] <= 0) {
      triggerLose(
        `Hardened resin drained ${targetNode.label} before completing the seam pattern.`,
        "resin"
      );
    }
  }

  function spawnResinDrip() {
    if (state.resinDrips.length >= MAX_ACTIVE_DRIPS) return;
    for (let attempt = 0; attempt < RESIN_DROP_ZONES.length; attempt++) {
      const zone =
        RESIN_DROP_ZONES[
        (state.dripSpawnIndex + attempt) % RESIN_DROP_ZONES.length
        ];
      const tx = zone.x + (Math.random() - 0.5) * 14;
      const ty = zone.y + (Math.random() - 0.5) * 14;
      const overlapsExisting = state.resinDrips.some(
        (d) => Math.hypot(d.tx - tx, d.ty - ty) < 56
      );
      if (!overlapsExisting) {
        state.dripSpawnIndex =
          (state.dripSpawnIndex + attempt + 1) % RESIN_DROP_ZONES.length;
        state.resinDrips.push({
          x: tx,
          y: HUD_HEIGHT + 16,
          startY: HUD_HEIGHT + 16,
          tx,
          ty,
          r: 22,
          phase: "falling",
          timer: 0,
          seed: Math.random() * 6.28,
        });
        return;
      }
    }
  }

  function findNodeAt(x, y, radius = 32) {
    for (const node of getNodes()) {
      if (Math.hypot(x - node.x, y - node.y) <= radius) {
        return node.id;
      }
    }
    return null;
  }

  function findGearAt(x, y) {
    for (const gear of getGears()) {
      if (Math.hypot(x - gear.x, y - gear.y) <= gear.r + 4) {
        return gear.id;
      }
    }
    return null;
  }

  function applyRingImpulse(ringIdx, spinDir, strength) {
    const lvl = getLevel();
    if (ringIdx < 0 || ringIdx >= lvl.puzzleRings.length) return;
    state.ringVelocities[ringIdx] = 1.8 * strength * spinDir;
    state.ringGlows[ringIdx] = Math.min(1, Math.max(state.ringGlows[ringIdx], 0.9 * strength));

    for (const n of lvl.nodes) {
      const nRing = typeof n.ring === "number" ? n.ring : 0;
      if (nRing === ringIdx) {
        state.bobbinSpins[n.id] += 3.2 * strength * spinDir;
      }
    }
  }

  function triggerGearMotion(startGearId, torque = 3.5, dir = 1) {
    const lvl = getLevel();
    const gears = lvl.gears;
    if (startGearId < 0 || startGearId >= gears.length) return;

    state.gearMomentum = 1.0;
    state.gearVelocities[startGearId] = torque * dir;
    state.gearGlows[startGearId] = 1.0;

    lvl.puzzleRings.forEach((ring, rIdx) => {
      if (ring.hubGearIdx === startGearId) {
        applyRingImpulse(rIdx, dir, 1.0);
      }
    });

    const visited = new Set([startGearId]);
    const queue = [{ id: startGearId, dir, hop: 0 }];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [u, v] of lvl.gearEdges) {
        const nextId = u === cur.id ? v : v === cur.id ? u : null;
        if (nextId === null || visited.has(nextId)) continue;
        visited.add(nextId);
        const nextDir = -cur.dir;
        const hop = cur.hop + 1;
        state.transferPulses.push({
          fromGear: cur.id,
          toGear: nextId,
          delay: cur.hop * 0.12,
          progress: 0,
          dir: nextDir,
          strength: Math.max(0.45, 1 - hop * 0.14),
        });
        queue.push({ id: nextId, dir: nextDir, hop });
      }
    }
  }

  function triggerMotionFromNode(nodeId, windDir = 1) {
    const lvl = getLevel();
    const node = lvl.nodes[nodeId];
    if (!node) return;
    const ringIdx = typeof node.ring === "number" ? node.ring : 0;
    const ring = lvl.puzzleRings[ringIdx];
    const hubGearId = ring && typeof ring.hubGearIdx === "number" ? ring.hubGearIdx : 0;
    triggerGearMotion(hubGearId, 4.0, windDir);
  }

  function spendInvalidThread(fromId, reasonText) {
    const fromNode = getNodes()[fromId];
    state.mistakesCount += 1;
    playSfx("hit");
    if (getLevel().isTutorial) {
      state.hadTutorialMistake = true;
    }
    state.spoolThreads[fromId] = Math.max(
      0,
      state.spoolThreads[fromId] - MISTAKE_THREAD_COST
    );
    spawnFloatingText(
      fromNode.x,
      fromNode.y - 28,
      `-${MISTAKE_THREAD_COST} ${fromNode.short}`,
      "#ff945c"
    );
    setStatus(
      `${reasonText} (-${MISTAKE_THREAD_COST} ${fromNode.short} thread)`,
      true,
      "warn"
    );
    if (state.spoolThreads[fromId] <= 0) {
      triggerLose(
        `${fromNode.label} thread emptied before completing the seam pattern.`,
        "depleted"
      );
    }
  }

  function selectOrLinkNode(nodeId, windDir = 1, skipAnim = false) {
    if (state.mode !== "playing" || nodeId === null) return false;

    const nodes = getNodes();
    const seams = getSeams();
    const lvl = getLevel();
    const targetNode = nodes[nodeId];

    // Anchor initial peg or bobbin
    if (state.activeNodeId === null) {
      state.activeNodeId = nodeId;
      state.visitedOrder.push(nodeId);
      state.pegWraps[nodeId] = 1;
      state.bobbinSpins[nodeId] = 5.0 * windDir;
      triggerMotionFromNode(nodeId, windDir);
      state.tabCycleIndex = 0;
      state.windAnims.push({ nodeId, progress: 0, dir: windDir });
      playSfx("anchor");
      spawnBurst(targetNode.x, targetNode.y, "#ffd37a", 14);
      setStatus(
        lvl.isTutorial
          ? `Anchored on ${targetNode.label}. Now click or circle-drag around Central Bobbin!`
          : `Anchored on ${targetNode.label} (${state.spoolThreads[nodeId]}/${targetNode.spoolMax} thread). Follow a glowing NEXT ring!`
      );
      return true;
    }

    if (state.activeNodeId === nodeId) {
      return false;
    }

    const fromId = state.activeNodeId;
    const fromNode = nodes[fromId];

    const hit = segmentHitsObstacle(
      fromNode.x,
      fromNode.y,
      targetNode.x,
      targetNode.y
    );
    if (hit) {
      playSfx("hit");
      spawnBurst(hit.cx, hit.cy, "#ff5e3a", 18);
      state.wisp.hitFlash = 0.35;
      spawnFloatingText(
        hit.cx,
        hit.cy - 14,
        hit.type === "resin" ? "RESIN BLOCK" : "OBSIDIAN",
        "#ff7854"
      );
      setStatus(
        hit.type === "resin"
          ? "Path blocked by hardened resin! Reposition or wait."
          : "Thread blocked by obsidian outcrop!",
        true,
        "danger"
      );
      return false;
    }

    if (!isTargetSeam(fromId, nodeId)) {
      spawnBurst(targetNode.x, targetNode.y, "#ff7847", 14);
      spendInvalidThread(
        fromId,
        `No seam in target pattern between ${fromNode.short} and ${targetNode.short}.`
      );
      return false;
    }

    const key = edgeKey(fromId, nodeId);
    if (state.litSeams.has(key)) {
      spawnBurst(targetNode.x, targetNode.y, "#ffaa44", 12);
      spendInvalidThread(fromId, "That seam is already wound!");
      return false;
    }

    if (state.spoolThreads[fromId] < SEAM_THREAD_COST) {
      state.spoolThreads[fromId] = 0;
      spawnBurst(fromNode.x, fromNode.y, "#ff5e3a", 16);
      triggerLose(
        `${fromNode.label} ran out of thread (${SEAM_THREAD_COST} needed).`,
        "short"
      );
      return false;
    }

    // Valid thread wind: consume limited thread from source node
    state.spoolThreads[fromId] -= SEAM_THREAD_COST;
    spawnFloatingText(
      fromNode.x,
      fromNode.y - 26,
      `-${SEAM_THREAD_COST} ${fromNode.short}`,
      "#ffd37a"
    );
    state.litSeams.add(key);
    state.seamPulse.set(key, 1.0);
    state.woundSeamsOrder.push({
      fromId,
      toId: nodeId,
      key,
      dir: windDir,
      cost: SEAM_THREAD_COST,
    });
    state.activeNodeId = nodeId;
    state.visitedOrder.push(nodeId);
    state.pegWraps[nodeId] += 1;
    state.bobbinSpins[fromId] = 5.5 * windDir;
    state.bobbinSpins[nodeId] = 8.0 * windDir;
    triggerMotionFromNode(nodeId, windDir);
    state.tabCycleIndex = 0;
    state.hadTutorialMistake = false;
    state.resinDrips = [];
    state.resinSpawnTimer = 1.4;
    state.dripHitCooldown = 0;
    state.dripSpawnIndex = 0;

    if (!skipAnim) {
      state.windAnims.push({ nodeId, progress: 0, dir: windDir });
    }
    spawnBurst(targetNode.x, targetNode.y, "#ffe08a", 20);

    if (state.litSeams.size === seams.length) {
      state.mode = "won";
      const { isNewBest } = saveBestRecord(lvl.id, state.elapsedTime, getWinStars());
      state.isNewBest = isNewBest;
      playSfx("win");
      for (const n of nodes) {
        state.bobbinSpins[n.id] = 8.0;
        spawnBurst(n.x, n.y, "#ffd37a", 16);
      }
      if (lvl.isTutorial) {
        setStatus(
          "Level 1 Tutorial Complete! Click Next: Level 2 (or press Enter) to play the full cavern stage.",
          false,
          "success"
        );
      } else {
        setStatus(
          "Target Seam Pattern Complete! Press R or click Restart to play again.",
          false,
          "success"
        );
      }
      return true;
    }

    const remainingFromHere = getRemainingSeamsFrom(state.activeNodeId);
    if (remainingFromHere.length === 0) {
      triggerLose(lvl.deadEndHint, "deadend");
      return true;
    }

    if (state.spoolThreads[nodeId] < SEAM_THREAD_COST) {
      triggerLose(
        `${targetNode.label} has only ${state.spoolThreads[nodeId]} thread left—too short for the next seam!`,
        "short"
      );
      return true;
    }

    const leftSeams = seams.length - state.litSeams.size;
    playSfx("wind");
    setStatus(
      lvl.isTutorial && state.litSeams.size === 1
        ? `Great! Wound onto ${targetNode.label} (1/${seams.length}). Now finish at the remaining peg!`
        : `Wound ${state.litSeams.size}/${seams.length} (${leftSeams} left) · ${targetNode.short}: ${state.spoolThreads[nodeId]}/${targetNode.spoolMax} thread.`,
      false,
      "success"
    );
    return true;
  }

  function unwindLastSeam() {
    if (state.mode !== "playing") return;
    state.hookedBobbin = null;
    const nodes = getNodes();
    const seams = getSeams();

    if (state.woundSeamsOrder.length === 0) {
      if (state.activeNodeId !== null) {
        const prev = nodes[state.activeNodeId];
        state.pegWraps[state.activeNodeId] = Math.max(
          0,
          state.pegWraps[state.activeNodeId] - 1
        );
        state.activeNodeId = null;
        state.visitedOrder = [];
        setStatus(`Unwound starting anchor from ${prev.label}.`);
      }
      return;
    }

    const last = state.woundSeamsOrder.pop();
    state.unwindCount += 1;
    state.litSeams.delete(last.key);
    state.seamPulse.delete(last.key);
    state.visitedOrder.pop();
    state.pegWraps[last.toId] = Math.max(0, state.pegWraps[last.toId] - 1);
    state.activeNodeId = last.fromId;
    const backNode = nodes[last.fromId];
    state.spoolThreads[last.fromId] = Math.min(
      backNode.spoolMax,
      state.spoolThreads[last.fromId] + last.cost
    );
    state.bobbinSpins[last.toId] = -5.5 * last.dir;
    state.gearMomentum = 0.5;
    state.tabCycleIndex = 0;
    playSfx("unwind");
    spawnBurst(backNode.x, backNode.y, "#ffca7a", 10);
    spawnFloatingText(
      backNode.x,
      backNode.y - 26,
      `+${last.cost} ${backNode.short}`,
      "#a6eb8a"
    );
    setStatus(
      `Unwound seam back to ${backNode.label} (${state.litSeams.size}/${seams.length}) · +${last.cost} thread refunded.`,
      false,
      "success"
    );
  }

  function triggerLose(reason, kind = "depleted") {
    state.mode = "lost";
    state.loseReason = reason;
    state.loseKind = kind;
    state.hookedBobbin = null;
    playSfx("lose");
    setStatus(`${reason} Press R or Restart to try again.`, false, "danger");
  }

  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WIDTH,
      y: ((clientY - rect.top) / rect.height) * HEIGHT,
    };
  }

  // Mouse & Touch Input
  function handlePointerDown(pos) {
    state.pointer = pos;

    if (state.showHelp) {
      if (
        pointInRect(pos.x, pos.y, HELP_CLOSE_BTN) ||
        pointInRect(pos.x, pos.y, HELP_PILL_BTN)
      ) {
        toggleHelp(false);
      }
      return;
    }

    if (state.paused) {
      if (pointInRect(pos.x, pos.y, PAUSE_RESUME_BTN)) {
        togglePause(false);
      } else if (pointInRect(pos.x, pos.y, PAUSE_RESTART_BTN)) {
        resetGame(true);
      }
      return;
    }

    if (pointInRect(pos.x, pos.y, HELP_PILL_BTN)) {
      toggleHelp(true);
      return;
    }

    if (state.mode === "playing" && pointInRect(pos.x, pos.y, RESTART_PILL_BTN)) {
      resetGame(true);
      return;
    }

    if (state.mode !== "playing") {
      if (state.mode === "won") {
        if (pointInRect(pos.x, pos.y, OVERLAY_NEXT_BTN)) {
          if (state.levelIndex < LEVELS.length - 1) {
            loadLevel(state.levelIndex + 1);
          } else {
            resetGame(true);
          }
          return;
        }
        if (pointInRect(pos.x, pos.y, OVERLAY_REPLAY_BTN)) {
          if (state.levelIndex < LEVELS.length - 1) {
            resetGame(true);
          } else {
            loadLevel(0);
          }
          return;
        }
      } else if (pointInRect(pos.x, pos.y, OVERLAY_BTN)) {
        resetGame(true);
      }
      return;
    }

    const hitId = findNodeAt(pos.x, pos.y, 32);
    if (hitId !== null) {
      const node = getNodes()[hitId];
      state.wisp.x = node.x;
      state.wisp.y = node.y;

      if (state.activeNodeId === null || hitId !== state.activeNodeId) {
        selectOrLinkNode(hitId, 1, false);
      }
      if (state.mode === "playing") {
        state.isDragging = true;
      }
      return;
    }

    const gearId = findGearAt(pos.x, pos.y);
    if (gearId !== null) {
      const gear = getGears()[gearId];
      triggerGearMotion(gearId, 4.5, 1);
      playSfx("gear");
      spawnBurst(gear.x, gear.y, "#ffd37a", 12);
      setStatus(
        getLevel().puzzleRings.length > 1
          ? "Gear turned! Rotational motion transferring to connected puzzle rings."
          : "Gear turned! Coupled ring spinning smoothly."
      );
    }
  }

  function handlePointerMove(pos) {
    state.pointer = pos;
    state.hoveredNodeId = findNodeAt(pos.x, pos.y, 34);

    if (
      state.showHelp ||
      state.paused ||
      !state.isDragging ||
      state.mode !== "playing" ||
      state.activeNodeId === null
    ) {
      return;
    }

    const nodes = getNodes();

    if (state.hookedBobbin !== null) {
      const nb = nodes[state.hookedBobbin.nodeId];
      const dist = Math.hypot(pos.x - nb.x, pos.y - nb.y);

      if (dist > PEG_HOOK_RADIUS + 22) {
        state.hookedBobbin = null;
        return;
      }

      if (dist >= 8) {
        const curAngle = Math.atan2(pos.y - nb.y, pos.x - nb.x);
        const delta = normalizeAngleDelta(curAngle - state.hookedBobbin.lastAngle);
        state.hookedBobbin.sweptAngle += delta;
        state.hookedBobbin.lastAngle = curAngle;
        state.bobbinAngles[nb.id] += delta * 0.55;
      }

      if (Math.abs(state.hookedBobbin.sweptAngle) >= WIND_TARGET_ANGLE) {
        const targetId = state.hookedBobbin.nodeId;
        const dir = state.hookedBobbin.sweptAngle >= 0 ? 1 : -1;
        state.hookedBobbin = null;
        state.wisp.x = nb.x;
        state.wisp.y = nb.y;
        selectOrLinkNode(targetId, dir, true);
      }
      return;
    }

    const nearId = findNodeAt(pos.x, pos.y, PEG_HOOK_RADIUS);
    if (nearId !== null && nearId !== state.activeNodeId) {
      const fromNode = nodes[state.activeNodeId];
      const targetNode = nodes[nearId];

      const hit = segmentHitsObstacle(
        fromNode.x,
        fromNode.y,
        targetNode.x,
        targetNode.y
      );
      if (hit) {
        spawnBurst(hit.cx, hit.cy, "#ff5e3a", 16);
        state.wisp.hitFlash = 0.35;
        state.isDragging = false;
        spawnFloatingText(
          hit.cx,
          hit.cy - 14,
          hit.type === "resin" ? "RESIN BLOCK" : "OBSIDIAN",
          "#ff7854"
        );
        setStatus(
          hit.type === "resin"
            ? "Path blocked by hardened resin! Reposition or wait."
            : "Thread blocked by obsidian outcrop!",
          true,
          "danger"
        );
        return;
      }

      const key = edgeKey(state.activeNodeId, nearId);
      if (!isTargetSeam(state.activeNodeId, nearId) || state.litSeams.has(key)) {
        selectOrLinkNode(nearId);
        state.isDragging = false;
        return;
      }

      if (state.spoolThreads[state.activeNodeId] < SEAM_THREAD_COST) {
        selectOrLinkNode(nearId);
        state.isDragging = false;
        return;
      }

      const entryAngle = Math.atan2(pos.y - targetNode.y, pos.x - targetNode.x);
      state.hookedBobbin = {
        nodeId: nearId,
        entryAngle,
        lastAngle: entryAngle,
        sweptAngle: 0,
      };
      setStatus(
        `Hooked ${targetNode.label} — circle around to wind (${SEAM_THREAD_COST} thread)!`
      );
    }
  }

  function handlePointerUp() {
    if (!state.showHelp && state.hookedBobbin !== null && state.mode === "playing") {
      if (Math.abs(state.hookedBobbin.sweptAngle) >= Math.PI * 0.45) {
        const targetId = state.hookedBobbin.nodeId;
        const dir = state.hookedBobbin.sweptAngle >= 0 ? 1 : -1;
        state.hookedBobbin = null;
        selectOrLinkNode(targetId, dir, true);
      } else {
        state.hookedBobbin = null;
        setStatus(
          "Sweep around the pegs (or click the node) to finish winding.",
          true
        );
      }
    }
    state.isDragging = false;
  }

  canvas.addEventListener("mousedown", (e) => {
    handlePointerDown(getCanvasCoords(e.clientX, e.clientY));
  });

  canvas.addEventListener("mousemove", (e) => {
    handlePointerMove(getCanvasCoords(e.clientX, e.clientY));
  });

  window.addEventListener("mouseup", handlePointerUp);

  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches && e.touches.length > 0) {
        e.preventDefault();
        handlePointerDown(getCanvasCoords(e.touches[0].clientX, e.touches[0].clientY));
      }
    },
    { passive: false }
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches && e.touches.length > 0) {
        e.preventDefault();
        handlePointerMove(getCanvasCoords(e.touches[0].clientX, e.touches[0].clientY));
      }
    },
    { passive: false }
  );

  window.addEventListener("touchend", handlePointerUp);
  window.addEventListener("touchcancel", handlePointerUp);

  // Keyboard Input
  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (
      [
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        " ",
        "backspace",
        "tab",
      ].includes(key)
    ) {
      e.preventDefault();
    }
    keysPressed.add(key);

    if (key === "h") {
      toggleHelp();
      return;
    }

    if (key === "m") {
      toggleMute();
      return;
    }

    if (key === "escape" && state.showHelp) {
      toggleHelp(false);
      return;
    }

    if (key === "p" || (key === "escape" && state.paused)) {
      togglePause();
      return;
    }

    if (key === "r") {
      toggleHelp(false);
      resetGame(true);
      return;
    }

    if (state.showHelp || state.paused) return;

    // Advance from Level 1 win screen into Level 2, or instant restart on Level 2 win / any loss
    if (state.mode === "won" && (key === "enter" || key === " " || key === "n")) {
      if (state.levelIndex < LEVELS.length - 1) {
        loadLevel(state.levelIndex + 1);
      } else {
        resetGame(true);
      }
      return;
    }

    if (state.mode === "lost" && (key === "enter" || key === " ")) {
      resetGame(true);
      return;
    }

    if (key === "tab" && state.mode === "playing") {
      cycleWispToNextTarget();
      return;
    }

    if (["1", "2", "3", "4", "5", "6", "7"].includes(key) && state.mode === "playing") {
      const idx = Number(key) - 1;
      if (idx < getNodes().length) {
        moveWispToBobbin(idx);
      }
      return;
    }

    if ((key === "z" || key === "backspace") && state.mode === "playing") {
      unwindLastSeam();
      return;
    }

    if ((key === " " || key === "enter") && state.mode === "playing") {
      const nearId = findNodeAt(state.wisp.x, state.wisp.y, 36);
      if (nearId !== null) {
        selectOrLinkNode(nearId, 1, false);
      } else {
        setStatus(
          "Move the wisp onto a peg/bobbin with WASD/Arrows or press Tab to jump to one.",
          true
        );
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keysPressed.delete(e.key.toLowerCase());
  });

  restartBtn.addEventListener("click", () => {
    toggleHelp(false);
    resetGame(true);
  });

  if (helpBtn) {
    helpBtn.addEventListener("click", () => toggleHelp());
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", () => toggleMute());
  }

  if (levelBtn) {
    levelBtn.addEventListener("click", () => {
      toggleHelp(false);
      loadLevel(state.levelIndex === 0 ? 1 : 0);
    });
  }

  // Simulation Update
  function update(dt) {
    if (state.paused) return;
    const lvl = getLevel();
    const nodes = lvl.nodes;
    state.time += dt;

    if (state.flashTimer > 0) {
      state.flashTimer = Math.max(0, state.flashTimer - dt);
    }
    if (state.wisp.hitFlash > 0) {
      state.wisp.hitFlash = Math.max(0, state.wisp.hitFlash - dt);
    }
    if (state.dripHitCooldown > 0) {
      state.dripHitCooldown = Math.max(0, state.dripHitCooldown - dt);
    }

    const gearSpeed = lvl.idleGearSpeed + state.gearMomentum * 2.4;
    state.gearAngle += gearSpeed * dt;
    state.gearMomentum = Math.max(0, state.gearMomentum - dt * 0.75);

    for (let i = 0; i < lvl.gears.length; i++) {
      const g = lvl.gears[i];
      const vel = state.gearVelocities[i] || 0;
      state.gearAngles[i] = (state.gearAngles[i] || 0) + (lvl.idleGearSpeed * g.ratio + vel) * dt;
      state.gearVelocities[i] = vel * Math.max(0, 1 - dt * 2.4);
      state.gearGlows[i] = Math.max(0, (state.gearGlows[i] || 0) - dt * 0.9);
    }

    for (let r = 0; r < lvl.puzzleRings.length; r++) {
      const rv = state.ringVelocities[r] || 0;
      state.ringAngles[r] = (state.ringAngles[r] || 0) + (lvl.idleGearSpeed * 0.35 + rv) * dt;
      state.ringVelocities[r] = rv * Math.max(0, 1 - dt * 2.0);
      state.ringGlows[r] = Math.max(0, (state.ringGlows[r] || 0) - dt * 0.75);
    }

    for (let i = state.transferPulses.length - 1; i >= 0; i--) {
      const tp = state.transferPulses[i];
      if (tp.delay > 0) {
        tp.delay = Math.max(0, tp.delay - dt);
        continue;
      }
      tp.progress += dt * 4.5;
      if (tp.progress >= 1) {
        const destGear = lvl.gears[tp.toGear];
        if (destGear) {
          state.gearVelocities[tp.toGear] = 3.8 * tp.strength * tp.dir;
          state.gearGlows[tp.toGear] = Math.max(state.gearGlows[tp.toGear] || 0, tp.strength);
          spawnBurst(destGear.x, destGear.y, "#ffe296", 6);
        }
        lvl.puzzleRings.forEach((ring, rIdx) => {
          if (ring.hubGearIdx === tp.toGear) {
            applyRingImpulse(rIdx, tp.dir, tp.strength);
          }
        });
        state.transferPulses.splice(i, 1);
      }
    }

    for (let i = 0; i < nodes.length; i++) {
      state.bobbinAngles[i] += state.bobbinSpins[i] * dt;
      state.bobbinSpins[i] = Math.max(0, state.bobbinSpins[i] - dt * 4.2);
    }

    for (let i = state.windAnims.length - 1; i >= 0; i--) {
      state.windAnims[i].progress += dt * 4.2;
      if (state.windAnims[i].progress >= 1) {
        state.windAnims.splice(i, 1);
      }
    }

    for (const [k, v] of state.seamPulse.entries()) {
      const next = v - dt * 1.4;
      if (next <= 0) state.seamPulse.delete(k);
      else state.seamPulse.set(k, next);
    }

    for (const m of state.ambientMotes) {
      m.x += m.vx * dt + Math.sin(state.time * 1.4 + m.phase) * 6 * dt;
      m.y += m.vy * dt;
      if (m.y < HUD_HEIGHT - 10) {
        m.y = HEIGHT - HINT_BAR_HEIGHT - 4;
        m.x = Math.random() * WIDTH;
      }
      if (m.x < 0) m.x = WIDTH;
      if (m.x > WIDTH) m.x = 0;
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
      }
    }

    if (state.mode === "playing" && !state.showHelp) {
      state.elapsedTime += dt;
      let mx = 0;
      let my = 0;
      if (keysPressed.has("a") || keysPressed.has("arrowleft")) mx -= 1;
      if (keysPressed.has("d") || keysPressed.has("arrowright")) mx += 1;
      if (keysPressed.has("w") || keysPressed.has("arrowup")) my -= 1;
      if (keysPressed.has("s") || keysPressed.has("arrowdown")) my += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;

        const nextX = state.wisp.x + mx * state.wisp.speed * dt;
        const nextY = state.wisp.y + my * state.wisp.speed * dt;

        const margin = state.wisp.radius + 14;
        state.wisp.x = Math.max(margin, Math.min(WIDTH - margin, nextX));
        state.wisp.y = Math.max(
          HUD_HEIGHT + margin,
          Math.min(HEIGHT - HINT_BAR_HEIGHT - margin, nextY)
        );

        for (const obs of getObstacles()) {
          const dx = state.wisp.x - obs.x;
          const dy = state.wisp.y - obs.y;
          const dist = Math.hypot(dx, dy);
          const minDist = state.wisp.radius + obs.r;
          if (dist < minDist && dist > 0.001) {
            const push = minDist - dist;
            state.wisp.x += (dx / dist) * push;
            state.wisp.y += (dy / dist) * push;
            state.wisp.hitFlash = 0.12;
          }
        }
      }

      // Active hardening resin drips in Level 2 force rapid repositioning
      if (lvl.hasResinDrips) {
        state.resinSpawnTimer -= dt;
        if (state.resinSpawnTimer <= 0) {
          spawnResinDrip();
          state.resinSpawnTimer = RESIN_DRIP_INTERVAL;
        }

        for (let i = state.resinDrips.length - 1; i >= 0; i--) {
          const drip = state.resinDrips[i];
          drip.timer += dt;

          if (drip.phase === "falling") {
            const p = Math.min(1, drip.timer / RESIN_FALL_TIME);
            drip.y = drip.startY + (drip.ty - drip.startY) * (p * p);
            if (drip.timer >= RESIN_FALL_TIME) {
              drip.phase = "hardened";
              drip.timer = 0;
              drip.y = drip.ty;
              spawnBurst(drip.tx, drip.ty, "#ffae38", 12);
            }
          } else {
            // Check wisp collision against hardened resin puddle
            const dx = state.wisp.x - drip.tx;
            const dy = state.wisp.y - drip.ty;
            const dist = Math.hypot(dx, dy);
            const minDist = drip.r + state.wisp.radius;
            if (dist < minDist) {
              const nx = dist > 0.001 ? dx / dist : 1;
              const ny = dist > 0.001 ? dy / dist : 0;
              state.wisp.x = drip.tx + nx * (minDist + 3);
              state.wisp.y = drip.ty + ny * (minDist + 3);
              handleResinHit(drip);
            }

            // Check active drag cursor crossing hardened resin
            if (
              state.isDragging &&
              Math.hypot(state.pointer.x - drip.tx, state.pointer.y - drip.ty) <=
              drip.r + 4
            ) {
              state.isDragging = false;
              state.hookedBobbin = null;
              handleResinHit(drip);
            }

            if (drip.timer >= RESIN_HARD_TIME) {
              state.resinDrips.splice(i, 1);
            }
          }
        }
      }
    }
  }

  // Background Cavern Scene
  function drawBackground() {
    const bgGrad = ctx.createRadialGradient(
      RING_CENTER.x,
      HEIGHT * 0.5,
      40,
      WIDTH * 0.5,
      HEIGHT * 0.5,
      WIDTH * 0.72
    );
    bgGrad.addColorStop(0, getLevel().isTutorial ? "#381e0c" : "#331b0b");
    bgGrad.addColorStop(0.55, "#1b0e06");
    bgGrad.addColorStop(1, "#090503");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = "#120904";
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    const topPeaks = [0, 95, 195, 310, 440, 560, 685, 810, 960];
    const topHeights = [38, 20, 42, 18, 32, 22, 40, 18, 36];
    for (let i = 0; i < topPeaks.length; i++) {
      ctx.lineTo(topPeaks[i], HUD_HEIGHT + topHeights[i]);
    }
    ctx.lineTo(WIDTH, HUD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    const pulse = 0.24 + 0.12 * Math.sin(state.time * 2.1);
    ctx.strokeStyle = `rgba(255, 166, 54, ${pulse})`;
    ctx.lineWidth = 2;
    const veins = [
      [[24, 145], [110, 205], [185, 260]],
      [[60, 515], [150, 466], [230, 454]],
      [[685, 195], [625, 232], [575, 260]],
      [[675, 515], [600, 476], [530, 454]],
    ];
    for (const vein of veins) {
      ctx.beginPath();
      ctx.moveTo(vein[0][0], vein[0][1]);
      for (let i = 1; i < vein.length; i++) {
        ctx.lineTo(vein[i][0], vein[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    for (const c of AMBER_CLUSTERS) {
      drawAmberCrystalCluster(c.x, c.y, c.scale, c.tilt, c.hasFossil);
    }

    for (const m of state.ambientMotes) {
      ctx.fillStyle = `rgba(255, 205, 110, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAmberCrystalCluster(x, y, scale, tilt, hasFossil) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
    glow.addColorStop(0, "rgba(255, 168, 48, 0.34)");
    glow.addColorStop(1, "rgba(255, 140, 20, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    const shards = [
      { pts: [[-18, 28], [-12, -26], [4, -40], [18, 28]], color: "rgba(255, 145, 28, 0.72)" },
      { pts: [[-30, 32], [-26, -6], [-10, -14], [-8, 32]], color: "rgba(255, 185, 72, 0.62)" },
      { pts: [[6, 32], [10, -18], [26, -4], [24, 32]], color: "rgba(232, 112, 18, 0.68)" },
    ];
    for (const shard of shards) {
      ctx.fillStyle = shard.color;
      ctx.strokeStyle = "rgba(255, 224, 145, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(shard.pts[0][0], shard.pts[0][1]);
      for (let i = 1; i < shard.pts.length; i++) {
        ctx.lineTo(shard.pts[i][0], shard.pts[i][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (hasFossil) {
      ctx.strokeStyle = "rgba(74, 30, 6, 0.75)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(-2, -4, 3, -18);
      ctx.stroke();
      for (let f = -10; f <= 6; f += 6) {
        ctx.beginPath();
        ctx.moveTo(0, f);
        ctx.lineTo(-6, f - 4);
        ctx.moveTo(0, f);
        ctx.lineTo(6, f - 3);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawPuzzleRingAndGears() {
    const lvl = getLevel();
    const gears = getGears();
    const nodes = getNodes();
    ctx.save();

    // Draw every puzzle ring in the current level with rotating index notches
    for (let rIdx = 0; rIdx < lvl.puzzleRings.length; rIdx++) {
      const ring = lvl.puzzleRings[rIdx];
      const rGlow = state.ringGlows[rIdx] || 0;
      const rAngle = state.ringAngles[rIdx] || 0;

      ctx.strokeStyle =
        rGlow > 0.1
          ? `rgba(255, 196, 84, ${0.18 + rGlow * 0.25})`
          : "rgba(255, 180, 76, 0.16)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(ring.x, ring.y);
      ctx.rotate(rAngle);

      ctx.strokeStyle =
        rGlow > 0.1
          ? `rgba(255, 235, 155, ${0.35 + rGlow * 0.55})`
          : "rgba(255, 206, 120, 0.28)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const lugCount = 12;
      for (let k = 0; k < lugCount; k++) {
        const la = (Math.PI * 2 * k) / lugCount;
        const lx1 = Math.cos(la) * (ring.r - 5);
        const ly1 = Math.sin(la) * (ring.r - 5);
        const lx2 = Math.cos(la) * (ring.r + 5);
        const ly2 = Math.sin(la) * (ring.r + 5);
        ctx.strokeStyle =
          rGlow > 0.1 ? "rgba(255, 240, 175, 0.9)" : "rgba(235, 165, 76, 0.48)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(lx1, ly1);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
      }
      ctx.restore();

      if (ring.label) {
        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = rGlow > 0.15 ? "#fff1ba" : "rgba(255, 208, 128, 0.58)";
        ctx.fillText(
          rGlow > 0.15 ? `${ring.label} · TURNING` : ring.label,
          ring.x,
          ring.y + ring.r - 12
        );
      }
    }

    for (const node of nodes) {
      const ringIdx = typeof node.ring === "number" ? node.ring : 0;
      const ring = lvl.puzzleRings[ringIdx];
      const hub =
        ring && typeof ring.hubGearIdx === "number"
          ? gears[ring.hubGearIdx]
          : gears[0];
      const rGlow = state.ringGlows[ringIdx] || 0;
      ctx.strokeStyle = `rgba(255, 178, 66, ${0.15 + rGlow * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(node.x, node.y);
      ctx.stroke();
    }

    for (const [u, v] of lvl.gearEdges) {
      const g1 = gears[u];
      const g2 = gears[v];
      const edgeGlow = Math.max(state.gearGlows[u] || 0, state.gearGlows[v] || 0);
      ctx.strokeStyle = `rgba(255, 205, 110, ${0.22 + edgeGlow * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g1.x, g1.y);
      ctx.lineTo(g2.x, g2.y);
      ctx.stroke();
    }

    for (const gear of gears) {
      drawCogGear(
        gear.x,
        gear.y,
        gear.r,
        gear.teeth,
        state.gearAngles[gear.id] || gear.phase,
        Math.max(state.gearMomentum * 0.5, state.gearGlows[gear.id] || 0)
      );
    }

    for (const tp of state.transferPulses) {
      if (tp.delay > 0) continue;
      const g1 = gears[tp.fromGear];
      const g2 = gears[tp.toGear];
      if (!g1 || !g2) continue;
      const px = g1.x + (g2.x - g1.x) * tp.progress;
      const py = g1.y + (g2.y - g1.y) * tp.progress;
      ctx.fillStyle = "#fff5c2";
      ctx.shadowColor = "#ffaa22";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawCogGear(x, y, outerR, teeth, angle, momentum) {
    const innerR = outerR - 8;
    const hubR = outerR * 0.34;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const glowAlpha = 0.12 + momentum * 0.28;
    const gearGlow = ctx.createRadialGradient(0, 0, hubR, 0, 0, outerR + 12);
    gearGlow.addColorStop(0, `rgba(255, 170, 50, ${glowAlpha})`);
    gearGlow.addColorStop(1, "rgba(255, 140, 20, 0)");
    ctx.fillStyle = gearGlow;
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.32;
      const a3 = a0 + step * 0.68;
      const a4 = a0 + step * 0.78;

      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);

      ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
    }
    ctx.closePath();

    const metalGrad = ctx.createRadialGradient(-6, -6, 4, 0, 0, outerR);
    metalGrad.addColorStop(0, "#63401f");
    metalGrad.addColorStop(0.65, "#3a2210");
    metalGrad.addColorStop(1, "#211208");
    ctx.fillStyle = metalGrad;
    ctx.fill();

    ctx.strokeStyle =
      momentum > 0.15 ? "rgba(255, 208, 112, 0.75)" : "rgba(218, 148, 68, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 188, 90, 0.3)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    for (let s = 0; s < 4; s++) {
      const sa = (Math.PI / 2) * s;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * hubR, Math.sin(sa) * hubR);
      ctx.lineTo(Math.cos(sa) * innerR * 0.68, Math.sin(sa) * innerR * 0.68);
      ctx.stroke();
    }

    ctx.fillStyle = "#b86416";
    ctx.strokeStyle = "#ffd37a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff1ba";
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawObstacles() {
    for (const obs of getObstacles()) {
      const hovered =
        state.mode === "playing" &&
        !state.showHelp &&
        Math.hypot(state.pointer.x - obs.x, state.pointer.y - obs.y) <= obs.r + 8;

      ctx.save();
      ctx.translate(obs.x, obs.y);

      const sides = 9;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const angle = (Math.PI * 2 * i) / sides;
        const wobble = 0.84 + 0.22 * Math.sin(obs.seed + i * 2.1);
        const rx = Math.cos(angle) * obs.r * wobble;
        const ry = Math.sin(angle) * obs.r * wobble;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();

      const rockGrad = ctx.createRadialGradient(-8, -8, 4, 0, 0, obs.r);
      rockGrad.addColorStop(0, "#3b2c2a");
      rockGrad.addColorStop(0.6, "#1f1515");
      rockGrad.addColorStop(1, "#0d0808");
      ctx.fillStyle = rockGrad;
      ctx.fill();

      ctx.strokeStyle = hovered ? "#ff7847" : "rgba(255, 130, 65, 0.34)";
      ctx.lineWidth = hovered ? 2.2 : 1.5;
      ctx.stroke();

      ctx.restore();

      if (hovered) {
        drawHintPill(
          obs.x,
          obs.y - obs.r - 12,
          "OBSIDIAN BARRIER",
          "rgba(36, 14, 10, 0.94)",
          "rgba(255, 120, 71, 0.85)",
          "#ffb499"
        );
      }
    }
  }

  function drawResinDrips() {
    for (const drip of state.resinDrips) {
      if (drip.phase === "falling") {
        const progress = Math.min(1, drip.timer / RESIN_FALL_TIME);
        const timeLeft = Math.max(0.1, RESIN_FALL_TIME - drip.timer).toFixed(1);
        const pulse = 0.45 + 0.4 * Math.sin(state.time * 14);

        // Floor landing warning reticle
        ctx.save();
        ctx.strokeStyle = `rgba(255, 138, 60, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(drip.tx, drip.ty, drip.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = "rgba(255, 200, 96, 0.75)";
        ctx.beginPath();
        ctx.arc(drip.tx, drip.ty, Math.max(3, drip.r * (1 - progress)), 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = "700 9px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffc27a";
        ctx.fillText(`DRIP ${timeLeft}s`, drip.tx, drip.ty + drip.r + 12);

        // Falling glowing resin teardrop
        ctx.fillStyle = "rgba(255, 152, 42, 0.35)";
        ctx.beginPath();
        ctx.moveTo(drip.x - 5, drip.y);
        ctx.lineTo(drip.x, drip.y - 26);
        ctx.lineTo(drip.x + 5, drip.y);
        ctx.closePath();
        ctx.fill();

        const dropGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 8);
        dropGrad.addColorStop(0, "#fff2b0");
        dropGrad.addColorStop(1, "#e86e10");
        ctx.translate(drip.x, drip.y);
        ctx.fillStyle = dropGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const remainTime = Math.max(0, RESIN_HARD_TIME - drip.timer);
        const remainRatio = remainTime / RESIN_HARD_TIME;
        const fade =
          drip.timer > RESIN_HARD_TIME - 0.8
            ? Math.max(0, remainTime / 0.8)
            : 1;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(drip.tx, drip.ty);

        ctx.beginPath();
        const lobes = 10;
        for (let i = 0; i < lobes; i++) {
          const ang = (Math.PI * 2 * i) / lobes;
          const rad = drip.r * (0.88 + 0.16 * Math.sin(drip.seed + i * 1.9));
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const puddleGrad = ctx.createRadialGradient(-4, -4, 3, 0, 0, drip.r);
        puddleGrad.addColorStop(0, "rgba(235, 112, 24, 0.92)");
        puddleGrad.addColorStop(0.65, "rgba(138, 46, 10, 0.92)");
        puddleGrad.addColorStop(1, "rgba(64, 18, 6, 0.95)");
        ctx.fillStyle = puddleGrad;
        ctx.fill();

        ctx.strokeStyle = "#ff7847";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Remaining hardened duration arc
        ctx.strokeStyle = "rgba(255, 224, 178, 0.78)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          drip.r + 4,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * remainRatio
        );
        ctx.stroke();

        ctx.font = "700 8px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe0b2";
        ctx.fillText("RESIN", 0, 1);
        ctx.font = "600 8px Segoe UI, sans-serif";
        ctx.fillStyle = "#ffbe8a";
        ctx.fillText(`${remainTime.toFixed(1)}s`, 0, 10);
        ctx.restore();
      }
    }
  }

  function drawHintPill(cx, cy, text, bgColor, strokeColor, textColor) {
    ctx.save();
    ctx.font = "700 10px Segoe UI, sans-serif";
    const padX = 8;
    const w = ctx.measureText(text).width + padX * 2;
    const h = 18;
    ctx.fillStyle = bgColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 9);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = textColor;
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  function drawThreadAndTargetSeams() {
    const nodes = getNodes();
    const seams = getSeams();
    const reachableIds =
      state.mode === "playing" && state.activeNodeId !== null
        ? new Set(getReachableNextIds(state.activeNodeId))
        : new Set();

    for (const [u, v] of seams) {
      const a = nodes[u];
      const b = nodes[v];
      const key = edgeKey(u, v);
      const isLit = state.litSeams.has(key);

      if (!isLit) {
        const isNextCandidate =
          state.activeNodeId !== null &&
          ((u === state.activeNodeId && reachableIds.has(v)) ||
            (v === state.activeNodeId && reachableIds.has(u)));

        ctx.save();
        ctx.setLineDash([7, 7]);
        ctx.strokeStyle = isNextCandidate
          ? "rgba(255, 224, 130, 0.65)"
          : "rgba(255, 195, 102, 0.34)";
        ctx.lineWidth = isNextCandidate ? 3 : 2.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        if (isNextCandidate && state.mode === "playing") {
          const from = u === state.activeNodeId ? a : b;
          const to = u === state.activeNodeId ? b : a;
          const ang = Math.atan2(to.y - from.y, to.x - from.x);
          const t = 0.5 + 0.14 * Math.sin(state.time * 3.4);
          const mx = from.x + (to.x - from.x) * t;
          const my = from.y + (to.y - from.y) * t;
          ctx.translate(mx, my);
          ctx.rotate(ang);
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(255, 236, 160, 0.9)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, -5);
          ctx.lineTo(3, 0);
          ctx.lineTo(-6, 5);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        const pulseAmt = state.seamPulse.get(key) || 0;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const twang = pulseAmt > 0 ? Math.sin(state.time * 42) * pulseAmt * 4 : 0;
        const midX = (a.x + b.x) / 2 + nx * twang;
        const midY = (a.y + b.y) / 2 + ny * twang;

        ctx.save();
        ctx.shadowColor = "#ff9d1c";
        ctx.shadowBlur = 14;
        ctx.strokeStyle = "#f29a24";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(midX, midY, b.x, b.y);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ffe596";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(midX, midY, b.x, b.y);
        ctx.stroke();

        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = "#fff9dc";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(midX, midY, b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (state.mode === "playing" && state.activeNodeId !== null && !state.showHelp) {
      const from = nodes[state.activeNodeId];

      if (state.hookedBobbin !== null) {
        const hb = state.hookedBobbin;
        const target = nodes[hb.nodeId];
        const ringR = target.kind === "peg" ? 15 : PEG_RING_R;
        const entryX = target.x + Math.cos(hb.entryAngle) * ringR;
        const entryY = target.y + Math.sin(hb.entryAngle) * ringR;

        ctx.save();
        ctx.shadowColor = "#ffaa33";
        ctx.shadowBlur = 10;
        ctx.strokeStyle = "#ffe596";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(entryX, entryY);
        ctx.stroke();

        const endAngle = hb.entryAngle + hb.sweptAngle;
        ctx.strokeStyle = "#fff4bd";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(target.x, target.y, ringR, hb.entryAngle, endAngle, hb.sweptAngle < 0);
        ctx.stroke();

        const arcEndX = target.x + Math.cos(endAngle) * ringR;
        const arcEndY = target.y + Math.sin(endAngle) * ringR;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(255, 240, 175, 0.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(arcEndX, arcEndY);
        ctx.lineTo(state.pointer.x, state.pointer.y);
        ctx.stroke();
        ctx.restore();
      } else {
        const targetPos = state.isDragging ? state.pointer : state.wisp;
        const hit = segmentHitsObstacle(from.x, from.y, targetPos.x, targetPos.y);

        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = hit ? "rgba(255, 92, 64, 0.92)" : "rgba(255, 229, 138, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(targetPos.x, targetPos.y);
        ctx.stroke();

        if (hit) {
          ctx.setLineDash([]);
          ctx.strokeStyle = "#ff5e3a";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(hit.cx - 6, hit.cy - 6);
          ctx.lineTo(hit.cx + 6, hit.cy + 6);
          ctx.moveTo(hit.cx + 6, hit.cy - 6);
          ctx.lineTo(hit.cx - 6, hit.cy + 6);
          ctx.stroke();
        }
        ctx.restore();

        if (hit) {
          drawHintPill(
            hit.cx,
            hit.cy - 18,
            hit.type === "resin" ? "BLOCKED · RESIN" : "BLOCKED · OBSIDIAN",
            "rgba(46, 12, 8, 0.94)",
            "rgba(255, 110, 75, 0.9)",
            "#ffd0c2"
          );
        }
      }
    }
  }

  function drawSinglePegPost(node, isActive, isHovered, isHooked, wraps, spoolRatio) {
    // Octagonal brass-amber peg pedestal
    const baseR = isActive ? 19 : 17;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = Math.cos(a) * baseR;
      const py = Math.sin(a) * baseR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const pedGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, baseR);
    pedGrad.addColorStop(0, isActive ? "#ffe49e" : "#8b4b18");
    pedGrad.addColorStop(1, "#2f1707");
    ctx.fillStyle = pedGrad;
    ctx.fill();
    ctx.strokeStyle = isActive || isHovered ? "#fff4bd" : "#d9923b";
    ctx.lineWidth = isActive ? 2.2 : 1.5;
    ctx.stroke();

    // Thread loop wrapped around the peg post
    if (wraps > 0 || spoolRatio < 1) {
      ctx.strokeStyle = "#ffe084";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tall central brass peg post & glowing cap
    ctx.fillStyle = isHooked || isActive ? "#fff1ba" : "#ebb254";
    ctx.strokeStyle = "#5c2806";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff9e6";
    ctx.beginPath();
    ctx.arc(-1.8, -1.8, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSingleBobbinMechanism(node, isActive, isHovered, isHooked, wraps, spoolRatio, isLow, allDoneHere) {
    ctx.save();
    ctx.rotate(state.bobbinAngles[node.id] + state.gearAngle * 0.25);

    const collarR = isActive ? 25 : 22;
    const collarInner = collarR - 4;
    const teeth = 10;
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.25;
      const a2 = a0 + step * 0.65;
      const a3 = a0 + step * 0.9;
      if (i === 0) ctx.moveTo(Math.cos(a0) * collarInner, Math.sin(a0) * collarInner);
      else ctx.lineTo(Math.cos(a0) * collarInner, Math.sin(a0) * collarInner);
      ctx.lineTo(Math.cos(a1) * collarR, Math.sin(a1) * collarR);
      ctx.lineTo(Math.cos(a2) * collarR, Math.sin(a2) * collarR);
      ctx.lineTo(Math.cos(a3) * collarInner, Math.sin(a3) * collarInner);
    }
    ctx.closePath();
    ctx.fillStyle = "#3f2410";
    ctx.fill();
    ctx.strokeStyle = isActive || isHovered ? "#ffe296" : "#c78338";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const flangeR = isActive ? 18 : 16;
    ctx.fillStyle = "#3b1b08";
    ctx.beginPath();
    ctx.arc(0, 0, flangeR, 0, Math.PI * 2);
    ctx.fill();

    if (spoolRatio > 0) {
      const coilR = 5.5 + (flangeR - 6) * spoolRatio;
      const coilGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, coilR);
      coilGrad.addColorStop(0, isActive ? "#fff5c8" : "#ffd47a");
      coilGrad.addColorStop(0.75, "#e0871d");
      coilGrad.addColorStop(1, "#8c4208");
      ctx.fillStyle = coilGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coilR, 0, Math.PI * 2);
      ctx.fill();

      const visibleCoils = Math.max(1, Math.ceil(spoolRatio * 4));
      for (let c = 0; c < visibleCoils; c++) {
        const rr = 6.5 + c * 2.3;
        if (rr <= coilR) {
          ctx.strokeStyle = c === visibleCoils - 1 ? "#fff4bd" : "rgba(255, 198, 86, 0.85)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = isLow && !allDoneHere ? "#ff7954" : isActive ? "#fff8dc" : "#ffcf82";
    ctx.lineWidth = isActive ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, flangeR, 0, Math.PI * 2);
    ctx.stroke();

    // 4 Radial Brass-Amber Bobbin Pegs
    for (let p = 0; p < PEG_COUNT; p++) {
      const pa = (Math.PI * 2 * p) / PEG_COUNT + Math.PI / 4;
      const px = Math.cos(pa) * PEG_RING_R;
      const py = Math.sin(pa) * PEG_RING_R;

      ctx.fillStyle = "rgba(20, 8, 2, 0.7)";
      ctx.beginPath();
      ctx.arc(px + 1.5, py + 1.5, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = wraps > 0 || isHooked ? "#ffe28a" : "#d98d36";
      ctx.strokeStyle = "#5c2706";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff8dc";
      ctx.beginPath();
      ctx.arc(px - 0.8, py - 0.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#fff5cc";
    ctx.strokeStyle = "#8a4208";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // Draw Bobbins and Tutorial Pegs with Hints & Thread Gauges
  function drawNodes() {
    const lvl = getLevel();
    const nodes = getNodes();
    const wispNearId = findNodeAt(state.wisp.x, state.wisp.y, 36);
    const reachableIds =
      state.mode === "playing" && state.activeNodeId !== null
        ? new Set(getReachableNextIds(state.activeNodeId))
        : new Set();

    for (const node of nodes) {
      const isActive = state.activeNodeId === node.id;
      const isHovered = state.hoveredNodeId === node.id || wispNearId === node.id;
      const isHooked = state.hookedBobbin && state.hookedBobbin.nodeId === node.id;
      const isStartHint =
        state.mode === "playing" &&
        state.activeNodeId === null &&
        lvl.recommendedStarts.includes(node.id);
      const isNextTarget = reachableIds.has(node.id);
      const remainingSeams = getRemainingSeamsFrom(node.id).length;
      const wraps = state.pegWraps[node.id];
      const spoolThread = getEffectiveSpoolThread(node.id);
      const spoolRatio = spoolThread / node.spoolMax;
      const allDoneHere = remainingSeams === 0;
      const isLow = spoolThread < SEAM_THREAD_COST && !allDoneHere;
      const pulse = 1 + 0.06 * Math.sin(state.time * 3.2 + node.id);

      ctx.save();
      ctx.translate(node.x, node.y);

      const haloR = (isHooked ? 48 : isActive ? 40 : isHovered ? 35 : 30) * pulse;
      const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, haloR);
      halo.addColorStop(
        0,
        isHooked
          ? "rgba(255, 240, 165, 0.85)"
          : isActive
            ? "rgba(255, 225, 130, 0.78)"
            : isNextTarget
              ? "rgba(170, 245, 160, 0.55)"
              : allDoneHere
                ? "rgba(255, 175, 64, 0.56)"
                : "rgba(255, 150, 35, 0.42)"
      );
      halo.addColorStop(1, "rgba(255, 140, 20, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();

      if ((isNextTarget || isStartHint) && !isHooked && state.mode === "playing") {
        ctx.save();
        ctx.strokeStyle = isNextTarget
          ? `rgba(170, 245, 155, ${0.45 + 0.3 * Math.sin(state.time * 4)})`
          : `rgba(255, 224, 120, ${0.42 + 0.28 * Math.sin(state.time * 3.5)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (isHooked) {
        const pct = Math.min(
          1,
          Math.abs(state.hookedBobbin.sweptAngle) / WIND_TARGET_ANGLE
        );
        ctx.strokeStyle = "rgba(255, 210, 110, 0.25)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ffe58f";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();

        ctx.font = "700 11px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff3b8";
        const pendingDrain = getPendingWindDrain();
        ctx.fillText(
          `WIND ${Math.round(pct * 100)}% (-${pendingDrain}/${SEAM_THREAD_COST})`,
          0,
          -40
        );
      }

      if (node.kind === "peg") {
        drawSinglePegPost(node, isActive, isHovered, isHooked, wraps, spoolRatio);
      } else {
        drawSingleBobbinMechanism(
          node,
          isActive,
          isHovered,
          isHooked,
          wraps,
          spoolRatio,
          isLow,
          allDoneHere
        );
      }

      for (const anim of state.windAnims) {
        if (anim.nodeId !== node.id) continue;
        const sweep = anim.progress * Math.PI * 1.6 * anim.dir;
        const animR = node.kind === "peg" ? 18 : PEG_RING_R + 3;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 245, 190, ${1 - anim.progress * 0.6})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, animR, 0, sweep, anim.dir < 0);
        ctx.stroke();
        ctx.restore();
      }

      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isActive ? "#fff1ba" : "rgba(248, 232, 205, 0.9)";
      ctx.fillText(`[${node.id + 1}] ${node.label}`, 0, 41);

      const barW = 54;
      const barH = 5;
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fillRect(-barW / 2, 47, barW, barH);
      ctx.fillStyle = isLow ? "#ff7954" : "#ffbe48";
      ctx.fillRect(-barW / 2, 47, barW * spoolRatio, barH);

      ctx.font = "600 10px Segoe UI, sans-serif";
      ctx.fillStyle = isLow ? "#ff987a" : allDoneHere ? "#bfe89c" : "#e3c08d";
      ctx.fillText(
        isLow ? `${spoolThread}/${node.spoolMax} LOW` : `${spoolThread}/${node.spoolMax}`,
        0,
        62
      );

      if (allDoneHere && !isActive && state.mode === "playing") {
        ctx.fillStyle = "rgba(26, 46, 22, 0.94)";
        ctx.strokeStyle = "#bfe89c";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(21, -20, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#d9ffd0";
        ctx.fillText("✓", 21, -16.5);
      }

      // Contextual on-board hint pills
      if (!isHooked && state.mode === "playing" && !state.showHelp) {
        if (isStartHint) {
          drawHintPill(
            0,
            -38,
            "START HERE",
            "rgba(42, 24, 9, 0.92)",
            "rgba(255, 211, 122, 0.8)",
            "#ffe596"
          );
        } else if (lvl.isTutorial && isNextTarget) {
          drawHintPill(
            0,
            -38,
            node.kind === "bobbin"
              ? `WIND BOBBIN (-${SEAM_THREAD_COST})`
              : `FINISH HERE (-${SEAM_THREAD_COST})`,
            "rgba(22, 38, 20, 0.94)",
            "rgba(165, 240, 145, 0.85)",
            "#d9ffd0"
          );
        } else if (isNextTarget && isHovered) {
          drawHintPill(
            0,
            -38,
            `Click or Drag (-${SEAM_THREAD_COST} thread)`,
            "rgba(22, 38, 20, 0.94)",
            "rgba(165, 240, 145, 0.85)",
            "#d9ffd0"
          );
        }
      }

      ctx.restore();
    }
  }

  function drawWisp() {
    const w = state.wisp;
    const nearId = findNodeAt(w.x, w.y, 36);

    ctx.save();
    ctx.translate(w.x, w.y);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(
      0,
      w.hitFlash > 0 ? "rgba(255, 110, 75, 0.9)" : "rgba(255, 240, 175, 0.9)"
    );
    glow.addColorStop(1, "rgba(255, 160, 40, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = w.hitFlash > 0 ? "#ff6847" : "#fff5cc";
    ctx.strokeStyle = "#ff9d1c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    if (
      state.mode === "playing" &&
      !state.showHelp &&
      nearId !== null &&
      !state.isDragging &&
      nearId !== state.activeNodeId
    ) {
      const label = state.activeNodeId === null ? "Space: Anchor" : "Space: Wind";
      drawHintPill(
        w.x,
        w.y - 26,
        label,
        "rgba(20, 12, 6, 0.92)",
        "rgba(255, 210, 110, 0.75)",
        "#fff2bf"
      );
    }
  }

  function drawParticles() {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFloatingTexts() {
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "700 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(10, 5, 2, 0.85)";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function drawPanelFrame(panel, title, rightBadge = "") {
    ctx.fillStyle = "rgba(18, 10, 5, 0.88)";
    ctx.strokeStyle = "rgba(255, 179, 71, 0.36)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 12px Segoe UI, sans-serif";
    ctx.letterSpacing = "0.06em";
    ctx.fillStyle = "#ffd37a";
    ctx.textAlign = "left";
    ctx.fillText(title, panel.x + 14, panel.y + 22);

    if (rightBadge) {
      ctx.textAlign = "right";
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.fillStyle = "#bfe89c";
      ctx.fillText(rightBadge, panel.x + panel.w - 14, panel.y + 22);
    }

    ctx.strokeStyle = "rgba(255, 179, 71, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panel.x + 12, panel.y + 31);
    ctx.lineTo(panel.x + panel.w - 12, panel.y + 31);
    ctx.stroke();
  }

  function drawSidePanels() {
    const lvl = getLevel();
    const nodes = getNodes();
    const seams = getSeams();
    ctx.save();

    // 1. Target Seam Pattern Blueprint Card (auto-scaled to current level)
    const seamsDone = state.litSeams.size;
    const seamsLeft = seams.length - seamsDone;
    const patternPct = Math.round((seamsDone / seams.length) * 100);
    drawPanelFrame(PATTERN_PANEL, "TARGET PATTERN", `${patternPct}%`);

    const xs = nodes.map((n) => n.x);
    const ys = nodes.map((n) => n.y);
    const rawMinX = Math.min(...xs);
    const rawMaxX = Math.max(...xs);
    const rawMinY = Math.min(...ys);
    const rawMaxY = Math.max(...ys);
    const spanX = Math.max(120, rawMaxX - rawMinX);
    const spanY = Math.max(120, rawMaxY - rawMinY);
    const minX = rawMinX - (spanX - (rawMaxX - rawMinX)) / 2;
    const minY = rawMinY - (spanY - (rawMaxY - rawMinY)) / 2;

    const mapBox = {
      x: PATTERN_PANEL.x + 34,
      y: PATTERN_PANEL.y + 44,
      w: PATTERN_PANEL.w - 68,
      h: 110,
    };

    const mapNode = (node) => ({
      x: mapBox.x + ((node.x - minX) / spanX) * mapBox.w,
      y: mapBox.y + ((node.y - minY) / spanY) * mapBox.h,
    });

    const miniReachable =
      state.mode === "playing" && state.activeNodeId !== null
        ? new Set(getReachableNextIds(state.activeNodeId))
        : new Set();

    for (const [u, v] of seams) {
      const p1 = mapNode(nodes[u]);
      const p2 = mapNode(nodes[v]);
      const isLit = state.litSeams.has(edgeKey(u, v));
      const isNext =
        !isLit &&
        state.activeNodeId !== null &&
        ((u === state.activeNodeId && miniReachable.has(v)) ||
          (v === state.activeNodeId && miniReachable.has(u)));

      ctx.save();
      if (isLit) {
        ctx.strokeStyle = "#ffd37a";
        ctx.lineWidth = 3;
      } else if (isNext) {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "rgba(170, 245, 160, 0.82)";
        ctx.lineWidth = 2.4;
      } else {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(255, 190, 95, 0.42)";
        ctx.lineWidth = 2;
      }
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
    }

    for (const node of nodes) {
      const p = mapNode(node);
      const isActive = state.activeNodeId === node.id;
      const doneHere = getRemainingSeamsFrom(node.id).length === 0;
      ctx.fillStyle = isActive ? "#fff2bf" : doneHere ? "#bfe89c" : "#d9821e";
      ctx.strokeStyle = doneHere ? "#bfe89c" : "#ffd37a";
      ctx.lineWidth = 1.4;
      if (node.kind === "peg") {
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, isActive ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillStyle = seamsLeft === 0 ? "#bfe89c" : "#d9b482";
    ctx.textAlign = "center";
    ctx.fillText(
      seamsLeft === 0
        ? `All ${seams.length} seams wound!`
        : `${seamsDone}/${seams.length} wound · ${seamsLeft} left (${SEAM_THREAD_COST} thr/seam)`,
      PATTERN_PANEL.x + PATTERN_PANEL.w / 2,
      PATTERN_PANEL.y + PATTERN_PANEL.h - 12
    );

    // 2. Per-Spool Thread Reserves Card
    const totalLeft = getTotalThread();
    drawPanelFrame(MECHANISM_PANEL, "SPOOL RESERVES", `${totalLeft} thr`);

    let rowY = MECHANISM_PANEL.y + 49;
    const rowStep = nodes.length > 5 ? 23 : 31;
    const barX = MECHANISM_PANEL.x + 70;
    const barW = 90;

    for (const node of nodes) {
      const thr = getEffectiveSpoolThread(node.id);
      const ratio = thr / node.spoolMax;
      const isActive = state.activeNodeId === node.id;
      const doneHere = getRemainingSeamsFrom(node.id).length === 0;
      const isLow = thr < SEAM_THREAD_COST && !doneHere;

      if (isActive) {
        ctx.fillStyle = "rgba(255, 185, 72, 0.14)";
        ctx.beginPath();
        ctx.roundRect(MECHANISM_PANEL.x + 10, rowY - 13, MECHANISM_PANEL.w - 20, 24, 6);
        ctx.fill();
      }

      ctx.textAlign = "left";
      ctx.font = isActive ? "700 11px Segoe UI, sans-serif" : "600 11px Segoe UI, sans-serif";
      ctx.fillStyle = isActive ? "#fff1ba" : doneHere ? "#bfe89c" : "#e6cfa9";
      ctx.fillText(`${node.id + 1}.${node.short}`, MECHANISM_PANEL.x + 16, rowY + 3);

      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      ctx.fillRect(barX, rowY - 5, barW, 8);
      ctx.fillStyle = isLow
        ? "#ff7954"
        : doneHere
          ? "#8ed479"
          : isActive
            ? "#ffe084"
            : "#eba034";
      ctx.fillRect(barX, rowY - 5, barW * ratio, 8);

      // Highlight the upcoming 20-thread seam cost on the active spool bar
      if (isActive && state.mode === "playing" && state.hookedBobbin === null && thr >= SEAM_THREAD_COST) {
        const previewRatio = SEAM_THREAD_COST / node.spoolMax;
        const remainRatio = (thr - SEAM_THREAD_COST) / node.spoolMax;
        ctx.fillStyle = `rgba(255, 115, 72, ${0.45 + 0.3 * Math.sin(state.time * 5)})`;
        ctx.fillRect(barX + barW * remainRatio, rowY - 5, barW * previewRatio, 8);
      }

      ctx.textAlign = "right";
      ctx.font = "600 11px Segoe UI, sans-serif";
      ctx.fillStyle = isLow ? "#ff8b6b" : doneHere ? "#bfe89c" : "#ffd37a";
      ctx.fillText(`${thr}/${node.spoolMax}`, MECHANISM_PANEL.x + MECHANISM_PANEL.w - 16, rowY + 3);

      rowY += rowStep;
    }

    if (lvl.isTutorial) {
      const step1 = state.activeNodeId !== null || state.mode === "won";
      const step2 = state.litSeams.size >= 1;
      const step3 = state.litSeams.size >= seams.length;
      ctx.textAlign = "left";
      ctx.font = "600 10.5px Segoe UI, sans-serif";
      ctx.fillStyle = step1 ? "#bfe89c" : "#ffd37a";
      ctx.fillText(`${step1 ? "[x]" : "[ ]"} 1. Anchor peg (30 thr)`, MECHANISM_PANEL.x + 16, rowY + 6);
      ctx.fillStyle = step2 ? "#bfe89c" : "#e6cfa9";
      ctx.fillText(`${step2 ? "[x]" : "[ ]"} 2. Wind bobbin (-20)`, MECHANISM_PANEL.x + 16, rowY + 23);
      ctx.fillStyle = step3 ? "#bfe89c" : "#e6cfa9";
      ctx.fillText(`${step3 ? "[x]" : "[ ]"} 3. Finish before 0`, MECHANISM_PANEL.x + 16, rowY + 40);
    }

    const tipY = MECHANISM_PANEL.y + MECHANISM_PANEL.h - 54;
    const activeRingsCount = state.ringGlows.filter((g) => g > 0.12).length;
    const spinningFast = state.gearMomentum > 0.12 || activeRingsCount > 0;
    ctx.textAlign = "left";
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillStyle = spinningFast ? "#ffe08a" : "#d9b482";
    const gearScope = lvl.isTutorial
      ? ""
      : ` (${activeRingsCount}/${lvl.puzzleRings.length} Rings)`;
    ctx.fillText(
      `Gears: ${spinningFast ? "TRANSFERRING" : "IDLE MESH"}${gearScope}`,
      MECHANISM_PANEL.x + 16,
      tipY
    );
    const fallingCount = state.resinDrips.filter((d) => d.phase === "falling").length;
    const hardCount = state.resinDrips.filter((d) => d.phase === "hardened").length;
    ctx.fillStyle = !lvl.hasResinDrips
      ? "#bfe89c"
      : hardCount > 0
        ? "#ff8466"
        : fallingCount > 0
          ? "#ffbe6b"
          : "#e6cfa9";
    ctx.fillText(
      !lvl.hasResinDrips
        ? "Hazards: None (Calm)"
        : hardCount > 0 || fallingCount > 0
          ? `Hazards: ${fallingCount} falling · ${hardCount} hard`
          : `Hazards: ${lvl.obstacles.length} obsidian · drips idle`,
      MECHANISM_PANEL.x + 16,
      tipY + 17
    );
    ctx.font = "400 11px Segoe UI, sans-serif";
    ctx.fillStyle = "#c9965b";
    ctx.fillText(
      "Tab: Next · Z: Undo · R: Restart",
      MECHANISM_PANEL.x + 16,
      tipY + 34
    );

    // Clickable On-Canvas Help Pill (? Guide) & Instant Restart Pill
    const helpHover = pointInRect(state.pointer.x, state.pointer.y, HELP_PILL_BTN);
    ctx.fillStyle = state.showHelp || helpHover
      ? "rgba(255, 179, 71, 0.28)"
      : "rgba(24, 14, 7, 0.9)";
    ctx.strokeStyle = "rgba(255, 195, 96, 0.65)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(
      HELP_PILL_BTN.x,
      HELP_PILL_BTN.y,
      HELP_PILL_BTN.w,
      HELP_PILL_BTN.h,
      13
    );
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 11px Segoe UI, sans-serif";
    ctx.fillStyle = "#ffe596";
    ctx.fillText(
      "? Guide (H)",
      HELP_PILL_BTN.x + HELP_PILL_BTN.w / 2,
      HELP_PILL_BTN.y + 17
    );

    const restartHover =
      state.mode === "playing" &&
      !state.showHelp &&
      pointInRect(state.pointer.x, state.pointer.y, RESTART_PILL_BTN);
    ctx.fillStyle = restartHover
      ? "rgba(255, 159, 46, 0.34)"
      : "rgba(32, 16, 6, 0.9)";
    ctx.strokeStyle = restartHover
      ? "rgba(255, 211, 122, 0.9)"
      : "rgba(255, 165, 64, 0.6)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(
      RESTART_PILL_BTN.x,
      RESTART_PILL_BTN.y,
      RESTART_PILL_BTN.w,
      RESTART_PILL_BTN.h,
      13
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd37a";
    ctx.fillText(
      "↻ Restart (R)",
      RESTART_PILL_BTN.x + RESTART_PILL_BTN.w / 2,
      RESTART_PILL_BTN.y + 17
    );

    ctx.restore();
  }

  function drawBottomHintBar() {
    const y = HEIGHT - HINT_BAR_HEIGHT;
    ctx.save();
    ctx.fillStyle = "rgba(12, 7, 4, 0.92)";
    ctx.fillRect(0, y, WIDTH, HINT_BAR_HEIGHT);

    ctx.strokeStyle = "rgba(255, 179, 71, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "600 11.5px Segoe UI, sans-serif";
    ctx.fillStyle = "#e6cfa9";
    ctx.fillText(
      "CONTROLS:  [Click / Touch / Drag] Wind   ·   [WASD / Arrows] Move   ·   [Tab / 1-7] Focus   ·   [Space] Wind   ·   [Z] Undo   ·   [M] Mute   ·   [R] Restart   ·   [H] Guide",
      WIDTH / 2,
      y + 20
    );
    ctx.restore();
  }

  function drawHUD() {
    const lvl = getLevel();
    const seams = getSeams();
    const totalMax = getTotalThreadMax();
    const doneSeams = state.litSeams.size;
    const remainingSeams = seams.length - doneSeams;
    const patternPct = Math.round((doneSeams / seams.length) * 100);
    const totalThread = getTotalThread();
    const minNeededThread = remainingSeams * SEAM_THREAD_COST;
    const threadTight =
      remainingSeams > 0 && totalThread < minNeededThread + SEAM_THREAD_COST;

    ctx.save();
    ctx.fillStyle = "rgba(12, 7, 4, 0.9)";
    ctx.fillRect(0, 0, WIDTH, HUD_HEIGHT);

    ctx.strokeStyle = "rgba(255, 179, 71, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(WIDTH, HUD_HEIGHT);
    ctx.stroke();

    // Left: Pattern Progress
    ctx.font = "700 13px Segoe UI, sans-serif";
    ctx.fillStyle = remainingSeams === 0 ? "#bfe89c" : "#ffd37a";
    ctx.textAlign = "left";
    ctx.fillText(
      `PATTERN: ${doneSeams}/${seams.length} (${patternPct}%)`,
      24,
      23
    );

    const barW = 165;
    const barH = 7;
    const progress = doneSeams / seams.length;
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(24, 30, barW, barH);
    ctx.fillStyle = remainingSeams === 0 ? "#9be282" : "#ffaa33";
    ctx.fillRect(24, 30, barW * progress, barH);

    ctx.font = "400 11.5px Segoe UI, sans-serif";
    ctx.fillStyle = remainingSeams === 0 ? "#bfe89c" : "#d9b482";
    ctx.fillText(
      remainingSeams === 0
        ? `Complete in ${formatTime(state.elapsedTime)}`
        : `${remainingSeams} seam${remainingSeams === 1 ? "" : "s"} remaining`,
      24,
      53
    );

    // Center: Level Title & Live Guidance
    ctx.textAlign = "center";
    ctx.font = "600 15px Segoe UI, sans-serif";
    ctx.fillStyle = "#f8ebd7";
    ctx.fillText(lvl.hudTitle, WIDTH / 2, 26);
    ctx.font = "400 12px Segoe UI, sans-serif";
    ctx.fillStyle = "#c9965b";
    if (lvl.isTutorial) {
      ctx.fillText(
        state.activeNodeId === null
          ? "Step 1: Anchor on Left Peg [1] or Right Peg [3]"
          : state.litSeams.size === 0
            ? "Step 2: Wind thread onto Central Bobbin [2]"
            : "Step 3: Finish on the remaining peg!",
        WIDTH / 2,
        47
      );
    } else {
      ctx.fillText(
        state.activeNodeId === null
          ? "Start on Hub-W [3] or Hub-E [6] · Avoid hardening resin drips!"
          : "Gears rotate connected rings · Dodge hardening resin drips!",
        WIDTH / 2,
        47
      );
    }

    // Right: Thread Remaining Reserve Bar & Active Spool Readout
    ctx.textAlign = "right";
    ctx.font = "700 13px Segoe UI, sans-serif";
    ctx.fillStyle =
      totalThread < minNeededThread
        ? "#ff6b4a"
        : threadTight
          ? "#ffaa5c"
          : "#ffd37a";
    ctx.fillText(
      `THREAD LEFT: ${totalThread} / ${totalMax}`,
      WIDTH - 24,
      23
    );

    const thrRatio = totalMax > 0 ? totalThread / totalMax : 0;
    const thrBarX = WIDTH - 24 - barW;
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(thrBarX, 30, barW, barH);
    ctx.fillStyle =
      totalThread < minNeededThread
        ? "#ff6b4a"
        : threadTight
          ? "#ff9b42"
          : "#ffbe48";
    ctx.fillRect(thrBarX, 30, barW * thrRatio, barH);

    ctx.font = "400 11.5px Segoe UI, sans-serif";
    if (state.activeNodeId !== null) {
      const act = getNodes()[state.activeNodeId];
      const actThread = getEffectiveSpoolThread(act.id);
      const actLow = actThread < SEAM_THREAD_COST && remainingSeams > 0;
      ctx.fillStyle = actLow ? "#ff8b6b" : "#d9b482";
      ctx.fillText(
        actLow
          ? `Active (${act.short}): ${actThread}/${act.spoolMax} · NEED ${SEAM_THREAD_COST}!`
          : `Active (${act.short}): ${actThread}/${act.spoolMax} (-${SEAM_THREAD_COST}/seam)`,
        WIDTH - 24,
        53
      );
    } else {
      ctx.fillStyle = "#d9b482";
      ctx.fillText(
        `Need ${minNeededThread} thr for ${remainingSeams} seams`,
        WIDTH - 24,
        53
      );
    }

    // Tone-coded floating alert pill for hazards, mistakes, and completions
    if (state.flashTimer > 0 && state.mode === "playing" && !state.showHelp) {
      const fade = Math.min(1, state.flashTimer / 0.35);
      const palette =
        state.flashTone === "danger"
          ? {
            bg: `rgba(58, 14, 10, ${0.92 * fade})`,
            stroke: `rgba(255, 102, 72, ${0.95 * fade})`,
            text: `rgba(255, 210, 198, ${fade})`,
          }
          : state.flashTone === "success"
            ? {
              bg: `rgba(18, 42, 20, ${0.92 * fade})`,
              stroke: `rgba(155, 232, 130, ${0.95 * fade})`,
              text: `rgba(222, 255, 212, ${fade})`,
            }
            : {
              bg: `rgba(48, 26, 8, ${0.92 * fade})`,
              stroke: `rgba(255, 178, 72, ${0.95 * fade})`,
              text: `rgba(255, 228, 178, ${fade})`,
            };

      ctx.font = "600 12px Segoe UI, sans-serif";
      const textW = ctx.measureText(state.flashMessage).width;
      const pillW = Math.min(540, textW + 28);
      const pillH = 24;
      const pillX = RING_CENTER.x - pillW / 2;
      const pillY = HUD_HEIGHT + 10;

      ctx.fillStyle = palette.bg;
      ctx.strokeStyle = palette.stroke;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = palette.text;
      ctx.fillText(state.flashMessage, RING_CENTER.x, pillY + 16, pillW - 18);
    }

    ctx.restore();
  }

  function drawHelpOverlay() {
    if (!state.showHelp) return;

    ctx.save();
    ctx.fillStyle = "rgba(8, 4, 2, 0.78)";
    ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);

    const cx = WIDTH / 2 - HELP_CARD.w / 2;
    const cy = HEIGHT / 2 - HELP_CARD.h / 2;

    ctx.fillStyle = "#190e07";
    ctx.strokeStyle = "#ffd37a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx, cy, HELP_CARD.w, HELP_CARD.h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 22px Segoe UI, sans-serif";
    ctx.fillStyle = "#ffd37a";
    ctx.fillText("How to Play — Amber Caverns", WIDTH / 2, cy + 40);

    const lines = [
      {
        title: "LEVEL 1 (CALM TUTORIAL)",
        body: "Anchor on Left Peg or Right Peg, wind around the Central Bobbin, then finish on the other peg.",
      },
      {
        title: "LEVEL 2 (MULTI-RING CAVERNS)",
        body: "3 gear-linked rings, 10 seams, and falling resin drips—avoid hardened resin while repositioning!",
      },
      {
        title: "MOUSE & KEYBOARD CONTROLS",
        body: "Click or circle-drag around pegs · WASD/Arrows move wisp · Tab/1-7 focus · Space winds.",
      },
      {
        title: "UNDO, SOUND & RESTART",
        body: "Press Z to unwind & refund · M to mute sound · R to instant restart · N/Enter for next level.",
      },
    ];

    let y = cy + 78;
    ctx.textAlign = "left";
    for (const item of lines) {
      ctx.font = "700 12px Segoe UI, sans-serif";
      ctx.fillStyle = "#ffbe55";
      ctx.fillText(item.title, cx + 28, y);

      ctx.font = "400 13px Segoe UI, sans-serif";
      ctx.fillStyle = "#f2dfc3";
      ctx.fillText(item.body, cx + 28, y + 18);
      y += 54;
    }

    ctx.fillStyle = "#ff9f2e";
    ctx.beginPath();
    ctx.roundRect(
      HELP_CLOSE_BTN.x,
      HELP_CLOSE_BTN.y,
      HELP_CLOSE_BTN.w,
      HELP_CLOSE_BTN.h,
      8
    );
    ctx.fill();

    ctx.textAlign = "center";
    ctx.font = "700 14px Segoe UI, sans-serif";
    ctx.fillStyle = "#1c0e04";
    ctx.fillText("Got It! (H)", WIDTH / 2, HELP_CLOSE_BTN.y + 24);
    ctx.restore();
  }

  function getWinRating() {
    const penalties = state.mistakesCount + state.resinHits;
    if (penalties === 0 && state.unwindCount === 0) {
      return { label: "★★★ PERFECT WEAVE", color: "#ffe58f", bg: "rgba(72, 48, 12, 0.9)" };
    }
    if (penalties === 0) {
      return { label: "★★☆ CLEAN SOLVE", color: "#bfe89c", bg: "rgba(24, 52, 24, 0.9)" };
    }
    return { label: "★☆☆ PATTERN COMPLETE", color: "#ffd37a", bg: "rgba(48, 28, 10, 0.9)" };
  }

  function getLossDetails(lvl) {
    switch (state.loseKind) {
      case "resin":
        return {
          badge: "RESIN HAZARD",
          title: "Hardened Resin Drain",
          tip: "Tip: Watch floor reticles (1.1s) and dodge hardened resin (3.6s) or wait for it to dissolve.",
        };
      case "deadend":
        return {
          badge: "ROUTE DEAD END",
          title: "Dead-End Route Reached",
          tip: lvl.isTutorial
            ? "Tip: Start on Left Peg [1] or Right Peg [3] so the path flows through Central Bobbin [2]."
            : "Tip: Start at Hub-W [3] or Hub-E [6] and press Z before your last move to unwind (+20 thr).",
        };
      case "short":
        return {
          badge: "LOW SPOOL THREAD",
          title: "Insufficient Spool Thread",
          tip: "Tip: Each seam needs 20 thread. Avoid wrong links (-10) & resin hits (-10), or use Z to reroute.",
        };
      default:
        return {
          badge: "SPOOL DEPLETED",
          title: "Spool Thread Depleted",
          tip: "Tip: Watch the blinking -20 seam preview on Spool Reserves and use Tab to highlight valid targets.",
        };
    }
  }

  function drawEndOverlay() {
    if (state.mode === "playing" || state.showHelp) return;

    const lvl = getLevel();
    const seams = getSeams();
    const doneSeams = state.litSeams.size;
    const pct = Math.round((doneSeams / seams.length) * 100);
    const totalThread = getTotalThread();
    const totalMax = getTotalThreadMax();
    const penalties = state.mistakesCount + state.resinHits;
    const isWin = state.mode === "won";
    const hasNextLevel = isWin && state.levelIndex < LEVELS.length - 1;

    ctx.save();
    ctx.fillStyle = isWin ? "rgba(12, 8, 2, 0.78)" : "rgba(22, 6, 4, 0.82)";
    ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);

    const cardW = OVERLAY_CARD.w;
    const cardH = OVERLAY_CARD.h;
    const cx = WIDTH / 2 - cardW / 2;
    const cy = HEIGHT / 2 - cardH / 2 + OVERLAY_CARD.offsetY;

    // Subtle outcome aura behind modal card
    const aura = ctx.createRadialGradient(
      WIDTH / 2,
      HEIGHT / 2,
      40,
      WIDTH / 2,
      HEIGHT / 2,
      cardW * 0.68
    );
    aura.addColorStop(
      0,
      isWin ? "rgba(255, 198, 72, 0.16)" : "rgba(255, 92, 62, 0.16)"
    );
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);

    ctx.fillStyle = isWin ? "#1b1107" : "#1e0c09";
    ctx.strokeStyle = isWin ? "#ffd37a" : "#ff6b4a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    const lossInfo = isWin ? null : getLossDetails(lvl);
    const winRating = isWin ? getWinRating() : null;

    // Top outcome badge pill
    const badgeText = isWin
      ? `YOU WIN · ${winRating.label}`
      : `YOU LOSE · ${lossInfo.badge}`;
    const badgeColor = isWin ? winRating.color : "#ff9b80";
    const badgeBg = isWin ? winRating.bg : "rgba(66, 18, 12, 0.94)";
    ctx.font = "700 11px Segoe UI, sans-serif";
    const badgeW = ctx.measureText(badgeText).width + 26;
    ctx.fillStyle = badgeBg;
    ctx.strokeStyle = isWin ? "rgba(255, 211, 122, 0.65)" : "rgba(255, 112, 76, 0.78)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(WIDTH / 2 - badgeW / 2, cy + 16, badgeW, 22, 11);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = badgeColor;
    ctx.fillText(badgeText, WIDTH / 2, cy + 31);

    // Main Title
    ctx.font = "700 24px Segoe UI, sans-serif";
    ctx.fillStyle = isWin ? "#ffd37a" : "#ff7e57";
    ctx.fillText(
      isWin
        ? lvl.isTutorial
          ? "Tutorial Complete!"
          : "Cavern Pattern Complete!"
        : lossInfo.title,
      WIDTH / 2,
      cy + 65
    );

    // 3 Stat Tiles
    const tileW = 158;
    const tileH = 44;
    const tileGap = 14;
    const tilesStartX = WIDTH / 2 - (tileW * 3 + tileGap * 2) / 2;
    const tileY = cy + 80;
    const stats = [
      {
        label: "PATTERN PROGRESS",
        value: `${doneSeams}/${seams.length} (${pct}%)`,
        color: isWin ? "#bfe89c" : "#ffd37a",
      },
      {
        label: "THREAD REMAINING",
        value: `${totalThread} / ${totalMax}`,
        color: totalThread > 0 ? "#ffd37a" : "#ff8b6b",
      },
      {
        label: "TIME · PENALTIES",
        value: `${formatTime(state.elapsedTime)} · ${penalties} hit${penalties === 1 ? "" : "s"}`,
        color: penalties === 0 ? "#bfe89c" : "#ff9b80",
      },
    ];

    for (let i = 0; i < stats.length; i++) {
      const st = stats[i];
      const tx = tilesStartX + i * (tileW + tileGap);
      ctx.fillStyle = isWin
        ? "rgba(255, 185, 78, 0.08)"
        : "rgba(255, 110, 75, 0.08)";
      ctx.strokeStyle = isWin
        ? "rgba(255, 179, 71, 0.25)"
        : "rgba(255, 118, 82, 0.26)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tx, tileY, tileW, tileH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = "700 9.5px Segoe UI, sans-serif";
      ctx.fillStyle = "#c9965b";
      ctx.fillText(st.label, tx + tileW / 2, tileY + 15);

      ctx.font = "700 13px Segoe UI, sans-serif";
      ctx.fillStyle = st.color;
      ctx.fillText(st.value, tx + tileW / 2, tileY + 34);
    }

    if (isWin) {
      const bestRec = loadBestRecords()[String(lvl.id)];
      const starStr = bestRec ? "★".repeat(bestRec.stars) + "☆".repeat(3 - bestRec.stars) : "";
      const bestLine = bestRec
        ? `Best: ${formatTime(bestRec.timeSec)} · ${starStr}${state.isNewBest ? " (NEW BEST!)" : ""}`
        : `Completed in ${formatTime(state.elapsedTime)}`;
      ctx.font = "400 13.5px Segoe UI, sans-serif";
      ctx.fillStyle = "#f2dfc3";
      ctx.fillText(
        `${bestLine} · ${state.unwindCount} unwind${state.unwindCount === 1 ? "" : "s"}`,
        WIDTH / 2,
        cy + 152
      );
      ctx.font = "600 12.5px Segoe UI, sans-serif";
      ctx.fillStyle = "#bfe89c";
      ctx.fillText(
        hasNextLevel
          ? "Next up: Level 2 with 3 gear-linked puzzle rings and hardening resin drips!"
          : penalties === 0
            ? "Flawless cavern weave! Replay anytime or revisit Level 1 below."
            : "Cavern cleared! Replay to aim for a zero-penalty Perfect Weave.",
        WIDTH / 2,
        cy + 180
      );
    } else {
      const reasonFont = "400 13px Segoe UI, sans-serif";
      const reasonLines = wrapTextLines(state.loseReason, cardW - 56, reasonFont).slice(0, 2);
      ctx.font = reasonFont;
      ctx.fillStyle = "#f2dfc3";
      reasonLines.forEach((line, idx) => {
        ctx.fillText(line, WIDTH / 2, cy + 146 + idx * 17);
      });

      const tipFont = "600 11.5px Segoe UI, sans-serif";
      const tipLines = wrapTextLines(lossInfo.tip, cardW - 64, tipFont).slice(0, 2);
      ctx.fillStyle = "rgba(255, 130, 72, 0.11)";
      ctx.strokeStyle = "rgba(255, 138, 86, 0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx + 24, cy + 178, cardW - 48, 38, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = tipFont;
      ctx.fillStyle = "#ffd99a";
      tipLines.forEach((line, idx) => {
        const yOff = tipLines.length === 1 ? 201 : 194 + idx * 15;
        ctx.fillText(line, WIDTH / 2, cy + yOff);
      });
    }

    if (isWin) {
      const nextHover = pointInRect(state.pointer.x, state.pointer.y, OVERLAY_NEXT_BTN);
      ctx.fillStyle = nextHover ? "#ffb952" : "#ff9f2e";
      ctx.beginPath();
      ctx.roundRect(
        OVERLAY_NEXT_BTN.x,
        OVERLAY_NEXT_BTN.y,
        OVERLAY_NEXT_BTN.w,
        OVERLAY_NEXT_BTN.h,
        8
      );
      ctx.fill();

      ctx.font = "700 14px Segoe UI, sans-serif";
      ctx.fillStyle = "#1c0e04";
      ctx.fillText(
        hasNextLevel ? "Next: Level 2 (Enter)" : "Instant Restart (R)",
        OVERLAY_NEXT_BTN.x + OVERLAY_NEXT_BTN.w / 2,
        OVERLAY_NEXT_BTN.y + 25
      );

      const replayHover = pointInRect(state.pointer.x, state.pointer.y, OVERLAY_REPLAY_BTN);
      ctx.fillStyle = replayHover
        ? "rgba(255, 185, 78, 0.28)"
        : "rgba(255, 185, 78, 0.14)";
      ctx.strokeStyle = "rgba(255, 195, 96, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(
        OVERLAY_REPLAY_BTN.x,
        OVERLAY_REPLAY_BTN.y,
        OVERLAY_REPLAY_BTN.w,
        OVERLAY_REPLAY_BTN.h,
        8
      );
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffd37a";
      ctx.fillText(
        hasNextLevel ? "Instant Restart (R)" : "Back to Level 1",
        OVERLAY_REPLAY_BTN.x + OVERLAY_REPLAY_BTN.w / 2,
        OVERLAY_REPLAY_BTN.y + 25
      );
    } else {
      const btnHover = pointInRect(state.pointer.x, state.pointer.y, OVERLAY_BTN);
      ctx.fillStyle = btnHover ? "#ff9268" : "#ff734a";
      ctx.beginPath();
      ctx.roundRect(OVERLAY_BTN.x, OVERLAY_BTN.y, OVERLAY_BTN.w, OVERLAY_BTN.h, 8);
      ctx.fill();

      ctx.font = "700 14.5px Segoe UI, sans-serif";
      ctx.fillStyle = "#1b0905";
      ctx.fillText(
        "Instant Restart (R)",
        WIDTH / 2,
        OVERLAY_BTN.y + 25
      );
    }

    ctx.restore();
  }

  function drawTutorialCoach() {
    if (!getLevel().isTutorial) return;

    const card = { x: 118, y: 76, w: 482, h: 64 };
    let title = "";
    let body = "";
    let border = "rgba(255, 200, 105, 0.55)";

    if (state.mode === "won") {
      title = "LESSON COMPLETE · SPOOL BUDGET MASTERED";
      body = `Completed the 2-seam pattern with ${getTotalThread()} total thread left!`;
      border = "#a6eb8a";
    } else if (state.mode === "lost") {
      title = "LESSON · SPOOL RAN OUT OF THREAD";
      body = "Seams cost 20 thread and wrong links waste 10. Press R to retry!";
      border = "#ff7954";
    } else if (state.hadTutorialMistake) {
      title = "CAREFUL · WRONG LINK WASTED 10 THREAD";
      body = "Follow a glowing NEXT ring so your spool finishes before reaching 0!";
      border = "#ff9955";
    } else if (state.activeNodeId === null) {
      title = "LESSON 1/3 · ANCHOR BEFORE WINDING";
      body = "Click Left Peg [1] or Right Peg [3]. Each seam costs 20 of your 30 thread!";
    } else if (state.litSeams.size === 0) {
      title = "LESSON 2/3 · WIND ONTO CENTRAL BOBBIN";
      body = "Click or circle-drag Central Bobbin [2] to wind seam 1/2 (-20 thread).";
    } else {
      const thr = getEffectiveSpoolThread(state.activeNodeId);
      title = "LESSON 3/3 · FINISH BEFORE SPOOL RUNS OUT";
      body = `Central Bobbin has ${thr} thread left (20 needed). Wind to the final peg!`;
      border = "#bfe89c";
    }

    ctx.save();
    ctx.fillStyle = "rgba(20, 11, 5, 0.9)";
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 11);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 11px Segoe UI, sans-serif";
    ctx.fillStyle = border === "#ff7954" ? "#ff987a" : "#ffd37a";
    ctx.fillText(title, card.x + card.w / 2, card.y + 23);

    ctx.font = "400 12px Segoe UI, sans-serif";
    ctx.fillStyle = "#f2dfc3";
    ctx.fillText(body, card.x + card.w / 2, card.y + 44);
    ctx.restore();
  }

  function drawPauseOverlay() {
    if (!state.paused || state.mode !== "playing" || state.showHelp) return;

    const seams = getSeams();
    const cx = WIDTH / 2 - PAUSE_CARD.w / 2;
    const cy = HEIGHT / 2 - PAUSE_CARD.h / 2;

    ctx.save();
    ctx.fillStyle = "rgba(8, 4, 2, 0.74)";
    ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);

    ctx.fillStyle = "#190e07";
    ctx.strokeStyle = "#ffd37a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx, cy, PAUSE_CARD.w, PAUSE_CARD.h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 22px Segoe UI, sans-serif";
    ctx.fillStyle = "#ffd37a";
    ctx.fillText("Game Paused", WIDTH / 2, cy + 48);

    ctx.font = "400 13.5px Segoe UI, sans-serif";
    ctx.fillStyle = "#f2dfc3";
    ctx.fillText(
      `Pattern: ${state.litSeams.size}/${seams.length} · Thread Left: ${getTotalThread()}/${getTotalThreadMax()} · Time: ${formatTime(state.elapsedTime)}`,
      WIDTH / 2,
      cy + 88
    );
    ctx.font = "400 12px Segoe UI, sans-serif";
    ctx.fillStyle = "#c9965b";
    ctx.fillText("Press P or Esc to resume weaving", WIDTH / 2, cy + 114);

    const resumeHover = pointInRect(state.pointer.x, state.pointer.y, PAUSE_RESUME_BTN);
    ctx.fillStyle = resumeHover ? "#ffb952" : "#ff9f2e";
    ctx.beginPath();
    ctx.roundRect(
      PAUSE_RESUME_BTN.x,
      PAUSE_RESUME_BTN.y,
      PAUSE_RESUME_BTN.w,
      PAUSE_RESUME_BTN.h,
      8
    );
    ctx.fill();

    ctx.font = "700 14px Segoe UI, sans-serif";
    ctx.fillStyle = "#1c0e04";
    ctx.fillText(
      "Resume (P)",
      PAUSE_RESUME_BTN.x + PAUSE_RESUME_BTN.w / 2,
      PAUSE_RESUME_BTN.y + 24
    );

    const restartHover = pointInRect(state.pointer.x, state.pointer.y, PAUSE_RESTART_BTN);
    ctx.fillStyle = restartHover
      ? "rgba(255, 185, 78, 0.28)"
      : "rgba(255, 185, 78, 0.14)";
    ctx.strokeStyle = "rgba(255, 195, 96, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(
      PAUSE_RESTART_BTN.x,
      PAUSE_RESTART_BTN.y,
      PAUSE_RESTART_BTN.w,
      PAUSE_RESTART_BTN.h,
      8
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd37a";
    ctx.fillText(
      "Instant Restart (R)",
      PAUSE_RESTART_BTN.x + PAUSE_RESTART_BTN.w / 2,
      PAUSE_RESTART_BTN.y + 24
    );

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawPuzzleRingAndGears();
    drawObstacles();
    drawResinDrips();
    drawThreadAndTargetSeams();
    drawNodes();
    drawWisp();
    drawParticles();
    drawFloatingTexts();
    drawTutorialCoach();
    drawSidePanels();
    drawBottomHintBar();
    drawHUD();
    drawEndOverlay();
    drawPauseOverlay();
    drawHelpOverlay();
  }

  let lastTimestamp = 0;
  function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  loadLevel(0);
  requestAnimationFrame(gameLoop);
})();
