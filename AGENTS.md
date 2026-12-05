<!-- groundfile:start hash=375ab8d03d13 -->
# designdrift

Compare your Figma design with the real app. Designdrift is a free, open source visual testing CLI for design QA: give it a Figma frame or mockup and a screenshot or live URL, and get a visual diff report with numbered drift regions.

## Stack

- Languages: JavaScript (100%)
- Runtime and frameworks: Node.js
- Package manager: pnpm. Use it for every install; do not mix package managers.

## Commands

Run these from the repository root.

| Task | Command |
| --- | --- |
| Install dependencies | `pnpm install` |
| Run tests | `pnpm test` |

Before you call a change done, run `pnpm test` and make sure it passes.

## Project layout

- `.github/`: CI workflows and GitHub config (6 files).
- `assets/`: images, fonts and other assets (1 file).
- `bin/` (1 file).
- `docs/`: documentation (19 files).
- `examples/`: usage examples (5 files).
- `src/`: source code (3 files).
- `test/`: tests (1 file).

## Conventions

- ES modules (`"type": "module"`)
- Node.js >=22
- Keep `CHANGELOG.md` updated for user-facing changes
- Match the style of the surrounding code before introducing a new pattern.

## Tests

- 1 test file, following `*.test.js`.
- Add or update tests next to the code you change, using the same pattern.

## CI

- GitHub Actions (`.github/workflows/ci.yml`).
- CI runs: `pnpm install --frozen-lockfile`, `pnpm test`. Run the same locally before pushing.

## Do not edit by hand

- Lockfiles (`pnpm-lock.yaml`): change them through the package manager

## Git

- Default branch: `main`. Work on a branch; do not push to it directly unless asked.
<!-- groundfile:end -->

## Notes for agents

<!-- Write what only a human knows here: gotchas, decisions, owners, things that look wrong but are on purpose.
     Groundfile never touches text outside its markers. -->
