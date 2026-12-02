# Amber Caverns — 2D Puzzle Game

A single-screen 2D HTML5 Canvas & JavaScript puzzle game set inside glowing fossilized amber caverns.

## Phases Implemented
- **Phase 1**: Glowing fossilized amber cavern scene with crystal clusters, fern inclusions, drifting motes, and obsidian outcrops.
- **Phase 2**: Full single-screen puzzle layout displaying bobbins, tensioned thread, interlocking coupled gears, and the target seam pattern.
- **Phase 3**: Winding thread around radial bobbin pegs (drag & circular sweep or click/`Space`) with accumulating peg coils and `Z` unwind.
- **Phase 4**: Per-spool limited thread reserves that drain in real time as you wind.
- **Phase 5**: Clear mouse and keyboard controls (`WASD`/Arrows, `Tab`, `1`–`5`, `Space`, `Z`, `R`, `H`) with contextual on-screen hints and a **How to Play** guide.
- **Phase 6**: **Level 1 Calm Tutorial** featuring **one central amber-resin bobbin and two pegs** (`Left Peg` ↔ `Central Bobbin` ↔ `Right Peg`) with step-by-step guided hints and smooth progression into **Level 2**.

## Levels
1. **Level 1 — Calm Tutorial**: 1 central bobbin + 2 flanking pegs, 2 calm seams, no obsidian hazards, generous spool thread, and step-by-step tutorial prompts.
2. **Level 2 — Coupled Caverns**: 5-bobbin, 8-seam Eulerian puzzle with obsidian outcrops, interlocking coupled gears, and tight per-spool thread reserves.

## Controls
- **Mouse**: Click a peg/bobbin to anchor; click or drag & circle around the next bobbin's pegs to wind the seam.
- **Keyboard**: Move the luminous wisp with `WASD` or `Arrow` keys (`Tab` jumps to the next valid target; `1`–`5` snaps to a node), press `Space` / `Enter` to anchor or wind.
- **Unwind**: Press `Z` or `Backspace` to unwind the last seam and refund thread.
- **Switch Level**: Click **Switch to Level 1/2** or advance directly after completing Level 1.
- **How to Play**: Press `H` or click **How to Play (H)**.
- **Restart**: Press `R` or click **Restart (R)**.

## Running Locally
Open `index.html` directly in a browser, or serve the folder with any static HTTP server:

```bash
python -m http.server 8080
```
