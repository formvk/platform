import { fileURLToPath } from 'node:url'

/**
 * packages/* 内部源码别名：包内导入用 `<包名>/*`（如 `server/db`），
 * 跨包仍然走包名 `@platform/*`；与根 tsconfig.json 的 paths 保持一致。
 */
/** 包短前缀 → 包目录，别名与 lint 约束共用这份映射 */
export const packageRoots: Record<string, string> = {
  server: 'packages/server',
  shared: 'packages/shared',
  types: 'packages/types',
  hooks: 'packages/hooks',
  components: 'packages/components',
  core: 'packages/core',
  pc: 'packages/pc',
  mobile: 'packages/mobile',
  'admin-core': 'packages/admin/core',
  'admin-pc': 'packages/admin/pc',
  'admin-mobile': 'packages/admin/mobile',
}

export const packageAliases = Object.entries(packageRoots).map(([name, root]) => ({
  find: `${name}/`,
  replacement: fileURLToPath(new URL(`./${root}/src/`, import.meta.url)),
}))
