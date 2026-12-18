import {
  arrayComponents as antdArrayComponents,
  fieldComponents as antdFieldComponents,
  voidComponents as antdVoidComponents,
} from '@formvk/antd-mobile'
import { createSchemaOptions } from '@formvk/react'

import { AvatarField } from './AvatarField'

export { AvatarField } from './AvatarField'

export const { OptionsProvider, fragment: f } = createSchemaOptions({
  components: {
    ...antdFieldComponents,
    AvatarField,
  },
  voidComponents: {
    ...antdVoidComponents,
  },
  arrayComponents: {
    ...antdArrayComponents,
  },
  defaultDecorator: 'FormItem',
})
