import { readAvatarFile } from '@platform/shared'
import { Button, Toast } from 'antd-mobile'
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'

import './style.less'

const prefixCls = 'vkm-form-avatar'

export interface AvatarFieldProps {
  value?: string
  onChange?: (value: string) => void
  disabled?: boolean
}

/** 头像字段：上传图片后压缩成 data URL，也支持移除已选头像 */
export function AvatarField(props: AvatarFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    setUploading(true)

    try {
      const avatar = await readAvatarFile(file)
      props.onChange?.(avatar)
    } catch (reason) {
      Toast.show({
        icon: 'fail',
        content: reason instanceof Error ? reason.message : '头像处理失败',
      })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className={prefixCls}>
      <div className={`${prefixCls}__preview`}>
        {props.value ? (
          <img alt="头像" className={`${prefixCls}__image`} src={props.value} />
        ) : (
          <span className={`${prefixCls}__placeholder`}>头像</span>
        )}
      </div>

      <div className={`${prefixCls}__actions`}>
        <input
          ref={inputRef}
          accept="image/*"
          className={`${prefixCls}__input`}
          disabled={props.disabled}
          type="file"
          onChange={event => void handleFileChange(event)}
        />
        <Button disabled={props.disabled} loading={uploading} size="small" onClick={() => inputRef.current?.click()}>
          上传头像
        </Button>
        {props.value ? (
          <Button disabled={props.disabled} size="small" onClick={() => props.onChange?.('')}>
            移除
          </Button>
        ) : null}
      </div>
    </div>
  )
}
