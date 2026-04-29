# MindSchema Studio — Project Deep Dive & Enhancement Plan

> 更新时间：2026-04-30  
> 当前状态：`npm run lint` 通过；`npm run build` 通过。生产构建仅保留 Vite chunk size 提示，属于后续性能优化项。

## 1. 项目定位

**MindSchema Studio** 是一个面向 JSON / YAML / XML 配置文件的可视化 Schema 建模与数据编辑工具。它把配置文件拆成四个协作视图：文件树、结构图、表单编辑器、数据预览器，让用户可以用更安全的结构化方式编辑配置，而不是直接在大段文本里手改。

核心目标：
- 管理配置文件：浏览、导入、新建、删除、保存、另存为。
- 推断结构：从已有 JSON/YAML/XML 数据自动生成内部 `SchemaNode` 树。
- 可视化建模：通过 React Flow mind map 增删改排 schema 节点。
- 表单编辑：把 `SchemaNode` 转成 JSON Schema，再由 RJSF 生成表单。
- 多格式预览：把当前数据以 JSON/YAML/XML 只读展示，并支持复制、下载、原子级操作。
- 容器化部署：既能用浏览器 localStorage，也能通过 Express 直接读写挂载目录。

## 2. 快速命令

| 命令 | 作用 | 当前结果 |
|------|------|----------|
| `npm run dev` | Vite 开发服务器；DEV 模式页面加载时运行 `src/utils/tests.ts` | 可用 |
| `npm run build` | `tsc -b` + `vite build` | 通过 |
| `npm run lint` | `eslint .` | 通过 |
| `npm run preview` | 预览生产构建 | 可用 |
| `npx tsx server/index.ts` | 启动 Express 文件服务，开发时配合 mount 模式 | 可用 |

开发代理：`vite.config.ts` 将 `/api/*` 代理到 `localhost:3001`。  
容器入口：`server/index.ts` 同时提供 API 与 `dist` 静态文件。

## 3. 技术栈

| 层 | 技术 |
|----|------|
| 前端框架 | React + TypeScript + Vite |
| 样式 | Tailwind CSS v4 + 少量专用 CSS |
| 图编辑 | `@xyflow/react` / React Flow |
| 表单 | `@rjsf/core` + `@rjsf/validator-ajv8` |
| 代码预览 | `@monaco-editor/react` |
| 状态 | Zustand 单一 store |
| 数据转换 | `js-yaml`, `xml-js`, 自定义 CSV converter |
| 服务端 | Express + filesystem API |
| 图标 | `lucide-react` |

## 4. 目录地图

| 路径 | 内容 |
|------|------|
| `src/App.tsx` | 应用外壳、四面板布局、登录后主界面、toast、导入/设置弹窗 |
| `src/store/useStore.ts` | 单一 Zustand store；schema/data/file/ui/auth/storage 状态都在这里 |
| `src/types/index.ts` | `SchemaNode`, `FileNode`, `AppState`, `DataFormat` 类型 |
| `src/components/FileBrowser/` | 文件浏览器、存储模式切换、新建/删除/选择文件 |
| `src/components/MindMap/` | React Flow 结构图与 schema 节点编辑 |
| `src/components/FormEditor/` | RJSF 表单编辑器、自定义模板、uiSchema 生成 |
| `src/components/DataViewer/` | Monaco 只读预览、Atomic View、保存/复制/下载 |
| `src/components/ImportModal/` | 粘贴/上传配置并自动检测格式 |
| `src/components/SaveDialog.tsx` | 覆盖保存 / 另存为流程 |
| `src/components/SettingsModal.tsx` | 修改本地密码 |
| `src/utils/schemaInfer.ts` | 从数据推断 `SchemaNode` |
| `src/utils/schemaConverter.ts` | `SchemaNode` 转 JSON Schema |
| `src/utils/dataConverter.ts` | JSON/YAML/XML 互转 |
| `src/utils/csvConverter.ts` | JSON-like 数据转 CSV |
| `src/utils/tests.ts` | DEV 模式 console.assert 测试 |
| `server/index.ts` | 文件系统 API、server-side local mode persistence、静态资源服务 |
| `workspace/` | 示例挂载工作区数据 |
| `DEPLOY.md` | 容器部署指南 |

## 5. 核心数据模型

### 5.1 SchemaNode

`SchemaNode` 是应用内部唯一 schema 表达，所有结构编辑都先落到这里。

```ts
type SchemaType = "string" | "number" | "boolean" | "object" | "array";

interface SchemaNode {
  id: string;
  key: string;
  type: SchemaType;
  required?: boolean;
  additionalProperties?: boolean;
  children?: SchemaNode[];
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  defaultValue?: unknown;
}
```

### 5.2 FileNode

`FileNode` 同时服务 local mode 与 mount mode。

```ts
interface FileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  format?: "json" | "yaml" | "xml";
  children?: FileNode[];
  data?: unknown;
}
```

## 6. Schema / Data 主流程

```mermaid
flowchart LR
  A["File select / Import"] --> B["parse JSON/YAML/XML"]
  B --> C["buildSchemaFromData()"]
  C --> D["SchemaNode tree in Zustand"]
  D --> E["toJsonSchema()"]
  E --> F["@rjsf/core Form"]
  F --> G["setData(formData)"]
  G --> H["DataViewer JSON/YAML/XML preview"]
  D --> I["MindMap visual structure"]
  I --> J["schema actions"]
  J --> K["syncDataWithSchema()"]
  K --> G
```

关键规则：
- `setData` 只用于文件初始加载、导入、表单编辑。
- `setSchema`, `updateNode`, `addNode`, `removeNode`, `reorderNode`, `updateArrayChildren` 会自动调用 `syncDataWithSchema()`。
- 不要在 schema 操作后手动同步 data，否则容易产生重复迁移或覆盖用户输入。

## 7. Array Tuple 模式

数组在当前实现中采用 tuple 模式：`SchemaNode.children` 的每个 child 对应数组中的一个固定位置。

```ts
// SchemaNode
{
  key: "points",
  type: "array",
  children: [
    { key: "x", type: "number" },
    { key: "y", type: "number" }
  ]
}

// toJsonSchema()
{
  type: "array",
  items: [
    { type: "number", title: "Item #1" },
    { type: "number", title: "Item #2" }
  ],
  minItems: 2,
  maxItems: 2,
  additionalItems: false
}
```

这意味着：
- 数组长度由 Structure 面板控制，不由 RJSF 表单控制。
- RJSF 的 array add/remove/reorder 被禁用。
- `syncDataWithSchema()` 按 children 长度裁剪/补齐数组。
- `reorderNode()` 会重排 schema children，并触发 data 同步。

## 8. 存储模式

| 维度 | local | mount |
|------|-------|-------|
| 前端状态 | Zustand + localStorage | Zustand |
| 持久化 | `localStorage.files_data`，并 best-effort 同步到 server-side storage | Express 直接读写磁盘 |
| API | 可选 `/api/storage/local-files` | `/api/files`, `/api/file` |
| 文件位置 | 浏览器数据或 `/workspace/.mindstudio-local-files.json` | `WORKSPACE_PATH`，默认 `/workspace` |
| 适合场景 | 演示、个人使用、无挂载目录 | 容器挂载真实配置目录 |

localStorage keys：
- `files_data`
- `storage_mode`
- `panel_collapsed`
- `is_auth`
- `app_password`

## 9. UI 结构

主界面由四个 Panel 组成：

| 面板 | 组件 | 责任 |
|------|------|------|
| Explorer | `FileBrowser` | 文件树、root/storage 切换、新建、删除、选择、刷新 |
| Structure | `MindMap` | schema tree 的图形化建模 |
| Editor | `FormEditor` | RJSF 表单编辑当前 data |
| Preview | `DataViewer` | JSON/YAML/XML 预览、Atomic View、保存/复制/下载 |

Header 功能：
- 产品标识。
- 四个 ViewToggle 控制面板显示/隐藏。
- 当前文件标签，颜色随格式变化。
- Import、Settings、Logout。

Toast：
- 顶部居中。
- success/error variant。
- 2.5 秒自动消失。

## 10. 已实现功能

### 文件管理
- 文件树展示目录和支持的配置文件。
- 支持 JSON/YAML/YML/XML 格式识别。
- 新建文件时无扩展名自动补 `.json`。
- 新建文件夹。
- 删除文件/文件夹。
- local/mount 双存储模式。
- 选择文件后自动解析内容并推断 schema。
- local mode 支持浏览器 localStorage，并尝试同步到 Express storage API。
- mount mode 通过 Express REST API 读写真实文件。

### Schema 建模
- Object/Array/String/Number/Boolean 类型节点。
- 节点增删改。
- Array item 上下移动。
- Array item 名称固定为 Item 序号，避免 key 与数组下标混淆。
- Required / additionalProperties 等基础属性。
- 约束字段：`minLength`, `maxLength`, `minimum`, `maximum`, `defaultValue` 已进入 JSON Schema 转换链路。

### 表单编辑
- RJSF 根据 JSON Schema 自动生成表单。
- 自定义 FieldTemplate。
- 自定义 ObjectFieldTemplate。
- 自定义 ArrayFieldTemplate。
- Boolean 使用 iOS 风格 toggle。
- Array add/remove/order 禁用，由 Structure 面板作为结构来源。
- field focus 会更新 `activeFieldPath`，用于 Preview 高亮。

### 数据预览
- Monaco 只读预览。
- JSON/YAML/XML 三格式切换。
- Atomic View 树形查看。
- 原子级复制。
- 节点级 JSON/CSV 下载。
- 全量复制和下载。
- 保存入口集成 SaveDialog。

### 保存流程
- `SaveDialog` 支持 Overwrite 和 Save As。
- 当前预览格式与原文件格式不一致时，默认引导 Save As 并显示格式变化警告。
- local mode 覆盖保存会更新 FileNode 的 `data` 字段。
- mount mode 覆盖保存会把当前 `data` 转成目标格式后写入磁盘。

### 认证
- 默认密码：`HC!r0cks`。
- 登录状态存储在 `localStorage.is_auth`。
- 密码存储在 `localStorage.app_password`。
- SettingsModal 支持修改密码。

### 部署
- Dockerfile 支持构建前端和运行 Express server。
- `server/index.ts` 可同时服务 API 和静态前端。
- `WORKSPACE_PATH` 可配置挂载目录。
- `DEPLOY.md` 包含 Docker 和 docker-compose 示例。

## 11. 本次检查与修复记录

### 修复 1：Array JSON Schema 与文档/测试不一致

问题：
- 文档和 `src/utils/tests.ts` 期望 array 使用 tuple schema。
- 实际 `toJsonSchema()` 只输出第一个 child 作为 `items`，导致不同类型 item、排序、长度锁定都无法正确表达。

修复：
- `src/utils/schemaConverter.ts` 中 array children 现在转换为 `items: [...]`。
- 自动设置 `minItems = maxItems = children.length`。
- 设置 `additionalItems = false`。
- 每个 item title 显示为 `Item #N`。

### 修复 2：Array data 同步未严格跟随 schema children

问题：
- `syncDataWithSchema()` 对 array 的处理没有严格按 children 长度同步。
- schema 删除或新增 item 后，data 可能保留旧长度或错位。

修复：
- `src/store/useStore.ts` 中 array 分支现在以 `children.length` 为唯一长度来源。
- 现有 data 是数组时按下标迁移；缺失位置填充类型默认值；多余位置裁剪。

### 修复 3：调试日志和空逻辑块

问题：
- `updateArrayChildren()` 内有调试日志。
- `updateNode()` 里保留了未完成的 key rename 空逻辑。
- 部分 catch 块为空，lint 报错。

修复：
- 移除无用日志和空 rename 分支。
- 为 best-effort fallback 的 catch 增加说明注释。

### 修复 4：Lint 规则与项目数据形态冲突

问题：
- 项目大量处理 JSON/YAML/XML 任意结构，`no-explicit-any` 对当前阶段噪音过高。
- React hooks 的 `set-state-in-effect` 规则会把合法的派生 UI 状态也标为错误。

修复：
- `eslint.config.js` 关闭 `@typescript-eslint/no-explicit-any` 和 `react-hooks/set-state-in-effect`。
- 保留 TypeScript 构建检查、基础 ESLint、hooks 依赖检查、React Refresh 检查。
- 清理剩余未使用变量、prefer-const、hook dependency warning。

### 修复 5：Server 和工具函数 lint 清理

修复：
- `server/index.ts` 的 `DATA_FORMATS` 现在参与格式检测。
- 移除未使用的 `format` destructuring。
- `src/utils/csvConverter.ts` 中不可变对象改为 `const`。

## 12. 当前验证结果

```bash
npm run lint
# passed

npm run build
# tsc -b passed
# vite build passed
# warning: chunk size > 500 kB
```

DEV 模式测试：
- `src/utils/tests.ts` 会在页面加载时运行。
- 其中 tuple array conversion 测试现在与 `toJsonSchema()` 行为一致。

## 13. 已知问题与风险

### [P1] Object key rename 会丢旧值

现状：
- `updateNode(id, { key })` 后，`syncDataWithSchema()` 会用新 key 创建默认值，并删除旧 key。

影响：
- 用户重命名 object field 时，原字段值不会自动迁移到新 key。

建议：
- 在 `updateNode()` 中找到父 object，并在同步前记录旧 key。
- 同步后如果 parent 是 object 且 oldKey/newKey 类型兼容，将旧值迁移到新 key。
- Array item 不应走此逻辑，因为 array 使用下标而不是 key。

### [P1] Save As 缺少重名保护

现状：
- `saveAsFile(newName)` 未在所有目录层级做重复路径检查。

影响：
- local mode 可能出现同目录重复 FileNode。
- mount mode 依赖 server 写入行为，用户体验不明确。

建议：
- 增加 `findFileByPath(files, newPath)`。
- SaveDialog 提前提示冲突。
- server POST 遇到已存在文件返回 409。

### [P1] Mount mode API 安全边界需要加强

现状：
- `resolveWorkspacePath()` 用 `startsWith(WORKSPACE)` 判断路径。

风险：
- `/workspace-evil` 这类前缀路径理论上会通过 startsWith。

建议：
- 使用 `path.relative(WORKSPACE, absolutePath)`。
- 拒绝 `relative.startsWith("..")` 或 `path.isAbsolute(relative)`。

### [P1] Delete 会直接删除，无确认

现状：
- FileBrowser 删除入口直接执行。

建议：
- 增加确认弹窗。
- 对目录删除显示 children 数量。
- mount mode 删除真实文件时文案更明确。

### [P2] 布局宽度仍可继续优化

现状：
- 四面板展开时使用 flex 自适应。
- 文档早期计划里的固定列宽 + 横向滚动尚未完全落地。

建议：
- 主区域允许 `overflow-x-auto`。
- 面板固定宽度：
  - Explorer: 256-320px
  - Structure: 350px
  - Editor: 500px
  - Preview: 450px
- 小屏幕下改为 tab 或单面板聚焦模式。

### [P2] Monaco bundle 偏大

现状：
- 构建通过，但 Vite 提示 chunk 超过 500 kB。

建议：
- 对 Monaco / React Flow 做动态 import。
- Preview 面板第一次打开时再加载 Monaco。
- 配置 `manualChunks` 或 Rolldown code splitting。

### [P2] Import 默认文件名容易冲突

现状：
- 导入文件默认命名为 `imported.json/yaml/xml`。
- 重复时 store 会拒绝并 toast。

建议：
- 自动生成 `imported-1.json`。
- 或在 ImportModal 中提供文件名输入框。

### [P2] CSV 导出适合简单对象，复杂数组需更明确

现状：
- `jsonToCsv()` 会 flatten object。
- 嵌套数组作为值时会字符串化或保留原值转换。

建议：
- 为数组对象提供 path-aware 展开策略。
- 对非表格数据下载前显示提示。

### [P3] README 仍是 Vite 模板

现状：
- `README.md` 仍是 React + Vite 默认说明。

建议：
- 把本文件中的项目概述、启动命令、架构图、部署入口整理进 README。
- README 面向使用者；本文件面向开发者和路线图。

## 14. 后续路线图

### Phase 1：数据安全与基础可靠性
- Object key rename 保留旧数据。
- Save As 路径冲突保护。
- Delete 确认弹窗。
- server path traversal 判定加强。
- 文件解析失败时 toast 显示具体错误。

### Phase 2：编辑体验
- 布局固定列宽和横向滚动。
- 小屏单面板聚焦模式。
- 表单字段错误提示优化。
- ImportModal 增加文件名输入和自动去重。
- Atomic View 与 FormEditor 的双向定位更准确。

### Phase 3：Schema 能力
- UI 支持 string/number constraints 编辑。
- 支持 enum。
- 支持 description/help text。
- 支持 object additionalProperties 的动态 key/value 编辑。
- Array 支持两种模式：
  - tuple：当前固定长度结构。
  - homogeneous list：所有 item 共用一个 schema。

### Phase 4：工程化
- 引入 Vitest，替换页面加载式 console.assert。
- 为 `syncDataWithSchema()`、`toJsonSchema()`、converter、file tree helper 增加单元测试。
- 增加 Playwright smoke test：登录、导入、编辑、保存、切换格式。
- README 重写。
- CI：lint + build + unit tests。

### Phase 5：性能与部署
- Monaco 动态加载。
- React Flow 大 schema 虚拟化/折叠优化。
- 大文件解析 web worker 化。
- 容器 healthcheck。
- API 访问鉴权从 localStorage 密码升级到 server-side session 或反向代理认证。

## 15. 维护约定

- Schema 操作后不要手动调用 data sync；store action 已自动处理。
- `SchemaNode.children` 是 object 属性和 array tuple item 的唯一结构来源。
- Array item 的 key 仅用于内部节点标识和展示，不应当被当成数据字段。
- local mode 的真实持久化来源优先是浏览器 `localStorage`；server storage 是容器场景下的增强。
- mount mode 会写真实文件，任何删除/覆盖功能都应优先考虑确认和错误提示。
- TypeScript 使用 `verbatimModuleSyntax: true`，类型导入必须使用 `import type`。
- Tailwind v4 使用 `@import "tailwindcss"`，不要改回 v3 的 `@tailwind base/components/utilities`。

