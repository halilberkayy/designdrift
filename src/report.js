// Static HTML report. Images sit next to index.html; all dynamic text goes through textContent.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const CSS = `
:root{--bg:#eceef2;--surface:#f8f9fb;--ink:#1a1f29;--muted:#5a6271;--line:#d5d9e0;--drift:#d81b58;--alt:#1466d8;--ok:#1f7a4d;
  --r:10px;--font:ui-sans-serif, -apple-system, 'Segoe UI', system-ui, sans-serif}
@media (prefers-color-scheme: dark){:root{--bg:#14171d;--surface:#1c2028;--ink:#e6e9ef;--muted:#99a1b0;--line:#2c323d}}
*{box-sizing:border-box;margin:0}
[hidden]{display:none!important}
body{font:15px/1.5 var(--font);background:var(--bg);color:var(--ink);display:grid;grid-template-columns:320px 1fr;min-height:100vh}
aside{background:var(--surface);border-right:1px solid var(--line);padding:22px 20px;display:flex;flex-direction:column;gap:18px;position:sticky;top:0;height:100vh;overflow:auto}
h1{font-size:17px;font-weight:650}
.score{display:flex;align-items:baseline;gap:10px}
.score b{font-size:44px;line-height:1;font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.score span{color:var(--muted)}
.verdict{font-weight:600}
.verdict.pass{color:var(--ok)} .verdict.fail{color:var(--drift)}
.meta{color:var(--muted);font-size:13px;display:grid;gap:4px}
.notes{font-size:13px;display:grid;gap:8px;padding-left:16px}
.regions{list-style:none;padding:0;display:grid;gap:2px}
.regions button{all:unset;box-sizing:border-box;display:grid;grid-template-columns:28px 1fr auto;gap:8px;width:100%;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:14px}
.regions button:hover,.regions button[aria-pressed="true"]{background:color-mix(in srgb, var(--drift) 10%, transparent)}
.regions button:focus-visible{outline:2px solid var(--drift);outline-offset:1px}
.regions .n{font-weight:700;color:var(--drift);font-variant-numeric:tabular-nums}
.regions .px{color:var(--muted);font-variant-numeric:tabular-nums}
h2{font-size:13px;font-weight:650;color:var(--muted)}
main{padding:18px 24px 40px;min-width:0}
.bar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:16px;position:sticky;top:0;z-index:5;background:var(--bg);padding:6px 0}
.seg{display:inline-flex;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:3px}
.seg button{font:inherit;font-size:14px;border:0;background:transparent;color:var(--ink);padding:6px 14px;border-radius:999px;cursor:pointer}
.seg button[aria-pressed="true"]{background:var(--ink);color:var(--surface)}
.seg button:focus-visible{outline:2px solid var(--drift);outline-offset:2px}
label.ctl{display:inline-flex;gap:8px;align-items:center;font-size:14px;color:var(--muted)}
input[type=range]{accent-color:var(--drift);width:180px}
.legend{display:flex;gap:14px;font-size:13px;color:var(--muted)} .legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
.view{position:relative;margin:0 auto;background-image:conic-gradient(#0000000d 25%, transparent 0 50%, #0000000d 0 75%, transparent 0);background-size:16px 16px;box-shadow:0 1px 0 var(--line), 0 10px 30px rgb(20 24 31 / .08)}
.view img{display:block;width:100%;height:auto;user-select:none;-webkit-user-drag:none}
.layer{position:absolute;inset:0}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.pair figure{display:grid;gap:6px} .pair figcaption{font-size:13px;color:var(--muted)}
.box{position:absolute;border:2px solid var(--drift);border-radius:3px;pointer-events:none;transition:box-shadow .2s}
.box.on{box-shadow:0 0 0 4px color-mix(in srgb, var(--drift) 30%, transparent), 0 0 0 9999px rgb(20 24 31 / .35)}
.box span{position:absolute;top:-1px;left:-1px;transform:translateY(-100%);background:var(--drift);color:#fff;font-size:11px;font-weight:700;padding:1px 5px;border-radius:3px 3px 3px 0}
.divider{position:absolute;top:0;bottom:0;width:2px;background:var(--drift);pointer-events:none}
.zoom-fit .view{max-width:min(100%, var(--w))}
.zoom-1 .view{width:var(--w)} .zoom-1 main{overflow-x:auto}
@media (max-width:900px){body{grid-template-columns:1fr} aside{position:static;height:auto;border-right:0;border-bottom:1px solid var(--line)}}
@media (prefers-reduced-motion: reduce){.box{transition:none}}
`;

const CLIENT = `
const R = JSON.parse(document.getElementById('data').textContent);
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v); } for (const k of [].concat(kids)) if (k) e.append(k); return e; };
const pct = (v, total) => (v / total * 100) + '%';
const stage = $('#stage');
let mode = 'slider', active = null, split = 50, onion = 50;

function boxes() {
  return R.regions.map((r) => el('div', { class: 'box' + (active === r.id ? ' on' : ''), 'data-id': r.id, style: 'left:' + pct(r.x, R.width) + ';top:' + pct(r.y, R.height) + ';width:' + pct(r.w, R.width) + ';height:' + pct(r.h, R.height) }, el('span', { text: String(r.id) })));
}
function view(kids, extra) { const v = el('div', { class: 'view' }, kids); v.append(...boxes()); if (extra) v.append(extra); return v; }

function render() {
  stage.replaceChildren();
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  $('#ctl-split').hidden = mode !== 'slider';
  $('#ctl-onion').hidden = mode !== 'onion';
  $('#legend').hidden = mode !== 'diff';
  const img = (src, alt, style) => el('img', { src, alt, ...(style ? { style } : {}) });
  if (mode === 'side') {
    stage.append(el('div', { class: 'pair' }, [
      el('figure', {}, [el('figcaption', { text: 'Design' }), view([img('design.png', 'Design')])]),
      el('figure', {}, [el('figcaption', { text: 'Actual' }), view([img('actual.png', 'Actual')])]),
    ]));
  } else if (mode === 'slider') {
    const top = el('div', { class: 'layer', style: 'clip-path:inset(0 ' + (100 - split) + '% 0 0)' }, img('design.png', 'Design'));
    stage.append(view([img('actual.png', 'Actual'), top], el('div', { class: 'divider', style: 'left:' + split + '%' })));
  } else if (mode === 'onion') {
    stage.append(view([img('design.png', 'Design'), el('div', { class: 'layer', style: 'opacity:' + onion / 100 }, img('actual.png', 'Actual'))]));
  } else {
    stage.append(view([img('diff.png', 'Pixel difference')]));
  }
  if (active) stage.querySelector('.box.on')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; render(); }));
$('#split').addEventListener('input', (e) => { split = Number(e.target.value); render(); });
$('#onion').addEventListener('input', (e) => { onion = Number(e.target.value); render(); });
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
  document.body.classList.toggle('zoom-1', b.dataset.zoom === '1'); document.body.classList.toggle('zoom-fit', b.dataset.zoom !== '1');
  document.querySelectorAll('[data-zoom]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
}));
document.documentElement.style.setProperty('--w', R.width + 'px');

const list = $('#regions');
for (const r of R.regions) {
  const btn = el('button', { type: 'button', 'aria-pressed': 'false' }, [el('span', { class: 'n', text: '#' + r.id }), el('span', { text: r.w + '×' + r.h + ' at ' + r.x + ',' + r.y }), el('span', { class: 'px', text: r.pixels.toLocaleString('en-US') + ' px' })]);
  btn.addEventListener('click', () => { active = active === r.id ? null : r.id; list.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String(R.regions[i].id === active))); render(); });
  list.append(el('li', {}, btn));
}
if (!R.regions.length) list.append(el('li', { class: 'meta', text: 'No differing regions.' }));
document.addEventListener('keydown', (e) => { const keys = { 1: 'side', 2: 'slider', 3: 'onion', 4: 'diff' }; if (keys[e.key] && e.target.tagName !== 'INPUT') { mode = keys[e.key]; render(); } });
render();
`;

export function renderReport(result, { design, actual, failAbove, threshold }) {
  const fail = failAbove != null && result.mismatch > failAbove;
  const verdict = failAbove == null ? 'No pass/fail limit set' : fail ? `Over the ${failAbove}% limit` : `Within the ${failAbove}% limit`;
  const data = { width: result.width, height: result.height, regions: result.regions };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(`${result.mismatch}% drift · Designdrift`)}</title>
<style>${CSS}</style>
</head>
<body class="zoom-fit">
<aside>
  <h1>Designdrift report</h1>
  <div class="score"><b>${result.mismatch}%</b><span>of pixels differ</span></div>
  <div class="verdict ${failAbove == null ? '' : fail ? 'fail' : 'pass'}">${esc(verdict)}</div>
  <div class="meta">
    <div>Design: ${esc(design)} (${result.design.width}×${result.design.height})</div>
    <div>Actual: ${esc(actual)} (${result.actual.width}×${result.actual.height})</div>
    <div>${result.diffPixels.toLocaleString('en-US')} differing pixels · color threshold ${threshold}</div>
    ${result.ignore.length ? `<div>${result.ignore.length} ignored ${result.ignore.length === 1 ? 'region' : 'regions'}</div>` : ''}
  </div>
  ${result.notes.length ? `<ul class="notes">${result.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
  <h2>Regions, largest first</h2>
  <ul class="regions" id="regions"></ul>
</aside>
<main>
  <div class="bar">
    <div class="seg" role="group" aria-label="View">
      <button data-mode="side">Side by side</button><button data-mode="slider">Slider</button><button data-mode="onion">Onion skin</button><button data-mode="diff">Diff</button>
    </div>
    <div class="seg" role="group" aria-label="Zoom"><button data-zoom="fit" aria-pressed="true">Fit</button><button data-zoom="1" aria-pressed="false">100%</button></div>
    <label class="ctl" id="ctl-split">Design ◀ ▶ Actual <input id="split" type="range" min="0" max="100" value="50"></label>
    <label class="ctl" id="ctl-onion" hidden>Actual opacity <input id="onion" type="range" min="0" max="100" value="50"></label>
    <div class="legend" id="legend" hidden><span><i style="background:#e61e5a"></i>differs</span><span><i style="background:#146ee6"></i>darker in actual</span><span><i style="background:#fabe28"></i>anti-aliasing</span></div>
  </div>
  <div id="stage"></div>
</main>
<script type="application/json" id="data">${safeJson(data)}</script>
<script>${CLIENT}</script>
</body>
</html>
`;
}
