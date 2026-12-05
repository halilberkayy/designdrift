import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { compare, findRegions, parseRegion } from '../src/compare.js';
import { parseFigmaUrl, kindOf } from '../src/sources.js';

const bin = path.resolve(import.meta.dirname, '../bin/designdrift.js');

// A tiny "screen": header bar, a card and a button. Options move/recolor parts.
const screen = ({ width = 400, height = 300, buttonX = 40, buttonColor = '#2050d0', title = '#222' } = {}) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 400 300">
    <rect width="400" height="300" fill="#f4f5f7"/>
    <rect width="400" height="48" fill="${title}"/>
    <rect x="24" y="72" width="352" height="140" rx="10" fill="#ffffff"/>
    <rect x="${buttonX}" y="236" width="120" height="40" rx="8" fill="${buttonColor}"/>
  </svg>`)).png().toBuffer();

test('identical images have zero drift', async () => {
  const a = await screen();
  const r = await compare(a, a);
  assert.equal(r.diffPixels, 0);
  assert.equal(r.mismatch, 0);
  assert.deepEqual(r.regions, []);
});

test('a recolored button shows up as one region in the right place', async () => {
  const r = await compare(await screen(), await screen({ buttonColor: '#d02050' }));
  assert.ok(r.mismatch > 0);
  assert.equal(r.regions.length, 1);
  const [box] = r.regions;
  assert.ok(box.x <= 40 && box.x + box.w >= 160, `box covers the button: ${JSON.stringify(box)}`);
  assert.ok(box.y >= 224 && box.y + box.h <= 290);
});

test('a moved button shows its leading and trailing edges', async () => {
  const r = await compare(await screen(), await screen({ buttonX: 70 }));
  assert.equal(r.regions.length, 2);
  assert.ok(r.regions.every((b) => b.y >= 224 && b.y + b.h <= 290));
});

test('separate changes become separate regions', async () => {
  const r = await compare(await screen(), await screen({ buttonColor: '#d02050', title: '#555' }));
  assert.equal(r.regions.length, 2);
});

test('ignored regions do not count', async () => {
  const r = await compare(await screen(), await screen({ buttonColor: '#d02050' }), { ignore: [parseRegion('30,230,140,52')] });
  assert.equal(r.diffPixels, 0);
});

test('a 2x screenshot is scaled to the design width', async () => {
  const r = await compare(await screen(), await screen({ width: 800, height: 600 }));
  assert.equal(r.width, 400);
  assert.equal(r.height, 300);
  assert.ok(r.notes.some((n) => n.includes('scaled')));
  assert.ok(r.mismatch < 2, `resampling noise should stay small, got ${r.mismatch}%`);
});

test('different heights are padded and reported', async () => {
  const tall = await sharp(await screen()).extend({ bottom: 100, background: '#f4f5f7' }).png().toBuffer();
  const r = await compare(await screen(), tall);
  assert.equal(r.height, 400);
  assert.ok(r.notes.some((n) => n.startsWith('Heights differ')));
});

test('findRegions merges nearby pixels and splits distant ones', () => {
  const w = 100, h = 100, mask = new Uint8Array(w * h);
  mask[5 * w + 5] = 1; mask[5 * w + 14] = 1; // two cells apart: one region
  mask[90 * w + 90] = 1; // far away: second region
  const regions = findRegions(mask, w, h);
  assert.equal(regions.length, 2);
});

test('input parsing', () => {
  assert.deepEqual(parseFigmaUrl('https://www.figma.com/design/AbC123/My-File?node-id=12-34&t=x'), { fileKey: 'AbC123', nodeId: '12:34' });
  assert.equal(parseFigmaUrl('https://www.figma.com/design/AbC123/My-File'), null);
  assert.equal(kindOf('http://localhost:3000'), 'url');
  assert.equal(kindOf('shot.png'), 'file');
  assert.throws(() => parseRegion('1,2,3'), /Bad region/);
});

test('CLI writes a report and gates CI with --fail-above', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'designdrift-'));
  try {
    writeFileSync(path.join(dir, 'design.png'), await screen());
    writeFileSync(path.join(dir, 'actual.png'), await screen({ buttonColor: '#d02050' }));
    const out = path.join(dir, 'report');
    const args = [bin, path.join(dir, 'design.png'), path.join(dir, 'actual.png'), '--out', out, '--json'];
    const fail = spawnSync('node', [...args, '--fail-above', '0.1'], { encoding: 'utf8' });
    assert.equal(fail.status, 1, fail.stderr);
    const json = JSON.parse(fail.stdout);
    assert.equal(json.passed, false);
    assert.equal(json.regions.length, 1);
    assert.match(readFileSync(path.join(out, 'index.html'), 'utf8'), /Designdrift report/);
    assert.equal(spawnSync('node', [...args, '--fail-above', '50'], { encoding: 'utf8' }).status, 0);
    assert.equal(spawnSync('node', [bin, 'only-one.png'], { encoding: 'utf8' }).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
