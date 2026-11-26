# StickFigure-Physics

Verlet ragdolls, joint physics, collision response, knockback, momentum, gravity, balance analysis, fall reactions, recovery
and environmental interactions for stick-figure HTML5 games.

14 hand-authored reaction clips plus the simulation code that decides which one to play — built on the same 18-bone rig as the
rest of the ecosystem.

- **14 clips, 9.35 seconds** across impacts, falls, recovery and balance.
- **Ragdolls from the same rig**: 11 particles, 17 distance constraints, ground/wall/box collision and pose reconstruction.
- **Frame-data aware knockback**: map a hit's damage and angle to an impulse profile and a reaction clip.
- **Balance analysis**: centre of mass, support polygon, lean, stability meter and a suggested reaction.
- **Zero dependencies.** The engine is vendored at `vendor/stickfigure-engine.mjs`.

## Quick start

```bash
cd StickFigure-Physics
npm test          # 8 checks: verlet, ragdoll, balance, knockback mapping
npm start         # http://localhost:5173/examples/ragdoll-playground.html
```

Click the canvas to blast the ragdoll; `Punch`, `Launch` and `Sweep legs` apply directed impulses. The balance lab shows
centre of mass, support polygon and stability for a standing body.

## Use it in your game

```js
import { CanvasRenderer } from './vendor/stickfigure-engine.mjs';
import { VerletWorld, Ragdoll, knockbackFromHit, ragdollImpulse } from './src/index.js';

const world = new VerletWorld({ gravity: 2200, groundY: 380, bounds: { minX: 0, maxX: 900 } });
const ragdoll = new Ragdoll({ world, x: 450, y: 380 - 44 * 1.6, scale: 1.6 });

// a hit from the combat layer
if (hit) {
  const profile = knockbackFromHit({ damage: hit.damage, facing: attacker.facing });
  const v = ragdollImpulse(profile, { facing: attacker.facing });
  ragdoll.impulse('hip', v.x, v.y);
  ragdoll.impulse('chest', v.x * 0.6, v.y * 0.6);
}

const renderer = new CanvasRenderer(canvas);

function frame(dt) {
  ragdoll.step(dt);
  renderer.clear('#080b11');
  renderer.draw(ragdoll.toPose(), { x: ragdoll.origin.x, y: ragdoll.origin.y, scale: ragdoll.scale, facing: 1 });
}
```

`ragdoll.toPose()` returns a normal pose object, so the same `CanvasRenderer`, SVG renderer or sprite baker can draw it.

## What's inside

| Group | Clips | Moves |
| --- | --- | --- |
| Impacts | 5 | knockback-slide, knockback-air, wall-impact, environmental-push, ground-bounce |
| Falls | 4 | fall-back, fall-forward, tumble-fall, drop-land |
| Recovery | 3 | getup-prone, getup-kneel, recovery-roll |
| Balance | 2 | balance-wobble, stumble-step |

Exact durations and tags: [documentation/catalog.md](documentation/catalog.md).

## Systems

| System | Exports | Purpose |
| --- | --- | --- |
| Verlet | `VerletWorld`, `Particle`, `DistanceConstraint` | Integration, constraints, ground/box/circle collision, friction, restitution |
| Ragdoll | `Ragdoll`, `createRagdoll` | Particle rig, joint limits, pinning, impulses, radial blasts, pose reconstruction |
| Balance | `centerOfMass`, `supportPolygon`, `stability`, `lean`, `balanceCorrection`, `BalanceMeter`, `balanceClipFor` | Standing stability and wobble |
| Reactions | `knockbackFromHit`, `ragdollImpulse`, `fallDirection`, `fallClipFor`, `classifyImpact`, `bounceResponse`, `recoveryPlan`, `environment`, `applySurface` | Hit → motion mapping |
| Library | `PHYSICS_CLIPS`, `CLIPS`, `getPhysicsClip`, `searchPhysicsClips`, `GROUPS` | The 14 clips |

## Balance lab

```js
const meter = new BalanceMeter({ margin: 16, smoothing: 8 });
const result = meter.update(dt, { com: centerOfMass(points), contacts: points, groundY: 380 });
// result: { stability, lean, falling, support }

const reaction = balanceClipFor(result.stability); // null | 'balance-wobble' | 'stumble-step' | 'fall-back'
```

`stability` is 1 when the centre of mass sits over the support polygon and falls off outside it. `lean` is the horizontal
offset in pixels, which is exactly what you want to drive a procedural counter-lean.

## Environmental profiles

```js
environment('ice')        // { friction, restitution, drag, … }
applySurface(world, 'ice');
```

Profiles for ice, mud, metal, trampoline, wind, explosion and water change friction, restitution and suggested reaction clips.

## Examples

- [`examples/ragdoll-playground.html`](examples/ragdoll-playground.html) — click-to-blast ragdoll with joints, COM and gravity controls.
- [`examples/balance-lab.html`](examples/balance-lab.html) — wind pushes a standing body; watch stability, support and the suggested reaction.

## Documentation

- [Getting started](documentation/getting-started.md)
- [API reference](documentation/api.md)
- [Reaction clips and mapping](documentation/animations.md)
- [Integration guide](documentation/integration.md)
- [Catalog](documentation/catalog.md)
- [Attribution](ATTRIBUTION.md)

## Ecosystem

| Repository | Role |
| --- | --- |
| [StickFigure-Animation-Engine](https://github.com/GmasterPo/StickFigure-Animation-Engine) | Rig, clips, state machines, renderers (vendored here) |
| [StickFigure-Combat](https://github.com/GmasterPo/StickFigure-Combat) | Combat clips + fighting runtime |
| [StickFigure-Movement](https://github.com/GmasterPo/StickFigure-Movement) | Movement clips + platformer controller |
| **StickFigure-Physics** | Ragdolls, knockback, balance, fall recovery |

Combined with Combat, a KO can hand the loser's pose straight to a ragdoll with no visual jump — same rig, same coordinates.
Repository URLs assume the `stickfigure` GitHub organisation; update them if you publish elsewhere.

## License

MIT — see [LICENSE](LICENSE). All animation data is original work under the same license; see [ATTRIBUTION.md](ATTRIBUTION.md).
