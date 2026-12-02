# Amber Caverns — 2D Puzzle Game

A single-screen 2D HTML5 Canvas & JavaScript puzzle game set inside glowing fossilized amber caverns.

## Phase 1
- Glowing fossilized amber cavern scene with translucent amber clusters, prehistoric fern inclusions, drifting light motes, and obsidian outcrops.
- Continuous single-flow seam puzzle: connect all 8 etched amber seams in one continuous chain before glow energy runs out.

## Phase 2
- Full single-screen puzzle layout displaying all core mechanisms together:
  - **Amber-Resin Bobbins**: Flanged spools with wound thread coils and geared collars that spin when linked.
  - **Tensioned Thread & Spool Gauge**: Taut golden-amber thread stretched between bobbins with live spool thread tracking.
  - **Coupled Gears**: Interlocking bronze/amber cogwheels with synchronized gear-ratio rotation and momentum feedback.
  - **Target Seam Pattern**: Live on-screen blueprint panel alongside the cavern's etched seam guides.

## Phase 3
- **Bobbin Pegs & Thread Winding**:
  - Each bobbin features 4 radial amber-brass **bobbin pegs** around its spool collar.
  - Drag the thread to a neighboring bobbin's peg ring and sweep around its pegs to wind and lock the seam—or click/press `Space` on a target bobbin peg to trigger an animated peg wrap.
  - Live curved peg-wrap coils accumulate around each visited bobbin, with an **Unwind (`Z` / `Backspace`)** action to undo the last seam.

## Phase 4
- **Per-Spool Limited Thread**:
  - Every bobbin spool carries a finite thread reserve (`Apex: 30`, `West/East/SW/SE: 50`) shown both by its thinning golden coil and per-bobbin meter bar on the board and in the **SPOOL RESERVES** panel.
  - Winding a seam drains thread in real time as you sweep around target pegs (`20` units per completed seam, `10` units lost on invalid links).

## Phase 5
- **Clear Mouse & Keyboard Controls + On-Screen Hints**:
  - **Contextual Board Hints**: `START HERE` badges on optimal starting spools (`SW Base` / `SE Base`), glowing `NEXT` rings and directional seam arrows for valid next targets, and an inline `[Space] Wind` prompt when the wisp hovers over a bobbin.
  - **On-Screen Controls Strip**: Persistent keycap & mouse legend along the bottom of the canvas (`Click/Drag`, `WASD/Arrows`, `Space`, `Tab`, `Z`, `R`, `H`).
  - **How to Play Modal (`H` / Button)**: Toggleable on-screen guide covering controls, spool thread rules, and puzzle tips, plus `Tab` keyboard target-cycling and `1`–`5` quick-focus shortcuts.

## Controls
- **Mouse**: Click a bobbin peg to anchor; click or drag & circle around the next bobbin's pegs to wind the seam.
- **Keyboard**: Move the luminous wisp with `WASD` or `Arrow` keys (or press `Tab` to jump to the next valid bobbin, or `1`–`5` to jump to a bobbin), then press `Space` / `Enter` to anchor or wind.
- **Unwind**: Press `Z` or `Backspace` to unwind the last seam and refund its thread.
- **How to Play**: Press `H` or click **How to Play (H)**.
- **Restart**: Press `R` or click **Restart (R)**.

## Running Locally
Open `index.html` directly in a browser, or serve the folder with any static HTTP server:

```bash
python -m http.server 8080
```
