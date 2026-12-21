# AGENTS.md — Portfolio Guide

## Purpose

This single-page portfolio showcases Senad Dizdarević’s work for prospective clients and employers. It is published on GitHub Pages and also provides machine-readable project summaries and downloadable CVs.

## Commands

Run these from the repository root. See [Contributing](./CONTRIBUTING.md) for prerequisites, including Chromium, and the [project model](./.mission/project.yaml) for check coverage.

| Task | Command |
| --- | --- |
| Install locked dependencies | `npm ci` |
| Build the static site | `npm run build` |
| Run all Node.js and browser tests | `node --test tests/*.test.mjs && npm run test:e2e` |
| Run one browser test file | `npm run test:e2e -- tests/e2e/cv-download.spec.ts` |
| Lint | `npm run lint` |
| Start local development | `npm run dev -- --port 4322` |

## Layout

- [`.githooks/`](./.githooks/) — pre-commit checks; see [Contributing](./CONTRIBUTING.md) for setup.
- [`.github/`](./.github/) — CI, dependency updates, Pages deployment, and contribution templates.
- [`.mission/`](./.mission/) — project model.
- [`_templates/`](./_templates/) — Markdown starter for new project entries.
- [`docs/`](./docs/) — design, content, quality, and maintenance references.
- [`public/`](./public/) — static assets served unchanged, including the CMS scaffold.
- [`scripts/`](./scripts/) — shell scripts behind repository commands.
- [`src/`](./src/) — site code, project entries, profile data, and build-time routes.
- [`tests/`](./tests/) — Node.js and browser regression tests.

## Naming

- Put route entry points in `src/pages/`, shared Astro components in `src/components/`, page shells in `src/layouts/`, and global design tokens in `src/styles/`.
- Keep profile data in `src/data/profile.ts`, one project per `src/content/projects/<slug>.md`, and content loading and output builders in `src/lib/`.
- Put imported images and fonts in `src/assets/` and files served directly at fixed paths in `public/`.
- Put browser specs in `tests/e2e/` as `<behavior>.spec.ts` and Node.js tests in `tests/` as `<behavior>.test.mjs`.
- Name every new file, directory, and function after what it holds or does, using its area's `terms` in the [project model](./.mission/project.yaml) so it can be found with the same search words.

## Rules

- Prefer semantic HTML and small, maintainable changes. Keep JavaScript minimal; avoid unnecessary hydration and heavy dependencies.
- Follow the [UX spec](./docs/UX_DESIGN_SPEC.md) for header, navigation, external links, motion, and accessibility. For background changes, follow the [starfield baseline](./docs/UX_DESIGN_SPEC.md#7-motion-and-ambient-effects) and [regression notes](./docs/UX_DESIGN_SPEC.md#10-quality-verification-snapshot).
- Do not hand-edit `dist/`, `.astro/`, `node_modules/`, or vendored fonts. Follow the source mappings for [generated routes](./README.md#agent-browsing-surface) and [CV downloads](./README.md#cv-downloads-generated-pdfs). Never duplicate profile or project fields in an endpoint.
- Treat published CV slugs and the browser tool names, descriptions, and input schemas as public contracts; keep them stable.
- Keep environment overrides in ignored root `.env` or `.env.production` files and private notes in ignored `.local/`. Never commit credentials or put them in `PUBLIC_` variables.
- Before publishing, use the [maintenance checklist](./docs/MAINTENANCE_CHECKLIST.md) for link checks. After deployment, verify the live sections and anchor navigation and fix failures promptly.

## Documents

- [README](./README.md) — local development, single-page architecture, generated routes, and Pages deployment.
- [Contributing](./CONTRIBUTING.md) — setup, required automation, ticket tracking, checks, and pull request expectations.
- [Project model](./.mission/project.yaml) — stack, commands, ownership, naming terms, and check coverage.
- [Documentation index](./docs/README.md) — find audits and preflight notes.
- [Maintenance checklist](./docs/MAINTENANCE_CHECKLIST.md) — recurring maintenance and release checks.
- [UX design spec](./docs/UX_DESIGN_SPEC.md) — primary reference for layout and interaction changes.
- [Content style guide](./docs/CONTENT_STYLE_GUIDE.md) — write and sanitize portfolio entries.
- [Portfolio vision and tickets](./docs/PORTFOLIO_VISION_AND_JIRA_TASKS.md) — roadmap and acceptance criteria.
- [UI tickets](./UI_JIRA_TASKS.md) — audit-driven interaction work and regression criteria.
- [Changelog](./CHANGELOG.md) — record changes visible to users.
- [Security policy](./SECURITY.md) — report vulnerabilities privately.
- [Code of conduct](./CODE_OF_CONDUCT.md) — community standards and reporting.
- [License](./LICENSE) — terms for reuse.
