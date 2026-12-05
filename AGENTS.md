<!-- groundfile:start hash=c47cdc86272a -->
# designdrift

The design said 12px radius and 44px headings. The build shipped 4px and 40px, and nobody noticed until the designer did. Designdrift puts the design and the real app on top of each other and shows you exactly where they drifted apart.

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

- `.github/`: CI workflows and GitHub config (1 file).
- `bin/` (1 file).
- `docs/`: documentation (2 files).
- `examples/`: usage examples (4 files).
- `src/`: source code (3 files).
- `test/`: tests (1 file).

## Conventions

- ES modules (`"type": "module"`)
- Node.js >=22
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
