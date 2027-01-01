const testFiles = ['*.test.ts', '*.test.tsx'];

// the parts of the selectors for tests that check nothing, in the last override below
const EXPECT = 'CallExpression[callee.name="expect"]';
const EXPECT_CHAIN =
	'MemberExpression:matches([object.callee.name="expect"], [object.object.callee.name="expect"], [object.object.object.callee.name="expect"])';
const MODIFIER = '/^(not|resolves|rejects)$/';
const FOR_EACH = 'CallExpression[callee.property.name="forEach"]';

module.exports = {
	parser: '@typescript-eslint/parser',
	parserOptions: {
		ecmaVersion: 2020,
		sourceType: 'module',
	},
	// tests get the plugin, and none of its rules: a comment in a test that names one is an error without it
	plugins: ['@typescript-eslint'],
	ignorePatterns: ["**/docs", "**/dist", "./packages/snapps"],
	overrides: [
		{
			// the rules for production code
			files: ['*'],
			excludedFiles: testFiles,
			extends: [
				'plugin:@typescript-eslint/recommended', // uses the recommended rules from the @typescript-eslint/eslint-plugin
				'prettier', // disable ESLint rules from @typescript-eslint/eslint-plugin that would conflict with prettier
			],
			rules: {
				// add rules... or dont...
				'no-debugger': 'error',
				'@typescript-eslint/ban-ts-comment': [
					'error',
					{'ts-ignore': 'allow-with-description'},
				],
				'@typescript-eslint/no-explicit-any': 'off',

				// todo turn these on
				'@typescript-eslint/no-non-null-assertion': 'off',
				'@typescript-eslint/no-non-null-asserted-optional-chain': 'off',

				'@typescript-eslint/no-empty-function': 'error',
				"@typescript-eslint/no-unused-vars": [
					"error",
					{
						"varsIgnorePattern": "^(h|jsx|_)$"
					}
				],
			},
		},
		{
			// Tests get this rule only. It finds the ones that pass whatever the code does.
			files: testFiles,
			rules: {
				'no-restricted-syntax': [
					'error',
					{
						selector: `:not(MemberExpression, CallExpression) > ${EXPECT_CHAIN}[property.name!=${MODIFIER}]`,
						message: 'This matcher is never called, so it checks nothing. Add the parentheses: `expect(a).toBeDefined()`.',
					},
					{
						selector: `:matches(ExpressionStatement, AwaitExpression, CallExpression > ArrowFunctionExpression) > :matches(${EXPECT}, ${EXPECT_CHAIN}[property.name=${MODIFIER}])`,
						message: 'This `expect` has no matcher, so it checks nothing. Add one: `expect(a).toBe(5)`, not `expect(a == 5)`.',
					},
					{
						selector: `${FOR_EACH} > :function[async=true]`,
						message: '`forEach` does not wait for an async callback, so the test can end before its checks run. Write a `for...of` loop.',
					},
					{
						selector: `:matches(ExpressionStatement, ${FOR_EACH} > ArrowFunctionExpression) > CallExpression[callee.name="waitFor"]`,
						message: 'Nothing waits for this `waitFor`, so the test can end before its checks run. Write `await waitFor(...)`.',
					},
				],
			},
		},
	],
	settings: {
		"preact": {
			"pragma": "h"
		}
	}
};

