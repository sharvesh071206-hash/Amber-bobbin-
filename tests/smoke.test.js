const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const code = fs.readFileSync(path.join(__dirname, "..", "game.js"), "utf8");

const listeners = { window: {}, canvas: {}, levelBtn: {}, helpBtn: {}, restartBtn: {}, muteBtn: {} };
let rafCallback = null;
const store = new Map();

const noop = () => {};
const gradMock = { addColorStop: noop };
const ctxMock = new Proxy(
  {
    measureText: (t) => ({ width: String(t || "").length * 7 }),
    createRadialGradient: () => gradMock,
    createLinearGradient: () => gradMock,
  },
  {
    get(target, prop) {
      if (prop in target) return target[prop];
      return noop;
    },
    set(target, prop, val) {
      target[prop] = val;
      return true;
    },
  }
);

const canvasEl = {
  width: 960,
  height: 600,
  getContext: () => ctxMock,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
  addEventListener: (ev, fn) => {
    listeners.canvas[ev] = listeners.canvas[ev] || [];
    listeners.canvas[ev].push(fn);
  },
};

const makeBtn = (bucket) => ({
  textContent: "",
  addEventListener: (ev, fn) => {
    listeners[bucket][ev] = listeners[bucket][ev] || [];
    listeners[bucket][ev].push(fn);
  },
});

const statusEl = { textContent: "", dataset: {} };
const levelBadge = { textContent: "" };
const levelBtn = makeBtn("levelBtn");
const helpBtn = makeBtn("helpBtn");
const restartBtn = makeBtn("restartBtn");
const muteBtn = makeBtn("muteBtn");

const sandbox = {
  Math,
  Number,
  String,
  Array,
  Object,
  Set,
  Map,
  JSON,
  console,
  setTimeout,
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  },
  document: {
    getElementById(id) {
      if (id === "gameCanvas") return canvasEl;
      if (id === "statusMessage") return statusEl;
      if (id === "restartBtn") return restartBtn;
      if (id === "helpBtn") return helpBtn;
      if (id === "levelBtn") return levelBtn;
      if (id === "muteBtn") return muteBtn;
      if (id === "levelBadge") return levelBadge;
      return null;
    },
  },
  window: {
    addEventListener: (ev, fn) => {
      listeners.window[ev] = listeners.window[ev] || [];
      listeners.window[ev].push(fn);
    },
  },
  requestAnimationFrame: (cb) => {
    rafCallback = cb;
  },
};

vm.runInNewContext(code, sandbox);

const tick = (ms) => rafCallback(ms);
const clickCanvas = (x, y) => {
  for (const fn of listeners.canvas.mousedown || []) fn({ clientX: x, clientY: y });
  for (const fn of listeners.window.mouseup || []) fn({});
};
const tapCanvas = (x, y) => {
  for (const fn of listeners.canvas.touchstart || []) {
    fn({ touches: [{ clientX: x, clientY: y }], preventDefault: noop });
  }
  for (const fn of listeners.window.touchend || []) fn({});
};
const pressKey = (key) => {
  for (const fn of listeners.window.keydown || []) fn({ key, preventDefault: noop });
  for (const fn of listeners.window.keyup || []) fn({ key });
};

// 1. Mute toggle (M key & button)
pressKey("m");
assert.strictEqual(muteBtn.textContent, "Sound: Off (M)");
listeners.muteBtn.click[0]();
assert.strictEqual(muteBtn.textContent, "Sound: On (M)");

// 2. Pause toggle (P key) & resume (Esc)
tick(16);
pressKey("p");
assert.match(statusEl.textContent, /paused/i);
tick(50);
pressKey("Escape");
assert.match(statusEl.textContent, /resumed/i);

// 3. On-canvas Restart pill & touch input win on Level 1
tapCanvas(215, 318);
clickCanvas(658, 121);
tick(80);
assert.match(statusEl.textContent, /restarted/i);

tapCanvas(215, 318);
tapCanvas(380, 318);
tapCanvas(545, 318);
tick(120);
assert.strictEqual(statusEl.dataset.tone, "success");
assert.ok(store.has("amberCavernsBestV1"));

// 4. Dead-end loss & Enter instant restart
clickCanvas(577, 400); // Instant Restart on L1 win
clickCanvas(380, 318);
clickCanvas(215, 318);
tick(160);
assert.strictEqual(statusEl.dataset.tone, "danger");
pressKey("Enter");
tick(200);
assert.match(statusEl.textContent, /restarted/i);

// 5. Level 2 full 10-seam solve & resin drip simulation
listeners.levelBtn.click[0]();
assert.strictEqual(levelBadge.textContent, "LEVEL 2 · 3 PUZZLE RINGS");
for (let t = 220; t <= 1800; t += 45) {
  tick(t);
}
const l2Coords = [
  [190, 240],
  [88, 398],
  [286, 424],
  [375, 118],
  [560, 240],
  [464, 424],
  [662, 398],
];
for (const idx of [2, 0, 1, 2, 5, 6, 4, 3, 0, 4, 5]) {
  clickCanvas(l2Coords[idx][0], l2Coords[idx][1]);
}
tick(1860);
assert.strictEqual(statusEl.dataset.tone, "success");
assert.match(statusEl.textContent, /Complete/i);

console.log("ALL 5 TEST SUITES PASSED");
