#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Smoke tests for verlet physics, ragdolls, balance and reactions.

import assert from 'node:assert/strict';
import {
  Particle, DistanceConstraint, VerletWorld, Ragdoll, createRagdoll,
  centerOfMass, supportPolygon, stability, balanceCorrection, BalanceMeter, balanceClipFor,
  knockbackFromHit, ragdollImpulse, fallDirection, fallClipFor, classifyImpact, bounceResponse,
  recoveryPlan, environment, applySurface, KNOCKBACK_PROFILES,
  PHYSICS_CLIPS, CLIPS, getPhysicsClip, searchPhysicsClips, GROUPS,
} from '../src/index.js';
import { validateClip, Skeleton, restPose } from '../vendor/stickfigure-engine.mjs';

const results = [];
const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e }); } };

test('a free particle falls and comes to rest on the floor', () => {
  const world = new VerletWorld({ groundY: 100, gravity: 2000 });
  const p = world.addParticle(new Particle(0, 0, { radius: 2 }));
  for (let i = 0; i < 300; i += 1) world.step(1 / 60);
  assert.ok(Math.abs(p.y - 98) < 2, `y=${p.y}`);
  assert.ok(world.isAtRest(2), `energy=${world.energy()}`);
});

test('distance constraints hold their length', () => {
  const world = new VerletWorld({ gravity: 0, groundY: 1000 });
  const a = world.addParticle(new Particle(0, 0, { mass: 1 }));
  const b = world.addParticle(new Particle(40, 0, { mass: 1 }));
  const c = world.connect(a, b, 40);
  for (let i = 0; i < 10; i += 1) world.step(1 / 60);
  assert.ok(Math.abs(c.length - 40) < 0.001);
  a.impulse(0, -400);
  for (let i = 0; i < 30; i += 1) world.step(1 / 60);
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  assert.ok(Math.abs(dist - 40) < 1.5, `distance drifted to ${dist}`);
});

test('box colliders push particles out', () => {
  const world = new VerletWorld({ gravity: 0, groundY: 1000 });
  world.addCollider({ x: 0, y: 0, w: 40, h: 40 });
  const p = world.addParticle(new Particle(20, 10, { radius: 3 }));
  for (let i = 0; i < 5; i += 1) world.step(1 / 60);
  const inside = p.x > 0 && p.x < 40 && p.y > 0 && p.y < 40;
  assert.equal(inside, false);
});

test('ragdolls build every joint and keep bone lengths', () => {
  const skeleton = new Skeleton();
  const ragdoll = new Ragdoll({ pose: restPose(), y: -120 });
  assert.equal(Object.keys(ragdoll.points).length, 11);
  const startDistance = Math.hypot(
    ragdoll.points['hand.R'].x - ragdoll.points['elbow.R'].x,
    ragdoll.points['hand.R'].y - ragdoll.points['elbow.R'].y
  );
  for (let i = 0; i < 200; i += 1) ragdoll.step(1 / 120);
  const endDistance = Math.hypot(
    ragdoll.points['hand.R'].x - ragdoll.points['elbow.R'].x,
    ragdoll.points['hand.R'].y - ragdoll.points['elbow.R'].y
  );
  assert.ok(Math.abs(startDistance - endDistance) < 4, `arm length changed ${startDistance} -> ${endDistance}`);
  const pose = ragdoll.toPose();
  const resolved = skeleton.resolve(pose);
  for (const bone of Object.values(resolved.bones)) {
    assert.ok(Number.isFinite(bone.end.x) && Number.isFinite(bone.end.y), `bone ${bone.name} is not finite`);
  }
  assert.ok(ragdoll.isAtRest(), `energy ${ragdoll.world.energy()}`);
});

test('ragdolls respond to a blast and settle again', () => {
  const ragdoll = createRagdoll(restPose(), { y: -2 });
  const before = ragdoll.points.head.x;
  ragdoll.blast({ x: ragdoll.points.chest.x + 30, y: ragdoll.points.chest.y - 10, radius: 120, force: 900 });
  for (let i = 0; i < 20; i += 1) ragdoll.step(1 / 120);
  assert.notEqual(Math.round(ragdoll.points.head.x), Math.round(before));
  for (let i = 0; i < 600; i += 1) ragdoll.step(1 / 120);
  assert.ok(ragdoll.points.hip.y < 40, 'the ragdoll should stay near the floor');
});

test('balance maths detects a steady and a tipping body', () => {
  const com = centerOfMass([{ x: 0, y: -50, mass: 2 }, { x: 0, y: 0, mass: 1 }]);
  const support = supportPolygon([{ x: -12, y: 0 }, { x: 12, y: 0 }]);
  assert.ok(stability(com, support) > 0.9);
  const tipped = { x: 90, y: com.y };
  assert.ok(stability(tipped, support) < 0.1);
  assert.ok(balanceCorrection(tipped, support).x < 0);
  assert.equal(balanceClipFor(0.2), 'fall-back');
  const meter = new BalanceMeter();
  let reading;
  for (let i = 0; i < 60; i += 1) reading = meter.update(1 / 60, { com: tipped, contacts: [{ x: -12, y: 0 }, { x: 12, y: 0 }] });
  assert.ok(reading.stability < 0.5);
});

test('knockback scales with damage and maps to clips', () => {
  const light = knockbackFromHit({ damage: 4, facing: 1 });
  const heavy = knockbackFromHit({ damage: 20, facing: 1 });
  assert.ok(Math.abs(heavy.vx) > Math.abs(light.vx));
  assert.equal(light.profile, 'light');
  assert.ok(CLIPS.has(light.clip));
  assert.ok(CLIPS.has(heavy.clip));
  const impulse = ragdollImpulse('heavy', { facing: -1, weight: 2 });
  assert.ok(impulse.x < 0);
  assert.equal(fallDirection(90), 'back');
  assert.equal(fallDirection(270), 'forward');
  assert.ok(CLIPS.has(fallClipFor({ direction: 'forward' })));
  assert.equal(classifyImpact(1000).kind, 'critical');
  assert.ok(bounceResponse({ speed: 500 }).vy < 0);
  const plan = recoveryPlan({ prone: true, heavy: true });
  assert.equal(plan.steps[0].clip, 'getup-prone');
  assert.equal(environment('ice').friction < 0.1, true);
  const world = new VerletWorld({});
  applySurface(world, 'mud');
  assert.ok(world.friction > 0.9);
});

test('physics clips are valid and impact data is present', () => {
  assert.ok(PHYSICS_CLIPS.length >= 14);
  for (const entry of PHYSICS_CLIPS) {
    const check = validateClip(entry.clip.toJSON());
    assert.equal(check.ok, true, `${entry.id}: ${check.errors.join(', ')}`);
    assert.ok(entry.clip.meta.action, `${entry.id} has no action`);
  }
  assert.equal(GROUPS.recovery.ids.length, 3);
  assert.ok(searchPhysicsClips({ tag: 'getup' }).length >= 1);
  assert.ok(getPhysicsClip('tumble-fall').duration > 0.5);
  assert.ok(KNOCKBACK_PROFILES.launch.vy < -500);
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'}  ${r.name}`);
if (failed.length) { for (const f of failed) console.error(`- ${f.name}\n  ${f.error?.stack || f.error}`); process.exit(1); }
console.log(`\n${results.length} checks passed (StickFigure-Physics)`);
