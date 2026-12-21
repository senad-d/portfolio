# Content Style Guide

Use this guide when writing portfolio project entries.

## Tone

- Professional, concise, and evidence-based.
- Prefer measurable outcomes over generic claims.

## Project entry structure

Use the [project template](../_templates/project-template.md). The site extracts
these level-two headings for the project’s Details panel:

1. `## Problem` — describe the context and constraints.
2. `## Approach` — describe the architecture, tooling, and implementation.
3. `## Result` — describe measurable outcomes and business value.

### Frontmatter

The [project schema](../src/content.config.ts) requires `title` (at least three
characters), `summary` (at least ten), `lane` (`professional` or `personal`),
`startDate`, `endDate`, at least one `stack` item, at least one `impact` item,
and at least one URL in `links.github`, `links.npm`, `links.live`, or
`links.caseStudy`. Write dates as `YYYY-MM` or `Mon YYYY` (such as `Jan 2026`);
`endDate` also accepts `present`.

`status` defaults to `completed` and can also be `in-progress` or `archived`.
`featured` defaults to `false`; it is metadata, not a way to pin cards in the
chronological project list.

## Privacy and sanitization

- Do not publish secrets, internal URLs, customer-sensitive data, or private contact details.
- Generalize confidential client details when needed.
