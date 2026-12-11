# Contributing

Bug reports, ideas and pull requests are welcome. For a bigger change, please open an issue first so we can agree on the approach.

## Setup

Requires Node 22.18+ and pnpm (`corepack enable` picks the right version).

```sh
pnpm install
pnpm exec playwright install chromium   # once, for the end-to-end tests
pnpm dev                                # Chrome with the extension loaded, auto-reload
```

## Before you open a pull request

```sh
pnpm lint
pnpm format
pnpm typecheck
pnpm test
pnpm test:e2e
```

CI runs the same checks.

- UI strings live in `scripts/insertLocale.py`, not in `public/_locales/*/messages.json`. See [public/_locales/README.md](public/_locales/README.md).
- A new translation engine is a new folder in `src/translators/` with a `meta.ts` and an `index.ts`.
- [CLAUDE.md](CLAUDE.md) describes the architecture and conventions in detail (in Korean).

## Changesets

If users will notice your change, add a changeset:

```sh
pnpm changeset
```

Pick `patch` for a fix, `minor` for a feature or `major` for a breaking change, and write one sentence for users. Commit the file it creates in `.changeset/`. Changes that only touch tests, docs or tooling don't need one.

## Releases

For maintainers, see [docs/releasing.md](docs/releasing.md).
