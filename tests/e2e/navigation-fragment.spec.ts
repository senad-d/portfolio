import { expect, test } from '@playwright/test';

const homePath = '/portfolio/';

for (const { entry, fragment } of [
  { entry: 'direct fragment URL', fragment: '#contact' },
  { entry: 'percent-encoded fragment URL', fragment: '#%63ontact' },
  { entry: 'hero Contact link', fragment: null },
]) {
  test(`automatic Contact fragment scrolling stays static from the ${entry}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'The Liquid frame belongs to the inline header');
    const expectedHash = fragment ?? '#contact';
    await page.addInitScript((hash) => {
      const movingSelections: string[] = [];
      new MutationObserver((records) => {
        for (const { target, oldValue } of records) {
          if (
            oldValue === null ||
            !(target instanceof HTMLElement) ||
            !target.matches('[data-nav-liquid-frame]')
          )
            continue;
          const current = target
            .closest('nav')
            ?.querySelector('[aria-current="true"]');
          if (current) movingSelections.push(current.textContent.trim());
        }
        if (movingSelections.length) {
          document.documentElement.dataset.movingSelections =
            JSON.stringify(movingSelections);
        }
      }).observe(document, {
        attributes: true,
        attributeFilter: ['hidden'],
        attributeOldValue: true,
        subtree: true,
      });
      document.addEventListener('scrollend', () => {
        if (location.hash === hash) {
          document.documentElement.dataset.contactScrollEnded = 'true';
        }
      });
    }, expectedHash);

    if (fragment) {
      await page.goto(`${homePath}${fragment}`);
    } else {
      await page.goto(homePath);
      await page
        .getByRole('main')
        .getByRole('link', { name: 'Contact', exact: true })
        .click();
    }

    const root = page.locator('html');
    const nav = page.getByRole('navigation', { name: 'Primary navigation' });
    await expect(page).toHaveURL((url) => url.hash === expectedHash);
    await expect(
      page.getByRole('heading', { name: /^contact$/i }),
    ).toBeInViewport();
    await expect(nav.getByRole('link', { name: 'Contact' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(root).toHaveAttribute('data-contact-scroll-ended', 'true');
    expect(
      await root.getAttribute('data-moving-selections'),
      'the header should not animate while the browser follows a direct fragment',
    ).toBeNull();
  });
}
