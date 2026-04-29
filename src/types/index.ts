export type SchemaType = "string" | "number" | "boolean" | "object" | "array";

export interface SchemaNode {
  id: string;
  key: string;
  type: SchemaType;
  required?: boolean;
  additionalProperties?: boolean;
  children?: SchemaNode[];
  // Constraints
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  defaultValue?: any;
}

export type DataFormat = "json" | "yaml" | "xml";

export interface FileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  format?: DataFormat;
  children?: FileNode[];
  data?: any;
}

export interface AppState {
  // Storage mode: 'local' uses localStorage, 'mount' uses API
  storageMode: "local" | "mount";
  setStorageMode: (mode: "local" | "mount") => void;

  // File error message display
  fileError: string | null;
  clearFileError: () => void;

  // Toast message
  toastMessage: { message: string; type: "success" | "error" } | null;
  showToast: (message: string, type?: "success" | "error") => void;
  clearToast: () => void;

  // File Management
  files: FileNode[];
  currentFile: FileNode | null;
  isLoadingFiles: boolean;
  mountPath: string;
  isMountValid: boolean;
  fetchFiles: () => Promise<void>;
  selectFile: (file: FileNode) => Promise<void>;
  saveCurrentFile: () => Promise<{ success: boolean; message: string }>;
  saveAsFile: (newName: string) => Promise<{ success: boolean; message: string }>;
  createFile: (path: string, type: "file" | "folder", content?: string, format?: DataFormat) => Promise<void>;
  createFolder: (path: string) => Promise<void>;
  deleteFile: (path: string) => Promise<void>;
  importFile: (name: string, format: DataFormat, data: any) => Promise<void>;
  refreshFiles: () => Promise<void>;
  syncLocalFilesToServer: () => Promise<void>;
  checkMountHealth: () => Promise<void>;

  // Active field tracking for cross-panel highlighting
  activeFieldPath: string | null;
  setActiveFieldPath: (path: string | null) => void;

  // UI State
  collapsed: {
    browser: boolean;
    left: boolean;
    middle: boolean;
    right: boolean;
  };
  setCollapsed: (side: string, value: boolean) => void;

  // Existing states
  schema: SchemaNode;
  data: any;
  format: DataFormat;
  isAuthenticated: boolean;
  login: (password: string) => boolean;
  logout: () => void;
  updatePassword: (oldPass: string, newPass: string) => { success: boolean; message: string };
  setSchema: (schema: SchemaNode) => void;
  setData: (data: any) => void;
  setFormat: (format: DataFormat) => void;
  updateNode: (id: string, updates: Partial<SchemaNode>) => void;
  addNode: (parentId: string) => void;
  removeNode: (id: string) => void;
  reorderNode: (parentId: string, startIndex: number, endIndex: number) => void;
  updateArrayChildren: (arrayNodeId: string, newChildren: SchemaNode[]) => void;
}
