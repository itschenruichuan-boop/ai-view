import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import type { AppState, DataFormat, SchemaNode, FileNode } from "../types";
import { jsonToYaml, jsonToXml, yamlToJson, xmlToJson } from "../utils/dataConverter";
import { buildSchemaFromData } from "../utils/schemaInfer";

const initialSchema: SchemaNode = {
  id: "root",
  key: "root",
  type: "object",
  children: [
    {
      id: uuidv4(),
      key: "name",
      type: "string",
      required: true,
    },
    {
      id: uuidv4(),
      key: "age",
      type: "number",
    },
  ],
};

const findAndReplace = (
  nodes: SchemaNode[],
  id: string,
  updater: (node: SchemaNode) => SchemaNode | null
): SchemaNode[] => {
  return nodes
    .map((node) => {
      if (node.id === id) {
        return updater(node);
      }
      if (node.children) {
        return { ...node, children: findAndReplace(node.children, id, updater) };
      }
      return node;
    })
    .filter((node): node is SchemaNode => node !== null);
};

const getDefaultValue = (type: string) => {
  switch (type) {
    case "string": return "";
    case "number": return 0;
    case "boolean": return false;
    case "object": return {};
    case "array": return [];
    default: return "";
  }
};

const syncDataWithSchema = (data: unknown, schema: SchemaNode): unknown => {
  if (schema.type === "object") {
    const newData = typeof data === "object" && data !== null && !Array.isArray(data)
      ? { ...(data as Record<string, unknown>) }
      : {};
    schema.children?.forEach((child) => {
      newData[child.key] = syncDataWithSchema(newData[child.key], child);
    });
    const schemaKeys = schema.children?.map(c => c.key) || [];
    Object.keys(newData).forEach(key => {
      if (!schemaKeys.includes(key)) delete newData[key];
    });
    return newData;
  }

  if (schema.type === "array") {
    const children = schema.children || [];
    if (children.length === 0) return [];

    const source = Array.isArray(data) ? data : [];
    const result: unknown[] = [];
    for (let i = 0; i < children.length; i++) {
      result.push(syncDataWithSchema(source[i], children[i]));
    }
    return result;
  }

  if (data !== undefined && typeof data === typeof getDefaultValue(schema.type)) {
    return data;
  }
  return getDefaultValue(schema.type);
};

const addFileToTree = (nodes: FileNode[], targetPath: string, file: FileNode): FileNode[] => {
  const cleanPath = targetPath || "/";

  if (cleanPath === "/" || cleanPath === "") {
    return [...nodes, file];
  }

  return nodes.map((node) => {
    if (node.path === cleanPath && node.type === "directory") {
      return { ...node, children: [...(node.children || []), file] };
    }
    if (node.children) {
      return { ...node, children: addFileToTree(node.children, cleanPath, file) };
    }
    return node;
  });
};

const updateFileInTree = (nodes: FileNode[], targetPath: string, updates: Partial<FileNode>): FileNode[] => {
  return nodes.map((node) => {
    if (node.path === targetPath) {
      return { ...node, ...updates };
    }
    if (node.children) {
      return { ...node, children: updateFileInTree(node.children, targetPath, updates) };
    }
    return node;
  });
};

export const useStore = create<AppState>((set, get) => ({
  storageMode: (localStorage.getItem("storage_mode") as "local" | "mount") || "local",
  setStorageMode: (mode) => {
    localStorage.setItem("storage_mode", mode);
    set({ storageMode: mode });
    get().fetchFiles();
    if (mode === "mount") {
      get().checkMountHealth();
    }
  },

  fileError: null,
  clearFileError: () => set({ fileError: null }),

  toastMessage: null,
  showToast: (message, type = "success") => {
    set({ toastMessage: { message, type } });
    setTimeout(() => {
      if (get().toastMessage?.message === message) {
        set({ toastMessage: null });
      }
    }, 2500);
  },
  clearToast: () => set({ toastMessage: null }),

  schema: initialSchema,
  data: null,
  format: "json",
  isAuthenticated: localStorage.getItem("is_auth") === "true",

  files: [],
  currentFile: null,
  isLoadingFiles: false,
  mountPath: "/workspace",
  isMountValid: false,

  collapsed: JSON.parse(localStorage.getItem("panel_collapsed") || '{"browser":false,"left":false,"middle":false,"right":false}'),

  setCollapsed: (side, value) => set((state) => {
    const newCollapsed = { ...state.collapsed, [side]: value };
    localStorage.setItem("panel_collapsed", JSON.stringify(newCollapsed));
    return { collapsed: newCollapsed };
  }),

  activeFieldPath: null,
  setActiveFieldPath: (path) => set({ activeFieldPath: path }),

  fetchFiles: async () => {
    set({ isLoadingFiles: true });
    try {
      const { storageMode } = get();

      if (storageMode === "local") {
        try {
          const res = await fetch("/api/storage/local-files");
          if (res.ok) {
            const serverFiles = await res.json();
            if (serverFiles && Array.isArray(serverFiles)) {
              localStorage.setItem("files_data", JSON.stringify(serverFiles));
              set({ files: serverFiles, isLoadingFiles: false });
              return;
            }
          }
        } catch {
          // Optional server-backed local mode persistence is unavailable.
        }
        const savedFiles = localStorage.getItem("files_data");
        const files = savedFiles ? JSON.parse(savedFiles) : [];
        set({ files, isLoadingFiles: false });
        return;
      }

      const res = await fetch("/api/files");
      if (!res.ok) throw new Error("Failed to fetch files from server");
      const files: FileNode[] = await res.json();
      set({ files, isLoadingFiles: false, isMountValid: true });
    } catch (error) {
      console.error("Failed to fetch files:", error);
      set({ isLoadingFiles: false, fileError: "Failed to fetch files. Please try again.", isMountValid: false });
    }
  },

  checkMountHealth: async () => {
    try {
      const res = await fetch("/api/files");
      set({ isMountValid: res.ok });
    } catch {
      set({ isMountValid: false });
    }
  },

  selectFile: async (file) => {
    if (file.type === "directory") return;
    set({ isLoadingFiles: true });
    try {
      let loadedData: any = null;

      if (get().storageMode === "local") {
        const savedFiles = localStorage.getItem("files_data");
        if (savedFiles) {
          const findFileData = (nodes: FileNode[]): any => {
            for (const node of nodes) {
              if (node.path === file.path && node.data !== undefined) {
                return node.data;
              }
              if (node.children) {
                const found = findFileData(node.children);
                if (found !== undefined) return found;
              }
            }
            return undefined;
          };
          loadedData = findFileData(JSON.parse(savedFiles));
        }
      } else {
        const res = await fetch(`/api/file?path=${encodeURIComponent(file.path)}`);
        if (!res.ok) throw new Error("Failed to read file");
        const rawText = await res.text();
        const format = file.format || "json";
        if (format === "json") {
          loadedData = rawText ? JSON.parse(rawText) : null;
        } else if (format === "yaml") {
          loadedData = rawText ? yamlToJson(rawText) : null;
        } else if (format === "xml") {
          loadedData = rawText ? xmlToJson(rawText) : null;
        }
      }

      const finalData = loadedData !== undefined ? loadedData : null;
      const inferredSchema = buildSchemaFromData(finalData);

      set({
        currentFile: file,
        data: finalData,
        schema: inferredSchema,
        format: file.format || "json",
        isLoadingFiles: false
      });
    } catch {
      set({ isLoadingFiles: false });
    }
  },

  saveCurrentFile: async () => {
    const { currentFile, data, storageMode, files, format, showToast } = get();
    if (!currentFile) return { success: false, message: "No file selected" };

    try {
      set({ isLoadingFiles: true });

      if (storageMode === "local") {
        const updatedFiles = updateFileInTree(files, currentFile.path, { data });
        localStorage.setItem("files_data", JSON.stringify(updatedFiles));
        set({ files: updatedFiles });
        get().syncLocalFilesToServer();
      } else {
        let content: string;
        if (format === "json") {
          content = JSON.stringify(data, null, 2);
        } else if (format === "yaml") {
          content = jsonToYaml(data);
        } else {
          content = jsonToXml(data);
        }

        const res = await fetch(`/api/file?path=${encodeURIComponent(currentFile.path)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        });
        if (!res.ok) throw new Error("Failed to save file");
      }

      set({ isLoadingFiles: false });
      showToast(`Saved to ${currentFile.name}`, "success");
      return { success: true, message: `Saved to ${currentFile.name}` };
    } catch {
      set({ isLoadingFiles: false });
      showToast("Failed to save file", "error");
      return { success: false, message: "Failed to save file" };
    }
  },

  saveAsFile: async (newName) => {
    const { currentFile, data, storageMode, files, showToast } = get();
    if (!currentFile) return { success: false, message: "No file selected" };

    const dirPath = currentFile.path.substring(0, currentFile.path.lastIndexOf("/")) || "/";
    const newPath = dirPath + "/" + newName;

    const lower = newName.toLowerCase();
    let newFormat: DataFormat = "json";
    if (lower.endsWith(".yaml") || lower.endsWith(".yml")) newFormat = "yaml";
    else if (lower.endsWith(".xml")) newFormat = "xml";

    const newFile: FileNode = {
      name: newName,
      path: newPath,
      type: "file",
      format: newFormat,
      data: data,
    };

    if (storageMode === "local") {
      const updatedFiles = addFileToTree(files, dirPath, newFile);
      localStorage.setItem("files_data", JSON.stringify(updatedFiles));
      set({ files: updatedFiles, currentFile: newFile, format: newFormat, data });
      get().syncLocalFilesToServer();
    } else {
      let content: string;
      if (newFormat === "json") content = JSON.stringify(data, null, 2);
      else if (newFormat === "yaml") content = jsonToYaml(data);
      else content = jsonToXml(data);

      const res = await fetch("/api/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: newPath, type: "file", format: newFormat }),
      });
      if (res.ok) {
        await fetch(`/api/file?path=${encodeURIComponent(newPath)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        });
      }
      set({ currentFile: newFile, format: newFormat });
    }

    showToast(`Saved as ${newName}`, "success");
    return { success: true, message: `Saved as ${newName}` };
  },

  createFile: async (path, type, _content = "", format = "json") => {
    void _content;
    const { storageMode, showToast } = get();
    const name = path.split("/").pop() || "newfile";
    const isDir = type === "folder";

    let detectedFormat = format;
    if (!isDir) {
      const lowerName = name.toLowerCase();
      if (lowerName.endsWith(".yaml") || lowerName.endsWith(".yml")) {
        detectedFormat = "yaml";
      } else if (lowerName.endsWith(".xml")) {
        detectedFormat = "xml";
      } else {
        detectedFormat = "json";
      }
    }

    if (storageMode !== "local") {
      const res = await fetch("/api/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, type, format: detectedFormat }),
      });
      if (!res.ok) {
        showToast("Failed to create file", "error");
        return;
      }
    }

    const newFile: FileNode = {
      name,
      path,
      type: isDir ? "directory" : "file",
      format: isDir ? undefined : detectedFormat,
      children: isDir ? [] : undefined,
    };

    set((state) => {
      const cleanPath = path.substring(0, path.lastIndexOf("/")) || "/";
      const newFiles = addFileToTree(state.files, cleanPath, newFile);

      if (storageMode === "local") {
        localStorage.setItem("files_data", JSON.stringify(newFiles));
      }

      return { files: newFiles };
    });
    get().syncLocalFilesToServer();
    get().refreshFiles();
  },

  createFolder: async (path) => {
    const { storageMode, showToast } = get();
    const name = path.split("/").pop() || "newfolder";

    if (storageMode !== "local") {
      const res = await fetch("/api/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, type: "folder" }),
      });
      if (!res.ok) {
        showToast("Failed to create folder", "error");
        return;
      }
    }

    const newFolder: FileNode = {
      name,
      path,
      type: "directory",
      children: [],
    };

    set((state) => {
      const cleanPath = path.substring(0, path.lastIndexOf("/")) || "/";
      const newFiles = addFileToTree(state.files, cleanPath, newFolder);

      if (storageMode === "local") {
        localStorage.setItem("files_data", JSON.stringify(newFiles));
      }

      return { files: newFiles };
    });
    get().syncLocalFilesToServer();
    get().refreshFiles();
  },

  deleteFile: async (path) => {
    const { storageMode, currentFile, showToast } = get();

    if (storageMode !== "local") {
      const res = await fetch(`/api/file?path=${encodeURIComponent(path)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        showToast("Failed to delete file", "error");
        return;
      }
    }

    set((state) => {
      const removeFromTree = (nodes: FileNode[]): FileNode[] => {
        return nodes.filter(node => {
          if (node.path === path) return false;
          if (node.children) {
            node.children = removeFromTree(node.children);
          }
          return true;
        });
      };

      const newFiles = removeFromTree(state.files);

      if (storageMode === "local") {
        localStorage.setItem("files_data", JSON.stringify(newFiles));
      }

      if (currentFile?.path === path) {
        return { files: newFiles, currentFile: null, data: null };
      }

      return { files: newFiles };
    });
    get().syncLocalFilesToServer();
    get().refreshFiles();
  },

  importFile: async (name, format, data) => {
    const { storageMode, files, showToast } = get();
    const path = "/" + name;

    const duplicate = files.some(n => n.path === path && n.type === "file");
    if (duplicate) {
      showToast(`File "${name}" already exists`, "error");
      return;
    }

    const newFile: FileNode = {
      name,
      path,
      type: "file",
      format,
      data,
    };

    const updatedFiles = addFileToTree(files, "/", newFile);

    if (storageMode === "local") {
      localStorage.setItem("files_data", JSON.stringify(updatedFiles));
    }

    const inferredSchema = buildSchemaFromData(data);
    set({
      files: updatedFiles,
      currentFile: newFile,
      data,
      schema: inferredSchema,
      format,
    });

    get().syncLocalFilesToServer();
    showToast(`Imported ${name}`, "success");
  },

  syncLocalFilesToServer: async () => {
    try {
      const { files, storageMode } = get();
      if (storageMode !== "local") return;
      await fetch("/api/storage/local-files", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(files),
      });
    } catch {
      // Best-effort sync; the browser copy remains the source of truth.
    }
  },

  refreshFiles: async () => {
    const { storageMode } = get();
    if (storageMode === "local") {
      try {
        const res = await fetch("/api/storage/local-files");
        if (res.ok) {
          const serverFiles = await res.json();
          if (serverFiles && Array.isArray(serverFiles)) {
            localStorage.setItem("files_data", JSON.stringify(serverFiles));
            set({ files: serverFiles });
            return;
          }
        }
      } catch {
        // Fall back to browser localStorage when server persistence is absent.
      }
      const savedFiles = localStorage.getItem("files_data");
      const files = savedFiles ? JSON.parse(savedFiles) : [];
      set({ files });
    } else {
      get().fetchFiles();
    }
  },

  login: (password) => {
    const savedPassword = localStorage.getItem("app_password") || "HC!r0cks";
    if (password === savedPassword) {
      localStorage.setItem("is_auth", "true");
      set({ isAuthenticated: true });
      return true;
    }
    return false;
  },

  logout: () => {
    localStorage.removeItem("is_auth");
    set({ isAuthenticated: false });
  },

  updatePassword: (oldPass, newPass) => {
    const savedPassword = localStorage.getItem("app_password") || "HC!r0cks";
    if (oldPass !== savedPassword) {
      return { success: false, message: "Current password incorrect" };
    }
    if (newPass.length < 6) {
      return { success: false, message: "New password too short (min 6 chars)" };
    }
    localStorage.setItem("app_password", newPass);
    return { success: true, message: "Password updated successfully" };
  },

  setSchema: (schema) => set((state) => ({
    schema,
    data: syncDataWithSchema(state.data, schema)
  })),
  setData: (data) => set({ data }),
  setFormat: (format) => set({ format }),

  updateNode: (id, updates) =>
    set((state) => {
      let newSchema: SchemaNode;

      if (id === state.schema.id) {
        newSchema = { ...state.schema, ...updates };
      } else {
        newSchema = {
          ...state.schema,
          children: findAndReplace(state.schema.children || [], id, (node) => ({
            ...node,
            ...updates,
          })),
        };
      }

      const newData = syncDataWithSchema(state.data, newSchema);

      return { schema: newSchema, data: newData };
    }),

  addNode: (parentId) =>
    set((state) => {
      const findNode = (nodes: SchemaNode[]): SchemaNode | undefined => {
        for (const node of nodes) {
          if (node.id === parentId) return node;
          if (node.children) {
            const n = findNode(node.children);
            if (n) return n;
          }
        }
      };

      const parentNode = parentId === "root" ? state.schema : findNode([state.schema]);
      const existingKeys = parentNode?.children?.map(c => c.key) || [];

      const isArrayParent = parentNode?.type === "array";
      let newKey = isArrayParent ? `item_${existingKeys.length + 1}` : "newField";
      let counter = 1;
      while (existingKeys.includes(newKey)) {
        newKey = isArrayParent ? `item_${existingKeys.length + 1 + counter}` : `newField_${counter}`;
        counter++;
      }

      const newNode: SchemaNode = {
        id: uuidv4(),
        key: newKey,
        type: "string",
      };

      let newSchema: SchemaNode;
      if (parentId === state.schema.id) {
        newSchema = {
          ...state.schema,
          children: [...(state.schema.children || []), newNode],
        };
      } else {
        newSchema = {
          ...state.schema,
          children: findAndReplace(state.schema.children || [], parentId, (node) => ({
            ...node,
            children: [...(node.children || []), newNode],
          })),
        };
      }

      return {
        schema: newSchema,
        data: syncDataWithSchema(state.data, newSchema)
      };
    }),

  removeNode: (id) =>
    set((state) => {
      if (id === state.schema.id) return state;

      const newSchema = {
        ...state.schema,
        children: findAndReplace(state.schema.children || [], id, () => null),
      };

      return {
        schema: newSchema,
        data: syncDataWithSchema(state.data, newSchema)
      };
    }),

  reorderNode: (parentId, startIndex, endIndex) =>
    set((state) => {
      const moveInArray = <T,>(arr: T[], from: number, to: number) => {
        const result = [...arr];
        const [removed] = result.splice(from, 1);
        result.splice(to, 0, removed);
        return result;
      };

      let newSchema: SchemaNode;
      if (parentId === state.schema.id) {
        newSchema = {
          ...state.schema,
          children: moveInArray(state.schema.children || [], startIndex, endIndex),
        };
      } else {
        newSchema = {
          ...state.schema,
          children: findAndReplace(state.schema.children || [], parentId, (node) => ({
            ...node,
            children: moveInArray(node.children || [], startIndex, endIndex),
          })),
        };
      }

      return {
        schema: newSchema,
        data: syncDataWithSchema(state.data, newSchema),
      };
    }),

  updateArrayChildren: (arrayNodeId, newChildren) =>
    set((state) => {
      let newSchema: SchemaNode;

      if (state.schema.id === arrayNodeId) {
        newSchema = { ...state.schema, children: newChildren };
      } else {
        newSchema = {
          ...state.schema,
          children: findAndReplace(
            state.schema.children || [],
            arrayNodeId,
            (node) => ({ ...node, children: newChildren })
          ),
        };
      }

      return {
        schema: newSchema,
        data: syncDataWithSchema(state.data, newSchema)
      };
    }),
}));
