# Getting started

## Requirements

- Node 18+ for tests and asset baking. The runtime is plain ESM with no dependencies; the engine is vendored at
  `vendor/stickfigure-engine.mjs`.

## Run it

```bash
cd StickFigure-Physics
npm test          # 8 checks over verlet, ragdoll, balance and knockback mapping
npm start         # http://localhost:5173
```

Open:

- http://localhost:5173/examples/ragdoll-playground.html
- http://localhost:5173/examples/balance-lab.html

## A ragdoll in 30 lines

```html
<canvas id="stage" width="940" height="470"></canvas>
<script type="module">
  import { CanvasRenderer } from '../vendor/stickfigure-engine.mjs';
  import { VerletWorld, Ragdoll } from '../src/index.js';

  const W = 940, H = 470, FLOOR = 380, SCALE = 1.7;
  const renderer = new CanvasRenderer(document.getElementById('stage'));
  renderer.resize(W, H);

  const world = new VerletWorld({ gravity: 2200, groundY: FLOOR, bounds: { minX: 40, maxX: W - 40 } });
  const ragdoll = new Ragdoll({ world, x: W / 2, y: FLOOR - 44 * SCALE, scale: SCALE });

  document.getElementById('stage').addEventListener('pointerdown', (event) => {
    const rect = event.target.getBoundingClientRect();
    ragdoll.blast({
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
      radius: 130, force: 1300,
    });
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;

    ragdoll.step(dt);

    renderer.clear('#080b11');
    renderer.draw(ragdoll.toPose(), { x: ragdoll.origin.x, y: ragdoll.origin.y, scale: ragdoll.scale, facing: 1 });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
</script>
```

Click anywhere to explode the doll away from the cursor.

## Coordinates

- Particles live in **world pixels** with `y` positive downward.
- `world.groundY` is the floor; `Ragdoll` places its hip at the `y` you pass and its feet `44 * scale` below.
- `ragdoll.origin` is the hip position at build time. `ragdoll.toPose()` returns a pose in **rig units**, so draw at
  `(origin.x, origin.y)` with `scale: ragdoll.scale` and the pixels line up exactly.
- `ragdoll.worldPoint('chest')` and `ragdoll.points.chest` give you particle positions for effects and camera work.

## Applying a hit

```js
import { knockbackFromHit, ragdollImpulse } from './src/index.js';

const profile = knockbackFromHit({ damage: 18, facing: 1, hitLevel: 'high' });
// { profile: 'heavy', vx: 420, vy: -160, hitstun: 0.5, spin: 2, clip: 'knockback-air', airborne: true }

const vector = ragdollImpulse(profile, { facing: 1, weight: 1 });
ragdoll.impulse('hip', vector.x, vector.y);
ragdoll.impulse('chest', vector.x * 0.6, vector.y * 0.6);
```

The same profile tells you which scripted clip to play if the character is not ragdolled: `profile.clip`.

## Balance in 10 lines

```js
import { BalanceMeter, centerOfMass, balanceClipFor } from './src/index.js';

const meter = new BalanceMeter({ margin: 16, smoothing: 8 });
const points = Object.values(ragdoll.points);
const result = meter.update(dt, { com: centerOfMass(points), contacts: points, groundY: FLOOR });

result.stability;              // 0..1
result.lean;                   // pixels from the support centre
result.falling;                // stability < 0.35
balanceClipFor(result.stability); // null | 'balance-wobble' | 'stumble-step' | 'fall-back'
```

## Tuning the world

```js
const world = new VerletWorld({
  gravity: 2200,      // px/s²
  iterations: 6,      // constraint passes per step; higher = stiffer
  groundY: 380,
  restitution: 0.28,  // floor bounce
  friction: 0.55,     // horizontal damping on contact
  bounds: { minX: 0, maxX: 960 },
});

const ragdoll = new Ragdoll({ world, x: 480, y: 300, scale: 1.6, stiffness: 1 });
```

- `stiffness` below 1 makes the doll floppier (joints drift); above 1 tightens it.
- `iterations` is the cheapest quality dial: 4 is loose, 6 is natural, 10 is firm.
- Box colliders (`world.addCollider({ x, y, w, h })`) push particles out along the shallowest axis, so walls and crates work
  without extra code.

## Pinning and posing

```js
ragdoll.pinRoot();     // hips fixed — for balance tests and "standing" simulations
ragdoll.unpinRoot();
ragdoll.build(pose, x, y);   // rebuild at a new pose/position (adds particles to the same world)
```

**`build()` adds new particles rather than replacing them.** For a real reset, create a new `VerletWorld` and a new `Ragdoll`;
the playground example does exactly that.

## Rebuilding assets

```bash
npm run build        # animations/, assets/ and manifest.json
npm test
npm run sync-vendor
```

## Next steps

- [API reference](api.md)
- [Reaction clips and mapping](animations.md)
- [Integration guide](integration.md)
- [Catalog](catalog.md)
