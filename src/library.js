// SPDX-License-Identifier: MIT
// Physics-driven reaction clips: knockbacks, falls, bounces, getups, balance
// wobbles and environmental pushes. These are the poses a ragdoll blends out of
// (or into) when the simulation takes over.

import { BASIC_POSE, clipFromPoses, searchManifest } from '../vendor/stickfigure-engine.mjs';

export function k(time, rotations = {}, root = {}, ease = 'easeInOutSine') {
  return [time, { rotations: { ...BASIC_POSE, ...rotations }, root: { x: 0, y: 0, rot: 0, ...root }, ease }];
}

const clip = (def) =>
  clipFromPoses(def.id, def.keys, {
    name: def.name,
    duration: def.duration,
    loop: def.loop || 'once',
    events: def.events,
    ease: def.ease || 'easeInOutSine',
    meta: {
      action: def.action,
      style: def.style || 'realistic',
      complexity: def.complexity ?? 3,
      tags: def.tags || [],
      description: def.description,
      license: 'MIT',
      source: 'original-procedural',
      repository: 'StickFigure-Physics',
      skeleton: 'stick-humanoid',
      physics: def.physics || {},
    },
  });

const DEFS = [
  {
    id: 'knockback-slide',
    name: 'Knockback Slide',
    action: 'knockback',
    complexity: 2,
    tags: ['knockback', 'grounded', 'slide', 'reaction'],
    description:
      'Grounded knockback: the hit lands, the torso whips back and the feet slide across the floor before the fighter re-plants. Pairs with the verlet world\u2019s friction values.',
    duration: 0.5,
    events: [
      { time: 0.04, name: 'impact' },
      { time: 0.3, name: 're-plant' },
    ],
    physics: { profile: 'medium', friction: 0.55, slide: true },
    keys: [
      k(0.0),
      k(0.06, { spine: -12, chest: -8, head: -18, 'upperArm.R': -26, 'foreArm.R': -50, 'upperArm.L': -20, 'foreArm.L': -46 }, { x: -8, rot: -8 }, 'easeOutCubic'),
      k(0.2, { spine: -8, chest: -4, head: -12, 'thigh.L': 24, 'shin.L': 12, 'thigh.R': -14, 'shin.R': 26, 'upperArm.R': -40, 'foreArm.R': -40 }, { x: -26, y: 2, rot: -16 }),
      k(0.36, { spine: 6, chest: -2, head: -4, 'thigh.L': 10, 'shin.L': 22, 'thigh.R': -4, 'shin.R': 18 }, { x: -30, y: 1, rot: -6 }, 'easeOutQuad'),
      k(0.5, {}, { x: -28, rot: 0 }),
    ],
  },
  {
    id: 'knockback-air',
    name: 'Air Knockback',
    action: 'knockback',
    complexity: 3,
    tags: ['knockback', 'airborne', 'trail', 'heavy'],
    description:
      'Airborne knockback with the body arched and the legs trailing behind the impact. Ends in a landing crouch so it can chain into a getup.',
    duration: 0.7,
    events: [
      { time: 0.02, name: 'impact' },
      { time: 0.42, name: 'apex' },
      { time: 0.66, name: 'land' },
    ],
    physics: { profile: 'heavy', gravity: 2200, air: true },
    keys: [
      k(0.0),
      k(0.08, { spine: -10, chest: -6, head: -16, 'upperArm.R': -10, 'foreArm.R': -30 }, { x: -6, y: -4, rot: -12 }, 'easeOutCubic'),
      k(
        0.26,
        { spine: -14, chest: -6, head: -20, 'upperArm.R': -60, 'foreArm.R': -20, 'upperArm.L': -50, 'foreArm.L': -24, 'thigh.L': 28, 'shin.L': 24, 'thigh.R': 38, 'shin.R': 16 },
        { x: -26, y: -26, rot: -30 }
      ),
      k(
        0.46,
        { spine: -6, head: -10, 'upperArm.R': -80, 'foreArm.R': -30, 'thigh.L': 18, 'shin.L': 30, 'thigh.R': 26, 'shin.R': 22 },
        { x: -40, y: -12, rot: -16 },
        'easeInOutSine'
      ),
      k(
        0.62,
        { 'thigh.L': -26, 'shin.L': 40, 'thigh.R': 20, 'shin.R': 34, spine: 12, head: -6, 'upperArm.R': -20, 'foreArm.R': -50 },
        { x: -48, y: 6, rot: 0 },
        'easeInCubic'
      ),
      k(0.7, { 'thigh.L': -22, 'shin.L': 32, 'thigh.R': 16, 'shin.R': 28, spine: 10 }, { x: -48, y: 4, rot: 2 }),
    ],
  },
  {
    id: 'tumble-fall',
    name: 'Tumble Fall',
    action: 'fall',
    complexity: 5,
    tags: ['fall', 'spin', 'ragdoll-handoff', 'dramatic'],
    description:
      'Two full backward rotations through the air with the limbs flailing, finishing flat on the back. The final frame is a clean ragdoll hand-off pose.',
    duration: 0.9,
    events: [
      { time: 0.06, name: 'launch' },
      { time: 0.72, name: 'body-ground' },
      { time: 0.86, name: 'settle' },
    ],
    physics: { profile: 'blast', handoff: true, groundTime: 1.2, rootRotationWraps: true },
    keys: [
      k(0.0),
      k(0.1, { 'upperArm.R': -120, 'foreArm.R': -20, 'upperArm.L': -110, 'foreArm.L': -24, 'thigh.L': -30, 'shin.L': 40, spine: -8 }, { y: -16, rot: -30 }, 'easeOutSine'),
      k(
        0.3,
        { 'upperArm.R': -150, 'foreArm.R': -14, 'upperArm.L': -140, 'foreArm.L': -18, 'thigh.L': -60, 'shin.L': 60, 'thigh.R': -40, 'shin.R': 44, spine: 4, head: -14 },
        { y: -22, rot: -150 }
      ),
      k(
        0.5,
        { 'upperArm.R': -140, 'foreArm.R': -20, 'upperArm.L': -130, 'foreArm.L': -24, 'thigh.L': -40, 'shin.L': 70, 'thigh.R': -20, 'shin.R': 52, spine: 10, head: -8 },
        { y: -18, rot: -270 }
      ),
      k(
        0.72,
        { 'upperArm.R': -120, 'foreArm.R': -26, 'upperArm.L': -110, 'foreArm.L': -30, 'thigh.L': -10, 'shin.L': 30, 'thigh.R': 6, 'shin.R': 20, spine: 4, head: 2 },
        { y: 24, rot: -430 },
        'easeInCubic'
      ),
      k(
        0.86,
        { 'upperArm.R': -112, 'foreArm.R': -30, 'upperArm.L': -102, 'foreArm.L': -34, 'thigh.L': 12, 'shin.L': -12, 'thigh.R': 8, 'shin.R': -10, spine: 2, head: 3 },
        { y: 30, rot: -448 },
        'easeOutQuad'
      ),
      k(
        0.9,
        { 'upperArm.R': -110, 'foreArm.R': -32, 'upperArm.L': -100, 'foreArm.L': -36, 'thigh.L': 14, 'shin.L': -14, 'thigh.R': 10, 'shin.R': -12, spine: 1, head: 3 },
        { y: 31, rot: -450 }
      ),
    ],
  },
  {
    id: 'fall-back',
    name: 'Fall Backwards',
    action: 'fall',
    complexity: 3,
    tags: ['fall', 'backward', 'knockdown', 'ground'],
    description: 'Straight backward fall: hips drop first, the back takes the impact and the body settles supine.',
    duration: 0.6,
    events: [
      { time: 0.05, name: 'stagger' },
      { time: 0.32, name: 'body-ground' },
    ],
    physics: { profile: 'heavy', handoff: true, fall: 'back' },
    keys: [
      k(0.0),
      k(0.1, { spine: -16, chest: -8, head: -20, 'upperArm.R': -20, 'foreArm.R': -40 }, { x: -8, rot: -20 }, 'easeOutCubic'),
      k(
        0.24,
        { spine: -10, 'upperArm.R': -130, 'foreArm.R': -20, 'upperArm.L': -120, 'foreArm.L': -24, 'thigh.L': -30, 'shin.L': 30, 'thigh.R': -20, 'shin.R': 24 },
        { x: -22, y: -8, rot: -56 }
      ),
      k(
        0.4,
        { 'upperArm.R': -150, 'foreArm.R': -14, 'upperArm.L': -140, 'foreArm.L': -18, 'thigh.L': -10, 'shin.L': 26, 'thigh.R': -4, 'shin.R': 20, spine: 6 },
        { x: -34, y: 24, rot: -80 },
        'easeInCubic'
      ),
      k(
        0.5,
        { 'upperArm.R': -130, 'foreArm.R': -22, 'upperArm.L': -122, 'foreArm.L': -26, 'thigh.L': 6, 'shin.L': -8, 'thigh.R': 4, 'shin.R': -6, spine: 2 },
        { x: -38, y: 18, rot: -86 },
        'easeOutQuad'
      ),
      k(
        0.6,
        { 'upperArm.R': -116, 'foreArm.R': -28, 'upperArm.L': -108, 'foreArm.L': -32, 'thigh.L': 12, 'shin.L': -14, 'thigh.R': 8, 'shin.R': -10, spine: 1, head: 3 },
        { x: -40, y: 31, rot: -89 }
      ),
    ],
  },
  {
    id: 'fall-forward',
    name: 'Fall Forwards',
    action: 'fall',
    complexity: 3,
    tags: ['fall', 'forward', 'prone', 'ground'],
    description: 'Forward fall: the knees buckle, the arms reach out too late and the body lands prone.',
    duration: 0.6,
    events: [
      { time: 0.05, name: 'buckle' },
      { time: 0.34, name: 'body-ground' },
    ],
    physics: { profile: 'heavy', handoff: true, fall: 'forward' },
    keys: [
      k(0.0),
      k(0.1, { spine: 20, chest: 6, head: -14, 'upperArm.R': -30, 'foreArm.R': -20, 'thigh.L': -18, 'shin.L': 30 }, { y: 2, rot: 18 }, 'easeInCubic'),
      k(
        0.26,
        { spine: 26, 'upperArm.R': -90, 'foreArm.R': -12, 'upperArm.L': -84, 'foreArm.L': -16, 'thigh.L': -30, 'shin.L': 44, 'thigh.R': -20, 'shin.R': 36 },
        { y: 12, rot: 52 }
      ),
      k(
        0.4,
        { spine: 18, 'upperArm.R': -70, 'foreArm.R': -30, 'upperArm.L': -64, 'foreArm.L': -34, 'thigh.L': -10, 'shin.L': 22, 'thigh.R': -6, 'shin.R': 18 },
        { y: 26, rot: 78 },
        'easeInCubic'
      ),
      k(
        0.5,
        { spine: 8, 'upperArm.R': -60, 'foreArm.R': -40, 'upperArm.L': -54, 'foreArm.L': -44, 'thigh.L': 4, 'shin.L': -6, 'thigh.R': 2, 'shin.R': -4 },
        { y: 34, rot: 86 }
      ),
      k(
        0.6,
        { spine: 4, 'upperArm.R': -50, 'foreArm.R': -44, 'upperArm.L': -44, 'foreArm.L': -48, 'thigh.L': 8, 'shin.L': -10, 'thigh.R': 6, 'shin.R': -8, head: -4 },
        { y: 36, rot: 89 }
      ),
    ],
  },
  {
    id: 'ground-bounce',
    name: 'Ground Bounce',
    action: 'impact',
    complexity: 3,
    tags: ['impact', 'bounce', 'restitution', 'ground'],
    description:
      'Body rebounds off the floor with decreasing energy. Three contacts, each smaller than the last, ending at rest — the reference for a restitution-driven bounce.',
    duration: 0.5,
    events: [
      { time: 0.06, name: 'contact' },
      { time: 0.2, name: 'contact' },
      { time: 0.34, name: 'contact' },
    ],
    physics: { restitution: 0.35, contacts: 3 },
    keys: [
      k(0.0, { 'upperArm.R': -116, 'foreArm.R': -28, 'upperArm.L': -108, 'foreArm.L': -32, 'thigh.L': 10, 'shin.L': -12, 'thigh.R': 6, 'shin.R': -10 }, { y: 28, rot: -88 }),
      k(0.08, { 'upperArm.R': -120, 'foreArm.R': -24, 'upperArm.L': -112, 'foreArm.L': -28, 'thigh.L': 16, 'shin.L': -16, 'thigh.R': 10, 'shin.R': -12 }, { y: 24, rot: -86 }, 'easeOutQuad'),
      k(0.18, { 'upperArm.R': -128, 'foreArm.R': -20, 'upperArm.L': -120, 'foreArm.L': -24, 'thigh.L': 4, 'shin.L': -6, 'thigh.R': 2, 'shin.R': -4 }, { y: 6, rot: -74 }, 'easeOutCubic'),
      k(0.3, { 'upperArm.R': -118, 'foreArm.R': -26, 'upperArm.L': -110, 'foreArm.L': -30, 'thigh.L': 12, 'shin.L': -12, 'thigh.R': 8, 'shin.R': -8 }, { y: 26, rot: -86 }, 'easeInQuad'),
      k(0.4, { 'upperArm.R': -114, 'foreArm.R': -30, 'upperArm.L': -106, 'foreArm.L': -34, 'thigh.L': 10, 'shin.L': -10, 'thigh.R': 6, 'shin.R': -8 }, { y: 30, rot: -89 }),
      k(0.5, { 'upperArm.R': -112, 'foreArm.R': -32, 'upperArm.L': -104, 'foreArm.L': -36, 'thigh.L': 10, 'shin.L': -10, 'thigh.R': 6, 'shin.R': -8 }, { y: 31, rot: -89 }),
    ],
  },
  {
    id: 'wall-impact',
    name: 'Wall Impact',
    action: 'impact',
    complexity: 3,
    tags: ['impact', 'wall', 'collision', 'slump'],
    description:
      'Airborne collision with a wall: the body compresses against the surface, then slides down into a slump. Use it as the visual half of a wall collision response.',
    duration: 0.45,
    events: [
      { time: 0.04, name: 'wall-contact' },
      { time: 0.3, name: 'slide-down' },
    ],
    physics: { collider: 'wall', restitution: 0.15, slide: true },
    keys: [
      k(0.0, { 'upperArm.R': -80, 'foreArm.R': -30, 'thigh.L': -30, 'shin.L': 40, spine: -6 }, { x: 6, y: -6, rot: -8 }),
      k(0.06, { 'upperArm.R': -140, 'foreArm.R': -30, 'upperArm.L': -132, 'foreArm.L': -34, 'thigh.L': -50, 'shin.L': 60, spine: -14, head: -12 }, { x: 18, y: 2, rot: -16 }, 'easeOutCubic'),
      k(0.2, { 'upperArm.R': -120, 'foreArm.R': -40, 'upperArm.L': -112, 'foreArm.L': -44, 'thigh.L': -36, 'shin.L': 48, spine: -8, head: -8 }, { x: 20, y: 12, rot: -8 }),
      k(0.32, { 'upperArm.R': -80, 'foreArm.R': -60, 'upperArm.L': -74, 'foreArm.L': -64, 'thigh.L': -24, 'shin.L': 40, spine: 4, head: -6 }, { x: 20, y: 18, rot: 2 }, 'easeInOutSine'),
      k(0.45, { 'thigh.L': -18, 'shin.L': 30, 'thigh.R': 14, 'shin.R': 24, spine: 8 }, { x: 20, y: 12, rot: 4 }),
    ],
  },
  {
    id: 'getup-prone',
    name: 'Getup From Prone',
    action: 'getup',
    complexity: 4,
    tags: ['getup', 'prone', 'recovery', 'wakeup'],
    description:
      'Push-up recovery from face-down: hands plant, hips rise, one knee comes under the body and the fighter stands. Starts exactly where the prone fall ends.',
    duration: 0.9,
    events: [
      { time: 0.18, name: 'push' },
      { time: 0.44, name: 'knee-under' },
      { time: 0.78, name: 'stand' },
    ],
    physics: { wakeup: true, invulnerableUntil: 0.55 },
    keys: [
      k(0.0, { spine: 4, 'upperArm.R': -50, 'foreArm.R': -44, 'upperArm.L': -44, 'foreArm.L': -48, 'thigh.L': 8, 'shin.L': -10, 'thigh.R': 6, 'shin.R': -8, head: -4 }, { y: 36, rot: 89 }),
      k(0.2, { spine: 16, 'upperArm.R': -70, 'foreArm.R': -20, 'upperArm.L': -64, 'foreArm.L': -24, 'thigh.L': -10, 'shin.L': 20, 'thigh.R': 0, 'shin.R': 10 }, { y: 28, rot: 62 }, 'easeOutCubic'),
      k(0.44, { spine: 26, 'upperArm.R': -60, 'foreArm.R': -50, 'upperArm.L': -54, 'foreArm.L': -54, 'thigh.L': -70, 'shin.L': 100, 'thigh.R': 26, 'shin.R': 44 }, { y: 18, rot: 32 }),
      k(0.62, { spine: 18, 'upperArm.R': -50, 'foreArm.R': -70, 'thigh.L': -60, 'shin.L': 84, 'thigh.R': 20, 'shin.R': 36 }, { y: 12, rot: 12 }, 'easeInOutSine'),
      k(0.78, { spine: 12, 'thigh.L': -34, 'shin.L': 48, 'thigh.R': 22, 'shin.R': 34 }, { y: 6, rot: 6 }),
      k(0.9, {}, { y: 0, rot: 0 }),
    ],
  },
  {
    id: 'getup-kneel',
    name: 'Getup From Knee',
    action: 'getup',
    complexity: 3,
    tags: ['getup', 'kneel', 'recovery', 'wakeup'],
    description: 'From a single knee to standing: drive through the front leg while the arms clear the guard.',
    duration: 0.8,
    events: [
      { time: 0.1, name: 'drive' },
      { time: 0.6, name: 'stand' },
    ],
    physics: { wakeup: true, invulnerableUntil: 0.45 },
    keys: [
      k(0.0, { 'thigh.L': -80, 'shin.L': 118, 'foot.L': -20, 'thigh.R': 18, 'shin.R': 54, 'foot.R': -10, spine: 16, head: -8, 'upperArm.R': -40, 'foreArm.R': -60 }, { y: 20, rot: 8 }),
      k(0.2, { 'thigh.L': -70, 'shin.L': 100, 'thigh.R': 12, 'shin.R': 40, spine: 20, 'upperArm.R': -34, 'foreArm.R': -70 }, { y: 16, rot: 10 }, 'easeOutCubic'),
      k(0.45, { 'thigh.L': -44, 'shin.L': 62, 'thigh.R': 4, 'shin.R': 22, spine: 14, 'upperArm.R': -20, 'foreArm.R': -50 }, { y: 8, rot: 8 }, 'easeInOutSine'),
      k(0.62, { 'thigh.L': -20, 'shin.L': 30, 'thigh.R': 10, 'shin.R': 20, spine: 8 }, { y: 2, rot: 4 }),
      k(0.8, {}, { y: 0, rot: 0 }),
    ],
  },
  {
    id: 'recovery-roll',
    name: 'Recovery Roll',
    action: 'getup',
    complexity: 4,
    tags: ['getup', 'roll', 'recovery', 'escape'],
    description:
      'Backward shoulder roll that returns the fighter to their feet with momentum intact. Carries a full root rotation and a small backward travel.',
    duration: 0.7,
    events: [
      { time: 0.1, name: 'tuck' },
      { time: 0.48, name: 'feet-under' },
    ],
    physics: { wakeup: true, travel: -34, rootRotationWraps: true },
    keys: [
      k(0.0, { 'upperArm.R': -110, 'foreArm.R': -30, 'thigh.L': 12, 'shin.L': -12, 'thigh.R': 8, 'shin.R': -10, spine: 2, head: 2 }, { x: -6, y: 30, rot: -88 }),
      k(0.16, { 'upperArm.R': -70, 'foreArm.R': -110, 'thigh.L': -60, 'shin.L': 100, 'thigh.R': -40, 'shin.R': 80, spine: 28, head: -18 }, { x: -16, y: 22, rot: -160 }, 'easeInCubic'),
      k(0.38, { 'upperArm.R': -60, 'foreArm.R': -120, 'thigh.L': -70, 'shin.L': 110, 'thigh.R': -50, 'shin.R': 92, spine: 30, head: -20 }, { x: -28, y: 16, rot: -250 }),
      k(0.54, { 'upperArm.R': -40, 'foreArm.R': -80, 'thigh.L': -40, 'shin.L': 60, 'thigh.R': -20, 'shin.R': 40, spine: 18, head: -10 }, { x: -34, y: 6, rot: -330 }, 'easeOutCubic'),
      k(0.7, {}, { x: -36, y: 0, rot: -360 }),
    ],
  },
  {
    id: 'balance-wobble',
    name: 'Balance Wobble',
    action: 'balance',
    complexity: 3,
    tags: ['balance', 'loop', 'teeter', 'arms'],
    description:
      'Teetering on the edge of balance with the arms windmilling. Loops while the stability meter is low, then blends into a stumble or a fall.',
    duration: 1.2,
    loop: 'loop',
    events: [{ time: 0.3, name: 'wobble' }, { time: 0.9, name: 'wobble' }],
    physics: { balance: true, stability: 0.4 },
    keys: [
      k(0.0, { 'upperArm.R': -50, 'foreArm.R': -50, 'upperArm.L': -44, 'foreArm.L': -54, 'thigh.L': -10, 'shin.L': 18, spine: -6, head: 8 }, { x: -4, y: 1, rot: -8 }),
      k(0.3, { 'upperArm.R': -80, 'foreArm.R': -40, 'upperArm.L': -30, 'foreArm.L': -70, 'thigh.L': 4, 'shin.L': 10, spine: 6, head: -6 }, { x: 5, y: 0, rot: 10 }, 'easeInOutSine'),
      k(0.6, { 'upperArm.R': -36, 'foreArm.R': -60, 'upperArm.L': -74, 'foreArm.L': -44, 'thigh.R': -8, 'shin.R': 16, spine: -8, head: 10 }, { x: -6, y: 1, rot: -12 }, 'easeInOutSine'),
      k(0.9, { 'upperArm.R': -70, 'foreArm.R': -44, 'upperArm.L': -40, 'foreArm.L': -64, spine: 4, head: -4 }, { x: 3, y: 0, rot: 8 }, 'easeInOutSine'),
      k(1.2, { 'upperArm.R': -50, 'foreArm.R': -50, 'upperArm.L': -44, 'foreArm.L': -54, 'thigh.L': -10, 'shin.L': 18, spine: -6, head: 8 }, { x: -4, y: 1, rot: -8 }),
    ],
  },
  {
    id: 'stumble-step',
    name: 'Stumble Step',
    action: 'balance',
    complexity: 3,
    tags: ['balance', 'step', 'catch', 'recovery'],
    description:
      'One desperate catch step: the body pitches forward, the trailing leg swings through and plants wide. Restores balance and ends ready to fight.',
    duration: 0.6,
    events: [
      { time: 0.08, name: 'pitch' },
      { time: 0.26, name: 'catch-step' },
    ],
    physics: { balance: true, stability: 0.25, recovers: true },
    keys: [
      k(0.0, { spine: -14, chest: -6, head: -12, 'upperArm.R': -30, 'foreArm.R': -50 }, { x: -14, rot: -14 }),
      k(0.12, { spine: -10, 'thigh.R': -40, 'shin.R': 40, 'foot.R': 10, 'upperArm.R': -60, 'foreArm.R': -30, 'upperArm.L': -20, 'foreArm.L': -60 }, { x: -20, y: -2, rot: -16 }, 'easeOutCubic'),
      k(0.28, { spine: 6, 'thigh.R': -22, 'shin.R': 30, 'thigh.L': 14, 'shin.L': 24, 'upperArm.R': -40, 'foreArm.R': -50 }, { x: -22, y: 3, rot: -6 }, 'easeInCubic'),
      k(0.44, { spine: 8, 'thigh.R': -12, 'shin.R': 22, 'thigh.L': 8, 'shin.L': 16 }, { x: -18, y: 1, rot: 0 }, 'easeInOutSine'),
      k(0.6, {}, { x: -16, y: 0, rot: 0 }),
    ],
  },
  {
    id: 'drop-land',
    name: 'Drop Land',
    action: 'impact',
    complexity: 2,
    tags: ['landing', 'impact', 'absorb', 'gravity'],
    description:
      'Heavy two-foot landing: knees fold, hips drop and both hands touch down. The reference clip for large vertical impacts.',
    duration: 0.4,
    events: [
      { time: 0.02, name: 'contact' },
      { time: 0.1, name: 'absorb' },
    ],
    physics: { impact: 'hard', restitution: 0.1 },
    keys: [
      k(0.0, { 'thigh.L': -14, 'shin.L': 20, 'thigh.R': 10, 'shin.R': 16, 'foot.L': 8, 'foot.R': 8 }, { y: -4, rot: 2 }),
      k(0.1, { 'thigh.L': -58, 'shin.L': 88, 'foot.L': -20, 'thigh.R': 46, 'shin.R': 80, 'foot.R': -22, 'upperArm.R': -20, 'foreArm.R': -16, 'upperArm.L': -16, 'foreArm.L': -20, spine: 26, chest: -6, head: -16 }, { y: 17, rot: 12 }, 'easeOutCubic'),
      k(0.22, { 'thigh.L': -48, 'shin.L': 74, 'thigh.R': 38, 'shin.R': 66, spine: 22, head: -12 }, { y: 15, rot: 10 }),
      k(0.4, {}, { y: 0, rot: 0 }),
    ],
  },
  {
    id: 'environmental-push',
    name: 'Environmental Push',
    action: 'impact',
    complexity: 3,
    tags: ['environment', 'wind', 'explosion', 'force'],
    description:
      'Bracing against a force: wind, an explosion or a moving platform. The body leans into the push, arms up, feet dragging, then recovers.',
    duration: 0.5,
    events: [
      { time: 0.08, name: 'push' },
      { time: 0.34, name: 'recover' },
    ],
    physics: { force: { x: -420, y: -60 }, environment: 'wind' },
    keys: [
      k(0.0, {}, {}),
      k(0.08, { spine: 14, chest: -6, head: -10, 'upperArm.R': -70, 'foreArm.R': -30, 'upperArm.L': -64, 'foreArm.L': -34, 'thigh.L': -14, 'shin.L': 26 }, { x: -6, rot: 8 }, 'easeOutCubic'),
      k(0.22, { spine: 8, chest: -2, head: -14, 'upperArm.R': -110, 'foreArm.R': -20, 'upperArm.L': -104, 'foreArm.L': -24, 'thigh.L': 18, 'shin.L': 14, 'thigh.R': 26, 'shin.R': 10 }, { x: -18, y: -2, rot: -14 }),
      k(0.36, { spine: 10, head: -6, 'upperArm.R': -60, 'foreArm.R': -50, 'thigh.L': 8, 'shin.L': 22 }, { x: -20, y: 1, rot: -6 }, 'easeInOutSine'),
      k(0.5, {}, { x: -14, rot: 0 }),
    ],
  },
];

const built = DEFS.map((def) => ({ ...def, clip: clip(def) }));

export const PHYSICS_CLIPS = built;
export const CLIPS = new Map(built.map((entry) => [entry.id, entry.clip]));
export const CLIP_IDS = built.map((entry) => entry.id);
export const ENTRIES = built.map((entry) => ({
  id: entry.id,
  name: entry.name,
  action: entry.action,
  style: entry.style || 'realistic',
  complexity: entry.complexity ?? 3,
  tags: entry.tags || [],
  description: entry.description,
  moves: entry.physics || {},
}));

export const GROUPS = {
  impacts: {
    label: 'Impacts & Knockback',
    description: 'Grounded and airborne knockback, wall impact, ground bounce and environmental pushes.',
    ids: ['knockback-slide', 'knockback-air', 'wall-impact', 'ground-bounce', 'environmental-push'],
  },
  falls: {
    label: 'Falls & Landings',
    description: 'Tumble, backward and forward falls, plus the heavy drop landing.',
    ids: ['tumble-fall', 'fall-back', 'fall-forward', 'drop-land'],
  },
  recovery: {
    label: 'Recovery',
    description: 'Getups from prone and kneeling, and the backward recovery roll.',
    ids: ['getup-prone', 'getup-kneel', 'recovery-roll'],
  },
  balance: {
    label: 'Balance',
    description: 'Teetering wobble and the catch step.',
    ids: ['balance-wobble', 'stumble-step'],
  },
};

export function getPhysicsClip(id) {
  const clipData = CLIPS.get(id);
  if (!clipData) throw new Error(`Unknown physics clip "${id}"`);
  return clipData;
}

export function getPhysicsEntry(id) {
  const entry = built.find((e) => e.id === id);
  if (!entry) throw new Error(`Unknown physics clip "${id}"`);
  return entry;
}

export function searchPhysicsClips(query = {}) {
  return searchManifest({ animations: ENTRIES }, query);
}
