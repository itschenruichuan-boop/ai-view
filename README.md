# MindSchema Studio

MindSchema Studio 是一款用于查看、格式化、编辑和管理 JSON / YAML / XML 文件的可视化工具。它适合用来处理项目配置、服务配置、容器挂载配置、元数据文件等结构化文本内容。

应用会把文件内容同时呈现在多个视角中：左侧文件浏览器用于管理文件，中间结构图用于理解数据层级，表单面板用于安全编辑字段，预览面板用于查看格式化后的 JSON / YAML / XML 输出。

## 主要功能

- 查看 JSON / YAML / XML 文件
- 自动格式化和预览文件内容
- 在 JSON / YAML / XML 之间切换预览格式
- 从已有文件自动生成结构视图
- 使用表单编辑字段值
- 使用结构图查看和调整字段结构
- 导入本地文本或文件内容
- 复制完整内容或单个节点内容
- 下载完整文件或局部节点数据
- 覆盖保存当前文件
- 另存为新的 JSON / YAML / XML 文件
- 支持浏览器本地存储模式
- 支持 Docker 挂载目录并直接读写真实文件

## 界面说明

| 区域 | 用途 |
|------|------|
| Explorer | 浏览文件、新建文件、新建文件夹、删除文件、切换存储模式 |
| Structure | 以图形方式查看和编辑文件结构 |
| Editor | 根据结构自动生成表单，用于编辑数据 |
| Preview | 查看格式化后的 JSON / YAML / XML 内容，并执行复制、下载、保存 |

顶部工具栏可以控制四个区域的显示和隐藏，也可以打开导入、设置和退出登录功能。

## 基本使用流程

1. 打开应用并登录。
2. 在 Explorer 面板中选择一个 JSON / YAML / XML 文件。
3. 在 Structure 面板查看文件结构。
4. 在 Editor 面板修改字段值。
5. 在 Preview 面板切换 JSON / YAML / XML 预览格式。
6. 点击保存菜单，选择覆盖保存或另存为。

## 导入文件

点击顶部的 `IMPORT` 按钮，可以粘贴或上传 JSON / YAML / XML 内容。应用会尝试自动识别格式并校验内容。

导入成功后，文件会出现在当前文件列表中，并自动生成结构图和表单。

## 保存文件

Preview 面板右上角的更多菜单提供保存功能。

保存方式：

- **Overwrite**：覆盖当前文件
- **Save As**：另存为新文件

如果当前预览格式和原文件格式不同，保存弹窗会提示格式变化，建议使用另存为，避免意外覆盖原格式文件。

## 存储模式

MindSchema Studio 支持两种存储模式。

| 模式 | 说明 |
|------|------|
| Local | 文件数据保存在浏览器本地存储中，适合试用和个人编辑 |
| Mount | 通过 Express 服务读写挂载目录中的真实文件，适合 Docker 部署或管理配置目录 |

开发环境中，如果需要使用 Mount 模式，需要另行启动服务端：

```bash
npx tsx server/index.ts
```

## 本地运行

安装依赖：

```bash
npm install
```

启动开发服务器：

```bash
npm run dev
```

打开浏览器访问开发服务器显示的地址。

构建生产版本：

```bash
npm run build
```

代码检查：

```bash
npm run lint
```

## Docker 使用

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

挂载一个配置目录：

```bash
docker run -d \
  --name mindschema-studio \
  -p 3001:3001 \
  -v /path/to/configs:/workspace \
  --restart unless-stopped \
  mindschema-studio:latest
```

启动后访问：

```text
http://localhost:3001
```

更完整的部署说明见 [DEPLOY.md](./DEPLOY.md)。

## 项目文档

- [DEPLOY.md](./DEPLOY.md)：Docker 和容器部署说明
- [ENHANCEMENT_PLAN.md](./ENHANCEMENT_PLAN.md)：项目架构、功能状态和后续计划

如果后续需要补充 JSON、YAML、XML 或其他数据结构格式的分类资料，建议放到对应分类文件夹中，并在该文件夹内维护独立的 `README.md`。

## 默认登录

默认密码：

```text
HC!r0cks
```

可以在应用设置中修改密码。

