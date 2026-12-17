import { defineConfig } from 'vite-plus'

import { decoratorPlugin } from './packages/server/src/browser/vite.mts'
import { packageAliases } from './vite.aliases'

export default defineConfig({
  resolve: {
    alias: packageAliases,
  },
  plugins: [decoratorPlugin()],
  fmt: {
    printWidth: 120,
    tabWidth: 2,
    useTabs: false,
    singleQuote: true,
    semi: false,
    trailingComma: 'es5',
    bracketSpacing: true,
    arrowParens: 'avoid',
    sortImports: true,
    sortPackageJson: true,
    ignorePatterns: ['**/dist/**', '**/node_modules/**', 'packages/server/src/db/migrations/meta/**'],
  },
  lint: {
    plugins: ['eslint', 'typescript', 'import', 'react'],
    env: {
      browser: true,
      node: true,
    },
    ignorePatterns: ['**/dist/**', '**/@mf-types/**'],
    rules: {
      'react/rules-of-hooks': 'error',
      'react/only-export-components': ['warn', { allowConstantExport: true }],
      'typescript/consistent-type-imports': 'warn',
      'typescript/no-explicit-any': 'warn',
      'eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'import/no-duplicates': 'warn',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        // 环境声明里的 import() 类型无法用顶层 import type 代替
        files: ['**/*.d.ts'],
        rules: {
          'typescript/consistent-type-imports': 'off',
        },
      },
      {
        // types 包会被服务端 nodenext 编译直接读取，内部相对导入必须带 .js 扩展名
        files: ['packages/types/**'],
        rules: {
          'import/extensions': ['error', 'ignorePackages'],
        },
      },
    ],
  },
  staged: {
    '*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}': ['vp lint --fix', 'vp fmt'],
    '*.less': ['stylelint --fix', 'vp fmt'],
    '*.{json,jsonc,md,mdx,css,scss,html,yml,yaml}': ['vp fmt'],
  },
  test: {
    // 测试用全局 API（expect / test 等），单测文件不需要逐个 import
    globals: true,
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
})
