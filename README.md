# AI Tools Lab

这个仓库用于保存我借助 AI 编写、整理和迭代的工具代码。当前主项目是 **MindSchema Studio**：一个面向 JSON / YAML / XML 配置文件的可视化 Schema 编辑与数据管理工具。

## 当前项目：MindSchema Studio

MindSchema Studio 可以把配置文件转换为可编辑的结构视图和表单视图，适合查看、整理、修改和保存配置数据。

主要能力：

- 浏览和管理 JSON / YAML / XML 配置文件
- 从已有数据自动推断 Schema 结构
- 用可视化结构图编辑字段、类型和数组项
- 用表单安全编辑数据内容
- 实时预览 JSON / YAML / XML 输出
- 支持复制、下载、导入、覆盖保存和另存为
- 支持浏览器 localStorage 模式和 Docker 挂载目录模式

## 技术栈

- React
- TypeScript
- Vite
- Tailwind CSS v4
- Zustand
- React Flow
- RJSF
- Monaco Editor
- Express

## 本地运行

安装依赖：

```bash
npm install
```

启动前端开发服务器：

```bash
npm run dev
```

构建生产版本：

```bash
npm run build
```

代码检查：

```bash
npm run lint
```

## Mount 模式开发

如果需要让前端通过 Express 读写本地文件系统，需要单独启动服务端：

```bash
npx tsx server/index.ts
```

开发环境中 Vite 会把 `/api/*` 代理到 `localhost:3001`。

## Docker 部署

构建镜像：

```bash
docker build -t mindschema-studio:latest .
```

运行容器：

```bash
docker run -d \
  --name mindschema-studio \
  -p 3001:3001 \
  --restart unless-stopped \
  mindschema-studio:latest
```

挂载宿主机配置目录：

```bash
docker run -d \
  --name mindschema-studio \
  -p 3001:3001 \
  -v /path/to/configs:/workspace \
  --restart unless-stopped \
  mindschema-studio:latest
```

更多部署说明见 [DEPLOY.md](./DEPLOY.md)。

## 项目文档

- [ENHANCEMENT_PLAN.md](./ENHANCEMENT_PLAN.md)：项目架构说明、已实现功能、修复记录和后续路线图
- [DEPLOY.md](./DEPLOY.md)：容器部署指南
- [AGENTS.md](./AGENTS.md)：给 AI/Codex 协作时使用的项目约定

## 仓库用途

这个仓库会持续收集我用 AI 辅助创建的工具代码。每个工具都应尽量包含：

- 清晰的 README 使用说明
- 可复现的运行命令
- 必要的部署说明
- 项目状态和后续计划

## 当前状态

最近一次检查：

```bash
npm run lint
npm run build
```

两项均已通过。生产构建可能出现 Vite chunk size 提示，这是性能优化提醒，不影响构建结果。

