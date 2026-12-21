import { expect, test } from '@playwright/test';
import type { z } from 'astro/zod';

const httpsProjectLinks = {
  github: 'https://github.com/example/project',
  npm: 'https://www.npmjs.com/package/example',
  live: 'https://example.org/',
  caseStudy: 'https://example.org/case-study',
};

const projectLinksModulePath = '../../src/lib/project-links.ts';

async function loadProjectLinksSchema() {
  // Load per test so an absent schema fails the case rather than test discovery.
  const { projectLinksSchema }: { projectLinksSchema: z.ZodType } =
    await import(projectLinksModulePath);
  return projectLinksSchema;
}

function expectProjectLinkFieldError(
  result: z.ZodSafeParseResult<unknown>,
  field: string,
) {
  expect(result.success).toBe(false);
  if (!result.success) {
    expect(result.error.issues.map(({ path }) => path)).toContainEqual([field]);
  }
}

for (const [field, url] of Object.entries(httpsProjectLinks)) {
  test(`accepts an HTTPS ${field} link on its own without changing it`, async () => {
    const schema = await loadProjectLinksSchema();
    const links = { [field]: url };
    expect(schema.safeParse(links)).toMatchObject({
      success: true,
      data: links,
    });
  });

  test(`rejects HTTP in ${field} even beside a valid link`, async () => {
    const schema = await loadProjectLinksSchema();
    const httpUrl = new URL(url);
    httpUrl.protocol = 'http:';
    const links = { [field]: httpUrl.href };
    const validLink =
      field === 'live'
        ? { caseStudy: httpsProjectLinks.caseStudy }
        : { live: httpsProjectLinks.live };

    expectProjectLinkFieldError(schema.safeParse(links), field);
    expectProjectLinkFieldError(
      schema.safeParse({ ...validLink, ...links }),
      field,
    );
  });
}

test('requires at least one project link with the existing message', async () => {
  const schema = await loadProjectLinksSchema();
  expect(schema.safeParse({})).toMatchObject({
    success: false,
    error: {
      issues: expect.arrayContaining([
        expect.objectContaining({
          path: [],
          message:
            'Provide at least one link in links.github, links.npm, links.live, or links.caseStudy.',
        }),
      ]),
    },
  });
});

test('reports invalid and relative URLs as field errors without throwing', async () => {
  const schema = await loadProjectLinksSchema();
  for (const live of ['not a URL', '/projects/example']) {
    expectProjectLinkFieldError(schema.safeParse({ live }), 'live');
  }
});

test('rejects tabs and line breaks in a live project link', async () => {
  const schema = await loadProjectLinksSchema();
  for (const [label, whitespace] of [
    ['TAB', '\t'],
    ['LF', '\n'],
    ['CR', '\r'],
  ]) {
    await test.step(label, () => {
      const live = `${httpsProjectLinks.live}${whitespace}`;
      expectProjectLinkFieldError(schema.safeParse({ live }), 'live');
    });
  }
});

for (const { field, mixedCaseUrl, otherServiceUrl } of [
  {
    field: 'github',
    mixedCaseUrl: 'https://GitHub.com/example/project',
    otherServiceUrl: httpsProjectLinks.npm,
  },
  {
    field: 'npm',
    mixedCaseUrl: 'https://www.Npmjs.com/package/example',
    otherServiceUrl: httpsProjectLinks.github,
  },
]) {
  test(`accepts the normalized ${field} host without rewriting the URL`, async () => {
    const schema = await loadProjectLinksSchema();
    const links = { [field]: mixedCaseUrl };
    expect(schema.safeParse(links)).toMatchObject({
      success: true,
      data: links,
    });
  });

  for (const { label, url } of [
    { label: 'a generic HTTPS host', url: httpsProjectLinks.live },
    { label: 'the other service host', url: otherServiceUrl },
  ]) {
    test(`rejects ${label} in ${field}`, async () => {
      const schema = await loadProjectLinksSchema();
      expectProjectLinkFieldError(schema.safeParse({ [field]: url }), field);
    });
  }
}
