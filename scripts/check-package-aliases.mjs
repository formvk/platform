import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { packageRoots } from '../vite.aliases.ts'

/**
 * 包内别名（如 `server/db`）只在所属包内部有效，跨包必须写 `@platform/*`。
 * TS 的 paths 按编译项目生效、无法按导入方区分，构建期 alias 也只看得到解析结果，
 * 因此用这个脚本在 `pnpm check` 阶段拦住跨包误用。
 */
const root = fileURLToPath(new URL('..', import.meta.url))
const prefixes = Object.keys(packageRoots)
const specifierRe = /(?:\bfrom\s+|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' || entry.name === 'dist' ? [] : walk(full)
    return /\.(?:ts|tsx|mts)$/.test(entry.name) ? [full] : []
  })
}

/** 文件所属的包前缀；apps 与 portal 里的文件不属于任何包 */
function findOwner(file) {
  const relative = path.relative(root, file).split(path.sep).join('/')
  return Object.entries(packageRoots).find(([, dir]) => relative.startsWith(`${dir}/`))?.[0]
}

const problems = []

// portal 不扫描：它的 `pc/App`、`m/App` 是模块联邦 remote 名，和包别名长得一样
for (const target of ['apps', 'packages']) {
  const dir = path.join(root, target)

  for (const file of walk(dir)) {
    const owner = findOwner(file)
    const relative = path.relative(root, file)

    for (const match of fs.readFileSync(file, 'utf8').matchAll(specifierRe)) {
      const specifier = match[1]
      const prefix = prefixes.find(name => specifier.startsWith(`${name}/`))

      if (prefix && prefix !== owner) {
        problems.push(
          `${relative} → ${specifier}（只能用于 ${packageRoots[prefix]} 包内，跨包请用 @platform/${prefix}）`
        )
      }
    }
  }
}

if (problems.length) {
  console.error(`包内别名不能跨包使用：\n${problems.map(problem => `- ${problem}`).join('\n')}`)
  process.exit(1)
}
