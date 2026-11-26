# API reference

Exports come from `src/index.js`; rendering comes from the vendored engine.

```js
import { VerletWorld, Ragdoll, BalanceMeter, knockbackFromHit, getPhysicsClip } from './src/index.js';
import { CanvasRenderer } from './vendor/stickfigure-engine.mjs';
```

## VerletWorld

```js
new VerletWorld({
  gravity: 2200, iterations: 6, groundY: 0,
  restitution: 0.28, friction: 0.55,
  bounds: { minX: -3000, maxX: 3000 },
});
```

| Member | Notes |
| --- | --- |
| `addParticle(particle)` | Register a particle |
| `addConstraint(constraint)` / `connect(a, b, length, options)` | Distance constraints |
| `addCollider({ x, y, w, h, friction?, restitution? })` | Solid box; pushes particles out along the shallowest axis |
| `addCircle({ x, y, r, friction?, restitution? })` | Circular collider |
| `step(dt, options)` | Integrate, solve constraints, collide, clamp bounds |
| `energy()` | Total kinetic energy — useful to decide when a doll has settled |
| `isAtRest(threshold = 0.6)` | True when every particle is slower than the threshold |
| `particles`, `constraints`, `colliders`, `gravity`, `groundY`, `friction`, `restitution` | Live state |

`step` is stable at 1/60 s; at 1/120 s it is noticeably smoother for fast impacts. Clamp `dt` to 1/30 to avoid explosions.

## Particle

```js
new Particle(x, y, { mass = 1, radius = 4, joint = null, pinned = false, drag = 0 });
```

| Member | Notes |
| --- | --- |
| `x`, `y`, `px`, `py` | Current and previous position (Verlet state) |
| `vx`, `vy` | Read-only velocity in px/s, derived from `(x - px) / dt` |
| `mass`, `invMass`, `radius`, `joint`, `pinned`, `drag`, `ax`, `ay` | Simulation parameters |
| `integrate(dt)` | Apply gravity, drag and Verlet integration |
| `impulse(ix, iy, dt = 1/60)` | Add a velocity impulse in px/s |
| `setVelocity(vx, vy)` | Overwrite velocity |
| `pin()` / `unpin()` | Freeze or release the particle |

## DistanceConstraint

```js
new DistanceConstraint(a, b, length = null, { stiffness = 1 } = {});
constraint.solve();
```

Length defaults to the current distance, so `world.connect(a, b)` keeps the rest shape. Low stiffness values act as soft
joints; the ragdoll uses a mix for limbs and torso.

## Ragdoll

```js
new Ragdoll({ pose, x, y, scale = 1, world, stiffness = 1, skeleton, worldOptions });
```

Builds 11 particles (`hip`, `chest`, `head`, both elbows/hands, knees/feet) and 17 distance constraints from the same
18-bone rig used everywhere else.

| Member | Notes |
| --- | --- |
| `points` | `{ hip, chest, head, 'elbow.L', … }` → `Particle` |
| `constraints` | The joint constraints |
| `joints` | Names of every particle |
| `origin` | Hip position at build time, used as the draw origin |
| `scale` | Simulation scale; `toPose()` divides it back out |
| `worldPoint(name)` | Particle position in world pixels |
| `rigPoint(name)` | Position in rig units (what `toPose` uses) |
| `toPose()` | Pose object reconstructed from the particles, including torso rotation |
| `impulse(joint, ix, iy, dt = 1/60)` | Velocity impulse on one joint |
| `blast({ x, y, radius = 90, force = 500, upBias = 0.35, dt })` | Radial impulse with quadratic falloff, biased upward |
| `pinRoot()` / `unpinRoot()` | Fix or free the hips |
| `build(pose, x, y)` | Rebuild particles from a pose **into the same world** (adds particles) |
| `step(dt)` | `world.step(dt)` |

`createRagdoll(options)` is a shorthand constructor.

```js
const ragdoll = new Ragdoll({ world, x: 480, y: 300, scale: 1.6 });
ragdoll.blast({ x: 400, y: 240, radius: 140, force: 1200, upBias: 0.2 });
ragdoll.pinRoot();
renderer.draw(ragdoll.toPose(), { x: ragdoll.origin.x, y: ragdoll.origin.y, scale: ragdoll.scale });
```

## Balance

```js
centerOfMass(points)                         // { x, y, mass }
supportPolygon(contacts, groundY = 0, tolerance = 8) // { minX, maxX, center, width, contacts }
stability(com, support, margin = 14)         // 0..1
lean(com, support)                           // signed px offset from support centre
balanceCorrection(com, support, { strength = 12, maxForce = 420 }) // signed force
balanceClipFor(stability)                    // null | 'balance-wobble' | 'stumble-step' | 'fall-back'
```

### `new BalanceMeter({ margin = 14, smoothing = 12 })`

| Member | Notes |
| --- | --- |
| `update(dt, { com, contacts, groundY })` | Returns `{ stability, lean, falling, support }` |
| `value`, `lean`, `falling` | Smoothed state |
| `reset()` | Restore full stability |

`contacts` is any array of particles with `x`/`y`; only those within `tolerance` of `groundY` count. Feed every joint, not
just the feet, or a hand touching the floor will not widen the support polygon.

## Knockback and reactions

```js
KNOCKBACK_PROFILES   // light, medium, heavy, launch, blast
profileForDamage(damage)   // → profile name
knockbackFromHit({ damage, weight, facing, hitLevel, profile, launch })
ragdollImpulse(profile, { facing, weight, scale })  // → { x, y, spin }
fallDirection(hitAngle)    // 'back' | 'forward'
fallClipFor({ direction, speed, spin })  // → clip id
classifyImpact(speed)      // → { kind, shake, clip, damage }
bounceResponse({ speed, restitution, friction })  // → { vy, vxScale, settles }
recoveryPlan({ prone, heavy })  // → { steps, invulnerableUntil, totalDuration }
environment(kind)          // → profile with kind
applySurface(world, kind)  // mutates and returns { world, profile }
```

`knockbackFromHit` returns:

```js
{ profile: 'heavy', vx: 420, vy: -160, hitstun: 0.5, spin: 2, clip: 'knockback-air', airborne: true }
```

Mass and damage scale the result, and a low hit reduces the vertical component (`lowFactor`). Feed `clip` to an animation
state machine when the character stays scripted, or feed `ragdollImpulse` into a ragdoll when it does not.

## Library

```js
PHYSICS_CLIPS      // [{ id, name, action, complexity, tags, clip, … }]
CLIPS              // Map<id, AnimationClip>
CLIP_IDS           // string[]
ENTRIES            // manifest rows
GROUPS             // category → ids
getPhysicsClip(id) // → AnimationClip | undefined
getPhysicsEntry(id)// → definition | undefined
searchPhysicsClips({ text, action, tag, maxComplexity })
```

## Events and lifecycle

The physics layer has no event emitter; it is a simulation. Read state directly:

- `world.isAtRest()` / `world.energy()` to decide when to stop simulating and switch to a getup clip.
- `ragdoll.points.hip.y` against `world.groundY` for "is down".
- `classifyImpact(fallSpeed)` on touchdown for sound, dust and camera shake.
