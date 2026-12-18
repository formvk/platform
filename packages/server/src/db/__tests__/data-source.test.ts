import { closeDb, getGlobalDb, GLOBAL_DATA_SOURCE_ID, getDataSource, setDataSourceInitializer } from '../index'

test('closeDb 等待正在打开的数据源并阻止其写回缓存', async () => {
  process.env.PGLITE_DATA_DIR = 'memory://'

  let releaseInitializer: () => void = () => undefined
  const initializerGate = new Promise<void>(resolve => {
    releaseInitializer = resolve
  })

  setDataSourceInitializer(async () => {
    await initializerGate
  })

  try {
    const opening = getGlobalDb()
    const closing = closeDb()

    releaseInitializer()

    await expect(opening).rejects.toThrow('数据源已关闭')
    await closing
    await expect(getDataSource(GLOBAL_DATA_SOURCE_ID)).resolves.toBeDefined()
  } finally {
    setDataSourceInitializer(null)
    delete process.env.PGLITE_DATA_DIR
    await closeDb()
  }
})
