# Contributing

## Set up the site

Use the Node.js and npm versions listed in the [README](./README.md). From a fresh checkout, install the locked dependencies and the Chromium browser used by Playwright:

```bash
npm ci
npx playwright install chromium
```

On Linux, if Playwright reports missing system libraries, see the browser installation step in [PR validation](./.github/workflows/ci.yml). To preview the site locally, use the start command in [AGENTS.md](./AGENTS.md) and open the URL Astro prints.

In a fresh clone, enable the repository’s pre-commit checks for this checkout:

```bash
git config core.hooksPath .githooks
```

The hook runs ESLint and the portfolio naming regression tests. It does not
replace the full quality gate below.

## Make a focused change

- Use a short branch name that includes the ticket ID when there is one, for example `feat/port-014-projects-page`. Write a short, descriptive commit subject.
- For a project entry, follow the [README](./README.md#add-a-new-project-in-5-minutes) and the [content style guide](./docs/CONTENT_STYLE_GUIDE.md). Keep confidential client details out of the portfolio.
- If a development task needs doing more than once, automate it in `scripts/` or extend an existing script. Keep the README, [AGENTS.md](./AGENTS.md), and the [project model](./.mission/project.yaml) current when commands change.
- For tracked work, mark a ticket done only when all its steps and acceptance criteria are checked. Leave unfinished items unchecked and record what is blocking them.

## Check and submit

Run the local quality gate:

```bash
npm run validate
```

For UI changes, run the relevant browser specs using the single-file command in [AGENTS.md](./AGENTS.md) as a pattern. Also check mobile, tablet, and desktop layouts, keyboard navigation and visible focus, and reduced motion against the [UX spec](./docs/UX_DESIGN_SPEC.md).

In the pull request, link the ticket if there is one, describe what changed and why, and report which checks passed, failed, or could not run. Include screenshots for visual changes and add user-visible changes to [Unreleased](./CHANGELOG.md#unreleased).
