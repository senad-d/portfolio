import { expect, test } from '@playwright/test';

test('admin page declares one pinned Decap CMS script with integrity and anonymous CORS', async ({
  request,
}) => {
  const response = await request.get('/portfolio/admin/index.html', {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(200);

  const html = await response.text();
  expect(html).toContain('<title>Portfolio CMS</title>');

  // Inspect the static response only; never load or run the CMS script.
  const markup = html.replace(/<!--[\s\S]*?-->/g, '');
  const scripts = markup.match(/<script(?=[\s/>])[^>]*>/gi) ?? [];
  expect(scripts).toHaveLength(1);
  const [script = ''] = scripts;

  const attributes = Array.from(
    script.matchAll(
      /\s(src|integrity|crossorigin)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    ),
    ([, name, doubleQuoted, singleQuoted, unquoted]) => [
      name.toLowerCase(),
      doubleQuoted ?? singleQuoted ?? unquoted,
    ],
  );
  expect(Object.fromEntries(attributes)).toEqual({
    src: 'https://unpkg.com/decap-cms@3.20.0/dist/decap-cms.js',
    integrity:
      'sha384-HwuwUUFG7xQ+KVx/w3JXTR0f8lFB70dK+z1dLpZcbwrE2d8r6b18AxDgX4iuUl12',
    crossorigin: 'anonymous',
  });
  expect(attributes).toHaveLength(3);
});

test('admin config is served beside the editor with the GitHub projects collection', async ({
  request,
}) => {
  const config = await request.get('/portfolio/admin/config.yml', {
    maxRedirects: 0,
  });
  expect(config.status()).toBe(200);

  const yaml = await config.text();
  expect(yaml).toMatch(/^backend:\r?\n {2}name: github\s*$/m);
  expect(yaml).toMatch(
    /^collections:\r?\n {2}- name: projects\r?\n {4}label: Projects\r?\n {4}folder: src\/content\/projects\s*$/m,
  );
});
