// SPDX-License-Identifier: MIT
// Knockback, fall, bounce and recovery rules. These map damage numbers onto
// velocities and onto the clips in this repository, so combat and physics agree
// on what a hit should look and feel like.

import { clamp } from '../vendor/stickfigure-engine.mjs';

/** Base knockback profiles in px/s. `weight` divides the result. */
export const KNOCKBACK_PROFILES = {
  light: { vx: 120, vy: 0, hitstun: 0.22, spin: 0, clip: 'knockback-slide' },
  medium: { vx: 260, vy: -40, hitstun: 0.34, spin: 1, clip: 'knockback-slide' },
  heavy: { vx: 420, vy: -160, hitstun: 0.5, spin: 2, clip: 'knockback-air' },
  launch: { vx: 260, vy: -620, hitstun: 0.7, spin: 2, clip: 'knockback-air' },
  blast: { vx: 520, vy: -320, hitstun: 0.8, spin: 3, clip: 'tumble-fall' },
};

export function profileForDamage(damage = 8) {
  if (damage >= 24) return 'launch';
  if (damage >= 15) return 'heavy';
  if (damage >= 8) return 'medium';
  return 'light';
}

/**
 * Convert a hit into motion.
 * @param {object} hit { damage, weight, facing, hitLevel, profile, launch }
 */
export function knockbackFromHit(hit = {}) {
  const damage = hit.damage ?? 8;
  const name = hit.profile || (hit.launch ? 'launch' : profileForDamage(damage));
  const profile = KNOCKBACK_PROFILES[name];
  const weight = hit.weight ?? 1;
  const scale = clamp(1 / weight, 0.4, 3) * clamp(damage / 8, 0.6, 2.2);
  const lowFactor = hit.hitLevel === 'low' ? 0.55 : 1;
  return {
    profile: name,
    vx: (hit.facing ?? 1) * profile.vx * scale,
    vy: profile.vy * scale * lowFactor,
    hitstun: Number((profile.hitstun * clamp(scale, 0.7, 1.6)).toFixed(3)),
    spin: profile.spin,
    clip: profile.clip,
    airborne: profile.vy < -20,
  };
}

/** Impulse vector for feeding a ragdoll (px/s, gravity-agnostic). */
export function ragdollImpulse(profile, { facing = 1, weight = 1, scale = 1 } = {}) {
  const p = typeof profile === 'string' ? KNOCKBACK_PROFILES[profile] : profile;
  if (!p) throw new Error(`Unknown knockback profile "${profile}"`);
  const mass = clamp(1 / weight, 0.4, 3) * scale;
  return { x: facing * p.vx * mass, y: p.vy * mass, spin: p.spin };
}

/** Which way the body falls for a hit coming from `hitAngle` degrees. */
export function fallDirection(hitAngle = 0) {
  const normalized = ((hitAngle % 360) + 360) % 360;
  if (normalized >= 200 && normalized <= 340) return 'forward';
  return 'back';
}

/** Pick the fall clip for a direction and impact speed. */
export function fallClipFor({ direction = 'back', speed = 400, spin = 0 } = {}) {
  if (spin >= 2) return 'tumble-fall';
  if (direction === 'forward') return 'fall-forward';
  if (speed > 900) return 'tumble-fall';
  return 'fall-back';
}

/** Impact classification used for landing clips and camera shake. */
export function classifyImpact(speed) {
  if (speed >= 900) return { kind: 'critical', shake: 14, clip: 'ground-bounce', damage: Math.round((speed - 900) / 40) };
  if (speed >= 520) return { kind: 'hard', shake: 8, clip: 'drop-land', damage: 0 };
  if (speed >= 180) return { kind: 'soft', shake: 3, clip: 'drop-land', damage: 0 };
  return { kind: 'none', shake: 0, clip: null, damage: 0 };
}

/** Bounce response for a body hitting the floor. */
export function bounceResponse({ speed = 500, restitution = 0.35, friction = 0.6 } = {}) {
  return {
    vy: -Math.abs(speed) * clamp(restitution, 0, 0.95),
    vxScale: 1 - clamp(friction, 0, 1),
    settles: Math.abs(speed) * restitution < 60,
  };
}

/**
 * Ordered recovery timeline after a knockdown. The durations line up with the
 * clips in this repository, so a game can simply queue them.
 */
export function recoveryPlan({ prone = false, heavy = false } = {}) {
  const steps = [];
  if (prone) steps.push({ clip: 'getup-prone', duration: 0.9 });
  else steps.push({ clip: 'getup-kneel', duration: 0.8 });
  steps.push({ clip: heavy ? 'stumble-step' : 'balance-wobble', duration: heavy ? 0.6 : 1.2 });
  return {
    steps,
    invulnerableUntil: steps[0].duration * 0.75,
    totalDuration: steps.reduce((sum, step) => sum + step.duration, 0),
  };
}

/** Environmental modifiers for surfaces and forces. */
export const ENVIRONMENT_PROFILES = {
  ice: { friction: 0.04, restitution: 0.05, slideClip: 'knockback-slide', accelScale: 0.5 },
  mud: { friction: 0.95, restitution: 0.02, slideClip: null, accelScale: 0.45 },
  metal: { friction: 0.35, restitution: 0.5, slideClip: 'knockback-slide', accelScale: 1 },
  trampoline: { friction: 0.5, restitution: 0.92, slideClip: 'ground-bounce', accelScale: 1 },
  wind: { friction: 0.5, restitution: 0.1, slideClip: 'environmental-push', force: { x: 140, y: 0 } },
  explosion: { friction: 0.6, restitution: 0.2, slideClip: 'environmental-push', force: { x: 420, y: -260 } },
  water: { friction: 1.2, restitution: 0.0, slideClip: null, accelScale: 0.4 },
};

export function environment(kind) {
  const profile = ENVIRONMENT_PROFILES[kind];
  if (!profile) throw new Error(`Unknown environment "${kind}"`);
  return { kind, ...profile };
}

/** Apply a surface profile to a world instance (mutates and returns it). */
export function applySurface(world, kind) {
  const profile = environment(kind);
  world.friction = profile.friction;
  world.restitution = profile.restitution;
  return { world, profile };
}
