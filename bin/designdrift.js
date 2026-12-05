#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';
import { load, kindOf } from '../src/sources.js';
import { compare, parseRegion } from '../src/compare.js';
import { renderReport } from '../src/report.js';

const HELP = `designdrift: find where your built app drifts from the design.

Usage
  npx designdrift <design> <actual> [options]

  design / actual can be:
    a local image        design.png, shot.jpg, ...
    an image URL         https://example.com/mock.png
    a web page URL       https://localhost:3000/pricing   (captured with Playwright)
    a Figma frame link   https://www.figma.com/design/KEY/Name?node-id=12-34   (needs FIGMA_TOKEN)

Options
  --out <dir>          report folder (default: designdrift-report)
  --threshold <0..1>   color difference that counts as a change (default: 0.1, lower is stricter)
  --fail-above <pct>   exit with code 1 when more than this % of pixels differ (for CI)
  --ignore <x,y,w,h>   skip a region in design pixels; repeat for more (clocks, avatars, ads)
  --fit <width|none>   scale the actual image to the design's width (default: width)
  --include-aa         count anti-aliased pixels as differences
  --viewport <WxH>     browser size for web pages (default: the design's size)
  --scale <n>          device scale factor for page captures and Figma exports (default: 1)
  --selector <css>     capture only this element of the page
  --json               print the result as JSON
  --open               open the report when done
  -h, --help           show this help
  -v, --version        show the version
`;

function openFile(file) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open';
  spawn(cmd, [file], { stdio: 'ignore', detached: true }).unref();
}

const label = (input) => (kindOf(input) === 'file' ? path.basename(input) : input.replace(/[?#].*$/, ''));

async function main() {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string', default: 'designdrift-report' }, threshold: { type: 'string', default: '0.1' },
      'fail-above': { type: 'string' }, ignore: { type: 'string', multiple: true, default: [] }, fit: { type: 'string', default: 'width' },
      'include-aa': { type: 'boolean' }, viewport: { type: 'string' }, scale: { type: 'string', default: '1' }, selector: { type: 'string' },
      json: { type: 'boolean' }, open: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    },
  });
  if (v.help) return void process.stdout.write(HELP);
  if (v.version) return void console.log(JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')).version);
  if (positionals.length !== 2) throw new Error('Give exactly two inputs: <design> <actual>. See --help.');

  const threshold = Number(v.threshold);
  if (!(threshold >= 0 && threshold <= 1)) throw new Error('--threshold must be between 0 and 1');
  const failAbove = v['fail-above'] != null ? Number(v['fail-above']) : null;
  if (failAbove != null && !(failAbove >= 0)) throw new Error('--fail-above must be a percentage, e.g. 0.5');
  if (!['width', 'none'].includes(v.fit)) throw new Error('--fit must be "width" or "none"');
  const scale = Number(v.scale);
  if (!(scale > 0 && scale <= 4)) throw new Error('--scale must be between 0 and 4');
  const ignore = v.ignore.map(parseRegion);

  const [designIn, actualIn] = positionals;
  const log = (m) => !v.json && console.error(m);
  log(`Loading design: ${label(designIn)}`);
  const design = await load(designIn, { figmaScale: scale, capture: { scale } });

  let viewport;
  if (v.viewport) {
    const m = v.viewport.match(/^(\d+)x(\d+)$/);
    if (!m) throw new Error('--viewport expects WIDTHxHEIGHT, e.g. 1440x900');
    viewport = { width: Number(m[1]), height: Number(m[2]) };
  } else {
    const meta = await sharp(design.buffer).metadata();
    viewport = { width: Math.round(meta.width / scale), height: Math.round(meta.height / scale) };
  }
  log(`Loading actual: ${label(actualIn)}${kindOf(actualIn) === 'url' ? ` (viewport ${viewport.width}×${viewport.height})` : ''}`);
  const actual = await load(actualIn, { figmaScale: scale, capture: { ...viewport, scale, selector: v.selector } });

  const result = await compare(design.buffer, actual.buffer, { threshold, fit: v.fit, ignore, includeAA: v['include-aa'] });
  const out = path.resolve(v.out);
  await mkdir(out, { recursive: true });
  await Promise.all([
    writeFile(path.join(out, 'design.png'), result.images.design),
    writeFile(path.join(out, 'actual.png'), result.images.actual),
    writeFile(path.join(out, 'diff.png'), result.images.diff),
    writeFile(path.join(out, 'index.html'), renderReport(result, { design: label(designIn), actual: label(actualIn), failAbove, threshold })),
  ]);
  const { images, ...summary } = result;
  const json = { ...summary, failAbove, passed: failAbove == null ? null : result.mismatch <= failAbove, report: path.join(out, 'index.html') };
  // The file on disk stays portable: no absolute paths from this machine.
  await writeFile(path.join(out, 'result.json'), `${JSON.stringify({ ...json, report: 'index.html' }, null, 2)}\n`);

  if (v.json) process.stdout.write(`${JSON.stringify(json, null, 2)}\n`);
  else {
    console.log(`\n  ${result.mismatch}% of pixels differ (${result.diffPixels.toLocaleString('en-US')} px), ${result.regions.length} ${result.regions.length === 1 ? 'region' : 'regions'}`);
    for (const r of result.regions.slice(0, 5)) console.log(`    #${r.id}  ${r.w}×${r.h} at ${r.x},${r.y}  (${r.pixels.toLocaleString('en-US')} px)`);
    for (const n of result.notes) console.log(`  note: ${n}`);
    if (failAbove != null) console.log(`\n  ${json.passed ? 'PASS' : 'FAIL'}: limit is ${failAbove}%`);
    console.log(`\n  Report: ${json.report}\n`);
  }
  if (v.open) openFile(json.report);
  if (json.passed === false) process.exitCode = 1;
}

main().catch((e) => {
  console.error(`designdrift: ${e.message}`);
  process.exit(2);
});
