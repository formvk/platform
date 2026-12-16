/** mock 数据统一落在这个库，库名与版本变更时需升版本并在 onupgradeneeded 里补建仓库 */
const DATABASE_NAME = 'platform-mock'

const DATABASE_VERSION = 1

/** 注册用户，id 自增 */
export const USER_STORE = 'users'

/** 登录会话，token 为主键，退出或过期后失效 */
export const SESSION_STORE = 'sessions'

export type StoreName = typeof USER_STORE | typeof SESSION_STORE

let opening: Promise<IDBDatabase> | null = null

/** 懒打开数据库：同一 origin 下多个标签页共享同一份数据，刷新后仍在 */
function openDatabase(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)

    request.onupgradeneeded = () => {
      const database = request.result

      if (!database.objectStoreNames.contains(USER_STORE)) {
        database.createObjectStore(USER_STORE, { keyPath: 'id', autoIncrement: true })
      }

      if (!database.objectStoreNames.contains(SESSION_STORE)) {
        database.createObjectStore(SESSION_STORE, { keyPath: 'token' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('打开 mock 数据库失败'))
  }).catch(error => {
    // 打开失败（如隐私模式禁用 IndexedDB）时清空缓存，下次重新尝试
    opening = null
    throw error
  })

  return opening
}

async function withStore<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  run: (target: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const database = await openDatabase()

  return new Promise<T>((resolve, reject) => {
    const request = run(database.transaction(store, mode).objectStore(store))

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error(`mock 数据库操作失败：${store}`))
  })
}

export function readAll<T>(store: StoreName): Promise<T[]> {
  return withStore<T[]>(store, 'readonly', target => target.getAll() as IDBRequest<T[]>)
}

export function readOne<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  return withStore<T | undefined>(store, 'readonly', target => target.get(key) as IDBRequest<T | undefined>)
}

export function count(store: StoreName): Promise<number> {
  return withStore<number>(store, 'readonly', target => target.count())
}

export function write(store: StoreName, value: unknown): Promise<IDBValidKey> {
  return withStore<IDBValidKey>(store, 'readwrite', target => target.put(value))
}

export function remove(store: StoreName, key: IDBValidKey): Promise<undefined> {
  return withStore<undefined>(store, 'readwrite', target => target.delete(key))
}
