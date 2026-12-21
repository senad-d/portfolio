# Portfolio (Astro + TypeScript + Tailwind)

Single-page scrolling portfolio site configured for GitHub Pages.

Core UX requirement: **sticky header is always visible** and navigation jumps to in-page sections.

## Requirements

- Node.js `^22.23.4 || ^24.16.0 || >=26.3.0`
- npm `>=10`

## Local setup and development

```bash
npm ci
npm run dev -- --port 0
```

Open the URL printed by Astro, including the `/portfolio/` base path. `npm run dev` prevents multiple concurrent Astro dev servers for this repo to avoid `.astro` data-store write race errors. If you intentionally need a second instance, use `npm run dev -- --force`.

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
| `npm run lint`               | Check source files and portfolio naming rules      |
| `npm run typecheck`          | Run Astro/TypeScript checks                         |
| `npm run format`             | Format files with Prettier                          |
| `npm run validate`           | Full gate: lint + typecheck + build                 |
| `npm run qa`                 | Format files and run the validation gate            |
| `npm run test:e2e`           | Run browser regressions on desktop and mobile Chromium |
| `npm run lighthouse`         | Run Lighthouse audit with threshold checks          |
| `npm run new:project <slug>` | Generate a new project markdown file from template  |

### UI regression checks

Follow [Contributing](./CONTRIBUTING.md#check-and-submit) for the quality gate and browser setup. Playwright builds the site and starts its own production preview when no reusable preview is running. For UI changes, see the [UX spec’s regression coverage](./docs/UX_DESIGN_SPEC.md#10-quality-verification-snapshot) and [starfield baseline](./docs/UX_DESIGN_SPEC.md#7-motion-and-ambient-effects).

## Automation scripts

- `scripts/dev.sh`: start dev server with a single-instance guard (`npm run dev`)
- `scripts/qa.sh`: run `format` + `validate` (`npm run qa`); use `npm run qa -- --skip-format` to validate without formatting
- `scripts/lighthouse.sh`: audit a production preview (`npm run lighthouse`). The minimum scores are 80 for Performance and 95 each for Accessibility, Best Practices, SEO, and Agentic Browsing. The script skips categories with no score.
- `scripts/new-project.sh`: generate project markdown starter (`npm run new:project <slug>`)

## Add a new project in 5 minutes

1. Generate a new content file:

   ```bash
   npm run new:project example-project
   ```

2. Edit the new entry in `src/content/projects/`. Follow the [content style guide](./docs/CONTENT_STYLE_GUIDE.md#project-entry-structure) for the frontmatter and case study headings.
3. Run checks:

   ```bash
   npm run validate
   ```

4. Preview locally:

   ```bash
   npm run dev -- --port 0
   ```

   New entries appear newest first by start date. To preview a personal entry, select **Personal** or **All** in Projects; the interactive page opens on **Professional**.

For writing and UX standards, see:

- [Documentation Index](./docs/README.md)
- [UX Design Specification](./docs/UX_DESIGN_SPEC.md)
- [Content Style Guide](./docs/CONTENT_STYLE_GUIDE.md)

## Single-page architecture

The portfolio is one scrolling page, with section anchors in this order:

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

Agents and LLM crawlers can use these build-time files generated from
`src/content/projects/` and `src/data/profile.ts`:

| Route                | Source                            | Purpose                                                                     |
| -------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `llms.txt`           | `src/pages/llms.txt.ts`           | [llmstxt.org](https://llmstxt.org/) index: summary plus linked project list |
| `llms-full.txt`      | `src/pages/llms-full.txt.ts`      | Whole portfolio, including project bodies, as one Markdown file             |
| `agent-index.json`   | `src/pages/agent-index.json.ts`   | Structured profile, skills, experience, certifications, projects            |
| `projects/<slug>.md` | `src/pages/projects/[slug].md.ts` | Plain-Markdown mirror of one project case study                             |

Routes are relative to the configured site base (by default `/portfolio/`). The
HTML head advertises the two text indexes and the JSON index as alternate links.
`src/components/AgentTools.astro` exposes WebMCP tools (`list_projects`,
`get_project`, `search_portfolio`, `get_profile`, `get_contact_channels`) through
`navigator.modelContext` or `document.modelContext`. It does nothing without a
supported API and loads `agent-index.json` on demand.

`public/robots.txt` allows AI crawler and agent user agents explicitly,
including the opt-out-only `Google-Extended` and `Applebot-Extended` tokens.
Pages serves this static file under `/portfolio/robots.txt` in the default
deployment. It does not configure the host-root `/robots.txt`.

Constraint: Lighthouse's `llms-txt` audit fetches `<origin>/llms.txt`, ignoring
`base`. On the project-pages deploy the file lives at `/portfolio/llms.txt`, so
the portfolio file is not available at the URL that audit checks. To audit the
portfolio’s own root `llms.txt`, serve the site at `/` using the
[custom-domain build configuration](#site--base-config-notes).

## CV downloads (generated PDFs)

The Contact section links two CVs that `astro build` renders from
`src/data/profile.ts` and `src/content/projects/`, so they always match the
site:

| Route                             | Content                                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| `cv/senad-dizdarevic-cv.pdf`      | Professional CV: personal details, profile, experience, education, certifications, skills, languages, and professional projects |
| `cv/senad-dizdarevic-cv-full.pdf` | Full CV: the same sections plus personal and open-source projects, without their impact bullets |

Layout and sections live in `src/lib/cv.ts` (pdfmake), variant metadata in
`src/lib/cv-variants.ts`, and the endpoint in `src/pages/cv/[slug].pdf.ts`.
Personal details, languages, and education come from `personalDetails`,
`languages`, and `education` in `src/data/profile.ts`; empty personal details
and empty optional sections are omitted. The header photo is
`src/assets/cv/senad-photo.jpg`, a 360px JPEG copy of `public/senad.png`.
After replacing the original, regenerate the PDF copy on macOS with:

```bash
sips -s format jpeg -s formatOptions 85 -Z 360 --out src/assets/cv/senad-photo.jpg public/senad.png
```

Inter Regular/SemiBold (`src/assets/fonts/inter/`, SIL OFL) is embedded because
the built-in PDF fonts cannot render the "ć" in the profile name. Edit the
source data and rebuild to update the PDFs; never commit generated files.

With JavaScript enabled, clicking a CV card makes a best-effort request to
`canarytokens.com` using that variant’s public `canaryUrl`. The external request
can trigger an email alert, but a failed or blocked request does not stop the
download. Opening the PDF URL directly does not make the card’s beacon request.
Keep private token management links outside Git. The CV click test intercepts
the request instead of sending a real alert.

## Optional Decap CMS setup

The Decap CMS scaffold is served at `admin/index.html` under the site base,
with `admin/config.yml` beside it. The GitHub backend in
`public/admin/config.yml` ships with a placeholder repository; configure the
correct repository and authentication before using the CMS to edit content.

## GitHub Pages deployment

### CI workflows

- [PR Validate](./.github/workflows/ci.yml): runs lint, typecheck, and build,
  then Playwright tests. It runs on pull requests and can be dispatched manually.
- [Deploy GitHub Pages](./.github/workflows/deploy-pages.yml): builds and uploads
  `dist/`, then deploys it to Pages. It runs on pushes to `main` and can be
  dispatched manually.

### Pages settings checklist

1. Go to **Repository Settings → Pages**
2. Set **Source** to **GitHub Actions**
3. Merge to `main` (or manually dispatch deploy workflow)

### `site` / `base` config notes

`astro.config.mjs` supports two modes:

1. **Repository Pages (default)**
   - URL: `https://<user>.github.io/<repo>/`
   - In this checkout, `site` is `https://senad-d.github.io/` and `base` is `/portfolio/`.
2. **Custom domain**
   - set `PUBLIC_USE_CUSTOM_DOMAIN=true`
   - set `PUBLIC_SITE_URL=https://your-domain.tld/`
   - `base` switches to `/`

Example custom-domain build (replace the example hostname):

```bash
PUBLIC_USE_CUSTOM_DOMAIN=true PUBLIC_SITE_URL=https://example.com/ npm run build
```

The checked-in Pages workflow uses the default mode. If you switch deployment
modes, update the absolute sitemap URL and route hints in `public/robots.txt`
separately: the file is copied as-is. The [Playwright config](./playwright.config.ts)
and browser specs currently target `/portfolio/`.

Default live URL for this repository:

- `https://senad-d.github.io/portfolio/`

## Operations and quality docs

- Documentation index: [docs/README.md](./docs/README.md)
- UX design specification (as-built, code-first): [docs/UX_DESIGN_SPEC.md](./docs/UX_DESIGN_SPEC.md)
- Historical accessibility/performance report: [docs/QUALITY_REPORT.md](./docs/QUALITY_REPORT.md)
- UI spec compliance review: [docs/UI_SPEC_COMPLIANCE_REVIEW.md](./docs/UI_SPEC_COMPLIANCE_REVIEW.md)
- Monthly maintenance checklist: [docs/MAINTENANCE_CHECKLIST.md](./docs/MAINTENANCE_CHECKLIST.md)
