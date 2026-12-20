import js from '@eslint/js';
import eslintPluginAstro from 'eslint-plugin-astro';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const portfolioSourceFiles = '**/*.{astro,js,jsx,mjs,cjs,ts,tsx,mts,cts}';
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
const genericIdentifier = `/^(?:${genericNames.join('|')})$/i`;
const genericPathName = `{${genericNames
  .map((name) => [...name].map((letter) => `[${letter}${letter.toUpperCase()}]`).join(''))
  .join(',')}}`;
const genericPaths = [
  `**/${genericPathName}`,
  `**/${genericPathName}.*`,
  `**/${genericPathName}/**/?*`,
];

const callableExpression = '/^(?:ArrowFunctionExpression|FunctionExpression|ClassExpression)$/';
const typeScriptWrapper = ':matches(TSAsExpression, TSSatisfiesExpression)';
const callableAt = (field) => {
  // Between the outer wrapper and the callable, each node must be a wrapper's own expression.
  const wrappedCallable = `[type=${callableExpression}].expression:not(* :not(${typeScriptWrapper}.expression) *)`;
  return `:matches([${field}.type=${callableExpression}], :has(> ${typeScriptWrapper}.${field}:has(${wrappedCallable})))`;
};
const namingAssignment = 'AssignmentExpression:matches([operator="="], [operator="&&="], [operator="||="], [operator="??="])';
const callableProperty = `:matches(MethodDefinition, TSAbstractMethodDefinition, :matches(Property, PropertyDefinition)${callableAt('value')})`;
const genericSymbol = {
  selector: [
    `:matches(FunctionDeclaration, FunctionExpression, TSDeclareFunction, ClassDeclaration, ClassExpression) > Identifier.id[name=${genericIdentifier}]`,
    `VariableDeclarator${callableAt('init')} > Identifier.id[name=${genericIdentifier}]`,
    `VariableDeclarator > :matches(ObjectPattern, ArrayPattern).id AssignmentPattern${callableAt('right')} > Identifier.left[name=${genericIdentifier}]`,
    `${namingAssignment}${callableAt('right')} > Identifier.left[name=${genericIdentifier}]`,
    `${callableProperty}[computed=false] > :matches(Identifier, PrivateIdentifier).key[name=${genericIdentifier}]`,
    `${callableProperty} > Literal.key[value=${genericIdentifier}]`,
    `${callableProperty} > TemplateLiteral.key[expressions.length=0][quasis.0.value.cooked=${genericIdentifier}]`,
  ].join(', '),
  message:
    'This function or class name is generic. Name it for the portfolio behavior it provides, as src/lib/cv-variants.ts does with cvPath.',
};
const genericPath = {
  selector: 'Program',
  message:
    'This file or directory name is generic. Name it for the portfolio content it holds, as in src/lib/cv-variants.ts.',
};

export default [
  {
    ignores: ['dist/', '.astro/', 'node_modules/', 'tmp/'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...eslintPluginAstro.configs['flat/recommended'],
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.astro'],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },
  eslintConfigPrettier,
  {
    files: [portfolioSourceFiles],
    rules: { 'no-restricted-syntax': ['error', genericSymbol] },
  },
  {
    files: genericPaths,
    // Astro already checks the physical component path before its virtual scripts.
    ignores: ['**/*.astro/[0-9]*.{js,ts}'],
    rules: { 'no-restricted-syntax': ['error', genericSymbol, genericPath] },
  },
  {
    files: genericPaths,
    ignores: [portfolioSourceFiles],
    // Check paths of non-code files without parsing their contents as JavaScript.
    processor: {
      preprocess: () => [''],
      postprocess: ([messages]) => messages,
    },
  },
];
