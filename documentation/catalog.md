<!-- Generated from manifest.json by the project authors. Do not edit by hand. -->

# Animation catalog — StickFigure-Physics

14 clips · 9.35s total · 4 sprite atlases · license MIT.

## Categories

| Category | Clips | Description |
| --- | --- | --- |
| `impacts` | 5 | Grounded and airborne knockback, wall impact, ground bounce and environmental pushes. |
| `falls` | 4 | Tumble, backward and forward falls, plus the heavy drop landing. |
| `recovery` | 3 | Getups from prone and kneeling, and the backward recovery roll. |
| `balance` | 2 | Teetering wobble and the catch step. |

## Clips

| ID | Name | Action | Duration | Loop | Complexity | Frame data (startup/active/recovery, dmg) | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `knockback-slide` | Knockback Slide | knockback | 0.5s | once | 2/5 | — / — / —, — | knockback, grounded, slide, reaction |
| `knockback-air` | Air Knockback | knockback | 0.7s | once | 3/5 | — / — / —, — | knockback, airborne, trail, heavy |
| `tumble-fall` | Tumble Fall | fall | 0.9s | once | 5/5 | — / — / —, — | fall, spin, ragdoll-handoff, dramatic |
| `fall-back` | Fall Backwards | fall | 0.6s | once | 3/5 | — / — / —, — | fall, backward, knockdown, ground |
| `fall-forward` | Fall Forwards | fall | 0.6s | once | 3/5 | — / — / —, — | fall, forward, prone, ground |
| `ground-bounce` | Ground Bounce | impact | 0.5s | once | 3/5 | — / — / —, — | impact, bounce, restitution, ground |
| `wall-impact` | Wall Impact | impact | 0.45s | once | 3/5 | — / — / —, — | impact, wall, collision, slump |
| `getup-prone` | Getup From Prone | getup | 0.9s | once | 4/5 | — / — / —, — | getup, prone, recovery, wakeup |
| `getup-kneel` | Getup From Knee | getup | 0.8s | once | 3/5 | — / — / —, — | getup, kneel, recovery, wakeup |
| `recovery-roll` | Recovery Roll | getup | 0.7s | once | 4/5 | — / — / —, — | getup, roll, recovery, escape |
| `balance-wobble` | Balance Wobble | balance | 1.2s | loop | 3/5 | — / — / —, — | balance, loop, teeter, arms |
| `stumble-step` | Stumble Step | balance | 0.6s | once | 3/5 | — / — / —, — | balance, step, catch, recovery |
| `drop-land` | Drop Land | impact | 0.4s | once | 2/5 | — / — / —, — | landing, impact, absorb, gravity |
| `environmental-push` | Environmental Push | impact | 0.5s | once | 3/5 | — / — / —, — | environment, wind, explosion, force |

## Events

- `knockback-slide`: 0.04s → `impact`, 0.3s → `re-plant`
- `knockback-air`: 0.02s → `impact`, 0.42s → `apex`, 0.66s → `land`
- `tumble-fall`: 0.06s → `launch`, 0.72s → `body-ground`, 0.86s → `settle`
- `fall-back`: 0.05s → `stagger`, 0.32s → `body-ground`
- `fall-forward`: 0.05s → `buckle`, 0.34s → `body-ground`
- `ground-bounce`: 0.06s → `contact`, 0.2s → `contact`, 0.34s → `contact`
- `wall-impact`: 0.04s → `wall-contact`, 0.3s → `slide-down`
- `getup-prone`: 0.18s → `push`, 0.44s → `knee-under`, 0.78s → `stand`
- `getup-kneel`: 0.1s → `drive`, 0.6s → `stand`
- `recovery-roll`: 0.1s → `tuck`, 0.48s → `feet-under`
- `balance-wobble`: 0.3s → `wobble`, 0.9s → `wobble`
- `stumble-step`: 0.08s → `pitch`, 0.26s → `catch-step`
- `drop-land`: 0.02s → `contact`, 0.1s → `absorb`
- `environmental-push`: 0.08s → `push`, 0.34s → `recover`

## Files per clip

Every entry exposes the same four paths, relative to the repository root:

```json
{
  "json": "animations/knockback-slide.json",
  "svg": "assets/svg/knockback-slide.svg",
  "spritesheet": "assets/spritesheets/impacts.png",
  "atlas": "assets/spritesheets/impacts.json"
}
```

`sheet` describes the sprite sheet slice (`fps`, `frames`, `loop`), and `formats` lists `json`, `svg`, `spritesheet`, `atlas`.
