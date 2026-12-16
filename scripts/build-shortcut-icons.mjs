#!/usr/bin/env node
/**
 * Build the PNG icons of the home-screen shortcuts (manifest `shortcuts`,
 * see vite.config.js) from Font Awesome Free glyphs, in the AA icon colours.
 *
 * For each shortcut it writes public/shortcuts/<name>.png: one opaque, full
 * bleed square with the glyph in the maskable safe zone, so it survives any
 * launcher mask. Android only accepts raster icons for shortcuts, hence PNG.
 * A single fully opaque `any` icon is what launchers render most reliably
 * (transparent corners and extra maskable variants showed grey squares on a
 * Samsung One UI launcher).
 *
 * Usage:  node scripts/build-shortcut-icons.mjs
 * Requires Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GLYPHS = join(ROOT, 'node_modules/@fortawesome/fontawesome-free/svgs/solid');
const OUT = join(ROOT, 'public/shortcuts');

const SIZE = 192;
const BACKGROUND = '#1a2423';
const FOREGROUND = '#faeab1';

/** name → Font Awesome solid icon (same icons as the moods in the app). */
const SHORTCUTS = {
  resume: 'rotate-left',
  focus: 'brain',
  sleep: 'moon',
  forest: 'tree',
};

function tileSvg(icon) {
  const source = readFileSync(join(GLYPHS, `${icon}.svg`), 'utf8');
  const [, , , w, h] = source.match(/viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/).map(Number);
  const path = source.match(/<path d="([^"]+)"/)[1];
  // Launchers may crop to a circle of 80% → keep the glyph well inside it.
  const box = SIZE * 0.46;
  const scale = box / Math.max(w, h);
  const x = (SIZE - w * scale) / 2;
  const y = (SIZE - h * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <rect width="${SIZE}" height="${SIZE}" fill="${BACKGROUND}"/>
  <path transform="translate(${x} ${y}) scale(${scale})" fill="${FOREGROUND}" d="${path}"/>
</svg>`;
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
for (const [name, icon] of Object.entries(SHORTCUTS)) {
  await page.setContent(
    `<html><body style="margin:0;background:${BACKGROUND}">${tileSvg(icon)}</body></html>`
  );
  // Opaque PNG (no alpha needed: the tile fills the whole square).
  const png = await page.locator('svg').screenshot({ omitBackground: false });
  const file = join(OUT, `${name}.png`);
  writeFileSync(file, png);
  console.log('wrote', file);
}
await browser.close();
