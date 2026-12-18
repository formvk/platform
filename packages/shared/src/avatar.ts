/** 头像输出尺寸（正方形边长，像素） */
export const AVATAR_SIZE = 256
/** 头像原图大小上限（5MB） */
export const MAX_AVATAR_FILE_SIZE = 5 * 1024 * 1024

/** 读取图片文件为 data URL */
function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
        return
      }

      reject(new Error('读取图片失败，请重试'))
    }
    reader.onerror = () => reject(new Error('读取图片失败，请重试'))
    reader.readAsDataURL(file)
  })
}

/** 加载图片元素，拿到宽高后才能居中裁剪 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片加载失败，请选择其他图片'))
    image.src = src
  })
}

/**
 * 把用户选择的头像文件压缩并裁剪为 256x256 的 JPEG data URL。
 * 结果直接作为字符串存到用户资料里，不依赖额外的文件上传服务。
 */
export async function readAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件')
  }

  if (file.size > MAX_AVATAR_FILE_SIZE) {
    throw new Error('图片不能超过 5MB')
  }

  const dataUrl = await readFileAsDataUrl(file)
  const image = await loadImage(dataUrl)
  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_SIZE
  canvas.height = AVATAR_SIZE
  const context = canvas.getContext('2d')

  if (!context) {
    return dataUrl
  }

  // 透明背景在 JPEG 里会变黑，先铺浅灰底色
  context.fillStyle = '#f5f5f5'
  context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)

  const scale = Math.max(AVATAR_SIZE / image.width, AVATAR_SIZE / image.height)
  const width = image.width * scale
  const height = image.height * scale
  const offsetX = (AVATAR_SIZE - width) / 2
  const offsetY = (AVATAR_SIZE - height) / 2
  context.drawImage(image, offsetX, offsetY, width, height)

  return canvas.toDataURL('image/jpeg', 0.85)
}
