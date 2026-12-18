# AGENTS.md

本文件记录本仓库的协作约定，改动代码前请先阅读。

## 仓库结构

```
portal/    四端统一入口（模块联邦 host，只处理 /platform 与 /platform/admin，无业务代码）
vite.aliases.ts   packages/* 包内别名表，供根 vitest 与各 app 的 vite.config.ts 引用
apps/
  pc/        PC 端运行时壳（模块联邦 remote，base /platform/pc/）
  mobile/    移动端运行时壳（模块联邦 remote，base /platform/m/）
  admin/     配置后台 PC 运行时壳（模块联邦 remote，base /platform/admin/pc/）
  admin-mobile/ 配置后台移动端运行时壳（模块联邦 remote，base /platform/admin/m/）
  server/    Hono 运行时壳（Vite SSR 启动入口，端口 3000，常驻 dev 热重载 + vp build 产物）
packages/
  shared/         所有端公用的工具方法，无框架依赖
  types/          所有端基础公用类型与数字枚举（除数字枚举外无其他运行时产物）
  hooks/          所有端公用的 React hooks
  components/     所有端公用的组件与 icons
  core/           应用模型、services 与 hooks
  pc/             PC 端容器、组件与表单/图表实现
  mobile/         移动端容器、组件与表单/图表实现
  admin/core/     配置后台模型、services 与 hooks
  admin/pc/       配置后台 PC 端容器、组件与表单/图表实现
  admin/mobile/   配置后台移动端容器、组件与表单/图表实现
  hono/           Hono 应用框架层（Nest 风格装饰器、DI 容器、模块图、路由挂载、统一信封与错误映射）
  server/         服务端核心逻辑（Hono 应用、垂直切片 modules、Drizzle + PGlite、迁移、Node / 浏览器驱动）
```

依赖方向：

```
apps/server → packages/server → packages/hono → packages/types
apps/* → packages/{pc,mobile} / packages/admin/{pc,mobile} → core / admin-core → hooks / components / shared / types
apps/* 与 portal → @platform/server/browser/vite（构建期插件，无运行时依赖）
core / admin-core → @platform/server/browser/client（VITE_LOCAL_SERVER 时才动态引入）
portal → 运行时通过模块联邦加载 apps/* 暴露的 ./App（不依赖 apps/* 的编译期产物）
```

- Hono 应用与业务统一放 `packages/server`，按垂直切片组织在 `modules/<domain>/`，不得依赖 Nest 或 Node API；框架能力（装饰器、DI、模块图、路由挂载、信封与错误映射）统一放 `packages/hono`（`@platform/hono`），`packages/server` 只保留业务模块、装配与数据层；`apps/server` 只负责用 Vite 加载 `packages/server` 源码并以 `@hono/node-server` 启动；服务端可依赖 `@platform/types`，前后端包之间不得互相引用。
- 页面与 UI 放 `packages/{pc,mobile,admin/pc,admin/mobile}`，数据与 hooks 放 `core` / `admin/core`，跨端通用能力下沉到 `shared` / `hooks` / `components`，跨端类型与数字枚举放 `types`。
- 业务枚举统一用数字枚举（`UserRole`、`WorkspaceType`、`WorkspaceRole`），定义在 `@platform/types`，数据库列存整数，前后端都用 enum 比较；Drizzle schema 只 `import type` 枚举（默认值写数字字面量），避免 drizzle-kit 运行时加载 `@platform/types` 失败。
- 删除一律走标记删除：业务表（`users`、`sessions`、`workspaces`、`workspace_members`）带可空 `deleted_at`，仓储查询统一过滤 `isNull(deletedAt)`，删除方法只更新 `deleted_at` 不做物理删除；`workspace_members` 重新添加时通过 upsert 恢复原记录。

## 服务端包目录结构

`packages/server` 与服务端 HTTP / 业务 / 数据分层一一对应，依赖方向严格单向：

```
src/
  app.ts                  装配 Hono：错误处理 + 全局会话中间件 + createRoot 创建根路由并挂载模块，返回 { app, root }
  index.ts                对外 barrel（apps/server 从这里取 createServerApp / closeDb 与类型）
  db/
    index.ts              ⭐ 唯一 new PGlite / drizzle() 的地方；数据源注册中心维护全局库 global 与按 workspaceId 懒创建/复用工作空间库，首次打开按 kind 跑对应迁移，closeDb() 释放全部，导出 Db
    global-schema.ts      全局库 schema：users / sessions / workspaces（空间元信息）
    workspace-schema.ts   工作空间库 schema：workspace_members / app_stats 等空间内业务表
    schema.ts             schema barrel（汇总全局库与工作空间库 schema）
    migrations/global/    drizzle-kit 生成的全局库迁移（Node 与浏览器共用）
    migrations/workspace/ drizzle-kit 生成的工作空间库迁移（含 app_stats 种子）
  app.module.ts           根模块：注册全局值提供者（时钟、token 生成器、工作空间 id 生成器）并引入各业务模块
  middleware/
    session.ts            全局会话中间件：打开全局库、解析 Bearer token 并校验会话，写入 context.globalDb / context.user；登录注册入口忽略 token
  modules/
    auth/                 注册 / 登录 / me / logout；注册自动创建个人工作空间
    workspaces/           按子模块拆分：workspace（列表/创建/改名/中间件）、members、admins、ownership
    admin/                配置后台全局管理（admin/global/*，仅超级管理员）
    stats/                当前工作空间统计（依赖 workspaceMiddleware）
    health/               探针与健康检查
  shared/                 context.ts（AppEnv / AppContext，context.get 带类型）
  lib/                    clock.ts、password.ts、token.ts、env.ts 等与框架无关的运行时工具
  node/                   Node 专用实现（migrations.ts：drizzle-orm/pglite/migrator）
  browser/                client.ts（Web Locks 选主 + Hono）、vite.mts（构建期插件）
```

### @platform/hono（Hono 框架层）

`packages/hono` 沉淀与业务无关的 Hono 应用框架能力，装饰器、DI、模块图与统一信封统一从 `@platform/hono` 导入：

```
src/
  di.ts                   DI 容器（Container / resolve / resolveClass / provide）、@Injectable / @Inject、forwardRef、模块注册与模块图收集 collectModuleGraph、生命周期接口 OnModuleInit / OnModuleDestroy
  request-context.ts      请求上下文绑定容器：resolveFromContext(context, target) 供中间件/控制器跨 await 解析当前 app 的依赖
  injectable.ts           @Injectable / @Inject
  module.ts               @Module
  route-state.ts          装饰器写入的路由表与入参表
  router.ts               @Controller / @Get / @Post / @Put / @Patch / @Delete / @Use / @Body / @Form / @Query / @Param
  root.ts                 createRoot：创建根路由 Root，mount 按模块图直接往 app 注册路由、绑定中间件容器、启动预热与生命周期（与父应用共享中间件链和请求上下文）
  errors.ts               AppError / AppErrorCode
  http.ts                 ok / fail 统一信封与 readBearerToken
  error.ts                errorHandler：AppError 按码映射状态码，其余统一 500；notFoundHandler：未命中路由返回 404 统一信封
  index.ts                barrel
```

- 依赖方向固定为 `controller → service → repository → db`；`controller` 只解析请求、调 service、包信封，`service` 不 import `hono` / `drizzle-orm`，`*.schema.ts` 不 import `db/index.ts` 或其他模块。
- 分层装配参考 Nest：`@Injectable()` 标记可注入类（不传 token 时自动生成，只有循环依赖才传 `Symbol.for('Xxx')`），依赖用 `@Inject(AdminService)` 字段注入——类依赖直接传类，非类依赖传 Symbol；`@Module({ providers, controllers, values })` 集中声明，`@platform/hono` 的 `Container` 懒创建单例。控制器只需 `@Controller('前缀')`，不需要 `@Injectable`。装饰器一律从 `@platform/hono` 导入，`di.ts` 只放容器与 `resolve` / `provide` / `ensureToken`。非类依赖（时钟、token 生成器）写在 `@Module.values` 里，挂载时按模块图写入容器（容器上已有的 `provide` 覆盖优先）；容器按 app 实例隔离——`createServerApp(container = new Container(), rootModule = AppModule)` 与 `root.mount(rootModule, container = new Container())` 不传容器时各自新建 `Container`，需要覆盖某个 app 的依赖时写 `const container = new Container(); container.provide(...); createServerApp(container)`，模块级 `resolve` / `resolveClass` / `provide` 只用于同步的构造期或默认容器（`Container.resolve` 构造实例期间会临时绑定所属容器）；请求处理阶段（尤其跨 `await` 后）需要手动解析依赖时统一用 `resolveFromContext(context, target)`，容器绑定在 Hono `Context` 上而不是模块级变量上，并发请求也不会串容器。
- 路由用 `@Controller('admin')` 声明前缀、方法上用 `@Get('stats')` / `@Post` / `@Put` / `@Patch` / `@Delete` 声明路径（前缀与路径都不带前导 `/`，传了也会归一；`@Get()` 不带参数表示控制器前缀本身）；动态参数直接写 Hono 语法 `@Get(':id')`，在方法里用 `context.req.param('id')` 读取（也可用 `@Param(paramDto)` 校验）。`createServerApp()` 里先用 `createRoot(app, '/api')` 创建根路由，再 `root.mount(rootModule, container?)`；`root.mount` 会从根模块沿 `imports` 递归收集模块图，只解析并挂载可达模块的 `controllers`，按「全局前缀 + 控制器前缀 + 方法路径」直接注册到 app，不再手写 routes 文件。同一个 root 只能 `mount` 一次，不提供卸载接口。
- 参数校验用方法装饰器：`@Body(registerDto)` 读 JSON 请求体（只能用于 POST / PUT / PATCH，误用在 GET / DELETE 会在启动时报错），`@Form(uploadDto)` 读 multipart/form-data 表单（字段解析为普通对象，重复字段归并为数组，文件保留为 `File`；同样只能用于 POST / PUT / PATCH，且不能与 `@Body` 同时使用），`@Query(listDto)` 读查询参数（GET / DELETE 用它），`@Param(paramDto)` 校验路径参数，`@Param()` 不传 schema 时直接读取全部路由动态参数（`Record<string, string>`）；query 与路径参数都是字符串，需要数字等类型时在 schema 里用 `z.coerce`。挂载时先跑 zod `safeParse`，失败抛 `INVALID_INPUT`（取第一条 issue 的 message）。解析结果按装饰器书写顺序排在方法参数最前面，其后依次是 `context` 与 `next`：只用 `@Query` 写成 `search(query: KeywordQuery)`，只用 `@Body` 写成 `register(input: RegisterInput, context: Context)`，两个都用则写成 `mix(query: KeywordQuery, input: RegisterInput, context: Context)`。同一方法上每种入参装饰器各只能用一次，且只能用在 `@Controller` 的路由方法上，用错位置启动时报错。
- 控制器方法默认返回业务数据（如 `return this.service.getSummary()`），`@platform/hono` 的挂载层统一包成 `{ code: 0, message: 'ok', data }` 并 `context.json()`，不要手写信封；需要非 200 状态码时在方法里 `context.status(201)`，挂载层会沿用该状态码。需要文件下载、流式或 SSE 等非信封响应时直接返回 Hono `Response`，挂载层会原样透传。错误仍抛 `AppError`，由 `onError` 映射。
- 中间件：`@Use(...middlewares)` 写在控制器上作用于该控制器全部路由，写在方法上只作用于该路由，执行顺序为「控制器级 → 方法级 → 路由处理函数」。全局中间件直接在 `app.ts` 里 `app.use('/api/*', ...)`（必须写在 `root.mount` 之前）。中间件里要用 service 时通过 `resolveFromContext(context, AuthService)` 取实例（不要用模块级 `resolveClass`，它在 `await` 之后会落到默认容器），不要在装饰器参数里 new；需要把数据交给控制器时用 `context.set('user', user)`，类型来自 `shared/context.ts` 的 `AppEnv`，控制器参数写 `AppContext`、用 `context.get('user')` 读取（鉴权见 `modules/auth/auth.middleware.ts`）。
- 模块图与生命周期：`@Module({ imports })` 的每一项必须先用 `@Module` 声明；`root.mount` 从根模块（`createServerApp` 默认 `AppModule`）沿 `imports` 递归收集可达模块的 `providers / controllers / values`，只挂载可达模块的 `controllers`、只预热可达模块的 `providers`（没被注入的也会构造，暴露启动期错误）、只应用可达模块的 `values`；没被 import 的模块不会生效。预热完成后、注册路由前调用实例的 `onModuleInit()`；关闭时 `container.destroy()` 按创建逆序调用 `onModuleDestroy()`（只针对容器实例化的对象，`provide` 的外部实例不接管；单个钩子抛错时仍会继续清理其余实例并清空缓存，最终再抛错），`apps/server` 的关闭函数里在关闭 HTTP 服务后调用 `container.destroy()` 再 `closeDb()`。`root.mount` 任一步骤失败（校验、实例化、`onModuleInit`）时会清理已实例化容器并保持原有错误抛出，且失败前不会在 app 上留下已注册路由。
- 启动期校验：`root.mount` 挂载前统一检查——`@Inject` 引用的类必须标记 `@Injectable` 且在**当前模块图**可达的 `providers` 中、非类依赖必须已在 `@Module.values` 或容器注册、循环依赖会报出依赖链、同一 `method + path` 在当前模块图内不允许重复注册（路径参数名不同但模式相同也视为重复，如 `:id` 与 `:name`；参数正则约束不同不算重复）、同一方法只能声明一个路由装饰器（类定义时即报错）、`@Body` / `@Query` / `@Use` 只能用于当前模块图可达 `@Controller` 的路由方法；`@Module` 在声明时校验普通 `imports` 均已用 `@Module` 声明、`providers` 带 `@Injectable`、`controllers` 带 `@Controller`。模块间循环引用用 `@Module({ imports: [forwardRef(() => XxxModule)] })` 延迟到 `collectModuleGraph` 阶段解析校验；依赖环路则在环的一方写 `@Inject(forwardRef(() => Xxx))` 显式延迟注入（字段首次访问时才解析真实实例，类依赖与函数型 token 都可用），未用 `forwardRef` 的环仍会在启动时报错。
- 元数据隔离：`@Controller` / `@Injectable` / `@Inject` / `@Use` / 路由装饰器写下的元数据挂在类或方法自身上（类元数据随 SWC 装饰器 `context.metadata` 流转后归档到 `WeakMap`），`@Module` 声明也是 `WeakMap`；容器与校验只读取当前模块图可达的类和控制器，未挂载的模块/类不会影响其他 `root`，也不会被定义表长期强引用（`Symbol.for` 注册的全局 token 例外，走独立 Map 保证可查）。`@Inject` 依赖在 `@Injectable` / `@Controller` 类装饰器阶段归档到类上，校验不再扫描全局列表；未加入任何 `@Module` 的 `@Controller` 不会被挂载，也不做全局孤立报错。
- 只有 `db/index.ts` 可以 import `@electric-sql/pglite` 与 `drizzle-orm/pglite`；`db` 层感知 SQL，其余层只看到记录结构。
- 请求校验用 zod（`*.dto.ts`），错误统一抛 `@platform/hono` 的 `AppError`，由 `@platform/hono` 的 `errorHandler` 映射成 400 / 401 / 403 / 404 / 409 / 429 / 503；未命中路由与方法不匹配由 `notFoundHandler` 返回 `{ code: 404, message: '接口不存在', data: null }`（`createServerApp` 已注册 `app.notFound(notFoundHandler)`）。
- 新增业务模块：复制 `modules/auth/` 结构（controller 用 `@Controller('前缀')` + `@Get` 声明路由，module 用 `@Module` 声明 provider），在 `db/schema.ts` 补 schema 导出、在 `app.module.ts` 的 `imports` 里引入模块，然后跑一次迁移生成。

### 边界与演进（低代码 + 多表）

后端是低代码平台，业务域与库表后续会持续增加，因此按「薄基础设施 + 元数据层」组织，不要把复杂度堆到框架层：

- **分层与装饰器各守边界**：`controller → service → repository → db` 的分层始终保留；`@platform/hono` 只负责 HTTP 绑定（路由、入参、中间件、信封）与进程级 DI / 模块图，不再扩张成请求作用域 / 拦截器。`@Module` 只做 `providers / controllers / values` 声明，不加新语义。
- **DI 只服务进程级依赖**：`provide` / `resolve` 只用于时钟、token 生成器、配置与无状态单例；请求级数据（当前用户、全局库、工作空间库与角色、事务）一律走 `AppEnv` + 中间件 `context.set`，不要塞进容器。
- **动态数据域用 Hono 原生子应用**：表结构、外部数据源这类由运行期元数据驱动的域，写成 `createXxxRoutes(deps)` 返回 `Hono<AppEnv>`，在 `app.ts` 里用 `app.route('/api/xxx', ...)` 挂载（与 `root` 互不影响），依赖显式传参；不要为每张表生成 controller 或 repository。
- **工作空间双库按请求解析，不放进容器**：全局库（id=`global`）保存 `users`、`sessions` 与 `workspaces` 元信息；每个工作空间有独立库（id=workspaceId），保存 `workspace_members` 与业务表。`db/index.ts` 通过 `getGlobalDb()` / `getWorkspaceDb(workspaceId)` 懒创建或复用 PGlite，新库首次打开时经 `setDataSourceInitializer` 按 kind（`global` / `workspace`）执行对应迁移；`setGlobalDb` / `setWorkspaceDb` 用于测试隔离，`closeDb()` 关闭全部。全局 `createSessionMiddleware` 校验 Bearer token（纯随机串，不再绑定数据源）并写入 `context.globalDb` / `context.user`；需要工作空间上下文的接口再挂 `workspaceMiddleware`：从请求头 `x-workspace-id` 或当前用户 `personalWorkspaceId` 解析工作空间，校验合法性（400）、存在（404）与成员身份（403）后写入 `context.db` / `context.workspaceId` / `context.workspaceRole` / `context.workspaceType`。个人工作空间每人唯一、仅本人可访问、可改名，不支持成员管理、管理员与所有权转让；团队工作空间由有权限用户创建多个，创建者为 owner，owner 唯一且可转让，owner/admin 可添加移除成员与任命取消管理员，成员可退出（owner 需先转让），空间不支持删除。工作空间 id 不放进 URL 路径，分享统一用 `/shared?workspaceId=<id>&path=<path>`。控制器用 `context.get('globalDb')` / `context.get('db')` 显式传给 service 与 repository（仓储方法接收 `Db`，不再在构造期默认取库）。
- **浏览器内服务仅作本地演示**：`VITE_LOCAL_SERVER=1` 的 PGlite + Hono 用于本地与静态站演示，表规模与首次迁移耗时不适合生产；生产走 `apps/server`，两端只共享 `packages/server` 的分层与业务代码。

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
- `containers` 下按业务组件分目录，聚合容器与业务子组件分离：

```
containers/
  <container>/
    <Container>.tsx   业务组件聚合容器，只做布局、状态取用与事件透传
    index.tsx         对外导出（默认 `export * from './<Container>'`，需要时改为懒加载导出）
    style.less        页面骨架样式，子组件样式不放这里
    widgets/          业务子组件，只负责一小部分功能
      index.ts
      <Widget>/
        index.tsx
        style.less
```

- 业务状态用模型 + 上下文组织，模型与 hook 都放在 core（`core` 与 `admin/core` 同构）：
  - 每个域一个模型文件：`core/src/models/<domain>.ts`（不按模型建目录），状态用 `@observable accessor`、派生用 `@computed`、写操作用 `@action`；
  - 顶层根模型 `core/src/models/root.ts`：全局只需一份的模型（如 `auth`）作为只读字段挂在根模型上，不再单独建 Provider；
  - `core/src/hooks/use-root.ts` 的 `useRootCreator()` 用 `useMemo` 创建根模型并在挂载时触发全局模型初始化，再用 `createContextHook<RootModel>('Root')` 导出 `RootProvider` 与 `useRoot`；
  - 各域 hook（如 `useAuth`）只是 `useRoot()` 取字段的封装；容器读到模型后用 `useObserver(() => ...)` 订阅渲染，页面不各自维护 loading / data；
  - `RootProvider` 只在各 app 的 `App.tsx` 注入一次；`RootModel` 在 PC / 移动端挂 `auth` 与 `workspace`，在配置后台挂 `auth`、`summary` 与 `users`。
  - 表格数据统一使用 `@formvk/models` 的 `TableModel` 驱动：模型里创建 `TableModel`（`search` 回调调 service），PC 端用 `@formvk/antd` 的 `CrudTable` / `DataTable` 渲染表格，移动端读取同一 `TableModel` 的 `records` / `loading` 渲染 antd-mobile 列表卡片。
- 接口请求统一走 services 层（`core` 与 `admin/core` 同构，`src/services/`）：

```
services/
  request.ts     axios 实例：登录态请求头与本地服务 adapter（信封解析来自 @platform/shared）
  types/         每个业务域一个文件：接口入参与返回结构，具体类型复用 @platform/types
  <domain>.ts    每个业务域一个 service 类（如 AuthService）并导出单例
  index.ts       barrel
```

- 模型与 hook 只依赖 service，不直接调 axios / fetch；service 里写相对路径（如 `/auth/login`），baseURL 由 `request.ts` 统一设为 `/platform/api`。
- `types/` 里能复用 `@platform/types` 的结构直接别名导出（如 `AuthSession`），只有请求参数与返回包装确实不同才新增类型。
- `request.ts` 用 `@platform/shared` 的 `createAppRequest` 建实例并注入登录态头与工作空间头 `x-workspace-id`（来自 `readWorkspaceId()`，存 `localStorage` 键 `platform.workspace.id`）；`VITE_LOCAL_SERVER=1` 时把 adapter 换成浏览器内 Hono + PGlite（动态引入 `@platform/server/browser/client`，未开启时连同 PGlite 一起被 tree-shake），不设置走同源 `/platform/api`；service、模型与页面都不区分两种模式。401 时清理登录态与当前工作空间并跳转登录页；登录 / 注册成功后默认把工作空间切到个人空间，退出登录清理工作空间。`RequestInstance` 提供 `createGet` / `createPost` / `createPut` / `createPatch` / `createDelete`。

### 接口约定（统一信封）

- 后端所有接口（含错误）固定返回 `{ code, message, data }`：成功 `code === 0`、`message` 为 `'ok'`、`data` 放业务数据；失败 `code` 复用 HTTP 状态码（400 / 401 / 404 / 409 / 500），`data` 默认为 `null`，需要时通过 `fail()` 的第三个参数携带错误详情。
- 类型 `ApiResponse<T>` 定义在 `@platform/types`，后端用 `@platform/hono` 的 `ok()` / `fail()` 组装，别在 controller 里手写信封。
- 前端解包与抛错由 `@platform/shared` 的 `createRequest` 负责：成功时把 `response.data` 换成信封里的 `data`；失败统一抛 `ApiError`（继承 `AxiosError`，业务码在 `status`、`message` 直接展示、`data` 是信封里的错误详情，`response` / `config` 与 axios 一致，所以 `axios.isAxiosError()` 对业务错误与 HTTP 错误都成立）。
- service 里的接口统一用实例上的 `createGet` / `createPost` / `createPut` / `createDelete` 声明，返回的 Promise 已经是信封里的业务数据，不要再写 `.then(response => response.data)`：

  ```ts
  export class AuthService {
    readonly login = request.createPost<LoginResult, LoginParams>('/auth/login')
    readonly me = request.createGet<CurrentUserResult>('/auth/me')
  }
  ```

- 带路径参数的接口把模板写在 url 里：`request.createGet<Result, Params>('/user/:id/:name')({ id, name, page })` 会把 `id` / `name` 填进路径（URL 编码），并从 query（post/put 是 body）里删掉，不用再传一次；占位符缺值直接抛错。
- 需要 toast 时给 `createRequest({ onError })` 传回调（PC / 移动端各自传 UI 库的提示方法），shared 本身不依赖任何 UI 库。

## 技术栈与工具链

React 19、React Router 8（`react-router`）、antd 6（PC 与配置后台）、antd-mobile 5（移动端）、`@formvk/models`（`TableModel`）、axios（数据层请求）、Hono 4 + `@hono/node-server`、Drizzle ORM（`drizzle-orm/pglite`）、PGlite（浏览器 IndexedDB / Node 文件目录）、Less、Vite+（`vp` CLI）。

- 统一使用 `vp`：`vp dev` / `vp build` / `vp check` / `vp lint` / `vp fmt` / `vp test`。不要新增独立的 vite / vitest / eslint / prettier 配置文件。
- 测试使用全局 API：根 `vite.config.ts` 已开启 `test.globals`，单测里直接写 `test` / `expect` / `beforeAll`，不要 `import` 它们；类型来自各包 `tsconfig.json` 的 `types` 数组里的 `vite-plus/test/globals`（新增含测试的包时记得补上），不要额外声明 vitest 依赖。
- 依赖版本统一写在 `pnpm-workspace.yaml` 的 catalog，包内用 `catalog:`；typescript、vite、vite-plus、less、@types/* 等公共构建与类型依赖只放根目录 `devDependencies`。
- 所有内部包命名为 `@platform/*` 且 `private: true`，`exports` 直指 `src/index.ts`，源码直连、无预构建步骤；跨包引用一律使用包名，不要配置路径别名或写相对路径。`@platform/server` 也一样（`./` → `src/index.ts`、`./node` → `src/node/migrations.ts`），Node 运行时由 `apps/server` 的 Vite 直接编译源码，不再走 `tsc` 构建。
- Vite 内置转换只支持 legacy 装饰器，标准（TC39）装饰器会被原样保留、浏览器直接语法报错，因此 `decoratorPlugin()`（`@platform/server/browser/vite`）先用 TypeScript 把含装饰器的文件降级成 `__esDecorate` 辅助函数。5 个应用配置与根 `vite.config.ts` 都已接入，新增可构建入口时不要漏掉。
- 四个 app 的 `vite.config.ts` 需要把 `@electric-sql/pglite` 加进 `optimizeDeps.exclude`：它的 wasm / data 用 `new URL(..., import.meta.url)` 定位，被预打包后相对路径会失效。
- 服务端与前端全部使用 ESM（`"type": "module"`）：`packages/server` 的相对导入不写扩展名，由 Vite 解析；`packages/types` 因历史沿用显式 `.js` 扩展名（Vite 同样能解析到 `.ts`）。

## 服务端运行时（apps/server）

`apps/server` 只做进程入口，用 Vite 直接消费 `packages/server` 的 TS 源码，不产生中间产物：

```
apps/server/
  src/main.ts              先 migrateNodeDatabase()，再 @hono/node-server 监听；导出 start() 供 dev 热重载复用
  vite.config.ts           packages 别名、ssr.noExternal 内联 @platform/*、build.ssr 输出 ESM
  scripts/dev.mjs          中间件模式 createServer + ssrLoadModule，watch 到变更后先关旧实例再重新加载入口
  scripts/copy-migrations.mjs  build 后把 packages/server/src/db/migrations 复制到 dist/db/migrations
```

- dev：`node scripts/dev.mjs` 用 `createServer({ server: { middlewareMode: true }, appType: 'custom' })`，每次变更先 `vite.moduleGraph.invalidateModule` 再 `ssrLoadModule('/src/main.ts')` 并调用新的 `start()`；`main.ts` 用 `VITE_SERVER_DEV` 抑制自执行。关停时 `server.close()` + `closeAllConnections()`，再 `closeDb()` 释放 PGlite 数据目录。
- build：`vp build` 走 vite.config.ts 的 `build.ssr`，产物是 `dist/main.js`（ESM）。`@electric-sql/pglite` 必须留在 `rollupOptions.external`，它用 `import.meta.url` 定位 pglite.wasm / pglite.data，打进产物会在启动时报 ENOENT。
- 迁移目录按 `import.meta.url` 两个候选解析：dev 命中 `src/db/migrations`，生产命中构建脚本复制出的 `dist/db/migrations`（含 `global/` 与 `workspace/` 子目录）。
- 包内别名的唯一来源是根 `vite.aliases.ts`（与根 `tsconfig.json` 的 `paths` 一一对应）：`apps/server`、四个前端 app 都从这里取 `resolve.alias`；`portal` 例外，不能挂 `pc/*` / `mobile/*`，否则会拦截模块联邦的 `pc/App`、`m/App`。

## 包内导入别名

别名只用于**同一个包内部**跨两层及以上目录的导入；同级 / 上一级用相对路径，任何跨包引用必须走包名 `@platform/*`，不允许用别的包的裸前缀。

```ts
// packages/server/src/modules/auth/auth.service.ts
import { Inject } from '@platform/hono' // 跨包：必须包名
// packages/core/src/services/request.ts
import { API_BASE, createRequest } from '@platform/shared' // 跨包：必须包名
import { ClockSymbol } from 'server/lib/clock' // 跨两层：用别名

import { AuthRepository } from './auth.repository' // 同级：相对路径
```

- 前缀与包名一致：`server`、`shared`、`types`、`hooks`、`components`、`core`、`pc`、`mobile`、`admin-core`、`admin-pc`、`admin-mobile`。
- 跨包误用由 `scripts/check-package-aliases.mjs` 在 `pnpm check` 第一步拦住：TS 的 `paths` 按编译项目生效，app 的 tsc 会用自身配置检查 packages 源码，无法只对「导入方」生效，所以构建与 tsc 层面都无法区分，改用脚本扫描。
- 三处配置必须同步：根 `tsconfig.json` 的 `paths`（tsc 用）、根 `vite.aliases.ts`（Vite / vitest 用）、各 app 的 `resolve.alias`（从 `vite.aliases.ts` 引入，不要各写一份）。
- 子包 `tsconfig.json` 不要再声明 `paths`：它会整体覆盖根配置继承下来的别名。
- `packages/types` 的深层导入仍保留 `.js` 扩展名（如 `types/api.js`），Vite 会解析到 `api.ts`。
- apps 内部（`apps/*/src`）与 `portal` 没有这层别名，保持相对导入。

## 常用命令

```bash
pnpm install
pnpm dev             # 入口 + 四端 dev（5 个进程），统一入口 http://localhost:5100/platform/
pnpm preview         # 先构建再以 preview 模式启动入口与四端
pnpm dev:portal      # 只启动入口，http://localhost:5100/platform/
pnpm dev:server      # Hono（Node），http://localhost:3000（Vite SSR，改 packages/server 源码自动重启）
pnpm dev:pc          # http://localhost:5200/platform/pc/
pnpm dev:mobile      # http://localhost:5210/platform/m/
pnpm dev:admin       # http://localhost:5220/platform/admin/pc/
pnpm dev:admin-mobile # http://localhost:5230/platform/admin/m/
pnpm check           # 格式化 + Lint + 类型检查 + 样式检查
pnpm lint:css        # stylelint 校验 Less 类名前缀
pnpm test            # vp test run
pnpm test:coverage   # 覆盖率（@vitest/coverage-v8，产物在 coverage/）
pnpm typecheck       # 递归执行各包 tsc --noEmit
pnpm build           # 构建服务端、入口与四个前端
```

`apps/server` 由 `node scripts/dev.mjs` 启动：Vite 以中间件模式跑 SSR 模块加载器，`packages/server` 的源码变更会触发它先关闭旧 Hono 实例再重启；改动 Vite 插件或依赖清单时才需重启前端 dev server。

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

- 路由统一用 `react-router` 8 的 data router：路由表集中放在 `apps/*/src/router/routes.tsx`，用 `createBrowserRouter` 声明并导出 `router`；`apps/*/src/App.tsx` 只负责 `RouterProvider` 与错误边界，不写路由细节。页面逻辑放各端 `apps/*/src/pages/<page>/index.tsx`（一个页面一个目录），由 `apps/*/src/pages/index.ts` 统一导出，`routes.tsx` 只导出 `router` 并从 `../pages` 引用页面组件，避免触发 `react/only-export-components` 警告。
- 页面组件只负责路由跳转与参数读取（`useNavigate` / `useSearchParams` 等），具体 UI 与业务组合复用 `packages/{pc,mobile,admin/pc,admin/mobile}` 的 `containers`。
- `apps/*` 负责从 URL / 路由获取上下文并传给 `containers`，再由容器传给模型或通过回调向外抛出；`packages/*` 内非必要不使用路由信息或跳转（全局 401 跳转这类必要逻辑除外），保持容器、模型与路由解耦。
- basename 一律通过 `resolveRouterBase(import.meta.env.BASE_URL, 聚合前缀, window.location.pathname)` 计算，不要直接写死 `import.meta.env.BASE_URL`。
- 当前 PC 与移动端六个页面：`/`（首页，含工作空间切换）、`/login`（登录）、`/register`（注册，含用户名与头像）、`/profile`（个人中心，修改用户名、头像与密码）、`/settings`（设置，含工作空间管理）、`/shared`（分享链接入口，读取 `workspaceId` / `path`，未登录跳登录并在成功后回跳，校验可访问后切空间并跳转 `resolveSharedPath(path)`，无效时提示并回退个人空间）；配置后台两端为 `/login`（登录）、`/global`（全局概览）、`/global/users`（用户权限），`/`、`/settings` 与未命中路径都重定向 `/global`，仅超级管理员可访问 `/global*`。工作空间 id 不放进 URL 路径，统一由请求头 `x-workspace-id` 携带。新增页面时在 `apps/<端>/src/pages` 下建目录并补齐 barrel，再在对应端的 `router/routes.tsx` 里注册。
- 配置后台 PC / 移动端布局组件统一放 `apps/admin{,-mobile}/src/layouts`：`GlobalLayout` 用于 `/global*` 全局管理（菜单、账号与退出都在布局内），`WorkspaceLayout` 用于工作空间级配置页面；页面只做登录守卫与内容组合，不再各自写侧边栏 / 菜单 / 顶栏。

### 登录注册

- PC / 移动端提供登录注册页（`apps/{pc,mobile}/src/pages/{login,register}`，UI 容器在 `packages/{pc,mobile}/src/containers/{login,register}`）；配置后台两端提供独立登录页 `/login`（共用同一套 `/auth/*` 接口与 token，不提供注册）。
- PC / 移动端请求拦截器收到 401（登录、注册接口除外）会清理登录态与工作空间并跳转 `/login?redirect=<当前路由路径>`；配置后台 401 跳转 `/login?redirect=<当前路由路径>`。登录 / 注册页读取 `redirect`，成功后回跳原页面（`resolveRedirectPath` 只允许站内路径，登录 / 注册页自身与外部地址回落到 `/`，配置后台默认 `/global`）。
- 接口：`POST /platform/api/auth/register`（201，入参含 `username`、`email`、`password`、可选 `avatar`）、`POST /platform/api/auth/login`、`GET /platform/api/auth/me`、`PATCH /platform/api/auth/profile`（修改用户名 / 头像）、`PATCH /platform/api/auth/password`（校验当前密码后修改密码）、`POST /platform/api/auth/logout`；首个注册用户自动为 `super_admin`，`SUPER_ADMIN_EMAIL` 指定邮箱注册时也提升为超管；其余用户为 `user` 且默认无创建团队空间权限。登录态用服务端 session token（纯随机 64 位 hex，不再绑定数据源），前端通过 `Authorization: Bearer <token>` 回传，token 存 `localStorage`（键 `platform.auth.token`）。全局会话中间件打开全局库并校验 token 写入 `context.globalDb` / `context.user`，`@Use(authMiddleware)` 要求登录；`superAdminMiddleware` 要求 `role === 'super_admin'`。头像由 `@platform/shared` 的 `readAvatarFile` 在客户端裁剪压缩为 256x256 JPEG data URL 后作为字符串存 `users.avatar`，也接受 http(s) / 站内路径。
- 密码哈希用 Web Crypto 的 PBKDF2-SHA256（禁止 import `node:crypto`），存储格式为 `pbkdf2$<迭代次数>$<盐 hex>$<哈希 hex>`；session 表保存 token 与 7 天有效期，过期由 `GET /auth/me` 与登录态读取自然失效。
- 业务错误统一抛 `AppError`（`INVALID_INPUT` / `UNAUTHORIZED` / `FORBIDDEN` / `NOT_FOUND` / `CONFLICT` / `TOO_MANY_REQUESTS`），由 `app.onError`（`@platform/hono` 的 `errorHandler`）映射为 400 / 401 / 403 / 404 / 409 / 429，响应体为 `fail(status, message)` 的 `{ code, message, data: null }`。
- 工作空间接口：`GET /api/workspaces`（`{ workspaces }`）、`POST /api/workspaces`（建团队空间）、`PATCH /api/workspaces/current`（改名）、`GET/POST /api/workspaces/members`（`{ members }` / 添加成员）、`DELETE /api/workspaces/members/:userId`、`POST /api/workspaces/leave`、`POST /api/workspaces/admins`、`DELETE /api/workspaces/admins/:userId`、`PUT /api/workspaces/ownership`、`GET /api/stats`（当前工作空间统计）。配置后台全局接口：`GET /api/admin/global/stats`（`{ users, personalWorkspaces, teamWorkspaces }`）、`GET /api/admin/global/users`（`{ users }`）、`PATCH /api/admin/global/users/:id/permission`（开关 `canCreateTeamWorkspace`，超管始终允许）。
- 前端登录态与接口封装在 `@platform/core` 的 `services/auth.ts`、`services/workspace.ts`、`shared/auth.ts`、`hooks/use-auth.ts`、`hooks/use-workspace.ts`；配置后台在 `@platform/admin-core` 的 `services/auth.ts`、`services/summary.ts`、`services/users.ts` 与对应模型/hooks。`packages/*` 下的容器与模型只通过 props / 回调与外部交互，不直接依赖路由。

### GitHub Pages

- 静态托管没有服务端重写：聚合入口 `/platform`、`/platform/admin` 依赖前端 UA 判断，具体路径靠目录下的 `index.html`（MPA）。
- 构建时设置 `PAGES=1`（`.github/workflows/pages.yml` 的 job 级 `env`），入口的 remoteEntry 改为同源绝对路径（`/platform/pc/remoteEntry.js` 等）。
- Pages 没有后端，因此站点只提供静态页面，接口不可用；需要真实接口时自建服务端，或在本地用 `VITE_LOCAL_SERVER=1` 验证。
- 工作流只有一个 `build` job：`pnpm install --frozen-lockfile` → `pnpm build`（`PAGES=1`）→ 组装 `site/`（各端 `dist` + `admin/index.html` 复用入口页 + `404.html` + `.nojekyll`）→ 校验 8 个必需文件 → `upload-pages-artifact`，再由 `deploy` job 用 `deploy-pages` 发布；push 到 `main` 或手动触发即可，并发组 `pages` 会取消旧任务。
- Pages 不能设置 COOP / COEP，但 PGlite 用 IndexedDB 持久化，不依赖跨域隔离；当前工作流没有开启 `VITE_LOCAL_SERVER`，站点仍只提供静态页面。
- 部署产物布局（仓库名为 `platform` 时站点根即 `/platform/`）：

```
site/                 # → /platform/
  index.html          # 聚合入口
  assets/
  admin/index.html    # /platform/admin 聚合入口（同一份 host 页面）
  pc/index.html       # 独立 PC 端
  m/index.html        # 独立移动端
  admin/pc/index.html # 独立配置后台 PC
  admin/m/index.html  # 独立配置后台移动端
  404.html            # 未知路径回落到入口
```

## 浏览器内本地服务（VITE_LOCAL_SERVER）

设置 `VITE_LOCAL_SERVER=1` 后 `services/request.ts` 把 adapter 换成浏览器内的 Hono 应用，接口与 Node 侧共用同一份实现（路由、service、Drizzle 仓储、迁移）：

```bash
VITE_LOCAL_SERVER=1 pnpm dev:pc    # 不依赖后端即可注册登录、刷新保持
```

- adapter 只有两种模式：`VITE_LOCAL_SERVER=1` 走浏览器内 Hono，否则走同源 `/platform/api`。
- Hono 应用跑在页面主线程（`packages/server/src/browser/client.ts` 里 `createServerApp` + `app.fetch`），数据库由 `db/index.ts` 的 `getGlobalDb()` / `getWorkspaceDb()` 按运行时选 dataDir：浏览器全局库是 `idb://pglite-database`、工作空间库是 `idb://pglite-database-<workspaceId>`；Node 全局库是 `${PGLITE_DATA_DIR || './pgdata'}-global`、工作空间库是 `${base}-<workspaceId>`（`PGLITE_DATA_DIR=memory://` 时每个数据源独立内存库），schema、仓储与迁移完全共用。
- 首次请求会通过 `setDataSourceInitializer()` + `getGlobalDb()` / `getWorkspaceDb()` 建库并用 `@proj-airi/drizzle-orm-browser-migrator/pglite` 的 `migrate()` 按 kind 跑对应迁移；迁移 SQL 由 `browser/vite.mts` 的 `drizzleMigrationsPlugin()` 内联成虚拟模块 `virtual:drizzle-global-migrations.sql` 与 `virtual:drizzle-workspace-migrations.sql`（声明在 `browser/migrations.d.ts`，`client.ts` 用 `/// <reference path>` 让消费端 tsc 加载），四个 app 的 `vite.config.ts` 都已注册该插件；初始化失败时清空缓存的 app，下次请求重新建库。
- 多标签用 Web Locks 选主：抢到 `platform-local-server` 锁的标签页独占 PGlite，其余标签页通过 BroadcastChannel 把请求转发给 leader 并等待响应；转发超时（leader 已关闭）时清掉选主结果重新竞争，因此不要绕过 `requestLocalServer` 直接 new PGlite。
- PGlite 用 IndexedDB 持久化，不需要 COOP / COEP，因此本地 dev / preview 与 GitHub Pages 都无需额外响应头。
- 适配器用动态 `import('@platform/server/browser/client')`，未开启时整条链路（含 PGlite 的 wasm 与 data）不会进产物；开启时产物里才会出现 `pglite*.wasm` 等资源。
- axios 适配器本身（URL 拼接、请求头 / body 转换）由 `browser/client.ts` 的 `createLocalServerAdapter()` 提供，`core` 与 `admin/core` 的 `request.ts` 只保留动态引入，不要再各写一份。
- 请求 / 响应按内容类型转发（`browser/body.ts`）：JSON、CSV、纯文本等走 `text()`，`image/*`、`application/octet-stream` 等走 `arrayBuffer()` 传二进制；`FormData` / `File` 拆成可结构化克隆的条目列表再重建（boundary 由浏览器重新生成，所以转发时要丢掉原 `content-type`）。axios 侧按 `responseType` 还原 `json`（默认）/ `text` / `blob` / `arraybuffer`，非 `json` 的响应不套信封，文件下载直接拿 `Blob` / `ArrayBuffer`。

## 数据库与迁移

- 有两套迁移：全局库 `packages/server/src/db/migrations/global/` 与工作空间库 `packages/server/src/db/migrations/workspace/`，分别由 `packages/server/drizzle.global.config.ts`、`drizzle.workspace.config.ts`（`dialect: 'postgresql'`、`driver: 'pglite'`）生成，Node 与浏览器按数据源 kind 执行对应迁移。
- 改了全局库 schema（`db/global-schema.ts` 或 `modules/auth/auth.schema.ts`、`modules/workspaces/workspace/workspace.schema.ts`）或工作空间库 schema（`db/workspace-schema.ts` 或 `modules/workspaces/members/members.schema.ts`、`modules/stats/stats.schema.ts`）后跑 `pnpm --filter @platform/server db:generate` 依次生成两套迁移；迁移里的种子数据（如工作空间库的 `app_stats`）手工补在该文件的 `--> statement-breakpoint` 之后。
- Node 侧在 `apps/server/src/main.ts` 里先 `migrateNodeDatabase()`（`node/migrations.ts`，用 `drizzle-orm/pglite/migrator` 读目录，按 kind 选择 `migrations/global` 或 `migrations/workspace`）再启动 Hono；该函数按 `import.meta.url` 找迁移根目录（dev 是源码目录，生产是 `apps/server/scripts/copy-migrations.mjs` 复制出的 `dist/db/migrations`）。
- 浏览器侧迁移走虚拟模块，不要在 `browser/` 里读文件系统；`browser/migrations.d.ts` 声明两个虚拟模块，`client.ts` 顶部的 `/// <reference path="./migrations.d.ts" />` 保证消费端（apps / core）的 tsc 能识别。
- 数据目录：Node 为 `PGLITE_DATA_DIR` 或 cwd 下的 `pgdata`（已 gitignore），全局库目录为 `pgdata-global`、工作空间库为 `pgdata-<workspaceId>`；浏览器全局库 IndexedDB 为 `pglite-database`、工作空间库为 `pglite-database-<workspaceId>`；换 schema 方言或清库时直接删目录 / 清 IndexedDB。
- 当前迁移为全新初始版本（数字枚举列 + `deleted_at` 软删除列），不兼容旧字符串枚举 / 旧 `default` 数据；升级时需清空旧 `pgdata*` 与浏览器对应 IndexedDB 后重新注册。

## 编码约定

- TypeScript 保持 strict，不使用 `any` 逃逸；组件 props 抽成命名类型，函数形参写 `props` 后在函数体内访问。
- 返回值类型交给 TS 自动推断，非必要不在方法后面标注：`): Promise<Xxx>`、`): Greeting` 这类能推断的一律省略，controller 等纯适配层尤其不写。只有接口里的抽象声明（如 `Clock.now(): Date`）、递归函数，以及需要在 service / repository 上锁定 `@platform/types` 或记录结构的契约时才显式标注。
- 类型关系能用泛型表达就用泛型参数，不要用 `unknown` / `any` + 断言，也不要为同一形状重复写具体类型：取依赖写 `resolve<Clock>(ClockSymbol)`、请求写 `createGet<GreetingResult>('/hello')`、hook 写 `useRequest<Greeting>(...)`、注册值依赖写 `provide<Clock>(ClockSymbol, clock)`；泛型无参可推时默认值写 `T = unknown`，不要用 `any`。
- 组件目录结构：`index.tsx`（实现）+ `style.less`（样式），复杂组件再拆 `types.ts` / `schema.tsx`。
- 组件内声明 `const prefixCls = 'vk-xxx'`（按所在端前缀），子级类名用模板字符串拼接，如 `className={`${prefixCls}__header`}`，不手写完整类名字符串。
- Less 只写组件局部样式；全局样式只放在 `apps/*/src/style.less`，类名前缀见下方「CSS 类名前缀」。
- 纯 UI 动作（按钮、插槽内容）直接写在 JSX 中，不为此新增 schema 字段或无意义的中间组件。
- 注释只在逻辑不自明时添加，使用中文。
- `packages/server` 里不得引入 `node:` 模块（`node/` 子目录除外）；浏览器侧入口（`browser/`）同样不能引用 Node API，保证同一份 Hono 应用两端都能跑。
- 业务状态统一用 `@formvk/reactive` 的装饰器建模：`@observable accessor` 声明可写状态（必须带 `accessor`，普通字段装饰器只包初始值，基础类型不会响应）、`@computed` 派生只读值、`@action` 包裹写操作；模型实例放在各端 `core/src/models`，React 侧用 `@formvk/reactive-react` 的 `useObserver` 订阅，页面不各自维护 loading / data。
- 前端使用业务枚举时从 `@platform/types` 值导入（如 `UserRole.SuperAdmin`、`WorkspaceRole.Owner`），不要写字符串字面量或数字魔法值。

## CSS 类名前缀

| 端             | 前缀   | 位置                                         | 示例                |
| -------------- | ------ | -------------------------------------------- | ------------------- |
| PC             | `vk-`  | `apps/pc`、`packages/pc`                     | `vk-home__header`   |
| 移动端         | `vkm-` | `apps/mobile`、`packages/mobile`             | `vkm-home__body`    |
| 配置后台 PC    | `va-`  | `apps/admin`、`packages/admin/pc`            | `va-home__stats`    |
| 配置后台移动端 | `vam-` | `apps/admin-mobile`、`packages/admin/mobile` | `vam-home__actions` |

- 结构统一为 `前缀 + 块 + BEM 元素/修饰符`：`__` 表示元素、`--` 表示修饰符。
- 类名必须与所在端前缀一致，不允许跨端复用类名或省略前缀。
- Less 选择器按块嵌套，块只写一次，子元素与修饰符用 `&__xxx` / `&--xxx` 拼接（如 `.vk-home { &__header { ... } }`），不要把每个类名拆成单独一条规则。
- 前缀与 BEM 结构由根 `stylelint.config.mjs` 的 `selector-class-pattern` 按目录强制，`pnpm lint:css`（已并入 `pnpm check`）会直接报错。

## types 包特例

`packages/types` 的包内导入保留显式 `.js` 扩展名（如 `export * from 'types/api.js'`，Vite 会解析到对应的 `api.ts`）。该约束由根 `vite.config.ts` 中针对 `packages/types/**` 的 `import/extensions: ['error', 'ignorePackages']` 规则强制，`pnpm check` 会直接报错；其余包使用无扩展名导入。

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
- 单测必须调用真实实现，禁止 mock 业务代码：接口测试用内存 PGlite（`createDb()` 不传 dataDir）跑真实迁移、真实仓储与真实 Hono 路由；service 测试直接连内存库；请求层测 `resolveUrl` / `planRequest` / `readEnvelope` / `unwrapResponse` / `toApiError` 这些纯函数，并用 axios `adapter` 替换网络出口验证四个 `createXxx`（只替换传输层，拦截器与解包逻辑仍走真实代码）。只有外部依赖（第三方 SDK、网络出口、UI 渲染）确实无法在测试环境运行时，才替换最外层传输 / IO，并在测试里注明原因。
- 单测文件放在被测模块同级的 `__tests__` 目录，命名 `<模块>.test.ts`，如 `src/modules/auth/__tests__/auth.service.test.ts`；不放仓库根或单独的 `test/` 目录。
- 配置端与移动端涉及同一能力时，保持与 PC 端逻辑一致。
- 不要自动执行 `git commit` / `git push`，除非明确要求。

## 新增包清单

1. `package.json`：`name`（`@platform/*`）、`private: true`、`type: module`、`exports` 指向 `src/index.ts`、`scripts.typecheck: "tsc --noEmit"`。
2. `tsconfig.json`：`extends` 根 `tsconfig.json`（`packages/admin/*` 下为 `../../../tsconfig.json`），按需补 `lib` / `jsx` / `types`。
3. `src/index.ts`：barrel 导出。
4. `pnpm-workspace.yaml` 的 `packages` 已覆盖 `apps/*`、`packages/*`、`packages/admin/*`，新增目录无需改 workspace 配置。
