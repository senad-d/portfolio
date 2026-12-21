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
const callableExpressionSelector = `[type=${callableExpression}]`;
const typeScriptWrapper = ':matches(TSAsExpression, TSInstantiationExpression, TSNonNullExpression, TSSatisfiesExpression, TSTypeAssertion)';
const wrappedExpressionAt = (field, expression) => {
  // Between the outer wrapper and the match, each node must be a wrapper's own expression.
  const wrappedExpression = `${expression}.expression:not(* :not(${typeScriptWrapper}.expression) *)`;
  return `${typeScriptWrapper}.${field}:has(${wrappedExpression})`;
};
const callableAt = (field) =>
  `:matches([${field}.type=${callableExpression}], :has(> ${wrappedExpressionAt(field, callableExpressionSelector)}))`;
const namingAssignment = ':matches(AssignmentPattern, AssignmentExpression:matches([operator="="], [operator="&&="], [operator="||="], [operator="??="]))';
const callableProperty = `:matches(MethodDefinition, TSAbstractMethodDefinition, :matches(AccessorProperty, Property, PropertyDefinition)${callableAt('value')})`;
const callableAssignment = `${namingAssignment}${callableAt('right')}`;
const genericAssignedIdentifier = `Identifier[name=${genericIdentifier}]`;
const genericStaticName = `:matches(Literal[value=${genericIdentifier}], TemplateLiteral[expressions.length=0][quasis.0.value.cooked=${genericIdentifier}])`;
const callableNamesAt = (field) => [
  ['[computed=false]', `:matches(Identifier, PrivateIdentifier).${field}[name=${genericIdentifier}]`],
  ['', `${genericStaticName}.${field}`],
  ['[computed=true]', wrappedExpressionAt(field, genericStaticName)],
];
const callableNameSelectors = (selector, field) =>
  callableNamesAt(field).map(([guard, name]) => `${selector}${guard} > ${name}`);
const genericAssignedMember = `MemberExpression:matches(${callableNamesAt('property')
  .map(([guard, name]) => `${guard}:has(> ${name})`)
  .join(', ')})`;
const genericAssignedTarget = `:matches(${genericAssignedIdentifier}, ${genericAssignedMember})`;
const genericSymbol = {
  selector: [
    `:matches(FunctionDeclaration, FunctionExpression, TSDeclareFunction, ClassDeclaration, ClassExpression) > Identifier.id[name=${genericIdentifier}]`,
    `VariableDeclarator${callableAt('init')} > Identifier.id[name=${genericIdentifier}]`,
    `${callableAssignment} > ${genericAssignedIdentifier}.left`,
    `${callableAssignment} > ${wrappedExpressionAt('left', genericAssignedTarget)}`,
    ...callableNameSelectors(callableProperty, 'key'),
    ...callableNameSelectors(`${callableAssignment} > MemberExpression.left`, 'property'),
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
    ignores: ['dist/', '.astro/', 'node_modules/'],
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
