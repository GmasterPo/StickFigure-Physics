# Integration guide

## 1. Simulation loop

```js
const world = new VerletWorld({ gravity: 2200, groundY: floor, bounds: { minX: 0, maxX: width } });
const ragdoll = new Ragdoll({ world, x: 480, y: floor - 44 * 1.6, scale: 1.6 });
const renderer = new CanvasRenderer(canvas);

let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;

  ragdoll.step(dt);

  renderer.clear('#080b11');
  renderer.draw(ragdoll.toPose(), { x: ragdoll.origin.x, y: ragdoll.origin.y, scale: ragdoll.scale, facing: 1 });
  requestAnimationFrame(frame);
}
```

Do not step physics with `dt = 0` (paused) unless you skip the call entirely; a zero step leaves constraints unsolved and
velocities stale.

## 2. Fixed timestep, interpolated rendering

Verlet at a fixed step is far more predictable than variable `dt`:

```js
const STEP = 1 / 120;
let acc = 0;

function tick(realDt) {
  acc += Math.min(realDt, 0.1);
  while (acc >= STEP) {
    ragdoll.step(STEP);
    acc -= STEP;
  }
  draw(acc / STEP);   // optional interpolation between particle positions
}
```

At 1/120 s, fast kicks and wall impacts stay stable with 6 constraint iterations. If your game runs at 60 Hz, 1/60 with 8–10
iterations is the equivalent.

## 3. From combat hit to physical reaction

```js
session.on('hit', (event) => {
  const { defender, damage, hitbox } = event;
  const profile = knockbackFromHit({ damage, facing: defender.facing * -1, hitLevel: hitbox.data.hitLevel });

  if (defender.health <= 0) {
    // KO: hand the pose to a ragdoll
    const doll = new Ragdoll({ world, x: defender.x, y: hipY(defender), pose: defender.pose, scale: 1.6 });
    const v = ragdollImpulse(profile, { facing: defender.facing * -1 });
    doll.impulse('hip', v.x, v.y);
    doll.impulse('chest', v.x * 0.6, v.y * 0.6);
    dolls.push(doll);
    return;
  }

  // Otherwise play the authored reaction.
  defender.playReaction?.(profile.clip);
});
```

`profile.hitstun` is the matching stun duration; `profile.airborne` tells you whether the fighter should leave the ground.

## 4. Balancing a standing character

Two approaches, both supported:

- **Pin the hips** (`ragdoll.pinRoot()`) and let the limbs settle — good for hit reactions and balance demos, cheap and stable.
- **Let it fall** and use `BalanceMeter` to decide when to give up. When `result.falling` becomes true, switch to `fall-back`
  or `stumble-step` and unpin.

```js
const meter = new BalanceMeter();
const points = Object.values(ragdoll.points);
const result = meter.update(dt, { com: centerOfMass(points), contacts: points, groundY: floor });

if (result.falling) playClip(balanceClipFor(result.stability) ?? 'fall-back');
```

`balanceCorrection(com, support)` returns a signed force suitable for an active ragdoll controller: apply it to the hip and the
character takes a corrective step.

## 5. Environmental force

```js
const gust = environment('wind');            // { force: { x: 140, y: 0 }, ... }
for (const p of Object.values(doll.points)) {
  p.impulse(gust.force.x, gust.force.y, dt);
}
```

For explosions, `ragdoll.blast({ x, y, radius: 180, force: 1400, upBias: 0.2 })` is usually better than a uniform force: the
falloff makes near limbs fly and far limbs trail.

## 6. Rendering ragdolls with sprites

Baked atlases cannot cover simulated motion. Options:

- Draw ragdolls with the vector renderer (recommended) and use sprites only for scripted clips.
- Bake a fixed set of tumble frames and pick the nearest pose — acceptable for distant NPCs, not for hero characters.
- Rasterise on the fly with `renderPoseToRGBA` into an offscreen canvas — expensive, but keeps one rendering path.

## 7. Settling and cleanup

```js
if (doll.world.isAtRest(0.8)) {
  doll.world.particles; // stop simulating; optionally snap to a getup clip
}
```

Sleeping bodies stop costing constraint iterations. Wake them on a new impulse, and cap the number of active ragdolls
(6–12 is typical) to keep frame time predictable.

## 8. Pitfalls

| Symptom | Cause |
| --- | --- |
| Ragdoll explodes on spawn | Particles built inside a collider, or `dt` far above 1/30 |
| Limbs stretch | Too few iterations, or `stiffness` near 0 |
| Doll jitters on the floor | Restitution too high for the gravity; lower `restitution` or add a rest threshold |
| Doll slides forever | Friction 0 or `drag` 0 on all particles |
| Reset leaves ghost limbs | `ragdoll.build()` was called on an existing world (it adds particles); create a new world instead |
| Pose looks detached when drawn | Drew at `(0, 0)` instead of `ragdoll.origin` with `ragdoll.scale` |
| Balance meter always 1 | Contacts fed as one point, or `groundY` does not match the floor the feet touch |

## 9. Performance

| Particles | Cost per 1/60 step (approx.) |
| --- | --- |
| 11 (one ragdoll) | well under 0.1 ms |
| 50 | ~0.5 ms |
| 200 | ~2 ms |

Constraint iterations scale linearly. If you simulate many dolls, lower `iterations` for distant ones or stop them once
`isAtRest()` is true.

## 10. Combining with the rest of the ecosystem

All four repositories share the rig and clip format, so:

- Combat decides *when* a hit lands and *how hard*; Physics decides *how the body moves* afterwards.
- Movement supplies the locomotion that ends when a knockdown starts.
- The engine renders everything, whether the pose came from a clip, a state machine, a mixer, or `Ragdoll.toPose()`.

A clean pattern is one `pose` variable per character, assigned by whichever system currently owns it, rendered by a single
`CanvasRenderer` call.
