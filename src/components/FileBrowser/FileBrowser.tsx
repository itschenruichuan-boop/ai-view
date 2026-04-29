import React, { useEffect, useState, useRef, useCallback } from "react";
import { useStore } from "../../store/useStore";
import {
  FileCode, Folder, ChevronRight, RefreshCw, Loader2,
  HardDrive, Plus, File, FolderPlus, Trash2, Home,
  AlertTriangle, ChevronLeft
} from "lucide-react";
import type { FileNode } from "../../types";

const MAX_DEPTH = 10;

function getFolderContents(files: FileNode[], path: string): FileNode[] {
  if (path === "/") return files;
  const segments = path.split("/").filter(Boolean);
  let current: FileNode[] = files;
  for (const seg of segments) {
    const found = current.find(n => n.name === seg && n.type === "directory");
    if (!found || !found.children) return [];
    current = found.children;
  }
  return current;
}

function getDepth(path: string): number {
  if (path === "/") return 0;
  return path.split("/").filter(Boolean).length;
}

function isSupportedFile(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith(".json") || lower.endsWith(".yaml") || lower.endsWith(".yml") || lower.endsWith(".xml");
}

function getFormat(name: string): string | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "yaml";
  if (lower.endsWith(".xml")) return "xml";
  return null;
}

function formatExtension(name: string): string {
  const lower = name.toLowerCase();
  for (const ext of [".json", ".yaml", ".yml", ".xml"]) {
    if (lower.endsWith(ext)) return ext;
  }
  return "";
}

const formatColors: Record<string, string> = {
  json: "text-yellow-600",
  yaml: "text-purple-600",
  xml: "text-blue-600",
};

const formatBgColors: Record<string, string> = {
  json: "bg-yellow-50 border-yellow-200",
  yaml: "bg-purple-50 border-purple-200",
  xml: "bg-blue-50 border-blue-200",
};

export const FileBrowser: React.FC = () => {
  const {
    files, fetchFiles, checkMountHealth, isLoadingFiles, createFile, deleteFile,
    currentFile, storageMode, setStorageMode, selectFile,
    isMountValid, fileError, clearFileError
  } = useStore();

  const [isRootView, setIsRootView] = useState(true);
  const [currentFolderPath, setCurrentFolderPath] = useState("/");
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<"file" | "folder">("file");
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [showDepthWarning, setShowDepthWarning] = useState(false);
  const [showNewMenu, setShowNewMenu] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    fetchFiles();
    checkMountHealth();
  }, [fetchFiles, checkMountHealth]);

  // Navigate to current file's folder on mount
  useEffect(() => {
    if (currentFile) {
      const parentPath = currentFile.path.substring(0, currentFile.path.lastIndexOf("/")) || "/";
      setIsRootView(false);
      setCurrentFolderPath(parentPath);
    }
  }, [currentFile]);

  useEffect(() => {
    setFocusedIndex(-1);
  }, [currentFolderPath, files]);

  const contents = getFolderContents(files, currentFolderPath);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target) &&
          formRef.current && !formRef.current.contains(target)) {
        setShowNewMenu(false);
        setShowNewForm(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleRootFolderClick = useCallback((mode: "local" | "mount") => {
    if (mode === "mount" && !isMountValid) return;
    setStorageMode(mode);
    setIsRootView(false);
    setCurrentFolderPath("/");
    setFocusedIndex(-1);
  }, [setStorageMode, isMountValid]);

  const handleFolderDoubleClick = useCallback((folder: FileNode) => {
    if (folder.type !== "directory") return;
    if (storageMode === "mount" && !isMountValid) return;

    const depth = getDepth(currentFolderPath);
    if (depth >= MAX_DEPTH) {
      setShowDepthWarning(true);
      setTimeout(() => setShowDepthWarning(false), 2500);
      return;
    }

    const newPath = currentFolderPath === "/"
      ? "/" + folder.name
      : currentFolderPath + "/" + folder.name;
    setCurrentFolderPath(newPath);
    setFocusedIndex(-1);
  }, [currentFolderPath, storageMode, isMountValid]);

  const handleFileClick = useCallback((file: FileNode) => {
    selectFile(file);
  }, [selectFile]);

  const navigateUp = useCallback(() => {
    if (currentFolderPath === "/") {
      setIsRootView(true);
      return;
    }
    const parent = currentFolderPath.substring(0, currentFolderPath.lastIndexOf("/")) || "/";
    setCurrentFolderPath(parent);
  }, [currentFolderPath]);

  const handleBreadcrumbClick = useCallback((path: string) => {
    if (path === "root") {
      setIsRootView(true);
      return;
    }
    setCurrentFolderPath(path === "storage-root" ? "/" : path);
    setFocusedIndex(-1);
  }, []);

  const handleCreateClick = (type: "file" | "folder") => {
    setNewType(type);
    setShowNewMenu(false);
    setShowNewForm(true);
    setNewName("");
  };

  const handleCreateSubmit = () => {
    if (!newName.trim()) return;
    let finalName = newName.trim();
    if (newType === "file") {
      if (!formatExtension(finalName)) {
        finalName += ".json";
      }
    }

    // Check for duplicates in current folder
    const duplicate = contents.some(item => item.name === finalName);
    if (duplicate) {
      const label = newType === "file" ? "file" : "folder";
      useStore.getState().showToast(
        `A ${label} named "${finalName}" already exists in this folder`,
        "error"
      );
      return;
    }

    const fullPath = currentFolderPath === "/"
      ? "/" + finalName
      : currentFolderPath + "/" + finalName;
    createFile(fullPath, newType);
    setShowNewForm(false);
    setNewName("");
  };

  const handleDrop = useCallback((_path: string, file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      let format: "json" | "yaml" | "xml" = "json";
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".yaml") || lower.endsWith(".yml")) format = "yaml";
      else if (lower.endsWith(".xml")) format = "xml";
      const targetPath = currentFolderPath === "/"
        ? "/" + file.name
        : currentFolderPath + "/" + file.name;
      createFile(targetPath, "file", content, format);
    };
    reader.readAsText(file);
  }, [currentFolderPath, createFile]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    // Don't capture keyboard events when typing in an input/textarea
    const target = e.target as HTMLElement;
    if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;

    const items = isRootView
      ? [
          { name: "local", type: "directory" as const, enabled: true, path: "local" },
          { name: "mount", type: "directory" as const, enabled: isMountValid, path: "mount" }
        ]
      : contents;

    if (items.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setFocusedIndex(prev => {
          const next = prev < items.length - 1 ? prev + 1 : 0;
          itemRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
        break;
      case "ArrowUp":
        e.preventDefault();
        setFocusedIndex(prev => {
          const next = prev > 0 ? prev - 1 : items.length - 1;
          itemRefs.current[next]?.scrollIntoView({ block: "nearest" });
          return next;
        });
        break;
      case "Enter":
        e.preventDefault();
        if (focusedIndex >= 0 && focusedIndex < items.length) {
          const item = items[focusedIndex];
          if (isRootView) {
            const rootItem = item as { name: string; enabled: boolean };
            if (rootItem.name === "local") handleRootFolderClick("local");
            else if (rootItem.name === "mount" && rootItem.enabled) handleRootFolderClick("mount");
          } else {
            if (item.type === "directory") {
              handleFolderDoubleClick(item as FileNode);
            } else {
              handleFileClick(item as FileNode);
            }
          }
        }
        break;
      case "Backspace":
        e.preventDefault();
        if (!isRootView) navigateUp();
        break;
    }
  }, [isRootView, contents, focusedIndex, isMountValid, handleRootFolderClick, handleFolderDoubleClick, handleFileClick, navigateUp]);

  const breadcrumbSegments = (() => {
    if (isRootView) return [{ name: "Home", path: "root" as const }];
    const segments = currentFolderPath.split("/").filter(Boolean);
    const crumbs: { name: string; path: string }[] = [
      { name: "Home", path: "root" },
      { name: storageMode, path: "storage-root" },
    ];
    let accumulated = "";
    for (const seg of segments) {
      accumulated += "/" + seg;
      crumbs.push({ name: seg, path: accumulated });
    }
    return crumbs;
  })();

  const currentDepth = isRootView ? 0 : getDepth(currentFolderPath);

  return (
    <div className="w-full h-full flex flex-col bg-white" onKeyDown={handleKeyDown}>
      {/* Header */}
      <div className="px-3 py-2 border-b bg-gray-50/50 space-y-2">
        {fileError && (
          <div className="p-2 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between">
            <span className="text-[10px] text-red-600">{fileError}</span>
            <button onClick={clearFileError} className="text-red-400 hover:text-red-600 ml-2 leading-none">&times;</button>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          {!isRootView && (
            <button
              onClick={navigateUp}
              className="p-1 hover:bg-gray-200 rounded-lg text-gray-400 hover:text-gray-600 shrink-0"
              title="Go up"
            >
              <ChevronLeft size={14} />
            </button>
          )}
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            {isRootView ? (
              <Home size={14} className="text-blue-500 shrink-0" />
            ) : (
              <HardDrive size={14} className={`shrink-0 ${storageMode === "local" ? "text-emerald-500" : "text-blue-500"}`} />
            )}
            <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wider truncate">
              {isRootView
                ? "Home"
                : currentFolderPath === "/"
                  ? storageMode
                  : currentFolderPath.split("/").filter(Boolean).pop() || storageMode}
            </span>
          </div>
          {!isRootView && (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowNewMenu(!showNewMenu)}
                className="p-1.5 hover:bg-white hover:shadow-sm rounded-lg text-gray-400 hover:text-blue-600 transition-all"
                title="New"
              >
                <Plus size={13} />
              </button>
              {showNewMenu && (
                <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 min-w-[140px]">
                  <button
                    onClick={() => handleCreateClick("file")}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-600"
                  >
                    <File size={12} />
                    New File
                  </button>
                  <button
                    onClick={() => handleCreateClick("folder")}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-600"
                  >
                    <FolderPlus size={12} />
                    New Folder
                  </button>
                </div>
              )}
            </div>
          )}
          <button
            onClick={() => fetchFiles()}
            className={`p-1.5 hover:bg-white hover:shadow-sm rounded-lg text-gray-400 hover:text-blue-600 transition-all ${isLoadingFiles ? "animate-spin text-blue-600" : ""}`}
            disabled={isLoadingFiles}
            title="Refresh"
          >
            <RefreshCw size={13} />
          </button>
        </div>

        {showNewForm && (
          <div ref={formRef} className="p-3 bg-white rounded-lg border border-blue-200 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                {newType === "file" ? "New File" : "New Folder"}
              </span>
              {!isRootView && (
                <span className="text-[9px] text-gray-400 truncate max-w-[180px] bg-gray-50 px-1.5 py-0.5 rounded">
                  in <span className="font-mono">{currentFolderPath}</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={newType === "file" ? "filename.json" : "folder-name"}
                className="flex-1 min-w-0 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
                autoFocus
              />
              <button
                onClick={handleCreateSubmit}
                className="px-4 py-2 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shrink-0"
              >
                Create
              </button>
              <button
                onClick={() => { setShowNewForm(false); setNewName(""); }}
                className="px-3 py-2 text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-1 px-3 py-2 border-b bg-white overflow-x-auto custom-scrollbar-thin">
        <div className="flex items-center gap-1 whitespace-nowrap">
          {breadcrumbSegments.map((crumb, i) => (
            <React.Fragment key={crumb.path}>
              {i > 0 && <ChevronRight size={10} className="text-gray-300 shrink-0" />}
              <button
                onClick={() => handleBreadcrumbClick(crumb.path)}
                className={`text-[10px] font-medium px-1.5 py-1 rounded transition-colors whitespace-nowrap flex items-center gap-1 ${
                  crumb.path === "root" && isRootView
                    ? "bg-blue-100 text-blue-700"
                    : crumb.path === currentFolderPath && !isRootView
                      ? "bg-blue-100 text-blue-700"
                      : "text-gray-500 hover:text-gray-800 hover:bg-gray-100"
                }`}
              >
                {crumb.path === "root" ? (
                  <Home size={11} />
                ) : null}
                {crumb.name}
              </button>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Depth warning */}
      {showDepthWarning && (
        <div className="mx-3 mt-2 py-1.5 px-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <AlertTriangle size={12} className="text-amber-500 shrink-0" />
          <span className="text-[10px] text-amber-700 font-medium">
            Maximum folder depth ({MAX_DEPTH}) reached. Cannot go deeper.
          </span>
        </div>
      )}

      {/* File List */}
      <div
        ref={listRef}
        className="flex-1 overflow-auto p-2 custom-scrollbar outline-none"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        {isLoadingFiles && contents.length === 0 && !isRootView && currentFolderPath === "/" ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-gray-400">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Scanning Files...</span>
          </div>
        ) : isRootView ? (
          /* Home view: choose storage source */
          <div className="h-full flex flex-col items-center justify-center gap-4 px-4">
            <div className="text-center mb-2">
              <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-sm">
                <Home size={24} className="text-blue-600" />
              </div>
              <h2 className="text-sm font-black text-gray-800 uppercase tracking-tight">Welcome</h2>
              <p className="text-[10px] text-gray-400 font-medium mt-1">Select a storage source to begin</p>
            </div>

            {[
              { name: "local", label: "Local Storage", desc: "Store files in browser localStorage &#8212; no server required", icon: <HardDrive size={24} />, color: "emerald", enabled: true, mode: "local" as const },
              { name: "mount", label: "Mount Volume", desc: isMountValid ? "Access files from the server filesystem" : "Not available &#8212; volume not mounted", icon: <Folder size={24} />, color: "blue", enabled: isMountValid, mode: "mount" as const },
            ].map((item, index) => {
              const isFocused = focusedIndex === index;
              return (
                <div
                  key={item.name}
                  ref={el => { itemRefs.current[index] = el; }}
                  onClick={() => item.enabled && handleRootFolderClick(item.mode)}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl cursor-pointer transition-all duration-200 border-2 ${
                    isFocused
                      ? "border-blue-300 bg-blue-50 shadow-md scale-[1.02]"
                      : item.enabled
                        ? "border-gray-200 hover:border-blue-200 hover:bg-blue-50/50 hover:shadow-sm"
                        : "border-gray-100 bg-gray-50/50 cursor-not-allowed opacity-50"
                  }`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    item.name === "local"
                      ? "bg-emerald-100 text-emerald-600"
                      : item.enabled
                        ? "bg-blue-100 text-blue-600"
                        : "bg-gray-100 text-gray-400"
                  }`}>
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-gray-800 flex items-center gap-2">
                      {item.label}
                      {!item.enabled && (
                        <span className="text-[9px] font-medium text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">offline</span>
                      )}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1 leading-relaxed" dangerouslySetInnerHTML={{ __html: item.desc }} />
                  </div>
                  {item.enabled && (
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0 group-hover:bg-blue-100 transition-colors">
                      <ChevronRight size={16} className="text-gray-400" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : contents.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-gray-400">
            <Folder size={24} className="text-gray-300" />
            <span className="text-[10px] font-medium">Empty folder</span>
            <span className="text-[9px] text-gray-400">Click + to create new</span>
          </div>
        ) : (
          <div className="space-y-0.5">
            {contents.map((item, index) => {
              const isSelected = currentFile?.path === item.path;
              const isFocused = focusedIndex === index;
              const isDirectory = item.type === "directory";
              const supported = isDirectory || isSupportedFile(item.name);
              const format = getFormat(item.name);
              const isMountDisabled = storageMode === "mount" && isDirectory && !item.children;

              return (
                <div
                  key={item.path}
                  ref={el => { itemRefs.current[index] = el; }}
                  onClick={() => {
                    if (isDirectory) {
                      handleFolderDoubleClick(item);
                    } else {
                      handleFileClick(item);
                    }
                  }}
                  onDoubleClick={() => {
                    if (isDirectory) handleFolderDoubleClick(item);
                  }}
                  onDragOver={(e) => {
                    if (isDirectory) { e.preventDefault(); e.stopPropagation(); }
                  }}
                  onDrop={(e) => {
                    if (isDirectory && e.dataTransfer.files.length > 0) {
                      e.preventDefault();
                      e.stopPropagation();
                      handleDrop(item.path, e.dataTransfer.files[0]);
                    }
                  }}
                  className={`flex items-center gap-2 py-2 px-3 rounded-lg cursor-pointer transition-all group ${
                    isSelected
                      ? "bg-blue-50 text-blue-700 shadow-sm border border-blue-100"
                      : isFocused
                        ? "bg-blue-50/70 text-gray-700 border border-blue-200/50"
                        : supported
                          ? "hover:bg-gray-50 text-gray-600 border border-transparent"
                          : "text-gray-300 border border-transparent cursor-default"
                  } ${isDirectory ? "hover:bg-blue-50/50" : ""}`}
                >
                  {/* Icon */}
                  <span className="flex-shrink-0">
                    {isDirectory ? (
                      <Folder size={16} className={`${isMountDisabled ? "text-gray-300" : "text-blue-400"} fill-blue-400/10`} />
                    ) : (
                      <FileCode size={14} className={format ? formatColors[format] : "text-gray-300"} />
                    )}
                  </span>

                  {/* Name */}
                  <span className={`text-xs truncate flex-1 ${
                    isSelected ? "font-bold" : "font-medium"
                  } ${!supported ? "text-gray-300" : ""}`}>
                    {item.name}
                  </span>

                  {/* Format badge */}
                  {format && (
                    <span className={`text-[8px] font-bold px-1 py-0.5 rounded border ${formatBgColors[format]}`}>
                      {format.toUpperCase()}
                    </span>
                  )}

                  {/* Directory indicator */}
                  {isDirectory && (
                    <span className="text-[8px] text-gray-300 italic hidden group-hover:inline-flex items-center gap-0.5">
                      open <ChevronRight size={8} />
                    </span>
                  )}

                  {/* Delete */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteFile(item.path);
                    }}
                    className={`opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded transition-all ${
                      isSelected ? "text-red-400" : "text-gray-400"
                    } hover:text-red-600`}
                    title="Delete"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Status bar */}
      <div className="px-3 py-1.5 border-t bg-gray-50/50 flex items-center justify-between">
        <span className="text-[9px] text-gray-400">
          {isRootView ? (
            "Home — pick a storage source"
          ) : (
            <>{contents.length} item{contents.length !== 1 ? "s" : ""}</>
          )}
        </span>
        <div className="flex items-center gap-3">
          {!isRootView && (
            <>
              <span className="text-[9px] text-gray-400">
                depth {currentDepth}/{MAX_DEPTH}
              </span>
              <span className="text-[8px] text-gray-300">&middot;</span>
            </>
          )}
          <span className="text-[8px] text-gray-400 italic">
            Enter to open &middot; &uarr;&darr; navigate
          </span>
        </div>
      </div>
    </div>
  );
};
