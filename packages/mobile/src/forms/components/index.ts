import {
  arrayComponents as antdArrayComponents,
  fieldComponents as antdFieldComponents,
  voidComponents as antdVoidComponents,
} from "@formvk/antd-mobile";
import { createSchemaOptions } from "@formvk/react";

export const { OptionsProvider, fragment: f } = createSchemaOptions({
  components: {
    ...antdFieldComponents,
  },
  voidComponents: {
    ...antdVoidComponents,
  },
  arrayComponents: {
    ...antdArrayComponents,
  },
  defaultDecorator: "FormItem",
});
