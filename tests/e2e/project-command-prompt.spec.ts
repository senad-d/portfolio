import { expect, test, type Locator } from '@playwright/test';

const homePath = '/portfolio/';
const projectTitle = 'Calm&Clear Serverless AWS Platform';

// Freeze transient decoration on the real event, not at a wall-clock delay.
// This also proves navigation and disclosure don't wait for the effect to end.
async function recordHeroLightTrail(link: Locator) {
  await link.evaluate((element) => {
    let pressTrail: Animation[] = [];
    const lightTrail = () =>
      Array.from(element.children).flatMap((child) => child.getAnimations());

    element.addEventListener('pointerdown', () => {
      pressTrail = lightTrail();
      for (const animation of pressTrail) {
        animation.pause();
        animation.currentTime = 203;
      }
      element.dataset.pressTrail = JSON.stringify(
        pressTrail.map((animation) => animation.effect?.getTiming().duration),
      );
    });
    element.addEventListener('click', () => {
      const clickTrail = lightTrail();
      element.dataset.singleTrail = String(
        clickTrail.length === pressTrail.length &&
          clickTrail.every(
            (animation, index) => animation === pressTrail[index],
          ),
      );
    });
  });
}

async function freezeSignalRelay(details: Locator, signal: Locator) {
  const dot = await signal.elementHandle();
  if (!dot) throw new Error('The project title has no signal');
  await details.evaluate((element, cue) => {
    element.addEventListener(
      'click',
      () => {
        for (const animation of cue.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = 415;
        }
      },
      { once: true },
    );
  }, dot);
  await dot.dispose();
}

const signalDurations = (signal: Locator) =>
  signal.evaluate((element) =>
    element
      .getAnimations({ subtree: true })
      .map((animation) => animation.effect?.getTiming().duration),
  );

test('View projects starts one local light trail on press and follows the link before it ends', async ({
  page,
  isMobile,
}) => {
  await page.goto(homePath);
  const link = page.getByRole('link', { name: 'View projects', exact: true });
  const prompt = link
    .locator('[aria-hidden="true"]')
    .getByText('❯', { exact: true });
  await expect(prompt).toHaveCSS('color', 'rgb(3, 4, 9)');
  await recordHeroLightTrail(link);

  if (isMobile) await link.tap();
  else await link.click();

  await expect(page).toHaveURL(/#projects$/);
  await expect(link).toHaveAttribute('data-press-trail', '[465,440,440]');
  await expect(link).toHaveAttribute('data-single-trail', 'true');
  await expect(prompt).toHaveCSS('color', 'rgb(7, 83, 41)');
});

test('Details relays once to the title, fades while open, and clears on filter hide', async ({
  page,
}) => {
  await page.goto(`${homePath}#projects`);
  const title = page.getByRole('heading', { name: projectTitle, exact: true });
  const card = title.locator('..');
  const details = card.locator('summary').filter({ hasText: 'Details' });
  const panel = details.locator('..');
  const signal = title.locator('[aria-hidden="true"]');

  await expect(signal).toHaveCSS('opacity', '0');
  await freezeSignalRelay(details, signal);
  await details.press('Space');
  await expect(panel).toHaveJSProperty('open', true);
  await expect(details).toBeFocused();
  expect(await signalDurations(signal)).toEqual([690, 690]);
  await expect(signal).toHaveCSS('opacity', '1');
  await expect(card.getByText('Problem', { exact: true })).toBeVisible();

  await signal.evaluate(async (element) => {
    const relay = element.getAnimations({ subtree: true });
    for (const animation of relay) animation.play();
    await Promise.all(relay.map((animation) => animation.finished));
  });
  await expect(signal).toHaveCSS('opacity', '0');
  await expect(panel).toHaveJSProperty('open', true);

  await details.press('Enter');
  await expect(panel).toHaveJSProperty('open', false);
  expect(await signalDurations(signal)).toEqual([]);
  await freezeSignalRelay(details, signal);
  await details.press('Enter');
  expect(await signalDurations(signal)).toEqual([690, 690]);
  await page.getByRole('radio', { name: 'Personal', exact: true }).check();
  await expect(card).toBeHidden();
  await page.getByRole('radio', { name: 'Professional', exact: true }).check();
  await expect(panel).toHaveJSProperty('open', false);
  expect(await signalDurations(signal)).toEqual([]);
});

test('reduced motion gives only static feedback while the link is pressed or Details is open', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(homePath);
  const link = page.getByRole('link', { name: 'View projects', exact: true });
  const prompt = link
    .locator('[aria-hidden="true"]')
    .getByText('❯', { exact: true });
  await link.evaluate((element) => {
    const glyph = element.querySelector('[aria-hidden="true"]:nth-child(2)')!;
    element.addEventListener('pointerdown', () => {
      element.dataset.inkOnPress = getComputedStyle(glyph).color;
      element.dataset.animationsOnPress = String(
        element.getAnimations({ subtree: true }).length,
      );
    });
  });
  if (isMobile) await link.tap();
  else await link.click();
  await expect(page).toHaveURL(/#projects$/);
  await expect
    .soft(link)
    .toHaveAttribute('data-ink-on-press', 'rgb(7, 83, 41)');
  await expect.soft(link).toHaveAttribute('data-animations-on-press', '0');
  await expect(prompt).toHaveCSS('color', 'rgb(3, 4, 9)');

  const title = page.getByRole('heading', { name: projectTitle, exact: true });
  const details = title
    .locator('..')
    .locator('summary')
    .filter({ hasText: 'Details' });
  const signal = title.locator('[aria-hidden="true"]');
  await signal.evaluate((dot) => {
    dot.parentElement?.parentElement
      ?.querySelector('summary')
      ?.addEventListener(
        'click',
        () => {
          const opacity = getComputedStyle(dot).opacity;
          dot.dataset.openingFeedback = JSON.stringify({
            opacity,
            animations: dot.getAnimations({ subtree: true }).length,
          });
        },
        { once: true },
      );
  });
  await details.press('Enter');
  await expect
    .soft(signal)
    .toHaveAttribute(
      'data-opening-feedback',
      JSON.stringify({ opacity: '1', animations: 0 }),
    );
  await expect(signal).toHaveCSS('opacity', '1');
  expect(await signalDurations(signal)).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(signal).toHaveCSS('opacity', '0');
  await expect(details.locator('..')).toHaveJSProperty('open', true);
  expect(await signalDurations(signal)).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(signal).toHaveCSS('opacity', '1');
  await details.press('Enter');
  await expect(signal).toHaveCSS('opacity', '0');
});
