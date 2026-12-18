import {
  closeDb,
  DEFAULT_DATA_SOURCE_ID,
  getDataSource,
  isDataSourceRegistered,
  setDataSourceInitializer,
} from '../index'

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
    const opening = getDataSource(DEFAULT_DATA_SOURCE_ID)
    const closing = closeDb()

    releaseInitializer()

    await expect(opening).rejects.toThrow('数据源已关闭')
    await closing
    expect(isDataSourceRegistered(DEFAULT_DATA_SOURCE_ID)).toBe(true)
  } finally {
    setDataSourceInitializer(null)
    delete process.env.PGLITE_DATA_DIR
    await closeDb()
  }
})
