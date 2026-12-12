# AGENTS

## Project Context

This repository contains the source for the **Occasional Prayers** website. It is a static site generated with Pelican + PageFind from Markdown content, templates, and small Python helpers.

## Working Agreements

- Treat Markdown content directories (for example `acna2019/`, `tec1979/`, `parish-*`) as canonical source content.
- Treat `_build_pelican/` as generated output; do not manually edit generated HTML unless explicitly requested.
- Keep edits focused and minimal for the task at hand.
- Preserve front matter structure in Markdown files.

## Pull Requests and Publishing

- Start new work on a topic branch from the latest `origin/master`. Preserve any existing local work. Never push directly to `master`.
- Follow [Contributing changes](README.md#contributing-changes). Run relevant tests locally and use `make test-all` for full verification.
- Target `master` with a pull request. Keep the branch up to date and wait for **Verify build and migration checks** to pass. No reviewer approval is required.
- Merging triggers verification and production publishing. When handling a release, confirm the `master` run of **Publish Site** passes deployment and smoke checks. Manual production runs are restricted to `master`.

## Python Code Standards

- Python helper code lives primarily in `_python/` and `scripts/`.
- Use **Black** as the Python formatting/linting standard.
- Run Black on Python changes before finishing:
  - `.venv-pelican/bin/python -m black _python scripts tests`
  - `.venv-pelican/bin/python -m black --check _python scripts tests`

## Useful Commands

- Build: `make build` or `make build-pelican-search`
- Serve locally: `make serve` or `make serve-pelican`
- Test: `make test`
