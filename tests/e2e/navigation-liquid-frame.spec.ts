import { expect, test, type Locator, type Page } from '@playwright/test';

const homePath = '/portfolio/';
const frameSelector = '[data-nav-liquid-frame]';
const green = 'rgb(126, 231, 135)';
const charcoal = 'rgb(24, 33, 43)';

async function openInlineNavigation(page: Page, width = 1280, height = 800) {
  await page.setViewportSize({ width, height });
  await page.goto(homePath);
  await page.evaluate(() => document.fonts.ready);
  return page.getByRole('navigation', { name: 'Primary navigation' });
}

// Freeze only the real header animation, then sample its rendered edges
// without relying on the CI browser drawing a frame at a wall-clock deadline.
async function recordLiquidFrame(
  nav: Locator,
  trigger: 'click' | 'selection' = 'click',
) {
  await nav.evaluate(
    (element, { selector, trigger }) => {
      delete element.dataset.liquidSample;
      const sample = () => {
        const frame = element.querySelector<HTMLElement>(selector);
        const trip = frame?.getAnimations()[0];
        if (!frame || !trip) {
          element.dataset.liquidSample = 'null';
          return;
        }
        trip.pause();
        const edges = [0, 120, 280, 399, 400].map((time) => {
          trip.currentTime = time;
          const { left, right } = frame.getBoundingClientRect();
          return { left, right };
        });
        trip.currentTime = 120;
        const style = getComputedStyle(frame);
        element.dataset.liquidSample = JSON.stringify({
          edges,
          duration: trip.effect?.getTiming().duration,
          ink: style.borderTopColor,
          fill: style.backgroundColor,
          hitTesting: style.pointerEvents,
          outlinedLinks: Array.from(element.querySelectorAll('ul a')).filter(
            (link) => getComputedStyle(link, '::before').content !== 'none',
          ).length,
        });
      };
      if (trigger === 'click') {
        element.addEventListener('click', sample, { once: true });
      } else {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          sample();
        });
        observer.observe(element, {
          attributes: true,
          attributeFilter: ['aria-current'],
          subtree: true,
        });
      }
    },
    { selector: frameSelector, trigger },
  );
}

const liquidSample = async (nav: Locator) =>
  JSON.parse((await nav.getAttribute('data-liquid-sample')) ?? 'null') as {
    edges: { left: number; right: number }[];
    duration: number;
    ink: string;
    fill: string;
    hitTesting: string;
    outlinedLinks: number;
  } | null;

const linkEdges = (link: Locator) =>
  link.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect();
    return { left, right };
  });

const finishLiquidFrame = (frame: Locator) =>
  frame.evaluate((element) => element.getAnimations()[0]?.finish());

async function watchAnchorScrollEnd(nav: Locator) {
  await nav.evaluate((element) => {
    delete element.dataset.anchorScrollEnded;
    document.addEventListener(
      'scrollend',
      () => {
        element.dataset.anchorScrollEnded = 'true';
      },
      { once: true },
    );
  });
}

test('inline anchors navigate immediately while one liquid frame stretches in either direction', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The Liquid frame belongs to the inline header');
  const nav = await openInlineNavigation(page, 1024, 768);
  const home = nav.getByRole('link', { name: 'Home', exact: true });
  const experience = nav.getByRole('link', { name: 'Experience' });
  const frame = nav.locator(frameSelector);
  const current = nav
    .getByRole('link')
    .and(nav.locator('[aria-current="true"]'));
  const from = await linkEdges(home);
  const to = await linkEdges(experience);

  await watchAnchorScrollEnd(nav);
  await recordLiquidFrame(nav);
  await experience.press('Enter');
  await expect(page).toHaveURL(/#experience$/);
  await expect(current).toHaveText('Experience');
  const forward = await liquidSample(nav);
  expect(forward, 'a visible frame should travel on Enter').not.toBeNull();
  const [start, lag, lead, settling, end] = forward!.edges;
  expect(forward).toMatchObject({
    duration: 400,
    ink: green,
    fill: charcoal,
    hitTesting: 'none',
    outlinedLinks: 0,
  });
  expect(start).toEqual(from);
  expect(lag.left).toBe(from.left);
  expect(lag.right).toBeGreaterThan(from.right);
  expect(lead.right).toBe(to.right);
  expect(lead.left).toBeLessThan(to.left);
  expect(settling.left).toBeCloseTo(to.left, 0);
  expect(end).toEqual(to);
  expect(await linkEdges(home)).toEqual(from);
  expect(await linkEdges(experience)).toEqual(to);
  await finishLiquidFrame(frame);
  await expect(frame).toBeHidden();
  await expect(nav).toHaveAttribute('data-anchor-scroll-ended', 'true');

  await watchAnchorScrollEnd(nav);
  await recordLiquidFrame(nav);
  await home.click();
  await expect(page).toHaveURL(/#home$/);
  await expect(current).toHaveText('Home');
  const reverse = await liquidSample(nav);
  expect(
    reverse,
    'a visible frame should lead left on the return trip',
  ).not.toBeNull();
  const [reverseStart, reverseLag, reverseLead, , reverseEnd] = reverse!.edges;
  expect(reverseStart).toEqual(to);
  expect(reverseLag.left).toBeLessThan(to.left);
  expect(reverseLag.right).toBe(to.right);
  expect(reverseLead.left).toBe(from.left);
  expect(reverseLead.right).toBeGreaterThan(from.right);
  expect(reverseEnd).toEqual(from);
  await finishLiquidFrame(frame);
  await expect(frame).toBeHidden();
  await expect(nav).toHaveAttribute('data-anchor-scroll-ended', 'true');

  await recordLiquidFrame(nav);
  await home.click();
  expect(await liquidSample(nav)).toBeNull();
  await expect(current).toHaveText('Home');
});

test('inline navigation still animates with different link heights', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The Liquid frame belongs to the inline header');
  const nav = await openInlineNavigation(page);
  const projects = nav.getByRole('link', { name: 'Projects', exact: true });
  // Model a reader stylesheet that makes a link taller but keeps it inline.
  await projects.evaluate((link) => {
    link.style.minHeight = '52px';
  });
  await recordLiquidFrame(nav);
  await projects.press('Enter');
  await expect(page).toHaveURL(/#projects$/);
  expect(
    await liquidSample(nav),
    'the inline link change should still animate',
  ).not.toBeNull();
});

test('wheel scrolling uses the same liquid frame as link activation without changing the hash', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The Liquid frame belongs to the inline header');
  const nav = await openInlineNavigation(page);
  const home = nav.getByRole('link', { name: 'Home', exact: true });
  const projects = nav.getByRole('link', { name: 'Projects' });
  const frame = nav.locator(frameSelector);
  const heading = page.getByRole('heading', { name: /^projects$/i });
  await expect(home).toHaveAttribute('aria-current', 'true');

  await recordLiquidFrame(nav, 'selection');
  await page.mouse.move(20, 400);
  const distance = await heading.evaluate((element) =>
    Math.ceil(element.getBoundingClientRect().top - 180),
  );
  await page.mouse.wheel(0, distance);
  await expect(projects).toHaveAttribute('aria-current', 'true');
  await expect(heading).toBeInViewport();
  await expect(page).toHaveURL(/\/portfolio\/$/);
  const wheel = await liquidSample(nav);
  expect(
    wheel,
    'crossing into Projects should animate instead of snapping',
  ).not.toBeNull();
  await finishLiquidFrame(frame);
  await expect(frame).toBeHidden();

  await watchAnchorScrollEnd(nav);
  await home.click();
  await expect(nav).toHaveAttribute('data-anchor-scroll-ended', 'true');
  await expect(frame).toBeHidden();
  await recordLiquidFrame(nav);
  await projects.click();
  await expect(page).toHaveURL(/#projects$/);
  expect(await liquidSample(nav)).toEqual(wheel);
  await finishLiquidFrame(frame);
  await expect(frame).toBeHidden();
});

test('a native jump across the page does not select intermediate sections', async ({
  page,
  isMobile,
}) => {
  test.skip(
    isMobile,
    'This journey checks the inline header during a Liquid trip',
  );
  const nav = await openInlineNavigation(page);
  const contact = nav.getByRole('link', { name: 'Contact' });
  await nav.evaluate((element) => {
    const currentText = () =>
      element.querySelector('[aria-current="true"]')?.textContent?.trim();
    const selected = [currentText()];
    const observer = new MutationObserver(() => selected.push(currentText()));
    observer.observe(element, {
      attributes: true,
      attributeFilter: ['aria-current'],
      subtree: true,
    });
    document.addEventListener(
      'scrollend',
      () => {
        observer.disconnect();
        element.dataset.liquidSelections = JSON.stringify(selected);
      },
      { once: true },
    );
  });

  await contact.click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(
    page.getByRole('heading', { name: /^contact$/i }),
  ).toBeInViewport();
  await expect(nav).toHaveAttribute(
    'data-liquid-selections',
    '["Home","Contact"]',
  );
  await expect(contact).toHaveAttribute('aria-current', 'true');
  await expect(nav.locator(frameSelector)).toBeHidden();
});

test('a brief gap in native scroll events does not select a section the jump passes', async ({
  page,
  isMobile,
}) => {
  test.skip(
    isMobile,
    'This journey checks the inline header during a Liquid trip',
  );
  const nav = await openInlineNavigation(page);
  const contact = nav.getByRole('link', { name: 'Contact' });
  await nav.evaluate((element) => {
    const projects = document.getElementById('projects');
    const header = element.closest('header');
    if (!projects || !header) throw new Error('Missing scroll landmarks');

    const view: Pick<Window, 'setTimeout' | 'clearTimeout'> = window;
    const { setTimeout, clearTimeout } = view;
    const gapCallbacks = new Map<number, () => void>();
    const probe = new AbortController();
    let inGap = false;

    // At a real intermediate scroll position, advance just the timers queued
    // by this scroll event, as if 200 ms passed before the next browser frame.
    window.addEventListener(
      'scroll',
      (event) => {
        const bounds = projects.getBoundingClientRect();
        const bottom = header.getBoundingClientRect().bottom;
        const reference = bottom + (window.innerHeight - bottom) * 0.35;
        if (
          event.target !== document ||
          bounds.top > reference ||
          bounds.bottom <= reference
        )
          return;
        inGap = true;
        view.setTimeout = (handler, delay, ...args) => {
          const id = setTimeout.call(view, handler, delay, ...args);
          if (typeof handler === 'function' && (delay ?? 0) <= 200) {
            gapCallbacks.set(id, () => {
              clearTimeout.call(view, id);
              Reflect.apply(handler, view, args);
            });
          }
          return id;
        };
        view.clearTimeout = (id) => {
          if (id !== undefined) gapCallbacks.delete(id);
          clearTimeout.call(view, id);
        };
      },
      { capture: true, signal: probe.signal },
    );

    window.addEventListener(
      'scroll',
      () => {
        if (!inGap) return;
        probe.abort();
        view.setTimeout = setTimeout;
        view.clearTimeout = clearTimeout;
        for (const callback of gapCallbacks.values()) callback();
        const current = element.querySelector('[aria-current="true"]');
        element.dataset.liquidDuringScrollGap = current?.textContent?.trim();
      },
      { signal: probe.signal },
    );
  });

  await contact.click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(nav).toHaveAttribute('data-liquid-during-scroll-gap', 'Contact');
});

test('a queued font layout update does not undo a newer inline selection', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The Liquid frame belongs to the inline header');
  const nav = await openInlineNavigation(page);
  const contact = nav.getByRole('link', { name: 'Contact' });

  const firstFrame = await contact.evaluate(async (link, selector) => {
    if (!(link instanceof HTMLAnchorElement)) throw new Error('Missing anchor');
    const nav = link.closest('nav');
    // Queue the font listener's real layout callback before activating the
    // anchor in the same event turn, without depending on font download speed.
    document.fonts.dispatchEvent(new Event('loadingdone'));
    link.click();
    await new Promise<void>((ready) => requestAnimationFrame(() => ready()));
    return {
      current: nav?.querySelector('[aria-current="true"]')?.textContent?.trim(),
      moving: (nav?.querySelector(selector)?.getAnimations().length ?? 0) > 0,
    };
  }, frameSelector);

  expect(firstFrame).toEqual({ current: 'Contact', moving: true });
  await expect(page).toHaveURL(/#contact$/);
  await expect(nav.locator(frameSelector)).toBeHidden();
  await expect(contact).toHaveAttribute('aria-current', 'true');
});

test('an interrupted trip starts from its visible stretch and stops when reduced motion is enabled', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The Liquid frame belongs to the inline header');
  const nav = await openInlineNavigation(page);
  const contact = nav.getByRole('link', { name: 'Contact' });
  const certifications = nav.getByRole('link', { name: 'Certifications' });
  const frame = nav.locator(frameSelector);

  await recordLiquidFrame(nav);
  await contact.click();
  const firstTrip = await liquidSample(nav);
  expect(firstTrip).not.toBeNull();
  await recordLiquidFrame(nav);
  await certifications.click();
  await expect(page).toHaveURL(/#certifications$/);
  await expect(certifications).toHaveAttribute('aria-current', 'true');
  const retarget = await liquidSample(nav);
  expect(retarget).not.toBeNull();
  expect(retarget!.edges[0]).toEqual(firstTrip!.edges[1]);
  expect(retarget!.edges.at(-1)).toEqual(await linkEdges(certifications));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(frame).toBeHidden();
  await recordLiquidFrame(nav);
  await contact.click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(contact).toHaveAttribute('aria-current', 'true');
  expect(await liquidSample(nav)).toBeNull();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(frame).toBeHidden();
});
