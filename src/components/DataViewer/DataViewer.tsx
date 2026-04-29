import React, { useEffect, useState, useRef } from "react";
import Editor from "@monaco-editor/react";
import { useStore } from "../../store/useStore";
import { jsonToYaml, jsonToXml } from "../../utils/dataConverter";
import { SaveDialog } from "../SaveDialog";
import type { DataFormat } from "../../types";

import { Download, Copy, Check, ChevronRight, ChevronDown, FileJson, FileSpreadsheet, Save, Loader2, MoreHorizontal } from "lucide-react";
import { jsonToCsv } from "../../utils/csvConverter";

interface TreeItemProps {
  label: string;
  value: any;
  path: string;
  depth?: number;
  activePath?: string | null;
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return fallbackCopy(text);
}

function fallbackCopy(text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
      resolve();
    } catch {
      reject(new Error("Copy failed"));
    } finally {
      document.body.removeChild(textarea);
    }
  });
}

const TreeItem: React.FC<TreeItemProps> = ({ label, value, path, depth = 0, activePath }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const isObject = typeof value === "object" && value !== null;
  const isArray = Array.isArray(value);
  const isActive = activePath === path;

  useEffect(() => {
    if (isActive) setIsOpen(true);
  }, [isActive]);

  const copyValue = (e: React.MouseEvent) => {
    e.stopPropagation();
    const text = typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
    copyText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadNode = (e: React.MouseEvent, format: "json" | "csv") => {
    e.stopPropagation();
    let content = "";
    if (format === "json") {
      content = JSON.stringify(value, null, 2);
    } else {
      content = jsonToCsv(value);
    }
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${label || "node"}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="text-xs">
      <div
        className={`flex items-center group py-1 hover:bg-blue-50/50 cursor-pointer rounded px-2 ${isActive ? "active-field-treeitem" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
      >
        <span className="w-4 h-4 flex items-center justify-center mr-1 text-gray-400">
          {(isObject || isArray) && (isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
        </span>
        <span className="font-mono text-gray-700 font-medium mr-2">{label}:</span>
        {!isObject && !isArray && (
          <span className="text-emerald-600 truncate max-w-[150px]">{JSON.stringify(value)}</span>
        )}
        {(isObject || isArray) && (
          <span className="text-gray-400 italic">
            {isArray ? `Array(${value.length})` : "Object"}
          </span>
        )}

        <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={copyValue}
            className="p-1 hover:text-blue-600 text-gray-400"
            title="Copy value"
          >
            {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
          </button>
          <button
            onClick={(e) => downloadNode(e, "json")}
            className="p-1 hover:text-blue-600 text-gray-400"
            title="Download JSON"
          >
            <FileJson size={12} />
          </button>
          {(isArray || isObject) && (
            <button
              onClick={(e) => downloadNode(e, "csv")}
              className="p-1 hover:text-blue-600 text-gray-400"
              title="Download CSV"
            >
              <FileSpreadsheet size={12} />
            </button>
          )}
        </div>
      </div>

      {isOpen && (isObject || isArray) && (
        <div>
          {Object.entries(value).map(([key, val]) => (
            <TreeItem
              key={key}
              label={key}
              value={val}
              path={`${path}.${key}`}
              depth={depth + 1}
              activePath={activePath}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const ActionDropdown: React.FC<{
  onSave: () => void;
  onCopy: () => void;
  onDownload: () => void;
  isLoading: boolean;
}> = ({ onSave, onCopy, onDownload, isLoading }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-gray-500 hover:text-blue-600 transition-all border border-transparent hover:border-gray-200"
        title="More actions"
      >
        {isLoading ? <Loader2 size={16} className="animate-spin" /> : <MoreHorizontal size={16} />}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-[100] min-w-[160px]">
          <button
            onClick={() => { onSave(); setIsOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-600"
          >
            <Save size={14} />
            Save to Server
          </button>
          <button
            onClick={() => { onCopy(); setIsOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-600"
          >
            <Copy size={14} />
            Copy to Clipboard
          </button>
          <button
            onClick={() => { onDownload(); setIsOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-600"
          >
            <Download size={14} />
            Download File
          </button>
        </div>
      )}
    </div>
  );
};

function rjsfIdToTreePath(id: string): string {
  return id.split("_").join(".");
}

function getFieldKey(id: string): string {
  const parts = id.split("_");
  return parts[parts.length - 1];
}

function getParentKey(segments: string[]): string | null {
  // Skip root and array indices, find the last non-numeric parent
  const nonNumeric = segments.filter(s => !/^\d+$/.test(s) && s !== "root");
  if (nonNumeric.length <= 1) return null;
  return nonNumeric[nonNumeric.length - 2];
}

function getFieldDepth(segments: string[]): number {
  return segments.filter(s => !/^\d+$/.test(s)).length - 1; // exclude root
}

export const DataViewer: React.FC = () => {
  const { data, format, setFormat, saveCurrentFile, saveAsFile, isLoadingFiles, currentFile, activeFieldPath } = useStore();
  const [content, setContent] = useState("");
  const [viewMode, setViewMode] = useState<"code" | "atomic">("code");
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const decorationRef = useRef<string[]>([]);

  const handleSaveClick = () => {
    setShowSaveDialog(true);
  };

  const handleOverwrite = async () => {
    setShowSaveDialog(false);
    await saveCurrentFile();
  };

  const handleSaveAs = async (newName: string) => {
    setShowSaveDialog(false);
    await saveAsFile(newName);
  };

  useEffect(() => {
    let newContent = "";
    if (format === "json") {
      newContent = JSON.stringify(data, null, 2);
    } else if (format === "yaml") {
      newContent = jsonToYaml(data);
    } else if (format === "xml") {
      newContent = jsonToXml(data);
    }
    setContent(newContent);
  }, [data, format]);

  const copyToClipboard = () => {
    copyText(content).catch(() => {});
  };

  const downloadFile = () => {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = currentFile?.name || `data.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
  };

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const oldDecorations = decorationRef.current;

    if (!activeFieldPath) {
      decorationRef.current = editor.deltaDecorations(oldDecorations, []);
      return;
    }

    const segments = activeFieldPath.split("_");
    const fieldKey = getFieldKey(activeFieldPath);
    const parentKey = getParentKey(segments);
    const depth = getFieldDepth(segments);
    if (!fieldKey) {
      decorationRef.current = editor.deltaDecorations(oldDecorations, []);
      return;
    }

    const model = editor.getModel();
    if (!model) return;

    const matches: number[] = [];
    for (let i = 1; i <= model.getLineCount(); i++) {
      const line = model.getLineContent(i);
      let matched = false;

      if (format === "json") {
        if (line.includes(`"${fieldKey}"`)) {
          const indent = line.search(/\S/);
          const expectedIndent = depth * 2;
          if (indent === expectedIndent) {
            if (parentKey) {
              // Check parent key exists on a preceding line at shallower depth
              let foundParent = false;
              for (let j = i - 1; j >= Math.max(1, i - 20); j--) {
                const prevLine = model.getLineContent(j);
                if (prevLine.includes(`"${parentKey}"`)) {
                  const prevIndent = prevLine.search(/\S/);
                  if (prevIndent < indent) {
                    foundParent = true;
                    break;
                  }
                }
              }
              matched = foundParent;
            } else {
              matched = true;
            }
          }
        }
      } else if (format === "yaml") {
        if (new RegExp(`^\\s*${fieldKey}:`).test(line)) {
          const indent = line.search(/\S/);
          const expectedIndent = depth * 2;
          if (indent === expectedIndent) {
            if (parentKey) {
              let foundParent = false;
              for (let j = i - 1; j >= Math.max(1, i - 20); j--) {
                const prevLine = model.getLineContent(j);
                if (new RegExp(`^\\s*${parentKey}:`).test(prevLine)) {
                  const prevIndent = prevLine.search(/\S/);
                  if (prevIndent < indent) {
                    foundParent = true;
                    break;
                  }
                }
              }
              matched = foundParent;
            } else {
              matched = true;
            }
          }
        }
      } else if (format === "xml") {
        if (line.includes(`<${fieldKey}>`)) {
          if (parentKey) {
            let foundParent = false;
            for (let j = i - 1; j >= Math.max(1, i - 20); j--) {
              const prevLine = model.getLineContent(j);
              if (prevLine.includes(`<${parentKey}>`)) {
                foundParent = true;
                break;
              }
            }
            matched = foundParent;
          } else {
            matched = true;
          }
        }
      }

      if (matched) matches.push(i);
    }

    const decorations = matches.map((line) => ({
      range: new monaco.Range(line, 1, line, model.getLineMaxColumn(line)),
      options: {
        isWholeLine: true,
        className: "active-field-decoration",
      },
    }));

    decorationRef.current = editor.deltaDecorations(oldDecorations, decorations);
  }, [activeFieldPath, format]);

  return (
    <div className="w-full h-full flex flex-col bg-white">
      <div className="flex items-center justify-between p-1.5 border-b bg-gray-50/50 gap-1 flex-wrap">
        <div className="flex items-center gap-1 min-w-0">
          <div className="flex items-center gap-0.5 p-0.5 bg-gray-200/50 rounded-lg shrink-0">
            {(["json", "yaml", "xml"] as DataFormat[]).map((f) => (
              <button
                key={f}
                onClick={() => setFormat(f)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-bold transition-all ${
                  format === f
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-500 hover:text-gray-700 hover:bg-white/50"
                }`}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-gray-300 shrink-0" />

          <div className="flex items-center gap-0.5 p-0.5 bg-gray-200/50 rounded-lg shrink-0">
            <button
              onClick={() => setViewMode("code")}
              className={`px-1.5 py-0.5 rounded text-[11px] font-bold transition-all ${
                viewMode === "code"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              CODE
            </button>
            <button
              onClick={() => setViewMode("atomic")}
              className={`px-1.5 py-0.5 rounded text-[11px] font-bold transition-all ${
                viewMode === "atomic"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              ATOMIC
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <ActionDropdown
            onSave={handleSaveClick}
            onCopy={copyToClipboard}
            onDownload={downloadFile}
            isLoading={isLoadingFiles}
          />
        </div>
      </div>

      <SaveDialog
        isOpen={showSaveDialog}
        onClose={() => setShowSaveDialog(false)}
        onOverwrite={handleOverwrite}
        onSaveAs={handleSaveAs}
      />

      <div className="flex-1 overflow-hidden relative">
        {viewMode === "code" ? (
          <Editor
            height="100%"
            language={format === "yaml" ? "yaml" : format === "xml" ? "xml" : "json"}
            value={content}
            theme="vs-light"
            onMount={handleEditorDidMount}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              readOnly: true,
              cursorWidth: 0,
              cursorBlinking: "solid",
              cursorStyle: "line",
              hideCursorInOverviewRuler: true,
              lineNumbers: "off",
              renderLineHighlight: "none",
              glyphMargin: false,
              folding: false,
              lineDecorationsWidth: 0,
              lineNumbersMinChars: 0,
              overviewRulerLanes: 0,
              overviewRulerBorder: false,
              scrollbar: {
                vertical: "hidden",
                horizontal: "hidden",
              },
            }}
          />
        ) : (
          <div className="h-full overflow-auto p-4 bg-white">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Structural Explorer</h3>
              <span className="text-[10px] text-gray-400 italic">Click to expand • Hover for atomic actions</span>
            </div>
            <div className="border border-gray-100 rounded-xl p-2 bg-gray-50/30">
              <TreeItem label="root" value={data} path="root" activePath={activeFieldPath ? rjsfIdToTreePath(activeFieldPath) : null} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};