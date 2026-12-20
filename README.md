# Portfolio (Astro + TypeScript + Tailwind)

Single-page scrolling portfolio site configured for GitHub Pages.

Core UX requirement: **sticky header is always visible** and navigation jumps to in-page sections.

## Requirements

- Node.js `^22.23.4 || ^24.16.0 || >=26.3.0`
- npm `>=10`

## Local setup and development

```bash
npm ci
npm run dev
```

`npm run dev` prevents multiple concurrent Astro dev servers for this repo to avoid `.astro` data-store write race errors. If you intentionally need a second instance, use `npm run dev -- --force`.

Run the full local quality gate before PRs:

```bash
npm run validate
```

## Command contract

| Command                      | Purpose                                             |
| ---------------------------- | --------------------------------------------------- |
| `npm ci`                     | Install exact dependencies (CI + clean local setup) |
| `npm run dev`                | Start local development server                      |
| `npm run build`              | Build static production output                      |
| `npm run preview`            | Preview production build locally                    |
| `npm run lint`               | Run ESLint (`.js`, `.ts`, `.astro`)                 |
| `npm run typecheck`          | Run Astro/TypeScript checks                         |
| `npm run format`             | Format files with Prettier                          |
| `npm run validate`           | Full gate: lint + typecheck + build                 |
| `npm run qa`                 | Automation wrapper for format + validate            |
| `npm run test:e2e`           | Run Playwright smoke tests (single-page flows)      |
| `npm run lighthouse`         | Run Lighthouse audit with threshold checks          |
| `npm run new:project <slug>` | Generate a new project markdown file from template  |

### UI regression checks

Run `npm run validate` and `npm run test:e2e`. For terminal UI changes, a focused run is `npm run test:e2e -- tests/e2e/terminal-refinements.spec.ts`. Use `--output=/tmp/portfolio-e2e` to keep browser artifacts outside the repository. Tests cover tablet navigation, chronological project browsing, filters, contact order, and no-JS project access; inspect the fresh production preview at mobile, tablet, and desktop widths as well.

The background is restored directly from immutable [`senad-d/portfolio@71cf24c`](https://github.com/senad-d/portfolio/tree/71cf24c), confirmed against the downloaded live site's `index.DEYIQxzd.css` and `MainLayout.astro_astro_type_script_index_0_lang.Fz3Eq8Yz.js`. It uses a masked 56px grid, the original gradient backdrop (`#030409` → `#070b16` → `#04060f`), and three sparse star layers with twinkle, scroll parallax, and occasional desktop meteors. A single additive post-render hook lenses the existing stars around a fine mouse pointer: outward light bending, short tinted arcs, and continuous differential orbits within 220px, with 200ms activation/recovery. It redraws only a clipped local patch from the same stars/sprites, preserves meteors, and leaves the CSS backdrop untouched—no extra particle field or persistent cursor trail. Pointer exit, blur, resize, and hiding the tab release it; touch/pen input is ignored. Mobile uses the original lite mode; reduced motion renders static stars, including when toggled at runtime; no JavaScript retains the CSS backdrop. Preserve the copied starfield block verbatim except for this explicit hook. Run `npm run test:e2e -- tests/e2e/header-dot-effect.spec.ts tests/e2e/star-black-hole.spec.ts --output=/tmp/portfolio-background-e2e` for the unchanged baseline fingerprint and pixel-level interaction regressions, including radial displacement, curved light, and continued rotation under a stationary pointer.

## Automation scripts

- `scripts/dev.sh`: start dev server with a single-instance guard (`npm run dev`)
- `scripts/qa.sh`: run `format` + `validate` in one command (`npm run qa`)
- `scripts/lighthouse.sh`: run local Lighthouse checks with thresholds (`npm run lighthouse`)
- `scripts/new-project.sh`: generate project markdown starter (`npm run new:project <slug>`)

## Add a new project in 5 minutes

1. Generate a new content file:

   ```bash
   npm run new:project <slug>
   ```

2. Update frontmatter in `src/content/projects/<slug>.md`:
   - set `lane` (`professional` or `personal`)
   - set `status`, `featured`, `impact`
   - projects appear newest first in the complete chronological collection
   - lane and stack filters narrow that collection; impact and external links remain in each project’s Details panel
3. Write content sections in order: `Problem`, `Approach`, `Result`
4. Run checks:

   ```bash
   npm run validate
   ```

5. Preview locally:

   ```bash
   npm run dev
   ```

For writing and UX standards, see:

- [Documentation Index](./docs/README.md)
- [UX Design Specification](./docs/UX_DESIGN_SPEC.md)
- [Content Style Guide](./docs/CONTENT_STYLE_GUIDE.md)

## Single-page architecture

The site is implemented as one scrolling page (single route), with section anchors in this order:

- `#home`
- `#projects`
- `#experience`
- `#skills`
- `#certifications`
- `#about`
- `#contact`

Navigation behavior:

- Header remains visible while scrolling (desktop + mobile)
- Header links jump to section anchors
- Anchor jumps must account for sticky-header offset

## Agent browsing surface

The single HTML route is for humans. Agents and LLM crawlers get generated,
build-time mirrors of the same content, so they never drift from
`src/content/projects/` or `src/data/profile.ts`:

| Route                | Source                            | Purpose                                                                     |
| -------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `llms.txt`           | `src/pages/llms.txt.ts`           | [llmstxt.org](https://llmstxt.org/) index: summary plus linked project list |
| `llms-full.txt`      | `src/pages/llms-full.txt.ts`      | Whole portfolio, including project bodies, as one Markdown file             |
| `agent-index.json`   | `src/pages/agent-index.json.ts`   | Structured profile, skills, experience, certifications, projects            |
| `projects/<slug>.md` | `src/pages/projects/[slug].md.ts` | Plain-Markdown mirror of one project case study                             |

`src/components/AgentTools.astro` registers WebMCP tools (`list_projects`,
`get_project`, `search_portfolio`, `get_profile`, `get_contact_channels`) on
`navigator.modelContext`, so an in-browser agent can query the portfolio
instead of scraping the DOM. It feature-detects and no-ops in browsers without
WebMCP, and loads `agent-index.json` lazily on the first tool call.

`public/robots.txt` allows AI crawler and agent user agents explicitly,
including the opt-out-only `Google-Extended` and `Applebot-Extended` tokens.

Constraint: Lighthouse's `llms-txt` audit fetches `<origin>/llms.txt`, ignoring
`base`. On the project-pages deploy the file lives at `/portfolio/llms.txt`, so
that audit reports `notApplicable`. It only scores once the site runs at a
domain root (`PUBLIC_USE_CUSTOM_DOMAIN=true`).

## CV downloads (generated PDFs)

The Contact section links two CVs that `astro build` renders from
`src/data/profile.ts` and `src/content/projects/`, so they always match the
site:

| Route                             | Content                                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| `cv/senad-dizdarevic-cv.pdf`      | Personal details, profile, work experience, education, certifications, skills, languages, Projects |
| `cv/senad-dizdarevic-cv-full.pdf` | The same CV plus personal and open-source projects (title, summary, stack, links)                  |

Layout and sections live in `src/lib/cv.ts` (pdfmake), variant metadata in
`src/lib/cv-variants.ts`, and the endpoint in `src/pages/cv/[slug].pdf.ts`.
Personal details, languages, and education come from `personalDetails`,
`languages`, and `education` in `src/data/profile.ts`; empty values and empty
sections are left out of the PDF. The header photo is
`src/assets/cv/senad-photo.jpg`, a 360px JPEG copy of `public/senad.png`;
regenerate it with
`sips -s format jpeg -s formatOptions 85 -Z 360 --out src/assets/cv/senad-photo.jpg public/senad.png`
after replacing the original.
Inter Regular/SemiBold (`src/assets/fonts/inter/`, SIL OFL) is embedded because
the built-in PDF fonts cannot render the "ć" in the profile name. Edit the
source data and rebuild to update the PDFs; never commit generated files.

Each CV card requests a [canarytokens.org](https://canarytokens.org) web bug on
click (`canaryUrl` in `src/lib/cv-variants.ts`), so every download sends an
email alert with IP, user agent, and referrer. The URLs are public beacons; the
private manage links (hit history, delete, ignore-IP list) are kept outside git
in `.local/canarytokens.md`. Playwright stubs `canarytokens.com`, so the e2e
suite never triggers an alert.

## Optional analytics integration (privacy-friendly)

Analytics is disabled by default. Enable one provider with public env vars:

### Plausible

```bash
PUBLIC_ANALYTICS_PROVIDER=plausible
PUBLIC_PLAUSIBLE_DOMAIN=senad-d.github.io
# optional override:
# PUBLIC_PLAUSIBLE_SRC=https://plausible.io/js/script.js
```

### Umami

```bash
PUBLIC_ANALYTICS_PROVIDER=umami
PUBLIC_UMAMI_WEBSITE_ID=<website-id>
# optional override:
# PUBLIC_UMAMI_SRC=https://analytics.example.com/script.js
```

## Optional Decap CMS setup

A basic Decap admin scaffold is included at:

- `/admin/index.html`
- `/admin/config.yml`

Before use, update `public/admin/config.yml` with your real repository details.

## GitHub Pages deployment

### CI workflows

- PR validation: `.github/workflows/ci.yml`
  - runs `lint`, `typecheck`, `build`, and Playwright smoke tests on pull requests
- Pages deploy: `.github/workflows/deploy-pages.yml`
  - runs on push to `main`
  - uploads `dist/` and deploys via `actions/deploy-pages`

### Pages settings checklist

1. Go to **Repository Settings → Pages**
2. Set **Source** to **GitHub Actions**
3. Merge to `main` (or manually dispatch deploy workflow)

### `site` / `base` config notes

`astro.config.mjs` supports two modes:

1. **Repository Pages (default)**
   - URL: `https://<user>.github.io/<repo>/`
   - `base` is `/<repo>/`
2. **Custom domain**
   - set `PUBLIC_USE_CUSTOM_DOMAIN=true`
   - set `PUBLIC_SITE_URL=https://your-domain.tld/`
   - `base` switches to `/`

Example custom-domain build:

```bash
PUBLIC_USE_CUSTOM_DOMAIN=true PUBLIC_SITE_URL=https://your-domain.tld/ npm run build
```

Default live URL for this repository:

- `https://senad-d.github.io/portfolio/`

## Operations and quality docs

- Documentation index: [docs/README.md](./docs/README.md)
- UX design specification (as-built, code-first): [docs/UX_DESIGN_SPEC.md](./docs/UX_DESIGN_SPEC.md)
- Accessibility/performance report: [docs/QUALITY_REPORT.md](./docs/QUALITY_REPORT.md)
- UI spec compliance review (as-built): [docs/UI_SPEC_COMPLIANCE_REVIEW.md](./docs/UI_SPEC_COMPLIANCE_REVIEW.md)
- Monthly maintenance checklist: [docs/MAINTENANCE_CHECKLIST.md](./docs/MAINTENANCE_CHECKLIST.md)
