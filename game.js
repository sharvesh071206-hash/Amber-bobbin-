(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("statusMessage");
  const restartBtn = document.getElementById("restartBtn");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const HUD_HEIGHT = 64;
  const RING_CENTER = { x: 380, y: 326 };

  const OVERLAY_CARD = { w: 540, h: 215, offsetY: 12 };
  const OVERLAY_BTN = {
    x: WIDTH / 2 - 90,
    y: HEIGHT / 2 - OVERLAY_CARD.h / 2 + OVERLAY_CARD.offsetY + 134,
    w: 180,
    h: 42,
  };

  // Side panels for Target Seam Pattern and Spool & Gear status (single-screen layout)
  const PATTERN_PANEL = { x: 716, y: 82, w: 226, h: 222 };
  const MECHANISM_PANEL = { x: 716, y: 318, w: 226, h: 196 };

  // Target 8-seam Eulerian bobbin ring (start at SW Base or SE Base to wind all 8 in one stroke)
  const NODE_DEFINITIONS = [
    { id: 0, label: "Apex Bobbin", short: "Apex", x: 380, y: 148 },
    { id: 1, label: "West Bobbin", short: "West", x: 185, y: 268 },
    { id: 2, label: "East Bobbin", short: "East", x: 575, y: 268 },
    { id: 3, label: "SW Base", short: "SW", x: 230, y: 468 },
    { id: 4, label: "SE Base", short: "SE", x: 530, y: 468 },
  ];

  const TARGET_SEAMS = [
    [0, 1],
    [0, 2],
    [1, 2],
    [1, 3],
    [2, 4],
    [1, 4],
    [2, 3],
    [3, 4],
  ];

  // Interlocking coupled gears mounted inside the puzzle ring
  const GEARS = [
    { id: 0, x: 380, y: 332, r: 56, teeth: 14, ratio: 1, phase: 0 },
    { id: 1, x: 298, y: 368, r: 33, teeth: 8, ratio: -14 / 8, phase: 0.22 },
    { id: 2, x: 462, y: 368, r: 33, teeth: 8, ratio: -14 / 8, phase: 0.22 },
  ];

  // Obsidian outcrops kept clear of all 8 valid seams and side panels
  const OBSTACLES = [
    { x: 82, y: 175, r: 30, seed: 4.1 },
    { x: 78, y: 385, r: 38, seed: 1.2 },
    { x: 380, y: 550, r: 28, seed: 3.3 },
    { x: 652, y: 168, r: 28, seed: 5.4 },
    { x: 655, y: 455, r: 34, seed: 2.7 },
  ];

  // Decorative background amber clusters with fossilized fern inclusions
  const AMBER_CLUSTERS = [
    { x: 42, y: 272, scale: 0.95, tilt: -0.25, hasFossil: true },
    { x: 58, y: 515, scale: 1.18, tilt: 0.2, hasFossil: false },
    { x: 248, y: 92, scale: 0.72, tilt: 0.14, hasFossil: false },
    { x: 512, y: 92, scale: 0.72, tilt: -0.14, hasFossil: true },
    { x: 660, y: 308, scale: 0.85, tilt: 0.24, hasFossil: true },
    { x: 898, y: 556, scale: 0.88, tilt: -0.22, hasFossil: false },
  ];

  const keysPressed = new Set();

  const state = {
    mode: "playing", // "playing" | "won" | "lost"
    loseReason: "",
    time: 0,
    movesLeft: 10,
    maxMoves: 10,
    activeNodeId: null,
    hoveredNodeId: null,
    litSeams: new Set(),
    seamPulse: new Map(),
    visitedOrder: [],
    bobbinAngles: NODE_DEFINITIONS.map(() => 0),
    bobbinSpins: NODE_DEFINITIONS.map(() => 0),
    gearAngle: 0,
    gearMomentum: 0,
    isDragging: false,
    pointer: { x: RING_CENTER.x, y: RING_CENTER.y },
    wisp: {
      x: RING_CENTER.x,
      y: 355,
      vx: 0,
      vy: 0,
      radius: 13,
      speed: 280,
      hitFlash: 0,
    },
    particles: [],
    ambientMotes: [],
    flashMessage: "",
    flashTimer: 0,
  };

  function edgeKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  function createAmbientMotes() {
    const motes = [];
    for (let i = 0; i < 40; i++) {
      motes.push({
        x: Math.random() * WIDTH,
        y: HUD_HEIGHT + Math.random() * (HEIGHT - HUD_HEIGHT),
        r: 1.2 + Math.random() * 2.5,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 18,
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

  function setStatus(text, flash = false) {
    statusEl.textContent = text;
    if (flash) {
      state.flashMessage = text;
      state.flashTimer = 1.6;
    }
  }

  function resetGame() {
    state.mode = "playing";
    state.loseReason = "";
    state.movesLeft = state.maxMoves;
    state.activeNodeId = null;
    state.hoveredNodeId = null;
    state.litSeams = new Set();
    state.seamPulse = new Map();
    state.visitedOrder = [];
    state.bobbinAngles = NODE_DEFINITIONS.map(() => 0);
    state.bobbinSpins = NODE_DEFINITIONS.map(() => 0);
    state.gearMomentum = 0;
    state.isDragging = false;
    state.wisp.x = RING_CENTER.x;
    state.wisp.y = 355;
    state.wisp.vx = 0;
    state.wisp.vy = 0;
    state.wisp.hitFlash = 0;
    state.particles = [];
    state.ambientMotes = createAmbientMotes();
    state.flashMessage = "";
    state.flashTimer = 0;
    setStatus(
      "Choose an amber-resin bobbin to anchor your thread. Wind all 8 target seams!"
    );
  }

  function isTargetSeam(a, b) {
    const key = edgeKey(a, b);
    return TARGET_SEAMS.some(([u, v]) => edgeKey(u, v) === key);
  }

  function getRemainingSeamsFrom(nodeId) {
    return TARGET_SEAMS.filter(([u, v]) => {
      if (u !== nodeId && v !== nodeId) return false;
      return !state.litSeams.has(edgeKey(u, v));
    });
  }

  function getWoundCountForBobbin(nodeId) {
    let count = 0;
    for (const [u, v] of TARGET_SEAMS) {
      if ((u === nodeId || v === nodeId) && state.litSeams.has(edgeKey(u, v))) {
        count++;
      }
    }
    return count;
  }

  function segmentHitsObstacle(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return null;

    for (const obs of OBSTACLES) {
      let t = ((obs.x - x1) * dx + (obs.y - y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const dist = Math.hypot(obs.x - cx, obs.y - cy);
      if (dist <= obs.r + 4) {
        return { obs, cx, cy };
      }
    }
    return null;
  }

  function findNodeAt(x, y, radius = 30) {
    for (const node of NODE_DEFINITIONS) {
      if (Math.hypot(x - node.x, y - node.y) <= radius) {
        return node.id;
      }
    }
    return null;
  }

  function selectOrLinkNode(nodeId) {
    if (state.mode !== "playing" || nodeId === null) return;

    const targetNode = NODE_DEFINITIONS[nodeId];

    // Anchor initial bobbin
    if (state.activeNodeId === null) {
      state.activeNodeId = nodeId;
      state.visitedOrder.push(nodeId);
      state.bobbinSpins[nodeId] = 4.5;
      state.gearMomentum = Math.min(1, state.gearMomentum + 0.45);
      spawnBurst(targetNode.x, targetNode.y, "#ffd37a", 14);
      setStatus(
        `Thread anchored at ${targetNode.label}. Wind to an adjacent target seam.`
      );
      return;
    }

    if (state.activeNodeId === nodeId) {
      return;
    }

    const fromId = state.activeNodeId;
    const fromNode = NODE_DEFINITIONS[fromId];

    // Check obstacle collision along thread path
    const hit = segmentHitsObstacle(
      fromNode.x,
      fromNode.y,
      targetNode.x,
      targetNode.y
    );
    if (hit) {
      spawnBurst(hit.cx, hit.cy, "#ff5e3a", 18);
      state.wisp.hitFlash = 0.35;
      setStatus("Thread blocked by obsidian outcrop!", true);
      return;
    }

    if (!isTargetSeam(fromId, nodeId)) {
      state.movesLeft = Math.max(0, state.movesLeft - 1);
      spawnBurst(targetNode.x, targetNode.y, "#ff7847", 14);
      setStatus(
        `No seam in target pattern between ${fromNode.short} and ${targetNode.short}. (-1 Thread)`,
        true
      );
      if (state.movesLeft <= 0) {
        triggerLose("Thread spool emptied before completing the seam pattern.");
      }
      return;
    }

    const key = edgeKey(fromId, nodeId);
    if (state.litSeams.has(key)) {
      state.movesLeft = Math.max(0, state.movesLeft - 1);
      spawnBurst(targetNode.x, targetNode.y, "#ffaa44", 12);
      setStatus("That seam is already wound with thread! (-1 Thread)", true);
      if (state.movesLeft <= 0) {
        triggerLose("Thread spool emptied before completing the seam pattern.");
      }
      return;
    }

    // Valid thread wind! Spin both bobbins and transfer momentum to coupled gears
    state.litSeams.add(key);
    state.seamPulse.set(key, 1.0);
    state.movesLeft = Math.max(0, state.movesLeft - 1);
    state.activeNodeId = nodeId;
    state.visitedOrder.push(nodeId);
    state.bobbinSpins[fromId] = 5.5;
    state.bobbinSpins[nodeId] = 7.5;
    state.gearMomentum = 1.0;
    spawnBurst(targetNode.x, targetNode.y, "#ffe08a", 20);

    if (state.litSeams.size === TARGET_SEAMS.length) {
      state.mode = "won";
      for (const n of NODE_DEFINITIONS) {
        state.bobbinSpins[n.id] = 8.0;
        spawnBurst(n.x, n.y, "#ffd37a", 16);
      }
      setStatus("Target Seam Pattern Complete! Press R or click Restart to play again.");
      return;
    }

    if (state.movesLeft <= 0) {
      triggerLose("Thread spool emptied before completing all seams.");
      return;
    }

    const remainingFromHere = getRemainingSeamsFrom(state.activeNodeId);
    if (remainingFromHere.length === 0) {
      triggerLose(
        "Dead end reached! Hint: start at SW Base or SE Base to wind all 8 seams."
      );
      return;
    }

    setStatus(
      `Seam wound (${state.litSeams.size}/${TARGET_SEAMS.length}). Gears spinning — continue from ${targetNode.label}.`
    );
  }

  function triggerLose(reason) {
    state.mode = "lost";
    state.loseReason = reason;
    setStatus(`${reason} Press R or Restart to try again.`);
  }

  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WIDTH,
      y: ((clientY - rect.top) / rect.height) * HEIGHT,
    };
  }

  // Mouse Input
  canvas.addEventListener("mousedown", (e) => {
    const pos = getCanvasCoords(e.clientX, e.clientY);
    state.pointer = pos;
    if (state.mode !== "playing") {
      if (
        pos.x >= OVERLAY_BTN.x &&
        pos.x <= OVERLAY_BTN.x + OVERLAY_BTN.w &&
        pos.y >= OVERLAY_BTN.y &&
        pos.y <= OVERLAY_BTN.y + OVERLAY_BTN.h
      ) {
        resetGame();
      }
      return;
    }

    const hitId = findNodeAt(pos.x, pos.y, 30);
    if (hitId !== null) {
      state.wisp.x = NODE_DEFINITIONS[hitId].x;
      state.wisp.y = NODE_DEFINITIONS[hitId].y;
      selectOrLinkNode(hitId);
      state.isDragging = true;
    }
  });

  canvas.addEventListener("mousemove", (e) => {
    const pos = getCanvasCoords(e.clientX, e.clientY);
    state.pointer = pos;
    state.hoveredNodeId = findNodeAt(pos.x, pos.y, 30);

    if (state.isDragging && state.mode === "playing" && state.hoveredNodeId !== null) {
      if (state.hoveredNodeId !== state.activeNodeId) {
        selectOrLinkNode(state.hoveredNodeId);
      }
    }
  });

  window.addEventListener("mouseup", () => {
    state.isDragging = false;
  });

  // Keyboard Input
  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      e.preventDefault();
    }
    keysPressed.add(key);

    if (key === "r") {
      resetGame();
      return;
    }

    if ((key === " " || key === "enter") && state.mode === "playing") {
      const nearId = findNodeAt(state.wisp.x, state.wisp.y, 34);
      if (nearId !== null) {
        selectOrLinkNode(nearId);
      } else {
        setStatus("Move the wisp onto an amber bobbin before pressing Space.", true);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keysPressed.delete(e.key.toLowerCase());
  });

  restartBtn.addEventListener("click", resetGame);

  // Simulation Update
  function update(dt) {
    state.time += dt;

    if (state.flashTimer > 0) {
      state.flashTimer = Math.max(0, state.flashTimer - dt);
    }
    if (state.wisp.hitFlash > 0) {
      state.wisp.hitFlash = Math.max(0, state.wisp.hitFlash - dt);
    }

    // Coupled gear rotation driven by ambient turn + winding momentum
    const gearSpeed = 0.38 + state.gearMomentum * 2.6;
    state.gearAngle += gearSpeed * dt;
    state.gearMomentum = Math.max(0, state.gearMomentum - dt * 0.75);

    // Individual bobbin spin decay
    for (let i = 0; i < NODE_DEFINITIONS.length; i++) {
      state.bobbinAngles[i] += state.bobbinSpins[i] * dt;
      state.bobbinSpins[i] = Math.max(0, state.bobbinSpins[i] - dt * 4.2);
    }

    // Thread vibration pulse decay
    for (const [k, v] of state.seamPulse.entries()) {
      const next = v - dt * 1.4;
      if (next <= 0) state.seamPulse.delete(k);
      else state.seamPulse.set(k, next);
    }

    // Ambient cavern motes
    for (const m of state.ambientMotes) {
      m.x += m.vx * dt + Math.sin(state.time * 1.4 + m.phase) * 6 * dt;
      m.y += m.vy * dt;
      if (m.y < HUD_HEIGHT - 10) {
        m.y = HEIGHT + 8;
        m.x = Math.random() * WIDTH;
      }
      if (m.x < 0) m.x = WIDTH;
      if (m.x > WIDTH) m.x = 0;
    }

    // Burst particles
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

    // Keyboard wisp movement + obstacle collision
    if (state.mode === "playing") {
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
        state.wisp.y = Math.max(HUD_HEIGHT + margin, Math.min(HEIGHT - margin, nextY));

        for (const obs of OBSTACLES) {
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
    }
  }

  // Background Cavern Scene
  function drawBackground() {
    const bgGrad = ctx.createRadialGradient(
      RING_CENTER.x,
      HEIGHT * 0.52,
      40,
      WIDTH * 0.5,
      HEIGHT * 0.5,
      WIDTH * 0.72
    );
    bgGrad.addColorStop(0, "#331b0b");
    bgGrad.addColorStop(0.55, "#1b0e06");
    bgGrad.addColorStop(1, "#090503");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Ceiling rock silhouette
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

    // Glowing resin veins
    ctx.save();
    const pulse = 0.24 + 0.12 * Math.sin(state.time * 2.1);
    ctx.strokeStyle = `rgba(255, 166, 54, ${pulse})`;
    ctx.lineWidth = 2;
    const veins = [
      [[24, 145], [110, 210], [185, 268]],
      [[60, 535], [150, 480], [230, 468]],
      [[685, 195], [625, 235], [575, 268]],
      [[675, 535], [600, 490], [530, 468]],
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

  // Puzzle Ring Track & Coupled Gears
  function drawPuzzleRingAndGears() {
    ctx.save();

    // Engraved concentric puzzle rings framing the bobbin mechanism
    ctx.strokeStyle = "rgba(255, 180, 76, 0.16)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(RING_CENTER.x, RING_CENTER.y, 198, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 206, 120, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.arc(RING_CENTER.x, RING_CENTER.y, 198, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Momentum coupling spokes from drive gear to outer bobbins
    const couplingAlpha = 0.14 + state.gearMomentum * 0.38;
    ctx.strokeStyle = `rgba(255, 178, 66, ${couplingAlpha})`;
    ctx.lineWidth = 2;
    for (const node of NODE_DEFINITIONS) {
      ctx.beginPath();
      ctx.moveTo(GEARS[0].x, GEARS[0].y);
      ctx.lineTo(node.x, node.y);
      ctx.stroke();
    }

    // Draw interlocking coupled gears
    for (const gear of GEARS) {
      drawCogGear(
        gear.x,
        gear.y,
        gear.r,
        gear.teeth,
        state.gearAngle * gear.ratio + gear.phase,
        state.gearMomentum
      );
    }

    ctx.restore();
  }

  function drawCogGear(x, y, outerR, teeth, angle, momentum) {
    const innerR = outerR - 8;
    const hubR = outerR * 0.34;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Subtle amber glow behind active coupled gears
    const glowAlpha = 0.12 + momentum * 0.28;
    const gearGlow = ctx.createRadialGradient(0, 0, hubR, 0, 0, outerR + 12);
    gearGlow.addColorStop(0, `rgba(255, 170, 50, ${glowAlpha})`);
    gearGlow.addColorStop(1, "rgba(255, 140, 20, 0)");
    ctx.fillStyle = gearGlow;
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 12, 0, Math.PI * 2);
    ctx.fill();

    // Gear teeth perimeter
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

    // Inner spoke cutouts ring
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

    // Amber resin center jewel hub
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
    for (const obs of OBSTACLES) {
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

      ctx.strokeStyle = "rgba(255, 130, 65, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }
  }

  // Target Seam Guides & Tensioned Golden Thread
  function drawThreadAndTargetSeams() {
    for (const [u, v] of TARGET_SEAMS) {
      const a = NODE_DEFINITIONS[u];
      const b = NODE_DEFINITIONS[v];
      const key = edgeKey(u, v);
      const isLit = state.litSeams.has(key);

      if (!isLit) {
        ctx.save();
        ctx.setLineDash([7, 7]);
        ctx.strokeStyle = "rgba(255, 195, 102, 0.36)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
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
        // Outer amber thread aura
        ctx.shadowColor = "#ff9d1c";
        ctx.shadowBlur = 14;
        ctx.strokeStyle = "#f29a24";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(midX, midY, b.x, b.y);
        ctx.stroke();

        // Braided golden tensioned filament
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ffe596";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(midX, midY, b.x, b.y);
        ctx.stroke();

        // Subtle twist fiber highlight along taut thread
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

    // Active drag / wisp tensioned thread preview
    if (state.mode === "playing" && state.activeNodeId !== null) {
      const from = NODE_DEFINITIONS[state.activeNodeId];
      const targetPos = state.isDragging ? state.pointer : state.wisp;
      const hit = segmentHitsObstacle(from.x, from.y, targetPos.x, targetPos.y);

      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = hit ? "rgba(255, 92, 64, 0.9)" : "rgba(255, 229, 138, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(targetPos.x, targetPos.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Amber-Resin Bobbin Mechanisms
  function drawBobbins() {
    const wispNearId = findNodeAt(state.wisp.x, state.wisp.y, 34);

    for (const node of NODE_DEFINITIONS) {
      const isActive = state.activeNodeId === node.id;
      const isHovered = state.hoveredNodeId === node.id || wispNearId === node.id;
      const remaining = getRemainingSeamsFrom(node.id).length;
      const woundCount = getWoundCountForBobbin(node.id);
      const allDoneHere = remaining === 0;
      const pulse = 1 + 0.06 * Math.sin(state.time * 3.2 + node.id);

      ctx.save();
      ctx.translate(node.x, node.y);

      // Ambient amber glow
      const haloR = (isActive ? 40 : isHovered ? 35 : 30) * pulse;
      const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, haloR);
      halo.addColorStop(
        0,
        isActive
          ? "rgba(255, 225, 130, 0.78)"
          : allDoneHere
          ? "rgba(255, 175, 64, 0.56)"
          : "rgba(255, 150, 35, 0.42)"
      );
      halo.addColorStop(1, "rgba(255, 140, 20, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Geared bronze collar around bobbin base
      const collarR = isActive ? 25 : 22;
      const collarInner = collarR - 4;
      const teeth = 10;
      ctx.save();
      ctx.rotate(state.bobbinAngles[node.id] + state.gearAngle * 0.25);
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

      // Bobbin flange ring (translucent fossilized amber rim)
      const flangeR = isActive ? 18 : 16;
      const flangeGrad = ctx.createRadialGradient(-4, -4, 3, 0, 0, flangeR);
      flangeGrad.addColorStop(0, isActive ? "#fff2bf" : "#ffc568");
      flangeGrad.addColorStop(0.7, "#d97a16");
      flangeGrad.addColorStop(1, "#703105");
      ctx.fillStyle = flangeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, flangeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isActive ? "#fff8dc" : "#ffcf82";
      ctx.lineWidth = isActive ? 2.2 : 1.4;
      ctx.stroke();

      // Wound golden thread coils inside spool (grows fuller as seams attach)
      const coilRings = Math.max(1, woundCount + (isActive ? 1 : 0));
      for (let c = 0; c < Math.min(4, coilRings); c++) {
        const rr = 7 + c * 2.2;
        ctx.strokeStyle = c === 0 ? "#fff3b8" : "#ffbe48";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cross spokes on top of spool flange
      ctx.strokeStyle = "rgba(85, 38, 8, 0.7)";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) {
        const sa = (Math.PI / 3) * k;
        ctx.beginPath();
        ctx.moveTo(Math.cos(sa) * 5, Math.sin(sa) * 5);
        ctx.lineTo(Math.cos(sa) * (flangeR - 3), Math.sin(sa) * (flangeR - 3));
        ctx.moveTo(-Math.cos(sa) * 5, -Math.sin(sa) * 5);
        ctx.lineTo(-Math.cos(sa) * (flangeR - 3), -Math.sin(sa) * (flangeR - 3));
        ctx.stroke();
      }

      // Central brass axle pin
      ctx.fillStyle = "#fff5cc";
      ctx.strokeStyle = "#8a4208";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Bobbin label underneath
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isActive ? "#fff1ba" : "rgba(248, 232, 205, 0.88)";
      ctx.fillText(node.label, 0, 38);

      ctx.restore();
    }
  }

  function drawWisp() {
    const w = state.wisp;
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

  // Right-Side Panels: Target Seam Pattern Blueprint + Spool & Gears Card
  function drawPanelFrame(panel, title) {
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
    ctx.fillText(title, panel.x + 14, panel.y + 24);

    ctx.strokeStyle = "rgba(255, 179, 71, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(panel.x + 12, panel.y + 34);
    ctx.lineTo(panel.x + panel.w - 12, panel.y + 34);
    ctx.stroke();
  }

  function drawSidePanels() {
    ctx.save();

    // 1. Target Seam Pattern Blueprint Card
    drawPanelFrame(PATTERN_PANEL, "TARGET SEAM PATTERN");

    const minX = 185;
    const maxX = 575;
    const minY = 148;
    const maxY = 468;
    const mapBox = {
      x: PATTERN_PANEL.x + 34,
      y: PATTERN_PANEL.y + 52,
      w: PATTERN_PANEL.w - 68,
      h: 128,
    };

    const mapNode = (node) => ({
      x: mapBox.x + ((node.x - minX) / (maxX - minX)) * mapBox.w,
      y: mapBox.y + ((node.y - minY) / (maxY - minY)) * mapBox.h,
    });

    // Draw target seams (dashed if remaining, bright gold if wound)
    for (const [u, v] of TARGET_SEAMS) {
      const p1 = mapNode(NODE_DEFINITIONS[u]);
      const p2 = mapNode(NODE_DEFINITIONS[v]);
      const isLit = state.litSeams.has(edgeKey(u, v));

      ctx.save();
      if (isLit) {
        ctx.strokeStyle = "#ffd37a";
        ctx.lineWidth = 3;
      } else {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(255, 190, 95, 0.45)";
        ctx.lineWidth = 2;
      }
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
    }

    // Draw mini bobbin markers on blueprint
    for (const node of NODE_DEFINITIONS) {
      const p = mapNode(node);
      const isActive = state.activeNodeId === node.id;
      ctx.fillStyle = isActive ? "#fff2bf" : "#d9821e";
      ctx.strokeStyle = "#ffd37a";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isActive ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.font = "400 11px Segoe UI, sans-serif";
    ctx.fillStyle = "#d9b482";
    ctx.textAlign = "center";
    ctx.fillText(
      `Match all ${TARGET_SEAMS.length} seams in 1 continuous chain`,
      PATTERN_PANEL.x + PATTERN_PANEL.w / 2,
      PATTERN_PANEL.y + PATTERN_PANEL.h - 14
    );

    // 2. Spool & Gears Mechanism Status Card
    drawPanelFrame(MECHANISM_PANEL, "SPOOL & GEARS");

    // Visual Thread Spool graphic showing remaining thread ratio
    const spoolX = MECHANISM_PANEL.x + 48;
    const spoolY = MECHANISM_PANEL.y + 84;
    const threadRatio = state.movesLeft / state.maxMoves;

    // Spool wooden/amber end caps
    ctx.fillStyle = "#7a3b0e";
    ctx.strokeStyle = "#e89d42";
    ctx.lineWidth = 1.4;
    ctx.fillRect(spoolX - 24, spoolY - 26, 48, 8);
    ctx.strokeRect(spoolX - 24, spoolY - 26, 48, 8);
    ctx.fillRect(spoolX - 24, spoolY + 18, 48, 8);
    ctx.strokeRect(spoolX - 24, spoolY + 18, 48, 8);

    // Spool core
    ctx.fillStyle = "#2b1609";
    ctx.fillRect(spoolX - 10, spoolY - 18, 20, 36);

    // Wound thread thickness on spool
    const coilHalfW = 10 + Math.round(11 * threadRatio);
    const coilGrad = ctx.createLinearGradient(
      spoolX - coilHalfW,
      0,
      spoolX + coilHalfW,
      0
    );
    coilGrad.addColorStop(0, "#b86812");
    coilGrad.addColorStop(0.5, "#ffe084");
    coilGrad.addColorStop(1, "#b86812");
    ctx.fillStyle = coilGrad;
    ctx.fillRect(spoolX - coilHalfW, spoolY - 17, coilHalfW * 2, 34);

    // Spool readout text
    ctx.textAlign = "left";
    ctx.font = "700 13px Segoe UI, sans-serif";
    ctx.fillStyle = state.movesLeft <= 2 ? "#ff7954" : "#f8ebd7";
    ctx.fillText(
      `Thread: ${state.movesLeft} / ${state.maxMoves}`,
      MECHANISM_PANEL.x + 92,
      spoolY - 4
    );
    ctx.font = "400 11px Segoe UI, sans-serif";
    ctx.fillStyle = "#c9965b";
    ctx.fillText("1 spool unit per link", MECHANISM_PANEL.x + 92, spoolY + 14);

    // Coupled gear drive indicator
    const gearStatusY = MECHANISM_PANEL.y + 142;
    const spinningFast = state.gearMomentum > 0.12;
    ctx.font = "600 12px Segoe UI, sans-serif";
    ctx.fillStyle = spinningFast ? "#ffe08a" : "#d9b482";
    ctx.fillText(
      `Coupled Gears: ${spinningFast ? "TRANSFERRING" : "IDLE MESH"}`,
      MECHANISM_PANEL.x + 16,
      gearStatusY
    );

    const activeLabel =
      state.activeNodeId !== null
        ? NODE_DEFINITIONS[state.activeNodeId].label
        : "None (Click a bobbin)";
    ctx.font = "400 11px Segoe UI, sans-serif";
    ctx.fillStyle = "#c9965b";
    ctx.fillText(`Active: ${activeLabel}`, MECHANISM_PANEL.x + 16, gearStatusY + 22);

    ctx.restore();
  }

  function drawHUD() {
    ctx.save();
    ctx.fillStyle = "rgba(12, 7, 4, 0.9)";
    ctx.fillRect(0, 0, WIDTH, HUD_HEIGHT);

    ctx.strokeStyle = "rgba(255, 179, 71, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(WIDTH, HUD_HEIGHT);
    ctx.stroke();

    // Left: Seams progress
    ctx.font = "700 14px Segoe UI, sans-serif";
    ctx.fillStyle = "#ffd37a";
    ctx.textAlign = "left";
    ctx.fillText(`SEAMS WOUND: ${state.litSeams.size} / ${TARGET_SEAMS.length}`, 24, 28);

    const barW = 190;
    const barH = 8;
    const progress = state.litSeams.size / TARGET_SEAMS.length;
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(24, 38, barW, barH);
    ctx.fillStyle = "#ffaa33";
    ctx.fillRect(24, 38, barW * progress, barH);

    // Center: Objective summary
    ctx.textAlign = "center";
    ctx.font = "600 15px Segoe UI, sans-serif";
    ctx.fillStyle = "#f8ebd7";
    ctx.fillText("Amber Caverns — Bobbins, Thread & Coupled Gears", WIDTH / 2, 27);
    ctx.font = "400 12px Segoe UI, sans-serif";
    ctx.fillStyle = "#c9965b";
    ctx.fillText("Wind thread across all 8 seams to match the target pattern", WIDTH / 2, 47);

    // Right: Spool Thread Remaining
    ctx.textAlign = "right";
    ctx.font = "700 15px Segoe UI, sans-serif";
    ctx.fillStyle = state.movesLeft <= 2 ? "#ff7954" : "#ffd37a";
    ctx.fillText(`SPOOL THREAD: ${state.movesLeft} / ${state.maxMoves}`, WIDTH - 24, 37);

    if (state.flashTimer > 0 && state.mode === "playing") {
      ctx.textAlign = "center";
      ctx.font = "600 13px Segoe UI, sans-serif";
      ctx.fillStyle = "rgba(255, 130, 82, 0.95)";
      ctx.fillText(state.flashMessage, RING_CENTER.x, HUD_HEIGHT + 24);
    }

    ctx.restore();
  }

  function drawEndOverlay() {
    if (state.mode === "playing") return;

    ctx.save();
    ctx.fillStyle = "rgba(8, 4, 2, 0.72)";
    ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);

    const cardW = OVERLAY_CARD.w;
    const cardH = OVERLAY_CARD.h;
    const cx = WIDTH / 2 - cardW / 2;
    const cy = HEIGHT / 2 - cardH / 2 + OVERLAY_CARD.offsetY;

    ctx.fillStyle = "#1a0f08";
    ctx.strokeStyle = state.mode === "won" ? "#ffd37a" : "#ff7048";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 26px Segoe UI, sans-serif";
    ctx.fillStyle = state.mode === "won" ? "#ffd37a" : "#ff7e57";
    ctx.fillText(
      state.mode === "won" ? "Seam Pattern Complete!" : "Thread Spool Exhausted",
      WIDTH / 2,
      cy + 56
    );

    ctx.font = "400 14px Segoe UI, sans-serif";
    ctx.fillStyle = "#f2dfc3";
    const sub =
      state.mode === "won"
        ? `Wound all ${TARGET_SEAMS.length} seams with ${state.movesLeft} thread left.`
        : state.loseReason;
    ctx.fillText(sub, WIDTH / 2, cy + 96);

    ctx.fillStyle = "#ff9f2e";
    ctx.beginPath();
    ctx.roundRect(OVERLAY_BTN.x, OVERLAY_BTN.y, OVERLAY_BTN.w, OVERLAY_BTN.h, 8);
    ctx.fill();

    ctx.font = "700 15px Segoe UI, sans-serif";
    ctx.fillStyle = "#1c0e04";
    ctx.fillText("Play Again (R)", WIDTH / 2, OVERLAY_BTN.y + 26);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawPuzzleRingAndGears();
    drawObstacles();
    drawThreadAndTargetSeams();
    drawBobbins();
    drawWisp();
    drawParticles();
    drawSidePanels();
    drawHUD();
    drawEndOverlay();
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

  resetGame();
  requestAnimationFrame(gameLoop);
})();
