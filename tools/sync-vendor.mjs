#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copies the built engine bundle into vendor/ so this repository stays
// dependency-free and pins an exact engine revision.

import { copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, '../StickFigure-Animation-Engine/dist/stickfigure-engine.mjs');
const target = resolve(root, 'vendor/stickfigure-engine.mjs');

if (!existsSync(source)) {
  console.error('Engine bundle not found at', source);
  console.error('Build it first: (cd ../StickFigure-Animation-Engine && npm run build)');
  process.exit(1);
}
copyFileSync(source, target);
console.log('synced vendor/stickfigure-engine.mjs from the animation engine bundle');
