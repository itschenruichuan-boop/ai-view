import express from "express";
import cors from "cors";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import type { Request, Response } from "express";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT || "3001", 10);
const WORKSPACE = path.resolve(process.env.WORKSPACE_PATH || "/workspace");

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.static(path.join(__dirname, "../dist")));

const DATA_FORMATS = [".json", ".yaml", ".yml", ".xml"] as const;
type DataFormat = (typeof DATA_FORMATS)[number];

function detectFormat(name: string): DataFormat | undefined {
  const lower = name.toLowerCase();
  for (const format of DATA_FORMATS) {
    if (lower.endsWith(format)) return format;
  }
  return undefined;
}

function resolveWorkspacePath(filePath: string): string {
  if (filePath.startsWith(WORKSPACE)) return filePath;
  if (filePath.startsWith("/")) return path.join(WORKSPACE, filePath.slice(1));
  return path.join(WORKSPACE, filePath);
}

interface FileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  format?: string;
  children?: FileNode[];
}

async function buildFileTree(dir: string): Promise<FileNode[]> {
  const entries: FileNode[] = [];
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return entries;
  }

  for (const name of names.sort()) {
    const fullPath = path.join(dir, name);
    let stat;
    try {
      stat = await fs.stat(fullPath);
    } catch {
      continue;
    }

    if (stat.isDirectory()) {
      const children = await buildFileTree(fullPath);
      entries.push({ name, path: fullPath, type: "directory", children });
    } else if (stat.isFile()) {
      const format = detectFormat(name);
      if (format) {
        entries.push({ name, path: fullPath, type: "file", format: format.slice(1) });
      }
    }
  }
  return entries;
}

app.get("/api/files", async (_req: Request, res: Response) => {
  try {
    const tree = await buildFileTree(WORKSPACE);
    res.json(tree);
  } catch (err) {
    console.error("GET /api/files error:", err);
    res.status(500).json({ error: "Failed to read workspace" });
  }
});

app.get("/api/file", async (req: Request, res: Response) => {
  const filePath = req.query.path as string;
  if (!filePath) {
    res.status(400).json({ error: "Missing path query param" });
    return;
  }

  const absolutePath = resolveWorkspacePath(filePath);
  if (!absolutePath.startsWith(WORKSPACE)) {
    res.status(403).json({ error: "Path outside workspace" });
    return;
  }

  try {
    const content = await fs.readFile(absolutePath, "utf-8");
    res.send(content);
  } catch (err: any) {
    if (err.code === "ENOENT") {
      res.status(404).json({ error: "File not found" });
    } else {
      res.status(500).json({ error: "Failed to read file" });
    }
  }
});

app.post("/api/file", async (req: Request, res: Response) => {
  const { path: filePath, type } = req.body as {
    path: string;
    type: "file" | "folder";
    format?: string;
  };

  if (!filePath) {
    res.status(400).json({ error: "Missing path in body" });
    return;
  }

  const absolutePath = resolveWorkspacePath(filePath);
  if (!absolutePath.startsWith(WORKSPACE)) {
    res.status(403).json({ error: "Path outside workspace" });
    return;
  }

  try {
    if (type === "folder") {
      await fs.mkdir(absolutePath, { recursive: true });
    } else {
      const dir = path.dirname(absolutePath);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(absolutePath, "", "utf-8");
    }
    res.json({ success: true });
  } catch (err) {
    console.error("POST /api/file error:", err);
    res.status(500).json({ error: "Failed to create file" });
  }
});

app.put("/api/file", async (req: Request, res: Response) => {
  const filePath = req.query.path as string;
  const { content } = req.body as { content: string };

  if (!filePath) {
    res.status(400).json({ error: "Missing path query param" });
    return;
  }

  const absolutePath = resolveWorkspacePath(filePath);
  if (!absolutePath.startsWith(WORKSPACE)) {
    res.status(403).json({ error: "Path outside workspace" });
    return;
  }

  try {
    const dir = path.dirname(absolutePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(absolutePath, content, "utf-8");
    res.json({ success: true });
  } catch (err) {
    console.error("PUT /api/file error:", err);
    res.status(500).json({ error: "Failed to write file" });
  }
});

app.delete("/api/file", async (req: Request, res: Response) => {
  const filePath = req.query.path as string;
  if (!filePath) {
    res.status(400).json({ error: "Missing path query param" });
    return;
  }

  const absolutePath = resolveWorkspacePath(filePath);
  if (!absolutePath.startsWith(WORKSPACE)) {
    res.status(403).json({ error: "Path outside workspace" });
    return;
  }

  try {
    await fs.rm(absolutePath, { recursive: true, force: true });
    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/file error:", err);
    res.status(500).json({ error: "Failed to delete file" });
  }
});

// Generic server-side key-value storage for local mode persistence
app.get("/api/storage/:key", async (req: Request, res: Response) => {
  const { key } = req.params;
  const storagePath = path.join(WORKSPACE, `.mindstudio-${key}.json`);
  try {
    const data = await fs.readFile(storagePath, "utf-8");
    res.json(JSON.parse(data));
  } catch (err: any) {
    if (err.code === "ENOENT") {
      res.json(null);
    } else {
      res.status(500).json({ error: "Failed to read storage" });
    }
  }
});

app.put("/api/storage/:key", async (req: Request, res: Response) => {
  const { key } = req.params;
  const storagePath = path.join(WORKSPACE, `.mindstudio-${key}.json`);
  try {
    await fs.writeFile(storagePath, JSON.stringify(req.body, null, 2), "utf-8");
    res.json({ success: true });
  } catch (err) {
    console.error("PUT /api/storage error:", err);
    res.status(500).json({ error: "Failed to write storage" });
  }
});

app.use((req: Request, res: Response) => {
  if (req.path.startsWith("/api")) {
    res.status(404).json({ error: "API endpoint not found" });
    return;
  }
  res.sendFile(path.join(__dirname, "../dist/index.html"));
});

app.listen(PORT, () => {
  console.log(`Workspace server running on http://localhost:${PORT}`);
  console.log(`Serving workspace: ${WORKSPACE}`);
});
