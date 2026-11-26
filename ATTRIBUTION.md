# Attribution and licensing

## Summary

| Item | License | Origin |
| --- | --- | --- |
| JavaScript source (`src/`, `tools/`, `tests/`, examples) | MIT | Written for this project |
| Reaction clips (`animations/*.json`) | MIT | Hand-authored in `src/library.js`, baked by `tools/build-assets.mjs` |
| SVG posters (`assets/svg/*.svg`) | MIT | Generated from the clips |
| Sprite atlases (`assets/spritesheets/*.png`, `*.json`) | MIT | Generated from the clips |
| Vendored engine (`vendor/stickfigure-engine.mjs`) | MIT | Built from [StickFigure-Animation-Engine](../StickFigure-Animation-Engine) `dist/` |
| Third-party code, fonts, textures, motion capture | — | **None included** |
| Runtime dependencies | — | **None** |

The integration scheme is the standard Verlet method with position-based distance constraints, implemented from the
published technique rather than copied from any library. All tuning values, reaction clips and balance heuristics were
authored for this repository.

## How the animations were produced

1. Clips are declared in `src/library.js` with `definePhysicsClip({ id, name, action, keys, … })`.
2. Keyframes use the shared `k(time, rotations, root, ease)` helper on top of the rig's rest pose.
3. The same manifest/bake pipeline as the other repositories writes clip JSON, SVG, PNG atlases and manifest entries.

Ragdoll motion itself is **not** baked: `Ragdoll.toPose()` reconstructs a pose from simulated particles every frame, so the
simulation stays interactive. The clips cover scripted reactions (knockback, falls, getups); the ragdoll covers unscripted
motion.

Regenerate the clips with `npm run build`; refresh the engine with `npm run sync-vendor`.

## Attribution requirements

- Keep the MIT notice (`LICENSE`) with any substantial copy of code or assets.
- A credit such as “StickFigure Physics (MIT)” is appreciated but not required.
- Your own tuning, clips and simulation changes are yours to license as you wish.

## Reporting a problem

If something here is misattributed, open an issue with the file path and the original source. Genuine licensing conflicts
will be removed rather than argued about.
