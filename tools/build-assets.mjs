#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Builds animations/, assets/ and manifest.json from the physics clip library.

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bakeLibrary } from './bake-lib.mjs';
import { ENTRIES, CLIPS, GROUPS, PHYSICS_CLIPS } from '../src/library.js';
import { validateClip, validateManifest, summarizeManifest } from '../vendor/stickfigure-engine.mjs';

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let failed = false;
for (const entry of PHYSICS_CLIPS) {
  const check = validateClip(entry.clip.toJSON());
  if (!check.ok) {
    failed = true;
    console.error(`invalid clip ${entry.id}: ${check.errors.join('; ')}`);
  }
}
if (failed) process.exit(1);

const manifest = await bakeLibrary({
  entries: ENTRIES,
  clips: CLIPS,
  groups: GROUPS,
  outDir,
  manifest: {
    repository: {
      name: 'StickFigure-Physics',
      description: 'Ragdoll, joint, collision, knockback, momentum, gravity, balance, fall, recovery and environmental reaction systems for stick-figure games, with verlet physics and matching animation clips.',
      url: 'https://github.com/GmasterPo/StickFigure-Physics',
      keywords: ['stick-figure', 'ragdoll', 'verlet', 'physics', 'knockback', 'balance', 'canvas', 'javascript'],
    },
    license: 'MIT',
    skeleton: 'stick-humanoid',
    engine: {
      name: 'StickFigure-Animation-Engine',
      version: '^1.0.0',
      url: 'https://github.com/GmasterPo/StickFigure-Animation-Engine',
    },
    attribution: 'Original procedural animation and physics authored for the StickFigure Animation Ecosystem. MIT licensed.',
    relatedRepositories: [
      { name: 'StickFigure-Animation-Engine', role: 'runtime, rig, renderers, state machine' },
      { name: 'StickFigure-Combat', role: 'strikes, hitboxes, knockdowns and KO' },
      { name: 'StickFigure-Movement', role: 'locomotion and platforming controller' },
    ],
    bake: { fps: 20, cell: 128, scale: 0.7, originX: 64, originY: 82 },
  },
});

const check = validateManifest(manifest);
if (!check.ok) {
  for (const error of check.errors) console.error(` - ${error}`);
  process.exit(1);
}
for (const warning of check.warnings) console.warn(`warning: ${warning}`);

const summary = summarizeManifest(manifest);
console.log(`StickFigure-Physics: ${summary.count} clips, ${summary.totalDuration}s of animation`);
console.log(`  actions: ${Object.entries(summary.byAction).map(([k, v]) => `${k}=${v}`).join(', ')}`);
console.log(`  atlases: ${Object.keys(manifest.atlases).join(', ')}`);
