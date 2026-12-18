/** Node 22+ 与浏览器都提供 Web Crypto，保证密码哈希两端同构 */
const ALGORITHM = 'PBKDF2'
const DIGEST = 'SHA-256'
/** OWASP 对 PBKDF2-HMAC-SHA256 的推荐迭代次数；旧哈希按自身记录的迭代次数校验 */
const ITERATIONS = 600_000
const SALT_BYTES = 16
const KEY_BITS = 256
const PREFIX = 'pbkdf2'

/** Web Crypto 要求缓冲区基于 ArrayBuffer，不能是可能来自 SharedArrayBuffer 的宽泛类型 */
type Bytes = Uint8Array<ArrayBuffer>

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

function fromHex(hex: string): Bytes | undefined {
  if (hex.length === 0 || hex.length % 2 !== 0 || /[^0-9a-f]/.test(hex)) {
    return undefined
  }

  const bytes = new Uint8Array(hex.length / 2)
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16)
  }
  return bytes
}

async function derive(password: string, salt: Bytes, iterations: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), ALGORITHM, false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: ALGORITHM, hash: DIGEST, salt, iterations }, key, KEY_BITS)
  return new Uint8Array(bits)
}

/** 存储格式：pbkdf2$<迭代次数>$<盐 hex>$<哈希 hex> */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(password, salt, ITERATIONS)
  return [PREFIX, ITERATIONS, toHex(salt), toHex(hash)].join('$')
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [prefix, iterationsRaw, saltRaw, hashRaw] = stored.split('$')

  if (prefix !== PREFIX || !iterationsRaw || !saltRaw || !hashRaw) {
    return false
  }

  const iterations = Number(iterationsRaw)
  const salt = fromHex(saltRaw)
  const expected = fromHex(hashRaw)

  if (!Number.isInteger(iterations) || iterations <= 0 || !salt || !expected) {
    return false
  }

  const actual = await derive(password, salt, iterations)
  return timingSafeEqual(actual, expected)
}

/** 定长比较，避免按字节提前返回泄露哈希信息 */
function timingSafeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false
  }

  let diff = 0
  for (let index = 0; index < left.length; index += 1) {
    diff |= left[index] ^ right[index]
  }
  return diff === 0
}
