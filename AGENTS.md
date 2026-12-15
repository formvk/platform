# AGENTS.md

本文件记录本仓库的协作约定，改动代码前请先阅读。

## 仓库结构

```
portal/    四端统一入口（模块联邦 host，只处理 /platform 与 /platform/admin，无业务代码）
apps/
  pc/        PC 端运行时壳（模块联邦 remote，base /platform/pc/）
  mobile/    移动端运行时壳（模块联邦 remote，base /platform/m/）
  admin/     配置后台 PC 运行时壳（模块联邦 remote，base /platform/admin/pc/）
  admin-mobile/ 配置后台移动端运行时壳（模块联邦 remote，base /platform/admin/m/）
  server/    NestJS 运行时壳（NodeAdapter、模块、控制器，端口 3000）
packages/
  shared/         所有端公用的工具方法，无框架依赖
  types/          所有端基础公用类型（仅类型，无运行时产物）
  hooks/          所有端公用的 React hooks
  components/     所有端公用的组件与 icons
  core/           应用模型与 hooks
  pc/             PC 端容器、组件与表单/图表实现
  mobile/         移动端容器、组件与表单/图表实现
  admin/core/     配置后台模型与 hooks
  admin/pc/       配置后台 PC 端容器、组件与表单/图表实现
  admin/mobile/   配置后台移动端容器、组件与表单/图表实现
  server/         服务端核心逻辑（usecases、ports、db 迁移与仓储、Node 驱动、浏览器内运行时）
```

依赖方向：

```
apps/server → packages/server → packages/types
apps/* → packages/{pc,mobile} / packages/admin/{pc,mobile} → core / admin-core → hooks / components / shared / types
apps/* → @platform/server/browser（浏览器内本地服务：Service Worker、Worker、注册器与 Vite 插件）
portal → 运行时通过模块联邦加载 apps/* 暴露的 ./App（无编译期依赖）
```

- 业务用例（usecases）与端口（ports）统一放 `packages/server`，不得依赖 Nest 或 Node API；Nest 模块、控制器等运行时装配保留在 `apps/server`；服务端可依赖 `@platform/types`，前后端包之间不得互相引用。
- 页面与 UI 放 `packages/{pc,mobile,admin/pc,admin/mobile}`，数据与 hooks 放 `core` / `admin/core`，跨端通用能力下沉到 `shared` / `hooks` / `components`，跨端类型放 `types`。

## 前端包目录结构

`packages/{pc,mobile}` 与 `packages/admin/{pc,mobile}` 统一按以下结构组织，页面级组件放 `containers`，不再单独建 `pages` 目录：

```
src/
  components/   基础公共组件，仅依赖本包的 shared 与 hocs 目录
  containers/   业务容器组件，当前包内最大粒度的组合组件（页面级）
  shared/       当前端的公共方法；四端通用放 packages/shared，双端通用放对应 core/src/shared
  hocs/         当前端高阶组件
  hooks/        当前端公用 hooks
  types/        当前端公用类型
  forms/        当前端表单相关实现
    hooks/        表单相关 hook
    components/   表单相关组件
    shared/       表单字段相关公共方法
  charts/       当前端图表相关实现
    hooks/        图表相关 hook
    components/   图表相关组件
    shared/       图表相关公共方法
```

- 依赖方向固定为 `containers → forms / charts / components`，`components` 不得反向依赖 `containers`、`forms`、`charts`。
- 每个目录的 `index.ts` 既是占位（无内容时写 `export {}`）也是 barrel：`forms/index.ts` 导出 `components` / `hooks` / `shared`，包根 `src/index.ts` 导出 `charts` / `components` / `containers` / `forms` / `hocs` / `hooks` / `shared` / `types`，不使用 `.gitkeep` 之类的占位文件。

## 技术栈与工具链

React 19、React Router 8（`react-router`）、antd 6（PC 与配置后台）、antd-mobile 5（移动端）、NestJS 12（`@nestjs/platform-node` / `NodeAdapter`）、Less、Vite+（`vp` CLI）。

- 统一使用 `vp`：`vp dev` / `vp build` / `vp check` / `vp lint` / `vp fmt` / `vp test`。不要新增独立的 vite / vitest / eslint / prettier 配置文件。
- 测试统一从 `vite-plus/test` 引入 `expect` / `test`，不要额外声明 vitest 依赖。
- 依赖版本统一写在 `pnpm-workspace.yaml` 的 catalog，包内用 `catalog:`；typescript、vite、vite-plus、less、@types/* 等公共构建与类型依赖只放根目录 `devDependencies`。
- 所有内部包命名为 `@platform/*` 且 `private: true`，`exports` 直指 `src/index.ts`，源码直连、无预构建步骤；跨包引用一律使用包名，不要配置路径别名或写相对路径。唯一例外是 `@platform/server`：Nest 运行时无法直接执行 TS，该包由 `tsc` 编译到 `dist`，`exports` 指向 `dist/index.js` 与 `dist/index.d.ts`。

## 常用命令

```bash
pnpm install
pnpm dev             # 入口 + 四端 dev（5 个进程），统一入口 http://localhost:5100/platform/
pnpm preview         # 先构建再以 preview 模式启动入口与四端
pnpm dev:portal      # 只启动入口，http://localhost:5100/platform/
pnpm dev:server      # NestJS，http://localhost:3000（先构建 packages/server，再并行 watch）
pnpm dev:pc          # http://localhost:5200/platform/pc/
pnpm dev:mobile      # http://localhost:5210/platform/m/
pnpm dev:admin       # http://localhost:5220/platform/admin/pc/
pnpm dev:admin-mobile # http://localhost:5230/platform/admin/m/
pnpm check           # 格式化 + Lint + 类型检查 + 样式检查
pnpm lint:css        # stylelint 校验 Less 类名前缀
pnpm test            # vp test run
pnpm typecheck       # 递归执行各包 tsc --noEmit
pnpm build           # 递归构建入口、四个前端与 server（pnpm 按依赖顺序先构建 packages/server）
```

修改 `packages/server` 后需重启 `apps/server` 进程（Nest watch 不监听依赖包）；浏览器侧源码由 Vite 直接消费会热更新，改动 Vite 插件或依赖清单时才需重启前端 dev server。

五个前端 dev/preview server 均把 `/platform/api` 转发到 `http://localhost:3000`（转发时去掉 `/platform` 前缀）。

### 四端统一入口（模块联邦 + MPA）

`portal/` 是模块联邦 host，只处理聚合入口，本身不含业务代码：

- `/platform`：按 UA 自动加载 pc 或 m 的远端
- `/platform/admin`：按 UA 自动加载 admin 或 adminM 的远端
- 聚合入口不做重定向，URL 保持在 `/platform` / `/platform/admin`

具体应用路径是各自的独立静态页（MPA），直接访问不经过入口，也不依赖模块联邦：

| 路径                 | 应用   | 端口（dev 与 preview 相同） |
| -------------------- | ------ | --------------------------- |
| `/platform/pc`       | pc     | 5200                        |
| `/platform/m`        | m      | 5210                        |
| `/platform/admin/pc` | admin  | 5220                        |
| `/platform/admin/m`  | adminM | 5230                        |

- 每个 app 都会输出可直接部署的 `index.html`，同时暴露 `./App` 与 `remoteEntry.js` 供入口加载；`react` / `react-dom` 作为 shared 单例。
- 各 app 的 `src/App.tsx` 默认导出组件，portal 直接 `lazy(() => import('pc/App'))` 懒加载，不需要再解构具名导出。
- 接口统一为 `/platform/api/*`：`portal` 与各 remote 的 dev/preview 都配置了到 `localhost:3000` 的代理（重写去掉 `/platform`）。
- 各 app 的 `base` 必须与上表一致（如 `/platform/pc/`、`/platform/admin/pc/`），路径变化时同步修改 `portal/vite.config.ts` 与对应 app 的 `base`。
- 入口路径按段边界匹配：`/platform/pc` 或以 `/platform/pc/` 开头才算命中，`/platform/pc-other` 不算。
- 命不中具体端的 `/platform` 路径（`/platform`、`/platform/admin` 及其子路径）不改 URL，直接按 UA 加载对应聚合组：pc / m 之间按设备选择，admin / adminM 之间按设备选择。
- 各端路由的 basename 按「自身 base → 聚合前缀」计算：pathname 命中自身 base（如 `/platform/pc/`）用该 base，否则退回归属的聚合前缀（pc / m 是 `/platform/`，admin / adminM 是 `/platform/admin/`），实现为 `@platform/shared` 的 `resolveRouterBase`。这样同一套路由表在 `/platform/settings` 与 `/platform/pc/settings` 下都能命中，且深链刷新由 GitHub Pages 根 `404.html` 回落入口再加载对应远端。
- 入口只加载命中的远端：portal 的 `federation` 显式设置 `shareStrategy: 'loaded-first'`。默认策略会在启动时预取全部远端入口（dev 里 `import()` 四个 remoteEntry，构建产物在 `index.html` 注入 4 个 modulepreload），改后只按需加载当前端的入口，共享依赖仍由 host 先加载。
- 新增远端时：在 app 的 `vite.config.ts` 加 `federation({ exposes })`，在 `portal/vite.config.ts` 的 `remotes` 与 `portal/src/App.tsx` 里各加一项。

### 路由

- 路由统一用 `react-router` 8 的 data router：路由表集中放在 `apps/*/src/router/routes.tsx`，用 `createBrowserRouter` 声明并导出 `router`；`apps/*/src/App.tsx` 只负责 `RouterProvider` 与错误边界，不写路由细节。页面组件放对应 `packages/{pc,mobile,admin/pc,admin/mobile}/src/containers`。
- 需要 `useNavigate` 等 hook 的路由包装组件放同目录 `route-elements.tsx`，保证 `routes.tsx` 只导出 `router`，否则会触发 `react/only-export-components` 警告。
- basename 一律通过 `resolveRouterBase(import.meta.env.BASE_URL, 聚合前缀, window.location.pathname)` 计算，不要直接写死 `import.meta.env.BASE_URL`。
- 当前每端两个页面：`/`（首页）与 `/settings`（设置）；未命中的路径 `Navigate` 回 `/`。新增页面时在 `containers` 下建目录并补齐 barrel，再在对应端的 `router/routes.tsx` 里注册。

### GitHub Pages

- 静态托管没有服务端重写：聚合入口 `/platform`、`/platform/admin` 依赖前端 UA 判断，具体路径靠目录下的 `index.html`（MPA）。
- 构建时设置 `PAGES=1`（CI 已配置），入口的 remoteEntry 改为同源绝对路径（`/platform/pc/remoteEntry.js` 等）。
- CI 同时设置 `VITE_LOCAL_SERVER=1`：Pages 没有后端，`/platform/api/*` 由浏览器内 SQLite（OPFS）接管；Service Worker 注册在 `/platform/sw.js`、作用域为 `/platform/`，因此聚合入口与各独立页都能生效。
- 部署产物布局（仓库名为 `platform` 时站点根即 `/platform/`）：

```
site/                 # → /platform/
  index.html          # 聚合入口
  assets/ sw.js
  admin/index.html    # /platform/admin 聚合入口（同一份 host 页面）
  pc/index.html       # 独立 PC 端
  m/index.html        # 独立移动端
  admin/pc/index.html # 独立配置后台 PC
  admin/m/index.html  # 独立配置后台移动端
  404.html            # 未知路径回落到入口
```

- 工作流见 `.github/workflows/pages.yml`，push 到 `main` 或手动触发即可发布。

## 浏览器内本地服务

设置 `VITE_LOCAL_SERVER=1` 后，同源 `/platform/api` 请求改由浏览器内的 SQLite（OPFS）处理，无需启动 `apps/server`：

```bash
VITE_LOCAL_SERVER=1 pnpm dev         # 入口与远端一起启动，由入口注册 Service Worker
VITE_LOCAL_SERVER=1 pnpm build       # 未开启时本地服务代码会被 tree-shake 掉
```

- 只共享 usecase / 仓储 / 迁移：Nest 用 `apps/server` 的控制器，浏览器用 `packages/server/src/browser/local-api.ts` 里独立的路由表。
- 数据库访问统一走 `SqlDatabase` 端口：两端都是 SQLite（Node 侧 `node:sqlite`，浏览器侧 sqlite-wasm），查询层用 Drizzle（`sqlite-proxy` 适配该端口，schema/迁移在 `db/sqlite`）；迁移由 `runMigrations` 用 `schema_migrations` 表记录版本，SQLite DDL 保持幂等。
- `apps/server` 的数据库文件位于 `apps/server/data/platform.sqlite`（已 gitignore），首次启动自动迁移；`packages/server` 的浏览器代码不得引入 Node API，Node 专用代码只放 `src/node`。
- 每个页面加载时注册 `sw.js` 并启动一个专属 worker。worker 用 Web Locks（`platform-local-db-lock`）选主，leader 独占 OPFS 数据库（SAH Pool VFS）；其他标签页的 worker 通过 BroadcastChannel 把请求转发给 leader。leader 标签页关闭后锁释放，排队的 worker 自动接管并重新打开数据库。
- `sw.js` 构建时由 `localServerPlugin()` 额外输出，dev 时由中间件实时转换 TS；入口 `portal` 负责注册，拦截 `/platform/api/*`，找不到发起请求的页面、页面或 worker 超时时返回 `503`（`本地服务需要页面处于打开状态` / `本地服务未响应`）。
- 无痕模式等 OPFS 不可用场景会退回内存数据库，此时数据不跨刷新保留。

## 编码约定

- TypeScript 保持 strict，不使用 `any` 逃逸；组件 props 抽成命名类型，函数形参写 `props` 后在函数体内访问。
- 组件目录结构：`index.tsx`（实现）+ `style.less`（样式），复杂组件再拆 `types.ts` / `schema.tsx`。
- 组件内声明 `const prefixCls = 'vk-xxx'`（按所在端前缀），子级类名用模板字符串拼接，如 `className={`${prefixCls}__header`}`，不手写完整类名字符串。
- Less 只写组件局部样式；全局样式只放在 `apps/*/src/style.less`，类名前缀见下方「CSS 类名前缀」。
- 纯 UI 动作（按钮、插槽内容）直接写在 JSX 中，不为此新增 schema 字段或无意义的中间组件。
- 注释只在逻辑不自明时添加，使用中文。
- 服务端构造函数注入的类必须保留值导入（依赖 `design:paramtypes` 元数据），只有纯类型才用 `import type`；`apps/server` 已关闭 `consistent-type-imports` 自动修复，避免被误改成 `import type`。

## CSS 类名前缀

| 端             | 前缀   | 位置                              | 示例                |
| -------------- | ------ | --------------------------------- | ------------------- |
| PC             | `vk-`  | `apps/pc`、`packages/pc`          | `vk-home__header`   |
| 移动端         | `vkm-` | `apps/mobile`、`packages/mobile`  | `vkm-home__body`    |
| 配置后台 PC    | `va-`  | `apps/admin`、`packages/admin/pc` | `va-home__stats`    |
| 配置后台移动端 | `vam-` | `packages/admin/mobile`           | `vam-home__actions` |

- 结构统一为 `前缀 + 块 + BEM 元素/修饰符`：`__` 表示元素、`--` 表示修饰符。
- 类名必须与所在端前缀一致，不允许跨端复用类名或省略前缀。
- Less 选择器统一写完整类名（如 `.vk-home__header`），不要用 `&__` 拼接，确保每个类名都能被 stylelint 校验。
- 前缀与 BEM 结构由根 `stylelint.config.mjs` 的 `selector-class-pattern` 按目录强制，`pnpm lint:css`（已并入 `pnpm check`）会直接报错。

## types 包特例

服务端以 nodenext 编译会直接读取 `packages/types` 源码，因此该包内部的相对导入必须带 `.js` 扩展名（如 `export * from './api.js'`）。该约束由根 `vite.config.ts` 中针对 `packages/types/**` 的 `import/extensions: ['error', 'ignorePackages']` 规则强制，`pnpm check` 会直接报错；其余包仍使用无扩展名导入。

## 质量门禁

提交前确保以下命令全部通过：

```bash
pnpm install
pnpm check          # 必须 0 warning、0 error（含 stylelint）
pnpm lint:css
pnpm test
pnpm typecheck
pnpm build
```

- 单元测试只测纯方法/纯函数，不为展示型组件补渲染测试。
- 单测文件放在被测模块同级的 `__tests__` 目录，命名 `<模块>.test.ts`，如 `src/db/sqlite/__tests__/stats-repository.test.ts`；不放仓库根或单独的 `test/` 目录，也不进构建产物（`tsconfig.build.json` 已排除 `src/**/__tests__/**`）。
- 配置端与移动端涉及同一能力时，保持与 PC 端逻辑一致。
- 不要自动执行 `git commit` / `git push`，除非明确要求。

## 新增包清单

1. `package.json`：`name`（`@platform/*`）、`private: true`、`type: module`、`exports` 指向 `src/index.ts`、`scripts.typecheck: "tsc --noEmit"`。
2. `tsconfig.json`：`extends` 根 `tsconfig.json`（`packages/admin/*` 下为 `../../../tsconfig.json`），按需补 `lib` / `jsx` / `types`。
3. `src/index.ts`：barrel 导出。
4. `pnpm-workspace.yaml` 的 `packages` 已覆盖 `apps/*`、`packages/*`、`packages/admin/*`，新增目录无需改 workspace 配置。
