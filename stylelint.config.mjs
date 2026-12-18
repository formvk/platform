const classPattern = prefix =>
  `^${prefix}-[a-z0-9]+(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$`

const classRule = prefix => [
  classPattern(prefix),
  {
    message: `类名必须以 ${prefix}- 开头，子级用 __、修饰符用 -- 拼接`,
    resolveNestedSelectors: true,
  },
]

/** @type {import('stylelint').Config} */
export default {
  rules: {
    'selector-class-pattern': classRule('vk'),
  },
  overrides: [
    {
      files: ['**/*.less'],
      customSyntax: 'postcss-less',
    },
    {
      files: ['apps/pc/**/*.less', 'packages/pc/**/*.less'],
      rules: { 'selector-class-pattern': classRule('vk') },
    },
    {
      files: ['apps/mobile/**/*.less', 'packages/mobile/**/*.less'],
      rules: { 'selector-class-pattern': classRule('vkm') },
    },
    {
      files: ['apps/admin/**/*.less', 'packages/admin/pc/**/*.less'],
      rules: { 'selector-class-pattern': classRule('va') },
    },
    {
      files: ['apps/admin-mobile/**/*.less', 'packages/admin/mobile/**/*.less'],
      rules: { 'selector-class-pattern': classRule('vam') },
    },
  ],
}
