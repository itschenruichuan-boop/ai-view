import React, { useState, useEffect } from "react";
import { useStore } from "../store/useStore";
import { AlertTriangle, FileJson, FileCode, FileText, Save, FilePlus, X } from "lucide-react";

interface SaveDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onOverwrite: () => void;
  onSaveAs: (newName: string) => void;
}

const formatLabels: Record<string, string> = {
  json: "JSON",
  yaml: "YAML",
  xml: "XML",
};

const formatIcons: Record<string, React.ReactNode> = {
  json: <FileJson size={16} />,
  yaml: <FileCode size={16} />,
  xml: <FileText size={16} />,
};

const formatBadgeColors: Record<string, string> = {
  json: "bg-amber-50 border-amber-200 text-amber-700",
  yaml: "bg-purple-50 border-purple-200 text-purple-700",
  xml: "bg-blue-50 border-blue-200 text-blue-700",
};

export const SaveDialog: React.FC<SaveDialogProps> = ({
  isOpen,
  onClose,
  onOverwrite,
  onSaveAs,
}) => {
  const { currentFile, format } = useStore();
  const [mode, setMode] = useState<"overwrite" | "saveas">("overwrite");
  const [newName, setNewName] = useState("");

  const originalFormat = currentFile?.format || "json";
  const formatChanged = originalFormat !== format;

  useEffect(() => {
    if (isOpen && currentFile) {
      if (originalFormat !== format) {
        setMode("saveas");
      } else {
        setMode("overwrite");
      }
      const base = currentFile.name.replace(/\.(json|yaml|yml|xml)$/i, "");
      if (originalFormat !== format) {
        setNewName(`${base}.${format}`);
      } else {
        setNewName(`${base}_copy.${format}`);
      }
    }
  }, [isOpen, currentFile, format, originalFormat]);

  if (!isOpen || !currentFile) return null;

  const handleConfirm = () => {
    if (mode === "overwrite") {
      onOverwrite();
    } else {
      const trimmedName = newName.trim();
      if (!trimmedName) return;
      const hasExt = /\.(json|yaml|yml|xml)$/i.test(trimmedName);
      onSaveAs(hasExt ? trimmedName : `${trimmedName}.${format}`);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-[420px] max-w-[90vw] overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
              <Save size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900">Save File</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {mode === "overwrite" ? "Overwrite the original file" : "Save as a new file"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-3 border-t border-gray-100">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Current File</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-lg border border-gray-100">
            {formatIcons[originalFormat] || <FileJson size={16} />}
            <span className="text-sm font-medium text-gray-700">{currentFile.name}</span>
            <span className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded border ${formatBadgeColors[originalFormat]}`}>
              {formatLabels[originalFormat] || originalFormat.toUpperCase()}
            </span>
          </div>
        </div>

        {formatChanged && (
          <div className="mx-5 py-2.5 px-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5">
            <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-amber-800">Format Mismatch</p>
              <p className="text-[11px] text-amber-700 mt-0.5 leading-relaxed">
                Original format: <span className="font-bold">{formatLabels[originalFormat]}</span>
                &nbsp;→ Current preview: <span className="font-bold">{formatLabels[format]}</span>
                . Saving as {formatLabels[format]} will change the data structure.
              </p>
            </div>
          </div>
        )}

        <div className="px-5 py-3">
          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">
            Save Mode
          </label>
          <div className="space-y-2">
            <button
              onClick={() => setMode("overwrite")}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                mode === "overwrite"
                  ? "border-blue-500 bg-blue-50/50"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                mode === "overwrite" ? "border-blue-500" : "border-gray-300"
              }`}>
                {mode === "overwrite" && <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />}
              </div>
              <div className="flex-1 text-left">
                <div className="flex items-center gap-2">
                  <Save size={14} className={mode === "overwrite" ? "text-blue-600" : "text-gray-400"} />
                  <span className={`text-sm font-medium ${mode === "overwrite" ? "text-blue-700" : "text-gray-700"}`}>
                    Overwrite Original
                  </span>
                </div>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Save to <span className="font-mono text-gray-500">{currentFile.name}</span>
                </p>
              </div>
            </button>

            <button
              onClick={() => setMode("saveas")}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                mode === "saveas"
                  ? "border-blue-500 bg-blue-50/50"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                mode === "saveas" ? "border-blue-500" : "border-gray-300"
              }`}>
                {mode === "saveas" && <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />}
              </div>
              <div className="flex-1 text-left">
                <div className="flex items-center gap-2">
                  <FilePlus size={14} className={mode === "saveas" ? "text-blue-600" : "text-gray-400"} />
                  <span className={`text-sm font-medium ${mode === "saveas" ? "text-blue-700" : "text-gray-700"}`}>
                    Save As New File
                  </span>
                </div>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Keep the original and create a new file
                </p>
              </div>
            </button>
          </div>
        </div>

        {mode === "saveas" && (
          <div className="px-5 pb-2">
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">
              New file name
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onFocus={(e) => e.target.select()}
                placeholder="Enter file name..."
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 bg-white"
                autoFocus
              />
              <span className="text-[10px] font-bold px-1.5 py-1 rounded border bg-gray-50 text-gray-500 border-gray-200">
                .{format}
              </span>
            </div>
            <p className="text-[10px] text-gray-400 mt-1.5">
              The file will be saved in the same directory as the original.
              {formatChanged && " File extension will match the current preview format."}
            </p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-gray-100 bg-gray-50/50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className={`flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg shadow-sm transition-all ${
              mode === "overwrite"
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {mode === "overwrite" ? (
              <>
                <Save size={14} />
                Overwrite
              </>
            ) : (
              <>
                <FilePlus size={14} />
                Save As
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
