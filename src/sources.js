// Turns an input spec (file path, image URL, web page URL or Figma link) into image bytes.
import { readFile } from 'node:fs/promises';

const FIGMA = /^https:\/\/(?:www\.)?figma\.com\/(?:file|design|proto)\/([A-Za-z0-9]+)\/[^?#]*\?(?:[^#]*&)?node-id=([0-9]+[-:][0-9]+)/;

export function parseFigmaUrl(input) {
  const m = input.match(FIGMA);
  return m ? { fileKey: m[1], nodeId: m[2].replace('-', ':') } : null;
}

export function kindOf(input) {
  if (parseFigmaUrl(input)) return 'figma';
  if (/^https?:\/\//i.test(input)) return 'url';
  return 'file';
}

async function fetchBuffer(url, headers = {}) {
  const res = await fetch(url, { headers, redirect: 'follow' });
  if (!res.ok) throw new Error(`GET ${new URL(url).origin}${new URL(url).pathname} answered ${res.status}`);
  return { buffer: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') || '' };
}

export async function fromFigma(input, { token = process.env.FIGMA_TOKEN, scale = 1 } = {}) {
  const { fileKey, nodeId } = parseFigmaUrl(input);
  if (!token) throw new Error('Figma links need a personal access token in the FIGMA_TOKEN environment variable (scope: file_content:read).');
  const api = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(nodeId)}&format=png&scale=${scale}`;
  const res = await fetch(api, { headers: { 'X-Figma-Token': token } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.err) throw new Error(`Figma API error (${res.status}): ${json.err || json.message || 'unknown error'}`);
  const url = json.images?.[nodeId];
  if (!url) throw new Error(`Figma did not render node ${nodeId}. Check the node-id in the link.`);
  return (await fetchBuffer(url)).buffer;
}

export async function capturePage(url, { width = 1440, height = 900, fullPage = true, scale = 1, waitMs = 500, selector } = {}) {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    throw new Error('Capturing a web page needs Playwright: npm i -D playwright && npx playwright install chromium');
  }
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    // Freeze animations and carets so two captures of the same page match.
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
    if (waitMs) await page.waitForTimeout(waitMs);
    if (selector) return await page.locator(selector).first().screenshot();
    return await page.screenshot({ fullPage });
  } finally {
    await browser.close();
  }
}

/** Loads any supported input. `capture` options are used when the input is a web page. */
export async function load(input, { figmaScale, capture } = {}) {
  const kind = kindOf(input);
  if (kind === 'figma') return { kind, buffer: await fromFigma(input, { scale: figmaScale }) };
  if (kind === 'url') {
    const head = await fetch(input, { method: 'HEAD', redirect: 'follow' }).catch(() => null);
    const type = head?.headers.get('content-type') || '';
    if (type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(input)) return { kind: 'image-url', buffer: (await fetchBuffer(input)).buffer };
    return { kind: 'page', buffer: await capturePage(input, capture) };
  }
  return { kind, buffer: await readFile(input) };
}
