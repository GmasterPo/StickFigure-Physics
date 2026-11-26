# Reaction clips and mapping

The clips in this repository are the **scripted** half of physical reactions. Ragdoll motion is simulated, not baked; the
clips cover the moments where a game wants control back: knockback, falls, getups and balance saves.

## What ships

| Group | Clips | Use |
| --- | --- | --- |
| `impacts` | knockback-slide | Skid backwards after a hit, feet planted |
| | knockback-air | Blown off the ground, limbs trailing |
| | wall-impact | Slam into a wall and rebound |
| | environmental-push | Shoved by wind, an explosion or a moving platform |
| | ground-bounce | Body rebounds off the floor with decreasing energy |
| `falls` | fall-back | Straight backward fall, hips first |
| | fall-forward | Face-first fall after a hit from behind |
| | tumble-fall | Rotating fall for heavy or spinning impacts |
| | drop-land | Landing from height, knees absorbing |
| `recovery` | getup-prone | Full prone-to-stand with a hand plant |
| | getup-kneel | Faster kneel-to-stand |
| | recovery-roll | Roll back to the feet |
| `balance` | balance-wobble | Arms out, small counter-rotation |
| | stumble-step | A step to catch the fall |

Durations and tags: [catalog.md](catalog.md).

## Damage → profile → clip

```js
profileForDamage(damage):
  damage >= 24  → 'launch'  (vx 260, vy -620, hitstun 0.70, spin 2, clip knockback-air)
  damage >= 15  → 'heavy'   (vx 420, vy -160, hitstun 0.50, spin 2, clip knockback-air)
  damage >= 8   → 'medium'  (vx 260, vy  -40, hitstun 0.34, spin 1, clip knockback-slide)
  otherwise     → 'light'   (vx 120, vy    0, hitstun 0.22, spin 0, clip knockback-slide)
```

`knockbackFromHit` scales the profile by `1 / weight` and `damage / 8`, clamps the result, and reduces vertical lift for low
hits. Pass `profile: 'blast'` (vx 520, vy -320) for explosions, or `launch: true` to force the launcher profile.

`fallClipFor({ direction, speed, spin })` picks the fall:

| Condition | Clip |
| --- | --- |
| `spin >= 2` | `tumble-fall` |
| `direction === 'forward'` | `fall-forward` |
| `speed > 900` | `tumble-fall` |
| otherwise | `fall-back` |

`fallDirection(hitAngle)` treats hits from 200°–340° as forward falls and everything else as backward.

## Landing

`classifyImpact(fallSpeed)` returns what to do on touchdown:

| Speed | Kind | Shake | Clip | Extra damage |
| --- | --- | --- | --- | --- |
| ≥ 900 | `critical` | 14 | `ground-bounce` | `(speed - 900) / 40` |
| ≥ 520 | `hard` | 8 | `drop-land` | — |
| ≥ 180 | `soft` | 3 | `drop-land` | — |
| < 180 | `none` | 0 | — | — |

`bounceResponse({ speed, restitution, friction })` gives the rebound velocity, horizontal retention and a `settles` flag for
when to stop bouncing.

## Recovery timeline

```js
recoveryPlan({ prone: true, heavy: false });
// {
//   steps: [
//     { clip: 'getup-prone', duration: 0.9 },
//     { clip: 'balance-wobble', duration: 1.2 },
//   ],
//   invulnerableUntil: 0.675,
//   totalDuration: 2.1,
// }
```

Queue the steps on an animation state machine; `invulnerableUntil` tells you how long to keep the character safe while it
gets up (75% of the first clip). Heavy recoveries swap the wobble for `stumble-step`.

## Environments

| Kind | Friction | Restitution | Suggested clip |
| --- | --- | --- | --- |
| `ice` | 0.04 | 0.05 | knockback-slide |
| `mud` | 0.95 | 0.02 | — |
| `metal` | 0.35 | 0.50 | knockback-slide |
| `trampoline` | 0.50 | 0.92 | ground-bounce |
| `wind` | 0.50 | 0.10 | environmental-push (`force: { x: 140 }`) |
| `explosion` | 0.60 | 0.20 | environmental-push (`force: { x: 420, y: -260 }`) |
| `water` | 1.20 | 0.00 | — |

```js
applySurface(world, 'ice');           // world.friction / restitution
const gust = environment('wind');     // read force and clip without mutating the world
```

## Manifest

Physics clips use the shared manifest format, with `action` set to the group and physics metadata in `meta`:

```json
{
  "id": "knockback-air",
  "name": "Air Knockback",
  "action": "impacts",
  "complexity": 2,
  "duration": 0.62,
  "loop": "once",
  "tags": ["knockback", "airborne", "impact"],
  "files": {
    "json": "animations/knockback-air.json",
    "svg": "assets/svg/knockback-air.svg",
    "spritesheet": "assets/spritesheets/impacts.png",
    "atlas": "assets/spritesheets/impacts.json"
  },
  "sheet": { "atlas": "impacts", "fps": 20, "frames": 13, "loop": "once" }
}
```

Search it with `searchPhysicsClips({ text: 'getup' })` or the generic `searchManifest` from the engine.

## Ragdolls versus clips

| Need | Use |
| --- | --- |
| Authored reaction with predictable timing | A clip (`knockback-air`, `fall-back`, …) |
| Unpredictable tumble, explosions, death | `Ragdoll` |
| Blended finish | Play the clip until impact, hand the last pose to a ragdoll, fade the ragdoll back into `getup-prone` |

The rigs match exactly, so a hand-off at the same hip position has no visible seam. Start the ragdoll from the clip's sampled
pose (`new Ragdoll({ pose: clip.sample(clip.duration - 0.05) })`) rather than the rest pose.

## Sprite atlases

One atlas per group (`impacts.png`, `falls.png`, `recovery.png`, `balance.png`), baked at the ecosystem standard: 20 fps,
128 px cells, 0.7 scale, hip origin `(64, 82)`. Simulated ragdolls cannot be sprited ahead of time; bake the scripted clips only.
