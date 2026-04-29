# MindSchema Studio — 容器部署指南

MindSchema Studio 是一个可视化的 JSON / YAML / XML 配置文件编辑器，支持直接在容器内运行，无需安装 Node.js 等运行时环境。

---

## 目录

- [快速开始（一键部署）](#快速开始一键部署)
- [运行模式](#运行模式)
  - [Local 模式（纯容器存储）](#local-模式纯容器存储)
  - [Mount 模式（挂载宿主机目录）](#mount-模式挂载宿主机目录)
- [挂载选项详解](#挂载选项详解)
- [docker-compose 部署（推荐）](#docker-compose-部署推荐)
- [部署脚本](#部署脚本)
- [常见场景示例](#常见场景示例)
- [环境变量](#环境变量)
- [容器管理命令](#容器管理命令)
- [安全说明](#安全说明)

---

## 快速开始（一键部署）

在**服务器**上执行以下命令即可完成部署：

```bash
# 1. 在项目目录下构建镜像
docker build -t mindstudio:latest .

# 2. 启动容器（默认 local 模式，数据持久化在容器内）
docker run -d \
  --name mindstudio \
  -p 3001:3001 \
  --restart unless-stopped \
  mindstudio:latest
```

访问 `http://<服务器IP>:3001` 即可使用。

> **提示**：如果服务器有防火墙，请确保 3001 端口已开放。

---

## 运行模式

### Local 模式（纯容器存储）

不挂载任何宿主机目录，数据保存在容器内部。

```bash
docker run -d \
  --name mindstudio \
  -p 3001:3001 \
  --restart unless-stopped \
  mindstudio:latest
```

**特点：**
- 浏览器中创建/编辑的文件保存在容器内的 `/workspace/.mindstudio-local-files.json`
- **容器重启后数据不丢失**，浏览器关闭再打开数据依然存在
- 不需要挂载宿主机目录，开箱即用
- 适合个人使用、快速体验、演示环境

### Mount 模式（挂载宿主机目录）

将宿主机上的配置文件目录挂载到容器内，应用直接读写这些文件。

```bash
docker run -d \
  --name mindstudio \
  -p 3001:3001 \
  -v /宿主机/配置目录:/workspace \
  --restart unless-stopped \
  mindstudio:latest
```

**特点：**
- 直接编辑宿主机上的真实配置文件（如 Nginx、Kubernetes、应用配置等）
- 修改实时写入磁盘
- 适合团队使用、生产环境配置管理

---

## 挂载选项详解

### 基本挂载

```bash
-v /宿主机绝对路径:/workspace
```

示例：

```bash
# 挂载 Nginx 配置目录
docker run -d --name mindstudio -p 3001:3001 \
  -v /etc/nginx/conf.d:/workspace \
  mindstudio:latest

# 挂载 Kubernetes 配置目录
docker run -d --name mindstudio -p 3001:3001 \
  -v ~/k8s-configs:/workspace \
  mindstudio:latest

# 挂载项目配置目录
docker run -d --name mindstudio -p 3001:3001 \
  -v /data/myapp/configs:/workspace \
  mindstudio:latest
```

### 自定义工作区路径

如果容器内需要将文件映射到其他路径：

```bash
docker run -d --name mindstudio -p 3001:3001 \
  -e WORKSPACE_PATH=/data/configs \
  -v /宿主机/配置目录:/data/configs \
  mindstudio:latest
```

### 同时使用 local + mount

容器会自动在 `/workspace` 下创建 `.mindstudio-local-files.json` 存储 local 模式数据。即使使用 mount 模式挂载了宿主机目录，local 模式的数据文件也会存在于挂载的目录中，不会冲突。

### 端口映射

```bash
# 将容器 3001 端口映射到宿主机 8080 端口
docker run -d --name mindstudio -p 8080:3001 mindstudio:latest
# 访问 http://<服务器IP>:8080
```

---

## docker-compose 部署（推荐）

### 基础版（local 模式）

```yaml
version: "3"
services:
  mindstudio:
    image: mindstudio:latest
    build: .
    ports:
      - "3001:3001"
    restart: unless-stopped
```

```bash
docker compose up -d
```

### 挂载配置目录（mount 模式）

创建 `docker-compose.yml`：

```yaml
version: "3"
services:
  mindstudio:
    image: mindstudio:latest
    build: .
    ports:
      - "3001:3001"
    volumes:
      - ./my-configs:/workspace
    environment:
      - PORT=3001
      - WORKSPACE_PATH=/workspace
    restart: unless-stopped
```

```bash
# 创建配置目录
mkdir -p ./my-configs

# 启动
docker compose up -d

# 查看日志
docker compose logs -f

# 停止
docker compose down
```

### 生产版（带反向代理）

```yaml
version: "3"
services:
  mindstudio:
    image: mindstudio:latest
    build: .
    expose:
      - "3001"
    volumes:
      - ./configs:/workspace
    environment:
      - PORT=3001
      - WORKSPACE_PATH=/workspace
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/conf.d/default.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - mindstudio
    restart: unless-stopped
```

---

## 部署脚本

### 一键部署脚本

将以下内容保存为 `deploy.sh`，放在项目根目录：

```bash
#!/bin/bash
set -e

IMAGE_NAME="mindstudio:latest"
CONTAINER_NAME="mindstudio"
HOST_PORT=3001

echo "=========================================="
echo "  MindSchema Studio 部署脚本"
echo "=========================================="

# 构建镜像
echo "[1/3] 构建 Docker 镜像..."
docker build -t $IMAGE_NAME .

# 停止并删除旧容器（如果存在）
echo "[2/3] 清理旧容器..."
docker stop $CONTAINER_NAME 2>/dev/null || true
docker rm $CONTAINER_NAME 2>/dev/null || true

# 启动容器
echo "[3/3] 启动容器..."

# 检查是否传入了挂载路径参数
if [ -n "$1" ]; then
  echo "      模式: Mount（挂载 $1）"
  docker run -d \
    --name $CONTAINER_NAME \
    -p $HOST_PORT:3001 \
    -v "$1":/workspace \
    --restart unless-stopped \
    $IMAGE_NAME
else
  echo "      模式: Local（纯容器存储）"
  docker run -d \
    --name $CONTAINER_NAME \
    -p $HOST_PORT:3001 \
    --restart unless-stopped \
    $IMAGE_NAME
fi

echo ""
echo "✅ 部署完成！"
echo "   访问地址: http://$(curl -s ifconfig.me 2>/dev/null || echo 'localhost'):$HOST_PORT"
echo ""

# 显示容器状态
docker ps --filter name=$CONTAINER_NAME --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

使用方法：

```bash
# 给脚本执行权限
chmod +x deploy.sh

# Local 模式部署（不传参数）
./deploy.sh

# Mount 模式部署（传挂载路径）
./deploy.sh /etc/nginx/conf.d
```

### 更新脚本

保存为 `update.sh`：

```bash
#!/bin/bash
set -e

IMAGE_NAME="mindstudio:latest"
CONTAINER_NAME="mindstudio"

echo "=========================================="
echo "  MindSchema Studio 更新脚本"
echo "=========================================="

cd "$(dirname "$0")"

# 拉取最新代码（如果是 Git 仓库）
if [ -d .git ]; then
  echo "[1/4] 拉取最新代码..."
  git pull
fi

# 构建新镜像
echo "[2/4] 构建新镜像..."
docker build -t $IMAGE_NAME .

# 获取旧容器的挂载参数
echo "[3/4] 获取旧容器配置..."
MOUNT_VOLUMES=$(docker inspect $CONTAINER_NAME --format '{{range .Mounts}}{{.Source}}:{{.Destination}}{{"\n"}}{{end}}' 2>/dev/null || echo "")

# 停止并删除旧容器
echo "[4/4] 替换容器..."
docker stop $CONTAINER_NAME 2>/dev/null || true
docker rm $CONTAINER_NAME 2>/dev/null || true

# 用相同的挂载参数启动新容器
MOUNT_ARGS=""
while IFS= read -r line; do
  if [ -n "$line" ]; then
    MOUNT_ARGS="$MOUNT_ARGS -v $line"
  fi
done <<< "$MOUNT_VOLUMES"

docker run -d \
  --name $CONTAINER_NAME \
  -p 3001:3001 \
  $MOUNT_ARGS \
  --restart unless-stopped \
  $IMAGE_NAME

echo ""
echo "✅ 更新完成！"
docker ps --filter name=$CONTAINER_NAME --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

---

## 常见场景示例

### 场景 1：团队共享配置文件

```bash
# 服务器上创建共享目录
mkdir -p /data/team-configs

# 放入配置文件
cp server_config.json /data/team-configs/

# 启动容器挂载该目录
docker run -d --name mindstudio -p 3001:3001 \
  -v /data/team-configs:/workspace \
  --restart unless-stopped \
  mindstudio:latest
```

团队成员访问 `http://服务器IP:3001`，选择 **Mount Volume** 即可共同编辑。

### 场景 2：多项目配置隔离

```bash
# 启动多个容器，分别挂载不同目录
docker run -d --name mindstudio-app -p 3001:3001 \
  -v /data/app-configs:/workspace \
  mindstudio:latest

docker run -d --name mindstudio-nginx -p 3002:3001 \
  -v /etc/nginx/conf.d:/workspace \
  mindstudio:latest
```

访问 `http://服务器IP:3001`（应用配置）和 `http://服务器IP:3002`（Nginx 配置）。

### 场景 3：个人本地调试

```bash
# 在本机开发环境模拟
mkdir -p /tmp/mindstudio-workdir
cd /tmp/mindstudio-workdir

# 创建一些示例文件
cat > database.json << 'EOF'
{
  "host": "localhost",
  "port": 5432,
  "database": "myapp"
}
EOF

# 启动容器
docker run -d --name mindstudio -p 3001:3001 \
  -v $(pwd):/workspace \
  mindstudio:latest
```

访问 `http://localhost:3001` 即可编辑。

---

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3001` | 服务端口 |
| `WORKSPACE_PATH` | `/workspace` | mount 模式读取的文件目录 |

---

## 容器管理命令

```bash
# 查看容器状态
docker ps -a --filter name=mindstudio

# 查看日志
docker logs mindstudio
docker logs -f mindstudio  # 实时跟踪

# 重启容器
docker restart mindstudio

# 停止容器
docker stop mindstudio

# 启动容器
docker start mindstudio

# 删除容器（数据会丢失！）
docker rm mindstudio

# 进入容器内部
docker exec -it mindstudio sh
```

---

## 安全说明

- 应用内置简单密码认证（默认密码 `HC!r0cks`，可在浏览器设置中修改）
- mount 模式下，应用只能访问 `WORKSPACE_PATH` 目录内的文件，无法越权访问宿主机其他目录
- 生产环境建议在容器前加一层反向代理（如 Nginx）并配置 HTTPS
- 如果使用 local 模式存储敏感数据，建议定期备份容器内的 `.mindstudio-local-files.json` 文件

---

## 架构概览

```
宿主机/服务器
  ┌────────────────────────────────────────┐
  │  Docker 容器                            │
  │  ┌──────────────────────────────────┐  │
  │  │  Express 服务器 (端口 3001)       │  │
  │  │  ├── 静态文件服务 (React SPA)     │  │
  │  │  ├── /api/files    → 文件树       │  │
  │  │  ├── /api/file     → 文件 CRUD    │  │
  │  │  ├── /api/storage/* → 持久化存储  │  │
  │  │  └── SPA 回退                    │  │
  │  │                                  │  │
  │  │  /workspace/                     │  │
  │  │  ├── (挂载的配置文件)             │  │
  │  │  └── .mindstudio-local-files.json │  │
  │  └──────────────────────────────────┘  │
  └────────────────────────────────────────┘
             │
             ▼
  浏览器访问 http://<宿主机IP>:3001
```

支持的文件格式：`.json`、`.yaml` / `.yml`、`.xml`
