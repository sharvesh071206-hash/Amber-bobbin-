(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("statusMessage");
  const restartBtn = document.getElementById("restartBtn");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const HUD_HEIGHT = 64;
  const OVERLAY_CARD = { w: 540, h: 215, offsetY: 12 };
  const OVERLAY_BTN = {
    x: WIDTH / 2 - 90,
    y: HEIGHT / 2 - OVERLAY_CARD.h / 2 + OVERLAY_CARD.offsetY + 134,
    w: 180,
    h: 42,
  };

  // Target 8-seam Eulerian crystal sigil (start at node 3 or 4 to trace all 8 in one stroke)
  const NODE_DEFINITIONS = [
    { id: 0, label: "Apex", x: 480, y: 140 },
    { id: 1, label: "West Crystal", x: 270, y: 265 },
    { id: 2, label: "East Crystal", x: 690, y: 265 },
    { id: 3, label: "SW Base", x: 315, y: 470 },
    { id: 4, label: "SE Base", x: 645, y: 470 },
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

  const OBSTACLES = [
    { x: 145, y: 360, r: 44, seed: 1.2 },
    { x: 815, y: 360, r: 44, seed: 2.7 },
    { x: 165, y: 175, r: 32, seed: 4.1 },
    { x: 795, y: 175, r: 32, seed: 5.4 },
    { x: 480, y: 552, r: 28, seed: 3.3 },
  ];

  // Decorative background amber clusters with fossilized fern/leaf silhouettes
  const AMBER_CLUSTERS = [
    { x: 54, y: 210, scale: 1.15, tilt: -0.25, hasFossil: true },
    { x: 76, y: 495, scale: 1.3, tilt: 0.2, hasFossil: false },
    { x: 906, y: 215, scale: 1.1, tilt: 0.28, hasFossil: true },
    { x: 882, y: 495, scale: 1.25, tilt: -0.22, hasFossil: false },
    { x: 335, y: 84, scale: 0.72, tilt: 0.14, hasFossil: false },
    { x: 625, y: 84, scale: 0.72, tilt: -0.14, hasFossil: false },
  ];

  const keysPressed = new Set();

  // Custom game state object
  const state = {
    mode: "playing", // "playing" | "won" | "lost"
    loseReason: "",
    time: 0,
    movesLeft: 10,
    maxMoves: 10,
    activeNodeId: null,
    hoveredNodeId: null,
    litSeams: new Set(),
    visitedOrder: [],
    isDragging: false,
    pointer: { x: WIDTH / 2, y: HEIGHT / 2 },
    wisp: {
      x: WIDTH / 2,
      y: 350,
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
    for (let i = 0; i < 42; i++) {
      motes.push({
        x: Math.random() * WIDTH,
        y: HUD_HEIGHT + Math.random() * (HEIGHT - HUD_HEIGHT),
        r: 1.2 + Math.random() * 2.6,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 18,
        alpha: 0.25 + Math.random() * 0.55,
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
    state.visitedOrder = [];
    state.isDragging = false;
    state.wisp.x = WIDTH / 2;
    state.wisp.y = 355;
    state.wisp.vx = 0;
    state.wisp.vy = 0;
    state.wisp.hitFlash = 0;
    state.particles = [];
    state.ambientMotes = createAmbientMotes();
    state.flashMessage = "";
    state.flashTimer = 0;
    setStatus(
      "Choose a glowing amber node to begin. Trace all 8 seams in one continuous flow!"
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

  // Segment-to-circle collision check for beam vs obsidian outcrops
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

  function findNodeAt(x, y, radius = 28) {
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

    // Starting node selection
    if (state.activeNodeId === null) {
      state.activeNodeId = nodeId;
      state.visitedOrder.push(nodeId);
      spawnBurst(targetNode.x, targetNode.y, "#ffd37a", 14);
      setStatus(`Anchored at ${targetNode.label}. Link to an adjacent etched seam.`);
      return;
    }

    if (state.activeNodeId === nodeId) {
      return;
    }

    const fromNode = NODE_DEFINITIONS[state.activeNodeId];

    // Check obstacle collision along direct beam
    const hit = segmentHitsObstacle(
      fromNode.x,
      fromNode.y,
      targetNode.x,
      targetNode.y
    );
    if (hit) {
      spawnBurst(hit.cx, hit.cy, "#ff5e3a", 18);
      state.wisp.hitFlash = 0.35;
      setStatus("Beam blocked by obsidian outcrop!", true);
      return;
    }

    // Check whether seam exists in sigil pattern
    if (!isTargetSeam(state.activeNodeId, nodeId)) {
      state.movesLeft = Math.max(0, state.movesLeft - 1);
      spawnBurst(targetNode.x, targetNode.y, "#ff7847", 14);
      setStatus(
        `No etched seam between ${fromNode.label} and ${targetNode.label}. (-1 Energy)`,
        true
      );
      if (state.movesLeft <= 0) {
        triggerLose("Cavern glow energy depleted before completing the sigil.");
      }
      return;
    }

    const key = edgeKey(state.activeNodeId, nodeId);
    if (state.litSeams.has(key)) {
      state.movesLeft = Math.max(0, state.movesLeft - 1);
      spawnBurst(targetNode.x, targetNode.y, "#ffaa44", 12);
      setStatus("That amber seam is already illuminated! (-1 Energy)", true);
      if (state.movesLeft <= 0) {
        triggerLose("Cavern glow energy depleted before completing the sigil.");
      }
      return;
    }

    // Valid seam illuminated!
    state.litSeams.add(key);
    state.movesLeft = Math.max(0, state.movesLeft - 1);
    state.activeNodeId = nodeId;
    state.visitedOrder.push(nodeId);
    spawnBurst(targetNode.x, targetNode.y, "#ffe08a", 20);

    if (state.litSeams.size === TARGET_SEAMS.length) {
      state.mode = "won";
      for (const n of NODE_DEFINITIONS) {
        spawnBurst(n.x, n.y, "#ffd37a", 16);
      }
      setStatus("Cavern Sigil Awakened! Press R or click Restart to play again.");
      return;
    }

    if (state.movesLeft <= 0) {
      triggerLose("Cavern glow energy depleted before completing all seams.");
      return;
    }

    // Check dead-end state (no unlit etched seams left from current node)
    const remainingFromHere = getRemainingSeamsFrom(state.activeNodeId);
    if (remainingFromHere.length === 0) {
      triggerLose(
        "Dead end reached! Hint: start at SW Base or SE Base to trace all 8 seams."
      );
      return;
    }

    setStatus(
      `Seam lit (${state.litSeams.size}/${TARGET_SEAMS.length}). Continue from ${targetNode.label}.`
    );
  }

  function triggerLose(reason) {
    state.mode = "lost";
    state.loseReason = reason;
    setStatus(`${reason} Press R or Restart to try again.`);
  }

  // Coordinate conversion for responsive canvas scaling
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
      // Allow clicking overlay restart button region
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
        setStatus("Move the luminous wisp onto an amber node before pressing Space.", true);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keysPressed.delete(e.key.toLowerCase());
  });

  restartBtn.addEventListener("click", resetGame);

  // Update Simulation
  function update(dt) {
    state.time += dt;

    if (state.flashTimer > 0) {
      state.flashTimer = Math.max(0, state.flashTimer - dt);
    }
    if (state.wisp.hitFlash > 0) {
      state.wisp.hitFlash = Math.max(0, state.wisp.hitFlash - dt);
    }

    // Update ambient cavern motes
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

    // Update burst particles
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

    // Keyboard wisp movement with wall & obstacle sprite collision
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

        // Clamp within cavern walls
        const margin = state.wisp.radius + 14;
        state.wisp.x = Math.max(margin, Math.min(WIDTH - margin, nextX));
        state.wisp.y = Math.max(HUD_HEIGHT + margin, Math.min(HEIGHT - margin, nextY));

        // Circle-circle collision pushback against obsidian outcrops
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

  // Render Glowing Fossilized Amber Cavern
  function drawBackground() {
    const bgGrad = ctx.createRadialGradient(
      WIDTH * 0.5,
      HEIGHT * 0.52,
      40,
      WIDTH * 0.5,
      HEIGHT * 0.5,
      WIDTH * 0.68
    );
    bgGrad.addColorStop(0, "#331b0b");
    bgGrad.addColorStop(0.55, "#1b0e06");
    bgGrad.addColorStop(1, "#090503");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle cavern rock silhouettes along ceiling and floor
    ctx.fillStyle = "#120904";
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    const topPeaks = [0, 95, 195, 310, 440, 560, 685, 810, 960];
    const topHeights = [40, 22, 46, 18, 34, 24, 44, 20, 38];
    for (let i = 0; i < topPeaks.length; i++) {
      ctx.lineTo(topPeaks[i], HUD_HEIGHT + topHeights[i]);
    }
    ctx.lineTo(WIDTH, HUD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Glowing resin veins etched into cavern stone
    ctx.save();
    const pulse = 0.25 + 0.12 * Math.sin(state.time * 2.1);
    ctx.strokeStyle = `rgba(255, 166, 54, ${pulse})`;
    ctx.lineWidth = 2;
    const veins = [
      [[30, 140], [120, 210], [210, 235]],
      [[930, 145], [840, 215], [755, 240]],
      [[60, 540], [180, 480], [270, 470]],
      [[900, 545], [785, 485], [690, 470]],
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

    // Glowing fossilized amber crystal clusters
    for (const c of AMBER_CLUSTERS) {
      drawAmberCrystalCluster(c.x, c.y, c.scale, c.tilt, c.hasFossil);
    }

    // Floating amber dust motes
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

    // Warm ambient glow
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
    glow.addColorStop(0, "rgba(255, 168, 48, 0.36)");
    glow.addColorStop(1, "rgba(255, 140, 20, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();

    // Crystal shards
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

    // Prehistoric fern inclusion trapped inside main amber crystal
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

  function drawObstacles() {
    for (const obs of OBSTACLES) {
      ctx.save();
      ctx.translate(obs.x, obs.y);

      // Jagged dark obsidian rock polygon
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

      ctx.strokeStyle = "rgba(255, 130, 65, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawTargetSeamsAndLitLinks() {
    // Etched unlit guide seams
    for (const [u, v] of TARGET_SEAMS) {
      const a = NODE_DEFINITIONS[u];
      const b = NODE_DEFINITIONS[v];
      const key = edgeKey(u, v);
      const isLit = state.litSeams.has(key);

      if (!isLit) {
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = "rgba(255, 190, 92, 0.34)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      } else {
        // Illuminated glowing amber beam
        ctx.save();
        ctx.shadowColor = "#ff9d1c";
        ctx.shadowBlur = 18;
        ctx.strokeStyle = "#ffae38";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#fff1ba";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Active drag / keyboard preview beam from active node
    if (state.mode === "playing" && state.activeNodeId !== null) {
      const from = NODE_DEFINITIONS[state.activeNodeId];
      const targetPos = state.isDragging ? state.pointer : state.wisp;
      const hit = segmentHitsObstacle(from.x, from.y, targetPos.x, targetPos.y);

      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = hit ? "rgba(255, 92, 64, 0.85)" : "rgba(255, 224, 130, 0.72)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(targetPos.x, targetPos.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawNodes() {
    const wispNearId = findNodeAt(state.wisp.x, state.wisp.y, 34);

    for (const node of NODE_DEFINITIONS) {
      const isActive = state.activeNodeId === node.id;
      const isHovered = state.hoveredNodeId === node.id || wispNearId === node.id;
      const remaining = getRemainingSeamsFrom(node.id).length;
      const allDoneHere = remaining === 0;
      const pulse = 1 + 0.08 * Math.sin(state.time * 3.5 + node.id);

      ctx.save();
      ctx.translate(node.x, node.y);

      // Outer amber halo
      const haloR = (isActive ? 36 : isHovered ? 32 : 26) * pulse;
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, haloR);
      halo.addColorStop(
        0,
        isActive
          ? "rgba(255, 225, 130, 0.75)"
          : allDoneHere
          ? "rgba(255, 175, 64, 0.55)"
          : "rgba(255, 150, 35, 0.4)"
      );
      halo.addColorStop(1, "rgba(255, 140, 20, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Hexagonal amber gem node
      const r = isActive ? 19 : 16;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const gemGrad = ctx.createLinearGradient(-r, -r, r, r);
      if (isActive) {
        gemGrad.addColorStop(0, "#fff4c2");
        gemGrad.addColorStop(1, "#ff9e1b");
      } else if (allDoneHere) {
        gemGrad.addColorStop(0, "#ffe082");
        gemGrad.addColorStop(1, "#e67e00");
      } else {
        gemGrad.addColorStop(0, "#ffc266");
        gemGrad.addColorStop(1, "#9c4808");
      }
      ctx.fillStyle = gemGrad;
      ctx.fill();

      ctx.strokeStyle = isActive || isHovered ? "#fff8dc" : "#ffca7a";
      ctx.lineWidth = isActive ? 2.6 : 1.6;
      ctx.stroke();

      // Label below node
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(248, 232, 205, 0.85)";
      ctx.fillText(node.label, 0, 34);

      ctx.restore();
    }
  }

  function drawWisp() {
    const w = state.wisp;
    ctx.save();
    ctx.translate(w.x, w.y);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
    glow.addColorStop(0, w.hitFlash > 0 ? "rgba(255, 110, 75, 0.9)" : "rgba(255, 240, 175, 0.9)");
    glow.addColorStop(1, "rgba(255, 160, 40, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = w.hitFlash > 0 ? "#ff6847" : "#fff5cc";
    ctx.strokeStyle = "#ff9d1c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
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

  function drawHUD() {
    ctx.save();
    ctx.fillStyle = "rgba(12, 7, 4, 0.88)";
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
    ctx.fillText(`SEAMS LIT: ${state.litSeams.size} / ${TARGET_SEAMS.length}`, 24, 28);

    // Progress bar
    const barW = 190;
    const barH = 8;
    const progress = state.litSeams.size / TARGET_SEAMS.length;
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(24, 38, barW, barH);
    ctx.fillStyle = "#ffaa33";
    ctx.fillRect(24, 38, barW * progress, barH);

    // Center: Cavern objective title
    ctx.textAlign = "center";
    ctx.font = "600 15px Segoe UI, sans-serif";
    ctx.fillStyle = "#f8ebd7";
    ctx.fillText("Glowing Fossilized Amber Cavern", WIDTH / 2, 27);
    ctx.font = "400 12px Segoe UI, sans-serif";
    ctx.fillStyle = "#c9965b";
    ctx.fillText("Link all 8 seams in one continuous flow", WIDTH / 2, 47);

    // Right: Glow energy remaining
    ctx.textAlign = "right";
    ctx.font = "700 15px Segoe UI, sans-serif";
    ctx.fillStyle = state.movesLeft <= 2 ? "#ff7954" : "#ffd37a";
    ctx.fillText(`GLOW ENERGY: ${state.movesLeft} / ${state.maxMoves}`, WIDTH - 24, 37);

    // Transient flash warning banner
    if (state.flashTimer > 0 && state.mode === "playing") {
      ctx.textAlign = "center";
      ctx.font = "600 13px Segoe UI, sans-serif";
      ctx.fillStyle = "rgba(255, 130, 82, 0.95)";
      ctx.fillText(state.flashMessage, WIDTH / 2, HUD_HEIGHT + 24);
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
      state.mode === "won" ? "Cavern Sigil Awakened!" : "Cavern Glow Faded",
      WIDTH / 2,
      cy + 56
    );

    ctx.font = "400 14px Segoe UI, sans-serif";
    ctx.fillStyle = "#f2dfc3";
    const sub =
      state.mode === "won"
        ? `Completed all ${TARGET_SEAMS.length} seams with ${state.movesLeft} energy left.`
        : state.loseReason;
    ctx.fillText(sub, WIDTH / 2, cy + 96);

    // Restart button on canvas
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
    drawObstacles();
    drawTargetSeamsAndLitLinks();
    drawNodes();
    drawWisp();
    drawParticles();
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
