# Donkey Kong HD (1981 Arcade Edition)

A faithful, high-definition HTML5 Canvas & Web Audio recreation of the original 1981 *Donkey Kong* arcade game, built with zero external runtime dependencies and hosted via GitHub Pages.

**Play Live:** https://markjack26.github.io/DK/

## Features

- **All 4 Classic Arcade Stages**:
  - **25m — Girders**: Sloped steel girders, broken & full ladders, brown & blue barrels, oil drum ignition, fireballs, and hammers.
  - **50m — Pie Factory**: Reversing conveyor belts, cement pies, central blazing oil drum, retracting/sliding ladders, and Pauline's bonus items.
  - **75m — Elevators**: Upward and downward hydraulic elevator shafts, bouncing springs, and multi-tier jumps.
  - **100m — Rivets**: Pop all 8 golden rivets while evading fireballs to collapse the girders and topple Donkey Kong.
- **HD Procedural Rendering**: 4x internal arcade resolution (`896 × 1024`) with metallic I-beam girders, shaded characters, particle sparks, floating score popups, cutscenes (`HOW HIGH CAN YOU GET?`, intro climb, 100m finale), and toggleable CRT scanlines.
- **Web Audio 1981 Arcade Synthesizer**: Procedural footsteps, springy jump, barrel throw, hammer theme & smashes, rivet pops, and stage fanfares.
- **Arcade Modes**: Play **All 4 Stages (25m–100m)** every level or toggle **1981 US Arcade Order**.

## Controls

- **Move / Run**: `←` `→` or `A` `D`
- **Climb Ladders**: `↑` `↓` or `W` `S`
- **Jump / Start**: `Space` or `Z` or `K` (plus `Enter` on Title / Game Over)
- **Pause**: `P`
- **Mute Audio**: `M`
- Touch / pointer D-pad + Jump button on mobile/narrow viewports.

## Local Development & Tests

```bash
npm test    # Run deterministic engine & level tests
npm run serve   # Serve locally at http://localhost:4173
```
