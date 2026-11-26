// SPDX-License-Identifier: MIT
// Verlet integration with distance constraints and simple collision response.
// Everything here is dependency free and runs at a fixed timestep in Node or a
// browser.

import { clamp } from '../vendor/stickfigure-engine.mjs';

export class Particle {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.ax = 0;
    this.ay = 0;
    this.mass = options.mass ?? 1;
    this.invMass = this.mass > 0 ? 1 / this.mass : 0;
    this.radius = options.radius ?? 3;
    this.drag = options.drag ?? 0.01;
    this.pinned = !!options.pinned;
    this.joint = options.joint || null;
  }

  get vx() {
    return this.x - this.px;
  }

  get vy() {
    return this.y - this.py;
  }

  /** Verlet integration: the previous position is the velocity store. */
  integrate(dt) {
    if (this.pinned) {
      this.px = this.x;
      this.py = this.y;
      return this;
    }
    const keep = 1 - this.drag;
    const vx = (this.x - this.px) * keep;
    const vy = (this.y - this.py) * keep;
    this.px = this.x;
    this.py = this.y;
    this.x += vx + this.ax * dt * dt;
    this.y += vy + this.ay * dt * dt;
    return this;
  }

  /**
   * Apply an impulse in px/s. Verlet stores velocity as a per-step position
   * delta, so the timestep is needed to convert units correctly.
   */
  impulse(ix, iy, dt = 1 / 60) {
    if (this.pinned) return this;
    this.px -= ix * this.invMass * dt;
    this.py -= iy * this.invMass * dt;
    return this;
  }

  /** Direct velocity (px per step) — handy for deterministic tests. */
  setVelocity(vx, vy) {
    this.px = this.x - vx;
    this.py = this.y - vy;
    return this;
  }

  pin() {
    this.pinned = true;
    return this;
  }

  unpin() {
    this.pinned = false;
    return this;
  }
}

/**
 * Distance constraint between two particles.
 * `mode: 'equal'` keeps an exact length, `'max'` only pulls when stretched,
 * `'min'` only pushes when compressed (joint limits).
 */
export class DistanceConstraint {
  constructor(a, b, length = null, options = {}) {
    this.a = a;
    this.b = b;
    this.length = length ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.stiffness = options.stiffness ?? 1;
    this.mode = options.mode || 'equal';
    this.breaking = options.breaking ?? Infinity;
    this.broken = false;
  }

  solve() {
    if (this.broken) return;
    const { a, b } = this;
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1e-6;
    if (this.mode === 'max' && dist <= this.length) return;
    if (this.mode === 'min' && dist >= this.length) return;
    if (dist > this.breaking) {
      this.broken = true;
      return;
    }
    const total = a.invMass + b.invMass;
    if (total === 0) return;
    const difference = ((dist - this.length) / dist) * this.stiffness;
    dx *= difference;
    dy *= difference;
    a.x += dx * (a.invMass / total);
    a.y += dy * (a.invMass / total);
    b.x -= dx * (b.invMass / total);
    b.y -= dy * (b.invMass / total);
  }
}

/**
 * Verlet world: gravity, constraints, a ground plane, static AABB colliders and
 * optional circular bodies. Fixed timestep is recommended (1/120).
 */
export class VerletWorld {
  constructor(options = {}) {
    this.gravity = options.gravity ?? 2200;
    this.iterations = options.iterations ?? 6;
    this.groundY = options.groundY ?? 0;
    this.restitution = options.restitution ?? 0.28;
    this.friction = options.friction ?? 0.55;
    this.bounds = options.bounds || { minX: -3000, maxX: 3000 };
    this.particles = [];
    this.constraints = [];
    this.colliders = [];
  }

  addParticle(particle) {
    this.particles.push(particle);
    return particle;
  }

  addConstraint(constraint) {
    this.constraints.push(constraint);
    return constraint;
  }

  connect(a, b, length, options) {
    return this.addConstraint(new DistanceConstraint(a, b, length, options));
  }

  /** Static box collider: `{ x, y, w, h, friction?, restitution? }` */
  addCollider(box) {
    this.colliders.push({ friction: this.friction, restitution: this.restitution, ...box });
    return this;
  }

  addCircle(circle) {
    this.colliders.push({ shape: 'circle', ...circle });
    return this;
  }

  step(dt, options = {}) {
    const gravity = options.gravity ?? this.gravity;
    const iterations = options.iterations ?? this.iterations;
    for (const particle of this.particles) {
      particle.ay = gravity;
      particle.ax = 0;
      particle.integrate(dt);
    }
    for (let i = 0; i < iterations; i += 1) {
      for (const constraint of this.constraints) constraint.solve();
      for (const particle of this.particles) this._collide(particle);
    }
    return this;
  }

  _collide(particle) {
    if (particle.pinned) return;

    if (particle.y + particle.radius > this.groundY) {
      particle.y = this.groundY - particle.radius;
      const vx = particle.x - particle.px;
      const vy = particle.y - particle.py;
      particle.px = particle.x - vx * (1 - this.friction);
      particle.py = particle.y + vy * this.restitution;
    }

    for (const body of this.colliders) {
      if (body.shape === 'circle') {
        const dx = particle.x - body.x;
        const dy = particle.y - body.y;
        const dist = Math.hypot(dx, dy) || 1e-6;
        const min = body.r + particle.radius;
        if (dist < min) {
          const nx = dx / dist;
          const ny = dy / dist;
          particle.x = body.x + nx * min;
          particle.y = body.y + ny * min;
          const vx = particle.x - particle.px;
          const vy = particle.y - particle.py;
          particle.px = particle.x + vx * (body.restitution ?? this.restitution);
          particle.py = particle.y + vy * (body.restitution ?? this.restitution);
        }
        continue;
      }

      const left = body.x;
      const right = body.x + body.w;
      const top = body.y;
      const bottom = body.y + body.h;

      // Deep inside the box: push out along the shallowest axis.
      if (particle.x > left && particle.x < right && particle.y > top && particle.y < bottom) {
        const distances = [
          { axis: 'x', value: particle.x - left, target: left - particle.radius },
          { axis: 'x', value: right - particle.x, target: right + particle.radius },
          { axis: 'y', value: particle.y - top, target: top - particle.radius },
          { axis: 'y', value: bottom - particle.y, target: bottom + particle.radius },
        ].sort((a, b) => a.value - b.value);
        const exit = distances[0];
        if (exit.axis === 'x') {
          const vx = particle.x - particle.px;
          particle.x = exit.target;
          particle.px = particle.x + vx * (body.restitution ?? this.restitution);
        } else {
          const vy = particle.y - particle.py;
          particle.y = exit.target;
          particle.py = particle.y + vy * (body.restitution ?? this.restitution);
        }
        continue;
      }

      const closestX = clamp(particle.x, left, right);
      const closestY = clamp(particle.y, top, bottom);
      const dx = particle.x - closestX;
      const dy = particle.y - closestY;
      const distance = Math.hypot(dx, dy);
      if (distance > particle.radius || distance === 0) continue;

      const nx = dx / (distance || 1);
      const ny = dy / (distance || 1);
      const push = particle.radius - distance;
      particle.x += nx * push;
      particle.y += ny * push;
      const vx = particle.x - particle.px;
      const vy = particle.y - particle.py;
      particle.px = particle.x + vx * (body.restitution ?? this.restitution);
      particle.py = particle.y + vy * (body.restitution ?? this.restitution);
    }

    particle.x = clamp(particle.x, this.bounds.minX, this.bounds.maxX);
  }

  /** Total kinetic-ish energy of the system, used to detect rest. */
  energy() {
    let total = 0;
    for (const particle of this.particles) total += particle.vx * particle.vx + particle.vy * particle.vy;
    return total;
  }

  /** True when every particle has almost stopped. */
  isAtRest(threshold = 0.6) {
    return this.energy() / Math.max(1, this.particles.length) < threshold;
  }
}
