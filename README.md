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
  - Running out of thread on the active spool ends the attempt until restarted (`R`) or unwound (`Z`) prior to emptying.

## Controls
- **Mouse**: Click a bobbin peg to anchor; drag around the next bobbin's pegs (or click it) to wind the seam.
- **Keyboard**: Move the luminous wisp with `WASD` or `Arrow` keys and press `Space` / `Enter` to anchor or wind around a bobbin peg.
- **Unwind**: Press `Z` or `Backspace` to unwind the last seam and refund its thread to the spool.
- **Restart**: Press `R` or click **Restart**.

## Running Locally
Open `index.html` directly in a browser, or serve the folder with any static HTTP server:

```bash
python -m http.server 8080
```
