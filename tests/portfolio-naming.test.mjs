import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: fileURLToPath(new URL('../', import.meta.url)) });
const genericNames = [
  'utils',
  'util',
  'helpers',
  'helper',
  'misc',
  'common',
  'stuff',
  'temp',
  'tmp',
  'new',
  'other',
];

async function portfolioNamingMessages(filePath, source) {
  const [result] = await eslint.lintText(source, { filePath, warnIgnored: true });
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
  return result.messages.filter((message) => message.ruleId === 'no-restricted-syntax');
}

test('reports generic function and class names but not unrelated data', async () => {
  const source = [
    'export function utils() {}',
    'export class Common {}',
    'export const helpers = () => true;',
    'export const other = class {};',
    "export const cvActions = { new() {}, ['stuff']: () => true };",
    'export class CvDownload { #temp() {} }',
    'export const misc = { common: true };',
    'export const cvPath = (helper: string) => `cv/${helper}.pdf`;',
  ].join('\n');
  const messages = await portfolioNamingMessages('src/lib/cv-variants.ts', source);
  assert.deepEqual(
    messages.map(({ line }) => line),
    [1, 2, 3, 4, 5, 5, 6],
  );
  assert.ok(messages.every(({ message }) => message.includes('src/lib/cv-variants.ts')));
});

test('reports generic callable names through TypeScript as and satisfies wrappers', async () => {
  const source = [
    'type CvPath = () => string;',
    'export const helper = (() => "CV") as CvPath;',
    'export const Common = (class {}) satisfies (new () => object);',
    'export const cvActions = { misc: (() => "CV") as CvPath };',
    'export class CvDownload { #temp = (() => "CV") satisfies CvPath; }',
    'export const utils = (((() => "CV") as CvPath) satisfies CvPath) as CvPath;',
    'export const cvPath = ((() => "CV") satisfies CvPath) as CvPath;',
    'export const cvData = { other: ({ load: (() => "CV") as CvPath }) as { load: CvPath } };',
    'export const stuff = ((load: CvPath) => load())(() => "CV") as string;',
  ].join('\n');
  const messages = await portfolioNamingMessages('src/lib/cv-probe.ts', source);
  assert.deepEqual(
    messages.map(({ line }) => line),
    [2, 3, 4, 5, 6],
  );
});

test('reports generic names in assignments that create new callables', async () => {
  const source = [
    'export let helper;',
    'helper = () => "CV";',
    'export let Common;',
    'Common = class {};',
    'export let cvPath;',
    'cvPath = () => "CV";',
    'export let misc;',
    'misc = { common: true };',
    'export let other;',
    'other = cvPath;',
    'export let temp, tmp, util;',
    'type CvPath = () => string;',
    'temp ??= (() => "CV") as CvPath;',
    'tmp ||= function () {};',
    'util &&= class {};',
  ].join('\n');
  const messages = await portfolioNamingMessages('src/lib/cv-probe.ts', source);
  assert.deepEqual(
    messages.map(({ line }) => line),
    [2, 4, 13, 14, 15],
  );
});

test('reports generic callable defaults in destructuring declarations', async () => {
  const source = [
    'export const { helper = () => "CV" } = {} as { helper?: () => string };',
    'export const [common = class {}] = [];',
    'export const { helper: cvPath = () => "CV" } = {} as { helper?: () => string };',
    'export const [CvDocument = class {}, other = "CV"] = [];',
    'export const { misc = 0 } = {} as { misc?: number };',
  ].join('\n');
  const messages = await portfolioNamingMessages('src/lib/cv-probe.ts', source);
  assert.deepEqual(
    messages.map(({ line }) => line),
    [1, 2],
  );
});

test('reports generic static template keys only when they name callables', async () => {
  const source = [
    'export class CvDownload {',
    '  [`helper`]() {}',
    '  [`cvPath`]() {}',
    '  [`other`] = "CV";',
    '  [`helper${"Path"}`]() {}',
    '}',
  ].join('\n');
  const messages = await portfolioNamingMessages('src/lib/cv-probe.ts', source);
  assert.deepEqual(
    messages.map(({ line }) => line),
    [2],
  );
});

test('reports every denied file stem and directory segment', async () => {
  for (const name of genericNames) {
    const file = `src/lib/${name}.spec.ts`;
    const descendant = `docs/${name}/cv/README.md`;
    assert.equal((await portfolioNamingMessages(file, 'export {};')).length, 1, file);
    assert.equal((await portfolioNamingMessages(descendant, '# CV')).length, 1, descendant);
  }
});

test('reports symbol names in Astro and the path of the component only once', async () => {
  const source = [
    '---',
    "const helper = () => 'CV';",
    '---',
    '<p>{helper()}</p>',
    '<script>',
    '  const other = () => true;',
    '  other();',
    '</script>',
  ].join('\n');
  const messages = await portfolioNamingMessages('src/components/common/CvDownload.astro', source);
  assert.equal(messages.filter(({ message }) => message.includes('file or directory')).length, 1);
  assert.deepEqual(
    messages.filter(({ message }) => message.includes('function or class')).map(({ line }) => line),
    [2, 6],
  );
});

test('checks non-code file names and leaves domain-specific words intact', async () => {
  const cases = [
    ['public/Utils.svg', '<svg/>', 1],
    ['docs/Common/CV', '# CV', 1],
    ['docs/other', '# CV', 1],
    ['src/components/Helper.astro', '<p>CV</p>', 1],
    ['src/lib/cv-helpers.ts', 'export function cvHelper() {}', 0],
    ['docs/common-projects/CV.md', '# CV', 0],
  ];
  for (const [file, source, count] of cases) {
    assert.equal((await portfolioNamingMessages(file, source)).length, count, file);
  }
});
