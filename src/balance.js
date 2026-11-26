// SPDX-License-Identifier: MIT
// Balance analysis: centre of mass, support polygon, stability score and the
// correction torque used to keep a fighter on their feet.

import { clamp } from '../vendor/stickfigure-engine.mjs';

/**
 * Weighted centre of mass.
 * @param {Array<{x:number,y:number,mass?:number}>} points
 */
export function centerOfMass(points) {
  let mass = 0;
  let x = 0;
  let y = 0;
  for (const point of points) {
    const m = point.mass ?? 1;
    mass += m;
    x += point.x * m;
    y += point.y * m;
  }
  if (mass === 0) return { x: 0, y: 0, mass: 0 };
  return { x: x / mass, y: y / mass, mass };
}

/**
 * Support polygon on a flat floor: the span between the outermost contact
 * points (usually the feet). Returns the interval and its width.
 */
export function supportPolygon(contacts, groundY = 0, tolerance = 8) {
  const touching = contacts.filter((p) => Math.abs(p.y - groundY) <= tolerance);
  if (!touching.length) return { minX: 0, maxX: 0, center: 0, width: 0, contacts: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  for (const point of touching) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
  }
  return { minX, maxX, center: (minX + maxX) / 2, width: maxX - minX, contacts: touching.length };
}

/**
 * How stable a body is, from 0 (falling) to 1 (centred over the feet).
 * Uses the horizontal distance from the centre of mass to the support centre,
 * normalised by half the support width plus a small margin.
 */
export function stability(com, support, margin = 14) {
  if (!support || support.contacts === 0) return 0;
  const tolerance = support.width / 2 + margin;
  const offset = Math.abs(com.x - support.center);
  return clamp(1 - offset / tolerance);
}

/** Signed lean: positive means the mass is to the right of the support. */
export function lean(com, support) {
  return com.x - (support?.center ?? com.x);
}

/**
 * Corrective force that fights a stumble. Feed it into a controller's velocity
 * or a ragdoll's hip impulse.
 */
export function balanceCorrection(com, support, { strength = 12, maxForce = 420 } = {}) {
  const offset = lean(com, support);
  const force = clamp(-offset * strength, -maxForce, maxForce);
  return { x: force, y: 0, offset };
}

/**
 * Stateful balance meter with smoothing, useful for HUD readouts and for AI
 * that decides when to grab a wall or take a step.
 */
export class BalanceMeter {
  constructor({ margin = 14, smoothing = 12 } = {}) {
    this.margin = margin;
    this.smoothing = smoothing;
    this.value = 1;
    this.lean = 0;
    this.falling = false;
  }

  update(dt, { com, contacts, groundY = 0 }) {
    const support = supportPolygon(contacts, groundY);
    const target = stability(com, support, this.margin);
    this.value += (target - this.value) * clamp(this.smoothing * dt, 0, 1);
    this.lean = lean(com, support);
    this.falling = this.value < 0.35;
    return { stability: this.value, lean: this.lean, falling: this.falling, support };
  }

  reset() {
    this.value = 1;
    this.lean = 0;
    this.falling = false;
  }
}

/** Suggested reaction clip for a given stability value. */
export function balanceClipFor(balance) {
  if (balance > 0.85) return null;
  if (balance > 0.6) return 'balance-wobble';
  if (balance > 0.35) return 'stumble-step';
  return 'fall-back';
}
