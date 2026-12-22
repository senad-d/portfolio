# UX Design Specification — As-Built (Code-First)

**Document status:** Implementation-aligned (code is source of truth)  
**Version:** 1.3  
**Last updated:** 2026-12-21  
**Product:** Personal portfolio website (single-page, Astro + TypeScript + Tailwind)

---

## 1) Purpose

This document describes the **current implemented UX** in the repository.
It intentionally reflects shipped behavior from:

- `src/pages/index.astro`
- `src/layouts/MainLayout.astro`
- `src/styles/global.css`
- `src/lib/projects.ts`
- `src/data/profile.ts`
- `src/lib/cv-variants.ts`

Use this file as the baseline for future UX changes and ticket acceptance criteria.

---

## 2) Product and UX goals

- Present Senad as a reliable DevOps/AWS delivery partner.
- Keep the website as a **single-page, fast-scanning experience**.
- Keep a **sticky header always visible**.
- Prioritize mobile usability and touch target accessibility.
- Keep projects and proof points markdown-driven and easy to maintain.

---

## 3) Information architecture (implemented)

### 3.1 Implemented section order in `index.astro`

1. `#home`
2. `#projects`
3. `#experience`
4. `#skills`
5. `#certifications`
6. `#about`
7. `#contact`

### 3.2 Primary navigation

Sticky header primary links (same order as sections):

- `#home`
- `#projects`
- `#experience`
- `#skills`
- `#certifications`
- `#about`
- `#contact`

---

## 4) Global layout and responsive behavior

- Max content width: `72rem` (`--content-max-width`).
- Header height:
  - mobile: `4rem`
  - `>=768px`: `4.5rem`
- Section spacing (`--section-space`):
  - base: `3.75rem`
  - `>=768px`: `4.75rem`
  - `>=1280px`: `6rem`
- Sticky header remains fixed with translucent blurred background and scrolled state.
- Smooth anchor scrolling enabled by default (`scroll-behavior: smooth`) with `scroll-padding-top` tied to header height.
- Mobile/tablet nav uses hamburger menu (`data-nav-toggle`) below `1024px`; desktop uses inline nav. The brand never wraps; the expanded menu scrolls in short viewports.

### Mobile hardening in CSS

- `min-height: 44px` on interactive controls (buttons/links/toggle/filter triggers).
- At `max-width: 480px`, hero and project Details actions stack to full width. Contact and CV cards use one column below `640px`.
- Body overflow guarded with `overflow-x: clip`.

---

## 5) Implemented component behavior

### 5.1 Header and navigation

- Includes skip link (`Skip to content`) targeting `#main-content`.
- Active nav item tracking is scroll-aware and hash-aware: the section crossing a reference line 35% down the area below the header is active; at the end of the page the last section (Contact) is active regardless of the URL hash.
- `aria-current="true"` is moved to the active nav link.
- Mobile menu closes on:
  - nav link click or hash change,
  - `Escape`,
  - breakpoint switch to desktop.

### 5.2 Hero (`#home`)

- Kicker: `AWS · DevOps · AI`.
- H1: `Reliable systems that help your business move forward`, rendered in one block-level `.hero-title-line` span.
- CTA buttons:
  - Primary: `View projects` (`#projects`)
  - Secondary: `Contact` (`#contact`)
- Compact lead covers three capabilities (secure systems, automation, applied AI) and closes on the client benefit: less firefighting, more time for customers.
- A static terminal labeled `Portfolio snapshot` shows the requested `senad@cloud: ~/portfolio` session: `whoami`, `terraform apply -auto-approve`, and `./deploy.sh --env production`, followed by a continuously blinking final cursor.
- Three compact outcome cards follow the hero: Adoption, Delivery, and Shared outcome.

### 5.3 Projects (`#projects`)

#### Data and ordering

- Loaded from markdown collection `projects`.
- All projects are rendered in descending order by normalized `startDate`. With JavaScript enabled, the initially checked **Professional** lane limits what is visible; **All** shows the complete collection when no stack is selected.
- Visible cards stay in a single chronological column at every viewport. There is no separate selected/show-all mode.
- Without JavaScript, the filters do not update the list, but all projects and native Details panels remain available.

#### Card model

Each card includes:

- lane chip (`Professional`/`Personal`),
- date range,
- title,
- summary,
- up to four stack chips, plus a `+N more` chip if needed,
- expandable details panel,
- impact bullets,
- external actions (`View code`, `npm package`, `Live project`, `Case study`) inside details where present.

#### Narrative extraction (details panel)

From markdown body:

- `## Problem`
- `## Approach`
- `## Result`

If a heading is missing or its excerpt is empty, Problem falls back to the summary, Approach uses generic architecture text, and Result uses the first impact bullet or the summary.

#### Filtering (implemented UX)

- Always-visible lane radio controls and Stack trigger have at least 44px targets.
- Lane uses an always-visible segmented radio group: **All**, **Professional**, **Personal**.
- **Stack** opens a separate labeled popover with multi-select checkboxes from the complete collection. Its badge shows the number selected and is hidden when none are selected.
- The popover can open above the trigger if there is not enough room below. It closes on trigger toggle, outside click, or `Escape`; `Escape` returns focus to the trigger.
- A project must match the lane and at least one selected stack. With no stack selected, only the lane limits results. **Clear** resets stacks without changing the lane.
- The visible status (`aria-live="polite"`) announces the count and filter scope. An empty-state message appears when no cards match.

#### Details expansion behavior

- Multiple project details can remain open simultaneously.
- Expand/collapse animations are custom Web Animations API transitions.
- Hidden cards are auto-collapsed when filters change.
- On fine-pointer devices, each card starts with a small, dim radial glow that follows the mouse. Hover immediately expands it from 10rem to its full 26rem radius while brightening (opacity 0.1 → 0.9) over 250ms with ease-in-out; pointer exit reverses the transition without a delay. Touch and reduced-motion modes do not initialize pointer tracking.

### 5.4 About (`#about`)

- Intro paragraph describing two delivery modes (embedded hiring-team partner + freelance consultant).
- Three supporting cards:
  - For hiring managers
  - For engineering teams
  - For freelance clients

### 5.5 Experience (`#experience`)

- Timeline UI with vertical rail and dated role entries.
- Entries include role, company, period, and highlights.

### 5.6 Skills (`#skills`)

- Skills ledger grouped into:
  - AI Tooling
  - AWS Platform Delivery
  - Tools & Automation
  - Frameworks and Languages Used Across Projects
  - Observability & Security
- Chips are non-interactive informational tags with hover styling.

### 5.7 Certifications (`#certifications`)

- Certification card list with issuer, issue date, credential ID, and optional verification link.
- Secondary tools rail labeled “Core tools used in delivery”.

### 5.8 Contact (`#contact`)

- Contact links immediately follow the heading, with Email and Upwork first in DOM and visual order (side by side from 640px).
- The Email card carries the `24h response` hint.
- Secondary audience guidance follows the links:
  - Hiring teams
  - Freelance clients
- Freelance guidance summarizes first-contact value (quick review + practical next steps).
- Actions:
  - Email (`mailto:`)
  - Upwork (external)
  - LinkedIn (external)
  - GitHub (external)
  - YouTube (external)
- Email and Upwork are visually emphasized as top-priority contact CTAs.
- External links use `target="_blank"` + `rel="noopener noreferrer"`.
- A “CV downloads” group follows the contact links and precedes the audience guidance. **Professional CV** and **Full CV** use the contact-card style with a green document icon, a `↓` arrow, and the `download` attribute. See [CV downloads](../README.md#cv-downloads-generated-pdfs) for source files and download behavior.

### 5.9 Footer

- A compact terminal window mirrors the hero terminal chrome, includes the copyright year and owner, and ends the portfolio session with `exit 0`. Contact/media links remain in the Contact section rather than being duplicated.

---

## 6) Visual system (implemented tokens)

Dark-first token system in `global.css`:

- Backgrounds: `--bg-950`, `--bg-900`
- Surfaces/borders: `--surface-800`, `--surface-780`, `--border-700`
- Text: `--text-100`, `--text-200`, `--text-300`
- Accents: `--accent-green`, `--accent-cyan`, `--accent-violet`
- Status: `--success`, `--warning`

Styling direction: near-black terminal UI. Page backdrop uses the live baseline's layered gradients (`#030409` → `#070B16` → `#04060F`), panels `#111820`, text `#E6EDF3`, muted text `#9DA9B8`, prompt/primary green `#7EE787`, secondary links `#79C0FF`, warning `#E3B341`. Violet is reserved for explicit Personal labels. Controls/panels use 4–6px corners, solid primary surfaces, and restrained hover accents. Section headings use a single `❯` prefix, without duplicate path labels.

Typography implementation:

- Paragraphs: Inter/system sans stack
- Headings, controls, terminal chrome, and technical identifiers: JetBrains Mono fallback stack

---

## 7) Motion and ambient effects

- Standard transition timing is constrained around `150–250ms`.
- Header/menu/filter/card/detail interactions use short motion tokens. The inline primary navigation selection is an exception: when header link activation or manual scrolling selects a different link, its existing green border and charcoal fill travel as one frame behind stationary labels. The leading edge starts immediately, the trailing edge follows after 120ms, and both travel for 280ms (400ms total) with `cubic-bezier(.5,0,.3,1)`. Anchors follow immediately. Initial placement, browser-driven scrolling to a fragment with a matching ID, direct hash/history sync, and layout realignment are static. A browser jump to `#top` without a matching element can still animate the return to Home. The dropdown and reduced motion also retain static selection.
- The Projects lane radios use the same Liquid Frame at all viewport widths. Checking another lane updates the results and the native selection immediately; the frame follows independently of the focus outline. Stack changes do not move it. Initial and restored selections, layout realignment, and reduced motion use the static checked highlight.
- Background baseline: [`senad-d/portfolio@71cf24c`](https://github.com/senad-d/portfolio/tree/71cf24c). Preserve the copied starfield source verbatim except for the additive lensing hook; the fingerprint test covers the baseline source.
- Preserve the original layered gradient backdrop, masked 56px × 56px grid, and three sparse white/cyan/violet/warm star layers with twinkle, scroll parallax, rare near-star halos, and occasional desktop meteors. The black-hole effect lenses those same stars under a fine mouse pointer: outward displacement around a dark core, short tapered light arcs in each star's original tint, and continuous orbits (faster nearer the center) within a smoothly feathered 220px influence. Activation/recovery takes 200ms. Only a clipped local canvas patch is redrawn from the original stars/sprites; meteors are preserved. No new particles, persistent cursor trail, grid distortion, or baseline palette/density changes. Pointer exit, blur, resize, and tab hiding release the effect; touch/pen input has no interaction.
- The viewport-sized decorative canvas is non-interactive and hidden from assistive technology. When the viewport is narrower than `768px` (`window.innerWidth`), the starfield uses the original lower-density, 30fps lite mode without halos or meteors. Reduced motion renders static stars and disables pointer lensing/orbits, both at load and on preference changes; no JavaScript retains the CSS backdrop with an empty canvas.
- Terminal content is static; the final terminal cursor blinks continuously, while reduced-motion mode neutralizes the animation.
- Command prompt feedback runs once per action. Activating **View projects** starts a 465ms mint sweep on the link without delaying navigation or adding motion to the destination. Opening **Details** starts a 690ms cyan relay up that card’s left gutter to its title prompt. Closing or filtering out a card clears its cue.
- Scroll reveals take 400ms: an ease-out rise (`--motion-duration-reveal`, `--motion-ease-reveal`). Elements entering the viewport together reveal in DOM order, 60ms apart (`--motion-reveal-step`); a later batch’s initial delay is capped at 240ms. Reduced motion skips the reveal entirely.

### Reduced motion behavior

For `prefers-reduced-motion: reduce`:

- smooth scroll is disabled,
- animation/transition durations are effectively neutralized globally,
- **View projects** uses a static green prompt on a lighter surface while pressed; **Details** shows a steady cyan dot at the title while open. Changing the motion preference cancels either in-flight cue without replaying it.

---

## 8) Accessibility implementation

Implemented accessibility baseline includes:

- semantic landmarks (`header`, `nav`, `main`, `section`),
- keyboard-focus styles via `.focus-ring` and `:focus-visible`,
- skip link to main content,
- nav state announcement via `aria-current`,
- explicit labels/headings for filter groups,
- polite live region for dynamic project-filter result updates,
- minimum touch target sizing on key controls.

---

## 9) Content model and constraints

See [project entry structure and frontmatter](./CONTENT_STYLE_GUIDE.md#project-entry-structure) for the headings and fields used by the site.

---

## 10) Quality verification snapshot

Run `npm run test:e2e` for the whole suite, or pass one or more spec paths after `--`. [`smoke.spec.ts`](../tests/e2e/smoke.spec.ts) covers core navigation and project interactions, including the Professional default. [`terminal-refinements.spec.ts`](../tests/e2e/terminal-refinements.spec.ts) covers tablet navigation, chronological project browsing, filters, empty states, touch targets, contact order, terminal content, and no-JavaScript project access. [`cv-download.spec.ts`](../tests/e2e/cv-download.spec.ts) verifies the two PDF links, served PDFs, and click beacons.

Background regression coverage lives in `tests/e2e/header-dot-effect.spec.ts` and `tests/e2e/star-black-hole.spec.ts`: immutable source fingerprint (excluding only the additive hook), live gradient/grid values, sparse viewport-sized canvas, twinkle/scroll rendering, keyboard access, local mouse core and recovery, outward star displacement, curved light arcs, continuous stationary-pointer rotation, touch/pen exclusion, reduced motion at load and runtime, and no-JavaScript fallback. These tests guard the source-backed restoration; they do not replace visual comparison with the live assets.

### Historical verification

Objective 7 verification (fresh production build at the time):

- `npm run validate`: passed; 0 Astro errors/warnings/hints.
- `npm run test:e2e -- --workers=2 --output=/tmp/portfolio-obj7-test-results`: 66 passed across desktop/mobile Chromium. Seven new regression cases failed before implementation; the no-JS baseline already passed.
- Inspected screenshots at 320, 390, 768, and 1440px, including tablet menu, projects, contact, Stack, and keyboard focus. Reduced-motion emulation settled to 0 running animations with automatic scrolling; console was clear.
- Axe: 0 violations, 42 passes, 1 incomplete contrast rule covering decorative prompt/chevron symbols. Not a full manual accessibility or cross-browser audit; no new performance measurements.

Historical baseline verification on 2026-05-24 (not new performance measurements):

- `npm run validate` ✅
- `npm run test:e2e` ✅ (18 tests passed)
- `npm run lighthouse` ✅
  - Performance: 100
  - Accessibility: 100
  - Best Practices: 100
  - SEO: 100

---

## 11) Governance

- This document must be updated whenever UX behavior, IA, or interaction patterns change in code.
- If implementation and docs diverge, **implementation remains source of truth** until docs are refreshed.
- Keep this file aligned with `docs/UI_SPEC_COMPLIANCE_REVIEW.md` and ticket acceptance criteria.
