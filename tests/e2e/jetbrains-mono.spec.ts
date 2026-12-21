import { expect, test, type BrowserContext } from '@playwright/test';

const homePath = '/portfolio/';
const licensePath = `${homePath}fonts/jetbrains-mono/OFL.txt`;

// Resource hints can bypass request routing. Keep all nonlocal connections
// pointed at loopback even before a request is visible to Playwright.
test.use({
  proxy: { server: 'http://127.0.0.1:1', bypass: '127.0.0.1' },
  serviceWorkers: 'block',
});

const blockNonlocalRequests = async (
  context: BrowserContext,
  baseURL: string | undefined,
) => {
  const origin = new URL(homePath, baseURL).origin;
  const blocked: { url: string; resourceType: string }[] = [];

  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = request.url();

    if (new URL(url).origin === origin) {
      await route.continue();
      return;
    }

    blocked.push({ url, resourceType: request.resourceType() });
    await route.abort();
  });

  return blocked;
};

test('loads JetBrains Mono under the portfolio base without external font dependencies', async ({
  baseURL,
  context,
  page,
}) => {
  const blocked = await blockNonlocalRequests(context, baseURL);
  const fonts: { url: string; status: number }[] = [];
  page.on('response', (response) => {
    if (response.request().resourceType() === 'font') {
      fonts.push({ url: response.url(), status: response.status() });
    }
  });

  const home = await page.goto(homePath);
  expect(home?.ok(), 'portfolio homepage response').toBe(true);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  const externalFontLinks = await page
    .locator('head link[rel~="preconnect" i], head link[rel~="stylesheet" i]')
    .evaluateAll((links: HTMLLinkElement[]) =>
      links
        .filter((link) => new URL(link.href).origin !== location.origin)
        .map((link) => ({ rel: link.rel, url: link.href })),
    );
  expect
    .soft(externalFontLinks, 'nonlocal preconnects and stylesheets')
    .toEqual([]);
  expect
    .soft(
      blocked.filter(({ resourceType }) =>
        ['stylesheet', 'font'].includes(resourceType),
      ),
      'blocked nonlocal stylesheet and font requests',
    )
    .toEqual([]);
  const localJetBrainsMono = fonts.filter(({ url }) => {
    const font = new URL(url);

    return (
      font.origin === new URL(page.url()).origin &&
      font.pathname.startsWith(homePath) &&
      /\/jetbrains-mono-variable(?:[.-][^/]+)?\.ttf$/.test(font.pathname)
    );
  });
  expect(
    localJetBrainsMono.map(({ status }) => status),
    'same-origin JetBrains Mono TTF response under the portfolio base',
  ).toContain(200);
});

test('loads the normal JetBrains Mono face for accented text at 400 and 700 and serves its OFL', async ({
  baseURL,
  context,
  page,
}) => {
  await blockNonlocalRequests(context, baseURL);
  const home = await page.goto(homePath);
  expect(home?.ok(), 'portfolio homepage response').toBe(true);

  const brand = page.getByRole('link', { name: 'Senad Dizdarevic — home' });
  await expect(brand).toHaveCSS(
    'font-family',
    /^["']?JetBrains Mono["']?(?:,|$)/,
  );

  for (const weight of [400, 700]) {
    const faces = await page.evaluate(async (fontWeight) => {
      const font = `normal ${fontWeight} 16px "JetBrains Mono"`;
      const wordFaces = await document.fonts.load(font, 'Dizdarević');
      // Checking the accent on its own also catches a Latin-only unicode-range.
      const accentFaces = await document.fonts.load(font, 'ć');

      return wordFaces
        .filter((face) => accentFaces.includes(face))
        .map((face) => ({
          family: face.family,
          status: face.status,
          style: face.style,
          weight: face.weight,
          display: face.display,
        }));
    }, weight);

    expect
      .soft(faces, `loaded normal face for Dizdarević at ${weight}`)
      .toContainEqual({
        family: expect.stringMatching(/^["']?JetBrains Mono["']?$/),
        status: 'loaded',
        style: 'normal',
        weight: '400 700',
        display: 'swap',
      });
  }

  const license = await page.evaluate(async (path) => {
    const response = await fetch(path, { redirect: 'error' });
    const content = await response.text();

    return {
      status: response.status,
      hasAttribution: content.includes('The JetBrains Mono Project Authors'),
      hasOfl: content.includes('SIL OPEN FONT LICENSE Version 1.1'),
    };
  }, licensePath);
  expect(license, 'local JetBrains Mono license').toEqual({
    status: 200,
    hasAttribution: true,
    hasOfl: true,
  });
});
