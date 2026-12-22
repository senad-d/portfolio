import { expect, test, type Locator, type Page } from '@playwright/test';

const laneFrameSelector = '[data-project-lane-frame]';
const liveCountSelector = '[aria-live="polite"]';
const mint = 'rgb(126, 231, 135)';
const charcoal = 'rgb(24, 33, 43)';
const cyan = 'rgb(121, 192, 255)';

type Bounds = { left: number; right: number; top: number; height: number };
type LaneTrip = {
  samples: Bounds[];
  duration: number;
  ease: string;
  ink: string;
  fill: string;
  hitTesting: string;
  staticFrames: number;
  inkOnCheckedLabel: string;
  outlineOnFocusedLabel: string;
  count: string;
};

async function openProjectFilters(page: Page) {
  await page.goto('/portfolio/#projects');
  const projects = page.getByRole('region', { name: /^projects$/i });
  const lanes = projects.getByRole('group', { name: 'Filter by lane' });
  const count = projects.locator(liveCountSelector);
  await expect(count).toHaveText(/^Showing [1-9]\d* professional projects?\.$/);
  // Let the first font and layout notifications finish before measuring bounds.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((ready) =>
      requestAnimationFrame(() => requestAnimationFrame(() => ready())),
    );
  });
  return { projects, lanes, count, frame: lanes.locator(laneFrameSelector) };
}

const laneBounds = (radio: Locator) =>
  radio.evaluate((input) => {
    const label = input.closest('label')!;
    const { left, right, top, height } = label.getBoundingClientRect();
    const trackTop = label.parentElement!.getBoundingClientRect().top;
    return { left, right, top: top - trackTop, height };
  });

async function recordLaneTrip(lanes: Locator) {
  await lanes.evaluate(
    (group, { laneFrameSelector, liveCountSelector }) => {
      delete group.dataset.testLaneTrip;
      group.addEventListener(
        'change',
        () => {
          const frame = group.querySelector<HTMLElement>(laneFrameSelector);
          const trip = frame?.getAnimations()[0];
          if (!frame || !trip) {
            group.dataset.testLaneTrip = 'null';
            return;
          }
          // Seek the real animation on the change event: no assumptions about
          // when a browser under CI load will paint a particular frame.
          trip.pause();
          const trackTop = group.getBoundingClientRect().top;
          const samples = [0, 120, 200, 280, 400].map((time) => {
            trip.currentTime = time;
            const { left, right, top, height } = frame.getBoundingClientRect();
            return { left, right, top: top - trackTop, height };
          });
          trip.currentTime = 200;
          const effect = trip.effect as KeyframeEffect;
          const style = getComputedStyle(frame);
          const checkedText = group.querySelector('input:checked + span');
          const focused = group.querySelector('input:focus-visible');
          group.dataset.testLaneTrip = JSON.stringify({
            samples,
            duration: effect.getTiming().duration,
            ease: effect.getKeyframes()[0].easing,
            ink: style.boxShadow,
            fill: style.backgroundColor,
            hitTesting: style.pointerEvents,
            staticFrames: [...group.querySelectorAll('label')].filter(
              (label) => getComputedStyle(label, '::before').content !== 'none',
            ).length,
            inkOnCheckedLabel:
              checkedText && getComputedStyle(checkedText).color,
            outlineOnFocusedLabel:
              focused &&
              getComputedStyle(focused.closest('label')!).outlineColor,
            count: group.closest('section')?.querySelector(liveCountSelector)
              ?.textContent,
          });
        },
        { once: true },
      );
    },
    { laneFrameSelector, liveCountSelector },
  );
}

async function laneTrip(lanes: Locator): Promise<LaneTrip> {
  const sample = JSON.parse(
    (await lanes.getAttribute('data-test-lane-trip')) ?? 'null',
  ) as LaneTrip | null;
  expect(
    sample,
    'a visible frame should travel on a native checked change',
  ).not.toBeNull();
  return sample!;
}

const finishLaneTrip = (frame: Locator) =>
  frame.evaluate((element) => element.getAnimations()[0]?.finish());

const staticFill = (radio: Locator) =>
  radio.evaluate(
    (input) =>
      getComputedStyle(input.closest('label')!, '::before').backgroundColor,
  );

test('project lane choices move one frame in both directions while the results update', async ({
  page,
  isMobile,
}) => {
  const { lanes, frame, projects } = await openProjectFilters(page);
  const all = lanes.getByRole('radio', { name: 'All', exact: true });
  const professional = lanes.getByRole('radio', { name: 'Professional' });
  const personal = lanes.getByRole('radio', { name: 'Personal' });
  const start = await laneBounds(professional);
  const end = await laneBounds(personal);
  const allBounds = await laneBounds(all);
  await expect(professional).toBeChecked();
  expect(await staticFill(professional)).toBe(charcoal);
  await expect(frame).toBeHidden();

  await personal.hover();
  await expect(professional).toBeChecked();
  await expect(frame).toBeHidden();
  await recordLaneTrip(lanes);
  if (isMobile) {
    await personal.tap();
  } else {
    await professional.press('ArrowRight');
    await expect(personal).toBeFocused();
  }
  await expect(personal).toBeChecked();
  const rightward = await laneTrip(lanes);
  const [first, lag, , lead, last] = rightward.samples;
  expect(rightward).toMatchObject({
    duration: 400,
    ease: 'cubic-bezier(0.5, 0, 0.3, 1)',
    fill: charcoal,
    hitTesting: 'none',
    staticFrames: 0,
    inkOnCheckedLabel: mint,
  });
  expect(rightward.ink).toContain(mint);
  expect(rightward.count).toMatch(/^Showing [1-9]\d* personal projects?\.$/);
  if (!isMobile) expect(rightward.outlineOnFocusedLabel).toBe(cyan);
  expect(first).toEqual(start);
  expect(lag.left).toBe(start.left);
  expect(lag.right).toBeGreaterThan(start.right);
  expect(lead.right).toBe(end.right);
  expect(lead.left).toBeLessThan(end.left);
  expect(last).toEqual(end);

  await finishLaneTrip(frame);
  await expect(frame).toBeHidden();
  expect(await staticFill(personal)).toBe(charcoal);
  if (!isMobile) await expect(personal).toBeFocused();
  await recordLaneTrip(lanes);
  if (isMobile) await all.tap();
  else await all.click();
  const leftward = await laneTrip(lanes);
  const [reverseFirst, reverseLag, , reverseLead, reverseLast] =
    leftward.samples;
  expect(reverseFirst).toEqual(end);
  expect(reverseLag.left).toBeLessThan(end.left);
  expect(reverseLag.right).toBe(end.right);
  expect(reverseLead.left).toBe(allBounds.left);
  expect(reverseLead.right).toBeGreaterThan(allBounds.right);
  expect(reverseLast).toEqual(allBounds);
  expect(leftward.count).toMatch(/^Showing [1-9]\d* projects?\.$/);
  await expect(all).toBeChecked();
  await expect(professional).not.toBeChecked();
  await expect(projects.getByRole('heading', { level: 3 })).toHaveCount(
    Number(leftward.count.match(/\d+/)?.[0]),
  );
  expect(await laneBounds(professional)).toEqual(start);
  expect(await laneBounds(personal)).toEqual(end);
  const firstDetails = projects
    .locator('summary')
    .filter({ hasText: 'Details', visible: true })
    .first();
  await firstDetails.click();
  await expect(firstDetails.locator('..')).toHaveJSProperty('open', true);
  await finishLaneTrip(frame);
  await expect(frame).toBeHidden();
  expect(await staticFill(all)).toBe(charcoal);
  await all.click();
  await expect(frame).toBeHidden();
});

test('a reversal starts at the displayed frame and static realignment cancels the trip', async ({
  page,
}) => {
  const { lanes, frame } = await openProjectFilters(page);
  const professional = lanes.getByRole('radio', { name: 'Professional' });
  const personal = lanes.getByRole('radio', { name: 'Personal' });
  await recordLaneTrip(lanes);
  await professional.press('ArrowRight');
  const forward = await laneTrip(lanes);

  await recordLaneTrip(lanes);
  await personal.press('ArrowLeft');
  const reversal = await laneTrip(lanes);
  expect(reversal.samples[0]).toEqual(forward.samples[2]);
  await expect(professional).toBeChecked();
  await expect(professional).toBeFocused();

  const viewport = page.viewportSize()!;
  await page.setViewportSize({
    width: viewport.width + 20,
    height: viewport.height,
  });
  await expect(frame).toBeHidden();
  expect(await staticFill(professional)).toBe(charcoal);

  await recordLaneTrip(lanes);
  await professional.press('ArrowRight');
  await laneTrip(lanes);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(frame).toHaveJSProperty('hidden', true);
  expect(await staticFill(personal)).toBe(charcoal);
  await recordLaneTrip(lanes);
  await personal.press('ArrowLeft');
  await expect(lanes).toHaveAttribute('data-test-lane-trip', 'null');
  await expect(professional).toBeChecked();
  expect(await staticFill(professional)).toBe(charcoal);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(frame).toBeHidden();
});

test('Stack changes leave the checked lane frame static and survive lane changes', async ({
  page,
}) => {
  const { projects, lanes, frame, count } = await openProjectFilters(page);
  const professional = lanes.getByRole('radio', { name: 'Professional' });
  const personal = lanes.getByRole('radio', { name: 'Personal' });
  const stack = projects.getByRole('button', { name: /^Stack/ });
  const android = projects.getByRole('checkbox', {
    name: 'Android',
    exact: true,
  });
  await frame.evaluate((element) => {
    let starts = 0;
    element.dataset.testTripStarts = '0';
    new MutationObserver((records) => {
      starts += records.filter((record) => record.oldValue !== null).length;
      element.dataset.testTripStarts = String(starts);
    }).observe(element, {
      attributes: true,
      attributeFilter: ['hidden'],
      attributeOldValue: true,
    });
  });
  await professional.press('Tab');
  await expect(stack).toBeFocused();
  await stack.press('Enter');
  await expect(stack).toHaveAttribute('aria-expanded', 'true');
  await expect(frame).toBeHidden();
  await android.press('Space');
  await expect(android).toBeChecked();
  await expect(count).toHaveText(
    'Showing 0 professional projects matching 1 stack option.',
  );
  await expect(
    projects.getByText('No projects match this filter yet.'),
  ).toBeVisible();
  await expect(frame).toBeHidden();
  await android.press('Escape');
  await expect(stack).toBeFocused();
  await expect(stack).toHaveAttribute('aria-expanded', 'false');
  await expect(frame).toHaveAttribute('data-test-trip-starts', '0');

  await recordLaneTrip(lanes);
  await personal.click();
  expect((await laneTrip(lanes)).count).toMatch(
    /^Showing [1-9]\d* personal projects? matching 1 stack option\.$/,
  );
  await finishLaneTrip(frame);
  await expect(frame).toBeHidden();
  await stack.click();
  await expect(android).toBeChecked();
  await projects.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(android).not.toBeChecked();
  await expect(count).toHaveText(/^Showing [1-9]\d* personal projects?\.$/);
  await expect(personal).toBeChecked();
  await expect(frame).toHaveAttribute('data-test-trip-starts', '1');
  await expect(frame).toBeHidden();
});
