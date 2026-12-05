// Core comparison: normalize two images to one canvas, diff them, and group the
// differences into regions a person can actually look at.
import sharp from 'sharp';
import pixelmatch from 'pixelmatch';

const raw = async (img) => {
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

const toPng = (data, width, height) => sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();

/** Parses "x,y,w,h" strings into rectangles. */
export function parseRegion(s) {
  const n = s.split(',').map((v) => Number(v.trim()));
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v) || v < 0)) throw new Error(`Bad region "${s}". Use x,y,width,height in design pixels.`);
  return { x: n[0], y: n[1], w: n[2], h: n[3] };
}

/**
 * Groups diff pixels into rectangles: mark grid cells that contain a difference,
 * join touching cells (8-neighbour flood fill after a one-cell dilation) and return boxes.
 */
export function findRegions(mask, width, height, { cell = 8, limit = 25 } = {}) {
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const counts = new Uint32Array(cols * rows);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / cell) * cols;
    for (let x = 0; x < width; x++) if (mask[y * width + x]) counts[row + Math.floor(x / cell)]++;
  }
  const seen = new Uint8Array(cols * rows);
  const regions = [];
  for (let start = 0; start < counts.length; start++) {
    if (!counts[start] || seen[start]) continue;
    let minC = cols, minR = rows, maxC = 0, maxR = 0, pixels = 0;
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop();
      const c = i % cols;
      const r = (i - c) / cols;
      pixels += counts[i];
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      // Look two cells out so differences separated by one clean cell still join.
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
          const j = nr * cols + nc;
          if (counts[j] && !seen[j]) {
            seen[j] = 1;
            stack.push(j);
          }
        }
      }
    }
    const x = minC * cell;
    const y = minR * cell;
    const w = Math.min(width, (maxC + 1) * cell) - x;
    const h = Math.min(height, (maxR + 1) * cell) - y;
    regions.push({ x, y, w, h, pixels, density: Math.round((pixels / (w * h)) * 1000) / 10 });
  }
  return regions.sort((a, b) => b.pixels - a.pixels).slice(0, limit).map((r, i) => ({ id: i + 1, ...r }));
}

/**
 * @param {Buffer} designBuf reference image (Figma export or screenshot)
 * @param {Buffer} actualBuf screenshot of the real app
 * @param {{threshold?: number, fit?: 'width'|'none', ignore?: Array<{x,y,w,h}>, includeAA?: boolean}} opts
 */
export async function compare(designBuf, actualBuf, opts = {}) {
  const { threshold = 0.1, fit = 'width', ignore = [], includeAA = false } = opts;
  const notes = [];
  const dMeta = await sharp(designBuf).metadata();
  const aMeta = await sharp(actualBuf).metadata();
  let actualImg = sharp(actualBuf);
  let aWidth = aMeta.width;
  let aHeight = aMeta.height;

  if (fit === 'width' && aWidth !== dMeta.width) {
    const ratio = dMeta.width / aWidth;
    notes.push(`Actual image was ${aWidth}px wide; scaled by ${ratio.toFixed(3)} to match the design's ${dMeta.width}px.`);
    aHeight = Math.round(aHeight * ratio);
    aWidth = dMeta.width;
    actualImg = sharp(await actualImg.resize({ width: aWidth, height: aHeight, fit: 'fill', kernel: 'lanczos3' }).png().toBuffer());
  }

  const width = Math.max(dMeta.width, aWidth);
  const height = Math.max(dMeta.height, aHeight);
  if (dMeta.height !== aHeight) notes.push(`Heights differ: design ${dMeta.height}px, actual ${aHeight}px. The shorter one is padded, so the extra area shows up as drift.`);
  if (fit === 'none' && dMeta.width !== aWidth) notes.push(`Widths differ: design ${dMeta.width}px, actual ${aWidth}px (fit: none).`);

  const pad = (img, w, h) => img.extend({ right: width - w, bottom: height - h, background: { r: 0, g: 0, b: 0, alpha: 0 } });
  const design = await raw(pad(sharp(designBuf), dMeta.width, dMeta.height));
  const actual = await raw(pad(actualImg, aWidth, aHeight));

  let ignoreMask;
  if (ignore.length) {
    ignoreMask = new Uint8Array(width * height);
    for (const r of ignore) {
      for (let y = Math.max(0, r.y); y < Math.min(height, r.y + r.h); y++) ignoreMask.fill(1, y * width + Math.max(0, r.x), y * width + Math.min(width, r.x + r.w));
    }
  }

  const common = { threshold, includeAA, ignoreMask };
  const maskOut = new Uint8Array(width * height * 4);
  const diffPixels = pixelmatch(design.data, actual.data, maskOut, width, height, { ...common, diffMask: true });
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = maskOut[i * 4 + 3] > 0 ? 1 : 0;

  const diffOut = new Uint8Array(width * height * 4);
  pixelmatch(design.data, actual.data, diffOut, width, height, { ...common, alpha: 0.18, diffColor: [230, 30, 90], diffColorAlt: [20, 110, 230], aaColor: [250, 190, 40] });

  const compared = width * height - (ignoreMask ? ignoreMask.reduce((s, v) => s + v, 0) : 0);
  return {
    width,
    height,
    design: { width: dMeta.width, height: dMeta.height },
    actual: { width: aMeta.width, height: aMeta.height },
    diffPixels,
    mismatch: compared ? Math.round((diffPixels / compared) * 10000) / 100 : 0,
    regions: findRegions(mask, width, height),
    notes,
    ignore,
    images: {
      design: await toPng(design.data, width, height),
      actual: await toPng(actual.data, width, height),
      diff: await toPng(Buffer.from(diffOut), width, height),
    },
  };
}
