# Designdrift

[![Designdrift: see where the build drifted from the design](docs/social-preview.png)](https://halilberkayy.github.io/designdrift/)

[![CI](https://github.com/halilberkayy/designdrift/actions/workflows/ci.yml/badge.svg)](https://github.com/halilberkayy/designdrift/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) ![Node.js 22+](https://img.shields.io/badge/node-%3E%3D22-339933.svg)

**Compare your Figma design with the real app.** Designdrift is a free, open source visual testing CLI for design QA: give it a Figma frame or mockup and a screenshot or live URL, and get a visual diff report with numbered drift regions. Website and live report: [halilberkayy.github.io/designdrift](https://halilberkayy.github.io/designdrift/).

The design said 12px radius and 44px headings. The build shipped 4px and 40px, and nobody noticed until the designer did. Designdrift puts the design and the real app on top of each other and shows you exactly where they drifted apart.

Free, open source, runs on your machine. Give it a Figma frame or a reference screenshot, and a screenshot or a live URL of your app.

## Try it

```sh
# two images
npx github:halilberkayy/designdrift design.png screenshot.png --open

# a Figma frame against your local dev server (captured with Playwright)
FIGMA_TOKEN=... npx github:halilberkayy/designdrift \
  "https://www.figma.com/design/AbC123/App?node-id=12-34" \
  http://localhost:3000/pricing --scale 2 --open
```

```
  3.82% of pixels differ (30,315 px), 14 regions
    #1  1200×13 at 0,648  (9,600 px)
    #2  384×136 at 40,128  (7,906 px)
    #3  144×64 at 824,520  (3,170 px)
    ...
  note: Heights differ: design 661px, actual 653px. The shorter one is padded, so the extra area shows up as drift.

  Report: designdrift-report/index.html
```

## The report

![Designdrift report in diff mode, with numbered regions where the built page differs from the design](docs/report-diff.png)

A static folder (`index.html`, `design.png`, `actual.png`, `diff.png`, `result.json`) you can open locally, upload as a CI artifact or drop on any static host.

- **Slider**: drag between design and build.
- **Onion skin**: fade the build over the design.
- **Side by side**: the two next to each other.
- **Diff**: changed pixels in red, pixels that got darker in blue, anti-aliasing in yellow.
- **Regions**: changes grouped into numbered boxes, largest first. Click one to spotlight it.

Keys 1 to 4 switch views. Fit or 100% zoom. Dark mode follows your system.

![Slider view of the same report](docs/report-slider.png)

## Inputs

| Input | Example | Notes |
| --- | --- | --- |
| Local image | `design.png`, `shot.jpg`, `.webp` | anything [sharp](https://sharp.pixelplumbing.com) reads |
| Image URL | `https://cdn.example.com/mock.png` | downloaded as is |
| Web page | `http://localhost:3000/pricing` | captured with Playwright at the design's size, animations frozen, fonts loaded |
| Figma frame | `https://www.figma.com/design/<key>/...?node-id=12-34` | exported through the Figma REST API, needs `FIGMA_TOKEN` |

For Figma, create a personal access token with the `file_content:read` scope and pass it as the `FIGMA_TOKEN` environment variable. Right-click a frame, choose *Copy link to selection*, and use that link.

Web page capture needs Playwright, which is an optional dependency:

```sh
npm i -D playwright && npx playwright install chromium
```

## Making the comparison fair

- **Different widths**: by default the build is scaled to the design's width (`--fit width`). A 2x retina screenshot against a 1x design just works.
- **Retina exports**: `--scale 2` exports Figma at 2x and captures the page at device scale 2, so both sides have the same pixel density.
- **Different heights**: the shorter image is padded, and the report says so. A page that grew 200px is drift too.
- **Things that always change**: clocks, avatars, ads, carousels. Skip them with `--ignore x,y,w,h` in design pixels. Repeat it for more regions.
- **Noise**: `--threshold` (0 to 1, default 0.1) sets how different a color must be to count. Anti-aliased edges are ignored unless you pass `--include-aa`.
- **One component**: `--selector ".pricing-card"` captures just that element.

## In CI

```yaml
- run: npx playwright install --with-deps chromium
- run: npx github:halilberkayy/designdrift docs/design/pricing.png http://localhost:3000/pricing --fail-above 1
- uses: actions/upload-artifact@v7
  if: always()
  with:
    name: designdrift-report
    path: designdrift-report
```

Exit codes: `0` passed (or no limit set), `1` drift above `--fail-above`, `2` the run itself failed. `--json` prints the full result including every region.

## Options

```
npx github:halilberkayy/designdrift <design> <actual> [options]

  --out <dir>          report folder (default: designdrift-report)
  --threshold <0..1>   color difference that counts (default: 0.1)
  --fail-above <pct>   exit 1 when more than this % of pixels differ
  --ignore <x,y,w,h>   skip a region (repeatable)
  --fit <width|none>   scale the actual image to the design's width (default: width)
  --include-aa         count anti-aliased pixels as differences
  --viewport <WxH>     browser size for web pages (default: the design's size)
  --scale <n>          device scale for page capture and Figma export (default: 1)
  --selector <css>     capture one element instead of the page
  --json               print the result as JSON
  --open               open the report when done
```

## Use it from code

```js
import { compare } from 'designdrift';

const result = await compare(designPngBuffer, screenshotBuffer, { threshold: 0.1 });
console.log(result.mismatch, result.regions); // % of pixels, [{ id, x, y, w, h, pixels }]
```

## Try the example

`examples/pricing` has a design page and a "built" version with four small mistakes (button radius, button padding, heading size, one price). Serve the folder and compare:

```sh
npx serve examples/pricing &
npx github:halilberkayy/designdrift examples/pricing/design.png http://localhost:3000/built.html --open
```

## FAQ

**How is this different from Percy, Chromatic or Playwright snapshot tests?**
Those compare a page with its own earlier screenshots to catch regressions. Designdrift compares the page with the design it was built from, to catch places where it never matched. It runs locally, needs no account and keeps no baseline history.

**Can it compare a Figma design with my website?**
Yes. Copy the frame's link, set a Figma personal access token as `FIGMA_TOKEN`, and pass the link and your page URL. The page is captured at the frame's size.

**Does it work with Sketch, Penpot, Adobe XD or a designer's screenshot?**
Yes. Any exported image works as the design side.

**Is it pixel perfect or does it allow tolerance?**
Both. The default color threshold ignores tiny rendering differences and anti-aliasing. Lower `--threshold` for stricter checks, or use `--fail-above` to allow a small percentage before CI fails.

## Built on

[pixelmatch](https://github.com/mapbox/pixelmatch) for the pixel comparison, [sharp](https://github.com/lovell/sharp) for decoding and resizing, [Playwright](https://playwright.dev) for page capture.

## Requirements

Node.js 22 or newer.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and report security problems privately as described in [SECURITY.md](SECURITY.md).

## License

MIT
