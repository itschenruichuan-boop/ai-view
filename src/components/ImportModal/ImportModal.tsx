import React, { useState, useRef, useEffect } from "react";
import { useStore } from "../../store/useStore";
import { detectAndValidate, parseAndInfer, type ValidationResult } from "../../utils/schemaInfer";
import { Upload, X, AlertCircle, CheckCircle2, FileCode } from "lucide-react";

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose }) => {
  const [inputText, setInputText] = useState("");
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { importFile } = useStore();

  useEffect(() => {
    if (inputText.trim()) {
      const result = detectAndValidate(inputText);
      setValidation(result);
    } else {
      setValidation(null);
    }
  }, [inputText]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setInputText(text);
    };
    reader.readAsText(file);
  };

  const handleParse = () => {
    if (!validation?.valid || !validation.format) return;

    const format = validation.format;
    const result = parseAndInfer(inputText, format);
    if (!result) return;

    // Generate a file name from format
    const ext = format === "yaml" ? ".yaml" : `.${format}`;
    const name = `imported${ext}`;

    importFile(name, format, result.data);
    onClose();
    setInputText("");
    setValidation(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setInputText(text);
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Upload className="text-blue-600" size={20} />
            </div>
            <h2 className="text-lg font-bold text-gray-800">Import Data</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-400 hover:text-gray-600"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Validation Status */}
          <div className="flex items-center justify-between">
            {validation ? (
              validation.valid ? (
                <div className="flex items-center gap-2 text-emerald-600">
                  <CheckCircle2 size={18} />
                  <span className="text-sm font-medium flex items-center gap-2">
                    Valid {validation.format?.toUpperCase()} Detected
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-red-500">
                  <AlertCircle size={18} />
                  <span className="text-sm font-medium">
                    {validation.issues.length} Error(s) Found
                  </span>
                </div>
              )
            ) : (
              <div className="text-sm text-gray-400">Paste or upload content to validate</div>
            )}
          </div>

          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            className="relative border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer"
            onClick={() => textareaRef.current?.focus()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.yaml,.yml,.xml,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />

            <div className="flex flex-col items-center gap-3">
              <div className="p-3 bg-gray-100 rounded-full">
                <FileCode className="text-gray-400" size={24} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Drop your file here, or{" "}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    className="text-blue-600 hover:text-blue-700 underline"
                  >
                    browse
                  </button>
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Supports JSON, YAML, XML — Format will be auto-detected
                </p>
              </div>
            </div>
          </div>

          {/* Textarea */}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Paste your JSON, YAML, or XML content here...`}
              className="w-full h-48 p-4 border border-gray-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent resize-none"
            />
            <div className="absolute bottom-3 right-3 text-xs text-gray-400">
              {inputText.length} chars
            </div>
          </div>

          {/* Validation Issues */}
          {validation && !validation.valid && validation.issues.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-red-600 flex items-center gap-2">
                <AlertCircle size={14} /> Validation Issues
              </h3>
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2 max-h-32 overflow-y-auto">
                {validation.issues.map((issue, i) => (
                  <div key={i} className="text-sm text-red-700 flex items-start gap-2">
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    <div>
                      <span className="font-medium">{issue.path}</span>
                      {issue.line && issue.column && (
                        <span className="text-red-400 ml-2">Line {issue.line}, Col {issue.column}</span>
                      )}
                      <p className="text-red-600 mt-0.5">{issue.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detected Structure Preview */}
          {validation && validation.valid && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-emerald-700 flex items-center gap-2 mb-2">
                <CheckCircle2 size={14} /> Detected Format
              </h3>
              <p className="text-sm text-emerald-600 font-medium uppercase tracking-wider">
                {validation.format}
              </p>
              <p className="text-xs text-emerald-500 mt-1">
                Ready to parse and generate schema structure
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/50">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleParse}
            disabled={!validation?.valid}
            className="px-5 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed rounded-lg transition-colors shadow-sm"
          >
            Parse & Import
          </button>
        </div>
      </div>
    </div>
  );
};
