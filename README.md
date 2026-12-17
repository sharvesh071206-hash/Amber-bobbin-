# Amber Caverns — 2D Puzzle Game

A single-screen 2D HTML5 Canvas & JavaScript puzzle game set inside glowing fossilized amber caverns.

## Phases Implemented
- **Phase 1**: Glowing fossilized amber cavern scene with crystal clusters, fern inclusions, drifting motes, and obsidian outcrops.
- **Phase 2**: Full single-screen puzzle layout displaying bobbins, tensioned thread, interlocking coupled gears, and the target seam pattern.
- **Phase 3**: Winding thread around radial bobbin pegs (drag & circular sweep or click/`Space`) with accumulating peg coils and `Z` unwind.
- **Phase 4**: Per-spool limited thread reserves that drain in real time as you wind.
- **Phase 5**: Clear mouse and keyboard controls (`WASD`/Arrows, `Tab`, `1`–`7`, `Space`, `Z`, `R`, `H`) with contextual on-screen hints and a **How to Play** guide.
- **Phase 6**: **Level 1 Calm Tutorial** featuring **one central amber-resin bobbin and two pegs** (`Left Peg` ↔ `Central Bobbin` ↔ `Right Peg`).
- **Phase 7**: **Interactive Spool-Budget Teaching** in Level 1 with live Tutorial Coach lessons and `-20` thread cost previews.
- **Phase 8**: **Expanded Multi-Ring Level 2** featuring **3 puzzle rings** (`West Ring`, `Crown Ring`, `East Ring`) across **7 bobbins** and **10 seams**, linked by a **7-gear interlocking gear train**.
- **Phase 9**: **Gear-to-Ring Motion Transfer** — turning any gear propagates rotational torque and glowing momentum pulses across meshed bridge gears to spin connected puzzle rings.
- **Phase 10**: **Hardening Resin Drips in Level 2** — molten amber drips telegraph with ceiling drops & floor target rings before hardening into temporary resin crusts that block thread paths and drain `10` spool thread on contact, forcing rapid repositioning (none in Level 1).
- **Phase 11**: **Clear Gameplay Feedback** — live thread reserve bars, floating `-20`/`-10`/`+20` deltas, pattern completion percentages and node checkmarks, hazard countdowns/block markers, tone-coded alert pills, and detailed win/loss summary cards with ratings and recovery tips.
- **Phase 12**: **Win Screen, Lose Screen & Instant Restart** — distinct golden **YOU WIN** and crimson **YOU LOSE** modal screens with stats and next-step buttons, plus one-click **Instant Restart (R)** buttons in the bottom bar, on-canvas pill (`↻ Restart (R)`), and end overlays.

## Levels
1. **Level 1 — Calm Tutorial**: 1 central bobbin + 2 flanking pegs (`30` thread per spool), 2 calm seams (`20` thread each), no resin drips, live Tutorial Coach lessons.
2. **Level 2 — Multi-Ring Caverns**: 3 interconnected puzzle rings (`West`, `Crown`, `East`), 7 bobbins, 10 seams, 7 coupled gears rotating the rings, obsidian outcrops, and active hardening resin drips.

## Controls
- **Mouse / Touch**: Click/tap a peg/bobbin to anchor; click or drag & circle around the next bobbin's pegs to wind the seam. Click any gear to spin it and watch motion transfer across connected rings.
- **Keyboard**: Move the luminous wisp with `WASD` or `Arrow` keys (`Tab` jumps to the next valid target; `1`–`7` snaps to a node), press `Space` / `Enter` to anchor or wind.
- **Unwind**: Press `Z` or `Backspace` to unwind the last seam and refund thread.
- **Pause**: Press `P` (or `Esc` while paused) to pause/resume gameplay.
- **Sound**: Press `M` or click **Sound: On/Off (M)** to toggle synthesized Web Audio effects.
- **Switch Level**: Click **Switch to Level 1/2** or advance directly after completing Level 1.
- **How to Play**: Press `H` or click **How to Play (H)**.
- **Instant Restart**: Press `R` (or `Enter`/`Space` on a lose screen), click the on-canvas **↻ Restart (R)** pill, or click **Instant Restart (R)**.

## Testing & Running Locally
Run the automated gameplay smoke test suite:

```bash
npm test
```

Or open `index.html` directly in a browser, or serve the folder with any static HTTP server:

```bash
python -m http.server 8080
```
