import { rm } from 'node:fs/promises'

/** tsc 不会删除已移除文件对应的旧产物，构建前先清空 dist */
await rm(new URL('../dist', import.meta.url), { recursive: true, force: true })
