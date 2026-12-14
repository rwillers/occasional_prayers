# Occasional Prayers

Occasional Prayers is a static website that collects prayers from the *Book of Common Prayer*, the Anglican tradition, and the broader Church in an indexed, searchable format.

The site is built with [Pelican](https://getpelican.com/) and [PageFind](https://pagefind.app/) from Markdown content and templates in this repository.

The Urubu -> Pelican + PageFind migration was completed on 2026-02-15.

## Project Structure

- `_python/`: small Python helpers and custom template filters used by the build.
- `css/`, `js/`, `images/`: static assets.
- Prayer/content directories (for example `acna2019/`, `tec1979/`, `parish-year/`): Markdown source files.
- `_build_pelican/`: generated output from Pelican.
- `migration/`: migration artifacts, reports, and taxonomy decision records.

## Editing prayer text

- Write a personal name as `*N.*`, an optional name as `\[*N.*\]`, and two names as `*N.* and *N.*`. The reader replaces the entire emphasized token with “Name”. Keep sentence punctuation outside it, as in `*N.*. Relieve`.
- Use `…` for a place, institution, object or other open blank. Markdown can interpret underscores as emphasis. Preserve pauses and abbreviated quotations.
- For a single person, emphasize each applicable `*he*`, `*him*`, `*his*`, `*himself*`, `*brother*` or `*son*` separately. Check both settings in context. Leave references to Christ and other people unmarked.
- Follow the collection’s practice for Amen. In ACNA 2019 use `**Amen.**`. Preserve historical spellings.

## Local Development

### Prerequisites

- Python 3.12
- Node.js (for PageFind indexing)

### Common Commands

- Build the site (recommended):
  - `make build-pelican-search`
- Serve locally (Pelican):
  - `make serve-pelican`
  - or `.venv-pelican/bin/python -m pelican --listen --autoreload -s pelicanconf.py -o _build_pelican`
- Build with Pelican (without PageFind):
  - `make build-pelican`
  - or `.venv-pelican/bin/python -m pelican -s pelicanconf.py -o _build_pelican && touch _build_pelican/.nojekyll`
- Fast Pelican smoke build:
  - `make build-pelican-smoke`
  - or `.venv-pelican/bin/python -m pelican -s pelicanconf_smoke.py -o _build_pelican_smoke && touch _build_pelican_smoke/.nojekyll`
- Generate redirects from `migration/redirects.csv`:
  - `make build-redirects`
  - or `.venv-pelican/bin/python scripts/generate_redirects.py --csv migration/redirects.csv --site _build_pelican --report migration/redirect_report.txt`
- Build PageFind index:
  - `make build-pagefind`
  - or `npx --yes pagefind@1.6.0 --site _build_pelican --output-subdir pagefind --exclude-selectors "header,footer,#pronouns,.tags,script,style"`
- Build Pelican, Pagefind and the offline library in sequence:
  - `make build-pelican-search`
- Check author search, package integrity and offline behavior (also runs during a full build):
  - `make test-search`
- Run the Python and calendar tests:
  - `make test`
- Run full verification suite (tests + build + redirects + readiness):
  - `make test-all`
- Run metadata audit:
  - `make audit-metadata`
  - or `.venv-pelican/bin/python scripts/audit_metadata.py`
- Build taxonomy inventory and mapping templates:
  - `make taxonomy-inventory`
  - or `.venv-pelican/bin/python scripts/build_taxonomy_inventory.py`
- Build proposed taxonomy mapping decisions (Phase 2.5 draft):
  - `make taxonomy-proposals`
  - or `.venv-pelican/bin/python scripts/propose_taxonomy_mappings.py`
- Finalize approved taxonomy mappings (apply merge decisions):
  - `make taxonomy-finalize`
  - or `.venv-pelican/bin/python scripts/finalize_taxonomy_mappings.py`
- Build "extreme" topical taxonomy proposal (ACNA topical + seasons + Other Feasts):
  - `make taxonomy-extreme-proposal`
  - or `.venv-pelican/bin/python scripts/propose_extreme_topical_taxonomy.py`
- Finalize "extreme option 2" (core + 4 structural fallback tags):
  - `make taxonomy-extreme-option2`
  - or `.venv-pelican/bin/python scripts/finalize_extreme_option2.py`
- Apply "extreme option 2" tags to markdown source:
  - `make taxonomy-apply-option2`
  - or `.venv-pelican/bin/python scripts/apply_option2_taxonomy.py`
- Generate deployment readiness report:
  - `make cutover-readiness`
  - or `.venv-pelican/bin/python scripts/cutover_readiness.py`

## Offline access

Run `make build` and serve the complete output with
`python3 -m http.server --bind 127.0.0.1 --directory _build_pelican 8000`.
Use a fresh browser profile at `http://localhost:8000/offline.html`. Service
workers require HTTPS or a local origin. The Pelican-only preview omits the
search index and offline package.

The build packs the static pages, assets and Pagefind files into
`library.bin`. Its compressed SHA-256 digest in `library.json` identifies the
edition. The worker verifies and expands the package before replacing a single
Cache Storage entry. To preview source changes after downloading, rebuild and
choose **Check for updates** or **Remove download**.

For a device check, install from HTTPS, open the icon while online and wait for
confirmation. In airplane mode reopen the app, search for Willers, follow a
result and open the daily collect. Reconnect and verify that updates work.
Removing the download should keep Saved Prayers and suppress automatic downloads
on later launches.

## Contributing changes

All changes to `master`, including prayer edits and documentation, go through a pull request. The [branch ruleset](https://github.com/rwillers/occasional_prayers/rules/29337895) applies to administrators too. It blocks direct pushes, force pushes and deletion of `master`.

1. Start from the latest remote branch with `git fetch origin` and `git switch -c my-change origin/master`. Replace `my-change` with a descriptive name.
2. Make and review your edits. Run `make test-all` for the full local verification suite. Commit the intended files and push with `git push -u origin HEAD`.
3. Open a pull request targeting `master` on GitHub or with `gh pr create --base master`.
4. Wait for **Verify build and migration checks** to pass. If it fails, fix the issue on the same branch and push again. If `master` advances, update the PR branch and wait for verification to run again.
5. Review the diff and merge. Maintainers can merge their own PRs without a second reviewer. Follow the [Publish Site run](https://github.com/rwillers/occasional_prayers/actions/workflows/publish.yml) on `master` through deployment and smoke checks.

## Publishing Automation

The [Publish Site workflow](.github/workflows/publish.yml) runs tests, builds the site and search index, validates redirects and checks migration readiness on pushes and pull requests. Feature branches and PRs run verification only. Merging creates a push to `master`, which repeats verification before publishing to Cloudflare Pages.

To republish manually, open **Actions → Publish Site → Run workflow**, select `master` and enable **Deploy this revision to production**. Leaving it unchecked runs verification only. The GitHub `production` environment permits deployments only from the `master` branch, including manual runs.

### Deployment configuration

Create a GitHub Actions environment named `production`. Add these environment secrets:

- `CLOUDFLARE_ACCOUNT_ID`: account containing the Pages project.
- `CLOUDFLARE_API_TOKEN`: custom API token with `Account > Cloudflare Pages > Edit` permission.

Required GitHub repository variable:

- `CLOUDFLARE_PAGES_PROJECT_NAME`: name of the existing Cloudflare Pages project.

In the `production` environment, select **Selected branches and tags** and allow only the branch `master`. Keep the required check name in the branch ruleset synchronized with the verification job name in the workflow.

The Pages project's production branch must also be `master`. The workflow uploads the generated `_build_pelican/` directory with Wrangler, records a GitHub deployment, and runs smoke checks against the deployment-specific `pages.dev` URL. Configure `occasionalprayers.com` and `www.occasionalprayers.com` as custom domains on the Pages project before DNS cutover.

## Dependencies

Python dependencies are now pinned in `requirements.txt`.

### Python Environment

Use a dedicated virtualenv for local builds/tests:

- `make prep-pelican-env`
- or:
  - `python3 -m venv .venv-pelican`
  - `.venv-pelican/bin/python -m pip install -r requirements.txt`

Note: `index-pelican.md` is a migration adapter used to generate Pelican's root `index.html` without changing the existing `index.md` metadata shape.
Note: `make build-pagefind` uses `npx` by default and needs network access unless `pagefind` is already installed locally.
Note: historical migration artifacts are retained in `migration/`.

## Python Style

Use **Black** for Python code formatting/linting in this project.

- Format all Python code:
  - `.venv-pelican/bin/python -m black _python scripts tests`
- Check formatting without writing changes:
  - `.venv-pelican/bin/python -m black --check _python scripts tests`

If you change Python files, run Black before committing.
