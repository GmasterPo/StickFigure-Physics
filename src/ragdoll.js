// SPDX-License-Identifier: MIT
// Ragdoll: turns the stick skeleton into eleven verlet particles joined by
// distance constraints, then converts the simulated joints back into a pose so
// the normal Canvas/SVG renderers can draw it.

import { defaultSkeleton, restPose, DEG2RAD, radToDeg, BASIC_POSE } from '../vendor/stickfigure-engine.mjs';
import { Particle, VerletWorld, DistanceConstraint } from './verlet.js';

const RAD2DEG = 180 / Math.PI;
const angleOf = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * RAD2DEG;

export class Ragdoll {
  /**
   * @param {object} options
   * @param {object} [options.pose]  starting pose (defaults to the neutral stance)
   * @param {number} [options.x]     world offset
   * @param {number} [options.y]
   * @param {number} [options.scale]
   * @param {VerletWorld} [options.world] shared world, or a new one is created
   * @param {number} [options.stiffness]
   */
  constructor(options = {}) {
    this.skeleton = options.skeleton || defaultSkeleton;
    this.scale = options.scale ?? 1;
    this.world = options.world || new VerletWorld(options.worldOptions || {});
    this.stiffness = options.stiffness ?? 1;
    this.points = {};
    this.constraints = [];
    this.initial = { pose: options.pose || restPose(), x: options.x || 0, y: options.y || 0 };
    this.build(this.initial.pose, this.initial.x, this.initial.y);
  }

  build(pose, x, y) {
    const { skeleton, scale } = this;
    const resolved = skeleton.resolve(pose);
    const B = resolved.bones;
    this.origin = { x: x + (pose.root?.x || 0), y: y + (pose.root?.y || 0) };

    const add = (name, point, mass, radius = 4) => {
      const particle = new Particle(point.x * scale + this.origin.x, point.y * scale + this.origin.y, {
        mass,
        radius: radius * scale,
        joint: name,
      });
      this.world.addParticle(particle);
      this.points[name] = particle;
      return particle;
    };

    const hip = add('hip', B.root.start, 4, 5);
    const chest = add('chest', B.chest.end, 3, 4.5);
    const head = add('head', B.head.end, 1.2, 6);

    add('elbow.L', B['foreArm.L'].start, 0.6, 3);
    add('hand.L', B['hand.L'].end, 0.4, 3);
    add('elbow.R', B['foreArm.R'].start, 0.6, 3);
    add('hand.R', B['hand.R'].end, 0.4, 3);

    add('knee.L', B['shin.L'].start, 0.9, 3.5);
    add('foot.L', B['foot.L'].end, 0.8, 3.5);
    add('knee.R', B['shin.R'].start, 0.9, 3.5);
    add('foot.R', B['foot.R'].end, 0.8, 3.5);

    const link = (a, b, options = {}) => {
      const pa = this.points[a];
      const pb = this.points[b];
      const constraint = new DistanceConstraint(pa, pb, Math.hypot(pb.x - pa.x, pb.y - pa.y), {
        stiffness: this.stiffness,
        ...options,
      });
      this.constraints.push(constraint);
      this.world.addConstraint(constraint);
      return constraint;
    };

    // Bone-length links.
    link('hip', 'chest');
    link('chest', 'head');
    link('chest', 'elbow.L');
    link('elbow.L', 'hand.L');
    link('chest', 'elbow.R');
    link('elbow.R', 'hand.R');
    link('hip', 'knee.L');
    link('knee.L', 'foot.L');
    link('hip', 'knee.R');
    link('knee.R', 'foot.R');

    // Joint limits (min distances stop elbows and knees folding through the body).
    link('chest', 'hand.L', { mode: 'min', length: 9 * scale });
    link('chest', 'hand.R', { mode: 'min', length: 9 * scale });
    link('hip', 'head', { mode: 'min', length: 34 * scale });
    link('hip', 'foot.L', { mode: 'min', length: 26 * scale });
    link('hip', 'foot.R', { mode: 'min', length: 26 * scale });
    link('hip', 'elbow.L', { mode: 'min', length: 14 * scale });
    link('hip', 'elbow.R', { mode: 'min', length: 14 * scale });

    this.hips = hip;
    this.chest = chest;
    this.head = head;
    return this;
  }

  get joints() {
    return Object.keys(this.points);
  }

  /** Particle position in the original rig space (unscaled, unoffset). */
  rigPoint(name) {
    const p = this.points[name];
    if (!p) throw new Error(`Unknown ragdoll joint "${name}"`);
    return { x: (p.x - this.origin.x) / this.scale, y: (p.y - this.origin.y) / this.scale };
  }

  /** World position of a joint (for collision and hit tests). */
  worldPoint(name) {
    const p = this.points[name];
    if (!p) throw new Error(`Unknown ragdoll joint "${name}"`);
    return { x: p.x, y: p.y };
  }

  pinRoot() {
    this.hips.pin();
    return this;
  }

  unpinRoot() {
    this.hips.unpin();
    return this;
  }

  /** Impulse in px/s applied to one joint. */
  impulse(joint, ix, iy, dt = 1 / 60) {
    this.points[joint]?.impulse(ix, iy, dt);
    return this;
  }

  /**
   * Radial impulse — a punch, explosion or shockwave. Falls off with distance
   * and pushes everything inside the radius away from the impact point.
   */
  blast({ x, y, radius = 90, force = 500, dt = 1 / 60, upBias = 0.35 }) {
    for (const particle of Object.values(this.points)) {
      const dx = particle.x - x;
      const dy = particle.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance > radius || distance < 1e-6) continue;
      const falloff = 1 - distance / radius;
      const nx = dx / distance;
      const ny = dy / distance - upBias;
      const magnitude = force * falloff * falloff;
      particle.impulse(nx * magnitude, ny * magnitude, dt);
    }
    return this;
  }

  step(dt) {
    this.world.step(dt);
    return this;
  }

  /** Convert the simulated joints back into a renderable pose. */
  toPose() {
    const P = {};
    for (const name of this.joints) P[name] = this.rigPoint(name);

    const torso = angleOf(P.hip, P.chest);
    const rootRot = torso + 90;
    const torsoRad = torso * DEG2RAD;
    const dir = { x: Math.cos(torsoRad), y: Math.sin(torsoRad) };
    const perp = { x: -dir.y, y: dir.x };

    const shoulder = (side) => {
      const sideOffset = side === 'R' ? 1.5 : -1.5;
      return {
        x: P.chest.x - dir.x * 5 + perp.x * sideOffset,
        y: P.chest.y - dir.y * 5 + perp.y * sideOffset,
      };
    };

    const arm = (side) => {
      const root = shoulder(side);
      const upper = angleOf(root, P[`elbow.${side}`]);
      const fore = angleOf(P[`elbow.${side}`], P[`hand.${side}`]);
      return { upper, fore };
    };

    const leg = (side) => {
      const thigh = angleOf(P.hip, P[`knee.${side}`]);
      const shin = angleOf(P[`knee.${side}`], P[`foot.${side}`]);
      return { thigh, shin };
    };

    const headAngle = angleOf(P.chest, P.head);
    const armL = arm('L');
    const armR = arm('R');
    const legL = leg('L');
    const legR = leg('R');

    const rotations = {
      ...BASIC_POSE,
      pelvis: 0,
      spine: 0,
      chest: 0,
      neck: 0,
      head: headAngle - torso,
      'upperArm.L': armL.upper - torso - 180,
      'foreArm.L': armL.fore - armL.upper,
      'hand.L': 0,
      'upperArm.R': armR.upper - torso - 180,
      'foreArm.R': armR.fore - armR.upper,
      'hand.R': 0,
      'thigh.L': legL.thigh - rootRot - 90,
      'shin.L': legL.shin - legL.thigh,
      'foot.L': 0,
      'thigh.R': legR.thigh - rootRot - 90,
      'shin.R': legR.shin - legR.thigh,
      'foot.R': 0,
    };

    return {
      root: { x: P.hip.x, y: P.hip.y, rot: rootRot },
      rotations,
    };
  }

  /** Axis-aligned bounds of the simulation in world space. */
  bounds() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const particle of Object.values(this.points)) {
      minX = Math.min(minX, particle.x);
      minY = Math.min(minY, particle.y);
      maxX = Math.max(maxX, particle.x);
      maxY = Math.max(maxY, particle.y);
    }
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }

  isAtRest() {
    return this.world.isAtRest();
  }

  /** Return to the initial pose and clear all velocity. */
  reset(pose = this.initial.pose, x = this.initial.x, y = this.initial.y) {
    const resolved = this.skeleton.resolve(pose);
    const B = resolved.bones;
    this.origin = { x: x + (pose.root?.x || 0), y: y + (pose.root?.y || 0) };
    const set = (name, point) => {
      const particle = this.points[name];
      particle.x = point.x * this.scale + this.origin.x;
      particle.y = point.y * this.scale + this.origin.y;
      particle.px = particle.x;
      particle.py = particle.y;
    };
    set('hip', B.root.start);
    set('chest', B.chest.end);
    set('head', B.head.end);
    for (const side of ['L', 'R']) {
      set(`elbow.${side}`, B[`foreArm.${side}`].start);
      set(`hand.${side}`, B[`hand.${side}`].end);
      set(`knee.${side}`, B[`shin.${side}`].start);
      set(`foot.${side}`, B[`foot.${side}`].end);
    }
    for (const particle of Object.values(this.points)) {
      particle.px = particle.x;
      particle.py = particle.y;
    }
    return this;
  }

  /** Remove every particle and constraint from the world (level unload). */
  dispose() {
    const particles = new Set(Object.values(this.points));
    this.world.particles = this.world.particles.filter((p) => !particles.has(p));
    const constraints = new Set(this.constraints);
    this.world.constraints = this.world.constraints.filter((c) => !constraints.has(c));
    return this;
  }
}

/** Convenience factory: simulate a pose as a ragdoll at a world position. */
export function createRagdoll(pose = restPose(), options = {}) {
  return new Ragdoll({ pose, ...options });
}
